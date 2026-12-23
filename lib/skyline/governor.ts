/**
 * Decides how much of the city a machine can carry. Pure and unit tested.
 * Slow frames first cost resolution, which comes back once things have run
 * smoothly for a while. A machine that cannot even draw it at half size
 * gets the plain page instead.
 */
export type Governor = {
  /** Share of the full resolution, 0.5 to 1. */
  quality: number;
  slow: number;
  calm: number;
  stuck: number;
};

export const fresh = (): Governor => ({ quality: 1, slow: 0, calm: 0, stuck: 0 });

/** The lowest resolution it goes to. */
const FLOOR = 0.5;
/** Frames longer than this are not smooth; longer than that, not usable. Seconds. */
const SMOOTH = 1 / 34;
const USABLE = 0.08;
/** After this long with unusable frames at the lowest resolution it stops. */
const PATIENCE = 1.4;

/** `gap` is the real time since the last frame. It only counts while the picture has to move. */
export function govern(was: Governor, gap: number, moving: boolean): { next: Governor; change: "none" | "size" | "stop" } {
  let { quality, slow, calm, stuck } = was;
  const unusable = gap > USABLE;
  if (moving && gap > SMOOTH) {
    slow += unusable ? 5 : 1;
    calm = 0;
  } else {
    slow = Math.max(0, slow - 0.5);
    calm += gap;
  }
  if (moving && unusable && quality <= FLOOR) stuck += Math.min(gap, 0.5);
  else if (moving) stuck = Math.max(0, stuck - gap * 2);
  if (stuck > PATIENCE) return { next: { quality, slow, calm, stuck: 0 }, change: "stop" };
  if (slow > 24 && quality > FLOOR) {
    quality = Math.max(FLOOR, quality * (unusable ? 0.64 : 0.8));
    return { next: { quality, slow: 0, calm, stuck }, change: "size" };
  }
  if (calm > 12 && quality < 1) {
    // Not again for a while: going back and forth would show.
    quality = Math.min(1, quality * 1.12);
    return { next: { quality, slow, calm: -30, stuck }, change: "size" };
  }
  return { next: { quality, slow, calm, stuck }, change: "none" };
}
