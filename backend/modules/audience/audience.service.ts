import { db } from '@/backend/db'
import type { Place } from '@/backend/http'
import { corridorId } from '../corridors/corridors.types'
import { editProfile, profiles, saveWishlist, setRemoved } from './audience.repository'
import type { AudienceEdit, WishlistInput } from './audience.types'

export async function listAudience() {
  const rows = await profiles()
  const customers = await db.user.findMany({ where: { role: 'CUSTOMER' }, select: { id: true, email: true, firstName: true, lastName: true, phone: true, reference: true, emblemSeed: true, emblemCode: true } })
  const byEmail = new Map(customers.map(customer => [customer.email.toLowerCase(), customer]))
  const byId = new Map(customers.map(customer => [customer.id, customer]))
  return rows.map(row => {
    const customer = row.userId ? byId.get(row.userId) : byEmail.get(row.email.toLowerCase())
    const origin = row.journey.origin as Place | null
    const destination = row.journey.destination as Place | null
    return {
      id: row.id, reference: row.reference, customerId: customer?.id ?? null, customerReference: customer?.reference ?? null, fullName: customer?.firstName ?? row.fullName, lastName: customer?.lastName ?? row.lastName, email: customer?.email ?? row.email, phone: customer?.phone ?? row.phone,
      location: row.location, consent: row.consent, joined: row.createdAt.toISOString().slice(0, 10),
      journeyOrigin: origin, journeyDestination: destination,
      finalSeed: customer ? customer.emblemSeed : row.journey.finalSeed ?? row.journey.emblemSeed, assignedAt: row.journey.assignedAt,
      origin: origin?.country ?? '', region: origin?.name ?? '', city: destination?.name ?? '',
      corridorId: origin && destination ? corridorId(origin, destination) : null, journeySource: row.journey.visit.source,
      country: destination?.country ?? '', source: row.journey.visit.source,
      mark: customer ? customer.emblemCode : row.journey.mark, ...(row.overrides as Omit<AudienceEdit, 'consent'> | null),
    }
  })
}

export const registerWishlist = (id: string, input: WishlistInput, userId: string) => saveWishlist(id, input, userId)
export const updateAudience = (id: string, input: AudienceEdit) => editProfile(id, input)
export const removeAudience = (id: string) => setRemoved(id, new Date())
export const restoreAudience = (id: string) => setRemoved(id, null)
