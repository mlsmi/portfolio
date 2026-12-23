import assert from "node:assert/strict";
import { test } from "node:test";

import { type Governor, fresh, govern } from "./governor";

const run = (from: Governor, frames: number, gap: number, moving = true) => {
  let state = from;
  const changes: string[] = [];
  for (let i = 0; i < frames; i++) {
    const { next, change } = govern(state, gap, moving);
    state = next;
    if (change !== "none") changes.push(change);
    if (change === "stop") break;
  }
  return { state, changes };
};

test("a fast machine keeps the full picture", () => {
  const { state, changes } = run(fresh(), 600, 1 / 60);
  assert.equal(state.quality, 1);
  assert.deepEqual(changes, []);
});

test("slow frames cost resolution, never less than half", () => {
  const { state, changes } = run(fresh(), 400, 1 / 25);
  assert.equal(state.quality, 0.5);
  assert.ok(changes.every((c) => c === "size"));
});

test("a machine that cannot draw it at half size stops trying within seconds", () => {
  const gap = 0.3;
  const { changes } = run(fresh(), 60, gap);
  assert.equal(changes.at(-1), "stop");
  assert.ok(changes.length < 8);
});

test("frames that only idle are not held against it", () => {
  const { changes } = run(fresh(), 200, 0.2, false);
  assert.deepEqual(changes, []);
});

test("resolution comes back after a calm while, and then stays put", () => {
  const { state, changes } = run({ quality: 0.8, slow: 0, calm: 0, stuck: 0 }, 60 * 14, 1 / 60);
  assert.deepEqual(changes, ["size"]);
  assert.ok(state.quality > 0.8 && state.quality <= 1);
});
