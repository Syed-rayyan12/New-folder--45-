import { db } from '@/backend/db'
import type { Position, VisitInput } from './visits.types'

export const saveVisit = (data: VisitInput) => db.visit.upsert({
  where: { id: data.id }, create: data, update: {},
  select: { id: true, createdAt: true },
})
export const savePosition = (id: string, location: Position) => db.visit.update({
  where: { id }, data: { location }, select: { id: true, location: true },
})
