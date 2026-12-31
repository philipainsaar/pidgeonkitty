// Neon light (components/snow360Neon.js), and the clothes that carry glowing signs.
import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { CustomBlending, MeshStandardMaterial, OneFactor, OneMinusSrcAlphaFactor, ShaderLib, Texture } from "three";
import { REPO, openGlb } from "../tools/character/control_rig/glb.mjs";
import { neonBreath, withNeon } from "../components/snow360Neon.js";

const lamp = (part, strong) => {
  const material = new MeshStandardMaterial({ name: "lamp", map: new Texture() });
  material.userData = part ? { neon: { part, strong } } : {};
  return material;
};

test("only a material that asks for neon light gets it, and the loaded one stays as it was", () => {
  const plain = lamp();
  assert.equal(withNeon(plain), plain);
  const source = lamp("tube"), neon = withNeon(source);
  assert.notEqual(neon, source);
  assert.equal(withNeon(source), neon, "made once");
  assert.equal(withNeon(neon), neon, "not twice");
  assert.equal(source.toneMapped, true);
  assert.equal(neon.toneMapped, false, "the game does not soften it");
  assert.notEqual(neon.customProgramCacheKey(), plain.customProgramCacheKey());
});

test("the glass is solid, its light lies on top and hides nothing", () => {
  const tube = withNeon(lamp("tube"));
  assert.deepEqual([tube.transparent, tube.depthWrite], [false, true]);
  for (const part of ["air", "pool"]) {
    const light = withNeon(lamp(part, 0.5));
    assert.deepEqual([light.transparent, light.depthWrite, light.blending, light.blendSrc, light.blendDst], [true, false, CustomBlending, OneFactor, OneMinusSrcAlphaFactor], part);
    assert.equal(light.polygonOffset, part === "pool", "only the pool lies on the armour");
  }
});

test("neon light finds its places in this version of three.js", () => {
  const shader = { fragmentShader: ShaderLib.standard.fragmentShader, uniforms: {} };
  withNeon(lamp("air", 0.5)).onBeforeCompile(shader);
  assert.deepEqual(shader.uniforms.uNeon.value, [1, 0.5]);
  for (const part of [/uniform float uNeonBreath;/, /pure \*= sampledDiffuseColor\.rgb/, /gl_FragColor\.a \*= \.72/]) assert.match(shader.fragmentShader, part);
});

test("neon light in a print: the cloth stays cloth, only its light is left out of the softening", () => {
  const source = lamp("print", 0.8), print = withNeon(source), shader = { fragmentShader: ShaderLib.standard.fragmentShader, uniforms: {} };
  assert.deepEqual([print.transparent, print.depthWrite, print.toneMapped, print.polygonOffset], [false, true, true, false]);
  assert.notEqual(print.customProgramCacheKey(), withNeon(lamp("tube")).customProgramCacheKey());
  print.onBeforeCompile(shader); assert.deepEqual(shader.uniforms.uNeon.value, [3, 0.8]);
  const at = ["#include <emissivemap_fragment>", "neonPrint = totalEmissiveRadiance;", "totalEmissiveRadiance = vec3( 0. );", "#include <opaque_fragment>", "#include <tonemapping_fragment>", "neonPrint * uNeon.y * uNeonBreath", "#include <colorspace_fragment>"].map((part) => shader.fragmentShader.indexOf(part));
  assert.ok(at.every((place, i) => place > (i ? at[i - 1] : -1)), `the light is taken out before the softening and laid on after it: ${at}`);
});

test("it breathes calmly: never dark, never a flash", () => {
  const breath = Array.from({ length: 1200 }, (_, i) => neonBreath(i * 50));
  assert.ok(Math.min(...breath) > 0.8 && Math.max(...breath) < 1.2);
  assert.ok(Math.max(...breath.map((b, i) => (i ? Math.abs(b - breath[i - 1]) : 0))) < 0.02, "twenty times a second it changes by less than a fiftieth");
});

test("Neon Daydream: every sign of the Neon Signs look has its glass and its light", () => {
  for (const [item, parts] of [["top", ["air", "pool", "tube"]], ["shoulders", ["air", "pool", "tube"]], ["leg-guards", ["air", "pool", "tube"]], ["shoes", ["air", "tube"]]]) {
    const { g } = openGlb(path.join(REPO, `public/models/dream-neon-${item}.glb`));
    const lights = g.materials.filter(({ extras }) => extras?.neon);
    assert.deepEqual(lights.map(({ extras }) => extras.neon.part).sort(), parts, item);
    for (const { extras, alphaMode, name } of lights) assert.equal(alphaMode === "BLEND", extras.neon.part !== "tube", name);
  }
});
