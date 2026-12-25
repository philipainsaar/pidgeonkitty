import assert from "node:assert/strict";
import test from "node:test";
import { Mesh, MeshBasicMaterial, MeshStandardMaterial, ShaderLib } from "three";
import { canColour, cleanHue, hueTone, ownHue, paintItem } from "../components/snow360Colours.js";
import { ITEM_COLOURS } from "../components/snow360ItemColours.js";
import { withMetalShine } from "../components/snow360MetalShine.js";
import { EMPTY_SNOW360_OUTFIT, SNOW360_OUTFIT_KEY, readSnow360Outfit, writeSnow360Outfit } from "../components/snow360Wardrobe.js";
import { WARDROBE_CATEGORIES, resolveWardrobe } from "../components/snow360WardrobeCatalog.js";

const memory = () => {
  const values = new Map();
  return { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
};
const mesh = (material) => new Mesh(undefined, material);

test("every finished item has a main colour (otherwise run tools/wardrobe/item_colours.mjs)", () => {
  const items = WARDROBE_CATEGORIES.flatMap((category) => category.items);
  const finished = items.filter((item) => item.ready && item.wear).map((item) => item.id);
  assert.deepEqual(finished.filter((id) => !canColour(id)), []);
  assert.deepEqual(Object.keys(ITEM_COLOURS).filter((id) => !finished.includes(id)), [], "colours of items that are gone");
  for (const [id, [kind, hue, strong, light]] of Object.entries(ITEM_COLOURS)) {
    assert.ok(["main", "many", "grey"].includes(kind), id);
    assert.ok(hue >= 0 && hue < 360 && strong >= 0 && strong < 0.4 && light >= 0 && light <= 1, id);
  }
  assert.ok(!canColour("none") && !canColour("toString"));
});

test("Standard is the very material the item always had", () => {
  const own = new MeshStandardMaterial();
  const one = mesh(own);
  paintItem([one], "lace-polo", null);
  assert.equal(one.material, own);
  paintItem([one], "lace-polo", 245);
  const blue = one.material;
  assert.notEqual(blue, own);
  paintItem([one], "lace-polo", 95);
  assert.equal(one.material, blue, "another hue needs no new material");
  paintItem([one], "lace-polo", undefined);
  assert.equal(one.material, own);
  // Dressed anew in between: Standard is the newest material, not the old one.
  paintItem([one], "lace-polo", 245);
  const newer = new MeshStandardMaterial();
  one.material = newer;
  paintItem([one], "lace-polo", 245);
  paintItem([one], "lace-polo", null);
  assert.equal(one.material, newer);
});

test("two items that share a material each get their own colour", () => {
  const shared = new MeshStandardMaterial();
  const [shirt, hat] = [mesh(shared), mesh(shared)];
  const hueOf = (one) => {
    const shader = { uniforms: {}, fragmentShader: ShaderLib.standard.fragmentShader };
    one.material.onBeforeCompile(shader);
    return Math.round((shader.uniforms.uColourTo.value * 180) / Math.PI);
  };
  paintItem([shirt], "lace-polo", 245);
  paintItem([hat], "strawberry-hat", 95);
  assert.deepEqual([hueOf(shirt), hueOf(hat)], [245, 95]);
});

test("the colour is worked out at the right place, and metal keeps its shine", () => {
  const one = mesh(withMetalShine(new MeshStandardMaterial({ metalness: 1 })));
  const shine = one.material.customProgramCacheKey();
  paintItem([one], "racer-vest", 165);
  const shader = { uniforms: {}, fragmentShader: ShaderLib.standard.fragmentShader };
  one.material.onBeforeCompile(shader);
  const at = (text) => { const i = shader.fragmentShader.indexOf(text); assert.ok(i >= 0, text); return i; };
  assert.ok(at("vec3 recolour(") < at("diffuseColor.rgb = recolour("));
  assert.ok(at("#include <metalnessmap_fragment>") < at("diffuseColor.rgb = recolour("));
  assert.ok(at("diffuseColor.rgb = recolour(") < at("#include <lights_physical_fragment>"));
  assert.ok(at("#include <emissivemap_fragment>") < at("totalEmissiveRadiance = most * recolour("));
  assert.match(shader.fragmentShader, /metalnessFactor \* iblRadiance|radiance \+= metalnessFactor/);
  assert.ok(one.material.customProgramCacheKey().startsWith(shine) && one.material.customProgramCacheKey() !== shine);
});

test("things that cannot be coloured stay as they are", () => {
  const plain = new MeshBasicMaterial();
  const one = mesh(plain);
  paintItem([one], "lace-polo", 10);
  assert.equal(one.material, plain);
  const other = new MeshStandardMaterial();
  one.material = other;
  paintItem([one], "no-such-item", 10);
  paintItem([one], undefined, 10);
  assert.equal(one.material, other);
});

test("hues are whole degrees on the circle", () => {
  assert.deepEqual([0, 359, 360, 725, -10, 12.4].map(cleanHue), [0, 359, 0, 5, 350, 12]);
  assert.deepEqual([null, undefined, NaN, Infinity, "120", {}].map(cleanHue), [null, null, null, null, null, null]);
  assert.match(hueTone(200), /^rgb\(\d+, \d+, \d+\)$/);
  assert.equal(ownHue("lace-polo"), ITEM_COLOURS["lace-polo"][1]);
});

test("the chosen colours are saved with the outfit", () => {
  const storage = memory();
  writeSnow360Outfit(storage, { top: "lace-polo", colours: { "lace-polo": 245, "strawberry-hat": 95.2, "no-such-item": 5, "cloud-hoodie": "blue" } });
  assert.deepEqual(readSnow360Outfit(storage).colours, { "lace-polo": 245, "strawberry-hat": 95 });
  // Another top, and back: the polo is still blue.
  writeSnow360Outfit(storage, { top: "cloud-hoodie" });
  assert.deepEqual(writeSnow360Outfit(storage, "lace-polo").colours, { "lace-polo": 245, "strawberry-hat": 95 });
  assert.deepEqual(writeSnow360Outfit(storage, { colours: {} }).colours, {});
});

test("an outfit saved before there were colours is worn as it was", () => {
  const storage = memory();
  storage.setItem(SNOW360_OUTFIT_KEY, JSON.stringify({ version: 1, character: "alien-tiger", top: "lace-polo" }));
  const saved = readSnow360Outfit(storage);
  assert.deepEqual([saved.character, saved.top, saved.colours], ["alien-tiger", "lace-polo", {}]);
  storage.setItem(SNOW360_OUTFIT_KEY, JSON.stringify({ version: 1, top: "lace-polo", colours: ["x"] }));
  assert.deepEqual(readSnow360Outfit(storage).colours, {});
  assert.deepEqual(EMPTY_SNOW360_OUTFIT.colours, {});
});

test("a colour changes nothing about what is worn", () => {
  const outfit = { top: "lace-polo", hat: "strawberry-hat", held: "held-lantern" };
  assert.deepEqual(resolveWardrobe({ ...outfit, colours: { "lace-polo": 10 } }, "alien-cat"), resolveWardrobe(outfit, "alien-cat"));
});
