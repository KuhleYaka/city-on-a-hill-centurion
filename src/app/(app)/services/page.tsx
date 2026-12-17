'use client'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { long } from '@/lib/dates'
import { TYPES } from '@/lib/types'
import { useData } from '@/components/data'
import { ServiceForm } from '@/components/service-form'
import { Icon, PageHead } from '@/components/ui'
export default function Services() {
  const d = useData(), router = useRouter(), [form, setForm] = useState(false), [n, setN] = useState(20), list = [...d.ix.services].reverse()
  return <><PageHead title="Services" text="Every service in the last year, newest first."><button className="btn primary" onClick={() => setForm(true)}><Icon n="plus" />Open a service</button></PageHead><section className="panel table">{list.length ? <table><thead><tr><th>Service</th><th>Date</th><th className="wide-only">Kind</th><th className="right">Total</th><th className="right wide-only">First-time</th><th className="right">Status</th></tr></thead><tbody>{list.slice(0, n).map(s => <tr key={s.id}><td><b>{s.name}</b><small className="wide-only muted">{s.venue}</small></td><td>{long(s.service_date)}</td><td className="wide-only">{TYPES[s.type]}</td><td className="right"><b>{s.total}</b></td><td className="right wide-only">{s.firstTime}</td><td className="right">{s.is_open ? <button className="btn mint" onClick={() => router.push('/check-in')}>Open</button> : <button className="btn" onClick={() => void d.editService(s.id, { is_open: true }).then(ok => ok && d.toast(`${s.name}, ${long(s.service_date)} reopened`, 'Finish again', () => void d.editService(s.id, { is_open: false })))}>Reopen</button>}</td></tr>)}</tbody></table> : <p className="empty">No services yet. Open the first one to start checking people in.</p>}{list.length > n && <div className="center"><button className="btn" onClick={() => setN(n + 20)}>Show more</button></div>}</section>{form && <ServiceForm onClose={() => setForm(false)} onSaved={() => router.push('/check-in')} />}</>
}
