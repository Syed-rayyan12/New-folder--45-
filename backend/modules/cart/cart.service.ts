import { createHash } from 'node:crypto'
import { Prisma } from '@prisma/client'
import { z } from 'zod'
import { db } from '@/backend/db'
import { HttpError } from '@/backend/http'
import { customTemplates, personalisationSchema, type CustomConfiguration } from '@/backend/modules/store/configuration'
import { quoteCustom } from '@/backend/modules/store/customize.service'

export const cartInput = z.object({
  productId: z.string().min(1).max(80),
  quantity: z.int().min(0).max(99),
  configuration: personalisationSchema.optional(),
  replaceKey: z.string().regex(/^[a-f0-9]{64}$/).optional(),
})

type CartInput = z.infer<typeof cartInput>
type Client = Prisma.TransactionClient

const itemKey = (productId: string, configuration?: CustomConfiguration) =>
  createHash('sha256').update(JSON.stringify([productId, configuration ?? null])).digest('hex')

export async function lockCart(client: Client, userId: string) {
  await client.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended(${'cart:' + userId}, 0))::text`
}

export async function readCart(client: Client, userId: string) {
  const items = await client.cartItem.findMany({ where: { userId }, orderBy: { createdAt: 'asc' } })
  const products = await client.product.findMany({
    where: { id: { in: items.filter(item => !item.configuration).map(item => item.productId) } },
  })
  const templates = customTemplates()
  const current = items.map(item => {
    const custom = Boolean(item.configuration)
    const product = custom ? undefined : products.find(product => product.id === item.productId)
    const template = custom ? templates.find(template => template.id === item.productId) : undefined
    const available = template ? 99 : product?.published && !product.previewOnly && product.collection === 'DARK_SEED' ? Math.min(99, product.stock) : 0
    return {
      lineKey: item.key, productId: item.productId, configuration: item.configuration, quantity: item.quantity,
      name: template?.name ?? product?.name ?? item.name,
      priceCents: template?.priceCents ?? product?.priceCents ?? item.priceCents,
      image: product?.image, available,
    }
  })
  return { items: current, totalQuantity: current.reduce((sum, item) => sum + item.quantity, 0), subtotalCents: current.reduce((sum, item) => sum + item.quantity * item.priceCents, 0) }
}

export async function changeCart(userId: string, input: CartInput, add: boolean) {
  return db.$transaction(async tx => {
    await lockCart(tx, userId)
    const key = itemKey(input.productId, input.configuration)
    const where = { userId_key: { userId, key } }
    let quantity = input.quantity
    if (input.replaceKey) {
      if (add || !input.configuration || !quantity) throw new HttpError(400, 'Invalid garment edit.')
      const original = await tx.cartItem.findUnique({ where: { userId_key: { userId, key: input.replaceKey } } })
      if (!original?.configuration || original.quantity !== quantity) {
        throw new HttpError(409, 'Your cart changed. Reopen the cart to edit this garment.')
      }
      // The transaction restores the original if pricing or stock validation fails.
      await tx.cartItem.delete({ where: { userId_key: { userId, key: input.replaceKey } } })
    }
    const existing = await tx.cartItem.findUnique({ where })
    if (add || input.replaceKey) quantity += existing?.quantity ?? 0
    if (add && !input.quantity) throw new HttpError(400, 'Choose a positive quantity.')
    if (!quantity) {
      await tx.cartItem.deleteMany({ where: { userId, key } })
      return readCart(tx, userId)
    }
    if (quantity > 99) throw new HttpError(409, 'The maximum quantity is 99.')
    let name: string
    let priceCents: number
    if (input.configuration) {
      const quote = await quoteCustom(tx, userId, input.configuration)
      if (quote.template.id !== input.productId) throw new HttpError(400, 'Invalid custom garment.')
      const other = await tx.cartItem.aggregate({
        where: { userId, productId: input.productId, key: { not: key } }, _sum: { quantity: true },
      })
      if ((other._sum.quantity ?? 0) + quantity > 99) throw new HttpError(409, 'The maximum garment quantity is 99.')
      name = quote.template.name
      priceCents = quote.priceCents
    } else {
      const product = await tx.product.findUnique({ where: { id: input.productId } })
      const decreasing = !add && existing && quantity < existing.quantity
      if ((!product || product.collection !== 'DARK_SEED' || !product.published || product.previewOnly || product.stock < quantity) && !decreasing) {
        throw new HttpError(409, 'This quantity is no longer available.')
      }
      name = product?.name ?? existing!.name
      priceCents = product?.priceCents ?? existing!.priceCents
    }
    if (!existing && await tx.cartItem.count({ where: { userId } }) >= 40) throw new HttpError(409, 'Your cart is full.')
    await tx.cartItem.upsert({
      where, create: { userId, key, productId: input.productId, quantity, name, priceCents, configuration: input.configuration ?? Prisma.DbNull },
      update: { quantity, name, priceCents },
    })
    return readCart(tx, userId)
  })
}

export async function consumeCartItems(client: Client, userId: string, lines: CartInput[]) {
  for (const line of lines) {
    const key = itemKey(line.productId, line.configuration)
    const where = { userId_key: { userId, key } }
    const item = await client.cartItem.findUnique({ where })
    if (!item) continue
    if (item.quantity <= line.quantity) await client.cartItem.delete({ where })
    else await client.cartItem.update({ where, data: { quantity: { decrement: line.quantity } } })
  }
}
