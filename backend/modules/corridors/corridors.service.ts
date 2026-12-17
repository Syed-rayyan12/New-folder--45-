import { corridorId } from './corridors.types'
import type { Place } from '@/backend/http'
import { connectedJourneys } from './corridors.repository'
import { day, percent } from '@/backend/analytics'

const project = ({ lat, lng }: Place) => [490 + lng * (920 / 360), 265 - lat * (500 / 180)]
const week = 7 * day

export async function corridors(source?: string) {
  const groups = new Map<string, { origin: Place; destination: Place; dates: Date[]; sources: Set<string>; emblemSeed: number | null }>()
  const rows = await connectedJourneys(source)
  for (const row of rows) {
    const origin = row.origin as Place
    const destination = row.destination as Place
    const key = corridorId(origin, destination)
    const group = groups.get(key) ?? { origin, destination, dates: [], sources: new Set(), emblemSeed: null }
    group.dates.push(row.createdAt)
    group.sources.add(row.visit.source)
    const storedSeed = row.mark?.match(/^PRVLG-([0-9a-f]{8})$/i)?.[1]
    if (group.emblemSeed === null && storedSeed) group.emblemSeed = Number.parseInt(storedSeed, 16)
    groups.set(key, group)
  }
  const now = Date.now()
  return [...groups].map(([key, { origin, destination, dates, sources, emblemSeed }]) => {
    const point = project(origin)
    const target = project(destination)
    const weekly = Array.from({ length: 12 }, () => 0)
    for (const date of dates) {
      const index = Math.floor((now - date.getTime()) / week)
      if (index >= 0 && index < weekly.length) weekly[index]++
    }
    const current = weekly.slice(0, 4).reduce((sum, count) => sum + count, 0)
    const prior = weekly.slice(4, 8).reduce((sum, count) => sum + count, 0)
    return {
      id: key, emblemSeed,
      from: origin.name, origin: origin.country, fromCode: origin.code,
      to: destination.name, country: destination.country, toCode: destination.code,
      point, target, bend: [(point[0] + target[0]) / 2, Math.min(point[1], target[1]) - 45],
      audience: dates.length, share: percent(dates.length, rows.length),
      growth: prior ? percent(current - prior, prior) : null, weekly, sources: [...sources].sort(),
    }
  }).sort((a, b) => b.audience - a.audience || a.id.localeCompare(b.id))
}
