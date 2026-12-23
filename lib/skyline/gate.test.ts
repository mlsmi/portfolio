import assert from "node:assert/strict";
import test from "node:test";

import { CHECKS } from "@/lib/cases";

import { fitShot, project, toPose, viewProjection } from "./camera";
import { SQUARE, castToHeight, field, gateCorners, gateShot, hangGate, over, squareOf } from "./gate";

const view = { width: 1440, height: 900 };

test("a product gets the columns its name needs, and keeps its squares together", () => {
  const { blocks, columns } = field([400, 200, 30], 20, [12, 14, 9]);
  assert.deepEqual(
    blocks.map(({ column, room }) => [column, room]),
    [[0, 20], [22, 14], [38, 9]],
  );
  assert.equal(columns, 47);
});

test("every check gets exactly one square, and no two products share a column", () => {
  const counts = CHECKS.map((c) => c.count);
  for (const rows of [20, 30, 48]) {
    const { blocks, columns } = field(counts, rows);
    let squares = 0;
    const taken = new Map<number, number>();
    for (let column = 0; column < columns; column++) {
      for (let row = 0; row < rows; row++) {
        const owners = blocks.flatMap((b, i) => (column >= b.column && (column - b.column) * rows + row < b.count ? [i] : []));
        if (owners.length === 0) continue;
        assert.equal(owners.length, 1);
        const [owner] = owners;
        squares++;
        assert.equal(taken.get(column) ?? owner, owner);
        taken.set(column, owner);
      }
    }
    assert.equal(
      squares,
      counts.reduce((n, c) => n + c, 0),
    );
  }
});

test("from straight above, the outermost squares touch the box they land in", () => {
  const gate = hangGate(field([400, 200, 30], 20), 60, [3, 15, -2]);
  const box = { left: 56, top: 300, width: 1328, height: 260 };
  const vp = viewProjection(toPose(gateShot(gate, box, view, 24)), view.width / view.height);
  const inset = ((1 - SQUARE) / 2) * gate.pitch;
  const at = gateCorners(gate).map(([x, y, z]) => project(vp, [x + Math.sign(gate.x - x) * inset, y, z], view.width, view.height));
  assert.ok(Math.abs(Math.min(...at.map((p) => p.x)) - box.left) < 0.01);
  assert.ok(Math.abs(Math.max(...at.map((p) => p.x)) - box.left - box.width) < 0.01);
  const middle = (Math.min(...at.map((p) => p.y)) + Math.max(...at.map((p) => p.y))) / 2;
  assert.ok(Math.abs(middle - box.top - box.height / 2) < 0.01);
});

test("a point cast onto the gate is seen through the pixel it was cast from", () => {
  const gate = hangGate(field([400, 200, 30], 20), 60, [0, 15, 0]);
  const pose = toPose(fitShot(gateCorners(gate), { left: 0, top: 300, width: 1440, height: 300 }, view, { yaw: -14, pitch: 24, fov: 34 }));
  for (const px of [
    { x: 80, y: 520 },
    { x: 1200, y: 400 },
  ]) {
    const point = castToHeight(pose, px, view, gate.y);
    assert.ok(Math.abs(point[1] - 15) < 1e-6);
    const back = project(viewProjection(pose, view.width / view.height), point, view.width, view.height);
    assert.ok(Math.hypot(back.x - px.x, back.y - px.y) < 0.01);
  }
});

/** Which of a product's cells a point on the gate lies in: its count from 0, or -1 outside them. */
function cellAt(gate: ReturnType<typeof hangGate>, of: number, [x, , z]: readonly number[]) {
  const { column, count } = gate.blocks[of];
  const at = Math.floor((x - gate.x + (gate.columns * gate.pitch) / 2) / gate.pitch) - column;
  const row = Math.floor((z - gate.z + (gate.rows * gate.pitch) / 2) / gate.pitch);
  const nth = at * gate.rows + row;
  return at < 0 || row < 0 || row >= gate.rows || nth >= count ? -1 : nth;
}

test("a commit that is stopped falls on a square its product has, however far off it was aimed", () => {
  const gate = hangGate(field([410, 200, 33], 20), 60, [3, 15, -2]);
  for (let of = 0; of < 3; of++) {
    for (const x of [-90, -12, 0, 7.3, 26, 90]) {
      for (const z of [-40, -9, -1.2, 4, 40]) {
        const at = squareOf(gate, of, [x, 99, z]);
        assert.ok(cellAt(gate, of, at) >= 0, `${of} from ${x}, ${z}`);
        assert.equal(at[1], gate.y);
      }
    }
  }
  // Aimed at a square of its own it falls on just that one.
  const own = squareOf(gate, 1, over(gate, 1, 0.42, 0.33));
  assert.equal(cellAt(gate, 1, own), cellAt(gate, 1, over(gate, 1, 0.42, 0.33)));
});

test("a place over a product's squares runs from their first column to their last, and from the back to the front", () => {
  const gate = hangGate(field([400, 200], 20), 60, [3, 15, -2]);
  assert.equal(cellAt(gate, 1, over(gate, 1, 0.01, 0.01)), 0);
  assert.equal(cellAt(gate, 1, over(gate, 1, 0.99, 0.99)), 199);
  assert.equal(cellAt(gate, 1, over(gate, 1, 1.01, 0.5)), -1);
});
