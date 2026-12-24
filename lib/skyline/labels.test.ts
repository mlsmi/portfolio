import assert from "node:assert/strict";
import { test } from "node:test";

import { LINE, type Label, drops } from "./labels";

const apart = (labels: Label[]) => {
  const by = drops(labels);
  labels.forEach((a, i) =>
    labels.slice(0, i).forEach((b, j) => {
      const sideways = Math.abs(a.x - b.x) >= a.half + b.half;
      const down = Math.abs(a.y + by[i] - b.y - by[j]) >= LINE - 0.5;
      assert.ok(sideways || down, `${i} covers ${j}`);
    }),
  );
  return by;
};

test("names with room between them stay where they hang", () => {
  assert.deepEqual(drops([]), []);
  assert.deepEqual(apart([{ x: 100, y: 300, half: 40 }, { x: 220, y: 290, half: 50 }]), [0, 0]);
});

test("one that would cover the name before it goes under that", () => {
  assert.deepEqual(apart([{ x: 100, y: 300, half: 40 }, { x: 150, y: 296, half: 40 }]), [0, LINE + 4]);
});

test("the next is judged by all of them, and goes back up where there is room", () => {
  const by = apart([{ x: 920, y: 397, half: 54 }, { x: 984, y: 383, half: 40 }, { x: 1044, y: 371, half: 39 }]);
  assert.equal(by[0], 0);
  assert.ok(by[1] > 0);
  assert.equal(by[2], 0);
});

test("a whole crowd ends up legible, whatever the fractions", () => {
  apart(Array.from({ length: 12 }, (_, i) => ({ x: 100 + i * 7.3, y: 0.1 * i + 1 / 3, half: 41.7 })));
});
