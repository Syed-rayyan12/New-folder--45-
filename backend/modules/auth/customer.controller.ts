import { changePassword, passwordResetEnabled, requestPasswordReset, resetPassword } from './password.service'
import { HttpError, hasSameOrigin, readBody, response, type Handler } from '@/backend/http'
import { customerAccount, customerCookie, customerSessionSeconds, endCustomerSession,
  refreshCustomerSession, requestCustomerAccount, startCustomerSession } from './customer.service'
import { changePasswordInput, forgotPasswordInput, resetPasswordInput, customerCredentials, customerSignup } from './customer.types'
import { sessionResponse } from './session-response'

function requireOrigin(request: Request) {
  if (!hasSameOrigin(request)) throw new HttpError(403, 'A same-origin request is required.')
}

export const signup: Handler = async request => {
  requireOrigin(request)
  await requestCustomerAccount(await readBody(request, customerSignup))
  return response({ status: 'approved' }, 201)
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

export const refresh: Handler = async request => {
  requireOrigin(request)
  const token = await refreshCustomerSession(request)
  return token ? sessionResponse(request, customerCookie, customerSessionSeconds, token) : response({ ok: true })
}

export const changeCustomerPassword: Handler = async request => {
  requireOrigin(request)
  const { currentPassword, password } = await readBody(request, changePasswordInput)
  await changePassword(request, currentPassword, password)
  return { ok: true }
}

export const forgotCustomerPassword: Handler = async request => {
  requireOrigin(request)
  const { email } = await readBody(request, forgotPasswordInput)
  await requestPasswordReset(email)
  return { ok: true }
}

export const passwordResetStatus: Handler = async () => ({ enabled: passwordResetEnabled() })

export const resetCustomerPassword: Handler = async request => {
  requireOrigin(request)
  const { email, token, password } = await readBody(request, resetPasswordInput)
  await resetPassword(email, token, password)
  return sessionResponse(request, customerCookie, customerSessionSeconds)
}
