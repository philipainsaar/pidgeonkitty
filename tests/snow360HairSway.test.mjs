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

test("a breeze keeps the hair moving a little while the character stands still", () => {
  const { character, made, tipAt, rest } = setup(), windy = createSway(character, made, { breeze: 2 });
  let least = Infinity, most = 0, before = null, fastest = 0;
  run(windy, 1);
  for (let i = 0; i < 600; i++) {
    windy.update(1 / 60);
    const tip = tipAt(), away = tip.distanceTo(rest);
    least = Math.min(least, away);
    most = Math.max(most, away);
    if (before) fastest = Math.max(fastest, tip.distanceTo(before) * 60);
    before = tip.clone();
  }
  assert.ok(most > 0.02 && most < 0.12, `sways ${most}`);
  assert.ok(most - least > 0.015 && fastest < 0.2, "gently, and never still for long");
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

/** A character with two legs (tubes on a thigh bone each), and a skirt: eight chains around the hips, wider towards the hem. */
function setupSkirt(settings = { legs: 0.02, stiffness: 120, tipSoftness: 0.7, damping: 9, gravity: 3, maxAngle: 0.7 }) {
  const skeletonOf = () => {
    const root = new THREE.Group();
    const add = (name, parent, x, y, z) => {
      const bone = new THREE.Bone();
      bone.name = name;
      parent.add(bone);
      bone.updateMatrixWorld(true);
      bone.position.copy(parent.worldToLocal(new THREE.Vector3(x, y, z)));
      bone.updateMatrixWorld(true);
      return bone;
    };
    const hips = add("Bone_001", root, 0, 0.5, 0);
    const legs = [["Bone_004", "Bone_003", "Bone_002"], ["Bone_007", "Bone_006", "Bone_005"]].map((names, side) => {
      let parent = hips;
      return names.map((name, i) => (parent = add(name, parent, side ? 0.13 : -0.13, 0.45 - 0.18 * i, 0)));
    });
    return { root, hips, legs, add, bones: [hips, ...legs.flat()] };
  };
  const garment = skeletonOf();
  const chains = Array.from({ length: 8 }, (_, c) => {
    const [x, z] = [Math.sin((c / 8) * 2 * Math.PI), Math.cos((c / 8) * 2 * Math.PI)]; // chain 0 hangs in front
    let parent = garment.hips;
    return [0, 1, 2, 3].map((i) => (parent = garment.add(`Sway_Skirt${c}_${i}`, parent, x * (0.24 + 0.02 * i), 0.44 - 0.08 * i, z * (0.24 + 0.02 * i))));
  });
  for (const [root] of chains) root.userData.snow360Sway = JSON.stringify(settings);
  const { root: character, legs, bones } = skeletonOf();
  const tubes = legs.map(([thigh], side) => {
    const tube = new THREE.CylinderGeometry(0.08, 0.08, 0.4, 28, 24).translate(side ? 0.13 : -0.13, 0.25, 0);
    const count = tube.attributes.position.count;
    tube.setAttribute("skinIndex", new THREE.BufferAttribute(Uint16Array.from({ length: count * 4 }, (_, i) => (i % 4 ? 0 : bones.indexOf(thigh))), 4));
    tube.setAttribute("skinWeight", new THREE.BufferAttribute(Float32Array.from({ length: count * 4 }, (_, i) => (i % 4 ? 0 : 1)), 4));
    const leg = new THREE.SkinnedMesh(tube);
    character.add(leg);
    leg.bind(new THREE.Skeleton(bones), new THREE.Matrix4());
    return leg;
  });
  const made = createSwayBones([new THREE.Skeleton([...garment.bones, ...chains.flat()])], new Map(bones.map((bone) => [bone.name, bone])));
  const sway = createSway(character, made);
  sway.attach();
  const joints = () => {
    character.updateMatrixWorld(true);
    return chains.map((chain) => chain.map(({ name }) => made.bones.get(name).getWorldPosition(new THREE.Vector3())));
  };
  /** How far the legs stick out through the skirt, at most (metres). */
  const through = () => {
    const ring = joints();
    let most = 0;
    for (const leg of tubes) for (let i = 0; i < leg.geometry.attributes.position.count; i++) {
      const p = leg.getVertexPosition(i, new THREE.Vector3()).applyMatrix4(leg.matrixWorld);
      const cut = ring.map((line) => {
        const at = line.findIndex((q, k) => k && q.y <= p.y);
        return at < 1 || line[0].y < p.y ? null : line[at - 1].clone().lerp(line[at], (line[at - 1].y - p.y) / (line[at - 1].y - line[at].y));
      });
      cut.forEach((a, c) => {
        const b = cut[(c + 1) % 8];
        if (!a || !b) return; // above the skirt, or below its hem
        const wide = Math.hypot(b.x - a.x, b.z - a.z);
        const along = ((p.x - a.x) * (b.x - a.x) + (p.z - a.z) * (b.z - a.z)) / wide;
        if (along >= 0 && along <= wide && p.x * a.x + p.z * a.z > 0) most = Math.max(most, ((p.z - a.z) * (b.x - a.x) - (p.x - a.x) * (b.z - a.z)) / wide);
      });
    }
    return most;
  };
  return { legs, sway, joints, through };
}

test("a skirt keeps its modelled shape while nothing touches it", () => {
  const { sway, joints } = setupSkirt(), before = joints();
  run(sway, 2);
  joints().forEach((line, c) => line.forEach((p, i) => assert.ok(p.distanceTo(before[c][i]) < 1e-3, `chain ${c}, joint ${i}`)));
});

test("a lifted knee lifts the skirt instead of coming through it, and the skirt falls back afterwards", () => {
  const lifted = (settings) => {
    const rig = setupSkirt(settings), before = rig.joints();
    run(rig.sway, 0.5);
    let worst = 0;
    for (let i = 1; i <= 30; i++) { // the left knee comes up to the front
      rig.legs[1][0].rotation.x = (-0.9 * i) / 30;
      rig.sway.update(1 / 60);
      worst = Math.max(worst, rig.through());
    }
    run(rig.sway, 1);
    return { ...rig, before, worst: Math.max(worst, rig.through()) };
  };
  assert.ok(lifted({ stiffness: 120 }).worst > 0.03, "without the setting the leg comes through");
  const { legs, sway, joints, before, worst } = lifted();
  assert.ok(worst < 0.012, `never comes through: ${worst}`);
  const moved = joints().map((line, c) => line[3].distanceTo(before[c][3]));
  assert.ok(moved[0] > 0.03 && moved[4] < 0.02, `in front the hem lifts, behind it stays: ${moved.map((far) => far.toFixed(3))}`);
  for (const line of joints()) for (let i = 1; i < 4; i++) assert.ok(Math.abs(line[i].distanceTo(line[i - 1]) - before[0][i].distanceTo(before[0][i - 1])) < 1e-4, "nothing stretches");
  legs[1][0].rotation.x = 0;
  run(sway, 4);
  joints().forEach((line, c) => assert.ok(line[3].distanceTo(before[c][3]) < 3e-3, `chain ${c}`));
});
