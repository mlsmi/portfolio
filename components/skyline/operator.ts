import { type Pose, type Shot, type Vec3, toPose } from "@/lib/skyline/camera";
import { type Place, STRAIGHT, fly, ramp } from "@/lib/skyline/route";

import { type Plan, type Scene, underBar } from "./scenes";

type Point = { x: number; y: number };

/**
 * Points the camera. It shows what the layout asks for (scenes.ts) and
 * flies from one of those shots to the next, leans after the rover where a
 * run is read along, goes along with words that scroll, and sways a little
 * with the pointer and by itself. `stays` is whether the page's words hold
 * still between two sections.
 */
export function operator(stays: boolean) {
  const drift = { x: 0, y: 0 };

  return {
    /** Whether it still turns after the pointer. */
    turns: (to: Point) => Math.abs(to.x - drift.x) + Math.abs(to.y - drift.y) > 0.01,

    /** Where it stands now, the shot that is without what sways it, and how far down on the calendar it has landed. */
    aim(
      route: Plan,
      { at, hold, flight }: Place,
      /** The pointer, and the rover if there is one to follow. */
      to: Point,
      lead: Vec3 | null,
      { clock, dt, calm }: { clock: number; dt: number; calm: boolean },
      view: { width: number; height: number },
    ): { pose: Pose; seen: Shot; land: number } {
      drift.x += (to.x - drift.x) * (1 - Math.exp(-dt * 3.2));
      drift.y += (to.y - drift.y) * (1 - Math.exp(-dt * 3.2));
      const { scenes, panels, strip, ceiling } = route;
      const here = scenes[at];
      const next = scenes[at + 1];

      /** After the rover, with its product's screen kept in view. */
      const led = (s: Shot, { kind, lit }: Scene, amount: number): Shot => {
        if (kind !== "run") return s;
        // The strip ends right under the road: less of it there.
        if (strip) amount *= 0.45;
        const near = lead
          ? { ...s, distance: s.distance * (1 - 0.24 * amount), target: s.target.map((v, c) => v + (lead[c] - v) * 0.42 * amount) as Shot["target"] }
          : s;
        return lit.size > 0 && !strip ? underBar(near, panels[0], view, ceiling) : near;
      };
      const sway = calm ? 0 : 1;
      const swayed = (s: Shot, amount: number): Shot => {
        // From straight above a turn would only set the picture askew.
        const slant = sway * amount * ramp(90 - s.pitch, 0, 30);
        return {
          ...s,
          yaw: s.yaw + (drift.x * 2.4 + Math.sin(clock * 0.21) * 0.8) * slant,
          pitch: s.pitch + (drift.y * 1.2 + Math.sin(clock * 0.17) * 0.3) * (0.3 * sway * amount + 0.7 * slant),
        };
      };
      /** Not where words of the page stand in the city and go with that. */
      const sways = ({ kind }: Scene) => (strip && kind === "finale" ? 0 : 1);
      /** With the words it belongs to, where they scroll. */
      const hang = (s: Shot, { hung }: Scene): Shot => {
        if (!hung) return s;
        const off = hung.el.getBoundingClientRect().top - hung.rest;
        const held = stays && !(hung.goes && strip);
        const slid = off > 0 ? (held ? 0 : off) : hung.goes || !stays ? off : Math.max(-hung.over, off);
        return slid ? { ...s, sy: s.sy - (slid / view.height) * 2 } : s;
      };

      const arriving = next?.kind === "calendar" ? flight : 0;
      const leaving = here.kind === "calendar" ? flight : 0;
      const from = led(here.shot(hold), here, 1 - ramp(flight, 0, 0.5));
      // Straight down on the calendar nothing may sway off its square.
      const start = hang(here.kind === "calendar" ? from : swayed(from, sways(here)), here);
      const goal = next && led(next.shot(0), next, ramp(flight, 0.6, 1));
      const end = next && goal && hang(arriving ? goal : swayed(goal, leaving || sways(next)), next);
      const over = end && flight > 0 ? fly(start, end, flight, leaving ? STRAIGHT : next.way) : start;
      // What a long section has scrolled off comes back into view first.
      if (end && flight > 0 && here.hung && here.hung.over > view.height * 0.2) over.sy = start.sy + (end.sy - start.sy) * ramp(flight, 0, 0.3);

      const landed = here.kind === "calendar" && flight === 0;
      return {
        pose: toPose(over),
        seen: next && goal && flight > 0 ? fly(from, goal, flight, next.way) : from,
        land: landed ? 1 : arriving ? ramp(arriving, 0.46, 0.97) : leaving ? 1 - ramp(leaving, 0.03, 0.5) : 0,
      };
    },
  };
}
