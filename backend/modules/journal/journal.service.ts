import { events, readAll, setUnread } from './journal.repository'
import type { JournalCategory } from './journal.types'

export async function journal() {
  return (await events()).map(event => ({
    ...event, category: event.category as JournalCategory, label: event.category,
    time: event.createdAt.toISOString(), created_at: event.createdAt.toISOString(),
  }))
}
export const updateJournal = (id: string, unread: boolean) => setUnread(id, unread)
export const readJournal = () => readAll()
