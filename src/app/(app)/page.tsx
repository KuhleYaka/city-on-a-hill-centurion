'use client'
import Link from 'next/link'
import { useState, type ReactNode } from 'react'
import { overview, percent } from '@/lib/analytics'
import { addDays, daysBetween, isSunday, long, short, today } from '@/lib/dates'
import { VENUE, fullName } from '@/lib/types'
import { Gauge, Pills } from '@/components/charts'
import { useData } from '@/components/data'
import { Avatar, Icon, PageHead, Segmented } from '@/components/ui'

function Kpi({ title, value, href, go, hero, children }: { title: string; value: ReactNode; href: string; go: string; hero?: boolean; children: ReactNode }) {
  return <article className={`kpi ${hero ? 'hero-card' : ''}`}><h2>{title}</h2><Link href={href} className="go" aria-label={go}><Icon n="arrow" /></Link><strong>{value}</strong><p>{children}</p></article>
}
export default function Overview() {
  const d = useData(), [weeks, setWeeks] = useState(8), o = overview(d.ix), open = d.ix.services.filter(s => s.is_open).at(-1)
  if (!d.snap.people.length) return <><PageHead title="Overview" /><div className="panel empty"><h2>Your register is empty</h2><p>Add your first person, or import the list you already keep. Attendance and growth fill in as you check people in.</p><div className="acts"><Link className="btn primary" href="/people">Go to People</Link></div></div></>
  const total = d.ix.toContact.length + d.ix.away.length, due = [...d.ix.toContact.slice(0, 3).map(r => ({ p: r.p, text: `First visit ${short(r.p.first_visit)}${r.p.source ? `, ${r.p.source.toLowerCase()}` : ''}`, away: false })), ...d.ix.away.slice(0, 3).map(a => ({ p: a.p, text: `Last seen ${short(a.seen)}, came ${a.came} of ${a.of} before`, away: true }))]
  const trend = (now: number, was: number) => was ? <><em className={now >= was ? 'up' : 'down'}>{now >= was ? '+' : '−'}{Math.abs(Math.round(now) - Math.round(was))}</em>on the month before</> : 'Needs eight Sundays to compare'
  const t = today(), sunday = isSunday(t) ? t : Array.from({ length: 7 }, (_, i) => addDays(t, i)).find(isSunday)!
  const [all, back, four, members] = o.funnel.map(f => f[1]), regular = Math.max(0, four - members), few = Math.max(0, back - Math.max(four, members))
  return <><PageHead title="Overview" text={o.change === null ? 'Trends appear after eight Sundays.' : o.change > 1 ? `Sundays are up ${o.change}% on the month before.` : o.change < -1 ? `Sundays are down ${-o.change}% on the month before.` : 'Sunday attendance is holding steady.'}><Link className="btn primary" href="/check-in"><Icon n="scan" />Check people in</Link><Link className="btn" href="/people"><Icon n="people" />See everyone</Link></PageHead>
    <div className="bento">
      <Kpi hero title="Last Sunday" value={o.last?.total ?? 0} href="/services" go="See all services">{o.last ? `${long(o.last.service_date)}, ${o.last.firstTime} first-time` : 'No service yet'}</Kpi>
      <Kpi title="Four-week average" value={Math.round(o.average)} href="/insights" go="See attendance insights">{trend(o.average, o.previous)}</Kpi>
      <Kpi title="First-time visitors" value={o.firstTimers} href="/follow-up" go="Follow up visitors">{trend(o.firstTimers, o.previousFirstTimers)}</Kpi>
      <Kpi title="Came back" value={o.returnRate === null ? '–' : `${o.returnRate}%`} href="/insights" go="See who stays">of visitors, within four weeks</Kpi>
      <section className="panel b-chart"><div className="panel-head"><h2>Sunday attendance</h2><Segmented label="Period" value={weeks} onChange={setWeeks} options={[[8, '8 weeks'], [26, '26 weeks'], [52, 'A year']]} /></div>{d.ix.sundays.length ? <Pills list={d.ix.sundays.slice(-weeks)} /> : <p className="empty">Finish your first Sunday service to see it here.</p>}<div className="legend"><span className="members">Members</span><span className="returning">Regulars</span><span className="first">First-time</span><span className="extra">Not scanned</span></div></section>
      <section className="panel b-next"><h2>{open ? 'Happening now' : 'Next service'}</h2><strong>{open ? open.name : 'Sunday gathering'}</strong><p>{open ? `${short(open.service_date)} at ${open.start_time}${open.venue ? `. ${open.venue}` : ''}` : `${long(sunday)} at 09:00. ${VENUE}`}</p><div className="big">{open ? open.total : daysBetween(t, sunday)}<small>{open ? 'people checked in so far' : `day${daysBetween(t, sunday) === 1 ? '' : 's'} to go`}</small></div><Link className="btn primary" href="/check-in"><Icon n="scan" />{open ? 'Go to check-in' : 'Open check-in'}</Link></section>
      <div className="b-side"><section className="panel"><div className="panel-head"><h2>Services</h2><Link className="btn outline small-btn" href="/services"><Icon n="plus" />New</Link></div>{[...d.ix.services].reverse().slice(0, 5).map((s, i) => <div className="svc" key={s.id}><span className={`mark m${i % 4}`} aria-hidden="true"><Icon n="calendar" /></span><div className="grow"><b>{s.name}</b><small>{long(s.service_date)}</small></div><b className="num">{s.total}</b></div>)}</section>
        <section className="dark-card rings"><h2>New members</h2><strong>{o.joined}</strong><p>in the last 90 days</p></section></div>
      <section className="panel b-people"><div className="panel-head"><h2>Contact this week</h2>{total > 0 && <Link className="btn outline small-btn" href="/follow-up">See all {total}</Link>}</div>{due.map(({ p, text, away }) => <div className="row" key={p.id}><Avatar p={p} /><div className="grow"><button className="link" onClick={() => d.setOpen(p.id)}>{fullName(p)}</button><small>{text}</small></div><span className={`tag ${away ? 'away' : 'visitor'}`}>{away ? 'Missing' : 'New visitor'}</span></div>)}{!due.length && <p className="empty">Everyone has been contacted.</p>}</section>
      <section className="panel b-gauge"><h2>Do visitors stay?</h2>{all ? <><Gauge value={`${percent(back, all)}%`} label="came back at least once" parts={[['Became members', members, 'g1'], ['Four visits or more', regular, 'g2'], ['Two or three visits', few, 'g3'], ['Came once', Math.max(0, all - back), 'g4']]} /><p className="small muted">{all} people who first came one to six months ago</p></> : <p className="empty">This fills in four weeks after your first visitors.</p>}</section>
    </div></>
}
