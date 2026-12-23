'use client'

import { memo, useEffect, useState } from 'react'
import { ArrowRight } from 'lucide-react'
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

export type JourneySplashDetails = {
  origin?: string
  destination?: string
  seed: number
}

export const JourneySplash = memo(function JourneySplash({ origin, destination, seed }: JourneySplashDetails) {
  const emblem = buildSacredEmblem(seed)
  const radius = Math.max(...emblem.strokes.flatMap(stroke => stroke.points.map(point => Math.hypot(point.x, point.y)))) + .12

  return <div className={styles.splash}>
    <div className={styles.emblemSpin}>
      <svg viewBox={[-radius, -radius, radius * 2, radius * 2].join(' ')} className={styles.emblem}>
        <g transform="scale(1,-1)" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
          {emblem.strokes.map((stroke, index) => <polyline key={index}
            points={stroke.points.map(point => `${point.x},${point.y}`).join(' ')}
            strokeWidth={stroke.thickness * 1.7}
          />)}
        </g>
      </svg>
    </div>
    {origin && destination && <div className={styles.route}>
      <span>{origin}</span><ArrowRight aria-hidden="true" /><span>{destination}</span>
    </div>}
  </div>
})
