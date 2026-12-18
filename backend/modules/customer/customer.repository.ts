import type { Prisma } from '@prisma/client'
import { HttpError } from '@/backend/http'
import { db } from '@/backend/db'
import { customerProfileFields, type AdminProfileInput, type ProfileInput } from './customer.types'

export const listCustomers = () => db.user.findMany({
  where: { role: 'CUSTOMER' }, orderBy: { createdAt: 'desc' }, select: customerProfileFields,
})

export const getProfile = (id: string) => db.user.findUniqueOrThrow({
  where: { id, role: 'CUSTOMER' }, select: customerProfileFields,
})

export const updateProfile = (id: string, data: ProfileInput | AdminProfileInput) =>
  db.$transaction(async tx => {
    if (data.email === process.env.DASHBOARD_USERNAME?.trim().toLowerCase()) throw new HttpError(409, 'This email is unavailable.')
    const profile = await tx.user.update({ where: { id, role: 'CUSTOMER' }, data, select: customerProfileFields })
    if ('status' in data && data.status !== 'APPROVED') await tx.session.updateMany({
      where: { userId: id, revokedAt: null }, data: { revokedAt: new Date() },
    })
    return profile
  })

export const deleteCustomer = (id: string) => db.user.delete({ where: { id, role: 'CUSTOMER' }, select: { id: true } })

const orderDetails = {
  id: true, reference: true, checkoutId: true, collection: true, status: true, paid: true, paidAt: true, tracking: true,
  totalCents: true, createdAt: true, updatedAt: true, name: true, email: true, phone: true, address: true,
  lines: { select: {
    id: true, productId: true, name: true, sku: true, image: true, quantity: true, priceCents: true,
    categories: true, configuration: true, printSeed: true,
    journey: { select: { origin: true, destination: true, finalSeed: true } },
  } },
  events: { orderBy: { createdAt: 'asc' }, select: { id: true, kind: true, status: true, paid: true, tracking: true, createdAt: true } },
} satisfies Prisma.StoreOrderSelect

export const listCustomerOrders = (accountId: string) => db.storeOrder.findMany({
  where: { accountId }, orderBy: { createdAt: 'desc' }, select: orderDetails,
})

export const findCustomerOrder = (accountId: string, id: string) => db.storeOrder.findFirstOrThrow({
  where: { id, accountId }, select: orderDetails,
})
