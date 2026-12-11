'use client'

import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import { Component, Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { MathUtils, PerspectiveCamera, Spherical, TextureLoader } from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { ObjGarment } from '../canvas/obj-garment'
import type { MockupAsset } from '@/lib/mockups'
import { useJourney } from '@/lib/store'

export function preloadMockupModel(src: string) {
  useLoader.preload(GLTFLoader, src)
  useLoader.preload(TextureLoader, '/images/monogram-globe.png')
}

function StudioOrbit({ active, distance }: { active: boolean; distance: number }) {
  const design = useJourney(state => state.backDesign)
  const reduced = useJourney(state => state.reducedMotion)
  const previous = useRef(design)
  const turn = useRef<{ from: Spherical; yaw: number; elapsed: number } | null>(null)
  const pose = useRef(new Spherical())
  const { camera, invalidate } = useThree()

  useEffect(() => {
    const changed = previous.current !== design
    previous.current = design
    if (!active) turn.current = null
    if (!active || !changed) return

    const from = new Spherical().setFromVector3(camera.position)
    const yaw = Math.atan2(Math.sin(Math.PI - from.theta), Math.cos(Math.PI - from.theta))
    if (reduced || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      turn.current = null
      camera.position.set(0, 0, -from.radius)
      camera.lookAt(0, 0, 0)
    } else {
      turn.current = { from, yaw, elapsed: 0 }
    }
    invalidate()
  }, [active, camera, design, invalidate, reduced])

  useFrame((_, delta) => {
    const motion = turn.current
    if (!motion) return
    motion.elapsed += Math.min(delta, .033)
    const progress = MathUtils.smoothstep(motion.elapsed, 0, .65)
    pose.current.set(
      motion.from.radius,
      MathUtils.lerp(motion.from.phi, Math.PI / 2, progress),
      motion.from.theta + motion.yaw * progress,
    )
    camera.position.setFromSpherical(pose.current)
    camera.lookAt(0, 0, 0)
    if (progress < 1) invalidate()
    else turn.current = null
  })

  return <OrbitControls makeDefault enabled={active} enablePan={false} enableZoom
    minDistance={distance*.28} maxDistance={distance*1.8} minPolarAngle={.15} maxPolarAngle={Math.PI-.15}
    enableDamping dampingFactor={.08} rotateSpeed={.65} zoomSpeed={.7}
    onStart={() => { turn.current = null }} />
}

function HoverCamera({ host, distance, view }: {
  host: RefObject<HTMLDivElement | null>
  distance: number
  view: 'front' | 'back'
}) {
  const { invalidate } = useThree()
  const target = useRef({ yaw: 0, pitch: 0 })
  const angle = useRef({ yaw: 0, pitch: 0 })
  // The story's front view angles toward the sleeve so the baked print and
  // its spacing below the shoulder are visible before the garment is rotated.
  const restingYaw = view === 'back' ? Math.PI : Math.PI / 5
  useEffect(() => {
    const element = host.current
    if (!element) return
    let rest = { yaw: 0, pitch: 0 }
    let drag: { id: number; x: number; y: number; yaw: number; pitch: number } | null = null
    const start = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse' || event.button !== 0) return
      drag = { id: event.pointerId, x: event.clientX, y: event.clientY, ...angle.current }
      element.setPointerCapture(event.pointerId)
    }
    const move = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return
      const { left, top, width, height } = element.getBoundingClientRect()
      if (!width || !height) return
      if (drag?.id === event.pointerId) {
        target.current = {
          yaw: drag.yaw - (event.clientX - drag.x) / width * Math.PI * 2,
          pitch: MathUtils.clamp(drag.pitch + (event.clientY - drag.y) / height * Math.PI, -1.4, 1.4),
        }
      } else {
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
        target.current = {
          yaw: rest.yaw + (2 * (event.clientX - left) / width - 1) * .65,
          pitch: MathUtils.clamp(rest.pitch + (1 - 2 * (event.clientY - top) / height) * .28, -1.4, 1.4),
        }
      }
      invalidate()
    }
    const end = (event: PointerEvent) => {
      if (drag?.id !== event.pointerId) return
      drag = null
      rest = target.current
    }
    const reset = () => {
      if (drag) return
      target.current = rest
      invalidate()
    }
    element.addEventListener('pointerdown', start)
    element.addEventListener('pointermove', move, { passive: true })
    element.addEventListener('pointerleave', reset)
    element.addEventListener('lostpointercapture', end)
    return () => {
      element.removeEventListener('pointerdown', start)
      element.removeEventListener('pointermove', move)
      element.removeEventListener('pointerleave', reset)
      element.removeEventListener('lostpointercapture', end)
    }
  }, [host, invalidate])

  useFrame(({ camera }, delta) => {
    const t = Math.min(delta, .05)
    const next = target.current
    const current = angle.current
    current.yaw = MathUtils.damp(current.yaw, next.yaw, 13, t)
    current.pitch = MathUtils.damp(current.pitch, next.pitch, 13, t)
    const moving = Math.abs(current.yaw - next.yaw) + Math.abs(current.pitch - next.pitch) > .001
    if (!moving) angle.current = { ...next }
    const { yaw, pitch } = angle.current
    const facing = yaw + restingYaw
    camera.position.set(
      distance * Math.sin(facing) * Math.cos(pitch),
      distance * Math.sin(pitch),
      distance * Math.cos(facing) * Math.cos(pitch),
    )
    camera.lookAt(0, 0, 0)
    if (moving) invalidate()
  })
  return null
}

function FirstModelFrame({ onReady }: { onReady: () => void }) {
  const frames = useRef(0)
  useFrame(({ invalidate }) => {
    if (frames.current >= 2) return
    frames.current++
    if (frames.current === 1) invalidate()
    else queueMicrotask(onReady)
  })
  return null
}

class ModelBoundary extends Component<{assetId:string;children:ReactNode;retry:()=>void;onError:()=>void},{assetId:string;failed:boolean}> {
  state={assetId:this.props.assetId,failed:false}
  static getDerivedStateFromProps({assetId}:{assetId:string},state:{assetId:string}){
    return assetId===state.assetId?null:{assetId,failed:false}
  }
  static getDerivedStateFromError(){return {failed:true}}
  componentDidCatch(){this.props.onError()}
  render(){return this.state.failed?<div className="mockup-model-error" role="alert"><p>This 3D model could not load.</p><button type="button" onClick={this.props.retry}>Try again</button></div>:this.props.children}
}

function FitCamera({assetId,reset,bounds,onFit}:{assetId:string;reset:number;bounds:[number,number,number];onFit:(distance:number)=>void}) {
  const {camera,size,invalidate}=useThree()
  useEffect(()=>{
    if(!(camera instanceof PerspectiveCamera))return
    const tangent=Math.tan(camera.fov*Math.PI/360)
    const aspect=Math.max(.2,size.width/Math.max(1,size.height))
    const distance=Math.max(bounds[1]/(2*tangent),bounds[0]/(2*tangent*aspect))*1.08+bounds[2]/2
    camera.position.set(0,0,distance);camera.lookAt(0,0,0);camera.updateProjectionMatrix();onFit(distance);invalidate()
  },[assetId,camera,size.width,size.height,reset,bounds,onFit,invalidate])
  return null
}

export default function Mockup3DViewer({asset,color,seed,replay,active=true,hoverView}:{asset:MockupAsset;color:string;seed:number;replay:number;active?:boolean;hoverView?:'front'|'back'}) {
  const host=useRef<HTMLDivElement>(null)
  const [attempt,setAttempt]=useState(0),[reset,setReset]=useState(0),[distance,setDistance]=useState(6)
  const [bounds,setBounds]=useState<[number,number,number]>([2.8,2.8,1.2])
  const [loadedAsset,setLoadedAsset]=useState<string|null>(null)
  const [failedAsset,setFailedAsset]=useState<string|null>(null)
  const assetId=asset.id
  const currentAsset=useRef(assetId)
  currentAsset.current=assetId
  const loaded=loadedAsset===assetId,failed=failedAsset===assetId
  useLayoutEffect(()=>{
    setLoadedAsset(null)
    setFailedAsset(null)
  },[assetId])
  const modelReady=useCallback(()=>{
    if(currentAsset.current!==assetId)return
    setLoadedAsset(assetId)
    setFailedAsset(null)
  },[assetId])
  const modelFailed=useCallback(()=>{
    if(currentAsset.current===assetId)setFailedAsset(assetId)
  },[assetId])
  useEffect(()=>{
    useLoader.preload(TextureLoader,'/images/monogram-globe.png')
    const node=host.current;if(!node||hoverView)return
    // OrbitControls owns wheel/pinch zoom; don't also zoom the CSS carousel.
    const stop=(event:WheelEvent)=>event.stopPropagation()
    node.addEventListener('wheel',stop,{passive:true})
    return()=>node.removeEventListener('wheel',stop)
  },[hoverView])
  const retry=()=>{
    setLoadedAsset(null)
    setFailedAsset(null)
    useLoader.clear(GLTFLoader,asset.modelSrc!)
    useLoader.clear(TextureLoader,'/images/monogram-globe.png')
    setAttempt(value=>value+1)
  }
  return <div ref={host} className="mockup-3d-viewer" role="group" aria-label={hoverView ? `${asset.name}. Move the mouse or drag to rotate.` : `${asset.name}. Drag to rotate, scroll or pinch to zoom, double-click to reset.`} data-model-src={asset.modelSrc} data-model-state={failed?'error':loaded?'ready':'loading'} aria-busy={!loaded&&!failed} onKeyDown={event=>{if(active)event.stopPropagation()}} onPointerDown={event=>{if(active)event.stopPropagation()}} onDoubleClick={event=>{if(active){event.stopPropagation();setReset(value=>value+1)}}}>
    <ModelBoundary key={attempt} assetId={assetId} retry={retry} onError={modelFailed}>
      <Canvas frameloop="demand" dpr={[1,1.5]} resize={{offsetSize:true}} camera={{position:[0,0,6],fov:35}} gl={{alpha:true,antialias:true}} onCreated={({gl})=>{gl.localClippingEnabled=true;gl.setClearColor(0x000000,0)}}>
        <ambientLight intensity={.7}/><hemisphereLight args={['#eeeeee','#303030',1.5]}/>
        <directionalLight position={[3,4,5]} intensity={2.4}/><directionalLight position={[-4,2,1]} intensity={1.1}/><directionalLight position={[1,3,-4]} intensity={2}/>
        <Suspense fallback={null}>
          <ObjGarment key={assetId} asset={asset} color={color} seed={seed} replay={replay} active={active&&!hoverView} onBounds={setBounds}/>
          <FirstModelFrame key={`first-frame-${assetId}`} onReady={modelReady}/>
        </Suspense>
        <FitCamera assetId={assetId} reset={reset} bounds={bounds} onFit={setDistance}/>
        {hoverView ? <HoverCamera host={host} distance={distance} view={hoverView}/> : <StudioOrbit active={active} distance={distance}/>}
      </Canvas>
    </ModelBoundary>
  </div>
}
