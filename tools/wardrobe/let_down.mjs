/**
 * Makes a top longer: its lower part is let down to a soft, even hem that follows the belly.
 *
 *   node tools/wardrobe/let_down.mjs <in.glb> <out.glb> --front 0.35 --back 0.42 --from 0.55
 *
 * front, back   height of the new hem in metres at rest (waistbands are at 0.37 to 0.48); in between it runs softly
 * from          cloth above this height stays as it is
 * The points keep their order. Afterwards: fit.mjs <id>, publish.mjs (art/character/control_rig/README.md).
 */
import { openCharacter, openGlb, fromRepo } from "../character/control_rig/glb.mjs";
import * as THREE from "three";
const { bellyOf } = await fromRepo("components/snow360LayerRoom.js");

const [from, to, ...rest] = process.argv.slice(2);
const option = (name, other) => { const at = rest.indexOf(`--${name}`); return at < 0 ? other : Number(rest[at + 1]); };
const [FRONT, BACK, TOP] = [option("front", 0.35), option("back", 0.42), option("from", 0.55)];
const MIDDLE = 0.07, TURN = 160, LOW = 0.08, STEP = 0.01; // the drum of snow360LayerRoom.js
const ARM = /^Bone_01[1-8]$/;

const friend = openCharacter("alien-cat");
const file = openGlb(from);
const { g, acc, add } = file;
const v = new THREE.Vector3();

/** The points of a mesh at rest, in metres, with the bones that hold them. */
function open({ g: G, acc: read }, node, primitive) {
  const skin = G.skins[node.skin];
  const names = skin.joints.map((joint) => G.nodes[joint].name);
  const at = friend.dequant(G, read, skin);
  const [raw, joints, weights] = ["POSITION", "JOINTS_0", "WEIGHTS_0"].map((kind) => read(primitive.attributes[kind]));
  const count = raw.length / 3;
  const position = new Float32Array(raw.length);
  for (let i = 0; i < count; i++) v.fromArray(raw, 3 * i).applyMatrix4(at).toArray(position, 3 * i);
  const lists = Array.from({ length: count }, (_, i) => [0, 1, 2, 3].filter((k) => weights[4 * i + k]).map((k) => [names[joints[4 * i + k]], weights[4 * i + k]]));
  return { position, index: Uint32Array.from(read(primitive.indices)), lists, at };
}

const body = open(friend, friend.bodyNode, friend.g.meshes[friend.bodyNode.mesh].primitives[0]);
const belly = bellyOf(body);
const around = (x, z) => ((Math.atan2(x, z - MIDDLE) / (2 * Math.PI)) * TURN + TURN) % TURN;
const skinAt = (u, y) => {
  const t = Math.min(66.999, Math.max(0, (y - LOW) / STEP));
  const [a, b] = [Math.floor(u), Math.floor(t)];
  const cell = (row, turn) => belly[row * TURN + (turn % TURN)];
  return (cell(b, a) * (1 - u + a) + cell(b, a + 1) * (u - a)) * (1 - t + b) + (cell(b + 1, a) * (1 - u + a) + cell(b + 1, a + 1) * (u - a)) * (t - b);
};
const goal = (u) => (FRONT + BACK) / 2 + ((FRONT - BACK) / 2) * Math.cos((u / TURN) * 2 * Math.PI);

/** The way every point looks, by the faces around it; points at one place count as one. */
function facing(position, index) {
  const key = (i) => [0, 1, 2].map((c) => Math.round(position[3 * i + c] * 20000)).join();
  const sums = new Map();
  const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  for (let t = 0; t < index.length; t += 3) {
    [a, b, c].forEach((p, k) => p.fromArray(position, 3 * index[t + k]));
    const n = b.sub(a).cross(c.sub(a));
    for (let k = 0; k < 3; k++) { const at = key(index[t + k]); sums.set(at, (sums.get(at) || new THREE.Vector3()).add(n)); }
  }
  return (i) => (sums.get(key(i)) || new THREE.Vector3(0, 1, 0)).clone().normalize();
}

for (const node of g.nodes.filter((n) => n.mesh != null && n.skin != null)) {
  for (const primitive of g.meshes[node.mesh].primitives) {
    const cloth = open(file, node, primitive);
    const { position, index, lists, at } = cloth;
    const count = lists.length;
    const sleeve = lists.map((list) => list.reduce((sum, [bone, weight]) => (ARM.test(bone) ? sum + weight : sum), 0));
    const U = Float32Array.from(sleeve, (_, i) => around(position[3 * i], position[3 * i + 2]));

    // The hem as it is: the lowest cloth in every direction.
    const hem = new Float32Array(TURN).fill(Infinity);
    for (let t = 0; t < index.length; t += 3) {
      for (let k = 0; k < 3; k++) {
        const [p, q] = [index[t + k], index[t + ((k + 1) % 3)]];
        if (sleeve[p] > 0.3 || sleeve[q] > 0.3) continue;
        let turn = U[q] - U[p];
        turn -= Math.round(turn / TURN) * TURN;
        const steps = Math.max(1, Math.ceil(Math.abs(turn)));
        for (let s = 0; s <= steps; s++) {
          const u = (Math.round(U[p] + (turn * s) / steps) + TURN) % TURN;
          hem[u] = Math.min(hem[u], position[3 * p + 1] + ((position[3 * q + 1] - position[3 * p + 1]) * s) / steps);
        }
      }
    }
    const known = hem.slice(); // under the arms there is only sleeve: there it goes straight on
    for (let u = 0; u < TURN; u++) {
      if (Number.isFinite(known[u])) continue;
      let [l, r] = [1, 1];
      while (!Number.isFinite(known[(u - l + TURN) % TURN])) l++;
      while (!Number.isFinite(known[(u + r) % TURN])) r++;
      hem[u] = (known[(u - l + TURN) % TURN] * r + known[(u + r) % TURN] * l) / (l + r);
    }
    const hemAt = (u) => { const a = Math.floor(u) % TURN; return hem[a] * (1 - (u % 1)) + hem[(a + 1) % TURN] * (u % 1); };

    const before = facing(position, index);
    const next = position.slice();
    let moved = 0;
    for (let i = 0; i < count; i++) {
      const y = position[3 * i + 1];
      if (y >= TOP || sleeve[i] > 0.5) continue;
      const u = U[i];
      const old = hemAt(u);
      const share = Math.min(1, (TOP - y) / (TOP - old)) ** 1.15 * Math.min(1, 2 - 4 * sleeve[i]);
      const to = y + (goal(u) - old) * share;
      const [x, z] = [position[3 * i], position[3 * i + 2] - MIDDLE];
      const r = Math.hypot(x, z);
      const k = Math.max(0.02, r + skinAt(u, to) - skinAt(u, y)) / r;
      next.set([x * k, to, z * k + MIDDLE], 3 * i);
      moved++;
    }
    const after = facing(next, index);

    const back = at.clone().invert();
    const old = g.accessors[primitive.attributes.POSITION];
    if (old.componentType !== 5122 || !old.normalized) throw new Error("This file keeps its points in another way.");
    const raw = new Int16Array(4 * count);
    const min = [Infinity, Infinity, Infinity], max = min.map((m) => -m);
    for (let i = 0; i < count; i++) {
      v.fromArray(next, 3 * i).applyMatrix4(back).toArray().forEach((value, c) => {
        if (Math.abs(value) > 1) throw new Error("The new hem lies outside the box of this file.");
        const whole = Math.round(value * 32767);
        raw[4 * i + c] = whole; min[c] = Math.min(min[c], whole); max[c] = Math.max(max[c], whole);
      });
    }
    primitive.attributes.POSITION = add(raw, "VEC3", { target: 34962, normalized: true, stride: 8 });
    Object.assign(g.accessors[primitive.attributes.POSITION], { min, max });

    // The light on the cloth turns as far as the cloth itself does.
    const normals = acc(primitive.attributes.NORMAL);
    const turned = new Int8Array(4 * count);
    const toFile = new THREE.Matrix3().setFromMatrix4(back), toRoom = new THREE.Matrix3().setFromMatrix4(at);
    for (let i = 0; i < count; i++) {
      v.fromArray(normals, 3 * i).applyMatrix3(toRoom).normalize();
      v.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(before(i), after(i))).applyMatrix3(toFile).normalize();
      v.toArray().forEach((value, c) => { turned[4 * i + c] = Math.round(value * 127); });
    }
    primitive.attributes.NORMAL = add(turned, "VEC3", { target: 34962, normalized: true, stride: 4 });
    console.log(node.name, "points let down:", moved, "of", count, "| hem before", Math.min(...hem).toFixed(3), "to", Math.max(...hem).toFixed(3), "| now", FRONT, "in front,", BACK, "at the back");
  }
}
file.pack(to);
