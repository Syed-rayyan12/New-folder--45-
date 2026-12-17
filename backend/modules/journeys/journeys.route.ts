import { mark, save } from './journeys.controller'

export const journeyRoutes = { 'PUT journeys/:id': save, 'PUT journeys/:id/mark': mark }
