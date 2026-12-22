import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import { db } from '@/backend/db'
import { HttpError } from '@/backend/http'
import { customerAccount, derive, limit, tokenHash } from './customer.service'
import { findCustomer } from './customer.repository'

export async function changePassword(request: Request, currentPassword: string, password: string) {
  const session = await customerAccount(request)
  if (!session) throw new HttpError(401, 'Sign in to change your password.')
  await limit('change:' + session.email)
  const account = await findCustomer(session.email)
  if (!account || account.id !== session.id) throw new HttpError(401, 'Sign in again.')
  const [salt, expected] = account.passwordHash.split(':')
  if (!/^[0-9a-f]{128}$/.test(expected) || !timingSafeEqual(await derive(currentPassword, salt), Buffer.from(expected, 'hex'))) {
    throw new HttpError(401, 'Current password is incorrect.')
  }
  await replacePassword(account.id, account.passwordHash, password, tokenHash(request))
}

async function replacePassword(id: string, previous: string, password: string, keepSession: string | null = null) {
  const salt = randomBytes(16).toString('hex')
  const passwordHash = salt + ':' + (await derive(password, salt)).toString('hex')
  await db.$transaction(async tx => {
    const updated = await tx.user.updateMany({ where: { id, passwordHash: previous, status: 'APPROVED' }, data: { passwordHash } })
    if (!updated.count) throw new HttpError(400, 'Password request is no longer valid.')
    await tx.session.updateMany({ where: { userId: id, revokedAt: null, ...(keepSession ? { tokenHash: { not: keepSession } } : {}) }, data: { revokedAt: new Date() } })
  })
}

function signature(email: string, expiry: string, passwordHash: string) {
  return createHmac('sha256', passwordHash).update('password-reset:' + email + ':' + expiry).digest('hex')
}

export function passwordResetEnabled() {
  return process.env.PASSWORD_RESET_ENABLED === 'true' && Boolean(process.env.RESEND_API_KEY && process.env.PASSWORD_RESET_FROM && process.env.PASSWORD_RESET_ORIGIN)
}

export async function requestPasswordReset(email: string) {
  if (!passwordResetEnabled()) throw new HttpError(404, 'Password reset is currently unavailable.')
  const apiKey = process.env.RESEND_API_KEY
  const from = process.env.PASSWORD_RESET_FROM
  const origin = process.env.PASSWORD_RESET_ORIGIN
  if (!apiKey || !from || !origin) throw new HttpError(503, 'Password reset email is temporarily unavailable.')
  await limit('reset:' + email)
  const account = await findCustomer(email)
  if (!account || account.status !== 'APPROVED') return
  const expiry = String(Date.now() + 30 * 60 * 1000)
  const url = new URL('/account', origin)
  url.searchParams.set('mode', 'reset')
  url.hash = new URLSearchParams({ email, token: expiry + '.' + signature(email, expiry, account.passwordHash) }).toString()
  const result = await fetch('https://api.resend.com/emails', {
    method: 'POST', headers: { Authorization: 'Bearer ' + apiKey, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from, to: [email], subject: 'Reset your PRVLG password', text: 'Reset your password within 30 minutes: ' + url.toString() }),
  })
  if (!result.ok) throw new HttpError(503, 'Password reset email is temporarily unavailable.')
}

export async function resetPassword(email: string, token: string, password: string) {
  if (!passwordResetEnabled()) throw new HttpError(404, 'Password reset is currently unavailable.')
  await limit('reset-verify:' + email)
  const account = await findCustomer(email)
  const [expiry, supplied] = token.split('.')
  if (!account || account.status !== 'APPROVED' || !/^\d{13}$/.test(expiry) || Number(expiry) <= Date.now() || !/^[a-f0-9]{64}$/.test(supplied) ||
      !timingSafeEqual(Buffer.from(supplied, 'hex'), Buffer.from(signature(email, expiry, account.passwordHash), 'hex'))) {
    throw new HttpError(400, 'Reset link is invalid or expired.')
  }
  await replacePassword(account.id, account.passwordHash, password)
}
