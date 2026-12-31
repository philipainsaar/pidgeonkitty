// Rainbow foil and clear holographic vinyl (components/snow360Foil.js), and the clothes that are made of it.
import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { FrontSide, MeshStandardMaterial, ShaderLib, Texture } from "three";
import { REPO, openGlb } from "../tools/character/control_rig/glb.mjs";
import { coverage, bvhOf } from "../components/snow360ClothesFit.js";
import { withFoil } from "../components/snow360Foil.js";
import { withGlitter } from "../components/snow360Glitter.js";

const cloth = (foil, glitter) => {
  const material = new MeshStandardMaterial({ name: "foil", map: new Texture() });
  material.userData = { ...(foil ? { foil } : {}), ...(glitter ? { glitter } : {}) };
  return material;
};

test("only cloth that asks for foil gets it, and the loaded material stays as it was", () => {
  const plain = cloth();
  assert.equal(withFoil(plain), plain);
  const source = cloth({ shift: 0.6, shine: 1 });
  const foil = withFoil(source);
  assert.notEqual(foil, source);
  assert.equal(withFoil(source), foil, "made once");
  assert.equal(withFoil(foil), foil, "not twice");
  assert.equal(foil.transparent, false, "foil is solid");
  assert.notEqual(foil.customProgramCacheKey(), plain.customProgramCacheKey());
});

test("clear vinyl lets one see what is under it, but not its own far side", () => {
  const clear = withFoil(cloth({ shift: 0.8, shine: 1.1, clear: [0.2, 0.74] }));
  assert.equal(clear.transparent, true);
  assert.equal(clear.side, FrontSide);
});

test("foil and glitter find their places in this version of three.js", () => {
  const shader = { fragmentShader: ShaderLib.standard.fragmentShader, uniforms: {} };
  withFoil(withGlitter(cloth({ shift: 0.8, clear: [0.2, 0.74] }, { across: 62, down: 62, share: 0.8, bright: 0.95, round: 1 }))).onBeforeCompile(shader);
  assert.deepEqual([shader.uniforms.uFoil.value, shader.uniforms.uClear.value, shader.uniforms.uRound.value], [[0.8, 1], [0.2, 0.74], 1]);
  for (const part of [/vec3 foilTurn\(/, /vec3 foilWay = /, /outgoingLight \+= uFoil\.y/, /flakes = glitterAt\(/]) assert.match(shader.fragmentShader, part);
});

test("glitter on solid cloth leaves it solid", () => {
  assert.equal(withGlitter(cloth(null, { across: 9, down: 9, share: 0.3, bright: 1, whole: 1 })).transparent, false);
  assert.equal(withGlitter(cloth(null, { across: 9, down: 9, share: 0.3, bright: 1 })).transparent, true);
});

test("an arm in a clear sleeve is drawn, even with solid cloth further out", () => {
  const wall = (x) => bvhOf(Float32Array.from([x, -1, -1, x, 1, -1, x, 1, 1, x, -1, 1]), new Uint32Array([0, 1, 2, 0, 2, 3]));
  const under = { p: Float32Array.from([0, 0, 0]), n: Float32Array.from([1, 0, 0]) };
  const [solid, clear] = [wall(0.03), wall(0.02)];
  assert.ok(Math.abs(coverage(under, [solid])[0] - 0.03) < 2e-4);
  assert.equal(coverage(under, [{ ...solid, clear }])[0], Infinity);
  assert.ok(coverage(under, [{ ...solid, clear: wall(0.05) }])[0] < 0.04, "clear cloth outside of the solid one changes nothing");
});

test("Neon Sugar Punk: foil on every piece, see-through only where it is meant to be", () => {
  for (const [item, clear] of [["jacket", ["Clear"]], ["pants", ["Clear"]], ["boots", ["Sole"]], ["top", []], ["choker", []], ["gloves", []], ["goggles", []], ["hair", []]]) {
    const { g } = openGlb(path.join(REPO, `public/models/sugar-punk-${item}.glb`));
    assert.ok(g.materials.some(({ extras }) => extras?.foil?.shift > 0), item);
    assert.deepEqual(g.materials.filter(({ alphaMode }) => alphaMode === "BLEND").map(({ name }) => name.split("_").pop()), clear, item);
    assert.deepEqual(g.materials.filter(({ extras }) => extras?.foil?.clear).map(({ name }) => name.split("_").pop()), clear, item);
  }
});
