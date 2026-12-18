import type { Handler } from '@/backend/http'
import { login, logout, refresh, session, signup } from './customer.controller'

export const authRoutes: Record<string, Handler> = {
  'POST customer/signup': signup,
  'POST customer/login': login,
  'POST customer/logout': logout,
  'POST customer/refresh': refresh,
  'GET customer/session': session,
}
