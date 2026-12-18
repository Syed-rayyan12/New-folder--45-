'use client'

import { useEffect, useRef, useState, type FormEvent } from 'react'
import type { JourneyPlace } from '@/lib/customer-journey'
import { ProfileFields, type CustomerProfileFields } from '@/components/auth/profile-fields'
import { AssignCustomerEmblem } from './customer-emblems'
import { OrderHistoryCard, type CustomerOrder } from '@/components/ui-layer/customer-order-details'
import { formatPrice } from '@/lib/commerce-store'
import { RecordActions } from './record-actions'
import { RecordModal } from './record-modal'
import { dashboardRequest, useDashboardSearch } from './dashboard-data'
import styles from '@/styles/dashboard/store.module.css'

export type CustomerRecord = CustomerProfileFields & { id: string; reference: string; emblemCode: string | null; role: 'CUSTOMER' | 'ADMIN'; status: 'PENDING' | 'APPROVED' | 'REJECTED'; createdAt: string; emblemSeed: number | null; origin: JourneyPlace | null; destination: JourneyPlace | null }
export const customerStatus = (record: CustomerRecord) => ({ PENDING: 'Pending approval', APPROVED: 'Approved', REJECTED: 'Rejected' })[record.status]
type CustomerList = { total: number; customers: CustomerRecord[] }
type Action = { mode: 'View' | 'Edit' | 'Delete'; record: CustomerRecord }

export function CustomerDetails({ record }: { record: CustomerRecord }) {
  const fields = [['Customer ID', record.reference], ['Mark', record.emblemCode || 'Awaiting assignment'], ['First name', record.firstName], ['Last name', record.lastName], ['Email', record.email],
    ['Phone', record.phone], ['Role', record.role], ['Status', customerStatus(record)], ['Created', new Date(record.createdAt).toLocaleString()], ['Origin', record.origin ? record.origin.name + ', ' + record.origin.country : 'Not submitted'], ['Destination', record.destination ? record.destination.name + ', ' + record.destination.country : 'Not submitted']]
  return <dl className="customer-review-details">{fields.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value || '—'}</dd></div>)}</dl>
}

function CustomerOrders({ id }: { id: string }) {
  const [orders, setOrders] = useState<CustomerOrder[] | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    const controller = new AbortController()
    dashboardRequest('customers/' + id + '/orders', { signal: controller.signal })
      .then(result => { if (!controller.signal.aborted) setOrders(result.orders) })
      .catch(error => { if (!controller.signal.aborted) setError(error.message) })
    return () => controller.abort()
  }, [id])
  return <section className="customer-order-history">
    <h3>Customer order history</h3>
    {error && <p role="alert">{error}</p>}
    {!orders && !error && <p role="status">Loading orders...</p>}
    {orders && <><p>{orders.length} orders ? {formatPrice(orders.reduce((sum, order) => sum + order.totalCents, 0))} total order value</p>
      {!orders.length && <p>No orders yet.</p>}
      {orders.map((order, index) => <OrderHistoryCard key={order.id} order={order} admin expanded={index === 0} />)}
    </>}
  </section>
}

export function CustomerRecords() {
  const openedAssignment = useRef(false)
  const [emblem, setEmblem] = useState<CustomerRecord | null>(null)
  const [data, setData] = useState<CustomerList | null>(null)
  const [action, setAction] = useState<Action | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [modalError, setModalError] = useState('')
  const query = useDashboardSearch().trim().toLowerCase()
  const rows = data?.customers.filter(row => [row.reference, row.emblemCode, row.firstName, row.lastName, row.email, row.phone, customerStatus(row)]
    .join(' ').toLowerCase().includes(query)) ?? []

  async function load(signal?: AbortSignal) {
    const result = await dashboardRequest('customers', { signal })
    if (!signal?.aborted) setData(result)
  }

  useEffect(() => {
    const controller = new AbortController()
    load(controller.signal).catch(err => { if (!controller.signal.aborted) setError(err.message) })
    return () => controller.abort()
  }, [])

  useEffect(() => {
    if (!data || openedAssignment.current) return
    openedAssignment.current = true
    const id = new URLSearchParams(location.search).get('assign')
    const record = data.customers.find(customer => customer.id === id)
    if (record) setEmblem(record)
  }, [data])

  async function save(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault()
    if (!action || busy) return
    setBusy(true)
    setNotice('')
    setModalError('')
    try {
      const path = 'customers/' + action.record.id
      if (action.mode === 'Delete') {
        await dashboardRequest(path, { method: 'DELETE' })
      } else if (event) {
        const fields = Object.fromEntries(new FormData(event.currentTarget))
        await dashboardRequest(path, { method: 'PATCH', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(fields) })
      }
      setAction(null)
      setNotice(action.mode === 'Delete' ? 'Customer account deleted.' : 'Customer profile updated.')
      await load().catch(err => setError(err.message))
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Could not save this change.')
    } finally {
      setBusy(false)
    }
  }

  return <section className={styles.page}>
    <header><h1>Customers</h1><a href="/main-dashboard/approvals">Customer approvals</a></header>
    {data && <p>Total customers <strong>{data.total}</strong></p>}
    {error && <p role="alert">{error}</p>}
    {notice && <p role="status">{notice}</p>}
    {!data && !error && <p>Loading customers…</p>}
    {data && <div className={styles.scroll}><table>
      <thead><tr><th>Customer ID</th><th>First name</th><th>Last name</th><th>Email</th><th>Phone</th><th>Origin</th><th>Destination</th><th>Role</th><th>Status</th><th>Mark</th><th>Actions</th></tr></thead>
      <tbody>{rows.map(record => <tr key={record.id}>
        <td>{record.reference}</td><td>{record.firstName || '—'}</td><td>{record.lastName || '—'}</td><td>{record.email}</td>
        <td>{record.phone || '—'}</td><td>{record.origin?.name ?? "Pending"}</td><td>{record.destination?.name ?? "Pending"}</td><td>{record.role}</td><td>{customerStatus(record)}</td><td>{record.emblemCode || 'Awaiting assignment'}</td>
        <td><RecordActions label={'Actions for ' + record.email} actions={[
          { label: 'View', onSelect: () => { setModalError(''); setAction({ record, mode: 'View' }) } },
          { label: 'Edit', onSelect: () => { setModalError(''); setAction({ record, mode: 'Edit' }) } },
          { label: 'Assign emblem', onSelect: () => setEmblem(record) },
          { label: 'Delete', onSelect: () => { setModalError(''); setAction({ record, mode: 'Delete' }) } },
        ]} /></td>
      </tr>)}</tbody>
    </table>{!rows.length && <p>{query ? 'No customers match your search.' : 'No customers yet.'}</p>}</div>}
    {emblem && <AssignCustomerEmblem customer={emblem} close={() => setEmblem(null)} saved={() => {
      void load().catch(err => setError(err.message))
      setEmblem(null)
      setNotice('Emblem assignment saved.')
    }} />}
    {action && <RecordModal wide={action.mode === 'View'} title={action.mode + ' customer'} onClose={() => { if (!busy) setAction(null) }}>
      {modalError && <p role="alert">{modalError}</p>}
      {action.mode === 'View' && <><CustomerDetails record={action.record} /><CustomerOrders id={action.record.id} /></>}
      {action.mode === 'Edit' && <form className={styles.form} onSubmit={save}>
        <ProfileFields profile={action.record} />
        <label>Account status<select name="status" defaultValue={action.record.status}><option value="PENDING">Pending approval</option><option value="APPROVED">Approved</option><option value="REJECTED">Rejected</option></select></label>
        <button className={styles.primary} disabled={busy}>Save customer</button>
      </form>}
      {action.mode === 'Delete' && <>
        <p>Permanently delete the account for {action.record.email}? Their sessions will end and their order history will remain in Orders.</p>
        <button type="button" disabled={busy} onClick={() => void save()}>Delete customer</button>
      </>}
    </RecordModal>}
  </section>
}
