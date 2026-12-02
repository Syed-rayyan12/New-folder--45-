'use client'

import dynamic from 'next/dynamic'
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { createPortal } from 'react-dom'
import { MousePointer2 } from 'lucide-react'
import { AnimatedCursor, type CursorMotion } from './animated-cursor'
import styles from './cursor-picker.module.css'

const Splash = dynamic(() => import('./neon-splash-cursor').then(module => module.NeonSplashCursor), { ssr: false })

const presets = [
  { name: 'Orbit', path: 'M24 16 A8 8 0 1 1 8 16 A8 8 0 1 1 24 16 M26 16 H27 M11 7 H10 M11 25 H10' },
  { name: 'Pulse', path: 'M20 16 A4 4 0 1 1 12 16 A4 4 0 1 1 20 16 M26 16 A10 10 0 1 1 6 16 A10 10 0 1 1 26 16' },
  { name: 'Halo', path: 'M24 14 A8 8 0 1 1 8 14 A8 8 0 1 1 24 14 M25 19 A9 9 0 0 1 7 19' },
  { name: 'Tracker', path: 'M16 5 V12 M16 20 V27 M5 16 H12 M20 16 H27 M16 16 H16.1' },
  { name: 'Prism', path: 'M16 5 L27 16 L16 27 L5 16 Z M16 12 V20 M12 16 H20' },
  { name: 'Spark', path: 'M16 3 L19 12 L28 16 L19 19 L16 29 L13 19 L4 16 L13 12 Z', fill: true },
  { name: 'Comet', path: 'M20 7 A6 6 0 1 0 25 11 M25 11 L12 26 M21 9 L7 20 M15 9 L5 15' },
  { name: 'Target', path: 'M6 12 V6 H12 M20 6 H26 V12 M26 20 V26 H20 M12 26 H6 V20 M16 13 V19 M13 16 H19' },
  { name: 'Ribbon', path: 'M4 12 C12 3 20 25 28 15 M4 18 C12 9 20 31 28 21' },
  { name: 'Splash', path: 'M17 6 C20 11 25 14 25 20 C25 25 21 28 16 28 C11 28 8 24 8 20 C8 16 13 11 17 6 Z M6 8 H6.1 M26 7 H26.1' },
  { name: 'Constellation', path: 'M6 21 L12 10 L20 17 L26 8 M5 21 H7 M11 10 H13 M19 17 H21 M25 8 H27' },
] as const

function cursorImages() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 32
  const context = canvas.getContext('2d')
  if (!context) return []
  return presets.map(preset => {
    context.clearRect(0, 0, 32, 32)
    context.lineJoin = 'round'
    context.lineCap = 'round'
    const path = new Path2D(preset.path)
    context.strokeStyle = '#071009'
    context.fillStyle = '#67f163'
    context.lineWidth = 4
    context.stroke(path)
    if ('fill' in preset) context.fill(path)
    else {
      context.strokeStyle = '#67f163'
      context.lineWidth = 1.8
      context.stroke(path)
    }
    return canvas.toDataURL()
  })
}

export function CursorPicker({ enabled }: { enabled: boolean }) {
  const id = useId()
  const tabs = useRef<HTMLButtonElement[]>([])
  const [active, setActive] = useState(0)
  const [images, setImages] = useState<string[]>([])
  const [hasPointer, setHasPointer] = useState(false)
  const [allowsMotion, setAllowsMotion] = useState(false)
  const preset = presets[active]

  useEffect(() => {
    const media = window.matchMedia('(any-pointer: fine)')
    const motion = window.matchMedia('(prefers-reduced-motion: no-preference)')
    const update = () => {
      setHasPointer(media.matches)
      setAllowsMotion(motion.matches)
    }
    update()
    media.addEventListener('change', update)
    motion.addEventListener('change', update)
    try {
      const saved = window.localStorage.getItem('prvlg-cursor')
      const index = presets.findIndex(option => option.name === saved)
      if (index >= 0) setActive(index)
    } catch {}
    setImages(cursorImages())
    return () => {
      media.removeEventListener('change', update)
      motion.removeEventListener('change', update)
    }
  }, [])

  function choose(index: number) {
    setActive(index)
    try {
      window.localStorage.setItem('prvlg-cursor', presets[index].name)
    } catch {}
  }

  function navigate(event: KeyboardEvent<HTMLDivElement>) {
    const step = event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1
      : event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : 0
    if (!step && event.key !== 'Home' && event.key !== 'End') return
    event.preventDefault()
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? presets.length - 1
      : (active + step + presets.length) % presets.length
    choose(next)
    tabs.current[next]?.focus()
  }

  if (!hasPointer) return null

  return <>
    {allowsMotion && (preset.name === 'Splash' ? <Splash /> : <AnimatedCursor motion={preset.name.toLowerCase() as CursorMotion} />)}
    {enabled && createPortal(<div className={styles.control}>
      <button type="button" className={styles.trigger} popoverTarget={id} aria-label="Choose cursor style" title="Choose cursor style">
        <MousePointer2 size={18} aria-hidden="true" />
        <span>Cursor</span>
      </button>
      <div id={id} popover="auto" className={styles.panel}>
        <h2 id={`${id}-title`}>Cursor style</h2>
        <div role="tablist" aria-labelledby={`${id}-title`} className={styles.tabs} onKeyDown={navigate}>
          {presets.map((option, index) => <button
            ref={node => { if (node) tabs.current[index] = node }}
            id={`${id}-tab-${index}`}
            key={option.name}
            type="button"
            role="tab"
            aria-selected={active === index}
            aria-controls={`${id}-preview`}
            tabIndex={active === index ? 0 : -1}
            onClick={() => choose(index)}
          >
            {images[index] && <img src={images[index]} alt="" width={25} height={25} />}
            {option.name}
          </button>)}
        </div>
        <div role="tabpanel" id={`${id}-preview`} aria-labelledby={`${id}-tab-${active}`} className={styles.preview}>
          {allowsMotion ? 'Move or click to preview' : 'Cursor motion follows your system settings'}
        </div>
      </div>
    </div>, document.body)}
  </>
}
