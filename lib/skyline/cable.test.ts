import assert from "node:assert/strict";
import { test } from "node:test";

import { APART, cablePiece, trace } from "./cable";
import { STRIDE } from "./pieces";

const WHEEL: [number, number] = [-10.5, 10.4];
const TOWER: [number, number] = [-18, 11];

test("every line goes from the one to the other over the floor, and never back", () => {
  for (const off of [0, 0.6, 1.9]) {
    const way = trace(WHEEL, TOWER, off);
    assert.deepEqual(way[0], [WHEEL[0], 0, WHEEL[1] - off]);
    assert.deepEqual(way[way.length - 1], [TOWER[0], 0, TOWER[1] - off]);
    way.slice(1).forEach(([x, y], i) => assert.ok(x < way[i][0] && y === 0, `leg ${i} at ${off}`));
  }
});

test("the lines keep their distance, through the step to the side as well", () => {
  const [a, b] = [trace(WHEEL, TOWER, 0), trace(WHEEL, TOWER, APART)];
  for (let i = 0; i < a.length - 1; i++) {
    // How far the second line's start is off the first line's own.
    const [dx, dz] = [a[i + 1][0] - a[i][0], a[i + 1][2] - a[i][2]];
    const away = Math.abs((b[i][0] - a[i][0]) * dz - (b[i][2] - a[i][2]) * dx) / Math.hypot(dx, dz);
    assert.ok(Math.abs(away - APART) < 1e-9, `leg ${i}: ${away}`);
  }
});

test("a line for each pipeline, and every place on it from 0 to 1", () => {
  const [one, all] = [cablePiece(WHEEL, TOWER, 1), cablePiece(WHEEL, TOWER, 16)];
  assert.ok(Math.abs(all.count / one.count - 16) < 1, `${all.count} of ${one.count}`);
  for (let i = 0; i < all.count; i++) {
    const place = all.data[i * STRIDE + 13];
    assert.ok(place >= 0 && place < 1, `${place}`);
  }
});
