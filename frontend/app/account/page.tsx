'use client'

import { useEffect, useState, type FormEvent } from 'react'
import { CustomerLogin } from '@/components/auth/customer-login'
import { PasswordSettings } from '@/components/auth/password-settings'
import { ProfileFields, type CustomerProfileFields } from '@/components/auth/profile-fields'
import { RecordModal } from '@/components/dashboard/record-modal'
import { OrderHistoryCard, type CustomerOrder } from '@/components/ui-layer/customer-order-details'
import { Edit3, LogOut, Package, UserRound } from 'lucide-react'
import { clearJourneyDraft, type JourneyPlace } from '@/lib/customer-journey'
import { EmblemArt } from '@/components/emblem-art'
import { GalaxyBackdrop } from '@/components/ui-layer/galaxy-backdrop'
import styles from '@/styles/dashboard/store.module.css'

type Orders = { email: string; orders: CustomerOrder[] }

export default function Account() {
  const [mode, setMode] = useState('')
  const [view, setView] = useState('orders')
  const [profileData, setProfileData] = useState<(CustomerProfileFields & { origin: JourneyPlace | null; destination: JourneyPlace | null; reference: string; emblemCode: string | null }) | null>(null)
  const [emblemSeed, setEmblemSeed] = useState<number | null>(null)
  const [data, setData] = useState<Orders | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [profile, setProfile] = useState<CustomerProfileFields | null>(null)
  const [editError, setEditError] = useState('')
  const [notice, setNotice] = useState('')

  async function load() {
    const result = await fetch('/api/customer/orders', { cache: 'no-store' })
    if (result.status === 401) { setData(null); return }
    if (!result.ok) throw new Error('Could not load your account.')
    setData(await result.json())
  }

  async function finishLogin() {
    sessionStorage.setItem('prvlg-login-toast', '1')
    const next = new URLSearchParams(location.search).get('next')
    location.assign(next === '/checkout' ? next : '/')
  }

  useEffect(() => {
    if (!data || view !== 'profile') return
    const controller = new AbortController()
    fetch('/api/customer/profile', { cache: 'no-store', signal: controller.signal })
      .then(response => response.ok ? response.json() : null)
      .then(profile => { setEmblemSeed(profile?.emblemSeed ?? null); setProfileData(profile) })
      .catch(() => {})
    return () => controller.abort()
  }, [data, view])

  async function editProfile() {
    setError('')
    setEditError('')
    try {
      const response = await fetch('/api/customer/profile', { cache: 'no-store' })
      if (!response.ok) throw new Error('Could not load your profile.')
      setProfile(await response.json())
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not load your profile.') }
  }

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const body = JSON.stringify(Object.fromEntries(new FormData(event.currentTarget)))
    setBusy(true)
    setEditError('')
    try {
      const response = await fetch('/api/customer/profile', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Could not save your profile.')
      setData(previous => previous && { ...previous, email: result.email })
      setProfile(null)
      setNotice('Profile saved.')
    } catch (err) { setEditError(err instanceof Error ? err.message : 'Could not save your profile.') }
    finally { setBusy(false) }
  }

  useEffect(() => {
    const params = new URLSearchParams(location.search)
    setMode(params.get('mode') ?? '')
    setView(params.get('view') === 'profile' ? 'profile' : 'orders')
    if (params.get('mode') === 'reset') { setLoading(false); return }
    load().catch(err => setError(err.message)).finally(() => setLoading(false))
  }, [])

  async function signOut() {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      const result = await fetch('/api/customer/logout', { method: 'POST' })
      if (!result.ok) throw new Error('Sign-out failed. Try again.')
      clearJourneyDraft()
      setData(null)
      window.dispatchEvent(new Event('prvlg-auth'))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Try again.')
    } finally {
      setBusy(false)
    }
  }

  return <main className="heritage-account-page">
    <GalaxyBackdrop />
    <div className={"heritage-account-card" + (data ? " heritage-account-card-wide" : "")}>
    <nav aria-label="Account navigation"><a className="customer-home-link" href="/">PRVLG <span aria-hidden="true">↗</span></a></nav>
    {data && <div className="customer-account-heading"><div><h1>{view === 'profile' ? 'My profile' : 'My orders'}</h1></div><button className="customer-account-button" disabled={busy} onClick={() => void signOut()}><LogOut size={16} /> Sign out</button></div>}
    {error && <p role="alert">{error}</p>}
    {data && notice && <p role="status">{notice}</p>}
    {loading ? <p>Loading account…</p> : data ? <>
      <nav className="customer-account-tabs"><a aria-current={view === 'profile' ? 'page' : undefined} href="/account?view=profile"><UserRound size={16} /> Profile</a><a aria-current={view === 'orders' ? 'page' : undefined} href="/account?view=orders"><Package size={16} /> Orders</a></nav>
      {view === 'profile' && <section className="customer-profile-card">
        <div className="customer-profile-identity"><span className="customer-profile-avatar"><UserRound size={27} /></span><div><strong>{profileData ? profileData.firstName + ' ' + profileData.lastName : 'My account'}</strong><p>{data.email}</p></div><button className="customer-account-button" disabled={busy} onClick={() => void editProfile()}><Edit3 size={15} /> Edit profile</button></div>
        <dl className="customer-review-details">
          <div><dt>Customer ID</dt><dd>{profileData?.reference || '?'}</dd></div><div><dt>Mark code</dt><dd>{profileData?.emblemCode || 'No journey yet'}</dd></div><div><dt>First name</dt><dd>{profileData?.firstName || '?'}</dd></div><div><dt>Last name</dt><dd>{profileData?.lastName || '?'}</dd></div>
          <div><dt>Email</dt><dd>{data.email}</dd></div><div><dt>Phone</dt><dd>{profileData?.phone || '?'}</dd></div>
          <div><dt>Origin</dt><dd>{profileData?.origin?.name || 'Pending'}</dd></div><div><dt>Current location</dt><dd>{profileData?.destination?.name || 'Pending'}</dd></div>
        </dl>
        {!profileData?.origin && <a className="customer-account-button" href="/">Complete your journey</a>}
      </section>}
      {view === 'profile' && <PasswordSettings />}
      {view === 'profile' && emblemSeed !== null && <section className="customer-assigned-emblem"><h2>My heritage emblem</h2><EmblemArt seed={-emblemSeed} size={104} /><p>Emblem {String(emblemSeed).padStart(2, '0')}</p></section>}
      {view === 'orders' && data.orders.length === 0 && <p>You have no orders yet.</p>}
      {view === 'orders' && data.orders.map((order, index) => <OrderHistoryCard key={order.id} order={order} expanded={index === 0} />)}
    </> : <CustomerLogin initialReset={mode === 'reset'} initialSignup={mode === 'signup'} onSignIn={finishLogin} />}
    {profile && <RecordModal title="Edit profile" onClose={() => { if (!busy) setProfile(null) }}>
      {editError && <p role="alert">{editError}</p>}
      <form className={styles.form} onSubmit={saveProfile}>
        <ProfileFields profile={profile} />
        <button className={styles.primary} disabled={busy}>Save profile</button>
      </form>
    </RecordModal>}
  </div>
  </main>
}
