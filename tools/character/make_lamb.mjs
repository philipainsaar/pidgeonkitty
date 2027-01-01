// Makes the lamb from the bear: node tools/character/make_lamb.mjs [--out <folder>]
//
// The lamb has the bear's body, bones, eyes, nose and round tail, so it moves like all friends and what fits the bear fits it too. New are
//   ears   long soft leaves that stand out to the sides and hang down; they take the place of the bear's in the fur picture
//   wool   for every point of the skin how high the wool stands there and where its surface looks to (_PUFF, _WOOL: x, y, z and how much of
//          it is wool). The skin itself stays as it is: the game raises the wool, and lays it flat under clothes (snow360PlushCoat.js).
// Afterwards: node tools/character/plush_skins.mjs lamb, and split_friends.mjs
import path from "node:path";
import * as THREE from "three";
import { MeshBVH } from "three-mesh-bvh";
import { REPO, openCharacter } from "./control_rig/glb.mjs";
import { partsOf } from "./body_parts.mjs";
import { EAR, EAR_STEPS, earLine as line, clearStars, earWide, heightAt, puffsOn } from "./lamb_wool.mjs";

const V = (...a) => new THREE.Vector3(...a), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), step = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, lerp = (a, b, k) => a + (b - a) * k;
const at = process.argv.indexOf("--out"), OUT = at > 0 ? path.resolve(process.argv[at + 1]) : path.join(REPO, "public/models");

const file = openCharacter("alien-bear"), { g, acc, add, dequant, bodyNode } = file, mesh = g.meshes[bodyNode.mesh], [part] = mesh.primitives, material = g.materials[part.material];
const toRest = dequant(g, acc, g.skins[bodyNode.skin]), toOwn = toRest.clone().invert(), set = material.pbrMetallicRoughness.baseColorTexture.texCoord || 0;
const read = { p: acc(part.attributes.POSITION), n: acc(part.attributes.NORMAL), uv: acc(part.attributes[`TEXCOORD_${set}`]), j: acc(part.attributes.JOINTS_0), w: acc(part.attributes.WEIGHTS_0) };
const old = Array.from({ length: read.p.length / 3 }, (_, i) => V().fromArray(read.p, 3 * i).applyMatrix4(toRest)), oldIndex = Array.from(acc(part.indices)), { partOf } = partsOf(old, oldIndex);

// ---- the points that stay ------------------------------------------------------------------------------------------
const to = new Map(), points = [], normals = [], uv = [], joints = [], weights = [], index = [], from = [];
const keep = (i) => { if (!to.has(i)) { to.set(i, points.length); from.push(i); points.push(old[i]); normals.push(V().fromArray(read.n, 3 * i).transformDirection(toRest)); uv.push(read.uv[2 * i], read.uv[2 * i + 1]); for (let c = 0; c < 4; c++) { joints.push(read.j[4 * i + c]); weights.push(read.w[4 * i + c]); } } return to.get(i); };
for (const i of oldIndex) if (partOf[i].name !== "ear") index.push(keep(i));
const own = from.map((i, k) => [partOf[i].name, k]).filter(([name]) => name === "body").map(([, k]) => k), skin = points.length;

// ---- ears ----------------------------------------------------------------------------------------------------------
const S = EAR_STEPS, T = 16;
const SHEET = [[0.187, 0.006], [0.308, 0.006], [0.187, 0.127], [0.308, 0.127]], SIDE = 0.115; // free room in the fur picture
const earBone = (() => { const i = partOf.findIndex((one) => one.name === "ear"); return [0, 1, 2, 3].map((c) => [read.j[4 * i + c], read.w[4 * i + c]]); })();
for (const side of [1, -1]) for (const face of [1, -1]) { // face 1: the inner side, to the front
  const first = points.length, [u0, v0] = SHEET[(side < 0 ? 2 : 0) + (face < 0 ? 1 : 0)];
  for (let k = 0; k <= S; k++) for (let m = 0; m <= T; m++) {
    const s = 1 - (1 - k / S) ** 1.5, t = Math.sin(Math.PI * (m / T - 0.5)), f = s * S, l = Math.min(S - 1, Math.floor(f)), at = line[l].at.clone().lerp(line[l + 1].at, f - l), way = line[l].way.clone().lerp(line[l + 1].way, f - l).normalize(), // closer together at the rim, which is round
       across = V(-way.y, way.x, 0), w = earWide(s);
    const thick = EAR.thick * Math.sqrt(Math.max(0, 1 - t * t * t * t)) * Math.sqrt(Math.max(0, 1 - s ** 6)) * lerp(1.25, 0.85, s);
    const p = at.clone().addScaledVector(across, t * w); p.z += EAR.cup * lerp(1.35, 0.5, s) * (t * t - 0.35) * Math.min(1, w / 0.05) + face * thick * (face > 0 ? 0.55 : 1);
    p.x *= side; points.push(p); normals.push(V()); uv.push(u0 + SIDE * s, v0 + SIDE * (t + 1) / 2);
    for (const [j, x] of earBone) { joints.push(j); weights.push(x); }
  }
  for (let k = 0; k < S; k++) for (let m = 0; m < T; m++) { const a = first + k * (T + 1) + m, b = a + 1, c = a + T + 1, d = c + 1, flip = side * face > 0; index.push(...(flip ? [a, c, b, b, c, d] : [a, b, c, b, d, c])); }
}
const count = points.length;

// ---- light of a surface: every triangle counts by its size, points at one place share it ---------------------------
const places = new Map(), place = points.map((p) => { const key = p.toArray().map((x) => x.toFixed(4)).join(); if (!places.has(key)) places.set(key, places.size); return places.get(key); });
function facing(list) {
  const sum = Array.from({ length: places.size }, () => V()), e = V(), f = V();
  for (let t = 0; t < index.length; t += 3) { const [a, b, c] = [index[t], index[t + 1], index[t + 2]]; e.subVectors(list[b], list[a]); f.subVectors(list[c], list[a]); e.cross(f); for (const i of [a, b, c]) sum[place[i]].add(e); }
  return place.map((k) => sum[k].clone().normalize());
}
const plain = facing(points); for (let i = skin; i < count; i++) normals[i].copy(plain[i]);

// ---- wool ----------------------------------------------------------------------------------------------------------
const geometry = new THREE.BufferGeometry(); geometry.setAttribute("position", new THREE.BufferAttribute(Float32Array.from(points.flatMap((p) => p.toArray())), 3)); geometry.setIndex(index);
const tree = new MeshBVH(geometry, { indirect: true }), ray = new THREE.Ray();
const find = (z) => (x, y) => { ray.origin.set(x, y, z); ray.direction.set(0, 0, -Math.sign(z)); return tree.raycastFirst(ray, THREE.DoubleSide).point.clone(); };
clearStars(find(3), find(-3));
const puffs = puffsOn(points, normals, own), body = new Set(own);
const puff = new Float32Array(count), mask = new Float32Array(count), done = new Map();
for (let i = 0; i < count; i++) {
  if (!body.has(i)) continue;
  if (!done.has(place[i])) {
    const n = plain[i], one = heightAt(puffs, points[i], n); let { high } = one;
    if (high > 0) { ray.origin.copy(points[i]).addScaledVector(n, 0.004); ray.direction.copy(n); const hit = tree.raycastFirst(ray, THREE.DoubleSide); if (hit) high = Math.min(high, 0.42 * hit.distance); } // in the neck and under the arms there is little room
    done.set(place[i], [high, one.mask]);
  }
  [puff[i], mask[i]] = done.get(place[i]);
}
for (let round = 0; round < 1; round++) { // the last ragged steps between neighbours
  const sum = new Float32Array(places.size), many = new Float32Array(places.size); for (let t = 0; t < index.length; t += 3) for (let k = 0; k < 3; k++) { const [a, b] = [index[t + k], index[t + (k + 1) % 3]]; sum[place[a]] += puff[b]; many[place[a]]++; }
  for (let i = 0; i < count; i++) if (puff[i] > 0) puff[i] = lerp(puff[i], sum[place[i]] / many[place[i]], 0.25);
}
const raised = points.map((p, i) => p.clone().addScaledVector(normals[i], puff[i])), light = facing(raised);

// ---- the file ------------------------------------------------------------------------------------------------------
const pad = (list, size, Type, whole, wide) => { const out = new Type(wide * list.length / size); for (let i = 0; i < list.length / size; i++) for (let c = 0; c < size; c++) { const v = list[size * i + c]; if (Math.abs(v) > 1.0001) throw new Error("outside the box"); out[wide * i + c] = Math.round(whole * v); } return out; };
const places3 = points.flatMap((p) => p.clone().applyMatrix4(toOwn).toArray()), turned = (list) => list.flatMap((n) => n.clone().transformDirection(toOwn).toArray());
const position = add(pad(places3, 3, Int16Array, 32767, 4), "VEC3", { target: 34962, normalized: true, stride: 8 });
Object.assign(g.accessors[position], { min: [0, 1, 2].map((c) => Math.round(32767 * places3.reduce((m, v, i) => (i % 3 === c ? Math.min(m, v) : m), 1))), max: [0, 1, 2].map((c) => Math.round(32767 * places3.reduce((m, v, i) => (i % 3 === c ? Math.max(m, v) : m), -1))) });
const four = turned(light).reduce((list, v, i) => { list.push(v); if (i % 3 === 2) list.push(mask[(i - 2) / 3]); return list; }, []);
part.attributes = {
  POSITION: position, NORMAL: add(pad(turned(normals), 3, Int8Array, 127, 4), "VEC3", { target: 34962, normalized: true, stride: 4 }),
  TEXCOORD_0: add(pad(uv, 2, Uint16Array, 65535, 2), "VEC2", { target: 34962, normalized: true, stride: 4 }),
  JOINTS_0: add(Uint8Array.from(joints), "VEC4", { target: 34962, stride: 4 }), WEIGHTS_0: add(Uint8Array.from(weights.map((v) => Math.round(255 * v))), "VEC4", { target: 34962, normalized: true, stride: 4 }),
  _WOOL: add(pad(four, 4, Int8Array, 127, 4), "VEC4", { target: 34962, normalized: true, stride: 4 }), _PUFF: add(Float32Array.from(puff), "SCALAR", { target: 34962 }),
};
part.targets = part.targets.map((target) => Object.fromEntries(Object.entries(target).map(([name, id]) => {
  const list = acc(id), now = new Float32Array(3 * count); from.forEach((i, k) => { for (let c = 0; c < 3; c++) now[3 * k + c] = list[3 * i + c]; });
  const a = g.accessors[id], id2 = name === "POSITION" ? add(pad(now, 3, Int16Array, 32767, 4), "VEC3", { target: 34962, normalized: true, stride: 8 }) : add(pad(now.map((v) => clamp(v, -1, 1)), 3, Int8Array, 127, 4), "VEC3", { target: 34962, normalized: true, stride: 4 });
  if (a.min) Object.assign(g.accessors[id2], { min: a.min, max: a.max }); return [name, id2];
})));
part.indices = add(Uint32Array.from(index), "SCALAR", { target: 34963 });
delete material.pbrMetallicRoughness.baseColorTexture.texCoord;
material.extras.plush.wool = true;
mesh.extras.woolPuffs = puffs.map(({ at, n, r }) => [...at.toArray(), ...n.toArray(), r].map((v) => +v.toFixed(4))); // for the colours
file.pack(path.join(OUT, "alien-lamb-wardrobe.glb"));
console.log(`lamb: ${count} points, ${index.length / 3} triangles, ${puffs.length} puffs, up to ${(1000 * Math.max(...puff)).toFixed(0)} mm high`);
