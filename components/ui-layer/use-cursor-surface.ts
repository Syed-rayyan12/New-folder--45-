'use client'

import { useEffect, useState } from 'react'

export function useCursorSurface() {
  const [surface, setSurface] = useState<Element | null>(null)
  useEffect(() => {
    const update = () => {
      const layers = document.querySelectorAll('dialog:modal, :popover-open')
      setSurface(layers[layers.length - 1] ?? document.body)
    }
    update()
    document.addEventListener('toggle', update, true)
    return () => document.removeEventListener('toggle', update, true)
  }, [])
  return surface
}
