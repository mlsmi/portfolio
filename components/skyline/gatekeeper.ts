import { clamp01, project } from "@/lib/skyline/camera";
import type { Gate } from "@/lib/skyline/gate";
import { shade } from "@/lib/skyline/gate";
import { ramp } from "@/lib/skyline/route";

import type { GateState } from "./renderer";
import type { Plan, Scene } from "./scenes";

/** The gate's light with the city under it, and seen from above. */
const LEVEL = { gate: 0.42, checks: 0.92 };
/** Between two commits it stops, and how long one falls. Seconds. */
const EVERY = 0.32;
const FALL = 0.55;

type Moment = {
  scenes: Scene[];
  /** The scene the camera is in, and how far it is on its way to the next. */
  at: number;
  flight: number;
  dt: number;
  /** No falling: everything is already where it ends. */
  still: boolean;
};

/**
 * What the gate over the city is doing (lib/skyline/gate.ts): whether it is
 * there, which commits it has stopped so far, and which product's squares
 * are being pointed at. A commit it stops strikes out the claim that came
 * with it (data-hit) and hangs a line from the one to the other.
 */
export function gatekeeper(world: HTMLElement) {
  const stories = world.querySelectorAll<HTMLElement>("[data-world-catch]");
  const caught = Array.from(world.querySelectorAll<HTMLElement>("[data-world-stop]"), (place, i) => ({
    place,
    line: place.firstElementChild as HTMLElement | null,
    story: stories[i] as HTMLElement | undefined,
  }));
  const guarded = Array.from(world.querySelectorAll<HTMLElement>("[data-world-block]"));
  const lights = guarded.map((_, i) => shade(i));
  let pointed = -1;
  /** Seconds since the first of them began to fall, or -1. */
  let falling = -1;

  return {
    /** Everything it stops, and for how long it has been standing there. */
    update({ stops }: Plan, { scenes, at, flight, dt, still }: Moment): GateState {
      const isGate = (scene?: Scene) => scene?.kind === "gate" || scene?.kind === "checks";
      const [here, next] = [scenes[at], scenes[at + 1]];
      const on = isGate(here) ? (isGate(next) ? 1 : 1 - ramp(flight, 0.06, 0.5)) : isGate(next) ? ramp(flight, 0.3, 0.62) : 0;
      // Seen from above, the squares are all there is.
      const above = here.kind === "checks" ? 1 : next?.kind === "checks" ? ramp(flight, 0.2, 0.9) : 0;
      const first = scenes.findIndex(({ kind }) => kind === "gate");
      if (first >= 0 && at + flight >= first - 0.07) falling = still ? 99 : falling < 0 ? 0 : falling + dt;
      else if (at + flight < first - 0.4) falling = -1;
      const leaving = here.kind === "gate" ? 1 - ramp(flight, 0.04, 0.3) : here.kind === "checks" ? 0 : 1;
      lights.forEach((light, i) => {
        const want = shade(i) * (pointed >= 0 && pointed !== i ? 0.28 : 1);
        lights[i] = still ? want : light + (want - light) * (1 - Math.exp(-dt * 9));
      });
      return {
        on,
        level: LEVEL.gate + (LEVEL.checks - LEVEL.gate) * above,
        hush: on * above * 0.84,
        built: isGate(here) || !isGate(next) ? 1 : ramp(flight, 0.34, 0.98),
        lights,
        shown: leaving,
        stops: stops.map(([x, , z], i) => {
          const since = falling - i * EVERY - FALL;
          return { x, z, fallen: clamp01(1 + since / FALL) ** 1.7, since: Math.max(0, since) };
        }),
      };
    },

    /** Hangs each line from its commit down to its story. */
    hang(gate: Gate | null, state: GateState, vp: Float32Array, width: number, height: number) {
      caught.forEach(({ place, line, story }, i) => {
        const stop = state.stops[i];
        if (!stop || !line || !gate) return;
        const hit = stop.since > 0;
        if (story) story.dataset.hit = String(hit);
        line.dataset.on = String(hit && state.shown > 0.5);
        if (state.on === 0 || state.shown === 0) return;
        const { left, bottom } = place.getBoundingClientRect();
        const p = project(vp, [stop.x, gate.y, stop.z], width, height);
        line.style.height = `${Math.hypot(p.x - left, bottom - p.y).toFixed(1)}px`;
        line.style.transform = `rotate(${Math.atan2(p.x - left, bottom - p.y).toFixed(4)}rad)`;
      });
    },

    /** Pointing at a product's count leaves the light on its squares alone. */
    point(target: Element | null) {
      const block = target?.closest<HTMLElement>("[data-world-block]");
      const was = pointed;
      pointed = block ? guarded.indexOf(block) : -1;
      if (pointed !== was) guarded.forEach((el, i) => (el.dataset.on = String(i === pointed)));
    },
  };
}
