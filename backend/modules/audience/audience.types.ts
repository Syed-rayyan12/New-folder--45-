import { z } from 'zod'
import { clientProfileSchema } from '@/lib/client-profile'

export const wishlistInput = clientProfileSchema.extend({
  visitId: z.uuid(),
  locationSource: z.enum(['geolocation', 'manual']),
  consent: z.boolean().default(false),
})
export const audienceEdit = z.object({
  origin: z.string().trim().min(1).max(180),
  region: z.string().trim().min(1).max(180),
  city: z.string().trim().min(1).max(180),
  country: z.string().trim().min(1).max(180),
  stage: z.enum(['Waitlist', 'Left after mark', 'Left after destination']),
  source: z.string().trim().min(1).max(120),
  consent: z.boolean(),
})
export type WishlistInput = z.infer<typeof wishlistInput>
export type AudienceEdit = z.infer<typeof audienceEdit>
