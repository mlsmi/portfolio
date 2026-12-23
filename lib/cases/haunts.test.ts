import assert from "node:assert/strict";
import { test } from "node:test";

import { ENEMIES, MAP } from ".";
import { HAUNTS } from "./haunts";

test("every kind of enemy has a district it is found in, and all 108 are counted", () => {
  assert.equal(HAUNTS.length, ENEMIES.length);
  assert.equal(MAP.names.length, MAP.regions.length);
  assert.equal(HAUNTS.reduce((n, haunt) => n + haunt.all, 0), 108);
  for (const { name, here, all, at } of HAUNTS) {
    assert.ok(here > 0 && here <= all);
    const [x0, y0, x1, y1] = MAP.regions[(MAP.names as readonly string[]).indexOf(name)];
    assert.ok(at[0] >= x0 && at[0] <= x1 && at[1] >= y0 && at[1] <= y1, name);
  }
});

test("the bosses are where the page says they are", () => {
  assert.deepEqual({ ...HAUNTS[ENEMIES.length - 1], at: null }, { name: "Alcatraz", here: 2, all: 3, at: null });
});
