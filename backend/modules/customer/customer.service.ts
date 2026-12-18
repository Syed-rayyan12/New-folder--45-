import { HttpError } from '@/backend/http'
import { listCustomerOrders, updateProfile } from './customer.repository'
import type { ProfileInput, AdminProfileInput } from './customer.types'

export const customerOrders = (accountId: string) => listCustomerOrders(accountId)

export async function saveProfile(id: string, fields: ProfileInput | AdminProfileInput) {
  try {
    return await updateProfile(id, fields)
  } catch (error) {
    if ((error as { code?: string }).code === 'P2002') throw new HttpError(409, 'This email is already registered.')
    throw error
  }
}
