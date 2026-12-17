import { NextResponse } from 'next/server'
import { dashboardCookie, dashboardSessionSeconds } from '@/backend/dashboard-auth'
import { requestProtocol } from '@/backend/http'

export function sessionResponse(request: Request, token = '') {
  const result = NextResponse.json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } })
  const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(new URL(request.url).hostname)
  result.cookies.set(dashboardCookie, token, {
    httpOnly: true,
    sameSite: 'strict',
    secure: requestProtocol(request) === 'https:' || (process.env.NODE_ENV === 'production' && !loopback),
    path: '/',
    maxAge: token ? dashboardSessionSeconds : 0,
  })
  return result
}
