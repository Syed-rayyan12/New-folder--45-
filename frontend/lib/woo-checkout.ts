export function wooCheckoutUrl(
  quantities: Record<string, number>,
  storeUrl = process.env.NEXT_PUBLIC_WOOCOMMERCE_STORE_URL,
  productMap = process.env.NEXT_PUBLIC_WOOCOMMERCE_PRODUCT_IDS,
) {
  if (!storeUrl || !productMap) return null;
  try {
    const store = new URL(storeUrl);
    if (store.protocol !== "https:" || store.username || store.password) return null;
    const ids: Record<string, unknown> = JSON.parse(productMap);
    const items = new Map<number, number>();
    for (const [id, quantity] of Object.entries(quantities)) {
      const wooId = ids[id];
      if (typeof wooId !== "number" || !Number.isSafeInteger(wooId) || wooId < 1) return null;
      if (!Number.isSafeInteger(quantity) || quantity < 1) return null;
      items.set(wooId, (items.get(wooId) ?? 0) + quantity);
    }
    if (!items.size) return null;
    const base = store.pathname.replace(/\/+$/, "");
    const query = Array.from(items, ([id, quantity]) => `${id}:${quantity}`).join(",");
    return `${store.origin}${base}/checkout-link/?products=${query}`;
  } catch {
    return null;
  }
}
