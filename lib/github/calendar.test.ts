import assert from "node:assert/strict";
import { test } from "node:test";

import { CELL, GAP, PITCH, calendarCells, calendarHalves, levelPath, longDate, monthYear, packDays, silhouettePath, tipText, unpackDays, weekCount, weekLevels } from "./calendar";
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
  assert.equal(monthYear("2026-04"), "April 2026");
});

test("silhouette has one bar per week, scaled to the busiest day", () => {
  const path = silhouettePath(calendarCells([day("2026-10-17", 50), day("2026-10-18", 100), day("2026-10-19", 3)]));
  assert.equal(path, "M0 100v-50.0h.8v50.0zM1 100v-100.0h.8v100.0z");
});

test("the two halves carry every week once and read as one calendar end to end", () => {
  for (const weeks of [52, 53, 54]) {
    const [a, b] = calendarHalves(weeks);
    assert.equal(a.weeks + b.weeks, weeks);
    assert.equal(b.first, a.weeks);
    // The last square of the first half to the first of the second: one gap.
    const last = a.gutter + (a.weeks - 1) * PITCH + CELL;
    assert.equal(a.width - last + b.gutter, GAP);
  }
});

test("every day is drawn once, in its own half", () => {
  const days = Array.from({ length: 368 }, (_, i) => ({
    ...day(new Date(Date.UTC(2025, 11, 21 + i)).toISOString().slice(0, 10), i),
    level: (i % 5) as ContributionDay["level"],
  }));
  const cells = calendarCells(days);
  const drawn = calendarHalves(weekCount(cells)).flatMap((half) => [0, 1, 2, 3, 4].map((level) => (levelPath(cells, half, level).match(/M/g) ?? []).length));
  assert.equal(drawn.reduce((n, d) => n + d, 0), 368);
});

test("packed days unpack to what they were", () => {
  const days: ContributionDay[] = [
    { date: "2025-12-31", count: 12, level: 1 },
    { date: "2026-01-01", count: 0, level: 0 },
    { date: "2026-01-02", count: 396, level: 4 },
  ];
  assert.deepEqual(unpackDays(packDays(days)), days);
  assert.deepEqual(unpackDays(packDays([])), []);
});

test("a product's weeks stand in the calendar's columns, from its first commit on", () => {
  // 28 days from a Sunday: weeks 0 to 3.
  const cells = calendarCells(Array.from({ length: 28 }, (_, i) => day(new Date(Date.UTC(2026, 1, 1 + i)).toISOString().slice(0, 10), 1)));
  const [first, second] = weekLevels(cells, [
    { from: "2026-02-10", counts: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 40] },
    { from: "2026-01-30", counts: [9, 9, 2, 3] },
  ]);
  assert.deepEqual([...first.keys()], [1, 2, 3]);
  assert.equal(first.get(2), 0);
  assert.equal(first.get(1), 1);
  assert.equal(first.get(3), 4);
  // Days before the calendar begins are left out.
  assert.deepEqual([...second.keys()], [0]);
});
