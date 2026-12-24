'use client'

import { requireCustomer } from '@/components/auth/customer-menu'

import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, Check, ShoppingBag } from 'lucide-react'
import { DEFAULT_MOCKUPS, GARMENT_COLORS } from '@/lib/mockups'
import { useJourney } from '@/lib/store'
import { type CartLine, available, formatPrice, loadCatalog, useCommerce } from '@/lib/commerce-store'
import {
  ADULT_SIZES, AUDIENCES, CHILD_SIZES, FITS, GARMENT_TYPES, PERSONALISED_GARMENTS,
  personalisationColorName, personalisationSchema, type Personalisation,
} from '@/lib/personalisation'
import { currentVisitId } from '@/lib/visitor-api'
import { CollectionCart } from './collection-cart'
import { HeritageStory } from './heritage-story'
import { GarmentPreview, preloadGarmentPreview } from './garment-preview'

const INK_COLORS = [
  {name:'Neon green',value:'#63ff34'},{name:'Ice blue',value:'#38dcff'},
  {name:'Electric violet',value:'#ac65ff'},{name:'Hot pink',value:'#ff3cac'},
  {name:'Gold',value:'#ffdf45'},{name:'White',value:'#ffffff'},
  {name:'Orange',value:'#ff7834'},{name:'Red',value:'#ff3d4d'},
]
const TARGETS = { emblem: 'Emblem', logo: 'PRVLG logo', monogram: 'Monogram' } as const
const STEPS = ['Clothing', 'Garment', 'Style & fit', 'Size', 'Colour', 'Personalise']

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
  const { origin, destination, journeyId, countrySeed: journeySeed, backDesign, frontDesign, includeEmblem, backDesignColor, brandMonogramColor, monogramColor,
    setBackDesignColor, setBrandMonogramColor, setMonogramColor, setMockup } = useJourney()
  const [editing, setEditing] = useState<CartLine>()
  const saved = editing?.configuration
  const visitId = saved?.visitId ?? currentVisitId()
  const countrySeed = saved?.includeEmblem ? saved.emblemSeed : journeySeed
  const shoulderSeed = countrySeed ? -countrySeed : 0
  const [step, setStep] = useState(0)
  const [draft, setDraft] = useState<Partial<Personalisation>>({ fit: 'Regular', color: 'original', ...(previewOnly ? { audience: 'Men', garment: 'T-shirts', style: 'Crew neck' } : {}) })
  const [colorTarget, setColorTarget] = useState<keyof typeof TARGETS>('emblem')
  const [adding, setAdding] = useState(false)
  const [notice, setNotice] = useState('')
  const [storyOpen, setStoryOpen] = useState(false)
  const [view, setView] = useState<{ side: 'front' | 'back' }>({ side: 'front' })
  const heading = useRef<HTMLHeadingElement>(null)
  const stepContent = useRef<HTMLDivElement>(null)
  const storyTrigger = useRef<HTMLButtonElement>(null)
  const returningFromStory = useRef(false)
  const garment = PERSONALISED_GARMENTS[draft.garment ?? 'T-shirts']
  const catalog = useCommerce(state => state.catalog)
  const loaded = useCommerce(state => state.loaded)
  const custom = catalog.filter(p=>p.collection==='CUSTOM' && available(p)>0)
  const choices = custom.filter(p=>draft.audience && p.categories.includes(draft.audience))
  const options = choices.filter(p=>p.garment===draft.garment)
  const unavailable = previewOnly ? [] : GARMENT_TYPES.filter(type=>!choices.some(p=>p.garment===type))
  const [variant, selectVariant] = useState('')
  const selected = options.find(p => p.id === variant) ?? options[0]
  const initialized = useRef(false)
  const cartLoaded = useCommerce(state => state.cartLoaded)
  const cartItems = useCommerce(state => state.cartItems)
  function editGarment(line: CartLine) {
    const config = line.configuration
    if (!config) return
    initialized.current = true
    setEditing(line)
    selectVariant(line.productId)
    setDraft(config)
    useJourney.setState({
      includeEmblem: config.includeEmblem, backDesign: config.backDesign,
      frontDesign: config.frontDesign ?? (config.backDesign === 'monogram' ? 'prvlg' : 'monogram'),
      monogramColor: config.emblemColor, backDesignColor: config.logoColor, brandMonogramColor: config.monogramColor,
    })
    setStep(0)
    setColorTarget('emblem')
    setView({ side: 'front' })
    setNotice('')
    heading.current?.focus()
  }
  useEffect(() => {
    if (initialized.current || previewOnly) return
    const params = new URLSearchParams(window.location.search)
    const editKey = params.get('edit')
    if (editKey) {
      if (!cartLoaded) return
      const line = cartItems.find(item => item.lineKey === editKey && item.configuration)
      params.delete('edit')
      history.replaceState(history.state, '', location.pathname + '?' + params)
      if (line) {
        editGarment(line)
        return
      }
      useCommerce.setState({ drawerOpen: true, cartError: 'This garment is no longer in your cart.' })
    }
    const product = custom.find(p => p.id === params.get('custom')) ?? custom.find(p => p.garment === 'T-shirts') ?? custom[0]
    const garment = GARMENT_TYPES.find(type => type === product?.garment)
    if (!product || !garment) return
    const audience = product.categories.find(category => category === params.get('category')) ?? product.categories[0]
    if (!audience) return
    initialized.current = true
    selectVariant(product.id)
    setDraft(previous => ({ ...previous, audience, garment, style: PERSONALISED_GARMENTS[garment].styles[0] }))
  }, [catalog, previewOnly, cartItems, cartLoaded])

  function chooseAudience(audience: Personalisation['audience']) {
    const nextChoices = custom.filter(product => product.categories.includes(audience))
    const nextGarment = previewOnly || nextChoices.some(product => product.garment === draft.garment)
      ? draft.garment : GARMENT_TYPES.find(type => nextChoices.some(product => product.garment === type))
    selectVariant('')
    setDraft(previous => ({
      ...previous, audience, garment: nextGarment,
      style: nextGarment ? PERSONALISED_GARMENTS[nextGarment].styles[0] : undefined,
      size: audience === previous.audience ? previous.size : undefined,
    }))
  }

  function chooseGarment(garment: Personalisation['garment']) {
    selectVariant('')
    setDraft(previous => ({ ...previous, garment, style: PERSONALISED_GARMENTS[garment].styles[0] }))
    setView({ side: 'front' })
  }

  useEffect(() => { setMockup(garment.asset.id) }, [garment.asset.id, setMockup])

  const currentColor = { emblem: monogramColor, logo: backDesignColor, monogram: brandMonogramColor }[colorTarget]
  const setInk = { emblem: setMonogramColor, logo: setBackDesignColor, monogram: setBrandMonogramColor }[colorTarget]

  function chooseArtwork(target: keyof typeof TARGETS) {
    setColorTarget(target)
    const design = target === 'logo' ? 'prvlg' : target === 'monogram' ? 'monogram' : null
    setView({ side: design && design === backDesign ? 'back' : 'front' })
  }

  useEffect(() => {
    if (storyOpen || transitioning) return
    const target = returningFromStory.current ? storyTrigger.current : heading.current
    returningFromStory.current = false
    target?.focus({ preventScroll: true })
  }, [storyOpen, transitioning, step])

  useEffect(() => { if (stepContent.current) stepContent.current.scrollTop = 0 }, [step])

  const configuration = personalisationSchema.safeParse({
    ...draft, journeyId: includeEmblem ? saved?.journeyId ?? journeyId ?? undefined : undefined, visitId: includeEmblem ? visitId ?? undefined : undefined,
    includeEmblem, frontDesign: backDesign === 'none' ? frontDesign : backDesign === 'prvlg' ? 'monogram' : 'prvlg',
    emblemSeed: countrySeed ?? 0, emblemColor: monogramColor, backDesign, logoColor: backDesignColor, monogramColor: brandMonogramColor,
  })
  const canContinue = [draft.audience, draft.garment && (previewOnly || selected), draft.style && draft.fit, draft.size, draft.color][step]
  const startAnother = () => {
    setEditing(undefined)
    if (!journeySeed) useJourney.setState({ includeEmblem: false })
    const { backDesign, frontDesign, backDesignColor, brandMonogramColor, monogramColor } = useJourney.getInitialState()
    useJourney.setState({ backDesign, frontDesign, backDesignColor, brandMonogramColor, monogramColor })
    setDraft(previous => ({ audience: previous.audience, garment: previous.garment, style: previous.style, fit: 'Regular', color: 'original' }))
    setStep(0)
    setColorTarget('emblem')
    setView({ side: 'front' })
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
      if (!await basket.addPersonalised(configuration.data, quote.productId, editing)) throw new Error(useCommerce.getState().cartError || 'Could not add your garment.')
      setNotice(editing ? 'Basket updated.' : 'Added to basket.')
      if (editing) startAnother()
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
    {!previewOnly && <CollectionCart onEdit={editGarment} onPersonaliseAnother={startAnother} />}
    <button type="button" className="personalisation-collection-return" onClick={onBackToCollection}><ArrowLeft size={15} /> Back to Collection</button>
    <div className="personalisation-layout personalisation-layout--editor">
      <div className="personalisation-editor personalisation-live-editor">
        <div className="personalisation-live-preview">
          <div className="personalisation-preview">
            <GarmentPreview key={garment.asset.id} asset={garment.asset} color={draft.color ?? 'original'} seed={shoulderSeed} replay={0}
              showEmblem={Boolean(countrySeed)} view={view} relaxed={draft.fit === 'Relaxed'} />
          </div>
          <div className="personalisation-preview-toolbar">
            <div role="group" aria-label="Garment view">
              <button type="button" aria-pressed={view?.side !== 'back'} onClick={() => setView({ side: 'front' })}>Front view</button>
              <button type="button" aria-pressed={view?.side === 'back'} onClick={() => setView({ side: 'back' })}>Back view</button>
            </div>
            <p>{garment.name} · {personalisationColorName(draft.color ?? 'original')} · {draft.fit ?? 'Regular'} fit{draft.size ? ' · ' + draft.size : ''}</p>
          </div>
        </div>
        <div className="personalisation-controls personalisation-step-panel">
          <div className="personalisation-product-summary">
            <h1 className="personalisation-editor-heading" ref={heading} tabIndex={-1}>{editing && 'Editing - '}Step {step + 1} of {STEPS.length} · {STEPS[step]}</h1>
            <h2>{selected?.name ?? garment.name}</h2>
            {!previewOnly && !custom.length && <p role="status">{loaded ? 'Customisation options could not be loaded.' : 'Loading garment options...'}</p>}
            {selected && <p>{selected.description}</p>}
            <ol className="personalisation-step-progress" aria-label="Personalisation progress">
              {STEPS.map((label, index) => <li key={label} aria-current={index === step ? 'step' : undefined} data-complete={index < step || undefined}>
                <span>{label}</span>
              </li>)}
            </ol>
          </div>
          <div className="personalisation-step-content" ref={stepContent}>
            {step === 0 && <Options label="Clothing" options={AUDIENCES} unavailable={previewOnly ? [] : AUDIENCES.filter(a => !custom.some(p => p.categories.includes(a)))} value={draft.audience} onChange={chooseAudience} />}
            {step === 1 && <>
              <Options label="Garment type" options={GARMENT_TYPES} unavailable={unavailable} value={draft.garment} onChange={chooseGarment} />
              {options.length > 1 && <select aria-label="Custom product" value={selected?.id} onChange={event => selectVariant(event.target.value)}>
                {options.map(product => <option key={product.id} value={product.id}>{product.name} · {product.sku}</option>)}
              </select>}
            </>}
            {step === 2 && <>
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
                  <span className="personalisation-option-check" aria-hidden="true">{draft.color === swatch.value && <Check size={12} />}</span>
                </button>)}
              </div>
            </fieldset>}
            {step === 5 && <>
              <BackDesignTabs onSelect={side => setView({ side })} />
              {backDesign === 'none' && <div className="mockup-back-design front-branding-options">
                <span>{draft.garment === 'Bottoms' ? 'Choose front branding' : 'Choose front branding (left chest)'}</span>
                <div role="group" aria-label="Front branding">
                  <button type="button" aria-pressed={frontDesign === 'prvlg'} onClick={() => { useJourney.setState({ frontDesign: 'prvlg' }); setView({ side: 'front' }) }}>PRVLG logo</button>
                  <button type="button" aria-pressed={frontDesign === 'monogram'} onClick={() => { useJourney.setState({ frontDesign: 'monogram' }); setView({ side: 'front' }) }}>Monogram</button>
                </div>
              </div>}
              {(origin && destination || saved?.includeEmblem || includeEmblem) && <label className="personalisation-emblem-toggle"><input type="checkbox" checked={includeEmblem}
                onChange={event => { useJourney.setState({ includeEmblem: event.target.checked }); setView({ side: 'front' }) }} /> Include heritage emblem</label>}
              {includeEmblem && <p role="status">{countrySeed ? (draft.garment === 'Bottoms' ? 'Left leg' : 'Left arm') + ' · Heritage emblem #' + countrySeed : 'No emblem is assigned to this origin. You can continue without an emblem.'}</p>}
              <Options<keyof typeof TARGETS> label="Artwork colour" options={['emblem', 'logo', 'monogram']} names={TARGETS} value={colorTarget} onChange={chooseArtwork} />
              <div className="mockup-color-swatches" role="group" aria-label={TARGETS[colorTarget] + ' colour'}>
                {INK_COLORS.map(swatch => <button key={swatch.value} type="button" aria-label={swatch.name} title={swatch.name}
                  aria-pressed={currentColor === swatch.value} onClick={() => setInk(swatch.value)} style={{ '--swatch': swatch.value } as React.CSSProperties} />)}
              </div>
              <div className="personalisation-ink-tools">
                <label className="mockup-custom-color">Custom colour<input aria-label={`Custom ${TARGETS[colorTarget]} colour`} type="color" value={currentColor}
                  onChange={event => setInk(event.target.value)} /></label>
                {colorTarget !== 'emblem' && <button type="button" className="mockup-match-emblem" onClick={() => setInk(monogramColor)}>Match emblem colour</button>}
              </div>
            </>}
            </div>
            {step === 5 && <>
              <div className="personalisation-buy">
                {previewOnly ? <strong>Personalisation preview</strong> : <>
                  <strong>{selected && available(selected) ? formatPrice(selected.priceCents) : 'Unavailable'}</strong>
                  <button type="button" disabled={adding || !configuration.success || !available(selected) || (includeEmblem && !countrySeed)} className="personalisation-basket-action" onClick={addToBasket}><ShoppingBag size={18} aria-hidden="true" /> {adding ? 'Saving...' : editing ? 'Update basket' : 'Add to basket'}</button>
                </>}
              </div>
              {!previewOnly && !draft.size && <p>Select a size to add your garment to the basket.</p>}
              <p role="status">{notice}</p>
            </>}
            <div className="personalisation-actions">
              {editing && <button type="button" disabled={adding} onClick={() => { startAnother(); useCommerce.getState().setDrawerOpen(true) }}>Cancel edit</button>}
              {step > 0 && <button type="button" onClick={() => setStep(step - 1)}><ArrowLeft size={16} /> Back</button>}
              {step < STEPS.length - 1 && <button type="button" className="collection-primary" disabled={!canContinue} onClick={() => setStep(step + 1)}>Next <ArrowRight size={16} /></button>}
              {step === STEPS.length - 1 &&
              <button ref={storyTrigger} type="button" onPointerEnter={() => preloadGarmentPreview(DEFAULT_MOCKUPS[1])}
                onClick={() => transition(() => setStoryOpen(true))}>Read the Heritage Story <ArrowRight size={16} /></button>}
            </div>
          </div>
        </div>
      </div>
    </section>
  }
