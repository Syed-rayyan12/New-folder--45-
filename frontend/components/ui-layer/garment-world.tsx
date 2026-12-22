'use client'

import { requireCustomer } from '@/components/auth/customer-menu'

import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, Check, ShoppingBag } from 'lucide-react'
import { DEFAULT_MOCKUPS, GARMENT_COLORS } from '@/lib/mockups'
import { useJourney } from '@/lib/store'
import { available, formatPrice, loadCatalog, useCommerce } from '@/lib/commerce-store'
import {
  ADULT_SIZES, AUDIENCES, CHILD_SIZES, FITS, GARMENT_TYPES, PERSONALISED_GARMENTS,
  personalisationColorName, personalisationSchema, type Personalisation,
} from '@/lib/personalisation'
import { currentVisitId } from '@/lib/visitor-api'
import { CollectionCart } from './collection-cart'
import { HeritageStory } from './heritage-story'
import { GarmentPreview, preloadGarmentPreview } from './garment-preview'

const STEPS = ['Who are you shopping for?', 'Choose a garment', 'Choose the style and fit', 'Choose a size', 'Choose a colour', 'Personalise your garment']
const STEP_LABELS = ['Clothing', 'Garment', 'Style & fit', 'Size', 'Colour', 'Personalise']
const INK_COLORS = [
  {name:'Neon green',value:'#63ff34'},{name:'Ice blue',value:'#38dcff'},
  {name:'Electric violet',value:'#ac65ff'},{name:'Hot pink',value:'#ff3cac'},
  {name:'Gold',value:'#ffdf45'},{name:'White',value:'#ffffff'},
  {name:'Orange',value:'#ff7834'},{name:'Red',value:'#ff3d4d'},
]
const TARGETS = { emblem: 'Emblem', logo: 'PRVLG logo', monogram: 'Monogram' } as const

function Options<T extends string>({ label, options, value, onChange, names, unavailable }: {
  label: string
  options: readonly T[]
  value?: T
  onChange: (value: T) => void
  names?: Readonly<Record<T, string>>
  unavailable?: readonly T[]
}) {
  return <fieldset className="personalisation-options"><legend>{label}</legend>
    <div className="personalisation-option-grid">
      {options.map(option => {
        const disabled = unavailable?.includes(option)
        return <button key={option} type="button" disabled={disabled} aria-pressed={option === value} onClick={() => onChange(option)}>
          <span>{names?.[option] ?? option}{disabled && <small>Coming soon</small>}</span>
          {!disabled && <span className="personalisation-option-check" aria-hidden="true">{option === value && <Check size={12} strokeWidth={2.5} />}</span>}
        </button>
      })}
    </div>
  </fieldset>
}

function BackDesignTabs({ onSelect }: { onSelect: (side: 'front' | 'back') => void }) {
  const design = useJourney(state => state.backDesign)
  const setDesign = useJourney(state => state.setBackDesign)
  return <div className="mockup-back-design"><span>Back design</span><div role="group" aria-label="Back print design">
    <button type="button" aria-pressed={design === 'prvlg'} onClick={() => { setDesign('prvlg'); onSelect('back') }}>PRVLG</button>
    <button type="button" aria-pressed={design === 'monogram'} onClick={() => { setDesign('monogram'); onSelect('back') }}>Monogram</button>
    <button type="button" aria-pressed={design === 'none'} onClick={() => { setDesign('none'); onSelect('front') }}>No back design</button>
  </div></div>
}

export function GarmentWorld({ transitioning, onBackToCollection, transition, previewOnly = false }: {
  previewOnly?: boolean
  transitioning: boolean
  onBackToCollection: () => void
  transition: (change: () => void) => void
}) {
  const { origin, destination, journeyId, countrySeed, backDesign, frontDesign, includeEmblem, backDesignColor, brandMonogramColor, monogramColor,
    setBackDesignColor, setBrandMonogramColor, setMonogramColor, setMockup } = useJourney()
  const visitId = currentVisitId()
  const shoulderSeed = countrySeed ? -countrySeed : 0
  const [step, setStep] = useState(0)
  const [draft, setDraft] = useState<Partial<Personalisation>>({})
  const [colorTarget, setColorTarget] = useState<keyof typeof TARGETS>('emblem')
  const [adding, setAdding] = useState(false)
  const [notice, setNotice] = useState('')
  const [storyOpen, setStoryOpen] = useState(false)
  const [view, setView] = useState<{ side: 'front' | 'back' }>()
  const heading = useRef<HTMLHeadingElement>(null)
  const storyTrigger = useRef<HTMLButtonElement>(null)
  const returningFromStory = useRef(false)
  const garment = draft.garment ? PERSONALISED_GARMENTS[draft.garment] : null
  const catalog = useCommerce(state => state.catalog)
  const loaded = useCommerce(state => state.loaded)
  const custom = catalog.filter(p=>p.collection==='CUSTOM' && available(p)>0)
  const choices = custom.filter(p=>p.categories.includes(draft.audience))
  const options = choices.filter(p=>p.garment===draft.garment)
  const unavailable = previewOnly ? [] : GARMENT_TYPES.filter(type=>!choices.some(p=>p.garment===type))
  const [variant, selectVariant] = useState('')
  const selected = options.find(p => p.id === variant) ?? options[0]
  const initialized = useRef(false)
  useEffect(()=>{
    if (initialized.current || !catalog.length) return
    initialized.current = true
    const params = new URLSearchParams(window.location.search)
    const product = catalog.find(p=>p.collection==='CUSTOM' && p.id===params.get('custom') && available(p)>0)
    if (!product) return
    const audience = product.categories.find(c=>c===params.get('category')) ??
      (product.categories.length===1 ? product.categories[0] : undefined)
    selectVariant(product.id)
    setDraft({audience,garment: GARMENT_TYPES.find(g=>g===product.garment)})
  },[catalog])
  const currentColor = { emblem: monogramColor, logo: backDesignColor, monogram: brandMonogramColor }[colorTarget]
  const setInk = { emblem: setMonogramColor, logo: setBackDesignColor, monogram: setBrandMonogramColor }[colorTarget]

  useEffect(() => {
    if (storyOpen || transitioning) return
    const target = returningFromStory.current ? storyTrigger.current : heading.current
    returningFromStory.current = false
    target?.focus({ preventScroll: true })
  }, [storyOpen, transitioning, step])

  const configuration = personalisationSchema.safeParse({
    ...draft, journeyId: includeEmblem ? journeyId ?? undefined : undefined, visitId: includeEmblem ? visitId ?? undefined : undefined,
    includeEmblem, frontDesign: backDesign === 'none' ? frontDesign : backDesign === 'prvlg' ? 'monogram' : 'prvlg',
    emblemSeed: countrySeed ?? 0, emblemColor: monogramColor, backDesign, logoColor: backDesignColor, monogramColor: brandMonogramColor,
  })
  const editing = step === 5 && configuration.success && garment?.asset != null
  const canContinue = [previewOnly ? draft.audience : choices.length, previewOnly ? draft.garment : selected, draft.style && draft.fit, draft.size, draft.color][step]

  const continueToNextStep = () => {
    if (step === 4) {
      if (!garment?.asset || !configuration.success) return
      setMockup(garment.asset.id)
    }
    setNotice('')
    setStep(step + 1)
  }

  const startAnother = () => {
    const { backDesign, frontDesign, backDesignColor, brandMonogramColor, monogramColor } = useJourney.getInitialState()
    useJourney.setState({ backDesign, frontDesign, backDesignColor, brandMonogramColor, monogramColor })
    setDraft({})
    setStep(0)
    setColorTarget('emblem')
    setView(undefined)
    setNotice('')
    heading.current?.focus()
  }

  const addToBasket = async () => {
    if (adding || !await requireCustomer()) return
    if (!configuration.success || (includeEmblem && !countrySeed) || !selected || !available(selected)) return
    setAdding(true)
    setNotice('')
    try {
      const response = await fetch('/api/customize/quote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(configuration.data),
      })
      const quote = await response.json()
      if (!response.ok) throw new Error(quote.error || 'Could not price your garment.')
      if (quote.productId !== selected.id || quote.priceCents !== selected.priceCents) {
        await loadCatalog()
        throw new Error('The price has changed. Review your selection and try again.')
      }
      const basket = useCommerce.getState()
      if (!await basket.addPersonalised(configuration.data, quote.productId)) throw new Error(useCommerce.getState().cartError || 'Could not add your garment.')
      setNotice('Added to basket.')
      basket.setDrawerOpen(true)
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Could not add your garment.')
    } finally {
      setAdding(false)
    }
  }

  if (storyOpen) return <HeritageStory asset={garment?.asset ?? DEFAULT_MOCKUPS[1]} seed={shoulderSeed} onBackToCollection={onBackToCollection} onBack={() => transition(() => {
    returningFromStory.current = true
    setStoryOpen(false)
  })} />

  return <section className="mockup-studio personalisation-studio" aria-label="Personalisation studio">
    {!previewOnly && <CollectionCart onPersonaliseAnother={startAnother} />}
    <button type="button" className="personalisation-collection-return" onClick={onBackToCollection}><ArrowLeft size={15} /> Back to Collection</button>
    <div className={`personalisation-layout ${editing ? 'personalisation-layout--editor' : 'personalisation-layout--setup'}`}>
      <ol className="personalisation-progress" aria-label="Personalisation progress">
        {STEP_LABELS.map((label, index) => <li key={label} aria-current={index === step ? 'step' : undefined} data-complete={index < step || undefined}>
          <span className="personalisation-progress-indicator" aria-hidden="true">{index < step ? <Check size={13} /> : index + 1}</span>
          <span className="personalisation-progress-label">{label}</span>
        </li>)}
      </ol>
      {!editing && <header className="personalisation-heading">
        <span>Personalisation · Step {step + 1} of {STEPS.length}</span>
        <h1 ref={heading} tabIndex={-1}>{STEPS[step]}</h1>
      </header>}
      {!editing ? <div className="personalisation-selection" key={step}>
        {step === 0 && !previewOnly && !custom.length && <p role="status">{loaded ? 'Customisation options could not be loaded.' : 'Loading garment options...'}</p>}
        {step === 0 && <Options label="Clothing" options={AUDIENCES} unavailable={previewOnly ? [] : AUDIENCES.filter(a=>!custom.some(p=>p.categories.includes(a)))} value={draft.audience} onChange={audience => setDraft(previous => ({
          ...previous, audience, size: audience === previous.audience ? previous.size : undefined,
          garment:custom.some(p=>p.categories.includes(audience)&&p.garment===previous.garment)?previous.garment:undefined,
        }))} />}
        {step === 1 && <Options label="Garment type" options={GARMENT_TYPES} unavailable={unavailable} value={draft.garment} onChange={garmentType => {
          const asset = PERSONALISED_GARMENTS[garmentType].asset
          if (asset) preloadGarmentPreview(asset)
          setDraft(previous => ({ ...previous, garment: garmentType, style: garmentType === previous.garment ? previous.style : undefined }))
        }} />}
        {step === 2 && garment && <>
          <Options label="Style" options={garment.styles as readonly string[]} value={draft.style} onChange={style => setDraft(previous => ({ ...previous, style }))} />
          <Options label="Fit" options={FITS} value={draft.fit} onChange={fit => setDraft(previous => ({ ...previous, fit }))} />
        </>}
        {step === 3 && <Options label="Size" options={draft.audience === 'Children' ? CHILD_SIZES : ADULT_SIZES} value={draft.size} onChange={size => setDraft(previous => ({ ...previous, size }))} />}
        {step === 4 && <fieldset className="personalisation-options personalisation-colour-options"><legend>Garment colour</legend>
          <div className="personalisation-option-grid">
            {GARMENT_COLORS.map(swatch => <button type="button" key={swatch.value} aria-pressed={draft.color === swatch.value}
              onClick={() => setDraft(previous => ({ ...previous, color: swatch.value }))}>
              <i aria-hidden="true" style={{ background: swatch.value === 'original' ? '#242b28' : swatch.value }} />
              <span>{swatch.name}</span>
              <span className="personalisation-option-check" aria-hidden="true">{draft.color === swatch.value && <Check size={12} strokeWidth={2.5} />}</span>
            </button>)}
          </div>
        </fieldset>}
        <div className="personalisation-actions">
          <button type="button" onClick={step > 0 ? () => setStep(step - 1) : onBackToCollection}><ArrowLeft size={16} /> {step > 0 ? 'Back' : 'Back to Collection'}</button>
          <button type="button" className="collection-primary" disabled={!canContinue} onClick={continueToNextStep}>
            {step === 4 ? 'Start personalising' : 'Continue'} <ArrowRight size={16} />
          </button>
        </div>
      </div> : <div className="personalisation-editor">
        <div className="personalisation-preview">
          <GarmentPreview key={garment.asset.id} asset={garment.asset} color={configuration.data.color} seed={shoulderSeed} replay={0}
            view={view} relaxed={configuration.data.fit === 'Relaxed'} />
        </div>
        <div className="personalisation-controls">
          <div className="personalisation-product-summary">
            <h1 className="personalisation-editor-heading" ref={heading} tabIndex={-1}>{STEPS[step]}</h1>
            <h2>{selected?.name ?? garment.name}</h2>
            {includeEmblem && <p role="status">{countrySeed ? (draft.garment === 'Bottoms' ? 'Left leg' : 'Left arm') + ' · Heritage emblem #'+countrySeed : 'No emblem is assigned to this origin. You can continue without an emblem.'}</p>}
            {options.length > 1 && <select aria-label="Custom product" value={selected?.id} onChange={e=>selectVariant(e.target.value)}>
              {options.map(p=><option key={p.id} value={p.id}>{p.name} · {p.sku}</option>)}
            </select>}
            {selected && <p>{selected.description}</p>}
            <p>{draft.audience} · {draft.style} · {draft.fit} fit · {draft.size} · {personalisationColorName(configuration.data.color)}</p>
          </div>
          <BackDesignTabs onSelect={side => setView({ side })} />
          {backDesign === 'none' && <div className="mockup-back-design front-branding-options">
            <span>{draft.garment === 'Bottoms' ? 'Choose front branding' : 'Choose front branding (left chest)'}</span>
            <div role="group" aria-label="Front branding">
              <button type="button" aria-pressed={frontDesign === 'prvlg'} onClick={() => { useJourney.setState({ frontDesign: 'prvlg' }); setView({ side: 'front' }) }}>PRVLG logo</button>
              <button type="button" aria-pressed={frontDesign === 'monogram'} onClick={() => { useJourney.setState({ frontDesign: 'monogram' }); setView({ side: 'front' }) }}>Monogram</button>
            </div>
          </div>}
          <div role="group" aria-label="Garment view" className="mockup-back-design">
            <button type="button" onClick={() => setView({ side: 'front' })}>Front view</button>
            <button type="button" onClick={() => setView({ side: 'back' })}>Back view</button>
          </div>
          {origin && destination && <label><input type="checkbox" checked={includeEmblem}
            onChange={event => useJourney.setState({ includeEmblem: event.target.checked })} /> Include heritage emblem</label>}
          <Options<keyof typeof TARGETS> label="Artwork colour" options={['emblem', 'logo', 'monogram']} names={TARGETS} value={colorTarget} onChange={setColorTarget} />
          <div className="mockup-color-swatches" role="group" aria-label={TARGETS[colorTarget] + ' colour'}>
            {INK_COLORS.map(swatch => <button key={swatch.value} type="button" aria-label={swatch.name} title={swatch.name}
              aria-pressed={currentColor === swatch.value} onClick={() => setInk(swatch.value)} style={{ '--swatch': swatch.value } as React.CSSProperties} />)}
          </div>
          <div className="personalisation-ink-tools">
            <label className="mockup-custom-color">Custom colour<input aria-label={`Custom ${TARGETS[colorTarget]} colour`} type="color" value={currentColor}
              onChange={event => setInk(event.target.value)} /></label>
            {colorTarget !== 'emblem' && <button type="button" className="mockup-match-emblem" onClick={() => setInk(monogramColor)}>Match emblem colour</button>}
          </div>
          <div className="personalisation-buy">
            {previewOnly ? <strong>Personalisation preview</strong> : <>
              <strong>{selected && available(selected) ? formatPrice(selected.priceCents) : 'Unavailable'}</strong>
              <button type="button" disabled={adding || !available(selected) || (includeEmblem && !countrySeed)} className="personalisation-basket-action" aria-label="Add to basket" onClick={addToBasket}><ShoppingBag size={18} aria-hidden="true" /> {adding ? 'Adding...' : 'Add to basket'}</button>
            </>}
          </div>
          <p role="status">{notice}</p>
          <div className="personalisation-actions">
            <button type="button" onClick={() => { setNotice(''); setStep(4) }}><ArrowLeft size={16} /> Back to colour</button>
            <button ref={storyTrigger} type="button" onPointerEnter={() => preloadGarmentPreview(DEFAULT_MOCKUPS[1])}
              onClick={() => transition(() => setStoryOpen(true))}>Read the Heritage Story <ArrowRight size={16} /></button>
          </div>
        </div>
      </div>}
    </div>
  </section>
}

