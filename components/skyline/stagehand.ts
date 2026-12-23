import { WORDS, underway } from "@/lib/failover";
import { plot } from "@/lib/plot";
import { reply } from "@/lib/reply";
import { runClock } from "@/lib/run-clock";
import { type Vec3, clamp01 } from "@/lib/skyline/camera";
import type { RoadPiece } from "@/lib/skyline/pieces";
import { PROPS, ramp, screenState } from "@/lib/skyline/route";

import { type PieceState, READS } from "./renderer";
import { PIECES, PLACE, type PieceName, type Pieces, type Plan, type Scene, stood } from "./scenes";

/** Turns a second of the wheel's three rings, the routes', the pages' and the crons'. */
const SPEEDS = [0.008, -0.013, 0.021] as const;
/** How long the heap takes to sort itself, in seconds. */
const SORTING = 2.8;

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

/** What the tower says about its two models. */
const stateOf = (model: number) => (reply.now.cut === model ? "cut off" : reply.now.writes === model ? "writes" : "ready");

/**
 * Moves the set pieces (lib/skyline/pieces.ts): the run is read along with
 * its tape, the reply lights up its tower, the wheel turns, the heap sorts
 * itself once the camera is there, and whatever is pointed at in a list
 * (data-world-pick) is singled out in its piece.
 */
export function stagehand(world: HTMLElement) {
  const picks = Array.from(world.querySelectorAll<HTMLElement>("[data-world-pick]"));
  let picked: { of: PieceName; kind: number } | null = null;
  const kindOf = (name: PieceName) => (picked?.of === name ? picked.kind : -1);
  /** How high tomorrow's tower is, 0..1. */
  let high = 0;
  /** How far the heap is sorted, 0..1. */
  let sorted = 0;
  /** What the camera leans after on the run: the rover, a little late. */
  let lead: Vec3 | null = null;
  /** Per piece: how far the camera has arrived at it, 0..1. Its words wait for that. */
  let close = PIECES.map(() => 0);
  /** How far the valley's place names have made way for an enemy that is picked, 0..1. */
  let aside = 0;

  return {
    update(route: Plan, pieces: Pieces, { here, next, flight, clock, dt, calm, lit }: Moment): PieceState[] {
      const { risen, power } = screenState(PIECES.length, here.pieces, next?.pieces ?? here.pieces, flight, PROPS);
      const states: PieceState[] = [];
      const screen = route.wheel;
      close = PIECES.map((name, i) => {
        // The wheel goes with its product's screen.
        const its = (scene?: Scene) => (name === "wheel" ? scene?.kind === "stop" && scene.lit.has(screen) : scene?.pieces.has(i));
        return its(here) ? 1 - ramp(flight, 0, 0.16) : its(next) ? ramp(flight, 0.8, 1) : 0;
      });
      /** Those that are up: how far, and what is particular to each. The shader eases how they go up; going down they may not stay behind. */
      const add = (name: PieceName, state: (up: number) => Omit<PieceState, "piece" | "at" | "shine">, up = risen[PLACE[name]], shine = power[PLACE[name]]) => {
        const stands = (scene: Scene) => (name === "wheel" ? scene.lit.has(screen) : scene.pieces.has(PLACE[name]));
        const going = flight > 0 && stands(here) && next && !stands(next);
        if (up > 0.002) states.push({ piece: PLACE[name], at: route.stands[PLACE[name]], shine, ...state(going ? up * up : up) });
      };

      add("run", (up) => ({
        mode: READS.run,
        grown: [up, up * runClock.ghost, up, 0],
        read: runClock.share,
        head: (pieces.run as RoadPiece).rover(runClock.share),
      }));
      add("tower", (up) => {
        const { now } = reply;
        const way = underway(now);
        const bits = (test: (by: number | undefined) => boolean) => WORDS.reduce((sum, _, i) => sum + (test(now.by[i]) ? 2 ** i : 0), 0);
        const wired = clamp01(up * 2 - 1);
        return {
          mode: READS.reply,
          grown: [up, wired, wired, 0],
          spun: [now.writes, now.cut, 0, 0],
          head: [0, 1, 2, 3].map((i) => way[i] ?? -9) as PieceState["head"],
          words: [bits((by) => by !== undefined), bits((by) => by === 1)],
        };
      });
      if (screen >= 0) {
        add(
          "wheel",
          (up) => ({ mode: READS.rounds, grown: [up, up, up, 0], spun: [clock * SPEEDS[0], clock * SPEEDS[1], clock * SPEEDS[2], 0] }),
          lit.risen[screen],
          lit.power[screen] * lit.shine[screen],
        );
      }
      if (risen[PLACE.field] <= 0.002) sorted = 0;
      else if (calm) sorted = 1;
      else if (close[PLACE.field] > 0.3 || sorted > 0) sorted = Math.min(1, sorted + dt / SORTING);
      add("field", (up) => ({ mode: READS.sorting, grown: [up, 0, 0, 0], read: sorted, head: [kindOf("field"), 0, 0, 0] }));
      add("cable", (up) => ({
        mode: READS.reply,
        grown: [0, up, 0, 0],
        spun: [0, -1, 0, 0],
        head: [(clock * 0.11) % 1, -9, -9, -9],
      }));
      const enemy = kindOf("valley");
      aside += ((enemy >= 0 ? 1 : 0) - aside) * (calm ? 1 : 1 - Math.exp(-dt * 14));
      add("valley", (up) => {
        const alive = clamp01(up * 2 - 1);
        return { mode: READS.kind, grown: [up, alive, alive, 0], read: enemy };
      });
      const goal = plot.sent ? 1 : (plot.floors / plot.of) * 0.42;
      high = calm ? goal : high + (goal - high) * (1 - Math.exp(-dt * (plot.sent ? 1.6 : 5)));
      // The shader eases how things go up; this one has to stop at its floors.
      add("plot", (up) => ({ mode: READS.nothing, grown: [up, (up * (1 - Math.cbrt(1 - high))) / 1.5, 0, 0] }));
      return states;
    },

    /** The rover's place in the world, smoothed over the way back to the start; null while nothing moves. */
    lead(route: Plan, pieces: Pieces, dt: number): Vec3 | null {
      if (!dt) return (lead = null);
      const [x, y, z] = (pieces.run as RoadPiece).rover(runClock.share);
      const goal = stood([x, y, z], route.stands[PLACE.run]);
      const was = lead ?? goal;
      const by = 1 - Math.exp(-dt * 1.8);
      return (lead = was.map((v, c) => v + (goal[c] - v) * by) as Vec3);
    },

    /** Where a named place of a piece is in the world: "field:known". */
    place(route: Plan, pieces: Pieces, name: string): Vec3 | null {
      const [which, key] = name.split(":") as [PieceName, string];
      const point = pieces[which]?.marks[key];
      return point ? stood(point, route.stands[PLACE[which]]) : null;
    },

    /** Where a mark stands, how much of it shows, and what it says by now if that changes. */
    mark(route: Plan, pieces: Pieces, name: string, states: PieceState[]): { at: Vec3; shows: number; says?: string } | null {
      const [which, key] = name.split(":") as [PieceName, string];
      const state = states.find((s) => s.piece === PLACE[which]);
      const at = this.place(route, pieces, name);
      if (!state || !at) return null;
      let shows = clamp01(state.grown[0] * 5 - 4) * clamp01(state.shine) * close[PLACE[which]];
      if (name === "run:refused" && runClock.refused < 0) shows = 0;
      if (name === "run:lost") shows *= clamp01(runClock.ghost * 12 - 11);
      if (which === "valley") shows *= 1 - aside;
      let says: string | undefined;
      if (which === "plot") says = plot.sent ? "This one is yours." : plot.floors > 0 ? "Going up as you write." : "Nothing stands here yet.";
      else if (which === "tower" && (key === "a" || key === "b")) says = stateOf(key === "a" ? 0 : 1);
      return { at, shows, says };
    },

    point(target: Element | null): boolean {
      const pick = target?.closest<HTMLElement>("[data-world-pick]");
      const was = picked;
      const [of, kind] = (pick?.dataset.worldPick ?? "").split(":");
      picked = pick ? { of: of as PieceName, kind: Number(kind) } : null;
      const same = picked?.of === was?.of && picked?.kind === was?.kind;
      if (!same) picks.forEach((el) => (el.dataset.on = String(el === pick)));
      return !same;
    },
  };
}
