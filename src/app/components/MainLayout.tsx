import { useEffect, useMemo, useState } from 'react';
import { BellRing, Droplets, LayoutDashboard, LogOut, Menu, Sprout, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { Dashboard } from './Dashboard';
import { EventsPage } from './EventsPage';
import { SectorsPage } from './SectorsPage';
import { authService } from '../services/authService';
import { irrigationService } from '../services/irrigationService';
import { AppSnapshot, AutomationConfig, Sector, SessionUser, ValveState } from '../types';

const emptySnapshot: AppSnapshot = { sectors: [], devices: [], readings: [], commands: [], events: [] };

export function MainLayout({ user, page }: { user: SessionUser; page: 'dashboard' | 'sectors' | 'events' }) {
  const [snapshot, setSnapshot] = useState<AppSnapshot>(emptySnapshot);
  const [loaded, setLoaded] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [selectedSectorId, setSelectedSectorId] = useState('');
  const [busy, setBusy] = useState(false);
  const [clock, setClock] = useState(Date.now());

  useEffect(() => irrigationService.subscribe(user.uid, value => { setSnapshot(value); setLoaded(true); }), [user.uid]);
  useEffect(() => { const timer = window.setInterval(() => setClock(Date.now()), 3000); return () => window.clearInterval(timer); }, []);
  useEffect(() => { if (!selectedSectorId && snapshot.sectors[0]) setSelectedSectorId(snapshot.sectors[0].id); }, [selectedSectorId, snapshot.sectors]);

  const selectedSector = useMemo(() => snapshot.sectors.find(sector => sector.id === selectedSectorId) ?? snapshot.sectors[0] ?? null, [selectedSectorId, snapshot.sectors]);
  const nav = [
    { page: 'dashboard', label: 'Painel', icon: LayoutDashboard, href: '/dashboard' },
    { page: 'sectors', label: 'Setores', icon: Sprout, href: '/sectors' },
    { page: 'events', label: 'Eventos', icon: BellRing, href: '/events' },
  ] as const;

  async function logout() {
    await authService.logout();
    window.location.assign('/login');
  }

  async function sendCommand(desiredState: ValveState) {
    if (!selectedSector) return;
    setBusy(true);
    try {
      await irrigationService.sendCommand(selectedSector.deviceId, desiredState);
      toast.success('Comando enviado. Aguardando confirmação do dispositivo.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Falha ao enviar o comando.');
    } finally {
      setBusy(false);
    }
  }

  async function addSector(input: Omit<Sector, 'id'>) {
    try { await irrigationService.addSector(user.uid, input); toast.success('Setor cadastrado.'); }
    catch (error) { toast.error(error instanceof Error ? error.message : 'Não foi possível cadastrar o setor.'); throw error; }
  }

  async function updateAutomation(sectorId: string, automation: AutomationConfig) {
    try { await irrigationService.updateAutomation(user.uid, sectorId, automation); toast.success('Automação atualizada.'); }
    catch (error) { toast.error(error instanceof Error ? error.message : 'Não foi possível salvar a automação.'); throw error; }
  }

  if (!loaded) return <div className="min-h-screen grid place-items-center bg-[#f5f8f6] text-[#2d5a4a]"><div className="flex items-center gap-3 font-medium"><span className="h-5 w-5 animate-spin rounded-full border-2 border-current border-t-transparent" /> Sincronizando dados...</div></div>;

  return (
    <div className="min-h-screen bg-[#f5f8f6] text-[#19382e]">
      <header className="sticky top-0 z-40 border-b border-[#d8e5de] bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-3"><button aria-label="Abrir menu" onClick={() => setMenuOpen(value => !value)} className="rounded-lg p-2 hover:bg-[#edf5f1] md:hidden">{menuOpen ? <X /> : <Menu />}</button><Link to="/dashboard" className="flex items-center gap-2 font-bold text-[#1f513e]"><span className="grid h-9 w-9 place-items-center rounded-xl bg-[#286149] text-white"><Droplets size={22} /></span><span className="hidden sm:inline">IrrigaFácil</span></Link>{irrigationService.isDemo && <span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700">Demonstração</span>}</div>
          <nav className="hidden items-center gap-1 md:flex">{nav.map(item => <NavLink key={item.page} active={page === item.page} {...item} />)}</nav>
          <div className="flex items-center gap-2"><span className="hidden max-w-48 truncate text-sm text-[#61766d] lg:block">{user.email}</span><button aria-label="Sair" title="Sair" onClick={logout} className="rounded-lg p-2.5 text-[#557166] hover:bg-[#edf5f1] hover:text-[#1f513e]"><LogOut size={20} /></button></div>
        </div>
        {menuOpen && <nav className="border-t border-[#e4ece8] bg-white p-3 md:hidden">{nav.map(item => <NavLink key={item.page} active={page === item.page} {...item} mobile onNavigate={() => setMenuOpen(false)} />)}</nav>}
      </header>
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
        {page === 'dashboard' && <Dashboard snapshot={snapshot} selectedSector={selectedSector} now={clock} onSelectSector={setSelectedSectorId} onCommand={sendCommand} busy={busy} />}
        {page === 'sectors' && <SectorsPage sectors={snapshot.sectors} onAdd={addSector} onAutomation={updateAutomation} />}
        {page === 'events' && <EventsPage snapshot={snapshot} />}
      </main>
    </div>
  );
}

function NavLink({ href, label, icon: Icon, active, mobile, onNavigate }: { href: string; label: string; icon: typeof LayoutDashboard; active: boolean; mobile?: boolean; onNavigate?: () => void }) {
  return <Link to={href} onClick={onNavigate} className={`flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition ${mobile ? 'mb-1 w-full' : ''} ${active ? 'bg-[#e7f1ec] text-[#225c44]' : 'text-[#61766d] hover:bg-[#f1f6f3] hover:text-[#294a3e]'}`}><Icon size={19} />{label}</Link>;
}
