/**
 * Real cloth on an older piece of clothing that has one painted picture: what new_cloth.mjs needs to take such a piece apart,
 * lay a pattern along it and write it again. Shape, fit and movement stay as they are: every point keeps its place, its bones and
 * its fits; only new points on straight cuts are added, exactly on the old cloth.
 */
import "../character/control_rig/quiet.mjs";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import sharp from "sharp"; // comes with Next.js
import * as THREE from "three";
import { MeshBVH } from "three-mesh-bvh";
import { REPO, openCharacter, openGlb } from "../character/control_rig/glb.mjs";
import { LINEAR, clamp, fabric } from "./outfit_kit.mjs";

export const V = (x, y, z) => new THREE.Vector3(x, y, z), MIDDLE = 0.02; // MIDDLE: the middle of the body, front to back (metres, front = +z)
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export const linear = (hex) => [1, 3, 5].map((i) => { const c = parseInt(hex.slice(i, i + 2), 16) / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });

/** Finished fabrics are kept for the next time: a fabric is only made again when its photo, its numbers or outfit_kit.mjs change. */
const STORE = path.join(os.tmpdir(), "snow360-cloth"), KIT = fs.readFileSync(new URL("./outfit_kit.mjs", import.meta.url));
export async function cloth(photo, { bright, metal, ...settings }) { // bright: how much lighter than its photo, because the game's light makes colours duller
  if (bright) { const { data, info } = await sharp(path.join(REPO, "art/wardrobe_prints", photo)).removeAlpha().resize(256, 256).raw().toBuffer({ resolveWithObject: true }), sum = [0, 0, 0]; data.forEach((v, i) => { sum[i % 3] += LINEAR[v] / (info.width * info.height); }); settings.colour = sum.map((v, k) => +(v * [bright].flat()[k % [bright].flat().length]).toFixed(5)); }
  const key = crypto.createHash("sha1").update(KIT).update(fs.readFileSync(path.join(REPO, "art/wardrobe_prints", photo))).update(JSON.stringify(metal ? { ...settings, metal } : settings)).digest("hex").slice(0, 20), at = (k) => path.join(STORE, `${key}_${k}`), parts = ["map", "normal", "orm"];
  if (fs.existsSync(at("size.json"))) return { ...Object.fromEntries(parts.map((k) => [k, fs.readFileSync(at(k))])), ...JSON.parse(fs.readFileSync(at("size.json"))) };
  const made = await fabric(photo, settings);
  if (metal) { const { data, info } = await sharp(made.orm).removeAlpha().raw().toBuffer({ resolveWithObject: true }); for (let i = 2; i < data.length; i += 3) data[i] = Math.round(255 * metal); made.orm = await sharp(data, { raw: info }).webp({ quality: 80, effort: 6, smartSubsample: true }).toBuffer(); }
  fs.mkdirSync(STORE, { recursive: true }); for (const k of parts) fs.writeFileSync(at(k), made[k]); fs.writeFileSync(at("size.json"), JSON.stringify({ wide: made.wide, tall: made.tall })); return made;
}
/** Groups of triangles that hang together. */
export function groups(cloth, list) { const of = weld(cloth.points), up = new Map(), root = (i) => { if (!up.has(i)) up.set(i, i); while (up.get(i) !== i) i = up.get(i); return i; }; for (const { c } of list) { up.set(root(of[c[0]]), root(of[c[1]])); up.set(root(of[c[1]]), root(of[c[2]])); } const all = new Map(); for (const t of list) { const k = root(of[t.c[0]]); (all.get(k) || all.set(k, []).get(k)).push(t); } return [...all.values()]; }

let cat = null;
/** The cat: its bones and body, in metres of the rest pose. */
export const friend = () => (cat ??= openCharacter("alien-cat"));

/** Shapes made for the older rig. All six friends and what they wear keep a small resting share of them and never change it (components/snow360PoseShapes.js). */
export const SETTLED = (name) => /^(Shoulder_Lift_|Wave_Round)/.test(name);
function restingShare() { const { g } = friend(), body = g.meshes.find((m, i) => m.extras?.targetNames?.some(SETTLED) && g.nodes.some((n) => n.mesh === i && n.name.startsWith("QuadMesh"))); return Object.fromEntries(body.extras.targetNames.map((name, i) => [name, body.weights?.[i] ?? 0]).filter(([name]) => SETTLED(name))); }

/**
 * Opens a file with one mesh. points carry everything they had; tris: { c: three points, kind, piece, part }. kindOf(red, green, blue, part) names a colour of the old picture, or of the points where a part has no picture.
 * many: the file may have several cloths already (part: the number of the cloth).
 * settled: builds the resting share of the friends' older shapes (SETTLED) into the cloth, so that sewn() can leave these shapes out.
 */
export async function takeApart(file, kindOf, { many = false, settled = false } = {}) {
  const f = openGlb(file), { g, acc, bin } = f, node = g.nodes.find((n) => n.mesh !== undefined), mesh = g.meshes[node.mesh], [primitive] = mesh.primitives;
  if (mesh.primitives.length > 1 && !many) throw new Error(`${file}: has more than one cloth already. This needs the older file.`);
  const at = friend().dequant(g, acc, g.skins[node.skin]) || new THREE.Matrix4(), names = g.skins[node.skin].joints.map((j) => g.nodes[j].name), points = [], tris = [];
  for (const [part, q] of mesh.primitives.entries()) {
    const count = g.accessors[q.attributes.POSITION].count, first = points.length, lists = Object.fromEntries(Object.entries(q.attributes).map(([k, i]) => [k, acc(i)])), targets = (q.targets || []).map((t) => Object.fromEntries(Object.entries(t).map(([k, i]) => [k, acc(i)])));
    const row = (list, i) => Array.from(list.subarray((i * list.length) / count, ((i + 1) * list.length) / count));
    for (let i = 0; i < count; i++) points.push({
      raw: row(lists.POSITION, i), p: V(...row(lists.POSITION, i)).applyMatrix4(at), n: row(lists.NORMAL, i), uv: lists.TEXCOORD_0 ? row(lists.TEXCOORD_0, i) : [0, 0],
      bones: row(lists.JOINTS_0, i).map((b, k) => [b, lists.WEIGHTS_0[4 * i + k]]).filter(([, w]) => w > 0), morphs: targets.map((t) => Object.fromEntries(Object.entries(t).map(([k, l]) => [k, row(l, i)]))),
    });
    const material = g.materials[q.material].pbrMetallicRoughness.baseColorTexture; let seen;
    if (material) {
      const texture = g.textures[material.index], view = g.bufferViews[g.images[texture.extensions?.EXT_texture_webp?.source ?? texture.source].bufferView];
      const { data, info } = await sharp(Buffer.from(bin.subarray(view.byteOffset || 0, (view.byteOffset || 0) + view.byteLength))).removeAlpha().raw().toBuffer({ resolveWithObject: true }), whole = many ? (x) => x - Math.floor(x) : (x) => x;
      seen = (c, m) => { const s = m[0] + m[1] + m[2], [u, v] = [0, 1].map((k) => whole((m[0] * points[c[0]].uv[k] + m[1] * points[c[1]].uv[k] + m[2] * points[c[2]].uv[k]) / s)), o = 3 * (clamp(Math.floor(v * info.height), 0, info.height - 1) * info.width + clamp(Math.floor(u * info.width), 0, info.width - 1)); return [data[o], data[o + 1], data[o + 2]]; };
    } else { const own = lists.COLOR_0; seen = (c) => { const r = row(own, c[0] - first); return r.slice(0, 3).map((x) => Math.round(255 * x)); }; }
    const index = Array.from(acc(q.indices));
    for (let t = 0; t < index.length; t += 3) {
      const c = index.slice(t, t + 3).map((i) => i + first), votes = [[1, 1, 1], [4, 1, 1], [1, 4, 1], [1, 1, 4]].map((m) => kindOf(...seen(c, m), part));
      tris.push({ c, part, kind: votes.map((v) => [votes.filter((x) => x === v).length, v]).sort((a, b) => b[0] - a[0])[0][1] });
    }
  }
  if (settled) { const share = restingShare(), names = mesh.extras?.targetNames || []; for (const q of points) { names.forEach((name, t) => { const w = share[name], d = q.morphs[t]; if (!w || !d) return; d.POSITION?.forEach((x, k) => { q.raw[k] += w * x; }); d.NORMAL?.forEach((x, k) => { q.n[k] += w * x; }); q.morphs[t] = Object.fromEntries(Object.entries(d).map(([k, l]) => [k, l.map(() => 0)])); }); q.p = V(...q.raw).applyMatrix4(at); q.n = V(...q.n).normalize().toArray(); } }
  const cloth = { ...f, file, node, mesh, primitive, at, names, points, tris };
  const of = weld(points), up = Array.from({ length: Math.max(...of) + 1 }, (_, i) => i), root = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
  for (const { c } of tris) { up[root(of[c[0]])] = root(of[c[1]]); up[root(of[c[1]])] = root(of[c[2]]); }
  const pieces = new Map(); for (const t of tris) { const k = root(of[t.c[0]]); (pieces.get(k) || pieces.set(k, []).get(k)).push(t); }
  cloth.pieces = [...pieces.values()].sort((a, b) => b.length - a.length).map((list) => { const box = new THREE.Box3().setFromPoints(list.flatMap((t) => t.c.map((i) => points[i].p))), n = {}; for (const t of list) n[t.kind] = (n[t.kind] || 0) + 1; const piece = { tris: list, count: n, most: Object.entries(n).sort((a, b) => b[1] - a[1])[0][0], middle: box.getCenter(V(0, 0, 0)), size: box.getSize(V(0, 0, 0)) }; for (const t of list) t.piece = piece; return piece; });
  return cloth;
}

/**
 * Moves the pattern of these triangles so that its seams cut through as few motifs as possible. motif(x, y): how much of a motif (0 to 1) is at this place of the photo (0 to 1).
 * An edge is a seam when the cloth goes on behind it with another part of the pattern. under: [[place, radius], ...] buttons and the like, below which no motif should disappear halfway. Returns how much of the seams lies on a motif, before and after.
 */
export function quietSeams(cloth, list, { wide, tall }, motif, { same = () => true, steps = 40, under = [] } = {}) {
  const of = weld(cloth.points), mine = new Set(list), beside = new Map(), key = (a, b) => (a < b ? `${a}_${b}` : `${b}_${a}`); for (const t of cloth.tris) if (same(t)) t.c.forEach((i, k) => { const e = key(of[i], of[t.c[(k + 1) % 3]]); (beside.get(e) || beside.set(e, []).get(e)).push([t, k]); });
  const spots = []; for (const pair of beside.values()) { if (pair.length !== 2) continue; const [[a, i], [b, j]] = pair; if (!mine.has(a) && !mine.has(b)) continue; const apart = mine.has(a) && mine.has(b) && a.uv && b.uv && Math.hypot(a.uv[i][0] - b.uv[(j + 1) % 3][0], a.uv[i][1] - b.uv[(j + 1) % 3][1]) < 0.002; if (apart) continue;
    for (const [t, k] of pair) if (mine.has(t)) { const [p, q] = [t.uv[k], t.uv[(k + 1) % 3]], long = Math.hypot(p[0] - q[0], p[1] - q[1]), n = Math.max(1, Math.round(long / 0.006)); for (let s = 0; s < n; s++) { const f = (s + 0.5) / n; spots.push([(p[0] + f * (q[0] - p[0])) / wide, -(p[1] + f * (q[1] - p[1])) / tall]); } } }
  const A = new THREE.Triangle(), near = V(0, 0, 0), k3 = V(0, 0, 0); for (const [p, r] of under) for (const t of list) { A.set(...t.c.map((i) => cloth.points[i].p)); if (A.closestPointToPoint(p, near).distanceTo(p) > 1.4 * r) continue; for (let x = -1; x <= 1; x += 0.25) for (let y = -1; y <= 1; y += 0.25) { // a round field of places around the button, on this triangle
    const n = A.getNormal(V(0, 0, 0)), a = V(0, 1, 0).addScaledVector(n, -n.y).normalize(), q = p.clone().addScaledVector(n, A.a.clone().sub(p).dot(n)).addScaledVector(a, 1.4 * r * x).addScaledVector(a.clone().cross(n), 1.4 * r * y); if (Math.hypot(x, y) > 1 || !A.containsPoint(q)) continue; A.getBarycoord(q, k3); const uv = [0, 1].map((c) => k3.x * t.uv[0][c] + k3.y * t.uv[1][c] + k3.z * t.uv[2][c]); for (let i = 0; i < 3; i++) spots.push([uv[0] / wide, -uv[1] / tall]); } }
  if (!spots.length) return [0, 0]; const cost = (a, b) => { let s = 0; for (const [x, y] of spots) s += motif(x + a, y + b); return s / spots.length; }, was = cost(0, 0); let best = [was, 0, 0];
  for (let i = 0; i < steps; i++) for (let j = 0; j < steps; j++) { const c = cost(i / steps, j / steps); if (c < best[0]) best = [c, i / steps, j / steps]; }
  for (const t of list) for (const at of ["uv", "uv1"]) if (t[at]) t[at] = t[at].map(([x, y]) => [x + best[1] * wide, y - best[2] * tall]); return [was, best[0]];
}

/** Which points lie at the same place: a number per point. */
export const weld = (points) => { const ids = new Map(); return points.map(({ p }) => { const key = p.toArray().map((x) => Math.round(x * 20000)).join(); if (!ids.has(key)) ids.set(key, ids.size); return ids.get(key); }); };
/** The point between a and b, with everything it has. */
export const mix = (a, b, t) => {
  const bones = new Map(); for (const [q, s] of [[a, 1 - t], [b, t]]) for (const [bone, w] of q.bones) bones.set(bone, (bones.get(bone) || 0) + s * w);
  const best = [...bones].sort((x, y) => y[1] - x[1]).slice(0, 4), sum = best.reduce((s, [, w]) => s + w, 0), blend = (x, y) => x.map((v, i) => v + (y[i] - v) * t);
  return { ...(a.arm === undefined ? {} : { arm: a.arm + (b.arm - a.arm) * t }), ...(a.sky === undefined ? {} : { sky: a.sky + (b.sky - a.sky) * t }), raw: blend(a.raw, b.raw), p: a.p.clone().lerp(b.p, t), n: blend(a.n, b.n), uv: blend(a.uv, b.uv), bones: best.map(([bone, w]) => [bone, w / sum]), morphs: a.morphs.map((m, k) => Object.fromEntries(Object.keys(m).map((name) => [name, blend(m[name], b.morphs[k][name])]))) };
};
/** Cuts the triangles for which `which` is true along the line where `field` (a number per point) is 0, so that a seam there is a clean line. Edges that reach further than `far` stay whole. */
export function cutAlong(cloth, field, { far = Infinity, which = () => true } = {}) {
  const { points } = cloth, next = [], made = new Map(), side = (i) => (Math.abs(field[i]) < 0.02 ? 0 : Math.sign(field[i])), crossed = (a, b) => side(a) * side(b) < 0 && Math.abs(field[a]) < far && Math.abs(field[b]) < far;
  const of = weld(points), between = (a, b) => { const key = a < b ? `${a}_${b}` : `${b}_${a}`; if (!made.has(key)) { const [x, y] = a < b ? [a, b] : [b, a]; made.set(key, points.length); points.push(mix(points[x], points[y], field[x] / (field[x] - field[y]))); field.push(0); } return made.get(key); };
  // a neighbour that is not cut itself would leave a tiny gap: everything that shares a cut edge is cut there too
  const edge = (a, b) => { const [x, y] = [of[a], of[b]]; return x < y ? `${x}_${y}` : `${y}_${x}`; }, open = new Set(); for (const t of cloth.tris) if (which(t)) for (let k = 0; k < 3; k++) if (crossed(t.c[k], t.c[(k + 1) % 3])) open.add(edge(t.c[k], t.c[(k + 1) % 3]));
  for (const t of cloth.tris) {
    const { c } = t, cuts = [0, 1, 2].filter((k) => crossed(c[k], c[(k + 1) % 3]) && open.has(edge(c[k], c[(k + 1) % 3])));
    if (!cuts.length) next.push(t);
    else if (cuts.length === 1) { const [k] = cuts, [a, b, d] = [c[k], c[(k + 1) % 3], c[(k + 2) % 3]], m = between(a, b); next.push({ ...t, c: [a, m, d] }, { ...t, c: [m, b, d] }); }
    else { const k = [0, 1, 2].find((k) => cuts.includes(k) && cuts.includes((k + 2) % 3)), [a, b, d] = [c[k], c[(k + 1) % 3], c[(k + 2) % 3]], m = between(a, b), q = between(a, d); next.push({ ...t, c: [a, m, q] }, { ...t, c: [m, b, d] }, { ...t, c: [m, d, q] }); }
  }
  cloth.tris = next;
}

/** Makes the triangles for which `which` is true finer (each edge gets a point in its middle), so that a round line can be cut into them. The shape stays the same. */
export function finer(cloth, which) {
  const { points } = cloth, of = weld(points), edge = (a, b) => { const [x, y] = [of[a], of[b]]; return x < y ? `${x}_${y}` : `${y}_${x}`; }, split = new Set(), made = new Map(), next = [];
  for (const t of cloth.tris) if (which(t)) for (let k = 0; k < 3; k++) split.add(edge(t.c[k], t.c[(k + 1) % 3]));
  const half = (a, b) => { const key = a < b ? `${a}_${b}` : `${b}_${a}`; if (!made.has(key)) { made.set(key, points.length); points.push(mix(points[Math.min(a, b)], points[Math.max(a, b)], 0.5)); } return made.get(key); };
  for (const t of cloth.tris) {
    const { c } = t, m = [0, 1, 2].map((k) => split.has(edge(c[k], c[(k + 1) % 3]))), n = m.filter(Boolean).length, put = (...l) => next.push(...l.map((c) => ({ ...t, c })));
    if (!n) next.push(t);
    else if (n === 3) { const [x, y, z] = [half(c[0], c[1]), half(c[1], c[2]), half(c[2], c[0])]; put([c[0], x, z], [x, c[1], y], [z, y, c[2]], [x, y, z]); }
    else if (n === 1) { const k = m.indexOf(true), [a, b, d] = [c[k], c[(k + 1) % 3], c[(k + 2) % 3]], x = half(a, b); put([a, x, d], [x, b, d]); }
    else { const k = (m.indexOf(false) + 1) % 3, [a, b, d] = [c[k], c[(k + 1) % 3], c[(k + 2) % 3]], x = half(a, b), y = half(b, d); put([x, b, y], [a, x, y], [a, y, d]); }
  }
  cloth.tris = next;
}

/** The arm on side s (1: +x): from the shoulder outwards. ring: round the arm; turn: 0 on top, half a turn below. */
export function armOf(s) {
  const { bind } = friend(), at = (name) => V(0, 0, 0).setFromMatrixPosition(bind[name]), [a, b] = [["Bone_013", "Bone_011"], ["Bone_018", "Bone_016"]].map((l) => l.map(at)).find(([p]) => Math.sign(p.x) === s), d = b.sub(a).normalize(), up = V(0, 1, 0).addScaledVector(d, -d.y).normalize(), side = d.clone().cross(up);
  return { a, d, turn: (p) => { const r = p.clone().sub(a); return Math.atan2(r.dot(side), r.dot(up)); }, ring: (p) => p.clone().sub(a).cross(d).normalize(), far: (p) => p.clone().sub(a).dot(d) };
}
/** How much each point belongs to a sleeve (above 0: to the sleeve), on a smooth line. */
export function sleeves(cloth) {
  const { points, tris, names } = cloth, of = weld(points), n = Math.max(...of) + 1, near = Array.from({ length: n }, () => new Set()), field = new Float64Array(n);
  points.forEach((q, i) => { field[of[i]] = q.bones.reduce((s, [b, w]) => s + (/Bone_01[1236789]/.test(names[b]) ? w : 0), 0) - 0.5; });
  for (const { c } of tris) for (let k = 0; k < 3; k++) { const [a, b] = [of[c[k]], of[c[(k + 1) % 3]]]; if (a !== b) { near[a].add(b); near[b].add(a); } }
  for (let round = 0; round < 4; round++) { const last = field.slice(); for (let i = 0; i < n; i++) if (near[i].size) { let s = 0; for (const j of near[i]) s += last[j]; field[i] = 0.5 * last[i] + (0.5 * s) / near[i].size; } }
  points.forEach((q, i) => { const v = field[of[i]]; q.arm = Math.abs(v) < 0.02 ? 0 : v; });
}

/** Numbers per place whose slope is as close as possible to `slope(k)` on triangle k: the way along the cloth. T: lists of three places, at: where they are. Returns solve(slope, start). */
function along(T, at) {
  const n = at.length, links = Array.from({ length: n }, () => new Map()), faces = T.map((t) => {
    const [A, B, C] = t.map((i) => at[i]), normal = B.clone().sub(A).cross(C.clone().sub(A)), twice = normal.length(); if (twice < 1e-10) return null;
    const e = [C.clone().sub(B), A.clone().sub(C), B.clone().sub(A)], unit = normal.divideScalar(twice), g = e.map((v) => unit.clone().cross(v).divideScalar(twice));
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) links[t[i]].set(t[j], (links[t[i]].get(t[j]) || 0) + (twice / 2) * g[i].dot(g[j])); return { t, g, twice };
  });
  const from = new Int32Array(n + 1), who = [], how = []; links.forEach((m, i) => { for (const [k, w] of m) { who.push(k); how.push(w); } from[i + 1] = who.length; }); const W = Int32Array.from(who), H = Float64Array.from(how), D = Float64Array.from(links, (m, i) => m.get(i) || 1);
  const times = (x, y) => { for (let i = 0; i < n; i++) { let s = 0; for (let k = from[i]; k < from[i + 1]; k++) s += H[k] * x[W[k]]; y[i] = s; } return y; }, dot = (a, c) => { let s = 0; for (let i = 0; i < n; i++) s += a[i] * c[i]; return s; };
  return (slope, start) => {
    const b = new Float64Array(n); faces.forEach((f, k) => { if (!f) return; const wish = slope(k); for (let i = 0; i < 3; i++) b[f.t[i]] += (f.twice / 2) * f.g[i].dot(wish); });
    const x = start ? Float64Array.from(start) : new Float64Array(n), q = times(x, new Float64Array(n)), r = b.map((v, i) => v - q[i]), z = r.map((v, i) => v / D[i]), p = Float64Array.from(z); let rz = dot(r, z); const goal = 1e-12 * Math.max(1e-12, dot(b, b.map((v, i) => v / D[i])));
    for (let round = 0; round < 3000 && rz > goal; round++) { times(p, q); const a = rz / dot(p, q); for (let i = 0; i < n; i++) { x[i] += a * p[i]; r[i] -= a * q[i]; z[i] = r[i] / D[i]; } const now = dot(r, z), k = now / rz; rz = now; for (let i = 0; i < n; i++) p[i] = z[i] + k * p[i]; }
    return x;
  };
}
/** A number for every corner of these triangles; corners at one place share it unless a seam lies between them. */
function apart(list, of, points, cut) {
  const up = Array.from({ length: 3 * list.length }, (_, i) => i), root = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, edges = new Map();
  list.forEach((t, k) => t.c.forEach((i, j) => { const n = (j + 1) % 3, [a, b] = [of[i], of[t.c[n]]], key = a < b ? `${a}_${b}` : `${b}_${a}`, mine = a < b ? [3 * k + j, 3 * k + n] : [3 * k + n, 3 * k + j]; for (const other of edges.get(key) || []) if (!cut(points[i].p, points[t.c[n]].p)) { up[root(mine[0])] = root(other[0]); up[root(mine[1])] = root(other[1]); } (edges.get(key) || edges.set(key, []).get(key)).push(mine); }));
  return up.map((_, i) => root(i));
}
/**
 * Lays the pattern on these triangles: gives each t.uv, in metres, u to the right and v up when you look at the cloth.
 * way(m, n): which way the pattern's right is at the place m where the cloth faces n. turn(m): the angle round the middle, half a turn = the seam (undefined: no seam).
 * cut(a, b): instead of turn, for pieces with several seams: is the edge between the places a and b a seam?
 * places: lay it on the cloth as it is in another pose (a place per point); into: where to write it, t.uv or t.uv1. way and turn also get the number of the triangle.
 * relax: how often the pattern may give way so that it keeps its true size (0: it follows `way` strictly, for ribbons). whole: the pattern meets itself at the seam when it repeats every `whole` metres.
 */
export function layPattern(cloth, list, { way, turn, cut, relax = 12, whole, places, into = "uv" }) {
  const points = places ? cloth.points.map((q, i) => ({ p: places[i] })) : cloth.points, of = weld(cloth.points), ids = new Map(), at = [], put = (key, p) => { if (!ids.has(key)) { ids.set(key, at.length); at.push(p); } return ids.get(key); }, left = new Set(), right = new Set();
  const info = list.map((t, k) => { const [A, B, C] = t.c.map((i) => points[i].p), n = B.clone().sub(A).cross(C.clone().sub(A)), size = n.length(), m = A.clone().add(B).add(C).divideScalar(3); n.divideScalar(size || 1); return { n, m, size, a: turn ? turn(m, k) : 0 }; });
  list.forEach((t, k) => { if (info[k].a > Math.PI / 2) t.c.forEach((i) => right.add(of[i])); if (info[k].a < -Math.PI / 2) t.c.forEach((i) => left.add(of[i])); });
  const own = cut && apart(list, of, points, cut), T = list.map((t, k) => t.c.map((i, j) => own ? put(own[3 * k + j], points[i].p) : put(info[k].a < -Math.PI / 2 && right.has(of[i]) ? `x${of[i]}` : `${of[i]}`, points[i].p)));
  const frames = info.map(({ n, m }, k) => { const x = way(m, n, k).clone(); x.addScaledVector(n, -x.dot(n)); if (x.lengthSq() < 1e-8) x.set(1, 0, 0).addScaledVector(n, -n.x); if (x.lengthSq() < 1e-8) x.set(0, 0, 1); x.normalize(); return [x, n.clone().cross(x)]; });
  const solve = along(T, at); let u = solve((k) => frames[k][0]), v = solve((k) => frames[k][1]);
  for (let round = 0; round < relax; round++) { // every triangle keeps its true shape and only turns
    const turned = T.map((t, k) => {
      const [A, B, C] = t.map((i) => at[i]), [x, y] = frames[k], b = B.clone().sub(A), c = C.clone().sub(A), [bx, by, cx, cy] = [b.dot(x), b.dot(y), c.dot(x), c.dot(y)], det = bx * cy - by * cx; if (Math.abs(det) < 1e-12) return [x, y];
      const slopes = [u, v].map((l) => { const [p, q] = [l[t[1]] - l[t[0]], l[t[2]] - l[t[0]]]; return [(p * cy - q * by) / det, (q * bx - p * cx) / det]; }), a = Math.atan2(slopes[1][0] - slopes[0][1], slopes[0][0] + slopes[1][1]), [s, k2] = [Math.sin(a), Math.cos(a)];
      return [x.clone().multiplyScalar(k2).addScaledVector(y, -s), x.clone().multiplyScalar(s).addScaledVector(y, k2)];
    });
    u = solve((k) => turned[k][0], u); v = solve((k) => turned[k][1], v);
  }
  if (whole) { // once round it must meet itself: as wide as whole repeats, and at the same height
    const jumps = [...ids].filter(([key]) => key[0] === "x").map(([key, i]) => [u[i] - u[ids.get(key.slice(1))], v[i] - v[ids.get(key.slice(1))]]).filter((x) => x.every(Number.isFinite)); if (jumps.length) {
      const [j, up] = [0, 1].map((k) => jumps.reduce((a, b) => a + b[k], 0) / jumps.length), k = (Math.max(1, Math.round(Math.abs(j) / whole)) * whole) / Math.abs(j); if (k > 0.7 && k < 1.4) { v = v.map((y, i) => y - (up * u[i]) / j); u = u.map((x) => x * k); } }
  }
  const sizes = []; T.forEach((t, k) => { t.forEach((i, j) => { (list[k][into] ??= [])[j] = [u[i], v[i]]; }); const [p, q] = [1, 2].map((j) => [u[t[j]] - u[t[0]], v[t[j]] - v[t[0]]]); if (info[k].size > 1e-9) sizes.push([Math.sqrt(Math.abs(p[0] * q[1] - p[1] * q[0]) / info[k].size), info[k].size]); });
  sizes.sort((a, b) => a[0] - b[0]); const all = sizes.reduce((s, x) => s + x[1], 0); return [0.05, 0.5, 0.95].map((f) => { let s = 0; for (const [x, a] of sizes) if ((s += a) >= f * all) return +x.toFixed(2); }); // how evenly it lies: 1 is its true size
}
/** The way along a narrow strip, for ribbons and braids: found from the shape of the strip itself within `reach` metres. */
export function alongStrip(cloth, list, { reach = 0.035, start }) {
  const { points } = cloth, of = weld(points), m = list.map((t) => t.c.reduce((s, i) => s.add(points[i].p), V(0, 0, 0)).divideScalar(3)), n = list.map((t) => { const [A, B, C] = t.c.map((i) => points[i].p); return B.clone().sub(A).cross(C.clone().sub(A)); }), size = n.map((x) => x.length()); n.forEach((x) => x.normalize());
  const cell = new Map(), key = (p) => p.toArray().map((x) => Math.floor(x / reach)); m.forEach((p, i) => { const k = key(p).join(); (cell.get(k) || cell.set(k, []).get(k)).push(i); });
  const ways = m.map((p, i) => {
    const [a, b, c] = key(p), near = []; for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) for (const j of cell.get([a + x, b + y, c + z].join()) || []) if (m[j].distanceTo(p) < reach) near.push(j);
    const mid = V(0, 0, 0); let w = 0; for (const j of near) { mid.addScaledVector(m[j], size[j]); w += size[j]; } mid.divideScalar(w || 1); let d = start(p, n[i]).clone().normalize().addScaledVector(V(0.31, 0.17, 0.23), 0.2);
    for (let round = 0; round < 24; round++) { const s = V(0, 0, 0); for (const j of near) { const r = m[j].clone().sub(mid); s.addScaledVector(r, size[j] * r.dot(d)); } if (s.lengthSq() < 1e-24) break; d = s.normalize(); }
    return d;
  });
  // neighbours look the same way
  const beside = new Map(); list.forEach((t, i) => t.c.forEach((q) => (beside.get(of[q]) || beside.set(of[q], []).get(of[q])).push(i))); const done = new Set();
  for (let first = 0; first < list.length; first++) { if (done.has(first)) continue; if (ways[first].dot(start(m[first], n[first])) < 0) ways[first].negate(); done.add(first); const queue = [first]; while (queue.length) { const i = queue.shift(); for (const q of list[i].c) for (const j of beside.get(of[q])) if (!done.has(j)) { if (ways[j].dot(ways[i]) < 0) ways[j].negate(); done.add(j); queue.push(j); } } }
  const by = new Map(m.map((p, i) => [p.toArray().join(), ways[i]])); return (p) => by.get(p.toArray().join());
}

/** Soft shade, worked out from the shape: how much of the sky each point sees (0 to 1), next to the cloth itself and the friend's body. */
export function openSky(cloth, { rays = 96, far = 0.22, tail = true } = {}) { // tail false: no shade of the tail, for clothes that friends without a tail wear too
  const { points, tris } = cloth, of = weld(points), places = []; points.forEach((q, i) => { places[of[i]] ??= q.p; });
  const { bodyNode, g, acc, dequant } = friend(), m = dequant(g, acc, g.skins[bodyNode.skin]), more = [], index = tris.flatMap((t) => t.c.map((i) => of[i])); for (const q of g.meshes[bodyNode.mesh].primitives) { const raw = acc(q.attributes.POSITION), first = places.length + more.length; for (let i = 0; i < raw.length; i += 3) more.push(V(raw[i], raw[i + 1], raw[i + 2]).applyMatrix4(m)); const names = g.skins[bodyNode.skin].joints.map((j) => g.nodes[j].name), J = acc(q.attributes.JOINTS_0), W = acc(q.attributes.WEIGHTS_0), onTail = (i) => [0, 1, 2, 3].some((k) => W[4 * i + k] > 0.3 && /Tail/.test(names[J[4 * i + k]])), ix = acc(q.indices); for (let t = 0; t < ix.length; t += 3) if (tail || ![0, 1, 2].some((k) => onTail(ix[t + k]))) index.push(ix[t] + first, ix[t + 1] + first, ix[t + 2] + first); }
  const all = new MeshBVH(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(Float32Array.from([...places, ...more].flatMap((p) => p.toArray())), 3)).setIndex(index), { indirect: true }), ray = new THREE.Ray(), sky = Array.from({ length: rays }, (_, i) => { const r = Math.sqrt((i + 0.5) / rays), a = i * 2.399963; return [r * Math.cos(a), r * Math.sin(a), Math.sqrt(1 - r * r)]; });
  const facing = places.map(() => V(0, 0, 0)), beside = places.map(() => new Set()); for (const t of tris) { const w = t.c.map((i) => of[i]), [A, B, C] = w.map((i) => places[i]), n = B.clone().sub(A).cross(C.clone().sub(A)); w.forEach((i, k) => { facing[i].add(n); beside[i].add(w[(k + 1) % 3]).add(w[(k + 2) % 3]); }); }
  let seen = places.map((p, i) => {
    const n = facing[i].normalize(), x = Math.abs(n.y) < 0.9 ? V(0, 1, 0).cross(n).normalize() : V(1, 0, 0).cross(n).normalize(), y = n.clone().cross(x); let light = 0; ray.origin.copy(p).addScaledVector(n, 0.006);
    for (const [a, b, c] of sky) { ray.direction.set(0, 0, 0).addScaledVector(x, a).addScaledVector(y, b).addScaledVector(n, c); const hit = all.raycastFirst(ray, THREE.DoubleSide, 0, far); light += hit ? smooth(0, far, hit.distance) * 0.8 : 1; }
    return light / rays;
  });
  for (let round = 0; round < 3; round++) seen = seen.map((v, i) => { let s = 0; for (const j of beside[i]) s += seen[j]; return beside[i].size ? 0.4 * v + (0.6 * s) / beside[i].size : v; });
  return points.map((_, i) => seen[of[i]]);
}

/**
 * Writes the piece again, one part per cloth. cloths: { kind: { name, map, normal, orm, wide, tall, relief, rough, metal, colour } } (without map: one smooth colour). foil, coat, sheen, light, glow, strong: see below; cut: the picture has holes; blend: thin threads, softly see-through; flat: it lies flat on the cloth below and goes with it; fur: real fluff grows on it (snow360GarmentFur.js); both: seen from both sides.
 * tint(point, kind, tone): colour per point; tone: what a triangle has as t.tone, for stripes of one cloth. The old picture goes away.
 * small: write it packed, for older files that are not. shapes: which of the older shape changes stay, by name (all, if not said).
 */
export function sewn(cloth, cloths, tint, out, { small = false, shapes } = {}) {
  const { g, add, swapPicture, mesh, primitive, points, tris } = cloth, TYPES = { 5120: [Int8Array, 127], 5121: [Uint8Array, 255], 5122: [Int16Array, 32767], 5123: [Uint16Array, 65535], 5126: [Float32Array, 1] }, WIDE = { VEC2: 2, VEC3: 3, VEC4: 4 };
  if (small) for (const name of ["EXT_meshopt_compression", "KHR_mesh_quantization"]) for (const l of ["extensionsUsed", "extensionsRequired"]) if (!(g[l] ??= []).includes(name)) g[l].push(name);
  /** The same list in as few bytes as do the job: places to a tenth of a millimetre, directions and bones as bytes. */
  const tight = (name, rows) => { const n = name === "WEIGHTS_0" || name === "JOINTS_0" ? 4 : 3; if (name === "POSITION") return add(Float32Array.from(rows.flat(), (v) => Math.round(v * 16384) / 16384), "VEC3", { target: 34962, bounds: true });
    const d = new (name === "NORMAL" ? Int8Array : Uint8Array)(4 * rows.length); rows.forEach((r, i) => { for (let k = 0; k < n; k++) d[4 * i + k] = Math.round(r[k] * (name === "NORMAL" ? 127 : name === "WEIGHTS_0" ? 255 : 1)); if (name === "WEIGHTS_0") d[4 * i] += 255 - d[4 * i] - d[4 * i + 1] - d[4 * i + 2] - d[4 * i + 3]; }); return add(d, n === 4 ? "VEC4" : "VEC3", { target: 34962, normalized: name !== "JOINTS_0", stride: 4 }); };
  /** A list like the old one `like`, with these rows. */
  const list = (like, rows, { bounds, whole } = {}) => {
    const a = g.accessors[like], [Kind, full] = TYPES[a.componentType], n = WIDE[a.type], pad = Math.ceil((n * Kind.BYTES_PER_ELEMENT) / 4) * (4 / Kind.BYTES_PER_ELEMENT), data = new Kind(pad * rows.length), low = Array(n).fill(9e9), high = Array(n).fill(-9e9);
    rows.forEach((r, i) => { for (let k = 0; k < n; k++) { const w = Kind === Float32Array ? r[k] : Math.round(r[k] * (a.normalized ? full : 1)); data[pad * i + k] = w; low[k] = Math.min(low[k], data[pad * i + k]); high[k] = Math.max(high[k], data[pad * i + k]); } if (whole) { let s = 0; for (let k = 0; k < n; k++) s += data[pad * i + k]; data[pad * i] += full - s; } });
    const id = add(data, a.type, { target: 34962, normalized: !!a.normalized, stride: pad * Kind.BYTES_PER_ELEMENT }); if (bounds) Object.assign(g.accessors[id], { min: low, max: high }); return id;
  };
  const { doubleSided } = g.materials[primitive.material], sampler = (g.samplers ??= []).push({ magFilter: 9729, minFilter: 9987, wrapS: 10497, wrapT: 10497 }) - 1; g.images = []; g.textures = []; g.materials = []; g.extensionsUsed = [...new Set([...(g.extensionsUsed || []), "EXT_texture_webp"])];
  const known = new Map(), picture = (name, data) => { if (known.has(data)) return { index: known.get(data) }; known.set(data, g.textures.length); g.images.push({ name, mimeType: "image/webp", bufferView: 0 }); swapPicture(g.images.length - 1, data); g.textures.push({ sampler, extensions: { EXT_texture_webp: { source: g.images.length - 1 } } }); return { index: g.textures.length - 1 }; };
  const parts = [], report = [], names = mesh.extras?.targetNames || [], kept = (primitive.targets || []).map((_, t) => t).filter((t) => !shapes || shapes(names[t]));
  for (const [kind, c] of Object.entries(cloths)) {
    const own = new Map(), rows = [], order = [], these = tris.filter((t) => t.kind === kind); if (!these.length) continue;
    for (const t of these) t.c.forEach((i, k) => { const [u, v] = c.map || c.pool ? t.uv[k] : [0, 0], uv = c.map || c.pool ? [u / c.wide, -v / c.tall] : [0, 0], uv1 = c.map && t.uv1 ? [t.uv1[k][0] / c.wide, -t.uv1[k][1] / c.tall] : uv, key = `${i}_${[...uv, ...uv1].map((x) => x.toFixed(3)).join("_")}_${t.tone ?? ""}`; if (!own.has(key)) { own.set(key, rows.length); rows.push({ q: points[i], uv, uv1, tone: tint(i, kind, t.tone) }); } order.push(own.get(key)); });
    if (rows.length > 65535) throw new Error("Too many points in one cloth.");
    const A = primitive.attributes, part = { attributes: {
      POSITION: small ? tight("POSITION", rows.map(({ q }) => q.raw)) : list(A.POSITION, rows.map(({ q }) => q.raw), { bounds: true }), NORMAL: (small ? (r) => tight("NORMAL", r) : (r) => list(A.NORMAL, r))(rows.map(({ q }) => V(...q.n).normalize().toArray())), TEXCOORD_0: add(Float32Array.from(rows.flatMap((r) => r.uv)), "VEC2", { target: 34962 }), COLOR_0: add(Uint8Array.from(rows.flatMap((r) => [...r.tone.map((x) => Math.round(255 * clamp(x))), 255])), "VEC4", { target: 34962, normalized: true, stride: 4 }),
      JOINTS_0: (small ? (r) => tight("JOINTS_0", r) : (r) => list(A.JOINTS_0, r))(rows.map(({ q }) => [0, 1, 2, 3].map((k) => q.bones[k]?.[0] ?? 0))), WEIGHTS_0: (small ? (r) => tight("WEIGHTS_0", r) : (r) => list(A.WEIGHTS_0, r, { whole: g.accessors[A.WEIGHTS_0].componentType !== 5126 }))(rows.map(({ q }) => [0, 1, 2, 3].map((k) => q.bones[k]?.[1] ?? 0))),
    } };
    const reaches = c.map && cloth.reach && these.some((t) => t.uv1); if (reaches) part.attributes.TEXCOORD_1 = add(Float32Array.from(rows.flatMap((r) => r.uv1)), "VEC2", { target: 34962 });
    if (kept.length) part.targets = kept.map((t) => [primitive.targets[t], t]).map(([target, t]) => Object.fromEntries(Object.keys(target).filter((name) => !small || name === "POSITION").map((name) => [name, small ? tight(name, rows.map(({ q }) => q.morphs[t][name])) : list(target[name], rows.map(({ q }) => q.morphs[t][name]), { bounds: name === "POSITION" })])));
    part.indices = add(Uint16Array.from(order), "SCALAR", { target: 34963 });
    const material = { name: c.name, ...(doubleSided ? { doubleSided } : {}), pbrMetallicRoughness: { metallicFactor: c.metal ?? 0, roughnessFactor: c.rough ?? 1 } };
    if (c.map) { const orm = picture(`${c.name}_Light`, c.orm); Object.assign(material.pbrMetallicRoughness, { baseColorTexture: picture(`${c.name}_Colour`, c.map), metallicRoughnessTexture: orm }); Object.assign(material, { normalTexture: picture(`${c.name}_Bumps`, c.normal), occlusionTexture: { ...orm }, extras: { relief: c.relief ?? { light: 1, shine: 1 }, ...(reaches ? { reach: cloth.reach } : {}), ...(c.fur ? { fur: c.fur } : {}), ...(c.flat ? { patch: true } : {}) } }); }
    else if (c.pool) Object.assign(material, { pbrMetallicRoughness: { ...material.pbrMetallicRoughness, baseColorTexture: picture(`${c.name}_Light`, c.picture) }, alphaMode: "BLEND", extras: { neon: { part: "pool", strong: c.pool } } }); // only light, on the cloth below it
    else material.pbrMetallicRoughness.baseColorFactor = [...c.colour, 1];
    // what the game lights itself: foil (snow360Foil.js), neon light in the cloth (snow360Neon.js) with its picture `light` or one colour `glow`, a clear coat
    if (c.pool || c.one) delete material.doubleSided; const more = (material.extras ??= {}); if (c.foil) more.foil = c.foil; if (c.light || c.glow) { more.neon = { part: "print", strong: c.strong ?? 1 }; material.emissiveFactor = c.light ? [1, 1, 1] : c.glow; if (c.light) material.emissiveTexture = picture(`${c.name}_Glow`, c.light); } if (!Object.keys(more).length) delete material.extras;
    if (c.sheen) { material.extensions = { ...material.extensions, KHR_materials_sheen: { sheenColorFactor: c.sheen.colour, sheenRoughnessFactor: c.sheen.rough } }; if (!g.extensionsUsed.includes("KHR_materials_sheen")) g.extensionsUsed.push("KHR_materials_sheen"); }
    if (c.coat) { material.extensions = { ...material.extensions, KHR_materials_clearcoat: { clearcoatFactor: c.coat, clearcoatRoughnessFactor: c.coatRough ?? 0.12 } }; if (!g.extensionsUsed.includes("KHR_materials_clearcoat")) g.extensionsUsed.push("KHR_materials_clearcoat"); }
    if (c.cut) Object.assign(material, { alphaMode: "MASK", alphaCutoff: c.cut }); if (c.blend) material.alphaMode = "BLEND"; if (c.both) material.doubleSided = true;
    part.material = g.materials.push(material) - 1; parts.push(part); report.push(`${kind} ${these.length}`);
  }
  const lost = tris.filter((t) => !cloths[t.kind]); if (lost.length) throw new Error(`No cloth for ${[...new Set(lost.map((t) => t.kind))].join(", ")}.`);
  mesh.primitives = parts; if (shapes) { if (kept.length) { mesh.extras.targetNames = kept.map((t) => names[t]); if (mesh.weights) mesh.weights = kept.map((t) => mesh.weights[t]); } else { delete mesh.weights; if (mesh.extras) delete mesh.extras.targetNames; } } cloth.pack(out); return report.join(", ");
}
export const turnRound = (seam = Math.PI, x = 0, z = MIDDLE) => (m) => wrap(Math.atan2(m.x - x, m.z - z) - seam + Math.PI); // seam: the angle of the seam, 0 in front, to +x
export const roundBody = (x = 0, z = MIDDLE) => (m) => V(m.z - z, 0, -(m.x - x)).normalize();
