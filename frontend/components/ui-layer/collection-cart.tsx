"use client";

import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowUpRight, Minus, Plus, ShoppingBag, X } from "lucide-react";
import { formatPrice, MAX_CART_QUANTITY, useCommerce } from "@/lib/commerce-store";
import { personalisationColorName, PERSONALISED_GARMENTS, type Personalisation } from "@/lib/personalisation";
import { wooCheckoutUrl } from "@/lib/woo-checkout";

function Quantity({ value, min = 1, max = MAX_CART_QUANTITY, label, onChange }: {
  value: number;
  min?: number;
  max?: number;
  label: string;
  onChange: (value: number) => void;
}) {
  return <div className="collection-quantity" role="group" aria-label={label}>
    <button type="button" aria-label={`Decrease ${label}`} disabled={value <= min} onClick={() => onChange(value - 1)}><Minus size={15} /></button>
    <output aria-live="polite">{value}</output>
    <button type="button" aria-label={`Increase ${label}`} disabled={value >= max} onClick={() => onChange(value + 1)}><Plus size={15} /></button>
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
  const remaining = MAX_CART_QUANTITY - inCart;
  const selected = Math.min(quantity, Math.max(1, remaining));
  if (!product) return null;

  async function addToCart() {
    const trigger = document.querySelector<HTMLButtonElement>("[data-rail-detail] [data-collection-cart-trigger]");
    const added = useCommerce.getState().add(id, selected);
    if (!added) return;
    setAdding(true);
    try {
      await flyToCart(getSource(), trigger?.getBoundingClientRect(), added);
    } finally {
      if (document.querySelector(".clothing-rail-screen")) useCommerce.getState().setDrawerOpen(true);
      setAdding(false);
    }
  }

  return <div className="collection-purchase">
    <div className="collection-purchase-price">
      <strong aria-live="polite" aria-atomic="true">{formatPrice(product.priceCents * selected)}</strong>
      {selected > 1 && <small>{formatPrice(product.priceCents)} each</small>}
    </div>
    <div className="collection-purchase-controls">
      {remaining > 0 && <Quantity label="quantity" value={selected} max={remaining} onChange={setQuantity} />}
      <button type="button" className="collection-primary" disabled={adding || remaining === 0} onClick={() => void addToCart()}>
        <ShoppingBag size={16} />{adding ? "Adding…" : remaining ? "Add to cart" : "Cart limit reached"}
      </button>
    </div>
  </div>;
}

function CartDrawer({ onPersonaliseAnother }: { onPersonaliseAnother?: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const { products, categories, quantities, personalised, setQuantity, setPersonalisedQuantity, add, setDrawerOpen } = useCommerce();
  const regular = products.filter(product => quantities[product.id] > 0);
  const custom = Object.entries(personalised);
  const lines: { id: string; name: string; image?: string; priceCents: number; quantity: number; configuration?: Personalisation }[] = [
    ...regular.map(product => ({ ...product, quantity: quantities[product.id] })),
    ...custom.map(([id, { configuration, quantity }]) => {
      const garment = PERSONALISED_GARMENTS[configuration.garment];
      return { id, name: `Personalised ${garment.name}`, image: garment.asset?.src, priceCents: garment.priceCents, configuration, quantity };
    }),
  ];
  const itemCount = lines.reduce((sum, line) => sum + line.quantity, 0);
  const subtotal = lines.reduce((sum, line) => sum + line.priceCents * line.quantity, 0);
  const checkout = custom.length ? null : wooCheckoutUrl(quantities);
  const related = Object.entries(categories)
    .map(([name, ids]) => ({
      name,
      matchesCart: lines.some(product => ids.includes(product.id)),
      products: products.filter(product => ids.includes(product.id) && !quantities[product.id]),
    }))
    .filter(category => category.products.length > 0)
    .sort((a, b) => Number(b.matchesCart) - Number(a.matchesCart))
    .slice(0, 2);

  useEffect(() => {
    const sheet = dialog.current;
    const returnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    sheet?.showModal();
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
        {lines.length ? <ul className="collection-lines">{lines.map(product => <li key={product.id}>
          {product.image ? <img src={product.image} alt="" /> : <span className="collection-line-placeholder"><ShoppingBag aria-hidden="true" size={22} /></span>}
          <div className="collection-line-details">
            <div className="collection-line-heading">
              <div><h3>{product.name}</h3><p>{formatPrice(product.priceCents)} each</p></div>
              <strong>{formatPrice(product.priceCents * product.quantity)}</strong>
            </div>
            {product.configuration && <PersonalisedDetails configuration={product.configuration} />}
            <div className="collection-line-actions">
              <Quantity label={`quantity for ${product.name}`} value={product.quantity} onChange={value => (product.configuration ? setPersonalisedQuantity : setQuantity)(product.id, value)} />
              <button type="button" className="collection-remove" aria-label={`Remove ${product.name}`} onClick={() => (product.configuration ? setPersonalisedQuantity : setQuantity)(product.id, 0)}>Remove</button>
            </div>
          </div>
        </li>)}</ul> : <p className="collection-empty">Your cart is empty.</p>}
        {!onPersonaliseAnother && related.length > 0 && <section className="collection-related" aria-label="Related products">
          <h3>Related products</h3>
          {related.map(category => <div key={category.name}><h4>{category.name}</h4><ul>{category.products.map(product => <li key={product.id}>
            <img src={product.image} alt="" />
            <div><span>{product.name}</span><small>{formatPrice(product.priceCents)}</small></div>
            <button type="button" aria-label={`Add ${product.name} to cart`} onClick={() => add(product.id, 1)}><Plus size={17} /></button>
          </li>)}</ul></div>)}
        </section>}
      </div>
      <footer>
        <div><span>Subtotal</span><strong>{formatPrice(subtotal)}</strong></div>
        {onPersonaliseAnother && <button type="button" className="collection-primary" onClick={() => {
          setDrawerOpen(false);
          onPersonaliseAnother();
        }}>Personalise another garment</button>}
        {checkout ? <a className="collection-primary" href={checkout}>Checkout <ArrowUpRight size={16} /></a> :
          <button type="button" className="collection-primary" disabled>Checkout</button>}
        {lines.length > 0 && !checkout && <p>{custom.length ? "Checkout for personalised garments is not available yet." : "Checkout is currently unavailable for this cart."}</p>}
      </footer>
    </div>
  </dialog>, document.body);
}

function PersonalisedDetails({ configuration }: { configuration: Personalisation }) {
  const { audience, style, fit, size, color, backDesign, emblemColor, logoColor, monogramColor } = configuration;
  return <div className="collection-personalised-details">
    <p>{audience} · {style} · {fit} fit · {size} · {personalisationColorName(color)}</p>
    <p>Back design: {backDesign === "prvlg" ? "PRVLG" : "Monogram"}</p>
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

export function CollectionCart({ onPersonaliseAnother }: { onPersonaliseAnother?: () => void } = {}) {
  const drawerOpen = useCommerce(state => state.drawerOpen);
  const setDrawerOpen = useCommerce(state => state.setDrawerOpen);
  useEffect(() => {
    if (!useCommerce.persist.hasHydrated()) void useCommerce.persist.rehydrate();
    return () => setDrawerOpen(false);
  }, [setDrawerOpen]);

  return <>
    <CartButton />
    {drawerOpen && <CartDrawer onPersonaliseAnother={onPersonaliseAnother} />}
  </>;
}
