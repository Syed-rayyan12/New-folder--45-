'use client'

import { useEffect, useRef, useState } from 'react'
import { ArrowRight, LockKeyhole, X } from 'lucide-react'
import { useJourney } from '@/lib/store'
import { DEFAULT_MOCKUPS } from '@/lib/mockups'
import { RAIL_DEMO_ITEMS } from '@/components/ui/demo'
import { GlobeReturn } from './globe-return'
import styles from './collection-stage.module.css'

const categories = {
  All: ['bone-tee', 'hoodie-heather', 'sweat-lilac', 'cardigan-olive', 'oxford-sky'],
  Gents: ['oxford-sky', 'hoodie-heather'],
  Ladies: ['sweat-lilac', 'cardigan-olive'],
} as const

type Category = keyof typeof categories

export function ClothingRailStage() {
  const setStage = useJourney(state => state.setStage)
  const dialog = useRef<HTMLDialogElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const [category, setCategory] = useState<Category>('All')
  const [selected, setSelected] = useState<string>(categories.All[0])
  const [back, setBack] = useState(false)
  const product = RAIL_DEMO_ITEMS.find(item => item.id === selected)!
  const products = categories[category].map(id => RAIL_DEMO_ITEMS.find(item => item.id === id)!)
  const cover = DEFAULT_MOCKUPS[0]

  useEffect(() => {
    trigger.current?.focus({ preventScroll: true })
  }, [])

  const select = (id: string) => {
    setSelected(id)
    setBack(false)
  }

  return (
    <section className="clothing-rail-screen" aria-labelledby="collection-title">
      <GlobeReturn />
      <div className={styles.page}>
        <header>
          <p>Your emblem is ready</p>
          <h1 id="collection-title">The collections</h1>
        </header>
        <div className={styles.collections}>
          <div className={styles.locked}>
            <LockKeyhole size={20} aria-hidden="true" />
            <h2>Essentials</h2>
            <p>Locked</p>
          </div>
          <button ref={trigger} type="button" className={styles.featured} aria-haspopup="dialog" onClick={() => dialog.current?.showModal()}>
            <img src={cover.src} alt="" />
            <span>The Origin Collection <ArrowRight size={19} aria-hidden="true" /></span>
          </button>
          <div className={styles.locked}>
            <LockKeyhole size={20} aria-hidden="true" />
            <h2>Archive</h2>
            <p>Locked</p>
          </div>
        </div>
        <button type="button" className={styles.continue} onClick={() => setStage('world')}>Continue to your mockup <ArrowRight size={16} aria-hidden="true" /></button>
      </div>
      <dialog ref={dialog} className={styles.dialog} aria-labelledby="origin-collection-title">
        <div className={styles.dialogHeader}>
          <h2 id="origin-collection-title">The Origin Collection</h2>
          <button type="button" aria-label="Close collection" onClick={() => dialog.current?.close()}><X size={22} /></button>
        </div>
        <div className={styles.controls} role="group" aria-label="Product category">
          {(Object.keys(categories) as Category[]).map(value => (
            <button key={value} type="button" aria-pressed={category === value} onClick={() => {
              if (category === value) return
              setCategory(value)
              select(categories[value][0])
            }}>{value}</button>
          ))}
        </div>
        <div className={styles.product}>
          <div className={styles.image}>
            <img src={back ? product.backImage : product.image} alt={`${product.name}, ${back ? 'back' : 'front'} view`} />
          </div>
          <div>
            <h3 aria-live="polite">{product.name}</h3>
            <p>{product.description}</p>
            {product.backImage && <button className={styles.flip} type="button" onClick={() => setBack(value => !value)}>Show {back ? 'front' : 'back'}</button>}
          </div>
        </div>
        <div className={styles.controls} role="group" aria-label={`${category} products`}>
          {products.map(item => <button key={item.id} type="button" aria-pressed={item.id === selected} onClick={() => select(item.id)}>{item.name}</button>)}
        </div>
      </dialog>
    </section>
  )
}
