import { ReactNode } from 'react';
import { Activity, CircleAlert, Droplets, Gauge, LoaderCircle, Power, ThermometerSun, Wifi, WifiOff } from 'lucide-react';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AppSnapshot, IrrigationCommand, isDeviceOnline, Sector, ValveState } from '../types';

interface Props {
  snapshot: AppSnapshot;
  selectedSector: Sector | null;
  now: number;
  onSelectSector: (id: string) => void;
  onCommand: (desiredState: ValveState) => void;
  busy: boolean;
}

const formatTime = (value: string) => new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' }).format(new Date(value));

function pendingFor(commands: IrrigationCommand[], deviceId?: string) {
  return commands.find(command => command.deviceId === deviceId && command.status === 'PENDING');
}

export function Dashboard({ snapshot, selectedSector, now, onSelectSector, onCommand, busy }: Props) {
  if (!snapshot.sectors.length || !selectedSector) {
    return <div className="rounded-3xl border border-dashed border-[#aac4b8] bg-white p-10 text-center"><Droplets className="mx-auto mb-4 text-[#3b7a62]" size={38} /><h2 className="text-xl font-bold text-[#19382e]">Cadastre seu primeiro setor</h2><p className="mt-2 text-[#61766d]">Associe um dispositivo para acompanhar leituras e controlar a irrigação.</p></div>;
  }

  const device = snapshot.devices.find(item => item.id === selectedSector.deviceId);
  const online = device ? isDeviceOnline(device, now) : false;
  const pending = pendingFor(snapshot.commands, device?.id);
  const readings = snapshot.readings.filter(item => item.deviceId === selectedSector.deviceId).slice(0, 20).reverse();
  const lastCommand = snapshot.commands.find(item => item.deviceId === selectedSector.deviceId);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div><p className="mb-1 text-sm font-semibold uppercase tracking-[.13em] text-[#4c7b67]">Visão geral</p><h2 className="text-2xl font-bold text-[#18392e]">{selectedSector.name}</h2><p className="mt-1 text-[#667b72]">{selectedSector.crop} · {selectedSector.area}</p></div>
        <select value={selectedSector.id} onChange={event => onSelectSector(event.target.value)} className="rounded-xl border border-[#cadbd3] bg-white px-4 py-3 text-[#294a3e] outline-none focus:border-[#36765d]">
          {snapshot.sectors.map(sector => <option value={sector.id} key={sector.id}>{sector.name}</option>)}
        </select>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Metric icon={<Gauge />} label="Umidade do solo" value={device ? `${device.humidity}%` : '—'} note={`Automação: ${selectedSector.automation.startThreshold}%–${selectedSector.automation.stopThreshold}%`} />
        <Metric icon={<ThermometerSun />} label="Temperatura" value={device ? `${device.temperature} °C` : '—'} note="Última telemetria" />
        <Metric icon={<Droplets />} label="Válvula confirmada" value={device?.valveState === 'OPEN' ? 'Aberta' : device ? 'Fechada' : '—'} note={pending ? `Solicitação: ${pending.desiredState === 'OPEN' ? 'abrir' : 'fechar'}` : 'Sem comando pendente'} highlight={device?.valveState === 'OPEN'} />
        <Metric icon={online ? <Wifi /> : <WifiOff />} label="Dispositivo" value={online ? 'Online' : 'Offline'} note={device ? `Visto às ${formatTime(device.lastSeenAt)}` : 'Sem telemetria'} danger={!online} />
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.5fr_.8fr]">
        <section className="rounded-3xl border border-[#dce8e1] bg-white p-5 shadow-sm sm:p-6">
          <div className="mb-6 flex items-center justify-between"><div><h3 className="font-bold text-[#19382e]">Histórico de umidade</h3><p className="text-sm text-[#71857c]">Últimas {readings.length} leituras</p></div><Activity className="text-[#3b7a62]" /></div>
          <div className="h-64">
            {readings.length ? <ResponsiveContainer width="100%" height="100%"><LineChart data={readings}><CartesianGrid strokeDasharray="3 3" stroke="#e4ece8" /><XAxis dataKey="recordedAt" tickFormatter={formatTime} stroke="#789086" fontSize={12} /><YAxis domain={[0, 100]} unit="%" stroke="#789086" fontSize={12} /><Tooltip labelFormatter={value => new Date(String(value)).toLocaleString('pt-BR')} formatter={value => [`${value}%`, 'Umidade']} /><Line type="monotone" dataKey="humidity" stroke="#2e7558" strokeWidth={3} dot={false} /></LineChart></ResponsiveContainer> : <div className="grid h-full place-items-center text-[#71857c]">Aguardando telemetria.</div>}
          </div>
        </section>

        <section className="rounded-3xl border border-[#dce8e1] bg-white p-5 shadow-sm sm:p-6">
          <h3 className="mb-1 font-bold text-[#19382e]">Controle manual</h3>
          <p className="mb-6 text-sm text-[#71857c]">O estado só muda após a confirmação do dispositivo.</p>
          <div className={`mb-5 rounded-2xl p-4 ${pending ? 'bg-amber-50 text-amber-800' : lastCommand?.status === 'FAILED' || lastCommand?.status === 'TIMEOUT' || lastCommand?.status === 'REJECTED' ? 'bg-red-50 text-red-700' : 'bg-[#f1f7f4] text-[#315847]'}`}>
            <div className="flex items-center gap-2 font-semibold">{pending ? <LoaderCircle className="animate-spin" size={18} /> : lastCommand?.status === 'FAILED' ? <CircleAlert size={18} /> : <Power size={18} />}{pending ? `Aguardando confirmação para ${pending.desiredState === 'OPEN' ? 'abrir' : 'fechar'}…` : lastCommand ? `Último comando: ${commandLabel(lastCommand)}` : 'Pronto para controlar'}</div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <button disabled={!online || busy || Boolean(pending) || device?.valveState === 'OPEN'} onClick={() => onCommand('OPEN')} className="rounded-xl bg-[#2e7558] px-4 py-3 font-semibold text-white transition hover:bg-[#245f47] disabled:cursor-not-allowed disabled:opacity-40">Abrir</button>
            <button disabled={!online || busy || Boolean(pending) || device?.valveState === 'CLOSED'} onClick={() => onCommand('CLOSED')} className="rounded-xl border border-[#b9cdc3] bg-white px-4 py-3 font-semibold text-[#294a3e] transition hover:bg-[#f1f7f4] disabled:cursor-not-allowed disabled:opacity-40">Fechar</button>
          </div>
          {!online && <p className="mt-4 flex items-start gap-2 text-sm text-red-700"><WifiOff className="mt-0.5 shrink-0" size={16} /> O controle é bloqueado enquanto o dispositivo está offline.</p>}
          <div className="mt-6 border-t border-[#e4ece8] pt-5 text-sm text-[#61766d]"><strong className="text-[#294a3e]">Modo automático:</strong> {selectedSector.automation.enabled ? 'Ativo' : 'Desativado'}<br />Abre em ≤ {selectedSector.automation.startThreshold}% e fecha em ≥ {selectedSector.automation.stopThreshold}%.</div>
        </section>
      </div>
    </div>
  );
}

function Metric({ icon, label, value, note, highlight, danger }: { icon: ReactNode; label: string; value: string; note: string; highlight?: boolean; danger?: boolean }) {
  return <article className="rounded-2xl border border-[#dce8e1] bg-white p-5 shadow-sm"><div className={`mb-4 inline-flex rounded-xl p-2.5 ${danger ? 'bg-red-50 text-red-600' : highlight ? 'bg-blue-50 text-blue-600' : 'bg-[#edf5f1] text-[#337158]'}`}>{icon}</div><p className="text-sm text-[#71857c]">{label}</p><p className={`my-1 text-2xl font-bold ${danger ? 'text-red-700' : 'text-[#19382e]'}`}>{value}</p><p className="text-xs text-[#7a8d84]">{note}</p></article>;
}

function commandLabel(command: IrrigationCommand) {
  const labels: Record<IrrigationCommand['status'], string> = { PENDING: 'pendente', ACKNOWLEDGED: 'confirmado', REJECTED: 'rejeitado', FAILED: 'falhou', TIMEOUT: 'sem resposta' };
  return `${command.desiredState === 'OPEN' ? 'abrir' : 'fechar'} — ${labels[command.status]}`;
}
