import assert from "node:assert/strict";
import { test } from "node:test";

import { IMPORT } from "../cases";
import { STRIDE } from "./pieces";
import { APART, LAYER, importStacks, landed } from "./stacks";

const piece = importStacks(IMPORT.parts);
/** `far` is what a tile carries in place of its turn and lean: how far off it starts. */
const tiles = Array.from({ length: piece.count }, (_, i) => {
  const f = piece.data.subarray(i * STRIDE, (i + 1) * STRIDE);
  return { x: f[0], y: f[1], z: f[2], high: f[5], far: [f[3], f[7]], order: f[12], place: f[13] };
});
const stack = (i: number) => tiles.filter((t) => t.place === i);
const top = (i: number) => Math.max(...stack(i).map((t) => t.y + t.high));

test("there is a tile for every tool the run found, in the stack of its own outcome", () => {
  assert.equal(tiles.length, IMPORT.found);
  IMPORT.parts.forEach((part, i) => assert.equal(stack(i).length, part.count, part.key));
});

test("no two tiles share a home, nor the place they start from", () => {
  const homes = new Set(tiles.map((t) => [t.x, t.y, t.z].map((v) => v.toFixed(2)).join()));
  const starts = new Set(tiles.map((t) => `${(t.x + t.far[0]).toFixed(3)},${(t.z + t.far[1]).toFixed(3)}`));
  assert.equal(homes.size, IMPORT.found);
  assert.equal(starts.size, IMPORT.found);
});

test("what is higher is more, a layer for every so many", () => {
  const layers = IMPORT.parts.map((_, i) => new Set(stack(i).map((t) => t.y.toFixed(2))).size);
  IMPORT.parts.forEach((part, i) => assert.equal(layers[i], Math.ceil(part.count / LAYER), part.key));
  IMPORT.parts.forEach((a, i) => IMPORT.parts.forEach((b, j) => assert.ok(a.count <= b.count || top(i) >= top(j), `${a.key} and ${b.key}`)));
});

test("they stand evenly apart, and every count at the near corner of its own", () => {
  const feet = IMPORT.parts.map((part) => piece.marks[part.key]);
  feet.forEach(([x, y, z], i) => {
    assert.ok(i === 0 || Math.abs(x - feet[i - 1][0] - APART) < 1e-9);
    const own = stack(i);
    assert.ok(Math.min(...own.map((t) => t.x)) > x && Math.max(...own.map((t) => t.z)) < z && y === 0);
  });
});

test("a stack is built from the floor up, and all of them are done at once", () => {
  IMPORT.parts.forEach((_, i) => {
    const own = stack(i).sort((a, b) => a.order - b.order);
    own.forEach((t, k) => assert.ok(k === 0 || t.y >= own[k - 1].y - 1e-6));
  });
  assert.equal(landed(0), 0);
  assert.equal(landed(1), 1);
  assert.ok(landed(0.5) > 0.2 && landed(0.5) < landed(0.6));
});
