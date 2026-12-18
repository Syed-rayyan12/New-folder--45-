import type { Handler } from '@/backend/http'
import { adminCustomerOrders, assignEmblem, saveJourneyPlaces, edit, editOwnProfile, list, order, orders, profile, remove, view } from './customer.controller'

export const customerRoutes: Record<string, Handler> = {
  'GET customer/orders': orders,
  'GET store/orders': orders,
  'GET store/orders/:id': order,
  'PUT customer/journey': saveJourneyPlaces,
  'GET customer/profile': profile,
  'PATCH customer/profile': editOwnProfile,
  'GET dashboard/customers': list,
  'GET dashboard/customers/:id': view,
  'GET dashboard/customers/:id/orders': adminCustomerOrders,
  'PUT dashboard/customers/:id/emblem': assignEmblem,
  'PATCH dashboard/customers/:id': edit,
  'DELETE dashboard/customers/:id': remove,
}
