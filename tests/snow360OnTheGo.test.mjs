// Waving and clapping while walking or running: the arms do it, the legs go on.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Bone, Group, Quaternion, Vector3 } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { ARM_CHAINS } from "../components/snow360ArmChains.js";
import { createExplorer, SPEED } from "../components/snow360Explorer.js";
import { MEADOW, homesFor } from "../components/snow360Meadow.js";
import { ON_THE_GO } from "../components/snow360OpenMoves.js";
import { applyPoseLayers, setArmEase, undoPoseLayers } from "../components/snow360PoseLayers.js";
import { createSnow360RiderAnimator } from "../components/snow360RiderAnimator.js";

const file = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "../public/models/snow360-moves.glb"));
const { animations } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(file.buffer.slice(file.byteOffset, file.byteOffset + file.length), "");
const { parent: PARENTS } = JSON.parse(fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "../art/character/control_rig/aliens_motion.json")));
const lengths = Object.fromEntries(animations.map(({ name, duration }) => [name, duration])), { hypot } = Math;

function visit(x, z, heading = 0) {
  const friend = createExplorer({ ...MEADOW, homes: homesFor("alien-cat"), start: { x, z, heading } }, lengths); for (const f of friend.others.friends) f.greeted = true;
  const go = (seconds, input = {}, see) => { for (let k = 0; k < Math.round(seconds * 60); k++) { friend.step(1 / 60, typeof input === "function" ? input(friend) : input); if (see?.(friend)) return true; } return false; };
  return { friend, go };
}
const PACES = { "walking": [{ z: 1 }, SPEED.walk, "Trot"], "running": [{ z: 1, run: true }, SPEED.run, "Scamper"] };

test("walking or running it waves and claps, and goes on just as fast", () => {
  for (const name of Object.keys(ON_THE_GO)) for (const [how, [input, pace, legs]] of Object.entries(PACES)) {
    const { friend, go } = visit(-18.7, -4), what = `${name}, ${how}`; go(1, input); const from = friend.move.id; friend.step(1 / 60, { ...input, trick: name });
    let slowest = 9, most = 0, time = 0; const ids = new Set();
    go(lengths[name] * 0.7, input, (f) => { slowest = Math.min(slowest, f.speed); assert.equal(f.move.name, legs, what); assert.equal(f.move.id, from, `${what}: the walk is not started anew`); most = Math.max(most, f.arms.at(-1)?.weight ?? 0); assert.equal(f.shows?.trick, name, what); ids.add(f.shows.id); });
    assert.ok(slowest > 0.97 * pace, `${what}: ${slowest.toFixed(2)} m a second`); assert.ok(most > 0.99, what); assert.equal(ids.size, 1);
    let last = 1; go(lengths[name] * 0.6, input, (f) => { const w = f.arms.at(-1)?.weight ?? 0; assert.ok(Math.abs(w - last) < 0.12, `${what}: gently`); last = w; time++; }); assert.equal(friend.arms.length, 0, `${what}: comes to its end`); assert.equal(friend.shows, null);
  }
});

test("walking backwards and in a hop it claps on", () => {
  const back = visit(1.3, -9), input = { z: -1, back: true }; back.go(1, input); back.friend.step(1 / 60, { ...input, trick: "Clap_Hands" }); back.go(1, input); assert.equal(back.friend.move.name, "Walk_Back"); assert.equal(back.friend.arms.at(-1).weight, 1);
  const { friend, go } = visit(-18.7, -4); go(1, { z: 1 }); friend.step(1 / 60, { z: 1, trick: "Clap_Hands" }); go(0.8, { z: 1 }); friend.step(1 / 60, { z: 1, jump: true }); assert.ok(go(1, { z: 1 }, ({ mode }) => mode === "air")); assert.ok(friend.arms.some(({ over }) => !over));
});

test("begun standing it goes on with it when it walks off, as the same wave", () => {
  for (const name of Object.keys(ON_THE_GO)) {
    const { friend, go } = visit(-18.7, -4); go(0.3); friend.step(1 / 60, { trick: name }); go(1.2); assert.equal(friend.mode, "trick"); assert.equal(friend.move.name, name); const { id, share } = friend.shows;
    go(0.3, { z: 1 }); assert.equal(friend.mode, "ground", name); assert.equal(friend.shows.trick, name); assert.equal(friend.shows.id, id); assert.ok(Math.abs(friend.shows.share - share - 0.3 / lengths[name]) < 0.02, `${name}: where it was`); assert.ok(friend.arms.at(-1).weight > 0.99);
  }
});

test("rolling and ducking end the wave, and one follows the other", () => {
  const walking = (more) => { const all = visit(-18.7, -4); all.go(1, { z: 1 }); all.friend.step(1 / 60, { z: 1, trick: "Wave_Hello" }); all.go(0.6, { z: 1 }); assert.equal(all.friend.arms.length, 1); all.go(0.05, { z: 1, ...more }); all.go(0.4, { z: 1, ...more, trick: null, press: false }); return all.friend; };
  assert.equal(walking({ crouch: true }).arms.length, 0); assert.equal(walking({ trick: "Roll_Over" }).arms.length, 0); assert.equal(walking({}).arms.length, 1);
  const next = walking({ trick: "Clap_Hands" }); assert.equal(next.shows.trick, "Clap_Hands"); assert.ok(next.arms.at(-1).weight > 0.9);
});

test("a friend it passes waves or claps back", () => {
  for (const name of Object.keys(ON_THE_GO)) {
    const start = visit(0, -9).friend.others.friends.find((f) => f.mode === "idle" && !f.sits), { friend, go } = visit(start.x + 1.2, start.z - 2.6), mate = friend.others.friends.find((f) => hypot(f.x - start.x, f.z - start.z) < 0.01);
    go(0.4, { z: 1 }); friend.step(1 / 60, { z: 1, trick: name }); let looked = 0; assert.ok(go(3.4, { z: 1 }, (f) => { looked = Math.max(looked, Math.abs(f.looks)); return mate.showing === name; }), `${name}: ${mate.mode}`); go(0.5, { z: 1 }, (f) => { looked = Math.max(looked, Math.abs(f.looks)); }); assert.ok(looked > 0.2 && looked < 0.63, `${name}: it looks there (${looked.toFixed(2)})`);
  }
});

/** The bones of the moves on an otherwise empty friend; `joined` = each on the one it belongs to. */
function skeleton(joined) {
  const character = new Group(), names = new Set(animations.flatMap(({ tracks }) => tracks.map(({ name }) => name.split(".")[0]))), bones = {};
  for (const name of names) { const bone = new Bone(); bone.name = name; bones[name] = bone; character.add(bone); }
  if (joined) for (const [name, up] of Object.entries(PARENTS)) if (bones[name] && bones[up]) bones[up].add(bones[name]);
  return { character, bones };
}
/** How the bones stand at a time of a move. */
function posed(name, time) { const { character, bones } = skeleton(), animator = createSnow360RiderAnimator(character, animations); animator.setPose(name, "x"); animator.update(time); return { bones, animator }; }

test("the legs come from the walk and the arms from the wave", () => {
  const arms = new Set(ARM_CHAINS.flat()), near = (a, b, what) => { const angle = a.quaternion.clone().normalize().angleTo(b.quaternion.clone().normalize()); assert.ok(angle < 0.004, `${what}: turned ${angle.toFixed(3)}`); assert.ok(a.position.distanceTo(b.position) < 0.002, `${what}: moved`); };
  for (const [name, sides] of Object.entries(ON_THE_GO)) for (const legs of ["Trot", "Scamper", "Walk_Back"]) {
    const own = new Set(sides.flatMap((side) => ARM_CHAINS[side])), { character, bones } = skeleton(), animator = createSnow360RiderAnimator(character, animations); animator.setPose(legs, "x");
    animator.setArms([{ name, share: 0.4, weight: 1 }]); animator.update(0.2); const walk = posed(legs, 0.2).bones, wave = posed(name, 0.4 * lengths[name]).bones;
    for (const bone of Object.keys(bones)) if (own.has(bone)) near(bones[bone], wave[bone], `${name} on ${legs}, ${bone}`); else if (arms.has(bone) || !["Bone_010", "Bone_015"].includes(bone)) near(bones[bone], walk[bone], `${name} on ${legs}, ${bone}`);
    animator.setArms([]); animator.update(0.1); const later = posed(legs, 0.3).bones; for (const bone of Object.keys(bones)) near(bones[bone], later[bone], `after ${name} on ${legs}, ${bone}`);
  }
});

test("on the way the wave is a bigger one, out to the side, and swells up when it began standing", () => {
  const at = (list) => { const { character, bones } = skeleton(true), animator = createSnow360RiderAnimator(character, animations); animator.setPose("Trot", "x"); animator.setArms(list); animator.update(0.2); character.updateMatrixWorld(true); const of = (name) => bones[name].getWorldPosition(new Vector3()); return { paw: of("Bone_016").sub(of("Bone_018")), other: of("Bone_011").sub(of("Bone_013")), feet: of("Bone_004") }; };
  const wave = (time, wide) => at([{ name: "Wave_Hello", share: time / lengths.Wave_Hello, weight: 1, wide }]), small = wave(1.29, 0), high = wave(1.29, 1), low = wave(1.54, 1), none = at([]);
  assert.ok(high.paw.y > small.paw.y + 0.02 && low.paw.x > small.paw.x + 0.05, "higher, and farther out"); assert.ok(high.paw.y - low.paw.y > 0.05, `a long stroke (${(high.paw.y - low.paw.y).toFixed(3)})`); assert.ok(high.feet.distanceTo(none.feet) < 1e-4, "the feet stay");
  const walks = visit(-18.7, -4); walks.go(0.8, { z: 1 }); walks.friend.step(1 / 60, { z: 1, trick: "Wave_Hello" }); assert.equal(walks.friend.arms[0].wide, 1);
  const stood = visit(-18.7, -4); stood.go(0.3); stood.friend.step(1 / 60, { trick: "Wave_Hello" }); stood.go(1); stood.go(0.05, { z: 1 }); assert.ok(stood.friend.arms[0].wide < 0.25); stood.go(0.6, { z: 1 }); assert.equal(stood.friend.arms[0].wide, 1);
});

test("clothes ease only the arm that waves as they do in a wave", () => {
  const character = new Group(), make = (name, x) => { const bone = new Bone(); bone.name = name; bone.position.x = x; character.add(bone); return bone; }, one = make("Bone_013", 0.3), two = make("Bone_018", -0.3), turned = new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), 1);
  const rest = (name, holds, x) => ({ name, holds, q: new Quaternion(), p: new Vector3(x, 0, 0), out: null, forward: null }); one.quaternion.copy(turned); two.quaternion.copy(turned);
  setArmEase(character, { both: { Wave_Hello: 0.5 }, holding: {}, idle: [rest("Bone_013", true, 0.3), rest("Bone_018", false, -0.3)] });
  applyPoseLayers(character, [["Trot", 1]], [["Wave_Hello", 1, 1]]); assert.ok(one.quaternion.angleTo(turned) < 1e-6); assert.ok(Math.abs(two.quaternion.angleTo(turned) - 0.5) < 1e-6);
  undoPoseLayers(character); assert.ok(two.quaternion.angleTo(turned) < 1e-6);
  applyPoseLayers(character, [["Trot", 1]], [["Wave_Hello", 0.5, 1]]); assert.ok(Math.abs(two.quaternion.angleTo(turned) - 0.25) < 1e-6); setArmEase(character, null);
});
