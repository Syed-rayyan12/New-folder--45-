'use client'

import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import SplashCursor from '@/components/ui/react-bits/SplashCursor'

const colors = ['#67F163']

export function NeonSplashCursor() {
  const [enabled, setEnabled] = useState(false)

  useEffect(() => {
    const media = window.matchMedia('(any-pointer: fine) and (prefers-reduced-motion: no-preference)')
    const update = () => setEnabled(media.matches)
    update()
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [])

  if (!enabled) return null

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
    document.body,
  )
}
