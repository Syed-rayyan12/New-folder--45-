'use client'

import type { MockupAsset } from '@/lib/mockups'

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
    decoding="async"
    draggable={false}
    style={dimmed ? { filter: 'grayscale(1) brightness(.58)' } : undefined}
  />
}
