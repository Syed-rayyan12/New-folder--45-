import { Prisma } from '@prisma/client'
import { db } from '@/backend/db'
import { HttpError } from '@/backend/http'
import type { JourneyInput } from './journeys.types'

export const saveJourney = (id: string, input: JourneyInput) => db.$transaction(async tx => {
  const { visitId, origin, destination } = input
  const existing = await tx.journey.findUnique({where:{id,visitId},select:{profile:{select:{id:true}},origin:true,destination:true}})
  if (existing?.profile) return { id, visitId, origin:existing.origin, destination:existing.destination }
  const places = { origin, destination: destination ?? Prisma.DbNull }
  const journey = await tx.journey.upsert({
    where: { id, visitId },
    create: { id, visitId, ...places },
    update: places,
    select: { id: true, visitId: true, origin: true, destination: true },
  })
  for (const event of [
    { id: id + ':start', category: 'Audience', title: 'Journey started', description: origin.name },
    ...(destination ? [{ id: id + ':pair', category: 'Corridors', title: 'Locations connected', description: origin.name + ' → ' + destination.name }] : []),
  ]) {
    await tx.journalEvent.upsert({ where: { id: event.id }, create: event, update: { description: event.description } })
  }
  return journey
})

export const saveMark = (id: string, mark: string, visitId:string) => db.$transaction(async tx => {
  const journey = await tx.journey.findUnique({
    where: { id, visitId }, select: { destination: true, profile: { select: { id: true } } },
  })
  if (!journey?.destination || !journey.profile) throw new HttpError(409, 'Save both places and the wishlist form before saving a mark.')
  await tx.journey.updateMany({ where: { id, completedAt: null }, data: { completedAt: new Date() } })
  const saved = await tx.journey.update({ where: { id }, data: { mark }, select: { id: true, mark: true, completedAt: true } })
  const event = { id: id + ':mark', category: 'Generated Marks', title: 'Mark generated', description: saved.mark ?? mark }
  await tx.journalEvent.upsert({ where: { id: event.id }, create: event, update: { description: event.description } })
  return saved
})
