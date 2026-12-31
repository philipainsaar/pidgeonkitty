import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "three";
import { createSway, createSwayBones } from "../components/snow360HairSway.js";

/** A round body with a head on it, and one piece of a garland that lies on its chest (front = +z). */
function setup() {
  const skeleton = (withGarland) => {
    const root = new THREE.Group(), chest = new THREE.Bone(), head = new THREE.Bone();
    chest.name = "Bone_008";
    head.name = "Bone_015";
    chest.position.set(0, 0.7, 0);
    head.position.set(0, 0.2, 0); // the neck
    root.add(chest);
    chest.add(head);
    const bones = [chest, head];
    if (withGarland) {
      const piece = new THREE.Bone(), feet = [], round = (x, y) => Math.sqrt(0.2 ** 2 - x * x) - 0.21;
      piece.name = "Sway_Lei0_0";
      piece.position.set(0, 0.12, 0.21);
      for (const y of [-0.12, -0.08, -0.04, 0, 0.04]) for (const x of [-0.05, 0, 0.05]) feet.push([x, y, round(x, y), y < -0.1 ? 0 : 1]);
      piece.userData.snow360Sway = { lies: { feet, tips: [[-0.05, 0.03, 0], [0.05, 0.03, 0], [0, 0.05, 0.01], [0, -0.05, 0.01]], loose: 0.003 } };
      chest.add(piece);
      bones.push(piece);
    }
    root.updateMatrixWorld(true);
    return { root, bones, chest, head };
  };
  const { root: character, bones, chest, head } = skeleton(false);
  const place = [], index = [], weight = [];
  const add = (x, y, z, bone) => { place.push(x, y, z); index.push(bone, 0, 0, 0); weight.push(1, 0, 0, 0); };
  for (let a = 0; a < 48; a++) for (let y = 0.4; y < 0.9; y += 0.02) add(0.2 * Math.sin((a * Math.PI) / 24), y, 0.2 * Math.cos((a * Math.PI) / 24), 0);
  for (let a = 0; a < 48; a++) for (let b = 1; b < 24; b++) add(0.25 * Math.sin((b * Math.PI) / 24) * Math.sin((a * Math.PI) / 24), 1.13 + 0.25 * Math.cos((b * Math.PI) / 24), 0.25 * Math.sin((b * Math.PI) / 24) * Math.cos((a * Math.PI) / 24), 1);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(place, 3));
  geometry.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(index, 4));
  geometry.setAttribute("skinWeight", new THREE.Float32BufferAttribute(weight, 4));
  const body = new THREE.SkinnedMesh(geometry);
  body.name = "QuadMesh_Body";
  character.add(body);
  body.bind(new THREE.Skeleton(bones), new THREE.Matrix4());
  const made = createSwayBones([new THREE.Skeleton(skeleton(true).bones)], new Map(bones.map((bone) => [bone.name, bone])));
  const sway = createSway(character, made);
  sway.attach();
  const piece = made.bones.get("Sway_Lei0_0");
  const inHead = (x, y, z) => { character.updateMatrixWorld(true); return 0.25 - head.worldToLocal(piece.localToWorld(new THREE.Vector3(x, y, z))).distanceTo(new THREE.Vector3(0, 0.23, 0)); };
  return { character, chest, head, piece, sway, inHead };
}

const run = (sway, seconds) => { for (let i = 0; i < seconds * 60; i++) sway.update(1 / 60); };
const REST = new THREE.Vector3(0, 0.12, 0.21);

test("a garland on a friend who stands still lies as it was modelled", () => {
  const { piece, sway } = setup();
  run(sway, 1);
  assert.ok(piece.position.distanceTo(REST) < 1e-3);
  assert.ok(piece.quaternion.angleTo(new THREE.Quaternion()) < 1e-2);
});

test("it goes along with the chest, also upside down", () => {
  const { chest, piece, sway } = setup();
  run(sway, 0.5);
  chest.rotation.set(2.6, 0.5, 0.3);
  run(sway, 0.5);
  assert.ok(piece.position.distanceTo(REST) < 1e-3);
});

test("a head that leans on it slides it down, out of the fur and never into the body", () => {
  const { head, piece, sway, inHead } = setup();
  run(sway, 0.5);
  head.rotation.x = 0.75;
  assert.ok(inHead(0, 0.05, 0.01) > 0.02, "the head would cover it");
  run(sway, 1);
  assert.ok(piece.position.y < REST.y - 0.02, "it went down");
  assert.ok(piece.position.z > REST.z - 1e-3, "it did not sink into the chest");
  assert.ok(inHead(0, 0.05, 0.01) < 0.005, "it is out of the head");
});

test("it never jumps, however suddenly the head moves, and comes back afterwards", () => {
  const { head, piece, sway } = setup();
  run(sway, 0.5);
  const was = piece.position.clone(), way = new THREE.Vector3();
  let fastest = 0, jerk = 0;
  const last = new THREE.Vector3();
  for (let i = 0; i < 240; i++) {
    head.rotation.x = i % 60 < 30 ? 0.75 : 0;
    sway.update(1 / 60);
    way.subVectors(piece.position, was);
    fastest = Math.max(fastest, way.length());
    jerk = Math.max(jerk, last.sub(way).length());
    last.copy(way);
    was.copy(piece.position);
  }
  assert.ok(fastest > 0.001 && fastest < 0.021, `${fastest} m in one frame`);
  assert.ok(jerk < 0.015, `${jerk} m change of speed`);
  head.rotation.x = 0;
  run(sway, 2);
  assert.ok(piece.position.distanceTo(REST) < 2e-3);
});
