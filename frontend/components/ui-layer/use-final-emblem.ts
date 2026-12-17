'use client'

import { useEffect, useState } from 'react'

export function useFinalEmblem(journeyId?: string | null, visitId?: string) {
  const [result,setResult] = useState<{id:string;seed:number|null;error:boolean}>()
  useEffect(()=>{
    if (!journeyId || !visitId) return
    const controller = new AbortController()
    let loading = false
    async function refresh() {
      if (loading || document.hidden) return
      loading = true
      try {
        const response = await fetch('/api/journeys/'+journeyId+'/emblem',{
          headers:{'x-visit-id':visitId!}, cache:'no-store',
          signal:AbortSignal.any([controller.signal,AbortSignal.timeout(8000)]),
        })
        if (!response.ok) throw Error()
        const {finalSeed} = await response.json()
        if (!controller.signal.aborted) setResult({id:journeyId!,seed:finalSeed,error:false})
      } catch {
        if (!controller.signal.aborted) setResult(prev=>({id:journeyId!,seed:prev?.id===journeyId?prev.seed:null,error:true}))
      } finally { loading=false }
    }
    void refresh()
    const timer = window.setInterval(refresh,15000)
    document.addEventListener('visibilitychange',refresh)
    return ()=>{
      controller.abort()
      clearInterval(timer)
      document.removeEventListener('visibilitychange',refresh)
    }
  },[journeyId,visitId])
  return result?.id === journeyId ? result : undefined
}
