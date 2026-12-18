import { Prisma } from '@prisma/client'
import { db } from '@/backend/db'

export const connectedJourneys = (source?: string) => db.journey.findMany({
  where: { destination: { not: Prisma.DbNull }, ...(source ? { visit: { source } } : {}) },
  orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
  select: { origin: true, destination: true, createdAt: true, emblemSeed: true, visit: { select: { source: true } } },
})
