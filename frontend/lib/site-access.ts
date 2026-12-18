import { createHash, createHmac, timingSafeEqual } from 'node:crypto'

export const accessCookie = 'prvlg_preview_access'
export const accessSeconds = 12 * 60 * 60

export function accessEnabled() {
  return process.env.NODE_ENV === 'production' || Boolean(process.env.SITE_GATE_USERNAME)
}

export function secureEqual(left: string, right: string) {
  const digest = (value: string) => createHash('sha256').update(value).digest()
  return timingSafeEqual(digest(left), digest(right))
}

function credentials() {
  const username = process.env.SITE_GATE_USERNAME
  const password = process.env.SITE_GATE_PASSWORD
  const secret = process.env.SITE_GATE_SECRET
  return username && password && secret && secret.length >= 32 ? { username, password, secret } : null
}

function signature(expires: string) {
  const config = credentials()
  if (!config) return null
  return createHmac('sha256', config.secret)
    .update(JSON.stringify(['preview', config.username, config.password, expires]))
    .digest('hex')
}

export function validCredentials(username: string, password: string) {
  const config = credentials()
  if (!config) {
    console.warn('Preview access configuration unavailable')
    return false
  }
  const usernameMatches = secureEqual(username.trim().toLowerCase(), config.username.toLowerCase())
  const passwordMatches = secureEqual(password.trim(), config.password)
  if (!usernameMatches || !passwordMatches) {
    console.warn('Preview credentials rejected', { usernameMatches, passwordMatches, passwordLength: password.trim().length })
  }
  return usernameMatches && passwordMatches
}

export function createAccessToken() {
  const expires = String(Math.floor(Date.now() / 1000) + accessSeconds)
  const signed = signature(expires)
  return signed ? `${expires}.${signed}` : null
}

export function hasSiteAccess(token?: string) {
  if (!accessEnabled()) return true
  if (!token || !/^\d{10,12}\.[a-f0-9]{64}$/.test(token)) return false
  const [expires, signed] = token.split('.')
  const expected = signature(expires)
  return Boolean(expected && Number(expires) > Math.floor(Date.now() / 1000) && secureEqual(signed, expected))
}

export function backendHeaders(headers?: HeadersInit) {
  const result = new Headers(headers)
  result.delete('x-prvlg-site-key')
  if (process.env.SITE_GATE_SECRET) result.set('x-prvlg-site-key', process.env.SITE_GATE_SECRET)
  return result
}
