import { z } from 'zod'
import { journeyPlacesInput, profileInput } from '@/backend/modules/customer/customer.types'

export const customerCredentials = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email().max(254)),
  password: z.string().min(12).max(128),
})
export type CustomerCredentials = z.infer<typeof customerCredentials>
export const customerSignup = profileInput.extend({
  journey: journeyPlacesInput.optional(),
  password: customerCredentials.shape.password,
  confirmPassword: customerCredentials.shape.password,
}).refine(data => data.password === data.confirmPassword, {
  path: ['confirmPassword'], message: 'Passwords must match.',
})
export type CustomerSignup = z.infer<typeof customerSignup>
