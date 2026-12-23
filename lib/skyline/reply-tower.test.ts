import assert from "node:assert/strict";
import { test } from "node:test";

import { WORDS } from "../failover";
import { STRIDE } from "./pieces";
import { PART, POST, WIRE, floorPlan, lines, replyTower } from "./reply-tower";

const WIDTH = 9.6;
const tower = (count: number) => replyTower({ count, width: WIDTH, sill: 4, words: WORDS });
const blocks = ({ data, count }: ReturnType<typeof tower>) =>
  Array.from({ length: count }, (_, i) => {
    const f = data.subarray(i * STRIDE, (i + 1) * STRIDE);
    return { x: f[0], y: f[1], z: f[2], along: f[4], up: f[5], across: f[6], order: f[12], place: f[13], part: f[14] };
  });

test("the tower has one window for every companion, whatever their number", () => {
  for (const count of [1, 23, 566, 601]) {
    const windows = blocks(tower(count)).filter((b) => b.part === PART.house && b.place >= 0);
    assert.deepEqual(windows.map((b) => b.place), Array.from({ length: count }, (_, i) => i));
    // Each has a place of its own.
    assert.equal(new Set(windows.map((b) => `${b.x.toFixed(3)},${b.y.toFixed(3)},${b.z.toFixed(3)}`)).size, count);
  }
});

test("its floors are as full as they can be", () => {
  const { front, side, floors } = floorPlan(566);
  assert.ok((front + side) * floors >= 566);
  assert.ok((front + side) * (floors - 1) < 566);
  assert.ok((front + side) * floors - 566 < 6, "hardly a window short on the top floor");
});

test("the sign has the whole reply on it, in reading order", () => {
  const rows = lines(WORDS, 3);
  assert.equal(rows.flat().length, WORDS.length);
  for (const row of rows) {
    row.forEach(([left, long], i) => {
      assert.ok(left >= 0 && left + long <= 1 + 1e-9);
      if (i) assert.ok(left > row[i - 1][0] + row[i - 1][1], "no word runs into the next");
    });
  }
  const words = blocks(tower(566)).filter((b) => b.part === PART.word);
  assert.deepEqual(words.map((b) => b.place), WORDS.map((_, i) => i));
  // Down the lines, never back up.
  words.forEach((word, i) => assert.ok(i === 0 || word.y <= words[i - 1].y + 1e-6));
  assert.ok(words.every((b) => b.x - b.along / 2 >= -WIDTH / 2 - 1e-3 && b.x + b.along / 2 <= WIDTH / 2 + 1e-3), "all of it over the screen");
});

test("a wire says which it is and how far along, and both end at the classifier", () => {
  const wires = blocks(tower(566)).filter((b) => b.part === PART.wire && b.place < POST.a);
  const own = (which: number) => wires.filter((b) => Math.floor(b.place / 2) * 2 === which).map((b) => b.place - which);
  for (const which of [WIRE.a, WIRE.b, WIRE.shared]) {
    const way = own(which);
    assert.ok(way.length > 5);
    way.forEach((at, i) => assert.ok(at >= 0 && at < 1 && (i === 0 || at > way[i - 1]), `${which} at ${at}`));
  }
  // The shared stretch goes on where the models' own leave off.
  const end = Math.max(...own(WIRE.a));
  assert.ok(Math.abs(Math.max(...own(WIRE.b)) - end) < 0.05);
  assert.ok(Math.min(...own(WIRE.shared)) > end);
  const posts = blocks(tower(566)).filter((b) => b.part === PART.wire && b.place >= POST.a);
  assert.deepEqual([...new Set(posts.map((b) => b.place))].sort(), [POST.a, POST.b, POST.check]);
});
