import { db } from '@/backend/db'

export const overviewRecords = () => Promise.all([
  db.profile.count({ where: { removedAt: null } }),
  db.journey.count({ where: { completedAt: { not: null } } }),
  db.journey.findMany({ select: { origin: true } }),
  db.journalEvent.findMany({ take: 10, orderBy: { createdAt: 'desc' } }),
])
