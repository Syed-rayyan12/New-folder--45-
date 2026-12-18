import { getLocation, originCountryCode, type LocationId } from './locations'
import type { ClientCoordinates } from './client-location'
import type { ClientLocationSource, ClientProfile } from './client-profile'

let visit: { id: string; source: string; device: string; campaign: string | null; landing: string } | undefined
export const currentVisitId = () => visit?.id
let visitSaved: Promise<unknown> | undefined
let tail: Promise<unknown> = Promise.resolve()

class VisitRequestError extends Error {
  constructor(readonly status: number, message: string) { super(message) }
}

async function put(path: string, data: unknown) {
  let response: Response
  try {
    response = await fetch('/api/' + path, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
      signal: AbortSignal.timeout(30000),
    })
  } catch {
    throw new Error('Your information could not be saved. Please try again.')
  }
  if (response.ok) return response.json()
  const result = await response.json().catch(() => null)
  throw new VisitRequestError(response.status, result?.error || 'Your information could not be saved. Please try again.')
}

export function createVisitorId() {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID()

  // The development site can be opened over HTTP from another device.
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6] & 0x0f) | 0x40
  bytes[8] = (bytes[8] & 0x3f) | 0x80
  const hex = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('')
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-')
}

export async function openVisit() {
  if (!visit) {
    const url = new URL(window.location.href)
    const agent = navigator.userAgent
    let referral = ''
    try { referral = document.referrer ? new URL(document.referrer).hostname : '' } catch {}
    if (referral === url.hostname) referral = ''
    const source = url.searchParams.get('utm_source')?.trim() || referral || 'Direct'
    const channels: Record<string, string> = { instagram: 'Instagram', tiktok: 'TikTok', newsletter: 'Newsletter' }
    const normalized = source.toLowerCase().replace(/^(www\.|l\.)/, '').replace(/\.com$/, '')
    visit = {
      id: createVisitorId(),
      source: (Object.hasOwn(channels, normalized) ? channels[normalized] : source).slice(0, 120),
      device: /iPad|Tablet|Android(?!.*Mobile)/i.test(agent) ? 'Tablet' : /Mobile/i.test(agent) ? 'Mobile' : 'Desktop',
      campaign: url.searchParams.get('utm_campaign')?.trim().slice(0, 150) || null,
      landing: url.pathname.slice(0, 500),
    }
  }
  return visitSaved ??= put('visits', visit).catch(error => {
    visitSaved = undefined
    throw error
  })
}

function enqueue<T>(write: () => Promise<T>) {
  const result = tail.then(write)
  tail = result.catch(() => undefined)
  return result
}

export const saveVisitorPosition = (position: ClientCoordinates) => enqueue(async () => {
  await openVisit()
  return put('visits/' + visit!.id + '/location', position)
})

function place(id: LocationId) {
  const location = getLocation(id)
  const { name, country, lat, lng } = location
  return { name, country, code: originCountryCode(location), lat, lng }
}

async function writeJourney(id: string, origin: LocationId, destination: LocationId | null) {
  await openVisit()
  const data = { visitId: visit!.id, origin: place(origin), destination: destination ? place(destination) : null }
  try {
    return await put('journeys/' + id, data)
  } catch (error) {
    if (!(error instanceof VisitRequestError) || error.status !== 404) throw error
    // A local database reset can invalidate a visit cached by an open browser tab.
    visitSaved = undefined
    await openVisit()
    return put('journeys/' + id, data)
  }
}

export const saveJourneyPlaces = (id: string, origin: LocationId, destination: LocationId | null) =>
  enqueue(() => writeJourney(id, origin, destination))

export const saveWishlist = (id: string, origin: LocationId, destination: LocationId, profile: ClientProfile, locationSource: ClientLocationSource, consent: boolean) =>
  enqueue(async () => {
    await writeJourney(id, origin, destination)
    return put('journeys/' + id + '/profile', { ...profile, locationSource, consent, visitId:visit!.id })
  })

export const saveJourneyMark = (id: string, emblemSeed: number) =>
  enqueue(() => put('journeys/' + id + '/mark', { emblemSeed, visitId:visit!.id }))
