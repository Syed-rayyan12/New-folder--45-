import { NextResponse, type NextRequest } from 'next/server'
import { backendHeaders } from './site-access'

export async function dashboardProxy(request: NextRequest, backend: string) {
  if (request.nextUrl.pathname === '/main-dashboard/login') return NextResponse.next()
  const session = await fetch(new URL('/api/dashboard/auth/session', backend), {
    headers: backendHeaders({ cookie: request.headers.get('cookie') ?? '' }),
    cache: 'no-store',
    signal: AbortSignal.timeout(5000),
  }).catch(() => null)
  if (!session || (!session.ok && session.status !== 401)) {
    return new NextResponse('Dashboard temporarily unavailable.', { status: 503 })
  }
  if (session.status === 401) {
    const login = request.nextUrl.clone()
    login.pathname = '/main-dashboard/login'
    login.search = ''
    login.searchParams.set('next', request.nextUrl.pathname + request.nextUrl.search)
    const redirect = NextResponse.redirect(login)
    redirect.headers.set('Cache-Control', 'private, no-store')
    return redirect
  }
  const result = NextResponse.next()
  result.headers.set('Cache-Control', 'private, no-store')
  return result
}
