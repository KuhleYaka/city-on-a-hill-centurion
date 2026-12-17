'use client'
import { useRouter } from 'next/navigation'
import { useState, type FormEvent } from 'react'
import { AuthCard } from '@/components/auth-card'
import { browserClient } from '@/lib/supabase/browser'
export default function SetPassword() {
  const router = useRouter(), [p, setP] = useState(''), [error, setError] = useState(''), [busy, setBusy] = useState(false)
  async function save(e: FormEvent) { e.preventDefault(); if (p.length < 10) return setError('Use at least 10 characters.'); setBusy(true); const r = await browserClient().auth.updateUser({ password: p }); if (!r.error) { router.replace('/'); router.refresh(); return } setBusy(false); setError(r.error.code === 'same_password' ? 'Choose a password you have not used here before.' : r.error.code === 'weak_password' ? 'That password is too easy to guess. Try a longer one.' : 'The password was not saved. Open the link in your email again.') }
  return <AuthCard title="Choose a password"><form onSubmit={save}><label className="field">New password<input type="password" autoComplete="new-password" required value={p} onChange={e => setP(e.target.value)} /></label><p className="small muted">At least 10 characters. Three random words work well.</p>{error && <p className="error" role="alert">{error}</p>}<button className="btn primary block" disabled={busy}>Save and continue</button></form></AuthCard>
}
