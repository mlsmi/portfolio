import assert from "node:assert/strict";
import { test } from "node:test";

import { calendarCells, longDate, silhouettePath, tipText, weekCount } from "./calendar";
import type { ContributionDay } from "./types";

const day = (date: string, count: number): ContributionDay => ({ date, count, level: 0 });

test("cells start on the first day's weekday and wrap on Sunday", () => {
  // 2026-10-16 is a Friday.
  const cells = calendarCells([day("2026-10-16", 1), day("2026-10-17", 2), day("2026-10-18", 3)]);
  assert.deepEqual(cells.map((c) => [c.week, c.row]), [[0, 5], [0, 6], [1, 0]]);
  assert.equal(weekCount(cells), 2);
  assert.equal(weekCount([]), 0);
});

test("tooltips use GitHub's wording", () => {
  assert.equal(tipText(day("2026-10-18", 396)), "396 contributions on October 18th.");
  assert.equal(tipText(day("2026-03-01", 1)), "1 contribution on March 1st.");
  assert.equal(tipText(day("2026-05-22", 0)), "No contributions on May 22nd.");
  assert.equal(longDate("2026-10-18"), "October 18");
});

test("silhouette has one bar per week, scaled to the busiest day", () => {
  const path = silhouettePath(calendarCells([day("2026-10-17", 50), day("2026-10-18", 100), day("2026-10-19", 3)]));
  assert.equal(path, "M0 100v-50.0h.8v50.0zM1 100v-100.0h.8v100.0z");
});
