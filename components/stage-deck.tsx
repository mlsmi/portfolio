"use client";

import { useEffect, useRef } from "react";

/**
 * Stacks the lead project stages on large screens: each one holds while
 * the next slides over it (app/globals.css .deck, position: sticky). All
 * this measures is where each stage should hold: one taller than the
 * window holds by its bottom edge, so nothing on it is ever covered before
 * it has been on screen, details panel open or not. Without JS the stages
 * simply follow each other.
 */
export function StageDeck({ children }: { children: React.ReactNode }) {
  const deck = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = deck.current;
    if (!el) return;
    const stages = Array.from(el.querySelectorAll<HTMLElement>("[data-stage]"));
    const measure = () => {
      for (const stage of stages) {
        stage.style.setProperty("--stick", `${Math.min(0, window.innerHeight - stage.offsetHeight)}px`);
      }
    };
    measure();
    el.dataset.stack = "true";
    const observer = new ResizeObserver(measure);
    stages.forEach((stage) => observer.observe(stage));
    window.addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
      delete el.dataset.stack;
    };
  }, []);

  return (
    <div ref={deck} className="deck">
      {children}
    </div>
  );
}
