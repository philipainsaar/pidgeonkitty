import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "three";
import { createSway, createSwayBones } from "../components/snow360HairSway.js";

/** A character with a head bone, and a garment skeleton with one tail hanging beside the head. */
function setup() {
  const make = (withTail) => {
    const root = new THREE.Group();
    const head = new THREE.Bone();
    head.name = "Bone_015";
    head.position.set(0, 1, 0);
    head.rotation.set(0.2, 0.4, 0); // bind axes are not the world's
    root.add(head);
    const bones = [head];
    if (withTail) {
      root.updateMatrixWorld(true);
      let parent = head;
      for (let i = 0; i < 4; i++) {
        const bone = new THREE.Bone();
        bone.name = `Sway_HairL_${i}`;
        const world = new THREE.Vector3(0.4, 1 - i * 0.15, -0.1);
        parent.add(bone);
        bone.position.copy(parent.worldToLocal(world));
        bone.updateMatrixWorld(true);
        bones.push(bone);
        parent = bone;
      }
    }
    root.updateMatrixWorld(true);
    return { root, head, bones };
  };
  const garment = make(true);
  const { root: character, head } = make(false);
  const made = createSwayBones([new THREE.Skeleton(garment.bones)], new Map([[head.name, head]]));
  const sway = createSway(character, made);
  sway.attach();
  const tip = made.bones.get("Sway_HairL_3");
  const tipAt = () => { character.updateMatrixWorld(true); return character.worldToLocal(tip.getWorldPosition(new THREE.Vector3())); };
  return { character, head, made, sway, tipAt, rest: new THREE.Vector3(0.4, 0.55, -0.1) };
}

const run = (sway, seconds, fps = 60) => { for (let i = 0; i < seconds * fps; i++) sway.update(1 / fps); };

test("a garment without sway bones needs no spring", () => {
  const bone = new THREE.Bone();
  bone.name = "Bone_015";
  assert.equal(createSwayBones([new THREE.Skeleton([bone])], new Map([["Bone_015", bone]])), null);
});

test("a still character keeps the modelled hair shape", () => {
  const { sway, tipAt, rest } = setup();
  run(sway, 2);
  assert.ok(tipAt().distanceTo(rest) < 1e-3);
});

test("the tail lags behind a head move, then settles without stretching", () => {
  const { head, made, sway, tipAt, rest } = setup();
  run(sway, 0.5);
  head.position.x += 0.1;
  sway.update(1 / 60);
  const goal = rest.clone().setX(rest.x + 0.1);
  assert.ok(tipAt().distanceTo(goal) > 0.02);
  for (const [name, bone] of made.bones) {
    if (name !== "Sway_HairL_0") assert.ok(Math.abs(bone.position.length() - 0.15) < 1e-6);
  }
  run(sway, 5);
  assert.ok(tipAt().distanceTo(goal) < 2e-3);
});

test("a tail stays finite and close to its shape through flips, teleports and long frames", () => {
  const { character, sway, tipAt, rest } = setup();
  for (const [turn, move, dt] of [[1, 0.4, 1 / 60], [2, 0.4, 1 / 20], [3, 500, 1 / 60], [3, 0, 5], [0, 0, 0]]) {
    character.rotation.x = turn;
    character.position.z += move;
    sway.update(dt);
    const tip = tipAt();
    assert.ok(Number.isFinite(tip.x + tip.y + tip.z));
    assert.ok(tip.distanceTo(rest) < 0.45);
  }
});

test("the swing is about the same at 30 and 120 frames per second", () => {
  const [slow, fast] = [30, 120].map((fps) => {
    const rig = setup();
    for (let i = 1; i <= fps; i++) {
      rig.head.position.x = 0.05 * Math.sin((i / fps) * 9);
      rig.sway.update(1 / fps);
    }
    return rig.tipAt();
  });
  assert.ok(slow.distanceTo(fast) < 0.04, `${slow.distanceTo(fast)}`);
});

test("dispose takes the tail off the character", () => {
  const { head, sway } = setup();
  assert.equal(head.children.length, 1);
  sway.dispose();
  assert.equal(head.children.length, 0);
});

/** The same character with a round tail (a tube of skin on a tail bone) that starts at `from` and points at `to`. */
function setupTail(from, to) {
  const rig = setup();
  const bone = new THREE.Bone();
  bone.name = "ACATX_Tail_Base";
  bone.position.copy(from);
  rig.character.add(bone);
  rig.character.updateMatrixWorld(true);
  const length = from.distanceTo(to);
  const tube = new THREE.CylinderGeometry(0.06, 0.06, length, 16, 24, true).translate(0, length / 2, 0);
  tube.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize()));
  tube.translate(from.x, from.y, from.z);
  const count = tube.attributes.position.count;
  tube.setAttribute("skinIndex", new THREE.BufferAttribute(new Uint16Array(count * 4), 4));
  tube.setAttribute("skinWeight", new THREE.BufferAttribute(Float32Array.from({ length: count * 4 }, (_, i) => (i % 4 ? 0 : 1)), 4));
  const body = new THREE.SkinnedMesh(tube);
  body.name = "QuadMesh";
  rig.character.add(body);
  rig.character.updateMatrixWorld(true);
  body.bind(new THREE.Skeleton([bone, rig.head]), new THREE.Matrix4());
  return { ...rig, bone };
}

test("a tail that swings into the hair pushes it aside, and lets it back afterwards", () => {
  const { bone, sway, tipAt, rest } = setupTail(new THREE.Vector3(0.1, 0.55, -0.4), new THREE.Vector3(0.1, 0.55, 0.2));
  run(sway, 1);
  assert.ok(tipAt().distanceTo(rest) < 1e-3, "at rest the hair keeps its modelled shape");
  for (let i = 1; i <= 30; i++) { // the tail comes over to where the hair hangs
    bone.position.x = 0.1 + (0.24 * i) / 30;
    sway.update(1 / 60);
  }
  run(sway, 1);
  const tip = tipAt();
  assert.ok(Math.hypot(tip.x - 0.34, tip.y - 0.55) > 0.06, `the tip stays out of the tail: ${tip.toArray()}`);
  bone.position.x = 0.1;
  run(sway, 6);
  assert.ok(tipAt().distanceTo(rest) < 3e-3);
});

test("cloth with the tail through it moves along with the tail", () => {
  const { bone, sway, tipAt, rest } = setupTail(new THREE.Vector3(0.4, 0.55, -0.4), new THREE.Vector3(0.4, 0.55, 0.2));
  run(sway, 1);
  assert.ok(tipAt().distanceTo(rest) < 1e-3);
  bone.position.x += 0.08;
  run(sway, 1);
  assert.ok(Math.abs(tipAt().x - rest.x - 0.08) < 0.02, `${tipAt().x - rest.x}`);
});
