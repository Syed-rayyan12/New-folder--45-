'use client'

import { useEffect, useState } from 'react'
import { CheckCircle2, ImagePlus, LoaderCircle } from 'lucide-react'
import { CustomerOrderDetails } from '@/components/ui-layer/customer-order-details'
import { RecordActions } from './record-actions'
import { RecordModal } from './record-modal'
import { dashboardRequest, useDashboardSearch } from './dashboard-data'
import { formatPrice as money } from '@/lib/commerce-store'
import { AUDIENCES } from '@/lib/personalisation'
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
  const [madeToOrder,setMode] = useState(Boolean(item.madeToOrder))
  const [categories,setCategories] = useState(item.categories ?? [])
  const [image, setImage] = useState(item.image ?? '')
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState('')
  const [uploadedName, setUploadedName] = useState('')
  async function uploadImage(file) {
    if (!file || uploading) return
    setUploadError('')
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) { setUploadError('Choose a JPEG, PNG or WebP image.'); return }
    if (file.size > 10 * 1024 * 1024) { setUploadError('Images must be 10 MB or smaller.'); return }
    setUploading(true)
    try {
      const result = await dashboardRequest('media/products', { method: 'POST', headers: { 'Content-Type': file.type }, body: file })
      setImage(result.url)
      setUploadedName(file.name)
    } catch (error) { setUploadError(error.message || 'Image upload failed.') }
    finally { setUploading(false) }
  }
  function submit(e) {
    e.preventDefault()
    if (uploading || !image) return
    const fields = Object.fromEntries(new FormData(e.currentTarget))
    save('products', item, { ...fields, image, collection, categories, madeToOrder, garment: fields.garment || null,
      stock: madeToOrder ? (item.stock ?? 0) : Number(fields.stock),
      priceCents: Math.round(Number(fields.price)*100), published: !!fields.published, previewOnly: !!fields.previewOnly })
  }
  return <form className={`${s.form} ${s.productForm}`} onSubmit={submit}>
    <label className={s.fullField}>Product name<input required name="name" defaultValue={item.name} maxLength={120}/></label>
    <label>SKU<input name="sku" required pattern="[A-Za-z0-9._\-]+" defaultValue={item.sku} maxLength={64}/></label>
    <label>Price (£)<input name="price" required type="number" min=".01" step=".01" max="100000" defaultValue={item.priceCents / 100 || ''}/></label>
    <fieldset className={s.categoryField}><legend>Categories</legend>
      <div className={s.categoryOptions}>
      {AUDIENCES.map(name=><label key={name}><span><input type="checkbox" checked={categories.includes(name)}
        onChange={ev=>setCategories(ev.target.checked?[...categories,name]:categories.filter(c=>c!==name))}/> {name}</span></label>)}
      </div>
    </fieldset>
    {custom && <label>Inventory<select value={madeToOrder?'made':'stock'} onChange={ev=>setMode(ev.target.value==='made')}>
      <option value="stock">Track available blanks</option><option value="made">Made to order</option>
    </select></label>}
    {madeToOrder ? <p>Orders do not deduct stock. Any existing count is kept for later.</p> :
      <label className={s.fullField}>Available stock<input name="stock" required type="number" min="0" max="1000000" defaultValue={item.stock ?? 0}/></label>}
    {custom && <label>Garment template<select name="garment" defaultValue={item.garment}>{['T-shirts','Hoodies','Sweatshirts','Bottoms'].map(g=><option key={g}>{g}</option>)}</select></label>}
    <div className={s.fullField}>
      <label className={s.imagePicker} aria-busy={uploading} data-disabled={uploading || busy || undefined}>
        <input type="file" aria-label="Product image" accept="image/jpeg,image/png,image/webp" disabled={uploading || busy} onChange={event => {
          const file = event.target.files?.[0]
          event.target.value = ''
          void uploadImage(file)
        }} />
        {image ? <img src={image} alt="Product image preview" /> : <span className={s.imagePickerIcon}><ImagePlus size={25} aria-hidden="true" /></span>}
        <span className={s.imagePickerCopy}>
          <strong>{uploading ? 'Uploading image…' : image ? 'Replace product image' : 'Upload product image'}</strong>
          <small>{uploadedName || 'JPEG, PNG or WebP · Up to 10 MB'}</small>
        </span>
        {uploading && <LoaderCircle className={s.uploadSpinner} size={20} aria-hidden="true" />}
        {!uploading && uploadedName && !uploadError && <CheckCircle2 size={19} className={s.uploadSuccess} aria-label="Image uploaded" />}
      </label>
      {uploadError && <p className={s.uploadMessage} role="alert">{uploadError}</p>}
      {uploadedName && !uploading && !uploadError && <p className={s.uploadMessage} role="status">Image uploaded successfully.</p>}
    </div>
    <label className={s.fullField}>Description<textarea name="description" rows={3} maxLength={1000} defaultValue={item.description}/></label>
    <fieldset className={s.categoryField}><legend>Visibility</legend><div className={s.categoryOptions}>
      <label><span><input type="checkbox" name="published" defaultChecked={item.published}/> Published</span></label>
      <label><span><input type="checkbox" name="previewOnly" defaultChecked={item.previewOnly}/> Coming soon</span></label>
    </div></fieldset>
    <div className={s.productFormActions}><button type="button" onClick={cancel}>Cancel</button><button className={s.primary} disabled={busy || uploading || !categories.length || !image}>Save product</button></div>
  </form>
}

function Products({ rows, open }) {
  return <div className={s.scroll}><table><thead><tr>{['Product ID', 'Product', 'SKU', 'Price', 'Stock', 'Visibility', 'Actions'].map(label => <th key={label}>{label}</th>)}</tr></thead>
    <tbody>{rows.map(product => <tr key={product.id}>
      <td>{product.reference}</td>
      <td><div className={s.item}><img alt="" src={product.image} /><div>{product.name}<small>{product.garment}</small></div></div></td>
      <td>{product.sku}<small>{product.categories.join(' / ')}</small></td><td>{money(product.priceCents)}</td>
      <td>{product.madeToOrder ? 'Made to order' : product.stock}</td>
      <td>{product.published ? product.previewOnly ? 'Coming soon' : 'Published' : 'Draft'}</td>
      <td><RecordActions label={'Actions for ' + product.name} actions={['View', 'Edit', 'Delete'].map(mode => ({ label: mode, onSelect: () => open(mode, product) }))} /></td>
    </tr>)}</tbody>
  </table></div>
}

function OrderDetails({ order }) {
  return <CustomerOrderDetails order={order} admin />
}

function OrderForm({ order, save, busy }) {
  const awaitingEmblem = order.status === 'Pending' && order.lines.some(line =>
    line.configuration && line.configuration.includeEmblem !== false && !line.printSeed && !line.journey?.finalSeed)
  return <form className={s.form} onSubmit={event => {
    event.preventDefault()
    const fields = Object.fromEntries(new FormData(event.currentTarget))
    save('orders', order, { ...fields, paid: !!fields.paid })
  }}>
    {awaitingEmblem && <p>Assign the final emblem before moving this order to production.</p>}
    <label>Status<select name="status" defaultValue={order.status}>{[order.status, ...next[order.status]].map(status =>
      <option key={status} disabled={status === 'Processing' && awaitingEmblem}>{status}</option>)}</select></label>
    <label>Tracking reference<input name="tracking" defaultValue={order.tracking} /></label>
    <label><input name="paid" type="checkbox" defaultChecked={order.paid} /> Payment received</label>
    <button disabled={busy} className={s.primary}>Update order</button>
  </form>
}

export function CollectionPage({ page = 'Collection' }) {
  const [collection, select] = useState(page === 'Collection' ? 'DARK_SEED' : 'CUSTOM')
  const [category, setCategory] = useState('')
  const [data, setData] = useState(null)
  const [action, setAction] = useState(null)
  const [revision, reload] = useState(0)
  const [busy, working] = useState(false)
  const [error, fail] = useState('')
  const [modalError, setModalError] = useState('')
  const query = useDashboardSearch().trim().toLowerCase()
  const catalog = page === 'Collection'
  const resource = catalog ? 'products' : 'orders'

  useEffect(() => {
    const controller = new AbortController()
    setData(null)
    fail('')
    dashboardRequest('store/' + collection, { signal: controller.signal })
      .then(result => { if (!controller.signal.aborted) setData(result) })
      .catch(err => { if (!controller.signal.aborted) fail(err.message) })
    return () => controller.abort()
  }, [collection, revision])

  const open = (mode, record) => {
    setModalError('')
    setAction({ mode, record })
  }

  async function change(path, record, method, values) {
    working(true)
    setModalError('')
    try {
      await dashboardRequest(path + (record.id ? '/' + record.id : ''), {
        method, ...(values && { headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...values, updatedAt: record.updatedAt }) }),
      })
      setAction(null)
      reload(number => number + 1)
    } catch (err) { setModalError(err.message) }
    finally { working(false) }
  }

  function save(path, record, values) {
    if (path === 'orders' && values.status === 'Cancelled' && record.status !== 'Cancelled') {
      open('Cancel', { ...record, pendingUpdate: values })
      return
    }
    return change(path, record, record.id ? 'PATCH' : 'POST', values)
  }

  const { products = [], orders = [] } = data ?? {}
  const filtered = products.filter(product => !category || product.categories.includes(category))
  const rows = (catalog ? filtered : orders).filter(record => JSON.stringify(record).toLowerCase().includes(query))
  return <div className={s.page}>
    <header><h1>{page}</h1><div>
      {catalog && <select aria-label="Filter category" value={category} onChange={event => setCategory(event.target.value)}>
        <option value="">All categories</option>{AUDIENCES.map(value => <option key={value}>{value}</option>)}</select>}
      <button disabled={busy} onClick={() => reload(number => number + 1)}>Refresh</button>
      {catalog && <button className={s.primary} onClick={() => open('Add', {})}>Add product</button>}
    </div></header>
    <div className={s.tabs}>{Object.entries(names).filter(([key]) => !catalog || key === 'DARK_SEED').map(([key, label]) => <button key={key}
      aria-pressed={collection === key} onClick={() => select(key)}>{label}</button>)}</div>
    {error && <p role="alert">{error}</p>}
    {!data && !error && <p>Loading {names[collection]}…</p>}
    {data && <>
      {catalog && <Metrics items={{ 'Units available': sum(filtered, product => product.madeToOrder ? 0 : product.stock) }} />}
      {catalog ? <Products rows={rows} open={open} /> : <div className={s.scroll}><table>
        <thead><tr><th>Order</th><th>Customer</th><th>Date</th><th>Status</th><th>Total</th><th>Actions</th></tr></thead>
        <tbody>{rows.map(order => <tr key={order.id}><td>{order.reference}</td><td>{order.name}</td>
          <td>{date(order.createdAt)}</td><td>{order.status}</td><td>{money(order.totalCents)}</td>
          <td><RecordActions label={'Actions for order ' + order.reference} actions={['View', 'Edit', 'Delete'].map(mode => ({ label: mode, onSelect: () => open(mode, order) }))} /></td>
        </tr>)}</tbody>
      </table></div>}
      {!rows.length && <p>{query ? 'No matching records.' : catalog ? 'No products in this collection yet.' : 'No orders in this collection yet.'}</p>}
    </>}
    {action && <RecordModal wide={action.mode === 'View' && !catalog} title={action.mode + (catalog ? ' product' : ' order')} onClose={() => { if (!busy) setAction(null) }}>
      {modalError && <p role="alert">{modalError}</p>}
      {catalog && (action.mode === 'Add' || action.mode === 'Edit') && <ProductForm item={action.record} collection={collection} save={save} busy={busy} cancel={() => setAction(null)} />}
      {!catalog && action.mode === 'Edit' && <OrderForm order={action.record} save={save} busy={busy} />}
      {!catalog && action.mode === 'View' && <OrderDetails order={action.record} />}
      {catalog && action.mode === 'View' && <dl>
        <dt>Product ID</dt><dd>{action.record.reference}</dd><dt>Product</dt><dd>{action.record.name}</dd><dt>SKU</dt><dd>{action.record.sku}</dd>
        <dt>Price</dt><dd>{money(action.record.priceCents)}</dd><dt>Categories</dt><dd>{action.record.categories.join(', ')}</dd>
        <dt>Inventory</dt><dd>{action.record.madeToOrder ? 'Made to order' : action.record.stock}</dd>
        <dt>Garment</dt><dd>{action.record.garment || '—'}</dd>
        <dt>Visibility</dt><dd>{action.record.published ? action.record.previewOnly ? 'Coming soon' : 'Published' : 'Draft'}</dd>
        <dt>Description</dt><dd>{action.record.description || '—'}</dd>
      </dl>}
      {action.mode === 'Delete' && <>
        <p>{catalog ? 'Permanently delete ' + action.record.name + '?' : 'Permanently delete this cancelled, unpaid order?'}</p>
        <button type="button" disabled={busy} onClick={() => void change(resource, action.record, 'DELETE')}>Delete</button>
      </>}
      {action.mode === 'Cancel' && <>
        <p>Cancel this order and return reserved units to stock?</p>
        <button type="button" disabled={busy} onClick={() => void change('orders', action.record, 'PATCH', action.record.pendingUpdate)}>Cancel order</button>
      </>}
    </RecordModal>}
  </div>
}
