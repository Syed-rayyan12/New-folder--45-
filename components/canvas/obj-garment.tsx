'use client'

import { useFrame, useLoader, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { AdditiveBlending, Box3, CanvasTexture, Color, DoubleSide, Euler, FileLoader, LinearFilter, LinearMipmapLinearFilter, MathUtils, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, Plane, Raycaster, SRGBColorSpace, TextureLoader, Vector3 } from 'three'
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js'
import { MTLLoader } from 'three/examples/jsm/loaders/MTLLoader.js'
import { DecalGeometry } from 'three/examples/jsm/geometries/DecalGeometry.js'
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

function shoulderPrintRay(meshes: Mesh[]) {
  const direction = new Vector3(-1, 0, 0)
  // The fitted garment is 2.8 units tall. Keep the print on the upper
  // shoulder, slightly below the shoulder cap.
  const ray = new Raycaster(new Vector3(3, .72, 0), direction)
  const bounds = new Box3()
  for (const mesh of meshes) bounds.expandByObject(mesh)
  const shoulderDepth = bounds.max.z - bounds.min.z
  const samples = Array.from({ length: 65 }, (_, index) => {
    const depth = bounds.min.z + shoulderDepth * index / 64
    ray.ray.origin.z = depth
    return ray.intersectObjects(meshes, false)[0]
  }).filter(hit => hit !== undefined)

  // Use the outer sleeve profile to exclude the torso behind the shoulder.
  const outerEdge = Math.max(...samples.map(hit => hit.point.x))
  const shoulder = samples.filter(hit => hit.point.x >= outerEdge - .12)
  const front = shoulder[0]
  const back = shoulder.at(-1)
  ray.ray.origin.z = front && back ? (front.point.z + back.point.z) / 2 : .08
  return ray
}

function surfacePrint(meshes:Mesh[],back=false,monogram=false,chest=false) {
  // Positive X is the wearer's left.
  const ray=back
    ?new Raycaster(new Vector3(0,.38,-3),new Vector3(0,0,1))
    :chest?new Raycaster(new Vector3(.28,.42,3),new Vector3(0,0,-1))
    :shoulderPrintRay(meshes)
  const hit=ray.intersectObjects(meshes,false)[0]
  if(!hit?.face)return null
  const normal=hit.face.normal.clone().transformDirection(hit.object.matrixWorld)
  // Preserve the garment's vertical direction, including on the back where a
  // shortest-arc quaternion can introduce an arbitrary roll into the artwork.
  const right=new Vector3().crossVectors(new Vector3(0,1,0),normal).normalize()
  const up=new Vector3().crossVectors(normal,right).normalize()
  const rotation=new Euler().setFromRotationMatrix(new Matrix4().makeBasis(right,up,normal))
  const width=back?(monogram?.65:1):chest?(monogram?.28:.38):.32
  const height=back?(monogram?.65*1166/1046:.588):chest?(monogram?.28*1166/1046:.38*194/330):.32
  return new DecalGeometry(hit.object as Mesh,hit.point,rotation,new Vector3(width,height,chest||back?.18:.3))
}

/** The supplied OBJ geometry, normalized without changing the source asset. */
export function ObjGarment({asset,color,seed,replay,active,onBounds}:{asset:MockupAsset;color:string;seed:number;replay:number;active:boolean;onBounds?:(size:[number,number,number])=>void}) {
  const source=useLoader(OBJLoader,asset.modelSrc!)
  const materialText=useLoader(FileLoader,asset.materialSrc!)
  const reduced=useJourney(s=>s.reducedMotion)
  const monogramColor=useJourney(s=>s.monogramColor)
  const backDesign=useJourney(s=>s.backDesign)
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
  const printResolution=Math.min(2048,gl.capabilities.maxTextureSize)
  const anisotropy=gl.capabilities.getMaxAnisotropy()
  const elapsed=useRef(0)
  const clip=useMemo(()=>new Plane(new Vector3(0,1,0),3),[])
  const prepared=useMemo(()=>{
    // The supplied MTLs reference absent texture files. Parse their metadata without
    // requesting nonexistent images, then use a matte physical fabric material.
    const metadata=new MTLLoader().parse(String(materialText),'').materialsInfo
    const first=Object.values(metadata)[0] as {ns?:number}|undefined
    const material=new MeshStandardMaterial({color:color==='original'?'#171b19':color,roughness:first?.ns?Math.max(.65,Math.sqrt(2/(Number(first.ns)+2))):.9,metalness:0,side:DoubleSide,clippingPlanes:[clip]})
    const group=source.clone(true)
    const bounds=new Box3().setFromObject(group),center=bounds.getCenter(new Vector3()),size=bounds.getSize(new Vector3())
    // Sample the upper torso below the collar or hood to find the shoulder midpoint.
    const shoulderBottom = bounds.min.y + size.y * .72
    const shoulderTop = bounds.min.y + size.y * .85
    let leftShoulder = Infinity
    let rightShoulder = -Infinity
    const vertex = new Vector3()
    group.traverse(object => {
      if (!(object instanceof Mesh)) return
      const positions = object.geometry.getAttribute('position')
      for (let index = 0; index < positions.count; index++) {
        vertex.fromBufferAttribute(positions, index).applyMatrix4(object.matrixWorld)
        if (vertex.y < shoulderBottom || vertex.y > shoulderTop) continue
        leftShoulder = Math.min(leftShoulder, vertex.x)
        rightShoulder = Math.max(rightShoulder, vertex.x)
      }
    })
    const scale=2.8/size.y
    const shoulderMidpoint = leftShoulder <= rightShoulder ? (leftShoulder + rightShoulder) / 2 : center.x
    const shoulderOffset = (center.x - shoulderMidpoint) * scale
    group.scale.setScalar(scale);group.position.copy(center).multiplyScalar(-scale)
    const meshes:Mesh[]=[]
    group.traverse(object=>{
      if(object instanceof Mesh){object.geometry=object.geometry.clone();object.material=material;object.castShadow=true;object.receiveShadow=true;meshes.push(object)}
    })
    group.updateMatrixWorld(true)
    const fittedSize = size.multiplyScalar(scale)
    fittedSize.x += 2 * Math.abs(shoulderOffset)
    return {group,meshes,material,size:fittedSize,shoulderOffset,front:surfacePrint(meshes),back:surfacePrint(meshes,true),backMonogram:surfacePrint(meshes,true,true),chest:surfacePrint(meshes,false,false,true),chestMonogram:surfacePrint(meshes,false,true,true)}
  },[source,materialText,clip])
  const shade=color==='original'?'#171b19':color
  const ink=backDesign==='monogram'?brandMonogramColor:backDesignColor
  const front=useMemo(()=>printTexture(seed,'#ffffff',false,false,printResolution,anisotropy),[seed,printResolution,anisotropy])
  const glow=useMemo(()=>printTexture(seed,'#ffffff',false,true,Math.min(2048,printResolution),anisotropy),[seed,printResolution,anisotropy])
  const back=useMemo(()=>printTexture(seed,ink,true,false,Math.min(2048,printResolution),anisotropy,backDesign==='monogram'?monogramArtwork.image:undefined),[seed,ink,printResolution,anisotropy,backDesign,monogramArtwork])
  const chest=useMemo(()=>printTexture(seed,backDesign==='prvlg'?brandMonogramColor:backDesignColor,true,false,Math.min(2048,printResolution),anisotropy,backDesign==='prvlg'?monogramArtwork.image:undefined),[seed,backDesign,brandMonogramColor,backDesignColor,printResolution,anisotropy,monogramArtwork])
  const backGeometry=backDesign==='monogram'?prepared.backMonogram:prepared.back
  const chestGeometry=backDesign==='prvlg'?prepared.chestMonogram:prepared.chest
  useEffect(()=>{onBounds?.([prepared.size.x,prepared.size.y,prepared.size.z])},[prepared,onBounds])
  useEffect(()=>{prepared.material.color.set(shade);invalidate()},[shade,prepared,invalidate])
  useEffect(()=>{elapsed.current=0;clip.constant=reduced||!active?3:-1.5;invalidate()},[asset.id,replay,active,reduced,clip,invalidate])
  useFrame((_,delta)=>{
    if(active&&!reduced){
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
  useEffect(()=>()=>back.dispose(),[back])
  useEffect(()=>{invalidate();return()=>chest.dispose()},[chest,invalidate])
  useEffect(()=>{invalidate()},[back,invalidate])
  useEffect(()=>()=>{prepared.meshes.forEach(mesh=>mesh.geometry.dispose());prepared.material.dispose();prepared.front?.dispose();prepared.back?.dispose();prepared.backMonogram?.dispose();prepared.chest?.dispose();prepared.chestMonogram?.dispose()},[prepared])
  return <group position-x={prepared.shoulderOffset}>
    <primitive object={prepared.group} dispose={null}/>
    {prepared.front&&<>
      <mesh geometry={prepared.front} renderOrder={3} raycast={()=>{}}><meshBasicMaterial ref={glowMaterial} map={glow} color={luminousInk} transparent opacity={.22} blending={AdditiveBlending} depthWrite={false} polygonOffset polygonOffsetFactor={-3} polygonOffsetUnits={-3} toneMapped={false} clippingPlanes={[clip]}/></mesh>
      <mesh geometry={prepared.front} renderOrder={4} raycast={()=>{}}><meshBasicMaterial ref={coreMaterial} map={front} color={luminousInk} transparent depthWrite={false} polygonOffset polygonOffsetFactor={-4} polygonOffsetUnits={-4} toneMapped={false} clippingPlanes={[clip]}/></mesh>
    </>}
    {backGeometry&&<mesh geometry={backGeometry} renderOrder={3} raycast={()=>{}}><meshBasicMaterial map={back} transparent depthWrite={false} polygonOffset polygonOffsetFactor={-4} toneMapped={false} clippingPlanes={[clip]}/></mesh>}
    {chestGeometry&&<mesh geometry={chestGeometry} renderOrder={3} raycast={()=>{}}><meshBasicMaterial map={chest} transparent depthWrite={false} polygonOffset polygonOffsetFactor={-4} toneMapped={false} clippingPlanes={[clip]}/></mesh>}
  </group>
}
