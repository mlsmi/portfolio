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

/**
 * Scrolling winds up whatever moves by itself, so nothing on the page ever
 * stands while somebody scrolls: these are the seconds it has added so far.
 * components/skyline/skyline.tsx counts them (`wind` in
 * lib/skyline/route.ts says how many).
 */
export const wound = { seconds: 0 };

/** The clock of something that moves by itself. */
export function stopwatch() {
  let [last, had] = [0, 0];
  return {
    /** Seconds since it was last read, at most a tenth, and those that scrolling has added on top. */
    read(now: number): number {
      const gone = last ? Math.min(0.1, (now - last) / 1000) + wound.seconds - had : 0;
      [last, had] = [now, wound.seconds];
      return gone;
    },
    reset() {
      last = 0;
    },
  };
}

/** Runs before first paint (app/layout.tsx), so a paused page never moves. */
export const MOTION_BOOT = `try{if(localStorage.getItem("${KEY}")==="paused")document.documentElement.dataset.motion="paused"}catch(e){}`;
