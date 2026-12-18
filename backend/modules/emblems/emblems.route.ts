import { z } from 'zod'
import { emblemCode } from '@/backend/modules/customer/customer-reference'
import type { Prisma } from '@prisma/client'
import { db } from '@/backend/db'
import { HttpError, readBody, uuid, type Handler } from '@/backend/http'

const setInput = z.object({
  name: z.string().trim().min(1).max(90),
  origin: z.string().trim().max(180),
  destination: z.string().trim().max(180),
})
const assignment = z.object({ seed: z.int().positive(), previous: z.int().positive().nullable() })
const designs = { orderBy: { position: 'asc' as const } }
const countryCode = z.string().toUpperCase().regex(/^[A-Z]{3}$/)

export async function countryEmblem(origin: unknown, client: Pick<Prisma.TransactionClient, 'countryEmblem'> = db) {
  const code = z.object({ code: countryCode }).safeParse(origin)
  if (!code.success) return null
  const assigned = await client.countryEmblem.findUnique({ where: { code: code.data.code } })
  if (assigned) return assigned
  const seed = [...code.data.code].reduce((hash, char) => hash * 31 + char.charCodeAt(0), 0) % 30 + 1
  return { code: code.data.code, seed }
}

const create: Handler = async request => {
  const input = await readBody(request, setInput)
  try {
    return await db.$transaction(async tx=>{
      const set = await tx.emblemSet.create({data:input})
      await tx.emblemDesign.createMany({data:Array.from({length:30},(_,i)=>({
        setId:set.id, position:i+1, seed:(set.id-1)*30+i+1,
      }))})
      return tx.emblemSet.findUniqueOrThrow({where:{id:set.id},include:{designs}})
    })
  } catch (err) {
    if ((err as {code?:string}).code === 'P2002') throw new HttpError(409, 'Choose a different set name.')
    throw err
  }
}

const editSet: Handler = async (request, [id]) => {
  const data = await readBody(request, setInput)
  try {
    return await db.emblemSet.update({ where: { id: z.coerce.number().int().positive().parse(id) }, data })
  } catch (error) {
    if ((error as { code?: string }).code === 'P2002') throw new HttpError(409, 'Choose a different set name.')
    throw error
  }
}

const deleteSet: Handler = async (_, [value]) => db.$transaction(async tx => {
  const id = z.coerce.number().int().positive().parse(value)
  const set = await tx.emblemSet.findUniqueOrThrow({ where: { id }, include: { designs: { select: { seed: true } } } })
  const seeds = set.designs.map(design => design.seed)
  const [countries, journeys, lines] = await Promise.all([
    tx.countryEmblem.count({ where: { seed: { in: seeds } } }),
    tx.journey.count({ where: { finalSeed: { in: seeds } } }),
    tx.orderLine.count({ where: { printSeed: { in: seeds } } }),
  ])
  if (countries || journeys || lines) throw new HttpError(409, 'This set has assigned emblems or order artwork.')
  await tx.emblemDesign.deleteMany({ where: { setId: id } })
  return tx.emblemSet.delete({ where: { id }, select: { id: true } })
})

const assign: Handler = async (request, [id]) => {
  const { seed, previous } = await readBody(request, assignment)
  return db.$transaction(async tx => {
    const design = await tx.emblemDesign.findUniqueOrThrow({where:{seed},include:{set:true}})
    const result = await tx.journey.updateMany({
      where: { id:uuid.parse(id), finalSeed:previous, profile:{is:{removedAt:null}} },
      data: { finalSeed:seed, assignedAt:new Date() },
    })
    if (!result.count) throw new HttpError(409,'Profile or assignment changed. Refresh before assigning.')
    const label = design.set.name + ' #' + design.position
    await tx.journalEvent.create({data:{
      id:crypto.randomUUID(), category:'Generated Marks', title:'Final emblem assigned',
      description:label+' · '+id,
    }})
    return { seed }
  })
}

const preview: Handler = async (request,[id]) => {
  const visitId = uuid.parse(request.headers.get('x-visit-id'))
  return db.journey.findFirstOrThrow({
    where:{id:uuid.parse(id),visitId,profile:{is:{removedAt:null}}},
    select:{finalSeed:true,assignedAt:true},
  })
}

export const emblemRoutes: Record<string,Handler> = {
  'GET heritage/emblems/:code': async (_, [code]) => {
    const assignment = await countryEmblem({ code })
    return { seed: assignment?.seed ?? null }
  },
  'GET dashboard/country-emblems': async () => db.countryEmblem.findMany({ orderBy: { code: 'asc' } }),
  'DELETE dashboard/country-emblems/:code': async (_, [code]) =>
    db.countryEmblem.delete({ where: { code: countryCode.parse(code) }, select: { code: true } }),
  'PUT dashboard/country-emblems/:code': async (request, [value]) => {
    const code = countryCode.parse(value)
    const { seed } = await readBody(request, z.object({ seed: z.int().min(1).max(30) }))
    if (!await db.emblemDesign.findUnique({ where: { seed } })) throw new HttpError(404, 'Emblem design not found.')
    return db.$transaction(async tx => {
      const result = await tx.countryEmblem.upsert({ where: { code }, create: { code, seed }, update: { seed } })
      const customers = await tx.user.findMany({ where: { role: 'CUSTOMER', origin: { path: ['code'], equals: code } }, select: { id: true, reference: true } })
      for (const customer of customers) await tx.user.update({ where: { id: customer.id }, data: { emblemSeed: seed, emblemCode: emblemCode(customer.reference) } })
      return result
    })
  },
  'GET dashboard/emblem-library': async () => db.emblemDesign.findMany({ where: { seed: { gte: 1, lte: 30 } }, orderBy: { seed: 'asc' }, select: { seed: true, name: true } }),
  'PATCH dashboard/emblem-library/:seed': async (request, [value]) => {
    const seed = z.coerce.number().int().min(1).max(30).parse(value)
    const { name } = await readBody(request, z.object({ name: z.string().trim().min(1).max(90) }))
    return db.emblemDesign.update({ where: { seed }, data: { name }, select: { seed: true, name: true } })
  },
  'GET dashboard/emblems': async () => db.emblemSet.findMany({include:{designs},orderBy:{id:'desc'}}),
  'POST dashboard/emblems':create,
  'PATCH dashboard/emblem-sets/:id':editSet,
  'DELETE dashboard/emblem-sets/:id':deleteSet,
  'PUT dashboard/emblems/:id':assign,
  'GET journeys/:id/emblem':preview,
}
