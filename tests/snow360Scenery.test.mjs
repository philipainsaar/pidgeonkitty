// The clouds, trees, snowboard and obstacles the game loads look like their originals (tools/scenery/shrink_scenery.mjs).
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { MODELS, ORIGINALS, readGlb, sceneryFiles, stampOf } from "../tools/scenery/shrink_scenery.mjs";
import { SNOW64_MODEL_PATHS } from "../components/snow64ModelConfig.js";

const fail = "put the full file into art/scenery/originals, then run: node tools/scenery/shrink_scenery.mjs";
const WEBP = "EXT_texture_webp";
const sourceOf = (texture) => texture.extensions?.[WEBP]?.source ?? texture.source;
/** How the game shows the obstacle pictures: grey rocks and very faint crystals (components/snow64Obstacles.jsx). */
const grey = ([r, g, b]) => r * 0.299 + g * 0.587 + b * 0.114;
const SHOWN = {
  "Acid.png": (rgb) => Math.min(255, Math.max(0, (grey(rgb) - 128) * 0.86 + 224)),
  "Coke.png": (rgb) => 208 + grey(rgb) * 0.16,
  Coke: (rgb) => 208 + grey(rgb) * 0.16,
};
const pixels = (data) => sharp(data).removeAlpha().raw().toBuffer({ resolveWithObject: true });

for (const name of sceneryFiles()) test(`${name}: same shape, same materials, same pictures`, async () => {
  const original = fs.readFileSync(path.join(ORIGINALS, name));
  const inGame = fs.readFileSync(path.join(MODELS, name));
  const a = readGlb(original), b = readGlb(inGame);
  assert.equal(b.json.asset.extras?.snow360Source, stampOf(original), fail);
  assert.ok(inGame.length < original.length * 0.7, "not smaller");

  for (const key of ["scene", "scenes", "nodes", "meshes", "materials", "accessors", "samplers"]) {
    assert.deepEqual(b.json[key], a.json[key], key);
  }
  const pictures = new Set(a.json.images.map(({ bufferView }) => bufferView));
  a.json.bufferViews.forEach((view, index) => {
    if (pictures.has(index)) return;
    assert.ok(a.view(index).equals(b.view(index)), `shape data ${index}`);
    assert.deepEqual([b.json.bufferViews[index].target, b.json.bufferViews[index].byteStride], [view.target, view.byteStride]);
    assert.equal(b.json.bufferViews[index].byteOffset % 4, 0);
  });

  assert.equal(b.json.textures.length, a.json.textures.length);
  await Promise.all(a.json.textures.map(async (texture, index) => {
    const picture = ({ json, view }) => view(json.images[sourceOf(json.textures[index])].bufferView);
    assert.equal(b.json.textures[index].sampler, texture.sampler);
    const [one, two] = await Promise.all([pixels(picture(a)), pixels(picture(b))]);
    assert.deepEqual([two.info.width, two.info.height], [one.info.width, one.info.height]);
    const shown = name === "snow64-obstacles.glb" && SHOWN[a.json.images[texture.source].name];
    let sum = 0;
    for (let i = 0; i < one.data.length; i += 3) {
      const [p, q] = [one.data.subarray(i, i + 3), two.data.subarray(i, i + 3)];
      sum += shown ? 3 * Math.abs(shown(p) - shown(q)) : Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) + Math.abs(p[2] - q[2]);
    }
    assert.ok(sum / one.data.length < (shown ? 3 : 2), `picture ${index} differs by ${(sum / one.data.length).toFixed(2)} of 255`);
  }));
});

test("the scenery of the game is the scenery that was made smaller", () => {
  const made = new Set(sceneryFiles().map((name) => `/models/${name}`));
  for (const key of ["treeLavender", "treeMint", "treePeach", "treePink", "snowboard"]) assert.ok(made.has(SNOW64_MODEL_PATHS[key]), key);
  const obstacles = fs.readFileSync(path.join(MODELS, "../../components/snow64Obstacles.jsx"), "utf8");
  assert.ok(made.has(`${obstacles.match(/BASE_PATH = "([^"]+)"/)[1]}.glb`), "obstacles");
  for (const file of ["Snow360CloudRamps.jsx", "Snow360IcecreamSkyScene.jsx", "Snow64IntroCourse.jsx"]) {
    const code = fs.readFileSync(path.join(MODELS, "../../components", file), "utf8");
    const clouds = code.match(/\/models\/snow360-sky-cloud-[^"']+/g);
    assert.ok(clouds?.length >= 4, file);
    for (const url of clouds) assert.ok(made.has(url), url);
  }
});
