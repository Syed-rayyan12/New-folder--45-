'use client'

import { useEffect, useRef, useState } from 'react'
import { ArrowRight } from 'lucide-react'
import { DEFAULT_MOCKUPS, GARMENT_COLORS, type MockupAsset } from '@/lib/mockups'
import { useJourney } from '@/lib/store'
import { HeritageStory } from './heritage-story'
import { MockupCarousel } from './mockup-carousel'
import { preloadGarmentPreview } from './garment-preview'
import { GlobeReturn } from './globe-return'

function preloadStoryGarment() {
  const hoodie = DEFAULT_MOCKUPS.find(asset => asset.id === 'original-hoodie')
  if (hoodie) preloadGarmentPreview(hoodie)
}

function BackDesignTabs() {
  const design=useJourney(s=>s.backDesign)
  const setDesign=useJourney(s=>s.setBackDesign)
  return <div className="mockup-back-design"><span>Back design</span><div role="tablist" aria-label="Back print design" onKeyDown={event=>{
    if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return
    event.preventDefault()
    const next=event.key==='Home'?'prvlg':event.key==='End'?'monogram':design==='prvlg'?'monogram':'prvlg'
    setDesign(next)
    event.currentTarget.querySelector<HTMLButtonElement>(`[data-design="${next}"]`)?.focus()
  }}>{(['prvlg','monogram'] as const).map(value=><button key={value} type="button" role="tab" data-design={value} aria-selected={design===value} tabIndex={design===value?0:-1} onClick={()=>setDesign(value)}>{value==='prvlg'?'PRVLG':'Monogram'}</button>)}</div></div>
}

export function GarmentWorld({ transitioning, onReturn, transition }: {
  transitioning: boolean
  onReturn: () => void
  transition: (change: () => void) => void
}) {
  const {origin,destination,emblemSeed}=useJourney()
  const assets: MockupAsset[] = DEFAULT_MOCKUPS
  const selected=useJourney(s=>s.mockupId)
  const setSelected=useJourney(s=>s.setMockup)
  const color=useJourney(s=>s.mockupColor)
  const setColor=useJourney(s=>s.setMockupColor)
  const monogramColor=useJourney(s=>s.monogramColor)
  const setMonogramColor=useJourney(s=>s.setMonogramColor)
  const backDesign=useJourney(s=>s.backDesign)
  const backDesignColor=useJourney(s=>s.backDesignColor)
  const setBackDesignColor=useJourney(s=>s.setBackDesignColor)
  const brandMonogramColor=useJourney(s=>s.brandMonogramColor)
  const setBrandMonogramColor=useJourney(s=>s.setBrandMonogramColor)
  const [colorTarget,setColorTarget]=useState<'garment'|'emblem'|'logo'|'monogram'>('garment')
  const editingMonogram=colorTarget==='emblem'
  const editingDesign=colorTarget==='logo'||colorTarget==='monogram'
  const colorLabel={garment:'Garment',emblem:'Emblem',logo:'PRVLG logo',monogram:'Monogram'}[colorTarget]
  const selectedColor={garment:color,emblem:monogramColor,logo:backDesignColor,monogram:brandMonogramColor}[colorTarget]
  const updateColor={garment:setColor,emblem:setMonogramColor,logo:setBackDesignColor,monogram:setBrandMonogramColor}[colorTarget]
  const palette=colorTarget!=='garment'?[
    {name:'Neon green',value:'#63ff34'},{name:'Ice blue',value:'#38dcff'},
    {name:'Electric violet',value:'#ac65ff'},{name:'Hot pink',value:'#ff3cac'},
    {name:'Gold',value:'#ffcd45'},{name:'White',value:'#ffffff'},
    {name:'Orange',value:'#ff7834'},{name:'Red',value:'#ff3d4d'},
  ]:GARMENT_COLORS
  const [storyOpen,setStoryOpen]=useState(false)
  const heading=useRef<HTMLHeadingElement>(null)
  const storyTrigger=useRef<HTMLButtonElement>(null)
  const returningFromStory=useRef(false)
  useEffect(()=>{
    if (storyOpen || transitioning) return
    const target = returningFromStory.current ? storyTrigger.current : heading.current
    target?.focus({preventScroll:true})
  },[storyOpen,transitioning])
  const asset=assets.find(item=>item.id===selected)||assets[0]
  if(!origin||!destination)return null
  if(storyOpen)return <HeritageStory asset={asset} seed={emblemSeed} onBack={()=>transition(()=>{
    returningFromStory.current=true
    setStoryOpen(false)
  })}/>
  const choose=(item:MockupAsset)=>setSelected(item.id)
  const carousel=<MockupCarousel assets={assets} asset={asset} color={color} seed={emblemSeed} onChoose={choose}/>
  return <section className="mockup-studio" aria-label="Your garment mockup studio">
    <header className="mockup-studio-heading"><span>YOUR MOCKUP STUDIO</span><h1 ref={heading} tabIndex={-1}>{asset.name}</h1></header>
    <aside className="mockup-color-panel"><BackDesignTabs/><h2>Choose your color.</h2>
      <p className="mockup-placement-caption">Left chest: {backDesign==='prvlg'?'Monogram':'PRVLG HERITAGE'} ? Left sleeve: your emblem</p>
      <div className="mockup-color-target" role="group" aria-label="Customize color">{(['garment','emblem','logo','monogram'] as const).map(target=><button key={target} type="button" aria-pressed={colorTarget===target} onClick={()=>setColorTarget(target)}>{{garment:'Garment',emblem:'Emblem',logo:'PRVLG logo',monogram:'Monogram'}[target]}</button>)}</div>
      <div className="mockup-color-swatches" role="group" aria-label={`${colorLabel} color`}>{palette.map(swatch=><button type="button" key={swatch.value} aria-label={swatch.name} title={swatch.name} aria-pressed={selectedColor===swatch.value} onClick={()=>updateColor(swatch.value)} style={{'--swatch':swatch.value==='original'?'linear-gradient(135deg,#34cc92,#202b24)':swatch.value} as React.CSSProperties}/>)}</div><label className="mockup-custom-color">Custom color<input aria-label={`Custom ${colorLabel.toLowerCase()} color`} type="color" value={selectedColor==='original'?'#67f163':selectedColor} onChange={event=>updateColor(event.target.value)}/><span>{selectedColor==='original'?'ORIGINAL':selectedColor.toUpperCase()}</span></label>
      {editingDesign&&<button type="button" className="mockup-match-emblem" onClick={()=>updateColor(monogramColor)}>Match emblem color</button>}
      {editingMonogram&&<p className="monogram-glow-caption">Self-lit glow follows your color.</p>}
    </aside>
    <div className={`mockup-center-stage${asset.modelSrc?' has-3d-model':''}`}>{carousel}</div>
    <aside className="mockup-change-panel">
      <button type="button" className="mockup-change-button" onClick={()=>choose(assets[(assets.findIndex(item=>item.id===asset.id)+1)%assets.length])}>Change mockup <ArrowRight size={16}/></button>
    </aside>
    <button ref={storyTrigger} type="button" className="journey-next mockup-story-next" onPointerEnter={preloadStoryGarment} onFocus={preloadStoryGarment} onClick={()=>transition(()=>setStoryOpen(true))}>Read the Heritage Story <ArrowRight aria-hidden="true" size={16}/></button>
    <GlobeReturn onReturn={onReturn} />
  </section>
}

