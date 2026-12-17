import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import { response } from './http'

export const dashboardCookie = 'prvlg_dashboard'
export const dashboardSessionSeconds = 8 * 60 * 60

function credentials() {
  const { DASHBOARD_USERNAME, DASHBOARD_PASSWORD } = process.env
  return DASHBOARD_USERNAME && DASHBOARD_PASSWORD ? [DASHBOARD_USERNAME, DASHBOARD_PASSWORD] : null
}

function digest(value: string) {
  return createHash('sha256').update(value).digest()
}

function signature(payload: string, admin: string[]) {
  const key = digest(JSON.stringify(['PRVLG dashboard session v1', ...admin]))
  return createHmac('sha256', key).update(payload).digest('base64url')
}

export function startDashboardSession(username: string, password: string) {
  const admin = credentials()
  if (!admin) return { status: 503, error: 'Dashboard sign-in is unavailable.' } as const
  if (!timingSafeEqual(digest(JSON.stringify([username, password])), digest(JSON.stringify(admin)))) {
    return { status: 401, error: 'Incorrect username or password.' } as const
  }

  const expires = Math.floor(Date.now() / 1000) + dashboardSessionSeconds
  const payload = expires + '.' + randomBytes(24).toString('base64url')
  return { token: payload + '.' + signature(payload, admin) }
}

export function dashboardAccess(request: Request) {
  const admin = credentials()
  if (!admin) return response({ error: 'Dashboard sign-in is unavailable.' }, 503)

  const cookie = request.headers.get('cookie')?.split(';').map(part => part.trim())
    .find(part => part.startsWith(dashboardCookie + '='))?.slice(dashboardCookie.length + 1) ?? ''
  const [expires, nonce, supplied, extra] = cookie.split('.')
  if (/^\d{10}$/.test(expires) && Number(expires) > Math.floor(Date.now() / 1000) &&
      /^[\w-]{32}$/.test(nonce ?? '') && /^[\w-]{43}$/.test(supplied ?? '') && extra === undefined &&
      timingSafeEqual(digest(supplied), digest(signature(expires + '.' + nonce, admin)))) return null

  return response({ error: 'Sign in to access the dashboard.' }, 401)
}
