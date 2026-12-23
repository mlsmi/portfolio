import assert from "node:assert/strict";
import { test } from "node:test";

import { shot, toPose } from "./camera";
import { type Beat, type Step, PROPS, approach, fly, follow, linger, locate, pace, ramp, screenState, spring, viewAt, views, wind } from "./route";

const BEATS: Beat[] = [
  { enter: 0, leave: 0 },
  { enter: 900, leave: 1900 },
  { enter: 2800, leave: 3100 },
];

test("locate holds on a beat, flies between two, and stays at the last", () => {
  assert.deepEqual(locate(BEATS, 0), { at: 0, hold: 0, flight: 0 });
  assert.deepEqual(locate(BEATS, 450), { at: 0, hold: 1, flight: 0.5 });
  assert.deepEqual(locate(BEATS, 900), { at: 1, hold: 0, flight: 0 });
  assert.deepEqual(locate(BEATS, 899.8), { at: 1, hold: 0, flight: 0 }, "where a link to it stops");
  assert.deepEqual(locate(BEATS, 1400), { at: 1, hold: 0.5, flight: 0 });
  assert.deepEqual(locate(BEATS, 9999), { at: 2, hold: 1, flight: 0 });
});

test("locate moves forward steadily: no scroll position jumps back", () => {
  let last = -1;
  for (let y = 0; y <= 3200; y += 7) {
    const { at, hold, flight } = locate(BEATS, y);
    const progress = at + (flight > 0 ? 0.5 + flight / 2 : hold / 2);
    assert.ok(progress >= last, `at ${y}`);
    last = progress;
  }
});

test("locate survives a page without beats", () => {
  assert.deepEqual(locate([], 100), { at: 0, hold: 0, flight: 0 });
});

test("fly starts and ends on its shots, whatever way it takes between them", () => {
  const a = shot([0, 3, 0], { yaw: 10, pitch: 5, distance: 20, fov: 34 });
  const b = shot([12, 3, 0], { yaw: -10, pitch: 4, distance: 20, fov: 34 });
  const way = { back: 0.5, climb: 12, swing: 30 };
  const near = (p: number, q: number) => assert.ok(Math.abs(p - q) < 1e-9, `${p} is not ${q}`);
  for (const [t, want] of [[0, a], [1, b]] as const) {
    const at = fly(a, b, t, way);
    near(at.distance, want.distance);
    near(at.pitch, want.pitch);
    near(at.yaw, want.yaw);
  }
  // Halfway there, which it is a little before half its time.
  const half = 0.5 ** (1 / 0.82);
  near(pace(half), 0.5);
  const middle = fly(a, b, half, way);
  near(middle.distance, 30);
  near(middle.pitch, 16.5);
  near(middle.yaw, 30);
  assert.equal(fly(a, b, 0.5).distance, 20);
});

test("a flight sets off sooner than it lands, and never turns back", () => {
  assert.deepEqual([pace(-1), pace(0), pace(1), pace(2)], [0, 0, 1, 1]);
  let last = 0;
  for (let t = 0.01; t < 1; t += 0.01) {
    assert.ok(pace(t) > last, `at ${t}`);
    last = pace(t);
  }
  assert.ok(pace(0.1) > 1 - pace(0.9));
});

test("after a jump the camera comes in on the last of the flight there, and nowhere else", () => {
  assert.equal(approach(BEATS, 1000), 900 - 900 * 0.32);
  assert.equal(approach(BEATS, 3000), 2800 - 900 * 0.32);
  assert.equal(approach(BEATS, 0), 0, "there is no flight to the first");
  assert.equal(approach(BEATS, 2000), 2000, "in the middle of a flight it is where it belongs");
});

const STEPS: Step[] = [
  { from: 1000, until: 1800, turns: [], leave: 1200 },
  { from: 1800, until: 2800, turns: [2300], leave: 2300 },
  { from: 2800, until: 4000, turns: [3000, 3300, 3700], leave: 3400 },
];

test("in steps the camera rests on a view, and never in a flight", () => {
  assert.equal(follow(STEPS, 400), 400);
  assert.equal(follow(STEPS, 1000), 1000);
  assert.equal(follow(STEPS, 1800), 1800);
  assert.equal(follow(STEPS, 2800), 2800);
  assert.equal(follow(STEPS, 4000), 4000, "it goes on from where the steps end");
  let last = 0;
  for (let y = 0; y <= 4400; y += 5) {
    const at = follow(STEPS, y);
    assert.ok(at >= last, `back at ${y}`);
    assert.ok(STEPS.every(({ until, leave }) => at <= leave + 1e-9 || at >= until), `in a flight at ${y}`);
    last = at;
  }
  // Two views: it hardly moves on either, and crosses from one to the other where the second's words come in.
  assert.ok(follow(STEPS, 2299) - follow(STEPS, 1800) <= 500 * 0.12);
  assert.ok(follow(STEPS, 2799) - follow(STEPS, 2300) <= 500 * 0.12);
  assert.ok(follow(STEPS, 2300) - follow(STEPS, 2299) > 500 * 0.7);
  // With more of them each has its turn, and the last ends where the beat does.
  for (const [i, turn] of [3000, 3300, 3700].entries()) {
    const { view, flight } = views(4);
    assert.ok(Math.abs(follow(STEPS, turn) - (2800 + 600 * (i + 1) * (view + flight))) < 1e-9);
    assert.ok(follow(STEPS, turn) - follow(STEPS, turn - 1) > 600 * flight);
  }
  assert.ok(Math.abs(follow(STEPS, 3999.999) - 3400) < 0.01);
});

test("scrolling winds the clocks both ways, and a jump does not make them race", () => {
  assert.equal(wind(0, 900, 1 / 60), 0);
  assert.ok(Math.abs(wind(9, 900, 1 / 60) - 0.09) < 1e-9);
  assert.equal(wind(-9, 900, 1 / 60), -wind(9, 900, 1 / 60));
  assert.equal(wind(5000, 900, 1 / 60), 0.1);
});

test("the spring gets there without going past, however long a frame takes", () => {
  for (const dt of [1 / 120, 1 / 30, 1 / 8]) {
    let [at, speed] = [0, 0];
    for (let t = 0; t < 4; t += dt) {
      const [next, faster] = spring(at, speed, 700, 3.1, dt);
      assert.ok(next >= at && next <= 700, `${next} after ${at}`);
      [at, speed] = [next, faster];
    }
    assert.ok(700 - at < 1, `still ${700 - at} away`);
  }
  const [once] = spring(0, 0, 700, 3.1, 0.1);
  const [twice] = spring(...spring(0, 0, 700, 3.1, 0.05), 700, 3.1, 0.05);
  assert.ok(Math.abs(once - twice) < 1e-9);
  assert.ok(once < 700 * 0.05, "it sets off gently");
});

test("a flight that looks ahead turns to where it goes before it gets there", () => {
  const a = shot([0, 3, 0], { yaw: 0, pitch: 5, distance: 20, fov: 34 });
  const b = shot([12, 3, 0], { yaw: 0, pitch: 5, distance: 40, fov: 34 });
  const way = { back: 0, climb: 0, swing: 0 };
  const early = fly(a, b, 0.5, { ...way, ahead: 1 });
  assert.equal(early.target[0], 12);
  assert.equal(early.distance, fly(a, b, 0.5, way).distance);
  assert.deepEqual(fly(a, b, 0, { ...way, ahead: 1 }).target, a.target);
});

test("fly never dives under the floor", () => {
  const a = shot([0, 3.3, 10], { yaw: 0, pitch: 4, distance: 22, fov: 34 });
  for (let t = 0; t <= 1; t += 0.05) assert.ok(toPose(fly(a, a, t, { back: 0.6, climb: -30, swing: 0 })).y > 0.99, `at ${t}`);
});

test("a screen is lit as long as it can be seen, none shines from under the floor, and it is never dark between two", () => {
  const here = new Set([0, 2]);
  const next = new Set([1, 2]);
  const start = screenState(3, here, next, 0);
  assert.deepEqual(start.power, [1, 0, 1]);
  assert.deepEqual(start.risen, [1, 0, 1]);
  for (let t = 0; t <= 1; t += 0.02) {
    const { power, risen } = screenState(3, here, next, t);
    assert.ok(power[0] + power[1] > 0.9, `dark at ${t}`);
    for (const i of [0, 1]) {
      assert.ok(risen[i] < 0.3 || power[i] === 1, `${i} is a black slab at ${t}`);
      assert.ok(risen[i] > 0 || power[i] === 0, `${i} is lit under the floor at ${t}`);
    }
    assert.equal(power[2], 1);
  }
  const end = screenState(3, here, next, 1);
  assert.deepEqual(end.power, [0, 1, 1]);
  assert.deepEqual(end.risen, [0, 1, 1]);
});

test("two set pieces never stand on the floor at once", () => {
  for (let t = 0; t <= 1; t += 0.01) {
    const { risen } = screenState(2, new Set([0]), new Set([1]), t, PROPS);
    assert.ok(Math.min(...risen) < 0.02, `both up at ${t}`);
  }
});

test("lingering slows down around one place, and never turns back", () => {
  const way = linger(0.7, 0.07, 2.4);
  assert.equal(way(0), 0);
  assert.ok(Math.abs(way(1) - 1) < 1e-9);
  let last = 0;
  for (let u = 0.01; u <= 1; u += 0.01) {
    assert.ok(way(u) > last, `at ${u}`);
    last = way(u);
  }
  // As much scroll again as anywhere else goes into the stretch around it.
  const spent = (from: number, to: number) => {
    let n = 0;
    for (let u = 0; u <= 1; u += 0.001) if (way(u) >= from && way(u) <= to) n++;
    return n;
  };
  assert.ok(spent(0.65, 0.75) > spent(0.2, 0.3) * 2);
});

test("ramp is flat outside its range", () => {
  assert.equal(ramp(0.1, 0.2, 0.6), 0);
  assert.equal(ramp(0.9, 0.2, 0.6), 1);
  assert.ok(Math.abs(ramp(0.4, 0.2, 0.6) - 0.5) < 1e-9);
});

test("a section's views come one after the other, with a flight between each two", () => {
  assert.deepEqual(viewAt(0, 1), { on: 0, into: 0, off: 0 });
  assert.deepEqual(viewAt(1, 1), { on: 0, into: 1, off: 0 });
  const { view, flight } = views(3);
  for (const on of [0, 1, 2]) {
    const { on: at, into, off } = viewAt(on * (view + flight) + view / 2, 3);
    assert.equal(at, on);
    assert.ok(Math.abs(into - 0.5) < 1e-9 && off === 0);
  }
  const halfway = viewAt(view + flight / 2, 3);
  assert.equal(halfway.on, 0);
  assert.ok(Math.abs(halfway.off - 0.5) < 1e-9);
  assert.deepEqual(viewAt(1, 3).on, 2);
  // Where the page turns the camera they rest for longer.
  assert.deepEqual(viewAt(0.25, 2, 0.5), { on: 0, into: 1, off: 0 });
  assert.equal(viewAt(0.5, 2, 0.5).off, 0.5);
  assert.deepEqual(viewAt(0.75, 2, 0.5), { on: 1, into: 0, off: 0 });
});
