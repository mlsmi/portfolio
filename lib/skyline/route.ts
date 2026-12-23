import { type Shot, clamp01, mixShot, smooth } from "./camera";

/**
 * The camera's route through the page (components/skyline/skyline.tsx).
 * Pure and unit tested. The page is a row of beats: views the camera
 * holds while their section is pinned, with a flight between each two.
 */
export type Beat = {
  /** Scroll positions between which the camera stays on this view. */
  enter: number;
  leave: number;
};

export type Place = {
  /** Index of the beat the camera is on, or has just left. */
  at: number;
  /** 0..1 through that beat. */
  hold: number;
  /** 0 on the beat, then 0..1 on the way to the next one. */
  flight: number;
};

/** A link to a section stops at a whole pixel, a fraction of one short of it: that is there. */
const NEARLY = 1;

export function locate(beats: Beat[], y: number): Place {
  for (let at = 0; at < beats.length; at++) {
    const { enter, leave } = beats[at];
    if (y <= leave || at === beats.length - 1) {
      return { at, hold: leave > enter ? clamp01((y - enter) / (leave - enter)) : 0, flight: 0 };
    }
    const next = beats[at + 1].enter;
    if (y <= next - NEARLY) return { at, hold: 1, flight: (y - leave) / (next - leave) };
  }
  return { at: 0, hold: 0, flight: 0 };
}

/** The part of a flight that is left to fly when the page has jumped. */
const LANDS = 0.32;

/** Where on its route the camera comes in when the page has jumped to `goal`: a little before that view, to land on it. */
export function approach(beats: Beat[], goal: number): number {
  const { at, flight } = locate(beats, goal);
  if (at === 0 || flight > 0) return goal;
  return beats[at].enter - (beats[at].enter - beats[at - 1].leave) * LANDS;
}

/**
 * A stretch of the page over which the camera does not go along with the
 * scroll: it rests on what the words there are about, and goes on by itself
 * once the next ones come into the window. Upright windows are read like
 * that (components/skyline/scenes.ts).
 */
export type Step = {
  /** Scroll positions between which it applies; the next one starts where it ends. */
  from: number;
  until: number;
  /** Where the second of its views takes over, and each one after that. */
  turns: number[];
  /** Its beat's end: from there to `until` lies the flight to the next one. */
  leave: number;
};

/** What the views of a beat have for their slow moves, all together: little in the strip, whose steps are sprung. */
const RESTS = 0.24;

/** Of a beat with several views: the share that each of them has for its slow move, and each flight between two of them. */
export const views = (n: number, rests = RESTS) => (n > 1 ? { view: rests / n, flight: (1 - rests) / (n - 1) } : { view: 1, flight: 0 });

/** Where on its route the camera belongs, given how far the page has scrolled. It never rests in a flight. */
export function follow(steps: Step[], scroll: number): number {
  const step = steps.find(({ from, until }) => scroll >= from && scroll < until);
  if (!step) return scroll;
  const { from, until, turns, leave } = step;
  const { view, flight } = views(turns.length + 1);
  const on = turns.findLastIndex((turn) => scroll >= turn) + 1;
  const [first, last] = [turns[on - 1] ?? from, turns[on] ?? until];
  return from + (leave - from) * (on * (view + flight) + (view * (scroll - first)) / (last - first));
}

/** Which of a section's `count` views the camera is in, how far through that one's slow move, and how far on its way to the next. */
export function viewAt(hold: number, count: number, rests = RESTS): { on: number; into: number; off: number } {
  const { view, flight } = views(count, rests);
  const on = Math.min(count - 1, Math.floor(hold / (view + flight)));
  const into = hold - on * (view + flight);
  return { on, into: clamp01(into / view), off: on === count - 1 ? 0 : clamp01((into - view) / flight) };
}

/** One frame on the way to `goal`, setting off gently and never past it: where it is then, and how fast. */
export function spring(at: number, speed: number, goal: number, stiff: number, dt: number): [number, number] {
  const off = at - goal;
  const gone = Math.exp(-stiff * dt);
  const push = (speed + stiff * off) * dt;
  return [goal + (off + push) * gone, (speed - stiff * push) * gone];
}

/** What a window's height of scrolling adds to the clock of what moves by itself, in seconds, and how many times as fast that goes at most. */
const WINDS = 9;
const FASTER = 6;

/** The seconds that scrolling by `moved` in one frame adds, or takes back. */
export function wind(moved: number, height: number, dt: number): number {
  const most = FASTER * dt;
  return Math.min(most, Math.max(-most, (moved / height) * WINDS));
}

/** How a flight leaves the straight line, at its middle. */
export type Way = {
  /** Draws back by this much of the distance. */
  back: number;
  /** Degrees it climbs, to look down over the roofs; below 0, down to the floor. */
  climb: number;
  /** Degrees it swings round to the right. */
  swing: number;
  /** How much sooner it looks at where it goes than it gets there: 1 is twice as soon. */
  ahead?: number;
  /** When the screens and set pieces it leaves go, and those it is for come, where not as usual. */
  screens?: Cue;
  props?: Cue;
};

export const STRAIGHT: Way = { back: 0, climb: 0, swing: 0 };

/** The lowest the camera goes on a flight, in world units over the floor. */
const LOWEST = 1;

/** How far along a flight is: it sets off with the scroll, and has time to settle. */
export const pace = (t: number) => smooth(clamp01(t) ** 0.82);

/** From one view to another in an arc, so a long move reads as a flight. */
export function fly(from: Shot, to: Shot, t: number, way = STRAIGHT): Shot {
  const e = pace(t);
  const arc = Math.sin(Math.PI * e);
  const mid = mixShot(from, to, e);
  if (way.ahead) mid.target = mixShot(from, to, pace(t * (1 + way.ahead))).target;
  const distance = mid.distance * (1 + arc * way.back);
  const level = (Math.asin(Math.max(-1, Math.min(1, (LOWEST - mid.target[1]) / distance))) * 180) / Math.PI;
  return { ...mid, distance, pitch: Math.max(level, mid.pitch + arc * way.climb), yaw: mid.yaw + arc * way.swing };
}

/** 0 before `from`, 1 after `to`, eased in between. */
export function ramp(t: number, from: number, to: number): number {
  return smooth((t - from) / (to - from));
}

type Span = readonly [from: number, to: number];
/** When things go and others come, in shares of a flight. Where nothing is said of its light, a thing is lit as long as it can be seen. */
export type Cue = { sinks: Span; rises: Span; dims?: Span; lights?: Span };

/** The next screens are up before the last are gone. */
export const SCREENS: Cue = { rises: [0, 0.34], sinks: [0.04, 0.34] };
/** Set pieces share the floor in front of the screens: one is gone before the next comes up. */
export const PROPS: Cue = { dims: [0.14, 0.34], sinks: [0.04, 0.34], rises: [0.34, 0.68], lights: [0.34, 0.6] };

/** The light of what comes out of the floor or goes into it: it goes on within the first of the way up, and off within the last of the way down. */
export const glow = (risen: number) => clamp01(risen / 0.3);

/** How far each of `count` screens is up and lit, given which are on at this beat and the next. */
export function screenState(
  count: number,
  here: ReadonlySet<number>,
  next: ReadonlySet<number>,
  flight: number,
  cue: Cue = SCREENS,
): { risen: number[]; power: number[] } {
  const by = ([from, to]: Span) => ramp(flight, from, to);
  const risen: number[] = [];
  const power: number[] = [];
  for (let i = 0; i < count; i++) {
    const now = here.has(i);
    const then = next.has(i);
    if (now && then) {
      risen.push(1);
      power.push(1);
    } else if (now) {
      const up = 1 - by(cue.sinks);
      risen.push(up);
      power.push(cue.dims ? 1 - by(cue.dims) : glow(up));
    } else if (then) {
      const up = by(cue.rises);
      risen.push(up);
      power.push(cue.lights ? by(cue.lights) : glow(up));
    } else {
      risen.push(0);
      power.push(0);
    }
  }
  return { risen, power };
}

/**
 * A way through 0..1 that takes its time around `at`: `more` times as long
 * there as it would, over about `width` to either side. It never turns
 * back, and starts and ends where it did.
 */
export function linger(at: number, width: number, more: number): (u: number) => number {
  const steps = 96;
  const cost = [0];
  for (let i = 1; i <= steps; i++) {
    const off = ((i - 0.5) / steps - at) / width;
    cost.push(cost[i - 1] + 1 + more * Math.exp(-off * off));
  }
  const all = cost[steps];
  return (u) => {
    const spent = clamp01(u) * all;
    let i = 1;
    while (i < steps && cost[i] < spent) i++;
    return (i - 1 + (spent - cost[i - 1]) / (cost[i] - cost[i - 1])) / steps;
  };
}
