/**
 * Embroidered motifs on older clothes, and small helpers that soft_legs.mjs and soft_tops.mjs share. All of them work on what takeApart() of cut_cloth.mjs gives.
 */
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp"; // comes with Next.js
import * as THREE from "three";
import { MeshBVH } from "three-mesh-bvh";
import { REPO } from "../character/control_rig/glb.mjs";
import { clamp, embroidered } from "./outfit_kit.mjs";
import { V, mix, openSky, weld } from "./cut_cloth.mjs";
import { moved } from "./mend_cloth.mjs";

const PRINTS = path.join(REPO, "art/wardrobe_prints/legwear"), SPOTS = JSON.parse(fs.readFileSync(path.join(PRINTS, "motifs.json")));
const made = new Map();
export const once = (key, make) => { if (!made.has(key)) made.set(key, make()); return made.get(key); };
/** The motifs of one photo as one cloth; `places` of a motif: left, top, right, bottom on it. */
export const motifSheet = (sheet) => once(sheet, async () => {
  const s = await embroidered([`legwear/${sheet}.webp`], { wide: 1024, bright: 1.06, rich: 1.12, high: 1, puffy: 0.9, quality: 80, bumpQuality: 66, dark: 0.75, gloss: 0.9 }), [row] = s.rows, { data, info } = await sharp(path.join(PRINTS, `${sheet}.webp`)).ensureAlpha().resize(288, 192).raw().toBuffer({ resolveWithObject: true });
  return { ...s, wide: 1, tall: 1, down: (y) => row.from + y * (row.to - row.from), solid: (x, y) => { let most = 0; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) most = Math.max(most, data[4 * (clamp(Math.floor(y * info.height) + j, 0, info.height - 1) * info.width + clamp(Math.floor(x * info.width) + i, 0, info.width - 1)) + 3]); return most > 60; }, places: SPOTS[sheet], aspect: 1.5 };
});

export const middleOf = (cloth, t) => t.c.reduce((s, i) => s.add(cloth.points[i].p), V(0, 0, 0)).divideScalar(3);
export const normalOf = (cloth, t) => { const [A, B, C] = t.c.map((i) => cloth.points[i].p); return B.clone().sub(A).cross(C.clone().sub(A)); };
/** The open edges [from, to] of these triangles, as places. */
export function openEdges(cloth, tris = cloth.tris) {
  const of = weld(cloth.points), all = new Map(), at = new Map(); for (const t of tris) t.c.forEach((i, k) => { const j = t.c[(k + 1) % 3]; if (of[i] !== of[j]) all.set(`${of[i]}_${of[j]}`, [of[i], of[j]]); at.set(of[i], cloth.points[i].p); });
  return [...all.values()].filter(([a, b]) => !all.has(`${b}_${a}`)).map(([a, b]) => [at.get(a), at.get(b)]);
}
export const farFrom = (edges) => { const lines = edges.map(([a, b]) => [a, b.clone().sub(a)]), d = V(0, 0, 0); return (p) => { let best = 9; for (const [a, w] of lines) { d.copy(p).sub(a); const t = clamp(d.dot(w) / (w.lengthSq() || 1)); best = Math.min(best, d.addScaledVector(w, -t).lengthSq()); } return Math.sqrt(best); }; };
/** Gives every point the shade at its place, before anything is laid on top. */
export const shaded = (cloth) => { openSky(cloth, { tail: false }).forEach((v, i) => { cloth.points[i].sky = v; }); };
export const shadeOf = (sky, own) => { const k = clamp(0.46 + 0.64 * sky); return own.map((c) => c * k ** (1.25 - 0.5 * Math.min(1, c))); }; // darker, and a deeper colour instead of grey

export const STEEP = 0.25, BIG = [0.04, 0.8]; // a motif does not go round a bend sharper than this (how much the cloth there still faces the same way); one longer than the first number of BIG not round a bend sharper than the second: folded over a crease it looks cut off
/** How a motif lies: place(q) says where on it (0 to 1, both ways) the spot q of the cloth comes to lie, measured along the cloth. */
export function lying({ p, n: up, stamp, turn }) {
  const high = Math.abs(up.y) > 0.93 ? V(0, 0, 1) : V(0, 1, 0), x0 = high.clone().cross(up).normalize(), y0 = up.clone().cross(x0), right = x0.clone().multiplyScalar(Math.cos(turn)).addScaledVector(y0, Math.sin(turn)), down = x0.clone().multiplyScalar(Math.sin(turn)).addScaledVector(y0, -Math.cos(turn));
  return (q) => { const d = q.clone().sub(p), a = d.dot(right), c = d.dot(down), flat = Math.hypot(a, c), k = flat > 1e-6 ? d.length() / flat : 1; return [(a * k) / stamp.wide + 0.5, (c * k) / stamp.high + 0.5]; };
}
/** Tells whether a motif lies whole on the cloth: hardly a spot of it is lost in a fold or lies on two layers. */
export function wholeOn(cloth, tris, sheet) {
  const m = tris.map((t) => middleOf(cloth, t)), n = tris.map((t) => normalOf(cloth, t).normalize()), size = Math.max(...tris.map((t, i) => Math.max(...t.c.map((k) => cloth.points[k].p.distanceTo(m[i]))))), G = 40, drawn = sheet.places.map(([l, t, r, b]) => Array.from({ length: G * G }, (_, i) => sheet.solid(l + (((i % G) + 0.5) / G) * (r - l), t + ((Math.floor(i / G) + 0.5) / G) * (b - t))));
  return (one) => {
    const steep = Math.max(one.stamp.wide, one.stamp.high) > BIG[0] ? BIG[1] : STEEP, place = lying(one), reach = Math.hypot(one.stamp.wide, one.stamp.high) / 2 + size, seen = new Uint8Array(G * G);
    tris.forEach((t, i) => {
      if (m[i].distanceTo(one.p) > reach || n[i].dot(one.n) < steep) return; const [[ax, ay], [bx, by], [cx, cy]] = t.c.map((k) => place(cloth.points[k].p).map((x) => x * G - 0.5)), full = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay); if (Math.abs(full) < 1e-9) return;
      for (let y = Math.max(0, Math.ceil(Math.min(ay, by, cy))); y <= Math.min(G - 1, Math.max(ay, by, cy)); y++) for (let x = Math.max(0, Math.ceil(Math.min(ax, bx, cx))); x <= Math.min(G - 1, Math.max(ax, bx, cx)); x++) { const u = ((bx - x) * (cy - y) - (cx - x) * (by - y)) / full, v = ((cx - x) * (ay - y) - (ax - x) * (cy - y)) / full; if (u >= -1e-6 && v >= -1e-6 && u + v <= 1 + 1e-6) seen[y * G + x]++; }
    });
    let all = 0, lost = 0, twice = 0; drawn[one.stamp.k].forEach((is, i) => { if (!is) return; all++; if (!seen[i]) lost++; else if (seen[i] > 2) twice++; }); return lost <= 0.01 * all && twice <= 0.04 * all;
  };
}
/** Sews the motifs on: for each one a piece of the cloth below, cut to its size and lifted a little, so it bends and moves exactly with it. */
export function sewOn(cloth, tris, put, sheet, { lift = 0.0016 } = {}) {
  const { points } = cloth, m = tris.map((t) => middleOf(cloth, t)), n = tris.map((t) => normalOf(cloth, t).normalize()), size = Math.max(...tris.map((t, i) => Math.max(...t.c.map((k) => points[k].p.distanceTo(m[i]))))), add = [], of = weld(points), sides = new Map(); tris.forEach((t, i) => t.c.forEach((k) => (sides.get(of[k]) || sides.set(of[k], []).get(of[k])).push(n[i])));
  const above = (q, w, own) => lift / clamp(Math.min(...(sides.get(of[q]) || [own]).map((x) => x.dot(w))), 0.5, 1); // in a sharp fold a point has to go further to lie as high above both sides
  for (const { p, n: up, stamp, turn } of put) {
    const reach = Math.hypot(stamp.wide, stamp.high) / 2 + size, [l, t, r, b] = sheet.places[stamp.k], place = lying({ p, n: up, stamp, turn }), lifted = new Map(), cuts = new Map();
    const corner = (i) => ({ i, at: place(points[i].p) });
    tris.forEach((tri, i) => {
      if (m[i].distanceTo(p) > reach || n[i].dot(up) < STEEP) return; let poly = tri.c.map(corner);
      for (const [k, s, e] of [[0, 1, 0], [0, -1, 1], [1, 1, 0], [1, -1, 1]]) { // cut to the four sides of the motif
        const f = (q) => s * (q.at[k] - e), next = []; poly.forEach((q, j) => { const o = poly[(j + 1) % poly.length], a = f(q), c = f(o); if (a >= 0) next.push(q); if ((a >= 0) !== (c >= 0)) { const [u, w] = q.i < o.i ? [q, o] : [o, q], key = `${u.i}_${w.i}_${k}${s}`, g = f(u) / (f(u) - f(w)); if (!cuts.has(key)) cuts.set(key, { i: points.push(mix(points[u.i], points[w.i], g)) - 1, at: [0, 1].map((z) => u.at[z] + (w.at[z] - u.at[z]) * g) }); next.push(cuts.get(key)); } }); poly = next; if (!poly.length) return;
      }
      for (let j = 1; j + 1 < poly.length; j++) {
        const c = [poly[0], poly[j], poly[j + 1]], uv = c.map(({ at: [x, y] }) => [l + x * (r - l), t + y * (b - t)]); const D = clamp(Math.ceil(150 * Math.max(...[0, 1, 2].map((q) => Math.hypot(...[0, 1].map((k) => uv[q][k] - uv[(q + 1) % 3][k]))))), 2, 40); let seen = false; for (let a = 0; a <= D && !seen; a++) for (let e = 0; a + e <= D && !seen; e++) seen = sheet.solid(...[0, 1].map((k) => (uv[0][k] * a + uv[1][k] * e + uv[2][k] * (D - a - e)) / D)); if (!seen) continue; // small steps, so that no thin edge of a motif is missed
        add.push({ ...tri, uv1: undefined, kind: "Motifs", tone: "motif", c: c.map(({ i: q }) => { if (!lifted.has(q)) { const o = points[q], w = V(...o.n).transformDirection(cloth.at); lifted.set(q, points.push(moved(cloth, o, o.p.clone().addScaledVector(w, above(q, w, n[i])))) - 1); } return lifted.get(q); }), uv: uv.map(([x, y]) => [x, -sheet.down(y)]) });
      }
    });
  }
  const tree = new MeshBVH(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(Float32Array.from(points.flatMap((q) => q.p.toArray())), 3)).setIndex(tris.flatMap((t) => t.c)), { indirect: true }); // beside a tail another fold of the knit can come close: there the motif is lifted off that one too
  for (const i of new Set(add.flatMap((t) => t.c))) for (let k = 0; k < 4; k++) { const q = points[i], hit = tree.closestPointToPoint(q.p); if (hit.distance > 0.0011) break; points[i] = moved(cloth, q, q.p.clone().addScaledVector(n[hit.faceIndex], 0.0013 - hit.distance), V(...q.n).transformDirection(cloth.at)); }
  cloth.tris.push(...add); return add.length;
}

/** Finds what a new point takes over from the old cloth: the bones and the changes of shape of the nearest place on it. */
export function oldPlace(cloth, tris) {
  const { points } = cloth, tree = new MeshBVH(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(Float32Array.from(points.flatMap((q) => q.p.toArray())), 3)).setIndex(tris.flatMap((t) => t.c)), { indirect: true }), k = V(0, 0, 0);
  return (p, n) => { const hit = tree.closestPointToPoint(p), c = tris[hit.faceIndex].c.map((i) => points[i]); THREE.Triangle.getBarycoord(hit.point, ...c.map((q) => q.p), k); const [a, b, d] = k.toArray().map((x) => clamp(x)), q = mix(mix(c[0], c[1], a + b ? b / (a + b) : 0), c[2], d / (a + b + d)); return moved(cloth, q, p, n); };
}
