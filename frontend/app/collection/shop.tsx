'use client'

import { useRouter } from 'next/navigation'
import { usePageTransitions } from '@/components/ui-layer/page-transitions'
import dynamic from 'next/dynamic'
import { useEffect } from 'react'
import { GalaxyBackdrop } from '@/components/ui-layer/galaxy-backdrop'
import { useJourney } from '@/lib/store'

const Rail = dynamic(() => import('@/components/ui-layer/clothing-rail-stage').then(module => module.ClothingRailStage), { ssr: false })
const Studio = dynamic(() => import('@/components/ui-layer/garment-world').then(module => module.GarmentWorld), { ssr: false })

export function Shop({ custom }: { custom: boolean }) {
  const router = useRouter()
  const reducedMotion = useJourney(state => state.reducedMotion)
  const { run, transitioning, overlay } = usePageTransitions(reducedMotion)
  const navigate = (path: string) => run(() => router.push(path))

  useEffect(() => {
    if (custom) useJourney.setState({ includeEmblem: false })
  }, [custom])
  return <main className={'cosmic-experience guided-experience ' + (custom ? 'is-garment-world' : 'is-rail-stage')}>
    <GalaxyBackdrop />
    {custom ? <Studio transitioning={transitioning} onBackToCollection={() => navigate('/collection')} transition={run} /> :
      <Rail transitioning={transitioning} onReturn={() => navigate('/')} onContinue={() => navigate('/collection?tab=custom')} />}
    {overlay}
  </main>
}
