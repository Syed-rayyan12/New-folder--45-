"use client";

import { useEffect, useRef } from "react";
import { ArrowRight } from "lucide-react";
import ClothingRailHero from "@/components/ui/product-rail-gallery";
import { useCommerce } from "@/lib/commerce-store";
import { CartButton, CollectionCart, ProductPurchase } from "./collection-cart";
import { DEFAULT_MOCKUPS } from "@/lib/mockups";
import { useJourney } from "@/lib/store";
import { GlobeReturn } from "./globe-return";
import { preloadGarmentPreview } from "./garment-preview";

/** The collection interlude: completed emblem → interactive rail → mockups. */
export function ClothingRailStage({ onContinue, onReturn, transitioning }: { onContinue: () => void; onReturn: () => void; transitioning: boolean }) {
  const products = useCommerce(state => state.products);
  const loaded = useCommerce(state => state.loaded);
  const categories = useCommerce(state => state.categories);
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
      key={products.map(p=>p.id).join(',')}
      items={products}
      productCategories={categories}
      entrancePending={transitioning}
      slideInDetails
      detailAction={<CartButton />}
      renderPurchase={(item, getSource) => <ProductPurchase key={item.id} id={item.id} getSource={getSource} />}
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
