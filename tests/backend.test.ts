import { createClient } from '@supabase/supabase-js'
import { expect, test } from 'vitest'
import { BackendError, supabaseBackend } from '@/lib/backend'
const json = (x: unknown, status = 200) => new Response(JSON.stringify(x), { status, headers: { 'content-type': 'application/json' } })
const make = (f: (url: URL, init: RequestInit) => Response | Promise<Response>) => supabaseBackend(createClient('http://db.test', 'key', { global: { fetch: async (u, i) => f(new URL(String(u)), i ?? {}) } }))

test('reads every page of a long register', async () => {
  const people = Array.from({ length: 2300 }, (_, i) => ({ id: i }))
  const s = await make(u => { if (!u.pathname.endsWith('/people')) return json([]); const a = Number(u.searchParams.get('offset')); return json(people.slice(a, a + Number(u.searchParams.get('limit')))) }).load()
  expect(s.people.length).toBe(2300); expect(new Set(s.people.map(p => p.id)).size).toBe(2300)
})
test('a lost connection is told apart from a refusal, so check-ins are only kept when they can be sent later', async () => {
  const row = [{ service_id: 'a', person_id: 'b', checked_in_at: '2026-12-13T07:00:00Z' }]
  const lost = await make(() => { throw new TypeError('Failed to fetch') }).addCheckins(row).catch(e => e), refused = await make(() => json({ code: '42501', message: 'row-level security' }, 403)).addCheckins(row).catch(e => e)
  expect(lost).toBeInstanceOf(BackendError); expect(lost.offline).toBe(true); expect(refused.offline).toBe(false); expect(refused.code).toBe('42501')
})
test('a repeated check-in is ignored, not an error', async () => {
  let seen = ''; await make((u, i) => { seen = `${i.method} ${u.searchParams.get('on_conflict')} ${new Headers(i.headers).get('prefer')}`; return new Response(null, { status: 201 }) }).addCheckins([{ service_id: 'a', person_id: 'b', checked_in_at: '2026-12-13T07:00:00Z' }])
  expect(seen).toContain('POST service_id,person_id'); expect(seen).toContain('resolution=ignore-duplicates')
})
