"use client";

import { useEffect, useRef } from "react";
import { ArrowRight } from "lucide-react";
import ClothingRailHero from "@/components/ui/product-rail-gallery";
import { useCommerce } from "@/lib/commerce-store";
import { CartButton, CollectionCart, ProductPurchase } from "./collection-cart";
import { COLLECTION_CATEGORIES, COLLECTION_PRODUCTS } from '@/lib/collection-products'
import { DEFAULT_MOCKUPS } from "@/lib/mockups";
import { useJourney } from "@/lib/store";
import { GlobeReturn } from "./globe-return";
import { preloadGarmentPreview } from "./garment-preview";

/** The collection interlude: completed emblem → interactive rail → mockups. */
export function ClothingRailStage({ onContinue, onReturn, transitioning }: { onContinue: () => void; onReturn: () => void; transitioning: boolean }) {
  const products = useCommerce(state => state.products);
  const mockups = new Map(COLLECTION_PRODUCTS.map(item => [
    item.id, products.find(product => product.id === item.id || product.image === item.image) ?? item,
  ]));
  const items = [...mockups.values()];
  items.push(...products.filter(product => !items.some(item => item.id === product.id)));
  const center = COLLECTION_PRODUCTS.findIndex(item => item.id === "sweat-lilac");
  const featured = products.find(product => product.sku === "DS-LILAC-CREW")
    ?? products.find(product => !product.previewOnly && product.stock > 0);
  if (featured) {
    const index = items.findIndex(item => item.id === featured.id);
    [items[center], items[index]] = [items[index], items[center]];
  }
  const categories = {
    ...Object.fromEntries(Object.entries(COLLECTION_CATEGORIES).map(([name, ids]) => [
      name, ids.map(id => mockups.get(id)?.id ?? id),
    ])),
    ...Object.fromEntries(['Men', 'Women', 'Children'].map(name => [
      name, products.filter(product => product.categories.some(category => category === name)).map(product => product.id),
    ])),
  };
  const purchasableIds = products.filter(product => !product.previewOnly).map(product => product.id);
  const selectedId=useJourney(s=>s.mockupId);
  const asset=DEFAULT_MOCKUPS.find(item=>item.id===selectedId)??DEFAULT_MOCKUPS[0];
  const host=useRef<HTMLDivElement>(null);
  const finish=()=>{
    preloadGarmentPreview(asset);
    onContinue();
  };
  useEffect(()=>{
    if (!transitioning) host.current?.focus({preventScroll:true});
  },[transitioning]);
  useEffect(()=>{
    const preload=()=>preloadGarmentPreview(asset);
    if (typeof window.requestIdleCallback === "function") {
      const idle=window.requestIdleCallback(preload,{timeout:750});
      return()=>window.cancelIdleCallback(idle);
    }
    const timer=window.setTimeout(preload,250);
    return()=>window.clearTimeout(timer);
  },[asset]);
  return <div ref={host} className="clothing-rail-screen" data-entrance-pending={transitioning || undefined} tabIndex={-1} aria-label="Explore the clothing rail">
    <CollectionCart />
    <GlobeReturn onReturn={onReturn} />
    <ClothingRailHero
      key={items[center].id}
      items={items.slice(0, COLLECTION_PRODUCTS.length)}
      detailItems={items}
      purchasableIds={purchasableIds}
      availableIndex={center}
      centerFaceControls
      productCategories={categories}
      entrancePending={transitioning}
      slideInDetails
      detailAction={<CartButton />}
      renderPurchase={(item, getSource) => purchasableIds.includes(item.id) ? <ProductPurchase key={item.id} id={item.id} getSource={getSource} /> : null}
      hanger="none"
      eyebrow="DARK SEED · READY TO WEAR"
      heading="Dark Seed"
      caption="Choose a piece or continue to customise your own."
      action={<button type="button" className="journey-next rail-continue" onClick={finish}>Continue to personalisation <ArrowRight aria-hidden="true" size={16}/></button>}
    />
  </div>;
}
