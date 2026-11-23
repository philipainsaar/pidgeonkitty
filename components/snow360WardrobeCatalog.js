/**
 * SNOW360 Style Studio wardrobe catalog (data-driven).
 *
 * Add clothes by adding entries here; no other code needs to change.
 *
 * Category: { id, slot, label, short, icon, items }
 *   `slot` is the key saved in localStorage (one item per slot).
 *
 * Item: { id, label, image, ready, note?, wear?, characters?, morphs? }
 *   id          unique inside its category. "none" = empty slot.
 *   ready       false = lookbook concept only (cannot be equipped).
 *   characters  optional list of character ids that can wear it. Omit = all.
 *   morphs      optional { MorphName: value } applied to every *visible*
 *               wardrobe mesh that has that morph while this item is worn.
 *               Values when no item sets them: WARDROBE_MORPH_DEFAULTS, else 0.
 *   wear        how the item is worn, either for every character:
 *                 { nodes: ["Mesh_A", "Mesh_B"] }  meshes already inside the
 *                   character GLB; they are shown, all other wardrobe meshes
 *                   are hidden.
 *                 { url: "/models/x.glb" }  a separate skinned garment GLB,
 *                   bound to the character's own skeleton (same bone names).
 *               or per character: { "alien-cat": {nodes|url}, "alien-bear": {...} }
 *               (e.g. a hood fitted to each head).
 *
 * Both wardrobe GLBs contain both outfits, each fitted to that character
 * (the hood is per head), under the same node names, so the shared
 * `nodes` form works for both characters.
 */

export const WARDROBE_CHARACTERS = Object.freeze([
  Object.freeze({ id: "alien-cat", label: "Alien Cat", short: "Cat", icon: "🐱" }),
  Object.freeze({ id: "alien-bear", label: "Alien Bear", short: "Bear", icon: "🐻" }),
]);
export const DEFAULT_WARDROBE_CHARACTER = "alien-cat";

/**
 * Morph values used when no equipped item sets them.
 * NoHood_Fit: shape key (to be added in Blender) on the ski glasses that
 * shrinks the strap onto the bare head. It is 1 by default and every hood
 * sets it to 0, so the glasses sit on the hood when one is worn. Until the
 * shape key exists in the GLB this does nothing.
 */
export const WARDROBE_MORPH_DEFAULTS = Object.freeze({ BootsOn_Tuck: 0, NoHood_Fit: 1 });

const P = "/style-studio/previews/";
const none = (label) => ({ id: "none", label, image: `${P}none.svg`, ready: true });
const concept = (id, label, ext = "svg") => ({ id, label, image: `${P}${id}.${ext}`, ready: false });
const piece = (id, label, nodes, extra = {}) => ({
  id, label, image: `${P}${id}.svg`, ready: true, wear: { nodes }, ...extra,
});

export const WARDROBE_CATEGORIES = Object.freeze([
  {
    id: "tops", slot: "top", label: "Tops", short: "Tops",
    icon: `${P}rainbow-jacket.svg`,
    items: [
      none("No top"),
      piece("rainbow-jacket", "Rainbow Puffer Jacket", ["Rainbow_Jacket", "Rainbow_ZipperTab"]),
      piece("panda-jacket", "Panda Jacket", ["Panda_Jacket", "Panda_ZipperTab"]),
      concept("cloud-hoodie", "Cloud Hoodie"),
      concept("star-fleece", "Starlight Fleece"),
    ],
  },
  {
    id: "bottoms", slot: "bottom", label: "Bottoms", short: "Bottoms",
    icon: `${P}rainbow-pants.svg`,
    items: [
      none("No bottoms"),
      piece("rainbow-pants", "Rainbow Snow Pants", ["Rainbow_Pants"]),
      piece("panda-pants", "Panda Pants", ["Panda_Pants"]),
      concept("snow-skirt", "Snowbell Skirt"),
    ],
  },
  {
    id: "shoes", slot: "shoes", label: "Shoes", short: "Shoes",
    icon: `${P}rainbow-boots.svg`,
    items: [
      none("Bare paws"),
      // Boots tuck the pant legs in (pants morph BootsOn_Tuck).
      piece("rainbow-boots", "Rainbow Snow Boots", ["Rainbow_Boots"], { morphs: { BootsOn_Tuck: 1 } }),
      piece("panda-boots", "Panda Boots", ["Panda_Boots"], { morphs: { BootsOn_Tuck: 1 } }),
      concept("snow-sneakers", "Snow Sneakers"),
    ],
  },
  {
    id: "hats", slot: "hat", label: "Hats", short: "Hats",
    icon: `${P}rainbow-hood.svg`,
    items: [
      none("No hat"),
      // Goggles worn over a hood use their original (hood) fit.
      piece("rainbow-hood", "Rainbow Hood", ["Rainbow_Hood"], { morphs: { NoHood_Fit: 0 } }),
      piece("panda-hood", "Panda Hood", ["Panda_Hood"], { morphs: { NoHood_Fit: 0 } }),
      concept("star-beanie", "Star Beanie"),
      concept("cloud-earflap", "Cloud Earflaps"),
    ],
  },
  {
    id: "gloves", slot: "gloves", label: "Gloves", short: "Gloves",
    icon: `${P}rainbow-mittens.svg`,
    items: [
      none("Bare paws"),
      piece("rainbow-mittens", "Rainbow Mittens", ["Rainbow_Gloves"]),
      piece("panda-mittens", "Panda Mittens", ["Panda_Gloves"]),
    ],
  },
  {
    id: "suits", slot: "suit", label: "Suits", short: "Suits",
    icon: `${P}snow-suit.svg`,
    items: [
      none("No suit"),
      concept("snow-suit", "Star Snowsuit"),
      concept("candy-suit", "Candy Onesie"),
    ],
  },
  {
    id: "scarves", slot: "scarf", label: "Scarves", short: "Scarves",
    icon: `${P}marshmallow-scarf.svg`,
    items: [
      none("No scarf"),
      concept("marshmallow-scarf", "Marshmallow Scarf"),
      concept("frost-scarf", "Frost Knit Scarf"),
    ],
  },
  {
    id: "accessories", slot: "accessory", label: "Accessories", short: "Extras",
    icon: `${P}rainbow-goggles.svg`,
    items: [
      none("No accessories"),
      piece("rainbow-goggles", "Rainbow Goggles", ["Rainbow_Glasses"]),
      piece("panda-goggles", "Panda Goggles", ["Panda_Glasses"]),
      concept("heart-backpack", "Heart Backpack"),
      concept("star-bow", "Star Bow"),
    ],
  },
]);

export const WARDROBE_SLOTS = Object.freeze(WARDROBE_CATEGORIES.map(category => category.slot));

export function normalizeWardrobeCharacter(value) {
  return WARDROBE_CHARACTERS.some(character => character.id === value) ? value : DEFAULT_WARDROBE_CHARACTER;
}

export function findWardrobeItem(slot, itemId) {
  if (itemId == null || itemId === "none") return null;
  const category = WARDROBE_CATEGORIES.find(candidate => candidate.slot === slot);
  return category?.items.find(item => item.id === itemId) || null;
}

export function isReadyWardrobeItem(slot, itemId) {
  if (itemId == null || itemId === "none") return true;
  return !!findWardrobeItem(slot, itemId)?.ready;
}

/** How `item` is worn by `character`: { nodes } | { url } | null. */
export function wardrobeWearFor(item, character) {
  if (!item?.ready || !item.wear) return null;
  if (item.characters && !item.characters.includes(character)) return null;
  const wear = item.wear;
  if (wear.nodes || wear.url) return wear;
  return wear[character] || null;
}

export function isWardrobeItemAvailable(item, character) {
  if (!item || item.id === "none") return true;
  return !!wardrobeWearFor(item, character);
}

/** Every node name any catalog item can show (for any character). */
export const WARDROBE_NODE_NAMES = Object.freeze([...new Set(
  WARDROBE_CATEGORIES.flatMap(category => category.items.flatMap(item => {
    const wear = item.wear;
    if (!wear) return [];
    const variants = wear.nodes || wear.url ? [wear] : Object.values(wear);
    return variants.flatMap(variant => variant.nodes || []);
  })),
)]);

/** Every morph any catalog item drives; reset to 0 when not driven. */
export const WARDROBE_MORPH_NAMES = Object.freeze([...new Set([
  ...Object.keys(WARDROBE_MORPH_DEFAULTS),
  ...WARDROBE_CATEGORIES.flatMap(category => category.items.flatMap(item => Object.keys(item.morphs || {}))),
])]);

/**
 * Resolve a saved outfit into what to render for one character:
 * { nodes: Set<string>, urls: string[], morphs: {name: value} }.
 */
export function resolveWardrobe(outfit, character) {
  const nodes = new Set();
  const urls = [];
  const morphs = Object.fromEntries(WARDROBE_MORPH_NAMES.map(name => [name, WARDROBE_MORPH_DEFAULTS[name] ?? 0]));
  for (const slot of WARDROBE_SLOTS) {
    const item = findWardrobeItem(slot, outfit?.[slot]);
    const wear = wardrobeWearFor(item, character);
    if (!wear) continue;
    wear.nodes?.forEach(name => nodes.add(name));
    if (wear.url) urls.push(wear.url);
    Object.assign(morphs, item.morphs || {});
  }
  return { nodes, urls, morphs };
}
