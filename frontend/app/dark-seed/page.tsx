'use client'

import { useCommerce } from '@/lib/commerce-store'
import { CollectionCart, ProductPurchase } from '@/components/ui-layer/collection-cart'
import styles from './shop.module.css'

export default function DarkSeed() {
  const products = useCommerce(state => state.products)
  const loaded = useCommerce(state => state.loaded)
  return <main className={styles.shop}>
    <header><a href="/">PRVLG</a><a href="/">Create your own emblem ↗</a><CollectionCart/></header>
    <h1>Dark Seed</h1>
    <p>Ready to wear · {loaded ? products.length + ' pieces' : 'Loading…'}</p>
    {loaded && !products.length && <p>Our next release is coming soon.</p>}
    <div className={styles.grid}>{products.map(product=>
      <article key={product.id}>
        <img id={'item-'+product.id} src={product.image} alt={product.name}/>
        <h2>{product.name}</h2>
        <small>{product.sku} · {product.stock ? product.stock+' available' : 'Sold out'}</small>
        <p>{product.description}</p>
        <ProductPurchase id={product.id} getSource={()=>document.getElementById('item-'+product.id)?.getBoundingClientRect() ?? null}/>
      </article>)}</div>
  </main>
}
