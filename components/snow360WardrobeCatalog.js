/**
 * SNOW360 Style Studio wardrobe catalog (data-driven).
 *
 * Add clothes by adding entries here; no other code needs to change.
 *
 * Category: { id, slot, slots?, label, short, icon, items }
 *   `slot` is the key saved in localStorage (one item per slot).
 *   `slots` (optional) lists every slot of a layered category, e.g. Legwear:
 *   tights, socks and leg warmers are separate slots worn together, all in one
 *   tab. Its items name their own `slot`; its "none" item clears all of them.
 *
 * Item: { id, label, image, ready, slot?, note?, wear?, characters?, morphs?, hides? }
 *   id          unique inside its category. "none" = empty slot.
 *   slot        the item's slot in a layered category (default: category.slot).
 *   ready       false = lookbook concept only (cannot be equipped).
 *   characters  optional list of character ids that can wear it. Omit = all.
 *   cropped     a top whose hem ends above the waist: its morphs don't fit `waist` items.
 *   waist       a garment GLB worn on the waist (belt): fitted ignoring `cropped` tops.
 *   hides       optional slot names this item covers; their items aren't shown.
 *   overGoggles a cap: goggles worn over the eyes go under its edge (snow360Goggles.js).
 *   aboveGoggles a wide hat: goggles are worn under it, never on it.
 *   overBoots   wide, long trousers: high boots end inside them, this many metres above the ground.
 *   morphs      optional { MorphName: value } applied to every *visible*
 *               wardrobe mesh that has that morph while this item is worn.
 *               Values when no item sets them: WARDROBE_MORPH_DEFAULTS, else 0.
 *   wear        how the item is worn, either for every character:
 *                 { nodes: ["Mesh_A", "Mesh_B"] }  meshes inside the character's
 *                   wardrobe GLB (the source file). The game loads them as a
 *                   garment of their own, /models/friends/<id>-<character>.glb;
 *                   run tools/character/split_friends.mjs after a change.
 *                 { url: "/models/x.glb" }  a separate skinned garment GLB,
 *                   bound to the character's own skeleton (same bone names).
 *                 { held: "/models/held/x.glb" }  a held item: follows the right
 *                   paw, stays upright like in the idle pose; the balloon floats.
 *               or per character: { "alien-cat": {nodes|url}, "alien-bear": {...} }
 *               (e.g. a hood fitted to each head).
 *
 * Every wardrobe GLB (alien-<character>-wardrobe.glb) contains both outfits, each fitted to that character
 * (the hood is per head), under the same node names, so the shared
 * `nodes` form works for every character (the penguin's hoods are closed,
 * with no ear holes).
 */

import { pieceFile } from "./snow360FriendFiles.js";
import { WARDROBE_ARM_MORPHS, WARDROBE_BELT_MORPHS, WARDROBE_CAPE_MORPHS, WARDROBE_HOODIE_MORPHS, WARDROBE_ROOM } from "./snow360WardrobeRoom.js";
import { gogglesFit } from "./snow360Goggles.js";

export const WARDROBE_CHARACTERS = Object.freeze([
  Object.freeze({ id: "alien-cat", label: "Alien Cat", short: "Cat", icon: "🐱" }),
  Object.freeze({ id: "alien-bear", label: "Alien Bear", short: "Bear", icon: "🐻" }),
  // Same rig, clips and wardrobe node names as the cat (hoods fitted to its head).
  Object.freeze({ id: "alien-penguin", label: "Alien Penguin", short: "Penguin", icon: "🐧" }),
  // Built from the penguin (same head, rig, clips and wardrobe node names) with their own ears,
  // nose and (kangaroo) tail. Hoods are the penguin's closed ones; the ears poke through.
  Object.freeze({ id: "alien-koala", label: "Alien Koala", short: "Koala", icon: "🐨" }),
  Object.freeze({ id: "alien-kangaroo", label: "Alien Kangaroo", short: "Roo", icon: "🦘" }),
  Object.freeze({ id: "alien-tiger", label: "Alien Tiger", short: "Tiger", icon: "🐯" }),
  // Built from the bear (same head, body, rig, clips and wardrobe node names) with long ears to the sides and curly wool.
  Object.freeze({ id: "alien-lamb", label: "Alien Lamb", short: "Lamb", icon: "🐑" }),
]);

/**
 * Characters without fitted garment GLBs of their own borrow another character's:
 * `head` for everything fitted to the head/body (same head as the penguin), `legs` for
 * legwear and shoes (same legs and feet as the cat; the penguin's are built on flipper feet),
 * `own` for what everybody else has a file of their own for (the lamb has the bear's head and body),
 * `made` are the pieces that it has files of its own for (tools/character/lamb_hoods.mjs: no holes for a bear's ears).
 */
export const WARDROBE_FITTED_FROM = Object.freeze({
  "alien-koala": Object.freeze({ head: "penguin", legs: "cat" }),
  "alien-kangaroo": Object.freeze({ head: "penguin", legs: "cat" }),
  "alien-tiger": Object.freeze({ head: "penguin", legs: "cat" }),
  "alien-lamb": Object.freeze({ head: "bear", legs: "bear", own: "bear", made: Object.freeze(["cherry-chalet-balaclava", "aqua-velocity-helmet"]) }),
});
const LEG_SLOTS = ["legs", "socks", "legwarmers"];
export const DEFAULT_WARDROBE_CHARACTER = "alien-cat";

/**
 * Morph values used when no equipped item sets them.
 * NoHood_Fit: shape key (to be added in Blender) on the ski glasses that
 * shrinks the strap onto the bare head. It is 1 by default and every hood
 * sets it to 0, so the glasses sit on the hood when one is worn. Until the
 * shape key exists in the GLB this does nothing.
 */
export const WARDROBE_MORPH_DEFAULTS = Object.freeze({ BootsOn_Tuck: 0, Feet_Tuck: 0, NoHood_Fit: 1, OverEyes_Fit: 0 });

/**
 * Fit morphs where only the outermost worn garment counts: the first name in a group
 * that an equipped item sets wins, the rest are zeroed. The tutu has one fit per layer
 * it can sit over (its basis fits the bare body).
 */
/**
 * Legwear fit morphs set by items whose catalog entries are maintained elsewhere (slot:id -> morphs),
 * applied like the item's own `morphs`. None at the moment: the Pastel Sailor swimsuit has a
 * closed back (only a round tail opening), so it no longer drives UnderSailor_Fit.
 */
export const WARDROBE_LEGWEAR_FIT_MORPHS = Object.freeze({});

/**
 * How much more room thick clothes need (slot:id -> [over chest and waist, round the neck, on the back]; 1 = about 4 cm),
 * on top of their ShirtOn_Fit. The Heart Backpack and the Star Bow follow the first number (BulkyOn_Fit), the Frost Knit
 * Scarf the second (CollarOn_Fit), the bow also the third (BackOn_Fit), so straps, sash and loops lie on puffy jackets,
 * fluffy collars and wings instead of sinking in.
 */
export const WARDROBE_THICK_CLOTHES = Object.freeze({
  "top:star-fleece": [0.2, 1], "suit:snow-suit": [0.2, 1], "top:jackfruit-hoodie": [1.35, 1.4], "top:chameleon-spike-top": [0.5, 0.5],
  "top:rainbow-jacket": [1.2, 1], "top:panda-jacket": [1.2, 1], "top:biker-jacket": [0.3, 1], "top:candy-vest": [0.9, 0.5],
  "top:strawberry-hoodie": [0.5, 1.4], "top:rainbow-hoodie": [1.2, 1.8], "top:icecream-hoodie": [0.5, 1.4], "top:halloween-hoodie": [0.3, 1.4], "top:leopard-hoodie": [0.3, 0.7],
  "top:strawberry-dress-top": [0.5, 0.8], "top:cherry-bow-bolero": [0.4, 0.8], "top:cherry-cardigan": [0.2, 0.6], "top:puffbeard-coat": [0.2, 0.6],
  "suit:candy-onesie": [1.3, 1], "suit:cherry-chalet-suit": [1.1, 0.8], "suit:starfall-overalls": [1.4, 0.5], "suit:pastel-sailor": [1, 0.6], "suit:titan-suit": [0.9, 0.5],
  "suit:pearl-tide-dress": [1, 1], "suit:nautical-doll-dress": [0.8, 0], "suit:lily-pond-dress": [0.5, 0.4], "suit:sakura-kimono": [1.6, 0.6], "suit:crimson-blossom-kimono-dress": [1.2, 0.4],
  "wings:festive-demon-wings": [0, 0, 1], "wings:demonette-princess-wings": [0, 0, 1],
  "scarf:golden-maiden-cape": [0.7, 0, 1],
});

export const WARDROBE_EXCLUSIVE_MORPHS = Object.freeze([
  Object.freeze(["ShirtOn_Fit", "SnowPantsOn_Fit", "ShortsOn_Fit"]),
]);

const P = "/style-studio/previews/";
const none = (label) => ({ id: "none", label, image: `${P}none.svg`, ready: true });
const concept = (id, label, ext = "svg") => ({ id, label, image: `${P}${id}.${ext}`, ready: false });
const piece = (id, label, nodes, extra = {}) => ({
  id, label, image: `${P}${id}.webp`, ready: true, wear: { nodes }, ...extra,
});
/** A held item in the right paw: `/models/held/<id>.glb` (unskinned, follows the paw). */
const held = (id, label) => ({ id, label, image: `${P}${id}.webp`, ready: true, wear: { held: `/models/held/${id}.glb` } });
/** A separate garment GLB on the shared rig: `/models/<id>.glb`. */
const garment = (id, label, extra = {}) => ({
  id, label, image: `${P}${id}.webp`, ready: true, wear: { url: `/models/${id}.glb` }, ...extra,
});
/** One garment GLB per character, `/models/<id>-<cat|bear|penguin>.glb` (koala/kangaroo borrow, see WARDROBE_FITTED_FROM); the card shows the cat icon. */
const fittedGarment = (id, label, extra = {}) => ({
  id, label, image: `${P}${id}-cat.webp`, ready: true,
  wear: Object.fromEntries(WARDROBE_CHARACTERS.map(({ id: character }) => {
    const from = WARDROBE_FITTED_FROM[character];
    const legs = LEG_SLOTS.includes(extra.slot) || !!extra.morphs?.Feet_Tuck;
    const fit = from && !from.made?.includes(id) ? (legs ? from.legs : from.head) : character.replace("alien-", "");
    return [character, { url: `/models/${id}-${fit}.glb` }];
  })),
  ...extra,
});

/** Like fittedGarment, but every character has its own file, `/models/<id>-<character>.glb` (ear holes and straps differ per head, so nothing is borrowed). */
const ownFittedGarment = (id, label, extra = {}) => ({
  id, label, image: `${P}${id}-cat.webp`, ready: true,
  wear: Object.fromEntries(WARDROBE_CHARACTERS.map(({ id: character }) => [
    character, { url: `/models/${id}-${(!WARDROBE_FITTED_FROM[character]?.made?.includes(id) && WARDROBE_FITTED_FROM[character]?.own) || character.replace("alien-", "")}.glb` },
  ])),
  ...extra,
});

export const WARDROBE_CATEGORIES = Object.freeze([
  {
    id: "tops", slot: "top", label: "Tops", short: "Tops",
    icon: `${P}rainbow-jacket.webp`,
    items: [
      none("No top"),
      // Tops and bottoms set the tutu's fit morph so it sits over them (see WARDROBE_EXCLUSIVE_MORPHS).
      piece("base-tee", "Starry Plush Tee", ["Base_Top"], { morphs: { ShirtOn_Fit: 1 } }),
      // One garment GLB for all three characters (shared rig). Sheer lace panels (LP_Lace, alpha
      // blend); its hem tucks into snow pants / shorts via PantsOn_Fit (set by those bottoms).
      garment("lace-polo", "Lace Stripe Polo", { morphs: { ShirtOn_Fit: 1 } }),
      // Crop tanks: one GLB each for all three characters, no shape keys of their own. They count
      // as a worn top (ShirtOn_Fit: necklaces sit over them), but `cropped`: the hem ends above the
      // waist, so the belt (`waist`) fits the shorts / pants (or bare waist) under them instead.
      garment("pink-punk-tank", "Pink Punk Crop Tank", { morphs: { ShirtOn_Fit: 1 }, cropped: true }),
      garment("white-tank", "Ice Cream Swirl Tank", { morphs: { ShirtOn_Fit: 1 }, cropped: true }),
      // Pink Midnight Ruffles tee: one GLB for all three characters, no shape keys of its own.
      // A full-length tee like the Starry Plush Tee, so it sets the same ShirtOn_Fit.
      garment("pink-midnight-tee", "Pink Midnight Tee", { morphs: { ShirtOn_Fit: 1 } }),
      // Candy-necklace bead vest: one GLB for all three characters, rigid beads, no shape keys.
      garment("candy-vest", "Candy Bead Vest", { cropped: true }),
      // Cloud Hoodie (sky cloud fleece, hood lying down with golden cloud lining, drawstrings,
      // kangaroo pocket) and Star Biker
      // Jacket (lilac leather, shoulder spikes, studs, belt): one GLB each for all three characters.
      // Their hems sit over snow pants / shorts via PantsOn_Fit (set by those bottoms).
      garment("cloud-hoodie", "Cloud Hoodie", { morphs: { ShirtOn_Fit: 1 } }),
      // Cropped, but thick leather with a studded belt at the hem: skirts are hidden like with the puffers.
      garment("biker-jacket", "Star Biker Jacket", { morphs: { ShirtOn_Fit: 1 }, hides: ["skirt"] }),
      // Vaporwave Aviator Jacket (glossy wave-and-star print, fluffy collar, lilac rib cuffs and hem,
      // flap pockets): one GLB for all characters (shared rig), no shape keys. Skirts are hidden.
      garment("vaporwave-aviator", "Vaporwave Aviator Jacket", { morphs: { ShirtOn_Fit: 1 }, hides: ["skirt"] }),
      // Captain Puffbeard: the coat carries its own belt and shirt front, so it is worn alone in the top slot;
      // the white shirt is for wearing without the coat. One GLB each for all characters (fitted to the cat).
      garment("puffbeard-coat", "Captain Puffbeard Coat", { morphs: { ShirtOn_Fit: 1 }, hides: ["skirt"] }),
      garment("puffbeard-shirt", "Puffbeard Pirate Shirt", { morphs: { ShirtOn_Fit: 1 } }),
      // Neon Lime Racer Vest (glossy quilted puffer, mesh shoulder yokes, zipper): one GLB for all three
      // characters (shared rig). Long puffer hem, so a skirt is hidden like with the puffers.
      garment("racer-vest", "Neon Lime Racer Vest", { morphs: { ShirtOn_Fit: 1 }, hides: ["skirt"] }),
      // Lilac Cherry Cardigan (knit, embroidered cherries, crochet scallops, white embroidered bows with
      // cherry knots, pink pearl buttons): one GLB for all characters (shared rig); its body morphs
      // (Wave_Round, Shoulder_Lift_01-07) follow the body's keys by name.
      garment("cherry-cardigan", "Lilac Cherry Cardigan", { morphs: { ShirtOn_Fit: 1 } }),
      // Mushroom Meadow Cardigan (cream cable knit, pink/yellow patches, 3D mushrooms and leaves, vine collar,
      // snug green cuffs at the paws): one GLB for all characters (fitted to the cat); body morphs follow by name.
      garment("mushroom-cardigan", "Mushroom Meadow Cardigan", { morphs: { ShirtOn_Fit: 1 } }),
      // Cherry Bow Bolero (pink felt, white plush collar with a cherry red stripe, bow, plush buttons, cherry patch).
      garment("cherry-bow-bolero", "Cherry Bow Bolero", { morphs: { ShirtOn_Fit: 1 } }),
      garment("daisy-buttercup-cardigan", "Daisy Buttercup Cardigan", { morphs: { ShirtOn_Fit: 1 } }),
      // Scarlet Rose corset (candy lilac print, lacing, belt): one GLB for all characters (fitted to the cat).
      garment("scarlet-rose-corset", "Scarlet Rose Corset", { morphs: { ShirtOn_Fit: 1 }, cropped: true }),
      // Raven Gown corset (black + chrome piping, V neck) with lace-cuffed sleeves: one GLB for all characters (fitted to the cat).
      garment("raven-gown-corset", "Raven Gown Corset", { morphs: { ShirtOn_Fit: 1 }, cropped: true }),
      // Rose Ribbon dress top (rose lace print, off-shoulder frill, ribbon bow): one GLB for all characters (fitted to the cat).
      garment("rose-ribbon-top", "Rose Ribbon Dress Top", { morphs: { ShirtOn_Fit: 1 }, cropped: true }),
      // Crimson Ribbon Maid set (tools/wardrobe/crimson_ribbon.mjs), after the user's model: one GLB each for all characters.
      garment("crimson-ribbon-top", "Crimson Ribbon Maid Top", { morphs: { ShirtOn_Fit: 1 }, cropped: true }),
      // Demonette Princess top (purple lace, frills, ribbon bow): one GLB for all characters (fitted to the cat).
      garment("demonette-princess-top", "Demonette Princess Top", { morphs: { ShirtOn_Fit: 1 }, cropped: true }),
      // Clear yellow vinyl raincoat, hood up (alpha-blended film, mushroom + raindrop print).
      garment("sunny-kitten-raincoat", "Sunny Kitten Raincoat", { morphs: { ShirtOn_Fit: 1, NoHood_Fit: 0 }, hides: ["hat"] }),
      // Themed full outfits (top + shorts + hood sets), one GLB each for all three characters.
      // The hoodies cover the hips like the puffers, so a skirt is hidden while one is worn.
      // Strawberry, rainbow, ice cream and Halloween: hood up and attached, one GLB per character
      // (/models/<id>-<cat|bear|penguin>.glb); they hide hats. Leopard keeps its folded-down hood.
      fittedGarment("strawberry-hoodie", "Strawberry Hoodie", { morphs: { ShirtOn_Fit: 1, NoHood_Fit: 0 }, hides: ["skirt", "hat"] }),
      fittedGarment("rainbow-hoodie", "Fluffy Rainbow Hoodie", { morphs: { ShirtOn_Fit: 1, NoHood_Fit: 0 }, hides: ["skirt", "hat"] }),
      fittedGarment("icecream-hoodie", "Ice Cream Hoodie", { morphs: { ShirtOn_Fit: 1, NoHood_Fit: 0 }, hides: ["skirt", "hat"] }),
      garment("leopard-hoodie", "Leopard Crop Hoodie", { morphs: { ShirtOn_Fit: 1 }, cropped: true, hides: ["skirt"] }),
      fittedGarment("halloween-hoodie", "Halloween Bat Hoodie", { morphs: { ShirtOn_Fit: 1, NoHood_Fit: 0 }, cropped: true, hides: ["skirt", "hat"] }),
      garment("hawaiian-shirt", "Hawaiian Flower Shirt", { morphs: { ShirtOn_Fit: 1 } }),
      // Strawberry Frill Dress bodice (lace capelet, bow); wear it with the Strawberry Frill Skirt.
      garment("strawberry-dress-top", "Strawberry Frill Dress Top", { morphs: { ShirtOn_Fit: 1 }, cropped: true }),
      // Pink Checkered Knit Vest: black/white checker knit crop vest with pink rib bands (all characters; same torso fit).
      fittedGarment("pink-checkered-vest", "Pink Checkered Knit Vest", { morphs: { ShirtOn_Fit: 1 }, cropped: true }),
      // Claw Star Shirt: striped arcade shirt with red collar, star-lined button placket and embroidered badges
      // (claw and crystals on the back). One GLB for all characters; its hem sits over snow pants / shorts via PantsOn_Fit.
      garment("claw-star-shirt", "Claw Star Shirt", { morphs: { ShirtOn_Fit: 1 } }),
      // Long puffer jackets cover the hips, so a skirt is hidden while one is worn.
      piece("rainbow-jacket", "Rainbow Puffer Jacket", ["Rainbow_Jacket", "Rainbow_ZipperTab"], { hides: ["skirt"] }),
      piece("panda-jacket", "Panda Jacket", ["Panda_Jacket", "Panda_ZipperTab"], { hides: ["skirt"] }),
      // Starlight set and Cloud set (tools/wardrobe/new_looks.mjs): one GLB each for all characters; their fluff is grown by the game (snow360GarmentFur.js).
      garment("star-fleece", "Starlight Fleece", { morphs: { ShirtOn_Fit: 1 } }),
      // Durian Candy outfit (tools/wardrobe/durian_candy.mjs): every piece by itself; the spikes lie down under skirts and bags.
      garment("jackfruit-hoodie", "Jackfruit Hoodie", { morphs: { ShirtOn_Fit: 1 } }),
      garment("chameleon-spike-top", "Chameleon Spike Top", { morphs: { ShirtOn_Fit: 1 } }),
      // Golden Maiden set (tools/wardrobe/golden_maiden.mjs): loose pieces that go with every other style.
      // Floating Bubblegum Streetwear: short tee with soft spikes; it ends above the waist of the wide pants.
      garment("bubblegum-top", "Bubblegum Flower Tee", { morphs: { ShirtOn_Fit: 1 }, cropped: true }),
      // Pastel Ribbon Doll (tools/wardrobe/ribbon_doll.mjs): corset with a lace yoke; the cardigan of the set is a scarf, so it goes over any top.
      garment("ribbon-doll-top", "Ribbon Doll Corset", { morphs: { ShirtOn_Fit: 1 }, cropped: true }),
      // Pastel Daydream Sports (tools/wardrobe/daydream_sports.mjs): a huge glass bubble print on the hoodie and the leggings.
      garment("daydream-hoodie", "Daydream Bubble Hoodie", { morphs: { ShirtOn_Fit: 1 } }),
      // Neon Sugar Punk (tools/wardrobe/neon_sugar_punk.mjs): rainbow foil, graffiti patches, neon straps, silver spikes and chains.
      garment("sugar-punk-top", "Sugar Punk Neon Tank", { morphs: { ShirtOn_Fit: 1 }, cropped: true }),
      // Pastel Cyberdream (tools/wardrobe/pastel_cyberdream.mjs): the clear sleeves of the set are a scarf, so they go over any top.
      garment("cyberdream-top", "Cyberdream Pixel Tank", { morphs: { ShirtOn_Fit: 1 }, cropped: true }),
      // Neon Daydream in three looks (tools/wardrobe/neon_daydream.mjs): Cloud Dream, Glass Candy, Neon Signs, each with eight loose items; the shoulder pads are a scarf, so they go over any top.
      garment("dream-cloud-top", "Cloud Dream Armour Top", { morphs: { ShirtOn_Fit: 1 }, cropped: true }),
      garment("dream-candy-top", "Glass Candy Armour Top", { morphs: { ShirtOn_Fit: 1 }, cropped: true }),
      garment("dream-neon-top", "Neon Signs Armour Top", { morphs: { ShirtOn_Fit: 1 }, cropped: true }),
      // Pastel Prism Guardian in six looks (tools/wardrobe/pastel_prism.mjs): pastel Rainbow Crystal, Stained Glass, Magic Jewel and strong Aurora Crystal, Ruby Glass, Royal Jewel, each with eight loose items; the shoulder guards are a scarf, so they go over any top.
      garment("prism-crystal-top", "Crystal Armour", { morphs: { ShirtOn_Fit: 1 }, cropped: true }),
      garment("prism-aurora-top", "Aurora Armour", { morphs: { ShirtOn_Fit: 1 }, cropped: true }),
      garment("prism-glass-top", "Stained Glass Armour", { morphs: { ShirtOn_Fit: 1 }, cropped: true }),
      garment("prism-ruby-top", "Ruby Glass Armour", { morphs: { ShirtOn_Fit: 1 }, cropped: true }),
      garment("prism-jewel-top", "Magic Jewel Armour", { morphs: { ShirtOn_Fit: 1 }, cropped: true }),
      garment("prism-royal-top", "Royal Jewel Armour", { morphs: { ShirtOn_Fit: 1 }, cropped: true }),
      // Pink Tide Graffiti in three looks (tools/wardrobe/pink_tide.mjs): Pink Wave Mural, Bubble Graffiti, Sea Monster Party.
      garment("tide-wave-tee", "Pink Wave Tee", { morphs: { ShirtOn_Fit: 1 }, cropped: true }),
      garment("tide-bubble-tee", "Bubble Graffiti Tee", { morphs: { ShirtOn_Fit: 1 }, cropped: true }),
      garment("tide-monster-tee", "Sea Monster Tee", { morphs: { ShirtOn_Fit: 1 }, cropped: true }),
      // Pink Surf Daydream in three looks (tools/wardrobe/surf_daydream.mjs).
      garment("surfdream-dolphin-tee", "Dolphin Dream Tee", { morphs: { ShirtOn_Fit: 1 }, cropped: true }),
      garment("surfdream-flamingo-tee", "Flamingo Pool Tee", { morphs: { ShirtOn_Fit: 1 }, cropped: true }),
      garment("surfdream-pearl-tee", "Mermaid Pearl Tee", { morphs: { ShirtOn_Fit: 1 }, cropped: true }),
      // Pink Graffiti Pop Girl in three looks (tools/wardrobe/pop_girl.mjs).
      garment("popgirl-art-jacket", "Pop Art Jacket", { morphs: { ShirtOn_Fit: 1 }, cropped: true }),
      garment("popgirl-stage-jacket", "Pop Star Jacket", { morphs: { ShirtOn_Fit: 1 }, cropped: true }),
      garment("popgirl-tuft-jacket", "Tufted Graffiti Jacket", { morphs: { ShirtOn_Fit: 1 }, cropped: true }),
      // Pink Surf Pop (tools/wardrobe/surf_pop.mjs).
      garment("surfpop-soda-corset", "Cherry Soda Corset", { morphs: { ShirtOn_Fit: 1 }, cropped: true }),
      garment("surfpop-club-corset", "Retro Surf Corset", { morphs: { ShirtOn_Fit: 1 }, cropped: true }),
      garment("surfpop-shark-corset", "Bubblegum Shark Corset", { morphs: { ShirtOn_Fit: 1 }, cropped: true }),
      garment("golden-maiden-top", "Golden Maiden Top", { morphs: { ShirtOn_Fit: 1 } }),
    ],
  },
  {
    id: "bottoms", slot: "bottom", label: "Bottoms", short: "Bottoms",
    icon: `${P}rainbow-pants.webp`,
    items: [
      none("No bottoms"),
      // Skin-tight down to the ankles: UnderShorts_Fit sinks tights and socks under the skin where
      // they cover them; OverShorts_Fit lifts the leg warmers over the shorts' legs.
      piece("base-shorts", "Starry Plush Shorts", ["Base_Pants"], { morphs: { ShortsOn_Fit: 1, UnderShorts_Fit: 1, OverShorts_Fit: 1, PantsOn_Fit: 1 } }),
      // Their front sits below the tights' waist: UnderSnowPants_Fit tucks the tights' top in there.
      // PantsOn_Fit (shorts too) tucks the Lace Stripe Polo's hem into the waistband.
      piece("rainbow-pants", "Rainbow Snow Pants", ["Rainbow_Pants"], { morphs: { SnowPantsOn_Fit: 1, UnderSnowPants_Fit: 1, PantsOn_Fit: 1 } }),
      piece("panda-pants", "Panda Pants", ["Panda_Pants"], { morphs: { SnowPantsOn_Fit: 1, UnderSnowPants_Fit: 1, PantsOn_Fit: 1 } }),
      // Same fits on the other garments as the Starry Plush Shorts; boots tuck its legs (BootsOn_Tuck).
      garment("pink-punk-shorts", "Pink Punk Cargo Shorts", { morphs: { ShortsOn_Fit: 1, UnderShorts_Fit: 1, OverShorts_Fit: 1, PantsOn_Fit: 1 } }),
      // Full-outfit shorts (same fits as the cargo shorts).
      garment("strawberry-shorts", "Strawberry Frill Shorts", { morphs: { ShortsOn_Fit: 1, UnderShorts_Fit: 1, OverShorts_Fit: 1, PantsOn_Fit: 1 } }),
      garment("rainbow-shorts", "Fluffy Rainbow Shorts", { morphs: { ShortsOn_Fit: 1, UnderShorts_Fit: 1, OverShorts_Fit: 1, PantsOn_Fit: 1 } }),
      garment("icecream-shorts", "Ice Cream Waffle Shorts", { morphs: { ShortsOn_Fit: 1, UnderShorts_Fit: 1, OverShorts_Fit: 1, PantsOn_Fit: 1 } }),
      garment("leopard-shorts", "Leopard Cargo Shorts", { morphs: { ShortsOn_Fit: 1, UnderShorts_Fit: 1, OverShorts_Fit: 1, PantsOn_Fit: 1 } }),
      garment("halloween-shorts", "Halloween Chain Shorts", { morphs: { ShortsOn_Fit: 1, UnderShorts_Fit: 1, OverShorts_Fit: 1, PantsOn_Fit: 1 } }),
      garment("hawaiian-shorts", "Hawaiian Flower Shorts", { morphs: { ShortsOn_Fit: 1, UnderShorts_Fit: 1, OverShorts_Fit: 1, PantsOn_Fit: 1 } }),
      garment("jackfruit-shorts", "Jackfruit Shorts", { morphs: { ShortsOn_Fit: 1, UnderShorts_Fit: 1, OverShorts_Fit: 1, PantsOn_Fit: 1 } }),
      // Wide shimmering denim with folds that pile up on the shoes.
      garment("bubblegum-pants", "Bubblegum Shimmer Pants", { morphs: { SnowPantsOn_Fit: 1, UnderSnowPants_Fit: 1, PantsOn_Fit: 1 }, overBoots: 0.1 }),
      garment("sugar-punk-pants", "Sugar Punk Cargo Pants", { morphs: { SnowPantsOn_Fit: 1, UnderSnowPants_Fit: 1, PantsOn_Fit: 1 }, overBoots: 0.15 }),
      garment("cyberdream-shorts", "Cyberdream Biker Shorts", { morphs: { PantsOn_Fit: 1 } }),
      garment("tide-wave-shorts", "Pink Wave Shorts", { morphs: { ShortsOn_Fit: 1, PantsOn_Fit: 1 }, overBoots: 0.15 }),
      garment("tide-bubble-shorts", "Bubble Graffiti Shorts", { morphs: { ShortsOn_Fit: 1, PantsOn_Fit: 1 }, overBoots: 0.15 }),
      garment("tide-monster-shorts", "Sea Monster Shorts", { morphs: { ShortsOn_Fit: 1, PantsOn_Fit: 1 }, overBoots: 0.15 }),
      garment("surfdream-dolphin-shorts", "Dolphin Dream Shorts", { morphs: { ShortsOn_Fit: 1, PantsOn_Fit: 1 }, overBoots: 0.15 }),
      garment("surfdream-flamingo-shorts", "Flamingo Pool Shorts", { morphs: { ShortsOn_Fit: 1, PantsOn_Fit: 1 }, overBoots: 0.15 }),
      garment("surfdream-pearl-shorts", "Mermaid Pearl Shorts", { morphs: { ShortsOn_Fit: 1, PantsOn_Fit: 1 }, overBoots: 0.15 }),
      garment("popgirl-art-shorts", "Pop Art Shorts", { morphs: { ShortsOn_Fit: 1, PantsOn_Fit: 1 }, overBoots: 0.15 }),
      garment("popgirl-stage-shorts", "Pop Star Shorts", { morphs: { ShortsOn_Fit: 1, PantsOn_Fit: 1 }, overBoots: 0.15 }),
      garment("popgirl-tuft-shorts", "Tufted Graffiti Shorts", { morphs: { ShortsOn_Fit: 1, PantsOn_Fit: 1 }, overBoots: 0.15 }),
      garment("surfpop-soda-shorts", "Cherry Soda Shorts", { morphs: { ShortsOn_Fit: 1, PantsOn_Fit: 1 }, overBoots: 0.15 }),
      garment("surfpop-club-shorts", "Retro Surf Shorts", { morphs: { ShortsOn_Fit: 1, PantsOn_Fit: 1 }, overBoots: 0.15 }),
      garment("surfpop-shark-shorts", "Bubblegum Shark Shorts", { morphs: { ShortsOn_Fit: 1, PantsOn_Fit: 1 }, overBoots: 0.15 }),
      garment("dream-cloud-shorts", "Cloud Dream Shorts", { morphs: { PantsOn_Fit: 1 } }),
      garment("dream-candy-shorts", "Glass Candy Shorts", { morphs: { PantsOn_Fit: 1 } }),
      garment("dream-neon-shorts", "Neon Signs Shorts", { morphs: { PantsOn_Fit: 1 } }),
      garment("puffbeard-pants", "Puffbeard Pirate Pants", { morphs: { PantsOn_Fit: 1 } }),
    ],
  },
  {
    // Own slot so a skirt can be worn over shorts / snow pants and with any top or jacket.
    id: "skirts", slot: "skirt", label: "Skirts", short: "Skirts",
    icon: `${P}pastel-tutu.webp`,
    items: [
      none("No skirt"),
      piece("pastel-tutu", "Pastel Star Tutu", ["Pastel_Skirt"]),
      piece("snow-skirt", "Snowbell Skirt", ["Snowbell_Skirt"]),
      // One GLB for every character; its ShortsOn_Fit / SnowPantsOn_Fit / ShirtOn_Fit come from the
      // worn shorts / snow pants / top like the tutu's (WARDROBE_EXCLUSIVE_MORPHS).
      garment("pink-midnight-skirt", "Pink Midnight Ruffle Skirt"),
      // Flared candy-necklace bead rows, one GLB for every character, no shape keys.
      garment("candy-skirt", "Candy Bead Skirt"),
      // Tiered ruffle skirt of the Strawberry Frill Dress; same fit morphs as the Pink Midnight skirt.
      garment("strawberry-frill-skirt", "Strawberry Frill Skirt"),
      garment("scarlet-rose-skirt", "Scarlet Rose Pleated Skirt"),
      // Long strap skirt with buckles, silver cords and an arched lace hem; the tail pokes through the straps.
      garment("raven-gown-skirt", "Raven Gown Strap Skirt", { morphs: { TightSkirtOn_Fit: 1 } }),
      // Rose Ribbon dress skirt with its petticoat, side bows and 3D roses.
      garment("rose-ribbon-skirt", "Rose Ribbon Dress Skirt"),
      // Crimson Ribbon Maid skirt: rose brocade, embroidered apron, petticoat and blue ribbons.
      garment("crimson-ribbon-skirt", "Crimson Ribbon Maid Skirt"),
      garment("ribbon-doll-skirt", "Ribbon Doll Ruffle Skirt"),
      // Demonette Princess pleated skirt with its gem belt and petticoat.
      garment("demonette-princess-skirt", "Demonette Princess Skirt", { morphs: { TightSkirtOn_Fit: 1 } }),
      // Crusader skirt (pink lace scallops): one GLB for all characters (fitted to the cat).
      garment("crusader-skirt", "Crusader Lace Skirt", { morphs: { TightSkirtOn_Fit: 1 } }),
      garment("golden-maiden-skirt", "Golden Maiden Skirt"),
      garment("prism-crystal-skirt", "Crystal Skirt"),
      garment("prism-aurora-skirt", "Aurora Skirt"),
      garment("prism-glass-skirt", "Stained Glass Skirt"),
      garment("prism-ruby-skirt", "Ruby Glass Skirt"),
      garment("prism-jewel-skirt", "Magic Jewel Skirt"),
      garment("prism-royal-skirt", "Royal Jewel Skirt"),
    ],
  },
  {
    // Built from each character's own leg skin (same weights), so they fit every pose exactly.
    // Three layers worn together: tights (leggings OR fishnets) on the skin, socks over them,
    // leg warmers over both (tools/legwear/build_legwear.py keeps the shells in that order).
    // Shorts, snow pants, skirts, suits and boots go over all of them.
    id: "legwear", slot: "legs", slots: ["legs", "socks", "legwarmers"], label: "Legwear", short: "Legs",
    icon: `${P}knit-socks-cat.webp`,
    items: [
      none("Bare legs"),
      fittedGarment("pastel-leggings", "Pastel Leggings", { slot: "legs", note: "Tights layer · socks & warmers go over" }),
      fittedGarment("strawberry-leggings", "Strawberry Leggings", { slot: "legs", note: "Tights layer · socks & warmers go over" }),
      fittedGarment("sweet-treats-leggings", "Sweet Treats Leggings", { slot: "legs", note: "Tights layer · socks & warmers go over" }),
      fittedGarment("sleepy-sky-leggings", "Sleepy Sky Leggings", { slot: "legs", note: "Tights layer · socks & warmers go over" }),
      fittedGarment("bows-flowers-leggings", "Bows & Flowers Leggings", { slot: "legs", note: "Tights layer · socks & warmers go over" }),
      fittedGarment("durian-leggings", "Durian Leggings", { slot: "legs", note: "Tights layer · socks & warmers go over" }),
      fittedGarment("daydream-leggings", "Daydream Bubble Leggings", { slot: "legs", note: "Tights layer · socks & warmers go over" }),
      fittedGarment("fishnet-tights", "Net Leggings", { slot: "legs", note: "Tights layer · socks & warmers go over" }),
      // One GLB for all characters; Feet_Tuck keeps the penguin's flipper feet inside.
      garment("rose-ribbon-leggings", "Rose Ribbon Leggings", { slot: "legs", note: "Tights layer · socks & warmers go over", morphs: { Feet_Tuck: 1 } }),
      fittedGarment("knit-socks", "Heart Knit Socks", { slot: "socks", note: "Socks layer · over tights" }),
      fittedGarment("leg-warmers", "Fluffy Leg Warmers", { slot: "legwarmers", note: "Top layer · over socks & tights" }),
      // Star sets (tools/legwear/build_legwear.py): 3D star badges, puffy fluffy bands.
      fittedGarment("star-socks", "Star Emblem Socks", { slot: "socks", note: "Socks layer · over tights" }),
      fittedGarment("fluffy-cuff-warmers", "Fluffy Cuff Warmers", { slot: "legwarmers", note: "Top layer · over socks & tights" }),
      fittedGarment("star-scrunch-warmers", "Star Scrunch Warmers", { slot: "legwarmers", note: "Top layer · over socks & tights" }),
      fittedGarment("fluffy-ankle-cuffs", "Fluffy Star Ankle Cuffs", { slot: "legwarmers", note: "Top layer · over socks & tights" }),
      // Crusader leg guards (mint quilted wraps): one GLB for all characters; they sit over tights and meet the Crusader boots.
      garment("crusader-leg-guards", "Crusader Leg Guards", { slot: "legwarmers", note: "Top layer · over socks & tights", morphs: { Feet_Tuck: 1 } }),
      fittedGarment("candy-leg-spirals", "Candy Bead Leg Spirals", { slot: "legwarmers", note: "Top layer · over socks & tights" }),
      garment("ribbon-doll-cuffs", "Ribbon Doll Frill Cuffs", { slot: "legwarmers", note: "Top layer · over socks & tights" }),
      garment("daydream-socks", "Daydream Slouch Socks", { slot: "legwarmers", note: "Top layer · over socks & tights" }),
      garment("surf-wave-leg-pads", "Neon Wave Leg Pads", { slot: "legwarmers", note: "Top layer · over socks & tights" }),
      garment("surf-jelly-leg-pads", "Jelly Aquarium Leg Pads", { slot: "legwarmers", note: "Top layer · over socks & tights" }),
      garment("surf-sunset-leg-pads", "Sunset Surf Leg Pads", { slot: "legwarmers", note: "Top layer · over socks & tights" }),
      garment("dream-cloud-leg-guards", "Cloud Dream Shin Guards", { slot: "legwarmers", note: "Top layer · over socks & tights" }),
      garment("dream-candy-leg-guards", "Glass Candy Shin Guards", { slot: "legwarmers", note: "Top layer · over socks & tights" }),
      garment("dream-neon-leg-guards", "Neon Signs Shin Guards", { slot: "legwarmers", note: "Top layer · over socks & tights" }),
      garment("prism-crystal-leg-guards", "Crystal Leg Guards", { slot: "legwarmers", note: "Top layer · over socks & tights" }),
      garment("prism-aurora-leg-guards", "Aurora Leg Guards", { slot: "legwarmers", note: "Top layer · over socks & tights" }),
      garment("prism-glass-leg-guards", "Stained Glass Leg Guards", { slot: "legwarmers", note: "Top layer · over socks & tights" }),
      garment("prism-ruby-leg-guards", "Ruby Glass Leg Guards", { slot: "legwarmers", note: "Top layer · over socks & tights" }),
      garment("prism-jewel-leg-guards", "Magic Jewel Leg Guards", { slot: "legwarmers", note: "Top layer · over socks & tights" }),
      garment("prism-royal-leg-guards", "Royal Jewel Leg Guards", { slot: "legwarmers", note: "Top layer · over socks & tights" }),
      garment("tide-wave-ankles", "Pink Wave Ankle Straps", { slot: "legwarmers", note: "Top layer · over socks & tights" }),
      garment("tide-bubble-ankles", "Bubble Ankle Straps", { slot: "legwarmers", note: "Top layer · over socks & tights" }),
      garment("tide-monster-ankles", "Sea Monster Ankle Straps", { slot: "legwarmers", note: "Top layer · over socks & tights" }),
    ],
  },
  {
    id: "shoes", slot: "shoes", label: "Shoes", short: "Shoes",
    icon: `${P}rainbow-boots.webp`,
    items: [
      none("Bare paws"),
      // Boots tuck the pant legs in (pants morph BootsOn_Tuck) and the penguin's
      // flipper feet into the boots (penguin body morph Feet_Tuck).
      garment("rainbow-boots", "Rainbow Snow Boots", { morphs: { BootsOn_Tuck: 1, Feet_Tuck: 1 }, lift: 0.0365 }),
      piece("panda-boots", "Panda Boots", ["Panda_Boots"], { morphs: { BootsOn_Tuck: 1, Feet_Tuck: 1 } }),
      garment("cherry-chalet-boots", "Cherry Chalet Boots", { morphs: { BootsOn_Tuck: 1, Feet_Tuck: 1 } }),
      // `lift` (metres): platform soles sit under the feet, so the game raises the character by that much.
      // Galaxy Star Boots: one GLB per character (the penguin's is built on its tucked feet).
      // The fluffy leg warmers are thicker than the shaft, so they are hidden while these are worn.
      fittedGarment("galaxy-star-boots", "Galaxy Star Boots", { morphs: { BootsOn_Tuck: 1, Feet_Tuck: 1 }, hides: ["legwarmers"] }),
      fittedGarment("candy-bead-boots", "Candy Bead Boots", { morphs: { BootsOn_Tuck: 1, Feet_Tuck: 1 }, hides: ["legwarmers"], lift: 0.03 }),
      fittedGarment("candy-heart-boots", "Candy Heart Platform Boots", { morphs: { BootsOn_Tuck: 1, Feet_Tuck: 1 }, hides: ["legwarmers"], lift: 0.09 }),
      // Thick candy platform soles (about 16 cm under the paw), puffy cuff round the leg.
      garment("scarlet-rose-boots", "Scarlet Rose Platform Boots", { morphs: { BootsOn_Tuck: 1, Feet_Tuck: 1 }, hides: ["legwarmers"], lift: 0.16 }),
      // Festive Demon Boots: cherry plush boots with a white fur cuff, wrapped round the real feet (one file for all characters).
      garment("festive-demon-boots", "Festive Demon Boots", { morphs: { BootsOn_Tuck: 1, Feet_Tuck: 1 }, hides: ["legwarmers"], lift: 0.012 }),
      // Rose Ribbon Shoes: low lilac shoes with lace and rose bows (soles about 3 cm under the paw).
      garment("rose-ribbon-shoes", "Rose Ribbon Shoes", { morphs: { BootsOn_Tuck: 1, Feet_Tuck: 1 }, hides: ["legwarmers"], lift: 0.032 }),
      // Crimson Ribbon platforms: patent toe caps, block heels, red bows.
      garment("crimson-ribbon-shoes", "Crimson Ribbon Platforms", { morphs: { BootsOn_Tuck: 1, Feet_Tuck: 1 }, hides: ["legwarmers"], lift: 0.103 }),
      garment("ribbon-doll-shoes", "Ribbon Doll Strap Shoes", { morphs: { BootsOn_Tuck: 1, Feet_Tuck: 1 }, lift: 0.03 }),
      garment("daydream-sneakers", "Daydream Gel Sneakers", { morphs: { BootsOn_Tuck: 1, Feet_Tuck: 1 }, lift: 0.045 }),
      garment("sugar-punk-boots", "Sugar Punk Buckle Boots", { morphs: { BootsOn_Tuck: 1, Feet_Tuck: 1 }, lift: 0.0625 }),
      garment("cyberdream-sneakers", "Cyberdream Chunky Runners", { morphs: { BootsOn_Tuck: 1, Feet_Tuck: 1 }, lift: 0.0625 }),
      garment("surfdream-dolphin-sneakers", "Dolphin Dream Sneakers", { morphs: { BootsOn_Tuck: 1, Feet_Tuck: 1 }, lift: 0.0625 }),
      garment("surfdream-flamingo-sneakers", "Flamingo Pool Sneakers", { morphs: { BootsOn_Tuck: 1, Feet_Tuck: 1 }, lift: 0.0625 }),
      garment("surfdream-pearl-sneakers", "Mermaid Pearl Sneakers", { morphs: { BootsOn_Tuck: 1, Feet_Tuck: 1 }, lift: 0.0625 }),
      garment("popgirl-art-slippers", "Pop Art Slippers", { morphs: { BootsOn_Tuck: 1, Feet_Tuck: 1 }, lift: 0.033 }),
      garment("popgirl-stage-slippers", "Pop Star Slippers", { morphs: { BootsOn_Tuck: 1, Feet_Tuck: 1 }, lift: 0.033 }),
      garment("popgirl-tuft-slippers", "Tufted Graffiti Slippers", { morphs: { BootsOn_Tuck: 1, Feet_Tuck: 1 }, lift: 0.033 }),
      garment("surfpop-soda-sneakers", "Cherry Soda Sneakers", { morphs: { BootsOn_Tuck: 1, Feet_Tuck: 1 }, lift: 0.0426 }),
      garment("surfpop-club-sneakers", "Retro Surf Sneakers", { morphs: { BootsOn_Tuck: 1, Feet_Tuck: 1 }, lift: 0.0426 }),
      garment("surfpop-shark-sneakers", "Bubblegum Shark Sneakers", { morphs: { BootsOn_Tuck: 1, Feet_Tuck: 1 }, lift: 0.0426 }),
      garment("surf-wave-boots", "Neon Wave Boots", { morphs: { BootsOn_Tuck: 1, Feet_Tuck: 1 }, lift: 0.0625 }),
      garment("surf-jelly-boots", "Jelly Aquarium Boots", { morphs: { BootsOn_Tuck: 1, Feet_Tuck: 1 }, lift: 0.0625 }),
      garment("surf-sunset-boots", "Sunset Surf Boots", { morphs: { BootsOn_Tuck: 1, Feet_Tuck: 1 }, lift: 0.0625 }),
      garment("dream-cloud-shoes", "Cloud Dream Shoes", { morphs: { BootsOn_Tuck: 1, Feet_Tuck: 1 }, lift: 0.0456 }),
      garment("dream-candy-shoes", "Glass Candy Shoes", { morphs: { BootsOn_Tuck: 1, Feet_Tuck: 1 }, lift: 0.0456 }),
      garment("dream-neon-shoes", "Neon Signs Shoes", { morphs: { BootsOn_Tuck: 1, Feet_Tuck: 1 }, lift: 0.0456 }),
      garment("prism-crystal-shoes", "Crystal Heels", { morphs: { BootsOn_Tuck: 1, Feet_Tuck: 1 }, lift: 0.0625 }),
      garment("prism-aurora-shoes", "Aurora Heels", { morphs: { BootsOn_Tuck: 1, Feet_Tuck: 1 }, lift: 0.0625 }),
      garment("prism-glass-shoes", "Stained Glass Heels", { morphs: { BootsOn_Tuck: 1, Feet_Tuck: 1 }, lift: 0.0625 }),
      garment("prism-ruby-shoes", "Ruby Glass Heels", { morphs: { BootsOn_Tuck: 1, Feet_Tuck: 1 }, lift: 0.0625 }),
      garment("prism-jewel-shoes", "Magic Jewel Heels", { morphs: { BootsOn_Tuck: 1, Feet_Tuck: 1 }, lift: 0.0625 }),
      garment("prism-royal-shoes", "Royal Jewel Heels", { morphs: { BootsOn_Tuck: 1, Feet_Tuck: 1 }, lift: 0.0625 }),
      // Crusader boots: low sky blue boots; the leg guards stay visible above them.
      garment("crusader-boots", "Crusader Boots", { morphs: { BootsOn_Tuck: 1, Feet_Tuck: 1 } }),
      garment("bubblegum-shoes", "Bubblegum Platform Sneakers", { morphs: { BootsOn_Tuck: 1, Feet_Tuck: 1 }, hides: ["legwarmers"], lift: 0.07 }),
      garment("golden-maiden-boots", "Golden Maiden Boots", { morphs: { BootsOn_Tuck: 1, Feet_Tuck: 1 }, hides: ["legwarmers"], lift: 0.012 }),
      fittedGarment("candy-bead-sandals", "Candy Bead Platform Sandals", { morphs: { Feet_Tuck: 1 }, lift: 0.05 }),
      fittedGarment("puffbeard-boots", "Puffbeard Pirate Boots", { morphs: { BootsOn_Tuck: 1, Feet_Tuck: 1 }, hides: ["legwarmers"] }),
      // Low fluffy sneakers on snow-puff soles, built round the real feet (one file for all characters).
      garment("snow-sneakers", "Snow Sneakers", { morphs: { BootsOn_Tuck: 1, Feet_Tuck: 1 }, hides: ["legwarmers"], lift: 0.012 }),
      garment("durian-shoes", "Durian Shoes", { morphs: { BootsOn_Tuck: 1, Feet_Tuck: 1 }, hides: ["legwarmers"], lift: 0.012 }),
    ],
  },
  {
    id: "hats", slot: "hat", label: "Hats & Hair", short: "Hats & Hair",
    icon: `${P}rainbow-hood.webp`,
    items: [
      none("No hat"),
      // Goggles worn over a hood use their original (hood) fit.
      piece("rainbow-hood", "Rainbow Hood", ["Rainbow_Hood"], { morphs: { NoHood_Fit: 0 } }),
      piece("panda-hood", "Panda Hood", ["Panda_Hood"], { morphs: { NoHood_Fit: 0 } }),
      // Knit balaclava fitted to each head (the penguin too); goggles go over it.
      fittedGarment("cherry-chalet-balaclava", "Cherry Chalet Balaclava", { morphs: { NoHood_Fit: 0 } }),
      // Candy-necklace bead beret fitted to each head; ears and antennas poke through the crown.
      fittedGarment("candy-beret", "Candy Bead Beret"),
      fittedGarment("candy-bead-hat", "Candy Bead Bucket Hat"),
      // Headwear fitted to each head (rigid on the head bone); ears and antennas poke through the crowns.
      fittedGarment("star-cap", "Star Baseball Cap"),
      fittedGarment("star-beret", "Star Beret"),
      fittedGarment("snow-pom-beret", "Snow Pom Beret"),
      fittedGarment("strawberry-hat", "Strawberry Hat"),
      fittedGarment("hawaiian-bucket-hat", "Hawaiian Bucket Hat"),
      fittedGarment("hawaiian-sun-hat", "Hawaiian Beach Hat"),
      fittedGarment("ice-cream-hat", "Ice Cream Hat"),
      fittedGarment("baker-hat", "Strawberry Baker Hat"),
      fittedGarment("space-helmet", "Astronaut Helmet"),
      fittedGarment("cherry-helmet", "Cherry Helmet"),
      fittedGarment("wave-pom-beanie", "Wave Pom Beanie"),
      ownFittedGarment("aqua-velocity-helmet", "Aqua Velocity Helmet"),
      ownFittedGarment("pearl-seashell-visor", "Pearl Seashell Visor"),
      // Bunny Aviator hood: puffy lavender glitter hood over pink candy hair, and the hair alone; fitted per head (cat/bear and penguin-type skulls), ears poke through.
      ownFittedGarment("bunny-aviator-hood", "Bunny Aviator Hood & Hair"),
      ownFittedGarment("bunny-aviator-hair", "Pink Candy Hair"),
      // Titan Suit helmet: plated mech helmet with a mint brow plate, fitted per head (cat/bear skull and penguin-type skull); ears poke through.
      ownFittedGarment("titan-helmet", "Titan Helmet"),
      // Festive Demon hat (folded tip with pompom) over the black-to-white hair, and the hair alone; ears and antennas pass through. One file per character.
      ownFittedGarment("festive-demon-hat", "Festive Demon Hat & Hair"),
      ownFittedGarment("festive-demon-hair", "Festive Demon Hair"),
      // Rose Ribbon hair: violet fringe hair with two buns and curled twin tails; ears and antennas pass through. One file per character.
      ownFittedGarment("rose-ribbon-hair", "Rose Ribbon Twin-Tail Hair"),
      // One file for everyone: the locks leave room for all ears, the braid swings (Sway_Braid).
      // Floating Bubblegum Streetwear (tools/wardrobe/floating_bubblegum.mjs): cap with goggles; ears and antennas come through. One file for everyone.
      garment("bubblegum-cap", "Bubblegum Cap", { morphs: { NoHood_Fit: 0 }, overGoggles: true }),
      garment("golden-maiden-hair", "Golden Maiden Braid Hair"),
      garment("tropical-fruit-hair", "Tropical Fruit Hair"),
      // Crimson Ribbon hair: black and white twin tails that swing (Sway_Tail), bows and a crossed clip. One file for everyone.
      garment("crimson-ribbon-hair", "Crimson Ribbon Twin Tails"),
      garment("ribbon-doll-hair", "Ribbon Doll Long Hair"),
      garment("daydream-hair", "Daydream Wavy Hair"),
      garment("sugar-punk-hair", "Sugar Punk Spiky Hair"),
      garment("cyberdream-hair", "Cyberdream Bob & Visor Band"),
      garment("dream-cloud-hair", "Cloud Dream Long Hair"),
      garment("dream-candy-hair", "Glass Candy Long Hair"),
      garment("dream-neon-hair", "Neon Signs Long Hair"),
      garment("prism-crystal-hair", "Crystal Wavy Hair"),
      garment("prism-aurora-hair", "Aurora Wavy Hair"),
      garment("prism-glass-hair", "Stained Glass Wavy Hair"),
      garment("prism-ruby-hair", "Ruby Glass Wavy Hair"),
      garment("prism-jewel-hair", "Magic Jewel Wavy Hair"),
      garment("prism-royal-hair", "Royal Jewel Wavy Hair"),
      garment("tide-wave-hair", "Pink Wave Hair"),
      garment("tide-bubble-hair", "Bubble Graffiti Hair"),
      garment("tide-monster-hair", "Sea Monster Hair"),
      garment("surfdream-dolphin-hair", "Dolphin Dream Hair"),
      garment("surfdream-flamingo-hair", "Flamingo Pool Hair"),
      garment("surfdream-pearl-hair", "Mermaid Pearl Hair"),
      garment("popgirl-art-hair", "Pop Art Hair", { morphs: { NoHood_Fit: 0 }, overGoggles: true }),
      garment("popgirl-stage-hair", "Pop Star Hair", { morphs: { NoHood_Fit: 0 }, overGoggles: true }),
      garment("popgirl-tuft-hair", "Tufted Graffiti Hair", { morphs: { NoHood_Fit: 0 }, overGoggles: true }),
      garment("surfpop-soda-hair", "Cherry Soda Hair", { morphs: { NoHood_Fit: 0 }, overGoggles: true }),
      garment("surfpop-club-hair", "Retro Surf Hair", { morphs: { NoHood_Fit: 0 }, overGoggles: true }),
      garment("surfpop-shark-hair", "Bubblegum Shark Hair", { morphs: { NoHood_Fit: 0 }, overGoggles: true }),
      garment("axolotl-hat", "Crochet Axolotl Hat"),
      garment("surf-wave-helmet", "Neon Wave Helmet"),
      garment("surf-jelly-helmet", "Jelly Aquarium Helmet"),
      garment("surf-sunset-helmet", "Sunset Surf Helmet"),
      // Demonette Princess hair: long black and violet hair with two bows; swings through its Sway_ bones (snow360HairSway.js). One file per character.
      ownFittedGarment("demonette-princess-hair", "Demonette Princess Long Hair"),
      fittedGarment("sun-visor", "Sun Visor Cap"),
      fittedGarment("star-headset", "Star Headset"),
      fittedGarment("bow-diadem", "Bow Star Diadem"),
      fittedGarment("flower-hairpin", "Flower Hair Ornament"),
      fittedGarment("puffbeard-hat", "Captain Puffbeard Hat", { aboveGoggles: true }),
      // Roomy enough for every head; all ears and the antennae stay out.
      garment("star-beanie", "Star Beanie"),
      garment("cloud-earflap", "Cloud Earflaps"),
    ],
  },
  {
    id: "gloves", slot: "gloves", label: "Gloves", short: "Gloves",
    icon: `${P}rainbow-mittens.webp`,
    items: [
      none("Bare paws"),
      piece("rainbow-mittens", "Rainbow Mittens", ["Rainbow_Gloves"]),
      piece("panda-mittens", "Panda Mittens", ["Panda_Gloves"]),
      garment("cherry-chalet-gloves", "Cherry Chalet Mittens"),
      // Rose Ribbon sleeves: short puffy rose sleeves with lace frills, worn with the Rose Ribbon dress.
      garment("rose-ribbon-sleeves", "Rose Ribbon Sleeves"),
      garment("crimson-ribbon-sleeves", "Crimson Ribbon Puff Sleeves"),
      // Demonette Princess wristbands: puffy purple cuffs with small bows.
      garment("demonette-princess-wristbands", "Demonette Princess Wristbands"),
      // Crusader arm guards: white and pink guards with a flared elbow.
      garment("crusader-arm-guards", "Crusader Arm Guards"),
      garment("golden-maiden-arm-guards", "Golden Maiden Arm Guards"),
      garment("sugar-punk-gloves", "Sugar Punk Fingerless Gloves"),
      garment("cyberdream-gloves", "Cyberdream Fingerless Gloves"),
      garment("surf-wave-gloves", "Neon Wave Hand Pads"),
      garment("surf-jelly-gloves", "Jelly Aquarium Hand Pads"),
      garment("surf-sunset-gloves", "Sunset Surf Hand Pads"),
      garment("dream-cloud-gloves", "Cloud Dream Arm Guards"),
      garment("dream-candy-gloves", "Glass Candy Arm Guards"),
      garment("dream-neon-gloves", "Neon Signs Arm Guards"),
      garment("prism-crystal-gloves", "Crystal Arm Guards"),
      garment("prism-aurora-gloves", "Aurora Arm Guards"),
      garment("prism-glass-gloves", "Stained Glass Arm Guards"),
      garment("prism-ruby-gloves", "Ruby Glass Arm Guards"),
      garment("prism-jewel-gloves", "Magic Jewel Arm Guards"),
      garment("prism-royal-gloves", "Royal Jewel Arm Guards"),
      garment("tide-wave-cuffs", "Pink Wave Cuffs"),
      garment("tide-bubble-cuffs", "Bubble Graffiti Cuffs"),
      garment("tide-monster-cuffs", "Sea Monster Cuffs"),
    ],
  },
  {
    id: "suits", slot: "suit", label: "Suits", short: "Suits",
    icon: `${P}candy-onesie.webp`,
    items: [
      none("No suit"),
      // Padded one-piece; boots tuck its leg ends in (BootsOn_Tuck), backpack and bow sit over it like over a tee.
      garment("snow-suit", "Star Snowsuit", { morphs: { ShirtOn_Fit: 1 }, hides: ["top", "bottom", "skirt"] }),
      // One-piece garment GLB on the shared rig; covers tops, bottoms and skirts.
      // Boots set BootsOn_Tuck, which also tucks its leg cuffs in.
      {
        id: "candy-onesie", label: "Candy Onesie", image: `${P}candy-onesie.webp`, ready: true,
        wear: { url: "/models/candy-onesie.glb" }, hides: ["top", "bottom", "skirt"],
      },
      garment("cherry-chalet-suit", "Cherry Chalet Suit", { hides: ["top", "bottom", "skirt"] }),
      garment("candy-overall", "Candy Bead Overall", { hides: ["bottom", "skirt"] }),
      // Tiny Star Overalls: ragged navy corduroy shortalls (rips, frayed cuffs), all characters; same body fit.
      fittedGarment("tiny-star-overalls", "Tiny Star Overalls", { hides: ["bottom", "skirt"] }),
      // Strawberry Picnic Bloom: gingham bloomers with lace-trimmed suspenders, all characters (penguin file clears its feet).
      fittedGarment("strawberry-picnic-bloom", "Strawberry Picnic Bloom", { hides: ["bottom", "skirt"] }),
      garment("starfall-overalls", "Starfall Puffer Overalls", { hides: ["bottom", "skirt"] }),
      // Turbo Teal Racing Vest: teal zip-front romper with hibiscus side panels, one GLB for all characters (fitted to the cat).
      garment("turbo-teal-vest", "Turbo Teal Racing Vest", { hides: ["top", "bottom", "skirt"] }),
      // Swimsuit fitted to each character: /models/pastel-sailor-<cat|bear|penguin>.glb.
      fittedGarment("pastel-sailor", "Pastel Sailor Swimsuit", { hides: ["top", "bottom", "skirt"] }),
      // Sakura Star Kimono: one GLB (top + skirt) for all three characters. KimonoOn_Fit fits the obi over it.
      garment("sakura-kimono", "Sakura Star Kimono", { morphs: { KimonoOn_Fit: 1 }, hides: ["top", "bottom", "skirt"] }),
      // Pearl Tide Princess Dress: blue plush shell dress with fur-trimmed puff sleeves, fitted to cat, bear and penguin (tail comes out through the skirt).
      fittedGarment("pearl-tide-dress", "Pearl Tide Princess Dress", { hides: ["top", "bottom", "skirt"] }),
      // Lily Pond Princess Dress: teal lotus dress with leaf-frill sleeves and water-lily trim, fitted to cat, bear and penguin.
      fittedGarment("lily-pond-dress", "Lily Pond Princess Dress", { hides: ["top", "bottom", "skirt"] }),
      // Coral Seashell Sundress: coral felt pinafore with a scallop-shell bib, shell buttons and wave-embroidered scalloped hem (one file, fitted to the cat).
      garment("coral-seashell-sundress", "Coral Seashell Sundress", { hides: ["top", "bottom", "skirt"] }),
      // Nautical Doll Dress: navy sailor dress with lace cuffs, ship-wheel belt and boat charms, fitted to cat, bear and penguin.
      fittedGarment("nautical-doll-dress", "Nautical Doll Dress", { hides: ["top", "bottom", "skirt"] }),
      // Butterfly Princess Ballgown (tools/wardrobe/butterfly_ballgown.mjs): embroidered lilac silk, puffed sleeves and a swinging bell skirt with swags; one file for all six friends.
      garment("butterfly-ballgown", "Butterfly Princess Ballgown", { hides: ["top", "bottom", "skirt"] }),
      // Crimson Blossom Kimono Dress: red silk kimono dress with blossom print, gold neck cord, obi with front bow and gold flower, tassels and cream ruffles (one file, fitted to the cat).
      garment("crimson-blossom-kimono-dress", "Crimson Blossom Kimono Dress", { hides: ["top", "bottom", "skirt"] }),
      // Bunny Aviator Suit: lavender holographic bunny onesie with white belly and paw patches, pearly fur collar and sleeve cuffs, bunny tail (one file, fitted to the cat).
      garment("bunny-aviator-suit", "Bunny Aviator Suit", { hides: ["top", "bottom", "skirt"] }),
      // Titan Suit: pink chrome graffiti mech armour with under-suit, mint roost guard (front + back), shoulder guards and shoulder spikes (one file, fitted to the cat; covers legs, feet and paws).
      garment("titan-suit", "Titan Suit", { hides: ["top", "bottom", "skirt", "legs", "socks", "legwarmers", "shoes", "gloves"] }),
      // Neon Surf Guardian in three looks (tools/wardrobe/neon_surf_guardian.mjs): Neon Wave, Jelly Aquarium, Sunset Surf. Each armour is seven loose items; the shoulder pads are a scarf, so they go over any top.
      garment("surf-wave-suit", "Neon Wave Suit", { hides: ["top", "bottom", "skirt"] }),
      garment("surf-jelly-suit", "Jelly Aquarium Suit", { hides: ["top", "bottom", "skirt"] }),
      garment("surf-sunset-suit", "Sunset Surf Suit", { hides: ["top", "bottom", "skirt"] }),
      // Festive Demon Dress: sleeveless cherry plush dress with fur trims, chrome zipper, white belt and buckle (one file, fitted to the cat; the tail comes out through the back).
      garment("festive-demon-dress", "Festive Demon Dress", { hides: ["top", "bottom", "skirt"] }),
    ],
  },
  {
    id: "scarves", slot: "scarf", label: "Scarves & Capes", short: "Scarves",
    icon: `${P}cosmic-scarf.webp`,
    items: [
      none("No scarf"),
      piece("cosmic-scarf", "Cosmic Plush Scarf", ["Base_Scarf"]),
      // Striped tie knotted around the neck, worn over tops.
      garment("punk-tie", "Pink Punk Tie"),
      // Marshmallow scarves: one GLB each for all three characters, no shape keys.
      garment("marshmallow-twist-scarf", "Marshmallow Twist Scarf"),
      garment("marshmallow-berry-scarf", "Berry Marshmallow Scarf"),
      garment("marshmallow-puff-scarf", "Marshmallow Puff Scarf"),
      // Scarlet Rose cape with folded cowl, rose brooch and two bat wings (one GLB for all characters).
      // CapeOn_Fit: spikes on the back of a top lie down under a cape.
      garment("scarlet-rose-cape", "Scarlet Rose Bat-Wing Cape", { morphs: { CapeOn_Fit: 1 } }),
      // Crusader cape: mint cowl and long back cape with a winged heart; swings through its Sway_ bones (snow360HairSway.js). One GLB for all characters.
      garment("crusader-cape", "Crusader Heart Cape", { morphs: { CapeOn_Fit: 1 } }),
      garment("golden-maiden-cape", "Golden Maiden Cape", { morphs: { CapeOn_Fit: 1 } }),
      garment("ribbon-doll-jacket", "Ribbon Doll Cardigan", { morphs: { CapeOn_Fit: 1, CardiganOn_Fit: 1 } }),
      garment("surfpop-soda-hoodie", "Cherry Soda Hoodie", { note: "Worn over any top", morphs: { CapeOn_Fit: 1, CardiganOn_Fit: 1 } }),
      garment("surfpop-club-hoodie", "Retro Surf Hoodie", { note: "Worn over any top", morphs: { CapeOn_Fit: 1, CardiganOn_Fit: 1 } }),
      garment("surfpop-shark-hoodie", "Bubblegum Shark Hoodie", { note: "Worn over any top", morphs: { CapeOn_Fit: 1, CardiganOn_Fit: 1 } }),
      garment("sugar-punk-jacket", "Sugar Punk Patch Jacket", { morphs: { CapeOn_Fit: 1, CardiganOn_Fit: 1 } }),
      garment("cyberdream-sleeves", "Cyberdream Clear Sleeves"),
      garment("surf-wave-shoulders", "Neon Wave Shoulder Pads"),
      garment("surf-jelly-shoulders", "Jelly Aquarium Shoulder Pads"),
      garment("surf-sunset-shoulders", "Sunset Surf Shoulder Pads"),
      garment("dream-cloud-shoulders", "Cloud Dream Shoulder Pads"),
      garment("dream-candy-shoulders", "Glass Candy Shoulder Pads"),
      garment("dream-neon-shoulders", "Neon Signs Shoulder Pads"),
      garment("prism-crystal-shoulders", "Crystal Shoulders"),
      garment("prism-aurora-shoulders", "Aurora Shoulders"),
      garment("prism-glass-shoulders", "Stained Glass Shoulders"),
      garment("prism-ruby-shoulders", "Ruby Glass Shoulders"),
      garment("prism-jewel-shoulders", "Magic Jewel Shoulders"),
      garment("prism-royal-shoulders", "Royal Jewel Shoulders"),
      // Plush white V-neck fur collar from the Raven Gown set (one GLB for all characters).
      garment("raven-gown-fur-collar", "Raven Gown Fur Collar"),
      garment("frost-scarf", "Frost Knit Scarf"),
    ],
  },
  {
    // Seven layers worn together: an accessory (goggles, glasses...), a belt, a necklace, a bag, horns, side ears and wings.
    id: "accessories", slot: "accessory", slots: ["accessory", "belt", "necklace", "bag", "horns", "ears", "wings"], label: "Accessories", short: "Extras",
    icon: `${P}rainbow-goggles.webp`,
    items: [
      none("No accessories"),
      // Rides on the waist of the outermost shorts / snow pants / tee: its ShortsOn_Fit,
      // SnowPantsOn_Fit and ShirtOn_Fit come from those items (WARDROBE_EXCLUSIVE_MORPHS);
      // `waist`: cropped tops are skipped, it sits on what is under them.
      garment("pink-punk-belt", "Pink Studded Belt", { slot: "belt", waist: true, note: "Belt layer · worn with goggles" }),
      // Obi of the Sakura Star Kimono (bow, star, tassels); fits the kimono, tees, shorts, snow pants or bare waist.
      garment("kimono-obi", "Sakura Obi with Star Bow", { slot: "belt", waist: true, note: "Belt layer · worn with goggles" }),
      // Crusader belt with a gold buckle and hip pouches, made to sit over the Crusader skirt.
      garment("crusader-belt", "Crusader Heart Belt", { slot: "belt", waist: true, note: "Belt layer · worn with goggles" }),
      // Hoodie tied round the waist: knotted sleeves in front, hood and body hang behind and swing through their Sway_ bones.
      garment("bubblegum-jacket", "Bubblegum Tied Hoodie", { slot: "belt", waist: true, note: "Belt layer · worn with goggles" }),
      garment("golden-maiden-belt", "Golden Heart Belt", { slot: "belt", waist: true, note: "Belt layer · worn with goggles" }),
      garment("axolotl-swim-ring", "Axolotl Swim Ring", { slot: "belt", waist: true }),
      // Lies on the tee when a top is worn (ShirtOn_Fit), on the bare chest otherwise.
      garment("pink-midnight-necklaces", "Pink Midnight Necklaces", { slot: "necklace", note: "Necklace layer · worn with goggles & belt" }),
      garment("marshmallow-collar", "Marshmallow Collar", { slot: "necklace", note: "Necklace layer · worn with goggles & belt" }),
      garment("candy-necklace", "Giant Candy Necklace", { slot: "necklace", note: "Necklace layer · worn with goggles & belt" }),
      garment("bubblegum-necklace", "Bubblegum Flower Garland", { slot: "necklace", note: "Necklace layer · worn with goggles & belt" }),
      garment("sugar-punk-choker", "Sugar Punk Spike Choker", { slot: "necklace", note: "Necklace layer · worn with goggles & belt" }),
      garment("cyberdream-choker", "Cyberdream Light Choker", { slot: "necklace", note: "Necklace layer · worn with goggles & belt" }),
      garment("surf-wave-ring", "Neon Wave Neck Ring", { slot: "necklace", note: "Necklace layer · worn with goggles & belt" }),
      garment("surf-jelly-ring", "Jelly Aquarium Neck Ring", { slot: "necklace", note: "Necklace layer · worn with goggles & belt" }),
      garment("surf-sunset-ring", "Sunset Surf Neck Ring", { slot: "necklace", note: "Necklace layer · worn with goggles & belt" }),
      garment("dream-cloud-collar", "Cloud Dream Collar", { slot: "necklace", note: "Necklace layer · worn with goggles & belt" }),
      garment("dream-candy-collar", "Glass Candy Collar", { slot: "necklace", note: "Necklace layer · worn with goggles & belt" }),
      garment("dream-neon-collar", "Neon Signs Collar", { slot: "necklace", note: "Necklace layer · worn with goggles & belt" }),
      garment("prism-crystal-collar", "Crystal Collar", { slot: "necklace", note: "Necklace layer · worn with goggles & belt" }),
      garment("prism-aurora-collar", "Aurora Collar", { slot: "necklace", note: "Necklace layer · worn with goggles & belt" }),
      garment("prism-glass-collar", "Stained Glass Collar", { slot: "necklace", note: "Necklace layer · worn with goggles & belt" }),
      garment("prism-ruby-collar", "Ruby Glass Collar", { slot: "necklace", note: "Necklace layer · worn with goggles & belt" }),
      garment("prism-jewel-collar", "Magic Jewel Collar", { slot: "necklace", note: "Necklace layer · worn with goggles & belt" }),
      garment("prism-royal-collar", "Royal Jewel Collar", { slot: "necklace", note: "Necklace layer · worn with goggles & belt" }),
      garment("candy-heart-necklace", "Candy Heart Necklace", { slot: "necklace", note: "Necklace layer · worn with goggles & belt" }),
      // Star accessories: one GLB each for all three characters. Choker and bag strap use ShirtOn_Fit
      // (over tees/tanks); the glasses use NoHood_Fit like the goggles (hoods set it to 0).
      garment("spike-choker", "Spiked Star Choker", { slot: "necklace", note: "Necklace layer · worn with goggles & belt" }),
      garment("star-bag", "Star Crossbody Bag", { slot: "bag", note: "Bag layer · worn with everything else in Extras" }),
      garment("seashell-crossbody-bag", "Seashell Crossbody Bag", { slot: "bag", note: "Plush shell bag on a twisted rope strap · worn with everything else in Extras" }),
      piece("rainbow-goggles", "Rainbow Goggles", ["Rainbow_Glasses"]),
      piece("panda-goggles", "Panda Goggles", ["Panda_Glasses"]),
      // Per-head fit; its NoHood_Fit morph works like the ski glasses'.
      fittedGarment("cherry-chalet-goggles", "Cherry Chalet Goggles"),
      ownFittedGarment("amber-retro-sunglasses", "Amber Retro Sunglasses"),
      ownFittedGarment("scarlet-rose-bat-sunglasses", "Bat-Wing Sunglasses"),
      // Festive Demon extras: glasses in the accessory layer; horns, side ears and bat wings each have their own layer, so all can be worn together.
      ownFittedGarment("festive-demon-ruby-glasses", "Ruby Eye Glasses"),
      ownFittedGarment("festive-demon-horns", "Candy Stripe Horns", { slot: "horns", note: "Horns layer · worn with everything else in Extras" }),
      ownFittedGarment("demonette-princess-horns", "Demonette Princess Horns", { slot: "horns", note: "Horns layer · worn with everything else in Extras" }),
      ownFittedGarment("festive-demon-elf-ears", "Elf Side Ears", { slot: "ears", note: "Ears layer · worn with everything else in Extras" }),
      // Leaf-shaped hair clips: in the hair at both sides of the head, or on the fur when no hair is worn.
      garment("popgirl-art-clips", "Pop Art Hair Clips", { slot: "ears", note: "Ears layer · worn with everything else in Extras" }),
      garment("popgirl-stage-clips", "Pop Star Hair Clips", { slot: "ears", note: "Ears layer · worn with everything else in Extras" }),
      garment("popgirl-tuft-clips", "Tufted Graffiti Hair Clips", { slot: "ears", note: "Ears layer · worn with everything else in Extras" }),
      garment("axolotl-headband", "Axolotl Heart Headband", { slot: "ears" }),
      garment("festive-demon-wings", "Festive Bat Wings", { slot: "wings", note: "Wings layer · worn with everything else in Extras" }),
      garment("demonette-princess-wings", "Demonette Princess Bat Wings", { slot: "wings", note: "Wings layer · worn with everything else in Extras" }),
      garment("star-glasses", "Star Glasses"),
      garment("heart-glasses", "Heart Glass Glasses"),
      garment("durian-sunglasses", "Durian Sunglasses"),
      garment("bubblegum-goggles", "Bubblegum Goggles"),
      garment("sugar-punk-goggles", "Sugar Punk Goggles"),
      garment("popgirl-art-glasses", "Pop Art Sunglasses"),
      garment("popgirl-stage-glasses", "Pop Star Sunglasses"),
      garment("popgirl-tuft-glasses", "Tufted Graffiti Sunglasses"),
      garment("surfpop-soda-glasses", "Cherry Soda Sunglasses"),
      garment("surfpop-club-glasses", "Retro Surf Sunglasses"),
      garment("surfpop-shark-glasses", "Bubblegum Shark Sunglasses"),
      garment("surfpop-soda-necklace", "Cherry Soda Pearls", { slot: "necklace", note: "Necklace layer · worn with goggles & belt" }),
      garment("surfpop-club-necklace", "Retro Surf Pearls", { slot: "necklace", note: "Necklace layer · worn with goggles & belt" }),
      garment("surfpop-shark-necklace", "Bubblegum Shark Pearls", { slot: "necklace", note: "Necklace layer · worn with goggles & belt" }),
      // Axolotl friends (tools/wardrobe/axolotl.mjs). Both masks are worn up or over the eyes, like goggles.
      garment("axolotl-diving-mask", "Axolotl Diving Mask"),
      garment("axolotl-sleep-mask", "Axolotl Sleep Mask"),
      // On the back: a puffy heart with cloud wings, and a satin bow with a sash round the waist.
      // Worn together, the bow's knot and star make room for the heart (BackpackOn_Fit).
      garment("heart-backpack", "Heart Backpack", { slot: "bag", morphs: { BackpackOn_Fit: 1 }, note: "Bag layer · worn with everything else in Extras" }),
      garment("golden-maiden-shield", "Sleepy Sun Shield", { slot: "bag", morphs: { BackpackOn_Fit: 1 }, note: "Bag layer · worn with everything else in Extras" }),
      garment("axolotl-buddy", "Crochet Axolotl Backpack", { slot: "bag", morphs: { BackpackOn_Fit: 1 } }),
      garment("star-bow", "Star Bow", { slot: "belt", waist: true, note: "Belt layer · worn with goggles" }),
    ],
  },
  {
    // Held in the right paw; works for every character (no `characters` list).
    id: "held", slot: "held", label: "Held items", short: "Hold",
    icon: `${P}held-heart-wand.webp`,
    items: [
      none("Empty paws"),
      held("held-heart-wand", "Heart Wand"),
      held("held-cocoa-mug", "Hot Cocoa"),
      held("held-snowball", "Snowball"),
      held("held-ice-cream", "Ice Cream Cone"),
      held("held-flag", "Star Flag"),
      held("held-balloon", "Balloon"),
      held("held-plush", "Snow Bunny Plush"),
      held("held-bag", "Patchwork Bag"),
      held("held-pool-ring", "Heart Pool Ring"),
      held("held-lantern", "Star Lantern"),
      held("held-candy-bag", "Candy Bead Handbag"),
      held("held-hammerhead", "Hammerhead Buddy"),
      held("held-tide-wave-board", "Pink Wave Surfboard"),
      held("held-tide-bubble-board", "Bubble Graffiti Surfboard"),
      held("held-tide-monster-board", "Sea Monster Surfboard"),
    ],
  },
]);

/** Every slot a category holds: its `slots` (layered) or its one `slot`. */
export const wardrobeCategorySlots = category => category.slots || [category.slot];

/** The slot an item of `category` is worn in. */
export const wardrobeItemSlot = (category, item) => item?.slot || category.slot;

export const WARDROBE_SLOTS = Object.freeze(WARDROBE_CATEGORIES.flatMap(wardrobeCategorySlots));

/** The category that holds `slot`. */
export function findWardrobeCategory(slot) {
  return WARDROBE_CATEGORIES.find(category => wardrobeCategorySlots(category).includes(slot)) || null;
}

export function normalizeWardrobeCharacter(value) {
  return WARDROBE_CHARACTERS.some(character => character.id === value) ? value : DEFAULT_WARDROBE_CHARACTER;
}

export function findWardrobeItem(slot, itemId) {
  if (itemId == null || itemId === "none") return null;
  const category = findWardrobeCategory(slot);
  return category?.items.find(item => item.id === itemId && wardrobeItemSlot(category, item) === slot) || null;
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
  if (wear.nodes || wear.url || wear.held) return wear;
  return wear[character] || null;
}

export function isWardrobeItemAvailable(item, character) {
  if (!item || item.id === "none") return true;
  return !!wardrobeWearFor(item, character);
}

/**
 * Whose piece is it? Map of every node name, piece url, garment url and held url an outfit uses -> `slot__item-id`,
 * the name its settings have in snow360-clothes-fit.json.
 */
export function wardrobeFitIds(outfit, character) {
  const ids = new Map();
  for (const slot of WARDROBE_SLOTS) {
    const item = findWardrobeItem(slot, outfit?.[slot]);
    const wear = wardrobeWearFor(item, character);
    const piece = wear?.nodes && pieceFile(item.id, character);
    for (const name of [...(wear?.nodes || []), piece, wear?.url, wear?.held]) if (name) ids.set(name, `${slot}__${item.id}`);
  }
  return ids;
}

/** Every node name any catalog item can show (for any character). */
export const WARDROBE_NODE_NAMES = Object.freeze([...new Set(
  WARDROBE_CATEGORIES.flatMap(category => category.items.flatMap(item => {
    const wear = item.wear;
    if (!wear) return [];
    const variants = wear.nodes || wear.url || wear.held ? [wear] : Object.values(wear);
    return variants.flatMap(variant => variant.nodes || []);
  })),
)]);

/** Every morph any catalog item drives; reset to 0 when not driven. */
export const WARDROBE_MORPH_NAMES = Object.freeze([...new Set([
  ...Object.keys(WARDROBE_MORPH_DEFAULTS),
  ...WARDROBE_CATEGORIES.flatMap(category => category.items.flatMap(item => Object.keys(item.morphs || {}))),
  ...Object.values(WARDROBE_LEGWEAR_FIT_MORPHS).flatMap(Object.keys), "BulkyOn_Fit", "CollarOn_Fit", "BackOn_Fit", "SkirtOn_Fit",
  ...WARDROBE_BELT_MORPHS, ...WARDROBE_ARM_MORPHS, ...WARDROBE_CAPE_MORPHS, ...WARDROBE_HOODIE_MORPHS,
])]);

const ROUND_THE_BODY = new Set(["top", "bottom", "skirt", "suit"]);
/** The room the Golden Heart Belt, the Golden Maiden Arm Guards, the Golden Maiden Cape and the Bubblegum Tied Hoodie need for everything worn under them (WARDROBE_ROOM). */
function roomMorphs(worn) {
  const layers = worn.filter(({ slot }) => ROUND_THE_BODY.has(slot));
  const rooms = layers.map(({ slot, item }) => WARDROBE_ROOM[`${slot}:${item.id}`] || {});
  const most = (names, of) => names.map((name, i) => [name, Math.max(0, ...rooms.map((room) => of(room)?.[i] || 0))]);
  return Object.fromEntries([
    ...most(WARDROBE_BELT_MORPHS, (room) => (layers.length > 1 && room.over) || room.belt),
    ...most(WARDROBE_ARM_MORPHS, (room) => room.arms),
    ...most(WARDROBE_CAPE_MORPHS, (room) => room.cape),
    ...most(WARDROBE_HOODIE_MORPHS, (room) => room.hoodie),
  ]);
}

/** Default morph values, then each worn item's morphs, then the exclusive groups resolved. */
function fitMorphs(worn) {
  const morphs = Object.fromEntries(WARDROBE_MORPH_NAMES.map(name => [name, WARDROBE_MORPH_DEFAULTS[name] ?? 0]));
  for (const { slot, item } of worn) {
    Object.assign(morphs, item.morphs || {}, WARDROBE_LEGWEAR_FIT_MORPHS[`${slot}:${item.id}`] || {});
    const [body = 0, neck = 0, back = 0] = WARDROBE_THICK_CLOTHES[`${slot}:${item.id}`] || [];
    morphs.BulkyOn_Fit = Math.max(morphs.BulkyOn_Fit, body);
    morphs.CollarOn_Fit = Math.max(morphs.CollarOn_Fit, neck);
    morphs.BackOn_Fit = Math.max(morphs.BackOn_Fit, back);
    if (slot === "skirt") morphs.SkirtOn_Fit = 1; // tops make room for any skirt
  }
  for (const group of WARDROBE_EXCLUSIVE_MORPHS) {
    const winner = group.find(name => morphs[name]);
    for (const name of group) if (name !== winner) morphs[name] = 0;
  }
  return morphs;
}

/**
 * Resolve a saved outfit into what to render for one character:
 * { nodes: Set<string>, pieces: string[], urls: string[], helds: string[], morphs: {name: value},
 *   garmentMorphs: {url: morphs} }.
 * `pieces` are the files that hold the meshes named in `nodes` (one per item).
 * `garmentMorphs` replaces `morphs` for the garment GLBs of `waist` items (the belt): a
 * `cropped` top ends above the waist, so its fit morphs (ShirtOn_Fit) count for everything
 * at the neck and chest but not for what sits on the waist.
 */
export function resolveWardrobe(outfit, character) {
  const nodes = new Set();
  const pieces = [];
  const urls = [];
  const helds = [];
  const worn = [];
  const waistUrls = [];
  const hidden = new Set(WARDROBE_SLOTS.flatMap(slot => findWardrobeItem(slot, outfit?.[slot])?.hides || []));
  for (const slot of WARDROBE_SLOTS) {
    if (hidden.has(slot)) continue;
    const item = findWardrobeItem(slot, outfit?.[slot]);
    const wear = wardrobeWearFor(item, character);
    if (!wear) continue;
    wear.nodes?.forEach(name => nodes.add(name));
    if (wear.nodes) pieces.push(pieceFile(item.id, character));
    if (wear.url) urls.push(wear.url);
    if (wear.url && item.waist) waistUrls.push(wear.url);
    if (wear.held) helds.push(wear.held);
    worn.push({ slot, item });
  }
  const lift = Math.max(0, ...worn.map(({ item }) => item.lift || 0));
  const room = roomMorphs(worn);
  const morphs = { ...fitMorphs(worn), ...room };
  const goggles = gogglesFit(outfit, worn.find(({ slot }) => slot === "hat")?.item, !morphs.NoHood_Fit);
  if (goggles) Object.assign(morphs, { NoHood_Fit: goggles.bare ? 1 : 0, OverEyes_Fit: goggles.eyes ? 1 : 0 });
  const garmentMorphs = {};
  if (waistUrls.length) {
    const waist = { ...fitMorphs(worn.filter(({ item }) => !item.cropped)), ...room };
    for (const url of waistUrls) garmentMorphs[url] = waist;
  }
  return { nodes, pieces, urls, helds, morphs, garmentMorphs, lift, goggles, overBoots: worn.find(({ item }) => item.overBoots)?.item.overBoots ?? null };
}
