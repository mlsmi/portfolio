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
import { type Beat, STRAIGHT, type Way, linger, ramp } from "@/lib/skyline/route";

/** Where the hero name stands, and the last section's words: behind the last row of towers. */
const NAME_Z = -14;
const SIGN_Z = -5.5;
/** How far down its box the letters' feet are (transform-origin in app/styles/finale.css). */
const SIGN_FEET = 0.94;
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
/** No two flights between the products are the same. In an upright window they stay close and turn: from far off all of it would be sky. */
const WAYS: Way[] = [
  { back: 0.45, climb: 4, swing: 0, ahead: 0.7 }, // down out of the air, from the whole row
  { back: 0.6, climb: -3, swing: -14 }, // low along the wet floor
  { back: 0.12, climb: 1, swing: 0 }, // a step to the side, along the cable
  { back: 1, climb: 20, swing: 12 }, // up over the roofs
  { back: 0.5, climb: 4, swing: -36 }, // round from the side
];
const WAYS_TALL: Way[] = [
  { back: 0.1, climb: 2, swing: 16, ahead: 1 },
  { back: 0.12, climb: -2, swing: -18, ahead: 1 },
  { back: 0.12, climb: 1, swing: 8, ahead: 1 },
  { back: 0.35, climb: 10, swing: 14, ahead: 1 },
  { back: 0.2, climb: 3, swing: -30, ahead: 1 },
];
/** The gap between a screen's foot and the wet floor. */
const FOOT = 0.35;
/** The set pieces (lib/skyline/pieces.ts), in the order the renderer has them. */
export const PIECES = ["run", "tower", "wheel", "field", "valley", "plot", "cable"] as const;
export type PieceName = (typeof PIECES)[number];
export type Pieces = Record<PieceName, Piece>;
/** Each one's number for the renderer. */
export const PLACE = Object.fromEntries(PIECES.map((name, i) => [name, i])) as Record<PieceName, number>;
/** The run, the heap that is sorted and the valley lie on the floor in front of their products' screens. */
const RUN_AT = { wide: [-41.5, 0, 17.2, 0], tall: [-36, 0, 24.5, 0] } as const;
const FIELD_AT = { wide: [7.2, 0, 16.8, 0], tall: [2, 0, 18.4, 0] } as const;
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
  /** Screens that take turns, in that order, and how far along the row of them it is: 0 at the first, 1 at the second. */
  turns: { order: number[]; at: (hold: number) => number } | null;
  /** The set pieces that stand here, by their number (PLACE). The wheel goes with its product's screen instead. */
  pieces: ReadonlySet<number>;
  /** How far the air takes their colour. */
  tint: number;
  /** Its small print on the picture (data-world-dry), and what that goes along with: no rain falls through it, no light runs behind it. */
  dry: Array<{ on: Element; box: Box }>;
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

/** Words standing in the city: the middle of their foot, and where in the window and how far away that is at rest. */
type Sign = { anchor: Vec3; x: number; y: number; w: number };

export type Plan = {
  scenes: Scene[];
  panels: Panel[];
  /** The hero name's place in the world, and where that is at rest. */
  name: Sign;
  /** The same for the last section's words, in the view the camera arrives with. */
  sign: Sign | null;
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

/** The header bar's foot, with a little air. No flag hangs higher. */
export const CEILING = 76;

/** A view let down until a screen in it is clear of the header bar. */
export function underBar(seen: Shot, screen: Panel, { width, height }: { width: number; height: number }): Shot {
  const vp = viewProjection(toPose(seen), width / height);
  const top = Math.min(...panelCorners(screen).map((corner) => project(vp, corner, width, height).y));
  return { ...seen, sy: seen.sy - (Math.max(0, CEILING + 8 - top) / height) * 2 };
}

/** The numbers in a data attribute. */
const listed = (list = "") => list.split(",").map(Number);

/** What the route has to know about the city: its length, its days, the tallest of them, and where tomorrow goes. */
export type City = { weeks: number; towers: Tower[]; peak: Tower; tomorrow: { x: number; z: number } };

/** Whether the page has its wide composition (--wide in app/styles/scene.css). */
export const isWide = (world: HTMLElement) => getComputedStyle(world).getPropertyValue("--wide").trim() === "1";

/** Where on the floor the i-th product's screen stands, or as many widths to the right of its middle. */
export const footOf = (i: number, right = 0): [number, number] => {
  const [x, z, turn, width] = STANDS[i % STANDS.length];
  const [at, , deep] = stood([right * width, 0, 0], [x, 0, z, turn]);
  return [at, deep];
};

/** How wide the i-th product's screen is, and how high over the floor its upper edge, given how high it is for its width. */
export function screenAt(i: number, ratio: number): { width: number; sill: number } {
  const width = STANDS[i % STANDS.length][3];
  return { width, sill: FOOT + width * ratio };
}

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

  /** Where words that fly in come to rest in `on`, wherever they are right now. */
  const resting = (el: HTMLElement, on: Element): Box => {
    let [left, top] = [0, 0];
    for (let at: HTMLElement | null = el; at && at !== on; at = at.offsetParent as HTMLElement | null) {
      left += at.offsetLeft;
      top += at.offsetTop;
    }
    return { left, top, width: el.offsetWidth, height: el.offsetHeight };
  };
  /**
   * The place of some small print on its pin; with "words", around what it
   * holds, where it takes up more room than that; with "over", all of the
   * window down to where it ends.
   */
  const landed = (print: HTMLElement): Scene["dry"] => {
    const words = print.dataset.worldDry === "words" ? (Array.from(print.children) as HTMLElement[]) : [print];
    const shown = words.filter((el) => el.offsetWidth > 0);
    if (shown.length === 0) return [];
    const on = pinOf(print, world) ?? world;
    const boxes = shown.map((el) => resting(el, on));
    const over = print.dataset.worldDry === "over";
    const left = over ? -width : Math.min(...boxes.map((b) => b.left));
    const top = over ? -height : Math.min(...boxes.map((b) => b.top));
    const right = over ? 2 * width : Math.max(...boxes.map((b) => b.left + b.width));
    return [{ on, box: { left, top, width: right - left, height: Math.max(...boxes.map((b) => b.top + b.height)) - top } }];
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
  /** At the foot of the screen in the same section, or higher. */
  const by = (name: PieceName, y: number): Plan["stands"][number] => {
    const i = figures.findIndex((el) => el.closest(`[data-world-piece="${name}"]`));
    return i < 0 ? [0, -99, 0, 0] : [panels[i].x, y, panels[i].z, panels[i].turn];
  };
  const places: Record<PieceName, Plan["stands"][number]> = {
    run: [...(wide ? RUN_AT.wide : RUN_AT.tall)],
    tower: by("tower", 0),
    wheel: by("wheel", FOOT + HUB),
    field: [...(wide ? FIELD_AT.wide : FIELD_AT.tall)],
    valley: [...VALLEY_AT],
    plot: [tomorrow.x, 0, tomorrow.z, 0],
    cable: [0, 0, 0, 0],
  };
  const stands = PIECES.map((name) => places[name]);
  /** Everything a view of a set piece has to hold. */
  const reachOf = (name: PieceName) => pieces[name].reach.map((p) => stood(p, places[name]));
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
  // The whole year across a wide screen; a tall one frames the months up to
  // the best day, so that the highest towers stand in the gap beside the name.
  const across = wide || aspect > 1.3;
  const lens = across ? WIDE_FOV : TALL_FOV;
  const shown = across ? span * 1.02 : Math.min(span, 60);
  const distance = shown / 2 / (Math.tan((lens * Math.PI) / 360) * aspect) + 4;
  const target: Vec3 = [across ? 0 : peak.x - shown * 0.42, 0, 0];
  const from = shot(target, { yaw: across ? -11 : -16, pitch: across ? 7 : 8, distance, fov: lens });
  const rest = aim(from, [target[0], 0, NAME_Z], { x: 0.5, y: horizon }, aspect);
  if (!across && name) rest.sx = aim(from, [peak.x, 0, peak.z], { x: Math.min(0.955, (name.offsetLeft + name.offsetWidth + width) / 2 / width) }, aspect).sx;
  /** Words whose foot has its middle here in the window, standing behind the city, that far back. */
  const standing = (seen: Shot, foot: { x: number; y: number }, z: number): Sign => {
    const anchor = castToDepth(toPose(seen), foot, view, z);
    return { anchor, ...foot, w: project(viewProjection(toPose(seen), aspect), anchor, width, height).w };
  };
  const nameX = name ? name.offsetLeft + name.offsetWidth / 2 : width / 2;
  let sign: Sign | null = null;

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
    ? hangGate(
        field(listed(ribbon.dataset.worldGate), Number(ribbon.dataset.rows), listed(ribbon.dataset.rooms)),
        GATE_WIDTH,
        [0, peak.height + GATE_OVER, 0],
      )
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
      turns: null,
      pieces: nothing,
      tint: 0,
      dry: Array.from(el.querySelectorAll<HTMLElement>("[data-world-dry]")).flatMap(landed).slice(0, 2),
      floor: under ? after.firstElementChild : null,
      way: STRAIGHT,
      // Upright, these two make way like any page (app/styles/stop.css).
      hung: holds ? { el: pin, rest: 0, over, comes, goes: !wide && (kind === "overview" || kind === "run") } : null,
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
      const steps = Number(getComputedStyle(el).getPropertyValue("--steps"));
      if (steps > 1) {
        // One after the other: the camera goes along the row of them.
        const shots = here.map((i) => (yaw: number) => fitShot(panelCorners(panels[i]), boxes[i], view, { yaw, pitch: 3.4, fov: 34 }));
        const [first, last] = [shots.map((from) => from(5)), shots.map((from) => from(-5))];
        const at = (u: number) => shots.slice(1).reduce((sum, _, i) => sum + ramp(u, (i + 1) / steps - 0.07, (i + 1) / steps + 0.07), 0);
        scenes.push({
          ...common,
          lit: new Set(here),
          turns: { order: here, at },
          tint: 0.7,
          way: { back: 0.4, climb: 9, swing: -12 },
          shot: (u) => {
            const along = at(u);
            const [a, b] = [Math.floor(along), Math.ceil(along)];
            return mixShot(mixShot(first[a], first[b], along - a), mixShot(last[a], last[b], along - a), u);
          },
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
      // Tiles lie close to the counts under them.
      const sit = name === "field" && wide ? 1 : 0.5;
      const steep = Math.min(31, Math.max(20, (height - 500) / 13));
      const from = (yaw: number, pitch: number) => fitShot(corners, box, view, { yaw: yaw - subject.turn, pitch, fov: wide ? 34 : 40 }, sit);
      const shots: Partial<Record<PieceName, Scene["shot"]>> = {
        // From low down, so it towers, and from the side its windows go round.
        tower: wide ? between(from(-19, 5), from(-9, 3)) : between(from(-24, 6), from(-10, 4)),
        // From above, or a floor full of tiles is a line; a low window has less room for it.
        field: wide ? between(from(-3, steep), from(3, steep - 3)) : between(from(-12, 42), from(8, 37)),
        wheel: wide ? between(from(-31, 7), from(-13, 4)) : between(from(-26, 6), from(20, 5)),
        // Wide, it turns the way that keeps its near corner off the words under it.
        valley: wide ? between(from(20, 34), from(34, 29)) : between(from(18, 40), from(-8, 34)),
      };
      scenes.push({
        ...common,
        ...(rider ? { leave: top + el.offsetHeight - height * 0.95, hung: { el: rider, rest: parseFloat(getComputedStyle(rider).top) || 0, over: 0, comes: true, goes: true } } : null),
        lit: new Set(here),
        // The cable lies between the wheel and the tower, and stays from the one to the other.
        pieces: name ? new Set([...(name === "wheel" ? [] : [PLACE[name]]), ...(name === "wheel" || name === "tower" ? [PLACE.cable] : [])]) : nothing,
        // Three colours at once would only make a grey sky.
        tint: here.length > 1 ? 0.3 : 1,
        way: here.length > 1 ? { back: 0.4, climb: 9, swing: -12 } : (wide ? WAYS : WAYS_TALL)[here[0] % WAYS.length],
        shot: (name && shots[name]) ?? (here.length > 1 ? between(from(1.5, 3.6), from(-1.5, 3)) : wide ? between(from(side * 13.5, 4.6), from(side * 8.5, 3.4)) : between(from(7, 5), from(-5, 5))),
      });
    } else if (kind === "run" && stage) {
      // The first product's own run: on a wide window its screen stays on behind it.
      const box = pinned(stage);
      const from = (yaw: number, pitch: number) => fitShot(reachOf("run"), box, view, { yaw, pitch, fov: wide ? 34 : 44 }, wide ? 0.7 : 0.5);
      scenes.push({
        ...common,
        lit: wide ? new Set([0]) : nothing,
        pieces: new Set([PLACE.run]),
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
      const words = resting(el.querySelector<HTMLElement>("[data-world-sign]") ?? stage, el);
      const clear = (s: Shot) => {
        const vp = viewProjection(toPose(s), aspect);
        return towers.every((t) => {
          const p = project(vp, [t.x, t.height, t.z], width, height);
          return p.w <= 0 || p.x < words.left || p.x > words.left + words.width || p.y > words.top + words.height * 0.6;
        });
      };
      let back = 48;
      while (!wide && back < 130 && !(clear(from(-32, 8, back)) && clear(from(-25, 7, back * 0.92)))) back += 4;
      const [first, last] = wide ? [from(-34, 7, 34), from(-26, 6, 32)] : [from(-32, 8, back), from(-25, 7, back * 0.92)];
      sign = standing(first, { x: words.left + words.width / 2, y: words.top + words.height * SIGN_FEET }, SIGN_Z);
      scenes.push({
        ...common,
        enter: top,
        leave: top + el.offsetHeight - height * 0.5,
        pieces: new Set([PLACE.plot]),
        // Straight for the words at the end of the city.
        way: { back: 0, climb: 3, swing: 0, ahead: 0.7 },
        hung: { el, rest: 0, over: 0, comes: false, goes: true },
        shot: between(first, last),
      });
    }
  }

  return { scenes, panels, name: standing(rest, { x: nameX, y: horizon * height }, NAME_Z), sign, fold: landing?.fold ?? [0, 0], gate, stops, stands, wheel, ride };
}
