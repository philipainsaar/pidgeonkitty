// Pink Surf Pop in three looks (tools/wardrobe/surf_pop.mjs): in the wardrobe for everybody, a hoodie over any top, sunglasses that go up and over the eyes, drawn pictures on every part of the shoes.
import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { canColour } from "../components/snow360Colours.js";
import { isGoggles } from "../components/snow360Goggles.js";
import { underPiece } from "../components/snow360OverLayer.js";
import { findWardrobeItem, isWardrobeItemAvailable, resolveWardrobe, WARDROBE_CHARACTERS } from "../components/snow360WardrobeCatalog.js";
import { openGlb } from "../tools/character/control_rig/glb.mjs";

const LOOKS = ["soda", "club", "shark"];
// the slot, how much of the covered skin may show in the worst moment of all moves, how large the file may be
const ITEMS = { hoodie: ["scarf", 0.045, 2.3e6], corset: ["top", 0.03, 1.2e6], shorts: ["bottom", 0.07, 1.6e6], sneakers: ["shoes", 0.055, 2e6], hair: ["hat", 0.01, 0.8e6], glasses: ["accessory", 0.03, 0.5e6], necklace: ["necklace", 0.035, 0.6e6] };
const file = (id) => `public/models/${id}.glb`, outfit = (look) => Object.fromEntries(Object.entries(ITEMS).map(([name, [slot]]) => [slot, `surfpop-${look}-${name}`]));

test("all three looks are in the wardrobe for every friend, fitted, and small files", () => {
  for (const look of LOOKS) for (const [name, [slot, most, size]] of Object.entries(ITEMS)) {
    const id = `surfpop-${look}-${name}`, item = findWardrobeItem(slot, id);
    assert.ok(item?.ready, id); assert.ok(canColour(id), `${id} can change its colour`);
    for (const { id: friend } of WARDROBE_CHARACTERS) assert.ok(isWardrobeItemAvailable(item, friend), `${id} ${friend}`);
    const { characters, problems } = JSON.parse(fs.readFileSync(`art/character/control_rig/reports/${slot}__${id}.json`, "utf8"));
    assert.deepEqual(problems, []); assert.equal(Object.keys(characters).length, WARDROBE_CHARACTERS.length);
    for (const [friend, { worst }] of Object.entries(characters)) assert.ok(worst < most, `${id} on ${friend}: ${worst} of the covered skin shows in its worst moment`);
    const { g } = openGlb(file(id)), faces = g.meshes.flatMap((m) => m.primitives).reduce((n, q) => n + g.accessors[q.indices].count / 3, 0);
    assert.ok(fs.statSync(file(id)).size < size, id); assert.ok(faces < 65000, `${id}: ${faces} triangles`);
    assert.ok(fs.existsSync(`public/style-studio/previews/${id}.webp`), `${id} has its card`);
  }
});

test("a whole look is worn together, the hoodie over its corset and the pearls", () => {
  for (const look of LOOKS) for (const { id: friend } of WARDROBE_CHARACTERS) {
    const { urls, morphs } = resolveWardrobe(outfit(look), friend);
    assert.deepEqual([...urls].filter((url) => url.includes("surfpop")).sort(), Object.keys(ITEMS).map((name) => `/models/surfpop-${look}-${name}.glb`).sort());
    assert.equal(morphs.CardiganOn_Fit, 1, "what lies under the hoodie is flat");
    assert.equal(underPiece([`top__surfpop-${look}-corset`, `scarf__surfpop-${look}-hoodie`], 0, 1), true);
  }
});

test("the sunglasses sit on the hair or over the eyes", () => {
  for (const look of LOOKS) { const id = `surfpop-${look}-glasses`, shapes = openGlb(file(id)).g.meshes[0].extras?.targetNames || []; assert.ok(isGoggles(id), id); for (const name of ["OverEyes_Fit", "NoHood_Fit"]) assert.ok(shapes.includes(name), `${id} ${name}`); }
});

test("sides, toe, heel, tongue and socks of the sneakers carry a picture", () => {
  for (const look of LOOKS) {
    const { g } = openGlb(file(`surfpop-${look}-sneakers`));
    for (const part of ["Upper", "Panel", "Tongue", "Sock"]) { const own = g.materials.find((m) => m.name.endsWith(`_${part}`)); assert.ok(own?.pbrMetallicRoughness.baseColorTexture && own.normalTexture, `${look} ${part}`); }
  }
});
