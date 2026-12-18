import { customerAccount } from '@/backend/modules/auth/customer.service'
import { HttpError } from '@/backend/http'
import { readBody, uuid, type Handler } from '@/backend/http'
import { listAudience, registerWishlist, removeAudience, restoreAudience, updateAudience } from './audience.service'
import { audienceEdit, wishlistInput } from './audience.types'

export const submit: Handler = async (request, [id]) => {
  const customer = await customerAccount(request)
  const input = await readBody(request, wishlistInput)
  if (customer && input.email.toLowerCase() !== customer.email.toLowerCase()) throw new HttpError(403, 'Use your own customer profile.')
  return registerWishlist(uuid.parse(id), input, customer?.id ?? null)
}
export const list: Handler = async () => listAudience()
export const update: Handler = async (request, [id]) => updateAudience(uuid.parse(id), await readBody(request, audienceEdit))
export const remove: Handler = async (_, [id]) => removeAudience(uuid.parse(id))
export const restore: Handler = async (_, [id]) => restoreAudience(uuid.parse(id))
