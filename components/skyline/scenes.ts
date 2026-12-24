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
import { type Gate, castToHeight, field, gateCorners, gateShot, hangGate, over as overBlock, squareOf } from "@/lib/skyline/gate";
import type { GlobePiece } from "@/lib/skyline/globe";
import type { LanesPiece } from "@/lib/skyline/lanes";
import { HUB, type Piece } from "@/lib/skyline/pieces";
import type { RacksPiece } from "@/lib/skyline/racks";
import { APART } from "@/lib/skyline/stacks";
import { type Beat, STRAIGHT, type Step, type Way, fly, linger, viewAt } from "@/lib/skyline/route";
import { COMES, FIRST, OPENS, TELLS, lowest } from "@/lib/skyline/strip";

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
/**
 * What a flight leaves stays lit until it is out of the window, or the
 * title that comes needs its place; what it is for is up before that.
 */
const PASSING: Pick<Way, "screens" | "props"> = {
  screens: { rises: [0.04, 0.34], sinks: [0.42, 0.66] },
  props: { rises: [0.06, 0.46], lights: [0.06, 0.36], sinks: [0.42, 0.66], dims: [0.52, 0.68] },
};
const STEPPING: Pick<Way, "screens" | "props"> = {
  screens: { rises: [0, 0.3], sinks: [0.2, 0.42] },
  props: { rises: [0, 0.4], lights: [0.02, 0.34], sinks: [0.2, 0.42], dims: [0.34, 0.44] },
};
/** The same as PASSING where what it leaves stands in the way of the next title: gone a little sooner. */
const CLEARING: Pick<Way, "screens" | "props"> = {
  screens: { ...PASSING.screens!, sinks: [0.32, 0.5] },
  props: { ...PASSING.props!, sinks: [0.34, 0.52], dims: [0.4, 0.54] },
};
/** No two flights between the products are the same. In an upright window they stay close and turn: from far off all of it would be sky. */
const WAYS: Way[] = [
  { back: 0.05, climb: 0, swing: 0, ahead: 0.7, ...PASSING }, // down out of the air, from the whole row
  // Low along the wet floor. The road is gone before the tower comes up behind it.
  { back: 0.05, climb: -10, swing: -14, screens: { rises: [0.18, 0.46], sinks: [0.42, 0.66] }, props: { rises: [0.26, 0.62], lights: [0.26, 0.54], sinks: [0.14, 0.36], dims: [0.22, 0.38] } },
  { back: 0, climb: 1, swing: 0, ...STEPPING }, // a step to the side, along the lanes
  { back: 0.1, climb: 6, swing: 14, ...PASSING }, // past the wheel's rim
  { back: 0.1, climb: 2, swing: -22, ...CLEARING }, // back over the tiles, and round
  { back: 0.05, climb: -10, swing: 14, ...PASSING, props: { ...PASSING.props!, sinks: [0.36, 0.54], dims: [0.42, 0.56] } }, // down off the valley, along the floor
  { back: 0.05, climb: 10, swing: -16, ...CLEARING }, // over the globe's shoulder
  { back: 0.15, climb: -6, swing: -24, ...CLEARING }, // round the end of the city
];
const WAYS_TALL: Way[] = [
  { back: 0.1, climb: 2, swing: 16, ahead: 1 },
  { back: 0.12, climb: -2, swing: -18, ahead: 1 },
  { back: 0.12, climb: 1, swing: 8, ahead: 1 },
  { back: 0.35, climb: 10, swing: 14, ahead: 1 },
  { back: 0.2, climb: 3, swing: -30, ahead: 1 },
  { back: 0.1, climb: -6, swing: 14, ahead: 1 },
  { back: 0.2, climb: 8, swing: -16, ahead: 1 },
  { back: 0.2, climb: -4, swing: 20, ahead: 1 },
];
/** The gap between a screen's foot and the wet floor. */
const FOOT = 0.35;
/** The set pieces (lib/skyline/pieces.ts), in the order the renderer has them. */
export const PIECES = ["run", "tower", "wheel", "stacks", "valley", "plot", "lanes", "globe", "rings", "board", "racks"] as const;
export type PieceName = (typeof PIECES)[number];
export type Pieces = Record<PieceName, Piece> & { globe: GlobePiece; lanes: LanesPiece; racks: RacksPiece };
/** Each one's number for the renderer. */
export const PLACE = Object.fromEntries(PIECES.map((name, i) => [name, i])) as Record<PieceName, number>;
/** The run, the heap that is sorted and the valley lie on the floor in front of their products' screens. */
const RUN_AT = { wide: [-41.5, 0, 17.2, 0], tall: [-36, 0, 24.5, 0] } as const;
const STACKS_AT = [2.4 + APART / 2, 0, 17, 0] as const;
const VALLEY_AT = [15, 0, 20.4, 0] as const;
/** Wide, the valley and its screen stand further out on the floor, clear of the tiles next to them: both can be seen at once. */
const FORWARD = 15;
/** The last three stand round the end of the city: before its highest towers, past its last week, and at its head. */
export const GLOBE = { radius: 5.6, at: [33, 6.3, 19] } as const;
const RINGS_AT = [56, 0, 14] as const;
export const BOARD = { width: 14, foot: 1.5, at: [47, 0, -9] } as const;
/** The racks stand before the quiet first months, with the products' screens on them, no larger than this. */
const RACKS_AT = [-16, 0, 17, 0] as const;
const ON_RACK = { wide: 3.35, high: 2.6 };
/**
 * How each of them is looked at, before and after the slow move while it
 * holds: yaw and pitch, wide and tall. Their products' screens stand where
 * their figures are in that view, turned this far from facing it.
 */
type View = { wide: [number, number][]; tall: [number, number][]; turn: number };
const VIEWS: Partial<Record<PieceName, View>> = {
  globe: { wide: [[17, 7], [25, 5]], tall: [[14, 8], [24, 6]], turn: -10 },
  rings: { wide: [[-38, 27], [-26, 24]], tall: [[-42, 32], [-28, 28]], turn: 0 },
  board: { wide: [[-70, 3.4], [-60, 2.6]], tall: [[-72, 6], [-62, 5]], turn: 8 },
};
/** The way from a product's picture to its set piece. */
const TURNS: Partial<Record<PieceName, Way>> = {
  tower: { back: 0.1, climb: 4, swing: 0 },
  stacks: { back: 0.08, climb: 4, swing: 0 },
  valley: { back: 0.08, climb: 4, swing: 0 },
  globe: { back: 0.1, climb: 0, swing: 0 },
  rings: { back: 0.1, climb: 0, swing: 0 },
  board: { back: 0.1, climb: 6, swing: 0 },
};
/** Wide, the page itself turns the camera from the one to the other (data-world-near): this much of the way through it stands still, or nearly. */
const RESTS = 0.52;
/** Those that only stand there for the second view: the others are in the picture from the start. */
const LATER: ReadonlySet<string> = new Set<PieceName>(["rings", "board"]);
/** The room under the row of screens for their names, in pixels. */
const NAMES = 16;
/** The gate over the city: how wide, and how far above the tallest day. How many of its squares are in the window where the strip shows one of them from close by. */
const GATE_WIDTH = 78;
const GATE_OVER = 2.4;
const CLOSE = 26;

export type Scene = Beat & {
  kind: "hero" | "ride" | "calendar" | "overview" | "stop" | "run" | "gate" | "checks" | "stack" | "finale";
  el: HTMLElement;
  /** Whether it stays on screen between those, and how much taller than the window it is. */
  holds: boolean;
  over: number;
  /** The view at `hold` (0..1) of the way through the beat. */
  shot: (hold: number) => Shot;
  /** The screens that are on, and where those of them stand that are not in the row (Plan.panels). */
  lit: ReadonlySet<number>;
  moved: ReadonlyMap<number, Panel>;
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
   * taller than the window, and all the way out if it leaves like any page
   * (`goes`).
   */
  hung: { el: HTMLElement; rest: number; over: number; goes: boolean } | null;
  /** In an upright window: it holds at the top while its words pass under it (Plan.strip). */
  strip: boolean;
  /** Whether it has two views, its picture and then its set piece, what both have to rest, and which piece only goes up for the second, or -1. */
  turns: boolean;
  rests?: number;
  later: number;
  /** The screen that goes down for the second, or -1. */
  goes: number;
  /** The words that turn it to each of its further views, as they come in. */
  keys: HTMLElement[];
  /** What the picture is of, view by view, and how far the page has to have gone for its heading to be out of sight. */
  captions: Array<Caption | null>;
  headed: number;
};

/** Whose picture it is, and what it shows of that. */
export type Caption = { name: string; says: string; first: string };

/** Words standing in the city: the middle of their foot, and where in the window and how far away that is at rest. */
type Sign = { anchor: Vec3; x: number; y: number; w: number };

export type Plan = {
  scenes: Scene[];
  /**
   * In an upright window the products and what stands guard over them share
   * one strip along its top: the element their words are in, and how far
   * down the window the strip goes. The camera takes the steps from one to
   * the next by itself.
   */
  strip: { el: HTMLElement; foot: number } | null;
  steps: Step[];
  panels: Panel[];
  /** The hero name's place in the world, and where that is at rest. */
  name: Sign;
  /** The same for the last section's words, in the view the camera arrives with. */
  sign: Sign | null;
  fold: [number, number];
  /** The plane the commits have to pass, and where it stops some of them. */
  gate: Gate | null;
  stops: Vec3[];
  /** Where each of PIECES stands: x, y, z and its turn in degrees; and how far it has to sink to be gone. */
  stands: Array<[number, number, number, number]>;
  depths: number[];
  /** The product screen the wheel stands in for, or -1. */
  wheel: number;
  /** How far through the year the ride is, at a share of its scroll. */
  ride: (hold: number) => number;
  /** The header bar's foot, with a little air: no flag hangs higher. */
  ceiling: number;
};

/** A view let down until a screen in it is clear of the header bar. */
export function underBar(seen: Shot, screen: Panel, { width, height }: { width: number; height: number }, ceiling: number): Shot {
  const vp = viewProjection(toPose(seen), width / height);
  const top = Math.min(...panelCorners(screen).map((corner) => project(vp, corner, width, height).y));
  return { ...seen, sy: seen.sy - (Math.max(0, ceiling + 8 - top) / height) * 2 };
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

/** The lanes from the i-th place, beside it and in front of it, into the side of what stands at another: where they begin, their turn, and how long they are. */
export function lanesBetween(from: number, to: number): { at: [number, number, number, number]; long: number } {
  const [x, z] = footOf(from, 0.56);
  const [tx, tz] = footOf(to, 0.51);
  const start = [x, z + 1.9];
  const [dx, dz] = [tx - start[0], tz - 1 - start[1]];
  const long = Math.hypot(dx, dz);
  return { at: [start[0], 0, start[1], (Math.asin(dz / long) * 180) / Math.PI], long };
}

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

/** A direction in the world, as the piece that is turned like this has it. */
export const unstood = (way: Vec3, turn: number): Vec3 => stood(way, [0, 0, 0, -turn]);

const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** The nearest sticky element around `el`, or itself. */
function pinOf(el: HTMLElement, root: HTMLElement): HTMLElement | null {
  for (let at: HTMLElement | null = el; at && at !== root; at = at.parentElement) {
    if (getComputedStyle(at).position === "sticky") return at;
  }
  return null;
}

/** `data-world-caption`: a name, and after a bar each what is built there and what goes with the product's own picture before that. */
const captionOf = (el: HTMLElement): Caption | null => {
  const [name, says = "", first = ""] = (el.dataset.worldCaption ?? "").split("|");
  return name ? { name, says, first } : null;
};

/** Those of some elements that show, from the top down. */
const inOrder = (all: Iterable<HTMLElement>) =>
  Array.from(all)
    .filter((el) => el.offsetHeight > 0)
    .sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top);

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
  const boxes = figures.map(pinned);
  const panels: Panel[] = figures.map((_, i) => {
    const [x, z, turn, w] = STANDS[i % STANDS.length];
    const box = boxes[i];
    const ratio = box.width < 1 ? 0.625 : box.height / box.width;
    return { x, y: FOOT, z, turn, w, h: w * ratio };
  });
  const everything = new Set(panels.map((_, i) => i));
  // The wheel stands where its product's screen would.
  const wheel = figures.findIndex((el) => el.dataset.worldScreen === "wheel");
  if (wheel >= 0) panels[wheel] = { ...panels[wheel], w: HUB * 2, h: HUB * 2 };
  /** Its turn toward the camera halfway through the view of it. */
  const facing = (name: PieceName) => {
    const [[a], [b]] = VIEWS[name]![wide ? "wide" : "tall"];
    return -(a + b) / 2;
  };
  /** At the foot of the screen in the same section, or higher. */
  const by = (name: PieceName, y: number): Plan["stands"][number] => {
    const i = figures.findIndex((el) => el.closest(`[data-world-piece="${name}"]`));
    return i < 0 ? [0, -99, 0, 0] : [panels[i].x, y, panels[i].z, panels[i].turn];
  };
  const places: Record<PieceName, Plan["stands"][number]> = {
    run: [...(wide ? RUN_AT.wide : RUN_AT.tall)],
    tower: by("tower", 0),
    wheel: by("wheel", FOOT + HUB),
    stacks: [...STACKS_AT],
    valley: wide ? [VALLEY_AT[0], 0, VALLEY_AT[2] + FORWARD, 0] : [...VALLEY_AT],
    plot: [tomorrow.x, 0, tomorrow.z, 0],
    lanes: wheel < 0 ? [0, -99, 0, 0] : lanesBetween(wheel, Math.max(0, figures.findIndex((el) => el.closest("[data-world-piece='tower']")))).at,
    // These two face the middle of the move the camera makes before them.
    globe: [...GLOBE.at, facing("globe")],
    rings: [...RINGS_AT, 0],
    board: [...BOARD.at, facing("board")],
    racks: [...RACKS_AT],
  };
  const stands = PIECES.map((name) => places[name]);
  const depths = PIECES.map((name) => places[name][1] + Math.max(0, ...pieces[name].reach.map(([, y]) => y)) + (name === "racks" ? ON_RACK.high : 0) + 0.5);
  /** A screen standing on the floor behind a box of the page: as wide as that there, turned a little from the camera. */
  const signAt = (box: Box, seen: Shot, turn: number): Panel => {
    const pose = toPose(seen);
    const [x, , z] = castToHeight(pose, { x: box.left + box.width / 2, y: box.top + box.height }, view, FOOT);
    const { w } = project(viewProjection(pose, aspect), [x, FOOT, z], width, height);
    const unit = (2 * Math.tan(pose.fov / 2) * w) / height;
    return { x, y: FOOT, z, turn: turn - seen.yaw, w: box.width * unit, h: box.height * unit };
  };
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
  const shown = across ? span * 1.02 : Math.min(span, width < 640 ? 52 : 60);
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

  // ---- the strip ----
  const foot = world.querySelector<HTMLElement>("[data-world-shield]")?.offsetHeight ?? 0;
  const band = foot > 0 ? world.querySelector<HTMLElement>("[data-world-strip]") : null;
  const bar = (document.querySelector("header")?.offsetHeight ?? 56) + 14;
  const shelf: Box = { left: boxes[0]?.left ?? 0, top: bar, width: boxes[0]?.width ?? width, height: foot - bar - 44 };
  const low = lowest(height, foot);
  /** Several views, each with its slow move, and the way from the one to the next. */
  const turning =
    (shots: Scene["shot"][], way: Way, rests?: number): Scene["shot"] =>
    (hold) => {
      const { on, into, off } = viewAt(hold, shots.length, rests);
      return off > 0 ? fly(shots[on](1), shots[on + 1](0), off, way) : shots[on](into);
    };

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
    const strip = !!band && band.contains(el);
    const caption = strip ? captionOf(el) : null;
    const heading = el.querySelector<HTMLElement>(".herald") ?? el;
    const piece = el.querySelector<HTMLElement>("[data-world-piece]");
    const after = (kind === "run" ? stage : piece)?.nextElementSibling;
    const under = stage && after && pinned(after).top >= pinned(stage).top + stage.offsetHeight - 1;
    const common = {
      kind,
      el,
      holds,
      over,
      enter,
      leave: Math.max(enter, leave),
      lit: nothing,
      moved: new Map<number, Panel>(),
      pieces: nothing,
      tint: 0,
      dry: strip ? [] : Array.from(el.querySelectorAll<HTMLElement>("[data-world-dry]")).flatMap(landed).slice(0, 2),
      floor: under && !strip ? after.firstElementChild : null,
      way: STRAIGHT,
      hung: holds ? { el: pin, rest: 0, over, goes: false } : null,
      strip,
      turns: false,
      later: -1,
      goes: -1,
      keys: [],
      captions: [caption],
      headed: topOf(heading) + heading.offsetHeight - foot,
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
      const of = figures.findIndex((figure) => el.contains(figure));
      if (of < 0) continue;
      const name = piece?.dataset.worldPiece as PieceName | undefined;
      const seen = name && VIEWS[name];
      // On a phone the wheel's hub is smaller than what it counts: that stands beside it (app/styles/strip.css).
      const box = strip ? { ...shelf, width: shelf.width * (name === "wheel" ? 0.7 : 1) } : stage ? pinned(stage) : boxes[of];
      // Its picture comes first, large: in the strip, and wide where there is a place for that.
      const large = wide ? el.querySelector<HTMLElement>("[data-world-near]") : null;
      const turns = !!name && (strip || (!!large && holds));
      const stop = {
        ...common,
        turns,
        rests: strip ? undefined : RESTS,
        later: turns && name !== "wheel" && (strip || LATER.has(name)) ? PLACE[name] : -1,
        // The first that shows: a tablet has them side by side.
        keys: turns && strip ? inOrder(el.querySelectorAll<HTMLElement>("[data-world-key]")).slice(0, 1) : [],
        captions: turns && caption ? [{ ...caption, says: caption.first }, { ...caption, first: "" }] : [caption],
        lit: new Set([of]),
        // The lanes lie between the wheel and the tower, and stay from the one to the other.
        pieces: name ? new Set([...(name === "wheel" ? [] : [PLACE[name]]), ...(name === "wheel" || name === "tower" ? [PLACE.lanes] : [])]) : nothing,
        tint: 1,
        way: (wide ? WAYS : WAYS_TALL)[of % WAYS.length],
      };
      const lens = { fov: wide ? 34 : 40 };
      // Turned toward the side the copy is on.
      const side = !wide ? 0 : (boxes[of].left + boxes[of].width / 2) / width > 0.5 ? 1 : -1;
      // The picture is square on there, and as large as it goes.
      const front = (screen: Panel, yaw: number, pitch: number) =>
        fitShot(panelCorners(screen), large ? pinned(large) : shelf, view, { yaw: yaw - screen.turn, pitch, ...lens });
      const near = (screen = panels[of]) =>
        name === "wheel"
          ? between(front(screen, -52, 7), front(screen, -46, 8))
          : large
            ? between(front(screen, side * 9, 4.4), front(screen, side * 3, 3.4))
            : between(front(screen, 6, 5), front(screen, 1, 4));
      const staged = (shot: Scene["shot"], screen?: Panel) => (turns ? turning([near(screen), shot], TURNS[name!] ?? STRAIGHT, stop.rests) : shot);
      if (name && seen) {
        // The shot is of the piece alone. Where there is room the screen stands beside it, behind its own place on the page.
        const [first, last] = seen[wide ? "wide" : "tall"].map(([yaw, pitch]) => fitShot(reachOf(name), box, view, { yaw, pitch, ...lens }));
        const moved = new Map(strip ? [] : [[of, signAt(boxes[of], mixShot(first, last, 0.5), seen.turn)]]);
        const goes = turns && (strip || name === "board") ? of : -1;
        scenes.push({ ...stop, moved, goes, shot: staged(between(first, last), moved.get(of)) });
        continue;
      }
      if (name === "valley" && strip) {
        // The picture has been seen by then: the map has the strip to itself, across all of it.
        const over = (yaw: number, pitch: number) => fitShot(reachOf(name), { ...shelf, top: shelf.top - 6, height: shelf.height + 12 }, view, { yaw, pitch, ...lens });
        scenes.push({ ...stop, goes: of, shot: staged(between(over(9, 41), over(-7, 36))) });
        continue;
      }
      // Else it is of the piece and the screen together, in the room the section leaves them.
      const subject = name === "valley" && wide ? { ...panels[of], z: panels[of].z + FORWARD } : panels[of];
      const corners = name === "wheel" ? [...reachOf(name), ...reachOf("lanes")] : name ? [...panelCorners(subject), ...reachOf(name)] : panelCorners(subject);
      // They stand close to the counts under them.
      const sit = name === "stacks" && wide ? 1 : 0.5;
      const from = (yaw: number, pitch: number) => fitShot(corners, box, view, { yaw: yaw - subject.turn, pitch, ...lens }, sit);
      const shots: Partial<Record<PieceName, Scene["shot"]>> = {
        // From low down, so it towers, and from the side its windows go round.
        tower: wide ? between(from(-19, 5), from(-9, 3)) : between(from(-24, 6), from(-10, 4)),
        // From straight before them, so that they can be compared.
        stacks: wide ? between(from(-8, 11), from(2, 8)) : between(from(-12, 13), from(6, 10)),
        wheel: wide ? between(from(-31, 10), from(-13, 7)) : between(from(-36, 10), from(-18, 8)),
        // Wide, it turns the way that keeps its near corner off the words under it.
        valley: between(from(20, 34), from(34, 29)),
      };
      scenes.push({
        ...stop,
        moved: new Map(subject === panels[of] ? [] : [[of, subject]]),
        // Past the screen alone it goes by further, so that the city moves behind it.
        shot: name && shots[name] ? staged(shots[name]) : wide ? between(from(side * 21, 6.4), from(side * 4, 2.8)) : between(from(7, 5), from(-5, 5)),
      });
    } else if (kind === "run" && stage) {
      // The first product's own run: its screen stays on behind it, and lights the ground.
      const box = strip ? shelf : pinned(stage);
      const from = (yaw: number, pitch: number) => fitShot(reachOf("run"), box, view, { yaw, pitch, fov: wide ? 34 : 44 }, wide ? 0.7 : 0.5);
      scenes.push({
        ...common,
        lit: new Set([0]),
        pieces: new Set([PLACE.run]),
        tint: 0.8,
        way: { back: 0.12, climb: 6, swing: -10, props: PASSING.props },
        shot: wide ? between(from(-9, 30), from(7, 24)) : between(from(-7, 34), from(5, 28)),
      });
    } else if (kind === "gate" && stage && gate) {
      const box = strip ? { ...shelf, top: shelf.top + shelf.height * 0.2, height: shelf.height * 0.66 } : pinned(stage);
      const from = (yaw: number, pitch: number) => fitShot(gateCorners(gate), box, view, { yaw, pitch, fov: wide ? 36 : 44 });
      const [first, last] = wide ? [from(-10.8, 34.6), from(-9.2, 33.4)] : strip ? [from(-24, 34), from(-10, 30)] : [from(-20.8, 32.6), from(-19.2, 31.4)];
      // Each is stopped by a check of its own product, as near over its story as that has one, halfway through the slow move.
      const middle = toPose(mixShot(first, last, 0.5));
      const caught = Array.from(el.querySelectorAll<HTMLElement>("[data-world-stop]"));
      stops = caught.map((at) => {
        const of = Number(at.dataset.worldStop);
        if (!strip) {
          const { left, top } = pinned(at);
          return squareOf(gate, of, castToHeight(middle, { x: left, y: top }, view, gate.y));
        }
        const same = caught.filter((other) => other.dataset.worldStop === at.dataset.worldStop);
        return squareOf(gate, of, overBlock(gate, of, (same.indexOf(at) + 0.5) / same.length, 0.6));
      });
      const all = between(first, last);
      // In the strip it goes on to each one it stops, as its story comes in: close enough to see the square.
      const eye = { x: 0.5, y: (shelf.top + shelf.height * 0.6) / height };
      const close = (stop: Vec3) => (yaw: number, pitch: number) =>
        aim(shot(stop, { yaw, pitch, fov: 44, distance: (CLOSE * gate.pitch) / (2 * Math.tan((22 * Math.PI) / 180) * aspect) }), stop, eye, aspect);
      const each = stops.map(close).map((from) => between(from(-20, 38), from(-14, 35)));
      const keys = strip ? Array.from(el.querySelectorAll<HTMLElement>("[data-world-catch]")) : [];
      scenes.push({
        ...common,
        keys,
        captions: [null, ...keys.map(captionOf)],
        // The board it comes from goes dark as its dots take off.
        way: { back: 0.12, climb: 10, swing: 0, ...CLEARING, props: { ...CLEARING.props!, dims: [0.06, 0.3] } },
        shot: strip ? turning([all, ...each], { back: 0.25, climb: 5, swing: 0 }) : all,
      });
    } else if (kind === "checks" && ribbon && gate) {
      const lies = pinned(ribbon);
      if (strip) {
        const long = Math.min(shelf.width, (shelf.height * lies.width) / lies.height);
        const high = (lies.height / lies.width) * long;
        Object.assign(lies, { left: shelf.left + (shelf.width - long) / 2, width: long, height: high, top: shelf.top + (shelf.height - high) / 2 });
      }
      const above = gateShot(gate, lies, view, fov);
      scenes.push({ ...common, shot: () => above });
    } else if (kind === "stack" && stage) {
      // Each product's screen on the roof of its own rack.
      const moved = new Map(
        panels.map((panel, i) => {
          const [x, y, z] = stood(pieces.racks.tops[i] ?? [0, 0, 0], places.racks);
          const w = Math.min(ON_RACK.wide, (ON_RACK.high * panel.w) / panel.h);
          return [i, { x, y, z, turn: 0, w, h: (w * panel.h) / panel.w }];
        }),
      );
      const corners = [...reachOf("racks"), ...Array.from(moved.values()).flatMap(panelCorners)];
      // Nearly head on, so that the floors run on from the names beside them.
      const from = (yaw: number, pitch: number) => fitShot(corners, strip ? { ...shelf, height: shelf.height + 20 } : pinned(stage), view, { yaw, pitch, fov: wide ? 30 : 34 }, wide ? 1 : 0.5);
      scenes.push({
        ...common,
        lit: everything,
        moved,
        pieces: new Set([PLACE.racks]),
        // The screens go up with the racks they are on.
        way: {
          back: 0.1,
          climb: -6,
          swing: 0,
          screens: { rises: [0.24, 0.5], sinks: [0.04, 0.34] },
          props: { rises: [0.2, 0.56], lights: [0.2, 0.42], sinks: [0.04, 0.34], dims: [0.14, 0.34] },
        },
        shot: wide ? between(from(-6, 4), from(1, 3)) : between(from(-26, 9), from(-12, 7)),
      });
    } else if (kind === "finale" && stage) {
      // The end of the year, and past it the floor nothing stands on yet.
      // The page scrolls on under this last view, and the city with it.
      const box = pinned(stage);
      // Its mark hangs under it, where the copy does not come right after the stage.
      const under = wide ? box.height * 0.14 : Math.max(48, box.height * 0.3);
      const foot = { x: (box.left + box.width / 2) / width, y: (box.top - top + box.height - under) / height };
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
        // Straight for the words at the end of the city, which are in the window by the time the racks have gone.
        way: { back: 0, climb: 3, swing: 0, ahead: 1.3 },
        hung: { el, rest: 0, over: 0, goes: true },
        shot: between(first, last),
      });
    }
  }

  // ---- the camera's steps along the strip ----
  const steps: Step[] = [];
  if (band) {
    const on = scenes.filter((scene) => scene.strip);
    const from = on.map(({ el }, i) => topOf(el.querySelector<HTMLElement>(".herald") ?? el) - low * (i ? COMES : FIRST));
    // It opens on the whole window again for the words that come after it.
    const after = scenes[scenes.indexOf(on[on.length - 1]) + 1];
    const all = topOf(after.el.querySelector("[data-world-sign]") ?? after.el) - low * OPENS;
    on.forEach((scene, i) => {
      const until = Math.max(from[i] + 1, from[i + 1] ?? all);
      const comes = scene.keys.map((key) => topOf(key) - low * TELLS);
      // First its product's own picture, then the set piece as the words on that come in, and each for a while.
      const turns = scene.turns ? comes.map((at) => Math.min(until - low * 0.3, Math.max(from[i] + low * 0.26, at))) : comes;
      // Two that come in side by side are still seen one after the other.
      turns.forEach((at, k) => k > 0 && (turns[k] = Math.max(at, turns[k - 1] + low * 0.09)));
      // Most of the way is flight: the spring that takes the step spends its time there, and not on a view that hardly moves.
      const leave = from[i] + (until - from[i]) * (turns.length ? 0.5 : 0.25);
      Object.assign(scene, { enter: from[i], leave });
      steps.push({ from: from[i], until, turns, leave });
    });
    after.enter = all;
    // Until the first of them does, the view before rests.
    const before = scenes[scenes.indexOf(on[0]) - 1];
    if (before) steps.unshift({ from: before.leave, until: from[0], turns: [], leave: before.leave });
  }

  const ceiling = parseFloat(getComputedStyle(document.documentElement).fontSize) * 4.75;
  return { scenes, strip: band && { el: band, foot }, steps, panels, name: standing(rest, { x: nameX, y: horizon * height }, NAME_Z), sign, fold: landing?.fold ?? [0, 0], gate, stops, stands, depths, wheel, ride, ceiling };
}
