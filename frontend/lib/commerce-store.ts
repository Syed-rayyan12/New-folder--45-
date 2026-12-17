import { create } from "zustand";
import { persist } from "zustand/middleware";
import { COLLECTION_CATEGORIES, COLLECTION_PRODUCTS, type CollectionProduct } from "./collection-products";
import { personalisationSchema, type Personalisation } from "./personalisation";

export const MAX_CART_QUANTITY = 99;
export const formatPrice = (cents: number) =>
  new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP" }).format(cents / 100);

const products = COLLECTION_PRODUCTS.map(product => ({ ...product, tag: formatPrice(product.priceCents) }));
type PersonalisedLine = { productId: string; configuration: Personalisation; quantity: number };
export type StoreProduct = CollectionProduct & {
  collection: "CUSTOM" | "DARK_SEED"; stock: number; sku: string; garment: string | null
};
export function track(productId: string, action: string) {
  void fetch("/api/store/activity", {method:"POST", headers:{"Content-Type":"application/json"},
    body:JSON.stringify({productId,action}),keepalive:true}).catch(()=>{});
}
export async function loadCatalog() {
  const result = await fetch("/api/store/products",{cache:"no-store"});
  if (!result.ok) throw Error("The store is unavailable.");
  const catalog: StoreProduct[] = await result.json();
  const ready = catalog.filter(p=>p.collection==="DARK_SEED").map(p=>({
    ...products.find(item=>item.id===p.id), ...p, tag:formatPrice(p.priceCents)
  }));
  const quantities = Object.fromEntries(Object.entries(useCommerce.getState().quantities)
    .filter(([id])=>ready.some(p=>p.id===id)));
  useCommerce.setState({products:ready, catalog, quantities, loaded:true,
    categories:{...COLLECTION_CATEGORIES,"Dark Seed":ready.map(p=>p.id)}});
}

type Commerce = {
  products: StoreProduct[];
  catalog: StoreProduct[];
  loaded: boolean;
  categories: Record<string, string[]>;
  quantities: Record<string, number>;
  personalised: Record<string, PersonalisedLine>;
  drawerOpen: boolean;
  setDrawerOpen: (open: boolean) => void;
  add: (id: string, quantity: number) => number;
  setQuantity: (id: string, quantity: number) => void;
  addPersonalised: (configuration: Personalisation, productId: string) => boolean;
  setPersonalisedQuantity: (id: string, quantity: number) => void;
};

export const useCommerce = create<Commerce>()(persist((set, get) => ({
  products: [], catalog: [], loaded:false,
  categories: COLLECTION_CATEGORIES,
  quantities: {},
  personalised: {},
  drawerOpen: false,
  setDrawerOpen: drawerOpen => set({ drawerOpen }),
  add: (id, quantity) => {
    if (!Number.isSafeInteger(quantity) || quantity < 1 || !get().products.some(product => product.id === id)) return 0;
    const current = get().quantities[id] ?? 0;
    const added = Math.min(quantity, MAX_CART_QUANTITY - current);
    if (added > 0) get().setQuantity(id, current + added);
    return added;
  },
  setQuantity: (id, quantity) => {
    if (!Number.isSafeInteger(quantity) || !get().products.some(product => product.id === id)) return;
    track(id, !quantity ? "Removed from cart" : quantity > (get().quantities[id] ?? 0) ? "Added to cart" : "Cart updated");
    set(({ quantities }) => {
      const next = { ...quantities };
      if (quantity > 0) next[id] = Math.min(quantity, MAX_CART_QUANTITY);
      else delete next[id];
      return { quantities: next };
    });
  },
  addPersonalised: (configuration, productId) => {
    const parsed = personalisationSchema.safeParse(configuration);
    if (!parsed.success) return false;
    const id = JSON.stringify([productId,parsed.data]);
    const quantity = get().personalised[id]?.quantity ?? 0;
    if (quantity >= MAX_CART_QUANTITY) return false;
    set(state => ({ personalised: { ...state.personalised, [id]: { productId, configuration: parsed.data, quantity: quantity + 1 } } }));
    track(productId, "Added to cart");
    return true;
  },
  setPersonalisedQuantity: (id, quantity) => {
    const line = get().personalised[id];
    if (!line || !Number.isSafeInteger(quantity)) return;
    track(line.productId, quantity ? "Cart updated" : "Removed from cart");
    set(({ personalised }) => {
      const next = { ...personalised };
      if (quantity > 0) next[id] = { ...line, quantity: Math.min(quantity, MAX_CART_QUANTITY) };
      else delete next[id];
      return { personalised: next };
    });
  },
}), {
  name: "prvlg-collection-cart",
  partialize: ({ quantities, personalised }) => ({ quantities, personalised }),
  merge: (saved, current) => {
    const persisted = saved as Partial<Commerce> | undefined;
    const quantities = persisted?.quantities;
    const entries = Object.keys(quantities ?? {}).flatMap(id => {
      const quantity = quantities?.[id];
      return typeof quantity === "number" && Number.isSafeInteger(quantity) && quantity > 0
        ? [[id, Math.min(quantity, MAX_CART_QUANTITY)] as const]
        : [];
    });
    const personalised: Record<string, PersonalisedLine> = {};
    for (const line of Object.values(persisted?.personalised ?? {})) {
      const parsed = personalisationSchema.safeParse(line?.configuration);
      if (!parsed.success || !Number.isSafeInteger(line?.quantity) || line.quantity < 1) continue;
      const productId = line.productId ?? ({"T-shirts":"custom-t-shirt",Hoodies:"custom-hoodie",Sweatshirts:"custom-sweater",Bottoms:"custom-bottoms"})[parsed.data.garment];
      personalised[JSON.stringify([productId,parsed.data])] = { productId, configuration: parsed.data, quantity: Math.min(line.quantity, MAX_CART_QUANTITY) };
    }
    return { ...current, quantities: Object.fromEntries(entries), personalised };
  },
  skipHydration: true,
}));
