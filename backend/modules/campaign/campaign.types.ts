import { z } from 'zod'

export const campaignQuery = z.object({
  period: z.enum(['24h', '7d', '30d', 'custom']).default('7d'),
  from: z.iso.date().optional(), to: z.iso.date().optional(),
})
export type CampaignQuery = z.infer<typeof campaignQuery>
