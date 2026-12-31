// Thick clear gel (components/snow360Gel.js), and the shoes with a sole one can look into.
import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { FrontSide, MeshStandardMaterial, ShaderLib, Texture } from "three";
import { REPO, openGlb } from "../tools/character/control_rig/glb.mjs";
import { withGel } from "../components/snow360Gel.js";
import { withFoil } from "../components/snow360Foil.js";

const cloth = (gel, more) => {
  const material = new MeshStandardMaterial({ name: "gel", map: new Texture() });
  material.userData = { ...(gel ? { gel } : {}), ...more };
  return material;
};

test("only what asks for gel gets it, and the loaded material stays as it was", () => {
  const plain = cloth();
  assert.equal(withGel(plain), plain);
  assert.equal(withGel(cloth(null, { glass: true })).transparent, false, "the shiny eyes are something else");
  const source = cloth({ thick: 0.12 }), gel = withGel(source);
  assert.notEqual(gel, source);
  assert.equal(source.transparent, false);
  assert.equal(withGel(source), gel, "made once");
  assert.equal(withGel(gel), gel, "not twice");
  assert.deepEqual([gel.transparent, gel.depthWrite, gel.side], [true, true, FrontSide]);
});

test("what lies in the gel stays solid", () => {
  const core = withGel(cloth({ core: 1, deep: 0.02 }));
  assert.equal(core.transparent, false);
  assert.notEqual(core.customProgramCacheKey(), withGel(cloth({ core: 1 })).customProgramCacheKey(), "a deep picture has a program of its own");
});

test("gel finds its places in this version of three.js, also over foil", () => {
  for (const material of [cloth({ thick: 0.3 }), withFoil(cloth({ core: 1, deep: 0.02 }, { foil: { shift: 0.4 } }))]) {
    const shader = { fragmentShader: ShaderLib.standard.fragmentShader, uniforms: {} };
    withGel(material).onBeforeCompile(shader);
    for (const part of [/float glassWindow\(/, /float straight = /, /#include <opaque_fragment>/]) assert.match(shader.fragmentShader, part);
    assert.equal(/vec2 shift = /.test(shader.fragmentShader), !!material.userData.gel.deep);
    assert.equal(shader.uniforms.uGel.value.length, 4);
  }
});

test("Pink Surf Daydream: a clear sole round the sea, its lip and air bubbles are drawn first", () => {
  for (const look of ["dolphin", "flamingo", "pearl"]) {
    const { g } = openGlb(path.join(REPO, `public/models/surfdream-${look}-sneakers.glb`)), of = (name) => g.materials.find((m) => m.name.endsWith(`_${name}`));
    for (const name of ["Shell", "Rim", "Bubbles"]) assert.equal(of(name)?.alphaMode, "BLEND", `${look} ${name}`);
    assert.deepEqual(["Shell", "Rim", "Bubbles"].map((name) => of(name).extras.gel.order ?? 0), [0, -1, -1], look);
    assert.equal(of("Sea").extras.gel.core, 1, look);
    assert.ok((of("Sea").alphaMode ?? "OPAQUE") === "OPAQUE", look);
  }
});
