// The painted fur of the seven friends (tools/character/plush_skins.mjs, centre_antennas.mjs, face_shapes.mjs).
import assert from "node:assert/strict";
import path from "node:path";
import test from "node:test";
import * as THREE from "three";
import { CHARACTERS, REPO, openCharacter, openGlb } from "../tools/character/control_rig/glb.mjs";
import { partsOf } from "../tools/character/body_parts.mjs";

const materialsOf = ({ g }) => ["QuadMesh", "Eyelids"].map((name) => g.materials[g.meshes[g.nodes.find((node) => node.name === name).mesh].primitives[0].material]);

for (const friend of CHARACTERS) {
  const file = openCharacter(`alien-${friend}`), { g, acc, dequant, bodyNode } = file;
  const [part] = g.meshes[bodyNode.mesh].primitives, toRest = dequant(g, acc, g.skins[bodyNode.skin]);

  test(`the ${friend} has a plush coat, also in the small file the game loads`, () => {
    for (const one of [file, openGlb(path.join(REPO, `public/models/friends/alien-${friend}.glb`))]) {
      const [body, lids] = materialsOf(one);
      const unit = new THREE.Vector3().setFromMatrixScale(toRest).x;
      assert.ok(Math.abs(body.extras.plush.unit - unit) < 1e-4, "hairs have one size on every friend");
      assert.ok(!body.extras.plush.short && lids.extras.plush.short, "the eyelids grow their hairs while they close");
      assert.ok(body.pbrMetallicRoughness.baseColorTexture && !body.normalTexture, "the hairs bring their own bumps");
      const { index } = body.pbrMetallicRoughness.baseColorTexture, texture = one.g.textures[index];
      const image = one.g.images[(texture.extensions?.EXT_texture_webp ?? texture).source];
      assert.match(image.uri ?? image.name, new RegExp(`${friend}_plush`));
    }
  });

  test(`the ${friend}'s antennas are in the middle`, () => {
    const at = acc(part.attributes.POSITION), balls = [[], []], p = new THREE.Vector3();
    for (let i = 0; i < at.length; i += 3) {
      p.fromArray(at, i).applyMatrix4(toRest);
      if (p.y > 1.58 && p.y < 1.68 && p.z > 0.02 && p.z < 0.23 && Math.abs(p.x) < 0.25) balls[p.x < 0 ? 0 : 1].push(p.x);
    }
    const middles = balls.map((xs) => (Math.min(...xs) + Math.max(...xs)) / 2);
    assert.ok(Math.abs(middles[0] + middles[1]) < 0.004, `balls at ${middles.map((x) => x.toFixed(3)).join(" and ")} m`);
  });
}

const HIGH = { cat: [2, 3], bear: [2, 3], lamb: [2, 3], tiger: [2.5, 4.5], kangaroo: [7, 11], koala: [7, 11], penguin: [5, 8] }; // centimetres from the edge of a nose to its tip; the large ones reach round the snout

for (const friend of CHARACTERS) {
  test(`the ${friend} has velvet, a raised nose and eyes of glass, also in the small file the game loads`, () => {
    for (const one of [openCharacter(`alien-${friend}`), openGlb(path.join(REPO, `public/models/friends/alien-${friend}.glb`))]) {
      const { g } = one, [body, lids] = materialsOf(one), [part] = g.meshes[one.bodyNode?.mesh ?? g.nodes.find((node) => node.name === "QuadMesh").mesh].primitives;
      assert.ok(body.extras.plush.velvet && lids.extras.plush.velvet);
      assert.deepEqual(body.extras.plush.lid, lids.pbrMetallicRoughness.baseColorFactor.slice(0, 3), "the dark edge of the eyes turns into the colour of the lids");
      for (const side of ["L", "R"]) {
        const eye = g.materials[g.meshes[g.nodes.find((node) => node.name === `Eye_${side}`).mesh].primitives[0].material];
        assert.equal(eye.extras.glass.lights.length, 2);
        assert.ok(eye.extras.glass.lights.flat().every((v) => v > 0 && v < 1));
      }
      const count = g.accessors[part.attributes.POSITION].count;
      assert.ok(one.acc(part.indices).every((i) => i < count));
    }
    const { g, acc, dequant, bodyNode } = openCharacter(`alien-${friend}`), [part] = g.meshes[bodyNode.mesh].primitives, at = acc(part.attributes.POSITION), toRest = dequant(g, acc, g.skins[bodyNode.skin]);
    const points = Array.from({ length: at.length / 3 }, (_, i) => new THREE.Vector3().fromArray(at, 3 * i).applyMatrix4(toRest)), { parts } = partsOf(points, Array.from(acc(part.indices)));
    const noses = parts.filter(({ name }) => name === "nose");
    assert.equal(noses.length, 1, "one nose, and nothing left of the one before it");
    const [{ list, middle, box }] = noses;
    assert.ok(Math.abs(middle.x) < 0.012 && middle.y > 0.86 && middle.y < 1, `the nose is in the middle of the face: ${middle.toArray()}`);
    const out = 100 * (box.max.z - Math.min(...list.map((i) => points[i].z))), [least, most] = HIGH[friend];
    assert.ok(out > least && out < most, `from its edge to its tip: ${out.toFixed(1)} cm`);
    // Its own place in the fur picture: no other part of the friend is painted there.
    const uv = acc(part.attributes[`TEXCOORD_${g.materials[part.material].pbrMetallicRoughness.baseColorTexture.texCoord || 0}`]), own = new Set(list), place = new THREE.Box2();
    for (const i of list) place.expandByPoint(new THREE.Vector2(uv[2 * i], uv[2 * i + 1]));
    const centre = place.getCenter(new THREE.Vector2()), wide = Math.max(...place.getSize(new THREE.Vector2()).toArray()) / 2;
    for (let i = 0; i < points.length; i++) if (!own.has(i)) assert.ok(Math.hypot(uv[2 * i] - centre.x, uv[2 * i + 1] - centre.y) > wide, "the skin stays outside the nose's place");
  });
}
