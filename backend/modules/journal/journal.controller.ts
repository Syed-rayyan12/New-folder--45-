import { z } from 'zod'
import { readBody, type Handler } from '@/backend/http'
import { journal, readJournal, updateJournal } from './journal.service'
import { deleteEvent } from './journal.repository'

export const list: Handler = async () => journal()
export const update: Handler = async (request, [id]) => updateJournal(z.string().max(100).parse(id), (await readBody(request, z.object({ unread: z.boolean() }))).unread)
export const read: Handler = async () => readJournal()
export const remove: Handler = async (_, [id]) => deleteEvent(z.string().max(100).parse(id))
