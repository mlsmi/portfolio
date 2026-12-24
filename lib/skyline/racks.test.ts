import assert from "node:assert/strict";
import { test } from "node:test";

import { PROJECTS } from "../projects";
import { TOOLS, racksOf } from "../stack";
import { STRIDE } from "./pieces";
import { racksFrom, racksPiece, writtenDown } from "./racks";

const racks = racksOf(PROJECTS.map((project) => project.stack));
const piece = racksPiece(racks, TOOLS.length, 1.2);
const blocks = Array.from({ length: piece.count }, (_, i) => {
  const f = piece.data.subarray(i * STRIDE, (i + 1) * STRIDE);
  return { x: f[0], y: f[1], rack: f[3], high: f[5], order: f[12], place: f[13], part: f[14] };
});
const floors = blocks.filter((b) => b.part === 0 && b.place < TOOLS.length);

test("a floor is lit in as many racks as products are built with its tool", () => {
  TOOLS.forEach((tool, i) => assert.deepEqual(floors.filter((b) => b.place === i).map((b) => b.rack), tool.in, tool.name));
});

test("a product that does without a tool has that floor too, and it is dark", () => {
  racks.forEach(({ floors: own }, i) => {
    // Its base and its posts are the others that are of no tool.
    const dark = blocks.filter((b) => b.rack === i && b.part === 1 && b.high > 0.6 && b.high < 2);
    assert.equal(dark.length, TOOLS.length - own.length);
    const at = new Set(floors.filter((b) => b.rack === i).map((b) => b.y));
    assert.ok(dark.every((b) => !at.has(b.y) && b.place === -1));
  });
});

test("a tool has the same floor in all of them, and what more are built with is lower", () => {
  const height = TOOLS.map((_, i) => new Set(floors.filter((b) => b.place === i).map((b) => b.y.toFixed(3))));
  height.forEach((ys) => assert.equal(ys.size, 1));
  TOOLS.forEach((tool, i) => i > 0 && assert.ok(Number([...height[i]][0]) > Number([...height[i - 1]][0]) && tool.in.length <= TOOLS[i - 1].in.length));
});

test("every tool a product names is in its rack, on the wall or on top", () => {
  PROJECTS.forEach((project, i) => {
    const slabs = blocks.filter((b) => b.rack === i && b.part === 0);
    assert.equal(slabs.length, project.stack.length, project.slug);
    const roof = piece.tops[i][1];
    assert.ok(slabs.every((b) => b.y + b.high <= roof), "nothing sticks out of its roof");
  });
});

test("they go up floor by floor, all at the same speed", () => {
  for (const a of floors) for (const b of floors) assert.ok(a.y <= b.y || a.order > b.order);
});

test("the page writes them down so that the engine reads the same", () => {
  assert.deepEqual(racksFrom(writtenDown(racks)), racks);
  assert.deepEqual(racksFrom(""), []);
});
