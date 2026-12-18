import { readBody, type Handler } from '@/backend/http'
import { clearSettings, getSettings, updateSettings } from './settings.service'
import { preferencesInput } from './settings.types'

export const get: Handler = async () => getSettings()
export const update: Handler = async request => updateSettings(await readBody(request, preferencesInput))
export const clear: Handler = async () => clearSettings()
