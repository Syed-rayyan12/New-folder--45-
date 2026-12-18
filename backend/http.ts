import { z } from 'zod'

export class HttpError extends Error {
  constructor(readonly status: number, message: string) { super(message) }
}

export const uuid = z.uuid()
export const coordinates = z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) })
export const place = coordinates.extend({
  name: z.string().trim().min(1).max(180),
  country: z.string().trim().min(1).max(180),
  code: z.string().max(12),
})

export type Place = z.infer<typeof place>
export type Handler = (request: Request, params: string[]) => Promise<unknown>

export function requestProtocol(request: Request) {
  const forwarded = request.headers.get('x-forwarded-proto')
  return forwarded === 'https' || forwarded === 'http' ? forwarded + ':' : new URL(request.url).protocol
}

export function hasSameOrigin(request: Request) {
  const origin = request.headers.get('origin')
  if (!origin) return false
  const site = process.env.FRONTEND_ORIGIN?.trim().replace(/\/$/, '')
  if (site && origin === site) return true
  if (process.env.NODE_ENV === 'production') return false

  // Local development may be opened using either loopback address.
  const loopbackHosts = new Set(['localhost', '127.0.0.1', '[::1]'])
  try {
    const expected = new URL(site || 'http://localhost:3000')
    const received = new URL(origin)
    return loopbackHosts.has(expected.hostname) && loopbackHosts.has(received.hostname) &&
      received.origin === origin && received.protocol === expected.protocol && received.port === expected.port
  } catch {
    return false
  }
}

export async function readBody<T>(request: Request, schema: z.ZodType<T>) {
  const origin = request.headers.get('origin')
  if (origin !== null && !hasSameOrigin(request)) {
    throw new HttpError(403, 'Cross-origin requests are not allowed.')
  }
  if (!request.headers.get('content-type')?.toLowerCase().startsWith('application/json')) {
    throw new HttpError(415, 'Send an application/json request body.')
  }
  const reader = request.body?.getReader()
  if (!reader) throw new HttpError(400, 'Send a JSON request body.')
  const decoder = new TextDecoder()
  let length = 0
  let text = ''
  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      length += value.byteLength
      if (length > 16384) {
        await reader.cancel()
        throw new HttpError(413, 'Request body is too large.')
      }
      text += decoder.decode(value, { stream: true })
    }
    text += decoder.decode()
    return schema.parse(JSON.parse(text))
  } catch (error) {
    if (error instanceof SyntaxError) throw new HttpError(400, 'Invalid JSON.')
    throw error
  }
}

export const response = (data: unknown, status = 200) =>
  Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } })

export function errorResponse(error: unknown) {
  if (error instanceof HttpError) return response({ error: error.message }, error.status)
  if (error instanceof z.ZodError) return response({ error: 'Invalid request.', issues: error.issues.map(({ path, message }) => ({ path, message })) }, 400)
  if (typeof error === 'object' && error && 'code' in error && error.code === 'P2025') return response({ error: 'Record not found.' }, 404)
  console.error('PRVLG API request failed', error instanceof Error ? error.name : 'Unknown error')
  return response({ error: 'The database request failed. Please try again.' }, 503)
}
