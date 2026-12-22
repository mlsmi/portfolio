import assert from "node:assert/strict";
import { test } from "node:test";

import { CELL, LEFT_GUTTER, PITCH, TOP_GUTTER, calendarSize } from "@/lib/github/calendar";

import { aim, calendarShot, cellToWorld, mixShot, pick, project, shot, toPose, viewProjection } from "./camera";

const VIEW = { width: 1440, height: 900 };
const ASPECT = VIEW.width / VIEW.height;
const WEEKS = 53;

test("calendar shot puts every cell on its own SVG rect", () => {
  // A calendar anywhere on screen, at any scale (phones scroll it sideways).
  for (const svg of [
    { left: 193, top: 412, width: 1054, height: 161 },
    { left: -380, top: 120, width: 769, height: 113 },
  ]) {
    const scale = svg.width / calendarSize(WEEKS).width;
    const vp = viewProjection(toPose(calendarShot(svg, WEEKS, VIEW, 24)), ASPECT);
    for (const [week, row] of [
      [0, 0],
      [0, 6],
      [26, 3],
      [52, 0],
      [52, 6],
    ]) {
      const { x, z } = cellToWorld(week, row, WEEKS);
      const left = project(vp, [x - 0.5, 0, z - 0.5], VIEW.width, VIEW.height);
      const right = project(vp, [x + 0.5, 0, z + 0.5], VIEW.width, VIEW.height);
      const wantX = svg.left + (LEFT_GUTTER + week * PITCH) * scale;
      const wantY = svg.top + (TOP_GUTTER + row * PITCH) * scale;
      assert.ok(Math.abs(left.x - wantX) < 0.05, `week ${week}: ${left.x} vs ${wantX}`);
      assert.ok(Math.abs(left.y - wantY) < 0.05, `row ${row}: ${left.y} vs ${wantY}`);
      assert.ok(Math.abs(right.x - left.x - CELL * scale) < 0.05);
    }
  }
});

test("aim lands a world point on the chosen spot", () => {
  const pose = toPose(aim(shot([0, 0, 0], { yaw: -12, pitch: 8, distance: 110, fov: 24 }), [3, 0, -10], { x: 0.4, y: 0.58 }, ASPECT));
  const p = project(viewProjection(pose, ASPECT), [3, 0, -10], VIEW.width, VIEW.height);
  assert.ok(Math.abs(p.x - 0.4 * VIEW.width) < 0.05);
  assert.ok(Math.abs(p.y - 0.58 * VIEW.height) < 0.05);
});

test("a shot centres its target", () => {
  const p = project(viewProjection(toPose(shot([5, 2, 1], { yaw: 30, pitch: 14, distance: 40, fov: 38 })), ASPECT), [5, 2, 1], 100, 100);
  assert.ok(Math.abs(p.x - 50) < 0.01 && Math.abs(p.y - 50) < 0.01);
});

test("pick finds the tower under the pixel, nearest first, and nothing in the sky", () => {
  const towers = [
    { x: 0, z: -4, height: 10 },
    { x: 0, z: 4, height: 4 },
  ];
  const pose = toPose(aim(shot([0, 0, 0], { yaw: 0, pitch: 6, distance: 60, fov: 30 }), [0, 0, 0], { x: 0.55, y: 0.7 }, ASPECT));
  const vp = viewProjection(pose, ASPECT);
  const at = (y: number, z: number) => project(vp, [0, y, z], VIEW.width, VIEW.height);
  assert.equal(pick(pose, towers, at(2, 4.5), VIEW), 1);
  assert.equal(pick(pose, towers, at(9, -3.5), VIEW), 0);
  assert.equal(pick(pose, towers, { x: 20, y: 20 }, VIEW), -1);
});

test("mixShot hits both ends and keeps the subject in frame between them", () => {
  const street = shot([27, 5, -4], { yaw: 38, pitch: 9, distance: 30, fov: 40 });
  const land = calendarShot({ left: 56, top: 440, width: 1328, height: 195 }, WEEKS, VIEW, 24);
  assert.deepEqual(mixShot(street, land, 0), street);
  assert.ok(Math.abs(mixShot(street, land, 1).distance - land.distance) < 1e-9);
  for (let t = 0; t <= 1; t += 0.05) {
    const s = mixShot(street, land, t);
    const p = project(viewProjection(toPose(s), ASPECT), s.target, 1, 1);
    assert.ok(p.x > 0 && p.x < 1 && p.y > 0 && p.y < 1);
  }
});
