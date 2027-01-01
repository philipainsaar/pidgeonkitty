import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {
  WARDROBE_CATEGORIES, WARDROBE_CHARACTERS, WARDROBE_NODE_NAMES, resolveWardrobe,
  WARDROBE_FITTED_FROM, wardrobeWearFor, isWardrobeItemAvailable, findWardrobeItem, WARDROBE_SLOTS, findWardrobeCategory, WARDROBE_THICK_CLOTHES, wardrobeItemSlot,
} from "../components/snow360WardrobeCatalog.js";
import { WARDROBE_ARM_MORPHS, WARDROBE_BELT_MORPHS, WARDROBE_CAPE_MORPHS, WARDROBE_ROOM } from "../components/snow360WardrobeRoom.js";
import {
  readSnow360Outfit, writeSnow360Outfit, SNOW360_OUTFIT_KEY, EMPTY_SNOW360_OUTFIT,
} from "../components/snow360Wardrobe.js";

/** Whose file of a fitted piece a friend wears: its own, or the bear's for the lamb, which has the same head. */
const fittedTo = (character, id) => { const c = character.replace("alien-", ""); return c === "lamb" && !WARDROBE_FITTED_FROM[character].made.includes(id) ? "bear" : c; };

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

test("every ready item has a unique id, a thumbnail on disk and a wear for each character it lists", () => {
  for (const category of WARDROBE_CATEGORIES) {
    const ids = category.items.map(item => item.id);
    assert.equal(new Set(ids).size, ids.length, category.id);
    for (const item of category.items) {
      assert.ok(fs.existsSync(new URL(`../public${item.image}`, import.meta.url)), item.image);
      if (item.ready && item.id !== "none") {
        for (const c of WARDROBE_CHARACTERS) {
          if (item.characters && !item.characters.includes(c.id)) continue;
          assert.ok(wardrobeWearFor(item, c.id), `${item.id}/${c.id}`);
        }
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

test("all in-GLB wardrobe nodes are known to the catalog, and the Rainbow boots have a file of their own", () => {
  for (const style of ["Rainbow", "Panda"]) for (const part of ["Jacket", "ZipperTab", "Hood", "Glasses", "Gloves", "Pants", "Boots"]) {
    if (`${style}_${part}` !== "Rainbow_Boots") assert.ok(WARDROBE_NODE_NAMES.includes(`${style}_${part}`), `${style}_${part}`);
  }
  assert.ok(!WARDROBE_NODE_NAMES.includes("Rainbow_Boots"), "sewn anew by tools/wardrobe/rainbow_boots.mjs");
  assert.ok(resolveWardrobe({ shoes: "rainbow-boots" }, "alien-koala").urls.includes("/models/rainbow-boots.glb"));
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
  writeSnow360Outfit(storage, { character: "alien-bear", top: "rainbow-jacket", shoes: "nope", hat: "hat-of-long-ago" });
  let saved = readSnow360Outfit(storage);
  assert.equal(saved.character, "alien-bear");
  assert.equal(saved.top, "rainbow-jacket");
  assert.equal(saved.shoes, null, "unknown item");
  assert.equal(saved.hat, null, "an item the catalog no longer has");
  writeSnow360Outfit(storage, "panda-jacket");
  saved = readSnow360Outfit(storage);
  assert.equal(saved.top, "panda-jacket");
  assert.equal(saved.character, "alien-bear");
  storage.setItem(SNOW360_OUTFIT_KEY, JSON.stringify({ version: 1, character: "dragon", top: "bubblegum-vest" }));
  assert.deepEqual(readSnow360Outfit(storage), { ...EMPTY_SNOW360_OUTFIT });
});

test("penguin wears the hoods and boots tuck its feet", () => {
  for (const id of ["rainbow-hood", "panda-hood"]) {
    assert.equal(isWardrobeItemAvailable(findWardrobeItem("hat", id), "alien-penguin"), true, id);
  }
  const { nodes, morphs } = resolveWardrobe({ hat: "rainbow-hood", shoes: "rainbow-boots", top: "panda-jacket", accessory: "rainbow-goggles" }, "alien-penguin");
  assert.equal(nodes.has("Rainbow_Hood"), true);
  assert.equal(morphs.NoHood_Fit, 0, "goggles sit over the hood");
  assert.equal(morphs.Feet_Tuck, 1);
  assert.equal(resolveWardrobe({ accessory: "panda-goggles" }, "alien-penguin").morphs.NoHood_Fit, 1);
  assert.equal(resolveWardrobe({}, "alien-penguin").morphs.Feet_Tuck, 0);
  assert.equal(readSnow360Outfit(memory()).character, "alien-cat");
});

test("Cherry Chalet: suit covers top/bottom/skirt, boots tuck it, per-head balaclava and goggles", () => {
  const outfit = { top: "panda-jacket", bottom: "rainbow-pants", skirt: "pastel-tutu", suit: "cherry-chalet-suit",
    shoes: "cherry-chalet-boots", gloves: "cherry-chalet-gloves", hat: "cherry-chalet-balaclava", accessory: "cherry-chalet-goggles" };
  for (const [character, head] of [["alien-cat", "cat"], ["alien-bear", "bear"], ["alien-penguin", "penguin"]]) {
    const { nodes, urls, morphs } = resolveWardrobe(outfit, character);
    assert.equal(nodes.size, 0, "covered in-GLB pieces are hidden");
    assert.deepEqual(urls.sort(), ["/models/cherry-chalet-boots.glb", `/models/cherry-chalet-balaclava-${head}.glb`,
      "/models/cherry-chalet-gloves.glb", `/models/cherry-chalet-goggles-${head}.glb`, "/models/cherry-chalet-suit.glb"].sort());
    for (const url of urls) assert.ok(fs.existsSync(new URL(`../public${url}`, import.meta.url)), url);
    assert.equal(morphs.BootsOn_Tuck, 1);
    assert.equal(morphs.NoHood_Fit, 0, "goggles sit over the balaclava");
    assert.equal(resolveWardrobe({ accessory: "cherry-chalet-goggles" }, character).morphs.NoHood_Fit, 1);
  }
  assert.equal(resolveWardrobe({ suit: "cherry-chalet-suit" }, "alien-cat").morphs.BootsOn_Tuck, 0);
});

const PRINTED = ["strawberry-leggings", "sweet-treats-leggings", "sleepy-sky-leggings", "bows-flowers-leggings"]; // tools/wardrobe/soft_legs.mjs
const LEGWEAR = { legs: ["pastel-leggings", ...PRINTED, "fishnet-tights"], socks: ["knit-socks"], legwarmers: ["leg-warmers"] };
const legwearUrls = (urls) => urls.filter(url => /leggings|fishnet|socks|warmers/.test(url)).sort();

/** targetNames of the one mesh in a GLB written by tools/legwear/build_legwear.py */
function glbTargetNames(url) {
  const bytes = fs.readFileSync(new URL(`../public${url}`, import.meta.url));
  const json = JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)).toString());
  return json.meshes[0].extras?.targetNames || [];
}

test("legwear layers: tights (leggings OR net), socks and leg warmers are separate slots in one Legs tab", () => {
  const category = findWardrobeCategory("socks");
  assert.equal(category.id, "legwear");
  assert.deepEqual(category.slots, ["legs", "socks", "legwarmers"]);
  for (const slot of category.slots) {
    assert.ok(WARDROBE_SLOTS.includes(slot), slot);
    assert.equal(findWardrobeCategory(slot), category);
  }
  for (const [slot, ids] of Object.entries(LEGWEAR)) for (const id of ids) {
    assert.ok(findWardrobeItem(slot, id), `${id} in ${slot}`);
    for (const other of Object.keys(LEGWEAR)) if (other !== slot) assert.equal(findWardrobeItem(other, id), null, `${id} not in ${other}`);
  }
  for (const [character, c] of [["alien-cat", "cat"], ["alien-bear", "bear"], ["alien-penguin", "penguin"]]) {
    const { urls } = resolveWardrobe({ legs: "fishnet-tights", socks: "knit-socks", legwarmers: "leg-warmers" }, character);
    assert.deepEqual(legwearUrls(urls), [`/models/fishnet-tights-${c}.glb`, `/models/knit-socks-${c}.glb`, `/models/leg-warmers-${c}.glb`]);
    for (const url of urls) assert.ok(fs.existsSync(new URL(`../public${url}`, import.meta.url)), url);
  }
  // Layers stack with boots, skirts and shorts; a suit only hides top / bottom / skirt.
  const { urls } = resolveWardrobe({ legs: "pastel-leggings", socks: "knit-socks", legwarmers: "leg-warmers",
    suit: "cherry-chalet-suit", shoes: "cherry-chalet-boots" }, "alien-cat");
  assert.equal(legwearUrls(urls).length, 3);
});

test("the Starry Plush Shorts sink tights and socks under them and lift the warmers over them", () => {
  const shorts = resolveWardrobe({ bottom: "base-shorts", top: "base-tee", legs: "pastel-leggings" }, "alien-bear").morphs;
  assert.equal(shorts.UnderShorts_Fit, 1, "not part of the tutu's exclusive fit group");
  assert.equal(shorts.OverShorts_Fit, 1);
  for (const outfit of [{}, { bottom: "rainbow-pants" }, { bottom: "base-shorts", suit: "candy-onesie" }]) {
    const morphs = resolveWardrobe(outfit, "alien-cat").morphs;
    assert.equal(morphs.UnderShorts_Fit, 0, JSON.stringify(outfit));
    assert.equal(morphs.OverShorts_Fit, 0, JSON.stringify(outfit));
  }
  for (const c of ["cat", "bear", "penguin"]) {
    for (const id of ["pastel-leggings", ...PRINTED, "fishnet-tights", "knit-socks"]) {
      assert.ok(glbTargetNames(`/models/${id}-${c}.glb`).includes("UnderShorts_Fit"), `${id}-${c}`);
    }
    assert.ok(glbTargetNames(`/models/leg-warmers-${c}.glb`).includes("OverShorts_Fit"), `leg-warmers-${c}`);
  }
  // Socks on the penguin's feet follow its Feet_Tuck into boots; leggings, net and warmers leave the feet bare.
  assert.ok(glbTargetNames("/models/knit-socks-penguin.glb").includes("Feet_Tuck"));
  for (const id of ["pastel-leggings", ...PRINTED, "fishnet-tights", "leg-warmers"]) {
    assert.ok(!glbTargetNames(`/models/${id}-penguin.glb`).includes("Feet_Tuck"), id);
  }
});

test("embroidered leggings: soft knit with their own motifs, for every character", () => {
  const start = (url) => { const bytes = fs.readFileSync(new URL(`../public${url}`, import.meta.url)); assert.ok(bytes.length < 1e6, `${url} is ${bytes.length} bytes`); return JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)).toString()); };
  for (const id of PRINTED) {
    for (const { id: character } of WARDROBE_CHARACTERS) {
      const urls = legwearUrls(resolveWardrobe({ legs: id }, character).urls), c = fittedTo(character, id);
      assert.deepEqual(urls, [`/models/${id}-${["bear", "penguin"].includes(c) ? c : "cat"}.glb`], character);
    }
    for (const c of ["cat", "bear", "penguin"]) {
      const url = `/models/${id}-${c}.glb`, { images, materials } = start(url);
      assert.equal(images.length, 9, `${url}: colour, relief and shine of the knit, the ribs and the motifs`);
      for (const { name } of materials) assert.match(name, new RegExp(id.replaceAll("-", ""), "i"), url);
      assert.equal(materials.filter((m) => m.extras.patch).length, 1, `${url}: the motifs lie flat on the knit`);
      assert.deepEqual(glbTargetNames(url), glbTargetNames(`/models/pastel-leggings-${c}.glb`), url);
    }
  }
});

test("legwear saved in the old single Legwear slot moves to its own layer", () => {
  const storage = memory();
  storage.setItem(SNOW360_OUTFIT_KEY, JSON.stringify({ version: 1, character: "alien-cat", legs: "knit-socks" }));
  let saved = readSnow360Outfit(storage);
  assert.equal(saved.legs, null);
  assert.equal(saved.socks, "knit-socks");
  storage.setItem(SNOW360_OUTFIT_KEY, JSON.stringify({ version: 1, legs: "leg-warmers", legwarmers: "leg-warmers" }));
  assert.equal(readSnow360Outfit(storage).legwarmers, "leg-warmers");
  saved = writeSnow360Outfit(storage, { legs: "fishnet-tights", socks: "knit-socks", legwarmers: "leg-warmers" });
  assert.deepEqual([saved.legs, saved.socks, saved.legwarmers], ["fishnet-tights", "knit-socks", "leg-warmers"]);
  assert.equal(writeSnow360Outfit(storage, { socks: "pastel-leggings" }).socks, null, "leggings are not socks");
});

test("tights reach the skirts' waistband; the snow pants tuck their top in, tops and jackets just cover it", () => {
  for (const id of ["rainbow-pants", "panda-pants"]) {
    const morphs = resolveWardrobe({ bottom: id, top: "base-tee", legs: "pastel-leggings" }, "alien-cat").morphs;
    assert.equal(morphs.UnderSnowPants_Fit, 1, id);
    assert.equal(morphs.ShirtOn_Fit, 1, "the tee still wins the tutu's exclusive fit group");
  }
  assert.equal(resolveWardrobe({ bottom: "rainbow-pants", suit: "candy-onesie" }, "alien-cat").morphs.UnderSnowPants_Fit, 0);
  assert.equal(resolveWardrobe({ skirt: "pastel-tutu" }, "alien-cat").morphs.UnderSnowPants_Fit, 0);
  for (const c of ["cat", "bear", "penguin"]) for (const id of ["pastel-leggings", ...PRINTED, "fishnet-tights"]) {
    const names = glbTargetNames(`/models/${id}-${c}.glb`);
    assert.ok(names.includes("UnderSnowPants_Fit") && names.includes("UnderShorts_Fit"), `${id}-${c}`);
  }
});

test("the sailor swimsuit (closed back) no longer tucks the tights' waistband", () => {
  for (const character of ["alien-cat", "alien-bear", "alien-penguin"]) {
    assert.ok(!resolveWardrobe({ suit: "pastel-sailor", legs: "fishnet-tights" }, character).morphs.UnderSailor_Fit);
  }
});

test("the sailor swimsuit is fitted to all three characters", () => {
  for (const c of ["cat", "bear", "penguin"]) {
    assert.deepEqual(resolveWardrobe({ suit: "pastel-sailor" }, `alien-${c}`).urls, [`/models/pastel-sailor-${c}.glb`]);
  }
});


test("the Lace Stripe Polo: one GLB for every character, skirts sit over it, its hem tucks into pants and shorts", () => {
  const polo = findWardrobeItem("top", "lace-polo");
  assert.equal(polo.label, "Lace Stripe Polo");
  assert.equal(findWardrobeCategory("top").id, "tops");
  const names = glbTargetNames("/models/lace-polo.glb");
  for (const name of ["PantsOn_Fit", "Wave_Round", ...Array.from({ length: 7 }, (_, i) => `Shoulder_Lift_0${i + 1}`)]) {
    assert.ok(names.includes(name), name);
  }
  for (const character of ["alien-cat", "alien-bear", "alien-penguin"]) {
    const alone = resolveWardrobe({ top: "lace-polo" }, character);
    assert.deepEqual(alone.urls, ["/models/lace-polo.glb"], character);
    assert.equal(alone.nodes.size, 0);
    assert.equal(alone.morphs.PantsOn_Fit, 0, "hem hangs free without bottoms");
    assert.equal(resolveWardrobe({ top: "lace-polo", skirt: "pastel-tutu" }, character).morphs.ShirtOn_Fit, 1);
    for (const bottom of ["rainbow-pants", "panda-pants", "base-shorts"]) {
      const morphs = resolveWardrobe({ top: "lace-polo", bottom }, character).morphs;
      assert.equal(morphs.PantsOn_Fit, 1, bottom);
      assert.equal(morphs.ShirtOn_Fit, 1, `${bottom}: the polo still wins the skirts' fit group`);
    }
    assert.equal(resolveWardrobe({ top: "lace-polo", bottom: "rainbow-pants", suit: "candy-onesie" }, character).urls
      .includes("/models/lace-polo.glb"), false, "a suit covers the polo");
  }
});

test("Pink Midnight Ruffles: tee, ruffle skirt and necklaces are one shared GLB each, fitted by the outfit's fit morphs", () => {
  assert.equal(findWardrobeItem("top", "pink-midnight-tee").label, "Pink Midnight Tee");
  assert.equal(findWardrobeItem("skirt", "pink-midnight-skirt").label, "Pink Midnight Ruffle Skirt");
  assert.equal(findWardrobeItem("necklace", "pink-midnight-necklaces").label, "Pink Midnight Necklaces");
  assert.equal(findWardrobeCategory("necklace").id, "accessories");
  assert.deepEqual(findWardrobeCategory("necklace").slots, ["accessory", "belt", "necklace", "bag", "horns", "ears", "wings"]);
  assert.deepEqual(glbTargetNames("/models/pink-midnight-tee.glb"), []);
  for (const name of ["ShortsOn_Fit", "SnowPantsOn_Fit", "ShirtOn_Fit"]) {
    assert.ok(glbTargetNames("/models/pink-midnight-skirt.glb").includes(name), name);
  }
  assert.deepEqual(glbTargetNames("/models/pink-midnight-necklaces.glb"), ["ShirtOn_Fit"]);
  const outfit = { top: "pink-midnight-tee", skirt: "pink-midnight-skirt", necklace: "pink-midnight-necklaces",
    accessory: "rainbow-goggles", belt: "pink-punk-belt" };
  for (const character of ["alien-cat", "alien-bear", "alien-penguin"]) {
    const { urls, nodes, morphs } = resolveWardrobe(outfit, character);
    assert.deepEqual(urls.sort(), ["/models/pink-midnight-necklaces.glb", "/models/pink-midnight-skirt.glb",
      "/models/pink-midnight-tee.glb", "/models/pink-punk-belt.glb"], character);
    for (const url of urls) assert.ok(fs.existsSync(new URL(`../public${url}`, import.meta.url)), url);
    assert.ok(nodes.has("Rainbow_Glasses"), "goggles, belt and necklaces are worn together");
    assert.equal(morphs.ShirtOn_Fit, 1);
    const bare = resolveWardrobe({ necklace: "pink-midnight-necklaces", skirt: "pink-midnight-skirt" }, character).morphs;
    assert.equal(bare.ShirtOn_Fit, 0, "bare chest");
    assert.equal(resolveWardrobe({ skirt: "pink-midnight-skirt", bottom: "base-shorts" }, character).morphs.ShortsOn_Fit, 1);
    assert.equal(resolveWardrobe({ skirt: "pink-midnight-skirt", bottom: "rainbow-pants" }, character).morphs.SnowPantsOn_Fit, 1);
    assert.ok(!resolveWardrobe({ ...outfit, top: "rainbow-jacket" }, character).urls.includes("/models/pink-midnight-skirt.glb"),
      "a puffer jacket hides the skirt");
    assert.deepEqual(resolveWardrobe({ ...outfit, suit: "candy-onesie" }, character).urls.filter(u => /pink-midnight/.test(u)),
      ["/models/pink-midnight-necklaces.glb"], "a suit hides tee and skirt, the necklaces stay");
  }
});

test("Pink Punk: crop tanks, cargo shorts, studded belt and tie are one shared GLB each", () => {
  const ids = { top: ["pink-punk-tank", "white-tank"], bottom: ["pink-punk-shorts"], belt: ["pink-punk-belt"], scarf: ["punk-tie"] };
  for (const [slot, list] of Object.entries(ids)) for (const id of list) {
    const item = findWardrobeItem(slot, id);
    assert.ok(item?.ready, `${id} in ${slot}`);
    assert.ok(fs.existsSync(new URL(`../public/models/${id}.glb`, import.meta.url)), id);
  }
  assert.equal(findWardrobeItem("top", "white-tank").label, "Ice Cream Swirl Tank");
  assert.equal(findWardrobeCategory("belt").id, "accessories");
  assert.deepEqual(glbTargetNames("/models/pink-punk-shorts.glb"), ["BootsOn_Tuck"]);
  assert.deepEqual(glbTargetNames("/models/pink-punk-belt.glb").sort(), ["ShirtOn_Fit", "ShortsOn_Fit", "SnowPantsOn_Fit"]);
  for (const character of ["alien-cat", "alien-bear", "alien-penguin"]) {
    const a = resolveWardrobe({ top: "pink-punk-tank", bottom: "pink-punk-shorts", belt: "pink-punk-belt", accessory: "rainbow-goggles" }, character);
    assert.deepEqual(a.urls.sort(), ["/models/pink-punk-belt.glb", "/models/pink-punk-shorts.glb", "/models/pink-punk-tank.glb"], character);
    assert.ok(a.nodes.has("Rainbow_Glasses"), "belt and goggles are worn together");
    // Crop tanks count as a worn top (necklaces sit over them), but end above the waist:
    // the belt rides on the shorts, not on a tee hem.
    assert.deepEqual([a.morphs.ShirtOn_Fit, a.morphs.ShortsOn_Fit], [1, 0]);
    const beltFit = a.garmentMorphs["/models/pink-punk-belt.glb"];
    assert.deepEqual([beltFit.ShortsOn_Fit, beltFit.ShirtOn_Fit, beltFit.SnowPantsOn_Fit], [1, 0, 0]);
    assert.deepEqual(Object.keys(a.garmentMorphs), ["/models/pink-punk-belt.glb"], "only the belt gets its own fit");
    for (const top of ["pink-punk-tank", "white-tank"]) {
      assert.equal(resolveWardrobe({ top, necklace: "pink-midnight-necklaces" }, character).morphs.ShirtOn_Fit, 1, top);
      const bare = resolveWardrobe({ top, belt: "pink-punk-belt" }, character).garmentMorphs["/models/pink-punk-belt.glb"];
      assert.deepEqual([bare.ShirtOn_Fit, bare.ShortsOn_Fit, bare.SnowPantsOn_Fit], [0, 0, 0], `${top}: belt on the bare waist`);
    }
    assert.equal(a.morphs.UnderShorts_Fit, 1, "tights sink under the cargo shorts like the Starry ones");
    assert.equal(a.morphs.BootsOn_Tuck, 0);
    assert.equal(resolveWardrobe({ bottom: "pink-punk-shorts", shoes: "rainbow-boots" }, character).morphs.BootsOn_Tuck, 1);
    assert.equal(resolveWardrobe({ top: "lace-polo", bottom: "pink-punk-shorts" }, character).morphs.PantsOn_Fit, 1);
    const belt = (outfit) => resolveWardrobe({ ...outfit, belt: "pink-punk-belt" }, character).garmentMorphs["/models/pink-punk-belt.glb"];
    assert.equal(belt({ top: "base-tee", bottom: "pink-punk-shorts" }).ShirtOn_Fit, 1, "over a long tee");
    assert.equal(belt({ bottom: "rainbow-pants", top: "white-tank" }).SnowPantsOn_Fit, 1, "on snow pants");
    const b = resolveWardrobe({ top: "white-tank", scarf: "punk-tie", bottom: "pink-punk-shorts" }, character);
    assert.deepEqual(b.urls.sort(), ["/models/pink-punk-shorts.glb", "/models/punk-tie.glb", "/models/white-tank.glb"], character);
    assert.ok(!resolveWardrobe({ top: "white-tank", bottom: "pink-punk-shorts", suit: "candy-onesie" }, character).urls
      .some(url => /tank|punk-shorts/.test(url)), "a suit covers tank and shorts");
  }
});

test("marshmallow scarves, candy outfit and necklaces: one GLB each for all characters", () => {
  const outfit = { top: "candy-vest", skirt: "candy-skirt", scarf: "marshmallow-twist-scarf", necklace: "candy-necklace" };
  for (const { id: character } of WARDROBE_CHARACTERS) {
    const { urls } = resolveWardrobe(outfit, character);
    assert.deepEqual(urls.sort(), ["/models/candy-necklace.glb", "/models/candy-skirt.glb", "/models/candy-vest.glb", "/models/marshmallow-twist-scarf.glb"]);
    for (const url of urls) assert.ok(fs.existsSync(new URL(`../public${url}`, import.meta.url)), url);
  }
  for (const id of ["marshmallow-twist-scarf", "marshmallow-berry-scarf", "marshmallow-puff-scarf"]) assert.ok(findWardrobeItem("scarf", id)?.ready, id);
  for (const id of ["marshmallow-collar", "candy-necklace"]) assert.ok(findWardrobeItem("necklace", id)?.ready, id);
  assert.ok(findWardrobeItem("top", "candy-vest")?.cropped);
  for (const [character, head] of [["alien-cat", "cat"], ["alien-bear", "bear"], ["alien-penguin", "penguin"]]) {
    const { urls } = resolveWardrobe({ hat: "candy-beret" }, character);
    assert.deepEqual(urls, [`/models/candy-beret-${head}.glb`]);
    assert.ok(fs.existsSync(new URL(`../public${urls[0]}`, import.meta.url)), urls[0]);
  }
});

test("new headwear: one fitted GLB per character, icon present", () => {
  const ids = ["candy-bead-hat", "star-cap", "star-beret", "snow-pom-beret", "strawberry-hat", "hawaiian-bucket-hat", "hawaiian-sun-hat", "ice-cream-hat", "baker-hat", "space-helmet", "cherry-helmet", "sun-visor", "star-headset", "bow-diadem", "flower-hairpin", "wave-pom-beanie"];
  for (const id of ids) {
    const item = findWardrobeItem("hat", id);
    assert.ok(item?.ready, id);
    assert.ok(fs.existsSync(new URL(`../public${item.image}`, import.meta.url)), item.image);
    for (const [character, head] of [["alien-cat", "cat"], ["alien-bear", "bear"], ["alien-penguin", "penguin"]]) {
      const { urls } = resolveWardrobe({ hat: id }, character);
      assert.deepEqual(urls, [`/models/${id}-${head}.glb`]);
      assert.ok(fs.existsSync(new URL(`../public${urls[0]}`, import.meta.url)), urls[0]);
    }
  }
});

test("helmet, visor, sunglasses: every character has its own fitted GLB", () => {
  for (const [slot, id] of [["hat", "aqua-velocity-helmet"], ["hat", "pearl-seashell-visor"], ["accessory", "amber-retro-sunglasses"], ["hat", "bunny-aviator-hood"], ["hat", "bunny-aviator-hair"], ["hat", "titan-helmet"], ["accessory", "scarlet-rose-bat-sunglasses"], ["hat", "festive-demon-hat"], ["hat", "festive-demon-hair"], ["accessory", "festive-demon-ruby-glasses"], ["horns", "festive-demon-horns"], ["ears", "festive-demon-elf-ears"], ["hat", "rose-ribbon-hair"], ["hat", "demonette-princess-hair"], ["horns", "demonette-princess-horns"]]) {
    const item = findWardrobeItem(slot, id);
    assert.ok(item?.ready, id);
    assert.ok(fs.existsSync(new URL(`../public${item.image}`, import.meta.url)), item.image);
    for (const { id: character } of WARDROBE_CHARACTERS) {
      const { urls } = resolveWardrobe({ [slot]: id }, character);
      assert.deepEqual(urls, [`/models/${id}-${fittedTo(character, id)}.glb`]);
      assert.ok(fs.existsSync(new URL(`../public${urls[0]}`, import.meta.url)), urls[0]);
    }
  }
});

test("Cloud Hoodie and Star Biker Jacket: one GLB each for all characters, hem over pants", () => {
  for (const { id: character } of WARDROBE_CHARACTERS) {
    for (const [id, url] of [["cloud-hoodie", "/models/cloud-hoodie.glb"], ["biker-jacket", "/models/biker-jacket.glb"], ["claw-star-shirt", "/models/claw-star-shirt.glb"]]) {
      const { urls, morphs } = resolveWardrobe({ top: id, bottom: "rainbow-pants" }, character);
      assert.deepEqual(urls, [url]);
      assert.equal(morphs.PantsOn_Fit, 1);
      assert.equal(morphs.ShirtOn_Fit, 1);
      assert.ok(fs.existsSync(new URL(`../public${url}`, import.meta.url)), url);
    }
  }
  assert.deepEqual(resolveWardrobe({ top: "biker-jacket", skirt: "pastel-tutu" }, "alien-cat").urls, ["/models/biker-jacket.glb"], "skirt hidden");
});

test("star socks, fluffy warmers and ankle cuffs: fitted per character in the socks / warmers layers", () => {
  for (const [slot, id] of [["socks", "star-socks"], ["legwarmers", "fluffy-cuff-warmers"], ["legwarmers", "star-scrunch-warmers"], ["legwarmers", "fluffy-ankle-cuffs"], ["legwarmers", "candy-leg-spirals"], ["shoes", "candy-bead-boots"], ["shoes", "candy-heart-boots"], ["shoes", "candy-bead-sandals"]]) {
    assert.ok(findWardrobeItem(slot, id)?.ready, id);
    for (const [character, head] of [["alien-cat", "cat"], ["alien-bear", "bear"], ["alien-penguin", "penguin"]]) {
      const { urls } = resolveWardrobe({ [slot]: id }, character);
      assert.deepEqual(urls, [`/models/${id}-${head}.glb`]);
      assert.ok(fs.existsSync(new URL(`../public${urls[0]}`, import.meta.url)), urls[0]);
    }
  }
});

test("Galaxy Star Boots: per character, tuck pants and penguin feet, hide the leg warmers", () => {
  for (const [character, head] of [["alien-cat", "cat"], ["alien-bear", "bear"], ["alien-penguin", "penguin"]]) {
    const { urls, morphs } = resolveWardrobe({ shoes: "galaxy-star-boots", bottom: "rainbow-pants", socks: "star-socks", legwarmers: "fluffy-cuff-warmers" }, character);
    assert.deepEqual(urls.sort(), [`/models/galaxy-star-boots-${head}.glb`, `/models/star-socks-${head}.glb`]);
    assert.equal(morphs.BootsOn_Tuck, 1);
    assert.equal(morphs.Feet_Tuck, 1);
    assert.ok(fs.existsSync(new URL(`../public/models/galaxy-star-boots-${head}.glb`, import.meta.url)));
  }
});

test("star accessories: glasses, spiked choker and star bag are one GLB each and worn together in Extras", () => {
  const outfit = { accessory: "star-glasses", necklace: "spike-choker", bag: "star-bag", belt: "pink-punk-belt" };
  for (const character of ["alien-cat", "alien-bear", "alien-penguin"]) {
    const { urls, morphs } = resolveWardrobe(outfit, character);
    assert.deepEqual(urls.sort(), ["/models/pink-punk-belt.glb", "/models/spike-choker.glb", "/models/star-bag.glb", "/models/star-glasses.glb"]);
    assert.equal(morphs.NoHood_Fit, 1);
    assert.equal(resolveWardrobe({ ...outfit, hat: "rainbow-hood" }, character).morphs.NoHood_Fit, 0);
    assert.equal(resolveWardrobe({ ...outfit, top: "base-tee" }, character).morphs.ShirtOn_Fit, 1);
  }
  assert.equal(findWardrobeCategory("bag").id, "accessories");
  for (const id of ["star-glasses", "heart-glasses", "spike-choker", "star-bag"])
    assert.ok(fs.existsSync(new URL(`../public/models/${id}.glb`, import.meta.url)), id);
  assert.deepEqual(glbTargetNames("/models/star-glasses.glb"), ["NoHood_Fit"]);
  assert.deepEqual(glbTargetNames("/models/heart-glasses.glb"), ["NoHood_Fit"]);
  assert.deepEqual(glbTargetNames("/models/spike-choker.glb"), ["ShirtOn_Fit"]);
  assert.deepEqual(glbTargetNames("/models/star-bag.glb"), ["ShirtOn_Fit"]);
});

test("seashell crossbody bag: one GLB in the Extras bag slot, strap lifts over tops", () => {
  for (const character of ["alien-cat", "alien-bear", "alien-penguin"]) {
    const { urls } = resolveWardrobe({ bag: "seashell-crossbody-bag" }, character);
    assert.ok(urls.includes("/models/seashell-crossbody-bag.glb"));
    assert.equal(resolveWardrobe({ bag: "seashell-crossbody-bag", top: "base-tee" }, character).morphs.ShirtOn_Fit, 1);
  }
  assert.ok(fs.existsSync(new URL("../public/models/seashell-crossbody-bag.glb", import.meta.url)));
  assert.deepEqual(glbTargetNames("/models/seashell-crossbody-bag.glb"), ["ShirtOn_Fit"]);
});

test("platform shoes raise the character (catalog lift)", () => {
  assert.equal(resolveWardrobe({}, "alien-cat").lift, 0);
  assert.equal(resolveWardrobe({ shoes: "galaxy-star-boots" }, "alien-cat").lift, 0);
  assert.equal(resolveWardrobe({ shoes: "candy-heart-boots" }, "alien-bear").lift, 0.09);
  assert.equal(resolveWardrobe({ shoes: "rainbow-boots" }, "alien-tiger").lift, 0.0365);
  assert.equal(resolveWardrobe({ shoes: "scarlet-rose-boots" }, "alien-koala").lift, 0.16);
  assert.equal(resolveWardrobe({ shoes: "candy-bead-sandals", legwarmers: "candy-leg-spirals" }, "alien-penguin").lift, 0.05);
});

test("festive demon: dress, boots and wings are one GLB each; glasses, horns, side ears and wings are worn together", () => {
  for (const character of ["alien-cat", "alien-bear", "alien-penguin", "alien-koala", "alien-kangaroo", "alien-tiger", "alien-lamb"]) {
    const c = fittedTo(character);
    const { urls, lift } = resolveWardrobe({ suit: "festive-demon-dress", shoes: "festive-demon-boots", hat: "festive-demon-hat",
      accessory: "festive-demon-ruby-glasses", horns: "festive-demon-horns", ears: "festive-demon-elf-ears", wings: "festive-demon-wings" }, character);
    assert.deepEqual([...urls].sort(), ["/models/festive-demon-boots.glb", "/models/festive-demon-dress.glb", `/models/festive-demon-elf-ears-${c}.glb`,
      `/models/festive-demon-hat-${c}.glb`, `/models/festive-demon-horns-${c}.glb`, `/models/festive-demon-ruby-glasses-${c}.glb`, "/models/festive-demon-wings.glb"], character);
    assert.equal(lift, 0.012, character);
  }
  for (const id of ["festive-demon-dress", "festive-demon-boots", "festive-demon-wings"]) {
    assert.ok(fs.existsSync(new URL(`../public/models/${id}.glb`, import.meta.url)), id);
    assert.ok(fs.existsSync(new URL(`../public/style-studio/previews/${id}.webp`, import.meta.url)), id);
  }
  assert.equal(findWardrobeCategory("wings").id, "accessories");
});

test("raven gown: skirt, corset and fur collar are one GLB each for every character", () => {
  for (const character of ["alien-cat", "alien-bear", "alien-penguin", "alien-koala", "alien-kangaroo", "alien-tiger", "alien-lamb"]) {
    const { urls, morphs } = resolveWardrobe({ skirt: "raven-gown-skirt", top: "raven-gown-corset", scarf: "raven-gown-fur-collar" }, character);
    for (const id of ["raven-gown-skirt", "raven-gown-corset", "raven-gown-fur-collar"]) assert.ok(urls.includes(`/models/${id}.glb`), `${id} ${character}`);
    assert.equal(morphs.ShirtOn_Fit, 1, character);
  }
  for (const id of ["raven-gown-skirt", "raven-gown-corset", "raven-gown-fur-collar"]) {
    assert.ok(fs.existsSync(new URL(`../public/models/${id}.glb`, import.meta.url)), id);
    assert.ok(fs.existsSync(new URL(`../public/style-studio/previews/${id}.webp`, import.meta.url)), id);
  }
});

test("rose ribbon: top, skirt, sleeves, leggings and shoes are one GLB each, hair is fitted per character", () => {
  for (const { id: character } of WARDROBE_CHARACTERS) {
    const { urls, lift } = resolveWardrobe({ top: "rose-ribbon-top", skirt: "rose-ribbon-skirt", gloves: "rose-ribbon-sleeves",
      legs: "rose-ribbon-leggings", shoes: "rose-ribbon-shoes", hat: "rose-ribbon-hair" }, character);
    assert.deepEqual([...urls].sort(), [`/models/rose-ribbon-hair-${fittedTo(character)}.glb`, "/models/rose-ribbon-leggings.glb",
      "/models/rose-ribbon-shoes.glb", "/models/rose-ribbon-skirt.glb", "/models/rose-ribbon-sleeves.glb", "/models/rose-ribbon-top.glb"], character);
    assert.equal(lift, 0.032, character);
  }
  for (const id of ["rose-ribbon-top", "rose-ribbon-skirt", "rose-ribbon-sleeves", "rose-ribbon-leggings", "rose-ribbon-shoes"]) {
    assert.ok(fs.existsSync(new URL(`../public/models/${id}.glb`, import.meta.url)), id);
    assert.ok(fs.existsSync(new URL(`../public/style-studio/previews/${id}.webp`, import.meta.url)), id);
  }
});

test("demonette princess: top, skirt, wristbands and wings are one GLB each, hair and horns are fitted per character", () => {
  for (const { id: character } of WARDROBE_CHARACTERS) {
    const c = fittedTo(character);
    const { urls } = resolveWardrobe({ top: "demonette-princess-top", skirt: "demonette-princess-skirt", gloves: "demonette-princess-wristbands",
      hat: "demonette-princess-hair", horns: "demonette-princess-horns", wings: "demonette-princess-wings" }, character);
    assert.deepEqual([...urls].sort(), [`/models/demonette-princess-hair-${c}.glb`, `/models/demonette-princess-horns-${c}.glb`,
      "/models/demonette-princess-skirt.glb", "/models/demonette-princess-top.glb", "/models/demonette-princess-wings.glb",
      "/models/demonette-princess-wristbands.glb"], character);
  }
  for (const id of ["demonette-princess-top", "demonette-princess-skirt", "demonette-princess-wristbands", "demonette-princess-wings"]) {
    assert.ok(fs.existsSync(new URL(`../public/models/${id}.glb`, import.meta.url)), id);
    assert.ok(fs.existsSync(new URL(`../public/style-studio/previews/${id}.webp`, import.meta.url)), id);
  }
});

test("crusader: cape, belt, skirt, arm guards, leg guards and boots are one GLB each and worn together", () => {
  const ids = ["crusader-arm-guards", "crusader-belt", "crusader-boots", "crusader-cape", "crusader-leg-guards", "crusader-skirt"];
  for (const { id: character } of WARDROBE_CHARACTERS) {
    const { urls, morphs } = resolveWardrobe({ scarf: "crusader-cape", belt: "crusader-belt", skirt: "crusader-skirt",
      gloves: "crusader-arm-guards", legwarmers: "crusader-leg-guards", shoes: "crusader-boots" }, character);
    assert.deepEqual([...urls].sort(), ids.map((id) => `/models/${id}.glb`), character);
    assert.equal(morphs.Feet_Tuck, 1, character);
  }
  for (const id of ids) {
    assert.ok(fs.existsSync(new URL(`../public/models/${id}.glb`, import.meta.url)), id);
    assert.ok(fs.existsSync(new URL(`../public/style-studio/previews/${id}.webp`, import.meta.url)), id);
  }
});

const NEW_LOOKS = { top: "star-fleece", shoes: "snow-sneakers", hat: "star-beanie", suit: "snow-suit", scarf: "frost-scarf", bag: "heart-backpack", belt: "star-bow" };

test("Starlight and Cloud sets: one GLB each for all characters, small files, soft fluff", () => {
  for (const { id: character } of WARDROBE_CHARACTERS) {
    const starlight = resolveWardrobe({ top: "star-fleece", hat: "star-beanie", shoes: "snow-sneakers", belt: "star-bow", scarf: "frost-scarf" }, character);
    assert.deepEqual([...starlight.urls].sort(), ["frost-scarf", "snow-sneakers", "star-beanie", "star-bow", "star-fleece"].map((id) => `/models/${id}.glb`), character);
    assert.equal(starlight.morphs.Feet_Tuck, 1, character);
    const cloud = resolveWardrobe({ suit: "snow-suit", top: "base-tee", hat: "cloud-earflap", bag: "heart-backpack" }, character);
    assert.deepEqual([...cloud.urls].sort(), ["cloud-earflap", "heart-backpack", "snow-suit"].map((id) => `/models/${id}.glb`), character);
    assert.equal(cloud.nodes.size, 0, "the suit covers the tee");
  }
  for (const id of [...Object.values(NEW_LOOKS), "cloud-earflap"]) {
    const file = new URL(`../public/models/${id}.glb`, import.meta.url), bytes = fs.readFileSync(file);
    assert.ok(bytes.length < 1.2e6, `${id} is ${bytes.length} bytes`);
    const { materials } = JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)).toString());
    for (const { name, extras } of materials) if (extras?.fur) {
      assert.ok(extras.fur.shells <= 16 && extras.fur.length < 0.06 && extras.fur.density > 0, `${id} ${name}`);
    }
    assert.ok(fs.existsSync(new URL(`../public/style-studio/previews/${id}.webp`, import.meta.url)), id);
  }
});

const GOLDEN_MAIDEN = { hat: "golden-maiden-hair", top: "golden-maiden-top", gloves: "golden-maiden-arm-guards", skirt: "golden-maiden-skirt", belt: "golden-maiden-belt", shoes: "golden-maiden-boots", scarf: "golden-maiden-cape", bag: "golden-maiden-shield" };

test("Golden Maiden set: eight loose pieces, one small file each for all characters", () => {
  for (const { id: character } of WARDROBE_CHARACTERS) {
    const { urls, morphs } = resolveWardrobe(GOLDEN_MAIDEN, character);
    assert.deepEqual([...urls].sort(), Object.values(GOLDEN_MAIDEN).map((id) => `/models/${id}.glb`).sort(), character);
    assert.equal(morphs.Feet_Tuck, 1, character);
    assert.equal(morphs.BackpackOn_Fit, 1, "the cape lies flat under the shield");
    const mixed = resolveWardrobe({ top: "base-tee", hat: "golden-maiden-hair", skirt: "crusader-skirt", bag: "golden-maiden-shield" }, character);
    assert.deepEqual([...mixed.urls].sort(), ["crusader-skirt", "golden-maiden-hair", "golden-maiden-shield"].map((id) => `/models/${id}.glb`), character);
  }
  for (const id of Object.values(GOLDEN_MAIDEN)) {
    const file = new URL(`../public/models/${id}.glb`, import.meta.url);
    assert.ok(fs.statSync(file).size < 1.2e6, id);
    assert.ok(fs.existsSync(new URL(`../public/style-studio/previews/${id}.webp`, import.meta.url)), id);
  }
  assert.deepEqual(glbTargetNames("/models/golden-maiden-cape.glb"), ["ShirtOn_Fit", "BulkyOn_Fit", "CollarOn_Fit", "BackpackOn_Fit", "WaistSide_Room", "WaistBack_Room", "HipsSide_Room", "HipsBack_Room", ...WARDROBE_CAPE_MORPHS]);
  assert.deepEqual(glbTargetNames("/models/golden-maiden-shield.glb"), ["ShirtOn_Fit", "BulkyOn_Fit", "BackOn_Fit"]);
  for (const [id, bone] of [["golden-maiden-hair", "Sway_Braid_0"], ["golden-maiden-shield", "Sway_Shield_0"], ...[0, 1, 2, 3].map((chain) => ["golden-maiden-cape", `Sway_Cape${chain}_0`])]) {
    const bytes = fs.readFileSync(new URL(`../public/models/${id}.glb`, import.meta.url));
    const { nodes } = JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)).toString());
    assert.ok(nodes.some(({ name }) => name === bone), `${id} has ${bone}`);
  }
});

const DURIAN_CANDY = { hat: "tropical-fruit-hair", accessory: "durian-sunglasses", top: "jackfruit-hoodie", bottom: "jackfruit-shorts", legs: "durian-leggings", shoes: "durian-shoes" };

test("Durian Candy set: seven loose pieces that make room for each other", () => {
  for (const { id: character } of WARDROBE_CHARACTERS) {
    const { urls, morphs } = resolveWardrobe(DURIAN_CANDY, character), legs = urls.filter((url) => url.includes("durian-leggings"));
    assert.equal(legs.length, 1, character);
    assert.match(legs[0], /^\/models\/durian-leggings-(cat|bear|penguin)\.glb$/, character);
    assert.deepEqual(urls.filter((url) => url !== legs[0]).sort(), Object.values(DURIAN_CANDY).filter((id) => id !== "durian-leggings").map((id) => `/models/${id}.glb`).sort(), character);
    assert.deepEqual([morphs.Feet_Tuck, morphs.UnderShorts_Fit, morphs.SkirtOn_Fit, morphs.CapeOn_Fit], [1, 1, 0, 0], character);
    assert.ok(resolveWardrobe({ ...DURIAN_CANDY, top: "chameleon-spike-top" }, character).urls.includes("/models/chameleon-spike-top.glb"), character);
  }
  for (const id of ["jackfruit-hoodie", "chameleon-spike-top", "jackfruit-shorts", "durian-shoes", "tropical-fruit-hair", "durian-sunglasses", "durian-leggings-cat", "durian-leggings-bear", "durian-leggings-penguin"]) assert.ok(fs.statSync(new URL(`../public/models/${id}.glb`, import.meta.url)).size < 1.6e6, id);
  // Under any skirt, cape or backpack the spikes lie down and the hem hangs straight.
  const top = (outfit) => { const { SkirtOn_Fit, TightSkirtOn_Fit, CapeOn_Fit, BackpackOn_Fit } = resolveWardrobe({ top: "chameleon-spike-top", ...outfit }, "alien-cat").morphs; return [SkirtOn_Fit, TightSkirtOn_Fit, CapeOn_Fit, BackpackOn_Fit]; };
  assert.deepEqual(top({}), [0, 0, 0, 0]);
  assert.deepEqual(top({ skirt: "golden-maiden-skirt" }), [1, 0, 0, 0]);
  assert.deepEqual(top({ skirt: "crusader-skirt", bag: "heart-backpack" }), [1, 1, 0, 1]);
  for (const scarf of ["golden-maiden-cape", "crusader-cape", "scarlet-rose-cape"]) assert.deepEqual(top({ scarf }), [0, 0, 1, 0], scarf);
  assert.deepEqual(glbTargetNames("/models/chameleon-spike-top.glb"), ["PantsOn_Fit", "BackpackOn_Fit", "CapeOn_Fit", "SkirtOn_Fit", "TightSkirtOn_Fit"]);
  assert.deepEqual(glbTargetNames("/models/jackfruit-hoodie.glb"), ["PantsOn_Fit", "SkirtOn_Fit", "BackpackOn_Fit", "CapeOn_Fit"]);
  assert.deepEqual(glbTargetNames("/models/jackfruit-shorts.glb"), ["ShirtOn_Fit", "Feet_Tuck"]);
  assert.deepEqual(glbTargetNames("/models/durian-shoes.glb"), ["UnderShorts_Fit"]);
  for (const body of ["cat", "bear", "penguin"]) assert.ok(glbTargetNames(`/models/durian-leggings-${body}.glb`).includes("SkirtOn_Fit"), body);
});

const CRIMSON_RIBBON = { hat: "crimson-ribbon-hair", top: "crimson-ribbon-top", skirt: "crimson-ribbon-skirt", gloves: "crimson-ribbon-sleeves", shoes: "crimson-ribbon-shoes" };

test("Crimson Ribbon Maid set: five loose pieces, tails of hair and a skirt that swing", () => {
  for (const { id: character } of WARDROBE_CHARACTERS) {
    const { urls, morphs } = resolveWardrobe(CRIMSON_RIBBON, character);
    assert.deepEqual([...urls].sort(), Object.values(CRIMSON_RIBBON).map((id) => `/models/${id}.glb`).sort(), character);
    assert.deepEqual([morphs.Feet_Tuck, morphs.ShirtOn_Fit, morphs.SkirtOn_Fit, morphs.CapeOn_Fit], [1, 1, 1, 0], character);
    const mixed = resolveWardrobe({ top: "base-tee", skirt: "crimson-ribbon-skirt", hat: "golden-maiden-hair" }, character).urls;
    assert.deepEqual(["crimson-ribbon-skirt", "golden-maiden-hair"].map((id) => mixed.includes(`/models/${id}.glb`)), [true, true], character);
  }
  for (const id of Object.values(CRIMSON_RIBBON)) {
    assert.ok(fs.statSync(new URL(`../public/models/${id}.glb`, import.meta.url)).size < (id === "crimson-ribbon-skirt" ? 1.3e6 : 1.2e6), id); // the skirt has two large embroidered cloths with bumps and shadow
    assert.ok(fs.existsSync(new URL(`../public/style-studio/previews/${id}.webp`, import.meta.url)), id);
  }
  assert.deepEqual(glbTargetNames("/models/crimson-ribbon-top.glb"), ["PantsOn_Fit", "SkirtOn_Fit", "BackpackOn_Fit", "CapeOn_Fit"]);
  assert.deepEqual(glbTargetNames("/models/crimson-ribbon-skirt.glb"), ["ShirtOn_Fit", "SnowPantsOn_Fit", "ShortsOn_Fit"]);
  assert.deepEqual(glbTargetNames("/models/crimson-ribbon-shoes.glb"), ["UnderShorts_Fit"]);
  const nodesOf = (id) => { const bytes = fs.readFileSync(new URL(`../public/models/${id}.glb`, import.meta.url)); return JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)).toString()).nodes; };
  const swing = nodesOf("crimson-ribbon-hair").filter(({ name }) => /^Sway_\w+_0$/.test(name)), named = (way) => swing.filter(({ name }) => way.test(name)).length;
  assert.equal(named(/^Sway_Tail[LR](front|back)_0$/), 4, "both tails of hair swing, front and back by themselves");
  assert.ok(named(/Ribbon/) === 4 && named(/Side/) === 2 && named(/Curl/) === 1, "so do the ribbons, the side locks and the curl");
  assert.ok(swing.every(({ extras }) => JSON.parse(extras.snow360Sway).breeze > 0), "and they are never quite still");
  const skirt = nodesOf("crimson-ribbon-skirt"), hips = skirt.find(({ name }) => name === "Bone_001").children.map((i) => skirt[i]).filter(({ name }) => /^Sway_Skirt\d_0$/.test(name));
  assert.equal(hips.length, 8, "the skirt hangs from the hips on eight chains");
  assert.ok(hips.every(({ extras }) => JSON.parse(extras.snow360Sway).legs > 0), "and knees and shoes push it out");
});

const DAYDREAM_SPORTS = { hat: "daydream-hair", top: "daydream-hoodie", legs: "daydream-leggings", legwarmers: "daydream-socks", shoes: "daydream-sneakers" };

test("Pastel Daydream Sports set: five loose pieces, gel bubbles in the print and hair that swings", () => {
  for (const { id: character } of WARDROBE_CHARACTERS) {
    const { urls, morphs } = resolveWardrobe(DAYDREAM_SPORTS, character), legs = urls.filter((url) => url.includes("daydream-leggings"));
    assert.equal(legs.length, 1, character);
    assert.match(legs[0], /^\/models\/daydream-leggings-(cat|bear|penguin)\.glb$/, character);
    assert.deepEqual(urls.filter((url) => url !== legs[0]).sort(), Object.values(DAYDREAM_SPORTS).filter((id) => id !== "daydream-leggings").map((id) => `/models/${id}.glb`).sort(), character);
    assert.deepEqual([morphs.Feet_Tuck, morphs.ShirtOn_Fit, morphs.CapeOn_Fit], [1, 1, 0], character);
    assert.ok(resolveWardrobe({ ...DAYDREAM_SPORTS, legs: undefined, skirt: "candy-skirt" }, character).urls.includes("/models/daydream-socks.glb"), `${character}: the socks go with skirts too`);
  }
  const jsonOf = (id) => { const bytes = fs.readFileSync(new URL(`../public/models/${id}.glb`, import.meta.url)); return JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)).toString()); };
  for (const id of ["daydream-hair", "daydream-hoodie", "daydream-socks", "daydream-sneakers", ...["cat", "bear", "penguin"].map((body) => `daydream-leggings-${body}`)]) {
    assert.ok(fs.statSync(new URL(`../public/models/${id}.glb`, import.meta.url)).size < (id === "daydream-hoodie" ? 1.6e6 : 1.2e6), id); // the hoodie carries the huge print
    const full = jsonOf(id).materials.filter((one) => one.occlusionTexture);
    assert.ok(full.length >= 2 && full.every((one) => one.normalTexture && one.extras.relief.light > 0), `${id}: raised fabrics`);
  }
  for (const id of ["daydream-hair", "daydream-hoodie", "daydream-leggings-cat", "daydream-socks", "daydream-sneakers"]) assert.ok(fs.existsSync(new URL(`../public/style-studio/previews/${id}.webp`, import.meta.url)), id);
  assert.deepEqual(glbTargetNames("/models/daydream-hoodie.glb"), ["PantsOn_Fit", "SkirtOn_Fit", "CapeOn_Fit", "BackpackOn_Fit"]);
  assert.equal(resolveWardrobe({ top: "daydream-hoodie", scarf: "golden-maiden-cape" }, "alien-cat").morphs.CapeOn_Fit, 1, "the hood lies flat under a cape");
  const swing = jsonOf("daydream-hair").nodes.filter(({ name }) => /^Sway_\w+_0$/.test(name)).map(({ name }) => name).sort();
  assert.deepEqual(swing, ["Sway_Back0_0", "Sway_Back1_0", "Sway_Back2_0", "Sway_FrontL_0", "Sway_FrontR_0", "Sway_SideL_0", "Sway_SideR_0"]);
});

const SUGAR_PUNK = { hat: "sugar-punk-hair", accessory: "sugar-punk-goggles", necklace: "sugar-punk-choker", top: "sugar-punk-top", scarf: "sugar-punk-jacket", gloves: "sugar-punk-gloves", bottom: "sugar-punk-pants", shoes: "sugar-punk-boots" };

test("Neon Sugar Punk set: eight loose pieces and a shark to hold, spikes that lie down under a jacket", () => {
  for (const { id: character } of WARDROBE_CHARACTERS) {
    const { urls, helds, morphs, lift } = resolveWardrobe({ ...SUGAR_PUNK, held: "held-hammerhead" }, character);
    assert.deepEqual(urls.slice().sort(), Object.values(SUGAR_PUNK).map((id) => `/models/${id}.glb`).sort(), character);
    assert.deepEqual(helds, ["/models/held/held-hammerhead.glb"], character);
    assert.deepEqual([morphs.Feet_Tuck, morphs.CardiganOn_Fit, lift], [1, 1, 0.0625], character);
  }
  assert.ok(!resolveWardrobe({ ...SUGAR_PUNK, scarf: undefined }, "alien-cat").morphs.CardiganOn_Fit, "without the jacket the choker's spikes stand up");
  const jsonOf = (id) => { const bytes = fs.readFileSync(new URL(`../public/models/${id}.glb`, import.meta.url)); return JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)).toString()); };
  const heavy = { "sugar-punk-jacket": 2e6, "sugar-punk-pants": 1.6e6, "sugar-punk-top": 1.4e6 }; // patches, clear vinyl and the huge print
  for (const [id, file] of [...Object.values(SUGAR_PUNK).map((one) => [one, one]), ["held-hammerhead", "held/held-hammerhead"]]) {
    assert.ok(fs.statSync(new URL(`../public/models/${file}.glb`, import.meta.url)).size < (heavy[id] ?? 1e6), id);
    assert.ok(fs.existsSync(new URL(`../public/style-studio/previews/${id}.webp`, import.meta.url)), id);
  }
  assert.deepEqual(glbTargetNames("/models/sugar-punk-choker.glb"), ["CardiganOn_Fit"]);
  assert.deepEqual(jsonOf("sugar-punk-hair").nodes.filter(({ name }) => /^Sway_\w+_0$/.test(name)).map(({ name }) => name).sort(), ["Sway_Back_0", "Sway_Low_0", "Sway_Top_0"], "its spikes swing");
});

const CYBERDREAM = { hat: "cyberdream-hair", necklace: "cyberdream-choker", top: "cyberdream-top", scarf: "cyberdream-sleeves", gloves: "cyberdream-gloves", bottom: "cyberdream-shorts", shoes: "cyberdream-sneakers" };

test("Pastel Cyberdream set: seven loose pieces, clear sleeves that go over any top", () => {
  for (const { id: character } of WARDROBE_CHARACTERS) {
    const { urls, morphs, lift } = resolveWardrobe(CYBERDREAM, character);
    assert.deepEqual(urls.slice().sort(), Object.values(CYBERDREAM).map((id) => `/models/${id}.glb`).sort(), character);
    assert.deepEqual([morphs.Feet_Tuck, lift], [1, 0.0625], character);
    assert.ok(resolveWardrobe({ ...CYBERDREAM, top: "golden-maiden-top" }, character).urls.includes("/models/cyberdream-sleeves.glb"), character);
  }
  const jsonOf = (id) => { const bytes = fs.readFileSync(new URL(`../public/models/${id}.glb`, import.meta.url)); return JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)).toString()); };
  for (const id of Object.values(CYBERDREAM)) {
    assert.ok(fs.statSync(new URL(`../public/models/${id}.glb`, import.meta.url)).size < (id === "cyberdream-sneakers" ? 1.5e6 : 1e6), id);
    assert.ok(fs.existsSync(new URL(`../public/style-studio/previews/${id}.webp`, import.meta.url)), id);
  }
  const clear = jsonOf("cyberdream-sleeves").materials.find(({ name }) => name === "CyberdreamSleeves_Clear");
  assert.equal(clear.alphaMode, "BLEND");
  assert.ok(clear.extras.foil.clear[0] < 1, "the fur shows through between the pixels");
  assert.ok(jsonOf("cyberdream-hair").nodes.some(({ name }) => /^Sway_\w+_0$/.test(name)), "the bob swings");
});

test("the loose older skirts swing too, every layer from the same eight chains", () => {
  for (const id of ["pink-midnight-skirt", "strawberry-frill-skirt", "rose-ribbon-skirt", "demonette-princess-skirt", "scarlet-rose-skirt", "golden-maiden-skirt"]) {
    const bytes = fs.readFileSync(new URL(`../public/models/${id}.glb`, import.meta.url)), { nodes, skins } = JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)).toString());
    const chains = nodes.find(({ name }) => name === "Bone_001").children.map((i) => nodes[i]).filter(({ name }) => /^Sway_Skirt\d_0$/.test(name));
    assert.equal(chains.length, 8, id);
    assert.ok(chains.every(({ extras }) => JSON.parse(extras.snow360Sway).legs > 0), id);
    for (const { joints } of skins) assert.equal(joints.filter((i) => /^Sway_Skirt\d_\d$/.test(nodes[i].name)).length, 32, id);
  }
});

test("the golden cape makes room for wide skirts, and the golden top lies flat under tight ones", () => {
  const cape = (outfit) => resolveWardrobe({ scarf: "golden-maiden-cape", ...outfit }, "alien-cat").morphs;
  // It lifts over big bows at the back, over collars and shoulder studs, and stays where it is without them.
  assert.ok(WARDROBE_CAPE_MORPHS.every((name) => cape({ top: "base-tee" })[name] === 0));
  assert.ok(cape({ suit: "sakura-kimono" }).CapeLong_Room > 0.5);
  assert.ok(cape({ top: "biker-jacket" }).CapeCollarSide_Room > 0.5 && cape({ top: "biker-jacket" }).CapeSide_Room > 0.5);
  assert.equal(cape({}).HipsBack_Room, 0);
  assert.ok(cape({ skirt: "demonette-princess-skirt" }).HipsBack_Room > cape({ skirt: "golden-maiden-skirt" }).HipsBack_Room);
  assert.deepEqual(glbTargetNames("/models/golden-maiden-top.glb"), ["PantsOn_Fit", "TightSkirtOn_Fit"]);
  for (const [skirt, tight] of [["crusader-skirt", 1], ["demonette-princess-skirt", 1], ["raven-gown-skirt", 1], ["golden-maiden-skirt", 0], ["none", 0]]) assert.equal(resolveWardrobe({ top: "golden-maiden-top", skirt }, "alien-cat").morphs.TightSkirtOn_Fit, tight, skirt);
});

test("the golden belt and arm guards make room for exactly what is worn under them", () => {
  for (const [slot, id] of Object.keys(WARDROBE_ROOM).map((key) => key.split(":"))) assert.ok(findWardrobeItem(slot, id), `${slot}:${id}`);
  // Every top, skirt and suit has been measured (after a new one: node tools/wardrobe/measure_room.mjs).
  for (const category of WARDROBE_CATEGORIES) for (const item of category.items) if (item.wear && ["top", "bottom", "skirt", "suit"].includes(wardrobeItemSlot(category, item))) assert.ok(WARDROBE_ROOM[`${wardrobeItemSlot(category, item)}:${item.id}`], item.id);
  assert.deepEqual(glbTargetNames("/models/golden-maiden-belt.glb"), [...WARDROBE_BELT_MORPHS]);
  assert.deepEqual(glbTargetNames("/models/golden-maiden-arm-guards.glb"), [...WARDROBE_ARM_MORPHS]);
  const belt = (outfit) => { const { garmentMorphs } = resolveWardrobe({ belt: "golden-maiden-belt", ...outfit }, "alien-cat"); return WARDROBE_BELT_MORPHS.map((name) => garmentMorphs["/models/golden-maiden-belt.glb"][name]); };
  const arms = (outfit) => { const { morphs } = resolveWardrobe({ gloves: "golden-maiden-arm-guards", ...outfit }, "alien-cat"); return WARDROBE_ARM_MORPHS.map((name) => morphs[name]); };
  assert.ok([...belt({}), ...arms({}), ...arms({ top: "racer-vest" })].every((v) => v === 0), "close on the skin without clothes or sleeves");
  assert.deepEqual(belt({ top: "white-tank" }), WARDROBE_ROOM["top:white-tank"].belt, "cropped tops reach the belt");
  assert.deepEqual(belt({ top: "base-tee", skirt: "golden-maiden-skirt" }), WARDROBE_ROOM["skirt:golden-maiden-skirt"].over.map((v, i) => Math.max(v, WARDROBE_ROOM["top:base-tee"].belt[i])), "the outermost layer counts");
  assert.deepEqual(arms({ top: "rainbow-jacket" }), WARDROBE_ROOM["top:rainbow-jacket"].arms);
});

test("backpack, bow and knit scarf lie on thick clothes, wings and each other instead of sinking in", () => {
  for (const [slot, id] of Object.keys(WARDROBE_THICK_CLOTHES).map((key) => key.split(":"))) assert.ok(findWardrobeItem(slot, id), `${slot}:${id}`);
  const room = (outfit) => { const { BulkyOn_Fit, CollarOn_Fit, BackOn_Fit, BackpackOn_Fit } = resolveWardrobe(outfit, "alien-cat").morphs; return [BulkyOn_Fit, CollarOn_Fit, BackOn_Fit, BackpackOn_Fit]; };
  assert.deepEqual(room({}), [0, 0, 0, 0]);
  assert.deepEqual(room({ top: "base-tee" }), [0, 0, 0, 0]);
  assert.deepEqual(room({ top: "rainbow-jacket", bag: "heart-backpack" }), [1.2, 1, 0, 1]);
  assert.deepEqual(room({ wings: "festive-demon-wings", belt: "star-bow" }), [0, 0, 1, 0]);
  assert.equal(room({ suit: "candy-onesie", top: "rainbow-jacket" })[0], 1.3, "a jacket hidden by a suit does not count");
  assert.deepEqual(glbTargetNames("/models/heart-backpack.glb"), ["ShirtOn_Fit", "BulkyOn_Fit"]);
  assert.deepEqual(glbTargetNames("/models/star-bow.glb"), ["ShirtOn_Fit", "SnowPantsOn_Fit", "ShortsOn_Fit", "BulkyOn_Fit", "BackOn_Fit", "BackpackOn_Fit"]);
  assert.deepEqual(glbTargetNames("/models/frost-scarf.glb"), ["CollarOn_Fit"]);
  assert.deepEqual(glbTargetNames("/models/star-fleece.glb"), ["PantsOn_Fit"]);
  assert.deepEqual(glbTargetNames("/models/snow-suit.glb"), ["BootsOn_Tuck"]);
});

test("the lamb wears the bear's clothes, and hoods of its own without holes for a bear's ears", () => {
  const { made } = WARDROBE_FITTED_FROM["alien-lamb"];
  const files = (item, character) => { const wear = wardrobeWearFor(item, character); return [wear?.url, wear?.held].filter(Boolean); };
  for (const { items } of WARDROBE_CATEGORIES) for (const item of items.filter((one) => one.wear)) {
    const mine = files(item, "alien-lamb"), its = files(item, "alien-bear");
    assert.deepEqual(mine, made.includes(item.id) ? its.map((url) => url.replace("-bear.glb", "-lamb.glb")) : its, item.id);
    for (const url of mine) assert.ok(fs.existsSync(new URL(`../public${url}`, import.meta.url)), url);
    assert.equal(isWardrobeItemAvailable(item, "alien-lamb"), isWardrobeItemAvailable(item, "alien-bear"), item.id);
  }
  const fit = JSON.parse(fs.readFileSync(new URL("../public/models/snow360-clothes-fit.json", import.meta.url)));
  for (const key of Object.keys(fit)) if (key.startsWith("alien-bear/")) assert.ok(fit[key.replace("bear", "lamb")], `${key} is fitted to the lamb too`);
});
