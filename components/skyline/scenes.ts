import { calendarHalves } from "@/lib/github/calendar";
import {
  type Box,
  type Panel,
  type Shot,
  type Tower,
  type Vec3,
  aim,
  calendarShot,
  castToDepth,
  fitShot,
  mixShot,
  panelCorners,
  project,
  shot,
  toPose,
  viewProjection,
} from "@/lib/skyline/camera";
import { type Gate, castToHeight, field, gateCorners, gateShot, hangGate, squareAt } from "@/lib/skyline/gate";
import { HUB, type Piece } from "@/lib/skyline/pieces";
import { type Beat, STRAIGHT, type Way, linger } from "@/lib/skyline/route";

/** Where the hero name stands: behind the last row of towers. */
export const NAME_Z = -14;
/** Lens of the hero, and of the landing it ends in. */
const WIDE_FOV = 24;
const TALL_FOV = 30;
/** The city from its first week to its last, in world units either way. */
const SPAN = 1.2727;

/**
 * Where the product screens stand, in the order the page visits them:
 * x, z, turn in degrees, width. They run along the front of the city from
 * left to right, the way the year does and the index reads.
 */
const STANDS: Array<[number, number, number, number]> = [
  [-36, 10.5, -4, 9.6],
  [-23, 11.5, 5, 9.6],
  [-10.5, 10.2, -5, 9.6],
  [2, 11.5, 4, 9.6],
  [15, 10.5, -4, 9.6],
  [27, 11, 0, 7.4],
  [36, 11, 0, 7.4],
  [45, 11, 0, 7.4],
];
/** No two flights between the products are the same. */
const WAYS: Way[] = [
  { back: 0.45, climb: 4, swing: 0 }, // down out of the air, from the whole row
  { back: 0.6, climb: -3, swing: -14 }, // low along the wet floor
  { back: 1.2, climb: 26, swing: 10 }, // up over the roofs
  { back: 0.5, climb: 2, swing: -40 }, // round from the side
  { back: 0.7, climb: 8, swing: 20 },
];
/** The gap between a screen's foot and the wet floor. */
const FOOT = 0.35;
/** The set pieces (lib/skyline/pieces.ts), in the order the renderer has them. */
export const PIECES = ["run", "wheel", "valley", "plot"] as const;
export type PieceName = (typeof PIECES)[number];
export type Pieces = Record<PieceName, Piece>;
/** The run and the valley lie on the floor in front of their products' screens. */
const RUN_AT = { wide: [-41.5, 0, 17.2, 0], tall: [-36, 0, 24.5, 0] } as const;
const VALLEY_AT = [15, 0, 20.4, 0] as const;
/** The room under the row of screens for their names, in pixels. */
const NAMES = 16;
/** The gate over the city: how wide, and how far above the tallest day. */
const GATE_WIDTH = 78;
const GATE_OVER = 2.4;

export type Scene = Beat & {
  kind: "hero" | "ride" | "calendar" | "overview" | "stop" | "run" | "gate" | "checks" | "stack" | "finale";
  el: HTMLElement;
  /** Whether it stays on screen between those, and how much taller than the window it is. */
  holds: boolean;
  over: number;
  /** The view at `hold` (0..1) of the way through the beat. */
  shot: (hold: number) => Shot;
  /** The screens that are on. */
  lit: ReadonlySet<number>;
  /** The set pieces that stand here, by their place in PIECES. The wheel goes with its product's screen instead. */
  pieces: ReadonlySet<number>;
  /** How far the air takes their colour. */
  tint: number;
  /** Its small print over the sky (data-world-dry), and what that goes along with: no rain falls through it. */
  dry: { on: Element; box: Box } | null;
  /** The first words under its set piece, where some come up over it: the marks on it end above them. */
  floor: Element | null;
  /** How the flight that leads here goes. */
  way: Way;
  /**
   * What the picture hangs on: it was planned with this element's top at
   * `rest`, and goes along where that scrolls: for the `over` pixels it is
   * taller than the window, and all the way in (`comes`) or out (`goes`)
   * if it does that like any page.
   */
  hung: { el: HTMLElement; rest: number; over: number; comes: boolean; goes: boolean } | null;
};

export type Plan = {
  scenes: Scene[];
  panels: Panel[];
  /** The hero name's place in the world, and where that is at rest. */
  name: { anchor: Vec3; x: number; y: number; w: number };
  fold: [number, number];
  /** The plane the commits have to pass, and where it stops some of them. */
  gate: Gate | null;
  stops: Vec3[];
  /** Where each of PIECES stands: x, y, z and its turn in degrees. */
  stands: Array<[number, number, number, number]>;
  /** The product screen the wheel stands in for, or -1. */
  wheel: number;
  /** How far through the year the ride is, at a share of its scroll. */
  ride: (hold: number) => number;
};

/** What the route has to know about the city: its length, its days, the tallest of them, and where tomorrow goes. */
export type City = { weeks: number; towers: Tower[]; peak: Tower; tomorrow: { x: number; z: number } };

/** Whether the page has its wide composition (--wide in app/styles/scene.css). */
export const isWide = (world: HTMLElement) => getComputedStyle(world).getPropertyValue("--wide").trim() === "1";

/** A point of a set piece, in the world. */
export function stood([x, y, z]: Vec3, [ax, ay, az, turn]: readonly [number, number, number, number]): Vec3 {
  const c = Math.cos((turn * Math.PI) / 180);
  const s = Math.sin((turn * Math.PI) / 180);
  return [ax + c * x + s * z, ay + y, az + c * z - s * x];
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** The nearest sticky element around `el`, or itself. */
function pinOf(el: HTMLElement, root: HTMLElement): HTMLElement | null {
  for (let at: HTMLElement | null = el; at && at !== root; at = at.parentElement) {
    if (getComputedStyle(at).position === "sticky") return at;
  }
  return null;
}

/** A slow move from one view to another while the section holds. */
const between = (a: Shot, b: Shot) => (u: number) => mixShot(a, b, u);

/**
 * Reads the page and plans the camera's route over it. Every view is
 * solved from the layout: the screens stand where the figures are, the
 * whole row of them fills the space left for it (data-world-stage), the
 * calendar lands on the SVG, the ground meets the hero's horizon. So the
 * stylesheet alone decides the composition, at any size.
 */
export function plan(world: HTMLElement, view: { width: number; height: number }, { weeks, towers, peak, tomorrow }: City, pieces: Pieces): Plan {
  const { width, height } = view;
  const aspect = width / height;
  const wide = isWide(world);
  const origin = world.getBoundingClientRect();
  const topOf = (el: Element) => el.getBoundingClientRect().top - origin.top;
  /** Where an element sits on screen once its section is pinned. */
  const pinned = (el: Element): Box => {
    const box = el.getBoundingClientRect();
    const pin = pinOf(el as HTMLElement, world);
    const frame = pin?.getBoundingClientRect();
    // A pin taller than the window sticks above it, but arrives at its top.
    const stuck = pin ? Math.max(0, parseFloat(getComputedStyle(pin).top) || 0) : 0;
    return {
      left: box.left - origin.left,
      top: frame ? stuck + box.top - frame.top : box.top - origin.top,
      width: box.width,
      height: box.height,
    };
  };

  /** Around words that fly in, where they come to rest on their pin, wherever they are right now. */
  const landed = (words: HTMLElement[]): Scene["dry"] => {
    const shown = words.filter((el) => el.offsetWidth > 0);
    if (shown.length === 0) return null;
    const on = pinOf(shown[0], world) ?? world;
    const edges = shown.map((el) => {
      let [left, top] = [0, 0];
      for (let at: HTMLElement | null = el; at && at !== on; at = at.offsetParent as HTMLElement | null) {
        left += at.offsetLeft;
        top += at.offsetTop;
      }
      return { left, top, right: left + el.offsetWidth, bottom: top + el.offsetHeight };
    });
    const left = Math.min(...edges.map((e) => e.left));
    const top = Math.min(...edges.map((e) => e.top));
    return { on, box: { left, top, width: Math.max(...edges.map((e) => e.right)) - left, height: Math.max(...edges.map((e) => e.bottom)) - top } };
  };

  // ---- the screens ----
  const figures = Array.from(world.querySelectorAll<HTMLElement>("[data-world-screen]"));
  const flat = figures.map((el) => getComputedStyle(el).getPropertyValue("--flat").trim() === "1");
  const boxes = figures.map(pinned);
  const panels: Panel[] = figures.map((_, i) => {
    const [x, z, turn, w] = STANDS[i % STANDS.length];
    const box = boxes[i];
    const ratio = flat[i] || box.width < 1 ? 0.625 : box.height / box.width;
    return { x, y: FOOT, z, turn, w, h: w * ratio };
  });
  const everything = new Set(panels.map((_, i) => i));
  // The wheel stands where its product's screen would.
  const wheel = figures.findIndex((el) => el.dataset.worldScreen === "wheel");
  if (wheel >= 0) panels[wheel] = { ...panels[wheel], w: HUB * 2, h: HUB * 2 };
  const stands: Plan["stands"] = [
    [...(wide ? RUN_AT.wide : RUN_AT.tall)],
    wheel >= 0 ? [panels[wheel].x, FOOT + HUB, panels[wheel].z, panels[wheel].turn] : [0, -99, 0, 0],
    [...VALLEY_AT],
    [tomorrow.x, 0, tomorrow.z, 0],
  ];
  /** Everything a view of a set piece has to hold. */
  const reachOf = (name: PieceName) => pieces[name].reach.map((p) => stood(p, stands[PIECES.indexOf(name)]));
  /** All of them in the space a section leaves for the city. */
  const row = (box: Box, angles: { yaw: number; pitch: number; fov: number }) => fitShot(panels.flatMap(panelCorners), box, view, angles);
  const nothing = new Set<number>();

  // ---- the hero ----
  const heroEl = world.querySelector<HTMLElement>("[data-beat='hero']");
  const name = world.querySelector<HTMLElement>("[data-world-name]");
  const ground = world.querySelector("[data-world-horizon]");
  const horizon = heroEl && ground ? (ground.getBoundingClientRect().bottom - heroEl.getBoundingClientRect().top) / height : 0.6;
  const span = weeks * SPAN;
  const fov = wide ? WIDE_FOV : TALL_FOV;
  // The whole year across a wide screen; a tall one frames the months the
  // towers are in, from far enough back that the name stays clear of them.
  const shown = wide ? span * 1.02 : Math.min(span, 56);
  const distance = shown / 2 / (Math.tan((fov * Math.PI) / 360) * aspect) + 4;
  const target: Vec3 = [wide ? 0 : Math.min(peak.x - 6, (span - shown) / 2), 0, 0];
  const rest = aim(
    shot(target, { yaw: wide ? -11 : -16, pitch: wide ? 7 : 8, distance, fov }),
    [target[0], 0, NAME_Z],
    { x: 0.5, y: horizon },
    aspect,
  );
  // The name is scaled about the middle of its foot.
  const nameX = name ? name.offsetLeft + name.offsetWidth / 2 : width / 2;
  const anchor = castToDepth(toPose(rest), { x: nameX, y: horizon * height }, view, NAME_Z);
  const at = project(viewProjection(toPose(rest), aspect), anchor, width, height);

  // ---- the ride ----
  const reach = span / 2 - 6;
  const best = Math.min(1, Math.max(0, (peak.x + reach) / (reach * 2)));
  const ride = linger(best, 0.07, 2.4);

  // ---- the landing ----
  const halves = calendarHalves(weeks);
  const svgs = Array.from(world.querySelectorAll<SVGSVGElement>("[data-world-calendar]"));
  const squares = svgs.map(pinned);
  const landing = squares.length === 2 ? calendarShot([squares[0], squares[1]], halves, view, fov) : null;

  // ---- the gate ----
  const ribbon = Array.from(world.querySelectorAll<SVGSVGElement>("[data-world-gate]")).find((el) => el.getBoundingClientRect().width > 0);
  const gate = ribbon
    ? hangGate(field((ribbon.dataset.worldGate ?? "").split(",").map(Number), Number(ribbon.dataset.rows)), GATE_WIDTH, [0, peak.height + GATE_OVER, 0])
    : null;
  let stops: Vec3[] = [];

  // ---- every section, in order ----
  const scenes: Scene[] = [];
  for (const el of world.querySelectorAll<HTMLElement>("[data-beat]")) {
    const kind = el.dataset.beat as Scene["kind"];
    const top = topOf(el);
    const pin = el.querySelector<HTMLElement>("[data-pin]");
    const stage = el.querySelector<HTMLElement>("[data-world-stage]");
    const holds = !!pin && getComputedStyle(pin).position === "sticky";
    const over = holds ? Math.max(0, pin.offsetHeight - height) : 0;
    // A pinned section holds until its end; a phone's stop, whose copy
    // slides up over the screen, until that copy is nearly through.
    const enter = holds ? top : top - height * 0.12;
    const leave = holds ? top + el.offsetHeight - pin.offsetHeight + over : top + el.offsetHeight - height * 0.78;
    // After one that does not hold there is nothing to fly away from: it comes in like any page.
    const comes = holds && scenes.length > 0 && scenes[scenes.length - 1].hung?.goes === true;
    const after = (kind === "run" || stage?.dataset.worldPiece) && stage?.nextElementSibling;
    const under = after && pinned(after).top >= pinned(stage).top + stage.offsetHeight - 1;
    const common = {
      kind,
      el,
      holds,
      over,
      enter,
      leave: Math.max(enter, leave),
      lit: nothing,
      pieces: nothing,
      tint: 0,
      dry: landed(Array.from(el.querySelectorAll<HTMLElement>("[data-world-dry]"))),
      floor: under ? after.firstElementChild : null,
      way: STRAIGHT,
      hung: holds ? { el: pin, rest: 0, over, comes, goes: false } : null,
    };

    if (kind === "hero") {
      scenes.push({ ...common, enter: 0, leave: 0, shot: () => rest });
    } else if (kind === "ride") {
      // Near the best day it slows down, and steps back until all of it fits.
      const by = (u: number) => Math.exp(-(((u - best) / 0.11) ** 2)) * Math.max(0, peak.height - 6);
      const along = (u: number, rise: number) => [mix(-reach, reach, u), mix(rise, rise + 3, u) + by(u) * 0.36, mix(1.5, 0.5, u)] as Vec3;
      scenes.push({
        ...common,
        hung: null,
        shot: (hold) => {
          const u = ride(hold);
          return wide
            ? shot(along(u, 1.2), { yaw: mix(58, 42, u), pitch: mix(7, 6, u), fov: 46, distance: mix(13, 17, u) + by(u) * 1.7, sx: 0.12, sy: -0.08 })
            : shot(along(u, 1.6), { yaw: mix(64, 50, u), pitch: mix(8, 7, u), fov: 52, distance: mix(16, 21, u) + by(u) * 1.2, sx: 0.05, sy: -0.2 });
        },
      });
    } else if (kind === "calendar") {
      if (landing) scenes.push({ ...common, shot: () => landing.shot });
    } else if (kind === "overview" && stage) {
      const box = pinned(stage);
      if (wide) box.height -= NAMES;
      scenes.push({
        ...common,
        lit: everything,
        tint: 0.22,
        shot: wide
          ? between(row(box, { yaw: 32, pitch: 21, fov: 30 }), row(box, { yaw: 24, pitch: 17, fov: 30 }))
          : between(row(box, { yaw: 58, pitch: 17, fov: 38 }), row(box, { yaw: 50, pitch: 15, fov: 38 })),
      });
    } else if (kind === "stop") {
      const here = figures.flatMap((figure, i) => (el.contains(figure) && !flat[i] ? [i] : []));
      if (here.length === 0) {
        // Its pictures are plain page content at this size: only the city
        // behind them, low, with clear sky for the title.
        scenes.push({
          ...common,
          hung: { el, rest: 0, over: el.offsetHeight, comes: false, goes: true },
          shot: (u) => shot([mix(-6, 2, u), 1, 0], { yaw: mix(26, 12, u), pitch: 6, fov: 38, distance: 74, sx: 0, sy: -0.24 }),
        });
        continue;
      }
      const left = Math.min(...here.map((i) => boxes[i].left));
      const right = Math.max(...here.map((i) => boxes[i].left + boxes[i].width));
      const first = boxes[here[0]];
      let subject = panels[here[0]];
      if (here.length > 1) {
        // Side by side on the page, so side by side in the city.
        const unit = subject.w / first.width;
        const middle = panels[here[1]];
        for (const i of here) {
          panels[i] = { ...middle, x: middle.x + (boxes[i].left + boxes[i].width / 2 - (left + right) / 2) * unit, w: boxes[i].width * unit, h: boxes[i].height * unit };
        }
        subject = { ...middle, w: (right - left) * unit, h: first.height * unit };
      }
      // With a set piece the shot is of that and the screen together, in the room the section leaves them.
      const name = stage?.dataset.worldPiece as PieceName | undefined;
      const box = stage ? pinned(stage) : { left, top: first.top, width: right - left, height: first.height };
      // A phone's screen comes up with its own title, and holds at the top.
      const rider = holds ? null : pinOf(figures[here[0]], el);
      const corners = name === "wheel" ? reachOf(name) : name ? [...panelCorners(subject), ...reachOf(name)] : panelCorners(subject);
      // Turned toward the side the copy is on.
      const side = here.length > 1 || !wide ? 0 : (left + right) / 2 / width > 0.5 ? 1 : -1;
      const from = (yaw: number, pitch: number) => fitShot(corners, box, view, { yaw: yaw - subject.turn, pitch, fov: wide ? 34 : 40 });
      const shots = {
        run: () => rest,
        plot: () => rest,
        wheel: wide ? between(from(-31, 7), from(-13, 4)) : between(from(-26, 6), from(20, 5)),
        // Wide, it turns the way that keeps its near corner off the words under it.
        valley: wide ? between(from(20, 34), from(34, 29)) : between(from(18, 40), from(-8, 34)),
      };
      scenes.push({
        ...common,
        ...(rider ? { leave: top + el.offsetHeight - height * 0.95, hung: { el: rider, rest: parseFloat(getComputedStyle(rider).top) || 0, over: 0, comes: true, goes: true } } : null),
        lit: new Set(here),
        pieces: name === "valley" ? new Set([PIECES.indexOf(name)]) : nothing,
        // Three colours at once would only make a grey sky.
        tint: here.length > 1 ? 0.3 : 1,
        way: here.length > 1 ? { back: 0.4, climb: 9, swing: -12 } : wide ? WAYS[here[0] % WAYS.length] : { ...WAYS[here[0] % WAYS.length], ahead: 1 },
        shot: name ? shots[name] : here.length > 1 ? between(from(1.5, 3.6), from(-1.5, 3)) : wide ? between(from(side * 13.5, 4.6), from(side * 8.5, 3.4)) : between(from(7, 5), from(-5, 5)),
      });
    } else if (kind === "run" && stage) {
      // The first product's own run: on a wide window its screen stays on behind it.
      const box = pinned(stage);
      const from = (yaw: number, pitch: number) => fitShot(reachOf("run"), box, view, { yaw, pitch, fov: wide ? 34 : 44 });
      scenes.push({
        ...common,
        lit: wide ? new Set([0]) : nothing,
        pieces: new Set([PIECES.indexOf("run")]),
        tint: 0.8,
        way: { back: 0.12, climb: 6, swing: -10 },
        shot: wide ? between(from(-9, 30), from(7, 24)) : between(from(-7, 34), from(5, 28)),
      });
    } else if (kind === "gate" && stage && gate) {
      const box = pinned(stage);
      const from = (yaw: number, pitch: number) => fitShot(gateCorners(gate), box, view, { yaw, pitch, fov: wide ? 36 : 44 });
      const [first, last] = wide ? [from(-10.8, 34.6), from(-9.2, 33.4)] : [from(-20.8, 32.6), from(-19.2, 31.4)];
      // Each stands over its story halfway through the slow move.
      const middle = toPose(mixShot(first, last, 0.5));
      stops = Array.from(el.querySelectorAll("[data-world-stop]"), (at) => {
        const { left, top } = pinned(at);
        return squareAt(gate, castToHeight(middle, { x: left, y: top }, view, gate.y));
      });
      scenes.push({ ...common, way: { back: 0.25, climb: 12, swing: 0 }, shot: between(first, last) });
    } else if (kind === "checks" && ribbon && gate) {
      const above = gateShot(gate, pinned(ribbon), view, fov);
      scenes.push({ ...common, shot: () => above });
    } else if (kind === "stack" && stage) {
      // The whole row nearly head on, so each stands over its own name.
      const box = pinned(stage);
      scenes.push({
        ...common,
        lit: everything,
        tint: 0.2,
        way: { back: 0.1, climb: -6, swing: 0 },
        shot: wide
          ? between(row(box, { yaw: -5, pitch: 6, fov: 30 }), row(box, { yaw: 5, pitch: 5, fov: 30 }))
          : between(row(box, { yaw: 54, pitch: 13, fov: 38 }), row(box, { yaw: 46, pitch: 11, fov: 38 })),
      });
    } else if (kind === "finale" && stage) {
      // The end of the year, and past it the floor nothing stands on yet.
      // The page scrolls on under this last view, and the city with it.
      const box = pinned(stage);
      const foot = { x: (box.left + box.width / 2) / width, y: (box.top - top + box.height * (wide ? 0.86 : 0.7)) / height };
      const from = (yaw: number, pitch: number, distance: number) =>
        aim(shot([tomorrow.x, 0, tomorrow.z], { yaw, pitch, fov: wide ? 30 : 38, distance }), [tomorrow.x, 0, tomorrow.z], foot, aspect);
      // A narrow window has its words across all of it: the camera steps
      // back until the towers cover no more than their feet.
      const words = pinned(el.querySelector("h2") ?? stage);
      const clear = (s: Shot) => {
        const vp = viewProjection(toPose(s), aspect);
        return towers.every((t) => {
          const p = project(vp, [t.x, t.height, t.z], width, height);
          return p.w <= 0 || p.x < words.left || p.x > words.left + words.width || p.y > words.top - top + words.height * 0.6;
        });
      };
      let back = 48;
      while (!wide && back < 130 && !(clear(from(30, 8, back)) && clear(from(24, 7, back * 0.92)))) back += 4;
      scenes.push({
        ...common,
        enter: top,
        leave: top + el.offsetHeight - height * 0.5,
        pieces: new Set([PIECES.indexOf("plot")]),
        way: { back: 0.3, climb: 5, swing: 10 },
        hung: { el, rest: 0, over: 0, comes: true, goes: true },
        shot: wide ? between(from(27, 7, 34), from(20, 6, 32)) : between(from(30, 8, back), from(24, 7, back * 0.92)),
      });
    }
  }

  return { scenes, panels, name: { anchor, x: at.x, y: at.y, w: at.w }, fold: landing?.fold ?? [0, 0], gate, stops, stands, wheel, ride };
}
