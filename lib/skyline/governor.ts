/**
 * Decides how much of the city a machine can carry. Pure and unit tested.
 * Slow frames first cost resolution, which comes back once things have run
 * smoothly for a while. A machine that cannot even draw it at half size
 * gets the plain page instead.
 *
 * Slow means slower than the display: before anything is taken away, a few
 * frames go by with nothing drawn. If they come no faster, that is the
 * display's own pace (a phone saving power shows 30 a second), and the
 * picture stays as it is.
 */
export type Governor = {
  /** Share of the full resolution, 0.5 to 1. */
  quality: number;
  slow: number;
  calm: number;
  stuck: number;
  /** Seconds from one frame of the display to the next, as far as is known. */
  beat: number;
  /** Empty frames still to go by, and the quickest of them so far. */
  asking: number;
  quickest: number;
};

/** What to do now: go on, draw at the new quality, let the next frame go by empty, or give up. */
export type Verdict = "none" | "size" | "ask" | "stop";

export const fresh = (): Governor => ({ quality: 1, slow: 0, calm: 0, stuck: 0, beat: 1 / 60, asking: 0, quickest: Infinity });

/** The lowest resolution it goes to. */
const FLOOR = 0.5;
/** Nobody minds a frame that is quicker than this, whatever the display could do. Seconds. */
const SMOOTH = 1 / 45;
/** A frame of more than this many of the display's own is slow. */
const SLACK = 1.5;
/** Frames longer than this are not usable. */
const USABLE = 0.08;
/** After this long with unusable frames at the lowest resolution it stops. */
const PATIENCE = 1.4;
/** How many empty frames it takes to tell the display's pace. */
const EMPTY = 4;

/** `gap` is the real time since the last frame. It only counts while the picture has to move. */
export function govern(was: Governor, gap: number, moving: boolean): { next: Governor; change: Verdict } {
  if (!(gap > 0)) return { next: was, change: was.asking > 0 ? "ask" : "none" };
  if (was.asking > 0) {
    const asking = was.asking - 1;
    const quickest = Math.min(was.quickest, gap);
    if (asking > 0) return { next: { ...was, asking, quickest }, change: "ask" };
    const told = { ...was, asking, quickest: Infinity, slow: 0 };
    if (quickest > Math.max(SMOOTH, was.beat * SLACK)) return { next: { ...told, beat: quickest }, change: "none" };
    // It can go faster than this machine draws.
    const quality = Math.max(FLOOR, was.quality * (was.stuck > 0 ? 0.64 : 0.8));
    return { next: { ...told, quality, beat: Math.min(was.beat, quickest) }, change: "size" };
  }
  let { slow, calm, stuck } = was;
  const unusable = gap > Math.max(USABLE, was.beat * SLACK);
  if (moving && gap > Math.max(SMOOTH, was.beat * SLACK)) {
    slow += unusable ? 5 : 1;
    calm = 0;
  } else {
    slow = Math.max(0, slow - 0.5);
    calm += gap;
  }
  if (moving && unusable) stuck += Math.min(gap, 0.5);
  else if (moving) stuck = Math.max(0, stuck - gap * 2);
  const next = { ...was, slow, calm, stuck };
  if (was.quality <= FLOOR && stuck > PATIENCE) return { next: { ...next, stuck: 0 }, change: "stop" };
  if (slow > 24 && was.quality > FLOOR) return { next: { ...next, asking: EMPTY, quickest: Infinity }, change: "ask" };
  if (calm > 12 && was.quality < 1) {
    // Not again for a while: going back and forth would show.
    return { next: { ...next, quality: Math.min(1, was.quality * 1.12), calm: -30 }, change: "size" };
  }
  return { next, change: "none" };
}
