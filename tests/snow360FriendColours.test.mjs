import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import * as THREE from "three";
import sharp from "sharp";
import { FUR_PARTS, canDye, cleanFurs, furTable, furTone, furToneCss, lookUp, ownFurLook } from "../components/snow360FriendColours.js";
import { FRIEND_LOOKS, coloursOf, sameLook, surpriseLook } from "../components/snow360FriendLooks.js";
import { dyeFriend, withPlushCoat } from "../components/snow360PlushCoat.js";
import { SNOW360_OUTFIT_KEY, readSnow360Outfit, writeSnow360Outfit } from "../components/snow360Wardrobe.js";
import { WARDROBE_CHARACTERS } from "../components/snow360WardrobeCatalog.js";

const IDS = WARDROBE_CHARACTERS.map(({ id }) => id), SIZE = 32;
const store = (text = null) => ({ text, getItem() { return this.text; }, setItem(key, value) { assert.equal(key, SNOW360_OUTFIT_KEY); this.text = value; } });
const toLinear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4), toScreen = (c) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);

/** The painted picture of a friend, small: [r, g, b, a] from 0 to 1 each. */
async function skin(id) {
  const folder = new URL("../public/models/friends/", import.meta.url), name = fs.readdirSync(folder).find((one) => one.startsWith(`${id.slice(6)}_plush-`));
  const data = await sharp(fs.readFileSync(new URL(name, folder))).ensureAlpha().resize(192, 192, { kernel: "nearest" }).raw().toBuffer();
  return Array.from({ length: data.length / 4 }, (_, i) => [0, 1, 2, 3].map((k) => data[4 * i + k] / 255));
}
/** What the graphics card makes of a colour: it looks between the steps of the table, too. */
function look(table, [r, g, b], second = 0) {
  const at = [r, g, b].map((v) => Math.sqrt(toLinear(v)) * (SIZE - 1)), low = at.map(Math.floor), sum = [0, 0, 0];
  for (let n = 0; n < 8; n++) {
    const on = [0, 1, 2].map((k) => (n >> k) & 1), q = low.map((v, k) => Math.min(SIZE - 1, v + on[k])), share = on.reduce((much, one, k) => much * (one ? at[k] - low[k] : 1 - at[k] + low[k]), 1);
    for (let k = 0; k < 3; k++) sum[k] += share * table[4 * (q[0] + SIZE * (q[1] + SIZE * (q[2] + SIZE * second))) + k] / 255;
  }
  return sum.map((v) => toScreen(v * v));
}
const off = (a, b) => Math.hypot(...[0, 1, 2].map((k) => a[k] - b[k]));
const hueOf = ([r, g, b]) => (Math.atan2(Math.sqrt(3) * (g - b), 2 * r - g - b) * 180 / Math.PI + 360) % 360; // of the colour wheel

test("every friend can have another colour, and a look that changes nothing leaves its picture as it is", async () => {
  for (const id of IDS) {
    assert.ok(canDye(id), id);
    const table = furTable(id, null);
    for (const dot of (await skin(id)).filter((_, i) => i % 97 === 0)) for (const second of [0, 1]) assert.ok(off(look(table, dot, second), dot) < 0.02, `${id} ${dot}`);
  }
  assert.equal(canDye("alien-dragon"), false);
});

test("fur turns into the chosen colour, eyes and mouths stay as they are", async () => {
  for (const id of IDS) {
    const wool = id === "alien-lamb" ? 1 : 0 /* its face is in the same picture, but the game never asks for a face in the table for wool */, dots = await skin(id), count = {};
    for (const [name, fur, near] of [["blue", [250, 50], 215], ["green", [150, 50], 140], ["pink", [350, 45], 330]]) {
      const table = furTable(id, { fur }); let right = 0, all = 0;
      for (const dot of dots) {
        const now = look(table, dot, wool);
        if (Math.max(...dot.slice(0, 3)) < 0.2) assert.ok(off(now, dot) < 0.08, `${id}: dark eyes stay, ${dot} became ${now}`);
        if (off(now, dot) < 0.12) continue; // belly, stars, cheeks
        all++; if (Math.abs(((hueOf(now) - near + 540) % 360) - 180) < 40) right++;
      }
      count[name] = [all / dots.length, right / all];
      assert.ok(all / dots.length > 0.55, `${id} ${name}: most of it is fur (${count[name]})`); assert.ok(right / all > (wool ? 0.8 : 0.93), `${id} ${name}: no dirty colours (${count[name]})`);
    }
  }
});

test("tummy and stars have colours of their own", () => {
  const own = { tummy: [0xf6, 0xba, 0x83], star: [0xfd, 0xb8, 0x52], fur: [0xa9, 0xae, 0x3d] }, of = (name) => own[name].map((v) => v / 255);
  const tummy = furTable("alien-cat", { tummy: [300, 40] }), stars = furTable("alien-cat", { stars: [230, 40] });
  assert.ok(off(look(tummy, of("tummy")), of("tummy")) > 0.2); assert.ok(off(look(tummy, of("fur")), of("fur")) < 0.02, "the fur does not change with the tummy"); assert.ok(off(look(tummy, of("star"), 1), of("star")) < 0.05, "nor do the stars");
  assert.ok(off(look(stars, of("star"), 1), of("star")) > 0.3); assert.ok(off(look(stars, of("tummy")), of("tummy")) < 0.02); assert.ok(off(look(stars, of("fur"), 1), of("fur")) < 0.02);
});

test("the bars go from milk to cocoa, and yellow is never mud", () => {
  const light = (rgb) => 0.2126 * toLinear(rgb[0]) + 0.7152 * toLinear(rgb[1]) + 0.0722 * toLinear(rgb[2]);
  for (let hue = 0; hue < 360; hue += 15) for (let tone = 5; tone <= 100; tone += 5) assert.ok(light(furTone([hue, tone])) < light(furTone([hue, tone - 5])) + 0.004, `${hue} ${tone}`);
  assert.ok(light(furTone([95, 45])) > light(furTone([275, 45])) + 0.1);
  for (const id of IDS) { const own = ownFurLook(id); for (const part of FUR_PARTS) { assert.match(own[part], /^rgb\(\d+, \d+, \d+\)$/); assert.deepEqual(cleanFurs({ [id]: { [part]: own.looks[part] } })[id][part], own.looks[part]); } }
  assert.match(furToneCss([20, 30]), /^rgb\(/);
});

test("ready-made looks and surprises are complete and all different", () => {
  assert.equal(new Set(FRIEND_LOOKS.map(({ id }) => id)).size, FRIEND_LOOKS.length);
  const tidy = (one) => assert.deepEqual(cleanFurs({ "alien-cat": one })["alien-cat"], one);
  for (const [i, one] of FRIEND_LOOKS.entries()) { tidy(coloursOf(one)); assert.ok(sameLook(one, coloursOf(one))); for (const other of FRIEND_LOOKS.slice(i + 1)) assert.ok(off(furTone(one.fur), furTone(other.fur)) > 0.06, `${one.id} ${other.id}`); }
  let seed = 5; const random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  const many = Array.from({ length: 300 }, () => surpriseLook(random)); many.forEach(tidy); assert.ok(new Set(many.map((one) => one.fur[0])).size > 150);
});

test("colours are saved for every friend, and nonsense is left out", () => {
  const storage = store();
  writeSnow360Outfit(storage, { character: "alien-bear", furs: { "alien-bear": { fur: [350.4, 30], stars: [-20, 140] }, "alien-cat": { tummy: [10, 10] } } });
  writeSnow360Outfit(storage, { top: "base-tee" }); // what does not name them keeps them
  assert.deepEqual(readSnow360Outfit(storage).furs, { "alien-bear": { fur: [350, 30], stars: [340, 100] }, "alien-cat": { tummy: [10, 10] } });
  writeSnow360Outfit(storage, { furs: {} }); assert.deepEqual(readSnow360Outfit(storage).furs, {});
  assert.deepEqual(cleanFurs({ "alien-dragon": { fur: [1, 1] }, "alien-cat": { fur: "red", tummy: [1], stars: [NaN, 3], wings: [1, 1] }, "alien-koala": null }), {});
  assert.deepEqual(cleanFurs("x"), {}); assert.deepEqual(readSnow360Outfit(store(JSON.stringify({ version: 1, character: "alien-cat" }))).furs, {}, "outfits from before");
});

test("fur, eyelids and the seam of closed eyes get the new colour together, and the own one again", () => {
  const mesh = (name, plush, colour) => { const material = new THREE.MeshStandardMaterial({ color: new THREE.Color().setRGB(...(colour ?? [1, 1, 1])) }); if (plush) material.userData.plush = plush; return { name, material: withPlushCoat(material) }; };
  const own = [0.4236, 0.4408, 0.0539], body = mesh("QuadMesh", { unit: 0.9, velvet: true, lid: own }), lids = mesh("Lids", { unit: 0.7, velvet: true, short: true }, own), seam = mesh("BlinkCrease_L");
  const shaders = [body, lids].map(({ material }) => { const shader = { uniforms: {}, vertexShader: THREE.ShaderLib.physical.vertexShader, fragmentShader: THREE.ShaderLib.physical.fragmentShader }; material.onBeforeCompile(shader); return shader; });
  for (const { fragmentShader } of shaders) assert.ok(fragmentShader.indexOf("furDyed( diffuseColor.rgb") < fragmentShader.indexOf("vec3 own = diffuseColor.rgb"), "before the fur is shaded");
  const all = [body, lids, seam], values = shaders.map(({ uniforms }) => uniforms);
  dyeFriend(all, "alien-cat", { fur: [250, 45] });
  assert.deepEqual(values.map((one) => one.uFurNew.value), [1, 1]); assert.equal(values[0].uFurTable.value, values[1].uFurTable.value, "one table for both");
  const lid = values[0].uPlushLid.value, near = look(values[1].uFurTable.value.image.data, own.map(toScreen));
  assert.ok(lid[2] > lid[0]); assert.ok(off(lid.map(toScreen), near) < 1e-6, "the edge of closing eyes has exactly the colour of the lids"); assert.ok(off(seam.material.color.toArray(), lid.map((v) => 0.3 * v)) < 1e-6); assert.deepEqual(lookUp(values[0].uFurTable.value.image.data, own), lid);
  const { version } = values[0].uFurTable.value; dyeFriend(all, "alien-cat", { fur: [250, 45] }); assert.equal(values[0].uFurTable.value.version, version, "the same look costs nothing");
  dyeFriend(all, "alien-cat", null);
  assert.deepEqual(values.map((one) => one.uFurNew.value), [0, 0]); assert.deepEqual(values[0].uPlushLid.value, own); assert.ok(off(seam.material.color.toArray(), own.map((v) => 0.3 * v)) < 1e-6);
});
