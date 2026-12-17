'use client'
import { useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { short, time } from '@/lib/dates'
import { searchPeople } from '@/lib/search'
import { fullName } from '@/lib/types'
import { welcomeUrl } from '@/lib/welcome-url'
import { useData } from '@/components/data'
import { PersonForm } from '@/components/person-form'
import { Qr } from '@/components/qr'
import { ServiceForm } from '@/components/service-form'
import { Avatar, Icon, PageHead } from '@/components/ui'

export default function CheckIn() {
  const d = useData(), open = d.ix.services.filter(s => s.is_open), [chosen, setChosen] = useState(''), s = open.find(x => x.id === chosen) ?? open.at(-1)
  const [q, setQ] = useState(''), [form, setForm] = useState<'visitor' | 'service' | null>(null), screen = useRef<HTMLDivElement>(null)
  const at = new Map(d.snap.checkins.filter(c => c.service_id === s?.id).map(c => [c.person_id, c.checked_in_at]))
  // Members and regulars are in the headcount, so checking them in by name would count them twice.
  const hits = q.trim().length > 1 ? searchPeople(d.snap.people.filter(p => p.status === 'visitor' || at.has(p.id)), q) : []
  const dialogs = <>{form === 'service' && <ServiceForm onClose={() => setForm(null)} onSaved={x => setChosen(x.id)} />}{form === 'visitor' && s && <PersonForm service={{ id: s.id, date: s.service_date }} typed={q} onClose={() => setForm(null)} onSaved={p => { setQ(''); d.toast(`${fullName(p)} is checked in`) }} />}</>
  if (!s) return <><PageHead title="Check-in" /><div className="panel empty"><h2>No service is open</h2><p>Open today&rsquo;s service so that visitors can scan the welcome code.</p><button className="btn primary" onClick={() => setForm('service')}><Icon n="plus" />Open a service</button></div>{dialogs}</>
  const url = welcomeUrl(), qr = <Qr text={url} label="Welcome QR code for visitors" />, arrived = [...at].filter(([id]) => d.person(id)).sort((a, b) => b[1].localeCompare(a[1]))
  return <><PageHead title="Check-in" text={`${s.name}, ${short(s.service_date)} at ${s.start_time}${s.venue ? `. ${s.venue}` : ''}`}>{open.length > 1 && <select aria-label="Service" value={s.id} onChange={e => setChosen(e.target.value)}>{open.map(x => <option key={x.id} value={x.id}>{x.name}, {short(x.service_date)}</option>)}</select>}<button className="btn" onClick={() => setForm('service')}><Icon n="plus" />Open a service</button><button className="btn" onClick={() => { void d.editService(s.id, { is_open: false }); d.toast(`${s.name} finished with ${s.total} people`, 'Reopen', () => void d.editService(s.id, { is_open: true })) }}>Finish service</button></PageHead>
    <div className="split checkin"><div><section className="desk welcome"><div className="welcome-qr" ref={screen}>{qr}<p className="on-screen">New here? Scan to say hello.</p></div><div><h2>Visitors scan this</h2><p>It opens a short form on their own phone. Members do not scan anything.</p><div className="acts"><button className="btn mint" onClick={() => void screen.current?.requestFullscreen?.().catch(() => d.toast('This browser does not allow full screen. Print the poster instead.'))}><Icon n="scan" />Show full screen</button><button className="btn ghost" onClick={() => window.print()}><Icon n="print" />Print poster</button><a className="btn ghost" href={url} target="_blank" rel="noreferrer">Open the form</a></div></div></section>
      <section className="panel by-hand"><h2>No phone? Check them in here</h2><div className="acts"><input type="search" value={q} aria-label="Find a visitor who has been before" placeholder="Name of a visitor who has been before" autoComplete="off" onChange={e => setQ(e.target.value)} /><button className="btn primary" onClick={() => setForm('visitor')}><Icon n="plus" />New visitor</button></div>
        {q.trim().length > 1 && <>{hits.slice(0, 6).map(p => <div className="row" key={p.id}><Avatar p={p} /><div className="grow"><b>{fullName(p)}</b><small>{[p.area, p.first_visit && `first came ${short(p.first_visit)}`].filter(Boolean).join(', ')}</small></div>{at.has(p.id) ? <span className="tag regular">Here</span> : <button className="btn" onClick={() => { d.checkIn(s.id, [p.id]); setQ(''); d.toast(`${fullName(p)} is checked in`) }}>Check in</button>}</div>)}{hits.length > 6 && <p className="small muted">{hits.length - 6} more. Keep typing to narrow it down.</p>}{!hits.length && <p className="empty">No visitor matches that. Members and regulars belong in the headcount.</p>}</>}</section></div>
      <div><section className="panel tally"><strong>{s.total}</strong><p>people here<br /><b>{s.firstTime}</b> first-time, <b>{s.returning}</b> returning, <b>{s.members}</b> members</p></section>
        <Headcount key={`${s.id}/${s.extra_count}`} value={s.extra_count} onAdd={n => d.adjustExtra(s.id, n)} />
        <section className="panel arrivals"><div className="panel-head"><h2>Visitors today</h2></div>{arrived.slice(0, 10).map(([id, t]) => { const p = d.person(id)!; return <div className="row" key={id}><span className="num muted">{time(t)}</span><div className="grow"><button className="link" onClick={() => d.setOpen(id)}>{fullName(p)}</button></div>{p.first_visit === s.service_date && <span className="tag visitor">First time</span>}<button className="icon-btn" aria-label={`Undo check-in for ${fullName(p)}`} onClick={() => d.undoCheckIn(s.id, id)}><Icon n="x" /></button></div> })}{arrived.length > 10 && <p className="small muted">and {arrived.length - 10} earlier</p>}{!arrived.length && <p className="empty">Names appear here as visitors scan.</p>}</section></div></div>
    {createPortal(<div className="print-sheet">{/* eslint-disable-next-line @next/next/no-img-element */}<img src="/logo-navy.png" alt="" /><h1>New here?</h1><p>Scan with your phone camera to say hello.</p>{qr}<b>City on a Hill Centurion</b></div>, document.body)}{dialogs}</>
}
/** The box keeps what is typed until Enter or leaving it, then sends only the difference. */
function Headcount({ value, onAdd }: { value: number; onAdd(n: number): void }) {
  const [text, setText] = useState(String(value)), save = () => { const n = Math.min(10000, Math.max(0, Math.round(Number(text)))); if (text.trim() && !isNaN(n) && n !== value) onAdd(n - value); else setText(String(value)) }
  return <section className="panel headcount"><div><h2>Members in the room</h2><p className="small muted">Count members and regulars. Leave out visitors who scanned.</p></div><div className="acts"><div className="stepper"><button className="icon-btn" aria-label="One fewer" disabled={!value} onClick={() => onAdd(-1)}><Icon n="minus" /></button><input aria-label="Members in the room" inputMode="numeric" value={text} onChange={e => setText(e.target.value.replace(/\D/g, ''))} onBlur={save} onKeyDown={e => { if (e.key === 'Enter') save() }} /><button className="icon-btn" aria-label="One more" onClick={() => onAdd(1)}><Icon n="plus" /></button></div><button className="btn small-btn" onClick={() => onAdd(10)}>Add 10</button></div></section>
}
