'use client'

import { useEffect, useState } from 'react'
import styles from '@/styles/dashboard/store.module.css'
import { dashboardRequest } from './dashboard-data'
import { RecordModal } from './record-modal'

const fields = [['accountEmail', 'Account email', 'email'], ['email', 'Contact email', 'email'],
  ['phone', 'Phone', 'tel'], ['language', 'Language', 'text']]

export function SettingsPage() {
  const [profile, setProfile] = useState(null)
  const [modal, setModal] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    dashboardRequest('settings', { signal: controller.signal })
      .then(data => { if (!controller.signal.aborted) setProfile(data) })
      .catch(err => { if (!controller.signal.aborted) setError(err.message) })
    return () => controller.abort()
  }, [])

  async function save(data) {
    setBusy(true)
    setError('')
    try {
      const result = await dashboardRequest('settings', data ? { method: 'PUT',
        headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) } : { method: 'DELETE' })
      setProfile(result)
      setModal('')
    } catch (err) { setError(err.message) }
    finally { setBusy(false) }
  }

  return <section className={styles.page}>
    <header><h1>Account settings</h1></header>
    {!modal && error && <p role="alert">{error}</p>}
    {!profile && !error && <p>Loading preferences…</p>}
    {profile && <>
      <button type="button" onClick={() => { setError(''); setModal('View') }}>View preferences</button>
      <button type="button" onClick={() => { setError(''); setModal('Edit') }}>Edit preferences</button>
      <button type="button" onClick={() => { setError(''); setModal('Clear') }}>Clear preferences</button>
    </>}
    <p>Administrator sign-in credentials are configured on the server.</p>
    {modal && <RecordModal title={modal + ' preferences'} onClose={() => { if (!busy) setModal('') }}>
      {error && <p role="alert">{error}</p>}
      {modal === 'View' ? <dl>{fields.map(([name, label]) => <div key={name}><dt>{label}</dt><dd>{profile[name] || '—'}</dd></div>)}</dl>
        : modal === 'Edit' ? <form className={styles.form} onSubmit={event => {
        event.preventDefault()
        void save(Object.fromEntries(new FormData(event.currentTarget)))
      }}>
        {fields.map(([name, label, type]) => <label key={name}>{label}
          <input name={name} type={type} defaultValue={profile[name]} /></label>)}
        <button disabled={busy} className={styles.primary}>Save preferences</button>
      </form> : <>
        <p>Clear the saved contact and language preferences?</p>
        <button disabled={busy} type="button" onClick={() => void save()}>Clear preferences</button>
      </>}
    </RecordModal>}
  </section>
}
