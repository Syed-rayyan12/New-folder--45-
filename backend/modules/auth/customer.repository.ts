import { countryEmblem } from '@/backend/modules/emblems/emblems.route'
import { emblemCode } from '@/backend/modules/customer/customer-reference'
import { db } from '@/backend/db'
import { type JourneyPlaces, type ProfileInput } from '@/backend/modules/customer/customer.types'

export const findCustomer = (email: string) => db.user.findUnique({ where: { email, role: 'CUSTOMER' } })

export const registerCustomer = (profile: ProfileInput, passwordHash: string, journey?: JourneyPlaces) =>
  db.$transaction(async tx => {
    const assignment = journey ? await countryEmblem(journey.origin, tx) : null
    const emblemSeed = assignment && assignment.seed >= 1 && assignment.seed <= 30 ? assignment.seed : null
    const user = await tx.user.create({
      data: { ...profile, role: 'CUSTOMER', status: 'APPROVED', passwordHash, ...(journey ?? {}), emblemSeed },
      select: { id: true, reference: true },
    })
    if (emblemSeed !== null) await tx.user.update({ where: { id: user.id }, data: { emblemCode: emblemCode(user.reference) } })
    return user
  })

export const countAuthAttempt = (key: string) => db.customerAuthLimit.upsert({
  where: { key }, create: { key }, update: { attempts: { increment: 1 } },
})
