import { HttpError, hasSameOrigin, readBody, response, uuid, type Handler } from '@/backend/http'
import { pendingCustomers } from './customer.repository'
import { approveCustomerSignup, customerAccount, customerCookie, customerSessionSeconds, endCustomerSession,
  refreshCustomerSession, requestCustomerAccount, startCustomerSession } from './customer.service'
import { customerCredentials, customerSignup } from './customer.types'
import { sessionResponse } from './session-response'

function requireOrigin(request: Request) {
  if (!hasSameOrigin(request)) throw new HttpError(403, 'A same-origin request is required.')
}

export const signup: Handler = async request => {
  requireOrigin(request)
  await requestCustomerAccount(await readBody(request, customerSignup))
  return response({ status: 'pending' }, 202)
}

export const login: Handler = async request => {
  requireOrigin(request)
  const token = await startCustomerSession(request, await readBody(request, customerCredentials))
  return sessionResponse(request, customerCookie, customerSessionSeconds, token)
}

export const logout: Handler = async request => {
  requireOrigin(request)
  await endCustomerSession(request)
  return sessionResponse(request, customerCookie, customerSessionSeconds)
}

export const session: Handler = async request => {
  const account = await customerAccount(request)
  return { email: account?.email ?? null }
}

export const pending: Handler = async () => pendingCustomers()
export const approve: Handler = async (_, [id]) => approveCustomerSignup(uuid.parse(id))

export const refresh: Handler = async request => {
  requireOrigin(request)
  const token = await refreshCustomerSession(request)
  return token ? sessionResponse(request, customerCookie, customerSessionSeconds, token) : response({ ok: true })
}
