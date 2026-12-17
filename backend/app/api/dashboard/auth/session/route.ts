import { dashboardAccess } from '@/backend/dashboard-auth'
import { response } from '@/backend/http'

export function GET(request: Request) {
  return dashboardAccess(request) ?? response({ ok: true })
}
