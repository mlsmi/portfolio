import assert from "node:assert/strict";
import { test } from "node:test";

import { COUNTRIES, WORLD } from "../cases";
import { type Vec3, shot, toPose } from "./camera";
import { cells, cellsOn, globePiece, meets, onSphere, towards, untold } from "./globe";
import { STRIDE } from "./pieces";

const RADIUS = 4;
const lit = COUNTRIES.map((country) => !!country.source);
const globe = globePiece(WORLD, lit, RADIUS);
const land = cells(WORLD);
const place = (name: string) => COUNTRIES.findIndex((country) => country.name === name);
const near = (a: number[], b: number[], by = 1e-9) => a.every((v, i) => Math.abs(v - b[i]) < by);

test("every country of the list is on the globe, and nobody is on it twice", () => {
  const seen = new Set(land.map((cell) => cell.country));
  COUNTRIES.forEach(({ name }, i) => assert.ok(seen.has(i), `${name} is missing`));
  assert.ok(land.every(({ country }) => country >= -1 && country < COUNTRIES.length));
  assert.equal(new Set(land.map(({ lat, lon }) => `${lat} ${lon.toFixed(3)}`)).size, land.length);
  WORLD.rows.forEach((row, r) => {
    const used = row.reduce((n, v, i) => n + (i % 3 < 2 ? v : 0), 0);
    assert.ok(used <= cellsOn(WORLD.top - r * WORLD.step, WORLD.step), `row ${r} is too long`);
  });
});

test("the countries are where they belong", () => {
  const at = (lat: number, lon: number) => globe.countryAt(onSphere(lat, lon));
  assert.equal(at(59, 25.5), place("Estonia"));
  assert.equal(at(-25, 134), place("Australia"));
  assert.equal(at(40, -100), place("United States"));
  assert.equal(at(-10, -52), place("Brazil"));
  assert.equal(at(45, 34), place("Ukraine"));
  assert.equal(at(0, -30), -1, "the Atlantic is nobody's");
  assert.equal(at(-85, 0), -1);
});

test("what quotes a source stands higher than what does not", () => {
  const { data, count } = globe;
  const [up, low] = [new Set<number>(), new Set<number>()];
  for (let i = 0; i < count; i++) {
    const [x, y, z, , , tall] = data.subarray(i * STRIDE);
    const [whose, part] = [data[i * STRIDE + 13], data[i * STRIDE + 14]];
    assert.ok(Math.abs(Math.hypot(x, y, z) - RADIUS) < 0.1, "all of it stands on the sphere");
    if (part === 0) continue;
    (tall > 0.1 ? up : low).add(whose);
  }
  assert.equal(up.size, lit.filter(Boolean).length);
  COUNTRIES.forEach((country, i) => assert.equal(up.has(i), !!country.source, country.name));
  assert.ok([...low].every((i) => i < 0 || !lit[i]));
});

test("a block's foot points at the middle of the globe", () => {
  // The same turns as in SOLID_VS: the lean in its own plane, then the turn.
  const { data, count } = globe;
  for (let i = 0; i < count; i += 97) {
    const block = data.subarray(i * STRIDE);
    const [turn, lean] = [block[3], block[7]];
    const [x, y] = [-Math.sin(lean), Math.cos(lean)];
    const up = [Math.cos(turn) * x, y, -Math.sin(turn) * x];
    const long = Math.hypot(block[0], block[1], block[2]);
    assert.ok(near(up, [block[0] / long, block[1] / long, block[2] / long], 1e-5));
  }
});

test("turning it and turning it back ends where it began", () => {
  const stance = { spun: 0.37, leans: 0.3 };
  const from: Vec3 = onSphere(12, 77);
  assert.ok(near(untold(towards(from, stance), stance), from, 1e-9));
  // A quarter of a turn takes Greenwich to the right, as the earth turns.
  assert.ok(near(towards(onSphere(0, 0), { spun: 0.25, leans: 0 }), [1, 0, 0], 1e-9));
  // And leaning brings the north pole to the front.
  assert.ok(towards([0, 1, 0], { spun: 0, leans: 0.3 })[2] > 0.29);
});

test("a country's middle is on it, or close by", () => {
  for (const name of ["Estonia", "Brazil", "India", "Kenya", "Germany"]) {
    assert.equal(globe.countryAt(globe.middles[place(name)]), place(name), name);
  }
});

test("the pointer meets the globe where it is seen", () => {
  const pose = toPose(shot([10, 5, 0], { yaw: 20, pitch: 0, fov: 40, distance: 30 }));
  const view = { width: 1000, height: 800 };
  const middle = meets(pose, { x: 500, y: 400 }, view, [10, 5, 0], RADIUS)!;
  // Straight at the camera, which stands to the left of it.
  assert.ok(near(middle, [-Math.sin((20 * Math.PI) / 180), 0, Math.cos((20 * Math.PI) / 180)], 1e-6));
  assert.ok(meets(pose, { x: 500, y: 330 }, view, [10, 5, 0], RADIUS)![1] > 0.3, "higher up on it");
  assert.equal(meets(pose, { x: 40, y: 40 }, view, [10, 5, 0], RADIUS), null);
  // One behind the camera is not seen.
  assert.equal(meets(pose, { x: 500, y: 400 }, view, [10, 5, 200], RADIUS), null);
});
