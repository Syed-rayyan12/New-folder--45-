import { HttpError, type Place } from '@/backend/http'
import { countBy, day, percent } from '@/backend/analytics'
import { campaignJourneys } from './campaign.repository'
import type { CampaignQuery } from './campaign.types'

export async function campaign({ period, from, to }: CampaignQuery) {
  const now = new Date()
  const hourly = period === '24h'
  const step = hourly ? 3600000 : day
  const days = period === '30d' ? 30 : 7
  const end = period === 'custom' && to ? new Date(Date.parse(to) + day) : new Date(now.getTime() + 1)
  const base = Math.floor(now.getTime() / step) * step
  const start = period === 'custom' && from ? new Date(from) : new Date(base - (hourly ? 23 : days - 1) * step)
  if ((period === 'custom' && (!from || !to)) || start >= end || end.getTime() - start.getTime() > 366 * day) {
    throw new HttpError(400, 'Choose a valid date range of up to 366 days.')
  }
  const rows = await campaignJourneys(start, end)
  const bucket = (date: Date) => date.toISOString().slice(0, hourly ? 13 : 10)
  const buckets = new Map<string, number>()
  for (let time = start.getTime(); time < end.getTime(); time += step) buckets.set(bucket(new Date(time)), 0)
  for (const row of rows) {
    const key = bucket(row.createdAt)
    buckets.set(key, (buckets.get(key) ?? 0) + 1)
  }
  return {
    total: rows.length,
    signups: rows.filter(row => row.profile && !row.profile.removedAt).length,
    completion: percent(rows.filter(row => row.completedAt).length, rows.length),
    sources: countBy(rows.map(row => row.visit.source)),
    devices: countBy(rows.map(row => row.visit.device)),
    campaigns: countBy(rows.map(row => row.visit.campaign || 'Unattributed')),
    landings: countBy(rows.map(row => row.visit.landing)),
    locations: countBy(rows.flatMap(row => row.destination ? [(row.destination as Place).name] : [])),
    daily: [...buckets],
    recent: rows.slice(0, 25).map(row => ({
      id: row.id, source: row.visit.source, time: row.createdAt,
      stage: row.completedAt ? 'Emblem generated' : row.profile ? 'Wishlist submitted' : row.destination ? 'Locations connected' : 'Origin selected',
    })),
  }
}
