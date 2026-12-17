import { db } from '@/backend/db'

export const campaignJourneys = (from: Date, to: Date) => db.journey.findMany({
  where: { createdAt: { gte: from, lt: to } },
  orderBy: { createdAt: 'desc' },
  select: {
    id: true, createdAt: true, completedAt: true, destination: true,
    visit: { select: { source: true, device: true, campaign: true, landing: true } },
    profile: { select: { removedAt: true } },
  },
})
