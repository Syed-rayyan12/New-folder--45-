'use client'

import dynamic from 'next/dynamic'
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { createPortal } from 'react-dom'
import { MousePointer2 } from 'lucide-react'
import styles from './cursor-picker.module.css'

const Splash = dynamic(() => import('./neon-splash-cursor').then(module => module.NeonSplashCursor), { ssr: false })

const presets = [
  { name: 'Arrow', path: 'M6 4 L24 18 L16 19 L13 28 L6 4 Z', fill: true, hotspot: [6, 4] },
  { name: 'Dot', path: 'M21 16 A5 5 0 1 1 11 16 A5 5 0 1 1 21 16 Z', fill: true },
  { name: 'Ring', path: 'M24 16 A8 8 0 1 1 8 16 A8 8 0 1 1 24 16 Z' },
  { name: 'Crosshair', path: 'M16 5 V12 M16 20 V27 M5 16 H12 M20 16 H27 M16 16 H16.1' },
  { name: 'Diamond', path: 'M16 5 L27 16 L16 27 L5 16 Z M16 12 V20 M12 16 H20' },
  { name: 'Spark', path: 'M16 3 L19 12 L28 16 L19 19 L16 29 L13 19 L4 16 L13 12 Z', fill: true },
  { name: 'Comet', path: 'M20 7 A6 6 0 1 0 25 11 M25 11 L12 26 M21 9 L7 20 M15 9 L5 15', hotspot: [20, 13] },
  { name: 'Target', path: 'M6 12 V6 H12 M20 6 H26 V12 M26 20 V26 H20 M12 26 H6 V20 M16 13 V19 M13 16 H19' },
  { name: 'Hand', path: 'M11 19 V6 C11 3 15 3 15 6 V15 C15 12 18 12 18 15 C18 13 21 13 21 16 C22 14 25 15 25 18 V22 C25 27 22 29 18 29 H16 C12 29 11 26 8 22 L6 19 C4 16 8 15 11 19 Z', fill: true, hotspot: [13, 4] },
  { name: 'Splash', path: 'M17 6 C20 11 25 14 25 20 C25 25 21 28 16 28 C11 28 8 24 8 20 C8 16 13 11 17 6 Z M6 8 H6.1 M26 7 H26.1' },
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
  const preset = presets[active]

  useEffect(() => {
    const media = window.matchMedia('(any-pointer: fine)')
    const update = () => setHasPointer(media.matches)
    update()
    media.addEventListener('change', update)
    try {
      const saved = window.localStorage.getItem('prvlg-cursor')
      const index = presets.findIndex(option => option.name === saved)
      if (index >= 0) setActive(index)
    } catch {}
    setImages(cursorImages())
    return () => media.removeEventListener('change', update)
  }, [])

  useEffect(() => {
    if (!hasPointer || !images[active] || preset.name === 'Splash') return
    const body = document.body
    const hotspot = 'hotspot' in preset ? preset.hotspot : [16, 16]
    body.style.setProperty('--prvlg-cursor', `url("${images[active]}") ${hotspot.join(' ')}, auto`)
    body.setAttribute('data-prvlg-cursor', '')
    return () => {
      body.removeAttribute('data-prvlg-cursor')
      body.style.removeProperty('--prvlg-cursor')
    }
  }, [active, hasPointer, images, preset])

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
    {preset.name === 'Splash' && <Splash />}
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
          Move the pointer here to preview
        </div>
      </div>
    </div>, document.body)}
  </>
}
