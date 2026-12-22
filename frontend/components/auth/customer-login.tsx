'use client'

import { clearJourneyDraft, journeyDraft } from '@/lib/customer-journey'

import { useEffect, useState, type FormEvent } from 'react'
import { ProfileFields } from './profile-fields'
import { PasswordField } from './password-field'

export function CustomerLogin({ onSignIn, initialSignup = false, initialReset = false }: { onSignIn: () => Promise<void>; initialSignup?: boolean; initialReset?: boolean }) {
  const [signup, setSignup] = useState(initialSignup)
  const [forgot, setForgot] = useState(false)
  const [reset, setReset] = useState(false)
  const [recoveryEnabled, setRecoveryEnabled] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    fetch('/api/customer/password-reset', { cache: 'no-store', signal: controller.signal })
      .then(response => response.ok ? response.json() : null)
      .then(status => {
        if (!controller.signal.aborted && status?.enabled === true) {
          setRecoveryEnabled(true)
          if (initialReset) setReset(true)
        }
      }).catch(() => {})
    return () => controller.abort()
  }, [initialReset])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const fields = Object.fromEntries(new FormData(event.currentTarget))
    if ((signup || reset) && fields.password !== fields.confirmPassword) {
      setError('Passwords must match.')
      return
    }
    setBusy(true)
    setError('')
    setMessage('')
    try {
      if (forgot || reset) {
        const credentials = new URLSearchParams(window.location.hash.slice(1))
        const body = reset ? { ...fields, email: credentials.get('email'), token: credentials.get('token') } : fields
        const result = await fetch('/api/customer/' + (reset ? 'reset-password' : 'forgot-password'), {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
        })
        if (!result.ok) throw new Error((await result.json()).error || 'Try again.')
        if (reset) {
          history.replaceState(null, '', '/account')
          setReset(false)
          setMessage('Password reset successfully. Sign in with your new password.')
        } else setMessage('If your account exists, a reset link has been sent to your email.')
        return
      }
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

  if (forgot || reset) return <>
    <h1>{reset ? 'Reset password' : 'Forgot password?'}</h1>
    {error && <p role="alert">{error}</p>}
    {message && <p role="status">{message}</p>}
    <form className="heritage-auth-form" onSubmit={submit}>
      {reset ? <>
        <PasswordField name="password" label="New password" autoComplete="new-password" />
        <PasswordField name="confirmPassword" label="Confirm new password" autoComplete="new-password" />
      </> : <label>Email<input name="email" type="email" autoComplete="email" required maxLength={254} /></label>}
      <button className="collection-primary" disabled={busy}>{reset ? 'Reset password' : 'Send reset link'}</button>
    </form>
    <button type="button" className="heritage-auth-switch" disabled={busy} onClick={() => { setForgot(false); setReset(false); setError(''); setMessage(''); history.replaceState(null, '', '/account') }}>Back to sign in</button>
  </>

  return <>
    <h1>{signup ? 'Create your account' : 'Welcome back'}</h1>
    {error && <p role="alert">{error}</p>}
    {message && <p role="status">{message}</p>}
    <form className={signup ? "heritage-auth-form heritage-signup-form" : "heritage-auth-form"} onSubmit={submit}>
      {signup ? <ProfileFields /> : <label>Email<input name="email" type="email" autoComplete="email" required maxLength={254} /></label>}
      <PasswordField name="password" label="Password" autoComplete={signup ? 'new-password' : 'current-password'} />
      {signup && <PasswordField name="confirmPassword" label="Confirm password" autoComplete="new-password" />}
      <button className="collection-primary" disabled={busy}>{signup ? 'Create account' : 'Sign in'}</button>
    </form>
    {recoveryEnabled && !signup && <button type="button" className="heritage-auth-switch customer-forgot-link" disabled={busy} onClick={() => { setForgot(true); setError(''); setMessage('') }}>Forgot password?</button>}
    <button type="button" className="heritage-auth-switch" disabled={busy} onClick={() => { setSignup(!signup); setError(''); setMessage('') }}>
      {signup ? 'Back to sign in' : 'Create an account'}
    </button>
  </>
}
