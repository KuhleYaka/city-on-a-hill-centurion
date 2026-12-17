'use client'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { searchPeople } from '@/lib/search'
import { fullName } from '@/lib/types'
import { useData } from './data'
import { PersonPanel } from './person-panel'
import { Avatar, Icon, Tag, type IconName } from './ui'
const MAIN: [string, string, IconName][] = [['/', 'Overview', 'home'], ['/check-in', 'Check-in', 'scan'], ['/people', 'People', 'people'], ['/follow-up', 'Follow-up', 'follow'], ['/insights', 'Insights', 'chart']]
const MORE: [string, string, IconName][] = [['/services', 'Services', 'calendar'], ['/team', 'Team', 'shield']]

function Search() {
  const d = useData(), router = useRouter(), [q, setQ] = useState(''), [on, setOn] = useState(0), input = useRef<HTMLInputElement>(null), hits = q.trim().length > 1 ? searchPeople(d.snap.people, q).slice(0, 7) : []
  useEffect(() => { const f = (e: KeyboardEvent) => { if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test((e.target as HTMLElement).tagName)) { e.preventDefault(); input.current?.focus() } }; addEventListener('keydown', f); return () => removeEventListener('keydown', f) }, [])
  const pick = (id: string) => { setQ(''); d.setOpen(id) }
  return <div className="search"><Icon n="search" /><input ref={input} value={q} aria-label="Find a person" placeholder="Find a person" autoComplete="off" role="combobox" aria-expanded={hits.length > 0} aria-controls="search-hits" aria-activedescendant={hits[on] ? `hit-${on}` : undefined}
    onChange={e => { setQ(e.target.value); setOn(0) }} onBlur={() => setTimeout(() => setQ(''), 150)} onKeyDown={e => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); setOn(i => Math.max(0, Math.min(hits.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1)))) } if (e.key === 'Enter') { e.preventDefault(); if (hits[on]) pick(hits[on].id); else router.push('/people') } if (e.key === 'Escape') setQ('') }} />
    {q.trim().length > 1 && <ul id="search-hits" role="listbox">{hits.map((p, i) => <li key={p.id} id={`hit-${i}`} role="option" aria-selected={i === on} onMouseDown={e => { e.preventDefault(); pick(p.id) }}><Avatar p={p} /><span>{fullName(p)}<small>{p.area}</small></span><Tag p={p} /></li>)}{!hits.length && <li className="muted">Nobody matches that. Try part of a surname.</li>}</ul>}</div>
}
export function Shell({ children }: { children: ReactNode }) {
  const d = useData(), path = usePathname(), due = d.ix.toContact.length + d.ix.away.length
  const item = ([href, label, icon]: [string, string, IconName]) => <Link key={href} href={href} aria-current={(href === '/' ? path === '/' : path.startsWith(href)) ? 'page' : undefined}><Icon n={icon} /><span>{label}</span>{href === '/follow-up' && due > 0 && <b aria-label={`${due} to contact`}>{due}</b>}</Link>
  const open = d.ix.services.filter(x => x.is_open).at(-1), last = d.ix.sundays.at(-1), letters = d.me.name.split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase()
  return <div className="app"><a className="skip" href="#main">Skip to content</a>
    <aside className="sidebar"><Link href="/" className="brand" aria-label="City on a Hill Church Centurion, overview">{/* eslint-disable-next-line @next/next/no-img-element */}<img src="/logo-navy.png" width={660} height={424} alt="City on a Hill Church. His Kingdom. His Way." /><span>Centurion</span></Link>
      <p className="nav-label">Menu</p><nav className="main-nav" aria-label="Main">{MAIN.map(item)}</nav><p className="nav-label">Manage</p><nav className="more-nav" aria-label="Manage">{MORE.map(item)}</nav>
      <div className="live-card rings"><span className={open ? 'pulse' : ''}>{open ? 'Open now' : 'No service open'}</span><strong>{open ? open.name : 'Ready for Sunday'}</strong><p>{open ? `${open.total} people here` : last ? `${last.total} came last Sunday` : 'Open a service to begin'}</p><Link className="btn mint" href="/check-in">{open ? 'Go to check-in' : 'Open a service'}</Link></div></aside>
    <div className="page"><header className="topbar"><Search />{d.waiting > 0 && <span className="tag away" role="status">{d.waiting} check-in{d.waiting > 1 ? 's' : ''} waiting to send</span>}{d.sample && <span className="tag sample">Sample data</span>}<nav className="top-more" aria-label="Manage">{MORE.map(([h, l, i]) => <Link key={h} href={h} className="icon-btn" aria-label={l}><Icon n={i} /></Link>)}</nav>
      <div className="account"><span className="av" aria-hidden="true">{letters}</span><div><strong>{d.me.name}</strong><span>{d.me.role === 'admin' ? 'Admin' : 'Leader'}</span></div>{!d.sample && <form action="/auth/sign-out" method="post"><button className="icon-btn" aria-label="Sign out"><Icon n="out" /></button></form>}</div></header>
      <main id="main" tabIndex={-1}>{d.state === 'loading' ? <div className="loading" role="status">Loading the register</div> : d.state === 'error' ? <div className="empty panel"><h2>The register could not be loaded</h2><p>Check your connection, then try again.</p><button className="btn primary" onClick={d.reload}>Try again</button></div> : children}</main></div><PersonPanel /></div>
}
