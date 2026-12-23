import { COUNTRIES, LANES } from "@/lib/cases";
import { HAUNTS } from "@/lib/cases/haunts";
import { WORDS, underway } from "@/lib/failover";
import { plot } from "@/lib/plot";
import { reply } from "@/lib/reply";
import { runClock } from "@/lib/run-clock";
import { type Panel, type Vec3, clamp01 } from "@/lib/skyline/camera";
import { dots } from "@/lib/skyline/dots";
import { type Stance, towards, untold } from "@/lib/skyline/globe";
import { HUB, type RoadPiece } from "@/lib/skyline/pieces";
import { TALL } from "@/lib/skyline/rings";
import { PROPS, ramp, screenState, viewAt } from "@/lib/skyline/route";
import { landed } from "@/lib/skyline/stacks";

import { single } from "./pointer";
import { DOTS, SIGNS } from "./props";
import { type PieceState, READS } from "./renderer";
import { PIECES, PLACE, type PieceName, type Pieces, type Plan, type Scene, stood } from "./scenes";

/** Turns a second of the wheel's three rings, the routes', the pages' and the crons'. */
const SPEEDS = [0.008, -0.013, 0.021] as const;
/** How long the heap takes to sort itself, in seconds. */
const SORTING = 3.4;
/** The globe goes round once in about a minute, from Europe and Africa on, its north pole leaning this far to the camera (radians). */
const SPIN = 0.017;
const FIRST = -12 / 360;
const LEANS = 0.32;
/** How long it names a country, in seconds. */
const NAMED = 2.9;
/** The light of the review goes round twice to judge, then slowly for as long as anybody looks. Settled, it stands here. */
const JUDGING = 1 / 3.4;
const RESTING = 1 / 16;
const JUDGED = 2.12;
/** How long the board shows a town, and takes to turn to the next, in seconds. Scrolling counts for more here: it takes one through all four. */
const SHOWN = 4.6;
const TURNING = 1.5;
const LEAFS = 3.4;
/** How long the light takes from one floor of the racks to another, in seconds. */
const LIGHTS = 0.9;

type Moment = {
  here: Scene;
  next: Scene | undefined;
  hold: number;
  flight: number;
  dt: number;
  /** Seconds that scrolling adds to that, or takes back (`wind` in lib/skyline/route.ts). */
  wound: number;
  /** Nothing may move: everything is at once where it is going. */
  calm: boolean;
  /** Of the product screens, one of which the wheel stands in for. */
  lit: { risen: number[]; power: number[]; shine: number[] };
  /** Where those stand. */
  standing: Panel[];
  /** What the stack's wall has picked: a tool by its floor, or a product (components/stack-wall.tsx). */
  wall: DOMStringMap;
  /** Where the pointer is on the globe, seen from its middle, if it is on it. */
  globe: Vec3 | null;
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
  /** The one that was picked last. */
  let lives = -1;
  /** The globe: how it stands, the country it names, for how long it has, those it named before, and whether a pointer asked for it. */
  const stance: Stance = { spun: FIRST, leans: LEANS };
  let told = { at: -1, since: Infinity, asked: false };
  let recent: number[] = [];
  /** How long the wheel has been turning, in seconds. */
  let turning = 0;
  /** How many times the light of the review has gone round. */
  let rounds = 0;
  /** The board: the town it shows, how far its dots have turned to it, and for how long it has. */
  const board = { town: 0, was: dots(SIGNS[0], DOTS), now: dots(SIGNS[0], DOTS), turned: 1, since: 0, version: 1 };
  /** What is picked on the racks, what was before that, and how far the light has gone from the one to the other. */
  let light = { floor: -1, rack: -1, was: [-1, -1], since: 1 };
  const show = (town: number) => {
    if (town === board.town) return;
    board.was = board.now;
    board.now = dots(SIGNS[town], DOTS);
    Object.assign(board, { town, turned: 0, since: 0, version: board.version + 1 });
    picks.forEach((el) => {
      const [of, kind] = (el.dataset.worldPick ?? "").split(":");
      if (of === "board") el.setAttribute("aria-pressed", String(Number(kind) === town));
    });
  };
  /** The country, with a source or without, that comes nearest to the middle of what is seen of the globe, and has not had its turn lately. */
  const nextCountry = (middles: Vec3[], quoted: boolean) => {
    let [best, most] = [-1, 0];
    middles.forEach((middle, i) => {
      if (!COUNTRIES[i].source === quoted || recent.includes(i)) return;
      const [x, y, z] = towards(middle, stance);
      // On its way to the front rather than past it, and clear of the edge.
      const good = z - 0.5 * Math.abs(x + 0.2) - 0.4 * Math.abs(y - 0.25);
      if (good > most) [best, most] = [i, good];
    });
    return best;
  };

  return {
    update(route: Plan, pieces: Pieces, { here, next, hold, flight, dt, wound, calm, lit, standing, wall, globe }: Moment): PieceState[] {
      /** What goes round goes back with the page; the rest only goes on. */
      const on = dt + Math.abs(wound);
      if (!calm) turning += dt + wound;
      const { risen, power } = screenState(PIECES.length, here.pieces, next?.pieces ?? here.pieces, flight, next?.way.props ?? PROPS);
      // Some only go up once the camera turns to them.
      const { on: view, off } = viewAt(hold, 2, here.rests);
      const facing = here.turns && view === 0 ? off : 1;
      const turned = ramp(facing, 0.05, 0.9);
      if (here.later >= 0) [risen[here.later], power[here.later]] = [risen[here.later] * turned, power[here.later] * turned];
      if (next && next.later >= 0) risen[next.later] = power[next.later] = 0;
      const states: PieceState[] = [];
      const screen = route.wheel;
      close = PIECES.map((name, i) => {
        // The wheel goes with its product's screen.
        const its = (scene?: Scene) => (name === "wheel" ? scene?.kind === "stop" && scene.lit.has(screen) : scene?.pieces.has(i));
        if (its(here)) return (1 - ramp(flight, 0, 0.16)) * ramp(facing, 0.66, 0.97);
        return its(next) && !next?.turns ? ramp(flight, 0.8, 1) : 0;
      });
      /** Those that are up: how far, and what is particular to each. They are built as the camera comes, and go down whole, through the floor. */
      const add = (
        name: PieceName,
        state: (up: number) => Omit<PieceState, "piece" | "at" | "shine">,
        up = risen[PLACE[name]],
        shine = power[PLACE[name]],
        [x, y, z, turn] = route.stands[PLACE[name]],
      ) => {
        if (up <= 0.002) return;
        const stands = (scene: Scene) => (name === "wheel" ? scene.lit.has(screen) : scene.pieces.has(PLACE[name]));
        const going = flight > 0 && stands(here) && next && !stands(next);
        const sunk = going ? (1 - up) * route.depths[PLACE[name]] : 0;
        states.push({ piece: PLACE[name], at: [x, y - sunk, z, turn], shine, ...state(going ? 1 : up) });
      };

      add("run", (up) => ({
        mode: READS.run,
        grown: [up, up * runClock.ghost, up, up],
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
        const { x, y, z, turn, w, h } = standing[screen];
        add(
          "wheel",
          (up) => ({ mode: READS.rounds, grown: [up, up, up, 0], spun: [turning * SPEEDS[0], turning * SPEEDS[1], turning * SPEEDS[2], 0], scale: w / (HUB * 2) }),
          lit.risen[screen],
          lit.power[screen] * lit.shine[screen],
          [x, y + h / 2, z, turn],
        );
      }
      // Once somebody has seen it sorted it stays so, whichever way they come back.
      if (risen[PLACE.stacks] <= 0.002) sorted = Math.floor(sorted);
      else if (calm) sorted = 1;
      else if (close[PLACE.stacks] > 0.3 || sorted > 0) sorted = Math.min(1, sorted + on / SORTING);
      add("stacks", (up) => ({ mode: READS.sorting, grown: [up, 0, 0, 0], read: sorted, head: [kindOf("stacks"), 0, 0, 0] }));
      // Beside the tower they are only what comes next.
      const quiet = here.lit.has(screen) ? 1 : 0.35 + 0.65 * ramp(flight, 0, 0.4);
      add(
        "lanes",
        (up) => ({
          mode: READS.lanes,
          grown: [up, clamp01(up * 2 - 1), clamp01(up * 2 - 1), 0],
          spun: [0, (turning / LANES[0].seconds) % 1, (turning / LANES[1].seconds) % 1, 0],
          head: [pieces.lanes.long, 0, 0, 0],
        }),
        risen[PLACE.lanes],
        power[PLACE.lanes] * quiet,
      );
      const enemy = kindOf("valley");
      if (enemy >= 0) lives = enemy;
      aside += ((enemy >= 0 ? 1 : 0) - aside) * (calm ? 1 : 1 - Math.exp(-dt * 14));
      add("valley", (up) => {
        const alive = clamp01(up * 2 - 1);
        return { mode: READS.kind, grown: [up, alive, alive, 0], read: enemy };
      });

      // It holds still under a pointer, and says what that is on.
      const under = globe ? pieces.globe.countryAt(untold(globe, stance)) : -1;
      const quoted = kindOf("globe") !== 0;
      const other = told.at >= 0 && !COUNTRIES[told.at].source === quoted;
      if (calm) stance.spun = FIRST;
      else if (!globe && risen[PLACE.globe] > 0) stance.spun += (dt + wound) * SPIN;
      if (globe) told = { at: under, since: 0, asked: true };
      else if (told.asked || told.since > NAMED || other) {
        recent = [...recent, told.at].slice(-14);
        told = { at: nextCountry(pieces.globe.middles, quoted), since: 0, asked: false };
      } else told.since = calm ? NAMED / 2 : told.since + on;
      add("globe", (up) => {
        // It comes apart from the pole down as it sinks, or its cap would lie on the floor at the end like something spilt.
        const whole = up < 1 ? up : clamp01((risen[PLACE.globe] - 0.15) / 0.4);
        return {
          mode: READS.globe,
          grown: [whole, whole, clamp01(whole * 1.35 - 0.35), 0],
          spun: [stance.spun, stance.leans, 0, 0],
          head: [told.at, kindOf("globe"), 0, 0],
          aura: 1,
        };
      });

      if (risen[PLACE.rings] <= 0.002) rounds = 0;
      else if (calm) rounds = JUDGED;
      else if (close[PLACE.rings] > 0.3 || rounds > 0) rounds += on * (rounds < 2 ? JUDGING : RESTING);
      // The lamp is so much higher than its rings that it would be left behind when they go down: it shrinks as they go. The cube undoes how the shader lets things grow.
      const left = clamp01(1 - ((1 - risen[PLACE.rings]) * route.depths[PLACE.rings]) / TALL);
      const lamp = left < 1 ? (1 - Math.cbrt(1 - left)) / 1.5 : 1;
      add("rings", (up) => ({ mode: READS.review, grown: [up, Math.min(lamp, clamp01(up * 2 - 1)), up < 1 ? up : lamp, 0], read: rounds, head: [kindOf("rings"), 0, 0, 0] }));

      const town = kindOf("board");
      if (town >= 0) show(town);
      // It keeps what it says once the camera leaves: that is what takes off from it.
      else if (!calm && flight === 0 && close[PLACE.board] > 0.3 && (board.since += dt + Math.abs(wound) * LEAFS) > SHOWN && board.turned >= 1) show((board.town + 1) % SIGNS.length);
      board.turned = calm ? 1 : Math.min(1, board.turned + dt / TURNING);
      add("board", (up) => ({ mode: READS.nothing, grown: [up, 0, 0, 0] }));

      const [floor, rack] = [Number(wall.worldFloor ?? -1), Number(wall.worldRack ?? -1)];
      if (floor !== light.floor || rack !== light.rack) light = { floor, rack, was: [light.floor, light.rack], since: 0 };
      light.since = calm ? 1 : Math.min(1, light.since + dt / LIGHTS);
      add("racks", (up) => ({ mode: READS.racks, grown: [up, up, 0, 0], read: light.since, head: [floor, rack, light.was[0], light.was[1]] }));

      const goal = plot.sent ? 1 : (plot.floors / plot.of) * 0.42;
      high = calm ? goal : high + (goal - high) * (1 - Math.exp(-dt * (plot.sent ? 1.6 : 5)));
      // The shader eases how things go up; this one has to stop at its floors.
      add("plot", (up) => ({ mode: READS.nothing, grown: [up, (up * (1 - Math.cbrt(1 - high))) / 1.5, 0, 0] }));
      return states;
    },

    board,

    /** The rover's place in the world, smoothed over the way back to the start; null while nothing moves. */
    lead(route: Plan, pieces: Pieces, dt: number): Vec3 | null {
      if (!dt) return (lead = null);
      const [x, y, z] = (pieces.run as RoadPiece).rover(runClock.share);
      const goal = stood([x, y, z], route.stands[PLACE.run]);
      const was = lead ?? goal;
      const by = 1 - Math.exp(-dt * 1.8);
      return (lead = was.map((v, c) => v + (goal[c] - v) * by) as Vec3);
    },

    /** Where a named place of a piece is in the world: "stacks:known". */
    place(route: Plan, pieces: Pieces, name: string): Vec3 | null {
      const [which, key] = name.split(":") as [PieceName, string];
      const point = pieces[which]?.marks[key];
      return point ? stood(point, route.stands[PLACE[which]]) : null;
    },

    /** The share of every stack that is home. */
    stacked: () => landed(sorted),

    /** Where a mark stands, how much of it shows, and what it says by now if that changes. */
    mark(route: Plan, pieces: Pieces, name: string, states: PieceState[]): { at: Vec3; shows: number; names?: string; says?: string } | null {
      const [which, key] = name.split(":") as [PieceName, string];
      const state = states.find((s) => s.piece === PLACE[which]);
      if (which === "globe") {
        const country = COUNTRIES[told.at];
        if (!state || !country) return null;
        const { radius, middles } = pieces.globe;
        const [x, y, z] = towards(middles[told.at], stance);
        const at = stood([x, y, z].map((v) => v * (radius + 0.3)) as Vec3, route.stands[PLACE.globe]);
        const fades = told.asked ? 1 : clamp01(Math.min(told.since, NAMED - told.since) * 5);
        const shows = close[PLACE.globe] * clamp01(z * 4 - 0.4) * fades;
        return { at, shows, names: country.name, says: country.source ?? "no official source found" };
      }
      const home = name === "valley:home" ? HAUNTS[lives] : undefined;
      const at = this.place(route, pieces, home ? `valley:home${lives}` : name);
      if (!state || !at) return null;
      // Its beam goes up out of the strip.
      if (name === "valley:alcatraz" && route.strip) at[1] *= 0.36;
      let shows = clamp01(state.grown[0] * 5 - 4) * clamp01(state.shine) * close[PLACE[which]];
      if (name === "run:refused" && runClock.refused < 0) shows = 0;
      // On a small screen the two would stand in each other's way.
      if (name === "run:start" && route.strip && runClock.refused >= 0) shows = 0;
      if (name === "run:lost") shows *= clamp01(runClock.ghost * 12 - 11);
      if (which === "valley") shows *= home ? aside : 1 - aside;
      if (home) return { at, shows, names: home.name, says: home.here === home.all ? `all ${home.all} live here` : `${home.here} of ${home.all} live here` };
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
      if (same) return false;
      for (const el of picks) {
        // Which town the board shows is another matter.
        if (el.dataset.worldPick?.startsWith("board")) el.dataset.on = String(el === pick);
        else single(el, el === pick);
      }
      return true;
    },
  };
}
