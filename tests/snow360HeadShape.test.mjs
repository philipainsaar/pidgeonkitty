// The round heads of the seven friends (components/snow360HeadShape.js): the friend, its eyelids and everything it wears share one shape.
import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import * as THREE from "three";
import { CHARACTERS, REPO, openCharacter, openGlb } from "../tools/character/control_rig/glb.mjs";
import { armLean, hasHeadShape, onHeadShape, turnHeadShape } from "../components/snow360HeadShape.js";
import { friendFile } from "../components/snow360FriendFiles.js";
import { fitOutfit, plainOutfit } from "../components/snow360OutfitFit.js";
import { applyPoseLayers, readIdleArms, setArmEase, undoPoseLayers } from "../components/snow360PoseLayers.js";

const CAT = "alien-cat", PLAIN = "nobody"; // PLAIN has no head shape
const apart = (a, b, i, j = i) => Math.hypot(a[3 * i] - b[3 * j], a[3 * i + 1] - b[3 * j + 1], a[3 * i + 2] - b[3 * j + 2]);

test("every friend has a head shape of its own; without one everything stays exactly as it is", () => {
  assert.ok(CHARACTERS.every((friend) => hasHeadShape(`alien-${friend}`)));
  const places = Float32Array.from([0.4, 1, 0.1]);
  const own = CHARACTERS.filter((friend) => friend !== "lamb"); // the lamb has the bear's head, so it can wear the bear's hats
  assert.equal(new Set(own.map((friend) => onHeadShape(`alien-${friend}`, places).join())).size, own.length);
  assert.deepEqual(onHeadShape("alien-lamb", places), onHeadShape("alien-bear", places));
  assert.equal(onHeadShape(PLAIN, places), places);
  assert.equal(turnHeadShape(PLAIN, places, places), places);
  assert.equal(armLean(PLAIN), 0);
  for (const friend of CHARACTERS) assert.deepEqual([...onHeadShape(`alien-${friend}`, Float32Array.from([0.3, 0.5, 0.2]))], [...Float32Array.from([0.3, 0.5, 0.2])], "nothing below the neck moves");
});

for (const friend of CHARACTERS) test(`the space round the head of the ${friend} is only stretched, never folded: what fits beside the head keeps fitting`, () => {
  const h = 1e-3;
  let least = Infinity; let most = 0;
  for (let x = -0.8; x <= 0.8; x += 0.05) for (let y = 0.5; y < 1.8; y += 0.03) for (let z = -0.7; z <= 0.8; z += 0.05) {
    const p = onHeadShape(`alien-${friend}`, Float64Array.from([x - h, y, z, x + h, y, z, x, y - h, z, x, y + h, z, x, y, z - h, x, y, z + h]));
    const [a, b, c] = [0, 1, 2].map((k) => new THREE.Vector3(...[0, 1, 2].map((i) => (p[6 * k + 3 + i] - p[6 * k + i]) / (2 * h))));
    const size = a.dot(b.cross(c));
    least = Math.min(least, size); most = Math.max(most, size);
  }
  assert.ok(least > 0.35 && most < 2.6, `between ${least} and ${most}`);
});

for (const friend of CHARACTERS) test(`the ${friend}'s own file has the round head, and its lids close over the round eyes`, () => {
  const id = `alien-${friend}`;
  const before = openCharacter(id);
  const after = openGlb(path.join(REPO, "public", friendFile(id)));
  const partOf = ({ g, acc }, name) => {
    const node = g.nodes.find((one) => one.name === name), mesh = g.meshes[node.mesh], [part] = mesh.primitives;
    const D = before.dequant(g, acc, g.skins[node.skin]), names = mesh.extras?.targetNames || [];
    const own = acc(part.attributes.POSITION), shapes = (part.targets || []).map((target) => acc(target.POSITION));
    /** Its places at rest, with some of its shapes. */
    return { names, at: (weights = {}) => {
      const now = Float64Array.from(own);
      for (const [shape, k] of Object.entries(weights)) shapes[names.indexOf(shape)].forEach((v, i) => { now[i] += k * v; });
      const out = new Float32Array(now.length);
      for (let i = 0; i < now.length; i += 3) new THREE.Vector3().fromArray(now, i).applyMatrix4(D).toArray(out, i);
      return out;
    } };
  };
  const furthest = (a, b) => { let far = 0; for (let i = 0; i < a.length / 3; i++) far = Math.max(far, apart(a, b, i)); return far; };
  for (const name of ["QuadMesh", "Eye_L", "Eye_R", "Eyelids", "BlinkCrease_L", "BlinkCrease_R"]) {
    const [was, is] = [partOf(before, name), partOf(after, name)];
    if (name === "QuadMesh") assert.ok(furthest(was.at(), is.at()) > 0.02, "the head has another shape");
    assert.ok(furthest(onHeadShape(id, was.at()), is.at()) < 2e-4, name);
    if (name !== "Eyelids") continue;
    for (let k = 1; k <= 16; k++) { // the lids of a blink, sixteenth by sixteenth
      const shut = Object.fromEntries(is.names.map((shape) => [shape, shape.startsWith("Blink_") ? k / 16 : +shape.endsWith(`_${String(k).padStart(2, "0")}`)]));
      assert.ok(furthest(onHeadShape(id, was.at(shut)), is.at(shut)) < 3e-4, `${k}/16 closed`);
    }
  }
});

/** A ball with one bone, as one part of a fit job. */
function ball(radius, middle, bone, friend) {
  const geometry = new THREE.SphereGeometry(radius, 24, 16).translate(...middle), count = geometry.attributes.position.count;
  const position = Float32Array.from(geometry.attributes.position.array);
  return {
    position: friend ? onHeadShape(friend, position) : position, normal: Float32Array.from(geometry.attributes.normal.array),
    index: Uint32Array.from(geometry.index.array), solid: true, names: [bone],
    skinIndex: new Uint8Array(4 * count), skinWeight: Float32Array.from({ length: 4 * count }, (_, i) => +(i % 4 === 0)), toLocal: new THREE.Matrix3().elements,
  };
}

test("a hat follows the round head, with its shine; without a head shape it stays as it was made", () => {
  const middle = [0, 1.05, 0.07];
  for (const [friend, make] of [[CAT, fitOutfit], [CAT, plainOutfit], [PLAIN, fitOutfit]]) {
    const head = hasHeadShape(friend) ? friend : null, hat = ball(0.47, middle, "Bone_015");
    const job = { bones: ["Bone_015"], head, body: { key: `${friend} test`, parts: [ball(0.42, middle, "Bone_015", head)] }, garments: [{ key: `hat ${friend}`, slot: "hat", fit: null, nodes: [[hat]] }] };
    const [[[worn]]] = make(job).garments;
    if (!head) { assert.equal(worn.shift, null); assert.equal(worn.normal, null); continue; }
    const goal = onHeadShape(CAT, hat.position), skin = job.body.parts[0].position, now = hat.position.map((v, i) => v + worn.shift[i]);
    for (let i = 0; i < now.length / 3; i++) {
      assert.ok(apart(now, goal, i) < 1e-5, "it sits where the shape puts it");
      assert.ok(Math.hypot(now[3 * i] - middle[0], now[3 * i + 1] - middle[1], now[3 * i + 2] - middle[2]) > Math.hypot(skin[3 * i] - middle[0], skin[3 * i + 1] - middle[1], skin[3 * i + 2] - middle[2]), "outside the head");
      assert.ok(Math.abs(Math.hypot(...worn.normal.subarray(3 * i, 3 * i + 3)) - 1) < 1e-5);
    }
    // Its directions are those of the new surface: across the edges of its triangles.
    const at = (i) => new THREE.Vector3().fromArray(now, 3 * i), way = (i) => new THREE.Vector3().fromArray(worn.normal, 3 * i);
    for (let t = 0; t < hat.index.length; t += 3) {
      const [a, b, c] = hat.index.subarray(t, t + 3), flat = at(b).sub(at(a)).cross(at(c).sub(at(a))).normalize();
      if (flat.length() > 0.5) assert.ok(flat.dot(way(a).add(way(b)).add(way(c)).normalize()) > 0.97);
    }
  }
});

test("beside the wider cheeks a high arm leans out; a hanging arm stays as it is, and nothing adds up", () => {
  const { g, bind, parent } = openCharacter(CAT), root = new THREE.Group(), bones = new Map();
  const boneOf = (name) => {
    if (bones.has(name)) return bones.get(name);
    const above = g.nodes[parent[g.nodes.findIndex((node) => node.name === name)]]?.name;
    const bone = new THREE.Bone(), own = bind[name].clone(), up = bind[above] && boneOf(above);
    bone.name = name; bones.set(name, bone); (up || root).add(bone);
    (up ? bind[above].clone().invert().multiply(own) : own).decompose(bone.position, bone.quaternion, bone.scale);
    return bone;
  };
  Object.keys(bind).forEach(boneOf);
  setArmEase(root, { both: {}, holding: {}, lean: armLean(CAT), idle: readIdleArms([], bones, { Bone_008: bind.Bone_008.elements }) });
  const place = (name) => { root.updateMatrixWorld(true); return new THREE.Vector3().setFromMatrixPosition(bones.get(name).matrixWorld); };
  for (const [shoulder, elbow, side] of [["Bone_013", "Bone_012", -1], ["Bone_018", "Bone_017", 1]]) {
    const bone = bones.get(shoulder), arm = place(elbow).sub(place(shoulder)).normalize();
    /** Points the upper arm along `way` (in the character's own directions), and returns how far the lean moves the elbow outwards. */
    const lean = (...way) => {
      const rest = bone.quaternion.clone(), up = new THREE.Quaternion(); bone.parent.getWorldQuaternion(up);
      const turn = new THREE.Quaternion().setFromUnitVectors(arm, new THREE.Vector3(...way).normalize());
      bone.quaternion.premultiply(up.clone().invert().multiply(turn).multiply(up));
      const posed = bone.quaternion.clone(), was = place(elbow);
      for (let i = 0; i < 3; i++) { applyPoseLayers(root, [["Wave_Hello", 1]]); if (i < 2) undoPoseLayers(root); }
      const out = side * (place(elbow).x - was.x);
      undoPoseLayers(root);
      assert.deepEqual(bone.quaternion.toArray(), posed.toArray(), "the move gets its own pose back");
      bone.quaternion.copy(rest);
      return out / was.distanceTo(place(shoulder));
    };
    assert.ok(Math.abs(lean(side * 0.3, -1, 0)) < 1e-6, "hanging");
    assert.ok(Math.abs(lean(side, 0, 0.2)) < 1e-6, "straight out");
    assert.ok(lean(side * 0.5, 1, 0.1) > 0.25, "high beside the head");
  }
});
