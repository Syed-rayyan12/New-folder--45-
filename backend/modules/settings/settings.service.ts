import { deletePreferences, readPreferences, savePreferences } from './settings.repository'
import { emptyPreferences, type Preferences } from './settings.types'

export const getSettings = async () => (await readPreferences()) ?? emptyPreferences
export const updateSettings = (input: Preferences) => savePreferences(input)
export const clearSettings = async () => {
  await deletePreferences()
  return emptyPreferences
}
