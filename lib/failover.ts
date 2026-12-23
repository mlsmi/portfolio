/**
 * One reply, written by two models that stand in for each other
 * (components/artefacts/failover.tsx shows it). Whichever writes can be cut
 * off at any moment: what it had on the way is lost, and the other goes on
 * after the last word that arrived. Pure, and unit tested.
 */

/** The reply's words by their length. It has no text: it is a diagram. */
export const WORDS = [5, 2, 7, 4, 3, 8, 4, 2, 6, 5, 3, 7, 2, 5, 9, 3, 4, 6, 2, 5, 7, 4, 3, 6, 8, 2, 5, 4, 7, 3];
/** Left alone, the first model is cut off after this many. */
export const CUT = 12;
const PER_SECOND = 5.5;
/** Seconds until the other one goes on, and how long the whole reply stands. */
const GAP = 0.6;
const REST = 3;
/** How much of the next reply there is when somebody cuts it off before it began. */
const BEGUN = 5;
/** How many words are on their way at once. */
const TRAVEL = 3.2;

export type Reply = {
  /** Which model wrote each word that has arrived. */
  by: number[];
  /** Which one writes, 0 or 1. */
  writes: number;
  /** Which one was cut off last, or -1. */
  cut: number;
  /** How far the one that writes is, in words since it took over, and how many of those have arrived. */
  sent: number;
  got: number;
  /** Seconds before it starts, and seconds the whole reply has stood. */
  wait: number;
  rest: number;
  /** Somebody cut it off by hand: then nothing else does. */
  own: boolean;
};

export const fresh = (): Reply => ({ by: [], writes: 0, cut: -1, sent: 0, got: 0, wait: 0.5, rest: 0, own: false });

/** A whole reply whose first model was cut off after `at` words. */
export const whole = (at = CUT): Reply => ({ ...fresh(), by: WORDS.map((_, i) => (i < at ? 0 : 1)), writes: 1, cut: 0, own: true });

/** Cuts off whichever writes. Once the reply stands nobody does, and it is the next one that is cut, after its first words: a press always shows. */
export function cutOff(reply: Reply, own = false): Reply {
  if (reply.by.length >= WORDS.length) return { ...fresh(), by: new Array<number>(BEGUN).fill(0), writes: 1, cut: 0, wait: GAP, own };
  return { ...reply, writes: 1 - reply.writes, cut: reply.writes, sent: 0, got: 0, wait: GAP, own: reply.own || own };
}

export function step(reply: Reply, dt: number): Reply {
  if (reply.by.length >= WORDS.length) return reply.rest + dt > REST ? fresh() : { ...reply, rest: reply.rest + dt };
  if (reply.wait > 0) return { ...reply, wait: reply.wait - dt };
  const sent = reply.sent + dt * PER_SECOND;
  const room = WORDS.length - reply.by.length;
  const more = Math.min(room, Math.max(0, Math.floor(sent - TRAVEL) + 1 - reply.got));
  const next = { ...reply, sent, got: reply.got + more, by: more ? [...reply.by, ...new Array<number>(more).fill(reply.writes)] : reply.by };
  return !next.own && next.cut < 0 && next.by.length >= CUT ? cutOff(next) : next;
}

/** The words on their way, each from 0 at the model to 1 at the reply. */
export function underway({ by, sent, got, wait }: Reply): number[] {
  if (wait > 0) return [];
  const list: number[] = [];
  for (let i = got; i <= sent && by.length + list.length < WORDS.length; i++) list.push((sent - i) / TRAVEL);
  return list;
}

/** A point part of the way along a line of x, y pairs, by length. `wide` is how much longer x is than y. */
export function alongLine(way: number[], t: number, wide = 1): [number, number] {
  const legs: number[] = [];
  for (let i = 0; i + 3 < way.length; i += 2) legs.push(Math.hypot((way[i + 2] - way[i]) * wide, way[i + 3] - way[i + 1]));
  let left = Math.min(1, Math.max(0, t)) * legs.reduce((a, b) => a + b, 0);
  let leg = 0;
  while (leg < legs.length - 1 && left > legs[leg]) left -= legs[leg++];
  const u = legs[leg] ? left / legs[leg] : 0;
  const at = (c: number) => way[leg * 2 + c] + (way[leg * 2 + 2 + c] - way[leg * 2 + c]) * u;
  return [at(0), at(1)];
}
