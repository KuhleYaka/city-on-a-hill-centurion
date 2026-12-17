import 'server-only'
import { createServerClient } from '@supabase/ssr'
import { createClient } from '@supabase/supabase-js'
import { cookies } from 'next/headers'
import { SUPABASE_KEY, SUPABASE_URL } from '../env'
import type { Me, Role } from '../types'

export async function serverClient() {
  const store = await cookies()
  return createServerClient(SUPABASE_URL, SUPABASE_KEY, {
    cookies: {
      getAll: () => store.getAll(),
      // Server components cannot write cookies; src/proxy.ts refreshes the session for them.
      setAll: list => { try { list.forEach(c => store.set(c.name, c.value, c.options)) } catch {} },
    },
  })
}
/** The signed-in staff member, checked with Supabase on every request. Null when they have no access. */
export async function currentStaff(): Promise<{ signedIn: boolean; me: Me | null; id: string }> {
  const db = await serverClient(), { data: { user } } = await db.auth.getUser()
  if (!user) return { signedIn: false, me: null, id: '' }
  const { data } = await db.from('staff').select('full_name,email,role').eq('user_id', user.id).maybeSingle()
  return { signedIn: true, id: user.id, me: data ? { name: data.full_name, email: data.email, role: data.role as Role } : null }
}
/** Skips the access rules. Only call it after checking that the caller is an admin. */
export function secretClient() {
  const key = process.env.SUPABASE_SECRET_KEY
  if (!key) throw new Error('SUPABASE_SECRET_KEY is not set')
  return createClient(SUPABASE_URL, key, { auth: { persistSession: false, autoRefreshToken: false } })
}
