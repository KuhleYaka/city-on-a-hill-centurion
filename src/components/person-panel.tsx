'use client'
import { useState, type FormEvent } from 'react'
import { long, short, today } from '@/lib/dates'
import { AGES, STATUS, fullName, type Person } from '@/lib/types'
import { Attendance } from './charts'
import { useData } from './data'
import { PersonForm } from './person-form'
import { Icon, Modal, Tag } from './ui'
export function PersonPanel() {
  const d = useData(), p = d.open ? d.person(d.open) : undefined
  return p ? <Panel key={p.id} p={p} /> : null
}
function Panel({ p }: { p: Person }) {
  const d = useData(), [editing, setEditing] = useState(false), [confirm, setConfirm] = useState(false), [text, setText] = useState('')
  const visits = d.ix.attended.get(p.id) ?? [], family = p.household ? d.snap.people.filter(x => x.id !== p.id && x.household === p.household) : []
  const notes = d.snap.notes.filter(n => n.person_id === p.id).sort((a, b) => b.created_at.localeCompare(a.created_at)), phone = p.phone.replace(/\D/g, '').replace(/^0/, '27')
  async function save(e: FormEvent) {
    e.preventDefault(); if (!text.trim()) return
    if (await d.addNote(p.id, text.trim())) { setText(''); void d.editPerson(p.id, { last_contacted: today(), ...(p.stage === 'new' && p.status !== 'member' ? { stage: 'contacted' as const } : {}) }); d.toast('Note saved') }
  }
  const row = (l: string, v: React.ReactNode) => <><dt>{l}</dt><dd>{v || <span className="muted">Not given</span>}</dd></>
  if (editing) return <PersonForm person={p} onClose={() => setEditing(false)} />
  return <Modal title={fullName(p)} side onClose={() => d.setOpen('')}>
    <div className="acts"><Tag p={p} />{d.ix.awayIds.has(p.id) && <span className="tag away">Not back in three Sundays</span>}{p.group_name && <span className="tag">{p.group_name}</span>}</div>
    <section>{p.status === 'visitor' ? <><h3>Last 16 Sundays</h3>{d.ix.sundays.length > 0 && <Attendance row={p.id} n={16} list={d.ix.sundays} />}<p className="small muted">{visits.length} visit{visits.length === 1 ? '' : 's'}. Last came {visits.length ? long(visits.at(-1)!.service_date) : 'before this register began'}.</p></> : <p className="small muted">{STATUS[p.status]}s do not scan, so their Sundays are counted but not listed by name.{visits.length > 0 && ` Scanned ${visits.length} time${visits.length === 1 ? '' : 's'} as a visitor.`}</p>}</section>
    <div className="acts gap">{!d.sample && /^27[1-9]\d{8}$/.test(phone) && <a className="btn mint" href={`https://wa.me/${phone}`} target="_blank" rel="noreferrer"><Icon n="follow" />WhatsApp</a>}<button className="btn" onClick={() => setEditing(true)}>Edit details</button>{p.status !== 'member' && <button className="btn" onClick={() => { const was = { status: p.status, joined_on: p.joined_on, stage: p.stage }; void d.editPerson(p.id, { status: 'member', joined_on: today(), stage: 'done' }); d.toast(`${fullName(p)} is now a member`, 'Undo', () => void d.editPerson(p.id, was)) }}><Icon n="check" />Make a member</button>}</div>
    <dl>{row('Phone', p.phone)}{p.email && row('Email', p.email)}{row('Area', p.area)}{row('Age', AGES.find(a => a[0] === p.age_band)?.[1])}{p.guardian && row('Guardian', p.guardian)}{row('First visit', long(p.first_visit))}{p.joined_on && row('Member since', long(p.joined_on))}{row('Heard from', p.source)}{row('Agreed to be listed', p.consent ? 'Yes' : 'Not recorded')}{family.length > 0 && row('Household', family.map(x => <button key={x.id} className="link" onClick={() => d.setOpen(x.id)}>{x.first_name}</button>))}</dl>
    <form onSubmit={save}><h3><label htmlFor="note">Follow-up notes</label></h3><textarea id="note" value={text} onChange={e => setText(e.target.value)} placeholder="What did you talk about?" maxLength={4000} /><button className="btn" disabled={!text.trim()}>Save note</button></form>
    {notes.map(n => <div className="note" key={n.id}><p>{n.body}</p><span className="small muted">{short(n.created_at.slice(0, 10))}{n.author_name && ` by ${n.author_name}`}</span></div>)}
    {d.me.role === 'admin' && (confirm ? <div className="danger"><p>This removes their details, notes and attendance for good. Service totals stay the same.</p><div className="acts"><button className="btn red" onClick={async () => { const n = fullName(p); d.setOpen(''); if (await d.deletePerson(p.id)) d.toast(`${n} deleted`) }}>Delete for good</button><button className="btn" autoFocus onClick={() => setConfirm(false)}>Keep them</button></div></div> : <button className="btn text red-text" onClick={() => setConfirm(true)}>Delete this person</button>)}
  </Modal>
}
