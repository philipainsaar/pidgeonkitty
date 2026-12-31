/**
 * Small repairs of the shape of older clothes, for new_cloth.mjs. All of them work on what takeApart() of cut_cloth.mjs gives.
 *
 *   roomForEars   lifts a hat softly where the ears would come through
 *   lengthen      sews more cloth to an open edge, along the skin, for example trouser legs that end above the boots
 *   smoothTail    the hanging end of a sash: a smooth ribbon with a clean hem in the place of a crumpled one
 *   plume         lays a feather: which side of its shaft every place is on, and how far up
 *   roundButton   a clean round button in the place of a rough one, flat on the cloth
 *   reaching      where every point of a garment is while the friend claps: the arms are twice as long then
 */
import fs from "node:fs";
import path from "node:path";
import * as THREE from "three";
import { MeshBVH } from "three-mesh-bvh";
import { REPO, fromRepo, openCharacter } from "../character/control_rig/glb.mjs";
import { V, finer, friend, smooth, weld } from "./cut_cloth.mjs";

const bodies = new Map();
/** The skin of a friend as it stands, in metres: places, triangles, the bones of every point, and a tree to look for near places. */
export function skinOf(who = "cat") {
  if (!bodies.has(who)) {
    const f = who === "cat" ? friend() : openCharacter(`alien-${who}`), { g, acc, bodyNode, dequant } = f, skin = g.skins[bodyNode.skin], at = dequant(g, acc, skin), mesh = g.meshes[bodyNode.mesh], names = skin.joints.map((j) => g.nodes[j].name), p = [], index = [], bones = [];
    for (const q of mesh.primitives) {
      const P = acc(q.attributes.POSITION).slice(), J = acc(q.attributes.JOINTS_0), W = acc(q.attributes.WEIGHTS_0), first = p.length / 3; (mesh.weights || []).forEach((w, t) => { if (!w || !q.targets?.[t]?.POSITION) return; const d = acc(q.targets[t].POSITION); for (let i = 0; i < P.length; i++) P[i] += w * d[i]; });
      for (let i = 0; i < P.length / 3; i++) { p.push(...V(P[3 * i], P[3 * i + 1], P[3 * i + 2]).applyMatrix4(at).toArray()); bones.push([0, 1, 2, 3].map((k) => [names[J[4 * i + k]], W[4 * i + k]]).filter(([, w]) => w > 0)); } for (const i of acc(q.indices)) index.push(i + first);
    }
    const place = Float32Array.from(p), geometry = new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(place, 3)).setIndex(index); geometry.computeVertexNormals();
    bodies.set(who, { p: place, index: Uint32Array.from(index), bones, normal: geometry.attributes.normal.array, tree: new MeshBVH(geometry, { indirect: true }) });
  }
  return bodies.get(who);
}
/** Puts point q of the garment at the place p (metres), facing n. */
export function moved(cloth, q, p, n) { cloth.back ??= cloth.at.clone().invert(); const m = new THREE.Matrix3().setFromMatrix4(cloth.at).transpose(); return { ...q, p, raw: p.clone().applyMatrix4(cloth.back).toArray(), ...(n ? { n: n.clone().applyMatrix3(m).normalize().toArray() } : {}) }; }
const facing = (cloth, q) => V(...q.n).transformDirection(cloth.at);
/** The direction of the cloth at every place, from its triangles. */
function outward(cloth, of) { const all = []; for (const { c } of cloth.tris) { const [A, B, C] = c.map((i) => cloth.points[i].p), n = B.clone().sub(A).cross(C.clone().sub(A)); for (const i of c) (all[of[i]] ??= V(0, 0, 0)).add(n); } return all.map((n) => n?.normalize()); }

/** Lifts the hat where the ears of this friend come through, all its layers together. room: how much air there is above an ear (its fur needs some). Returns how far it was lifted at most. */
export function roomForEars(cloth, who, { room = 0.024, wide = 0.15, from = V(0, 1.05, 0) } = {}) {
  const skin = skinOf(who), ears = []; for (let i = 0; i < skin.bones.length; i++) { const p = V(...skin.p.subarray(3 * i, 3 * i + 3)); if (p.y > 1.1 && skin.bones[i].reduce((s, [b, w]) => s + (/Antenna/.test(b) ? w : 0), 0) < 0.05) ears.push(p); }
  const ray = new THREE.Ray(from), through = (more) => { // which ears come through, where, and by how much
    const tree = new MeshBVH(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(Float32Array.from(cloth.points.flatMap((q) => q.p.toArray())), 3)).setIndex(cloth.tris.flatMap((t) => t.c)), { indirect: true }), out = [];
    for (const p of ears) { const far = p.distanceTo(from); ray.direction.copy(p).sub(from).divideScalar(far); const hit = tree.raycastFirst(ray, THREE.DoubleSide, 0, far + more); if (hit) out.push({ q: hit.point.clone(), need: far + more - hit.distance, bare: hit.distance < far }); } return out; };
  const bare = through(0).map((x) => x.q); if (!bare.length) return 0;
  for (let round = 0; round < 2; round++) finer(cloth, (t) => { const m = t.c.reduce((s, i) => s.add(cloth.points[i].p), V(0, 0, 0)).divideScalar(3); return bare.some((q) => q.distanceTo(m) < 0.11) && Math.max(...t.c.map((i, k) => cloth.points[i].p.distanceTo(cloth.points[t.c[(k + 1) % 3]].p))) > 0.03; });
  const of = weld(cloth.points), first = outward(cloth, of), start = cloth.points.map((q) => q.p.clone()); let most = 0;
  for (let round = 0; round < 14; round++) {
    const spots = through(room).filter((s) => s.need > 5e-4 && bare.some((q) => q.distanceTo(s.q) < 0.1)); if (!spots.length) break; const lift = new Map();
    cloth.points.forEach((q, i) => { if (lift.has(of[i])) return; let up = 0; for (const s of spots) { const r = s.q.distanceTo(q.p) / wide; if (r < 1) up = Math.max(up, s.need * (1 - r * r) ** 2); } lift.set(of[i], up); });
    cloth.points.forEach((q, i) => { const up = lift.get(of[i]); if (up) q.p = q.p.clone().addScaledVector(q.p.clone().sub(from).normalize(), up); });
  }
  const now = outward(cloth, of); cloth.points.forEach((q, i) => { const far = q.p.distanceTo(start[i]); most = Math.max(most, far); const n = facing(cloth, q); if (now[of[i]] && first[of[i]]) n.add(now[of[i]]).sub(first[of[i]]).normalize(); Object.assign(q, moved(cloth, q, q.p, n)); });
  const left = through(0).length; if (left) console.warn(`${who}: ${left} places of the ears still come through`); return most;
}

/** Sews `rows` more rows of cloth to the open edges for which `which(points of the edge)` is true: down to the height `to`, but at least `least` and at most `most` metres, so a crooked hem becomes level. The new cloth lies `off` metres above the skin. */
export function lengthen(cloth, which, { rows = 3, to = 0.128, least = 0.014, most = 0.055, off = 0.009 } = {}) {
  const { points } = cloth, of = weld(points), count = new Map(), key = (a, b) => (a < b ? `${a}_${b}` : `${b}_${a}`), skin = skinOf(), ray = new THREE.Ray(); for (const t of cloth.tris) t.c.forEach((i, k) => { const e = key(of[i], of[t.c[(k + 1) % 3]]); count.set(e, (count.get(e) || 0) + 1); });
  const open = cloth.tris.flatMap((t) => t.c.map((i, k) => [i, t.c[(k + 1) % 3], t])).filter(([a, b]) => count.get(key(of[a], of[b])) === 1), next = new Map(open.map((e) => [of[e[0]], e])), loops = []; while (next.size) { const loop = []; let [at] = next.keys(); while (next.has(at)) { const e = next.get(at); next.delete(at); loop.push(e); at = of[e[1]]; } loops.push(loop); }
  let sewnOn = 0;
  for (const loop of loops) {
    if (loop.length < 6 || !which(loop.map(([a]) => points[a].p))) continue; let row = new Map(loop.flatMap(([a, b]) => [[of[a], a], [of[b], b]])), edges = loop.map(([a, b, t]) => [of[a], of[b], t]); const middle = [...row.values()].reduce((s, i) => s.add(points[i].p), V(0, 0, 0)).divideScalar(row.size);
    const drop = new Map([...row].map(([k, i]) => [k, Math.min(most, Math.max(least, points[i].p.y - to)) / rows]));
    const start = new Map([...row].map(([k, i]) => { const p = points[i].p, hit = skin.tree.closestPointToPoint(p, {}); return [k, hit.distance]; }));
    for (let r = 1; r <= rows; r++) {
      const lower = new Map(); for (const [k, i] of row) {
        // from the middle of the leg outwards: the place on this leg, not on the other one next to it
        const p = points[i].p.clone(); p.y -= drop.get(k); ray.origin.set(middle.x, p.y, middle.z); ray.direction.set(p.x - middle.x, 0, p.z - middle.z); const far = ray.direction.length(); ray.direction.divideScalar(far); const hit = skin.tree.raycastFirst(ray, THREE.DoubleSide), air = off + Math.max(0, start.get(k) - off) * (1 - r / rows) * 0.7;
        const at = ray.at((hit && hit.distance < far + 0.05 ? hit.distance : far) + air, V(0, 0, 0)); if (Math.abs(at.x) < 0.004 || at.x * middle.x < 0) at.x = 0.004 * Math.sign(middle.x); const n = ray.direction; lower.set(k, points.push(moved(cloth, points[i], at, V(at.x - middle.x, 0, at.z - middle.z).normalize().lerp(n, 0.5).normalize())) - 1); }
      for (const [a, b, t] of edges) for (const c of [[row.get(b), row.get(a), lower.get(a)], [row.get(b), lower.get(a), lower.get(b)]]) { const tri = { ...t, c }; cloth.tris.push(tri); t.piece?.tris.push(tri); sewnOn++; } row = lower;
    }
  }
  return sewnOn;
}

/** A clean round button of radius r in the place of `piece`. face: triangles of its front are `front`, the photo of the button lies on them (0 to 1 in both ways). On which cloth it is sewn: `on(t)`. */
export function roundButton(cloth, piece, { r = 0.026, high = 0.4, kind = "Button", on, seen = 0.485, around = 18 } = {}) {
  const { points } = cloth, own = new Set(piece.tris), ground = cloth.tris.filter((t) => !own.has(t) && on(t)), A = new THREE.Triangle(), q = V(0, 0, 0), hit = { far: 9 };
  for (const t of ground) { A.set(...t.c.map((i) => points[i].p)); A.closestPointToPoint(piece.middle, q); const far = q.distanceTo(piece.middle); if (far < hit.far) Object.assign(hit, { far, at: q.clone() }); }
  const n = V(0, 0, 0); for (const t of ground) { A.set(...t.c.map((i) => points[i].p)); const far = A.getMidpoint(q).distanceTo(hit.at); if (far < 0.05) n.addScaledVector(A.getNormal(V(0, 0, 0)), A.getArea() * (1 - far / 0.05)); } n.normalize(); if (n.dot(piece.middle.clone().sub(hit.at)) < 0 && hit.far > 0.01) n.negate();
  const up = V(0, 1, 0).addScaledVector(n, -n.y).normalize(), side = up.clone().cross(n), bones = new Map(), like = points[piece.tris[0].c[0]], used = [...new Set(piece.tris.flatMap((t) => t.c))]; for (const i of used) for (const [b, w] of points[i].bones) bones.set(b, (bones.get(b) || 0) + w / used.length);
  const best = [...bones].sort((a, b) => b[1] - a[1]).slice(0, 4), sum = best.reduce((s, [, w]) => s + w, 0), morphs = like.morphs.map((m, k) => Object.fromEntries(Object.keys(m).map((name) => [name, m[name].map((_, c) => (name === "NORMAL" ? 0 : used.reduce((s, i) => s + points[i].morphs[k][name][c], 0) / used.length))])));
  const at = hit.at.clone().addScaledVector(n, 0.001), rings = [[0, high, 0], [0.42, high * 0.96, 0.18], [0.76, high * 0.83, 0.35], [0.94, high * 0.62, 0.9], [1, high * 0.28, 1.57], [0.96, -0.05, 1.7]]; // how far out, how high, and how far the metal leans outwards there
  const rows = rings.map(([out, h, lean]) => Array.from({ length: out ? around : 1 }, (_, k) => { const a = (k / around) * 2 * Math.PI, way = side.clone().multiplyScalar(Math.sin(a)).addScaledVector(up, Math.cos(a)), p = at.clone().addScaledVector(way, out * r).addScaledVector(n, h * r), face = n.clone().multiplyScalar(Math.cos(lean)).addScaledVector(way, Math.sin(lean)), s = Math.min(out, 1) * seen; return { i: points.push({ ...moved(cloth, like, p, face), bones: best.map(([b, w]) => [b, w / sum]), morphs }) - 1, uv: [0.5 + s * Math.sin(a), 0.5 + s * Math.cos(a)] }; }));
  const tris = [], put = (...l) => tris.push({ c: l.map((x) => x.i), uv: l.map((x) => x.uv), kind, piece }); for (let j = 0; j + 1 < rows.length; j++) for (let k = 0; k < around; k++) { const [a, b] = [k, (k + 1) % around]; if (j === 0) put(rows[0][0], rows[1][b], rows[1][a]); else { put(rows[j][a], rows[j][b], rows[j + 1][b]); put(rows[j][a], rows[j + 1][b], rows[j + 1][a]); } }
  const [t0] = tris, [P, Q, R] = t0.c.map((i) => points[i].p); if (Q.clone().sub(P).cross(R.clone().sub(P)).dot(n) < 0) for (const t of tris) { t.c.reverse(); t.uv.reverse(); }
  cloth.tris = cloth.tris.filter((t) => !own.has(t)).concat(tris); piece.tris = tris; return piece;
}

/** The three main directions of a piece (longest first) and its middle, by the area of its triangles. */
function shapeOf(cloth, tris) {
  const list = tris.map((t) => { const [A, B, C] = t.c.map((i) => cloth.points[i].p); return [A.clone().add(B).add(C).divideScalar(3), B.clone().sub(A).cross(C.clone().sub(A)).length()]; }), all = list.reduce((s, [, a]) => s + a, 0), middle = list.reduce((s, [m, a]) => s.addScaledVector(m, a / all), V(0, 0, 0)), M = Array.from({ length: 3 }, () => [0, 0, 0]);
  for (const [m, a] of list) { const d = m.clone().sub(middle).toArray(); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) M[i][j] += (a * d[i] * d[j]) / all; }
  const strongest = (avoid) => { let v = V(0.61, 0.53, 0.59); for (let r = 0; r < 80; r++) { v = V(...M.map((row) => row[0] * v.x + row[1] * v.y + row[2] * v.z)); for (const o of avoid) v.addScaledVector(o, -v.dot(o)); v.normalize(); } return v; }, x = strongest([]), y = strongest([x]);
  return { middle, ways: [x, y, x.clone().cross(y)], list };
}
/** For every corner of these triangles [how far from the shaft (minus: on its other side), how far up], in metres, written to t.uv. root: a place near which the feather begins. Returns its widest half. */
export function plume(cloth, tris, root, bins = 9) {
  const { middle, ways: [x, , n], list } = shapeOf(cloth, tris), far = (p) => p.clone().sub(middle).dot(x), all = [...new Set(tris.flatMap((t) => t.c))].map((i) => far(cloth.points[i].p)); let low = Math.min(...all), high = Math.max(...all);
  if (middle.clone().addScaledVector(x, low).distanceTo(root) > middle.clone().addScaledVector(x, high).distanceTo(root)) { x.negate(); [low, high] = [-high, -low]; }
  let line = Array.from({ length: bins }, () => [V(0, 0, 0), 0]); for (const [m, a] of list) { const f = ((far(m) - low) / (high - low)) * (bins - 1); for (const k of [Math.floor(f), Math.floor(f) + 1]) if (k < bins) { const w = a * (1 - Math.abs(f - k)) + 1e-9; line[k][0].addScaledVector(m, w); line[k][1] += w; } }
  line = line.map(([s, w], k) => { const c = s.divideScalar(w); return c.addScaledVector(x, low + (k / (bins - 1)) * (high - low) - far(c)); }); for (let r = 0; r < 2; r++) line = line.map((c, k) => (k && k < bins - 1 ? c.clone().multiplyScalar(2).add(line[k - 1]).add(line[k + 1]).divideScalar(4) : c));
  const up = [0]; for (let k = 1; k < bins; k++) up.push(up[k - 1] + line[k].distanceTo(line[k - 1]));
  const place = (p) => { const f = Math.min(bins - 1.0001, Math.max(0, ((far(p) - low) / (high - low)) * (bins - 1))), k = Math.floor(f), way = line[k + 1].clone().sub(line[k]).normalize(), c = line[k].clone().lerp(line[k + 1], f - k), side = way.clone().cross(n).normalize(), d = p.clone().sub(c); return { k, over: d.dot(side), deep: Math.abs(d.dot(side.clone().cross(way))), v: up[k] + (f - k) * (up[k + 1] - up[k]) + d.dot(way) }; };
  const thick = Array(bins).fill(0), spots = new Map(); for (const t of tris) for (const i of t.c) if (!spots.has(i)) { const s = place(cloth.points[i].p); spots.set(i, s); thick[s.k] = Math.max(thick[s.k], s.deep); }
  let wide = 0; for (const t of tris) t.uv = t.c.map((i) => { const s = spots.get(i), out = Math.abs(s.over) + Math.max(0, thick[s.k] - s.deep) * smooth(0, 0.02, Math.abs(s.over)) * 0.6; wide = Math.max(wide, out); return [Math.sign(s.over) * out, s.v]; }); return wide;
}
/** The hanging end of a sash, made anew: the same place, width and swing, but smooth, with a straight hem and a rounded edge. loose: how far further out its end hangs, so that knees and boots stay behind it. */
export function smoothTail(cloth, piece, { rows = 12, across = 8, thick = 0.008, loose = 0.021 } = {}) {
  const { points } = cloth, { middle, ways: [down, side, n] } = shapeOf(cloth, piece.tris); if (down.y > 0) down.negate(); if (n.dot(V(middle.x, 0, middle.z)) < 0) n.negate(); side.copy(down).cross(n);
  const at = (p) => { const d = p.clone().sub(middle); return [d.dot(side), d.dot(down), d.dot(n)]; }, used = [...new Set(piece.tris.flatMap((t) => t.c))], P = new Map(used.map((i) => [i, at(points[i].p)])), t0 = Math.min(...[...P.values()].map((p) => p[1])), t1 = Math.max(...[...P.values()].map((p) => p[1]));
  const rim = Array.from({ length: rows + 1 }, (_, r) => { const t = t0 + (t1 - t0) * (0.02 + 0.94 * (r / rows)); let lo = 9, hi = -9; for (const tri of piece.tris) for (let k = 0; k < 3; k++) { const [a, b] = [P.get(tri.c[k]), P.get(tri.c[(k + 1) % 3])]; if ((a[1] - t) * (b[1] - t) > 0 || a[1] === b[1]) continue; const f = (t - a[1]) / (b[1] - a[1]), s = a[0] + f * (b[0] - a[0]); lo = Math.min(lo, s); hi = Math.max(hi, s); } return [lo, hi, t]; });
  for (const r of [rows - 1, rows]) { const [a, b] = [rim[r - 1], rim[r - 2]]; rim[r][0] = Math.min(rim[r][0], a[0] + 0.5 * (a[0] - b[0])); rim[r][1] = Math.max(rim[r][1], a[1] + 0.5 * (a[1] - b[1])); } // a torn corner is filled
  for (let round = 0; round < 3; round++) for (const c of [0, 1]) { const old = rim.map((x) => x[c]); for (let r = 1; r < rows; r++) rim[r][c] = (old[r - 1] + 2 * old[r] + old[r + 1]) / 4; }
  const tree = new MeshBVH(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(Float32Array.from(points.flatMap((q) => q.p.toArray())), 3)).setIndex(piece.tris.flatMap((t) => t.c)), { indirect: true }), ray = new THREE.Ray(V(0, 0, 0), n.clone().negate());
  let deep = rim.map(([lo, hi, t]) => Array.from({ length: across + 1 }, (_, k) => { const s = lo + (hi - lo) * (0.06 + 0.88 * (k / across)); ray.origin.copy(middle).addScaledVector(side, s).addScaledVector(down, t).addScaledVector(n, 0.5); const hit = tree.raycastFirst(ray, THREE.DoubleSide); return hit ? 0.5 - hit.distance : null; }));
  for (let r = 0; r <= rows; r++) for (let k = 0; k <= across; k++) if (deep[r][k] === null) { let best = [9, 0]; for (let a = 0; a <= rows; a++) for (let b = 0; b <= across; b++) if (deep[a][b] !== null) { const d = Math.hypot(a - r, (b - k) * 0.7); if (d < best[0]) best = [d, deep[a][b]]; } deep[r][k] = best[1] + 1e-9; }
  for (let round = 0; round < 2; round++) deep = deep.map((row, r) => row.map((v, k) => { let s = 4 * v, w = 4; for (const [a, b] of [[r - 1, k], [r + 1, k], [r, k - 1], [r, k + 1]]) if (deep[a]?.[b] !== undefined) { s += deep[a][b]; w++; } return s / w; }));
  deep = deep.map((row, r) => row.map((v) => v + loose * smooth(0.1, 0.7, r / rows)));
  const put = (s, t, d) => middle.clone().addScaledVector(side, s).addScaledVector(down, t).addScaledVector(n, d), own = (p) => { let best = [9, used[0]]; for (const i of used) { const d = points[i].p.distanceToSquared(p); if (d < best[0]) best = [d, i]; } return points[best[1]]; };
  const front = rim.map(([lo, hi, t], r) => deep[r].map((d, k) => put(lo + ((hi - lo) * k) / across, t, d - (k === 0 || k === across ? 0.45 * thick : 0)))), normal = (r, k) => { const a = front[r][Math.min(across, k + 1)].clone().sub(front[r][Math.max(0, k - 1)]), b = front[Math.min(rows, r + 1)][k].clone().sub(front[Math.max(0, r - 1)][k]), m = a.cross(b).normalize(); return m.dot(n) < 0 ? m.negate() : m; };
  const lean = (r, k) => { const m = normal(r, k); if (k === 0) m.addScaledVector(side, -0.9); if (k === across) m.addScaledVector(side, 0.9); return m.normalize(); }, make = (p, m) => { const like = own(p); return points.push({ ...moved(cloth, like, p, m), bones: like.bones, morphs: like.morphs }) - 1; };
  const F = front.map((row, r) => row.map((p, k) => make(p, lean(r, k)))), B = front.map((row, r) => row.map((p, k) => make(p.clone().addScaledVector(n, -(k === 0 || k === across ? 0.55 : 1) * thick), lean(r, k).addScaledVector(n, -2 * lean(r, k).dot(n))))), tris = [], quad = (a, b, c, d, want) => { for (const l of [[a, b, c], [a, c, d]]) { const [A, B_, C] = l.map((i) => points[i].p); if (B_.clone().sub(A).cross(C.clone().sub(A)).dot(want) < 0) l.reverse(); tris.push({ ...piece.tris[0], c: l, uv: undefined, piece }); } };
  for (let r = 0; r < rows; r++) { for (let k = 0; k < across; k++) { quad(F[r][k], F[r][k + 1], F[r + 1][k + 1], F[r + 1][k], n); quad(B[r][k], B[r][k + 1], B[r + 1][k + 1], B[r + 1][k], n.clone().negate()); } quad(F[r][0], F[r + 1][0], B[r + 1][0], B[r][0], side.clone().negate()); quad(F[r][across], F[r + 1][across], B[r + 1][across], B[r][across], side); }
  for (let k = 0; k < across; k++) quad(F[rows][k], F[rows][k + 1], B[rows][k + 1], B[rows][k], down);
  const gone = new Set(piece.tris); cloth.tris = cloth.tris.filter((t) => !gone.has(t)).concat(tris); piece.tris = tris; return piece;
}

/** Where every point of the garment is in the middle of a clap, when the arms reach out in front, moved exactly as the game does it. Also the places of both arms in the garment's own numbers, and how much longer they are then. */
export async function reaching(cloth, { slot = "top", follow = 0, move = "Clap_Hands", share = 0.285 } = {}) {
  const { fitWeights, makeSkin, wearOptions } = await fromRepo("components/snow360ClothesFit.js"), { reweight } = await fromRepo("components/snow360LegField.js"), motion = JSON.parse(fs.readFileSync(path.join(REPO, "art/character/control_rig/aliens_motion.json"))), clip = motion.clips.find((c) => c.name === move), pose = clip.deltas[Math.round(share * (clip.deltas.length - 1))], bone = new Map(motion.bones.map((b, i) => [b, new THREE.Matrix4().fromArray(pose[i])]));
  const body = skinOf(), skin = makeSkin(body.p, body.index, body.bones.map((l, i) => reweight(body.p[3 * i], body.p[3 * i + 1], l, body.p[3 * i + 2]))), lists = fitWeights(Float32Array.from(cloth.points.flatMap((q) => q.p.toArray())), Uint32Array.from(cloth.tris.flatMap((t) => t.c)), cloth.points.map((q) => q.bones.map(([b, w]) => [cloth.names[b], w])), skin, wearOptions(slot, follow));
  const places = cloth.points.map((q, i) => { const p = V(0, 0, 0); for (const [b, w] of lists[i]) p.addScaledVector(bone.has(b) ? q.p.clone().applyMatrix4(bone.get(b)) : q.p, w); return p; });
  const joint = (name) => V(0, 0, 0).setFromMatrixPosition(friend().bind[name]), arms = [["Bone_013", "Bone_011"], ["Bone_018", "Bone_016"]].map((l) => l.map(joint)), back = cloth.at.clone().invert(), long = arms.map(([a, b], k) => { const names = [["Bone_013", "Bone_011"], ["Bone_018", "Bone_016"]][k]; return a.clone().applyMatrix4(bone.get(names[0])).distanceTo(b.clone().applyMatrix4(bone.get(names[1]))) / a.distanceTo(b); });
  return { places, reach: { arms: arms.map((l) => l.map((p) => p.clone().applyMatrix4(back).toArray().map((x) => +x.toFixed(5)))), long: +((long[0] + long[1]) / 2).toFixed(3) } };
}
