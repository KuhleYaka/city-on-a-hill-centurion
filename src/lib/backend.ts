import type { SupabaseClient } from '@supabase/supabase-js'
import { addDays, today } from './dates'
import type { Checkin, Note, Person, Service, Snapshot } from './types'

export type Change = { table: 'people' | 'services' | 'checkins' | 'notes'; type: 'INSERT' | 'UPDATE' | 'DELETE'; row: Record<string, unknown> }
export interface Backend {
  load(): Promise<Snapshot>
  insertPeople(p: Person[]): Promise<void>
  updatePerson(id: string, patch: Partial<Person>): Promise<void>
  deletePerson(id: string): Promise<void>
  insertService(s: Service): Promise<void>
  updateService(id: string, patch: Partial<Service>): Promise<void>
  adjustExtra(id: string, by: number): Promise<void>
  addCheckins(c: Checkin[]): Promise<void>
  removeCheckin(service: string, person: string): Promise<void>
  addNote(n: Note): Promise<void>
  listen(f: (c: Change) => void, online: () => void): () => void
}
export class BackendError extends Error { constructor(message: string, public offline: boolean, public code = '') { super(message) } }
const PEOPLE = 'id,first_name,last_name,phone,email,area,age_band,household,status,stage,first_visit,joined_on,source,group_name,guardian,consent,last_contacted'
const SERVICES = 'id,name,type,service_date,start_time,venue,is_open,extra_count'

export function supabaseBackend(db: SupabaseClient): Backend {
  const check = (r: { error: { message: string; code?: string } | null }) => {
    // A failed request to the server has no database error code.
    if (r.error) throw new BackendError(r.error.message, !r.error.code, r.error.code)
  }
  /** Supabase returns at most 1,000 rows a request, so long tables are read in pages in a fixed order. */
  const all = async <T,>(page: (a: number, b: number) => PromiseLike<{ data: unknown[] | null; error: { message: string; code?: string } | null }>) => {
    const out: T[] = []
    for (let from = 0; ; from += 1000) { const r = await page(from, from + 999); check(r); out.push(...(r.data as T[])); if (r.data!.length < 1000) return out }
  }
  return {
    async load() {
      const since = addDays(today(), -400)
      const [people, services, notes] = await Promise.all([
        all<Person>((a, b) => db.from('people').select(PEOPLE).order('id').range(a, b)),
        all<Service>((a, b) => db.from('services').select(SERVICES).gte('service_date', since).order('id').range(a, b)),
        all<Note>((a, b) => db.from('notes').select('id,person_id,body,author_name,created_at').order('created_at').order('id').range(a, b)),
      ])
      const checkins = await all<Checkin & { services?: unknown }>((a, b) => db.from('checkins').select('service_id,person_id,checked_in_at,services!inner(service_date)').gte('services.service_date', since).order('service_id').order('person_id').range(a, b))
      return { people, services, notes, checkins: checkins.map(({ service_id, person_id, checked_in_at }) => ({ service_id, person_id, checked_in_at })) }
    },
    async insertPeople(p) { for (let i = 0; i < p.length; i += 200) check(await db.from('people').insert(p.slice(i, i + 200))) },
    async updatePerson(id, patch) { check(await db.from('people').update(patch).eq('id', id)) },
    async deletePerson(id) { check(await db.rpc('delete_person', { p_person: id })) },
    async insertService(s) { check(await db.from('services').insert(s)) },
    async updateService(id, patch) { check(await db.from('services').update(patch).eq('id', id)) },
    async adjustExtra(id, by) { check(await db.rpc('adjust_extra', { p_service: id, p_delta: by })) },
    async addCheckins(c) { check(await db.from('checkins').upsert(c, { onConflict: 'service_id,person_id', ignoreDuplicates: true })) },
    async removeCheckin(s, p) { check(await db.from('checkins').delete().eq('service_id', s).eq('person_id', p)) },
    async addNote(n) { check(await db.from('notes').insert({ id: n.id, person_id: n.person_id, body: n.body })) },
    listen(f, online) {
      let joined = false
      const ch = db.channel('register')
      for (const table of ['people', 'services', 'checkins', 'notes'] as const) ch.on('postgres_changes', { event: '*', schema: 'public', table }, e => f({ table, type: e.eventType, row: (e.eventType === 'DELETE' ? e.old : e.new) as Record<string, unknown> }))
      // After a dropped connection the page has missed changes, so it reads everything again.
      ch.subscribe(s => { if (s === 'SUBSCRIBED') { if (joined) online(); joined = true } })
      return () => { void db.removeChannel(ch) }
    },
  }
}
const ok = async () => {}
export const sampleBackend = (data: () => Snapshot): Backend => ({ load: async () => data(), insertPeople: ok, updatePerson: ok, deletePerson: ok, insertService: ok, updateService: ok, adjustExtra: ok, addCheckins: ok, removeCheckin: ok, addNote: ok,
  // The welcome form, open in another tab of the same browser, shows up here like a real arrival.
  listen: f => { const c = new BroadcastChannel(SAMPLE_CHANNEL); c.onmessage = e => { for (const x of e.data as Change[]) f(x) }; return () => c.close() } })
export const SAMPLE_CHANNEL = 'coh-sample'
