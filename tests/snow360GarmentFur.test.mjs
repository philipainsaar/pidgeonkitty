import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { createFurShells, fluffStacks, fluffWanted } from "../components/snow360GarmentFur.js";

function garment(fur) {
  const geometry = new THREE.PlaneGeometry(1, 1);
  const material = new THREE.MeshStandardMaterial({ map: new THREE.Texture() });
  material.userData.fur = fur;
  const mesh = new THREE.SkinnedMesh(geometry, material);
  mesh.morphTargetInfluences = [0.5];
  const skeleton = new THREE.Skeleton([new THREE.Bone()]);
  mesh.bind(skeleton);
  return [mesh, skeleton];
}
/** What a material hands to the graphics card. */
function compiled(material) {
  const shader = { uniforms: {}, vertexShader: "#include <common>\n#include <skinning_vertex>", fragmentShader: "#include <common>\n#include <map_fragment>" };
  material.onBeforeCompile(shader);
  return shader;
}

test("every layer of fluff has its own height, and all layers share one shader", () => {
  const [mesh, skeleton] = garment({ shells: 4, length: 0.02, density: 30 });
  const shells = createFurShells(mesh, skeleton);
  assert.deepEqual(shells.map((shell) => compiled(shell.material).uniforms.uShellT.value), [0.25, 0.5, 0.75, 1]);
  // three.js sends the numbers of a standard material only when the material changes, so layers must not share one.
  assert.equal(new Set(shells.map((shell) => shell.material)).size, 4);
  assert.equal(new Set(shells.map((shell) => shell.material.customProgramCacheKey())).size, 1);
  assert.ok(shells.every((shell) => shell.userData.furShell && shell.morphTargetInfluences === mesh.morphTargetInfluences));
  assert.equal(createFurShells(mesh, skeleton)[0].material, shells[0].material, "made once per garment material");
});

test("thin hairs stay as they were; `full` makes thick, soft ones", () => {
  const [thin, a] = garment({ shells: 1 }), [thick, b] = garment({ shells: 1, full: 0.6, root: 0.8, vary: 0.05 });
  const one = createFurShells(thin, a)[0].material, two = createFurShells(thick, b)[0].material;
  assert.notEqual(one.customProgramCacheKey(), two.customProgramCacheKey());
  const { uRoot, uVary } = compiled(one).uniforms;
  assert.deepEqual([uRoot.value, uVary.value], [0.6, 0.15]);
  assert.equal(compiled(two).uniforms.uFull.value, 0.6);
  assert.notEqual(compiled(one).fragmentShader, compiled(two).fragmentShader);
});

test("clothes without fluff get no extra layers", () => {
  const [mesh, skeleton] = garment(undefined);
  assert.deepEqual(createFurShells(mesh, skeleton), []);
});

test("fluff gets shorter where other clothes press on it", () => {
  const [mesh, skeleton] = garment({ shells: 1, length: 0.02 });
  const { vertexShader } = compiled(createFurShells(mesh, skeleton)[0].material);
  assert.match(vertexShader, /attribute float plushPressed;/);
  assert.match(vertexShader, /uFurLength \* \( 1\.0 - plushPressed \)/);
});

test("phones draw fewer layers of fluff, the outermost always among them, and laptops draw all of them", async () => {
  const [mesh, skeleton] = garment({ shells: 12, length: 0.02 }); mesh.name = "Hood";
  const file = [3, 1, 2, 1].map((level) => { const [layer] = garment(); layer.material.name = `RB_Fur_Fur${level}`; return layer; }); // two parts of a piece have a layer 1
  const stacks = fluffStacks([mesh, ...createFurShells(mesh, skeleton), ...file]);
  assert.deepEqual(stacks.map((stack) => stack.map((layer) => layer.length)), [Array(12).fill(1), [2, 1, 1]]);
  assert.equal(stacks[0][11][0].name, "Hood_FurShell12"); assert.equal(stacks[1][2][0], file[0]);
  assert.deepEqual([40, 213, 430, 900].map((metre) => fluffWanted(12, metre)), [2, 6, 12, 12]); // the slope, the Style Studio of a phone, up close
  assert.equal(fluffWanted(1, 40), 1);

  const before = globalThis.window, camera = new THREE.PerspectiveCamera(43, 0.57, 0.1, 100); camera.position.set(0, 1, 5.5); camera.updateMatrixWorld(true);
  const shown = async (touch) => {
    globalThis.window = { matchMedia: () => ({ matches: touch }) };
    const coat = await import(`../components/snow360PlushCoat.js?fluff-${touch}`), character = new THREE.Group(), [body, bones] = garment(); body.material.userData.plush = { unit: 1, velvet: true }; coat.withPlushCoat(body.material); body.bind(bones);
    character.add(body); character.userData.snow360Plush = coat.createPlushLayers(body); character.userData.snow360Fluff = stacks; for (const [layer] of stacks[0]) layer.visible = true;
    coat.showPlushLayers(character, camera, 691); return stacks[0].map(([layer]) => layer.visible);
  };
  try {
    assert.deepEqual(await shown(false), Array(12).fill(true));
    const phone = await shown(true); assert.ok(phone[11] && phone.filter(Boolean).length < 8 && phone.filter(Boolean).length > 2, String(phone));
  } finally { globalThis.window = before; }
});
