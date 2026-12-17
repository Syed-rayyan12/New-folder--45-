import { z } from 'zod'

const email = z.union([z.email().max(254), z.literal('')])
export const preferencesInput = z.object({ accountEmail: email, email, phone: z.string().trim().max(30), language: z.string().trim().max(80) })
export type Preferences = z.infer<typeof preferencesInput>
export const emptyPreferences: Preferences = { accountEmail: '', email: '', phone: '', language: '' }
