"use client";

import { useSyncExternalStore } from "react";

import { motionPaused, onMotionChange, setMotionPaused } from "@/lib/motion";

/** Stops everything on the page that moves by itself (lib/motion.ts). */
export function MotionToggle() {
  const paused = useSyncExternalStore(onMotionChange, motionPaused, () => false);
  const label = paused ? "Play motion" : "Pause motion";
  return (
    <button type="button" onClick={() => setMotionPaused(!paused)} aria-label={label} title={label} className="motion-toggle">
      <svg aria-hidden viewBox="0 0 14 14" className="size-3.5 fill-current">
        {paused ? <path d="M3 1.5 12 7l-9 5.5z" /> : <path d="M3 2h2.8v10H3zM8.2 2H11v10H8.2z" />}
      </svg>
    </button>
  );
}
