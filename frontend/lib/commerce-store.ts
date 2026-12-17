import { create } from "zustand";
import { persist } from "zustand/middleware";
import { COLLECTION_CATEGORIES, COLLECTION_PRODUCTS, type CollectionProduct } from "./collection-products";
import { personalisationSchema, type Personalisation } from "./personalisation";

export const MAX_CART_QUANTITY = 99;
export const formatPrice = (cents: number) =>
  new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP" }).format(cents / 100);

const products = COLLECTION_PRODUCTS.map(product => ({ ...product, tag: formatPrice(product.priceCents) }));
type PersonalisedLine = { configuration: Personalisation; quantity: number };
const personalisationId = (configuration: Personalisation) => JSON.stringify(configuration);

type Commerce = {
  products: CollectionProduct[];
  categories: Record<string, string[]>;
  quantities: Record<string, number>;
  personalised: Record<string, PersonalisedLine>;
  drawerOpen: boolean;
  setDrawerOpen: (open: boolean) => void;
  add: (id: string, quantity: number) => number;
  setQuantity: (id: string, quantity: number) => void;
  addPersonalised: (configuration: Personalisation) => boolean;
  setPersonalisedQuantity: (id: string, quantity: number) => void;
};

export const useCommerce = create<Commerce>()(persist((set, get) => ({
  products,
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
    set(({ quantities }) => {
      const next = { ...quantities };
      if (quantity > 0) next[id] = Math.min(quantity, MAX_CART_QUANTITY);
      else delete next[id];
      return { quantities: next };
    });
  },
  addPersonalised: configuration => {
    const parsed = personalisationSchema.safeParse(configuration);
    if (!parsed.success) return false;
    const id = personalisationId(parsed.data);
    const quantity = get().personalised[id]?.quantity ?? 0;
    if (quantity >= MAX_CART_QUANTITY) return false;
    set(state => ({ personalised: { ...state.personalised, [id]: { configuration: parsed.data, quantity: quantity + 1 } } }));
    return true;
  },
  setPersonalisedQuantity: (id, quantity) => {
    const line = get().personalised[id];
    if (!line || !Number.isSafeInteger(quantity)) return;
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
    const entries = current.products.flatMap(({ id }) => {
      const quantity = quantities?.[id];
      return typeof quantity === "number" && Number.isSafeInteger(quantity) && quantity > 0
        ? [[id, Math.min(quantity, MAX_CART_QUANTITY)] as const]
        : [];
    });
    const personalised: Record<string, PersonalisedLine> = {};
    for (const line of Object.values(persisted?.personalised ?? {})) {
      const parsed = personalisationSchema.safeParse(line?.configuration);
      if (!parsed.success || !Number.isSafeInteger(line?.quantity) || line.quantity < 1) continue;
      personalised[personalisationId(parsed.data)] = { configuration: parsed.data, quantity: Math.min(line.quantity, MAX_CART_QUANTITY) };
    }
    return { ...current, quantities: Object.fromEntries(entries), personalised };
  },
  skipHydration: true,
}));
