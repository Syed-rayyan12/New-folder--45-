import { readBody, uuid, type Handler } from '@/backend/http'
import { listAudience, registerWishlist, removeAudience, restoreAudience, updateAudience } from './audience.service'
import { audienceEdit, wishlistInput } from './audience.types'

export const submit: Handler = async (request, [id]) => registerWishlist(uuid.parse(id), await readBody(request, wishlistInput))
export const list: Handler = async () => listAudience()
export const update: Handler = async (request, [id]) => updateAudience(uuid.parse(id), await readBody(request, audienceEdit))
export const remove: Handler = async (_, [id]) => removeAudience(uuid.parse(id))
export const restore: Handler = async (_, [id]) => restoreAudience(uuid.parse(id))
