"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight } from "lucide-react";
import ClothingRailHero from "@/components/ui/product-rail-gallery";
import { RAIL_DEMO_ITEMS } from "@/components/ui/demo";
import { DEFAULT_MOCKUPS } from "@/lib/mockups";
import { useJourney } from "@/lib/store";
import { GlobeReturn } from "./globe-return";
import { preloadGarmentPreview } from "./garment-preview";

const productCategories = {
  "T-shirts": ["bone-tee", "cc-graphic", "oversized-ochre"],
  "Oxford shirts": ["oxford-sky"],
  Cardigans: ["cardigan-olive"],
  Hoodies: ["hoodie-heather"],
  Sweatshirts: ["sweat-lilac"],
  Polos: ["polo-forest"],
  Henleys: ["henley-brick"],
  "Long sleeves": ["breton"],
  Gents: ["oxford-sky", "hoodie-heather"],
  Ladies: ["sweat-lilac", "cardigan-olive"],
};

/** The collection interlude: completed emblem → interactive rail → mockups. */
export function ClothingRailStage() {
  const setStage=useJourney(s=>s.setStage);
  const reduced=useJourney(s=>s.reducedMotion);
  const selectedId=useJourney(s=>s.mockupId);
  const asset=DEFAULT_MOCKUPS.find(item=>item.id===selectedId)??DEFAULT_MOCKUPS[0];
  const host=useRef<HTMLDivElement>(null);
  const [leaving,setLeaving]=useState(false);
  const finish=useCallback(()=>{
    preloadGarmentPreview(asset);
    setLeaving(true);
  },[asset]);
  useEffect(()=>{host.current?.focus({preventScroll:true})},[]);
  useEffect(()=>{
    const preload=()=>preloadGarmentPreview(asset);
    if (typeof window.requestIdleCallback === "function") {
      const idle=window.requestIdleCallback(preload,{timeout:750});
      return()=>window.cancelIdleCallback(idle);
    }
    const timer=window.setTimeout(preload,250);
    return()=>window.clearTimeout(timer);
  },[asset]);
  useEffect(()=>{
    if(!leaving)return;
    const timer=window.setTimeout(()=>setStage('world'),reduced?0:450);
    return()=>window.clearTimeout(timer);
  },[leaving,reduced,setStage]);
  return <div ref={host} className={`clothing-rail-screen${leaving?' is-leaving':''}`} tabIndex={-1} aria-label="Explore the clothing rail" aria-busy={leaving} inert={leaving}>
    <GlobeReturn />
    <ClothingRailHero
      items={RAIL_DEMO_ITEMS}
      productCategories={productCategories}
      hanger="none"
      eyebrow="YOUR EMBLEM IS READY · EXPLORE THE COLLECTION"
      heading="Find the piece that carries your story."
      caption="Open the center piece to explore its details and browse categories."
      availableIndex={Math.floor(RAIL_DEMO_ITEMS.length / 2)}
      action={<button type="button" className="journey-next rail-continue" onClick={finish}>Continue to your mockup <ArrowRight aria-hidden="true" size={16}/></button>}
    />
  </div>;
}
