import { z } from 'zod'
import { startDashboardSession } from '@/backend/dashboard-auth'
import { errorResponse, hasSameOrigin, readBody, response } from '@/backend/http'
import { sessionResponse } from './session-response'

const input = z.object({ username: z.string().min(1).max(256), password: z.string().min(1).max(1024) })

export async function POST(request: Request) {
  if (!hasSameOrigin(request)) return response({ error: 'Same-origin sign-in is required.' }, 403)

  try {
    const { username, password } = await readBody(request, input)
    const session = startDashboardSession(username, password)
    if ('error' in session) return response({ error: session.error }, session.status)
    return sessionResponse(request, session.token)
  } catch (error) {
    return errorResponse(error)
  }
}
