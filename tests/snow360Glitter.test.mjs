// Glitter on lace and tulle (components/snow360Glitter.js), and the clothes that wear it.
import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { MeshStandardMaterial, ShaderLib, Texture } from "three";
import { REPO, openGlb } from "../tools/character/control_rig/glb.mjs";
import { withGlitter } from "../components/snow360Glitter.js";

const lace = () => {
  const material = new MeshStandardMaterial({ name: "lace", map: new Texture() });
  material.userData.glitter = { across: 20, down: 13, share: 0.3, bright: 1 };
  return material;
};

test("only cloth that asks for glitter gets it, and the loaded material stays as it was", () => {
  const plain = new MeshStandardMaterial({ map: new Texture() });
  assert.equal(withGlitter(plain), plain);
  const sheer = lace();
  const sparkling = withGlitter(sheer);
  assert.notEqual(sparkling, sheer);
  assert.equal(sheer.transparent, false);
  assert.equal(sparkling.transparent, true);
  assert.equal(sparkling.depthWrite, true, "ruffles further back do not shine through its threads");
  assert.equal(withGlitter(sheer), sparkling, "made once");
  assert.equal(withGlitter(sparkling), sparkling, "not twice");
  assert.notEqual(sparkling.customProgramCacheKey(), plain.customProgramCacheKey());
});

test("the flakes find their place in this version of three.js", () => {
  const shader = { fragmentShader: ShaderLib.standard.fragmentShader, uniforms: {} };
  withGlitter(lace()).onBeforeCompile(shader);
  assert.deepEqual(shader.uniforms.uGlitter.value, [20, 13, 0.3, 1]);
  assert.match(shader.fragmentShader, /vec4 glitterAt\(/);
  assert.match(shader.fragmentShader, /flakes = glitterAt\( vMapUv, nonPerturbedNormal/);
});

test("the lace of the Pastel Ribbon Doll outfit has holes and glitters", () => {
  for (const [item, cloth] of [["top", "Top"], ["jacket", "Jacket"], ["skirt", "Skirt"], ["cuffs", "Cuffs"]]) {
    const { g } = openGlb(path.join(REPO, `public/models/ribbon-doll-${item}.glb`));
    const material = g.materials.find(({ name }) => name === `RibbonDoll${cloth}_Lace`);
    assert.equal(material.alphaMode, "BLEND", item);
    assert.ok(material.extras.glitter.share > 0, item);
  }
});
