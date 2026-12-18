'use client'

import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ArrowLeft, ArrowRight, CheckCircle2, LockKeyhole, Package, ShoppingBag } from 'lucide-react'
import { formatPrice, loadCart, loadCatalog, useCommerce, type CartLine } from '@/lib/commerce-store'
import { PERSONALISED_GARMENTS, personalisationColorName } from '@/lib/personalisation'
import { CustomerOrderDetails, type CustomerOrder } from './customer-order-details'
import { GalaxyBackdrop } from './galaxy-backdrop'

type Profile = { firstName: string; lastName: string; email: string; phone: string }
type Order = CustomerOrder
const emptyCart: CartLine[] = []
const blankAddress = { street: '', city: '', postcode: '', country: '' }
const testAddress = { street: '10 Example Street', city: 'London', postcode: 'SW1A 1AA', country: 'United Kingdom' }

export function StoreCheckout() {
  const cart = useCommerce(state => state.cartItems ?? emptyCart)
  const cartLoading = useCommerce(state => state.cartLoading)
  const cartError = useCommerce(state => state.cartError)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [address, setAddress] = useState(blankAddress)
  const [ids, setIds] = useState<string[]>([])
  const [orders, setOrders] = useState<Order[] | null>(null)
  const [orderError, setOrderError] = useState('')
  const [retry, setRetry] = useState(0)
  const submitting = useRef(false)

  const total = cart.reduce((sum, item) => sum + item.priceCents * item.quantity, 0)
  const count = cart.reduce((sum, item) => sum + item.quantity, 0)
  const unavailable = cart.some(item => cart.filter(line => line.productId === item.productId)
    .reduce((sum, line) => sum + line.quantity, 0) > item.available)

  useEffect(() => {
    const controller = new AbortController()
    const refs = (new URLSearchParams(location.search).get('orders') || '').split(',')
      .filter(id => /^[0-9a-f-]{36}$/i.test(id)).slice(0, 40)
    setIds(refs)
    Promise.all([
      fetch('/api/customer/profile', { cache: 'no-store', signal: controller.signal }).then(async response => {
        if (response.status === 401) return null
        if (!response.ok) throw Error('Could not load your customer profile.')
        return response.json()
      }),
      loadCart(),
    ]).then(([data]) => {
      if (!controller.signal.aborted) setProfile(data)
    }).catch(err => { if (!controller.signal.aborted) setError(err.message) })
      .finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [])

  useEffect(() => {
    if (!ids.length) return
    const controller = new AbortController()
    setOrders(null)
    setOrderError('')
    Promise.all(ids.map(async id => {
      const response = await fetch('/api/store/orders/' + encodeURIComponent(id), { cache: 'no-store', signal: controller.signal })
      const result = await response.json()
      if (!response.ok) throw Error(result.error || 'Could not load order details.')
      return result as Order
    })).then(result => { if (!controller.signal.aborted) setOrders(result) })
      .catch(err => { if (!controller.signal.aborted) setOrderError(err.message) })
    return () => controller.abort()
  }, [ids, retry])

  async function placeOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitting.current || !profile || !cart.length || unavailable || cartError || cartLoading) return
    submitting.current = true
    setBusy(true)
    setError('')
    try {
      const form = new FormData(event.currentTarget)
      const lines = cart.map(({ productId, quantity, priceCents, configuration }) => ({ productId, quantity, priceCents, configuration }))
      const fingerprint = JSON.stringify([profile.email, lines])
      const key = 'prvlg-pending-checkout'
      let previous
      try { previous = JSON.parse(sessionStorage.getItem(key) || 'null') } catch { previous = null }
      const checkoutId = previous?.fingerprint === fingerprint ? previous.checkoutId : crypto.randomUUID()
      sessionStorage.setItem(key, JSON.stringify({ checkoutId, fingerprint }))
      const response = await fetch('/api/store/orders', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          checkoutId, lines, name: form.get('name'), phone: form.get('phone'),
          address: [address.street, address.city, address.postcode, address.country].filter(Boolean).join(', '),
        }),
      })
      const data = await response.json()
      if (!response.ok) throw Error(data.error || 'Could not place your order.')
      const references = data.map((order: { id: string }) => order.id)
      if (!references.length) throw Error('The order service did not return a reference.')
      const url = new URL(location.href)
      url.searchParams.set('orders', references.join(','))
      history.replaceState(null, '', url)
      setIds(references)
      sessionStorage.removeItem(key)
      void loadCart()
      void loadCatalog().catch(() => {})
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not place your order.')
    } finally {
      submitting.current = false
      setBusy(false)
    }
  }

  return <main className="heritage-checkout-page">
    <GalaxyBackdrop />
    <div className="heritage-checkout-content">
      <nav className="heritage-checkout-nav" aria-label="Checkout navigation">
        <a href="/collection"><ArrowLeft size={16} /> Back to collection</a>
      </nav>
      <header className="heritage-checkout-heading">
        <h1>{ids.length ? 'Order confirmation' : 'Checkout'}</h1>
        {!ids.length && <p>Review your items and delivery details.</p>}
      </header>
      {ids.length ? <section className="heritage-checkout-card heritage-confirmation">
        {orders && <div className="heritage-confirmation-banner"><CheckCircle2 size={30} /><div><h2>Order received</h2><p>{orders.some(order => !order.paid) ? 'Your order is saved. Payment is pending.' : 'Your order payment is recorded.'}</p></div></div>}
        {!orders && !orderError && <p role="status">Loading confirmed order details...</p>}
        {orderError && <><p role="alert">{orderError}</p><button className="customer-account-button" onClick={() => setRetry(value => value + 1)}>Retry order details</button></>}
        {orders?.map(order => <article key={order.id} className="heritage-confirmed-order">
          <header><div><h3>{order.collection === 'CUSTOM' ? 'Custom garments' : 'Dark Seed'}</h3><small>Reference {order.reference}</small></div><span className="checkout-status">{order.status}</span></header>
          <CustomerOrderDetails order={order} />
        </article>)}
        <div className="heritage-confirmation-actions"><a className="collection-primary" href="/collection">Continue shopping <ArrowRight size={16} /></a></div>
      </section> : loading ? <section className="heritage-checkout-card" role="status">Loading checkout...</section> :
        !profile ? <section className="heritage-checkout-card"><h2>Sign in to checkout</h2>{error && <p role="alert">{error}</p>}<a className="collection-primary" href="/account?next=%2Fcheckout">Sign in</a></section> :
        <div className="heritage-checkout-layout">
          <form className="heritage-checkout-card heritage-delivery-form" onSubmit={placeOrder}>
            <h2>Contact and delivery</h2>
            <div className="heritage-checkout-fields">
              <label>Full name<input name="name" autoComplete="name" defaultValue={profile.firstName + ' ' + profile.lastName} required maxLength={120} /></label>
              <label>Email<input type="email" value={profile.email} readOnly /></label>
              <label>Phone<input name="phone" type="tel" autoComplete="tel" defaultValue={profile.phone} required minLength={7} maxLength={40} /></label>
              <label>Country<input value={address.country} onChange={e => setAddress(previous => ({ ...previous, country: e.target.value }))} autoComplete="country-name" required maxLength={80} /></label>
              <label className="checkout-field-wide">Street address<textarea value={address.street} onChange={e => setAddress(previous => ({ ...previous, street: e.target.value }))} autoComplete="street-address" required maxLength={240} /></label>
              <label>City<input value={address.city} onChange={e => setAddress(previous => ({ ...previous, city: e.target.value }))} autoComplete="address-level2" required maxLength={80} /></label>
              <label>Postal code<input value={address.postcode} onChange={e => setAddress(previous => ({ ...previous, postcode: e.target.value }))} autoComplete="postal-code" maxLength={30} /></label>
            </div>
            <button type="button" className="customer-account-button checkout-test-address" onClick={() => setAddress(testAddress)}>Use test delivery address</button>
            <section className="checkout-payment-note"><LockKeyhole size={20} /><div><h2>Test checkout</h2><p>Place an unpaid order to test the checkout flow. No payment will be collected.</p></div></section>
            {(error || cartError) && <p role="alert">{error || cartError}</p>}
            <button className="collection-primary checkout-submit" disabled={!cart.length || busy || cartLoading || unavailable || Boolean(cartError)}>{busy ? 'Placing order...' : 'Place test order � ' + formatPrice(total)} <ArrowRight size={16} /></button>
          </form>
          <aside className="heritage-checkout-card checkout-summary" aria-label="Order summary">
            <header><h2>Order summary</h2><span>{count} {count === 1 ? 'item' : 'items'}</span></header>
            {!cart.length && <div className="checkout-empty"><ShoppingBag size={30} /><p>Your cart is empty.</p><a href="/collection">Browse collection</a></div>}
            <ul>{cart.map(item => {
              const configuration = item.configuration
              const image = configuration ? PERSONALISED_GARMENTS[configuration.garment].asset.src : item.image
              return <li key={item.id}>
                {image ? <img src={image} alt="" /> : <span className="checkout-item-placeholder"><Package size={24} /></span>}
                <div><strong>{item.name}</strong><small>Qty {item.quantity} � {formatPrice(item.priceCents)} each</small>
                  {configuration && <small>{configuration.audience} � {configuration.size} � {personalisationColorName(configuration.color)}</small>}
                </div>
                <strong>{formatPrice(item.quantity * item.priceCents)}</strong>
              </li>
            })}</ul>
            <dl><div><dt>Subtotal</dt><dd>{formatPrice(total)}</dd></div><div><dt>Payment</dt><dd>Pending</dd></div><div className="checkout-summary-total"><dt>Order total</dt><dd>{formatPrice(total)}</dd></div></dl>
            {unavailable && <p role="alert">Some quantities are no longer available. Return to your cart to update them.</p>}
            <a href="/collection?cart=open">Return to cart</a>
          </aside>
        </div>}
    </div>
  </main>
}
