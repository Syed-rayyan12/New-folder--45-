import { dashboardAccess } from '@/backend/dashboard-auth'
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

const routes = Object.entries<Handler>({
  ...audienceRoutes, ...campaignRoutes, ...corridorRoutes, ...journeyRoutes,
  ...journalRoutes, ...overviewRoutes, ...settingsRoutes, ...visitRoutes, ...storeRoutes, ...emblemRoutes,
})

async function dispatch(request: Request, context: { params: Promise<{ segments: string[] }> }) {
  const { segments } = await context.params
  if (segments[0] === 'dashboard') {
    const denied = dashboardAccess(request)
    if (denied) return denied
    if (request.method !== 'GET' && !hasSameOrigin(request)) {
      return response({ error: 'Same-origin dashboard requests are required.' }, 403)
    }
  }
  for (const [pattern, handler] of routes) {
    const [method, path] = pattern.split(' ')
    const parts = path.split('/')
    if (method !== request.method || parts.length !== segments.length || parts.some((part, index) => !part.startsWith(':') && part !== segments[index])) continue
    try {
      return response(await handler(request, segments.filter((_, index) => parts[index].startsWith(':'))))
    } catch (error) {
      return errorResponse(error)
    }
  }
  return response({ error: 'Route not found.' }, 404)
}

export { dispatch as GET, dispatch as PUT, dispatch as POST, dispatch as PATCH, dispatch as DELETE }
