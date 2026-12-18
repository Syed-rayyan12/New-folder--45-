import { z } from 'zod'
import type { Handler } from '@/backend/http'
import { revenueSummary } from './revenue.service'

export const revenue: Handler = async request => {
  const value = new URL(request.url).searchParams.get('period') ?? 'week'
  return revenueSummary(z.enum(['day', 'week', 'month']).parse(value))
}
