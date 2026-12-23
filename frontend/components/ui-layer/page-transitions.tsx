'use client'

import { useCallback, useLayoutEffect, useRef, useState } from 'react'
import { useJourney } from '@/lib/store'
import { createPortal } from 'react-dom'
import { JourneySplash, type JourneySplashDetails } from './journey-reveal'
import styles from '@/styles/ui-layer/page-transitions.module.css'

const splashEasing = 'cubic-bezier(.42, 0, .58, 1)'

function CornerBloom({ journey, onCovered, onComplete }: {
  journey?: JourneySplashDetails
  onCovered: () => void
  onComplete: () => void
}) {
  const layer = useRef<HTMLDivElement>(null)
  const [splash] = useState(() => {
    const { countrySeed } = useJourney.getState()
    return journey ?? { seed: countrySeed ? -countrySeed : -1 }
  })
  const holdDuration = 950
  const callbacks = useRef({ onCovered, onComplete })
  useLayoutEffect(() => {
    callbacks.current = { onCovered, onComplete }
  }, [onCovered, onComplete])

  useLayoutEffect(() => {
    const panel = layer.current
    if (!panel) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || typeof panel.animate !== 'function') {
      callbacks.current.onCovered()
      callbacks.current.onComplete()
      return
    }
    const cover = panel.animate([
      { clipPath: 'ellipse(0% 0% at 0% 100%)' },
      { clipPath: 'ellipse(145% 160% at 0% 100%)' },
    ], { duration: 1400, easing: splashEasing, fill: 'both' })
    let reveal: Animation | undefined
    let timer: number | undefined
    let cancelled = false
    void cover.finished.then(() => {
      // The panel is fully visible without a mask during the hold.
      cover.cancel()
      callbacks.current.onCovered()
      timer = window.setTimeout(() => {
        reveal = panel.animate([
          { clipPath: 'ellipse(145% 160% at 100% 0%)' },
          { clipPath: 'ellipse(0% 0% at 100% 0%)' },
        ], { duration: 1550, easing: splashEasing, fill: 'both' })
        void reveal.finished.then(() => callbacks.current.onComplete(), () => {})
      }, holdDuration)
    }, () => {
      if (!cancelled) {
        callbacks.current.onCovered()
        callbacks.current.onComplete()
      }
    })
    return () => {
      cancelled = true
      window.clearTimeout(timer)
      cover.cancel()
      reveal?.cancel()
    }
  }, [holdDuration])

  return createPortal(<div className={styles.overlay} aria-hidden="true">
    <div ref={layer} className={styles.panel}>
      <JourneySplash {...splash} />
    </div>
  </div>, document.body)
}

export function usePageTransitions(reducedMotion: boolean, journey?: JourneySplashDetails) {
  const [pending, setPending] = useState<(() => void) | null>(null)
  const busy = useRef(false)

  const run = useCallback((change: () => void) => {
    if (busy.current) return
    if (reducedMotion || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      change()
      return
    }
    busy.current = true
    setPending(() => change)
  }, [reducedMotion])
  const overlay = pending && <CornerBloom journey={journey} onCovered={pending} onComplete={() => {
    busy.current = false
    setPending(null)
  }} />
  return { run, transitioning: pending !== null, overlay }
}
