import { db } from '@/backend/db'
import { HttpError, hasSameOrigin, readBody, type Handler } from '@/backend/http'
import { customerAccount } from '@/backend/modules/auth/customer.service'
import { cartInput, changeCart, readCart } from './cart.service'

async function accountId(request: Request) {
  const account = await customerAccount(request)
  if (!account) throw new HttpError(401, 'Sign in to use your cart.')
  return account.id
}

const get: Handler = async request => readCart(db, await accountId(request))
const change = (add: boolean): Handler => async request => {
  if (!hasSameOrigin(request)) throw new HttpError(403, 'Same-origin cart requests are required.')
  const id = await accountId(request)
  return changeCart(id, await readBody(request, cartInput), add)
}

export const cartRoutes = {
  'GET cart': get,
  'POST cart': change(true),
  'PATCH cart': change(false),
}
