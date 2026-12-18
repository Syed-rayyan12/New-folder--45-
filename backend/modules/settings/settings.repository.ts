import { db } from '@/backend/db'
import type { Preferences } from './settings.types'

const select = { accountEmail: true, email: true, phone: true, language: true }
export const readPreferences = () => db.dashboardSettings.findUnique({ where: { id: 'dashboard' }, select })
export const savePreferences = (data: Preferences) => db.dashboardSettings.upsert({
  where: { id: 'dashboard' }, create: { id: 'dashboard', ...data }, update: data, select,
})
export const deletePreferences = () => db.dashboardSettings.deleteMany({ where: { id: 'dashboard' } })
