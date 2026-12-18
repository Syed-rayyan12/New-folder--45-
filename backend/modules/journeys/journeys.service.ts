import { saveJourney, saveMark } from './journeys.repository'
import type { JourneyInput } from './journeys.types'

export const recordJourney = (id: string, input: JourneyInput) => saveJourney(id, input)
export const recordMark = (id: string, seed: number, visitId: string, userId: string | null) => saveMark(id, seed, visitId, userId)
