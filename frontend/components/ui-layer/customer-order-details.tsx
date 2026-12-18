'use client'

import { CalendarDays, CheckCircle2, Clock3, Package, Truck } from 'lucide-react'
import { formatPrice } from '@/lib/commerce-store'
import { PERSONALISED_GARMENTS, personalisationColorName, type Personalisation } from '@/lib/personalisation'
import { EmblemArt } from '@/components/emblem-art'

type JourneySnapshot = { origin?: { name?: string; country?: string } | null; destination?: { name?: string; country?: string } | null; finalSeed?: number | null }
type OrderEvent = { id: string; kind: 'PLACED' | 'STATUS_CHANGED' | 'PAYMENT_CHANGED' | 'TRACKING_CHANGED' | 'SNAPSHOT'; status?: string | null; paid?: boolean | null; tracking?: string | null; createdAt: string }
export type CustomerOrder = {
  id: string; reference: string; checkoutId: string; collection: string; status: string; paid: boolean; paidAt: string | null;
  tracking: string; totalCents: number; createdAt: string; updatedAt: string;
  name: string; email: string; phone: string; address: string;
  lines: { id: string; productId?: string | null; name: string; sku: string; image?: string | null;
    quantity: number; priceCents: number; categories: string[]; configuration?: Partial<Personalisation> | null;
    printSeed?: number | null; journey?: JourneySnapshot | null }[];
  events: OrderEvent[];
}

const dateTime = (value: string) => {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? 'Not recorded' : new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short' }).format(date)
}
const brand = (value?: string) => value === 'prvlg' ? 'PRVLG Heritage logo' : value === 'monogram' ? 'Monogram' : value === 'none' ? 'None' : 'Not specified'
const place = (value?: { name?: string; country?: string } | null) => value ? [value.name, value.country !== value.name ? value.country : null].filter(Boolean).join(', ') : ''

function eventLabel(event: OrderEvent) {
  switch (event.kind) {
    case 'PLACED': return 'Order placed'
    case 'STATUS_CHANGED': return 'Order status: ' + (event.status || 'Updated')
    case 'PAYMENT_CHANGED': return event.paid ? 'Payment received' : 'Payment pending'
    case 'TRACKING_CHANGED': return event.tracking ? 'Tracking added: ' + event.tracking : 'Tracking cleared'
    case 'SNAPSHOT': return ['Recorded order state', event.status, event.paid ? 'Paid' : 'Awaiting payment', event.tracking || null].filter(Boolean).join(' � ')
  }
}

function GarmentConfiguration({ line, admin }: { line: CustomerOrder['lines'][number]; admin?: boolean }) {
  const config = line.configuration
  if (!config) return null
  const seed = line.printSeed ?? line.journey?.finalSeed ?? config.emblemSeed
  const front = config.frontDesign ?? (config.backDesign === 'prvlg' ? 'monogram' : config.backDesign === 'monogram' ? 'prvlg' : undefined)
  const fields = [
    ['Garment', config.garment], ['For', config.audience], ['Style', config.style], ['Fit', config.fit], ['Size', config.size],
    ['Garment colour', config.color ? personalisationColorName(config.color) : null],
    ['Front branding', brand(front)], ['Back design', brand(config.backDesign)],
    ['Logo colour', config.logoColor], ['Monogram colour', config.monogramColor],
    ['Heritage emblem', config.includeEmblem ? seed ? 'Emblem ' + seed : 'Awaiting assignment' : 'Not included'],
    ['Emblem colour', config.includeEmblem ? config.emblemColor : null],
    ['Origin', place(line.journey?.origin)], ['Destination', place(line.journey?.destination)],
  ].filter(([, value]) => Boolean(value))
  return <section className="order-garment-configuration">
    <h4>Personalisation</h4>
    <div className="order-configuration-body">
      {config.includeEmblem && seed ? <div className="order-emblem-preview"><EmblemArt seed={-seed} size={76} ink={config.emblemColor} download={Boolean(admin && line.printSeed)} /><small>Heritage emblem</small></div> : null}
      <dl className="order-info-grid">{fields.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
    </div>
  </section>
}

export function CustomerOrderDetails({ order, admin = false }: { order: CustomerOrder; admin?: boolean }) {
  return <div className="order-history-details">
    <div className="order-detail-reference"><span>Order reference</span><strong>{order.reference}</strong></div>
    <div className="order-detail-groups">
      <section className="order-detail-group">
        <h3><Package size={17} /> Order information</h3>
        <dl className="order-info-grid">
          <div><dt>Placed</dt><dd>{dateTime(order.createdAt)}</dd></div>
          <div><dt>Status</dt><dd>{order.status}</dd></div>
          <div><dt>Collection</dt><dd>{order.collection === 'CUSTOM' ? 'Customize' : 'Dark Seed'}</dd></div>
          <div><dt>Last updated</dt><dd>{dateTime(order.updatedAt)}</dd></div>
        </dl>
      </section>
      <section className="order-detail-group">
        <h3><Truck size={17} /> Delivery</h3>
        <dl className="order-info-grid">
          <div><dt>Recipient</dt><dd>{order.name}</dd></div><div><dt>Phone</dt><dd>{order.phone}</dd></div>
          <div><dt>Email</dt><dd>{order.email}</dd></div><div><dt>Tracking</dt><dd>{order.tracking || 'Not yet available'}</dd></div>
          <div className="order-info-wide"><dt>Delivery address</dt><dd>{order.address}</dd></div>
        </dl>
      </section>
    </div>
    <section className="order-detail-group">
      <h3>Items purchased</h3>
      <ul className="order-history-items">{order.lines.map(line => {
        const garment = line.configuration?.garment ? PERSONALISED_GARMENTS[line.configuration.garment] : null
        const image = line.image || garment?.asset?.src
        return <li key={line.id}>
          <div className="order-history-item-heading">
            {image ? <img src={image} alt="" /> : <span className="order-item-placeholder"><Package size={24} /></span>}
            <div><strong>{line.name}</strong><small>SKU {line.sku}</small><small>Quantity {line.quantity} � {formatPrice(line.priceCents)} each</small>{line.categories?.length ? <small>{line.categories.join(' / ')}</small> : null}</div>
            <strong>{formatPrice(line.quantity * line.priceCents)}</strong>
          </div>
          <GarmentConfiguration line={line} admin={admin} />
        </li>
      })}</ul>
    </section>
    <div className="order-detail-groups">
      <section className="order-detail-group">
        <h3><CheckCircle2 size={17} /> Payment summary</h3>
        <dl className="order-info-grid">
          <div><dt>Payment status</dt><dd>{order.paid ? 'Paid' : 'Awaiting payment'}</dd></div>
          <div><dt>Payment date</dt><dd>{order.paidAt ? dateTime(order.paidAt) : 'Not yet paid'}</dd></div>
          <div><dt>Items total</dt><dd>{formatPrice(order.lines.reduce((sum, line) => sum + line.quantity * line.priceCents, 0))}</dd></div>
          <div><dt>Order total</dt><dd>{formatPrice(order.totalCents)}</dd></div>
        </dl>
      </section>
      <section className="order-detail-group">
        <h3><Clock3 size={17} /> Order activity</h3>
        <ol className="order-timeline">
          {(order.events?.length ? order.events : [{ id: order.id, kind: 'PLACED' as const, createdAt: order.createdAt }]).map(event =>
            <li key={event.id}><span aria-hidden="true" /><div><strong>{eventLabel(event)}</strong><time dateTime={event.createdAt}>{dateTime(event.createdAt)}</time></div></li>
          )}
        </ol>
      </section>
    </div>
  </div>
}

export function OrderHistoryCard({ order, admin = false, expanded = false }: { order: CustomerOrder; admin?: boolean; expanded?: boolean }) {
  return <details className="customer-order order-history-card" open={expanded || undefined}>
    <summary>
      <span><strong>{order.reference} ? {order.collection === 'CUSTOM' ? 'Customize' : 'Dark Seed'}</strong><small><CalendarDays size={13} /> {dateTime(order.createdAt)} � {order.lines.reduce((sum, line) => sum + line.quantity, 0)} items</small></span>
      <span><strong>{formatPrice(order.totalCents)}</strong><small>{order.status} � {order.paid ? 'Paid' : 'Awaiting payment'}</small></span>
    </summary>
    <CustomerOrderDetails order={order} admin={admin} />
  </details>
}
