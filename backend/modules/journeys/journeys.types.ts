import { z } from 'zod'
import { place, uuid } from '@/backend/http'

export const journeyInput = z.object({ visitId: uuid, origin: place, destination: place.nullable() })
export const markInput = z.object({ visitId: uuid, emblemSeed: z.int().positive().optional(), mark: z.string().regex(/^PRVLG-[0-9A-F]{8}$/).optional() }).refine(value => value.emblemSeed !== undefined || value.mark !== undefined)
export type JourneyInput = z.infer<typeof journeyInput>
