import { consumeCartItems, lockCart } from '@/backend/modules/cart/cart.service'
import { z } from 'zod'
import { Collection, Prisma } from '@prisma/client'
import { db } from '@/backend/db'
import { HttpError, hasSameOrigin, readBody, type Handler } from '@/backend/http'
import { AUDIENCES, customTemplates, personalisationSchema } from './configuration'
import { customerAccount } from '@/backend/modules/auth/customer.service'
import { quoteCustom } from './customize.service'
import { revenue } from './revenue.controller'
import { productMediaPath, readProductMedia, uploadProductMedia } from './product-media'

const collection = z.enum(['CUSTOM', 'DARK_SEED'])
const text = (max: number) => z.string().trim().min(1).max(max)
const productInput = z.object({
  collection: z.literal('DARK_SEED'), name: text(120), sku: text(64).toUpperCase().regex(/^[A-Z0-9._-]+$/),
  image: text(1000).refine(value => /^(\/images\/|https:\/\/)/.test(value) || productMediaPath.test(value)),
  description: z.string().trim().max(1000),
  garment: z.null(),
  categories: z.array(z.enum(AUDIENCES)).min(1).max(3).transform(values=>[...new Set(values)]),
  madeToOrder: z.literal(false).default(false),
  priceCents: z.int().positive().max(10000000), stock: z.int().min(0).max(1000000),
  published: z.boolean(), previewOnly: z.boolean().default(false), updatedAt: z.iso.datetime().optional(),
})

const checkout = z.object({
  checkoutId: z.uuid(), name: text(120),
  phone: text(40).min(7), address: text(500).min(8),
  lines: z.array(z.object({
    productId: text(80), quantity: z.int().min(1).max(99), priceCents: z.int().positive(),
    configuration: personalisationSchema.optional(),
  })).min(1).max(40),
})
const change = z.object({
  status: z.enum(['Pending','Processing','Shipped','Delivered','Cancelled']),
  paid: z.boolean(), tracking: z.string().trim().max(200), updatedAt: z.iso.datetime(),
})
const conflict = () => new HttpError(409, 'This record changed. Refresh and try again.')

const saveProduct: Handler = async (request, [id]) => {
  const { updatedAt, ...data } = await readBody(request, productInput)
  try {
    return await db.$transaction(async tx => {
      if (id) {
        if (!updatedAt) throw conflict()
        const result = await tx.product.updateMany({
          where: { id, collection: data.collection, updatedAt }, data,
        })
        if (!result.count) throw conflict()
      } else {
        id = (await tx.product.create({ data })).id
      }
      return { id }
    })
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') throw new HttpError(409, 'SKU already exists.')
    throw err
  }
}

const placeOrder: Handler = async request => {
  if (!hasSameOrigin(request)) throw new HttpError(403, 'A same-origin checkout is required.')
  const { checkoutId, name, phone, address, lines } = await readBody(request, checkout)
  const account = await customerAccount(request)
  if (!account) throw new HttpError(401, 'Sign in to place an order.')
  return db.$transaction(async tx => {
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended(${checkoutId}, 0))::text`
    await lockCart(tx, account.id)
    const orderEmail = account.email
    const existing = await tx.storeOrder.findMany({ where: { checkoutId }, orderBy: { collection: 'asc' },
      select: { id: true, reference: true, accountId: true } })
    if (existing.length) {
      if (existing.some(order => order.accountId !== account.id)) throw conflict()
      return existing.map(({ id, reference }) => ({ id, reference }))
    }
    const orders: { id: string; reference: string }[] = []
    const groups = new Map<Collection, Prisma.OrderLineUncheckedCreateWithoutOrderInput[]>()
    for (const line of lines.sort((a,b) => a.productId.localeCompare(b.productId))) {
      const { productId, quantity, configuration, priceCents } = line
      if (configuration) {
        const quote = await quoteCustom(tx, account.id, configuration)
        if (productId !== quote.template.id || priceCents !== quote.priceCents) throw conflict()
        const { journeyId, visitId: _visitId, ...artwork } = configuration
        const group = groups.get('CUSTOM') ?? []
        group.push({
          quantity, priceCents, name: quote.template.name, sku: quote.template.sku,
          stockReserved: false, categories: [configuration.audience], configuration: artwork,
          ...(configuration.includeEmblem ? { journeyId, printSeed: quote.printSeed } : {}),
        })
        groups.set('CUSTOM', group)
        continue
      }

      const product = await tx.product.findUniqueOrThrow({ where: { id: productId } })
      if (product.collection !== 'DARK_SEED' || !product.published || product.previewOnly || product.priceCents !== priceCents) throw conflict()
      const reserved = await tx.product.updateMany({
        where: { id: productId, updatedAt: product.updatedAt, published: true, previewOnly: false, priceCents, stock: { gte: quantity } },
        data: { stock: { decrement: quantity } },
      })
      if (!reserved.count) throw new HttpError(409, 'Stock or price changed. Refresh your cart before ordering.')
      const group = groups.get('DARK_SEED') ?? []
      group.push({ productId, quantity, priceCents, name: product.name, sku: product.sku, image: product.image, stockReserved: true, categories: product.categories })
      groups.set('DARK_SEED', group)
    }
    for (const [collection, items] of [...groups.entries()].sort(([a], [b]) => a.localeCompare(b))) {
      const totalCents = items.reduce((sum, line) => sum + line.quantity * line.priceCents, 0)
      if (totalCents > 2000000000) throw new HttpError(400, 'Order exceeds the checkout limit.')
      const order = await tx.storeOrder.create({
        data: { checkoutId, collection, email: orderEmail, accountId: account.id, name, phone, address, totalCents, lines: { create: items }, events: { create: { kind: 'PLACED', status: 'Pending', paid: false } } },
        select: { id: true, reference: true },
      })
      orders.push(order)
    }
    await consumeCartItems(tx, account.id, lines)
    return orders
  })
}

const updateOrder: Handler = async (request, [id]) => {
  const { updatedAt, ...data } = await readBody(request, change)
  return db.$transaction(async tx => {
    const old = await tx.storeOrder.findUniqueOrThrow({ where: { id }, include: { lines: true } })
    const next: Record<string, string[]> = {
      Pending: ['Processing','Cancelled'], Processing: ['Shipped','Cancelled'], Shipped: ['Delivered'],
      Delivered: [], Cancelled: [],
    }
    if (old.status !== data.status && !next[old.status].includes(data.status)) throw conflict()
    if (data.status === 'Cancelled' && data.paid) throw new HttpError(400, 'Resolve payment before cancellation.')
    const paidAt = data.paid ? old.paidAt ?? new Date() : null
    const result = await tx.storeOrder.updateMany({ where: { id, updatedAt }, data: { ...data, paidAt } })
    if (!result.count) throw conflict()
    const events: Prisma.OrderEventCreateManyInput[] = []
    if (old.status !== data.status) events.push({ orderId: id, kind: 'STATUS_CHANGED', status: data.status })
    if (old.paid !== data.paid) events.push({ orderId: id, kind: 'PAYMENT_CHANGED', paid: data.paid })
    if (old.tracking !== data.tracking) events.push({ orderId: id, kind: 'TRACKING_CHANGED', tracking: data.tracking })
    if (events.length) await tx.orderEvent.createMany({ data: events })
    if (old.collection === 'CUSTOM' && old.status === 'Pending' && data.status === 'Processing') {
      for (const line of old.lines) {
        if (line.printSeed || (line.configuration && typeof line.configuration === 'object' &&
          'includeEmblem' in line.configuration && line.configuration.includeEmblem === false)) continue
        if (!line.journeyId) throw new HttpError(409,'This item has no linked journey.')
        const journey = await tx.journey.findUniqueOrThrow({where:{id:line.journeyId}})
        if (!journey.finalSeed) throw new HttpError(409,'Assign a final emblem to each journey before production.')
        await tx.orderLine.update({where:{id:line.id},data:{printSeed:journey.finalSeed}})
      }
    }
    if (old.status !== 'Cancelled' && data.status === 'Cancelled') {
      for (const line of old.lines) {
        if (!line.stockReserved || !line.productId) continue
        await tx.product.update({ where: { id: line.productId }, data: { stock: { increment: line.quantity } } })
      }
    }
    return { id }
  })
}

const dashboard: Handler = async (request, [key]) => {
  const selected = collection.parse(key)
  const where = { collection: selected }
  const query = new URL(request.url).searchParams
  const days = z.coerce.number().int().min(0).max(365).parse(query.get('days') ?? 0)
  const since = days ? { createdAt: { gte: new Date(Date.now() - days * 86400000) } } : {}
  const [products, orders] = await Promise.all([
    db.product.findMany({ where, orderBy: { createdAt: 'desc' } }),
    db.storeOrder.findMany({ where: { ...where, ...since }, include: { events: { orderBy: { createdAt: 'asc' } }, lines: {
      include:{journey:{select:{origin:true,destination:true,finalSeed:true,mark:true}}},
    } }, orderBy: { createdAt: 'desc' } }),
  ])
  return { products, orders }
}

const deleteProduct: Handler = async (_, [id]) => {
  try {
    return await db.product.delete({ where: { id }, select: { id: true } })
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2003') {
      throw new HttpError(409, 'This product has order history. Unpublish it to remove it from the store.')
    }
    throw error
  }
}

const deleteOrder: Handler = async (_, [id]) => db.$transaction(async tx => {
  const order = await tx.storeOrder.findUniqueOrThrow({ where: { id } })
  if (order.status !== 'Cancelled' || order.paid) throw new HttpError(409, 'Cancel the unpaid order before deleting it.')
  await tx.orderLine.deleteMany({ where: { orderId: id } })
  const result = await tx.storeOrder.deleteMany({ where: { id, status: 'Cancelled', paid: false, updatedAt: order.updatedAt } })
  if (!result.count) throw conflict()
  return { id }
})

export const storeRoutes: Record<string, Handler> = {
  'POST dashboard/media/products': uploadProductMedia,
  'GET media/products/:filename': readProductMedia,
  'GET customize': async () => customTemplates(),
  'POST customize/quote': async request => {
    if (!hasSameOrigin(request)) throw new HttpError(403, 'A same-origin request is required.')
    const account = await customerAccount(request)
    if (!account) throw new HttpError(401, 'Sign in to customize your garment.')
    const configuration = await readBody(request, personalisationSchema)
    const quote = await quoteCustom(db, account.id, configuration)
    return { productId: quote.template.id, priceCents: quote.priceCents }
  },
  'GET store/products': async () => {
    const products = await db.product.findMany({ where: { published: true, collection: 'DARK_SEED' }, orderBy: { name: 'asc' } })
    return products.map(product => ({
      ...product,
      kind: product.garment === 'Hoodies' ? 'hoodie' : product.garment === 'Sweatshirts' ? 'knit' : 'tee',
      details: product.categories,
    }))
  },
  'POST store/orders': placeOrder,
  'GET dashboard/revenue': revenue,
  'GET dashboard/store/:collection': dashboard,
  'POST dashboard/products': saveProduct,
  'PATCH dashboard/products/:id': saveProduct,
  'DELETE dashboard/products/:id': deleteProduct,
  'PATCH dashboard/orders/:id': updateOrder,
  'DELETE dashboard/orders/:id': deleteOrder,
}
