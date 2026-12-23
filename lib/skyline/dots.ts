import type { Vec3 } from "./camera";
import { type Block, ICE, type Piece, build } from "./pieces";

/**
 * Ilusalong24's sign: a board of dots that turn over, like the one that
 * says where a bus goes. It says "in this town" in four languages, one town
 * after the other. Pure and unit tested; DOTS_FS in
 * components/skyline/shaders.ts draws the board.
 */

/** Seven rows of five, and for a letter with dots over it two more above. */
const GLYPHS: Record<string, string> = {
  A: ".###. #...# #...# ##### #...# #...# #...#",
  B: "####. #...# #...# ####. #...# #...# ####.",
  E: "##### #.... #.... ####. #.... #.... #####",
  F: "##### #.... #.... ####. #.... #.... #....",
  H: "#...# #...# #...# ##### #...# #...# #...#",
  I: "### .#. .#. .#. .#. .#. ###",
  L: "#.... #.... #.... #.... #.... #.... #####",
  N: "#...# ##..# ##..# #.#.# #..## #..## #...#",
  O: ".###. #...# #...# #...# #...# #...# .###.",
  P: "####. #...# #...# ####. #.... #.... #....",
  R: "####. #...# #...# ####. #.#.. #..#. #...#",
  S: ".#### #.... #.... .###. ....# ....# ####.",
  T: "##### ..#.. ..#.. ..#.. ..#.. ..#.. ..#..",
  U: "#...# #...# #...# #...# #...# #...# .###.",
  V: "#...# #...# #...# #...# .#.#. .#.#. ..#..",
  Ä: ".#.#. ..... .###. #...# #...# ##### #...# #...# #...#",
  И: "#...# #..## #..## #.#.# ##..# ##..# #...#",
  Л: "..### .#..# .#..# .#..# .#..# #...# #...#",
  П: "##### #...# #...# #...# #...# #...# #...#",
  У: "#...# #...# #...# .#### ....# ....# .###.",
  Я: ".#### #...# #...# .#### ..#.# .#..# #...#",
};
/** Letters that look the same in both alphabets. */
const TWINS: Record<string, string> = { А: "A", В: "B", Е: "E", Н: "H", О: "O", Р: "P", Т: "T" };

const TALL = 7;
/** Rows from one line to the next. */
const LINE = 11;
const MARGIN = { x: 3, y: 5, foot: 3 };
/** Where the words start, after the two letters of their language. */
const INDENT = 17;

/** A line of the board: which language, and its words in parts that are lit alike. */
export type Line = { tongue: string; parts: Array<{ text: string; own?: boolean }> };

const glyph = (letter: string): string[] | null => {
  const rows = GLYPHS[TWINS[letter] ?? letter];
  return rows ? rows.split(" ") : null;
};

/** The dots of some words: [column, row, whether they are what the language adds]. Returns where the next would start. */
function set(parts: Line["parts"], left: number, base: number, put: (x: number, y: number, own: boolean) => void): number {
  let x = left;
  for (const { text, own = false } of parts) {
    for (const letter of text.toUpperCase()) {
      if (letter === " ") {
        x += 4;
        continue;
      }
      const rows = glyph(letter);
      if (!rows) throw new Error(`the board has no letter ${letter}`);
      rows.forEach((row, r) => [...row].forEach((dot, c) => dot === "#" && put(x + c, base - rows.length + r, own)));
      x += rows[0].length + 1;
    }
  }
  return x;
}

export const widthOf = (parts: Line["parts"]) => set(parts, 0, 0, () => {}) - 1;

/** A board that all of these fit on. */
export function boardFor(texts: Line[][]): { columns: number; rows: number } {
  const lines = Math.max(...texts.map((text) => text.length));
  const wide = Math.max(...texts.flatMap((text) => text.map((line) => widthOf(line.parts))));
  return { columns: MARGIN.x * 2 + INDENT + wide, rows: MARGIN.y + lines * LINE - (LINE - TALL) + MARGIN.foot };
}

/** 0 dark, 1 lit, 2 lit as what the language adds. The first row is the top one. */
export function dots(text: Line[], { columns, rows }: { columns: number; rows: number }): Uint8Array {
  const out = new Uint8Array(columns * rows);
  text.forEach(({ tongue, parts }, i) => {
    const base = MARGIN.y + i * LINE + TALL;
    const put = (x: number, y: number, own: boolean) => {
      if (x < columns && y >= 0 && y < rows) out[y * columns + x] = own ? 2 : 1;
    };
    set([{ text: tongue }], MARGIN.x, base, put);
    set(parts, MARGIN.x + INDENT, base, put);
  });
  return out;
}

/** The part of `form` that `name` does not share, so what a language adds can be lit. */
export function ending(name: string, form: string): [string, string] {
  let i = 0;
  while (i < form.length && form[i] === name[i]) i++;
  return [form.slice(0, i), form.slice(i)];
}

export type Town = { name: string; et: string; ruName: string; ru: string; fiName: string; fi: string };

/** "In this town", with what each language has to add to its name. */
export function signOf(town: Town): Line[] {
  const et = ending(town.name, town.et);
  const [before, ...rest] = town.ru.split(" ");
  const ru = ending(town.ruName, rest.join(" "));
  const fi = ending(town.fiName, town.fi);
  return [
    { tongue: "EN", parts: [{ text: "in ", own: true }, { text: town.name }] },
    { tongue: "ET", parts: [{ text: et[0] }, { text: et[1], own: true }] },
    { tongue: "RU", parts: [{ text: `${before} `, own: true }, { text: ru[0] }, { text: ru[1], own: true }] },
    { tongue: "FI", parts: [{ text: fi[0] }, { text: fi[1], own: true }] },
  ];
}

/** What the board hangs on: two posts, and a rail over it with a lamp every so often. `high` is its foot over the floor. */
export function boardPiece(width: number, height: number, high: number): Piece {
  const blocks: Block[] = [];
  const top = high + height;
  for (const side of [-1, 1]) {
    const x = side * (width / 2 - 1.1);
    blocks.push({ at: [x, 0, -0.32], size: [0.22, top + 0.42, 0.22], ink: ICE, light: 0.16, solid: 0.5 });
    blocks.push({ at: [x, 0, -0.32], size: [0.8, 0.12, 0.8], ink: ICE, light: 0.2, solid: 0 });
  }
  blocks.push({ at: [0, top + 0.3, -0.1], size: [width + 0.2, 0.1, 0.1], ink: ICE, light: 0.22, solid: 0.4 });
  const lamps = Math.round(width / 2);
  for (let i = 0; i < lamps; i++) {
    blocks.push({ at: [((i + 0.5) / lamps - 0.5) * width, top + 0.24, 0.26], size: [0.34, 0.07, 0.1], ink: ICE, light: 1.2, solid: 1, order: i / lamps });
  }
  const reach = [-1, 1].flatMap((side) => [high, top + 0.4].map((y): Vec3 => [(side * width) / 2, y, 0]));
  return build(blocks, reach, {});
}
