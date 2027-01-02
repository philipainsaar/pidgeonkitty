// Walk, jump, crouch, crawl, climb and the ledge: feet that stay where they are put, and nobody in the ground or the wall.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { Vector3 } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { CHARACTERS, REPO } from "../tools/character/control_rig/glb.mjs";
import { takesHold } from "../components/snow360MeadowSounds.js";
import { ARM_CHAINS } from "../components/snow360ArmChains.js";
import { cloneSnow360Character, fitSnow360Outfit, wearSnow360Outfit } from "../components/snow360Dressing.js";
import { friendFile } from "../components/snow360FriendFiles.js";
import { createSnow360Moves } from "../components/snow360Moves.js";
import { CARRY, HEAD_TOP, LEDGE, LEDGE_FORWARD, NEEDS_PAWS, PAIRS, PLAY_ONCE, PUSH, PUSH_HEAVY, PUSH_ROUND, RING, SAME_ARMS, SITS, TRAVEL, WALL, WATER, carriedPlace, ringTilt } from "../components/snow360OpenMoves.js";
import { MEADOW } from "../components/snow360Meadow.js";
import { createSnow360RiderAnimator } from "../components/snow360RiderAnimator.js";

/** A model without its pictures, which Node cannot open. */
function loadShapes(url) {
  const file = fs.readFileSync(path.join(REPO, "public", url));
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
const clip = (name) => moves.animations.find((move) => move.name === name);

const PART = (bone) => (/Bone_01[45]/.test(bone) ? "head" : /Bone_011/.test(bone) ? "pawL" : /Bone_016/.test(bone) ? "pawR"
  : /Bone_002/.test(bone) ? "footL" : /Bone_005/.test(bone) ? "footR" : /Ear|Antenna/.test(bone) ? "soft" : /Tail/.test(bone) ? "tail" : "body");

/** A friend, and `look(move, part of it, (part, point) => ...)` for every seventh point of its skin. */
async function friendly(id) {
  const base = await loadShapes(friendFile(id));
  const character = cloneSnow360Character(base, moves, id);
  const entry = fitSnow360Outfit(character, { characterId: id, outfit: {}, resolved: { pieces: [], urls: [], helds: [], morphs: {} }, garments: [], fit: {} });
  wearSnow360Outfit(character, entry, await entry.final, []);
  const animator = createSnow360RiderAnimator(character, createSnow360Moves(base, moves));
  let skin = null;
  character.traverse((mesh) => {
    if (mesh.isSkinnedMesh && !mesh.userData.furShell && mesh.geometry.attributes.position.count > (skin?.geometry.attributes.position.count || 0)) skin = mesh;
  });
  const { position, skinIndex, skinWeight } = skin.geometry.attributes, points = [], v = new Vector3();
  for (let i = 0; i < position.count; i += 7) {
    let most = 0, bone = "";
    for (let c = 0; c < 4; c++) if (skinWeight.getComponent(i, c) > most) { most = skinWeight.getComponent(i, c); bone = skin.skeleton.bones[skinIndex.getComponent(i, c)].name; }
    points.push([i, PART(bone)]);
  }
  const look = (move, share, see) => {
    animator.reset(); animator.setPose(move, move, { fadeSeconds: 0, oneShot: PLAY_ONCE.has(move) });
    animator.update(clip(move).duration * share); character.updateMatrixWorld(true);
    for (const [i, part] of points) see(part, skin.localToWorld(skin.applyBoneTransform(i, v.fromBufferAttribute(position, i))));
  };
  return { character, animator, look };
}
const friends = await Promise.all(CHARACTERS.map(async (name) => [name, await friendly(`alien-${name}`)]));
const SHARES = Array.from({ length: 12 }, (_, k) => (k + 0.5) / 12);

test("all moves for getting about are there", () => {
  for (const name of [...Object.keys(TRAVEL), ...PLAY_ONCE, ...NEEDS_PAWS, "Run", "Crouch_Idle", "Jump_Air", "Sit_Idle", "Glide", ...Object.keys(WATER)]) assert.ok(clip(name), name);
});

test("a planted foot goes back as fast as the friend goes on", () => {
  const { character, animator } = friends[0][1], feet = ["Bone_002", "Bone_005"].map((name) => character.getObjectByName(name)), at = new Vector3();
  for (const move of ["Walk", "Crouch_Walk", "Carry_Walk", "Carry_Low", "Push", "Push_Low", "Push_Heavy"]) {
    const { duration } = clip(move), N = 60, rows = [];
    animator.reset(); animator.setPose(move, move, { fadeSeconds: 0 });
    for (let k = 0; k <= N; k++) { animator.update(k ? duration / N : 0); character.updateMatrixWorld(true); rows.push(feet.map((foot) => foot.getWorldPosition(at).toArray())); }
    // Of both feet, the one that is down goes backwards: that is the speed of the ground.
    const speeds = rows.slice(1).map((row, k) => Math.max(...row.map((p, foot) => (rows[k][foot][2] - p[2]) * N / duration))).sort((a, b) => a - b);
    const usual = speeds[N / 2];
    assert.ok(Math.abs(usual - TRAVEL[move]) < 0.06, `${move}: ${usual.toFixed(2)} m/s, written down ${TRAVEL[move]}`);
  }
  { // Backwards the foot that is down goes forwards.
    const { duration } = clip("Walk_Back"), N = 480, rows = []; animator.reset(); animator.setPose("Walk_Back", "Walk_Back", { fadeSeconds: 0 });
    for (let k = 0; k <= N; k++) { animator.update(k ? duration / N : 0); character.updateMatrixWorld(true); rows.push(feet.map((foot) => foot.getWorldPosition(at).toArray())); }
    const speeds = rows.slice(1).map((row, k) => Math.max(...row.map((p, foot) => (p[2] - rows[k][foot][2]) * N / duration))).sort((a, b) => a - b);
    assert.ok(Math.abs(speeds[N / 2] - TRAVEL.Walk_Back) < 0.06, `Walk_Back: ${speeds[N / 2].toFixed(2)} m/s, written down ${TRAVEL.Walk_Back}`);
    for (const [name, { look }] of friends) for (const share of SHARES) { let lowest = 1; look("Walk_Back", share, (part, { y }) => { lowest = Math.min(lowest, y); }); assert.ok(lowest > -0.035 && lowest < 0.03, `${name}, Walk_Back at ${share.toFixed(2)}: lowest point ${(100 * lowest).toFixed(1)} cm`); }
  }
  // Trotting and running both feet are in the air for a part of the time: only what is down counts. At the start of the move the left one lands, half way through the right one.
  for (const [move, down] of [["Trot", 4 / 14], ["Scamper", 2 / 12], ["Carry_Run", 2 / 12], ["Push_Trot", 5 / 15], ["Push_Run", 2 / 12]]) for (const foot of [0, 1]) {
    const { duration } = clip(move), z = [0.04, down - 0.04].map((share) => { animator.reset(); animator.setPose(move, move, { fadeSeconds: 0 }); animator.update((share + 0.5 * foot) * duration); character.updateMatrixWorld(true); return feet[foot].getWorldPosition(at).z; });
    const speed = (z[0] - z[1]) / ((down - 0.08) * duration); assert.ok(Math.abs(speed - TRAVEL[move]) < 0.05 * TRAVEL[move] + 0.03, `${move}: ${speed.toFixed(2)} m/s, written down ${TRAVEL[move]}`);
  }
});

test("on the ground nothing sinks in, and low moves are as low as they say", () => {
  for (const [name, { look }] of friends) {
    for (const move of Object.keys(HEAD_TOP)) {
      let top = 0;
      for (const share of SHARES) {
        let lowest = 1;
        look(move, share, (part, { y }) => { lowest = Math.min(lowest, y); if (part === "head") top = Math.max(top, y); });
        assert.ok(lowest > -0.035 && lowest < 0.03, `${name}, ${move} at ${share.toFixed(2)}: lowest point ${(100 * lowest).toFixed(1)} cm`);
      }
      assert.ok(top <= HEAD_TOP[move] + 0.01, `${name}, ${move}: head up to ${top.toFixed(2)}`);
    }
  }
});

test("running, one foot lands before the other leaves again, and in between both are off the snow", () => {
  for (const [name, { look }] of friends) {
    const lows = Array.from({ length: 24 }, (_, k) => { let low = 1; look("Scamper", k / 24, (part, { y }) => { low = Math.min(low, y); }); return low; });
    assert.ok(Math.min(...lows) > -0.035, `${name}: ${(100 * Math.min(...lows)).toFixed(1)} cm`);
    const flying = lows.filter((low) => low > 0.02).length, landed = lows.filter((low) => low < 0.014).length;
    assert.ok(flying >= 4 && landed >= 6, `${name}: in the air ${flying} of 24, on the snow ${landed}`);
    for (let k = 0; k < 24; k++) { let low = 1; look("Trot", k / 24, (part, { y }) => { low = Math.min(low, y); }); assert.ok(low > -0.035 && low < 0.06, `${name}, Trot at ${k}/24: ${(100 * low).toFixed(1)} cm`); }
  }
});

test("sitting, bending down, carrying and pushing nothing sinks in", () => {
  for (const [name, { look }] of friends) for (const move of ["Sit_Down", "Sit_Idle", "Stand_Up", "Pick_Up", "Carry_Idle", "Carry_Walk", "Carry_Low", "Carry_Jump_Land", "Put_Down", "Push", "Push_Low", "Push_Heavy"]) {
    for (const share of [...SHARES, 1]) {
      let lowest = 1;
      look(move, share, (part, { y }) => { lowest = Math.min(lowest, y); });
      assert.ok(lowest > -0.035 && lowest < 0.04, `${name}, ${move} at ${share.toFixed(2)}: lowest point ${(100 * lowest).toFixed(1)} cm`);
    }
  }
});

test("one after the other the moves go on without a jump", () => {
  const { character, look } = friends[0][1], at = new Vector3(), bones = ["Bone_000", "Bone_010", "Bone_015", "Bone_011", "Bone_016", "Bone_002", "Bone_005"].map((name) => character.getObjectByName(name));
  const spots = (move, share) => { look(move, share, () => {}); return bones.map((bone) => bone.getWorldPosition(at).clone()); };
  for (const [first, next] of [["Sit_Down", "Sit_Idle"], ["Sit_Idle", "Stand_Up"], ["Pick_Up", "Carry_Idle"], ["Pick_Up", "Put_Down"], ["Carry_Idle", "Put_Down"]]) {
    const end = spots(first, PLAY_ONCE.has(first) ? 1 : 0), start = spots(next, 0);
    end.forEach((spot, i) => assert.ok(spot.distanceTo(start[i]) < 0.015, `${first} to ${next}: ${bones[i].name} jumps ${(100 * spot.distanceTo(start[i])).toFixed(1)} cm`));
  }
});

test("what is carried stays between the paws, off the snow and out of the face", () => {
  const thing = new Vector3();
  for (const [name, { character, look }] of friends) {
    for (const [move, from, to] of [["Pick_Up", CARRY.taken, 1], ["Carry_Idle", 0, 1], ["Carry_Walk", 0, 1], ["Carry_Run", 0, 1], ["Carry_Low", 0, 1], ["Carry_Jump_Start", 0, 1], ["Carry_Jump_Air", 0, 1], ["Carry_Jump_Land", 0, 1], ["Carry_Glide", 0, 1], ["Carry_Swim", 0, 1], ["Carry_Float", 0, 1], ["Ring_Carry", 0, 1], ["Put_Down", 0, CARRY.left]]) for (const share of SHARES.map((k) => from + (to - from) * k)) {
      const wide = [9, 9];
      let chin = 9;
      look(move, share, () => {});
      carriedPlace(character, thing);
      const along = clip(move).duration * (move === "Pick_Up" ? share - CARRY.taken : move === "Put_Down" ? CARRY.left - share : 9) / CARRY.ease, up = Math.min(1, along) ** 2 * (3 - 2 * Math.min(1, along));
      thing.y = 0.15 + (thing.y - 0.15) * up;
      look(move, share, (part, { x, y, z }) => {
        if (/paw/.test(part)) wide[+(x > 0)] = Math.min(wide[+(x > 0)], Math.abs(x));
        if (part === "head" && Math.abs(x) < 0.2 && z > thing.z - 0.15) chin = Math.min(chin, y);
      });
      assert.ok(Math.abs(thing.x) < 0.04 && thing.y > 0.14 && thing.z > (move === "Ring_Carry" ? 0.37 : 0.4) && thing.z < 0.72, // leaning back, on its lap
        `${name}, ${move}: it is at ${thing.toArray().map((v) => v.toFixed(2))}`);
      assert.ok(wide.every((w) => w > CARRY.wide / 2 - 0.05 && w < CARRY.wide / 2 + 0.05), `${name}, ${move} at ${share.toFixed(2)}: paws ${wide.map((w) => w.toFixed(3))} from the middle`);
      assert.ok(chin > thing.y + (/Low|Jump|Glide|Swim/.test(move) ? 0.05 : 0.11), // bent over it, the chin is behind its lid
         `${name}, ${move} at ${share.toFixed(2)}: its chin is ${(100 * (chin - thing.y)).toFixed(0)} cm above the middle of it`);
    }
    look("Pick_Up", CARRY.taken, () => {});
    assert.ok(Math.abs(carriedPlace(character, thing).z - CARRY.ahead) < 0.04, `${name} takes it where it stands: ${thing.z}`);
  }
});

test("pushing, both paws are on it and the face is not in it", () => {
  // Something upright begins at PUSH; round things are nearer: a ball that is light, one of snow, a big heavy one.
  for (const [move, r, reach] of [["Push", 0, PUSH], ["Push", 0.5, PUSH_ROUND], ["Push_Trot", 0.5, PUSH_ROUND], ["Push_Run", 0.5, PUSH_ROUND], ["Push_Heavy", 0.75, PUSH_HEAVY]]) for (const [name, { look }] of friends) for (const share of SHARES) {
    const near = { pawL: 1, pawR: 1 };
    let deepest = 1, top = 0;
    look(move, share, (part, { x, y, z }) => {
      if (part === "head") top = Math.max(top, y);
      if (part === "soft" || part === "tail") return;
      const off = r ? Math.hypot(x, y - 0.94 * r, z - reach - r) - r : y < 0.6 ? reach - z : 1;
      deepest = Math.min(deepest, off);
      if (near[part]) near[part] = Math.min(near[part], off);
    });
    const where = `${name}, ${move} at ${share.toFixed(2)}`;
    assert.ok(deepest > -0.035, `${where}: ${(-100 * deepest).toFixed(1)} cm in it`);
    assert.ok(near.pawL < 0.045 && near.pawR < 0.045, `${where}: paws ${JSON.stringify(near)}`);
    assert.ok(top <= HEAD_TOP.Push + 0.01, `${where}: head up to ${top.toFixed(2)}`);
  }
});

test("in the water the face stays dry", () => {
  for (const [name, { look }] of friends) for (const [move, surface] of Object.entries(WATER)) {
    let nose = 9, tummy = 0, count = 0;
    for (const share of SHARES) {
      const front = { y: 0, z: 0 };
      look(move, share, (part, { y, z }) => { if (part === "head" && z > front.z) Object.assign(front, { y, z }); if (part === "body") { tummy += y < surface; count++; } });
      nose = Math.min(nose, front.y - surface);
    }
    assert.ok(nose > 0.05, `${name}, ${move}: its nose is ${(100 * nose).toFixed(0)} cm over the water`);
    assert.ok(tummy / count > (move === "Carry_Swim" ? 0.22 : 0.4), // it lies on what it holds
      `${name}, ${move}: ${(100 * tummy / count).toFixed(0)}% of the body in the water`);
  }
});

test("in the ring the friend sits on it, with its feet over the edge and its face free", () => {
  const { wide } = MEADOW.things().find(({ seat }) => seat), tube = 0.15, mid = wide - tube;
  for (const [name, { look }] of friends) for (const move of ["Ring_Sit", "Ring_Paddle", "Ring_Carry"]) for (const share of SHARES) {
    const deepest = {}, front = { z: 0 };
    let count = 0, inside = 0;
    look(move, share, (part, { x, y, z }) => {
      const off = Math.hypot(Math.hypot(x, z) - mid, y + SITS - tube) - tube;
      deepest[part] = Math.min(deepest[part] ?? 9, off); if (part === "body") { count++; inside += Math.hypot(x, z) < mid && y + SITS < 2 * tube; }
      if (/foot/.test(part)) front.z = Math.max(front.z, z);
    });
    const where = `${name}, ${move} at ${share.toFixed(2)}`;
    assert.ok(deepest.head > 0.1, `${where}: head ${deepest.head}`); assert.ok(front.z > 0.3, `${where}: feet reach ${front.z.toFixed(2)}`);
    for (const part of ["pawL", "pawR", "footL", "footR"]) assert.ok(deepest[part] > -0.095, `${where}: ${part} ${(-100 * deepest[part]).toFixed(1)} cm in it`);
    assert.ok(inside / count > 0.05, `${where}: sits in the hole`);
  }
});

test("it climbs on to the ring with both paws on it, not through it and not over it", () => {
  const { wide } = MEADOW.things().find(({ seat }) => seat), tube = 0.15, mid = wide - tube, seen = [];
  for (const [name, { look }] of friends) for (let share = 0.02; share < 1; share += 0.04) {
    const off = {}, tip = ringTilt(share), s = Math.sin(tip), c = Math.cos(tip);
    look("Ring_Climb", share, (part, { x, y, z }) => {
      const up = y - RING.up, on = z - RING.back, h = up * c - on * s, d = up * s + on * c; // as the ring lies, tipped to the friend
      off[part] = Math.min(off[part] ?? 9, Math.hypot(Math.hypot(x, d) - mid, h - tube) - tube);
    });
    const where = `${name}, Ring_Climb at ${share.toFixed(2)}`, cm = (part) => (100 * off[part]).toFixed(1);
    seen.push(`${where}: ${["head", "body", "pawL", "pawR", "footL", "footR"].map((part) => `${part} ${cm(part)}`).join(", ")}`);
    if (process.env.SHOW) continue;
    const hops = share > 0.64 && share < 0.85;                             // round into the seat
    if (share > 0.17 && !hops) for (const paw of ["pawL", "pawR"]) assert.ok(off[paw] < 0.07 && off[paw] > -0.095, `${where}: ${paw} ${cm(paw)} cm off it`);
    for (const part of ["body", "footL", "footR"]) assert.ok(off[part] > -0.1, `${where}: ${part} ${cm(part)} cm in it`);
    assert.ok(off.head > (share < 0.15 ? -0.03 : 0), `${where}: head ${cm("head")}`);
    if (share > 0.44) assert.ok(Math.min(off.body, off.footL, off.footR) < (hops ? 0.16 : 0.06), `${where}: hangs in the air`);
  }
  if (process.env.SHOW) console.log(seen.filter((line) => line.startsWith(process.env.SHOW)).join("\n"));
});

test("climbing, the friend holds on to the wall and stays out of it", () => {
  for (const [name, { look }] of friends) {
    for (const share of SHARES) {
      let deepest = -1, held = 1;
      look("Climb_Wall", share, (part, { z }) => {
        if (part === "soft") return;
        deepest = Math.max(deepest, z - WALL);
        if (/paw/.test(part)) held = Math.min(held, WALL - z);
      });
      assert.ok(deepest < 0.015, `${name} is ${(100 * deepest).toFixed(1)} cm in the wall`);
      assert.ok(held < 0.03, `${name} has a paw on the wall at ${share.toFixed(2)}, not ${(100 * held).toFixed(1)} cm away`);
    }
  }
});

test("climbing fast, a paw and the other foot hold on while the friend passes them, then it leaps to the next hold", () => {
  const { duration } = clip("Climb_Fast"), N = 48, HOLDS = 0.19; // a paw holds on for that much of the move: the left one from the start, the right one from the middle
  for (const [name, { look }] of friends) {
    let deepest = 0; const rows = [];
    for (let k = 0; k < N; k++) {
      const near = { pawL: 9, pawR: 9 }, high = { pawL: [0, 0], pawR: [0, 0] };
      look("Climb_Fast", k / N, (part, { y, z }) => {
        if (part === "soft") return;
        deepest = Math.max(deepest, z - WALL);
        if (near[part]) { near[part] = Math.min(near[part], WALL - z); high[part][0] += y; high[part][1]++; }
      });
      rows.push({ near, high: { pawL: high.pawL[0] / high.pawL[1], pawR: high.pawR[0] / high.pawR[1] } });
    }
    assert.ok(deepest < 0.015, `${name} is ${(100 * deepest).toFixed(1)} cm in the wall`);
    for (const [paw, from] of [["pawL", 0], ["pawR", N / 2]]) {
      const first = from + 2, last = from + Math.floor(HOLDS * N) - 1, speed = ((rows[first].high[paw] - rows[last].high[paw]) * N) / ((last - first) * duration);
      for (let k = first; k <= last; k++) assert.ok(rows[k].near[paw] < 0.02, `${name}: ${paw} ${(100 * rows[k].near[paw]).toFixed(1)} cm from the wall at ${k}/${N}`);
      assert.ok(Math.abs(speed - TRAVEL.Climb_Fast) < 0.4, `${name}: ${paw} goes down ${speed.toFixed(2)} m/s, the friend goes up ${TRAVEL.Climb_Fast}`);
      assert.ok(Math.max(...rows.map(({ near }) => near[paw])) > 0.07, `${name}: lifts ${paw} off the wall`);
    }
  }
});

test("climbing can be heard: each paw takes hold once a round, slow and fast, up and down", () => {
  for (const name of ["Climb_Wall", "Climb_Fast"]) {
    const N = 48, [[who, { look }]] = friends, highs = Array.from({ length: N }, (_, k) => { const sum = { pawL: [0, 0], pawR: [0, 0] }; look(name, k / N, (part, { y }) => { if (sum[part]) { sum[part][0] += y; sum[part][1]++; } }); return { pawL: sum.pawL[0] / sum.pawL[1], pawR: sum.pawR[0] / sum.pawR[1] }; });
    for (const way of [1, -1]) for (const step of [1, 4]) for (const part of ["pawL", "pawR"]) { // at every picture, or on a slow phone at every fourth
      const paw = {}; let heard = 0; for (let k = 0; k < 6 * N; k += step) if (takesHold(paw, highs[(((way * k) % N) + N) % N][part], way)) heard++;
      assert.ok(heard === 6 || heard === 5, `${who}, ${name}, ${way > 0 ? "up" : "down"}: ${part} heard ${heard} times in 6 rounds`);
    }
  }
});

test("hanging on the ledge and climbing over it, the friend stays out of the wall", () => {
  for (const [name, { look }] of friends) {
    for (const move of ["Ledge_Hold", "Ledge_Up"]) for (const share of [...SHARES, 1]) {
      let deepest = 0, where = "";
      look(move, share, (part, { y, z }) => {
        const deep = Math.min(z - WALL, LEDGE - y);
        if (part !== "soft" && deep > deepest) { deepest = deep; where = part; }
      });
      assert.ok(deepest < 0.03, `${name}, ${move} at ${share.toFixed(2)}: ${where} ${(100 * deepest).toFixed(1)} cm inside`);
    }
    const end = { low: 9, front: 0, count: 0 };
    look("Ledge_Up", 1, (part, { y, z }) => { if (/foot/.test(part)) { end.low = Math.min(end.low, y); end.front += z; end.count++; } });
    const start = { low: 9, front: 0, count: 0 };
    look("Idle_Breathe", 0, (part, { y, z }) => { if (/foot/.test(part)) { start.low = Math.min(start.low, y); start.front += z; start.count++; } });
    assert.ok(Math.abs(end.low - start.low - LEDGE) < 0.02, `${name} stands on the ledge`);
    assert.ok(Math.abs(end.front / end.count - start.front / start.count - LEDGE_FORWARD) < 0.03, `${name} stands ${LEDGE_FORWARD} m further on`);
  }
});

test("a friend is drawn wherever a move takes it, and knows when its paws are busy", () => {
  const { character, animator } = friends[0][1];
  character.traverse((mesh) => { if (mesh.isSkinnedMesh) assert.equal(mesh.frustumCulled, false, mesh.name); });
  animator.reset(); animator.setPose("Walk", "Walk", { fadeSeconds: 0 }); animator.update(0.1);
  for (const [seated, standing] of Object.entries(SAME_ARMS)) { assert.ok(clip(seated), seated); assert.equal(clip(seated).duration, clip(standing).duration, `${seated} is as long as ${standing}`); }
  assert.equal(character.userData.snow360PawsBusy, 0);
  animator.setPose("Climb_Wall", "Climb_Wall", { fadeSeconds: 0.2 }); animator.update(0.1);
  assert.ok(Math.abs(character.userData.snow360PawsBusy - 0.5) < 1e-6);
  animator.update(0.2);
  assert.equal(character.userData.snow360PawsBusy, 1);
  // From low water it gets on to the ring later in the same move.
  const hips = () => character.getObjectByName("Bone_000").getWorldPosition(new Vector3()), begin = (options, on) => { animator.reset(); animator.setPose("Ring_Climb", "Ring_Climb", { fadeSeconds: 0, oneShot: true, ...options }); animator.update(on); character.updateMatrixWorld(true); return hips(); };
  assert.ok(begin({ startAt: 0.4 }, 0.1).distanceTo(begin({}, 0.4 * clip("Ring_Climb").duration + 0.1)) < 1e-4);
});

for (const id of CHARACTERS) test(`${id}: arms that hold on bend softly, but do not get longer`, async () => {
  const { character, animator } = await friendly(`alien-${id}`), v = new Vector3();
  let skin = null;
  character.traverse((mesh) => { if (mesh.isSkinnedMesh && !mesh.userData.furShell && mesh.geometry.attributes.position.count > (skin?.geometry.attributes.position.count || 0)) skin = mesh; });
  const { position, skinIndex, skinWeight } = skin.geometry.attributes;
  const pose = (move, share) => { animator.reset(); animator.setPose(move, move, { fadeSeconds: 0, oneShot: PLAY_ONCE.has(move) }); animator.update(clip(move).duration * share); character.updateMatrixWorld(true); };
  const place = (i) => skin.localToWorld(skin.applyBoneTransform(i, v.fromBufferAttribute(position, i))).clone();
  for (const chain of ARM_CHAINS) {
    pose("Idle_Breathe", 0);
    const own = new Set(skin.skeleton.bones.flatMap((bone, i) => (chain.includes(bone.name) ? [i] : []))), arm = [];
    for (let i = 0; i < position.count; i += 3) {
      let part = 0;
      for (let c = 0; c < 4; c++) if (own.has(skinIndex.getComponent(i, c))) part += skinWeight.getComponent(i, c);
      if (part > 0.98) arm.push([i, place(i)]);
    }
    const shoulder = character.getObjectByName(chain[0]).getWorldPosition(new Vector3());
    const tip = arm.reduce((far, [, p]) => (p.distanceTo(shoulder) > far.distanceTo(shoulder) ? p : far), shoulder), long = tip.distanceTo(shoulder);
    for (const move of NEEDS_PAWS) if (!SAME_ARMS[move]) for (const share of [0, 0.2, 0.4, 0.6, 0.8]) {
      pose(move, share);
      const joint = character.getObjectByName(chain[0]).getWorldPosition(new Vector3()), now = Math.max(...arm.map(([i]) => place(i).distanceTo(joint))) / long;
      assert.ok(now < 1.06, `${id}: an arm is ${now.toFixed(2)} times as long at ${share} of ${move}`);
    }
  }
});

for (const id of CHARACTERS) test(`${id}: a hug and a high five fit for two`, async () => {
  const { look } = await friendly(`alien-${id}`), { Hug_Friend: hug, High_Five: five } = PAIRS;
  /** Both do the same, turned to each other: how far one goes into the other, seen from the side, without its arms. Across the round cheeks that is about 3 cm for 10 here. */
  const deep = (move, share, apart) => {
    const front = new Map(), cell = (x, y) => `${Math.round(x / 0.05)},${Math.round(y / 0.05)}`; let most = -9;
    look(move, share, (part, p) => { if (/head|body|foot/.test(part)) front.set(cell(p.x, p.y), Math.max(front.get(cell(p.x, p.y)) ?? -9, p.z)); });
    for (const [key, z] of front) { const [x, y] = key.split(",").map(Number), other = front.get(`${x ? -x : 0},${y}`); if (other !== undefined) most = Math.max(most, z + other - apart); }
    return most;
  };
  for (const share of [0, 0.1, 0.2, hug.meets, 0.4, 0.5, 0.6, 0.7, hug.parts, 0.9, 1]) { const d = deep("Hug_Friend", share, hug.apart); assert.ok(d < 0.12, `hug ${share}: ${d.toFixed(3)} m into each other`); if (share > hug.meets && share < hug.parts) assert.ok(d > -0.04, `hug ${share}: ${(-d).toFixed(3)} m between them`); }
  for (const share of [0, 0.2, 0.3, five.meets, 0.45, 0.6, 0.8, 1]) { const d = deep("High_Five", share, five.apart); assert.ok(d < 0, `high five ${share}: ${d.toFixed(3)} m into each other`); }
  // The paws meet in the middle between them, in front of their faces.
  let tip = null; look("High_Five", five.meets, (part, p) => { if (/paw/.test(part) && (!tip || p.z > tip.z)) tip = p.clone(); });
  assert.ok(Math.abs(tip.z - five.apart / 2) < 0.03, `paw ${tip.z.toFixed(3)}`); assert.ok(Math.abs(tip.x) < 0.09 && tip.y > 0.8, tip.toArray().map((v) => v.toFixed(2)).join(" "));
  // In the hug they reach the other one's sides.
  const far = { pawL: 0, pawR: 0 }; look("Hug_Friend", 0.5, (part, p) => { if (part in far) far[part] = Math.max(far[part], p.z); }); for (const [paw, z] of Object.entries(far)) assert.ok(z > hug.apart / 2, `${paw} ${z.toFixed(2)}`);
});
