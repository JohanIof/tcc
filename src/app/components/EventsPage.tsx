import { AlertTriangle, CheckCircle2, Clock3, Droplets, Radio, WifiOff } from 'lucide-react';
import { AppSnapshot, IrrigationEvent } from '../types';

export function EventsPage({ snapshot }: { snapshot: AppSnapshot }) {
  const entries = [
    ...snapshot.events.map(event => ({ ...event, category: 'event' as const })),
    ...snapshot.commands.map(command => ({ id: command.id, deviceId: command.deviceId, type: command.status, message: `${command.source === 'MANUAL' ? 'Comando manual' : 'Comando automático'} para ${command.desiredState === 'OPEN' ? 'abrir' : 'fechar'} a válvula: ${statusLabel(command.status)}.`, createdAt: command.createdAt, category: 'command' as const })),
  ].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return <div className="space-y-6"><div><p className="mb-1 text-sm font-semibold uppercase tracking-[.13em] text-[#4c7b67]">Rastreabilidade</p><h2 className="text-2xl font-bold text-[#18392e]">Eventos e comandos</h2><p className="mt-1 text-[#667b72]">Registro das decisões automáticas, confirmações e falhas.</p></div><section className="overflow-hidden rounded-3xl border border-[#dce8e1] bg-white shadow-sm">{entries.length ? entries.map((entry, index) => <article key={`${entry.category}-${entry.id}`} className={`flex gap-4 p-5 sm:p-6 ${index ? 'border-t border-[#e4ece8]' : ''}`}><span className={`mt-0.5 grid h-10 w-10 shrink-0 place-items-center rounded-xl ${colorFor(entry.type)}`}>{iconFor(entry.type)}</span><div className="min-w-0 flex-1"><div className="flex flex-col justify-between gap-1 sm:flex-row"><strong className="text-[#294a3e]">{entry.deviceId}</strong><time className="text-xs text-[#7a8d84]">{new Date(entry.createdAt).toLocaleString('pt-BR')}</time></div><p className="mt-1 text-sm leading-relaxed text-[#61766d]">{entry.message}</p></div></article>) : <div className="p-10 text-center text-[#71857c]">Nenhum evento registrado até agora.</div>}</section></div>;
}

function statusLabel(status: string) { return ({ PENDING: 'aguardando confirmação', ACKNOWLEDGED: 'confirmado', REJECTED: 'rejeitado', FAILED: 'falhou', TIMEOUT: 'sem resposta' } as Record<string, string>)[status] ?? status; }
function iconFor(type: string) { if (type === 'PENDING') return <Clock3 size={19} />; if (type === 'ACKNOWLEDGED') return <CheckCircle2 size={19} />; if (type === 'DEVICE_OFFLINE') return <WifiOff size={19} />; if (type.includes('IRRIGATION')) return <Droplets size={19} />; if (type === 'LOW_HUMIDITY') return <Radio size={19} />; return <AlertTriangle size={19} />; }
function colorFor(type: IrrigationEvent['type'] | string) { if (type === 'ACKNOWLEDGED') return 'bg-emerald-50 text-emerald-700'; if (type === 'PENDING') return 'bg-amber-50 text-amber-700'; if (type.includes('FAILED') || type === 'REJECTED' || type === 'TIMEOUT' || type === 'DEVICE_OFFLINE') return 'bg-red-50 text-red-700'; return 'bg-blue-50 text-blue-700'; }
