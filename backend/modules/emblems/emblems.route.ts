import { z } from 'zod'
import { db } from '@/backend/db'
import { HttpError, readBody, uuid, type Handler } from '@/backend/http'

const setInput = z.object({
  name: z.string().trim().min(1).max(90),
  origin: z.string().trim().max(180),
  destination: z.string().trim().max(180),
})
const assignment = z.object({ seed: z.int().positive(), previous: z.int().positive().nullable() })
const designs = { orderBy: { position: 'asc' as const } }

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
    await tx.storeActivity.create({data:{collection:'CUSTOM',action:'Emblem assigned · '+label,reference:id}})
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
  'GET dashboard/emblems': async () => db.emblemSet.findMany({include:{designs},orderBy:{id:'desc'}}),
  'POST dashboard/emblems':create,
  'PUT dashboard/emblems/:id':assign,
  'GET journeys/:id/emblem':preview,
}
