import assert from "node:assert/strict";
import { test } from "node:test";

import { ENEMIES, MAP, RUN } from "../cases";
import runPath from "../cases/run-path.json";
import valley from "../cases/valley.json";
import type { Vec3 } from "./camera";
import { HUB, type Piece, STRIDE, TILE, along, groups, plotPiece, roadPiece, unpackPath, valleyPiece, wheelPiece } from "./pieces";

const near = (a: number, b: number, by = 1e-6) => assert.ok(Math.abs(a - b) <= by, `${a} is not ${b}`);

/** The floats of every block, by name. */
const blocks = ({ data, count }: Piece) =>
  Array.from({ length: count }, (_, i) => {
    const f = data.subarray(i * STRIDE, (i + 1) * STRIDE);
    return { x: f[0], y: f[1], z: f[2], long: f[4], up: f[5], across: f[6], ink: [f[8], f[9], f[10]], light: f[11], order: f[12], place: f[13], part: f[14] };
  });
const distance = (a: Vec3, b: Vec3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

const SECONDS = RUN.ms / 1000;
const road = (upright: boolean) => roadPiece(runPath, SECONDS, { metres: 47.6, lift: 1.6, upright });

test("a path unpacks to where its steps lead", () => {
  assert.deepEqual(unpackPath([10, 20, 30, 5, 0, -30]), [[1, 2, 3], [1.5, 2, 0]]);
  assert.deepEqual(along([[0, 0, 0], [2, 0, 4]], 0.5), [1, 0, 2]);
  assert.deepEqual(along([[0, 0, 0], [2, 0, 4]], 9), [2, 0, 4]);
  assert.deepEqual(groups([1, 2, 3, 4, 5], 2), [[1, 2], [3, 4]]);
});

test("the changed copy leaves the road only after the byte", () => {
  const run = unpackPath(runPath.run);
  const copy = unpackPath(runPath.copy);
  const from = runPath.copyFrom / runPath.step;
  assert.equal(runPath.copyFrom, 30 * 60);
  // Side by side when it starts, and hundreds of metres off by the end.
  assert.ok(distance(copy[0], run[from]) < 0.2);
  assert.ok(distance(copy.at(-1)!, run.at(-1)!) > 200);
});

test("every part of the road lights up in its turn, and all of it by the end", () => {
  for (const upright of [false, true]) {
    const piece = road(upright);
    const list = blocks(piece);
    const line = list.filter((b) => b.part === 0);
    const gates = list.filter((b) => b.part === 3);
    assert.ok([...line, ...gates].every((b) => b.place >= 0 && b.place <= 1 && b.order >= 0 && b.order <= 1));
    // One gate waits at the end: two posts and what they carry. The rest go up on the way.
    assert.equal(gates.filter((b) => b.place === 1).length, 3);
    assert.ok(gates.length > 12 && gates.length % 3 === 0);
    assert.ok(list.every((b) => b.y >= -0.01 && b.up > 0));
    // The rover starts at the first point and ends at the last.
    for (const [share, mark] of [[0, "start"], [1, "finish"]] as const) {
      const [x, , z] = piece.rover(share);
      assert.ok(Math.hypot(x - piece.marks[mark][0], z - piece.marks[mark][2]) < 0.6, `${mark} at ${share}`);
    }
  }
  // Along the picture on a wide window, into it on a tall one.
  const long = (piece: Piece, axis: number) => Math.max(...piece.reach.map((p) => p[axis])) - Math.min(...piece.reach.map((p) => p[axis]));
  const wide = road(false);
  const tall = road(true);
  assert.ok(long(wide, 0) > long(wide, 2) && long(tall, 2) > long(tall, 0));
});

test("the wheel has one block for every route, page and pipeline", () => {
  const piece = wheelPiece({ routes: 477, pages: 89, crons: 16 });
  const list = blocks(piece);
  assert.equal(piece.count, 477 + 89 + 16);
  assert.deepEqual([0, 1, 2].map((part) => list.filter((b) => b.part === part).length), [477, 89, 16]);
  // Each stands on its own ring, and none reaches past the outermost.
  for (const b of list) assert.ok(Math.hypot(b.x, b.y) + b.up <= HUB + 1e-5);
  const outer = list.filter((b) => b.part === 0);
  outer.forEach((b) => near(Math.hypot(b.x, b.y), Math.hypot(outer[0].x, outer[0].y), 1e-5));
});

test("the valley holds the whole map: every enemy, a beam for each boss, everyone's first step", () => {
  const levels = ENEMIES.map((enemy) => enemy.level);
  const piece = valleyPiece(valley, levels, MAP.spawn);
  const list = blocks(piece);
  const enemies = groups(valley.enemies, 3);
  const bosses = enemies.filter(([, , kind]) => kind === levels.length - 1);
  assert.equal(bosses.length, 3);
  assert.equal(list.filter((b) => b.part === 1).length, enemies.length + bosses.length);
  const half = (valley.size / 2) * TILE;
  for (const b of list) {
    assert.ok(Math.abs(b.x) <= half + 0.05 && Math.abs(b.z) <= half + 0.05);
    assert.ok(b.order >= 0 && b.order <= 1);
  }
  const start = list.filter((b) => b.part === 2);
  assert.equal(start.length, 1);
  near(start[0].x, piece.marks.start[0], 1e-5);
  near(start[0].z, piece.marks.start[2], 1e-5);
  // Its words hang at the top of the beam.
  near(start[0].y + start[0].up, piece.marks.start[1], 1e-5);
});

test("tomorrow's plot is an outline, and a tower no taller than the best day", () => {
  const piece = plotPiece(12);
  const tower = blocks(piece).filter((b) => b.part === 1);
  assert.equal(tower.length, 1);
  assert.equal(tower[0].up, 12);
  assert.equal(piece.marks.top[1], 12);
});
