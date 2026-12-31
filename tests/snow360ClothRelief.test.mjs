// Raised cloth (components/snow360ClothRelief.js) and the clothes with a full set of pictures.
import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { MeshStandardMaterial, ShaderLib, Texture } from "three";
import { REPO, openGlb } from "../tools/character/control_rig/glb.mjs";
import { withClothRelief } from "../components/snow360ClothRelief.js";
import { withGlitter } from "../components/snow360Glitter.js";

const cloth = (more = {}) => {
  const material = new MeshStandardMaterial({ map: new Texture(), normalMap: new Texture(), aoMap: new Texture(), ...more });
  material.userData.relief = { light: 1.2, shine: 0.8 };
  return material;
};

test("only cloth that asks for it gets the soft lamp, and the loaded material stays as it was", () => {
  const plain = new MeshStandardMaterial({ normalMap: new Texture() });
  assert.equal(withClothRelief(plain), plain);
  const knit = cloth();
  const raised = withClothRelief(knit);
  assert.notEqual(raised, knit);
  assert.equal(withClothRelief(knit), raised, "made once");
  assert.equal(withClothRelief(raised), raised, "not twice");
  assert.notEqual(raised.customProgramCacheKey(), plain.customProgramCacheKey());
  const smooth = cloth({ normalMap: null });
  assert.equal(withClothRelief(smooth), smooth, "nothing to light without bumps");
});

test("lamp and hollows find their place in this version of three.js, also under glitter", () => {
  const material = cloth();
  material.userData.glitter = { across: 9, down: 18, share: 0.2, bright: 1, threads: 1 };
  const shader = { fragmentShader: ShaderLib.standard.fragmentShader, uniforms: {} };
  withGlitter(withClothRelief(material)).onBeforeCompile(shader);
  assert.deepEqual(shader.uniforms.uRelief.value, [1.2, 0.8]);
  assert.equal(shader.uniforms.uThreads.value, 1);
  assert.match(shader.fragmentShader, /vec3 inHollow\(/);
  assert.match(shader.fragmentShader, /reflectedLight\.indirectDiffuse \*= inHollow\( open/);
  assert.match(shader.fragmentShader, /vec4 flakes = glitterAt\(/);
  assert.ok(!shader.fragmentShader.includes("#include <aomap_fragment>"), "the hollows darken the cloth only once");
});

test("the fabrics of the Pastel Ribbon Doll have bumps, shadow and shine", () => {
  for (const item of ["top", "jacket", "skirt", "cuffs", "shoes", "hair"]) {
    const { g } = openGlb(path.join(REPO, `public/models/ribbon-doll-${item}.glb`));
    const full = g.materials.filter((one) => one.occlusionTexture);
    assert.ok(full.length >= 2, `${item}: ${full.length}`);
    for (const one of full) {
      assert.ok(one.normalTexture, one.name);
      assert.equal(one.pbrMetallicRoughness.metallicRoughnessTexture.index, one.occlusionTexture.index, "one picture for shadow and shine");
      assert.equal(one.pbrMetallicRoughness.metallicFactor, 0, one.name);
      assert.ok(one.extras.relief.light > 0, one.name);
    }
  }
});
