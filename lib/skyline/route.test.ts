import assert from "node:assert/strict";
import { test } from "node:test";

import { shot, toPose } from "./camera";
import { type Beat, PROPS, fly, linger, locate, ramp, screenState } from "./route";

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
  const middle = fly(a, b, 0.5, way);
  near(middle.distance, 30);
  near(middle.pitch, 16.5);
  near(middle.yaw, 30);
  assert.equal(fly(a, b, 0.5).distance, 20);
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

test("the next screens rise before they light, none shines from under the floor, and it is never dark between two", () => {
  const here = new Set([0, 2]);
  const next = new Set([1, 2]);
  const start = screenState(3, here, next, 0);
  assert.deepEqual(start.power, [1, 0, 1]);
  assert.deepEqual(start.risen, [1, 0, 1]);
  for (let t = 0; t <= 1; t += 0.02) {
    const { power, risen } = screenState(3, here, next, t);
    assert.ok(power[0] + power[1] > 0.9, `dark at ${t}`);
    assert.ok(risen[1] >= power[1] - 1e-9, `lit before it is up at ${t}`);
    assert.ok(risen[0] > 0.01 || power[0] < 0.02, `lit under the floor at ${t}`);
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
