import { expect, test } from 'vitest'
import { buildIndex, cohorts, overview } from '@/lib/analytics'
import { readDate, readPeople, writePeople } from '@/lib/csv'
import { addDays, lastMonths } from '@/lib/dates'
import { sampleData } from '@/lib/sample'
import { searchPeople } from '@/lib/search'
import { phoneOk } from '@/lib/welcome'
import type { Person, Service, Snapshot } from '@/lib/types'

const person = (id: string, x: Partial<Person> = {}): Person => ({ id, first_name: id, last_name: 'Test', phone: '', email: '', area: '', age_band: '', household: '', status: 'visitor', stage: 'new', first_visit: null, joined_on: null, source: '', group_name: '', guardian: '', consent: true, last_contacted: null, ...x })
const sundays = Array.from({ length: 13 }, (_, i) => addDays('2026-12-13', -7 * (12 - i)))
const service = (d: string, x: Partial<Service> = {}): Service => ({ id: d, name: 'Sunday', type: 'sunday', service_date: d, start_time: '09:00', venue: '', is_open: false, extra_count: 0, ...x })
const snap = (people: Person[], came: Record<string, string[]>, services = sundays.map(d => service(d))): Snapshot => ({ people, services, notes: [], checkins: Object.entries(came).flatMap(([p, ds]) => ds.map(d => ({ person_id: p, service_id: d, checked_in_at: d + 'T06:50:00Z' }))) })

test('members counted in the room are added to visitors who scanned', () => {
  const d = sundays[12], ix = buildIndex(snap([person('a', { status: 'member' }), person('b', { first_visit: d }), person('c', { first_visit: sundays[0] }), person('e', { status: 'member', joined_on: '2026-12-20' })], { a: [d], b: [d], c: [d], e: [d] }, [service(d, { extra_count: 3 })]), '2026-12-16')
  expect(ix.services[0]).toMatchObject({ members: 4, firstTime: 1, returning: 2, total: 7 })
})
test('only contacted visitors can be listed as not back, never members or regulars', () => {
  const came = { a: [sundays[8]], b: [sundays[8], sundays[12]] }
  const run = (x: Partial<Person>) => buildIndex(snap([person('a', { first_visit: sundays[8], stage: 'contacted', ...x }), person('b', { stage: 'contacted' })], came), '2026-12-16').away.map(a => a.p.id)
  expect(run({})).toEqual(['a']); expect(run({ stage: 'new' })).toEqual([]); expect(run({ status: 'member' })).toEqual([]); expect(run({ status: 'regular' })).toEqual([])
  expect(run({ last_contacted: '2026-12-14' })).toEqual([]); expect(run({ last_contacted: '2026-11-25' })).toEqual(['a'])
})
test("a service that is still open does not change the averages", () => {
  const s = [...sundays.map(d => service(d, { extra_count: 100 })), service('2026-12-20', { is_open: true, extra_count: 5 })]
  expect(overview(buildIndex(snap([], {}, s), '2026-12-20'))).toMatchObject({ average: 100, previous: 100, change: 0 })
})
test('return rate counts people back within four weeks', () => {
  const f = sundays[4], ix = buildIndex(snap([person('a', { first_visit: f }), person('b', { first_visit: f })], { a: [f, addDays(f, 21)], b: [f, addDays(f, 35)] }), '2026-12-16')
  expect(overview(ix).returnRate).toBe(50)
})
test('sample data is consistent', () => {
  const s = sampleData('2026-12-16'), ix = buildIndex(s, '2026-12-16')
  const member = new Set(s.people.filter(p => p.joined_on && p.joined_on < '2026-01-01').map(p => p.id)); expect(s.checkins.some(c => member.has(c.person_id))).toBe(false)
  for (const x of ix.services) expect(x.members + x.firstTime + x.returning).toBe(x.total)
  for (const c of cohorts(ix)) for (const v of [c.back, c.four, c.member]) expect(v === null || (v >= 0 && v <= 100)).toBe(true)
})
test('search and phone numbers', () => {
  expect(searchPeople([person('Thandi', { phone: '082 555 0101' })], 'tha 0825550').length).toBe(1)
  expect(['082 555 0101', '+27 82 555 0101', '0825550101'].every(phoneOk)).toBe(true); expect(['', '123', 'abc'].some(phoneOk)).toBe(false)
})
test('CSV import and export', () => {
  const r = readPeople('First name;Surname;Cell;Age;Agreed;First visit\nA;"D; E";082;9;yes;13/12/2026\nA;D;;;;\nX;;;;;\nZed;Test;;;;', [person('Zed')])
  expect(r).toMatchObject({ duplicates: 1, skipped: 1 }); expect(r.people[0]).toMatchObject({ last_name: 'D; E', age_band: 'child', consent: true, first_visit: '2026-12-13' })
  expect(readDate('31/02/2026')).toBeNull(); expect(readPeople('Foo\n1', []).error).toContain('First name')
  const out = writePeople([{ p: person('=1+1', { phone: '+27 82' }), visits: 2, seen: '2026-12-13' }]); expect(out).toContain("'=1+1,Test,+27 82")
})
test('months cross the year end', () => expect(lastMonths('2027-01-05', 3)).toEqual(['2026-11', '2026-12', '2027-01']))
