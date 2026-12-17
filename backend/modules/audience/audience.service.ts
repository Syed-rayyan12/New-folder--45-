import type { Place } from '@/backend/http'
import { corridorId } from '../corridors/corridors.types'
import { editProfile, profiles, saveWishlist, setRemoved } from './audience.repository'
import type { AudienceEdit, WishlistInput } from './audience.types'

export async function listAudience() {
  return (await profiles()).map(row => {
    const origin = row.journey.origin as Place | null
    const destination = row.journey.destination as Place | null
    return {
      id: row.id, fullName: row.fullName, lastName: row.lastName, email: row.email, phone: row.phone,
      location: row.location, consent: row.consent, joined: row.createdAt.toISOString().slice(0, 10),
      journeyOrigin: origin, journeyDestination: destination,
      finalSeed: row.journey.finalSeed, assignedAt: row.journey.assignedAt,
      origin: origin?.country ?? '', region: origin?.name ?? '', city: destination?.name ?? '',
      corridorId: origin && destination ? corridorId(origin, destination) : null, journeySource: row.journey.visit.source,
      country: destination?.country ?? '', source: row.journey.visit.source, stage: 'Waitlist',
      mark: row.journey.mark ?? '—', ...(row.overrides as Omit<AudienceEdit, 'consent'> | null),
    }
  })
}

export const registerWishlist = (id: string, input: WishlistInput) => saveWishlist(id, input)
export const updateAudience = (id: string, input: AudienceEdit) => editProfile(id, input)
export const removeAudience = (id: string) => setRemoved(id, new Date())
export const restoreAudience = (id: string) => setRemoved(id, null)
