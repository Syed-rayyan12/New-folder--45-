'use client'

import { Line, LineChart, CartesianGrid, XAxis, YAxis } from 'recharts'
import { useReducedMotion } from 'framer-motion'
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from '@/components/ui/chart'
import { useEffect, useState } from 'react'
import { formatPrice } from '@/lib/commerce-store'
import { dashboardRequest } from './dashboard-data'
import styles from '@/styles/dashboard/store.module.css'

type Period = 'day' | 'week' | 'month'
type RevenueData = {
  revenue: Record<Period, number>
  chart: { time: string; cents: number }[]
  recentOrders: { id: string; reference: string; name: string; createdAt: string; totalCents: number; paid: boolean }[]
}
const periods = { day: 'Day', week: 'Week', month: 'Month' }
const chartConfig = { cents: { label: 'Revenue', color: '#83ed85' } } satisfies ChartConfig
const labels = { day: 'Today', week: 'Last 7 days', month: 'Last 30 days' }

export function RevenuePage() {
  const reduced = useReducedMotion()
  const [period, setPeriod] = useState<Period>('week')
  const [data, setData] = useState<RevenueData | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    setError('')
    setData(null)
    dashboardRequest('revenue?period=' + period, { signal: controller.signal })
      .then(result => { if (!controller.signal.aborted) setData(result) })
      .catch(err => { if (!controller.signal.aborted) setError(err.message) })
    return () => controller.abort()
  }, [period])

  const dateLabel = (time: string) => new Intl.DateTimeFormat('en-GB',
    period === 'day' ? { hour: '2-digit', timeZone: 'UTC' } : { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(time))

  return <section className={styles.page}>
    <header><h1>Revenue</h1></header>
    {error && <p role="alert">{error}</p>}
    {!data && !error && <p role="status">Loading revenue…</p>}
    {data && <>
      <div className={styles.metrics}>{(Object.keys(labels) as Period[]).map(key =>
        <div key={key}>{labels[key]}<strong>{formatPrice(data.revenue[key])}</strong></div>)}</div>
      <div className="revenue-trend-heading"><div><h2>Revenue over time</h2><strong>{formatPrice(data.revenue[period])}</strong><p>{labels[period]}</p></div><span className="revenue-trend-legend"><i /> Revenue</span></div>
      <div className={styles.tabs} aria-label="Revenue period" role="group">
        {(Object.keys(periods) as Period[]).map(key => <button key={key} type="button"
          aria-pressed={period === key} onClick={() => setPeriod(key)}>{periods[key]}</button>)}
      </div>
      <ChartContainer config={chartConfig}>
        <LineChart key={period} accessibilityLayer data={data.chart} margin={{ top: 16, right: 12, left: 4, bottom: 8 }}>
          <CartesianGrid vertical={false} stroke="#33443a" strokeDasharray="3 3" />
          <XAxis dataKey="time" tickFormatter={dateLabel} tickLine={false} axisLine={false} tickMargin={10} minTickGap={24} stroke="#9db1a1" fontSize={11} />
          <YAxis tickFormatter={formatPrice} tickLine={false} axisLine={false} width={76} stroke="#9db1a1" fontSize={11} domain={[0, data.chart.every(point => point.cents === 0) ? 100 : 'auto']} />
          <ChartTooltip cursor={{ stroke: '#83ed8570', strokeDasharray: '4 4' }} content={<ChartTooltipContent formatValue={formatPrice} formatLabel={dateLabel} />} />
          <Line type="monotone" dataKey="cents" name="Revenue" stroke="var(--color-cents)" strokeWidth={3}
            dot={{ r: 3, fill: '#83ed85', stroke: '#122017', strokeWidth: 1 }}
            activeDot={{ r: 6, fill: '#b6ffb0', stroke: '#122017', strokeWidth: 2 }}
            isAnimationActive={!reduced} animationDuration={900} animationEasing="ease-out" />
        </LineChart>
      </ChartContainer>
      <h2>Recent orders</h2>
      <div className={styles.scroll}><table>
        <thead><tr><th>Reference</th><th>Customer</th><th>Date</th><th>Order value</th><th>Revenue</th></tr></thead>
        <tbody>{data.recentOrders.map(order => <tr key={order.id}>
          <td>{order.reference}</td><td>{order.name}</td><td>{new Date(order.createdAt).toLocaleDateString()}</td>
          <td>{formatPrice(order.totalCents)}</td><td>{formatPrice(order.paid ? order.totalCents : 0)}</td>
        </tr>)}</tbody>
      </table>{!data.recentOrders.length && <p>No orders yet.</p>}</div>
    </>}
  </section>
}
