import { z } from 'zod'
import { coordinates, uuid } from '@/backend/http'

export const visitInput = z.object({
  id: uuid,
  source: z.string().trim().min(1).max(120),
  device: z.enum(['Desktop', 'Mobile', 'Tablet']),
  campaign: z.string().trim().max(150).nullable(),
  landing: z.string().startsWith('/').max(500),
})
export const positionInput = coordinates.extend({ accuracy: z.number().min(0), name: z.string().trim().max(180).optional() })
export type VisitInput = z.infer<typeof visitInput>
export type Position = z.infer<typeof positionInput>
