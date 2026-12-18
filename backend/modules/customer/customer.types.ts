import { place } from '@/backend/http'
import { z } from 'zod'

export const profileInput = z.object({
  firstName: z.string().trim().min(1).max(80),
  lastName: z.string().trim().min(1).max(80),
  email: z.email().max(254).toLowerCase(),
  phone: z.string().trim().min(7).max(30).regex(/^\+?[\d ()-]+$/).refine(value => value.replace(/\D/g, '').length >= 7),
})
export const journeyPlacesInput = z.object({ origin: place.extend({ code: z.string().regex(/^[A-Z]{3}$/) }), destination: place })
export type JourneyPlaces = z.infer<typeof journeyPlacesInput>

export const adminProfileInput = profileInput.extend({ status: z.enum(['PENDING', 'APPROVED', 'REJECTED']) })
export type ProfileInput = z.infer<typeof profileInput>
export type AdminProfileInput = z.infer<typeof adminProfileInput>

export const customerProfileFields = {
  id: true, reference: true, role: true, firstName: true, lastName: true, email: true, phone: true,
  status: true, emblemSeed: true, emblemCode: true, origin: true, destination: true, createdAt: true,
} as const
