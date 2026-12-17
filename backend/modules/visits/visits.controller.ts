import { readBody, uuid, type Handler } from '@/backend/http'
import { openVisit, recordPosition } from './visits.service'
import { positionInput, visitInput } from './visits.types'

export const create: Handler = async request => openVisit(await readBody(request, visitInput))
export const locate: Handler = async (request, [id]) => recordPosition(uuid.parse(id), await readBody(request, positionInput))
