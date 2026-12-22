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

export const passwordFields = z.object({
  password: customerCredentials.shape.password,
  confirmPassword: customerCredentials.shape.password,
})
export const changePasswordInput = passwordFields.extend({
  currentPassword: customerCredentials.shape.password,
}).refine(data => data.password === data.confirmPassword, { message: 'Passwords must match.' })
export const forgotPasswordInput = customerCredentials.pick({ email: true })
export const resetPasswordInput = passwordFields.extend({
  email: customerCredentials.shape.email,
  token: z.string().regex(/^\d{13}\.[a-f0-9]{64}$/),
}).refine(data => data.password === data.confirmPassword, { message: 'Passwords must match.' })
