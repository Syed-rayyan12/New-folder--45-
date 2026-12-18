import { getLocation, originCountryCode, type LocationId } from './locations'

const key = 'prvlg-journey-draft'
function place(id: LocationId) {
  const location = getLocation(id)
  return { name: location.name, country: location.country, code: originCountryCode(location), lat: location.lat, lng: location.lng }
}
export type JourneyPlace = ReturnType<typeof place>

export function rememberJourney(origin: LocationId, destination: LocationId) {
  const journey = { origin: place(origin), destination: place(destination) }
  if (!/^[A-Z]{3}$/.test(journey.origin.code)) return null
  sessionStorage.setItem(key, JSON.stringify(journey))
  return journey
}
export function journeyDraft(): { origin: JourneyPlace; destination: JourneyPlace } | undefined {
  try { return JSON.parse(sessionStorage.getItem(key) || 'null') ?? undefined } catch { return undefined }
}
export function clearJourneyDraft() { sessionStorage.removeItem(key) }

export function locationFromPlace(place: JourneyPlace): LocationId {
  return ['place', place.lat, place.lng, encodeURIComponent(place.name), encodeURIComponent(place.country), place.code].join(':') as LocationId
}
export async function submitCustomerJourney(origin: LocationId, destination: LocationId) {
  const journey = rememberJourney(origin, destination)
  if (!journey) throw Error('Choose a recognized country of origin.')
  const response = await fetch('/api/customer/journey', {
    method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(journey),
  })
  if (response.status === 401) {
    const emblem = await fetch('/api/heritage/emblems/' + journey.origin.code, { cache: 'no-store' })
    if (!emblem.ok) throw Error('Could not load your heritage emblem.')
    return await emblem.json() as { seed: number | null }
  }
  if (!response.ok) throw Error('Could not save your locations. Please try again.')
  const result = await response.json() as { seed: number | null; authenticated?: boolean }
  if (result.authenticated) clearJourneyDraft()
  return result
}
