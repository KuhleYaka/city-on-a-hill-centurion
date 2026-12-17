'use client'
import { useState, type FormEvent } from 'react'
import { SAMPLE } from '@/lib/env'
import { AGES, SOURCES, isMinor } from '@/lib/types'
import { phoneOk, registerVisitor, type Visitor } from '@/lib/welcome'
import { AuthCard } from './auth-card'

const BLANK: Visitor = { first: '', last: '', phone: '', consent: false, age: '', guardian: '', area: '', source: '', email: '' }
const PROBLEM = { closed: 'Check-in is not open yet. Please speak to someone at the welcome desk.', full: 'Please give your details to someone at the welcome desk.', invalid: 'Please check your details and try again.', offline: 'That did not send. Check your connection and try again.' }

/** Opened on a visitor's own phone by the welcome QR code. */
export function WelcomeForm() {
  const [v, setV] = useState(BLANK), [again, setAgain] = useState(false), [error, setError] = useState(''), [busy, setBusy] = useState(false), [done, setDone] = useState('')
  const set = (k: keyof Visitor, x: string | boolean) => setV(o => ({ ...o, [k]: x }))
  async function submit(e: FormEvent) {
    e.preventDefault()
    const t = { ...v, first: v.first.trim(), last: v.last.trim(), phone: v.phone.trim(), guardian: isMinor(v.age) ? v.guardian.trim() : '' }
    if (!t.first || !t.last) return setError('Add your first name and surname.')
    if (!phoneOk(t.phone)) return setError('Add your cell number, such as 082 555 0101.')
    if (isMinor(t.age) && !t.guardian) return setError('Add the name of a parent or guardian.')
    if (!t.consent) return setError('Tick the box so that we may keep your details.')
    setError(''); setBusy(true); const a = await registerVisitor(t); setBusy(false)
    if (a === 'ok') { setDone(t.first); scrollTo(0, 0) } else setError(PROBLEM[a])
  }
  const sample = SAMPLE && <p className="notice">This is a demo. Please do not enter real details.</p>
  if (done) return <AuthCard title={`Welcome, ${done}!`}><p role="status">You are checked in. We are glad you are here.</p>{sample}<button className="btn primary block" onClick={() => { setV(x => ({ ...BLANK, last: x.last, phone: x.phone, area: x.area })); setDone('') }}>Add someone who came with me</button></AuthCard>
  const text = (k: 'first' | 'last' | 'phone' | 'guardian' | 'area' | 'email', label: string, x: React.InputHTMLAttributes<HTMLInputElement> = {}) => <label className="field">{label}<input value={v[k]} onChange={e => set(k, e.target.value)} maxLength={k === 'phone' ? 40 : 100} {...x} /></label>
  return <AuthCard title="Welcome! We are glad you came"><p className="muted">Tell us who you are, so that we can greet you properly.</p>{sample}
    <form onSubmit={submit} noValidate>
      <div className="seg" role="group" aria-label="Have you been here before?">{[[false, 'My first time'], [true, 'I have been before']].map(([k, l]) => <button key={String(k)} type="button" aria-pressed={again === k} onClick={() => setAgain(k as boolean)}>{l}</button>)}</div>
      {text('first', 'First name', { autoComplete: 'given-name' })}{text('last', 'Surname', { autoComplete: 'family-name' })}{text('phone', 'Cell number', { type: 'tel', autoComplete: 'tel' })}
      {!again && <><label className="field">Age<select value={v.age} onChange={e => set('age', e.target.value)}><option value="">Choose</option>{AGES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>{isMinor(v.age) && text('guardian', 'Parent or guardian')}
        {text('area', 'Where do you live? (optional)', { placeholder: 'Such as The Reeds' })}<label className="field">How did you hear about us? (optional)<select value={v.source} onChange={e => set('source', e.target.value)}><option value="">Choose</option>{SOURCES.map(s => <option key={s}>{s}</option>)}</select></label></>}
      <label className="tick"><input type="checkbox" checked={v.consent} onChange={e => set('consent', e.target.checked)} /><span>City on a Hill Centurion may keep these details and contact me. For anyone under 18, a parent or guardian agrees.</span></label>
      {error && <p className="error" role="alert">{error}</p>}<button className="btn primary block" disabled={busy}>{busy ? 'Sending' : 'Check in'}</button>
    </form></AuthCard>
}
