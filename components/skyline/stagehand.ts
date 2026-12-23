import { plot } from "@/lib/plot";
import { runClock } from "@/lib/run-clock";
import { type Vec3, clamp01 } from "@/lib/skyline/camera";
import type { RoadPiece } from "@/lib/skyline/pieces";
import { ramp, screenState } from "@/lib/skyline/route";

import { type PieceState, READS } from "./renderer";
import { PIECES, type Pieces, type Plan, type Scene, stood } from "./scenes";

/** Turns a second of the wheel's three rings, the routes', the pages' and the crons'. */
const SPEEDS = [0.008, -0.013, 0.021] as const;

type Moment = {
  here: Scene;
  next: Scene | undefined;
  flight: number;
  clock: number;
  dt: number;
  /** Nothing may move: everything is at once where it is going. */
  calm: boolean;
  /** Of the product screens, one of which the wheel stands in for. */
  lit: { risen: number[]; power: number[]; shine: number[] };
};

/**
 * Moves the set pieces (lib/skyline/pieces.ts): the run is read along with
 * its tape, the wheel turns, and the valley shows where the enemy that is
 * pointed at in the list lives (data-world-pick).
 */
export function stagehand(world: HTMLElement) {
  const picks = Array.from(world.querySelectorAll<HTMLElement>("[data-world-pick]"));
  let picked = -1;
  /** How high tomorrow's tower is, 0..1. */
  let high = 0;
  /** What the camera leans after on the run: the rover, a little late. */
  let lead: Vec3 | null = null;
  /** Per piece: how far the camera has arrived at it, 0..1. Its words wait for that. */
  let close = PIECES.map(() => 0);
  /** How far the valley's place names have made way for an enemy that is picked, 0..1. */
  let aside = 0;

  return {
    update(route: Plan, pieces: Pieces, { here, next, flight, clock, dt, calm, lit }: Moment): PieceState[] {
      const { risen, power } = screenState(PIECES.length, here.pieces, next?.pieces ?? here.pieces, flight);
      const states: PieceState[] = [];
      const [run, wheel, valley, tomorrow] = PIECES.map((_, i) => i);
      if (risen[run] > 0.002) {
        const up = risen[run];
        states.push({
          piece: run,
          mode: READS.run,
          at: route.stands[run],
          grown: [up, up * runClock.ghost, up, 0],
          read: runClock.share,
          head: (pieces.run as RoadPiece).rover(runClock.share),
          shine: power[run],
        });
      }
      const screen = route.wheel;
      close = PIECES.map((_, i) => {
        // The wheel goes with its product's screen.
        const its = (scene?: Scene) => (i === wheel ? scene?.kind === "stop" && scene.lit.has(screen) : scene?.pieces.has(i));
        return its(here) ? 1 - ramp(flight, 0, 0.16) : its(next) ? ramp(flight, 0.8, 1) : 0;
      });
      aside += ((picked >= 0 ? 1 : 0) - aside) * (calm ? 1 : 1 - Math.exp(-dt * 14));
      if (screen >= 0 && lit.risen[screen] > 0.002) {
        const up = lit.risen[screen];
        states.push({
          piece: wheel,
          mode: READS.rounds,
          at: route.stands[wheel],
          grown: [up, up, up, 0],
          spun: [clock * SPEEDS[0], clock * SPEEDS[1], clock * SPEEDS[2], 0],
          shine: lit.power[screen] * lit.shine[screen],
        });
      }
      if (risen[valley] > 0.002) {
        const up = risen[valley];
        const alive = clamp01(up * 2 - 1);
        states.push({ piece: valley, mode: READS.kind, at: route.stands[valley], grown: [up, alive, alive, 0], read: picked, shine: power[valley] });
      }
      const goal = plot.sent ? 1 : (plot.floors / plot.of) * 0.42;
      high = calm ? goal : high + (goal - high) * (1 - Math.exp(-dt * (plot.sent ? 1.6 : 5)));
      if (risen[tomorrow] > 0.002) {
        const up = risen[tomorrow];
        // The shader eases how things go up; this one has to stop at its floors.
        const floors = (1 - Math.cbrt(1 - high)) / 1.5;
        states.push({ piece: tomorrow, mode: READS.nothing, at: route.stands[tomorrow], grown: [up, up * floors, 0, 0], shine: power[tomorrow] });
      }
      return states;
    },

    /** The rover's place in the world, smoothed over the way back to the start; null while nothing moves. */
    lead(route: Plan, pieces: Pieces, dt: number): Vec3 | null {
      if (!dt) return (lead = null);
      const [x, y, z] = (pieces.run as RoadPiece).rover(runClock.share);
      const goal = stood([x, y, z], route.stands[PIECES.indexOf("run")]);
      const was = lead ?? goal;
      const by = 1 - Math.exp(-dt * 1.8);
      return (lead = was.map((v, c) => v + (goal[c] - v) * by) as Vec3);
    },

    /** Where a mark stands, how much of it shows, and what it says by now if that changes. */
    mark(route: Plan, pieces: Pieces, name: string, states: PieceState[]): { at: Vec3; shows: number; says?: string } | null {
      const [which, key] = name.split(":");
      const i = PIECES.indexOf(which as (typeof PIECES)[number]);
      const state = states.find((s) => s.piece === i);
      const point = pieces[which as (typeof PIECES)[number]]?.marks[key];
      if (!state || !point) return null;
      let shows = clamp01(state.grown[0] * 5 - 4) * clamp01(state.shine) * close[i];
      if (name === "run:refused" && runClock.refused < 0) shows = 0;
      if (name === "run:lost") shows *= clamp01(runClock.ghost * 12 - 11);
      if (which === "valley") shows *= 1 - aside;
      const says = which !== "plot" ? undefined : plot.sent ? "This one is yours." : plot.floors > 0 ? "Going up as you write." : "Nothing stands here yet.";
      return { at: stood(point, route.stands[i]), shows, says };
    },

    point(target: Element | null): boolean {
      const pick = target?.closest<HTMLElement>("[data-world-pick]");
      const was = picked;
      picked = pick ? Number(pick.dataset.worldPick) : -1;
      if (picked !== was) picks.forEach((el) => (el.dataset.on = String(el === pick)));
      return picked !== was;
    },
  };
}
