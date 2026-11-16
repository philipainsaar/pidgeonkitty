// SNOW360 outfit storage. Backward compatible with V4's top-only calls.
import { isReadyWardrobeItem } from "./snow360WardrobeCatalog";

export const SNOW360_OUTFIT_KEY = "snow360-outfit-v1";
export const SNOW360_OUTFIT_MODEL = "/models/alien-cat-snow360-outfit-v3.glb";

const EMPTY = Object.freeze({
  version: 1, top: null, bottom: null, shoes: null, hat: null,
  suit: null, scarf: null, accessory: null,
  boots: null, headwear: null, handheld: null,
});
const SLOTS = ["top", "bottom", "shoes", "hat", "suit", "scarf", "accessory"];

function normalized(value, slot) {
  return typeof value === "string" && isReadyWardrobeItem(slot, value) && value !== "none"
    ? value : null;
}

export function readSnow360Outfit(storage) {
  try {
    const saved = JSON.parse(storage?.getItem(SNOW360_OUTFIT_KEY) || "null");
    if (!saved || saved.version !== 1) return { ...EMPTY };
    const result = { ...EMPTY };
    for (const slot of SLOTS) result[slot] = normalized(saved[slot], slot);
    return result;
  } catch { return { ...EMPTY }; }
}

export function isSnow360JacketEquipped(storage) {
  return readSnow360Outfit(storage).top === "bubblegum-vest";
}

/**
 * Accepts the original V4 top string OR a partial record of outfit slots.
 * Keeps all other saved slots intact when V4 Welcome calls this with a top.
 */
export function writeSnow360Outfit(storage, change) {
  const existing = readSnow360Outfit(storage);
  const updates = change && typeof change === "object" ? change : { top: change };
  const outfit = { ...existing };
  for (const slot of SLOTS) {
    if (Object.prototype.hasOwnProperty.call(updates, slot)) {
      outfit[slot] = normalized(updates[slot], slot);
    }
  }
  storage?.setItem(SNOW360_OUTFIT_KEY, JSON.stringify(outfit));
  return outfit;
}

export function readSnow360BrowserTop() {
  try { return typeof window !== "undefined" ? readSnow360Outfit(window.localStorage).top : null; }
  catch { return null; }
}
