'use client'

import dynamic from 'next/dynamic'
import type { ComponentProps } from 'react'
import type { MockupAsset } from '@/lib/mockups'

const Model = dynamic(() => import('./mockup-3d-viewer'), { ssr: false })

export function preloadGarmentPreview(asset: MockupAsset) {
  const poster = new Image()
  poster.src = asset.src
  const { modelSrc } = asset
  if (modelSrc) {
    void import('./mockup-3d-viewer').then(({ preloadMockupModel }) => preloadMockupModel(modelSrc)).catch(() => {})
  }
}

export function GarmentPoster({ asset, view = 'front', lazy = false, dimmed = false }: {
  asset: MockupAsset
  view?: 'front' | 'back'
  lazy?: boolean
  dimmed?: boolean
}) {
  return <img
    className="garment-poster"
    src={view === 'back' ? asset.backSrc ?? asset.src : asset.src}
    alt={view === 'back' && asset.backSrc ? `${asset.name}, back view` : asset.name}
    loading={lazy ? 'lazy' : undefined}
    fetchPriority={lazy ? undefined : 'high'}
    decoding="async"
    draggable={false}
    style={dimmed ? { filter: 'grayscale(1) brightness(.34)' } : undefined}
  />
}

export function GarmentPreview({ showModel = true, lazy = false, ...props }: ComponentProps<typeof Model> & {
  showModel?: boolean
  lazy?: boolean
}) {
  const black = props.color === 'original' || props.color === '#171b19'
  return <div className="garment-preview">
    <GarmentPoster asset={props.asset} view={props.hoverView} lazy={lazy} dimmed={black} />
    {showModel && props.asset.modelSrc && <Model {...props} />}
  </div>
}
