'use client'

import { useEffect, useState } from 'react'
import { EmblemArt } from '@/components/emblem-art'
import { dashboardRequest } from './dashboard-data'
import { RecordModal } from './record-modal'
import styles from '@/styles/dashboard/store.module.css'

export function EmblemsPage() {
  const [designs, setDesigns] = useState([])
  const [selected, setSelected] = useState(null)
  const [countries, setCountries] = useState([])
  const [assignments, setAssignments] = useState([])
  const [country, setCountry] = useState('')
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    const controller = new AbortController()
    dashboardRequest('emblem-library', { signal: controller.signal }).then(setDesigns)
      .catch(err => { if (!controller.signal.aborted) setError(err.message) })
    dashboardRequest('country-emblems', { signal: controller.signal }).then(setAssignments).catch(err => { if (!controller.signal.aborted) setError(err.message) })
    fetch('/locations/countries.json', { signal: controller.signal }).then(response => response.json()).then(setCountries).catch(err => { if (!controller.signal.aborted) setError(err.message) })
    return () => controller.abort()
  }, [])
  async function rename(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      const name = new FormData(event.currentTarget).get('name')
      const saved = await dashboardRequest('emblem-library/' + selected.seed, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name }),
      })
      setDesigns(items => items.map(item => item.seed === saved.seed ? saved : item))
      setSelected(null)
    } catch (err) { setError(err.message) } finally { setBusy(false) }
  }
  async function saveCountry(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const seed = Number(new FormData(event.currentTarget).get('seed'))
      const saved = await dashboardRequest('country-emblems/' + country, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ seed }) })
      setAssignments(items => [...items.filter(item => item.code !== saved.code), saved])
      setNotice('Country emblem saved.')
    } catch (err) { setError(err.message) } finally { setBusy(false) }
  }
  return <section className={styles.page}>
    <header><h1>Emblem library</h1><span>{designs.length} designs</span></header>
    {error && <p role="alert">{error}</p>}
    <form className={styles.form} onSubmit={saveCountry}>
      <h2>Country emblem</h2>
      <label>Country of origin<select required value={country} onChange={event => { setCountry(event.target.value); setNotice('') }}><option value="">Choose a country</option>{countries.map(item => <option key={item.code} value={item.code}>{item.name}</option>)}</select></label>
      <label>Design<select key={country} name="seed" required defaultValue={assignments.find(item => item.code === country)?.seed || ''}><option value="">Choose a design</option>{designs.map(item => <option key={item.seed} value={item.seed}>{item.name || 'Emblem ' + String(item.seed).padStart(2, '0')}</option>)}</select></label>
      <button className={styles.primary} disabled={busy || !country}>Save country emblem</button>
      {notice && <p role="status">{notice}</p>}
    </form>
    <ul className="customer-emblem-grid">
      {designs.map(design => <li key={design.seed}><button type="button" onClick={() => { setSelected(design); setError('') }}>
        <EmblemArt seed={-design.seed} size={62} /><span>{design.name || 'Emblem ' + String(design.seed).padStart(2, '0')}</span><small>Edit name</small>
      </button></li>)}
    </ul>
    {selected && <RecordModal title="Name emblem" onClose={() => { if (!busy) setSelected(null) }}>
      <EmblemArt seed={-selected.seed} size={100} />
      <form className={styles.form} onSubmit={rename}>
        <label>Emblem name<input name="name" required maxLength={90} defaultValue={selected.name || ''} autoFocus /></label>
        <button className={styles.primary} disabled={busy}>Save name</button>
        {error && <p role="alert">{error}</p>}
      </form>
    </RecordModal>}
  </section>
}
