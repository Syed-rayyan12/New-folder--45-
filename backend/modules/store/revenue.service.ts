import { revenueRecords } from './revenue.repository'

export async function revenueSummary(period: 'day' | 'week' | 'month', now = new Date()) {
  const day = 86400000
  const daily = period !== 'day'
  const size = daily ? day : 3600000
  const totalBuckets = period === 'month' ? 30 : period === 'week' ? 7 : 24
  const today = Math.floor(now.getTime() / day) * day
  const start = daily ? today - (totalBuckets - 1) * day : today
  const end = today + day
  const monthStart = today - 29 * day
  const weekStart = today - 6 * day
  const [paidOrders, recentOrders] = await revenueRecords(new Date(monthStart), new Date(end))
  const chart = Array.from({ length: totalBuckets }, (_, index) => ({
    time: new Date(start + index * size).toISOString(), cents: 0,
  }))
  const revenue = { day: 0, week: 0, month: 0 }
  for (const order of paidOrders) {
    if (!order.paidAt) continue
    const time = order.paidAt.getTime()
    revenue.month += order.totalCents
    if (time >= weekStart) revenue.week += order.totalCents
    if (time >= today) revenue.day += order.totalCents
    if (time >= start) chart[Math.floor((time - start) / size)].cents += order.totalCents
  }
  return { revenue, chart, recentOrders }
}
