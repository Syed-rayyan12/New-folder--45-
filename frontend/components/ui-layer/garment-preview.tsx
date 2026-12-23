'use client'

import dynamic from 'next/dynamic'
import type { ComponentProps } from 'react'
import type { MockupAsset } from '@/lib/mockups'

const Model = dynamic(() => import('./mockup-3d-viewer'), { ssr: false })

export function preloadGarmentPreview(asset: MockupAsset) {
  if (asset.src) {
    const poster = new Image()
    poster.src = asset.src
  }
  const { modelSrc } = asset
  if (modelSrc) {
    void import('./mockup-3d-viewer').then(({ preloadMockupModel }) => preloadMockupModel(modelSrc)).catch(() => {})
  }
}

function GarmentPoster({ asset, view = 'front', lazy = false }: {
  asset: MockupAsset
  view?: 'front' | 'back'
  lazy?: boolean
}) {
  return <img
    className="garment-poster"
    src={view === 'back' ? asset.backSrc ?? asset.src : asset.src}
    alt={view === 'back' && asset.backSrc ? `${asset.name}, back view` : asset.name}
    loading={lazy ? 'lazy' : undefined}
    fetchPriority={lazy ? undefined : 'high'}
    decoding="async"
    draggable={false}
  />
}

export function GarmentPreview({ showModel = true, lazy = false, ...props }: ComponentProps<typeof Model> & {
  showModel?: boolean
  lazy?: boolean
}) {
  return <div className="garment-preview">
    {props.asset.modelSrc
      ? showModel && <Model {...props} />
      : <GarmentPoster asset={props.asset} view={props.hoverView ?? props.view?.side} lazy={lazy} />}
  </div>
}
