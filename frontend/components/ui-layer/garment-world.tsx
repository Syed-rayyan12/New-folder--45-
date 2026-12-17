'use client'

import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, Check, ShoppingBag } from 'lucide-react'
import { DEFAULT_MOCKUPS, GARMENT_COLORS } from '@/lib/mockups'
import { useJourney } from '@/lib/store'
import { formatPrice, track, useCommerce } from '@/lib/commerce-store'
import {
  ADULT_SIZES, AUDIENCES, CHILD_SIZES, FITS, GARMENT_TYPES, PERSONALISED_GARMENTS,
  personalisationColorName, personalisationSchema, type Personalisation,
} from '@/lib/personalisation'
import { currentVisitId } from '@/lib/visitor-api'
import { useFinalEmblem } from './use-final-emblem'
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

function BackDesignTabs() {
  const design = useJourney(state => state.backDesign)
  const setDesign = useJourney(state => state.setBackDesign)
  return <div className="mockup-back-design"><span>Back design</span><div role="group" aria-label="Back print design">
    <button type="button" aria-pressed={design === 'prvlg'} onClick={() => setDesign('prvlg')}>PRVLG</button>
    <button type="button" aria-pressed={design === 'monogram'} onClick={() => setDesign('monogram')}>Monogram</button>
  </div></div>
}

export function GarmentWorld({ transitioning, onBackToCollection, transition }: {
  transitioning: boolean
  onBackToCollection: () => void
  transition: (change: () => void) => void
}) {
  const { origin, destination, journeyId, emblemSeed, backDesign, backDesignColor, brandMonogramColor, monogramColor,
    setBackDesignColor, setBrandMonogramColor, setMonogramColor, setMockup } = useJourney()
  const visitId = currentVisitId()
  const assignment = useFinalEmblem(journeyId,visitId)
  const shoulderSeed = assignment?.seed ? -assignment.seed : emblemSeed
  const [step, setStep] = useState(0)
  const [draft, setDraft] = useState<Partial<Personalisation>>({})
  const [colorTarget, setColorTarget] = useState<keyof typeof TARGETS>('emblem')
  const [notice, setNotice] = useState('')
  const [storyOpen, setStoryOpen] = useState(false)
  const heading = useRef<HTMLHeadingElement>(null)
  const storyTrigger = useRef<HTMLButtonElement>(null)
  const returningFromStory = useRef(false)
  const garment = draft.garment ? PERSONALISED_GARMENTS[draft.garment] : null
  const catalog = useCommerce(state => state.catalog)
  const options = catalog.filter(p => p.collection === 'CUSTOM' && p.garment === draft.garment)
  const [variant, selectVariant] = useState('')
  const selected = options.find(p => p.id === variant) ?? options[0]
  const currentColor = { emblem: monogramColor, logo: backDesignColor, monogram: brandMonogramColor }[colorTarget]
  const setInk = { emblem: setMonogramColor, logo: setBackDesignColor, monogram: setBrandMonogramColor }[colorTarget]

  useEffect(() => {
    if (storyOpen || transitioning) return
    const target = returningFromStory.current ? storyTrigger.current : heading.current
    returningFromStory.current = false
    target?.focus({ preventScroll: true })
  }, [storyOpen, transitioning, step])

  const configuration = personalisationSchema.safeParse({
    ...draft, journeyId, visitId,
    emblemSeed, emblemColor: monogramColor, backDesign, logoColor: backDesignColor, monogramColor: brandMonogramColor,
  })
  const editing = step === 5 && configuration.success && garment?.asset != null
  useEffect(() => {
    if (editing && selected) track(selected.id,'Viewed')
  }, [editing,selected?.id])
  const canContinue = [draft.audience, draft.garment, draft.style && draft.fit, draft.size, draft.color][step]

  const continueToNextStep = () => {
    if (step === 4) {
      if (!garment?.asset || !configuration.success) return
      setMockup(garment.asset.id)
    }
    setNotice('')
    setStep(step + 1)
  }

  const startAnother = () => {
    const { backDesign, backDesignColor, brandMonogramColor, monogramColor } = useJourney.getInitialState()
    useJourney.setState({ backDesign, backDesignColor, brandMonogramColor, monogramColor })
    setDraft({})
    setStep(0)
    setColorTarget('emblem')
    setNotice('')
    heading.current?.focus()
  }

  const addToBasket = () => {
    if (!configuration.success) return
    const basket = useCommerce.getState()
    if (!selected || !selected.stock) return
    if (!basket.addPersonalised(configuration.data, selected.id)) {
      setNotice('This configuration has reached the basket quantity limit.')
      return
    }
    setNotice('Added to basket.')
    basket.setDrawerOpen(true)
  }

  if (!origin || !destination) return null
  if (storyOpen) return <HeritageStory asset={garment?.asset ?? DEFAULT_MOCKUPS[1]} seed={shoulderSeed} onBackToCollection={onBackToCollection} onBack={() => transition(() => {
    returningFromStory.current = true
    setStoryOpen(false)
  })} />

  return <section className="mockup-studio personalisation-studio" aria-label="Personalisation studio">
    <CollectionCart onPersonaliseAnother={startAnother} />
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
        {step === 0 && <Options label="Clothing" options={AUDIENCES} value={draft.audience} onChange={audience => setDraft(previous => ({
          ...previous, audience, size: audience === previous.audience ? previous.size : undefined,
        }))} />}
        {step === 1 && <Options label="Garment type" options={GARMENT_TYPES} unavailable={['Bottoms']} value={draft.garment} onChange={garmentType => {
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
          <GarmentPreview key={garment.asset.id} asset={garment.asset} color={configuration.data.color} seed={shoulderSeed} replay={0} />
        </div>
        <div className="personalisation-controls">
          <div className="personalisation-product-summary">
            <h1 className="personalisation-editor-heading" ref={heading} tabIndex={-1}>{STEPS[step]}</h1>
            <h2>{selected?.name ?? garment.name}</h2>
            <p role="status">{assignment?.error ? 'Could not refresh the shoulder design. Retrying...' :
              assignment?.seed ? 'Right shoulder - Final emblem #'+assignment.seed : 'Right shoulder - Preview pending final selection'}</p>
            {options.length > 1 && <select aria-label="Custom product" value={selected?.id} onChange={e=>selectVariant(e.target.value)}>
              {options.map(p=><option key={p.id} value={p.id}>{p.name} · {p.sku}</option>)}
            </select>}
            {selected && <p>{selected.description}</p>}
            <p>{draft.audience} · {draft.style} · {draft.fit} fit · {draft.size} · {personalisationColorName(configuration.data.color)}</p>
          </div>
          <BackDesignTabs />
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
            <strong>{selected?.stock ? formatPrice(selected.priceCents) : 'Unavailable'}</strong>
            <button type="button" disabled={!selected?.stock} className="personalisation-basket-action" aria-label="Add to basket" onClick={addToBasket}>
              <ShoppingBag size={22} strokeWidth={1.65} aria-hidden="true" />
              <span aria-hidden="true">Add to basket</span>
            </button>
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

