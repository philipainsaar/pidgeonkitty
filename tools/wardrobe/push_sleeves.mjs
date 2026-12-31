/**
 * Pushes the long sleeves of the Rainbow and the Panda jacket back, so that the paws show at the end.
 *
 *   node tools/wardrobe/push_sleeves.mjs --out <folder>        writes the six alien-<friend>-wardrobe.glb there, to look at first
 *   --from <folder>     where the friends' files are (public/models)
 *   --back 0.085        how far the edge of the cuff goes up the sleeve, in metres
 *   --slim 0.84         how wide the cuff is afterwards from front to back, where the arm leaves most room
 *   --tilt 14           how far the cuff turns towards the way the arm points, in degrees
 *   --aside 0.002       how far it moves away from the body, in metres
 *   --even 0.85         how evenly the soft sleeve runs from the shoulder to the cuff: 0 keeps every fold, 1 none
 *   --round 0.01        how much it puffs out there, in metres
 *   --only cat,bear     some friends only
 *
 * The cuff moves as one piece, with its strap and buttons; the soft sleeve above it bunches up evenly between cuff and shoulder.
 * Points keep their order, their place in the picture and their bones. A sleeve that was pushed back before is refused.
 * Afterwards: split_friends.mjs, measure_room.mjs, fit.mjs rainbow-jacket panda-jacket, "Clap_Hands": 0.3 back into
 * their m in clothes_fit.json, publish.mjs (art/character/control_rig/README.md).
 */
import fs from "node:fs";
import path from "node:path";
import { CHARACTERS, REPO, openCharacter } from "../character/control_rig/glb.mjs";
import * as THREE from "three";

const args = process.argv.slice(2);
const option = (name, other) => { const at = args.indexOf(`--${name}`); return at < 0 ? other : args[at + 1]; };
const FROM = path.resolve(option("from", path.join(REPO, "public/models")));
const OUT = option("out");
const BACK = Number(option("back", 0.085));
const SLIM = Number(option("slim", 0.84));
const TILT = Number(option("tilt", 14)) * Math.PI / 180;
const ASIDE = Number(option("aside", 0.002));
const EVEN = Number(option("even", 0.85));
const ROUND = Number(option("round", 0.01));
const ONLY = option("only", CHARACTERS.join()).split(",");
if (!OUT) throw new Error("Say where to write with --out <folder>.");

const JACKETS = ["Rainbow_Jacket", "Panda_Jacket"];
/** The open edge of the left sleeve: its middle, and the way the sleeve points. The right one is its mirror image. */
const EDGE = new THREE.Vector3(0.55, 0.382, 0.135);
const ALONG = new THREE.Vector3(0.465, -0.868, 0.175).normalize();
const FRONT = new THREE.Vector3(0, 0, 1).addScaledVector(ALONG, -ALONG.z).normalize();
const INNER = new THREE.Vector3().crossVectors(ALONG, FRONT); // towards the body
const STRAP = { middle: -85, half: 97, soft: 35, top: -0.185, inside: -0.055 }; // degrees round the sleeve; up to where the cuff is stiff
const MIDDLE = EDGE.clone().addScaledVector(ALONG, -0.09); // of the cuff: it turns round this point and gets slimmer towards it
const REACH = Number(option("reach", 0.36)); // cloth further than this from the edge, along the cloth, stays as it is
const ROUNDS = 4000;

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Points at one place count as one: which one each belongs to, their places, their neighbours and the separate pieces. */
function meshOf(position, index) {
  const ids = new Map(), at = [];
  const of = Uint32Array.from({ length: position.length / 3 }, (_, i) => {
    const p = [0, 1, 2].map((c) => position[3 * i + c]);
    const key = p.map((x) => Math.round(x * 20000)).join();
    if (!ids.has(key)) { ids.set(key, at.length); at.push(new THREE.Vector3(...p)); }
    return ids.get(key);
  });
  const near = at.map(() => new Map()); // neighbour -> how many faces share this side
  for (let t = 0; t < index.length; t += 3) {
    for (let k = 0; k < 3; k++) {
      const [a, b] = [of[index[t + k]], of[index[t + ((k + 1) % 3)]]];
      if (a === b) continue;
      near[a].set(b, (near[a].get(b) || 0) + 1);
      near[b].set(a, (near[b].get(a) || 0) + 1);
    }
  }
  const piece = new Int32Array(at.length).fill(-1), pieces = [];
  at.forEach((_, i) => {
    if (piece[i] >= 0) return;
    const list = [i];
    piece[i] = pieces.length;
    for (const a of list) for (const b of near[a].keys()) if (piece[b] < 0) { piece[b] = pieces.length; list.push(b); }
    pieces.push(list);
  });
  return { of, at, near, piece, pieces };
}

/** The way every point looks, by the faces around it. */
function facing({ of, at }, places, index) {
  const sums = at.map(() => new THREE.Vector3());
  for (let t = 0; t < index.length; t += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => of[index[t + k]]);
    const n = places[b].clone().sub(places[a]).cross(places[c].clone().sub(places[a]));
    for (const i of [a, b, c]) sums[i].add(n);
  }
  return sums.map((n) => n.normalize());
}

/** New places for one sleeve; `side` is 1 for the left and -1 for the right one. */
function push(mesh, places, side) {
  const { at, near, piece, pieces } = mesh;
  const mirror = (p) => new THREE.Vector3(p.x * side, p.y, p.z);
  const local = at.map((p) => { const d = mirror(p).sub(EDGE); return { along: d.dot(ALONG), front: d.dot(FRONT), inner: d.dot(INNER), x: p.x * side }; });
  const cloth = pieces.reduce((a, b) => (a.length > b.length ? a : b));

  const edge = cloth.filter((i) => local[i].x > 0.3 && Math.abs(local[i].along) < 0.02 && Math.hypot(local[i].front, local[i].inner) < 0.2
    && [...near[i].values()].includes(1));
  if (edge.length < 12) throw new Error("The long sleeve was not found. Was it pushed back already?");

  // How far each point is from the edge, along the cloth.
  const far = new Float64Array(at.length).fill(Infinity), queue = [...edge];
  for (const i of edge) far[i] = 0;
  while (queue.length) {
    let next = 0;
    for (let k = 1; k < queue.length; k++) if (far[queue[k]] < far[queue[next]]) next = k;
    const [i] = queue.splice(next, 1);
    for (const j of near[i].keys()) {
      const d = far[i] + at[i].distanceTo(at[j]);
      if (d < far[j] - 1e-9) { far[j] = d; if (d < REACH) queue.push(j); }
    }
  }

  const cuff = (i) => { // the new place of a point of the cuff
    const d = mirror(at[i]).sub(MIDDLE);
    d.addScaledVector(FRONT, d.dot(FRONT) * (SLIM - 1)).applyAxisAngle(FRONT, TILT);
    return mirror(d.add(MIDDLE).addScaledVector(ALONG, -BACK).addScaledVector(INNER, -ASIDE));
  };
  const stiff = (i) => {
    const { along, front, inner } = local[i];
    const turn = Math.abs(((Math.atan2(inner, front) * 180 / Math.PI - STRAP.middle + 540) % 360) - 180);
    return along > STRAP.top + (STRAP.inside - STRAP.top) * smooth(STRAP.half, STRAP.half + STRAP.soft, turn);
  };

  const way = at.map(() => new THREE.Vector3()); // how far each point moves
  const free = [];
  for (const i of cloth) {
    if (far[i] >= REACH) continue;
    if (stiff(i)) way[i].copy(cuff(i)).sub(at[i]); else free.push(i);
  }
  // Between cuff and shoulder every point moves like the cloth around it, nearer neighbours counting more.
  const pull = free.map((i) => { const list = [...near[i].keys()].map((j) => [j, 1 / Math.max(0.002, at[i].distanceTo(at[j]))]); const sum = list.reduce((s, [, w]) => s + w, 0); return list.map(([j, w]) => [j, w / sum]); });
  /** Gives every free point of `field` the middle of its neighbours, until nothing moves any more. */
  const settle = (field) => {
    for (let round = 0; round < ROUNDS; round++) {
      let change = 0;
      free.forEach((i, k) => {
        let [x, y, z] = [0, 0, 0];
        for (const [j, w] of pull[k]) { x += field[j].x * w; y += field[j].y * w; z += field[j].z * w; }
        const [dx, dy, dz] = [x - field[i].x, y - field[i].y, z - field[i].z];
        change = Math.max(change, Math.abs(dx), Math.abs(dy), Math.abs(dz));
        field[i].x += 1.6 * dx; field[i].y += 1.6 * dy; field[i].z += 1.6 * dz;
      });
      if (change < 1e-7) break;
    }
  };
  settle(way);
  // Above the cuff the sleeve runs in one line from the shoulder, or the strap would stand out like a shelf.
  // Not on the side towards the body: there the cloth would sink into the arm.
  const line = at.map((p, i) => p.clone().add(way[i]));
  settle(line);
  for (const i of free) {
    const { along, front, inner } = local[i], wide = Math.hypot(front, inner), share = Math.min(1, way[i].length() / Math.hypot(BACK, ASIDE));
    const outside = smooth(0.6, -0.1, inner / wide) * smooth(-0.34, -0.26, along);
    const out = mirror(FRONT.clone().multiplyScalar(front / wide).addScaledVector(INNER, inner / wide));
    way[i].lerp(line[i].sub(at[i]), EVEN * outside).addScaledVector(out, ROUND * Math.sin(Math.PI * share) * outside);
  }
  for (const i of cloth) if (far[i] < REACH) places[i] = at[i].clone().add(way[i]);

  // Strap and buttons lie on the cuff and go with it.
  let sewn = 0;
  for (const list of pieces) {
    if (list === cloth) continue;
    const middle = list.reduce((s, i) => s.add(at[i]), new THREE.Vector3()).divideScalar(list.length);
    const d = mirror(middle).sub(EDGE);
    if (middle.x * side < 0.4 || Math.abs(d.dot(ALONG)) > 0.25) continue;
    for (const i of list) places[i] = cuff(i);
    sewn += list.length;
  }
  if (!sewn) throw new Error("The strap of the cuff was not found.");
  return { moved: free.length, stiff: cloth.filter((i) => far[i] < REACH && stiff(i)).length, sewn };
}

fs.mkdirSync(OUT, { recursive: true });
for (const friend of ONLY) {
  const file = openCharacter(`alien-${friend}`, FROM);
  const { g, acc, add } = file;
  for (const name of JACKETS) {
    const node = g.nodes.find((n) => n.name === name);
    const skin = g.skins[node.skin];
    const at = file.dequant(g, acc, skin), back = at.clone().invert();
    const turn = new THREE.Matrix3().getNormalMatrix(at), turnBack = turn.clone().invert();
    for (const primitive of g.meshes[node.mesh].primitives) {
      const raw = acc(primitive.attributes.POSITION), rawNormal = acc(primitive.attributes.NORMAL), index = acc(primitive.indices);
      const count = raw.length / 3, position = new Float64Array(raw.length), v = new THREE.Vector3();
      for (let i = 0; i < count; i++) v.fromArray(raw, 3 * i).applyMatrix4(at).toArray(position, 3 * i);
      const mesh = meshOf(position, index);
      const places = mesh.at.map((p) => p.clone());
      const said = [1, -1].map((side) => push(mesh, places, side));

      const before = facing(mesh, mesh.at, index), after = facing(mesh, places, index);
      const [p, n] = [g.accessors[primitive.attributes.POSITION], g.accessors[primitive.attributes.NORMAL]];
      if (p.componentType !== 5122 || !p.normalized || n.componentType !== 5120) throw new Error("This file keeps its points in another way.");
      const newPosition = new Int16Array(4 * count), newNormal = new Int8Array(4 * count);
      const [low, high] = [[Infinity, Infinity, Infinity], [-Infinity, -Infinity, -Infinity]];
      const rotate = new THREE.Quaternion();
      for (let i = 0; i < count; i++) {
        const k = mesh.of[i], still = places[k].distanceTo(mesh.at[k]) < 1e-6;
        if (still) v.fromArray(raw, 3 * i); else v.copy(places[k]).applyMatrix4(back);
        v.toArray().forEach((value, c) => {
          if (Math.abs(value) > 1) throw new Error("The new sleeve lies outside the box of this file.");
          const whole = Math.round(value * 32767);
          newPosition[4 * i + c] = whole;
          low[c] = Math.min(low[c], whole); high[c] = Math.max(high[c], whole);
        });
        v.fromArray(rawNormal, 3 * i);
        if (before[k].distanceTo(after[k]) > 1e-4) {
          rotate.setFromUnitVectors(before[k], after[k]);
          v.applyMatrix3(turn).normalize().applyQuaternion(rotate).applyMatrix3(turnBack).normalize();
        }
        v.toArray().forEach((value, c) => { newNormal[4 * i + c] = Math.round(Math.max(-1, Math.min(1, value)) * 127); });
      }
      primitive.attributes.POSITION = add(newPosition, "VEC3", { target: 34962, normalized: true, stride: 8 });
      Object.assign(g.accessors[primitive.attributes.POSITION], { min: low, max: high });
      primitive.attributes.NORMAL = add(newNormal, "VEC3", { target: 34962, normalized: true, stride: 4 });
      console.log(friend, name, said.map((s) => `${s.moved} points bunched up, ${s.stiff + s.sewn} in the cuff`).join("; "));
    }
  }
  file.pack(path.join(OUT, `alien-${friend}-wardrobe.glb`));
}
