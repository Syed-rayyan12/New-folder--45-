import { customerAccount } from '@/backend/modules/auth/customer.service'
import { readBody, uuid, type Handler } from '@/backend/http'
import { recordJourney, recordMark } from './journeys.service'
import { journeyInput, markInput } from './journeys.types'

export const save: Handler = async (request, [id]) => recordJourney(uuid.parse(id), await readBody(request, journeyInput))
export const mark: Handler = async (request, [id]) => {
  const account = await customerAccount(request)
  const { mark, emblemSeed, visitId } = await readBody(request, markInput)
  return recordMark(uuid.parse(id), emblemSeed ?? Number.parseInt(mark!.slice(6), 16), visitId, account?.id ?? null)
}
