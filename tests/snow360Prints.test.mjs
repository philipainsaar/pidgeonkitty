import test from "node:test";
import assert from "node:assert/strict";
import { FILLS, FOOT, HALF, PAW, SEAT, SIZE, STAYS, createFurrow, createPrints, outlineOf, oval, pictureOf, printHeights } from "../components/snow360Prints.js";

const near = (a, b, by, what) => assert.ok(Math.abs(a - b) <= by, `${what ?? ""} ${a} is not ${b}`);
const at = (heights, half, x, z) => heights[Math.round(((z / half + 1) / 2) * SIZE - 0.5) * SIZE + Math.round(((x / half + 1) / 2) * SIZE - 0.5)];

test("the outline of a sole is found from places on it, holes and gaps do not matter", () => {
  const points = [];
  for (let i = 0; i < 400; i++) { const t = (i / 400) * 2 * Math.PI; if (i % 60 > 12) points.push([0.3 + 0.12 * Math.sin(t), -0.1 + 0.2 * Math.cos(t)]); } // a ring with gaps
  const { x, z, half, reach } = outlineOf(points);
  near(x, 0.3, 0.004); near(z, -0.1, 0.004); near(half[0], 0.12, 0.004); near(half[1], 0.2, 0.004);
  near(reach[0], 0.2, 0.012, "forward"); near(reach[12], 0.12, 0.012, "to the side");
  assert.ok(Math.min(...reach) > 0.11, "no notch");
});

test("a print is pressed in under the sole, has a low rim, and leaves the snow around it alone", () => {
  for (const pads of ["paw", "bear", "koala", "kangaroo", "penguin", null]) {
    const half = HALF[FOOT], heights = printHeights({ outline: oval(0.12, 0.15), half, deep: 0.036, pads, sole: !pads });
    assert.ok(heights.every(Number.isFinite), `${pads}`);
    const inside = [], outside = [];
    for (let j = 0; j < SIZE; j++) for (let i = 0; i < SIZE; i++) {
      const x = ((i + 0.5) / SIZE * 2 - 1) * half, z = ((j + 0.5) / SIZE * 2 - 1) * half, far = Math.hypot(x / 0.12, z / 0.15);
      if (far < 0.8) inside.push(heights[j * SIZE + i]); if (Math.hypot(x, z) > 0.27) outside.push(heights[j * SIZE + i]);
    }
    assert.ok(Math.max(...inside) < -0.012, `${pads}: nothing sticks out inside`); assert.ok(Math.min(...inside) > -0.06);
    assert.ok(outside.every((h) => h === 0), `${pads}: level outside`);
    assert.ok(Math.max(...heights) > 0.004 && Math.max(...heights) < 0.03, `${pads}: a low rim`);
  }
});

test("paws press deeper with their pads than between them", () => {
  const half = HALF[FOOT], heights = printHeights({ outline: oval(0.12, 0.15), half, deep: 0.036, pads: "paw" });
  const pad = at(heights, half, 0, -0.24 * 0.15), toe = at(heights, half, 0.24 * 0.12, 0.58 * 0.15), between = at(heights, half, 0, 0.27 * 0.15);
  assert.ok(pad < between - 0.01 && toe < between - 0.01, `${pad} ${toe} ${between}`);
});

test("the picture for the graphics card keeps height and slope", () => {
  const heights = new Float32Array(SIZE * SIZE).map((_, i) => ((i % SIZE) / SIZE - 0.5) * 0.02), { data, wide, high } = pictureOf([{ heights, half: 0.3 }, { heights, half: 0.3 }]);
  assert.equal(wide, 2 * SIZE); assert.equal(high, SIZE);
  const o = (100 * wide + SIZE + 96) * 4;
  near((data[o] / 255 - 0.5) * 2 * 2, 0.02 / 0.6, 0.02, "rises across"); near(data[o + 1] / 255, 0.5, 0.01, "not along"); near(data[o + 2] / 255 * 0.09 - 0.06, 0, 0.002, "height");
});

test("prints stay a while, then fade until they are gone; a newer one is pressed over the older", () => {
  const prints = createPrints(4), { press, update, alive } = prints.userData, look = prints.geometry.getAttribute("look"), kind = prints.geometry.getAttribute("kind");
  const spot = { x: 1, y: 0, z: 2, turn: Math.PI / 2 };
  press({ ...spot, kind: FOOT }); update(0.1);
  assert.equal(look.getW(0), 1); near(look.getX(0), HALF[FOOT], 1e-6); assert.ok(kind.getY(0) > 9, "nothing over it yet");
  press({ ...spot, x: 1.2, kind: FOOT, mirrored: true }); update(0.1);
  near(kind.getY(0), 0, 1e-6); near(kind.getZ(0), 0.2, 1e-6, "0.2 m ahead of the first"); assert.ok(look.getX(1) < 0, "mirrored");
  press({ ...spot, kind: PAW }); update(0); near(kind.getZ(1), 99, 1e-3, "a hand does not wipe out a foot");
  update(STAYS - 0.5); assert.ok(look.getW(0) > 0.99, "as fresh");
  let last = look.getW(0);
  for (let t = 0; t < FILLS; t += 0.5) { update(0.5); assert.ok(look.getW(0) <= last + 1e-6); last = look.getW(0); }
  update(1); assert.equal(look.getW(0), 0); assert.ok(alive.every((one) => !one), "all gone");
  assert.equal(SEAT, 2); prints.userData.dispose();
});

test("the furrow follows the snowball and does not jump", () => {
  const furrow = createFurrow({ count: 40, every: 0.1 }), look = furrow.geometry.getAttribute("look"), place = furrow.geometry.getAttribute("position"), { follow, update } = furrow.userData;
  const shown = () => Array.from({ length: 80 }, (_, i) => i).filter((i) => look.getY(i) > 0);
  follow(0, 0, () => 0); update(0.1); for (let i = 1; i <= 8; i++) { follow(0, i * 0.11, () => 0.5); update(0.1); }
  assert.equal(shown().length, 16); for (const i of shown()) { near(Math.abs(place.getX(i)), 0.3, 1e-6); near(place.getY(i), 0.507, 1e-6); }
  follow(20, 0, () => 0); assert.equal(shown().length, 16, "carried somewhere else: no line across the meadow");
  furrow.userData.dispose();
});
