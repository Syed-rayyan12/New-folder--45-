import { readBody, uuid, type Handler } from '@/backend/http'
import { recordJourney, recordMark } from './journeys.service'
import { journeyInput, markInput } from './journeys.types'

export const save: Handler = async (request, [id]) => recordJourney(uuid.parse(id), await readBody(request, journeyInput))
export const mark: Handler = async (request, [id]) => recordMark(uuid.parse(id), (await readBody(request, markInput)).mark)
