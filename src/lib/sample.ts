import { TZ, addDays, parse, today as now } from './dates'
import { AGES, SOURCES, VENUE, type Note, type Person, type Snapshot, type Status } from './types'
/** Invented people for trying the system. The same every time, and never sent anywhere. */
export function sampleData(t = now()): Snapshot {
  let seed = 20261; const r = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296, pick = <T,>(a: T[]) => a[Math.floor(r() * a.length)]
  const F = 'Thandi Sipho Lerato Johan Anika Pieter Naledi Kagiso Zanele Tebogo Michelle David Precious Bongani Riaan Chantelle Mpho Karabo Lindiwe Themba Sarah Daniel Nomsa Tshepo Marlize Francois Refilwe Katlego Ayanda Grace Joshua Hannah Palesa Werner Elmarie Siyabonga Boitumelo Ruth Samuel Dineo Andries Busisiwe Caleb Amahle Neo Ilse Gideon Khanyi'.split(' ')
  const L = 'Mokoena,Nkosi,Botha,van Wyk,Dlamini,Molefe,Naidoo,Pretorius,Khumalo,Mahlangu,Venter,Sithole,Maseko,Coetzee,Radebe,Smith,Ndlovu,Steyn,Moloi,Pillay,Mabaso,Jacobs,Tshabalala,Fourie,Zulu,Motaung'.split(',')
  const A = ['The Reeds', 'Rooihuiskraal', 'Olievenhoutbosch', 'Wierda Park', 'Eldoraigne', 'Irene', 'Midstream', 'Knoppieslaagte', 'Highveld', 'Midrand'], G = ['Reeds group', 'Wierda Park group', 'Irene group', 'Young adults', 'Midrand group']
  const W = 46, last = addDays(t, -(parse(t).getUTCDay() || 7)), S = Array.from({ length: W }, (_, i) => addDays(last, -7 * (W - 1 - i)))
  const out: Snapshot = { people: [], services: [], checkins: [], notes: [] }
  const sim: { p: Person; chance: number; first: string; stop: number; visits: number; week: number }[] = []
  let left = 0, surname = '', house = '', area = ''
  const add = (status: Status, first: string, chance: number, week = -1) => {
    if (left <= 0) { surname = pick(L); left = 1 + Math.floor(r() * 3.4); house = `${surname} ${100 + sim.length}`; area = pick(A) } left--
    const n = sim.length + 1, a = r()
    const p: Person = { id: `sample-${n}`, first_name: pick(F), last_name: surname, phone: `000 ${String(1000 + n * 7).slice(-3)} ${String(10000 + n * 37).slice(-4)}`, email: '', area, age_band: AGES[a < .2 ? 0 : a < .29 ? 1 : a < .52 ? 2 : a < .83 ? 3 : 4][0], household: house, status, stage: 'done', first_visit: first, joined_on: null, source: pick([SOURCES[0], SOURCES[0], SOURCES[0], SOURCES[1], SOURCES[2], SOURCES[3], SOURCES[4]]), group_name: '', guardian: '', consent: true, last_contacted: null }
    if (p.age_band === 'child' || p.age_band === 'teen') p.guardian = 'Sample guardian'
    const o = { p, chance, first, stop: 1e9, visits: 0, week }; sim.push(o); out.people.push(p); return o
  }
  for (let i = 0; i < 100; i++) { const o = add('member', addDays(S[0], -60 - Math.floor(r() * 900)), .62 + r() * .33); o.p.joined_on = r() < .25 ? S[Math.floor(r() * 20)] : addDays(o.first, 30); if (r() < .72) o.p.group_name = pick(G); if (i % 19 === 5) o.stop = W - 4 - Math.floor(r() * 3); if (i % 17 === 3) o.stop = 10 + Math.floor(r() * 24) }
  for (let i = 0; i < 38; i++) { const o = add('regular', addDays(S[0], -20 - Math.floor(r() * 200)), .45 + r() * .38); if (r() < .4) o.p.group_name = pick(G); if (i % 13 === 4) o.stop = W - 5 }
  const notes: Note[] = out.notes
  S.forEach((d, w) => {
    const id = `service-${w}`
    out.services.push({ id, name: 'Sunday gathering', type: 'sunday', service_date: d, start_time: '09:00', venue: VENUE, is_open: false, extra_count: 4 + Math.floor(r() * 7) })
    const fresh = Math.round(3 + w / 14 + r() * 4 + (w % 13 === 9 ? 6 : 0))
    for (let i = 0; i < fresh; i++) {
      const o = add('visitor', d, 0, w), x = r(), ago = W - 1 - w; o.chance = x < .44 ? 0 : x < .64 ? .3 : .68 + r() * .22; if (o.chance && o.chance < .5) o.stop = w + 3 + Math.floor(r() * 9)
      o.p.stage = ago < 1 ? 'new' : ago < 3 ? (r() < .35 ? 'new' : 'contacted') : ago < 9 ? (r() < .45 ? 'contacted' : r() < .6 ? 'group' : 'done') : 'done'
      if (o.p.stage !== 'new' && ago < 10) notes.push({ id: `note-${o.p.id}`, person_id: o.p.id, body: 'Sent a welcome message.', author_name: 'Sample leader', created_at: addDays(d, 2) + 'T16:00:00Z' })
    }
    const mood = [.97, 1.03, 1, .94, 1.05, 1.02][w % 6] * (w % 17 === 11 ? .84 : 1)
    for (const o of sim) if (o.week === w || (o.first < d && w < o.stop && r() < o.chance * mood)) {
      o.visits++; if (o.p.status !== 'visitor') out.services[w].extra_count++
      const m = Math.round(47 + (r() + r() + r() - 1.5) * 16)
      if (o.p.status === 'visitor') out.checkins.push({ service_id: id, person_id: o.p.id, checked_in_at: `${d}T0${m > 59 ? 7 : 6}:${String(((m % 60) + 60) % 60).padStart(2, '0')}:00Z` })
      if (o.visits === 4 && o.p.status === 'visitor') o.p.status = 'regular'
      if (o.visits === 10 && o.p.status === 'regular' && o.week >= 0 && r() < .6) { o.p.status = 'member'; o.p.joined_on = d; o.p.stage = 'done'; if (r() < .7) o.p.group_name = pick(G) }
    }
  })
  out.services.push({ id: 'service-open', name: 'Midweek gathering', type: 'midweek', service_date: t, start_time: new Date(Date.now() + 10 * 6e4).toLocaleTimeString('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit' }), venue: '', is_open: true, extra_count: 31 })
  const now7 = sim.filter(o => o.p.status === 'visitor' && o.chance > .5).slice(-5); for (let i = 0; i < 2; i++) { const o = add('visitor', t, 0, W); o.p.stage = 'new'; now7.push(o) }
  now7.forEach((o, i) => out.checkins.push({ service_id: 'service-open', person_id: o.p.id, checked_in_at: new Date(Date.now() - (8 - i) * 70000).toISOString() }))
  return out
}
