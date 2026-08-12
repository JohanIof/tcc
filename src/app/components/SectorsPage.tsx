import { FormEvent, ReactNode, useState } from 'react';
import { Cpu, MapPin, PencilLine, Plus, SlidersHorizontal, Sprout, X } from 'lucide-react';
import { AutomationConfig, DEFAULT_AUTOMATION, Sector, validateAutomation } from '../types';

interface Props {
  sectors: Sector[];
  onAdd: (sector: Omit<Sector, 'id'>) => Promise<void>;
  onAutomation: (sectorId: string, automation: AutomationConfig) => Promise<void>;
}

export function SectorsPage({ sectors, onAdd, onAutomation }: Props) {
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Sector | null>(null);

  return <div className="space-y-6">
    <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end"><div><p className="mb-1 text-sm font-semibold uppercase tracking-[.13em] text-[#4c7b67]">Configuração</p><h2 className="text-2xl font-bold text-[#18392e]">Setores de irrigação</h2><p className="mt-1 text-[#667b72]">Associe cada área cultivada a um dispositivo.</p></div><button onClick={() => setCreating(true)} className="flex items-center justify-center gap-2 rounded-xl bg-[#286149] px-4 py-3 font-semibold text-white hover:bg-[#1f4f3b]"><Plus size={19} /> Novo setor</button></div>
    {sectors.length ? <div className="grid gap-4 lg:grid-cols-2">{sectors.map(sector => <article key={sector.id} className="rounded-3xl border border-[#dce8e1] bg-white p-6 shadow-sm"><div className="mb-5 flex items-start justify-between"><div className="flex gap-3"><span className="rounded-xl bg-[#edf5f1] p-3 text-[#337158]"><Sprout /></span><div><h3 className="font-bold text-[#19382e]">{sector.name}</h3><p className="text-sm text-[#71857c]">{sector.crop}</p></div></div><button aria-label="Editar automação" onClick={() => setEditing(sector)} className="rounded-lg p-2 text-[#4c7061] hover:bg-[#edf5f1]"><PencilLine size={19} /></button></div><dl className="grid grid-cols-2 gap-3 text-sm"><Info icon={<MapPin size={16} />} label="Área" value={sector.area} /><Info icon={<Cpu size={16} />} label="Dispositivo" value={sector.deviceId} /></dl><div className={`mt-5 rounded-xl p-4 text-sm ${sector.automation.enabled ? 'bg-emerald-50 text-emerald-800' : 'bg-slate-50 text-slate-600'}`}><div className="mb-1 flex items-center gap-2 font-semibold"><SlidersHorizontal size={17} /> Automação {sector.automation.enabled ? 'ativa' : 'desativada'}</div><p>{sector.automation.startThreshold}% → {sector.automation.stopThreshold}% · máximo {sector.automation.maxDurationSeconds}s</p></div></article>)}</div> : <div className="rounded-3xl border border-dashed border-[#aac4b8] bg-white p-10 text-center text-[#61766d]">Nenhum setor cadastrado.</div>}
    {creating && <SectorDialog onClose={() => setCreating(false)} onSave={async value => { await onAdd(value); setCreating(false); }} />}
    {editing && <AutomationDialog sector={editing} onClose={() => setEditing(null)} onSave={async value => { await onAutomation(editing.id, value); setEditing(null); }} />}
  </div>;
}

function Info({ icon, label, value }: { icon: ReactNode; label: string; value: string }) {
  return <div className="rounded-xl bg-[#f7faf8] p-3"><dt className="mb-1 flex items-center gap-1.5 text-[#7a8d84]">{icon}{label}</dt><dd className="truncate font-medium text-[#294a3e]">{value}</dd></div>;
}

function Dialog({ title, children, onClose }: { title: string; children: ReactNode; onClose: () => void }) {
  return <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 grid place-items-end bg-black/45 p-0 sm:place-items-center sm:p-5" onMouseDown={event => event.target === event.currentTarget && onClose()}><section className="max-h-[92vh] w-full overflow-y-auto rounded-t-3xl bg-white p-6 shadow-2xl sm:max-w-lg sm:rounded-3xl"><div className="mb-6 flex items-center justify-between"><h3 className="text-xl font-bold text-[#19382e]">{title}</h3><button onClick={onClose} className="rounded-lg p-2 text-[#61766d] hover:bg-[#edf5f1]"><X /></button></div>{children}</section></div>;
}

function SectorDialog({ onClose, onSave }: { onClose: () => void; onSave: (sector: Omit<Sector, 'id'>) => Promise<void> }) {
  const [form, setForm] = useState({ name: '', crop: '', area: '', deviceId: '' });
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent) { event.preventDefault(); setBusy(true); try { await onSave({ ...form, deviceId: form.deviceId.trim().toUpperCase(), automation: { ...DEFAULT_AUTOMATION } }); } finally { setBusy(false); } }
  return <Dialog title="Novo setor" onClose={onClose}><form onSubmit={submit} className="space-y-4"><Field label="Nome do setor" value={form.name} onChange={name => setForm(value => ({ ...value, name }))} placeholder="Ex.: Horta principal" /><Field label="Cultivo" value={form.crop} onChange={crop => setForm(value => ({ ...value, crop }))} placeholder="Ex.: Alface e cheiro-verde" /><Field label="Área" value={form.area} onChange={area => setForm(value => ({ ...value, area }))} placeholder="Ex.: 120 m²" /><Field label="Identificador do dispositivo" value={form.deviceId} onChange={deviceId => setForm(value => ({ ...value, deviceId }))} placeholder="Ex.: SIM-001" /><button disabled={busy} className="mt-2 w-full rounded-xl bg-[#286149] px-4 py-3.5 font-semibold text-white disabled:opacity-60">{busy ? 'Salvando...' : 'Cadastrar setor'}</button></form></Dialog>;
}

function AutomationDialog({ sector, onClose, onSave }: { sector: Sector; onClose: () => void; onSave: (automation: AutomationConfig) => Promise<void> }) {
  const [automation, setAutomation] = useState({ ...sector.automation });
  const [busy, setBusy] = useState(false);
  const error = validateAutomation(automation);
  async function submit(event: FormEvent) { event.preventDefault(); if (error) return; setBusy(true); try { await onSave(automation); } finally { setBusy(false); } }
  return <Dialog title={`Automação · ${sector.name}`} onClose={onClose}><form onSubmit={submit} className="space-y-5"><label className="flex items-center justify-between rounded-xl bg-[#f2f7f4] p-4 font-medium text-[#294a3e]">Ativar irrigação automática<input type="checkbox" checked={automation.enabled} onChange={event => setAutomation(value => ({ ...value, enabled: event.target.checked }))} className="h-5 w-5 accent-[#286149]" /></label><NumberField label="Abrir quando a umidade for igual ou menor que" suffix="%" value={automation.startThreshold} onChange={startThreshold => setAutomation(value => ({ ...value, startThreshold }))} min={0} max={99} /><NumberField label="Fechar quando a umidade for igual ou maior que" suffix="%" value={automation.stopThreshold} onChange={stopThreshold => setAutomation(value => ({ ...value, stopThreshold }))} min={1} max={100} /><NumberField label="Duração máxima de segurança" suffix="segundos" value={automation.maxDurationSeconds} onChange={maxDurationSeconds => setAutomation(value => ({ ...value, maxDurationSeconds }))} min={10} max={3600} />{error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}<button disabled={busy || Boolean(error)} className="w-full rounded-xl bg-[#286149] px-4 py-3.5 font-semibold text-white disabled:opacity-50">{busy ? 'Salvando...' : 'Salvar automação'}</button></form></Dialog>;
}

function Field({ label, value, onChange, placeholder }: { label: string; value: string; onChange: (value: string) => void; placeholder: string }) {
  return <label className="block text-sm font-medium text-[#294a3e]">{label}<input required value={value} onChange={event => onChange(event.target.value)} placeholder={placeholder} className="mt-2 w-full rounded-xl border border-[#cfddd6] px-3.5 py-3 outline-none focus:border-[#36765d] focus:ring-4 focus:ring-[#36765d]/10" /></label>;
}

function NumberField({ label, suffix, value, onChange, min, max }: { label: string; suffix: string; value: number; onChange: (value: number) => void; min: number; max: number }) {
  return <label className="block text-sm font-medium text-[#294a3e]">{label}<span className="mt-2 flex overflow-hidden rounded-xl border border-[#cfddd6] focus-within:border-[#36765d] focus-within:ring-4 focus-within:ring-[#36765d]/10"><input required type="number" min={min} max={max} value={value} onChange={event => onChange(Number(event.target.value))} className="min-w-0 flex-1 px-3.5 py-3 outline-none" /><span className="grid place-items-center bg-[#f2f7f4] px-3 text-sm text-[#61766d]">{suffix}</span></span></label>;
}
