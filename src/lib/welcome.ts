import { SAMPLE_CHANNEL, type Change } from './backend'
import { today } from './dates'
import { SAMPLE } from './env'
import { browserClient } from './supabase/browser'
import type { Person } from './types'

export interface Visitor { first: string; last: string; phone: string; consent: boolean; age: string; guardian: string; area: string; source: string; email: string }
export type Answer = 'ok' | 'closed' | 'full' | 'invalid' | 'offline'
/** South African numbers are written many ways, so only the length is checked. */
export const phoneOk = (s: string) => { const n = s.replace(/\D/g, '').replace(/^(0027|27|0)/, '').length; return n >= 8 && n <= 15 }

export async function registerVisitor(v: Visitor): Promise<Answer> {
  if (SAMPLE) {
    const id = crypto.randomUUID(), d = today()
    const person: Person = { id, first_name: v.first, last_name: v.last, phone: v.phone, email: v.email, area: v.area, age_band: v.age, household: '', status: 'visitor', stage: 'new', first_visit: d, joined_on: null, source: v.source, group_name: '', guardian: v.guardian, consent: true, last_contacted: null }
    const c = new BroadcastChannel(SAMPLE_CHANNEL)
    c.postMessage([{ table: 'people', type: 'INSERT', row: person }, { table: 'checkins', type: 'INSERT', row: { service_id: 'service-open', person_id: id, checked_in_at: new Date().toISOString() } }] as unknown as Change[])
    setTimeout(() => c.close(), 500)
    return 'ok'
  }
  const { data, error } = await browserClient().rpc('register_visitor', { p_first: v.first, p_last: v.last, p_phone: v.phone, p_consent: v.consent, p_age: v.age, p_guardian: v.guardian, p_area: v.area, p_source: v.source, p_email: v.email })
  return error ? 'offline' : data as Answer
}
