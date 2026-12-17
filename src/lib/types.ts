export type Status = 'visitor' | 'regular' | 'member'
export type Stage = 'new' | 'contacted' | 'group' | 'done'
export type ServiceType = 'sunday' | 'midweek' | 'event'
export type Role = 'admin' | 'leader'

export interface Person {
  id: string; code: string; first_name: string; last_name: string; phone: string; email: string
  area: string; age_band: string; household: string; status: Status; stage: Stage
  first_visit: string | null; joined_on: string | null; source: string; group_name: string
  guardian: string; consent: boolean; last_contacted: string | null
}
export interface Service {
  id: string; name: string; type: ServiceType; service_date: string; start_time: string
  venue: string; is_open: boolean; extra_count: number
}
export interface Checkin { service_id: string; person_id: string; checked_in_at: string }
export interface Note { id: string; person_id: string; body: string; author_name: string; created_at: string }
export interface Staff { user_id: string; full_name: string; email: string; role: Role }
export interface Me { name: string; email: string; role: Role }
export interface Snapshot { people: Person[]; services: Service[]; checkins: Checkin[]; notes: Note[] }

export const STATUS: Record<Status, string> = { visitor: 'Visitor', regular: 'Regular', member: 'Member' }
export const STAGES: [Stage, string][] = [['new', 'To contact'], ['contacted', 'Contacted'], ['group', 'Invited to a group'], ['done', 'Settled in']]
export const TYPES: Record<ServiceType, string> = { sunday: 'Sunday gathering', midweek: 'Midweek gathering', event: 'Event' }
export const AGES: [string, string][] = [['child', 'Child (0 to 12)'], ['teen', 'Teen (13 to 17)'], ['18-29', '18 to 29'], ['30-49', '30 to 49'], ['50+', '50 and older']]
export const SOURCES = ['Friend or family', 'Social media', 'Drove past', 'Website or search', 'Event', 'Other']
export const VENUE = 'Koeitjies & Kalfies Highveld, 143 Stansted St, Highveld, Centurion'
export const isMinor = (band: string) => band === 'child' || band === 'teen'
export const fullName = (p: Pick<Person, 'first_name' | 'last_name'>) => `${p.first_name} ${p.last_name}`.trim()
export const initials = (p: Pick<Person, 'first_name' | 'last_name'>) => ((p.first_name[0] ?? '?') + (p.last_name[0] ?? '')).toUpperCase()
