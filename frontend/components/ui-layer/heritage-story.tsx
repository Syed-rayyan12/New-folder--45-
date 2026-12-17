'use client'

import { useEffect, useRef, useState } from 'react'
import { ArrowDown, ArrowLeft } from 'lucide-react'
import { DEFAULT_MOCKUPS, type MockupAsset } from '@/lib/mockups'
import { GarmentPreview } from './garment-preview'
import styles from '@/styles/ui-layer/heritage-story.module.css'

const hoodie = DEFAULT_MOCKUPS.find(asset => asset.id === 'original-hoodie')!
function StoryGarment({ asset, seed, view = 'front', large = false }: {
  asset: MockupAsset
  seed: number
  view?: 'front' | 'back'
  large?: boolean
}) {
  const frame = useRef<HTMLDivElement>(null)
  const lazy = large || view === 'back'
  const [showModel, setShowModel] = useState(!lazy)
  useEffect(() => {
    const element = frame.current
    if (!lazy || !element) return
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      setShowModel(true)
      observer.disconnect()
    }, { rootMargin: '200px' })
    observer.observe(element)
    return () => observer.disconnect()
  }, [lazy])

  return <div ref={frame} className={large ? styles.preview : styles.heroImage}>
    <div className={styles.garmentImage}>
      <GarmentPreview asset={asset} seed={seed} color="#171b19" replay={0} active={false} hoverView={view} showModel={showModel} lazy={lazy} />
    </div>
  </div>
}

export function HeritageStory({ asset, seed, onBack, onBackToCollection }: {
  asset: MockupAsset
  seed: number
  onBack: () => void
  onBackToCollection: () => void
}) {
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => { heading.current?.focus({ preventScroll: true }) }, [])

  return (
    <section className={styles.screen} aria-labelledby="heritage-story-title">
      <nav className={styles.nav} aria-label="Story navigation">
        <button type="button" onClick={onBack}><ArrowLeft size={16} aria-hidden="true" /> Back to your mockup</button>
        <button type="button" onClick={onBackToCollection}><ArrowLeft size={16} aria-hidden="true" /> Back to Collection</button>
      </nav>

      <article className={styles.story}>
        <header className={`${styles.hero} ${styles.paperFolds}`}>
          <div>
            <p className={styles.label}>Who we are</p>
            <h1 id="heritage-story-title" ref={heading} tabIndex={-1}>Many Cultures.<br />Many Journeys.<br />One Humanity.</h1>
            <p className={styles.intro}>PRVLG HERITAGE is a UK-based premium streetwear brand born where countless cultures, traditions and histories coexist. That diversity inspires us to take pride in our roots and recognise what connects us.</p>
            <a href="#heritage-what-we-carry">Explore the story <ArrowDown size={16} aria-hidden="true" /></a>
          </div>
          <StoryGarment asset={hoodie} seed={seed} />
        </header>

        <section id="heritage-what-we-carry" className={styles.chapter} aria-labelledby="heritage-carry-title">
          <h2 id="heritage-carry-title">What We Carry</h2>
          <p>Where we come from is part of who we are. So are the journeys we undertake, the connections we make and the legacy we choose to leave behind. There is room to take pride in our own heritage and celebrate the traditions of others.</p>
          <p>Through sacred geometry, numerology and purposeful design, we give clothing a deeper meaning. Every symbol carries significance and every collection tells a story. PRVLG HERITAGE is for everyone who takes pride in their roots, whatever their nationality, ethnicity or cultural background.</p>
          <p className={styles.callout}>Wear your identity. Wear your pride. Wear the legacy.</p>
        </section>

        {asset.id !== hoodie.id && <figure className={styles.figure}>
          <StoryGarment asset={asset} seed={seed} large />
        </figure>}

        <section className={`${styles.chapter} ${styles.tribe} ${styles.paperFolds}`} aria-labelledby="heritage-tribe-title">
          <StoryGarment asset={hoodie} seed={seed} view="back" />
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
