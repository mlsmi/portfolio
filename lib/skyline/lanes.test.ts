import assert from "node:assert/strict";
import { test } from "node:test";

import { PART, lanesPiece } from "./lanes";
import { STRIDE } from "./pieces";

const LONG = 14;
const piece = lanesPiece(LONG);
const blocks = Array.from({ length: piece.count }, (_, i) => {
  const [x, y, z, , long, high, wide, , , , , , , place, part] = piece.data.subarray(i * STRIDE, (i + 1) * STRIDE);
  return { x, y, z, long, high, wide, place, part };
});
const jobs = (part: number) => blocks.filter((b) => b.part === part);

test("the quick jobs are many and short, the slow ones few and long, and each keeps to its lane", () => {
  const [quick, slow] = [jobs(PART.quick), jobs(PART.slow)];
  assert.ok(quick.length >= slow.length * 4, `${quick.length} and ${slow.length}`);
  assert.ok(slow[0].long > quick[0].long * 4);
  // Nothing on the one reaches over to the other.
  assert.ok(Math.max(...quick.map((b) => b.z + b.wide / 2)) < Math.min(...slow.map((b) => b.z - b.wide / 2)));
});

test("the jobs of a lane keep their distance, all the way round", () => {
  for (const part of [PART.quick, PART.slow]) {
    const places = jobs(part).map((b) => b.place).sort((a, b) => a - b);
    const [{ long }] = jobs(part);
    places.forEach((place, i) => {
      const next = places[(i + 1) % places.length] + (i + 1 === places.length ? 1 : 0);
      const apart = (next - place) * (LONG + long);
      assert.ok(apart > long * 1.2, `lane ${part}: ${apart} apart, ${long} long`);
    });
  }
});

test("the lanes lie on the floor, from the wheel to the product", () => {
  const deck = blocks.filter((b) => b.part === PART.deck);
  assert.ok(Math.abs(Math.min(...deck.map((b) => b.x - b.long / 2)) + LONG) < 0.1);
  assert.ok(Math.abs(Math.max(...deck.map((b) => b.x + b.long / 2))) < 0.1);
  assert.ok(Math.min(...deck.map((b) => b.y)) === 0);
});
