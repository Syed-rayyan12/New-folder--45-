'use client'

import dynamic from 'next/dynamic'
import { useEffect, useRef } from 'react'
import { ArrowDown, ArrowLeft, ArrowUpRight } from 'lucide-react'
import type { MockupAsset } from '@/lib/mockups'
import styles from './heritage-story.module.css'

const StoryMockup = dynamic(() => import('./mockup-3d-viewer'), {
  ssr: false,
  loading: () => <span role="status">Preparing your mockup…</span>,
})

export function HeritageStory({ asset, color, seed, onBack }: {
  asset: MockupAsset
  color: string
  seed: number
  onBack: () => void
}) {
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => { heading.current?.focus({ preventScroll: true }) }, [])

  return (
    <section className={styles.screen} aria-labelledby="heritage-story-title">
      <nav className={styles.nav} aria-label="Story navigation">
        <button type="button" onClick={onBack}><ArrowLeft size={16} /> Back to mockup</button>
        <span>PRVLG HERITAGE</span>
      </nav>

      <article className={styles.story}>
        <header className={styles.hero}>
          <div>
            <p className={styles.label}>The Heritage Story</p>
            <h1 id="heritage-story-title" ref={heading} tabIndex={-1}>Many origins.<br /><em>One humanity.</em></h1>
          </div>
          <div className={styles.intro}>
            <p>PRVLG HERITAGE is a UK-based premium streetwear brand shaped by the cultures, traditions and histories that meet here. Our clothes celebrate where we come from and the people we meet along the way.</p>
            <a href="#heritage-emblem">Discover your emblem <ArrowDown size={16} /></a>
          </div>
        </header>

        <section id="heritage-emblem" className={styles.feature} aria-labelledby="heritage-emblem-title">
          <figure className={styles.figure}>
            <div className={styles.preview}><StoryMockup asset={asset} color={color} seed={seed} replay={0} active={false} /></div>
            <figcaption>Your personalised collection mockup</figcaption>
          </figure>
          <div className={styles.chapter}>
            <p className={styles.label}>The emblem</p>
            <h2 id="heritage-emblem-title">Your journey has a shape.</h2>
            <p>Choose where you began and where you are today. We use sacred geometry and numerology to turn the direction between those places into a mark you can wear.</p>
          </div>
        </section>

        <section className={styles.closing} aria-labelledby="heritage-tribe-title">
          <div>
            <p className={styles.label}>Find your tribe</p>
            <h2 id="heritage-tribe-title">Your direction is shared.</h2>
          </div>
          <div>
            <p>Someone you have never met may carry the same emblem. Your languages, traditions and stories may differ, yet your journeys align. The mark honours your roots and the connection you share.</p>
            <button type="button" onClick={onBack}>Return to your mockup <ArrowUpRight size={17} /></button>
          </div>
        </section>
      </article>
    </section>
  )
}
