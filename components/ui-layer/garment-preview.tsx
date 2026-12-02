'use client'

import dynamic from 'next/dynamic'
import type { ComponentProps } from 'react'
import type { MockupAsset } from '@/lib/mockups'

const Model = dynamic(() => import('./mockup-3d-viewer'), { ssr: false })

export function GarmentPoster({ asset, view = 'front', lazy = false, decorative = false }: {
  asset: MockupAsset
  view?: 'front' | 'back'
  lazy?: boolean
  decorative?: boolean
}) {
  return <img
    className="garment-poster"
    src={view === 'back' ? asset.backSrc ?? asset.src : asset.src}
    alt={decorative ? '' : asset.name}
    loading={lazy ? 'lazy' : undefined}
    decoding="async"
    draggable={false}
  />
}

export function GarmentPreview(props: ComponentProps<typeof Model>) {
  return <div className="garment-preview">
    <GarmentPoster asset={props.asset} view={props.fixedView} decorative />
    <Model {...props} />
  </div>
}
