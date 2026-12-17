'use server'
import { revalidatePath } from 'next/cache'
import { SAMPLE } from '@/lib/env'
import { currentStaff, secretClient, serverClient } from '@/lib/supabase/server'
import type { Role, Staff } from '@/lib/types'
type Result = { error: string }
/** Server actions can be called by anyone who finds them, so each one checks the caller's role itself. */
async function admin() { const s = SAMPLE ? null : await currentStaff(); return s?.me?.role === 'admin' ? s : null }
const NO: Result = { error: 'Only an admin can change the team.' }
const isRole = (r: unknown): r is Role => r === 'admin' || r === 'leader'

export async function listStaff(): Promise<{ staff: Staff[]; id: string }> {
  if (SAMPLE) return { staff: [{ user_id: '1', full_name: 'Sample admin', email: 'admin@example.com', role: 'admin' }, { user_id: '2', full_name: 'Sample leader', email: 'leader@example.com', role: 'leader' }], id: '1' }
  const me = await currentStaff(); if (!me.me) return { staff: [], id: '' }
  const { data } = await (await serverClient()).from('staff').select('user_id,full_name,email,role').order('full_name')
  return { staff: (data ?? []) as Staff[], id: me.id }
}
export async function inviteStaff(name: string, email: string, role: Role): Promise<Result> {
  if (!await admin()) return NO
  name = String(name).trim(); email = String(email).trim().toLowerCase()
  if (!name || name.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !isRole(role)) return { error: 'Add a name and a full email address.' }
  let db; try { db = secretClient() } catch { return { error: 'Invitations are not set up. Add SUPABASE_SECRET_KEY on the server.' } }
  const { data, error } = await db.auth.admin.inviteUserByEmail(email, { redirectTo: `${process.env.NEXT_PUBLIC_SITE_URL ?? ''}/auth/confirm` })
  if (error || !data.user) return { error: error?.code === 'email_exists' ? 'That email address already has a login.' : 'The invitation could not be sent. Check the email settings in Supabase.' }
  const { error: e2 } = await db.from('staff').insert({ user_id: data.user.id, full_name: name, email, role })
  if (e2) { await db.auth.admin.deleteUser(data.user.id); return { error: 'The invitation could not be completed. Please try again.' } }
  revalidatePath('/team'); return { error: '' }
}
export async function setRole(id: string, role: Role): Promise<Result> {
  if (!await admin() || !isRole(role)) return NO
  const { error } = await (await serverClient()).from('staff').update({ role }).eq('user_id', id)
  revalidatePath('/team'); return { error: error ? (error.message.includes('at least one admin') ? 'There must be at least one admin.' : 'That role was not changed.') : '' }
}
export async function removeStaff(id: string): Promise<Result> {
  const me = await admin(); if (!me) return NO
  if (me.id === id) return { error: 'You cannot remove yourself. Ask another admin.' }
  // Their login stops too, so a removed leader cannot sign in again.
  let db; try { db = secretClient() } catch { return { error: 'Removing people is not set up. Add SUPABASE_SECRET_KEY on the server.' } }
  const { error } = await db.auth.admin.deleteUser(String(id))
  revalidatePath('/team'); return { error: error ? 'That person was not removed. Please try again.' : '' }
}
