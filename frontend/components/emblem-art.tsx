'use client'

import { memo, useMemo } from 'react'
import { buildSacredEmblem } from '@/lib/sacred-emblem'

export const EmblemArt = memo(function EmblemArt({seed,size=88,ink='currentColor',download=false}:{
  seed:number; size?:number; ink?:string; download?:boolean
}) {
  const {name,path,radius} = useMemo(()=>{
    const design = buildSacredEmblem(seed)
    const radius = Math.max(...design.strokes.flatMap(s=>s.points.map(p=>Math.hypot(p.x,p.y)))) + .06
    const path = design.strokes.map(s=>({
      points:s.points.map(p=>p.x.toFixed(4)+','+(-p.y).toFixed(4)).join(' '),
      width:Math.max(s.thickness*1.25,.016),
    }))
    return {name:design.name,path,radius}
  },[seed])
  const viewBox = [-radius,-radius,radius*2,radius*2].join(' ')
  return <span style={{display:'inline-grid',justifyItems:'center',gap:4}}>
    <svg width={size} height={size} role="img" aria-label={name} xmlns="http://www.w3.org/2000/svg" viewBox={viewBox}>
      <g stroke={ink} fill="none" strokeLinecap="round" strokeLinejoin="round">
        {path.map((stroke,i)=><polyline key={i} points={stroke.points} strokeWidth={stroke.width}/>)}
      </g>
    </svg>
    {download && <button type="button" onClick={event=>{
      const svg = event.currentTarget.previousElementSibling!
      const url = URL.createObjectURL(new Blob([svg.outerHTML],{type:'image/svg+xml'}))
      const link = document.createElement('a')
      link.href=url
      link.download='PRVLG-right-shoulder-'+Math.abs(seed)+'.svg'
      link.click()
      setTimeout(()=>URL.revokeObjectURL(url),1000)
    }}>Download SVG</button>}
  </span>
})
