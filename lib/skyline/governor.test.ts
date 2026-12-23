import assert from "node:assert/strict";
import { test } from "node:test";

import { type Governor, fresh, govern } from "./governor";

/** A machine that needs `draws` seconds for a frame, on a display that shows one every `beat`. */
const run = (from: Governor, frames: number, draws: number | ((quality: number) => number), moving = true, beat = 1 / 60) => {
  let state = from;
  const changes: string[] = [];
  for (let i = 0; i < frames; i++) {
    const busy = state.asking > 0 ? 0 : typeof draws === "number" ? draws : draws(state.quality);
    const gap = Math.max(1, Math.ceil(busy / beat - 1e-6)) * beat;
    const { next, change } = govern(state, gap, moving);
    state = next;
    if (change === "size" || change === "stop") changes.push(change);
    if (change === "stop") break;
  }
  return { state, changes };
};

test("a fast machine keeps the full picture", () => {
  const { state, changes } = run(fresh(), 600, 0.008);
  assert.equal(state.quality, 1);
  assert.deepEqual(changes, []);
});

test("slow frames cost resolution, never less than half", () => {
  const { state, changes } = run(fresh(), 400, 1 / 25);
  assert.equal(state.quality, 0.5);
  assert.ok(changes.every((c) => c === "size"));
});

test("a display that shows 30 a second is not a slow machine", () => {
  const { state, changes } = run(fresh(), 900, 0.012, true, 1 / 30);
  assert.deepEqual(changes, []);
  assert.equal(state.quality, 1);
  assert.ok(Math.abs(state.beat - 1 / 30) < 1e-6);
});

test("on such a display a machine that needs two frames for one still counts as slow", () => {
  const { state } = run(fresh(), 900, 0.05, true, 1 / 30);
  assert.equal(state.quality, 0.5);
});

test("60 a second is enough on a display that could do 120", () => {
  const { changes } = run(fresh(), 900, 0.012, true, 1 / 120);
  assert.deepEqual(changes, []);
});

test("it stops taking resolution away once the frames come in time", () => {
  const { state, changes } = run(fresh(), 600, (quality) => 0.024 * quality * quality);
  assert.deepEqual(changes, ["size"]);
  assert.equal(state.quality, 0.8);
});

test("a machine that cannot draw it at half size stops trying within seconds", () => {
  const { changes } = run(fresh(), 80, 0.3);
  assert.equal(changes.at(-1), "stop");
  assert.ok(changes.length < 8);
});

test("frames that only idle are not held against it", () => {
  const { changes } = run(fresh(), 200, 0.2, false);
  assert.deepEqual(changes, []);
});

test("resolution comes back after a calm while, and then stays put", () => {
  const { state, changes } = run({ ...fresh(), quality: 0.8 }, 60 * 14, 0.008);
  assert.deepEqual(changes, ["size"]);
  assert.ok(state.quality > 0.8 && state.quality <= 1);
});

test("a clock that stands still or steps back counts for nothing", () => {
  const before = { ...fresh(), quality: 0.5, stuck: 1 };
  assert.deepEqual(govern(before, -3, true), { next: before, change: "none" });
  assert.deepEqual(govern(before, 0, true), { next: before, change: "none" });
  assert.equal(govern({ ...before, asking: 2 }, 0, true).change, "ask");
});
