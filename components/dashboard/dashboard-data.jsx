'use client'

import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { isLocalApiHost } from '@/lib/local-api'

const Context = createContext(null)
export const useDashboard = () => useContext(Context)
export const DashboardSearch = createContext('')
export const useDashboardSearch = () => useContext(DashboardSearch)

const EMPTY = {
  overview: { metrics: { waitlist: 0, marks: 0, journeys: 0, completion: 0, corridors: 0 }, origins: [], corridors: [], signals: [] },
  audience: [], corridors: [], events: [],
}
const endpoints = {
  Overview: [['overview', 'overview']],
  Corridors: [['corridors', 'corridors'], ['audience', 'audience']],
  Audience: [['audience', 'audience']],
  Journal: [['events', 'journal']],
}

export async function dashboardRequest(path, options) {
  if (!isLocalApiHost()) throw new Error('Dashboard data is available on localhost.')
  const response = await fetch('/api/dashboard/' + path, { cache: 'no-store', ...options })
  if (response.ok) return response.json()
  const data = await response.json().catch(() => null)
  if (response.status === 401) {
    const next = window.location.pathname + window.location.search
    window.location.replace('/main-dashboard/login?next=' + encodeURIComponent(next))
  }
  throw new Error(data?.error || 'Dashboard data could not be loaded.')
}

export function DashboardData({ children, activePage = 'Overview' }) {
  const [data, setData] = useState(EMPTY)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(Boolean(endpoints[activePage]))
  const refresh = useCallback(async signal => {
    const entries = endpoints[activePage]
    if (!entries) return
    const values = await Promise.all(entries.map(async ([key, path]) => [key, await dashboardRequest(path, { signal })]))
    if (!signal?.aborted) setData({ ...EMPTY, ...Object.fromEntries(values) })
  }, [activePage])

  useEffect(() => {
    const controller = new AbortController()
    setLoading(Boolean(endpoints[activePage]))
    setError('')
    refresh(controller.signal)
      .catch(error => { if (!controller.signal.aborted) setError(error.message) })
      .finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [activePage, refresh])

  async function mutate(path, method, data) {
    setError('')
    try {
      await dashboardRequest(path.replace(/^\/dashboard\//, ''), {
        method,
        ...(data === undefined ? {} : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) }),
      })
    } catch (error) {
      setError(error.message)
      return false
    }
    try { await refresh() } catch (error) { setError(error.message) }
    return true
  }

  return <Context.Provider value={{ ...data, error, loading, mutate }}>{children}</Context.Provider>
}
