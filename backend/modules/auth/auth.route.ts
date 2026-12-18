import type { Handler } from '@/backend/http'
import { approve, login, logout, pending, refresh, session, signup } from './customer.controller'

export const authRoutes: Record<string, Handler> = {
  'POST customer/signup': signup,
  'POST customer/login': login,
  'POST customer/logout': logout,
  'POST customer/refresh': refresh,
  'GET customer/session': session,
  'GET dashboard/customers/pending': pending,
  'POST dashboard/customers/:id/approve': approve,
}
