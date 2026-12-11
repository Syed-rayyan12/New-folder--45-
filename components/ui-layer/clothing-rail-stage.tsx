"use client";

import { useEffect, useRef } from "react";
import { ArrowRight } from "lucide-react";
import ClothingRailHero from "@/components/ui/product-rail-gallery";
import { RAIL_DEMO_ITEMS } from "@/components/ui/demo";
import { GlobeReturn } from "./globe-return";

export function ClothingRailStage({ onContinue, onReturn, transitioning }: { onContinue: () => void; onReturn: () => void; transitioning: boolean }) {
  const host=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    if (!transitioning) host.current?.focus({preventScroll:true});
  },[transitioning]);
  return <div ref={host} className="clothing-rail-screen" data-entrance-pending={transitioning || undefined} tabIndex={-1} aria-label="Explore the clothing rail">
    <GlobeReturn onReturn={onReturn} />
    <ClothingRailHero
      items={RAIL_DEMO_ITEMS}
      hanger="none"
      eyebrow="YOUR EMBLEM IS READY · EXPLORE THE COLLECTION"
      heading="Find the piece that carries your story."
      caption="Open the center piece to explore its details."
      availableIndex={Math.floor(RAIL_DEMO_ITEMS.length / 2)}
      action={<button type="button" className="journey-next rail-continue" onClick={onContinue}>Continue to your mockup <ArrowRight aria-hidden="true" size={16}/></button>}
    />
  </div>;
}
