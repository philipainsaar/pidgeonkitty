// An open cardigan over thick tops (components/snow360OverLayer.js).
import test from "node:test";
import assert from "node:assert/strict";
import { bvhOf, makeSkin, normalsOf, weld } from "../components/snow360ClothesFit.js";
import { flattened, pressUnder, underPiece } from "../components/snow360OverLayer.js";

const CARDIGAN = "scarf__ribbon-doll-jacket";

/** A tube round the middle: radius, from and to = heights, bone = what it follows. */
function tube(radius, from, to, bone, turns = 48, rows = 24) {
  const position = [], index = [];
  for (let v = 0; v <= rows; v++) for (let u = 0; u < turns; u++) {
    const t = (u / turns) * 2 * Math.PI;
    position.push(radius * Math.sin(t), from + ((to - from) * v) / rows, radius * Math.cos(t));
    if (v < rows) { const [a, b] = [v * turns + u, v * turns + ((u + 1) % turns)]; index.push(a, b, b + turns, a, b + turns, a + turns); }
  }
  return { position: Float32Array.from(position), index, lists: position.slice(0, position.length / 3).map(() => [[bone, 1]]), start: 0 };
}
const layer = (now) => {
  const w = weld(now[0].position, now[0].index);
  return { now, under: { ...w, n: normalsOf(w.p, w.tri) }, solid: bvhOf(w.p, w.tri) };
};
const body = tube(0.1, 0.2, 0.8, "Bone_001");
const skin = makeSkin(body.position, body.index, body.lists);
const cardigan = layer([tube(0.13, 0.45, 0.7, "Bone_005")]);
const worn = (id, radius) => {
  const top = layer([tube(radius, 0.25, 0.75, "Bone_001")]);
  const [now] = pressUnder([id, CARDIGAN], [top, cardigan], skin, (_, to) => layer(to));
  const at = (height) => { // the point nearest to this height: how far out, and what holds it
    const p = now.now[0].position;
    let best = 0;
    for (let i = 0; i < p.length / 3; i++) if (Math.abs(p[3 * i + 1] - height) < Math.abs(p[3 * best + 1] - height)) best = i;
    return { out: Math.hypot(p[3 * best], p[3 * best + 2]), bones: now.now[0].lists[best].map(([bone]) => bone) };
  };
  return { top, now, at };
};

test("a thick hoodie lies flat under the cardigan and puffs out again below it", () => {
  const { at } = worn("top__cloud-hoodie", 0.17);
  assert.ok(at(0.58).out < 0.13 - 0.005, "under the cardigan");
  assert.ok(at(0.58).out > 0.103, "over the fur");
  assert.ok(at(0.435).out < 0.13, "still flat right below the hem");
  assert.ok(Math.abs(at(0.27).out - 0.17) < 1e-6, "as thick as ever further down");
  assert.ok(at(0.58).bones.includes("Bone_005"), "it moves with the cardigan");
  assert.deepEqual(at(0.27).bones, ["Bone_001"]);
});

test("thin tops, trousers and outfits without the cardigan stay as they are", () => {
  const thin = worn("top__base-tee", 0.108);
  assert.equal(thin.now, thin.top);
  const pants = worn("bottom__bubblegum-pants", 0.17);
  assert.equal(pants.now, pants.top);
  const layers = [pants.top];
  assert.equal(pressUnder(["top__cloud-hoodie"], layers, skin, () => assert.fail()), layers);
});

test("layers of the cloth keep their order when they are pressed", () => {
  let last = -1;
  for (let high = 0; high < 0.2; high += 0.002) {
    const now = flattened(high, 0.02);
    assert.ok(now > last && now <= 0.02 && now <= high);
    last = now;
  }
});

test("loose sleeves press only what moves with the arm, and it keeps its own movement", () => {
  const arm = tube(0.1, 0.2, 0.8, "Bone_013");
  const onArm = makeSkin(arm.position, arm.index, arm.lists);
  const sleeves = layer([tube(0.13, 0.45, 0.7, "Bone_012")]);
  const press = (bone) => { const top = layer([tube(0.17, 0.25, 0.75, bone)]); return [top, pressUnder(["top__golden-maiden-top", "scarf__cyberdream-sleeves"], [top, sleeves], onArm, (_, to) => layer(to))[0]]; };
  const [hem, still] = press("Bone_001"); // beside the arm, but it follows the tummy
  assert.equal(still, hem);
  const [wide, flatter] = press("Bone_013");
  assert.notEqual(flatter, wide);
  const { position, lists } = flatter.now[0];
  for (let i = 0; i < position.length; i += 3) if (position[i + 1] > 0.5 && position[i + 1] < 0.65) assert.ok(Math.hypot(position[i], position[i + 2]) < 0.13);
  assert.deepEqual(new Set(lists.flat().map(([bone]) => bone)), new Set(["Bone_013"]));
});

test("gloves show through a clear sleeve: slim ones stay as they are, thick ones are pressed", () => {
  const vinyl = layer([tube(0.13, 0.45, 0.7, "Bone_005")]);
  const jacket = { ...vinyl, solid: { ...vinyl.solid, clear: vinyl.solid }, closed: vinyl.solid };
  const press = (radius) => { const gloves = layer([tube(radius, 0.5, 0.65, "Bone_001")]); return [gloves, pressUnder(["gloves__sugar-punk-gloves", "scarf__sugar-punk-jacket"], [gloves, jacket], skin, (_, to) => layer(to))[0]]; };
  const [slim, still] = press(0.115);
  assert.equal(still, slim);
  const [thick, flatter] = press(0.16);
  assert.notEqual(flatter, thick);
  const { position } = flatter.now[0];
  for (let i = 0; i < position.length; i += 3) assert.ok(Math.hypot(position[i], position[i + 2]) < 0.13);
});

test("the cardigan is the outer one", () => {
  const ids = ["top__biker-jacket", CARDIGAN, "skirt__candy-skirt"];
  assert.equal(underPiece(ids, 0, 1), true);
  assert.equal(underPiece(ids, 1, 0), false);
  assert.equal(underPiece(ids, 2, 1), undefined);
});

test("hard hand pads lie over every sleeve, also over a jacket, and shoulder pads leave them alone", () => {
  const PADS = "gloves__surf-wave-gloves";
  const arm = tube(0.1, 0.2, 0.8, "Bone_013");
  const onArm = makeSkin(arm.position, arm.index, arm.lists);
  const pads = layer([tube(0.13, 0.45, 0.6, "Bone_012")]);
  for (const id of ["top__panda-jacket", "suit__cherry-chalet-suit", "scarf__sugar-punk-jacket"]) {
    assert.equal(underPiece([id, PADS], 0, 1), true, id);
    assert.equal(underPiece([id, PADS], 1, 0), false, id);
    const sleeve = layer([tube(0.17, 0.25, 0.75, "Bone_013")]);
    const [now, same] = pressUnder([id, PADS], [sleeve, pads], onArm, (_, to) => layer(to));
    assert.equal(same, pads, "the pads keep their shape");
    const { position } = now.now[0];
    for (let i = 0; i < position.length; i += 3) {
      const out = Math.hypot(position[i], position[i + 2]);
      if (position[i + 1] > 0.47 && position[i + 1] < 0.58) assert.ok(out < 0.13, `${id} pokes through`);
      if (position[i + 1] > 0.67) assert.ok(Math.abs(out - 0.17) < 1e-6, `${id} is as thick as ever above them`);
    }
  }
  assert.equal(underPiece([PADS, "scarf__surf-wave-shoulders"], 0, 1), undefined);
  assert.equal(underPiece(["gloves__sugar-punk-gloves", "scarf__sugar-punk-jacket"], 0, 1), true, "other gloves go under a jacket as before");
});
