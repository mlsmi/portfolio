import assert from "node:assert/strict";
import { test } from "node:test";

import { PROJECTS } from "./projects";
import { TOOLS } from "./stack";

test("every tool on the wall is behind more than one product, the most used first", () => {
  for (const tool of TOOLS) assert.ok(tool.in.length > 1, tool.name);
  const counts = TOOLS.map((t) => t.in.length);
  assert.deepEqual(
    counts,
    [...counts].sort((a, b) => b - a),
  );
  assert.equal(counts[0], PROJECTS.length);
});

test("nothing that five products share is missing from the wall", () => {
  const names = new Set(PROJECTS.flatMap((p) => p.stack));
  for (const name of names) {
    if (PROJECTS.filter((p) => p.stack.includes(name)).length >= 5) assert.ok(TOOLS.some((t) => t.name === name), name);
  }
});
