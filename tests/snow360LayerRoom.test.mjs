import test from "node:test";
import assert from "node:assert/strict";
import { bellyOf, evenBack, insideOf, withRoom } from "../components/snow360LayerRoom.js";

const MIDDLE = 0.07; // the middle of the belly, as in snow360LayerRoom.js
const AROUND = 96;
const HIP = [["Bone_001", 1]];
const CHEST = [["Bone_001", 0.5], ["Bone_002", 0.5]];
const LEFT_ARM = [["Bone_011", 1]];

/** A tube of cloth round the belly from height `low` to `high`; `radius(y)` = its distance from the middle. */
function tube(low, high, radius, list) {
  const rows = Math.round((high - low) / 0.01) + 1;
  const position = new Float32Array(3 * rows * AROUND);
  const index = [];
  for (let row = 0; row < rows; row++) {
    const y = low + ((high - low) * row) / (rows - 1);
    for (let k = 0; k < AROUND; k++) {
      const angle = (2 * Math.PI * k) / AROUND;
      const i = row * AROUND + k;
      position.set([Math.sin(angle) * radius(y), y, Math.cos(angle) * radius(y) + MIDDLE], 3 * i);
      if (row) {
        const next = row * AROUND + ((k + 1) % AROUND);
        index.push(i - AROUND, next - AROUND, i, i, next - AROUND, next);
      }
    }
  }
  return { position, index: Uint32Array.from(index), lists: Array.from({ length: rows * AROUND }, () => list) };
}

const body = tube(0.08, 0.7, () => 0.3, HIP);
const belly = () => bellyOf(body);
const remake = (layer, now) => ({ ...layer, now });
/** Shorts with a thick belt at the height .35 to .4. */
const shorts = () => ({ now: [tube(0.15, 0.4, () => 0.31, HIP), tube(0.35, 0.4, () => 0.345, HIP)] });
const top = (radius) => ({ now: [tube(0.3, 0.65, () => radius, CHEST)] });
/** The smallest and largest distance from the middle between two heights. */
const between = (surfaces, low, high) => {
  const all = surfaces.flatMap(({ position }) => Array.from({ length: position.length / 3 }, (_, i) => [position[3 * i + 1], Math.hypot(position[3 * i], position[3 * i + 2] - MIDDLE)]));
  const r = all.filter(([y]) => y >= low - 1e-6 && y <= high + 1e-6).map(([, distance]) => distance);
  return [Math.min(...r), Math.max(...r)];
};

test("a top lies over the belt of the shorts, and both stay off the skin", () => {
  const [over, under] = withRoom(["top__racer-vest", "bottom__leopard-shorts"], [top(0.325), shorts()], belly, remake);
  const [inside] = between(over.now, 0.35, 0.4);
  const [skin, belt] = between(under.now, 0.35, 0.4);
  assert.ok(inside > belt + 0.001, `top ${inside}, belt ${belt}`);
  assert.ok(skin > 0.3, `shorts ${skin}`);
  assert.ok(inside < 0.345, "the shorts give way first, so the top does not puff up");
  assert.ok(Math.abs(between(over.now, 0.6, 0.65)[1] - 0.325) < 1e-4, "far from the belt the top stays as it was");
  assert.ok(Math.abs(between(under.now, 0.15, 0.2)[1] - 0.31) < 1e-4, "far from the top the shorts stay as they were");
});

test("a thin shirt is tucked into shorts that stand further out", () => {
  const [shirt, over] = withRoom(["top__base-tee", "bottom__leopard-shorts"], [top(0.312), { now: [tube(0.15, 0.4, () => 0.314, HIP)] }], belly, remake);
  assert.ok(between(shirt.now, 0.3, 0.4)[1] < between(over.now, 0.3, 0.4)[0]);
});

test("clothes with enough room, and all other combinations, stay exactly as they are", () => {
  const roomy = [top(0.38), shorts()];
  assert.equal(withRoom(["top__racer-vest", "bottom__leopard-shorts"], roomy, belly, remake), roomy);
  const tights = [top(0.325), shorts()];
  assert.equal(withRoom(["top__racer-vest", "legs__fishnet-tights"], tights, belly, remake), tights);
  const loose = [top(0.31), { now: [tube(0.15, 0.4, () => 0.34, HIP)] }];
  assert.equal(withRoom(["top__base-tee", "skirt__candy-skirt"], loose, belly, remake), loose);
  const alone = [shorts()];
  assert.equal(withRoom(["bottom__leopard-shorts"], alone, belly, remake), alone);
});

test("a buckle with a pin deep in the belly is not pulled out", () => {
  const pin = tube(0.36, 0.38, () => 0.15, HIP);
  const buckle = tube(0.36, 0.38, () => 0.39, HIP);
  const [, over] = withRoom(["top__base-tee", "bottom__leopard-shorts"], [top(0.333), { now: [tube(0.15, 0.4, () => 0.334, HIP), pin, buckle] }], belly, remake);
  const [, out] = between([over.now[2]], 0.36, 0.38);
  assert.ok(out < 0.4, `buckle ${out}`);
});

test("a belt moves out with the top under it", () => {
  const belt = { now: [tube(0.36, 0.39, () => 0.33, HIP)] };
  const [over, , moved] = withRoom(["top__racer-vest", "bottom__leopard-shorts", "belt__star-bow"], [top(0.315), shorts(), belt], belly, remake);
  const out = between(over.now, 0.37, 0.38)[1] - 0.315;
  assert.ok(out > 0.002, `the top moved ${out}`);
  assert.ok(Math.abs(between(moved.now, 0.37, 0.38)[1] - 0.33 - out) < 0.002);
});

test("the top moves with the shorts where it lies on them, and sleeves stay with their arm", () => {
  const sleeve = tube(0.3, 0.45, () => 0.33, LEFT_ARM);
  const [over] = withRoom(["top__racer-vest", "bottom__leopard-shorts"], [{ now: [...top(0.325).now, sleeve] }, shorts()], belly, remake);
  const [cloth, arm] = over.now;
  const hip = (y) => { const i = Math.round((y - 0.3) / 0.01) * AROUND; return new Map(cloth.lists[i]).get("Bone_001"); };
  assert.ok(hip(0.35) > 0.95, `on the shorts ${hip(0.35)}`);
  assert.ok(Math.abs(hip(0.65) - 0.5) < 1e-6, `at the chest ${hip(0.65)}`);
  for (const list of cloth.lists) {
    assert.ok(list.length <= 4);
    assert.ok(Math.abs(list.reduce((sum, [, weight]) => sum + weight, 0) - 1) < 1e-6);
  }
  assert.deepEqual(arm.position, sleeve.position);
  assert.deepEqual(arm.lists, sleeve.lists);
});

const SWAY = [["Bone_001", 0.4], ["Sway_Skirt_1", 0.6]];
/** A skirt that swings: a waistband up to the height .42, wider and wider downwards. */
const skirt = (waist = 0.32) => ({ now: [tube(0.15, 0.42, (y) => waist + 0.3 * (0.42 - y), SWAY)] });

test("a top is tucked into a skirt: flat inside it, as it was above it", () => {
  const [shirt, over] = withRoom(["top__cloud-hoodie", "skirt__candy-skirt"], [top(0.35), skirt()], belly, remake);
  for (let y = 0.3; y < 0.42; y += 0.01) {
    const [, outside] = between(shirt.now, y - 0.001, y + 0.001);
    const [inside] = between(over.now, y - 0.006, y + 0.006);
    assert.ok(outside < inside, `at ${y.toFixed(2)}: top ${outside}, skirt ${inside}`);
    assert.ok(outside > 0.3, "not into the skin");
  }
  assert.ok(Math.abs(between(shirt.now, 0.55, 0.65)[1] - 0.35) < 1e-4, "loose above the skirt");
  assert.ok(between(over.now, 0.41, 0.42)[1] < 0.33, "the waistband hardly widens");
  assert.ok(Math.abs(between(over.now, 0.15, 0.2)[1] - 0.401) < 1e-3, "the hem stays as it was");
});

test("a tucked top holds on to the hips, never to the bones that swing the skirt", () => {
  const before = skirt();
  const [shirt, over] = withRoom(["top__cloud-hoodie", "skirt__candy-skirt"], [top(0.35), before], belly, remake);
  const [cloth] = shirt.now;
  const names = new Set(cloth.lists.flat().map(([bone]) => bone));
  assert.deepEqual([...names].sort(), ["Bone_001", "Bone_002"]);
  assert.ok(new Map(cloth.lists[5 * AROUND]).get("Bone_001") > 0.95);
  assert.deepEqual(over.now[0].lists, before.now[0].lists, "the skirt swings as before");
});

test("fluff lies flat inside the skirt only", () => {
  const [shirt, over] = withRoom(["top__star-fleece", "skirt__candy-skirt"], [top(0.35), skirt()], belly, remake);
  const [{ pressed }] = shirt.now;
  assert.equal(pressed.length, shirt.now[0].position.length / 3);
  assert.ok(pressed[5 * AROUND] > 0.95, `inside ${pressed[5 * AROUND]}`);
  assert.equal(pressed[30 * AROUND], 0);
  assert.ok(!over.now[0].pressed);
  const [onShorts] = withRoom(["top__star-fleece", "bottom__leopard-shorts"], [top(0.325), shorts()], belly, remake);
  assert.ok(!onShorts.now[0].pressed, "over shorts the fluff stays");
});

test("top, shorts and skirt together keep their order", () => {
  const [shirt, under, over] = withRoom(["top__cloud-hoodie", "bottom__leopard-shorts", "skirt__candy-skirt"], [top(0.35), shorts(), skirt()], belly, remake);
  assert.deepEqual([shirt, under, over].map(({ now }) => now.length), [1, 2, 1]);
  for (const y of [0.36, 0.37, 0.38, 0.39]) {
    const at = (layer, room = 0.001) => between(layer.now, y - room, y + room);
    assert.ok(at(under)[1] < at(shirt)[0], `at ${y}: shorts ${at(under)[1]}, top ${at(shirt)[0]}`);
    assert.ok(at(shirt)[1] < at(over, 0.006)[0], `at ${y}: top ${at(shirt)[1]}, skirt ${at(over, 0.006)[0]}`);
  }
});

test("a corset with its own belt lies over the skirt it was made with", () => {
  const [corset, over] = withRoom(["top__scarlet-rose-corset", "skirt__scarlet-rose-skirt"], [top(0.335), skirt()], belly, remake);
  assert.ok(between(corset.now, 0.38, 0.4)[0] > between(over.now, 0.38, 0.4)[1]);
});

test("a body armour that ends in a point lies over the skirts of its sets, and is tucked into other skirts", () => {
  const lies = (skirtName) => { const [armour, over] = withRoom(["top__prism-aurora-top", `skirt__${skirtName}`], [top(0.335), skirt()], belly, remake); return between(armour.now, 0.38, 0.4)[0] > between(over.now, 0.38, 0.4)[1]; };
  assert.deepEqual(["prism-aurora-skirt", "prism-royal-skirt", "candy-skirt"].map(lies), [true, true, false]);
});

const HEIGHTS = [0.36, 0.37, 0.38, 0.39];
const at = (layer, y, room = 0.001) => between(layer.now, y - room, y + room);

test("a top that was put on after the skirt lies over it", () => {
  const [shirt, over] = withRoom(["top__cloud-hoodie", "skirt__candy-skirt"], [top(0.33), skirt()], belly, remake, { skirt: "over" });
  for (const y of HEIGHTS) assert.ok(at(shirt, y)[0] > at(over, y, 0.006)[1], `at ${y}: top ${at(shirt, y)[0]}, skirt ${at(over, y, 0.006)[1]}`);
  assert.ok(!shirt.now[0].pressed, "its fluff stays");
  assert.ok(Math.abs(between(over.now, 0.15, 0.2)[1] - 0.401) < 1e-3, "the hem of the skirt stays as it was");
});

test("under a top a skirt is held; from the hem of the top on it swings, more and more", () => {
  const [, over] = withRoom(["top__cloud-hoodie", "skirt__candy-skirt"], [top(0.33), skirt()], belly, remake, { skirt: "over" });
  const swing = (y) => { const i = Math.round((y - 0.15) / 0.01) * AROUND; return new Map(over.now[0].lists[i]).get("Sway_Skirt_1") || 0; };
  assert.ok(swing(0.35) < 0.01, `under the top ${swing(0.35)}`);
  assert.ok(swing(0.25) > 0.1 && swing(0.25) < 0.4, `a little below ${swing(0.25)}`);
  assert.ok(swing(0.15) > swing(0.25) + 0.1, `at the hem ${swing(0.15)}`);
});

test("a thin shirt that was put on last lies over the shorts", () => {
  const thick = { now: [tube(0.15, 0.4, () => 0.314, HIP)] };
  const [shirt, under] = withRoom(["top__base-tee", "bottom__leopard-shorts"], [top(0.312), thick], belly, remake, { bottom: "over" });
  for (const y of HEIGHTS) assert.ok(at(shirt, y)[0] > at(under, y)[1], `at ${y}`);
});

test("a top that was put on before the shorts is tucked in, and only its upper end is there", () => {
  const long = { now: [tube(0.12, 0.65, () => 0.35, CHEST)] }; // longer than the shorts
  const [shirt, over] = withRoom(["top__cloud-hoodie", "bottom__leopard-shorts"], [long, { now: [tube(0.2, 0.4, () => 0.32, HIP)] }], belly, remake, { bottom: "in" });
  const [cloth] = shirt.now;
  for (const y of [0.38, 0.39]) assert.ok(at(shirt, y)[1] < at(over, y)[0], `at ${y}: top ${at(shirt, y)[1]}, shorts ${at(over, y)[0]}`);
  const lowest = Math.min(...Array.from(cloth.index, (i) => cloth.position[3 * i + 1]));
  assert.ok(lowest > 0.34 && lowest < 0.38, `it ends at ${lowest}`);
  assert.equal(cloth.gone.length, cloth.position.length / 3);
  assert.equal(cloth.gone[0], 1);
  assert.equal(cloth.gone[45 * AROUND], 0);
  assert.ok(cloth.pressed[27 * AROUND] > 0.95, "fluff lies flat inside");
  assert.ok(Math.abs(between(over.now, 0.2, 0.28)[1] - 0.32) < 1e-4, "further down the shorts need no room");
});

test("a top over the skirt lies over the shorts too, whatever came last", () => {
  const [shirt, under, over] = withRoom(["top__cloud-hoodie", "bottom__leopard-shorts", "skirt__candy-skirt"], [top(0.35), shorts(), skirt()], belly, remake, { bottom: "in", skirt: "over" });
  assert.ok(!shirt.now[0].gone);
  for (const y of HEIGHTS) {
    assert.ok(at(under, y)[1] < at(over, y, 0.006)[0], `at ${y}: shorts in the skirt`);
    assert.ok(at(over, y, 0.006)[1] < at(shirt, y)[0], `at ${y}: skirt under the top`);
  }
});

test("when the order is known, a belt gathers the top it lies on", () => {
  const belt = () => ({ now: [tube(0.36, 0.39, () => 0.33, HIP)] });
  for (const lies of [{ bottom: "over" }, { bottom: "in" }]) {
    const [shirt, , round] = withRoom(["top__racer-vest", "bottom__leopard-shorts", "belt__star-bow"], [top(0.36), shorts(), belt()], belly, remake, lies);
    for (const y of [0.37, 0.38]) assert.ok(at(round, y)[0] > at(shirt, y)[1], `${lies.bottom} at ${y}: belt ${at(round, y)[0]}, top ${at(shirt, y)[1]}`);
  }
});

test("which garment lies inside is told only when it is known", () => {
  const ids = ["top__cloud-hoodie", "bottom__leopard-shorts", "skirt__candy-skirt", "hat__strawberry-hat"];
  const known = insideOf(ids, { bottom: "over", skirt: "in" });
  assert.deepEqual([known(0, 1), known(1, 0), known(0, 2), known(2, 0), known(1, 2), known(0, 3)], [false, true, true, false, undefined, undefined]);
  assert.equal(insideOf(ids)(0, 1), undefined);
  assert.equal(insideOf(["top__scarlet-rose-corset", "skirt__scarlet-rose-skirt"], { skirt: "in" })(0, 1), false, "the corset with its own belt stays outside");
});

test("a see-through skirt shows no tucked top inside: only its upper end is there", () => {
  const glass = () => ({ now: skirt().now.map((cloth) => ({ ...cloth, solid: new Uint32Array(0) })) });
  const wear = (over) => withRoom(["top__cloud-hoodie", "skirt__pastel-tutu"], [top(0.35), over], belly, remake)[0].now[0];
  assert.ok(!wear(skirt()).gone, "in a skirt of solid cloth the whole top stays");
  const cloth = wear(glass());
  const lowest = Math.min(...Array.from(cloth.index, (i) => cloth.position[3 * i + 1]));
  assert.ok(lowest > 0.36 && lowest < 0.42, `it ends at ${lowest}`);
  assert.equal(cloth.gone[0], 1);
  assert.equal(cloth.gone[30 * AROUND], 0);
});

test("a skirt hangs below the tail as it does beside it, and its beads move as a whole", () => {
  const LEG = [["Bone_004", 1]];
  const cloth = tube(0.15, 0.42, () => 0.34, HIP);
  const back = (i) => Math.abs(Math.atan2(cloth.position[3 * i], MIDDLE - cloth.position[3 * i + 2])); // 0 = the middle of the back
  cloth.lists = cloth.lists.map((list, i) => (back(i) < 0.3 && cloth.position[3 * i + 1] < 0.3 ? LEG : list));
  const bead = { position: Float32Array.from([-0.01, 0.2, -0.28, 0.01, 0.2, -0.28, 0, 0.22, -0.28]), index: Uint32Array.from([0, 1, 2]), lists: [LEG, LEG, LEG] };
  const [even, whole] = evenBack([cloth, bead]);
  const hip = (list) => new Map(list).get("Bone_001") || 0;
  even.forEach((list, i) => {
    assert.ok(hip(list) > 0.9, `point ${i}: ${hip(list)}`);
    assert.ok(Math.abs(list.reduce((sum, [, weight]) => sum + weight, 0) - 1) < 1e-6);
    if (back(i) > 0.9) assert.equal(list, cloth.lists[i], "the sides stay as they were");
  });
  assert.ok(hip(whole[0]) > 0.9);
  assert.ok(whole[0] === whole[1] && whole[1] === whole[2]);
  const [swinging] = skirt().now;
  assert.deepEqual(evenBack([swinging])[0], swinging.lists, "a skirt that swings has its own bones");
});
