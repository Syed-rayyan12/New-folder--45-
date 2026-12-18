'use client'

import { useCallback, useEffect, useState } from 'react'
import { dashboardRequest } from './dashboard-data'
import styles from '@/styles/dashboard/store.module.css'
import { CustomerDetails, type CustomerRecord } from './customer-records'
import { RecordModal } from './record-modal'

export function CustomerApprovals() {
  const [customers, setCustomers] = useState<CustomerRecord[] | null>(null)
  const [selected, setSelected] = useState<CustomerRecord | null>(null)
  const [busy, setBusy] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  const load = useCallback(async (signal?: AbortSignal) => {
    try {
      setCustomers(await dashboardRequest('customers/pending', { signal }))
    } catch (err) {
      if (!signal?.aborted) setError(err instanceof Error ? err.message : 'Could not load signup requests.')
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    void load(controller.signal)
    return () => controller.abort()
  }, [load])

  async function approve(customer: CustomerRecord) {
    setBusy(customer.id)
    setMessage('')
    setError('')
    try {
      await dashboardRequest('customers/' + customer.id + '/approve', { method: 'POST' })
      setMessage(customer.email + ' can now sign in.')
      setSelected(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not approve this customer.')
    } finally {
      await load()
      setBusy('')
    }
  }

  return <section className={styles.page} aria-labelledby="customer-approvals-heading">
    <header>
      <h1 id="customer-approvals-heading">Customer approvals</h1>
      <button type="button" disabled={Boolean(busy)} onClick={() => { setError(''); void load() }}>Refresh</button>
    </header>
    {error && <p role="alert">{error}</p>}
    {message && <p role="status">{message}</p>}
    {!customers && !error && <p>Loading signup requests…</p>}
    {customers?.length === 0 && <p>No customer signups are awaiting approval.</p>}
    {customers && customers.length > 0 && <div className={styles.scroll}>
      <table>
        <thead><tr><th>Customer ID</th><th>Name</th><th>Email</th><th>Phone</th><th>Origin</th><th>Destination</th><th>Requested</th><th>Action</th></tr></thead>
        <tbody>{customers.map(customer => <tr key={customer.id}>
          <td>{customer.reference}</td><td>{customer.firstName} {customer.lastName}</td><td>{customer.email}</td><td>{customer.phone}</td>
          <td>{customer.origin?.name ?? "Pending"}</td><td>{customer.destination?.name ?? "Pending"}</td><td><time dateTime={customer.createdAt}>{new Date(customer.createdAt).toLocaleString()}</time></td>
          <td><button disabled={Boolean(busy)} onClick={() => { setError(''); setSelected(customer) }}>Review</button></td>
        </tr>)}</tbody>
      </table>
    </div>}
    {selected && <RecordModal title="Review signup" onClose={() => { if (!busy) setSelected(null) }}>
      <div className="customer-review-heading"><strong>{selected.firstName} {selected.lastName}</strong><span>Pending approval</span></div>
      <CustomerDetails record={selected} />
      {error && <p role="alert">{error}</p>}
      <footer className="customer-modal-actions"><button type="button" disabled={Boolean(busy)} onClick={() => setSelected(null)}>Close</button>
      <button className={styles.primary} disabled={Boolean(busy)} onClick={() => void approve(selected)}>
        {busy ? 'Approving…' : 'Approve'}
      </button></footer>
    </RecordModal>}
  </section>
}
