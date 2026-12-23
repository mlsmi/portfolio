import assert from "node:assert/strict";
import { test } from "node:test";

import { roam } from "./roving";

test("arrow keys go through a list, and stay at its ends", () => {
  assert.equal(roam(5, 2, "ArrowDown"), 3);
  assert.equal(roam(5, 2, "ArrowLeft"), 1);
  assert.equal(roam(5, 4, "ArrowRight"), 4);
  assert.equal(roam(5, 0, "ArrowUp"), 0);
  assert.equal(roam(5, 3, "Home"), 0);
  assert.equal(roam(5, 1, "End"), 4);
});

test("other keys do nothing", () => {
  assert.equal(roam(5, 3, "Enter"), 3);
  assert.equal(roam(5, 3, "Tab"), 3);
});
