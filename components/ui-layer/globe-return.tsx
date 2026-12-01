'use client'

import { ArrowLeft } from 'lucide-react'
import { useJourney } from '@/lib/store'

export function GlobeReturn() {
  const setStage = useJourney(state => state.setStage)
  return (
    <nav className="mockup-globe-return" aria-label="Globe navigation">
      <button type="button" onClick={() => setStage('q2')}>
        <ArrowLeft size={12} aria-hidden="true" /> Back to my globe
      </button>
    </nav>
  )
}
