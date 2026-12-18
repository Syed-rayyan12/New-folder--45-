'use client'

import { useState } from 'react'
import { EmblemArt } from '@/components/emblem-art'
import { dashboardRequest } from './dashboard-data'
import { RecordModal } from './record-modal'
import type { CustomerRecord } from './customer-records'

const seeds = Array.from({ length: 30 }, (_, index) => index + 1)

export function EmblemGrid({ selected, onSelect }: { selected?: number | null; onSelect?: (seed: number) => void } = {}) {
  return <ul className="customer-emblem-grid">
    {seeds.map(seed => <li key={seed}>{onSelect ?
      <button type="button" aria-pressed={selected === seed} onClick={() => onSelect(seed)}>
        <EmblemArt seed={-seed} size={62} /><span>Emblem {String(seed).padStart(2, '0')}</span>
      </button> :
      <div><EmblemArt seed={-seed} size={62} /><span>Emblem {String(seed).padStart(2, '0')}</span></div>}
    </li>)}
  </ul>
}

export function AssignCustomerEmblem({ customer, close, saved }: { customer: CustomerRecord; close: () => void; saved: (seed: number | null) => void }) {
  const [seed, select] = useState(customer.emblemSeed)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function save() {
    setBusy(true)
    setError('')
    try {
      await dashboardRequest('customers/' + customer.id + '/emblem', {
        method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ seed }),
      })
      saved(seed)
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Could not save the emblem.')
    } finally {
      setBusy(false)
    }
  }
  return <RecordModal title={'Assign emblem to ' + customer.firstName + ' ' + customer.lastName} onClose={() => { if (!busy) close() }} wide>
    <div className="customer-review-details"><div><dt>Origin</dt><dd>{customer.origin ? customer.origin.name + ", " + customer.origin.country : "Not submitted"}</dd></div><div><dt>Destination</dt><dd>{customer.destination ? customer.destination.name + ", " + customer.destination.country : "Not submitted"}</dd></div></div>
    {customer.origin && customer.destination ? <EmblemGrid selected={seed} onSelect={select} /> : <p>Ask the customer to complete both locations before assigning an emblem.</p>}
    {error && <p role="alert">{error}</p>}
    <footer className="customer-modal-actions">
      <button disabled={busy || seed === null} type="button" onClick={() => select(null)}>Clear selection</button>
      <button disabled={busy || !customer.origin || !customer.destination || seed === customer.emblemSeed} type="button" onClick={() => void save()}>Save assignment</button>
    </footer>
  </RecordModal>
}
