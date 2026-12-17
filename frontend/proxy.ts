import { NextResponse, type NextRequest } from 'next/server'
import { dashboardProxy } from './lib/dashboard-proxy'

export function proxy(request: NextRequest) {
  const backend = process.env.BACKEND_URL || 'http://127.0.0.1:3001'
  const { pathname, search } = request.nextUrl
  if (pathname === '/api' || pathname.startsWith('/api/')) {
    return NextResponse.rewrite(new URL(pathname + search, backend))
  }
  return dashboardProxy(request, backend)
}

export const config = { matcher: ['/api/:path*', '/main-dashboard/:path*'] }
