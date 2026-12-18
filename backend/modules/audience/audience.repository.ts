import { db } from '@/backend/db'
import { HttpError } from '@/backend/http'
import type { AudienceEdit, WishlistInput } from './audience.types'

export const profiles = () => db.profile.findMany({
  where: { removedAt: null },
  include: { journey: { include: { visit: { select: { source: true } } } } },
  orderBy: { createdAt: 'desc' },
})

export const saveWishlist = (id: string, { visitId, ...data }: WishlistInput, userId: string) => db.$transaction(async tx => {
  const journey = await tx.journey.findUnique({ where: { id, visitId }, select: { destination: true, finalSeed:true } })
  if (!journey?.destination) throw new HttpError(409, 'Save both locations before saving your heritage profile.')
  if (journey.finalSeed) throw new HttpError(409,'The design has already been assigned to this profile.')
  const existing = await tx.profile.findUnique({ where: { id }, select: { userId: true } })
  if (existing?.userId && existing.userId !== userId) throw new HttpError(403, 'This heritage profile belongs to another customer.')
  const profile = await tx.profile.upsert({
    where: { id }, create: { id, ...data, userId }, update: { ...data, userId },
    select: { id: true, createdAt: true },
  })
  const event = { id: id + ':wishlist', category: 'Audience', title: 'Heritage profile saved', description: 'Contact details saved.' }
  await tx.journalEvent.upsert({ where: { id: event.id }, create: event, update: {} })
  return profile
})

export const editProfile = (id: string, { consent, ...overrides }: AudienceEdit) =>
  db.profile.update({ where: { id, removedAt: null }, data: { consent, overrides }, select: { id: true } })

export const setRemoved = (id: string, removedAt: Date | null) =>
  db.profile.update({ where: { id }, data: { removedAt }, select: { id: true, removedAt: true } })

