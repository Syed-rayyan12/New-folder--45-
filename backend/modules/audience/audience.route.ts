import { list, remove, restore, submit, update } from './audience.controller'

export const audienceRoutes = {
  'PUT journeys/:id/profile': submit,
  'PUT journeys/:id/wishlist': submit,
  'GET dashboard/audience': list,
  'PATCH dashboard/audience/:id': update,
  'DELETE dashboard/audience/:id': remove,
  'POST dashboard/audience/:id/restore': restore,
}
