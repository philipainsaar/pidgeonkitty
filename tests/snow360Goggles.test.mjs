import test from "node:test";
import assert from "node:assert/strict";
import { GOGGLES, cleanGoggles, gogglesFit, isGoggles, overEyes, placeGoggles } from "../components/snow360Goggles.js";
import { findWardrobeItem, isWardrobeItemAvailable, resolveWardrobe, WARDROBE_CHARACTERS } from "../components/snow360WardrobeCatalog.js";
import { EMPTY_SNOW360_OUTFIT, readSnow360Outfit, writeSnow360Outfit } from "../components/snow360Wardrobe.js";

const memory = () => {
  const values = new Map();
  return { getItem: (k) => values.get(k) ?? null, setItem: (k, v) => values.set(k, v) };
};
const wear = (items) => resolveWardrobe({ ...EMPTY_SNOW360_OUTFIT, ...items }, "alien-cat");

/** Simple goggles as they were made: a frame that leans back on the forehead, and a strap that slopes down to the back. */
function goggles() {
  const position = [];
  const add = (degrees, y, r) => { const a = degrees * Math.PI / 180; position.push(0.0 + r * Math.sin(a), y, 0.0662 + r * Math.cos(a)); };
  for (let side = -50; side <= 50; side += 10) for (let k = 0; k <= 4; k++) add(side, 1.12 + 0.06 * k, 0.4 - 0.035 * k);
  for (let side = 60; side <= 300; side += 10) for (let k = 0; k <= 2; k++) add(side, 1.16 - 0.11 * (1 - Math.abs(180 - side) / 120) + 0.04 * k, 0.43);
  return new Float32Array(position);
}
/** A round hat or hood of this radius, from this height up. */
function ball(radius, from) {
  const position = [], index = [];
  for (let up = 0; up <= 24; up++) for (let k = 0; k < 48; k++) {
    const b = (up / 24 - 0.5) * Math.PI, a = (k / 48) * 2 * Math.PI, y = 0.9926 + radius * Math.sin(b);
    position.push(radius * Math.cos(b) * Math.sin(a), Math.max(from, y), 0.0662 + radius * Math.cos(b) * Math.cos(a));
    if (up < 24) index.push(up * 48 + k, up * 48 + (k + 1) % 48, (up + 1) * 48 + k);
  }
  return [{ position: new Float32Array(position), index }];
}
const rows = (p) => Array.from({ length: p.length / 3 }, (_, i) => [p[3 * i], p[3 * i + 1], p[3 * i + 2]]);
const FRAME = 11 * 5; // the first points are the frame
const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

test("every pair of goggles is an accessory all friends can wear", () => {
  for (const id of GOGGLES) {
    const item = findWardrobeItem("accessory", id);
    assert.ok(item?.ready, id);
    for (const { id: friend } of WARDROBE_CHARACTERS) assert.ok(isWardrobeItemAvailable(item, friend), `${id} ${friend}`);
  }
  assert.equal(isGoggles("durian-sunglasses"), false);
});

test("where the goggles are worn is saved with the outfit", () => {
  const storage = memory();
  assert.equal(readSnow360Outfit(storage).goggles, null);
  writeSnow360Outfit(storage, { accessory: "rainbow-goggles", goggles: "eyes" });
  assert.equal(readSnow360Outfit(storage).goggles, "eyes");
  writeSnow360Outfit(storage, { hat: "rainbow-hood" });
  assert.equal(readSnow360Outfit(storage).goggles, "eyes", "another change keeps it");
  writeSnow360Outfit(storage, { goggles: null });
  assert.equal(readSnow360Outfit(storage).goggles, null);
  for (const odd of ["nose", 1, {}, undefined]) assert.equal(cleanGoggles(odd), null);
  assert.equal(overEyes({ accessory: "durian-sunglasses", goggles: "eyes" }), false);
});

test("the goggles know what is on the head", () => {
  assert.equal(wear({ hat: "bubblegum-cap" }).goggles, null);
  assert.deepEqual(wear({ accessory: "rainbow-goggles" }).goggles, { eyes: false, round: false, bare: true });
  assert.deepEqual(wear({ accessory: "rainbow-goggles", hat: "rainbow-hood" }).goggles, { eyes: false, round: false, bare: false }, "made for the hoods");
  assert.equal(wear({ accessory: "rainbow-goggles", hat: "rainbow-hood" }).morphs.NoHood_Fit, 0);
  assert.deepEqual(wear({ accessory: "rainbow-goggles", hat: "rainbow-hood", goggles: "eyes" }).goggles, { eyes: true, round: true, bare: false });
  assert.deepEqual(wear({ accessory: "rainbow-goggles", top: "strawberry-hoodie", goggles: "eyes" }).goggles, { eyes: true, round: true, bare: false });
  assert.deepEqual(wear({ accessory: "rainbow-goggles", hat: "bubblegum-cap" }).goggles, { eyes: false, round: true, bare: true });
  assert.deepEqual(wear({ accessory: "bubblegum-goggles", hat: "bubblegum-cap" }).goggles, { eyes: false, round: false, bare: false }, "made for the cap");
  assert.deepEqual(wear({ accessory: "bubblegum-goggles", hat: "bubblegum-cap", goggles: "eyes" }).goggles, { eyes: true, round: false, bare: false }, "under the cap's edge");
  assert.equal(wear({ accessory: "bubblegum-goggles", goggles: "eyes" }).morphs.OverEyes_Fit, 1);
  assert.equal(wear({ accessory: "bubblegum-goggles" }).morphs.OverEyes_Fit, 0);
  assert.deepEqual(wear({ accessory: "bubblegum-goggles", hat: "star-beanie" }).goggles, { eyes: false, round: true, bare: false });
  assert.deepEqual(wear({ accessory: "bubblegum-goggles", hat: "puffbeard-hat" }).goggles, { eyes: false, round: false, bare: true }, "under the big hat");
  assert.equal(gogglesFit({ accessory: "star-bow" }, null, false), null);
});

test("the Sugar Punk goggles sit on the hair or over the eyes, and hair spikes do not push them away", () => {
  assert.deepEqual(wear({ accessory: "sugar-punk-goggles" }).goggles, { eyes: false, round: false, bare: true });
  assert.deepEqual(wear({ accessory: "sugar-punk-goggles", hat: "bubblegum-cap" }).goggles, { eyes: false, round: false, bare: false }, "made for caps as well");
  assert.equal(wear({ accessory: "sugar-punk-goggles", hat: "sugar-punk-hair", goggles: "eyes" }).morphs.OverEyes_Fit, 1);
});

test("over the eyes the frame comes down in one stiff piece and stands upright", () => {
  const position = goggles(), was = rows(position), [{ position: now }] = placeGoggles([{ position }], [], { id: "rainbow-goggles", eyes: true, round: false }), is = rows(now);
  for (let i = 5; i < FRAME; i += 7) assert.ok(Math.abs(far(was[0], was[i]) - far(is[0], is[i])) < 1e-4, `point ${i}`);
  const middle = is.slice(25, 30); // the five points straight in front, from low to high
  assert.ok(Math.abs(middle.reduce((s, p) => s + p[1], 0) / 5 - 1.006) < 0.03, "at the height of the eyes");
  assert.ok(Math.abs(middle[0][2] - middle[4][2]) < 0.03, "upright");
  const back = is.filter((p) => p[2] < -0.2);
  assert.ok(back.length && back.every((p) => p[1] > 0.93 && p[1] < 1.12), "the strap is level");
});

test("goggles over the eyes and over a hood lie outside the hood", () => {
  const [{ position }] = placeGoggles([{ position: goggles() }], ball(0.52, 0), { id: "rainbow-goggles", eyes: true, round: true });
  for (const p of rows(position).slice(FRAME)) if (p[2] < 0.0662) assert.ok(far(p, [0, 0.9926, 0.0662]) > 0.52, p.join());
});

test("on a hat they are moved out to lie on it, and in a wide helmet they stay as they are", () => {
  const position = goggles(), way = { id: "rainbow-goggles", eyes: false, round: true };
  const [{ position: on }] = placeGoggles([{ position }], ball(0.46, 0.9926), way);
  const front = (p) => rows(p).slice(25, 30).map((q) => far(q, [0, 0.9926, 0.0662]));
  assert.ok(Math.min(...front(on)) > Math.min(...front(position)) + 0.02);
  const [{ position: inHelmet }] = placeGoggles([{ position }], ball(0.75, 0), way);
  assert.deepEqual(inHelmet, position);
});

test("directions turn along and stay one long", () => {
  const position = goggles(), normal = new Float32Array(position.length);
  for (let i = 0; i < normal.length; i += 3) normal[i + 2] = 1;
  const [placed] = placeGoggles([{ position, normal }], [], { id: "panda-goggles", eyes: true, round: false });
  for (const n of rows(placed.normal)) assert.ok(Math.abs(Math.hypot(...n) - 1) < 1e-5);
});
