import { NextRequest, NextResponse } from 'next/server'
import { randomBytes } from 'node:crypto'
import { accessCookie, accessSeconds, createAccessToken, hasSiteAccess, validCredentials } from '@/lib/site-access'

const noCache = { 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex, nofollow' }

function accessPage(error = '') {
  const nonce = randomBytes(16).toString('base64')
  return new Response(`<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>PRVLG Heritage | Private preview</title><style>
  *{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;background:radial-gradient(ellipse at 50% 10%,#152b19 0,#080d09 42%,#030503 75%);color:#eaf4e9;font:15px system-ui,sans-serif;padding:24px}.card{width:min(100%,390px);padding:36px;border:1px solid #344b37;border-radius:16px;background:#0a110cec;box-shadow:0 24px 80px #0008}.brand{font-size:12px;letter-spacing:.28em;color:#9cdb9b}h1{font-size:27px;font-weight:500;letter-spacing:-.03em;margin:18px 0 8px}p{color:#a1b2a2;line-height:1.5;margin:0 0 26px}label{display:grid;gap:8px;margin:16px 0;color:#c5d5c6}input{width:100%;background:#070b08;border:1px solid #344b37;border-radius:6px;color:#eaf4e9;padding:13px;font:inherit}input:focus-visible,button:focus-visible{outline:2px solid #83ed85;outline-offset:3px}button{width:100%;margin-top:10px;border:0;border-radius:6px;background:#83ed85;color:#0c210e;padding:14px;font:600 15px system-ui;cursor:pointer}.error{color:#ffb5a1;margin:12px 0}.foot{font-size:11px;letter-spacing:.12em;color:#829485;margin-top:24px;text-align:center}
  .show-password{display:flex;align-items:center;gap:8px;font-size:13px;margin:0 0 12px}.show-password input{width:auto;margin:0;accent-color:#83ed85}
  </style></head><body><main class="card"><div class="brand">PRVLG HERITAGE</div><h1>Private preview</h1><p>Enter your preview password to continue.</p><form action="/site-access" method="post" autocomplete="off"><label>Preview username<input name="username" value="preview" autocomplete="off" autocapitalize="none" spellcheck="false" required maxlength="128"></label><label>Preview password<input id="preview-access-code" name="previewAccessCode" type="password" autocomplete="off" autocapitalize="none" spellcheck="false" required maxlength="256"></label><label class="show-password"><input id="show-preview-password" type="checkbox"> Show password</label>${error ? `<p class="error" role="alert">${error}</p>` : ''}<button type="submit">Enter website</button></form><div class="foot">WEAR THE LEGACY.</div></main><script nonce="${nonce}">document.getElementById('show-preview-password').addEventListener('change',function(){document.getElementById('preview-access-code').type=this.checked?'text':'password';});</script></body></html>`, {
    status: error ? 401 : 200,
    headers: { ...noCache, 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': `default-src 'none'; style-src 'unsafe-inline'; script-src 'nonce-${nonce}'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'` },
  })
}

export function GET(request: NextRequest) {
  if (hasSiteAccess(request.cookies.get(accessCookie)?.value)) {
    return new NextResponse(null, { status: 303, headers: { ...noCache, Location: '/' } })
  }
  return accessPage()
}

export async function POST(request: NextRequest) {
  if (request.headers.get('sec-fetch-site') === 'cross-site') return accessPage('Open this preview directly in your browser and try again.')
  const body = await request.text()
  if (body.length > 4096) return accessPage('The submitted form is too large.')
  const fields = new URLSearchParams(body)
  if (!validCredentials(fields.get('username') ?? '', fields.get('previewAccessCode') ?? fields.get('password') ?? '')) return accessPage('Incorrect preview credentials. Check the visible password and try again.')
  const token = createAccessToken()
  if (!token) return accessPage('Preview access is temporarily unavailable.')
  const response = new NextResponse(null, { status: 303, headers: { ...noCache, Location: '/' } })
  response.cookies.set(accessCookie, token, {
    httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: accessSeconds,
  })
  return response
}
