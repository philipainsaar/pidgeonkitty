// Silver and gold reflect something, cloth keeps its look (components/snow360MetalShine.js), and the clothes that were
// repaired with tools/wardrobe/repair_close_ups.mjs stay repaired.
import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import sharp from "sharp";
import { EquirectangularReflectionMapping, MeshBasicMaterial, MeshStandardMaterial, ShaderChunk } from "three";
import { REPO, openGlb } from "../tools/character/control_rig/glb.mjs";
import { withMetalShine } from "../components/snow360MetalShine.js";

test("metal gets a sky to reflect, the loaded material stays as it was", () => {
  const gold = new MeshStandardMaterial({ name: "gold", metalness: 1, color: "#ffcc55" });
  const shiny = withMetalShine(gold);
  assert.notEqual(shiny, gold);
  assert.equal(gold.envMap, null);
  assert.equal(shiny.envMap.mapping, EquirectangularReflectionMapping);
  assert.equal(shiny.color.getHex(), gold.color.getHex());
  assert.equal(withMetalShine(gold), shiny, "made once");
  assert.equal(withMetalShine(shiny), shiny, "not twice");
});

test("cloth is left alone", () => {
  for (const cloth of [new MeshStandardMaterial({ metalness: 0 }), new MeshStandardMaterial({ metalness: 0.2 }), new MeshBasicMaterial()]) {
    assert.equal(withMetalShine(cloth), cloth);
  }
});

test("cloth that shares a material with metal reflects nothing", () => {
  const shader = { fragmentShader: "#include <lights_fragment_maps>" };
  withMetalShine(new MeshStandardMaterial({ metalness: 1 })).onBeforeCompile(shader);
  // Every reflection this version of three.js adds is multiplied by how much a spot is metal.
  const added = (code) => (code.match(/\b(iblIrradiance|radiance|clearcoatRadiance) \+= /g) || []).length;
  assert.equal(added(ShaderChunk.lights_fragment_maps), 3);
  assert.equal((shader.fragmentShader.match(/\+= metalnessFactor \* /g) || []).length, 3);
});

const model = (name) => openGlb(path.join(REPO, "public/models", name));
const material = (f, name) => f.g.materials.find((one) => one.name === name);

test("Ice Cream Hoodie: cream fleece, no empty picture", async () => {
  for (const friend of ["cat", "bear", "penguin"]) {
    const f = model(`icecream-hoodie-${friend}.glb`);
    const texture = f.g.textures[material(f, "IC_Fleece").pbrMetallicRoughness.baseColorTexture.index];
    const { byteOffset = 0, byteLength } = f.g.bufferViews[f.g.images[(texture.extensions?.EXT_texture_webp ?? texture).source].bufferView];
    const { channels } = await sharp(f.bin.subarray(byteOffset, byteOffset + byteLength)).stats();
    assert.equal(channels.length, 3, friend);
    assert.ok(channels.every(({ mean }) => mean > 190), friend);
  }
});

test("Cherry Chalet Boots: no baked shadow of another boot", () => {
  assert.equal(material(model("cherry-chalet-boots.glb"), "CC_Boots").occlusionTexture, undefined);
});
