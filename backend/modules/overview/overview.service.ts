import { countBy, percent } from '@/backend/analytics'
import type { Place } from '@/backend/http'
import { corridors } from '../corridors/corridors.service'
import { overviewRecords } from './overview.repository'
import type { OverviewMetrics } from './overview.types'

export async function overview() {
  const [[audienceProfiles, marks, journeys, events], routes] = await Promise.all([overviewRecords(), corridors()])
  const metrics: OverviewMetrics = { audienceProfiles, marks, journeys: journeys.length, completion: percent(marks, journeys.length), corridors: routes.length }
  return {
    metrics,
    origins: countBy(journeys.flatMap(row => row.origin ? [(row.origin as Place).country] : [])),
    corridors: routes.slice(0, 10),
    signals: events.map(event => ({ ...event, created_at: event.createdAt })),
  }
}
