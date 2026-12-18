import { createHash, timingSafeEqual } from 'node:crypto'
import { NextResponse, type NextRequest } from 'next/server'

export function proxy(request: NextRequest) {
  const secret = process.env.SITE_GATE_SECRET
  if (!secret) return NextResponse.next()
  const supplied = request.headers.get('x-prvlg-site-key') ?? ''
  const digest = (value: string) => createHash('sha256').update(value).digest()
  if (!timingSafeEqual(digest(secret), digest(supplied))) {
    return NextResponse.json({ error: 'Private preview access required.' }, { status: 403, headers: { 'Cache-Control': 'private, no-store' } })
  }
  return NextResponse.next()
}

export const config = { matcher: ['/api/:path*'] }
