import test from "node:test";
import assert from "node:assert/strict";
import { cleanOrder, topLies, wearing } from "../components/snow360WearOrder.js";
import { EMPTY_SNOW360_OUTFIT, SNOW360_OUTFIT_KEY, readSnow360Outfit, writeSnow360Outfit } from "../components/snow360Wardrobe.js";

const memory = () => { const data = new Map(); return { getItem: (key) => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) }; };
/** Taps one item after the other: [slot, item id or null]. */
const tapped = (taps, outfit = EMPTY_SNOW360_OUTFIT) => taps.reduce((now, [slot, item]) => wearing(now, { [slot]: item }), outfit);

test("the piece that was put on last lies outside", () => {
  assert.deepEqual(topLies(tapped([["skirt", "candy-skirt"], ["top", "base-tee"]])), { bottom: null, skirt: "over" });
  assert.deepEqual(topLies(tapped([["top", "base-tee"], ["skirt", "candy-skirt"]])), { bottom: null, skirt: "in" });
  assert.deepEqual(topLies(tapped([["bottom", "leopard-shorts"], ["top", "base-tee"]])), { bottom: "over", skirt: null });
  assert.deepEqual(topLies(tapped([["bottom", "leopard-shorts"], ["top", "base-tee"], ["skirt", "candy-skirt"]])), { bottom: "over", skirt: "in" });
});

test("taking the top off and putting it on again turns the order round", () => {
  const tucked = tapped([["top", "base-tee"], ["skirt", "candy-skirt"]]);
  const off = tapped([["top", null]], tucked);
  assert.deepEqual(off.order, ["skirt"]);
  assert.equal(topLies(tapped([["top", "base-tee"]], off)).skirt, "over");
});

test("another skirt is a new piece, the same one again is not", () => {
  const over = tapped([["skirt", "candy-skirt"], ["top", "base-tee"]]);
  assert.equal(topLies(tapped([["skirt", "candy-skirt"]], over)).skirt, "over", "as when only its colour changes");
  assert.equal(topLies(tapped([["skirt", "snow-skirt"]], over)).skirt, "in");
  assert.deepEqual(tapped([["hat", "strawberry-hat"]], over).order, over.order, "a hat changes nothing");
});

test("outfits saved before have no order; what is put on later lies outside", () => {
  const old = { ...EMPTY_SNOW360_OUTFIT, top: "base-tee", skirt: "candy-skirt", order: undefined };
  assert.deepEqual(topLies(old), { bottom: null, skirt: null });
  assert.deepEqual(topLies({ top: "base-tee", skirt: "candy-skirt" }), { bottom: null, skirt: null });
  assert.equal(topLies(tapped([["skirt", "snow-skirt"]], old)).skirt, "in");
  assert.equal(topLies(tapped([["top", "white-tank"]], old)).skirt, "over");
});

test("the order is saved with the outfit, without anything that does not belong there", () => {
  const storage = memory();
  const outfit = tapped([["skirt", "candy-skirt"], ["top", "base-tee"]]);
  writeSnow360Outfit(storage, outfit);
  assert.deepEqual(readSnow360Outfit(storage).order, ["skirt", "top"]);
  assert.equal(topLies(readSnow360Outfit(storage)).skirt, "over");
  writeSnow360Outfit(storage, { hat: "strawberry-hat" });
  assert.deepEqual(readSnow360Outfit(storage).order, ["skirt", "top"], "another change keeps it");
  writeSnow360Outfit(storage, { skirt: null });
  assert.deepEqual(readSnow360Outfit(storage).order, ["top"]);
  storage.setItem(SNOW360_OUTFIT_KEY, JSON.stringify({ version: 1, top: "base-tee", order: ["top", "hat", "top", 7, "skirt"] }));
  assert.deepEqual(readSnow360Outfit(storage).order, ["top"]);
  storage.setItem(SNOW360_OUTFIT_KEY, JSON.stringify({ version: 1, top: "base-tee", order: "skirt" }));
  assert.deepEqual(readSnow360Outfit(storage).order, []);
  assert.deepEqual(cleanOrder(null, outfit), []);
});
