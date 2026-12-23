import assert from "node:assert/strict";
import { test } from "node:test";

import { squares } from "./squares";

/** Every square the outline covers, as its number. */
function covered(d: string, rows: number): number[] {
  return [...d.matchAll(/M(\d+) (\d+)h(\d+)v(\d+)h-\d+z/g)].flatMap(([, x, y, w, h]) =>
    Array.from({ length: Number(w) * Number(h) }, (_, i) => (Number(x) + (i % Number(w))) * rows + Number(y) + Math.floor(i / Number(w))),
  );
}

test("the outlines cover each square once, in order, whatever the counts", () => {
  for (const rows of [1, 7, 19]) {
    let from = 0;
    for (const count of [495, 5, 46, 382, 269, 1]) {
      const got = covered(squares(from, count, rows), rows).sort((a, b) => a - b);
      assert.deepEqual(got, Array.from({ length: count }, (_, i) => from + i), `${count} from ${from}, ${rows} rows`);
      from += count;
    }
  }
});
