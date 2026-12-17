import { db } from '@/backend/db'

export const events = () => db.journalEvent.findMany({ orderBy: { createdAt: 'desc' } })
export const setUnread = (id: string, unread: boolean) => db.journalEvent.update({ where: { id }, data: { unread }, select: { id: true, unread: true } })
export const readAll = () => db.journalEvent.updateMany({ where: { unread: true }, data: { unread: false } })
