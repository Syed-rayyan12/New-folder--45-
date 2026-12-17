import type { Handler } from '@/backend/http'
import { overview } from './overview.service'

export const get: Handler = async () => overview()
