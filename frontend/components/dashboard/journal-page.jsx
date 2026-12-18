'use client'

import { useState } from 'react'
import { useDashboard, useDashboardSearch } from './dashboard-data'
import { RecordModal } from './record-modal'
import styles from '@/styles/dashboard/store.module.css'

export function JournalPage() {
  const search = useDashboardSearch().trim().toLowerCase()
  const { events, mutate, error } = useDashboard()
  const [category, setCategory] = useState('')
  const [status, setStatus] = useState('')
  const [action, setAction] = useState(null)
  const [busy, setBusy] = useState(false)
  const rows = events.filter(row => (!category || row.category === category) &&
    (!status || row.unread === (status === 'unread')) &&
    [row.title, row.description, row.category].join(' ').toLowerCase().includes(search))

  async function save() {
    setBusy(true)
    try {
      const path = '/dashboard/journal'
      const success = action.mode === 'Mark all read' ? await mutate(path + '/read-all', 'POST') :
        action.mode === 'Delete' ? await mutate(path + '/' + action.record.id, 'DELETE') :
          await mutate(path + '/' + action.record.id, 'PATCH', { unread: !action.record.unread })
      if (success) setAction(null)
    } finally { setBusy(false) }
  }

  return <section className={styles.page}>
    <header><h1>Journal</h1><button disabled={!events.some(event => event.unread)}
      onClick={() => setAction({ mode: 'Mark all read' })}>Mark all as read</button></header>
    <div className={styles.tabs}>
      <label>Category <select value={category} onChange={event => setCategory(event.target.value)}>
        <option value="">All activity</option>{['Audience', 'Corridors', 'Generated Marks', 'System Alerts'].map(value => <option key={value}>{value}</option>)}
      </select></label>
      <label>Status <select value={status} onChange={event => setStatus(event.target.value)}>
        <option value="">All statuses</option><option value="read">Read</option><option value="unread">Unread</option>
      </select></label>
    </div>
    {!action && error && <p role="alert">{error}</p>}
    <div className={styles.scroll}><table><thead><tr><th>Event</th><th>Category</th><th>Recorded</th><th>Status</th><th>Actions</th></tr></thead>
      <tbody>{rows.map(record => <tr key={record.id}>
        <td>{record.title}</td><td>{record.category}</td><td>{new Date(record.time).toLocaleString()}</td>
        <td>{record.unread ? 'Unread' : 'Read'}</td>
        <td>{['View', 'Edit', 'Delete'].map(mode => <button key={mode} onClick={() => setAction({ mode, record })}>{mode}</button>)}</td>
      </tr>)}</tbody>
    </table>{!rows.length && <p>No matching events.</p>}</div>
    {action && <RecordModal title={action.mode === 'Mark all read' ? 'Mark all as read' : action.mode + ' notification'}
      onClose={() => { if (!busy) setAction(null) }}>
      {error && <p role="alert">{error}</p>}
      {action.record && <><h3>{action.record.title}</h3><p>{action.record.description}</p></>}
      {action.mode === 'Edit' && <button disabled={busy} onClick={save}>Mark as {action.record.unread ? 'read' : 'unread'}</button>}
      {action.mode === 'Delete' && <><p>Permanently delete this notification?</p><button disabled={busy} onClick={save}>Delete notification</button></>}
      {action.mode === 'Mark all read' && <button disabled={busy} onClick={save}>Mark all as read</button>}
    </RecordModal>}
  </section>
}
