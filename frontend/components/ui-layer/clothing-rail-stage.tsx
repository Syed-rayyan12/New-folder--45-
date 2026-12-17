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
    <ClothingRailHero
      items={products}
      productCategories={categories}
      centerFaceControls
      entrancePending={transitioning}
      slideInDetails
      detailAction={<CartButton />}
      renderPurchase={(item, getSource) => <ProductPurchase key={item.id} id={item.id} getSource={getSource} />}
      hanger="none"
      eyebrow="YOUR EMBLEM IS READY · EXPLORE THE COLLECTION"
      heading="Find the piece that carries your story."
      caption="Open the center piece to explore its details and browse categories."
      availableIndex={Math.floor(products.length / 2)}
      action={<button type="button" className="journey-next rail-continue" onClick={finish}>Continue to personalisation <ArrowRight aria-hidden="true" size={16}/></button>}
    />
  </div>;
}
