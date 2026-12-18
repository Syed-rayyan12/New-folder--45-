'use client'

import dynamic from 'next/dynamic'
import { useEffect } from 'react'
import { GalaxyBackdrop } from '@/components/ui-layer/galaxy-backdrop'
import { useJourney } from '@/lib/store'

const Rail = dynamic(() => import('@/components/ui-layer/clothing-rail-stage').then(module => module.ClothingRailStage), { ssr: false })
const Studio = dynamic(() => import('@/components/ui-layer/garment-world').then(module => module.GarmentWorld), { ssr: false })
const back = () => location.assign('/collection')

export function Shop({ custom }: { custom: boolean }) {
  useEffect(() => {
    if (custom) useJourney.setState({ includeEmblem: false })
  }, [custom])
  return <main className={'cosmic-experience guided-experience ' + (custom ? 'is-garment-world' : 'is-rail-stage')}>
    <GalaxyBackdrop />
    {custom ? <Studio transitioning={false} onBackToCollection={back} transition={callback => callback()} /> :
      <Rail transitioning={false} onReturn={() => location.assign('/')} onContinue={() => location.assign('/collection?tab=custom')} />}
  </main>
}
