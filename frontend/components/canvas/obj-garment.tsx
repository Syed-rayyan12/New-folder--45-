'use client'

import { useFrame, useLoader, useThree } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { AdditiveBlending, CanvasTexture, Color, DoubleSide, LinearFilter, LinearMipmapLinearFilter, MathUtils, Mesh, MeshBasicMaterial, MeshStandardMaterial, Plane, SRGBColorSpace, TextureLoader, Vector3, type Object3D } from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { BRAND_LOGO_PATHS } from '@/lib/brand-logo'
import { buildSacredEmblem } from '@/lib/sacred-emblem'
import { GLOBE_COLOR } from '@/lib/palette'
import { useJourney } from '@/lib/store'
import type { MockupAsset } from '@/lib/mockups'

function printTexture(seed:number,ink:string,back=false,glow=false,resolution=4096,anisotropy=1,monogram?:CanvasImageSource) {
  const canvas=document.createElement('canvas')
  canvas.width=resolution;canvas.height=back?Math.round(resolution*(monogram?1166/1046:194/330)):resolution
  const context=canvas.getContext('2d')!
  if(back){
    if(monogram){
      context.drawImage(monogram,0,0,canvas.width,canvas.height)
      context.globalCompositeOperation='source-in';context.fillStyle=ink
      context.fillRect(0,0,canvas.width,canvas.height)
    }else{
      context.scale(canvas.width/330,canvas.height/194);context.fillStyle=ink
      for(const path of BRAND_LOGO_PATHS)context.fill(new Path2D(path),'evenodd')
    }
  }else{
    const emblem=buildSacredEmblem(seed)
    const radius=Math.max(...emblem.strokes.flatMap(stroke=>stroke.points.map(p=>Math.hypot(p.x,p.y))))
    context.translate(resolution/2,resolution/2);context.scale(resolution*.43/(radius+.04),-resolution*.43/(radius+.04))
    context.strokeStyle=ink;context.lineCap='round';context.lineJoin='round'
    // Keep the halo close to each stroke so neighboring details stay separate.
    if(glow)context.filter=`blur(${resolution/180}px)`
    for(const stroke of emblem.strokes){
      const lineWidth=Math.max(stroke.thickness*1.25,.016)
      context.beginPath();context.lineWidth=glow?lineWidth*1.6:lineWidth
      stroke.points.forEach((point,i)=>i?context.lineTo(point.x,point.y):context.moveTo(point.x,point.y))
      if(!glow){
        // A narrow dark stitch edge keeps luminous ink readable on light fabric.
        context.strokeStyle='#123c1a';context.lineWidth=lineWidth*1.4;context.stroke()
        context.strokeStyle=ink;context.lineWidth=lineWidth
      }
      context.stroke()
    }
  }
  const texture=new CanvasTexture(canvas)
  texture.colorSpace=SRGBColorSpace
  texture.anisotropy=anisotropy
  texture.minFilter=LinearMipmapLinearFilter;texture.magFilter=LinearFilter
  return texture
}

function bakedPrint(studio: Object3D, name: string) {
  const mesh = studio.getObjectByName(name)
  if (!(mesh instanceof Mesh)) throw new Error('Missing baked garment print: ' + name)
  return mesh.geometry
}

/** The supplied garment geometry, normalized for the mockup studio. */
export function ObjGarment({asset,color,seed,replay,active,showEmblem=true,onBounds}:{asset:MockupAsset;color:string;seed:number;replay:number;active:boolean;showEmblem?:boolean;onBounds?:(size:[number,number,number])=>void}) {
  const { scene: source }=useLoader(GLTFLoader,asset.modelSrc!)
  const reduced=useJourney(s=>s.reducedMotion)
  const monogramColor=useJourney(s=>s.monogramColor)
  const backDesign=useJourney(s=>s.backDesign)
  const frontDesign=useJourney(s=>s.frontDesign)
  const includeEmblem=useJourney(s=>showEmblem && s.includeEmblem)
  const backDesignColor=useJourney(s=>s.backDesignColor)
  const brandMonogramColor=useJourney(s=>s.brandMonogramColor)
  const monogramArtwork=useLoader(TextureLoader,'/images/monogram-globe.png')
  const glowMaterial=useRef<MeshBasicMaterial>(null)
  const coreMaterial=useRef<MeshBasicMaterial>(null)
  const pulseTime=useRef(0)
  const luminousInk=useMemo(()=>{
    // Keep hue detail without overexposing the sharp, unblurred core.
    const ink=new Color(monogramColor).lerp(new Color('#ffffff'),.08)
    return ink.multiplyScalar(.95/Math.max(ink.r,ink.g,ink.b))
  },[monogramColor])
  const invalidate=useThree(s=>s.invalidate)
  const gl=useThree(s=>s.gl)
  const printResolution=Math.min(1024,gl.capabilities.maxTextureSize)
  const anisotropy=gl.capabilities.getMaxAnisotropy()
  const elapsed=useRef(1.25)
  const previousReplay=useRef(replay)
  const clip=useMemo(()=>new Plane(new Vector3(0,1,0),3),[])
  const prepared = useMemo(() => {
    const studio = source.getObjectByName('PRVLG_Studio')
    const body = studio?.getObjectByName('PRVLG_Body')
    const { size, shoulderOffset } = studio?.userData ?? {}
    if (!studio || !body || !Array.isArray(size) || size.length !== 3 ||
        !size.every(Number.isFinite) || !Number.isFinite(shoulderOffset)) {
      throw new Error('Garment model is missing its studio geometry.')
    }
    const front = bakedPrint(studio, 'front')
    const back = bakedPrint(studio, 'back')
    const backMonogram = bakedPrint(studio, 'backMonogram')
    const chest = bakedPrint(studio, 'chest')
    const chestMonogram = bakedPrint(studio, 'chestMonogram')
    const material = new MeshStandardMaterial({
      color: '#090909', roughness: .9, metalness: 0, side: DoubleSide, clippingPlanes: [clip],
    })
    const group = body.clone(true)
    group.traverse(object => {
      if (object instanceof Mesh) object.material = material
    })
    return { group, material, size: size as [number, number, number], shoulderOffset, front, back, backMonogram, chest, chestMonogram }
  }, [source, clip])
  const shade=color==='original'||color==='#171b19'?'#090909':color
  const front=useMemo(()=>printTexture(seed,'#ffffff',false,false,printResolution,anisotropy),[seed,printResolution,anisotropy])
  const glow=useMemo(()=>printTexture(seed,'#ffffff',false,true,printResolution,anisotropy),[seed,printResolution,anisotropy])
  const logo=useMemo(()=>printTexture(seed,backDesignColor,true,false,printResolution,anisotropy),[seed,backDesignColor,printResolution,anisotropy])
  const monogram=useMemo(()=>printTexture(seed,brandMonogramColor,true,false,printResolution,anisotropy,monogramArtwork.image),[seed,brandMonogramColor,printResolution,anisotropy,monogramArtwork])
  const back=backDesign==='monogram'?monogram:logo
  const chestDesign = backDesign === 'none' ? frontDesign : backDesign === 'prvlg' ? 'monogram' : 'prvlg'
  const chest=chestDesign==='prvlg'?logo:monogram
  const backGeometry=backDesign==='none'?null:backDesign==='monogram'?prepared.backMonogram:prepared.back
  const chestGeometry=chestDesign==='monogram'?prepared.chestMonogram:prepared.chest
  useLayoutEffect(()=>{onBounds?.(prepared.size)},[prepared,onBounds])
  useLayoutEffect(()=>{prepared.material.color.set(shade);invalidate()},[shade,prepared,invalidate])
  useEffect(()=>{
    const shouldReplay=active&&!reduced&&previousReplay.current!==replay
    previousReplay.current=replay
    elapsed.current=shouldReplay?0:1.25
    clip.constant=shouldReplay?-1.5:3
    invalidate()
  },[replay,active,reduced,clip,invalidate])
  useFrame((_,delta)=>{
    if(includeEmblem&&active&&!reduced){
      pulseTime.current+=Math.min(delta,.1)
      const pulse=(Math.sin(pulseTime.current*Math.PI/1.6)+1)/2
      if(glowMaterial.current)glowMaterial.current.opacity=.18+pulse*.08
      invalidate()
    }
    if(!active||reduced||elapsed.current>=1.25)return
    elapsed.current+=Math.min(delta,.1)
    clip.constant=MathUtils.lerp(-1.5,1.5,MathUtils.smoothstep(elapsed.current,0,1.25))
    if(elapsed.current<1.25)invalidate()
  })
  useEffect(()=>{
    // Update immediately even when motion is reduced or the slide is inactive.
    glowMaterial.current?.color.copy(luminousInk)
    coreMaterial.current?.color.copy(luminousInk)
    invalidate()
  },[luminousInk,invalidate])
  useEffect(()=>{invalidate();return()=>{front.dispose();glow.dispose()}},[front,glow,invalidate])
  useEffect(()=>()=>logo.dispose(),[logo])
  useEffect(()=>()=>monogram.dispose(),[monogram])
  useEffect(()=>{invalidate()},[back,chest,invalidate])
  useEffect(()=>()=>{prepared.material.dispose()},[prepared])
  return <group position-x={prepared.shoulderOffset}>
    <primitive object={prepared.group} dispose={null}/>
    {includeEmblem&&prepared.front&&<>
      <mesh geometry={prepared.front} renderOrder={3} raycast={()=>{}}><meshBasicMaterial ref={glowMaterial} map={glow} color={luminousInk} transparent opacity={.22} blending={AdditiveBlending} depthWrite={false} polygonOffset polygonOffsetFactor={-3} polygonOffsetUnits={-3} toneMapped={false} clippingPlanes={[clip]}/></mesh>
      <mesh geometry={prepared.front} renderOrder={4} raycast={()=>{}}><meshBasicMaterial ref={coreMaterial} map={front} color={luminousInk} transparent depthWrite={false} polygonOffset polygonOffsetFactor={-4} polygonOffsetUnits={-4} toneMapped={false} clippingPlanes={[clip]}/></mesh>
    </>}
    {backGeometry&&<mesh geometry={backGeometry} renderOrder={3} raycast={()=>{}}><meshBasicMaterial map={back} transparent depthWrite={false} polygonOffset polygonOffsetFactor={-4} toneMapped={false} clippingPlanes={[clip]}/></mesh>}
    {chestGeometry&&<mesh geometry={chestGeometry} renderOrder={3} raycast={()=>{}}><meshBasicMaterial map={chest} transparent depthWrite={false} polygonOffset polygonOffsetFactor={-4} toneMapped={false} clippingPlanes={[clip]}/></mesh>}
  </group>
}
