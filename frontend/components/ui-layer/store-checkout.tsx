'use client'

import { useState } from 'react'
import { formatPrice, loadCatalog, useCommerce } from '@/lib/commerce-store'
import type { Personalisation } from '@/lib/personalisation'

type Line = { productId:string; quantity:number; priceCents:number; configuration?:Personalisation }

export function StoreCheckout({ lines, back }: { lines:Line[]; back:()=>void }) {
  const [busy,setBusy] = useState(false)
  const [error,setError] = useState('')
  const [ids,setIds] = useState<string[]>([])
  const total = lines.reduce((n,l)=>n+l.priceCents*l.quantity,0)

  async function submit(e:React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (busy || !lines.length) return
    const contact = Object.fromEntries(new FormData(e.currentTarget))
    setBusy(true)
    setError('')
    try {
      const fingerprint = JSON.stringify(lines)
      const key = 'prvlg-pending-checkout'
      const previous = JSON.parse(sessionStorage.getItem(key) || 'null')
      const checkoutId = previous?.fingerprint === fingerprint ? previous.checkoutId : crypto.randomUUID()
      sessionStorage.setItem(key,JSON.stringify({checkoutId,fingerprint}))
      const res = await fetch('/api/store/orders',{
        method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({...contact,checkoutId,lines}),
      })
      const data = await res.json()
      if (!res.ok) throw Error(data.error || 'Could not place your order.')
      setIds(data.map((o:{id:string})=>o.id))
      sessionStorage.removeItem(key)
      useCommerce.setState({quantities:{},personalised:{}})
      void loadCatalog().catch(()=>{})
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not place your order.')
    } finally { setBusy(false) }
  }

  if (ids.length) return <div role="status"><h3>Order received</h3>
    {ids.map(id=><p key={id}>{id}</p>)}<p>Payment is pending. Keep these references for confirmation and delivery arrangements.</p></div>
  return <form className="store-checkout" onSubmit={submit}>
    <h3>Delivery details</h3>
    <label>Full name<input name="name" autoComplete="name" required maxLength={120}/></label>
    <label>Email<input type="email" name="email" autoComplete="email" required maxLength={250}/></label>
    <label>Phone<input type="tel" name="phone" autoComplete="tel" required minLength={7} maxLength={40}/></label>
    <label>Delivery address including city, postal code and country<textarea name="address" autoComplete="street-address" required minLength={8} maxLength={500}/></label>
    <p>Payment and delivery will be arranged separately. Each collection ships as a separate order.</p>
    {error && <p role="alert">{error}</p>}
    <button className="collection-primary" disabled={busy}>{busy?'Submitting…':'Place order · '+formatPrice(total)}</button>
    <button type="button" disabled={busy} onClick={back}>Back to cart</button>
  </form>
}
