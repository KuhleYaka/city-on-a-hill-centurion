import { addDays, daysBetween, lastMonths } from './dates'
import type { Person, Service, ServiceType, Snapshot } from './types'

export interface ServiceStats extends Service { ids: string[]; set: Set<string>; members: number; firstTime: number; returning: number; total: number }
export interface PersonRow { p: Person; visits: number; seen: string }
export interface Away { p: Person; seen: string; came: number; of: number }
export interface Index {
  services: ServiceStats[]; sundays: ServiceStats[]; rows: PersonRow[]; attended: Map<string, ServiceStats[]>
  away: Away[]; awayIds: Set<string>; pipeline: PersonRow[]; toContact: PersonRow[]; today: string
}
export const mean = (a: number[]) => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0
export const percent = (a: number, b: number) => b ? Math.round(a / b * 100) : 0

export function buildIndex(s: Snapshot, today: string): Index {
  const people = new Map(s.people.map(p => [p.id, p]))
  const byService = new Map<string, string[]>()
  for (const c of s.checkins) if (people.has(c.person_id)) { const a = byService.get(c.service_id); if (a) a.push(c.person_id); else byService.set(c.service_id, [c.person_id]) }
  const services = [...s.services].sort((a, b) => (a.service_date + a.start_time).localeCompare(b.service_date + b.start_time)).map((x): ServiceStats => {
    const ids = byService.get(x.id) ?? []
    let members = 0, firstTime = 0
    for (const id of ids) {
      const p = people.get(id)!
      if (p.status === 'member' && (!p.joined_on || p.joined_on <= x.service_date)) members++
      else if (p.first_visit === x.service_date) firstTime++
    }
    return { ...x, ids, set: new Set(ids), members, firstTime, returning: ids.length - members - firstTime, total: ids.length + x.extra_count }
  })
  const attended = new Map<string, ServiceStats[]>()
  for (const x of services) for (const id of x.ids) { const a = attended.get(id); if (a) a.push(x); else attended.set(id, [x]) }
  // Only finished Sundays count, so this morning's half-full service never looks like a drop.
  const sundays = services.filter(x => x.type === 'sunday' && !x.is_open && x.service_date <= today)
  const rows = s.people.map(p => { const a = attended.get(p.id) ?? []; return { p, visits: a.length, seen: a.at(-1)?.service_date ?? '' } })
  const last3 = sundays.slice(-3), before = sundays.slice(-13, -3)
  const away: Away[] = last3.length < 3 ? [] : rows.flatMap(({ p, seen }) => {
    const came = before.filter(x => x.set.has(p.id)).length
    if (came < 3 || seen >= last3[0].service_date) return []
    if (p.last_contacted && daysBetween(p.last_contacted, today) < 14) return []
    return [{ p, seen, came, of: before.length }]
  }).sort((a, b) => b.came - a.came || a.seen.localeCompare(b.seen))
  const pipeline = rows.filter(({ p }) => p.status !== 'member' && p.first_visit && daysBetween(p.first_visit, today) <= 120)
    .sort((a, b) => b.p.first_visit!.localeCompare(a.p.first_visit!))
  return { services, sundays, rows, attended, away, awayIds: new Set(away.map(a => a.p.id)), pipeline, toContact: pipeline.filter(x => x.p.stage === 'new'), today }
}

const cameBack = (ix: Index, p: Person, within: number) => (ix.attended.get(p.id) ?? []).some(x => x.service_date > p.first_visit! && daysBetween(p.first_visit!, x.service_date) <= within)

export function overview(ix: Index) {
  const s = ix.sundays, now = s.slice(-4), prev = s.slice(-8, -4)
  const average = mean(now.map(x => x.total)), previous = prev.length === 4 ? mean(prev.map(x => x.total)) : 0
  const cohort = ix.rows.filter(({ p, visits }) => visits && p.first_visit && daysBetween(p.first_visit, ix.today) >= 28 && daysBetween(p.first_visit, ix.today) <= 112)
  const recent = ix.rows.filter(({ p, visits }) => visits && p.first_visit && daysBetween(p.first_visit, ix.today) >= 28 && daysBetween(p.first_visit, ix.today) <= 182)
  return {
    last: s.at(-1), average, previous, change: previous ? Math.round((average - previous) / previous * 100) : null,
    firstTimers: now.reduce((n, x) => n + x.firstTime, 0), previousFirstTimers: prev.reduce((n, x) => n + x.firstTime, 0),
    returnRate: cohort.length ? percent(cohort.filter(({ p }) => cameBack(ix, p, 28)).length, cohort.length) : null,
    joined: ix.rows.filter(({ p }) => p.joined_on && daysBetween(p.joined_on, ix.today) <= 90).length,
    funnel: [['Came for the first time', recent.length], ['Came back', recent.filter(r => r.visits >= 2).length], ['Came four times or more', recent.filter(r => r.visits >= 4).length], ['Became members', recent.filter(r => r.p.status === 'member').length]] as [string, number][],
  }
}

export interface Cohort { month: string; size: number; back: number | null; four: number | null; eight: number | null; member: number | null }
/** Each column is only filled once everyone in that month has had the time to reach it. */
export function cohorts(ix: Index, months = 8): Cohort[] {
  return lastMonths(ix.today, months).flatMap(month => {
    const g = ix.rows.filter(r => r.visits && r.p.first_visit?.startsWith(month))
    if (!g.length) return []
    const next = addDays(month + '-28', 4).slice(0, 7) + '-01', age = daysBetween(addDays(next, -1), ix.today)
    const share = (need: number, f: (r: PersonRow) => boolean) => age >= need ? percent(g.filter(f).length, g.length) : null
    return [{
      month, size: g.length, back: share(28, r => cameBack(ix, r.p, 28)), four: share(42, r => r.visits >= 4),
      eight: share(70, r => ix.attended.get(r.p.id)!.some(x => daysBetween(r.p.first_visit!, x.service_date) >= 56)), member: share(84, r => r.p.status === 'member'),
    }]
  })
}
export const servicesIn = (ix: Index, type: ServiceType, weeks: number) => ix.services.filter(x => x.type === type && !x.is_open && x.service_date <= ix.today && x.service_date >= addDays(ix.today, -7 * weeks))
export function tally<T>(list: T[], key: (x: T) => string): [string, number][] {
  const m = new Map<string, number>(); for (const x of list) { const k = key(x); if (k) m.set(k, (m.get(k) ?? 0) + 1) }
  return [...m].sort((a, b) => b[1] - a[1])
}
