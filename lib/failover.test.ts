import assert from "node:assert/strict";
import { test } from "node:test";

import { CUT, type Reply, WORDS, alongLine, cutOff, fresh, step, underway, whole } from "./failover";

/** Runs it for so many seconds at 60 frames each. */
const run = (reply: Reply, seconds: number, each?: (r: Reply) => void) => {
  for (let i = 0; i < seconds * 60; i++) {
    reply = step(reply, 1 / 60);
    each?.(reply);
  }
  return reply;
};

test("left alone, the first model is cut off once and the second one finishes", () => {
  let done: Reply | null = null;
  run(fresh(), 9, (r) => {
    if (r.by.length === WORDS.length) done ??= r;
  });
  assert.deepEqual(done!.by, whole().by);
  assert.equal(done!.by.filter((b) => b === 0).length, CUT);
  assert.equal(done!.cut, 0);
});

test("a cut loses what was on its way, never a word that arrived", () => {
  const before = run(fresh(), 1.6);
  assert.ok(before.by.length > 0 && underway(before).length > 0);
  const after = cutOff(before, true);
  assert.deepEqual(after.by, before.by);
  assert.deepEqual(underway(after), []);
  const later = run(after, 1.6);
  assert.deepEqual(later.by.slice(0, before.by.length), before.by);
  assert.ok(later.by.slice(before.by.length).every((b) => b === 1) && later.by.length > before.by.length);
});

test("whoever writes can be cut off, again and again, and it still ends whole", () => {
  let reply = fresh();
  let longest = 0;
  for (let i = 0; i < 6; i++) reply = cutOff(run(reply, 1.3), true);
  run(reply, 8, (r) => (longest = Math.max(longest, r.by.length)));
  assert.equal(longest, WORDS.length);
});

test("a whole reply starts again after a rest, or at once where it is cut off", () => {
  const done = whole();
  assert.equal(run(done, 3.1).by.length, 0);
  const next = cutOff(done, true);
  assert.ok(next.by.length > 0 && next.by.length < CUT && next.by.every((b) => b === 0));
  assert.deepEqual([next.cut, next.writes, next.own], [0, 1, true]);
  let longest = 0;
  run(next, 8, (r) => (longest = Math.max(longest, r.by.length)));
  assert.equal(longest, WORDS.length);
});

test("words on their way run from the model to the reply, in order", () => {
  run(fresh(), 3, (r) => {
    const list = underway(r);
    assert.ok(list.every((t) => t >= 0 && t <= 1.01));
    assert.ok(list.every((t, i) => i === 0 || t < list[i - 1]));
  });
});

test("alongLine goes by length, corners included", () => {
  const way = [0, 0, 10, 0, 10, 10];
  assert.deepEqual(alongLine(way, 0), [0, 0]);
  assert.deepEqual(alongLine(way, 0.5), [10, 0]);
  assert.deepEqual(alongLine(way, 1), [10, 10]);
  // Three times as wide as high, the first leg is three quarters of it.
  assert.deepEqual(alongLine(way, 0.75, 3), [10, 0]);
});
