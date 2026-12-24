import { clamp01 } from "./camera";
import { type Beat, type Step, approach, spring, wind } from "./route";

/** Further than this, in windows, the page jumps instead of gliding, and the camera with it. */
export const FAR = 2.2;
/**
 * Where the camera steps from one product to the next by itself (spring in
 * route.ts): how fast, and by how much faster when it is more than a window
 * behind, as after a flick.
 */
const STEPS = 3.1;
const HURRIES = 2.6;
/** How fast it follows the scroll everywhere else, and how fast it lands after a jump. */
const FOLLOWS = 11;
const LANDS = 5;

/**
 * What the camera rides on along its route. It follows the scroll, eased;
 * the steps between the products of an upright window it takes by itself;
 * and over a long jump (a link to a section) it cuts, and lands, instead of
 * racing through all that lies between.
 */
export function dolly(from: number) {
  let at = from;
  let speed = 0;
  /** Where the page itself is, smoothed: it winds the clocks. */
  let rolled = from;
  /** Where the page has jumped to, until the camera is there too. */
  let landing = NaN;

  return {
    /** Where along the route it is, as a place on the page. */
    get at() {
      return at;
    },

    /**
     * On towards `goal`, with the page itself at `read`. Returns the seconds
     * that scrolling adds to the clocks. `calm` is without any motion.
     */
    move({ scenes, steps }: { scenes: Beat[]; steps: Step[] }, goal: number, read: number, { height, dt, calm }: { height: number; dt: number; calm: boolean }): number {
      const was = at;
      const cuts = Math.abs(goal - at) > height * FAR;
      if (cuts) landing = goal;
      else if (goal !== landing) landing = NaN;
      if (cuts) [at, speed] = [calm ? goal : approach(scenes, goal), 0];
      else if (steps.length > 0 && at >= steps[0].from && at <= steps[steps.length - 1].until) {
        [at, speed] = spring(at, speed, goal, STEPS + HURRIES * clamp01(Math.abs(goal - at) / height - 1), dt);
      } else {
        at += (goal - at) * (1 - Math.exp(-dt * (goal === landing ? LANDS : FOLLOWS)));
        speed = (at - was) / dt;
      }
      if (Math.abs(goal - at) < 0.4) [at, speed] = [goal, 0];

      const before = rolled;
      rolled = cuts || calm ? read : rolled + (read - rolled) * (1 - Math.exp(-dt * FOLLOWS));
      return cuts || calm ? 0 : wind(rolled - before, height, dt);
    },
  };
}
