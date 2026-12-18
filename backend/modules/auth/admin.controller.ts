import { z } from 'zod'
import { dashboardAccess, dashboardCookie, dashboardSessionSeconds, endDashboardSession, startDashboardSession } from './admin.service'
import { errorResponse, hasSameOrigin, readBody, response } from '@/backend/http'
import { sessionResponse } from './session-response'

const input = z.object({ username: z.string().min(1).max(256), password: z.string().min(1).max(1024) })

export async function loginAdmin(request: Request) {
  if (!hasSameOrigin(request)) return response({ error: 'Same-origin sign-in is required.' }, 403)

  try {
    const { username, password } = await readBody(request, input)
    const session = await startDashboardSession(request, username, password)
    return sessionResponse(request, dashboardCookie, dashboardSessionSeconds, session.token)
  } catch (error) {
    return errorResponse(error)
  }
}

export async function logoutAdmin(request: Request) {
  if (!hasSameOrigin(request)) return response({ error: 'Same-origin sign-out is required.' }, 403)
  await endDashboardSession(request)
  return sessionResponse(request, dashboardCookie, dashboardSessionSeconds)
}

export async function adminSession(request: Request) {
  return (await dashboardAccess(request)) ?? response({ ok: true })
}
