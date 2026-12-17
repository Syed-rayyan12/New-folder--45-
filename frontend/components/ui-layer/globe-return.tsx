'use client'

import { ArrowLeft } from 'lucide-react'

export function GlobeReturn({ onReturn }: { onReturn: () => void }) {
  return (
    <nav className="mockup-globe-return" aria-label="Globe navigation">
      <button type="button" onClick={onReturn}>
        <ArrowLeft size={12} aria-hidden="true" /> Back to my globe
      </button>
    </nav>
  )
}
