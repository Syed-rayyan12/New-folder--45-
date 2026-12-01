'use client'

import dynamic from 'next/dynamic'
import { useEffect, useRef } from 'react'
import { ArrowDown, ArrowLeft } from 'lucide-react'
import type { MockupAsset } from '@/lib/mockups'
import styles from './heritage-story.module.css'

const StoryMockup = dynamic(() => import('./mockup-3d-viewer'), {
  ssr: false,
  loading: () => <span className="mockup-model-loading" role="status">Preparing your mockup…</span>,
})

export function HeritageStory({ asset, color, seed, onBack }: {
  asset: MockupAsset
  color: string
  seed: number
  onBack: () => void
}) {
  const heading = useRef<HTMLHeadingElement>(null)
  const screen = useRef<HTMLElement>(null)
  useEffect(() => { heading.current?.focus({ preventScroll: true }) }, [])

  useEffect(() => {
    const scroller = screen.current
    if (!scroller) return
    const cards = [...scroller.querySelectorAll<HTMLElement>('[data-story-card]')]
    const markers = [...scroller.querySelectorAll<HTMLElement>('[data-story-marker]')]
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    let frame = 0
    const paint = () => {
      frame = 0
      const height = scroller.clientHeight
      const top = scroller.getBoundingClientRect().top
      const transition = Math.min(360, height * .55)
      const upcoming = markers.map(marker => marker.getBoundingClientRect().top - top)

      cards.forEach((card, index) => {
        const inset = Math.min(24 + index * 12, height - card.offsetHeight - 20)
        const distance = upcoming[index + 1]
        const progress = motion.matches || distance === undefined
          ? 0
          : Math.max(0, Math.min(1, (inset + transition - distance) / transition))
        card.style.setProperty('--card-inset', `${inset}px`)
        card.style.setProperty('--card-progress', String(progress))
      })
    }
    const schedule = () => { if (!frame) frame = requestAnimationFrame(paint) }
    const observer = new ResizeObserver(schedule)
    observer.observe(scroller)
    cards.forEach(card => observer.observe(card))
    scroller.addEventListener('scroll', schedule, { passive: true })
    motion.addEventListener('change', schedule)
    schedule()
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      scroller.removeEventListener('scroll', schedule)
      motion.removeEventListener('change', schedule)
    }
  }, [])

  return (
    <section ref={screen} className={styles.screen} aria-labelledby="heritage-story-title">
      <div className={styles.inner}>
        <nav className={styles.nav} aria-label="Story navigation">
          <button type="button" onClick={onBack}><ArrowLeft size={16} aria-hidden="true" /> Back to your mockup</button>
          <span>PRVLG HERITAGE</span>
        </nav>

        <article className={styles.story}>
          <div data-story-marker aria-hidden="true" />
          <header className={`${styles.card} ${styles.hero}`} data-story-card>
            <div className={styles.heroTitle}>
              <p className={styles.label}>Who we are</p>
              <h1 id="heritage-story-title" ref={heading} tabIndex={-1}>Many cultures.<br />Many journeys.<br /><em>One humanity.</em></h1>
            </div>
            <div className={styles.heroIntro}>
              <p>PRVLG HERITAGE is a UK-based premium streetwear brand born where countless cultures, traditions and histories coexist. That diversity inspires us to take pride in our roots and recognise what connects us.</p>
              <a href="#heritage-what-we-carry">Explore the story <ArrowDown size={16} aria-hidden="true" /></a>
            </div>
          </header>

          <div className={styles.marker} data-story-marker aria-hidden="true" />
          <section id="heritage-what-we-carry" className={`${styles.card} ${styles.feature}`} data-story-card aria-labelledby="heritage-carry-title">
            <div className={styles.chapter}>
              <h2 id="heritage-carry-title">What we carry</h2>
              <p>Where we come from is part of who we are. So are the journeys we undertake, the connections we make and the legacy we choose to leave behind. There is room to take pride in our own heritage and celebrate the traditions of others.</p>
              <p>Through sacred geometry, numerology and purposeful design, we give clothing a deeper meaning. Every symbol carries significance and every collection tells a story. PRVLG HERITAGE is for everyone who takes pride in their roots, whatever their nationality, ethnicity or cultural background.</p>
              <p className={styles.refrain}>Wear your identity. Wear your pride. Wear the legacy.</p>
            </div>
            <figure className={styles.figure}>
              <div className={styles.preview}><StoryMockup asset={asset} color={color} seed={seed} replay={0} active={false} /></div>
              <figcaption>Your personalised collection mockup</figcaption>
            </figure>
          </section>

          <div className={styles.marker} data-story-marker aria-hidden="true" />
          <section className={`${styles.card} ${styles.tribe}`} data-story-card>
            <div>
              <p className={styles.label}>Find your tribe</p>
              <h2>Our origins may differ. Our journeys can align.</h2>
            </div>
            <div className={styles.chapter}>
              <p>Across generations, people have travelled, migrated and put down new roots, forming connections across borders and cultures. When you choose your place of origin and your current location, we translate the direction of your journey into a sacred geometric emblem.</p>
              <p>Somewhere in the world, someone you have never met may carry the very same emblem. Your languages, traditions and stories may differ, yet your journeys share a direction. That is what it means to find your tribe.</p>
              <p>Your emblem honours where you began, where you are today and the people whose paths align with yours. It carries a part of your identity into the future.</p>
              <p className={styles.refrain}>Many origins. Shared directions. One humanity.</p>
            </div>
          </section>

          <div className={styles.marker} data-story-marker aria-hidden="true" />
          <footer className={`${styles.card} ${styles.closing}`} data-story-card>
            <h2>Wear the legacy.</h2>
            <p>Discover your emblem. Find your tribe.</p>
            <button type="button" onClick={onBack}><ArrowLeft size={16} aria-hidden="true" /> Back to your mockup</button>
          </footer>
        </article>
      </div>
    </section>
  )
}
