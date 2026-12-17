'use client'
import { useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { newCode } from '@/lib/codes'
import { today } from '@/lib/dates'
import { AGES, SOURCES, STATUS, isMinor, type Person } from '@/lib/types'
import { useData } from './data'
import { Modal } from './ui'
const Field = ({ label, wide, children }: { label: string; wide?: boolean; children: ReactNode }) => <label className={`field ${wide ? 'wide' : ''}`}>{label}{children}</label>
const BLANK = { first_name: '', last_name: '', phone: '', email: '', area: '', age_band: '', household: '', status: 'visitor', stage: 'new', first_visit: null, joined_on: null, source: '', group_name: '', guardian: '', consent: false, last_contacted: null } satisfies Omit<Person, 'id' | 'code'>

/** With `service`, registers a first-time visitor and checks them in. */
export function PersonForm({ person, service, typed = '', onClose, onSaved }: { person?: Person; service?: { id: string; date: string }; typed?: string; onClose(): void; onSaved?(p: Person): void }) {
  const d = useData(), cap = (s = '') => s.replace(/^./, c => c.toUpperCase()), [a, ...b] = /\d/.test(typed) ? [''] : typed.trim().split(/\s+/)
  const [f, setF] = useState<Omit<Person, 'id' | 'code'>>(() => person ?? { ...BLANK, first_name: cap(a), last_name: cap(b.join(' ')) }), [error, setError] = useState(''), [busy, setBusy] = useState(false)
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF(x => ({ ...x, [k]: v }))
  const known = useMemo(() => { const u = (k: 'area' | 'group_name' | 'household') => [...new Set(d.snap.people.map(p => p[k]).filter(Boolean))].sort(); return { area: u('area'), group: u('group_name'), house: u('household') } }, [d.snap.people])
  async function submit(e: FormEvent) {
    e.preventDefault(); const v = { ...f, first_name: f.first_name.trim(), last_name: f.last_name.trim() }
    if (!v.first_name || !v.last_name) return setError('Add a first name and a surname.')
    if (isMinor(v.age_band) && !v.guardian.trim()) return setError('Add a parent or guardian for anyone under 18.')
    if (!v.consent && !person) return setError('Ask if they agree to be on the register, then tick the box.')
    if (!isMinor(v.age_band)) v.guardian = ''
    if (v.status === 'member' && !v.joined_on && person?.status !== 'member') v.joined_on = today()
    setBusy(true)
    if (person) { if (await d.editPerson(person.id, v)) { d.toast('Saved'); onClose() } }
    else {
      const p: Person = { ...v, id: crypto.randomUUID(), code: newCode(), first_visit: service ? service.date : v.first_visit }
      if (await d.addPeople([p])) { if (service) d.checkIn(service.id, [p.id]); else d.toast(`${p.first_name} added`); onSaved?.(p); onClose() }
    }
    setBusy(false)
  }
  const text = (k: 'first_name' | 'last_name' | 'phone' | 'email' | 'area' | 'household' | 'group_name' | 'guardian', label: string, x: React.InputHTMLAttributes<HTMLInputElement> = {}) => <Field label={label} wide={k === 'guardian'}><input value={f[k]} onChange={e => set(k, e.target.value)} autoComplete="off" maxLength={k === 'phone' ? 40 : 100} {...x} /></Field>
  return <Modal title={person ? 'Edit details' : service ? 'New visitor' : 'Add a person'} onClose={onClose}><form onSubmit={submit} noValidate><div className="fields">
    {text('first_name', 'First name', { autoFocus: true })}{text('last_name', 'Surname')}{text('phone', 'Cell number', { type: 'tel' })}
    <Field label="Age"><select value={f.age_band} onChange={e => set('age_band', e.target.value)}><option value="">Choose</option>{AGES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
    {isMinor(f.age_band) && text('guardian', 'Parent or guardian, with their number')}
    {text('area', 'Area', { list: 'areas' })}<Field label="How did they hear about us?"><select value={f.source} onChange={e => set('source', e.target.value)}><option value="">Choose</option>{[...new Set([...SOURCES, f.source].filter(Boolean))].map(s => <option key={s}>{s}</option>)}</select></Field>
    {text('household', 'Household', { list: 'houses' })}
    {!service && <>{text('email', 'Email', { type: 'email' })}<Field label="Status"><select value={f.status} onChange={e => set('status', e.target.value as Person['status'])}>{Object.entries(STATUS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>{text('group_name', 'Community group', { list: 'groups' })}<Field label="First visit"><input type="date" value={f.first_visit ?? ''} onChange={e => set('first_visit', e.target.value || null)} /></Field><Field label="Member since"><input type="date" value={f.joined_on ?? ''} onChange={e => set('joined_on', e.target.value || null)} /></Field></>}
    <label className="tick wide"><input type="checkbox" checked={f.consent} onChange={e => set('consent', e.target.checked)} /><span>They agree that the church keeps these details and contacts them. For anyone under 18, their parent or guardian agrees.</span></label></div>
    {([['areas', known.area], ['groups', known.group], ['houses', known.house]] as const).map(([id, l]) => <datalist key={id} id={id}>{l.map(v => <option key={v} value={v} />)}</datalist>)}
    {error && <p className="error" role="alert">{error}</p>}<div className="acts end"><button type="button" className="btn" onClick={onClose}>Cancel</button><button className="btn primary" disabled={busy}>{service ? 'Register and check in' : 'Save'}</button></div></form></Modal>
}
