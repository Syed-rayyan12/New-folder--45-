import { db } from '@/backend/db'
import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { HttpError } from '@/backend/http'
import { approveCustomer, countAuthAttempt, findCustomer, registerCustomer } from './customer.repository'
import { findSession, replaceSession, revokeSession } from './session.repository'
import type { CustomerCredentials, CustomerSignup } from './customer.types'

export const customerCookie = 'prvlg_customer'
export const customerSessionSeconds = 7 * 86400
const digest = (value: string) => createHash('sha256').update(value).digest('hex')
export const derive = (password: string, salt: string) => new Promise<Buffer>((resolve, reject) => {
  scrypt(password, salt, 64, { N: 32768, maxmem: 64 * 1024 * 1024 }, (error, key) => {
    if (error) reject(error)
    else resolve(key)
  })
})

export function tokenHash(request: Request, cookie = customerCookie) {
  const token = request.headers.get('cookie')?.split(';').map(value => value.trim())
    .find(value => value.startsWith(cookie + '='))?.slice(cookie.length + 1)
  return token && /^[\w-]{43}$/.test(token) ? digest(token) : null
}

export async function limit(email: string) {
  const period = Math.floor(Date.now() / 900000)
  const { attempts } = await countAuthAttempt(period + ':' + digest(email))
  if (attempts > 8) throw new HttpError(429, 'Try again in 15 minutes.')
}

export async function requestCustomerAccount({ password, confirmPassword: _confirmPassword, journey, ...profile }: CustomerSignup) {
  await limit(profile.email)
  if (profile.email === process.env.DASHBOARD_USERNAME?.trim().toLowerCase()) return
  const salt = randomBytes(16).toString('hex')
  const key = await derive(password, salt)
  try {
    await registerCustomer(profile, salt + ':' + key.toString('hex'), journey)
  } catch (error) {
    // Treat repeated signup requests uniformly. They never replace existing credentials.
    if ((error as { code?: string }).code !== 'P2002') throw error
  }
}

export async function startCustomerSession(request: Request, { email, password }: CustomerCredentials) {
  await limit(email)
  const account = await findCustomer(email)
  const [salt, expected] = account?.passwordHash.split(':') ?? [randomBytes(16).toString('hex'), '']
  const key = await derive(password, salt)
  if (!account || !/^[0-9a-f]{128}$/.test(expected) || !timingSafeEqual(key, Buffer.from(expected, 'hex'))) {
    throw new HttpError(401, 'Incorrect email or password.')
  }
  if (account.status === 'PENDING') throw new HttpError(403, 'Your account is awaiting admin approval.')
  if (account.status !== 'APPROVED') throw new HttpError(403, 'Your account has been rejected.')
  const token = randomBytes(32).toString('base64url')
  await replaceSession(account.id, digest(token), new Date(Date.now() + customerSessionSeconds * 1000), tokenHash(request))
  return token
}

export async function endCustomerSession(request: Request) {
  const hash = tokenHash(request)
  if (hash) await revokeSession(hash)
}

export async function customerAccount(request: Request) {
  const hash = tokenHash(request)
  return hash ? findSession(hash, 'CUSTOMER') : null
}

export async function approveCustomerSignup(id: string) {
  const { count } = await approveCustomer(id)
  if (!count) throw new HttpError(409, 'This signup is no longer awaiting approval.')
  return { id }
}

export async function refreshCustomerSession(request: Request) {
  const hash = tokenHash(request)
  if (!hash) return null
  const now = new Date()
  const token = randomBytes(32).toString('base64url')
  const { count } = await db.session.updateMany({
    where: {
      tokenHash: hash, revokedAt: null, expiresAt: { gt: now, lte: new Date(now.getTime() + 86400000) },
      user: { role: 'CUSTOMER', status: 'APPROVED' },
    },
    data: { tokenHash: digest(token), lastSeenAt: now, expiresAt: new Date(now.getTime() + customerSessionSeconds * 1000) },
  })
  return count ? token : null
}
