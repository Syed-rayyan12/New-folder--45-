import type { Handler } from '@/backend/http'
import { login, logout, refresh, session, signup, changeCustomerPassword, forgotCustomerPassword, resetCustomerPassword, passwordResetStatus } from './customer.controller'

export const authRoutes: Record<string, Handler> = {
  'POST customer/signup': signup,
  'POST customer/password': changeCustomerPassword,
  'GET customer/password-reset': passwordResetStatus,
  'POST customer/forgot-password': forgotCustomerPassword,
  'POST customer/reset-password': resetCustomerPassword,
  'POST customer/login': login,
  'POST customer/logout': logout,
  'POST customer/refresh': refresh,
  'GET customer/session': session,
}
