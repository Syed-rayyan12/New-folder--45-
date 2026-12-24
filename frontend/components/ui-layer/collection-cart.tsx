"use client";

import { requireCustomer } from '@/components/auth/customer-menu'

import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowUpRight, Minus, Plus, ShoppingBag, X } from "lucide-react";
import { type CartLine, formatPrice, MAX_CART_QUANTITY, useCommerce } from "@/lib/commerce-store";
import { personalisationColorName, PERSONALISED_GARMENTS, type Personalisation } from "@/lib/personalisation";
import { available, loadCart, loadCatalog } from "@/lib/commerce-store";
import { EmblemArt } from "../emblem-art";

function Quantity({ value, min = 1, max = MAX_CART_QUANTITY, label, onChange, disabled = false }: {
  value: number;
  min?: number;
  disabled?: boolean;
  max?: number;
  label: string;
  onChange: (value: number) => void;
}) {
  return <div className="collection-quantity" role="group" aria-label={label}>
    <button type="button" aria-label={`Decrease ${label}`} disabled={disabled || value <= min} onClick={() => onChange(value - 1)}><Minus size={15} /></button>
    <output aria-live="polite">{value}</output>
    <button type="button" aria-label={`Increase ${label}`} disabled={disabled || value >= max} onClick={() => onChange(value + 1)}><Plus size={15} /></button>
  </div>;
}

async function flyToCart(from: DOMRect | null, to: DOMRect | undefined, quantity: number) {
  if (!from || !to || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const token = document.createElement("span");
  token.className = "collection-cart-flight";
  token.setAttribute("aria-hidden", "true");
  token.textContent = `+${quantity}`;
  const x = from.left + from.width / 2;
  const y = from.top + from.height / 2;
  const dx = to.left + to.width / 2 - x;
  const dy = to.top + to.height / 2 - y;
  token.style.left = `${x}px`;
  token.style.top = `${y}px`;
  document.body.append(token);
  try {
    await token.animate([
      { transform: "translate(-50%, -50%) perspective(500px) rotateY(-30deg) scale(.7)", opacity: 0 },
      { transform: `translate(calc(-50% + ${dx * .42}px), calc(-50% + ${dy * .5 - 48}px)) perspective(500px) translateZ(100px) rotateY(35deg)`, opacity: 1, offset: .48 },
      { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) perspective(500px) rotateY(0deg) scale(.45)`, opacity: 1 },
    ], { duration: 660, easing: "cubic-bezier(.25,.65,.35,1)" }).finished;
  } catch {
    // An interrupted animation still leaves the item in the cart.
  } finally {
    token.remove();
  }
}

export function ProductPurchase({ id, getSource }: { id: string; getSource: () => DOMRect | null }) {
  const product = useCommerce(state => state.products.find(item => item.id === id));
  const inCart = useCommerce(state => state.quantities[id] ?? 0);
  const [quantity, setQuantity] = useState(1);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState("");
  const remaining = Math.max(0,Math.min(available(product),MAX_CART_QUANTITY) - inCart);
  const selected = Math.min(quantity, Math.max(1, remaining));
  if (!product) return null;

  async function addToCart() {
    if (!await requireCustomer()) return
    setAdding(true);
    setError('');
    try {
      const trigger = document.querySelector<HTMLButtonElement>("[data-rail-detail] [data-collection-cart-trigger]");
      const added = await useCommerce.getState().add(id, selected);
      if (!added) { setError(useCommerce.getState().cartError || 'Could not add this item.'); return; }
      await flyToCart(getSource(), trigger?.getBoundingClientRect(), added);
      useCommerce.getState().setDrawerOpen(true);
    } finally {
      setAdding(false);
    }
  }

  return <div className="collection-purchase">
    <p className="collection-product-inventory">SKU {product.sku} ? {product.stock} in stock</p>
    <div className="collection-purchase-price">
      <strong aria-live="polite" aria-atomic="true">{formatPrice(product.priceCents * selected)}</strong>
      {selected > 1 && <small>{formatPrice(product.priceCents)} each</small>}
    </div>
    {error && <p role="alert">{error}</p>}
    <div className="collection-purchase-controls">
      {remaining > 0 && <Quantity label="quantity" value={selected} max={remaining} onChange={setQuantity} />}
      <button type="button" className="collection-primary" disabled={adding || remaining === 0} onClick={() => void addToCart()}>
        <ShoppingBag size={16} />{adding ? "Adding…" : remaining ? "Add to cart" : "No more stock"}
      </button>
    </div>
  </div>;
}

type CartProps = { onPersonaliseAnother?: () => void; onEdit?: (line: CartLine) => void };

function CartDrawer({ onPersonaliseAnother, onEdit }: CartProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const { products, categories, quantities, cartItems, cartLoading, cartError, setQuantity, setPersonalisedQuantity, add, setDrawerOpen } = useCommerce();
  const lines = (cartItems ?? []).map(item => {
    const garment = item.configuration ? PERSONALISED_GARMENTS[item.configuration.garment] : null;
    const product = products.find(product => product.id === item.productId);
    return { ...item, image: garment?.asset?.src || product?.image || item.image };
  });
  const itemCount = lines.reduce((sum, line) => sum + line.quantity, 0);
  const subtotal = lines.reduce((sum, line) => sum + line.priceCents * line.quantity, 0);
  const overStock = lines.some(line =>
    lines.filter(item => item.productId === line.productId).reduce((sum, item) => sum + item.quantity, 0) > line.available
  );
  const related = Object.entries(categories)
    .map(([name, ids]) => ({
      name,
      matchesCart: lines.some(product => ids.includes(product.id)),
      products: products.filter(product => ids.includes(product.id) && product.stock > 0 && !quantities[product.id]),
    }))
    .filter(category => category.products.length > 0)
    .sort((a, b) => Number(b.matchesCart) - Number(a.matchesCart))
    .slice(0, 2);

  useEffect(() => {
    const sheet = dialog.current;
    const returnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    sheet?.showModal();
    void loadCatalog().catch(() => {});
    void loadCart();
    return () => {
      if (sheet?.open) sheet.close();
      returnFocus?.focus({ preventScroll: true });
    };
  }, []);

  return createPortal(<dialog ref={dialog} data-collection-cart className="collection-sheet" aria-labelledby={titleId}
    onCancel={event => { event.preventDefault(); setDrawerOpen(false); }}
    onClick={event => { if (event.target === event.currentTarget) setDrawerOpen(false); }}>
    <div className="collection-sheet-inner">
      <header>
        <div><h2 id={titleId}>Your cart</h2><p>{itemCount} {itemCount === 1 ? "item" : "items"}</p></div>
        <button type="button" aria-label="Close cart" onClick={() => setDrawerOpen(false)}><X size={19} /></button>
      </header>
      <div className="collection-sheet-body">
        {cartError && <p role="alert">{cartError}</p>}
        {cartLoading && <p role="status">Updating cart...</p>}
        {lines.length ? <ul className="collection-lines">{lines.map(product => <li key={product.id}>
          {product.image ? <img src={product.image} alt="" /> : <span className="collection-line-placeholder"><ShoppingBag aria-hidden="true" size={22} /></span>}
          <div className="collection-line-details">
            <div className="collection-line-heading">
              <div><h3>{product.name}</h3><p>{formatPrice(product.priceCents)} each</p></div>
              <strong>{formatPrice(product.priceCents * product.quantity)}</strong>
            </div>
            {product.configuration && <PersonalisedDetails configuration={product.configuration} />}
            <div className="collection-line-actions">
              <Quantity label={`quantity for ${product.name}`} value={product.quantity} disabled={cartLoading} max={Math.max(1, Math.min(99, product.available - lines.filter(line => line.productId === product.productId && line.id !== product.id).reduce((sum, line) => sum + line.quantity, 0)))} onChange={value => (product.configuration ? setPersonalisedQuantity : setQuantity)(product.id, value)} />
              {product.configuration && <button type="button" className="collection-remove" disabled={cartLoading}
                aria-label={`Edit ${product.name}`} onClick={() => {
                  setDrawerOpen(false);
                  if (onEdit) onEdit(product);
                  else location.assign('/collection?tab=custom&edit=' + encodeURIComponent(product.lineKey));
                }}>Edit</button>}
              <button type="button" className="collection-remove" aria-label={`Remove ${product.name}`} disabled={cartLoading} onClick={() => (product.configuration ? setPersonalisedQuantity : setQuantity)(product.id, 0)}>Remove</button>
            </div>
          </div>
        </li>)}</ul> : <p className="collection-empty">Your cart is empty.</p>}
        {!onPersonaliseAnother && related.length > 0 && <section className="collection-related" aria-label="Related products">
          <h3>Related products</h3>
          {related.map(category => <div key={category.name}><h4>{category.name}</h4><ul>{category.products.map(product => <li key={product.id}>
            <img src={product.image} alt="" />
            <div><span>{product.name}</span><small>{formatPrice(product.priceCents)}</small></div>
            <button type="button" aria-label={`Add ${product.name} to cart`} disabled={cartLoading} onClick={async () => { if (await requireCustomer()) await add(product.id, 1); else setDrawerOpen(false) }}><Plus size={17} /></button>
          </li>)}</ul></div>)}
        </section>}
      </div>
      <footer>
        <div><span>Subtotal</span><strong>{formatPrice(subtotal)}</strong></div>
        {onPersonaliseAnother && <button type="button" className="collection-primary" onClick={() => {
          setDrawerOpen(false);
          onPersonaliseAnother();
        }}>Personalise another garment</button>}
        <button type="button" className="collection-primary" disabled={cartLoading || overStock || !lines.length} onClick={()=>{
          setDrawerOpen(false);
          window.location.assign("/checkout");
        }}>Checkout <ArrowUpRight size={16}/></button>
        {overStock && <p>Some items or quantities are unavailable. Reduce the quantity or remove the item.</p>}
      </footer>
    </div>
  </dialog>, document.body);
}

function PersonalisedDetails({ configuration }: { configuration: Personalisation }) {
  const { audience, style, fit, size, color, backDesign, emblemColor, logoColor, monogramColor } = configuration;
  return <div className="collection-personalised-details">
    {configuration.includeEmblem && <>
      <EmblemArt seed={-configuration.emblemSeed} ink={configuration.emblemColor} size={60}/>
      <p>{configuration.garment === 'Bottoms' ? 'Left leg' : 'Left arm'} · Heritage emblem #{configuration.emblemSeed}</p>
    </>}
    <p>{audience} · {style} · {fit} fit · {size} · {personalisationColorName(color)}</p>
    <p>Front branding: {(configuration.frontDesign ?? (backDesign === 'monogram' ? 'prvlg' : 'monogram')) === 'prvlg' ? 'PRVLG logo' : 'Monogram'}</p>
    <p>Back design: {backDesign === "none" ? "None" : backDesign === "prvlg" ? "PRVLG" : "Monogram"}</p>
    <p>Emblem {emblemColor.toUpperCase()} · Logo {logoColor.toUpperCase()} · Monogram {monogramColor.toUpperCase()}</p>
  </div>;
}

export function CartButton() {
  const count = useCommerce(state => Object.values(state.quantities).reduce((sum, value) => sum + value, 0)
    + Object.values(state.personalised).reduce((sum, line) => sum + line.quantity, 0));
  const drawerOpen = useCommerce(state => state.drawerOpen);
  const setDrawerOpen = useCommerce(state => state.setDrawerOpen);
  return <button type="button" className="collection-cart-trigger" data-collection-cart-trigger aria-haspopup="dialog" aria-expanded={drawerOpen}
    aria-label={`Open cart, ${count} ${count === 1 ? "item" : "items"}`} onClick={() => setDrawerOpen(true)}>
    <ShoppingBag aria-hidden="true" size={23} strokeWidth={1.6} />
    {count > 0 && <span className="collection-cart-count" aria-hidden="true">{count}</span>}
  </button>;
}

export function CollectionCart({ onPersonaliseAnother, onEdit }: CartProps = {}) {
  const drawerOpen = useCommerce(state => state.drawerOpen);
  const setDrawerOpen = useCommerce(state => state.setDrawerOpen);
  const [failed,fail] = useState(false);
  function refresh(){
    fail(false);
    void loadCatalog().catch(()=>fail(true));
  }
  useEffect(() => {
    refresh();
    if (new URLSearchParams(location.search).get("cart") === "open") setDrawerOpen(true);
    void loadCart();
    const refreshCart = () => { void loadCart(); };
    window.addEventListener("focus", refresh);
    window.addEventListener("focus", refreshCart);
    window.addEventListener("prvlg-auth", refreshCart);
    return () => { window.removeEventListener("focus", refresh); window.removeEventListener("focus", refreshCart); window.removeEventListener("prvlg-auth", refreshCart); setDrawerOpen(false); };
  }, [setDrawerOpen]);

  return <>
    {failed && <button style={{position:"fixed",top:90,right:25,zIndex:99}} onClick={refresh}>Retry loading store</button>}
    <CartButton />
    {drawerOpen && <CartDrawer onEdit={onEdit} onPersonaliseAnother={onPersonaliseAnother} />}
  </>;
}
