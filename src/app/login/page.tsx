'use client'
import { useRouter } from 'next/navigation'
import { useState, type FormEvent } from 'react'
import { AuthCard } from '@/components/auth-card'
import { SAMPLE } from '@/lib/env'
import { browserClient } from '@/lib/supabase/browser'
export default function Login() {
  const router = useRouter(), [email, setEmail] = useState(''), [password, setPassword] = useState(''), [message, setMessage] = useState(''), [bad, setBad] = useState(false), [busy, setBusy] = useState(false)
  const say = (t: string, b = true) => { setMessage(t); setBad(b) }
  async function signIn(e: FormEvent) {
    e.preventDefault(); if (SAMPLE) return router.push('/')
    setBusy(true); const { error } = await browserClient().auth.signInWithPassword({ email: email.trim(), password })
    if (!error) { router.replace('/'); router.refresh(); return }
    setBusy(false); say(error.code === 'invalid_credentials' ? 'That email and password do not match.' : error.status === 429 ? 'Too many tries. Wait a minute, then try again.' : 'You could not be signed in. Check your connection and try again.')
  }
  async function forgot() {
    if (!email.trim()) return say('Type your email address first.')
    if (!SAMPLE) await browserClient().auth.resetPasswordForEmail(email.trim(), { redirectTo: `${location.origin}/auth/confirm` })
    say('If that address has a login, a reset link is on its way.', false)
  }
  return <AuthCard title="Sign in"><p className="muted">For leaders at City on a Hill Centurion.</p>{SAMPLE && <p className="notice">Sample mode: press Sign in to look around.</p>}<form onSubmit={signIn}><label className="field">Email<input type="email" autoComplete="username" required={!SAMPLE} value={email} onChange={e => setEmail(e.target.value)} /></label><label className="field">Password<input type="password" autoComplete="current-password" required={!SAMPLE} value={password} onChange={e => setPassword(e.target.value)} /></label>{message && <p className={bad ? 'error' : 'notice'} role="alert">{message}</p>}<button className="btn primary block" disabled={busy}>Sign in</button><button type="button" className="btn text block" onClick={forgot}>I forgot my password</button></form></AuthCard>
}
