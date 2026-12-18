import { Prisma } from '@prisma/client'
import { db } from '@/backend/db'
import { HttpError } from '@/backend/http'
import { countryEmblem } from '@/backend/modules/emblems/emblems.route'
import type { JourneyInput } from './journeys.types'

export const saveJourney = (id: string, input: JourneyInput) => db.$transaction(async tx => {
  const { visitId, origin, destination } = input
  if (!await tx.visit.findUnique({ where: { id: visitId }, select: { id: true } })) {
    throw new HttpError(404, 'Visit not found. Reopen your visit.')
  }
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

export const saveMark = (id: string, seed: number, visitId: string, userId: string | null) => db.$transaction(async tx => {
  const journey = await tx.journey.findUnique({
    where: { id, visitId }, select: { origin: true, destination: true, profile: { select: { id: true, reference: true, email: true, userId: true, removedAt: true } } },
  })
  if (!journey?.destination || !journey.profile || journey.profile.removedAt || (journey.profile.userId && journey.profile.userId !== userId)) throw new HttpError(409, 'Complete your own heritage journey before saving a mark.')
  const customer = userId ? await tx.user.findUniqueOrThrow({ where: { id: userId }, select: { emblemCode: true } }) : null
  const assignment = await countryEmblem(journey.origin, tx)
  if (!assignment || assignment.seed !== seed) throw new HttpError(409, 'This mark does not match the assigned country emblem.')
  const mark = customer?.emblemCode ?? 'PRVLG-V-' + journey.profile.reference.replace(/^AUD-/, '')
  await tx.journey.updateMany({ where: { id, completedAt: null }, data: { completedAt: new Date() } })
  const saved = await tx.journey.update({ where: { id }, data: { mark, emblemSeed: seed, finalSeed: seed, assignedAt: new Date() }, select: { id: true, mark: true, completedAt: true } })
  const event = { id: id + ':mark', category: 'Generated Marks', title: 'Mark generated', description: saved.mark ?? mark }
  await tx.journalEvent.upsert({ where: { id: event.id }, create: event, update: { description: event.description } })
  return saved
})
