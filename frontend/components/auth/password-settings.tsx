'use client'

import { useState, type FormEvent } from 'react'
import { PasswordField } from './password-field'

export function PasswordSettings() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const form = event.currentTarget
    const fields = Object.fromEntries(new FormData(form))
    setError(''); setNotice('')
    if (fields.password !== fields.confirmPassword) { setError('Passwords must match.'); return }
    setBusy(true)
    try {
      const result = await fetch('/api/customer/password', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(fields) })
      if (!result.ok) throw new Error((await result.json()).error || 'Could not change your password.')
      form.reset()
      setNotice('Password changed successfully.')
    } catch (err) { setError(err instanceof Error ? err.message : 'Try again.') }
    finally { setBusy(false) }
  }
  return <section className="customer-profile-card customer-password-settings">
    <h2>Change password</h2>
    <form className="heritage-auth-form" onSubmit={submit}>
      <PasswordField name="currentPassword" label="Current password" autoComplete="current-password" />
      <PasswordField name="password" label="New password" autoComplete="new-password" />
      <PasswordField name="confirmPassword" label="Confirm new password" autoComplete="new-password" />
      {error && <p role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}
      <button className="collection-primary" disabled={busy}>{busy ? 'Saving…' : 'Change password'}</button>
    </form>
  </section>
}
