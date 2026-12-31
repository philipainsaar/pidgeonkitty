// Soft shapes for clothes: cushions, tubes, puffs, ribbons and "the friend's own body, a little bigger", with painted
// pictures, written as a small .glb without bones. new_looks.mjs builds the items with it.
//
// Everything here is measured the way the game shows a friend: front = +x, up = +y, the friend's left = +z, 1.36 units
// for a metre. toRest() turns that into the models' own space (metres, front = +z).
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp"; // comes with Next.js
import * as THREE from "three";
import { MeshBVH } from "three-mesh-bvh";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { REPO, fromRepo, openCharacter } from "../character/control_rig/glb.mjs";

const { MeshoptEncoder } = await fromRepo("node_modules/meshoptimizer/meshopt_encoder.js");
const { MeshoptSimplifier } = await fromRepo("node_modules/meshoptimizer/meshopt_simplifier.js");
await MeshoptEncoder.ready;
await MeshoptSimplifier.ready;

export const SCALE = 1.36, SHIFT = 0.16;
export const V = (x, y, z) => new THREE.Vector3(x, y, z);
const vec = (a) => (a.isVector3 ? a : V(...a));
export const fromRest = (p) => V(p.z * SCALE + SHIFT, p.y * SCALE, -p.x * SCALE);
export const toRest = (p) => V(-p.z / SCALE, p.y / SCALE, (p.x - SHIFT) / SCALE);

// ---- colours (red, green, blue between 0 and 1, linear)
export const ink = (hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
export const mix = (a, b, t) => a.map((x, k) => x + (b[k] - x) * t);
export const shade = (a, k) => a.map((x) => x * k);
export const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const fract = (x) => x - Math.floor(x);
const speck = (x, y, z) => { x = fract(x * 0.3183099 + 0.1) * 17; y = fract(y * 0.3183099 + 0.1) * 17; z = fract(z * 0.3183099 + 0.1) * 17; return fract(x * y * z * (x + y + z)); };
/** Soft random spots, 0 to 1. */
export function noise(x, y, z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), ease = (t) => t * t * (3 - 2 * t), a = ease(x - i), b = ease(y - j), c = ease(z - k);
  const row = (dj, dk) => { const l = speck(i, j + dj, k + dk); return l + (speck(i + 1, j + dj, k + dk) - l) * a; };
  const side = (dk) => { const l = row(0, dk); return l + (row(1, dk) - l) * b; };
  const l = side(0);
  return l + (side(1) - l) * c;
}
export const cloudy = (p, k) => noise(p.x * k, p.y * k, p.z * k) * 0.55 + noise(p.x * k * 2.1, p.y * k * 2.1, p.z * k * 2.1) * 0.3 + noise(p.x * k * 4.3, p.y * k * 4.3, p.z * k * 4.3) * 0.15;
/** The same row of random numbers every time. */
export const dice = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

// ---- the body
const cache = new Map();
/** A friend's body at rest: points, how much each follows the arms / head / tail, and rays against it. */
export function bodyOf(friend, { tuck = 0 } = {}) {
  const key = `${friend}${tuck}`;
  if (cache.has(key)) return cache.get(key);
  const c = openCharacter(`alien-${friend}`), mesh = c.g.meshes[c.bodyNode.mesh], skin = c.g.skins[c.bodyNode.skin], D = c.dequant(c.g, c.acc, skin);
  const names = skin.joints.map((j) => c.g.nodes[j].name), at = new Map(), points = [], share = [], tri = [];
  const morphs = (mesh.weights || []).map((w, i) => (mesh.extras?.targetNames?.[i] === "Feet_Tuck" ? tuck : w));
  for (const q of mesh.primitives) {
    const p = Float64Array.from(c.acc(q.attributes.POSITION)), joint = c.acc(q.attributes.JOINTS_0), weight = c.acc(q.attributes.WEIGHTS_0), of = [];
    morphs.forEach((a, t) => { if (!a || !q.targets?.[t]?.POSITION) return; const d = c.acc(q.targets[t].POSITION); for (let i = 0; i < p.length; i++) p[i] += a * d[i]; });
    for (let i = 0; i < p.length / 3; i++) {
      const v = fromRest(V(p[3 * i], p[3 * i + 1], p[3 * i + 2]).applyMatrix4(D)), id = v.toArray().map((x) => Math.round(x * 5e3)).join();
      if (!at.has(id)) {
        const s = { arm: 0, head: 0, tail: 0, antenna: 0 };
        for (let k = 0; k < 4; k++) { const n = names[joint[4 * i + k]], w = weight[4 * i + k]; if (/Bone_01[123678]/.test(n)) s.arm += w; if (/Bone_01[45]/.test(n)) s.head += w; if (/Tail/.test(n)) s.tail += w; if (/Antenna/.test(n)) s.antenna += w; }
        at.set(id, points.length); points.push(v); share.push(s);
      }
      of.push(at.get(id));
    }
    const index = c.acc(q.indices);
    for (let i = 0; i < index.length; i += 3) { const t = [of[index[i]], of[index[i + 1]], of[index[i + 2]]]; if (new Set(t).size === 3) tri.push(...t); }
  }
  const near = points.map(() => new Set());
  for (let i = 0; i < tri.length; i += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) { near[tri[i + a]].add(tri[i + b]); near[tri[i + b]].add(tri[i + a]); }
  const rays = (keep) => {
    const g = new THREE.BufferGeometry(), index = [];
    for (let i = 0; i < tri.length; i += 3) if (keep(tri[i])) index.push(tri[i], tri[i + 1], tri[i + 2]);
    g.setAttribute("position", new THREE.Float32BufferAttribute(points.flatMap((p) => p.toArray()), 3)); g.setIndex(index);
    const bvh = new MeshBVH(g), ray = new THREE.Ray();
    /** From inside the body outwards: where the skin is, `off` further out, and which way it faces. */
    return (from, way, off = 0) => {
      ray.origin.copy(vec(from)); ray.direction.copy(vec(way)).normalize();
      const h = bvh.raycastFirst(ray, THREE.DoubleSide);
      if (!h) return null;
      const n = h.face.normal.clone();
      if (n.dot(ray.direction) < 0) n.negate();
      return { p: h.point.clone().addScaledVector(n, off), n, d: h.distance };
    };
  };
  const bone = (name) => { const e = c.bind[name].elements; return fromRest(V(e[12], e[13], e[14])); };
  const body = { friend, points, share, tri, near, bone, hit: rays(() => true), torso: rays((i) => share[i].arm < 0.5 && share[i].tail < 0.3) };
  cache.set(key, body);
  return body;
}

// ---- shapes. A shape is { g: geometry, uv: its flat pattern in game units, pat: numbers for the painter }
const shape = (pos, index, uv, pat = uv) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(index); g.computeVertexNormals();
  return { g, uv: Float32Array.from(uv), pat: Float32Array.from(pat) };
};
/** Points that lie on the same spot get the same normal, so a seam in the pattern does not show in the light. */
function closeSeams(s) {
  const N = s.g.attributes.normal, P = s.g.attributes.position, at = new Map();
  for (let i = 0; i < P.count; i++) { const id = [P.getX(i), P.getY(i), P.getZ(i)].map((x) => Math.round(x * 2e4)).join(); (at.get(id) || at.set(id, []).get(id)).push(i); }
  for (const list of at.values()) if (list.length > 1) { const n = V(0, 0, 0); for (const i of list) n.add(V(N.getX(i), N.getY(i), N.getZ(i))); n.normalize(); for (const i of list) N.setXYZ(i, n.x, n.y, n.z); }
  return s;
}
/** Moves a shape: m = a matrix. */
export function moved(s, m) { s.g.applyMatrix4(m); return s; }
/** Stands on the surface at p: its own z looks along n, its y is up. */
export function standing(p, n, { up = [0, 1, 0], turn = 0, scale = 1 } = {}) {
  const z = vec(n).clone().normalize(), y = vec(up).clone();
  y.addScaledVector(z, -y.dot(z)).normalize();
  const x = y.clone().cross(z);
  return new THREE.Matrix4().makeBasis(x, y, z).setPosition(vec(p)).multiply(new THREE.Matrix4().makeRotationZ(turn)).multiply(new THREE.Matrix4().makeScale(scale, scale, scale));
}

/** A sheet of points f(i / nu, j / nv). */
export function sheet(f, nu, nv, { flip = false, wide = 1, high = 1, seam = false } = {}) {
  const pos = [], uv = [], pat = [], index = [];
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const p = vec(f(i / nu, j / nv)); pos.push(p.x, p.y, p.z); pat.push(i / nu, j / nv); uv.push((i / nu) * wide, (j / nv) * high); }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + nv + 1; index.push(...(flip ? [a, a + 1, b, a + 1, b + 1, b] : [a, b, a + 1, a + 1, b, b + 1])); }
  const s = shape(pos, index, uv, pat);
  return seam ? closeSeams(s) : s;
}

/** A tube along points. a = half its size outwards (away from `mid`), b = half its size sideways: numbers or functions of 0..1. */
export function tube(points, { closed = false, a = 0.03, b = a, mid, seg, round = 12, flat = 2, caps = true, ridge } = {}) {
  const curve = new THREE.CatmullRomCurve3(points.map(vec), closed, "centripetal"), length = curve.getLength(), f = (x) => (typeof x === "function" ? x : () => x), A = f(a), B = f(b);
  const n = seg || Math.max(6, Math.round(length / 0.02)), middle = mid && vec(mid), pos = [], uv = [], pat = [], index = [], girth = Math.PI * (A(0.5) + B(0.5));
  let before = null;
  for (let i = 0; i <= n; i++) {
    const t = i / n, k = closed ? t % 1 : t, p = curve.getPointAt(k), T = curve.getTangentAt(k), O = middle ? p.clone().sub(middle) : before ? before.clone() : Math.abs(T.y) < 0.9 ? V(0, 1, 0) : V(1, 0, 0);
    O.addScaledVector(T, -O.dot(T)).normalize(); before = O;
    const S = T.clone().cross(O), end = closed || !caps ? 1 : Math.sqrt(Math.max(0, 1 - Math.max(0, 1 - (Math.min(t, 1 - t) * length) / Math.max(1e-4, Math.min(A(t), B(t)))) ** 2));
    for (let j = 0; j <= round; j++) {
      const w = (j / round) * Math.PI * 2, c = Math.cos(w), s = Math.sin(w), e = 2 / flat, more = 1 + (ridge ? ridge(t, j / round) : 0);
      const q = p.clone().addScaledVector(O, Math.sign(c) * Math.abs(c) ** e * A(t) * more * end).addScaledVector(S, Math.sign(s) * Math.abs(s) ** e * B(t) * more * end);
      pos.push(q.x, q.y, q.z); uv.push(t * length, (j / round) * girth); pat.push(t, j / round);
    }
  }
  for (let i = 0; i < n; i++) for (let j = 0; j < round; j++) { const q = i * (round + 1) + j, r = q + round + 1; index.push(q, q + 1, r, q + 1, r + 1, r); }
  return closeSeams(shape(pos, index, uv, pat));
}

const lens = (s, p) => Math.max(0, 1 - s ** p) ** (1 / p);
/** A cushion with any outline(t) -> [x, y], lying in its own x/y plane with its front to +z. `z(x, y)` tells how high it is there. */
export function cushion(outline, high, { back = 0.3, p = 2.3, around = 60, rings = 8, crease } = {}) {
  const pos = [], uv = [], index = [], wide = Math.max(...Array.from({ length: 60 }, (_, i) => Math.abs(outline(i / 60)[0]))) * 2 + 0.01, rim = Array.from({ length: 180 }, (_, i) => outline(i / 180));
  const lift = (x, y, s) => high * lens(s, p) + (crease ? crease(x, y, s) : 0);
  for (const side of back ? [1, -1] : [1]) {
    const n = side > 0 ? rings : Math.max(2, Math.round(rings / 3)), base = pos.length / 3;
    pos.push(0, 0, side > 0 ? lift(0, 0, 0) : -high * back); uv.push(side > 0 ? 0 : wide, 0);
    for (let i = 0; i <= around; i++) for (let j = 1; j <= n; j++) { const s = Math.sin((j / n) * (Math.PI / 2)), [X, Y] = outline(i / around), x = X * s, y = Y * s; pos.push(x, y, side > 0 ? lift(x, y, s) : -high * back * lens(s, p)); uv.push(x + (side > 0 ? 0 : wide), y); }
    for (let i = 0; i < around; i++) { const a = base + 1 + i * n, b = a + n; index.push(...(side > 0 ? [base, a, b] : [base, b, a])); for (let j = 0; j < n - 1; j++) index.push(...(side > 0 ? [a + j, a + j + 1, b + j, b + j, a + j + 1, b + j + 1] : [a + j, b + j, a + j + 1, b + j, b + j + 1, a + j + 1])); }
  }
  // The outline may run either way round: turn the triangles over when the front looks back.
  let area = 0; rim.forEach(([x, y], i) => { const [u, v] = rim[(i + 1) % rim.length]; area += x * v - u * y; });
  if (area < 0) for (let i = 0; i < index.length; i += 3) [index[i + 1], index[i + 2]] = [index[i + 2], index[i + 1]];
  const s = closeSeams(shape(pos, index, uv));
  s.z = (x, y) => { let best = 9, k = 0; const w = Math.atan2(y, x); for (const [X, Y] of rim) { const d = Math.atan2(Y, X) - w, e = Math.abs(Math.atan2(Math.sin(d), Math.cos(d))); if (e < best) { best = e; k = Math.hypot(x, y) / Math.hypot(X, Y); } } k = Math.min(1, k); return lift(x, y, k); };
  return s;
}
/** An outline with soft corners. */
export function rounded(corners, soft) {
  let q = corners;
  for (let i = 0; i < 4; i++) { const n = [], c = i ? 0.25 : soft; q.forEach((a, j) => { const b = q[(j + 1) % q.length]; n.push([a[0] + (b[0] - a[0]) * c, a[1] + (b[1] - a[1]) * c], [a[0] + (b[0] - a[0]) * (1 - c), a[1] + (b[1] - a[1]) * (1 - c)]); }); q = n; }
  const far = [0];
  for (let i = 1; i <= q.length; i++) far.push(far[i - 1] + Math.hypot(q[i % q.length][0] - q[i - 1][0], q[i % q.length][1] - q[i - 1][1]));
  return (t) => { const d = fract(t) * far.at(-1); let i = 1; while (far[i] < d) i++; const k = (d - far[i - 1]) / (far[i] - far[i - 1]), a = q[i - 1], b = q[i % q.length]; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; };
}
export const starOutline = (r, inner = 0.56, soft = 0.2) => rounded(Array.from({ length: 10 }, (_, i) => { const a = Math.PI / 2 + (i * Math.PI) / 5, d = i % 2 ? r * inner : r * 1.08; return [Math.cos(a) * d, Math.sin(a) * d]; }), soft);
export const heartOutline = (r) => (t) => { const a = t * Math.PI * 2; return [r * Math.sin(a) ** 3, r * 0.0625 * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) + r * 0.1]; };

/** Round puffs [[place, radius, how high (1 = round)]...]. What is hidden inside another puff (or where hidden(p) says so) is left out. */
export function puffs(list, { detail = 4, hidden, squash } = {}) {
  const pos = [], uv = [], index = [], balls = list.map(([p, r, high = 1]) => ({ p: vec(p), r, high }));
  const within = (q, b) => { const d = q.clone().sub(b.p); d.y /= b.high; return d.length() / b.r; };
  for (const b of balls) {
    const g = mergeVertices((() => { const s = new THREE.IcosahedronGeometry(1, detail); s.deleteAttribute("uv"); s.deleteAttribute("normal"); return s; })()), P = g.attributes.position, base = pos.length / 3, gone = [];
    for (let i = 0; i < P.count; i++) {
      const d = V(P.getX(i), P.getY(i), P.getZ(i)), q = b.p.clone().add(V(d.x * b.r, d.y * b.r * b.high, d.z * b.r));
      gone.push(balls.some((o) => o !== b && within(q, o) < 0.9) || !!hidden?.(q)); pos.push(q.x, q.y, q.z);
      // Flat pattern of a ball: seen from the front pole, so hairs stay about the same size all over.
      const w = Math.acos(Math.max(-1, Math.min(1, d.z))), l = Math.hypot(d.x, d.y) || 1; uv.push((d.x / l) * w * b.r, (d.y / l) * w * b.r);
    }
    const ix = g.index.array;
    for (let i = 0; i < ix.length; i += 3) if (!(gone[ix[i]] && gone[ix[i + 1]] && gone[ix[i + 2]])) index.push(base + ix[i], base + ix[i + 1], base + ix[i + 2]);
  }
  if (squash) for (let i = 2; i < pos.length; i += 3) pos[i] *= squash;
  return shape(pos, index, uv);
}
/** A row of puffs along a closed line. */
export function puffRing(line, r, n, { uneven = 0.15, seed = 7, ...rest } = {}) {
  const curve = new THREE.CatmullRomCurve3(line, true), roll = dice(seed);
  return puffs(Array.from({ length: n }, (_, i) => { const p = curve.getPointAt(i / n), s = r * (1 - uneven + roll() * 2 * uneven); p.y += (roll() - 0.5) * r * 0.5; return [p, s]; }), rest);
}

/** The friend's own shape, blown up: keep(p, share) picks the part, off(p, share) tells how far out. Its pattern is unrolled around the body and each arm. */
export function second(body, keep, off, { soft = 2, triangles, arms = false, legs = -9 } = {}) {
  const { points, share, tri, near } = body, n = points.map(() => V(0, 0, 0)), e = V(0, 0, 0), f = V(0, 0, 0);
  for (let i = 0; i < tri.length; i += 3) { const [a, b, c] = [tri[i], tri[i + 1], tri[i + 2]]; e.subVectors(points[b], points[a]); f.subVectors(points[c], points[a]); e.cross(f); for (const k of [a, b, c]) n[k].add(e); }
  let N = n.map((x) => x.normalize());
  for (let k = 0; k < 6; k++) N = N.map((x, i) => { const s = x.clone(); for (const j of near[i]) s.add(N[j]); return s.normalize(); });
  let out = points.map((p, i) => p.clone().addScaledVector(N[i], off(p, share[i])));
  for (let k = 0; k < soft; k++) out = out.map((q, i) => { if (!near[i].size) return q; const s = V(0, 0, 0); for (const j of near[i]) s.add(out[j]); return q.clone().lerp(s.multiplyScalar(1 / near[i].size), 0.5); });
  const good = points.map((p, i) => keep(p, share[i]));
  let index = [];
  for (let i = 0; i < tri.length; i += 3) if (good[tri[i]] && good[tri[i + 1]] && good[tri[i + 2]]) index.push(tri[i], tri[i + 1], tri[i + 2]);
  // Small loose crumbs at the edge go.
  { const up = new Map(), top = (x) => { for (let n; (n = up.get(x)) !== undefined && n !== x; x = n) { const far = up.get(n); if (far !== undefined) up.set(x, far); } return x; }; for (let i = 0; i < index.length; i += 3) for (const k of [1, 2]) { const a = top(index[i]), b = top(index[i + k]); if (a !== b) up.set(a, b); } const size = new Map(); for (let i = 0; i < index.length; i += 3) { const t = top(index[i]); size.set(t, (size.get(t) || 0) + 1); } index = index.filter((_, i) => size.get(top(index[3 * Math.floor(i / 3)])) > 60); }
  if (triangles && index.length / 3 > triangles) index = Array.from(MeshoptSimplifier.simplify(Uint32Array.from(index), Float32Array.from(out.flatMap((p) => p.toArray())), 3, triangles * 3, 0.02)[0]);
  // Patterns: 0 = body, 1 / 2 = left / right arm, 3 / 4 = left / right leg below the height `legs`, 5 / 6 = what looks up / down.
  const ends = [1, -1].map((s) => { const a = body.bone(s > 0 ? "Bone_013" : "Bone_018"), b = body.bone(s > 0 ? "Bone_011" : "Bone_016"), d = b.clone().sub(a).normalize(), y = V(0, 1, 0).addScaledVector(d, -d.y).normalize(); return { a, d, y, x: y.clone().cross(d), s }; });
  const middle = V(0.22, 0, 0), where = (i, chart) => { const p = out[i]; if (chart > 4) return { w: p.x, t: chart === 5 ? -p.z : p.z, r: 1 }; if (chart > 2) { const s = chart === 3 ? 1 : -1, x = p.x - 0.25, z = (p.z - s * 0.25) * s; return { w: Math.atan2(z, x), t: p.y, r: Math.hypot(x, z) }; } if (!chart) return { w: Math.atan2(p.z - middle.z, p.x - middle.x), t: p.y, r: Math.hypot(p.z, p.x - middle.x) }; const m = ends[chart - 1], q = p.clone().sub(m.a), t = q.dot(m.d); q.addScaledVector(m.d, -t); return { w: Math.atan2(q.dot(m.x), q.dot(m.y)), t, r: q.length() }; };
  const girth = [0, 1, 2, 3, 4, 5, 6].map(() => [0, 0]), chartOf = [];
  for (let i = 0; i < index.length; i += 3) { const v = [index[i], index[i + 1], index[i + 2]], s = v.reduce((x, k) => x + share[k].arm, 0) / 3, left = v.reduce((x, k) => x + out[k].z, 0) > 0, chart = arms && s > 0.5 ? (left ? 1 : 2) : v.reduce((x, k) => x + out[k].y, 0) / 3 < legs ? (left ? 3 : 4) : 0, up = chart ? 0 : v.reduce((x, k) => x + N[k].y, 0) / 3, look = up > 0.72 ? 5 : up < -0.72 ? 6 : chart; chartOf.push(look); for (const k of v) { girth[look][0] += where(k, look).r; girth[look][1]++; } }
  const wide = (chart) => girth[chart][0] / girth[chart][1];
  // The body's seam runs down its left side under the arm, the seams of arms and legs on the inside.
  const START = [1.9, Math.PI, Math.PI, -Math.PI / 2, -Math.PI / 2, -9, -9], pos = [], uv = [], pat = [], at = new Map(), list = [];
  for (let i = 0; i < index.length; i += 3) {
    const chart = chartOf[i / 3], v = [index[i], index[i + 1], index[i + 2]].map((k) => ({ k, ...where(k, chart) })), turn = (w) => { if (chart > 4) return w; let x = w - START[chart]; while (x < 0) x += Math.PI * 2; while (x >= Math.PI * 2) x -= Math.PI * 2; return x; };
    const w = v.map((q) => turn(q.w)); if (chart < 5 && Math.max(...w) - Math.min(...w) > Math.PI) w.forEach((x, k) => { if (x < Math.PI) w[k] = x + Math.PI * 2; });
    v.forEach((q, k) => { const id = `${chart}|${q.k}|${w[k] >= Math.PI * 2 ? 1 : 0}`; if (!at.has(id)) { at.set(id, pos.length / 3); pos.push(...out[q.k].toArray()); uv.push(w[k] * wide(chart) + chart * 40, q.t); pat.push(share[q.k].arm, 0); } list.push(at.get(id)); });
  }
  const s = closeSeams(shape(pos, list, uv, pat));
  return s;
}

/** A line around the body: from the middle c outwards, across `axis`. */
export function around(hit, c, axis, { n = 48, off = 0, max = 9, most = 9, soft = 4 } = {}) {
  const m = vec(c), a = vec(axis).clone().normalize(), x = V(1, 0, 0).addScaledVector(a, -a.x).normalize(), z = x.clone().cross(a), far = [];
  for (let i = 0; i < n; i++) { const t = (i / n) * Math.PI * 2, h = hit(m, x.clone().multiplyScalar(Math.cos(t)).addScaledVector(z, Math.sin(t))); far.push(h && h.d < max ? h.d : null); }
  // Where nothing was hit, the line goes smoothly from one side of the gap to the other.
  let line = far.map((d, i) => { if (d !== null) return Math.min(d, most); let a1 = 1, b1 = 1; while (a1 < n && far[(i + a1) % n] === null) a1++; while (b1 < n && far[(i - b1 + n) % n] === null) b1++; return Math.min(most, (far[(i + a1) % n] * b1 + far[(i - b1 + n) % n] * a1) / (a1 + b1)); });
  for (let k = 0; k < soft; k++) line = line.map((d, i) => d * 0.5 + (line[(i + 1) % n] + line[(i + n - 1) % n]) * 0.25);
  return line.map((d, i) => { const t = (i / n) * Math.PI * 2; return m.clone().addScaledVector(x, Math.cos(t) * (d + off)).addScaledVector(z, Math.sin(t) * (d + off)); });
}

// ---- pictures and the file
/** Lays the patterns next to each other on a square picture. Returns how many pixels one unit gets, and where each pattern goes. */
function lay(boxes, W, H, gap) {
  const order = boxes.map((_, i) => i).sort((a, b) => boxes[b].h - boxes[a].h), fits = (k) => { const at = []; let x = gap, y = gap, row = 0; for (const i of order) { const w = boxes[i].w * k + gap * 2, h = boxes[i].h * k + gap * 2; if (w > W) return null; if (x + w > W) { x = gap; y += row; row = 0; } at[i] = [x, y]; x += w; row = Math.max(row, h); } return y + row <= H ? at : null; };
  let low = 1, high = 20000;
  for (let i = 0; i < 40; i++) { const m = (low + high) / 2; if (fits(m)) low = m; else high = m; }
  return { k: low, at: fits(low) };
}
const toByte = (x) => { const c = Math.min(1, Math.max(0, x)); return Math.round(255 * (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055)); };

/** Paints one material's shapes. Every shape: { g, uv, pat, paint(p, a, b), relief(p, a, b) }. Changes uv to picture places. */
async function picture(shapes, { size = 1024, gap = 5, quality = 88 }) {
  // Loose patterns inside one shape (body, arms, front and back of a cushion) are laid apart.
  const pieces = [];
  shapes.forEach((s) => {
    const n = s.uv.length / 2, up = Array.from({ length: n }, (_, i) => i), top = (x) => { while (up[x] !== x) x = up[x] = up[up[x]]; return x; }, ix = s.g.index.array;
    for (let i = 0; i < ix.length; i += 3) for (const k of [1, 2]) up[top(ix[i])] = top(ix[i + k]);
    const box = new Map();
    for (let i = 0; i < n; i++) { const t = top(i), b = box.get(t) || box.set(t, { s, list: [], x0: 9e9, y0: 9e9, x1: -9e9, y1: -9e9 }).get(t); b.list.push(i); b.x0 = Math.min(b.x0, s.uv[2 * i]); b.x1 = Math.max(b.x1, s.uv[2 * i]); b.y0 = Math.min(b.y0, s.uv[2 * i + 1]); b.y1 = Math.max(b.y1, s.uv[2 * i + 1]); }
    for (const b of box.values()) pieces.push(b);
  });
  // `fine`: share of the picture's sharpness a shape needs (plain small things need little).
  const boxes = pieces.map((b) => ({ w: (b.x1 - b.x0) * (b.s.fine || 1), h: (b.y1 - b.y0) * (b.s.fine || 1) })), { k, at } = lay(boxes, size, size, gap);
  const place = new Map(shapes.map((s) => [s, new Float32Array(s.uv.length)]));
  pieces.forEach((b, i) => { const f = k * (b.s.fine || 1), to = place.get(b.s); for (const v of b.list) { to[2 * v] = at[i][0] + gap + (b.s.uv[2 * v] - b.x0) * f; to[2 * v + 1] = at[i][1] + gap + (b.s.uv[2 * v + 1] - b.y0) * f; } });
  const colour = Buffer.alloc(size * size * 3), high = new Float32Array(size * size), done = new Uint8Array(size * size), per = new Float32Array(size * size), p = V(0, 0, 0);
  let bumpy = false;
  for (const s of shapes) {
    const q = place.get(s), P = s.g.attributes.position.array, ix = s.g.index.array, f = k * (s.fine || 1); if (s.relief) bumpy = true;
    for (let t = 0; t < ix.length; t += 3) {
      const [a, b, c] = [ix[t], ix[t + 1], ix[t + 2]], ax = q[2 * a], ay = q[2 * a + 1], bx = q[2 * b] - ax, by = q[2 * b + 1] - ay, cx = q[2 * c] - ax, cy = q[2 * c + 1] - ay, area = bx * cy - cx * by;
      if (Math.abs(area) < 1e-9) continue;
      const x0 = Math.max(0, Math.floor(Math.min(0, bx, cx) + ax - 2)), x1 = Math.min(size - 1, Math.ceil(Math.max(0, bx, cx) + ax + 2)), y0 = Math.max(0, Math.floor(Math.min(0, by, cy) + ay - 2)), y1 = Math.min(size - 1, Math.ceil(Math.max(0, by, cy) + ay + 2));
      const edge = 2 / Math.max(1, Math.sqrt(Math.abs(area)));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const dx = x + 0.5 - ax, dy = y + 0.5 - ay; let v = (dx * cy - cx * dy) / area, w = (bx * dy - dx * by) / area, u = 1 - v - w; const o = y * size + x, inside = u >= -1e-6 && v >= -1e-6 && w >= -1e-6;
        if (done[o] === 2 || (!inside && (done[o] || u < -edge || v < -edge || w < -edge))) continue;
        if (!inside) { u = Math.max(0, u); v = Math.max(0, v); w = Math.max(0, w); const all = u + v + w; u /= all; v /= all; w /= all; }
        done[o] = inside ? 2 : 1;
        p.set(P[3 * a] * u + P[3 * b] * v + P[3 * c] * w, P[3 * a + 1] * u + P[3 * b + 1] * v + P[3 * c + 1] * w, P[3 * a + 2] * u + P[3 * b + 2] * v + P[3 * c + 2] * w);
        const m = s.pat[2 * a] * u + s.pat[2 * b] * v + s.pat[2 * c] * w, n = s.pat[2 * a + 1] * u + s.pat[2 * b + 1] * v + s.pat[2 * c + 1] * w, rgb = s.paint(p, m, n);
        colour[3 * o] = toByte(rgb[0]); colour[3 * o + 1] = toByte(rgb[1]); colour[3 * o + 2] = toByte(rgb[2]); high[o] = s.relief ? s.relief(p, m, n) : 0; per[o] = f;
      }
    }
    for (let i = 0; i < q.length; i++) s.uv[i] = q[i] / size;
  }
  // Fill the empty rest with the colours next to it, so nothing bleeds in from far away.
  for (let round = 0; round < 6; round++) { const was = done.slice(); for (let y = 1; y < size - 1; y++) for (let x = 1; x < size - 1; x++) { const o = y * size + x; if (was[o]) continue; for (const d of [-1, 1, -size, size]) if (was[o + d]) { done[o] = 1; colour.copy(colour, 3 * o, 3 * (o + d), 3 * (o + d) + 3); high[o] = high[o + d]; per[o] = per[o + d]; break; } } }
  const sum = [0, 0, 0]; let n = 0; for (let o = 0; o < done.length; o += 7) if (done[o]) { n++; for (let c = 0; c < 3; c++) sum[c] += colour[3 * o + c]; }
  for (let o = 0; o < done.length; o++) if (!done[o]) for (let c = 0; c < 3; c++) colour[3 * o + c] = sum[c] / n;
  const webp = (data, options) => sharp(data, { raw: { width: size, height: size, channels: 3 } }).webp({ effort: 6, ...options }).toBuffer(), result = { map: await webp(colour, { quality }), unit: size / k };
  if (bumpy) {
    const data = Buffer.alloc(size * size * 3), get = (x, y) => high[Math.min(size - 1, Math.max(0, y)) * size + Math.min(size - 1, Math.max(0, x))];
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const o = y * size + x; let a = 0, b = 0; if (done[o] === 2 && x && y && x < size - 1 && y < size - 1 && done[o - 1] && done[o + 1] && done[o - size] && done[o + size]) { a = -((get(x + 1, y) - get(x - 1, y)) / 2) * per[o]; b = ((get(x, y + 1) - get(x, y - 1)) / 2) * per[o]; } const l = Math.hypot(a, b, 1); data[3 * o] = Math.round(127.5 * (a / l + 1)); data[3 * o + 1] = Math.round(127.5 * (b / l + 1)); data[3 * o + 2] = Math.round(127.5 * (1 / l + 1)); }
    result.normal = await webp(data, { quality: 84 });
  }
  return result;
}

/**
 * Writes shapes as a .glb without bones. materials: { name: { shapes, size, rough, sheen, coat, fur, tile, art } }.
 * A shape may have tint(p, a, b): a colour that its picture is multiplied with, point by point, for slow changes of colour over a repeated fabric.
 */
export async function writeShapes(file, node, materials) {
  const g = { asset: { version: "2.0", generator: "SNOW360 soft shapes" }, extensionsUsed: ["EXT_texture_webp", "EXT_meshopt_compression"], extensionsRequired: ["EXT_texture_webp"], scene: 0, scenes: [{ nodes: [0] }], nodes: [{ name: node, mesh: 0 }], meshes: [{ name: node, primitives: [] }], materials: [], textures: [], images: [], samplers: [{ magFilter: 9729, minFilter: 9987, wrapS: 10497, wrapT: 10497 }], accessors: [], bufferViews: [], buffers: [] };
  const parts = []; let length = 0;
  const put = (data) => { const b = Buffer.from(data.buffer, data.byteOffset, data.byteLength), o = length; parts.push(b, Buffer.alloc((4 - (b.length % 4)) % 4)); length += Math.ceil(b.length / 4) * 4; g.bufferViews.push({ buffer: 0, byteOffset: o, byteLength: b.length }); return g.bufferViews.length - 1; };
  const accessor = (data, type, more = {}) => { const n = { SCALAR: 1, VEC2: 2, VEC3: 3 }[type]; g.accessors.push({ bufferView: put(data), componentType: data instanceof Float32Array ? 5126 : data instanceof Uint16Array ? 5123 : 5125, count: data.length / n, type, ...more }); return g.accessors.length - 1; };
  const known = new Map(), texture = (webp) => { if (!known.has(webp)) known.set(webp, newTexture(webp)); return { index: known.get(webp).index }; }; // the same picture only once
  const newTexture = (webp) => { g.images.push({ bufferView: put(webp), mimeType: "image/webp" }); g.textures.push({ sampler: 0, extensions: { EXT_texture_webp: { source: g.images.length - 1 } } }); return { index: g.textures.length - 1 }; };
  const use = (name, value) => { if (!g.extensionsUsed.includes(name)) g.extensionsUsed.push(name); return { [name]: value }; };
  const report = [];
  for (const [name, m] of Object.entries(materials)) {
    const shapes = m.shapes.filter(Boolean); if (!shapes.length) continue;
    let art;
    if (m.art) art = m.art; // a finished picture, like fabric() in outfit_kit.mjs makes: the shapes' uv are places on it
    else if (m.tile) { // one small picture, repeated: soft white fluff and the like
      const S = 256, data = Buffer.alloc(S * S * 3), roll = (x, y) => { const f = (a, b, k) => noise(a * k, b * k, 3.7 * k), u = x / S, v = y / S, blend = (h) => { const a = h(u, v), b = h(u - 1, v), c = h(u, v - 1), d = h(u - 1, v - 1); return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v; }; return blend((a, b) => 0.6 * f(a + 5, b + 5, 9) + 0.4 * f(a + 5, b + 5, 21)); };
      for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const c = m.paint(roll(x, y)); for (let k = 0; k < 3; k++) data[3 * (y * S + x) + k] = toByte(c[k]); }
      art = { map: await sharp(data, { raw: { width: S, height: S, channels: 3 } }).webp({ quality: 90 }).toBuffer(), unit: m.tile }; for (const s of shapes) for (let i = 0; i < s.uv.length; i++) s.uv[i] /= m.tile;
    } else art = await picture(shapes, m);
    const count = shapes.reduce((n, s) => n + s.g.attributes.position.count, 0), pos = new Float32Array(3 * count), nor = new Float32Array(3 * count), uv = new Float32Array(2 * count), index = [], tints = shapes.some((s) => s.tint) && new Float32Array(3 * count).fill(1); let base = 0;
    if (tints) for (const s of shapes) { const P = s.g.attributes.position; if (s.tint) for (let i = 0; i < P.count; i++) tints.set(s.tint(V(P.getX(i), P.getY(i), P.getZ(i)), s.pat[2 * i], s.pat[2 * i + 1]), 3 * (base + i)); base += P.count; } base = 0;
    for (const s of shapes) { const P = s.g.attributes.position, N = s.g.attributes.normal; for (let i = 0; i < P.count; i++) { const p = toRest(V(P.getX(i), P.getY(i), P.getZ(i))); p.toArray(pos, 3 * (base + i)); nor.set([-N.getZ(i), N.getY(i), N.getX(i)], 3 * (base + i)); uv.set([s.uv[2 * i], s.uv[2 * i + 1]], 2 * (base + i)); } for (const i of s.g.index.array) index.push(base + i); base += P.count; }
    // Order the points the way they are used and drop unused ones: smaller files, faster drawing.
    const [order, used] = MeshoptEncoder.reorderMesh(Uint32Array.from(index), true, true), re = (a, n) => { const o = new Float32Array(used * n); for (let i = 0; i < count; i++) if (order[i] !== 0xffffffff) for (let k = 0; k < n; k++) o[order[i] * n + k] = a[i * n + k]; return o; };
    const list = MeshoptEncoderIndex(index, order), P = re(pos, 3), lo = [9e9, 9e9, 9e9], hi = [-9e9, -9e9, -9e9]; for (let i = 0; i < P.length; i++) { lo[i % 3] = Math.min(lo[i % 3], P[i]); hi[i % 3] = Math.max(hi[i % 3], P[i]); }
    const material = { name, doubleSided: true, pbrMetallicRoughness: { baseColorTexture: texture(art.map), metallicFactor: 0, roughnessFactor: m.rough ?? 0.9 }, ...(art.normal ? { normalTexture: texture(art.normal) } : {}), ...(art.orm ? { occlusionTexture: { ...texture(art.orm), strength: m.hollow ?? 1 }, extras: { relief: { light: m.relief ?? 1, shine: m.shine ?? 1 } } } : {}), extensions: { ...(m.sheen ? use("KHR_materials_sheen", { sheenColorFactor: ink(m.sheenColor || "#ffffff").map((x) => +(x * m.sheen).toFixed(4)), sheenRoughnessFactor: 0.5 }) : {}), ...(m.coat ? use("KHR_materials_clearcoat", { clearcoatFactor: m.coat, clearcoatRoughnessFactor: 0.35 }) : {}) } };
    if (art.orm) Object.assign(material.pbrMetallicRoughness, { metallicRoughnessTexture: texture(art.orm), roughnessFactor: Math.min(1, (m.rough ?? 0.9) / 0.75) }); // shadow, shine and metal in one picture
    if (!Object.keys(material.extensions).length) delete material.extensions;
    if (m.fur) material.extras = { fur: { ...m.fur, length: +(m.fur.length / SCALE).toFixed(4), density: Math.round(art.unit / m.fur.hair), hair: undefined } };
    g.materials.push(material);
    g.meshes[0].primitives.push({ attributes: { POSITION: accessor(P, "VEC3", { min: lo, max: hi }), NORMAL: accessor(re(nor, 3), "VEC3"), TEXCOORD_0: accessor(re(uv, 2), "VEC2"), ...(tints ? { COLOR_0: accessor(re(tints, 3), "VEC3") } : {}) }, indices: accessor(used < 65536 ? Uint16Array.from(list) : Uint32Array.from(list), "SCALAR"), material: g.materials.length - 1 });
    report.push(`${name} ${list.length / 3} triangles, picture ${((art.map.length + (art.normal?.length || 0) + (art.orm?.length || 0)) / 1000) | 0} kB, ${(1000 * art.unit / (m.art ? art.size : m.tile ? 256 : m.size || 1024) / SCALE).toFixed(1)} mm a pixel`);
  }
  g.buffers.push({ byteLength: length });
  const json = Buffer.from(JSON.stringify(g)), J = Buffer.concat([json, Buffer.alloc((4 - (json.length % 4)) % 4, 32)]), head = Buffer.alloc(20), mid = Buffer.alloc(8);
  head.write("glTF", 0, "latin1"); head.writeUInt32LE(2, 4); head.writeUInt32LE(28 + J.length + length, 8); head.writeUInt32LE(J.length, 12); head.writeUInt32LE(0x4e4f534a, 16); mid.writeUInt32LE(length, 0); mid.writeUInt32LE(0x004e4942, 4);
  fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, Buffer.concat([head, J, mid, ...parts]));
  return report;
}
const MeshoptEncoderIndex = (index, order) => index.map((i) => order[i]);
export { REPO, THREE };
