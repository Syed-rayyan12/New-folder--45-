import { list, read, update } from './journal.controller'

export const journalRoutes = { 'GET dashboard/journal': list, 'PATCH dashboard/journal/:id': update, 'POST dashboard/journal/read-all': read }
