// Leggings, socks and leg warmers sewn anew (tools/wardrobe/soft_legs.mjs): the embroidery stays on the knit, whole and in place, in every move.
import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import * as THREE from "three";
import { MeshBVH } from "three-mesh-bvh";
import { onTop, sewn } from "../components/snow360ClothesFit.js";
import { openGlb } from "../tools/character/control_rig/glb.mjs";
import { friend } from "../tools/wardrobe/cut_cloth.mjs";

const FRIENDS = ["cat", "bear", "penguin"], EMBROIDERED = ["strawberry-leggings", "sweet-treats-leggings", "sleepy-sky-leggings", "bows-flowers-leggings"];
const KNITTED = ["pastel-leggings", "fishnet-tights", "knit-socks", "star-socks", "leg-warmers", "fluffy-cuff-warmers", "star-scrunch-warmers", "fluffy-ankle-cuffs"];

test("embroidery goes exactly with the cloth it lies on", () => {
  // A strip of cloth, bent more and more by a second bone from left to right, with a small flat patch across a spot where that changes.
  const n = 21, position = [], index = [], lists = []; for (let i = 0; i < n; i++) for (const y of [0.4, 0.5]) { const x = i / 100, k = i / (n - 1); position.push(x, y, 0.3); lists.push([["Bone_001", 1 - k], ["Bone_010", k]].filter(([, w]) => w)); }
  for (let i = 0; i + 1 < n; i++) index.push(2 * i, 2 * i + 2, 2 * i + 1, 2 * i + 1, 2 * i + 2, 2 * i + 3); const cloth = index.length, first = position.length / 3;
  for (const [x, y] of [[0.083, 0.44], [0.117, 0.44], [0.117, 0.46], [0.083, 0.46]]) { position.push(x, y, 0.3015); lists.push([["Bone_001", 1]]); } index.push(first, first + 1, first + 2, first, first + 2, first + 3);
  const surface = { position: Float32Array.from(position), index: Uint32Array.from(index), lists }, [now] = sewn([{ ...surface, flat: index.slice(cloth) }]);
  for (let i = first; i < lists.length; i++) assert.ok(Math.abs((new Map(now[i]).get("Bone_010") || 0) - position[3 * i] / 0.2) < 1e-3, `point ${i - first} of the patch bends like the cloth below`);
  assert.deepEqual(now.slice(0, first), sewn([{ ...surface, index: surface.index.slice(0, cloth) }])[0].slice(0, first), "the cloth itself stays as it was");
});

test("where the cloth is moved outwards, embroidery moves exactly as far", () => {
  // One large triangle of cloth of which only one corner moves; a patch in its middle has to go a third of that way.
  const position = Float32Array.from([0, 0.4, 0.3, 0.09, 0.4, 0.3, 0, 0.49, 0.3, 0.029, 0.429, 0.3015, 0.031, 0.429, 0.3015, 0.03, 0.432, 0.3015]), surface = { position, index: Uint32Array.from([0, 1, 2, 3, 4, 5]), flat: [3, 4, 5] };
  const moved = Float32Array.from(position); moved[2] += 0.009; onTop([surface], [moved]);
  for (const i of [3, 4, 5]) { const share = 1 - position[3 * i] / 0.09 - (position[3 * i + 1] - 0.4) / 0.09; assert.ok(Math.abs(moved[3 * i + 2] - 0.3015 - 0.009 * share) < 1e-5, `point ${i} stays above the cloth`); }
  assert.deepEqual([...moved.slice(0, 2)], [...position.slice(0, 2)]); const plain = Float32Array.from(position); assert.equal(onTop([{ position, index: surface.index }], [plain])[0], plain, "clothes without embroidery are left alone");
});

// 1.6 mm above the knit, in the sharp folds beside a tail up to twice as far.
test("embroidered leggings: every motif lies just above the knit, on all friends", () => {
  for (const id of EMBROIDERED) for (const who of FRIENDS) {
    const { g, acc } = openGlb(`public/models/${id}-${who}.glb`), node = g.nodes.find((q) => q.mesh !== undefined), at = friend().dequant(g, acc, g.skins[node.skin]), knit = [], corner = [], patch = [];
    for (const q of g.meshes[node.mesh].primitives) { const p = acc(q.attributes.POSITION), v = Array.from({ length: p.length / 3 }, (_, i) => new THREE.Vector3().fromArray(p, 3 * i).applyMatrix4(at)); if (g.materials[q.material].extras?.patch) patch.push(...v); else { const base = knit.length; knit.push(...v); for (const i of acc(q.indices)) corner.push(base + i); } }
    assert.ok(patch.length > 300, `${id}-${who} has embroidery`);
    const tree = new MeshBVH(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(Float32Array.from(knit.flatMap((p) => p.toArray())), 3)).setIndex(corner));
    for (const p of patch) { const { distance } = tree.closestPointToPoint(p); assert.ok(distance > 0.0004 && distance < 0.0034, `${id}-${who}: a motif is ${(1000 * distance).toFixed(1)} mm off the knit`); }
  }
});

test("new legwear is no heavier than a photo and keeps its fluff short enough for shorts and boots", () => {
  for (const id of [...EMBROIDERED, ...KNITTED]) for (const who of FRIENDS) {
    const file = `public/models/${id}-${who}.glb`, { g } = openGlb(file); assert.ok(fs.statSync(file).size < 1e6, `${file} is small enough for phones`);
    for (const m of g.materials) if (m.extras?.fur) assert.ok(m.pbrMetallicRoughness.baseColorTexture && m.extras.fur.length <= 0.03, `${file}: ${m.name}`);
  }
});

test("only the two stars are plush: no scraps of the older cloth are left behind", () => {
  for (const id of ["star-socks", "fluffy-cuff-warmers", "star-scrunch-warmers", "fluffy-ankle-cuffs"]) for (const who of FRIENDS) {
    const { g, acc } = openGlb(`public/models/${id}-${who}.glb`), node = g.nodes.find((n) => n.mesh !== undefined), at = friend().dequant(g, acc, g.skins[node.skin]), of = new Map(), group = [], root = (i) => (group[i] === i ? i : (group[i] = root(group[i]))), plush = g.meshes[node.mesh].primitives.filter((p) => /Plush/.test(g.materials[p.material].name)); assert.ok(plush.length, id);
    for (const p of plush) { const places = acc(p.attributes.POSITION), ids = Array.from({ length: places.length / 3 }, (_, i) => { const key = new THREE.Vector3().fromArray(places, 3 * i).applyMatrix4(at).toArray().map((x) => Math.round(x * 5e3)).join(); if (!of.has(key)) { of.set(key, group.length); group.push(group.length); } return of.get(key); }), index = acc(p.indices); for (let t = 0; t < index.length; t += 3) for (const k of [1, 2]) group[root(ids[index[t]])] = root(ids[index[t + k]]); }
    assert.equal(new Set(group.map((_, i) => root(i))).size, 2, `${id}-${who}: one star on each leg`);
  }
});

/** The parts of a finished piece, in metres. */
const partsOf = (id, who) => { const { g, acc } = openGlb(`public/models/${id}-${who}.glb`), node = g.nodes.find((n) => n.mesh !== undefined), at = friend().dequant(g, acc, g.skins[node.skin]), v = new THREE.Vector3(); return g.meshes[node.mesh].primitives.map((q) => { const p = acc(q.attributes.POSITION), out = new Float32Array(p.length); for (let i = 0; i < p.length; i += 3) v.fromArray(p, i).applyMatrix4(at).toArray(out, i); return { name: g.materials[q.material].name, p: out, index: Uint32Array.from(acc(q.indices)) }; }); };

test("behind the tail the leggings are one cloth: the piece there is sewn on without a gap", () => {
  for (const id of ["pastel-leggings", "fishnet-tights", ...EMBROIDERED]) for (const who of FRIENDS) {
    const edges = new Map(); let all = 0;
    for (const { name, p, index } of partsOf(id, who)) if (!/Motifs|Seam/.test(name)) { const key = (i) => [0, 1, 2].map((c) => Math.round(p[3 * i + c] * 8000)).join(); for (let t = 0; t < index.length; t += 3) for (let k = 0; k < 3; k++) { const a = index[t + k]; if (p[3 * a + 1] < 0.22 || p[3 * a + 1] > 0.34 || p[3 * a + 2] > -0.12) continue; all++; edges.set(`${key(a)}_${key(index[t + ((k + 1) % 3)])}`, 1); } }
    const open = [...edges.keys()].filter((e) => !edges.has(e.split("_").reverse().join("_"))).length; assert.ok(open < 0.06 * all, `${id}-${who}: ${open} of ${all} edges are open`);
  }
});

test("the cuff of a sock lies over the sock all round the leg", () => {
  const ray = new THREE.Ray(), tree = (list) => { const p = [], index = []; for (const q of list) { for (const i of q.index) index.push(i + p.length / 3); p.push(...q.p); } return new MeshBVH(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(Float32Array.from(p), 3)).setIndex(index)); };
  for (const id of ["knit-socks", "star-socks"]) for (const who of FRIENDS) { const parts = partsOf(id, who), [cuff, sock] = [tree(parts.filter((q) => /Cuff/.test(q.name))), tree(parts.filter((q) => /Hearts|Jersey|Rib/.test(q.name) && !/Cuff/.test(q.name)))];
    for (let k = 0; k < 24; k++) { const a = (k / 24) * 2 * Math.PI; if (Math.sin(a) < -0.5) continue; ray.origin.set(0.145, 0.124, 0.05); ray.direction.set(Math.sin(a), 0, Math.cos(a)); const far = (t) => Math.max(0, ...t.raycast(ray, THREE.DoubleSide).map((h) => h.distance)), over = far(cuff) - far(sock); assert.ok(over > 0.002, `${id}-${who}, ${k * 15} degrees: ${(1000 * over).toFixed(1)} mm`); } }
});
