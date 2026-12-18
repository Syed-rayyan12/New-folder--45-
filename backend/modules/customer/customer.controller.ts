import { countryEmblem } from '@/backend/modules/emblems/emblems.route'
import { emblemCode } from './customer-reference'
import { db } from '@/backend/db'
import { customerAccount } from '@/backend/modules/auth/customer.service'
import { HttpError, hasSameOrigin, readBody, uuid, type Handler } from '@/backend/http'
import { customerOrders, saveProfile } from './customer.service'
import { deleteCustomer, findCustomerOrder, getProfile, listCustomers } from './customer.repository'
import { adminProfileInput, journeyPlacesInput, profileInput } from './customer.types'

export const orders: Handler = async request => {
  const account = await customerAccount(request)
  if (!account) throw new HttpError(401, 'Sign in to see your orders.')
  return { email: account.email, orders: await customerOrders(account.id) }
}

export const order: Handler = async (request, [id]) => {
  const account = await customerAccount(request)
  if (!account) throw new HttpError(401, 'Sign in to see your order.')
  return findCustomerOrder(account.id, uuid.parse(id))
}

export const adminCustomerOrders: Handler = async (_, [id]) => {
  const customer = await getProfile(uuid.parse(id))
  return { email: customer.email, orders: await customerOrders(customer.id) }
}

export const list: Handler = async () => {
  const customers = await listCustomers()
  return { total: customers.length, customers }
}
export const view: Handler = async (_, [id]) => getProfile(uuid.parse(id))
export const edit: Handler = async (request, [id]) =>
  saveProfile(uuid.parse(id), await readBody(request, adminProfileInput))
export const remove: Handler = async (_, [id]) => deleteCustomer(uuid.parse(id))

export const profile: Handler = async request => {
  const account = await customerAccount(request)
  if (!account) throw new HttpError(401, 'Sign in to see your profile.')
  return getProfile(account.id)
}
export const editOwnProfile: Handler = async request => {
  if (!hasSameOrigin(request)) throw new HttpError(403, 'A same-origin request is required.')
  const account = await customerAccount(request)
  if (!account) throw new HttpError(401, 'Sign in to edit your profile.')
  return saveProfile(account.id, await readBody(request, profileInput))
}

export const saveJourneyPlaces: Handler = async request => {
  if (!hasSameOrigin(request)) throw new HttpError(403, 'A same-origin request is required.')
  const account = await customerAccount(request)
  const journey = await readBody(request, journeyPlacesInput)
  if (!account) {
    const assignment = await countryEmblem(journey.origin)
    return { seed: assignment?.seed ?? null }
  }
  return db.$transaction(async tx => {
    const assignment = await countryEmblem(journey.origin, tx)
    const seed = assignment && assignment.seed >= 1 && assignment.seed <= 30 ? assignment.seed : null
    const user = await tx.user.findUniqueOrThrow({ where: { id: account.id }, select: { reference: true } })
    await tx.user.update({ where: { id: account.id }, data: { ...journey, emblemSeed: seed, emblemCode: seed === null ? null : emblemCode(user.reference) } })
    return { seed, authenticated: true }
  })
}
