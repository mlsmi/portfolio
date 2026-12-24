import assert from "node:assert/strict";
import { test } from "node:test";

import { REVIEW } from "../cases";
import { STRIDE } from "./pieces";
import { FATES, reviewRings, seats } from "./rings";

const total = REVIEW.clean + REVIEW.fixed + REVIEW.held;
const { data, count } = reviewRings(REVIEW, { rings: 8, inner: 2.2, step: 0.78 });
const slabs = Array.from({ length: count }, (_, i) => {
  const f = data.subarray(i * STRIDE, (i + 1) * STRIDE);
  return { x: f[0], z: f[2], turn: f[3], wide: f[6], order: f[12], fate: f[13], part: f[14] };
}).filter((slab) => slab.part === 0);

test("everybody gets a seat, and the rings are filled evenly", () => {
  const radii = [2, 3, 4, 5];
  const n = seats(559, radii);
  assert.equal(n.reduce((a, b) => a + b), 559);
  n.forEach((k, i) => assert.ok(Math.abs(k / radii[i] - 559 / 14) < 0.5));
});

test("there is a slab for every draft, with what became of it", () => {
  assert.equal(slabs.length, total);
  FATES.forEach((fate, i) => assert.equal(slabs.filter((slab) => slab.fate === i).length, REVIEW[fate], fate));
});

test("the light meets each slab where it stands", () => {
  for (const { x, z, turn, order } of slabs) {
    const angle = Math.atan2(-z, x);
    const share = (angle / (2 * Math.PI) + 1) % 1;
    assert.ok(Math.abs(share - (order % 1)) < 1e-4 || Math.abs(share - (order % 1)) > 0.9999);
    // Its broad side faces the light.
    assert.ok(Math.abs(Math.cos(turn - angle) - 1) < 1e-4);
  }
});

test("no two of them touch, and what fell is not all on one side", () => {
  slabs.forEach((a, i) => {
    for (const b of slabs.slice(i + 1)) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > Math.min(a.wide, b.wide));
  });
  for (const side of [0, 1, 2, 3]) {
    const held = slabs.filter((slab) => slab.fate === 2 && Math.floor((slab.order % 1) * 4) === side).length;
    assert.ok(held > 10 && held < 28, `${held} on side ${side}`);
  }
});
