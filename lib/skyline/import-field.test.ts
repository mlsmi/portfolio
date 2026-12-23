import assert from "node:assert/strict";
import { test } from "node:test";

import { IMPORT } from "../cases";
import { STEP, importField, shelves, shuffled } from "./import-field";
import { STRIDE } from "./pieces";

const field = (rows: number, room: number) => importField(IMPORT.parts, { rows, room });
/** `far` is what a tile carries in place of its turn and lean: how far off it starts. */
const tiles = ({ data, count }: ReturnType<typeof field>) =>
  Array.from({ length: count }, (_, i) => {
    const f = data.subarray(i * STRIDE, (i + 1) * STRIDE);
    return { x: f[0], z: f[2], far: [f[3], f[7]], order: f[12], place: f[13] };
  });

test("a shuffle leaves nothing out, and is the same every time", () => {
  const list = shuffled(500);
  assert.deepEqual([...list].sort((a, b) => a - b), Array.from({ length: 500 }, (_, i) => i));
  assert.deepEqual(shuffled(500), list);
  assert.ok(list.filter((v, i) => Math.abs(v - i) < 5).length < 30, "it does mix them");
});

test("there is a tile for every tool the run found, with its own outcome", () => {
  for (const [rows, room] of [[20, 2], [40, 0.7]]) {
    const list = tiles(field(rows, room));
    assert.equal(list.length, IMPORT.found);
    IMPORT.parts.forEach((part, i) => assert.equal(list.filter((t) => t.place === i).length, part.count, part.key));
  }
});

test("no two tiles share a home, nor the place they start from", () => {
  const list = tiles(field(20, 2));
  const homes = new Set(list.map((t) => `${t.x.toFixed(2)},${t.z.toFixed(2)}`));
  const starts = new Set(list.map((t) => `${(t.x + t.far[0]).toFixed(3)},${(t.z + t.far[1]).toFixed(3)}`));
  assert.equal(homes.size, IMPORT.found);
  assert.equal(starts.size, IMPORT.found);
  // They come in on the floor they end up on.
  const [left, right] = [Math.min(...list.map((t) => t.x)), Math.max(...list.map((t) => t.x))];
  assert.ok(list.every((t) => t.x + t.far[0] > left - STEP && t.x + t.far[0] < right + STEP));
  assert.ok(list.every((t) => t.order >= 0 && t.order <= 1));
});

test("the outcomes lie side by side, and the marks stand at their near corners", () => {
  const homes = shelves(IMPORT.parts, 20, () => 1);
  homes.forEach(({ left, columns }, i) => assert.ok(i === 0 || left >= homes[i - 1].left + homes[i - 1].columns * STEP + 1 - 1e-9 && columns > 0));
  const piece = field(20, 2);
  const list = tiles(piece);
  IMPORT.parts.forEach((part, i) => {
    const own = list.filter((t) => t.place === i);
    const [x, , z] = piece.marks[part.key];
    assert.ok(Math.abs(Math.min(...own.map((t) => t.x)) - STEP / 2 - x) < 1e-3, part.key);
    // Its near edge is a full row, however few there are.
    assert.ok(own.some((t) => Math.abs(z - t.z - STEP / 2) < 1e-3));
  });
});
