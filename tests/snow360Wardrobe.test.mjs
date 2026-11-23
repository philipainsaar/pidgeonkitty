import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {
  WARDROBE_CATEGORIES, WARDROBE_CHARACTERS, WARDROBE_NODE_NAMES, resolveWardrobe,
  wardrobeWearFor, isWardrobeItemAvailable, findWardrobeItem,
} from "../components/snow360WardrobeCatalog.js";
import {
  readSnow360Outfit, writeSnow360Outfit, SNOW360_OUTFIT_KEY, EMPTY_SNOW360_OUTFIT,
} from "../components/snow360Wardrobe.js";

const memory = () => {
  const values = new Map();
  return { values, getItem: k => values.get(k) ?? null, setItem: (k, v) => values.set(k, v) };
};

test("default outfit is the Alien Cat with no clothes", () => {
  const outfit = readSnow360Outfit(memory());
  assert.equal(outfit.character, "alien-cat");
  const resolved = resolveWardrobe(outfit, outfit.character);
  assert.equal(resolved.nodes.size, 0);
  assert.equal(resolved.morphs.BootsOn_Tuck, 0);
});

test("every ready item has a unique id, a thumbnail on disk and a wear for both characters", () => {
  for (const category of WARDROBE_CATEGORIES) {
    const ids = category.items.map(item => item.id);
    assert.equal(new Set(ids).size, ids.length, category.id);
    for (const item of category.items) {
      assert.ok(fs.existsSync(new URL(`../public${item.image}`, import.meta.url)), item.image);
      if (item.ready && item.id !== "none") {
        for (const c of WARDROBE_CHARACTERS) assert.ok(wardrobeWearFor(item, c.id), `${item.id}/${c.id}`);
      }
    }
  }
  assert.equal(findWardrobeItem("top", "bubblegum-vest"), null, "old vest is not in the catalog");
});

test("both styles mix freely and boots tuck the pants", () => {
  const outfit = { top: "panda-jacket", bottom: "rainbow-pants", shoes: "panda-boots",
    hat: "rainbow-hood", gloves: "panda-mittens", accessory: "rainbow-goggles" };
  const { nodes, morphs } = resolveWardrobe(outfit, "alien-bear");
  assert.deepEqual([...nodes].sort(), ["Panda_Boots", "Panda_Gloves", "Panda_Jacket", "Panda_ZipperTab",
    "Rainbow_Glasses", "Rainbow_Hood", "Rainbow_Pants"]);
  assert.equal(morphs.BootsOn_Tuck, 1);
  assert.equal(resolveWardrobe({ ...outfit, shoes: null }, "alien-cat").morphs.BootsOn_Tuck, 0);
});

test("goggles get the bare-head fit unless a hood is worn", () => {
  assert.equal(resolveWardrobe({ accessory: "panda-goggles" }, "alien-cat").morphs.NoHood_Fit, 1);
  assert.equal(resolveWardrobe({ accessory: "panda-goggles", hat: "rainbow-hood" }, "alien-bear").morphs.NoHood_Fit, 0);
});

test("all 14 in-GLB wardrobe nodes are known to the catalog", () => {
  for (const style of ["Rainbow", "Panda"]) for (const part of ["Jacket", "ZipperTab", "Hood", "Glasses", "Gloves", "Pants", "Boots"]) {
    assert.ok(WARDROBE_NODE_NAMES.includes(`${style}_${part}`), `${style}_${part}`);
  }
});

test("per-character and url wear forms resolve", () => {
  const item = { id: "x", ready: true, wear: { "alien-cat": { url: "/models/x.glb" } } };
  assert.deepEqual(wardrobeWearFor(item, "alien-cat"), { url: "/models/x.glb" });
  assert.equal(wardrobeWearFor(item, "alien-bear"), null);
  assert.equal(isWardrobeItemAvailable(item, "alien-bear"), false);
  assert.equal(wardrobeWearFor({ ...item, wear: { nodes: ["A"] }, characters: ["alien-bear"] }, "alien-cat"), null);
});

test("character and outfit persist; invalid values are dropped; V4 top-only writes still work", () => {
  const storage = memory();
  writeSnow360Outfit(storage, { character: "alien-bear", top: "rainbow-jacket", shoes: "nope", hat: "star-beanie" });
  let saved = readSnow360Outfit(storage);
  assert.equal(saved.character, "alien-bear");
  assert.equal(saved.top, "rainbow-jacket");
  assert.equal(saved.shoes, null, "unknown item");
  assert.equal(saved.hat, null, "concept item is not wearable");
  writeSnow360Outfit(storage, "panda-jacket");
  saved = readSnow360Outfit(storage);
  assert.equal(saved.top, "panda-jacket");
  assert.equal(saved.character, "alien-bear");
  storage.setItem(SNOW360_OUTFIT_KEY, JSON.stringify({ version: 1, character: "dragon", top: "bubblegum-vest" }));
  assert.deepEqual(readSnow360Outfit(storage), { ...EMPTY_SNOW360_OUTFIT });
});
