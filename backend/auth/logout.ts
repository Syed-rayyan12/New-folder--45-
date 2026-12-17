import { hasSameOrigin, response } from '@/backend/http'
import { sessionResponse } from './session-response'

export function POST(request: Request) {
  if (!hasSameOrigin(request)) return response({ error: 'Same-origin sign-out is required.' }, 403)
  return sessionResponse(request)
}
