// SNOW360 outfit storage. Backward compatible with V4's top-only calls.
import {
  WARDROBE_SLOTS, isReadyWardrobeItem, normalizeWardrobeCharacter, DEFAULT_WARDROBE_CHARACTER,
  findWardrobeCategory, wardrobeItemSlot,
} from "./snow360WardrobeCatalog.js";
import { canColour, cleanHue } from "./snow360Colours.js";
import { cleanFurs } from "./snow360FriendColours.js";
import { cleanOrder } from "./snow360WearOrder.js";
import { cleanGoggles } from "./snow360Goggles.js";

export const SNOW360_OUTFIT_KEY = "snow360-outfit-v1";

export const EMPTY_SNOW360_OUTFIT = Object.freeze({
  version: 1,
  character: DEFAULT_WARDROBE_CHARACTER,
  ...Object.fromEntries(WARDROBE_SLOTS.map(slot => [slot, null])),
  colours: Object.freeze({}), // item id -> chosen hue; an item that is not in here is "Standard"
  furs: Object.freeze({}), // friend -> the chosen colours of its fur, tummy and stars (snow360FriendColours.js); a friend that is not in here has its own
  order: Object.freeze([]), // what was put on last lies outside (snow360WearOrder.js)
  goggles: null, // "eyes": goggles are worn over the eyes, not up (snow360Goggles.js)
});

/** Keeps the chosen colours of items that exist; an item keeps its colour while something else is worn. */
function normalizedColours(value) {
  if (!value || typeof value !== "object") return {};
  return Object.fromEntries(Object.entries(value)
    .map(([itemId, hue]) => [itemId, cleanHue(hue)])
    .filter(([itemId, hue]) => hue !== null && canColour(itemId)));
}

function normalized(value, slot) {
  return typeof value === "string" && isReadyWardrobeItem(slot, value) && value !== "none"
    ? value : null;
}

export function readSnow360Outfit(storage) {
  try {
    const saved = JSON.parse(storage?.getItem(SNOW360_OUTFIT_KEY) || "null");
    if (!saved || saved.version !== 1) return { ...EMPTY_SNOW360_OUTFIT };
    const result = { ...EMPTY_SNOW360_OUTFIT, character: normalizeWardrobeCharacter(saved.character) };
    for (const slot of WARDROBE_SLOTS) result[slot] = normalized(saved[slot], slot);
    result.colours = normalizedColours(saved.colours);
    result.furs = cleanFurs(saved.furs);
    // An item saved in a sibling slot of a layered category (socks saved as "legs" before
    // Legwear was split into layers) moves to its own slot when that one is empty.
    for (const slot of WARDROBE_SLOTS) {
      if (result[slot] || typeof saved[slot] !== "string") continue;
      const category = findWardrobeCategory(slot);
      const item = category?.items.find(candidate => candidate.id === saved[slot] && candidate.ready);
      const own = item && wardrobeItemSlot(category, item);
      if (own && own !== slot && !result[own]) result[own] = item.id;
    }
    result.order = cleanOrder(saved.order, result);
    result.goggles = cleanGoggles(saved.goggles);
    return result;
  } catch { return { ...EMPTY_SNOW360_OUTFIT }; }
}

/**
 * Accepts the original V4 top string OR a partial record of outfit slots
 * (and optionally `character`, `colours`, `furs`, `order` and `goggles`). Keeps every other saved value intact.
 */
export function writeSnow360Outfit(storage, change) {
  const existing = readSnow360Outfit(storage);
  const updates = change && typeof change === "object" ? change : { top: change };
  const outfit = { ...existing };
  if (Object.prototype.hasOwnProperty.call(updates, "character")) {
    outfit.character = normalizeWardrobeCharacter(updates.character);
  }
  for (const slot of WARDROBE_SLOTS) {
    if (Object.prototype.hasOwnProperty.call(updates, slot)) {
      outfit[slot] = normalized(updates[slot], slot);
    }
  }
  if (Object.prototype.hasOwnProperty.call(updates, "colours")) outfit.colours = normalizedColours(updates.colours);
  if (Object.prototype.hasOwnProperty.call(updates, "furs")) outfit.furs = cleanFurs(updates.furs);
  outfit.order = cleanOrder(updates.order ?? outfit.order, outfit);
  if (Object.prototype.hasOwnProperty.call(updates, "goggles")) outfit.goggles = cleanGoggles(updates.goggles);
  storage?.setItem(SNOW360_OUTFIT_KEY, JSON.stringify(outfit));
  return outfit;
}

export function readSnow360BrowserOutfit() {
  try { return typeof window !== "undefined" ? readSnow360Outfit(window.localStorage) : { ...EMPTY_SNOW360_OUTFIT }; }
  catch { return { ...EMPTY_SNOW360_OUTFIT }; }
}

export function readSnow360BrowserTop() {
  return readSnow360BrowserOutfit().top;
}
