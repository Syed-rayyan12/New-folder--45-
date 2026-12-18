import { NextResponse, type NextRequest } from 'next/server'
import { dashboardProxy } from './lib/dashboard-proxy'
import { accessCookie, backendHeaders, hasSiteAccess } from './lib/site-access'

export function proxy(request: NextRequest) {
  const backend = process.env.BACKEND_URL || 'http://127.0.0.1:3001'
  const { pathname, search } = request.nextUrl
  if (pathname === '/site-access') return NextResponse.next()
  if (!hasSiteAccess(request.cookies.get(accessCookie)?.value)) {
    if (pathname === '/api' || pathname.startsWith('/api/')) {
      return NextResponse.json({ error: 'Private preview access required.' }, { status: 401, headers: { 'Cache-Control': 'private, no-store' } })
    }
    const login = request.nextUrl.clone()
    login.pathname = '/site-access'
    login.search = ''
    const response = NextResponse.redirect(login)
    response.headers.set('Cache-Control', 'private, no-store')
    return response
  }
  if (pathname === '/api' || pathname.startsWith('/api/')) {
    return NextResponse.rewrite(new URL(pathname + search, backend), { request: { headers: backendHeaders(request.headers) } })
  }
  if (pathname === '/main-dashboard' || pathname.startsWith('/main-dashboard/')) return dashboardProxy(request, backend)
  const response = NextResponse.next()
  response.headers.set('Cache-Control', 'private, no-store')
  return response
}

export const config = { matcher: ['/:path*'] }
