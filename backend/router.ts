import { cartRoutes } from '@/backend/modules/cart/cart.route'
import { dashboardAccess } from '@/backend/modules/auth/admin.service'
import { errorResponse, hasSameOrigin, response, type Handler } from '@/backend/http'
import { audienceRoutes } from '@/backend/modules/audience/audience.route'
import { campaignRoutes } from '@/backend/modules/campaign/campaign.route'
import { corridorRoutes } from '@/backend/modules/corridors/corridors.route'
import { journeyRoutes } from '@/backend/modules/journeys/journeys.route'
import { journalRoutes } from '@/backend/modules/journal/journal.route'
import { overviewRoutes } from '@/backend/modules/overview/overview.route'
import { settingsRoutes } from '@/backend/modules/settings/settings.route'
import { visitRoutes } from '@/backend/modules/visits/visits.route'
import { storeRoutes } from '@/backend/modules/store/store.route'
import { emblemRoutes } from '@/backend/modules/emblems/emblems.route'
import { customerRoutes } from '@/backend/modules/customer/customer.route'
import { authRoutes } from '@/backend/modules/auth/auth.route'

const routes = Object.entries<Handler>({
  ...authRoutes, ...cartRoutes,
  ...customerRoutes,
  ...audienceRoutes, ...campaignRoutes, ...corridorRoutes, ...journeyRoutes,
  ...journalRoutes, ...overviewRoutes, ...settingsRoutes, ...visitRoutes, ...storeRoutes, ...emblemRoutes,
})

async function dispatch(request: Request, context: { params: Promise<{ segments: string[] }> }) {
  const { segments } = await context.params
  try {
  if (segments[0] === 'dashboard') {
    const denied = await dashboardAccess(request)
    if (denied) return denied
    if (request.method !== 'GET' && !hasSameOrigin(request)) {
      return response({ error: 'Same-origin dashboard requests are required.' }, 403)
    }
  }
  } catch (error) { return errorResponse(error) }
  for (const [pattern, handler] of routes) {
    const [method, path] = pattern.split(' ')
    const parts = path.split('/')
    if (method !== request.method || parts.length !== segments.length || parts.some((part, index) => !part.startsWith(':') && part !== segments[index])) continue
    try {
      const result = await handler(request, segments.filter((_, index) => parts[index].startsWith(':')))
      return result instanceof Response ? result : response(result)
    } catch (error) {
      return errorResponse(error)
    }
  }
  return response({ error: 'Route not found.' }, 404)
}

export { dispatch as GET, dispatch as PUT, dispatch as POST, dispatch as PATCH, dispatch as DELETE }
