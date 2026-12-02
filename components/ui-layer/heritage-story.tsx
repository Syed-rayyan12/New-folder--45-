'use client'

import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { ArrowDown, ArrowLeft, Box, X } from 'lucide-react'
import { DEFAULT_MOCKUPS, type MockupAsset } from '@/lib/mockups'
import ShapeBlur from '@/components/ui/react-bits/ShapeBlur'
import { NeonSplashCursor } from './neon-splash-cursor'
import { GarmentPoster, GarmentPreview } from './garment-preview'
import styles from './heritage-story.module.css'

const hoodie = DEFAULT_MOCKUPS.find(asset => asset.id === 'original-hoodie')!

type Preview = { asset: MockupAsset; view: 'front' | 'back' }

function moveGeometry(event: PointerEvent<HTMLDivElement>) {
  if (event.pointerType !== 'mouse') return
  const frame = event.currentTarget
  const bounds = frame.getBoundingClientRect()
  if (!bounds.width || !bounds.height) return
  const x = (event.clientX - bounds.left) / bounds.width - .5
  const y = (event.clientY - bounds.top) / bounds.height - .5
  frame.style.setProperty('--story-x', `${x * 34}px`)
  frame.style.setProperty('--story-y', `${y * 28}px`)
  frame.style.setProperty('--story-turn', `${x * 12}deg`)
}

function StoryGarment({ asset, view = 'front', large = false, onOpen }: {
  asset: MockupAsset; view?: Preview['view']; large?: boolean;
  onOpen: (preview: Preview, trigger: HTMLButtonElement) => void
}) {
  return <div className={large ? styles.preview : styles.heroImage} onPointerMove={moveGeometry} onPointerLeave={event => {
    for (const property of ['--story-x', '--story-y', '--story-turn']) event.currentTarget.style.removeProperty(property)
  }}>
    <div className={styles.geometry} aria-hidden="true"><span /><span /><span /></div>
    <div className={styles.modelFrame}>
      <GarmentPoster asset={asset} view={view} lazy={large || view === 'back'} />
    </div>
    <button type="button" className={styles.openModel} aria-label={`View ${asset.name} in 3D, ${view} view`}
      onClick={event => onOpen({ asset, view }, event.currentTarget)}><Box size={15} aria-hidden="true" /> View in 3D</button>
  </div>
}

function StoryModelDialog({ preview, color, seed, onClose }: {
  preview: Preview; color: string; seed: number; onClose: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [view, setView] = useState({ side: preview.view, revision: 0 })
  const [spinning, setSpinning] = useState(false)
  useEffect(() => { if (!dialog.current?.open) dialog.current?.showModal() }, [])
  const showSide = (side: Preview['view']) => {
    setSpinning(false)
    setView(current => ({ side, revision: current.revision + 1 }))
  }

  return <dialog ref={dialog} className={styles.modelDialog} aria-labelledby="story-model-title" onClose={onClose}>
    <header>
      <h2 id="story-model-title">{preview.asset.name}</h2>
      <button type="button" className={styles.closeModel} aria-label="Close 3D preview" autoFocus onClick={() => dialog.current?.close()}><X size={19} aria-hidden="true" /></button>
    </header>
    <div className={styles.dialogStage}>
      <GarmentPreview asset={preview.asset} color={color} seed={seed} replay={0} fixedView={view.side} viewReset={view.revision} autoRotate={spinning} />
    </div>
    <footer>
      <div className={styles.modelControls} role="group" aria-label="3D model controls">
        <button type="button" onClick={() => showSide('front')}>Front</button>
        <button type="button" onClick={() => showSide('back')}>Back</button>
        <button type="button" aria-pressed={spinning} onClick={() => setSpinning(value => !value)}>Spin</button>
      </div>
      <p>Drag to rotate. Scroll or pinch to zoom. Double-click to reset.</p>
    </footer>
  </dialog>
}

export function HeritageStory({ asset, color, seed, onBack }: {
  asset: MockupAsset
  color: string
  seed: number
  onBack: () => void
}) {
  const heading = useRef<HTMLHeadingElement>(null)
  const modelTrigger = useRef<HTMLButtonElement>(null)
  const [preview, setPreview] = useState<Preview | null>(null)
  useEffect(() => { heading.current?.focus({ preventScroll: true }) }, [])
  const openModel = (next: Preview, trigger: HTMLButtonElement) => {
    modelTrigger.current = trigger
    setPreview(next)
  }

  return (
    <section className={styles.screen} aria-labelledby="heritage-story-title">
      <NeonSplashCursor />
      <div className={styles.backgroundGeometry} aria-hidden="true">
        <ShapeBlur className={styles.polygon} shape="polygon" sides={6} echoes={3} rotation={30} color="#67F163" idle={false} />
        <ShapeBlur className={styles.rings} shape="circle" echoes={3} color="#67F163" idle={false} />
      </div>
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
          <StoryGarment asset={hoodie} onOpen={openModel} />
        </header>

        <section id="heritage-what-we-carry" className={styles.chapter} aria-labelledby="heritage-carry-title">
          <h2 id="heritage-carry-title">What We Carry</h2>
          <p>Where we come from is part of who we are. So are the journeys we undertake, the connections we make and the legacy we choose to leave behind. There is room to take pride in our own heritage and celebrate the traditions of others.</p>
          <p>Through sacred geometry, numerology and purposeful design, we give clothing a deeper meaning. Every symbol carries significance and every collection tells a story. PRVLG HERITAGE is for everyone who takes pride in their roots, whatever their nationality, ethnicity or cultural background.</p>
          <p className={styles.callout}>Wear your identity. Wear your pride. Wear the legacy.</p>
        </section>

        {asset.id !== hoodie.id && <figure className={styles.figure}>
          <StoryGarment asset={asset} large onOpen={openModel} />
        </figure>}

        <section className={`${styles.chapter} ${styles.tribe}`} aria-labelledby="heritage-tribe-title">
          <StoryGarment asset={hoodie} view="back" onOpen={openModel} />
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
      {preview && <StoryModelDialog preview={preview} color={color} seed={seed} onClose={() => {
        setPreview(null)
        modelTrigger.current?.focus({ preventScroll: true })
      }} />}
    </section>
  )
}
