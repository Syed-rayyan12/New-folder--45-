'use client'

import { useEffect, useRef, type PointerEvent } from 'react'
import { ArrowDown, ArrowLeft } from 'lucide-react'
import { DEFAULT_MOCKUPS, type MockupAsset } from '@/lib/mockups'
import { NeonSplashCursor } from './neon-splash-cursor'
import { GarmentPoster } from './garment-preview'
import styles from './heritage-story.module.css'

const hoodie = DEFAULT_MOCKUPS.find(asset => asset.id === 'original-hoodie')!

function tiltGarment(event: PointerEvent<HTMLDivElement>) {
  if (event.pointerType !== 'mouse') return
  const frame = event.currentTarget
  const bounds = frame.getBoundingClientRect()
  if (!bounds.width || !bounds.height) return
  const x = (event.clientX - bounds.left) / bounds.width - .5
  const y = (event.clientY - bounds.top) / bounds.height - .5
  frame.style.setProperty('--garment-rotate-x', `${y * -32}deg`)
  frame.style.setProperty('--garment-rotate-y', `${x * 36}deg`)
}

function StoryGarment({ asset, view = 'front', large = false }: {
  asset: MockupAsset
  view?: 'front' | 'back'
  large?: boolean
}) {
  return <div className={large ? styles.preview : styles.heroImage} onPointerMove={tiltGarment} onPointerLeave={event => {
    event.currentTarget.style.removeProperty('--garment-rotate-x')
    event.currentTarget.style.removeProperty('--garment-rotate-y')
  }}>
    <div className={styles.garmentImage}>
      <GarmentPoster asset={asset} view={view} lazy={large || view === 'back'} />
    </div>
  </div>
}

export function HeritageStory({ asset, onBack }: {
  asset: MockupAsset
  onBack: () => void
}) {
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => { heading.current?.focus({ preventScroll: true }) }, [])

  return (
    <section className={styles.screen} aria-labelledby="heritage-story-title">
      <NeonSplashCursor />
      <nav className={styles.nav} aria-label="Story navigation">
        <button type="button" onClick={onBack}><ArrowLeft size={16} aria-hidden="true" /> Back to your mockup</button>
        <span>PRVLG HERITAGE</span>
      </nav>

      <article className={styles.story}>
        <header className={styles.hero}>
          <div>
            <p className={styles.label}>Who we are</p>
            <h1 id="heritage-story-title" ref={heading} tabIndex={-1}>Many Cultures.<br />Many Journeys.<br />One Humanity.</h1>
            <p className={styles.intro}>PRVLG HERITAGE is a UK-based premium streetwear brand born where countless cultures, traditions and histories coexist. That diversity inspires us to take pride in our roots and recognise what connects us.</p>
            <a href="#heritage-what-we-carry">Explore the story <ArrowDown size={16} aria-hidden="true" /></a>
          </div>
          <StoryGarment asset={hoodie} />
        </header>

        <section id="heritage-what-we-carry" className={styles.chapter} aria-labelledby="heritage-carry-title">
          <h2 id="heritage-carry-title">What We Carry</h2>
          <p>Where we come from is part of who we are. So are the journeys we undertake, the connections we make and the legacy we choose to leave behind. There is room to take pride in our own heritage and celebrate the traditions of others.</p>
          <p>Through sacred geometry, numerology and purposeful design, we give clothing a deeper meaning. Every symbol carries significance and every collection tells a story. PRVLG HERITAGE is for everyone who takes pride in their roots, whatever their nationality, ethnicity or cultural background.</p>
          <p className={styles.callout}>Wear your identity. Wear your pride. Wear the legacy.</p>
        </section>

        {asset.id !== hoodie.id && <figure className={styles.figure}>
          <StoryGarment asset={asset} large />
        </figure>}

        <section className={`${styles.chapter} ${styles.tribe}`} aria-labelledby="heritage-tribe-title">
          <StoryGarment asset={hoodie} view="back" />
          <div>
            <p className={styles.label}>Find your tribe</p>
            <h2 id="heritage-tribe-title">Our Origins May Differ.<br />Our Journeys Can Align.</h2>
            <p>Across generations, people have travelled, migrated and put down new roots, forming connections across borders and cultures. When you choose your place of origin and your current location, we translate the direction of your journey into a sacred geometric emblem.</p>
            <p>Somewhere in the world, someone you have never met may carry the very same emblem. Your languages, traditions and stories may differ, yet your journeys share a direction. That is what it means to find your tribe.</p>
            <p>Your emblem honours where you began, where you are today and the people whose paths align with yours. It carries a part of your identity into the future.</p>
            <p className={styles.refrain}>Many origins. Shared directions. One humanity.</p>
          </div>
        </section>

        <footer className={styles.closing}>
          <div>
            <h2>Wear the Legacy.</h2>
            <p>Discover your emblem. Find your tribe.</p>
          </div>
          <button type="button" onClick={onBack}><ArrowLeft size={16} aria-hidden="true" /> Back to your mockup</button>
        </footer>
      </article>
    </section>
  )
}
