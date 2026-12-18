import { list, read, remove, update } from './journal.controller'

export const journalRoutes = { 'GET dashboard/journal': list, 'PATCH dashboard/journal/:id': update,
  'DELETE dashboard/journal/:id': remove, 'POST dashboard/journal/read-all': read }
