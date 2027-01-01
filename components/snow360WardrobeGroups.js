/**
 * The small groups inside each circle of the Style Studio: "Hats & Hair" -> Hair, Hats, Beanies, Helmets, Bands.
 *
 * Group: { id, label, short, picture, has, guests }
 *   label    the heading of the open group; `short` stands under its round picture.
 *   picture  the item whose picture the group shows.
 *   has      (id, slot) => is this item in the group? Most clothes are found by the end of their name, so the
 *            next "…-hair" or "…-boots" is sorted in by itself. An item can be in two groups (a hood with hair).
 *   guests   [category id, has]: things of another circle that people look for here too, such as the hoodies that are
 *            worn over a top and have their own place in "Scarves & Capes". They stay worn in their own slot.
 * tests/snow360WardrobeGroups.test.mjs says when a new item is in no group.
 */
import { WARDROBE_CATEGORIES, wardrobeCategorySlots, wardrobeItemSlot } from "./snow360WardrobeCatalog.js";

const ends = (...ends) => new RegExp(`-(${ends.join("|")})$`);
const named = (pattern, more = "", not = "") => {
  const also = new Set(more.split(" ")), never = new Set(not.split(" "));
  return id => (pattern.test(id) && !never.has(id)) || also.has(id);
};
const group = (id, label, short, picture, has, guests = null) => Object.freeze({ id, label, short, picture, has, guests });
const ARMOUR_TOP = /^(dream|prism)-\w+-top$/;

const GROUPS = {
  tops: [
    group("tees", "Tees & Tanks", "Tees", "surfdream-flamingo-tee", named(ends("tee", "tank", "shirt", "polo"), "chameleon-spike-top bubblegum-top sugar-punk-top cyberdream-top")),
    group("hoodies", "Hoodies", "Hoodies", "strawberry-hoodie", named(ends("hoodie")), ["scarves", named(ends("hoodie"))]),
    group("jackets", "Jackets & Coats", "Jackets", "rainbow-jacket", named(ends("jacket", "coat", "raincoat", "fleece"), "vaporwave-aviator racer-vest"), ["scarves", named(ends("jacket"))]),
    group("knits", "Cardigans & Vests", "Cardigans", "mushroom-cardigan", named(ends("cardigan", "bolero", "vest"), "", "racer-vest")),
    group("corsets", "Corsets & Dress Tops", "Corsets", "rose-ribbon-top", named(ends("corset"), "rose-ribbon-top crimson-ribbon-top demonette-princess-top strawberry-dress-top ribbon-doll-top golden-maiden-top")),
    group("armour", "Jewel & Cloud Armour", "Armour", "prism-royal-top", named(ARMOUR_TOP)),
  ],
  bottoms: [
    group("shorts", "Shorts", "Shorts", "strawberry-shorts", named(ends("shorts"))),
    group("pants", "Long Pants", "Pants", "rainbow-pants", named(ends("pants"))),
  ],
  skirts: [
    group("frills", "Frilly Skirts", "Frills", "rose-ribbon-skirt", named(/frill/, "pastel-tutu pink-midnight-skirt rose-ribbon-skirt crimson-ribbon-skirt ribbon-doll-skirt demonette-princess-skirt crusader-skirt")),
    group("smooth", "Smooth & Pleated Skirts", "Pleats", "golden-maiden-skirt", named(/^$/, "snow-skirt candy-skirt scarlet-rose-skirt raven-gown-skirt golden-maiden-skirt")),
    group("jewels", "Jewel Skirts", "Jewels", "prism-royal-skirt", named(/^prism-/)),
  ],
  legwear: [
    group("leggings", "Leggings", "Leggings", "strawberry-leggings", (id, slot) => slot === "legs"),
    group("socks", "Socks", "Socks", "star-socks", named(ends("socks"))),
    group("warmers", "Leg Warmers", "Warmers", "candy-leg-spirals", named(ends("warmers", "spirals"))),
    group("guards", "Leg Guards & Pads", "Guards", "prism-royal-leg-guards", named(ends("guards", "pads"))),
    group("ankles", "Ankle Cuffs & Straps", "Ankles", "tide-bubble-ankles", named(ends("ankles", "cuffs"))),
  ],
  shoes: [
    group("boots", "Boots", "Boots", "rainbow-boots", named(ends("boots"))),
    group("sneakers", "Sneakers", "Sneakers", "surfdream-dolphin-sneakers", named(ends("sneakers"), "bubblegum-shoes durian-shoes dream-cloud-shoes dream-candy-shoes dream-neon-shoes")),
    group("heels", "Heels & Platforms", "Heels", "prism-royal-shoes", named(/^prism-/, "rose-ribbon-shoes crimson-ribbon-shoes ribbon-doll-shoes")),
    group("slippers", "Slippers & Sandals", "Slippers", "popgirl-tuft-slippers", named(ends("slippers", "sandals"))),
  ],
  hats: [
    group("hair", "Hair", "Hair", "crimson-ribbon-hair", named(ends("hair"), "bunny-aviator-hood festive-demon-hat")),
    group("hats", "Hats & Caps", "Hats", "strawberry-hat", named(ends("hat", "cap", "beret"), "", "axolotl-hat")),
    group("beanies", "Beanies & Hoods", "Beanies", "wave-pom-beanie", named(ends("hood", "beanie", "balaclava", "earflap"), "axolotl-hat")),
    group("helmets", "Helmets", "Helmets", "cherry-helmet", named(ends("helmet"))),
    group("bands", "Headbands & Visors", "Bands", "bow-diadem", named(ends("diadem", "headset", "hairpin", "visor")), ["accessories", named(ends("headband", "clips"))]),
  ],
  gloves: [
    group("gloves", "Mittens & Gloves", "Mittens", "rainbow-mittens", named(ends("mittens", "gloves"), "", "dream-cloud-gloves dream-candy-gloves dream-neon-gloves prism-crystal-gloves prism-aurora-gloves prism-glass-gloves prism-ruby-gloves prism-jewel-gloves prism-royal-gloves")),
    group("guards", "Arm Guards", "Guards", "prism-royal-gloves", named(/^(dream|prism)-|-guards$/)),
    group("cuffs", "Cuffs & Sleeves", "Cuffs", "crimson-ribbon-sleeves", named(ends("sleeves", "cuffs", "wristbands"))),
  ],
  suits: [
    group("dresses", "Dresses & Kimonos", "Dresses", "pearl-tide-dress", named(ends("dress", "sundress", "ballgown", "kimono"))),
    group("overalls", "Overalls", "Overalls", "tiny-star-overalls", named(ends("overall", "overalls"), "strawberry-picnic-bloom")),
    group("suits", "Suits & Onesies", "Suits", "bunny-aviator-suit", named(ends("suit", "onesie", "sailor"), "turbo-teal-vest")),
  ],
  scarves: [
    group("scarves", "Scarves & Collars", "Scarves", "marshmallow-twist-scarf", named(ends("scarf", "tie", "collar"))),
    group("capes", "Capes", "Capes", "golden-maiden-cape", named(ends("cape"))),
    group("jackets", "Hoodies & Jackets to Layer", "Jackets", "sugar-punk-jacket", named(ends("jacket", "hoodie", "sleeves"))),
    group("shoulders", "Shoulder Pads", "Shoulders", "prism-royal-shoulders", named(ends("shoulders"))),
  ],
  accessories: [
    group("glasses", "Glasses & Goggles", "Glasses", "heart-glasses", (id, slot) => slot === "accessory"),
    group("necklaces", "Necklaces", "Necklaces", "candy-necklace", (id, slot) => slot === "necklace"),
    group("belts", "Belts & Bows", "Belts", "star-bow", (id, slot) => slot === "belt"),
    group("bags", "Bags & Backpacks", "Bags", "heart-backpack", (id, slot) => slot === "bag", ["held", named(ends("bag"))]),
    group("ears", "Horns, Ears & Clips", "Horns", "axolotl-headband", (id, slot) => slot === "horns" || slot === "ears"),
    group("wings", "Wings", "Wings", "festive-demon-wings", (id, slot) => slot === "wings"),
  ],
  held: [
    group("treats", "Treats", "Treats", "held-ice-cream", named(ends("mug", "cream"))),
    group("buddies", "Little Friends", "Friends", "held-plush", named(ends("plush", "hammerhead"))),
    group("bags", "Handbags", "Bags", "held-bag", named(ends("bag"))),
    group("beach", "Beach", "Beach", "held-pool-ring", named(ends("board", "ring"))),
    group("play", "Wands & Play", "Play", "held-heart-wand", named(ends("wand", "snowball", "flag", "balloon", "lantern"))),
  ],
};

const inGroup = (category, has) => category.items.filter(item => item.id !== "none" && has(item.id, wardrobeItemSlot(category, item)));
/** Guests carry the slot of their own circle with them, so they are put on and taken off there. */
const guestsFrom = ([id, has]) => {
  const home = WARDROBE_CATEGORIES.find(category => category.id === id);
  return inGroup(home, has).map(item => Object.freeze({ ...item, slot: wardrobeItemSlot(home, item) }));
};
const known = new Map();
/** The groups of a category with their items, each `{ id, label, short, image, items }`; none for the friend's colours. */
export function wardrobeGroups(category) {
  if (!category) return [];
  if (!known.has(category.id)) known.set(category.id, (GROUPS[category.id] ?? []).map(({ has, picture, guests, ...rest }) => ({
    ...rest, image: category.items.find(item => item.id === picture)?.image,
    items: inGroup(category, has), guests: guests ? guestsFrom(guests) : [],
  })));
  return known.get(category.id);
}

/** What a category shows: everything, kind by kind, or one group. What is in no group comes last. */
export function wardrobeShelf(category, groupId = null) {
  const groups = wardrobeGroups(category), one = groups.find(({ id }) => id === groupId);
  const none = category.items.filter(({ id }) => id === "none");
  if (one) return [...none, ...one.items, ...one.guests];
  return [...new Set([...none, ...groups.flatMap(({ items }) => items), ...category.items])];
}

/**
 * The slots that "nothing" empties: what is worn of the open group, so "No glasses" leaves the necklace on.
 * A category with a single slot always empties that one: "No hat" among the hair takes off a helmet, too.
 */
export function wardrobeWornSlots(category, groupId, outfit) {
  const one = wardrobeGroups(category).find(({ id }) => id === groupId), slots = wardrobeCategorySlots(category);
  const shown = [...one?.items ?? [], ...one?.guests ?? []].filter(item => outfit?.[wardrobeItemSlot(category, item)] === item.id);
  const whole = one && slots.length > 1 ? [] : slots.filter(slot => outfit?.[slot]);
  return [...new Set([...whole, ...shown.map(item => wardrobeItemSlot(category, item))])];
}
