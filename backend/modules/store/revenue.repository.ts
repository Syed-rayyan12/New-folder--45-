import { db } from '@/backend/db'

export function revenueRecords(start: Date, end: Date) {
  return Promise.all([
    db.storeOrder.findMany({
      where: { paid: true, status: { not: 'Cancelled' }, paidAt: { gte: start, lt: end } },
      select: { paidAt: true, totalCents: true },
    }),
    db.storeOrder.findMany({
      select: { id: true, reference: true, name: true, createdAt: true, totalCents: true, paid: true },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: 10,
    }),
  ])
}
