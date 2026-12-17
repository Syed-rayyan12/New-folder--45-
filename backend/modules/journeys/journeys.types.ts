import { z } from 'zod'
import { place, uuid } from '@/backend/http'

export const journeyInput = z.object({ visitId: uuid, origin: place, destination: place.nullable() })
  .refine(({ origin, destination }) => !destination || origin.lat !== destination.lat || origin.lng !== destination.lng, 'Choose different coordinates for the two locations.')
export const markInput = z.object({ mark: z.string().trim().min(1).max(64).regex(/^[\w-]+$/) })
export type JourneyInput = z.infer<typeof journeyInput>
