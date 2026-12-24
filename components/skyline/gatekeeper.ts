import { clamp01, project } from "@/lib/skyline/camera";
import type { Gate } from "@/lib/skyline/gate";
import { shade } from "@/lib/skyline/gate";
import { ramp } from "@/lib/skyline/route";

import { lighting } from "./curtain";
import { single } from "./pointer";
import type { GateState } from "./renderer";
import type { Plan, Scene } from "./scenes";

/** The gate's light with the city under it, and seen from above. */
const LEVEL = { gate: 0.42, checks: 0.92 };
/** Between two commits it stops, and how long one falls. Seconds. */
const EVERY = 0.32;
const FALL = 0.55;
/** How long its squares are on their way before the first is there, against how long it takes to assemble. */
const COMES = 0.4;
/** What the camera needs to one of them, along the strip of an upright window. */
const ARRIVES = 0.5;
/** The towers under the gate would seem to stand right through it: their light goes down by as much, and further where the camera is near. */
const HUSHED = 0.5;
const HUSHED_NEAR = 0.85;

type Moment = {
  scenes: Scene[];
  /** The scene the camera is in, and how far it is on its way to the next. */
  at: number;
  flight: number;
  dt: number;
  /** How far the page has gone. */
  read: number;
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
  /** Which story the camera is at, where it goes from one to the next. */
  let told = NaN;
  let quiet = 0;
  /** For how many seconds each of them has been falling: less than none while it waits for those before it, null before it is its turn at all. */
  const falling = caught.map((): number | null => null);

  return {
    /** Everything it stops, and for how long it has been standing there. */
    update({ stops, steps }: Plan, { scenes, at, flight, dt, read, still }: Moment): GateState {
      const isGate = (scene?: Scene) => scene?.kind === "gate" || scene?.kind === "checks";
      const [here, next] = [scenes[at], scenes[at + 1]];
      const on = isGate(here) ? (isGate(next) ? 1 : 1 - ramp(flight, 0.06, 0.5)) : isGate(next) ? ramp(flight, 0.16, 0.42) : 0;
      // Seen from above, the squares are all there is.
      const above = here.kind === "checks" ? 1 : next?.kind === "checks" ? ramp(flight, 0.2, 0.9) : 0;
      const first = scenes.findIndex(({ kind }) => kind === "gate");
      const soon = first >= 0 && at + flight >= first - 0.07;
      const away = at + flight < first - 0.4;
      // Under a strip the camera goes to each as its story comes in.
      const visits = scenes[first]?.strip ? steps.find(({ from }) => from === scenes[first].enter)?.turns : undefined;
      falling.forEach((since, i) => {
        if (away) falling[i] = null;
        else if (still && soon) falling[i] = 99;
        else if (since !== null) falling[i] = since + dt;
        // One after the other, or each as the camera gets there.
        else if (soon && (!visits || read >= visits[i])) falling[i] = visits ? -ARRIVES : -i * EVERY;
      });
      const come = visits ? visits.findLastIndex((from) => read >= from) : NaN;
      if (!Object.is(come, told)) {
        told = come;
        caught.forEach(({ story }, i) => {
          if (story && visits) story.dataset.lit = lighting(i, told);
          else if (story) delete story.dataset.lit;
        });
      }
      const want = !visits ? HUSHED : told >= 0 ? HUSHED_NEAR : 0;
      quiet += (want - quiet) * (still ? 1 : 1 - Math.exp(-dt * 5));
      // The lines go as the camera leaves for the wall, and stay gone after it.
      const shown = here.kind === "gate" ? 1 - ramp(flight, 0.04, 0.3) : at > first ? 0 : 1;
      lights.forEach((light, i) => {
        const want = shade(i) * (pointed >= 0 && pointed !== i ? 0.28 : 1);
        lights[i] = still ? want : light + (want - light) * (1 - Math.exp(-dt * 9));
      });
      return {
        on,
        level: LEVEL.gate + (LEVEL.checks - LEVEL.gate) * above,
        hush: on * Math.max(above, quiet),
        built: isGate(here) || !isGate(next) ? 1 : -COMES + (1 + COMES) * ramp(flight, 0.03, 0.86),
        lights,
        shown,
        stops: stops.map(([x, , z], i) => {
          const since = (falling[i] ?? -9) - FALL;
          return { x, z, fallen: clamp01(1 + since / FALL) ** 1.7, since: Math.max(0, since) };
        }),
      };
    },

    /** Hangs each line from its commit down to its story. */
    hang(gate: Gate | null, state: GateState, vp: Float32Array, width: number, height: number) {
      // All places are read before any line is changed: a line's length would have the page laid out again for each.
      const hanging = state.on > 0 && state.shown > 0;
      const feet = hanging ? caught.map(({ place }) => place.getBoundingClientRect()) : [];
      caught.forEach(({ line, story }, i) => {
        const stop = state.stops[i];
        if (!stop || !line || !gate) return;
        const hit = stop.since > 0;
        if (story) story.dataset.hit = String(hit);
        line.dataset.on = String(hit && hanging && state.shown > 0.5);
        if (!hanging) return;
        const { left, bottom } = feet[i];
        const p = project(vp, [stop.x, gate.y, stop.z], width, height);
        line.style.height = `${Math.hypot(p.x - left, bottom - p.y).toFixed(1)}px`;
        line.style.transform = `rotate(${Math.atan2(p.x - left, bottom - p.y).toFixed(4)}rad)`;
      });
    },

    /** Pointing at a product's count, or at a story of its, leaves the light on its squares alone. */
    point(target: Element | null) {
      const block = target?.closest<HTMLElement>("[data-world-block]");
      const story = target?.closest<HTMLElement>("[data-world-catch]");
      const told = caught.find((item) => story && item.story === story);
      const was = pointed;
      pointed = block ? guarded.indexOf(block) : told ? Number(told.place.dataset.worldStop) : -1;
      if (pointed !== was) guarded.forEach((el, i) => single(el, i === pointed));
      for (const item of caught) {
        if (item.story) single(item.story, item === told);
        if (item.line) item.line.dataset.dim = String(!!told && item !== told);
      }
    },
  };
}
