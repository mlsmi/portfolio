"use client";

import { type ReactNode, useSyncExternalStore } from "react";

import { cityRuns, onCity } from "@/lib/city";

/**
 * The words of something that can be singled out in the city
 * (data-world-pick and its like, components/skyline/pointer.ts). Once there
 * is a city to answer they are a button, for those who come with the Tab
 * key or hear the page read out: it covers all of what it stands in, and a
 * list of them takes the Tab key one press, on its first (lib/roving.ts).
 */
export function Pick({ first = false, className = "", children }: { first?: boolean; className?: string; children: ReactNode }) {
  const live = useSyncExternalStore(onCity, cityRuns, () => false);
  const all = `pick-out ${className}`.trimEnd();
  if (!live) return <span className={all}>{children}</span>;
  return (
    <button type="button" aria-pressed="false" tabIndex={first ? 0 : -1} className={all}>
      {children}
    </button>
  );
}
