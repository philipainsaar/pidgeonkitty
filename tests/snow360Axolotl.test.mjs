// The six axolotl friends (tools/wardrobe/axolotl.mjs): in the wardrobe for everybody, two masks that go up and over the eyes, and a crocheted toy that keeps its shape.
import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { isGoggles } from "../components/snow360Goggles.js";
import { findWardrobeItem, isWardrobeItemAvailable, WARDROBE_CHARACTERS } from "../components/snow360WardrobeCatalog.js";
import { openGlb } from "../tools/character/control_rig/glb.mjs";

const ITEMS = { "axolotl-diving-mask": "accessory", "axolotl-sleep-mask": "accessory", "axolotl-hat": "hat", "axolotl-headband": "ears", "axolotl-swim-ring": "belt", "axolotl-buddy": "bag" };
const file = (id) => `public/models/${id}.glb`, shapes = (id) => openGlb(file(id)).g.meshes[0].extras?.targetNames || [];

test("all six are in the wardrobe for every friend, fitted, and small files", () => {
  for (const [id, slot] of Object.entries(ITEMS)) {
    const item = findWardrobeItem(slot, id); assert.ok(item?.ready, id); for (const { id: friend } of WARDROBE_CHARACTERS) assert.ok(isWardrobeItemAvailable(item, friend), `${id} ${friend}`);
    const { characters, problems } = JSON.parse(fs.readFileSync(`art/character/control_rig/reports/${slot}__${id}.json`, "utf8")); assert.deepEqual(problems, []); assert.equal(Object.keys(characters).length, WARDROBE_CHARACTERS.length); for (const [friend, { worst }] of Object.entries(characters)) assert.ok(worst < 0.03, `${id} on ${friend}: ${worst} of the covered skin shows in its worst moment`);
    const { g } = openGlb(file(id)), faces = g.meshes.flatMap((m) => m.primitives).reduce((n, q) => n + g.accessors[q.indices].count / 3, 0); assert.ok(fs.statSync(file(id)).size < 1.8e6, id); assert.ok(faces < 90000, `${id}: ${faces} triangles`);
  }
});

test("both masks are worn up or over the eyes", () => {
  for (const id of ["axolotl-diving-mask", "axolotl-sleep-mask"]) { assert.ok(isGoggles(id), id); for (const name of ["OverEyes_Fit", "NoHood_Fit"]) assert.ok(shapes(id).includes(name), `${id} ${name}`); }
});

test("the crocheted toy keeps its shape while its straps bend, and both make room for jackets", () => {
  const { g, acc } = openGlb(file("axolotl-buddy")), of = (name) => g.meshes.flatMap((m) => m.primitives).filter((q) => g.materials[q.material].name.endsWith(name));
  const holders = (q) => { const J = acc(q.attributes.JOINTS_0), W = acc(q.attributes.WEIGHTS_0), all = new Set(); for (let i = 0; i < W.length; i++) if (W[i] > 0) all.add(J[i]); return all; };
  assert.equal(of("_Toy").length, 1); assert.equal(holders(of("_Toy")[0]).size, 1, "one bone holds the whole toy"); assert.ok(holders(of("_Straps")[0]).size > 3, "the straps bend with the body");
  for (const name of ["ShirtOn_Fit", "BulkyOn_Fit"]) {
    const k = shapes("axolotl-buddy").indexOf(name); assert.ok(k >= 0, name); const moved = acc(of("_Toy")[0].targets[k].POSITION); let most = 0; for (let i = 3; i < moved.length; i++) most = Math.max(most, Math.abs(moved[i] - moved[i % 3]));
    assert.ok(Math.hypot(moved[0], moved[1], moved[2]) > 0.01 && most < 0.002, `${name}: the toy moves back as a whole`);
  }
});
