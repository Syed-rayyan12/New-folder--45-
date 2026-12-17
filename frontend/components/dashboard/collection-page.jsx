'use client'

import { useEffect, useState } from 'react'
import { EmblemArt } from '../emblem-art'
import { dashboardRequest, useDashboardSearch } from './dashboard-data'
import { formatPrice as money } from '@/lib/commerce-store'
import s from '@/styles/dashboard/store.module.css'

const date = d => new Date(d).toLocaleString('en-GB')
const names = { CUSTOM: 'Customize', DARK_SEED: 'Dark Seed' }
const sum = (rows, fn) => rows.reduce((n,row) => n + fn(row), 0)
const next = { Pending:['Processing','Cancelled'], Processing:['Shipped','Cancelled'], Shipped:['Delivered'], Delivered:[], Cancelled:[] }

function Metrics({ items }) {
  return <div className={s.metrics}>{Object.entries(items).map(([label,value]) =>
    <div key={label}>{label}<strong>{value}</strong></div>)}</div>
}

function ProductForm({ item, collection, save, cancel, busy }) {
  const custom = collection === 'CUSTOM'
  function submit(e) {
    e.preventDefault()
    const fields = Object.fromEntries(new FormData(e.currentTarget))
    save('products', item, { ...fields, collection, garment: fields.garment || null, stock: Number(fields.stock),
      priceCents: Math.round(Number(fields.price)*100), published: !!fields.published })
  }
  return <form className={s.form} onSubmit={submit}>
    <h2>{item.id ? 'Edit product' : 'New product'} · {names[collection]}</h2>
    <label>Product name<input required name="name" defaultValue={item.name} maxLength={120}/></label>
    <label>SKU<input name="sku" required pattern="[A-Za-z0-9._\-]+" defaultValue={item.sku} maxLength={64}/></label>
    <label>Price (£)<input name="price" required type="number" min=".01" step=".01" max="100000" defaultValue={item.priceCents / 100 || ''}/></label>
    <label>Units in stock<input name="stock" required type="number" min="0" max="1000000" defaultValue={item.stock ?? 0}/></label>
    {custom && <label>Garment template<select name="garment" defaultValue={item.garment}>{['T-shirts','Hoodies','Sweatshirts'].map(g=><option key={g}>{g}</option>)}</select></label>}
    <label>Image URL or /images/ path<input name="image" required defaultValue={item.image} placeholder="https://…" /></label>
    <label>Description<textarea name="description" maxLength={1000} defaultValue={item.description}/></label>
    <label><span><input type="checkbox" name="published" defaultChecked={item.published}/> Published in store</span></label>
    <div><button className={s.primary} disabled={busy}>Save product</button> <button type="button" onClick={cancel}>Cancel</button></div>
  </form>
}

function Products({ rows, orders, edit }) {
  return <div className={s.scroll}><table><thead><tr>{['Product / ID','SKU','Price','Stock','Units ordered','Created','Visibility',''].map(t=><th key={t}>{t}</th>)}</tr></thead>
    <tbody>{rows.map(p=><tr key={p.id}>
      <td><div className={s.item}><img alt="" src={p.image}/><div>{p.name}<small>{p.id}</small>{p.garment && <small>{p.garment}</small>}</div></div></td>
      <td>{p.sku}</td><td>{money(p.priceCents)}</td><td>{p.stock || 'Sold out'}</td>
      <td>{sum(orders.flatMap(o=>o.lines).filter(l=>l.productId===p.id),l=>l.quantity)}</td>
      <td>{date(p.createdAt)}</td><td>{p.published?'Published':'Draft'}</td>
      <td><button onClick={()=>edit(p)}>Edit</button></td></tr>)}</tbody></table></div>
}

function ShoulderPrint({ line }) {
  const seed = line.printSeed ?? line.journey?.finalSeed
  return <div>
    <p>{line.journey?.origin?.name} to {line.journey?.destination?.name} / Generated {line.journey?.mark}</p>
    {seed && <EmblemArt seed={-seed} ink={line.configuration.emblemColor} download={Boolean(line.printSeed)}/>}
    <p>Right shoulder - {line.printSeed ? 'Locked #'+seed : seed ? 'Assigned #'+seed : 'Awaiting assignment'}</p>
    {!line.printSeed && line.journeyId && <a href={'/main-dashboard/emblems?journey='+line.journeyId}>Choose final emblem</a>}
  </div>
}

function Orders({ rows, save, busy }) {
  return rows.map(o=><details key={o.id+o.updatedAt}>
    <summary><strong>{o.name}</strong> · {money(o.totalCents)} · {o.status} · {o.paid?'Paid':'Unpaid'} · {date(o.createdAt)}
      <small>Order {o.id} · Customer {o.customerId}</small></summary>
    {o.status==='Pending' && o.lines.some(l=>l.configuration&&!l.journey?.finalSeed) && <p>Production on hold until every custom item has a final emblem.</p>}
    <p>{o.customer.email} · {o.phone}</p><p>{o.address}</p>
    {o.lines.map(l=><section key={l.id}><b>{l.quantity} × {l.name} · {money(l.priceCents)} each</b>
      <small>SKU {l.sku} · Product {l.productId}</small>
      {l.configuration && <ShoulderPrint line={l}/>}
      {l.configuration && <p>{Object.entries(l.configuration).filter(([key])=>key!=='emblemSeed').map(([key,value])=>key+' = '+value).join(' · ')}</p>}
    </section>)}
    <form className={s.form} onSubmit={e=>{
      e.preventDefault()
      const fields = Object.fromEntries(new FormData(e.currentTarget))
      save('orders',o,{ ...fields, paid: !!fields.paid })
    }}>
      <label>Status<select name="status" defaultValue={o.status}>{[o.status,...next[o.status]].map(t=><option key={t} disabled={t==='Processing' && o.status==='Pending' && o.lines.some(l=>l.configuration&&!l.journey?.finalSeed)}>{t}</option>)}</select></label>
      <label>Tracking reference<input name="tracking" defaultValue={o.tracking}/></label>
      <label><span><input name="paid" type="checkbox" defaultChecked={o.paid}/> Payment received</span></label>
      <button disabled={busy} className={s.primary}>Update order</button>
    </form></details>)
}

export function CollectionPage({ page='Collection' }) {
  const [collection,select] = useState('CUSTOM')
  const [days,range] = useState(0)
  const [data,set] = useState(null)
  const [item,edit] = useState(null)
  const [revision,reload] = useState(0)
  const [busy,working] = useState(false)
  const [error,fail] = useState('')
  const query = useDashboardSearch().trim().toLowerCase()
  const match = row => JSON.stringify(row).toLowerCase().includes(query)
  const catalog = page==='Collection', analytics = page==='Analytics'
  useEffect(()=>{
    const controller = new AbortController()
    set(null)
    fail('')
    dashboardRequest('store/'+collection+'?days='+days,{signal:controller.signal})
      .then(result=>{if(!controller.signal.aborted)set(result)})
      .catch(err=>{if(!controller.signal.aborted)fail(err.message)})
    return ()=>controller.abort()
  },[collection,days,revision])
  async function save(path,record,values) {
    if (values.status==='Cancelled' && record.status!=='Cancelled' && !confirm('Cancel this order and return its items to stock?')) return
    working(true)
    fail('')
    try {
      await dashboardRequest(path+(record.id?'/'+record.id:''),{
        method:record.id?'PATCH':'POST', headers:{'Content-Type':'application/json'},
        body: JSON.stringify({...values,updatedAt:record.updatedAt}),
      })
      edit(null)
      reload(n=>n+1)
    } catch(err) { fail(err.message) } finally { working(false) }
  }
  const {products=[],orders=[],counts=[],activity=[]} = data ?? {}
  const open = orders.filter(o=>o.status!=='Cancelled')
  const paid = open.filter(o=>o.paid)
  const gross = sum(paid,o=>o.totalCents)
  const rows = (catalog?products:analytics?activity:orders).filter(match)
  const count = name => counts.find(c=>c.action===name)?._count ?? 0
  return <div className={s.page}>
    <header><h1>{page}</h1><div>
      {analytics && <select aria-label="Date range" value={days} onChange={e=>range(e.target.value)}>
        <option value="0">All time</option>{[7,30,90].map(d=><option key={d} value={d}>Last {d} days</option>)}</select>}
      {collection==='DARK_SEED' && <a href="/dark-seed" target="_blank" rel="noreferrer">View store ↗</a>}
      <button disabled={busy} onClick={()=>{edit(null);reload(n=>n+1)}}>Refresh</button>
      {catalog && <button className={s.primary} disabled={busy} onClick={()=>edit({})}>+ Add product</button>}
    </div></header>
    <div className={s.tabs}>{Object.entries(names).map(([key,label])=>
      <button key={key} disabled={busy} aria-pressed={key===collection} onClick={()=>{if(key!==collection){select(key);set(null);edit(null)}}}>{label}</button>)}</div>
    {error && <p role="alert">{error}</p>}
    {!data && !error && <p>Loading {names[collection]}…</p>}
    {data && <>
      <Metrics items={catalog ? {Products:products.length,Published:products.filter(p=>p.published).length,
        'Units available':sum(products,p=>p.stock),'Low stock (≤ 5)':products.filter(p=>p.stock<=5).length} :
        {Orders:orders.length,'Paid sales':money(gross),'Awaiting payment':open.length-paid.length,
          Customers:new Set(open.map(o=>o.customerId)).size}}/>
      {item && <ProductForm key={item.id??'new'} {...{item,collection,save,busy}} cancel={()=>edit(null)}/>}
      {catalog ? <Products {...{rows,edit}} orders={open}/> : analytics ? <>
        <Metrics items={{'Product views':count('Viewed'),'Cart additions':count('Added to cart'),
          'Checkout starts':count('Checkout started'),'Cancelled':orders.length-open.length,
          'Average paid order':money(paid.length?gross/paid.length:0),'Units ordered':sum(open.flatMap(o=>o.lines),l=>l.quantity)}}/>
        <h2>Product performance</h2>
        {products.filter(match).map(p=>{
          const lines = open.flatMap(o=>o.lines).filter(l=>l.productId===p.id)
          return <section key={p.id}>{p.sku} · {p.name} · {sum(lines,l=>l.quantity)} units · {money(sum(lines,l=>l.quantity*l.priceCents))} ordered</section>
        })}
        <h2>Latest activity · last 200 events</h2>
        {rows.map(a=><section key={a.id}>{date(a.createdAt)} · {a.action}<small>{products.find(p=>p.id===a.reference)?.name} {a.reference}</small></section>)}
      </> : <Orders {...{rows,save,busy}}/>}
      {!rows.length && <p>{query?'No matches.':'No records in this collection yet.'}</p>}
    </>}
  </div>
}
