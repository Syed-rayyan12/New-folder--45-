import { z } from 'zod'
import { Collection, Prisma } from '@prisma/client'
import { db } from '@/backend/db'
import { HttpError, readBody, type Handler } from '@/backend/http'
import { personalisationSchema } from './configuration'

const collection = z.enum(['CUSTOM', 'DARK_SEED'])
const text = (max: number) => z.string().trim().min(1).max(max)
const productInput = z.object({
  collection, name: text(120), sku: text(64).toUpperCase().regex(/^[A-Z0-9._-]+$/),
  image: text(1000).regex(/^(\/images\/|https:\/\/)/),
  description: z.string().trim().max(1000),
  garment: z.enum(['Hoodies','T-shirts','Sweatshirts']).nullable(),
  priceCents: z.int().positive().max(10000000), stock: z.int().min(0).max(1000000),
  published: z.boolean(), updatedAt: z.iso.datetime().optional(),
}).refine(p => (p.collection === 'CUSTOM') === Boolean(p.garment))

const checkout = z.object({
  checkoutId: z.uuid(), name: text(120), email: z.email().max(250).toLowerCase(),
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
const event = z.object({
  productId: text(80), action: z.enum(['Viewed','Added to cart','Cart updated','Removed from cart','Checkout started']),
})
const conflict = () => new HttpError(409, 'This record changed. Refresh and try again.')
const log = (tx: Prisma.TransactionClient, collection: Collection, action: string, reference: string) =>
  tx.storeActivity.create({ data: { collection, action, reference } })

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
      await log(tx, data.collection, (updatedAt ? 'Updated ' : 'Created ') + data.sku +
        ' · stock ' + data.stock + (data.published ? ' · published' : ' · draft'), id)
      return { id }
    })
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') throw new HttpError(409, 'SKU already exists.')
    throw err
  }
}

const placeOrder: Handler = async request => {
  const { checkoutId, name, email, phone, address, lines } = await readBody(request, checkout)
  return db.$transaction(async tx => {
    const existing = await tx.storeOrder.findMany({ where: { checkoutId }, select: { id: true } })
    if (existing.length) return existing
    const customer = await tx.customer.upsert({ where: { email }, update: {}, create: { email } })
    const orders: { id: string }[] = []
    const groups = new Map<Collection, Prisma.OrderLineUncheckedCreateWithoutOrderInput[]>()
    for (const line of lines.sort((a,b) => a.productId.localeCompare(b.productId))) {
      const { productId, quantity, configuration, priceCents } = line
      const reserved = await tx.product.updateMany({
        where: { id: productId, published: true, priceCents, stock: { gte: quantity } },
        data: { stock: { decrement: quantity } },
      })
      if (!reserved.count) throw new HttpError(409, 'Stock or price changed. Refresh your cart before ordering.')
      const product = await tx.product.findUniqueOrThrow({ where: { id: productId } })
      if (product.collection === 'CUSTOM' ? !configuration || configuration.garment !== product.garment : configuration) {
        throw new HttpError(400, 'Invalid garment selection.')
      }
      const group = groups.get(product.collection) ?? []
      const item = { productId, quantity, priceCents, name: product.name, sku: product.sku }
      if (configuration) {
        const { journeyId, visitId, ...artwork } = configuration
        const journey = await tx.journey.findFirst({
          where: { id:journeyId, visitId, profile:{is:{removedAt:null}} },
          select: { mark:true },
        })
        if (!journey?.mark || !/^PRVLG-[0-9A-F]{8}$/.test(journey.mark)) {
          throw new HttpError(409,'Save your journey and generated emblem before ordering.')
        }
        group.push({ ...item, journeyId, configuration: {
          ...artwork, emblemSeed:parseInt(journey.mark.slice(6),16),
        } })
      } else group.push(item)
      groups.set(product.collection, group)
    }
    for (const [collection, items] of groups) {
      const totalCents = items.reduce((sum, line) => sum + line.quantity * line.priceCents, 0)
      if (totalCents > 2000000000) throw new HttpError(400, 'Order exceeds the checkout limit.')
      const order = await tx.storeOrder.create({
        data: { checkoutId, collection, customerId: customer.id, name, phone, address, totalCents, lines: { create: items } },
        select: { id: true },
      })
      await log(tx, collection, 'Order placed', order.id)
      orders.push(order)
    }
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
    const result = await tx.storeOrder.updateMany({ where: { id, updatedAt }, data })
    if (!result.count) throw conflict()
    if (old.collection === 'CUSTOM' && old.status === 'Pending' && data.status === 'Processing') {
      for (const line of old.lines) {
        if (!line.journeyId) throw new HttpError(409,'This item has no linked journey.')
        const journey = await tx.journey.findUniqueOrThrow({where:{id:line.journeyId}})
        if (!journey.finalSeed) throw new HttpError(409,'Assign a final emblem to each journey before production.')
        await tx.orderLine.update({where:{id:line.id},data:{printSeed:journey.finalSeed}})
      }
    }
    if (old.status !== 'Cancelled' && data.status === 'Cancelled') {
      for (const line of old.lines) {
        await tx.product.update({ where: { id: line.productId }, data: { stock: { increment: line.quantity } } })
      }
    }
    await log(tx, old.collection, data.status + (data.paid ? ' · paid' : ' · unpaid') +
      (old.tracking !== data.tracking ? ' · tracking updated' : ''), id)
    return { id }
  })
}

const dashboard: Handler = async (request, [key]) => {
  const selected = collection.parse(key)
  const where = { collection: selected }
  const query = new URL(request.url).searchParams
  const days = z.coerce.number().int().min(0).max(365).parse(query.get('days') ?? 0)
  const since = days ? { createdAt: { gte: new Date(Date.now() - days * 86400000) } } : {}
  const [products, orders, activity, counts] = await Promise.all([
    db.product.findMany({ where, orderBy: { createdAt: 'desc' } }),
    db.storeOrder.findMany({ where: { ...where, ...since }, include: { customer: true, lines: {
      include:{journey:{select:{origin:true,destination:true,finalSeed:true,mark:true}}},
    } }, orderBy: { createdAt: 'desc' } }),
    db.storeActivity.findMany({ where: { ...where, ...since }, orderBy: { createdAt: 'desc' }, take: 200 }),
    db.storeActivity.groupBy({ by: ['action'], where: { ...where, ...since }, _count: true }),
  ])
  return { products, orders, activity, counts }
}

export const storeRoutes: Record<string, Handler> = {
  'GET store/products': async () => db.product.findMany({ where: { published: true }, orderBy: { name: 'asc' } }),
  'POST store/orders': placeOrder,
  'POST store/activity': async request => {
    const { action, productId } = await readBody(request, event)
    const item = await db.product.findUniqueOrThrow({ where: { id: productId, published: true } })
    await log(db, item.collection, action, item.id)
    return { ok: true }
  },
  'GET dashboard/store/:collection': dashboard,
  'POST dashboard/products': saveProduct,
  'PATCH dashboard/products/:id': saveProduct,
  'PATCH dashboard/orders/:id': updateOrder,
}
