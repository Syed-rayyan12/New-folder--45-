import type { Handler } from '@/backend/http'
import { corridors } from './corridors.service'
import { corridorQuery } from './corridors.types'

export const get: Handler = async request => corridors(corridorQuery.parse(Object.fromEntries(new URL(request.url).searchParams)).source)
