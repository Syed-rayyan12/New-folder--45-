import { savePosition, saveVisit } from './visits.repository'
import type { Position, VisitInput } from './visits.types'

export const openVisit = (input: VisitInput) => saveVisit(input)
export const recordPosition = (id: string, position: Position) => savePosition(id, position)
