'use client'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { buildIndex, type Index } from '@/lib/analytics'
import { BackendError, sampleBackend, supabaseBackend, type Backend, type Change } from '@/lib/backend'
import { today } from '@/lib/dates'
import { SAMPLE } from '@/lib/env'
import { sampleData } from '@/lib/sample'
import { browserClient } from '@/lib/supabase/browser'
import { fullName, type Checkin, type Me, type Note, type Person, type Service, type Snapshot } from '@/lib/types'

const EMPTY: Snapshot = { people: [], services: [], checkins: [], notes: [] }
const OUTBOX = 'coh.outbox', GONE = '23503'
const readOutbox = (): Checkin[] => { try { return JSON.parse(localStorage.getItem(OUTBOX) ?? '[]') } catch { return [] } }
const writeOutbox = (c: Checkin[]) => { try { localStorage.setItem(OUTBOX, JSON.stringify(c)) } catch {} }
const same = (a: Checkin, b: Checkin) => a.service_id === b.service_id && a.person_id === b.person_id

interface Toast { text: string; label?: string; run?: () => void }
interface Data {
  me: Me; sample: boolean; state: 'loading' | 'ready' | 'error'; snap: Snapshot; ix: Index; waiting: number
  person(id: string): Person | undefined
  addPeople(p: Person[]): Promise<boolean>
  editPerson(id: string, patch: Partial<Person>): Promise<boolean>
  deletePerson(id: string): Promise<boolean>
  addService(s: Service): Promise<boolean>
  editService(id: string, patch: Partial<Service>): Promise<boolean>
  adjustExtra(id: string, by: number): void
  checkIn(service: string, people: string[]): string[]
  undoCheckIn(service: string, person: string): void
  addNote(person: string, body: string): Promise<boolean>
  toast(text: string, label?: string, run?: () => void): void
  reload(): void
  open: string; setOpen(id: string): void
}
const Ctx = createContext<Data | null>(null)
export const useData = () => { const c = useContext(Ctx); if (!c) throw new Error('useData needs DataProvider'); return c }

export function DataProvider({ me, children }: { me: Me; children: ReactNode }) {
  const [snap, setSnap] = useState(EMPTY), [state, setState] = useState<Data['state']>('loading'), [note, setNote] = useState<Toast | null>(null)
  const [open, setOpen] = useState(''), [waiting, setWaiting] = useState(0), [day, setDay] = useState(today)
  const backend = useRef<Backend | null>(null), latest = useRef(snap), timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const change = useCallback((f: (s: Snapshot) => Snapshot) => { latest.current = f(latest.current); setSnap(latest.current) }, [])
  const toast = useCallback((text: string, label?: string, run?: () => void) => { setNote({ text, label, run }); clearTimeout(timer.current); timer.current = setTimeout(() => setNote(null), label ? 7000 : 4500) }, [])

  const load = useCallback(async () => {
    try {
      const s = await backend.current!.load(), queued = readOutbox().filter(q => !s.checkins.some(c => same(c, q)))
      change(() => ({ ...s, checkins: [...s.checkins, ...queued] })); setState('ready')
    } catch { setState(x => x === 'ready' ? x : 'error') }
  }, [change])

  /** Check-ins made without a connection wait on this device and are sent when it returns. */
  const sending = useRef(false)
  const flush = useCallback(async () => {
    if (SAMPLE || sending.current) return
    const queue = readOutbox(); setWaiting(queue.length); if (!queue.length) return
    sending.current = true
    try {
      await backend.current!.addCheckins(queue)
      writeOutbox(readOutbox().filter(c => !queue.some(q => same(q, c))))
    } catch (e) {
      // 23503: the person or service was deleted on another device. Send one at a time and drop only those.
      // Anything else, such as an expired sign-in, keeps the check-ins here to try again.
      if (e instanceof BackendError && e.code === GONE) {
        let lost = 0
        for (const q of queue) try { await backend.current!.addCheckins([q]); writeOutbox(readOutbox().filter(c => !same(q, c))) } catch (x) {
          if (!(x instanceof BackendError && x.code === GONE)) break
          lost++; writeOutbox(readOutbox().filter(c => !same(q, c)))
        }
        if (lost) { toast(`${lost} check-in${lost > 1 ? 's' : ''} could not be saved. Please check the list.`); void load() }
      }
    }
    sending.current = false; setWaiting(readOutbox().length)
  }, [load, toast])

  useEffect(() => {
    backend.current = SAMPLE ? sampleBackend(() => sampleData()) : supabaseBackend(browserClient())
    void load().then(flush)
    const receive = ({ table, type, row }: Change) => change(s => {
      const key = (x: object) => table === 'checkins' ? `${(x as Checkin).service_id}/${(x as Checkin).person_id}` : (x as { id: string }).id
      const list = s[table] as unknown as Record<string, unknown>[], k = key(row), rest = list.filter(x => key(x) !== k)
      const next = { ...s, [table]: type === 'DELETE' ? rest : [...rest, row] } as Snapshot
      if (type === 'DELETE' && table === 'people') { next.checkins = s.checkins.filter(c => c.person_id !== k); next.notes = s.notes.filter(n => n.person_id !== k) }
      return next
    })
    const stop = backend.current.listen(receive, () => void load())
    const tick = setInterval(() => { setDay(today()); void flush() }, 15000), back = () => void flush()
    addEventListener('online', back)
    return () => { stop(); clearInterval(tick); removeEventListener('online', back) }
  }, [change, flush, load])

  const ix = useMemo(() => buildIndex(snap, day), [snap, day])
  const value = useMemo((): Data => {
    const save = async (apply: (s: Snapshot) => Snapshot, send: (b: Backend) => Promise<void>) => {
      change(apply)
      try { await send(backend.current!); return true }
      catch (e) { toast(e instanceof BackendError && e.offline ? 'No connection. That change was not saved.' : e instanceof Error && /Only an admin|row-level|permission/.test(e.message) ? 'Your role does not allow that change.' : 'That change was not saved. Please try again.'); void load(); return false }
    }
    const patchIn = <T extends { id: string }>(a: T[], id: string, p: Partial<T>) => a.map(x => x.id === id ? { ...x, ...p } : x)
    return {
      me, sample: SAMPLE, state, snap, ix, waiting, open, setOpen, toast, reload: () => { setState('loading'); void load() },
      person: id => snap.people.find(p => p.id === id),
      addPeople: p => save(s => ({ ...s, people: [...s.people, ...p] }), b => b.insertPeople(p)),
      editPerson: (id, p) => save(s => ({ ...s, people: patchIn(s.people, id, p) }), b => b.updatePerson(id, p)),
      deletePerson: id => save(s => {
        const at = new Set(s.checkins.filter(c => c.person_id === id).map(c => c.service_id))
        return { people: s.people.filter(p => p.id !== id), notes: s.notes.filter(n => n.person_id !== id), checkins: s.checkins.filter(c => c.person_id !== id), services: s.services.map(x => at.has(x.id) ? { ...x, extra_count: x.extra_count + 1 } : x) }
      }, b => b.deletePerson(id)),
      addService: x => save(s => ({ ...s, services: [...s.services, x] }), b => b.insertService(x)),
      editService: (id, p) => save(s => ({ ...s, services: patchIn(s.services, id, p) }), b => b.updateService(id, p)),
      adjustExtra: (id, by) => void save(s => ({ ...s, services: s.services.map(x => x.id === id ? { ...x, extra_count: Math.max(0, x.extra_count + by) } : x) }), b => b.adjustExtra(id, by)),
      checkIn(service, ids) {
        const s0 = latest.current, at = new Date().toISOString(), d = s0.services.find(x => x.id === service)?.service_date
        const rows = ids.filter(id => !s0.checkins.some(c => c.service_id === service && c.person_id === id)).map(person_id => ({ service_id: service, person_id, checked_in_at: at }))
        if (!rows.length || !d) return []
        change(s => {
          const checkins = [...s.checkins, ...rows]
          // Mirrors private.after_checkin in the database, so the screen is right straight away.
          const people = s.people.map(p => {
            if (!rows.some(r => r.person_id === p.id)) return p
            return { ...p, first_visit: p.first_visit ?? (p.status === 'member' ? null : d), status: p.status === 'visitor' && checkins.filter(c => c.person_id === p.id).length >= 4 ? 'regular' as const : p.status }
          })
          return { ...s, people, checkins }
        })
        if (!SAMPLE) { writeOutbox([...readOutbox(), ...rows]); void flush() }
        return rows.map(r => r.person_id)
      },
      undoCheckIn(service, person) {
        const row = latest.current.checkins.find(c => c.service_id === service && c.person_id === person), p = latest.current.people.find(x => x.id === person)
        if (!row) return
        writeOutbox(readOutbox().filter(c => !same(c, row)))
        const d = latest.current.services.find(x => x.id === service)?.service_date
        void save(s => { const checkins = s.checkins.filter(c => !same(c, row)); return { ...s, checkins, people: s.people.map(x => x.id === person && x.first_visit === d && !checkins.some(c => c.person_id === person) ? { ...x, first_visit: null } : x) } }, b => b.removeCheckin(service, person))
        toast(`${p ? fullName(p) : 'That person'} removed from this service`, 'Put back', () => value.checkIn(service, [person]))
      },
      addNote(person_id, body) {
        const n: Note = { id: crypto.randomUUID(), person_id, body, author_name: me.name, created_at: new Date().toISOString() }
        return save(s => ({ ...s, notes: [...s.notes, n] }), b => b.addNote(n))
      },
    }
  }, [change, flush, ix, load, me, open, snap, state, toast, waiting])

  return <Ctx value={value}>{children}<div className="toast" role="status" aria-live="polite" hidden={!note}>{note?.text}{note?.label && <button onClick={() => { note.run?.(); setNote(null) }}>{note.label}</button>}</div></Ctx>
}
