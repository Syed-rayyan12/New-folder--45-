import { clear, get, update } from './settings.controller'

export const settingsRoutes = { 'GET dashboard/settings': get, 'PUT dashboard/settings': update, 'DELETE dashboard/settings': clear }
