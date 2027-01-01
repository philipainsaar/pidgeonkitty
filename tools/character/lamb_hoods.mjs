// Hoods and a helmet for the lamb: node tools/character/lamb_hoods.mjs [--out <folder>]
//
// The lamb has the bear's head, but its ears come out at the sides, so what has holes on top for a bear's ears needs another shape:
//   Rainbow Hood                  the penguin's closed one, in the lamb's wardrobe file
//   Panda Hood                    the same shape in the Panda's white and black cloth
//   cherry-chalet-balaclava-lamb  the penguin's closed one
//   aqua-velocity-helmet-lamb     the bear's, with both ear holes closed
// A hood of the penguin keeps its distance to the head: each point moves as far in or out as the two heads differ there.
// Everything else of the bear fits as it is. Run it after make_lamb.mjs (it always starts from the files of the penguin and the bear), then split_friends.mjs.
import path from "node:path";
import * as THREE from "three";
import { MeshBVH } from "three-mesh-bvh";
import { REPO, openCharacter, openGlb } from "./control_rig/glb.mjs";
import { partsOf } from "./body_parts.mjs";

const V = (...a) => new THREE.Vector3(...a), at = process.argv.indexOf("--out"), MODELS = path.join(REPO, "public/models"), OUT = at > 0 ? path.resolve(process.argv[at + 1]) : MODELS;
const PLAIN = [0.184, 0.848, 0.055]; // turquoise without a pattern in the helmet's picture: the middle and how wide
const MID = V(0, 1.1, 0), ROWS = 46, TURNS = 90; // the head as seen from its middle: 4 degrees apart, from straight up down to the neck
const open = { lamb: openCharacter("alien-lamb"), penguin: openCharacter("alien-penguin") };

// ---- the two heads -------------------------------------------------------------------------------------------------
/** How far the head reaches in every direction, without ears, and without the place where the antennas stand. */
function headOf({ g, acc, dequant, bodyNode }) {
  const [part] = g.meshes[bodyNode.mesh].primitives, to = dequant(g, acc, g.skins[bodyNode.skin]), list = acc(part.attributes.POSITION), index = Array.from(acc(part.indices));
  const points = Array.from({ length: list.length / 3 }, (_, i) => V().fromArray(list, 3 * i).applyMatrix4(to)), { partOf } = partsOf(points, index), faces = [];
  for (let t = 0; t < index.length; t += 3) if ([0, 1, 2].every((k) => partOf[index[t + k]].name === "body")) faces.push(index[t], index[t + 1], index[t + 2]);
  const geometry = new THREE.BufferGeometry(); geometry.setAttribute("position", new THREE.BufferAttribute(Float32Array.from(points.flatMap((p) => p.toArray())), 3)); geometry.setIndex(faces);
  const tree = new MeshBVH(geometry, { indirect: true }), far = new Float64Array(ROWS * TURNS).fill(NaN);
  for (let r = 0; r < ROWS; r++) for (let a = 0; a < TURNS; a++) { const hit = tree.raycastFirst(new THREE.Ray(MID, wayOf(r, a)), THREE.DoubleSide); if (hit && hit.distance < 0.75 && !(hit.point.y > 1.3 && Math.abs(hit.point.x) < 0.24 && Math.abs(hit.point.z - 0.07) < 0.12)) far[r * TURNS + a] = hit.distance; }
  return far;
}
function wayOf(r, a) { const low = (r / (ROWS - 1)) * Math.PI, turn = (a / TURNS) * 2 * Math.PI; return V(Math.sin(low) * Math.sin(turn), Math.cos(low), Math.sin(low) * Math.cos(turn)); }
const heads = { lamb: headOf(open.lamb), penguin: headOf(open.penguin) };
/** Where the lamb's head is wider than the penguin's. Holes (under antennas, the neck) are filled from what is around them, and all of it is soft. */
const wider = (() => {
  let now = heads.lamb.map((far, i) => far - heads.penguin[i]); const known = now.map((v) => (Number.isNaN(v) || Math.abs(v) > 0.16 ? 0 : 1)); now = now.map((v, i) => (known[i] ? v : 0));
  for (let round = 0; round < 260; round++) {
    const next = now.slice();
    for (let r = 0; r < ROWS; r++) for (let a = 0; a < TURNS; a++) {
      const i = r * TURNS + a; if (known[i] && round >= 6) continue;
      const near = [[r, a + 1], [r, a + TURNS - 1], [Math.max(0, r - 1), a], [Math.min(ROWS - 1, r + 1), a]].map(([y, x]) => now[y * TURNS + (x % TURNS)]);
      next[i] = 0.5 * now[i] + 0.125 * (near[0] + near[1] + near[2] + near[3]);
    }
    now = next;
  }
  return now;
})();
function widerAt(way) {
  const r = (Math.acos(Math.max(-1, Math.min(1, way.y))) / Math.PI) * (ROWS - 1), a = ((Math.atan2(way.x, way.z) / (2 * Math.PI) + 1) % 1) * TURNS, r0 = Math.min(ROWS - 2, Math.floor(r)), a0 = Math.floor(a), kr = r - r0, ka = a - a0;
  const read = (y, x) => wider[y * TURNS + (x % TURNS)]; return (1 - kr) * ((1 - ka) * read(r0, a0) + ka * read(r0, a0 + 1)) + kr * ((1 - ka) * read(r0 + 1, a0) + ka * read(r0 + 1, a0 + 1));
}
/** A place on or above the penguin's head, taken to the lamb's. */
const moved = (p) => { const way = V().subVectors(p, MID), far = way.length(); way.divideScalar(far || 1); return p.clone().addScaledVector(way, widerAt(way)); };
function turned(p, n) { // the surface turns with it
  const side = V(1, 0, 0).cross(n).lengthSq() > 0.01 ? V(1, 0, 0).cross(n).normalize() : V(0, 1, 0).cross(n).normalize(), up = V().crossVectors(n, side), here = moved(p), e = 0.004;
  return moved(p.clone().addScaledVector(side, e)).sub(here).cross(moved(p.clone().addScaledVector(up, e)).sub(here)).normalize();
}

// ---- writing -------------------------------------------------------------------------------------------------------
const pad = (list, Type, whole) => { const out = new Type((4 * list.length) / 3); for (let i = 0; i < list.length / 3; i++) for (let c = 0; c < 3; c++) out[4 * i + c] = Math.round(whole * Math.max(-1, Math.min(1, list[3 * i + c]))); return out; };
function writePlaces({ g, add }, attributes, points, normals, back) {
  const own = points.flatMap((p) => p.clone().applyMatrix4(back).toArray()), fits = own.every((v) => Math.abs(v) <= 1);
  attributes.POSITION = fits ? add(pad(own, Int16Array, 32767), "VEC3", { target: 34962, normalized: true, stride: 8 }) : add(Float32Array.from(own), "VEC3", { target: 34962, bounds: true });
  if (fits) for (const [name, pick] of [["min", Math.min], ["max", Math.max]]) g.accessors[attributes.POSITION][name] = [0, 1, 2].map((c) => Math.round(32767 * own.reduce((m, v, i) => (i % 3 === c ? pick(m, v) : m), own[c])));
  attributes.NORMAL = add(pad(normals.flatMap((n) => n.clone().transformDirection(back).toArray()), Int8Array, 127), "VEC3", { target: 34962, normalized: true, stride: 4 });
}
const readPart = ({ acc }, part, to) => {
  const p = acc(part.attributes.POSITION), n = acc(part.attributes.NORMAL), many = p.length / 3;
  return { points: Array.from({ length: many }, (_, i) => V().fromArray(p, 3 * i).applyMatrix4(to)), normals: Array.from({ length: many }, (_, i) => V().fromArray(n, 3 * i).transformDirection(to)) };
};

// ---- Rainbow Hood and Panda Hood: inside the wardrobe file ---------------------------------------------------------
const { lamb, penguin } = open;
const nodeOf = (file, name) => file.g.nodes.find((node) => node.name === name), hood = nodeOf(penguin, "Rainbow_Hood"), hoodToRest = penguin.dequant(penguin.g, penguin.acc, penguin.g.skins[hood.skin]);
const pieces = penguin.g.meshes[hood.mesh].primitives.map((source) => {
  const { points, normals } = readPart(penguin, source, hoodToRest), { TEXCOORD_0: uv, COLOR_0: light } = source.attributes;
  return { name: penguin.g.materials[source.material].name, old: points, points: points.map(moved), normals: points.map((p, i) => turned(p, normals[i])), uv: Float32Array.from(penguin.acc(uv)), index: Uint32Array.from(penguin.acc(source.indices)), light: light === undefined ? null : [Float32Array.from(penguin.acc(light)), penguin.g.accessors[light].type] };
});
function wearHood(name, parts) {
  const node = nodeOf(lamb, name), { primitives } = lamb.g.meshes[node.mesh], skin = lamb.g.skins[node.skin], head = skin.joints.findIndex((j) => lamb.g.nodes[j].name === "Bone_014"), back = lamb.dequant(lamb.g, lamb.acc, skin).invert();
  if (primitives.length !== parts.length) throw new Error(`${name} has other parts now`);
  primitives.forEach((part, k) => {
    const { points, normals, uv, index, light } = parts[k], many = points.length, all = (v) => Uint8Array.from({ length: 4 * many }, (_, i) => (i % 4 ? 0 : v)); part.attributes = {};
    writePlaces(lamb, part.attributes, points, normals, back);
    part.attributes.TEXCOORD_0 = lamb.add(uv, "VEC2", { target: 34962 });
    if (light) part.attributes.COLOR_0 = lamb.add(light[0], light[1], { target: 34962 });
    part.attributes.JOINTS_0 = lamb.add(all(head), "VEC4", { target: 34962, stride: 4 });
    part.attributes.WEIGHTS_0 = lamb.add(all(255), "VEC4", { target: 34962, normalized: true, stride: 4 });
    part.indices = lamb.add(index, "SCALAR", { target: 34963 });
    console.log(name, lamb.g.materials[part.material].name, many, "points");
  });
}
wearHood("Rainbow_Hood", pieces);
/** The Panda's picture has one large piece of white cloth and one of black. The white is laid over the hood from the top, to and fro as it is not that large; on plain cloth nobody sees where it turns. */
const WHITE = { u: 0.197, v: 0.07, wide: 0.115, high: 0.28, dense: 0.34 }, BLACK = { u: 0.3, v: 0.56, size: 0.2 };
const fro = (x, long) => { const k = (((x / long) % 2) + 2) % 2; return long * (k > 1 ? 2 - k : k); };
const panda = pieces.map(({ name, old, ...one }) => {
  const uv = new Float32Array(2 * old.length);
  old.forEach((p, i) => {
    const way = V().subVectors(p, MID), low = Math.acos(way.y / way.length()), turn = Math.atan2(way.x, way.z);
    if (name === "RainbowHood_Quilt") { uv[2 * i] = WHITE.u + fro(0.5 * WHITE.wide + WHITE.dense * low * Math.sin(turn), WHITE.wide); uv[2 * i + 1] = WHITE.v + fro(0.5 * WHITE.high + WHITE.dense * low * Math.cos(turn), WHITE.high); }
    else { uv[2 * i] = BLACK.u + fro(0.3 * p.x + 0.3, BLACK.size); uv[2 * i + 1] = BLACK.v + fro(0.3 * p.y, 0.6 * BLACK.size); }
  });
  return { ...one, uv };
});
const starts = panda.map((_, k) => panda.slice(0, k).reduce((sum, { points }) => sum + points.length, 0));
wearHood("Panda_Hood", [{ points: panda.flatMap(({ points }) => points), normals: panda.flatMap(({ normals }) => normals), uv: Float32Array.from(panda.flatMap(({ uv }) => [...uv])), index: Uint32Array.from(panda.flatMap(({ index }, k) => [...index].map((i) => i + starts[k]))), light: null }]);
lamb.pack(path.join(OUT, "alien-lamb-wardrobe.glb"));

// ---- the knitted balaclava -----------------------------------------------------------------------------------------
{
  const file = openGlb(path.join(MODELS, "cherry-chalet-balaclava-penguin.glb")), { g, acc } = file;
  for (const node of g.nodes) if (node.mesh !== undefined) for (const part of g.meshes[node.mesh].primitives) {
    const to = penguin.dequant(g, acc, g.skins[node.skin]), { points, normals } = readPart(file, part, to);
    writePlaces(file, part.attributes, points.map(moved), points.map((p, i) => turned(p, normals[i])), to.clone().invert()); node.extras.wardrobeCharacter = "AlienLamb";
  }
  file.pack(path.join(OUT, "cherry-chalet-balaclava-lamb.glb"));
}

// ---- the racing helmet: both ear holes closed ----------------------------------------------------------------------
{
  const file = openGlb(path.join(MODELS, "aqua-velocity-helmet-bear.glb")), { g, acc, add } = file, node = g.nodes.find((one) => one.mesh !== undefined), to = lamb.dequant(g, acc, g.skins[node.skin]); node.extras.wardrobeCharacter = "lamb";
  g.meshes[node.mesh].primitives.forEach((part, k) => {
    const { points, normals } = readPart(file, part, to), index = Array.from(acc(part.indices)), uv = Array.from(acc(part.attributes.TEXCOORD_0)), joints = Array.from(acc(part.attributes.JOINTS_0)), weights = Array.from(acc(part.attributes.WEIGHTS_0));
    for (const rim of holesIn(points, index)) {
      const mid = rim.reduce((sum, i) => sum.add(points[i]), V()).divideScalar(rim.length); if (Math.abs(mid.x) < 0.27 || mid.y < 1.2) continue; // those for the antennas stay
      const out = V(); rim.forEach((i, n) => out.add(V().subVectors(points[i], mid).cross(V().subVectors(points[rim[(n + 1) % rim.length]], mid)))); out.normalize(); if (out.dot(V().subVectors(mid, MID)) * (k ? -1 : 1) < 0) out.negate();
      // Rings from the rim to the middle; the patch is arched like the shell around it.
      const RINGS = 7, side = V(0, 0, 1).cross(out).normalize(), up = V().crossVectors(out, side), arch = 0.2 * Math.sqrt(rim.reduce((most, i) => Math.max(most, points[i].distanceToSquared(mid)), 0)), rows = [rim.map((i) => i)];
      const put = (p, n, way, far) => { points.push(p); normals.push(n); const [u, v, r] = k ? [0.5, 0.5, 0.02] : PLAIN; uv.push(u + r * far * way.x, v + r * far * way.y); for (let c = 0; c < 4; c++) { joints.push(joints[4 * rim[0] + c]); weights.push(weights[4 * rim[0] + c]); } return points.length - 1; };
      const ways = rim.map((i) => { const d = V().subVectors(points[i], mid); return new THREE.Vector2(d.dot(side), d.dot(up)).normalize(); }), edge = rim.map((i) => normals[i]);
      for (let ring = 0; ring < RINGS; ring++) { // the first lies on the rim, with its own place in the picture
        const far = 1 - ring / RINGS; rows.push(rim.map((i, n) => put(mid.clone().lerp(points[i], far).addScaledVector(out, arch * (1 - far * far) * (k ? 0.9 : 1)), out.clone().multiplyScalar(1).lerp(V().addScaledVector(side, ways[n].x).addScaledVector(up, ways[n].y), 0.38 * far).normalize(), ways[n], far)));
      }
      const last = put(mid.clone().addScaledVector(out, arch * (k ? 0.9 : 1)), out.clone(), new THREE.Vector2(), 0); void edge;
      const face = (a, b, c) => { const n = V().subVectors(points[b], points[a]).cross(V().subVectors(points[c], points[a])); index.push(...(n.dot(out) * (k ? -1 : 1) >= 0 ? [a, b, c] : [a, c, b])); };
      for (let ring = 1; ring < RINGS; ring++) for (let n = 0; n < rim.length; n++) { const m = (n + 1) % rim.length, [a, b, c, d] = [rows[ring][n], rows[ring][m], rows[ring + 1][n], rows[ring + 1][m]]; face(a, b, c); face(b, d, c); }
      for (let n = 0; n < rim.length; n++) face(rows[RINGS][n], rows[RINGS][(n + 1) % rim.length], last);
      console.log("helmet", k ? "lining" : "shell", "hole at", mid.toArray().map((v) => v.toFixed(2)).join(" "), rim.length, "edges");
    }
    writePlaces(file, part.attributes, points, normals, to.clone().invert());
    part.attributes.TEXCOORD_0 = add(Float32Array.from(uv), "VEC2", { target: 34962 });
    part.attributes.JOINTS_0 = add(Uint8Array.from(joints), "VEC4", { target: 34962, stride: 4 }); part.attributes.WEIGHTS_0 = add(Uint8Array.from(weights, (v) => Math.round(255 * v)), "VEC4", { target: 34962, normalized: true, stride: 4 });
    part.indices = add(Uint32Array.from(index), "SCALAR", { target: 34963 });
  });
  file.pack(path.join(OUT, "aqua-velocity-helmet-lamb.glb"));
}
/** Rims of a surface: closed rows of points whose edges belong to one triangle only. */
function holesIn(points, index) {
  const first = new Map(), same = points.map((p, i) => { const key = p.toArray().map((v) => Math.round(5000 * v)).join(); if (!first.has(key)) first.set(key, i); return first.get(key); }), edges = new Map(), next = new Map(), rims = [];
  for (let t = 0; t < index.length; t += 3) for (let k = 0; k < 3; k++) { const a = same[index[t + k]], b = same[index[t + ((k + 1) % 3)]]; if (a !== b && !edges.delete(`${b} ${a}`)) edges.set(`${a} ${b}`, [a, b]); }
  for (const [a, b] of edges.values()) next.set(a, b);
  for (const start of [...next.keys()]) { const rim = []; let now = start; while (next.has(now)) { rim.push(now); const then = next.get(now); next.delete(now); now = then; } if (now === start && rim.length > 12) rims.push(rim); }
  return rims;
}
