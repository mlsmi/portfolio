import { calendarHalves } from "@/lib/github/calendar";
import {
  type Box,
  type Panel,
  type Shot,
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
import { type Beat, STRAIGHT, type Way } from "@/lib/skyline/route";

/** Where the hero name stands: behind the last row of towers. */
export const NAME_Z = -14;
/** Lens of the hero, and of the landing it ends in. */
const WIDE_FOV = 24;
const TALL_FOV = 30;
/** The city from its first week to its last, in world units either way. */
const SPAN = 1.2727;

/**
 * Where the product screens stand, in the order the page visits them:
 * x, z, turn in degrees, width. The first is by the tallest weeks, and
 * the route runs back along the front of the city from there.
 */
const STANDS: Array<[number, number, number, number]> = [
  [23, 10.5, 4, 9.6],
  [11, 11.5, -5, 9.6],
  [-1, 10.2, 5, 9.6],
  [-13, 11.5, -4, 9.6],
  [-25, 10.5, 4, 9.6],
  [-36.5, 11, 0, 7.4],
  [-45.5, 11, 0, 7.4],
  [-54.5, 11, 0, 7.4],
];
/** No two flights between the products are the same. */
const WAYS: Way[] = [
  { back: 0.45, climb: 4, swing: 0 }, // down out of the air, from the whole row
  { back: 0.6, climb: -3, swing: 14 }, // low along the wet floor
  { back: 1.2, climb: 26, swing: -10 }, // up over the roofs
  { back: 0.5, climb: 2, swing: 40 }, // round from the side
  { back: 0.7, climb: -3, swing: -26 },
];
/** The gap between a screen's foot and the wet floor. */
const FOOT = 0.35;

export type Scene = Beat & {
  kind: "hero" | "ride" | "calendar" | "overview" | "stop" | "finale";
  el: HTMLElement;
  /** The view at `hold` (0..1) of the way through the beat. */
  shot: (hold: number) => Shot;
  /** The screens that are on. */
  lit: ReadonlySet<number>;
  /** How far the air takes their colour. */
  tint: number;
  /** How the flight that leads here goes. */
  way: Way;
  /**
   * What the picture hangs on: it was planned with this element's top at
   * `rest`, and goes along where that scrolls. `loose` ones scroll like any
   * page on their way there. The others only do for the `over` pixels they
   * are taller than the window, before they hold.
   */
  hung: { el: HTMLElement; rest: number; over: number; loose: boolean } | null;
};

export type Plan = {
  scenes: Scene[];
  panels: Panel[];
  /** The hero name's place in the world, and where that is at rest. */
  name: { anchor: Vec3; x: number; y: number; w: number };
  fold: [number, number];
  /** Scroll range where opaque sections cover the city completely. */
  covered: { from: number; to: number };
};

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
export function plan(world: HTMLElement, view: { width: number; height: number }, weeks: number, peakX: number): Plan {
  const { width, height } = view;
  const aspect = width / height;
  const wide = getComputedStyle(world).getPropertyValue("--wide").trim() === "1";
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
  const target: Vec3 = [wide ? 0 : Math.min(peakX - 6, (span - shown) / 2), 0, 0];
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

  // ---- the landing ----
  const halves = calendarHalves(weeks);
  const svgs = Array.from(world.querySelectorAll<SVGSVGElement>("[data-world-calendar]"));
  const squares = svgs.map(pinned);
  const landing = squares.length === 2 ? calendarShot([squares[0], squares[1]], halves, view, fov) : null;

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
    const common = { kind, el, enter, leave: Math.max(enter, leave), lit: nothing, tint: 0, way: STRAIGHT, hung: holds ? { el: pin, rest: 0, over, loose: false } : null };

    if (kind === "hero") {
      scenes.push({ ...common, enter: 0, leave: 0, shot: () => rest });
    } else if (kind === "ride") {
      const reach = span / 2 - 6;
      scenes.push({
        ...common,
        hung: null,
        shot: (u) =>
          wide
            ? shot([mix(-reach, reach, u), mix(1.2, 4.2, u), mix(1.5, 0.5, u)], {
                yaw: mix(58, 42, u),
                pitch: mix(7, 6, u),
                fov: 46,
                distance: mix(13, 17, u),
                sx: 0.12,
                sy: -0.08,
              })
            : shot([mix(-reach, reach, u), mix(1.6, 4.6, u), mix(1.5, 0.5, u)], {
                yaw: mix(64, 50, u),
                pitch: mix(8, 7, u),
                fov: 52,
                distance: mix(16, 21, u),
                sx: 0.05,
                sy: -0.2,
              }),
      });
    } else if (kind === "calendar") {
      if (landing) scenes.push({ ...common, shot: () => landing.shot });
    } else if (kind === "overview" && stage) {
      const box = pinned(stage);
      scenes.push({
        ...common,
        lit: everything,
        tint: 0.22,
        shot: wide
          ? between(row(box, { yaw: -32, pitch: 21, fov: 30 }), row(box, { yaw: -24, pitch: 17, fov: 30 }))
          : between(row(box, { yaw: -58, pitch: 17, fov: 38 }), row(box, { yaw: -50, pitch: 15, fov: 38 })),
      });
    } else if (kind === "stop") {
      const here = figures.flatMap((figure, i) => (el.contains(figure) && !flat[i] ? [i] : []));
      if (here.length === 0) {
        // Its pictures are plain page content at this size: only the city
        // behind them, low, with clear sky for the title.
        scenes.push({
          ...common,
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
      const box = { left, top: first.top, width: right - left, height: first.height };
      // A phone's screen comes up with its own title, and holds at the top.
      const rider = holds ? null : pinOf(figures[here[0]], el);
      const corners = panelCorners(subject);
      // Turned toward the side the copy is on.
      const side = here.length > 1 || !wide ? 0 : (left + right) / 2 / width > 0.5 ? 1 : -1;
      const from = (yaw: number, pitch: number) => fitShot(corners, box, view, { yaw: yaw - subject.turn, pitch, fov: wide ? 34 : 40 });
      scenes.push({
        ...common,
        ...(rider ? { leave: top + el.offsetHeight - height * 0.95, hung: { el: rider, rest: parseFloat(getComputedStyle(rider).top) || 0, over: 0, loose: true } } : null),
        lit: new Set(here),
        // Three colours at once would only make a grey sky.
        tint: here.length > 1 ? 0.3 : 1,
        way: here.length > 1 ? { back: 0.4, climb: 9, swing: 12 } : WAYS[here[0] % WAYS.length],
        shot: here.length > 1 ? between(from(1.5, 3.6), from(-1.5, 3)) : wide ? between(from(side * 13.5, 4.6), from(side * 8.5, 3.4)) : between(from(7, 5), from(-5, 5)),
      });
    } else if (kind === "finale" && stage) {
      // The page scrolls on under the last view, and the city with it.
      const at = pinned(stage);
      const box = { ...at, top: at.top - top };
      scenes.push({
        ...common,
        enter: top - height,
        leave: top + el.offsetHeight - height * 0.5,
        lit: everything,
        tint: 0.3,
        hung: { el, rest: 0, over: 0, loose: true },
        shot: wide
          ? between(row(box, { yaw: 34, pitch: 9, fov: 28 }), row(box, { yaw: 18, pitch: 7, fov: 28 }))
          : between(row(box, { yaw: 56, pitch: 11, fov: 38 }), row(box, { yaw: 44, pitch: 9, fov: 38 })),
      });
    }
  }

  const solids = world.querySelectorAll<HTMLElement>("[data-solid]");
  const firstSolid = solids[0];
  const lastSolid = solids[solids.length - 1];
  return {
    scenes,
    panels,
    name: { anchor, x: at.x, y: at.y, w: at.w },
    fold: landing?.fold ?? [0, 0],
    covered: firstSolid
      ? { from: topOf(firstSolid), to: topOf(lastSolid) + lastSolid.offsetHeight - height }
      : { from: Infinity, to: -Infinity },
  };
}
