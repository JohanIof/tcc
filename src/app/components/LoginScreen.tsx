import { FormEvent, useState } from 'react';
import { ArrowRight, Droplets, Eye, EyeOff, Leaf, LockKeyhole, Mail, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { authService } from '../services/authService';

type Mode = 'login' | 'register' | 'reset';

export function LoginScreen() {
  const [mode, setMode] = useState<Mode>('login');
  const [email, setEmail] = useState(authService.isDemo ? 'produtor@demo.local' : '');
  const [password, setPassword] = useState(authService.isDemo ? 'demonstracao' : '');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      if (mode === 'reset') {
        await authService.resetPassword(email);
        toast.success(authService.isDemo ? 'No modo demonstração não é necessário redefinir a senha.' : 'Confira seu e-mail para redefinir a senha.');
        setMode('login');
      } else if (mode === 'register') {
        await authService.register(email, password);
        toast.success('Conta criada com sucesso.');
        window.location.assign('/dashboard');
      } else {
        await authService.login(email, password);
        window.location.assign('/dashboard');
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Não foi possível autenticar.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#f5f8f6] lg:grid lg:grid-cols-[1fr_1.05fr]">
      <section className="hidden lg:flex flex-col justify-between overflow-hidden bg-gradient-to-br from-[#183f32] via-[#27614c] to-[#164858] p-12 text-white">
        <div className="flex items-center gap-3 text-xl font-semibold"><Droplets size={30} /> IrrigaFácil</div>
        <div className="max-w-xl">
          <div className="mb-7 inline-flex rounded-2xl bg-white/10 p-4"><Leaf size={46} /></div>
          <h1 className="mb-5 text-4xl font-bold leading-tight">Irrigação simples, decisões mais seguras.</h1>
          <p className="text-lg leading-relaxed text-white/80">Acompanhe seu plantio, controle a válvula e automatize a irrigação pelos limites de umidade definidos por você.</p>
        </div>
        <div className="flex items-center gap-3 text-sm text-white/70"><ShieldCheck size={20} /> Integração preparada para dispositivos IoT</div>
      </section>

      <section className="flex min-h-screen items-center justify-center p-5 sm:p-10">
        <div className="w-full max-w-md">
          <div className="mb-8 flex items-center gap-3 text-[#214b3c] lg:hidden"><Droplets size={34} /><strong className="text-xl">IrrigaFácil</strong></div>
          <div className="rounded-3xl border border-[#dce8e1] bg-white p-6 shadow-[0_20px_60px_rgba(23,63,49,.08)] sm:p-9">
            <p className="mb-2 text-sm font-semibold uppercase tracking-[.16em] text-[#3b7a62]">{authService.isDemo ? 'Modo demonstração' : 'Acesso seguro'}</p>
            <h2 className="mb-2 text-2xl font-bold text-[#19382e]">{mode === 'login' ? 'Bem-vindo' : mode === 'register' ? 'Criar conta' : 'Recuperar acesso'}</h2>
            <p className="mb-7 text-[#61766d]">{mode === 'reset' ? 'Enviaremos as instruções para seu e-mail.' : 'Use seus dados para acessar os setores de irrigação.'}</p>

            <form onSubmit={submit} className="space-y-5">
              <label className="block text-sm font-medium text-[#294a3e]">E-mail
                <span className="relative mt-2 block"><Mail className="absolute left-3.5 top-3.5 text-[#6d8a7e]" size={19} /><input required type="email" value={email} onChange={event => setEmail(event.target.value)} className="w-full rounded-xl border border-[#cfddd6] py-3 pl-11 pr-3 outline-none transition focus:border-[#36765d] focus:ring-4 focus:ring-[#36765d]/10" /></span>
              </label>
              {mode !== 'reset' && <label className="block text-sm font-medium text-[#294a3e]">Senha
                <span className="relative mt-2 block"><LockKeyhole className="absolute left-3.5 top-3.5 text-[#6d8a7e]" size={19} /><input required minLength={6} type={showPassword ? 'text' : 'password'} value={password} onChange={event => setPassword(event.target.value)} className="w-full rounded-xl border border-[#cfddd6] py-3 pl-11 pr-11 outline-none transition focus:border-[#36765d] focus:ring-4 focus:ring-[#36765d]/10" /><button type="button" aria-label="Mostrar senha" onClick={() => setShowPassword(value => !value)} className="absolute right-3.5 top-3.5 text-[#6d8a7e]">{showPassword ? <EyeOff size={19} /> : <Eye size={19} />}</button></span>
              </label>}
              <button disabled={busy} className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#286149] px-4 py-3.5 font-semibold text-white transition hover:bg-[#1f4f3b] disabled:opacity-60">{busy ? 'Aguarde...' : mode === 'login' ? 'Entrar' : mode === 'register' ? 'Criar conta' : 'Enviar instruções'} <ArrowRight size={19} /></button>
            </form>

            <div className="mt-6 flex flex-wrap justify-center gap-x-5 gap-y-2 text-sm text-[#47685a]">
              {mode !== 'login' && <button onClick={() => setMode('login')} className="hover:underline">Voltar ao login</button>}
              {mode === 'login' && <><button onClick={() => setMode('register')} className="hover:underline">Criar conta</button><button onClick={() => setMode('reset')} className="hover:underline">Esqueci a senha</button></>}
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
