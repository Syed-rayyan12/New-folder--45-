'use client'

import { clearJourneyDraft, journeyDraft } from '@/lib/customer-journey'

import { useState, type FormEvent } from 'react'
import { ProfileFields } from './profile-fields'

export function CustomerLogin({ onSignIn, initialSignup = false }: { onSignIn: () => Promise<void>; initialSignup?: boolean }) {
  const [signup, setSignup] = useState(initialSignup)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const fields = Object.fromEntries(new FormData(event.currentTarget))
    if (signup && fields.password !== fields.confirmPassword) {
      setError('Passwords must match.')
      return
    }
    setBusy(true)
    setError('')
    setMessage('')
    try {
      const result = await fetch('/api/customer/' + (signup ? 'signup' : 'login'), {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(signup ? { ...fields, journey: journeyDraft() } : fields),
      })
      if (!result.ok) throw new Error((await result.json()).error || 'Try again.')
      if (signup) {
        clearJourneyDraft()
        setSignup(false)
        setMessage('Account created. You can sign in now.')
      } else {
        const journey = journeyDraft()
        if (journey) {
          const saved = await fetch('/api/customer/journey', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(journey) })
          if (saved.ok) clearJourneyDraft()
        }
        window.dispatchEvent(new Event('prvlg-auth'))
        await onSignIn()
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Try again.')
    } finally {
      setBusy(false)
    }
  }

  return <>
    <h1>{signup ? 'Create your account' : 'Welcome back'}</h1>
    {error && <p role="alert">{error}</p>}
    {message && <p role="status">{message}</p>}
    <form className={signup ? "heritage-auth-form heritage-signup-form" : "heritage-auth-form"} onSubmit={submit}>
      {signup ? <ProfileFields /> : <label>Email<input name="email" type="email" autoComplete="email" required maxLength={254} /></label>}
      <label>Password<input name="password" type="password" autoComplete={signup ? 'new-password' : 'current-password'} required minLength={12} maxLength={128} /></label>
      {signup && <label>Confirm password<input name="confirmPassword" type="password" autoComplete="new-password" required minLength={12} maxLength={128} /></label>}
      <button className="collection-primary" disabled={busy}>{signup ? 'Create account' : 'Sign in'}</button>
    </form>
    <button type="button" className="heritage-auth-switch" disabled={busy} onClick={() => { setSignup(!signup); setError(''); setMessage('') }}>
      {signup ? 'Back to sign in' : 'Create an account'}
    </button>
  </>
}
