import assert from "node:assert/strict";
import { test } from "node:test";

import { FAR, dolly } from "./dolly";

const VIEW = { height: 900, dt: 1 / 60, calm: false };
/** Three sections that hold, with a flight before the second and the third. */
const scenes = [
  { enter: 0, leave: 900 },
  { enter: 1800, leave: 2700 },
  { enter: 4500, leave: 5400 },
];
const route = { scenes, steps: [] };
const frames = (n: number, frame: () => void) => Array.from({ length: n }, frame);

test("it follows the scroll, and gets there", () => {
  const camera = dolly(0);
  camera.move(route, 300, 300, VIEW);
  assert.ok(camera.at > 0 && camera.at < 100, `eased, not at once: ${camera.at}`);
  frames(90, () => camera.move(route, 300, 300, VIEW));
  assert.equal(camera.at, 300);
});

test("over a long jump it cuts to shortly before, and lands", () => {
  const camera = dolly(0);
  const goal = 5000;
  assert.ok(goal > VIEW.height * FAR);
  camera.move(route, goal, goal, VIEW);
  assert.ok(camera.at > 2700 && camera.at < 4500, `on the way in to it: ${camera.at}`);
  const [cut] = [camera.at];
  camera.move(route, goal, goal, VIEW);
  assert.ok(camera.at > cut && camera.at < goal, "no second cut");
  frames(200, () => camera.move(route, goal, goal, VIEW));
  assert.equal(camera.at, goal);
});

test("without motion it is there at once, wherever that is", () => {
  const camera = dolly(0);
  camera.move(route, 5000, 5000, { ...VIEW, calm: true });
  assert.equal(camera.at, 5000);
});

test("a step from one product to the next it takes by itself, and faster when it is far behind", () => {
  const steps = [{ from: 1000, until: 4000, turns: [], leave: 4000 }];
  const near = dolly(1500);
  const far = dolly(1500);
  frames(12, () => {
    near.move({ scenes, steps }, 2300, 2300, VIEW);
    far.move({ scenes, steps }, 1500 + 900 * FAR, 2300, VIEW);
  });
  const share = (at: number, goal: number) => (at - 1500) / (goal - 1500);
  assert.ok(share(near.at, 2300) < 0.25, "it sets off gently");
  assert.ok(share(far.at, 1500 + 900 * FAR) > share(near.at, 2300));
  frames(240, () => near.move({ scenes, steps }, 2300, 2300, VIEW));
  assert.equal(near.at, 2300);
});

test("scrolling winds the clocks, a jump and a page at rest do not", () => {
  const camera = dolly(0);
  assert.equal(camera.move(route, 0, 0, VIEW), 0);
  assert.ok(camera.move(route, 200, 200, VIEW) > 0);
  assert.equal(camera.move(route, 5000, 5000, VIEW), 0);
  assert.ok(camera.move(route, 4700, 4700, VIEW) < 0, "and back");
});
