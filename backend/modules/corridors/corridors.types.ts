import { z } from 'zod'
import { createHash } from 'node:crypto'
import type { Place } from '@/backend/http'

export const corridorQuery = z.object({ source: z.string().max(120).optional() })

export function corridorId(origin: Place, destination: Place) {
  const key = JSON.stringify([origin.name, origin.country, origin.lat, origin.lng, destination.name, destination.country, destination.lat, destination.lng])
  return createHash('sha256').update(key).digest('hex').slice(0, 24)
}
