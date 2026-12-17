import type { Handler } from '@/backend/http'
import { campaign } from './campaign.service'
import { campaignQuery } from './campaign.types'

export const get: Handler = async request => campaign(campaignQuery.parse(Object.fromEntries(new URL(request.url).searchParams)))
