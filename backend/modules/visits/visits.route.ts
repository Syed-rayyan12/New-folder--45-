import { create, locate } from './visits.controller'

export const visitRoutes = { 'PUT visits': create, 'PUT visits/:id/location': locate }
