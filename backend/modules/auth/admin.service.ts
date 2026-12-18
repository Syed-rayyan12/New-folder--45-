import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'
import { db } from '@/backend/db'
import { HttpError, response } from '@/backend/http'
import { replaceSession, revokeSession, findSession } from './session.repository'
import { derive, limit, tokenHash } from './customer.service'

export const dashboardCookie = 'prvlg_dashboard'
export const dashboardSessionSeconds = 8 * 60 * 60
const digest = (value: string) => createHash('sha256').update(value).digest()

export async function startDashboardSession(request: Request, username: string, password: string) {
  const email = process.env.DASHBOARD_USERNAME?.trim().toLowerCase()
  const secret = process.env.DASHBOARD_PASSWORD
  if (!email || !secret) throw new HttpError(503, 'Dashboard sign-in is unavailable.')
  await limit('admin:' + email)
  if (!timingSafeEqual(digest(username.trim().toLowerCase()), digest(email)) ||
      !timingSafeEqual(digest(password), digest(secret))) {
    throw new HttpError(401, 'Incorrect email or password.')
  }
  let user = await db.user.findUnique({ where: { email } })
  if (!user) {
    const salt = randomBytes(16).toString('hex')
    const key = await derive(secret, salt)
    const [reference] = await db.$queryRaw<{ reference: string }[]>`SELECT prvlg_reference('ADM', nextval('prvlg_admin_ref_seq')) AS reference`
    user = await db.user.upsert({
      where: { email }, update: {},
      create: { email, reference: reference.reference, role: 'ADMIN', status: 'APPROVED', passwordHash: salt + ':' + key.toString('hex') },
    })
  }
  if (user.role !== 'ADMIN' || user.status !== 'APPROVED') throw new HttpError(403, 'Admin account unavailable.')
  const token = randomBytes(32).toString('base64url')
  await replaceSession(user.id, digest(token).toString('hex'), new Date(Date.now() + dashboardSessionSeconds * 1000), tokenHash(request, dashboardCookie))
  return { token }
}

export async function dashboardAccess(request: Request) {
  const hash = tokenHash(request, dashboardCookie)
  if (hash && await findSession(hash, 'ADMIN')) return null
  return response({ error: 'Sign in to access the dashboard.' }, 401)
}

export async function endDashboardSession(request: Request) {
  const hash = tokenHash(request, dashboardCookie)
  if (hash) await revokeSession(hash)
}
