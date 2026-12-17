'use client'
import { useState, type FormEvent } from 'react'
import { isSunday, today } from '@/lib/dates'
import { TYPES, VENUE, type Service, type ServiceType } from '@/lib/types'
import { useData } from './data'
import { Modal } from './ui'
const preset = (t: ServiceType) => ({ type: t, name: TYPES[t], start_time: t === 'sunday' ? '09:00' : '18:30', venue: t === 'sunday' ? VENUE : '' })
export function ServiceForm({ onClose, onSaved }: { onClose(): void; onSaved?(s: Service): void }) {
  const d = useData(), [f, setF] = useState({ ...preset(isSunday(today()) ? 'sunday' : 'midweek'), service_date: today() }), [busy, setBusy] = useState(false)
  async function submit(e: FormEvent) { e.preventDefault(); setBusy(true); const s: Service = { ...f, name: f.name.trim(), id: crypto.randomUUID(), is_open: true, extra_count: 0 }; if (await d.addService(s)) { onSaved?.(s); onClose() } setBusy(false) }
  return <Modal title="Open a service" onClose={onClose}><form onSubmit={submit}><div className="fields"><label className="field">Kind<select value={f.type} onChange={e => setF(x => ({ ...x, ...preset(e.target.value as ServiceType) }))}>{(Object.keys(TYPES) as ServiceType[]).map(t => <option key={t} value={t}>{TYPES[t]}</option>)}</select></label><label className="field">Name<input required pattern=".*\S.*" maxLength={120} value={f.name} onChange={e => setF({ ...f, name: e.target.value })} /></label><label className="field">Date<input type="date" required value={f.service_date} onChange={e => setF({ ...f, service_date: e.target.value })} /></label><label className="field">Starts at<input type="time" required value={f.start_time} onChange={e => setF({ ...f, start_time: e.target.value })} /></label><label className="field wide">Venue<input maxLength={200} value={f.venue} onChange={e => setF({ ...f, venue: e.target.value })} /></label></div><div className="acts end"><button type="button" className="btn" onClick={onClose}>Cancel</button><button className="btn primary" disabled={busy}>Open for check-in</button></div></form></Modal>
}
