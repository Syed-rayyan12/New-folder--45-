'use client'

import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import SplashCursor from '@/components/ui/react-bits/SplashCursor'

const colors = ['#67F163']

export function NeonSplashCursor() {
  const [enabled, setEnabled] = useState(false)
  const [surface, setSurface] = useState<Element | null>(null)

  useEffect(() => {
    const media = window.matchMedia('(any-pointer: fine) and (prefers-reduced-motion: no-preference)')
    const update = () => setEnabled(media.matches)
    const updateSurface = () => {
      const layers = Array.from(document.querySelectorAll('dialog:modal, :popover-open'))
      setSurface(layers.at(-1) ?? document.body)
    }
    update()
    updateSurface()
    media.addEventListener('change', update)
    document.addEventListener('toggle', updateSurface, true)
    return () => {
      media.removeEventListener('change', update)
      document.removeEventListener('toggle', updateSurface, true)
    }
  }, [])

  if (!enabled || !surface) return null

  return createPortal(
    <SplashCursor
      colors={colors}
      rainbow={false}
      shading={0}
      quality="low"
      intensity={0.58}
      size={0.75}
      intro={false}
      zIndex={101}
    />,
    surface,
  )
}
