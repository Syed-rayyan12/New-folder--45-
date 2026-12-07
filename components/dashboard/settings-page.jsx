'use client'

import { useEffect, useRef, useState } from 'react'
import { Save, ShieldCheck, Trash2, X } from 'lucide-react'
import styles from '@/styles/dashboard/settings-page.module.css'
import { dashboardRequest } from './dashboard-data'

const EMPTY_PROFILE = { accountEmail:'', email:'', phone:'', language:'' }

function AccountNotice({ kind, onClose }) {
  const dialog = useRef(null)
  useEffect(() => { dialog.current?.showModal() }, [])
  return <dialog ref={dialog} className={styles.notice} onClose={onClose} aria-labelledby="settings-notice-title">
    <header><h2 id="settings-notice-title">{kind === 'two-factor' ? 'Two-Factor Authentication' : 'Delete Account'}</h2><button type="button" onClick={onClose} aria-label="Close account notice"><X size={17}/></button></header>
    <p>{kind === 'two-factor' ? 'Dashboard access is configured in the server environment. Two-factor authentication requires an account provider.' : 'Manage curator access through the server environment.'}</p>
    <button type="button" className={styles.secondaryButton} onClick={onClose}>Close</button>
  </dialog>
}

export function SettingsPage() {
  const [profile,setProfile] = useState(EMPTY_PROFILE)
  const [saved,setSaved] = useState(false)
  const [feedback,setFeedback] = useState('')
  const [passwordFeedback,setPasswordFeedback] = useState('')
  const [notice,setNotice] = useState(null)
  const [loading,setLoading] = useState(true)
  const [saving,setSaving] = useState(false)
  const [ready,setReady] = useState(false)
  useEffect(() => {
    const controller = new AbortController()
    dashboardRequest('settings', { signal: controller.signal })
      .then(data => { if (!controller.signal.aborted) { setProfile(data); setReady(true) } })
      .catch(error => { if (!controller.signal.aborted) setFeedback(error.message) })
      .finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [])
  const change = event => { setProfile(current => ({...current,[event.target.name]:event.target.value}));setSaved(false);setFeedback('') }
  const save = async event => {
    event.preventDefault()
    if (!ready || saving) return
    setSaving(true);setFeedback('')
    try {
      const savedProfile = await dashboardRequest('settings', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(profile) })
      setProfile(savedProfile);setSaved(true);setFeedback('Preferences saved.')
    } catch (error) {
      setSaved(false);setFeedback(error.message)
    } finally {
      setSaving(false)
    }
  }
  const password = async event => {
    event.preventDefault()
    setPasswordFeedback('Update DASHBOARD_PASSWORD in the server environment to rotate dashboard access.')
  }
  return <div className={styles.page}>
    <header className={styles.pageHead}><div><h1>ACCOUNT SETTINGS</h1><p>Manage the shared dashboard contact preferences.</p></div><button type="submit" form="settings-profile" className={styles.saveButton} disabled={!ready || saving}><Save size={13}/>{saving ? 'Saving…' : saved ? 'Changes Saved' : 'Save Changes'}</button></header>
    <div className={styles.body}>
      <div className={styles.formGrid}>
        <section className={styles.card} aria-labelledby="account-settings-heading"><header><h2 id="account-settings-heading">ACCOUNT SETTINGS</h2></header><form id="settings-profile" onSubmit={save} className={styles.form}>
          <label>ACCOUNT EMAIL<input aria-label="Account email" type="email" name="accountEmail" autoComplete="username" value={profile.accountEmail} onChange={change}/></label>
          <label>EMAIL ADDRESS<input aria-label="Email address" type="email" name="email" autoComplete="email" value={profile.email} onChange={change}/></label>
          <label>PHONE NUMBER<input aria-label="Phone number" type="tel" name="phone" autoComplete="tel" value={profile.phone} onChange={change}/></label>
          <label>LISTING LANGUAGE<input aria-label="Listing language" name="language" list="settings-languages" value={profile.language} onChange={change}/><datalist id="settings-languages">{['English','Spanish','French','Portuguese','Arabic','Urdu'].map(language => <option key={language} value={language}/>)}</datalist></label>
          {loading && <p role="status">Loading preferences…</p>}
          {feedback && <p role="status" className={saved ? styles.success : styles.feedback}>{feedback}</p>}
        </form></section>
        <section className={styles.card} aria-labelledby="change-password-heading"><header><h2 id="change-password-heading">CHANGE PASSWORD</h2></header><form onSubmit={password} className={styles.form}>
          <label>CURRENT PASSWORD<input aria-label="Current password" type="password" name="currentPassword" autoComplete="current-password" placeholder="••••••••••" required onChange={() => setPasswordFeedback('')}/></label>
          <label>NEW PASSWORD<input aria-label="New password" type="password" name="newPassword" autoComplete="new-password" placeholder="••••••••••" minLength={12} required onChange={() => setPasswordFeedback('')}/><span className={styles.passwordHint}>Dashboard access uses environment credentials.</span></label>
          <label>CONFIRM NEW PASSWORD<input aria-label="Confirm new password" type="password" name="confirmPassword" autoComplete="new-password" placeholder="••••••••••" minLength={10} required onChange={() => setPasswordFeedback('')}/></label>
          <button type="submit" className={styles.secondaryButton}>Update Password</button>
          {passwordFeedback && <p role="status" className={styles.feedback}>{passwordFeedback}</p>}
        </form></section>
      </div>
      <section className={styles.securityRow} aria-labelledby="two-factor-heading"><ShieldCheck size={16} className={styles.green}/><div><h2 id="two-factor-heading">Two-Factor Authentication</h2><p>Currently off. Recommended for accounts holding client records.</p></div><button type="button" className={styles.enableButton} onClick={() => setNotice('two-factor')}>Enable</button></section>
      <section className={styles.securityRow} aria-labelledby="delete-account-heading"><Trash2 size={16} className={styles.red}/><div><h2 id="delete-account-heading">Delete Account</h2><p>Once you delete your account, there is no going back. Please be certain.</p></div><button type="button" className={styles.deleteButton} onClick={() => setNotice('delete')}>Delete My Account</button></section>
    </div>
    {notice && <AccountNotice key={notice} kind={notice} onClose={() => setNotice(null)}/>}
  </div>
}
