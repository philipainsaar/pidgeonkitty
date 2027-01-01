// Clap, headstand and roll: soft arms, ears with bones of their own, and nothing that goes through the snow.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { Box3, Matrix4, MeshStandardMaterial, Quaternion, ShaderLib, Vector3 } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { CHARACTERS, REPO } from "../tools/character/control_rig/glb.mjs";
import { antennaeOf, STALK_BONES } from "../components/snow360Antennae.js";
import { ARM_CHAINS } from "../components/snow360ArmChains.js";
import { cloneSnow360Character, fitSnow360Outfit, wearSnow360Outfit } from "../components/snow360Dressing.js";
import { EAR_BONES, earPieces, earsOf, withEars } from "../components/snow360Ears.js";
import { friendFile } from "../components/snow360FriendFiles.js";
import { onHeadShape } from "../components/snow360HeadShape.js";
import { NEEDS_PAWS } from "../components/snow360OpenMoves.js";
import { likesMove, WELCOME_MOMENTS } from "../components/snow360FriendMoments.js";
import { weld } from "../components/snow360ClothesFit.js";
import { reweight } from "../components/snow360LegField.js";
import { createSnow360Moves, movesInfo } from "../components/snow360Moves.js";
import { createSnow360RiderAnimator } from "../components/snow360RiderAnimator.js";
import { leastBend } from "../components/snow360SoftBend.js";
import { SNOW_MOVES, withSnowFold } from "../components/snow360SnowFold.js";
import { resolveWardrobe, wardrobeFitIds } from "../components/snow360WardrobeCatalog.js";

const onDisk = (url) => path.join(REPO, "public", url);

/** A model without its pictures, which Node cannot open. */
function loadShapes(url) {
  const file = fs.readFileSync(onDisk(url));
  const length = file.readUInt32LE(12), g = JSON.parse(file.subarray(20, 20 + length));
  for (const material of g.materials || []) for (const part of [material, material.pbrMetallicRoughness || {}, ...Object.values(material.extensions || {})]) {
    for (const key of Object.keys(part)) if (key.endsWith("Texture")) delete part[key];
  }
  delete g.textures; delete g.images;
  for (const list of ["extensionsUsed", "extensionsRequired"]) if (g[list]) g[list] = g[list].filter((name) => name !== "EXT_texture_webp");
  let json = Buffer.from(JSON.stringify(g));
  json = Buffer.concat([json, Buffer.alloc((4 - (json.length % 4)) % 4, 32)]);
  const whole = Buffer.concat([file.subarray(0, 20), json, file.subarray(20 + length)]);
  whole.writeUInt32LE(whole.length, 8); whole.writeUInt32LE(json.length, 12);
  return new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(whole.buffer.slice(whole.byteOffset, whole.byteOffset + whole.length), "");
}

const moves = await loadShapes("/models/snow360-moves.glb");
const { bind } = movesInfo(moves);

/** A friend without clothes, or with what `worn` says, ready to move. */
async function friendly(id, worn = null) {
  const base = await loadShapes(friendFile(id));
  const character = cloneSnow360Character(base, moves, id), outfit = worn ? { character: id, ...worn } : {}, resolved = resolveWardrobe(outfit, id);
  const names = worn && wardrobeFitIds(outfit, id), garments = [];
  for (const url of worn ? [...resolved.pieces, ...resolved.urls] : []) garments.push({ url, scene: (await loadShapes(url)).scene, item: names.get(url)?.split("__")[1] });
  const fit = worn ? JSON.parse(fs.readFileSync(onDisk("/models/snow360-clothes-fit.json"))) : {};
  const entry = fitSnow360Outfit(character, { characterId: id, outfit, resolved, garments, fit });
  wearSnow360Outfit(character, entry, await entry.final, []);
  const animator = createSnow360RiderAnimator(character, createSnow360Moves(base, moves));
  const at = (move, time) => { animator.reset(); animator.setPose(move, move, { fadeSeconds: 0 }); animator.update(time); character.updateMatrixWorld(true); };
  return { character, animator, at };
}

/** Heights of every `step`th point that follows one of `bones` by more than half, as it is posed now. */
function heights(character, bones, step) {
  const out = [], v = new Vector3();
  character.traverse((mesh) => {
    if (!mesh.isSkinnedMesh || mesh.userData.furShell) return;
    const { skinIndex, skinWeight, position } = mesh.geometry.attributes, wanted = new Set(mesh.skeleton.bones.flatMap((bone, i) => (bones.includes(bone.name) ? [i] : [])));
    for (let i = 0; i < position.count; i += step) {
      let part = 0;
      for (let c = 0; c < 4; c++) if (wanted.has(skinIndex.getComponent(i, c))) part += skinWeight.getComponent(i, c);
      if (part > 0.5) out.push(mesh.localToWorld(mesh.applyBoneTransform(i, v.fromBufferAttribute(position, i))).y);
    }
  });
  return out;
}

/** How deep a friend is in a box, in metres. */
function inside(character, { min, max }) {
  const v = new Vector3();
  let deep = 0;
  character.traverse((mesh) => {
    if (!mesh.isSkinnedMesh || mesh.userData.furShell) return;
    const { position } = mesh.geometry.attributes;
    for (let i = 0; i < position.count; i += 7) {
      mesh.localToWorld(mesh.applyBoneTransform(i, v.fromBufferAttribute(position, i)));
      deep = Math.max(deep, Math.min(v.x - min.x, max.x - v.x, v.y - min.y, max.y - v.y, v.z - min.z, max.z - v.z));
    }
  });
  return deep;
}

test("arms turn in one piece, they only bend where paws clap or hold on", () => {
  const turn = (name) => new Quaternion().setFromRotationMatrix(new Matrix4().fromArray(bind[name]));
  for (const { name: move, tracks } of moves.animations) for (const [shoulder, ...joints] of ARM_CHAINS) for (const [i, joint] of joints.entries()) {
    let far = 0;
    const rest = turn(i ? joints[i - 1] : shoulder).invert().multiply(turn(joint));
    for (const track of tracks.filter(({ name }) => name === `${joint}.quaternion`)) {
      for (let k = 0; k < track.values.length; k += 4) far = Math.max(far, new Quaternion().fromArray(track.values, k).normalize().angleTo(rest));
    }
    if (["Clap_Hands", "Sit_Clap"].includes(move)) assert.ok(far > 0.2, `${joint} bends in the clap: ${far}`);
    else if (!NEEDS_PAWS.has(move)) assert.ok(far < 0.003, `${joint} stays straight in ${move}: ${far}`);
  }
});

test("an arm keeps its share of a point, spread from the shoulder to the paw", () => {
  for (const [side, [shoulder, elbow, paw]] of ARM_CHAINS.entries()) {
    const k = side ? 1 : -1, along = (d) => reweight(k * (0.35 + 0.791 * d), 0.564 - 0.561 * d, [[shoulder, 1]], 0.1 + 0.246 * d);
    assert.deepEqual(along(0), [[shoulder, 1]]);
    assert.deepEqual(along(0.3), [[paw, 1]]);
    assert.ok(along(0.12).some(([bone]) => bone === elbow));
    for (let d = 0; d < 0.3; d += 0.01) assert.ok(Math.abs(along(d).reduce((sum, [, w]) => sum + w, 0) - 1) < 1e-9);
    assert.deepEqual(reweight(k * 0.4, 0.5, [["Bone_010", 0.6], [shoulder, 0.4]], 0.12).filter(([bone]) => [elbow, paw].includes(bone)), [], "where it grows out of the body all stays with the shoulder");
  }
});

test("the back of the neck goes with the back, and the seat with the hips", () => {
  const part = (list, bones) => list.reduce((sum, [bone, w]) => sum + (bones.includes(bone) ? w : 0), 0), head = ["Bone_015", "Bone_014"];
  assert.equal(part(reweight(0, 1.2, [["Bone_015", 1]], -0.3), head), 1);
  assert.equal(part(reweight(0, 0.75, [["Bone_015", 0.2], ["Bone_010", 0.8]], -0.25), head), 0, "a little of the head would lift a shelf out of the back");
  assert.ok(part(reweight(0, 0.75, [["Bone_015", 0.7], ["Bone_010", 0.3]], -0.25), head) > 0.4);
  assert.ok(Math.abs(part(reweight(0, 0.65, [["Bone_015", 0.2], ["Bone_010", 0.8]], 0.3), head) - 0.2) < 1e-6, "a hood and its zip stay together at the chin");
  const legs = ["Bone_001", "Bone_002", "Bone_003", "Bone_004", "Bone_005", "Bone_006", "Bone_007"];
  for (const x of [-0.08, 0, 0.08]) assert.ok(part(reweight(x, 0.3, [["Bone_001", 0.5], ["Bone_008", 0.5]], -0.25), legs.slice(1)) < 0.05, "no legs around the tail");
});

test("only the ears follow the ear bones", () => {
  assert.deepEqual(earsOf("alien-penguin"), []);
  for (const friend of CHARACTERS.filter((one) => one !== "penguin")) {
    const id = `alien-${friend}`, skull = [["Bone_015", 1]];
    for (const [i, { tip }] of earsOf(id).entries()) {
      assert.deepEqual(withEars(id, skull, tip.x, tip.y, tip.z), [[`${EAR_BONES[i]}_Tip`, 1]], `${friend}: the tip of an ear`);
    }
    for (const [x, y, z] of [[0, 1.38, 0.08], [0.1, 1.3, 0.2], [0.3, 1.0, 0.3], [0, 1.2, -0.25], [0.35, 0.9, 0]]) {
      assert.deepEqual(withEars(id, skull, x, y, z), skull, `${friend}: the head at ${[x, y, z]}`);
    }
    const mixed = withEars(id, [["Bone_015", 0.4], ["Bone_014", 0.2], ["ACATX_Antenna_R_Base", 0.4]], ...earsOf(id)[1].tip.toArray());
    assert.ok(Math.abs(mixed.reduce((sum, [, w]) => sum + w, 0) - 1) < 1e-9 && mixed.length <= 4);
    assert.ok(mixed.some(([bone, w]) => bone === "ACATX_Antenna_R_Base" && Math.abs(w - 0.4) < 1e-9), "an antenna keeps its share");
  }
});

/** The body: for each point its place at rest and its shares, as { bone: weight }; and its triangles. */
function bodyOf(character) {
  let mesh;
  character.traverse((object) => { if (object.isSkinnedMesh && !object.userData.furShell && object.skeleton.bones.some(({ name }) => name === "ACATX_Antenna_L_Base") && object.geometry.attributes.position.count > (mesh?.geometry.attributes.position.count || 0)) mesh = object; });
  const { position, skinIndex, skinWeight } = mesh.geometry.attributes, shares = [];
  for (let i = 0; i < position.count; i++) {
    const one = {};
    for (let c = 0; c < 4; c++) { const w = skinWeight.getComponent(i, c), { name } = mesh.skeleton.bones[skinIndex.getComponent(i, c)]; if (w) one[name] = (one[name] || 0) + w; }
    shares.push(one);
  }
  return { mesh, shares, index: mesh.geometry.index.array };
}
/** How much of a point follows the bones of an antenna: 0 = left, 1 = right. */
const stalkPart = (share, side) => STALK_BONES[side].reduce((sum, bone) => sum + (share[bone] || 0), 0);
/** The longest a line between two neighbours of `points` gets in a pose, against its length at rest. */
function longest({ mesh, index }, points, pose) {
  const spot = (i) => mesh.localToWorld(mesh.applyBoneTransform(i, new Vector3().fromBufferAttribute(mesh.geometry.attributes.position, i))), lines = [];
  for (let t = 0; t < index.length; t += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) if (points(index[t + a]) && points(index[t + b])) lines.push([index[t + a], index[t + b]]);
  const all = () => lines.map(([a, b]) => spot(a).distanceTo(spot(b)));
  const rest = all();
  pose();
  assert.ok(lines.length > 500);
  return all().reduce((most, one, i) => Math.max(most, one - rest[i]), 0);
}

test("ears that are pieces of their own fold without the head under them", async () => {
  for (const friend of ["tiger", "kangaroo", "koala"]) {
    const id = `alien-${friend}`, { character, at } = await friendly(id);
    at("Idle_Breathe", 0);
    const body = bodyOf(character), { mesh, shares, index } = body, { position } = mesh.geometry.attributes, [, ear] = earsOf(id);
    // back to the space of the ears
    const back = mesh.skeleton.boneInverses[mesh.skeleton.bones.findIndex(({ name }) => name === ear.bone)], places = new Float32Array(3 * position.count), v = new Vector3();
    for (let i = 0; i < position.count; i++) v.fromBufferAttribute(position, i).applyMatrix4(mesh.bindMatrix).applyMatrix4(back).add(ear.root).toArray(places, 3 * i);
    const whole = weld(places, index), own = earPieces(id, whole), count = own.reduce((sum, one) => sum + one, 0);
    assert.ok(count > 1500 && count < own.length / 2, `${friend}: ${count} of ${own.length}`);
    let moved = 0;
    shares.forEach((one, i) => { if (EAR_BONES.some((bone) => one[bone] || one[`${bone}_Tip`])) { moved++; assert.ok(own[whole.of[i]], `${friend}: a point of the head follows an ear`); } });
    assert.ok(moved > 1000);
    const far = longest(body, (i) => own[whole.of[i]] && EAR_BONES.some((bone) => (shares[i][bone] || 0) + (shares[i][`${bone}_Tip`] || 0) > 0.02), () => at("Roll_Over", 0.72));
    assert.ok(far < 0.18, `${friend}: nothing of an ear is left behind: ${far}`);
  }
  assert.equal(earPieces("alien-cat", { p: new Float32Array(9), tri: [0, 1, 2] }), null);
});

test("under a hat the antennae stay whole when they fold over, and swing less", async () => {
  for (const [friend, hat] of [["tiger", "crimson-ribbon-hair"], ["cat", "star-beanie"]]) {
    const { character, at } = await friendly(`alien-${friend}`, { hat }), { free } = character.userData.snow360Antennae;
    assert.ok(free.length === 2 && free.every((one) => one >= 0 && one < 0.9), `${friend}: ${hat} holds them: ${free}`);
    at("Idle_Breathe", 0);
    const body = bodyOf(character), ball = body.shares.map((one) => stalkPart(one, 0) > 0.99);
    assert.ok(ball.filter(Boolean).length > 200, `${friend}: they keep their weights`);
    for (const time of [0.66, 0.75, 0.86]) {
      at("Idle_Breathe", 0);
      const far = longest(body, (i) => ball[i], () => at("Roll_Over", time));
      assert.ok(far < 0.035, `${friend} at ${time}: ${far}`);
    }
    const bone = character.getObjectByName(STALK_BONES[0].at(-1)), turn = (time) => { at("Victory_Cheer", time); return bone.quaternion.toArray(); };
    const times = Array.from({ length: 12 }, (_, i) => 0.2 * i), held = times.map(turn);
    character.userData.snow360Antennae = null;
    const loose = times.map(turn), most = (list) => Math.max(...list.map((q) => new Quaternion().fromArray(q).angleTo(new Quaternion().fromArray(list[0]))));
    assert.ok(most(held) < 0.9 * most(loose), `${friend}: ${most(held)} against ${most(loose)}`);
  }
});

/** Follows each antenna from where it comes out to its ball, in slices of the drawn body: gives { l, r } = its length as it is posed now. */
function antennaLengths(character, id) {
  const { mesh, shares } = bodyOf(character), { position } = mesh.geometry.attributes, v = new Vector3();
  const back = mesh.skeleton.boneInverses[mesh.skeleton.bones.findIndex(({ name }) => name === "ACATX_Antenna_L_Base")];
  const sides = [0, 1].map((i) => {
    const slices = [], from = antennaeOf(id)[0].out + 0.03;
    shares.forEach((one, p) => {
      if (stalkPart(one, i) < 0.99) return;
      const k = Math.floor((v.fromBufferAttribute(position, p).applyMatrix4(mesh.bindMatrix).applyMatrix4(back).y - from) / 0.03);
      if (k >= 0) (slices[k] ||= []).push(p);
    });
    assert.ok(slices.length >= 5 && slices.every((slice) => slice.length > 3), `${id}: slices of antenna ${i}`);
    return slices;
  });
  const middle = (slice) => slice.reduce((sum, p) => sum.add(mesh.localToWorld(mesh.applyBoneTransform(p, v.fromBufferAttribute(position, p)))), new Vector3()).divideScalar(slice.length);
  return () => sides.map((slices) => { const line = slices.map(middle); return line.slice(1).reduce((sum, one, i) => sum + one.distanceTo(line[i]), 0); });
}

const softBones = [...EAR_BONES, ...EAR_BONES.map((bone) => `${bone}_Tip`), ...STALK_BONES.flat()];

for (const friend of CHARACTERS) {
  test(`${friend}: antennae keep their length, however they swing or bend`, async () => {
    const id = `alien-${friend}`, { character, animator } = await friendly(id), measure = antennaLengths(character, id);
    animator.reset(); character.updateMatrixWorld(true);
    const rest = measure();
    for (const [move, end] of [["Roll_Over", 1.5], ["Headstand", 1.6], ["Happy_Jump", 1.2]]) {
      animator.reset(); animator.setPose(move, move, { fadeSeconds: 0 });
      for (let i = 1; i <= end * 60; i++) {
        animator.update(1 / 60); animator.swing(1 / 60);
        if (i % 6) continue;
        character.updateMatrixWorld(true);
        measure().forEach((long, side) => assert.ok(Math.abs(long / rest[side] - 1) < 0.1, `${move} at ${(i / 60).toFixed(2)}: ${long} instead of ${rest[side]}`));
      }
    }
  });

  test(`${friend}: folded over, an antenna is a smooth tube with a round ball`, async () => {
    const id = `alien-${friend}`, { character, animator } = await friendly(id), { mesh, shares, index } = bodyOf(character), { position } = mesh.geometry.attributes;
    const settle = (move, above) => {
      character.userData.snow360Above = above;
      animator.reset(); animator.setPose(move, move, { fadeSeconds: 0 });
      for (let i = 0; i < 40; i++) { animator.update(1 / 60); animator.swing(1 / 60); }
      character.updateMatrixWorld(true);
      return shares.map((one, i) => (stalkPart(one, 1) > 0.02 ? mesh.localToWorld(mesh.applyBoneTransform(i, new Vector3().fromBufferAttribute(position, i))) : null));
    };
    const free = settle("Idle_Breathe", null), low = settle("Idle_Breathe", [new Box3(new Vector3(-3, 0.9, -3), new Vector3(3, 4, 3))]);
    const { size } = antennaeOf(id)[1], top = STALK_BONES[1].at(-1), whole = shares.flatMap((one, i) => (one[top] > 0.999 ? [i] : []));
    const middle = (all) => whole.reduce((sum, i) => sum.add(all[i]), new Vector3()).divideScalar(whole.length), a = middle(free), b = middle(low);
    assert.ok(whole.length > 100 && a.distanceTo(b) > 0.1, "it is folded");
    for (const i of whole) assert.ok(Math.abs(free[i].distanceTo(a) - low[i].distanceTo(b)) < 0.002, "its ball stays round");
    assert.ok(Math.max(...whole.map((i) => free[i].distanceTo(a))) > 0.85 * size);
    // Neighbours turn together: no crumpled skin, no edges in it.
    const facing = (all, t) => new Vector3().subVectors(all[index[t + 1]], all[index[t]]).cross(new Vector3().subVectors(all[index[t + 2]], all[index[t]]));
    const edges = new Map(), spot = (i) => free[i].toArray().map((c) => Math.round(c * 1e4)).join();
    let sharp = 0, count = 0;
    for (let t = 0; t < index.length; t += 3) {
      const own = [index[t], index[t + 1], index[t + 2]];
      if (!own.every((i) => free[i] && stalkPart(shares[i], 1) > 0.5)) continue;
      for (const [i, j] of [[0, 1], [1, 2], [2, 0]]) {
        const key = [spot(own[i]), spot(own[j])].sort().join("|"), other = edges.get(key);
        if (other === undefined) { edges.set(key, t); continue; }
        count++;
        if (facing(low, t).angleTo(facing(low, other)) - facing(free, t).angleTo(facing(free, other)) > 1.3) sharp++;
      }
    }
    const most = friend === "lamb" ? 0.011 : 0.009; // the lower part of its stalks folds unseen in the wool
    assert.ok(count > 500 && sharp / count < most, `${sharp} of ${count} edges are creased`);
    character.userData.snow360Above = null;
  });

  test(`${friend}: ears and antennae fold back under something low, and only there`, async () => {
    const id = `alien-${friend}`, { character, animator } = await friendly(id), bones = softBones.map((name) => character.getObjectByName(name)).filter(Boolean);
    const under = onHeadShape(id, [0, 1.376, 0.08])[1] + 0.17, beam = new Box3(new Vector3(-1, under, 0.6), new Vector3(1, under + 0.16, 1.2));
    /** Walks forwards for 2 metres; gives the turns of all soft bones, frame by frame. */
    const walk = (above) => {
      const frames = [];
      character.userData.snow360Above = above;
      animator.reset(); animator.setPose("Idle_Breathe", "Idle_Breathe", { fadeSeconds: 0 });
      for (let i = 0; i <= 120; i++) {
        character.position.z = i / 60; character.updateMatrixWorld(true);
        animator.update(1 / 60); animator.swing(1 / 60); character.updateMatrixWorld(true);
        frames.push(bones.map((bone) => bone.quaternion.clone()));
        if (above && i >= 24 && i <= 84 && i % 6 === 0) assert.ok(inside(character, beam) < 0.025, `in the beam at ${i}: ${inside(character, beam)}`);
      }
      return frames;
    };
    const free = walk(null), low = walk([beam]), apart = low.map((turns, i) => Math.max(...turns.map((turn, k) => turn.angleTo(free[i][k]))));
    assert.ok(Math.max(...apart.slice(0, 18)) < 1e-3, "nothing bends before it is there");
    assert.ok(Math.max(...apart) > 0.5, `they fold over: ${Math.max(...apart)}`);
    assert.ok(apart.at(-1) < 1e-3, `they stand up again: ${apart.at(-1)}`);
    low.slice(1).forEach((turns, i) => turns.forEach((turn, k) => assert.ok(turn.angleTo(low[i][k]) < 0.4, `${bones[k].name} flicks at ${i}`)));
    character.userData.snow360Above = null; character.position.z = 0;
  });
}

test("nothing bends before it touches the snow", async () => {
  const { character, at } = await friendly("alien-kangaroo"), bones = softBones.map((name) => character.getObjectByName(name));
  const look = () => bones.map((bone) => bone.quaternion.clone());
  at("Idle_Breathe", 0);
  const ears = look().slice(0, 4);
  for (const [move, time] of [["Roll_Over", 0.2], ["Roll_Over", 0.35], ["Headstand", 0.4]]) {
    at(move, time);
    look().slice(0, 4).forEach((turn, i) => assert.ok(turn.angleTo(ears[i]) < 1e-3, `${bones[i].name} in ${move} at ${time}`));
  }
  at("Headstand", 1.6);
  assert.ok(look()[0].angleTo(ears[0]) > 0.5);
});

test("in a headstand the balls of the antennae lie free in front of the head", async () => {
  for (const name of CHARACTERS) {
    const id = `alien-${name}`, { character, at } = await friendly(id), v = new Vector3(), middle = new Vector3(), ball = new Vector3(), near = new Vector3(), turn = new Quaternion();
    let skin = null;
    character.traverse((mesh) => { if (mesh.isSkinnedMesh && !mesh.userData.furShell && mesh.geometry.attributes.position.count > (skin?.geometry.attributes.position.count || 0)) skin = mesh; });
    const { position, skinIndex, skinWeight } = skin.geometry.attributes, head = [];
    for (let i = 0; i < position.count; i += 5) {
      let part = 0;
      for (let c = 0; c < 4; c++) if (/^Bone_01[45]$/.test(skin.skeleton.bones[skinIndex.getComponent(i, c)].name)) part += skinWeight.getComponent(i, c);
      if (part > 0.98) head.push(i);
    }
    for (const time of [1.4, 1.9, 2.4, 2.9, 3.4]) {
      at("Headstand", time);
      const points = head.map((i) => skin.localToWorld(skin.applyBoneTransform(i, new Vector3().fromBufferAttribute(position, i))));
      middle.set(0, 0, 0);
      for (const p of points) middle.addScaledVector(p, 1 / points.length);
      antennaeOf(id).forEach(({ way, ball: far, from, step, size }, side) => {
        const last = character.getObjectByName(STALK_BONES[side].at(-1));
        ball.copy(way).multiplyScalar(far - from - step * STALK_BONES[side].length).applyQuaternion(last.getWorldQuaternion(turn)).add(last.getWorldPosition(v));
        let gap = Infinity;
        for (const p of points) { const d = p.distanceTo(ball); if (d < gap) { gap = d; near.copy(p); } }
        assert.ok(ball.distanceTo(middle) > near.distanceTo(middle) && gap > size, `${name} at ${time}, side ${side}: ${(100 * (gap - size)).toFixed(1)} cm of room`);
      });
    }
  }
});

test("the smallest bend that is free", () => {
  const over = (least) => (share) => share >= least;
  assert.equal(leastBend(over(0)), 0);
  assert.ok(Math.abs(leastBend(over(0.4)) - 0.4) < 0.01);
  assert.equal(leastBend(() => false), 1, "no room at all: as far as it goes");
  assert.ok(Math.abs(leastBend(over(0), 0.8, 0.1) - 0.7) < 1e-9, "comes back slowly");
  assert.ok(Math.abs(leastBend(over(0.75), 0.8, 0.1) - 0.75) < 0.01, "but not into anything");
  assert.ok(Math.abs(leastBend(over(0.9), 0.8, 0.1) - 0.9) < 0.01, "and goes on when it has to");
});

for (const friend of CHARACTERS) {
  test(`${friend}: stands on its head with ears and antennae on the snow, and gets up as before`, async () => {
    const { character, animator, at } = await friendly(`alien-${friend}`);
    for (const time of [1.4, 2.1, 2.8]) {
      at("Headstand", time);
      const soft = heights(character, softBones, 7), head = heights(character, ["Bone_015", "Bone_014"], 11);
      assert.ok(soft.length > 50);
      assert.ok(Math.min(...soft) > -0.16, `ears and antennae at ${time}: ${Math.min(...soft)}`);
      assert.ok(Math.max(...soft) < (friend === "lamb" ? 0.53 : 0.5), `they are folded down at ${time}: ${Math.max(...soft)}`);
      assert.ok(Math.min(...head) > -0.1 && Math.min(...head) < 0, `the head sinks in a little at ${time}: ${Math.min(...head)}`);
    }
    for (const [move, time] of [...[0.6, 0.85, 1.1, 1.35, 2.9, 3.2].map((time) => ["Roll_Over", time]), ...[0.15, 0.25, 0.35, 0.45, 0.55, 0.65, 0.75, 0.85].flatMap((time) => [["Roll_Forward", time], ["Roll_Backward", time]])]) {
      at(move, time);
      const body = Math.min(...heights(character, ["Bone_015", "Bone_014", "Bone_010", "Bone_008", "Bone_001", "Bone_002", "Bone_003", "Bone_004", "Bone_005", "Bone_006", "Bone_007"], 11));
      assert.ok(body > -0.12 && body < 0.06, `${move}: rolls on the snow at ${time}: ${body}`);
    }
    const bones = ["Bone_000", ...softBones].map((name) => character.getObjectByName(name)).filter(Boolean);
    const look = () => bones.map((bone) => [...bone.position, ...bone.quaternion].map((v) => +v.toFixed(5)));
    at("Idle_Breathe", 0.5);
    const before = look();
    animator.setPose("Headstand", "Headstand", { fadeSeconds: 0.2 });
    for (let i = 0; i < 100; i++) { animator.update(1 / 60); animator.swing(1 / 60); }
    at("Idle_Breathe", 0.5);
    assert.deepEqual(look(), before, "nothing of the headstand is left");
  });
}

test("the arms are whole again as soon as they come down from a clap", async () => {
  const { character, animator, at } = await friendly("alien-cat");
  let mesh;
  character.traverse((object) => { if (object.isSkinnedMesh) mesh ??= object; });
  mesh.geometry.userData.snow360Clap = { always: 30, clapping: 12 };
  const drawn = () => { mesh.onBeforeRender(); return mesh.geometry.drawRange.count; };
  for (const [move, time, count] of [["Idle_Breathe", 1, 30], ["Clap_Hands", 0.1, 30], ["Clap_Hands", 1, 12], ["Clap_Hands", 3.3, 12], ["Clap_Hands", 3.8, 30], ["Big_Hug", 1, 30]]) {
    at(move, time);
    assert.equal(drawn(), count, `${move} at ${time}`);
  }
  at("Clap_Hands", 1);
  animator.setPose("Idle_Breathe", "Idle_Breathe", { fadeSeconds: 0.2 });
  for (let i = 0; i < 20; i++) animator.update(1 / 60);
  assert.equal(drawn(), 30, "another move took over");
});

test("on a hill a roll follows the snow down and up again", async () => {
  const { character, at } = await friendly("alien-cat");
  const root = character.getObjectByName("Bone_000"), v = new Vector3();
  const hill = (x, z) => 0.1 * z, place = (move, time) => { at(move, time); return root.getWorldPosition(v).toArray(); };
  for (const time of [0.3, 1.2, 1.9, 3.1]) {
    delete character.userData.snow360Ground;
    const level = place("Roll_Over", time);
    character.userData.snow360Ground = hill;
    const [x, y, z] = place("Roll_Over", time);
    assert.ok(Math.abs(y - level[1] - (hill(x, z) - hill(0, 0))) < 1e-6 && Math.abs(z - level[2]) < 1e-6, `at ${time}`);
  }
  assert.ok(place("Roll_Over", 1.9)[2] > 0.8, "it gets somewhere");
});

test("every material learns the snow once, and keeps what it could before", () => {
  const plain = new MeshStandardMaterial(), key = plain.customProgramCacheKey();
  assert.equal(withSnowFold(withSnowFold(plain)), plain);
  assert.notEqual(plain.customProgramCacheKey(), key);
  let own = 0;
  const special = new MeshStandardMaterial();
  special.onBeforeCompile = (shader) => { own++; shader.fragmentShader += "// own"; };
  special.customProgramCacheKey = () => "own";
  withSnowFold(special);
  const shader = { uniforms: {}, vertexShader: ShaderLib.standard.vertexShader, fragmentShader: "" };
  special.onBeforeCompile(shader);
  assert.equal(own, 1);
  assert.ok(shader.fragmentShader.endsWith("// own") && special.customProgramCacheKey().startsWith("own|"));
  assert.equal(shader.vertexShader.split("float snowHigh").length, 2);
  assert.ok(shader.uniforms.uSnowSpot && shader.uniforms.uSnowSize && shader.uniforms.uSnowSlope);
});

test("the game and the move builder know the same snow moves", () => {
  const table = fs.readFileSync(path.join(REPO, "tools/character/control_rig/moves.py"), "utf8");
  const listed = /^ON_SNOW = \{(.*?)\}/m.exec(table)[1].split(",").map((name) => name.trim().slice(1, -1)).sort();
  assert.deepEqual([...SNOW_MOVES.keys()].sort(), listed);
  const names = new Set(moves.animations.map(({ name }) => name));
  for (const move of [...SNOW_MOVES.keys(), ...WELCOME_MOMENTS.little]) assert.ok(names.has(move), move);
});

test("very wide sleeves clap with their paws a little apart, so they do not cross", () => {
  const fit = JSON.parse(fs.readFileSync(onDisk("/models/snow360-clothes-fit.json")));
  for (const jacket of ["top__rainbow-jacket", "top__panda-jacket"]) assert.ok(fit[jacket].m?.Clap_Hands >= 0.2, `${jacket}: put "Clap_Hands": 0.3 into its "m" in clothes_fit.json, then run publish.mjs`);
});

test("friends keep off their head in a hard helmet, and do not clap with a full paw", () => {
  assert.ok(likesMove("Headstand", {}) && likesMove("Roll_Over", { hat: "star-beanie" }) && likesMove("Clap_Hands", { hat: "space-helmet" }));
  assert.ok(!likesMove("Headstand", { hat: "space-helmet" }) && !likesMove("Roll_Over", { held: "held-plush" }) && !likesMove("Clap_Hands", { held: "held-plush" }));
  assert.ok(likesMove("Wave_Hello", { held: "held-plush", hat: "space-helmet" }));
});
