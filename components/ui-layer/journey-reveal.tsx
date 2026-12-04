'use client'

import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { buildSacredEmblem } from '@/lib/sacred-emblem'
import styles from '@/styles/ui-layer/journey-reveal.module.css'

export function JourneyNarrative({ origin, destination, reduced, onComplete }: {
  origin: string
  destination: string
  reduced: boolean
  onComplete: () => void
}) {
  const [index, setIndex] = useState(0)
  const headings = [
    `It began in ${origin}`,
    `The story carries on in ${destination}`,
    'A mark of your journey',
  ]
  useEffect(() => {
    const interval = reduced ? 1000 : 2000
    const timers = [
      window.setTimeout(() => setIndex(1), interval),
      window.setTimeout(() => setIndex(2), interval * 2),
      window.setTimeout(onComplete, interval * 3),
    ]
    return () => timers.forEach(timer => window.clearTimeout(timer))
  }, [onComplete, reduced])

  return <div className="emblem-progress-stage emblem-complete-overlay">
    <div className="emblem-progress" role="status" aria-atomic="true">
      <h2 className={styles.message} key={index}>{headings[index]}</h2>
    </div>
  </div>
}

export function JourneyCurtain({ origin, destination, seed, onCovered, onComplete }: {
  origin: string
  destination: string
  seed: number
  onCovered: () => void
  onComplete: () => void
}) {
  const emblem = useMemo(() => buildSacredEmblem(seed), [seed])
  const radius = Math.max(...emblem.strokes.flatMap(stroke => stroke.points.map(point => Math.hypot(point.x, point.y)))) + .12
  useEffect(() => {
    const covered = window.setTimeout(onCovered, 460)
    const complete = window.setTimeout(onComplete, 1500)
    return () => {
      window.clearTimeout(covered)
      window.clearTimeout(complete)
    }
  }, [onCovered, onComplete])

  return createPortal(<div className={styles.shield} aria-hidden="true">
    <div className={styles.curtain} onAnimationEnd={onComplete}>
      <svg viewBox={[-radius, -radius, radius * 2, radius * 2].join(' ')} className={styles.emblem}>
        <g transform="scale(1,-1)" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
          {emblem.strokes.map((stroke, index) => <polyline key={index}
            points={stroke.points.map(point => `${point.x},${point.y}`).join(' ')}
            strokeWidth={stroke.thickness * 1.7}
          />)}
        </g>
      </svg>
      <div className={styles.route}><span>{origin}</span><span>→</span><span>{destination}</span></div>
    </div>
  </div>, document.body)
}
