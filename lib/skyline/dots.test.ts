import assert from "node:assert/strict";
import { test } from "node:test";

import { TOWNS } from "../cases";
import { boardFor, dots, ending, signOf, widthOf } from "./dots";

const signs = TOWNS.map(signOf);
const board = boardFor(signs);
const picture = (i: number) => {
  const all = dots(signs[i], board);
  return Array.from({ length: board.rows }, (_, y) => Array.from(all.subarray(y * board.columns, (y + 1) * board.columns)));
};

test("the board has every letter its towns need, and room for the longest", () => {
  for (const sign of signs) for (const { parts } of sign) assert.ok(widthOf(parts) > 0);
  signs.forEach((_, i) => {
    const rows = picture(i);
    // Nothing touches the frame.
    assert.ok(rows.every((row) => row.slice(0, 3).every((v) => v === 0) && row.slice(-3).every((v) => v === 0)));
    assert.ok(rows.slice(0, 2).every((row) => row.every((v) => v === 0)) && rows.slice(-3).every((row) => row.every((v) => v === 0)));
  });
});

test("a line says what is stored for the town, and lights what the language adds", () => {
  const [en, et, ru, fi] = signs[0].map(({ parts }) => parts.map(({ text, own }) => (own ? `[${text}]` : text)).join(""));
  assert.deepEqual([en, et, ru, fi], ["[in ]Tallinn", "Tallinn[as]", "[в ]Таллинн[е]", "Tallinna[ssa]"]);
  TOWNS.forEach((town, i) => {
    const said = signs[i].map(({ parts }) => parts.map(({ text }) => text).join(""));
    assert.deepEqual(said, [`in ${town.name}`, town.et, town.ru, town.fi]);
  });
  assert.deepEqual(ending("Tartto", "Tartossa"), ["Tart", "ossa"]);
});

test("the dots of two towns differ, and both kinds of light are used", () => {
  const [a, b] = [picture(0).flat(), picture(1).flat()];
  assert.ok(a.filter((v, i) => v !== b[i]).length > 100);
  assert.ok(a.includes(1) && a.includes(2));
});

test("a letter the board does not have is an error, not a gap", () => {
  assert.throws(() => widthOf([{ text: "Q" }]), /no letter Q/);
});
