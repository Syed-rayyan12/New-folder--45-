import { PrismaClient } from '@prisma/client'

const globalDatabase = globalThis as typeof globalThis & { prvlgDatabase?: PrismaClient }
export const db = globalDatabase.prvlgDatabase ?? new PrismaClient()
if (process.env.NODE_ENV !== 'production') globalDatabase.prvlgDatabase = db
