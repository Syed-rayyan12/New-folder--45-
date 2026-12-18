import type { Prisma } from '@prisma/client'
import { HttpError } from '@/backend/http'
import { countryEmblem } from '@/backend/modules/emblems/emblems.route'
import { CUSTOM_TEMPLATE_IDS, customTemplates, type CustomConfiguration } from './configuration'

export async function quoteCustom(client: Prisma.TransactionClient, userId: string, configuration: CustomConfiguration) {
  const template = customTemplates().find(item => item.id === CUSTOM_TEMPLATE_IDS[configuration.garment])!
  let printSeed: number | null = null
  if (configuration.includeEmblem) {
    const [journey, user] = await Promise.all([
      client.journey.findFirst({
        where: { id: configuration.journeyId, visitId: configuration.visitId, profile: { is: { removedAt: null } } },
        select: { origin: true, destination: true, profile: { select: { email: true, userId: true } } },
      }),
      client.user.findUniqueOrThrow({ where: { id: userId }, select: { email: true, origin: true } }),
    ])
    if (!journey?.destination || (journey.profile?.userId ? journey.profile.userId !== userId : journey.profile?.email.toLowerCase() !== user.email.toLowerCase())) {
      throw new HttpError(409, 'Complete your own heritage journey before adding this emblem.')
    }
    const [assignment, userAssignment] = await Promise.all([
      countryEmblem(journey.origin, client),
      countryEmblem(user.origin, client),
    ])
    if (!assignment || assignment.seed !== configuration.emblemSeed || userAssignment?.seed !== assignment.seed) {
      throw new HttpError(409, 'Your country emblem has changed or is unavailable.')
    }
    printSeed = assignment.seed
  }
  return { template, printSeed, priceCents: template.priceCents }
}
