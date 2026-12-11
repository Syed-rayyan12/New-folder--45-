'use client'

import dynamic from 'next/dynamic'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { ArrowLeft, Globe2, Map, RotateCcw, Plus, Minus, Maximize2, X } from 'lucide-react'
import { useJourney } from '@/lib/store'
import { useEnvironment } from '@/lib/use-environment'
import { BrandIntro } from './ui-layer/brand-intro'
import { getCompletedLogoCanvas } from './ui-layer/particle-logo'
import ClientDialogs from './ui-layer/client-dialogs'
import { isLocalApiHost } from '@/lib/local-api'
import { getLocation } from '@/lib/locations'
import { DEFAULT_MOCKUPS } from '@/lib/mockups'
import { MusicToggle } from './ui-layer/music-toggle'
import { GuidedJourney } from './ui-layer/guided-journey'
import { GarmentWorld } from './ui-layer/garment-world'
import { preloadGarmentPreview } from './ui-layer/garment-preview'
import { JourneyNarrative } from './ui-layer/journey-reveal'
import { usePageTransitions } from './ui-layer/page-transitions'
import { GalaxyBackdrop } from './ui-layer/galaxy-backdrop'
import { FlatWorldMap } from './ui-layer/flat-world-map'

const SceneCanvas = dynamic(() => import('./canvas/scene-canvas'), { ssr: false })
const ClothingRailStage = dynamic(() => import('./ui-layer/clothing-rail-stage').then(module=>module.ClothingRailStage), { ssr: false })

function JourneySaveNotice() {
  const error = useJourney(state => state.journeySaveError)
  const retry = useJourney(state => state.retryJourneySave)
  if (!error) return null
  return <aside className="journey-save-notice" role="alert">{error} <button type="button" onClick={retry}>Retry</button></aside>
}

export function Experience() {
  const root=useRef<HTMLElement>(null)
  const switching=useRef(false)
  const [expanded, setExpanded] = useState(false)
  const expandTrigger = useRef<HTMLButtonElement>(null)
  const expandedView = useRef<HTMLDivElement>(null)
  const [introComplete, setIntroComplete] = useState(false)
  const [logoDocked, setLogoDocked] = useState(false)
  const [brandCanvas,setBrandCanvas]=useState<HTMLCanvasElement|null>(null)
  useEffect(()=>{const canvas=getCompletedLogoCanvas();if(canvas)setBrandCanvas(canvas)},[])
  const webgl = useEnvironment()
  const { stage, ready, setReady, setStage, emblemReady, emblemSeed, origin, destination, mockupId, reducedMotion, mapView, setMapView, zoomMap } = useJourney()
  const inWorld = stage === 'world'
  const transferring = stage === 'garment'
  const onRail = stage === 'rail'
  const revealed = stage === 'reveal' || onRail || transferring || inWorld
  const flat = mapView === 'flat' && !revealed
  const from = origin ? getLocation(origin).name : ''
  const to = destination ? getLocation(destination).name : ''
  const journeySplash = emblemReady && from && to ? { origin: from, destination: to, seed: emblemSeed } : undefined
  const { run, transitioning, overlay } = usePageTransitions(reducedMotion, journeySplash)
  const transitionTo = useCallback((target: 'q2' | 'rail' | 'world') => {
    run(() => setStage(target))
  }, [run, setStage])
  const enterCollection = useCallback(() => transitionTo('rail'), [transitionTo])
  const enterStudio = useCallback(() => transitionTo('world'), [transitionTo])
  const returnToGlobe = useCallback(() => transitionTo('q2'), [transitionTo])
  useEffect(() => {
    if (stage !== 'reveal' || !emblemReady) return
    preloadGarmentPreview(DEFAULT_MOCKUPS.find(asset => asset.id === mockupId) ?? DEFAULT_MOCKUPS[0])
  }, [emblemReady, mockupId, stage])
  useEffect(() => { if (flat || revealed) setExpanded(false) }, [flat, revealed])
  useEffect(() => {
    if (!expanded) return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const frame = requestAnimationFrame(() => expandedView.current?.querySelector<HTMLButtonElement>('button')?.focus())
    return () => { cancelAnimationFrame(frame); document.body.style.overflow = previousOverflow; expandTrigger.current?.focus({ preventScroll: true }) }
  }, [expanded])
  const switchView=async(view:'globe'|'flat')=>{
    if(view===mapView||switching.current)return
    if(reducedMotion){setMapView(view);return}
    switching.current=true
    // Yield for the retained scene's commit without waiting for a suppressed paint.
    const update=async()=>{
      flushSync(()=>setMapView(view))
      await new Promise<void>(resolve=>window.setTimeout(resolve,32))
    }
    try {
      if(typeof document.startViewTransition==='function'){
        const transition=document.startViewTransition(update)
        void transition.ready.catch(()=>{})
        await transition.finished
      }else if(root.current){
        const out=root.current.animate([{opacity:1},{opacity:0}],{duration:160,fill:'forwards'})
        await out.finished
        await update()
        const incoming=root.current.animate([{opacity:0},{opacity:1}],{duration:400,easing:'cubic-bezier(.22,1,.36,1)'})
        out.cancel()
        await incoming.finished
      }else await update()
    }catch{setMapView(view)}finally{switching.current=false}
  }
  // Start every page visit in 3D, including returns from a previously selected map.
  useLayoutEffect(() => { setMapView('globe') }, [setMapView])
  useEffect(() => { useJourney.getState().setLighting('night') }, [])
  useEffect(() => { if (webgl === false) setReady() }, [webgl, setReady])
  useEffect(()=>{if(stage!=='intro'&&!introComplete)setIntroComplete(true)},[stage,introComplete])
  useEffect(() => { if (introComplete && stage === 'intro') setStage('q1') }, [introComplete, stage, setStage])
  useEffect(() => {
    if (stage !== 'garment') return
    const timer = window.setTimeout(() => setStage('world'), reducedMotion ? 300 : 2800)
    return () => window.clearTimeout(timer)
  }, [stage, reducedMotion, setStage])
  return <main ref={root} className={`cosmic-experience guided-experience${!revealed ? ' is-map-stage' : ''}${flat?' is-flat-layout':''}${inWorld||transferring?' is-garment-world':''}${onRail?' is-rail-stage':''}`} data-lighting="night">
    <BrandIntro ready={ready} complete={introComplete} onTextureReady={setBrandCanvas} onComplete={()=>{setMapView('globe');setIntroComplete(true);setLogoDocked(true)}}/>
    {webgl!==null&&<GalaxyBackdrop/>}
    <div ref={expandedView} className={`globe-view-container${expanded ? ' is-expanded' : ''}`} role={expanded ? 'dialog' : undefined} aria-modal={expanded ? true : undefined} aria-label={expanded ? 'Expanded globe explorer' : undefined} onKeyDown={event => {
      if (!expanded) return
      if (event.key === 'Escape') { event.preventDefault(); setExpanded(false) }
      if (event.key === 'Tab') {
        const buttons = Array.from(expandedView.current?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)') ?? [])
        const first = buttons[0], last = buttons[buttons.length - 1]
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus() }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus() }
      }
    }}>
      {expanded && <button type="button" className="expanded-globe-close" onClick={() => setExpanded(false)} aria-label="Close expanded globe"><X size={19}/></button>}
      {expanded && <div className="expanded-globe-zoom-controls" role="group" aria-label="Expanded globe zoom"><button type="button" aria-label="Zoom in expanded globe" title="Zoom in" onClick={() => zoomMap('in')}><Plus size={19}/></button><button type="button" aria-label="Zoom out expanded globe" title="Zoom out" onClick={() => zoomMap('out')}><Minus size={19}/></button></div>}
      <div className={`cosmic-canvas globe-scene${flat||onRail?' is-inactive':''}`} inert={!introComplete||flat||onRail} aria-hidden={flat||onRail}>{webgl&&<SceneCanvas expanded={expanded} active={!flat&&!onRail} showBrand={!revealed} brandCanvas={brandCanvas} brandVisible={introComplete}/>}</div>
    </div>
    {flat&&<div className="cosmic-canvas flat-scene" inert={!introComplete}><section className="flat-map-viewport" aria-label="Flat world map"><FlatWorldMap/></section></div>}
    {!inWorld&&!transferring&&!onRail&&<div className="space-vignette"/>}
    <ClientDialogs enabled={introComplete && !expanded && isLocalApiHost()}/>
    <JourneySaveNotice/>
    <MusicToggle enabled={logoDocked}/>
    <div className={`experience-content${introComplete ? ' is-entered' : ''}${inWorld || transferring ? ' is-garment-world' : ''}`} inert={!introComplete || expanded || transitioning} aria-hidden={!introComplete || expanded || transitioning}>
      {!revealed && <>
        {introComplete && emblemReady && <button type="button" className="personalisation-collection-return map-collection-return" onClick={enterCollection}><ArrowLeft size={15} /> Back to Collection</button>}

        {introComplete && <GuidedJourney canReveal={Boolean(webgl && ready)} />}
        <div className="map-top-controls">
        <div className="map-secondary-controls">
        {webgl&&<div className="map-zoom-controls" role="group" aria-label="Map zoom and reset controls"><button type="button" aria-label="Zoom in" title="Zoom in" onClick={()=>zoomMap('in')}><Plus size={16}/></button><button type="button" aria-label="Zoom out" title="Zoom out" onClick={()=>zoomMap('out')}><Minus size={16}/></button><button type="button" aria-label="Reset map view" title="Reset map view" onClick={()=>zoomMap('reset')}><RotateCcw size={14}/></button></div>}
        {!flat && webgl && <button ref={expandTrigger} type="button" className="globe-expand-button" onClick={() => setExpanded(true)} aria-haspopup="dialog"><Maximize2 size={15}/><span>Expand globe</span></button>}
        </div></div>
      </>}
      {stage === 'reveal' && emblemReady && <JourneyNarrative origin={from} destination={to} reduced={reducedMotion} onComplete={enterCollection} />}
      {(inWorld || transferring) && <GarmentWorld transitioning={transitioning} onBackToCollection={enterCollection} transition={run} />}
      {onRail && <ClothingRailStage transitioning={transitioning} onContinue={enterStudio} onReturn={returnToGlobe} />}
      {!revealed && !ready && webgl !== false && <div className="scene-loading" role="status">Gathering your universe<span>•••</span></div>}
      {webgl === false && <p className="webgl-notice">3D preview is unavailable on this device. You can still choose your journey coordinates.</p>}
    </div>
    {overlay}
  </main>
}
