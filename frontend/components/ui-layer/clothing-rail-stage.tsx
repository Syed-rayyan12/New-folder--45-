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
  const loaded = useCommerce(state => state.loaded);
  const center = Math.floor(COLLECTION_PRODUCTS.length / 2);
  const featured = products.find(product => product.sku === "DS-LILAC-CREW") ?? products.find(product => !product.previewOnly && product.stock > 0) ?? products[0];
  const items = COLLECTION_PRODUCTS.map((item, index) => index === center && featured ? featured : item);
  const detailItems = [...items, ...products.filter(product => !items.some(item => item.id === product.id))];
  const categories = {
    ...Object.fromEntries(Object.entries(COLLECTION_CATEGORIES).map(([name, ids]) => [
      name, ids.map(id => id === COLLECTION_PRODUCTS[center].id && featured ? featured.id : id),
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
    {products.length ? <ClothingRailHero
      key={featured?.id}
      items={items}
      detailItems={detailItems}
      purchasableIds={purchasableIds}
      availableIndex={center}
      centerFaceControls
      productCategories={categories}
      entrancePending={transitioning}
      slideInDetails
      detailAction={<CartButton />}
      renderPurchase={(item, getSource) => purchasableIds.includes(item.id) ? <ProductPurchase key={item.id} id={item.id} getSource={getSource} /> : <p className="rail-locked-preview">Coming soon</p>}
      hanger="none"
      eyebrow="DARK SEED · READY TO WEAR"
      heading="Dark Seed"
      caption="Choose a piece or continue to customise your own."
      action={<button type="button" className="journey-next rail-continue" onClick={finish}>Continue to personalisation <ArrowRight aria-hidden="true" size={16}/></button>}
    /> : <div style={{position:'absolute',inset:0,display:'grid',placeContent:'center',gap:24,textAlign:'center'}}>
      <h2>Dark Seed</h2>
      <p>{loaded ? 'No pieces available yet.' : 'Loading collection…'}</p>
      <button className="collection-primary" onClick={finish}>Continue to personalisation</button>
    </div>}
  </div>;
}
