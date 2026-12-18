import { NextResponse } from 'next/server'
import { requestProtocol } from '@/backend/http'

export function sessionResponse(request: Request, cookie: string, lifetime: number, token = '') {
  const result = NextResponse.json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } })
  const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(new URL(request.url).hostname)
  result.cookies.set(cookie, token, {
    httpOnly: true,
    sameSite: 'strict',
    secure: requestProtocol(request) === 'https:' || (process.env.NODE_ENV === 'production' && !loopback),
    path: '/',
    maxAge: token ? lifetime : 0,
  })
  return result
}
