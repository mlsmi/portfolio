/**
 * The page's motion switch (components/motion-toggle.tsx). It stops
 * whatever moves by itself: the city's ambient life, videos, CSS loops.
 * What the visitor drives by scrolling still answers to the scroll.
 * Kept on <html data-motion="paused"> so CSS and scripts read one thing.
 */
const KEY = "motion";
const EVENT = "motionchange";

export function motionPaused(): boolean {
  return document.documentElement.dataset.motion === "paused";
}

export function setMotionPaused(paused: boolean) {
  if (paused) document.documentElement.dataset.motion = "paused";
  else delete document.documentElement.dataset.motion;
  try {
    if (paused) localStorage.setItem(KEY, "paused");
    else localStorage.removeItem(KEY);
  } catch {
    // Private windows may refuse storage; the switch still works.
  }
  window.dispatchEvent(new Event(EVENT));
}

export function onMotionChange(listener: () => void): () => void {
  window.addEventListener(EVENT, listener);
  return () => window.removeEventListener(EVENT, listener);
}

/** Runs before first paint (app/layout.tsx), so a paused page never moves. */
export const MOTION_BOOT = `try{if(localStorage.getItem("${KEY}")==="paused")document.documentElement.dataset.motion="paused"}catch(e){}`;
