import { db } from '@/backend/db'
import type { UserRole } from '@prisma/client'

export async function findSession(tokenHash: string, role: UserRole) {
  const now = new Date()
  const where = { tokenHash, revokedAt: null, expiresAt: { gt: now }, user: { role, status: 'APPROVED' as const } }
  const session = await db.session.findFirst({
    where, select: { lastSeenAt: true, user: { select: { id: true, email: true } } },
  })
  if (session && now.getTime() - session.lastSeenAt.getTime() >= 60000) {
    await db.session.updateMany({ where, data: { lastSeenAt: now } })
  }
  return session?.user ?? null
}

export const revokeSession = (tokenHash: string) => db.session.updateMany({
  where: { tokenHash, revokedAt: null }, data: { revokedAt: new Date() },
})

export const replaceSession = (userId: string, tokenHash: string, expiresAt: Date, previous: string | null) =>
  db.$transaction(async tx => {
    if (previous) await tx.session.updateMany({
      where: { tokenHash: previous, userId, revokedAt: null }, data: { revokedAt: new Date() },
    })
    await tx.session.create({ data: { tokenHash, userId, expiresAt } })
  })
