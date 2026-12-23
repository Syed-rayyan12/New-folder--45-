import { create } from "zustand";
import { COLLECTION_CATEGORIES, COLLECTION_PRODUCTS, type CollectionProduct } from "./collection-products";
import { AUDIENCES, PERSONALISED_GARMENTS, personalisationSchema, type Personalisation } from "./personalisation";

export const MAX_CART_QUANTITY = 99;
export const formatPrice = (cents: number) =>
  new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP" }).format(cents / 100);

const products = COLLECTION_PRODUCTS.map(product => ({ ...product, tag: formatPrice(product.priceCents) }));
type PersonalisedLine = { productId: string; configuration: Personalisation; quantity: number };
export type StoreProduct = CollectionProduct & {
  collection: "CUSTOM" | "DARK_SEED"; stock: number; sku: string; garment: string | null
  categories: Personalisation["audience"][]; madeToOrder: boolean; previewOnly: boolean
};
export const available = (item?:StoreProduct) => item?.previewOnly ? 0 : item?.madeToOrder ? MAX_CART_QUANTITY : (item?.stock ?? 0);
export async function loadCatalog() {
  const [storeResponse, customResponse] = await Promise.all([
    fetch("/api/store/products", { cache: "no-store" }),
    fetch("/api/customize", { cache: "no-store" }),
  ]);
  if (!storeResponse.ok || !customResponse.ok) throw Error("The store is unavailable.");
  const catalogueProducts: StoreProduct[] = await storeResponse.json();
  const templates: StoreProduct[] = await customResponse.json();
  const catalog = [...catalogueProducts, ...templates.map(template => ({
    ...template, image: PERSONALISED_GARMENTS[template.garment as Personalisation["garment"]]?.asset?.src ?? "",
  }))];
  const ready = catalog.filter(p=>p.collection==="DARK_SEED").map(p=>({
    ...products.find(item=>item.id===p.id || item.image===p.image), ...p, tag:formatPrice(p.priceCents)
  }));
  const groups = Object.fromEntries(AUDIENCES.map(category=>[category,ready.filter(p=>p.categories.includes(category)).map(p=>p.id)]));
  useCommerce.setState({products:ready, catalog, loaded:true,
    categories:{...groups,...COLLECTION_CATEGORIES,"Dark Seed":ready.map(p=>p.id)}});
}

export type CartLine = {
  lineKey: string;
  id: string; productId: string; name: string; quantity: number; priceCents: number;
  image?: string; available: number; configuration?: Personalisation;
};

type Commerce = {
  products: StoreProduct[];
  catalog: StoreProduct[];
  loaded: boolean;
  categories: Record<string, string[]>;
  quantities: Record<string, number>;
  personalised: Record<string, PersonalisedLine>;
  cartItems: CartLine[];
  cartLoaded: boolean;
  cartLoading: boolean;
  cartError: string;
  drawerOpen: boolean;
  setDrawerOpen: (open: boolean) => void;
  add: (id: string, quantity: number) => Promise<number>;
  setQuantity: (id: string, quantity: number) => Promise<void>;
  addPersonalised: (configuration: Personalisation, productId: string, original?: CartLine) => Promise<boolean>;
  setPersonalisedQuantity: (id: string, quantity: number) => Promise<void>;
};

function applyCart(data: { items: Array<Omit<CartLine, 'id'>> }) {
  const quantities: Record<string, number> = {};
  const personalised: Record<string, PersonalisedLine> = {};
  const cartItems: CartLine[] = [];
  for (const item of data.items) {
    if (!item.configuration) {
      quantities[item.productId] = item.quantity;
      cartItems.push({ ...item, id: item.productId, configuration: undefined });
      continue;
    }
    const configuration = personalisationSchema.safeParse(item.configuration);
    if (!configuration.success) continue;
    const id = JSON.stringify([item.productId, configuration.data]);
    personalised[id] = { productId: item.productId, configuration: configuration.data, quantity: item.quantity };
    cartItems.push({ ...item, id, configuration: configuration.data });
  }
  useCommerce.setState({ quantities, personalised, cartItems, cartLoaded: true, cartError: '' });
}

let pending: Promise<unknown> = Promise.resolve();
function enqueue<T>(request: () => Promise<T>) {
  const next = pending.then(request);
  pending = next.catch(() => undefined);
  return next;
}

export function loadCart() {
  return enqueue(async () => {
    useCommerce.setState({ cartLoading: true });
    try {
      const response = await fetch('/api/cart', { cache: 'no-store' });
      if (response.status === 401) { applyCart({ items: [] }); return; }
      if (!response.ok) throw new Error('Could not load your cart.');
      applyCart(await response.json());
    } catch (error) {
      useCommerce.setState({ cartError: error instanceof Error ? error.message : 'Could not load your cart.' });
    } finally {
      useCommerce.setState({ cartLoading: false });
    }
  });
}

async function updateCart(method: 'POST' | 'PATCH', productId: string, quantity: number, configuration?: Personalisation, replaceKey?: string) {
  return enqueue(async () => {
    useCommerce.setState({ cartLoading: true, cartError: '' });
    try {
      const response = await fetch('/api/cart', {
        method, headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ productId, quantity, configuration, replaceKey }),
      });
      const data = await response.json();
      if (!response.ok) {
        if (response.status === 401) applyCart({ items: [] });
        throw new Error(data.error || 'Could not update your cart.');
      }
      applyCart(data);
      return true;
    } catch (error) {
      useCommerce.setState({ cartError: error instanceof Error ? error.message : 'Could not update your cart.' });
      return false;
    } finally {
      useCommerce.setState({ cartLoading: false });
    }
  });
}

export const useCommerce = create<Commerce>()((set, get) => ({
  products: [], catalog: [], loaded: false, categories: COLLECTION_CATEGORIES,
  quantities: {}, personalised: {}, cartItems: [], cartLoaded: false, cartLoading: false, cartError: '', drawerOpen: false,
  setDrawerOpen: drawerOpen => set({ drawerOpen }),
  add: async (id, quantity) => {
    if (!Number.isSafeInteger(quantity) || quantity < 1) return 0;
    return await updateCart('POST', id, quantity) ? quantity : 0;
  },
  setQuantity: async (id, quantity) => {
    await updateCart('PATCH', id, quantity);
  },
  addPersonalised: async (configuration, productId, original) => {
    const parsed = personalisationSchema.safeParse(configuration);
    return parsed.success ? updateCart(original ? 'PATCH' : 'POST', productId, original?.quantity ?? 1, parsed.data, original?.lineKey) : false;
  },
  setPersonalisedQuantity: async (id, quantity) => {
    const line = get().personalised[id];
    if (line) await updateCart('PATCH', line.productId, quantity, line.configuration);
  },
}));
