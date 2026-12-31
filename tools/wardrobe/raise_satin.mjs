/**
 * Bows of smooth satin with real, open loops: part of raise_prints.mjs, which calls it for cloths that say `satin`.
 *
 * tieBows() makes new bows in the place of the older ones. Each loop is a ribbon that runs out from the knot, turns and comes back; it leans, so that one looks into it from the front, and has fine pleats at the knot.
 * The tails lie where the older tails lay, wider and in soft waves. Middle, size and movement (the bones of every place) come from the older bow, so the new one swings with the skirt.
 * satinOf() then paints them: plain violet satin with folds that run out from the knot, a soft sheen, a dark inside and one thin line of light along both edges.
 *
 * Lengths in metres in the space of soft_shapes.mjs (x forwards, y up, z to the side); all pictures are 2048 x 2048.
 */
import fs from "node:fs"; import path from "node:path"; import { MeshBVH } from "three-mesh-bvh";
import { REPO, local } from "../character/control_rig/glb.mjs"; import { clamp, lerp, softened } from "./outfit_kit.mjs"; import { SCALE, SHIFT, THREE, V, smooth } from "./soft_shapes.mjs";

const S = 2048, N = S * S, TAU = 2 * Math.PI, soft = (a, r) => softened(a, S, S, r, true), bell = (v, wide) => Math.exp(-((v / wide) ** 2));

/**
 * folds: how strong the painted folds are. many: how many run across the ribbon. sheen: how bright the round places shine. deep: how dark the cloth is close to the knot. colour: of the satin (0 to 1). high: how far the folds stand up, in pixels.
 * weave: how clear the fine threads are (they fade towards the knot, where the ribbon is gathered). edge: how far from the edge (in pixels) the line of light runs, line: how strong it is, wide: how wide, halo: its soft light on the cloth, glow: light of the sheen, fill: violet light of the whole cloth, less in the folds: keeps it violet in the sun.
 */
export const SATIN = { folds: 1, many: 5, sheen: 0.8, deep: 1, colour: [0.6, 0.4, 0.88], high: 7, edge: 17, line: 1.15, wide: 4.4, halo: 0.75, weave: 1, glow: 0.3, fill: 0.3, tint: [0.5, 0.17, 1] };

/** The bows: half: from the knot to the end of a loop. lift: how far the ends rise. The older pieces are named by their number in piecesOf(). */
const BOWS = [
  { band: 0, knot: 1, tails: [2, 3], half: 0.29, wide: 0.146, thick: 0.058, lift: 0.026, along: 40, across: 8, box: { out: [24, 24, 1924, 444], in: [24, 492, 1924, 772], tail: [24, 820, 1424, 1140], knot: [1472, 820, 1992, 1140] } },
  { band: 4, knot: 5, tails: [6, 7], half: 0.13, wide: 0.068, thick: 0.027, lift: 0.006, along: 22, across: 5, box: { out: [24, 1188, 924, 1408], in: [972, 1188, 1872, 1408], tail: [24, 1456, 724, 1576], knot: [772, 1456, 1072, 1576] } },
  { band: 8, knot: 9, tails: [10, 11], half: 0.13, wide: 0.068, thick: 0.027, lift: 0.006, along: 22, across: 5, like: 1 },
];
const boxOf = (b) => b.box || BOWS[b.like].box, THICK = 0.006, ROLL = 0.0042; // the edges are rolled: a little thicker than the ribbon, and round

/** The separate pieces of a cloth: their triangles with place, place in the picture and bones. */
function piecesOf(f, q, at) {
  const n = f.g.accessors[q.attributes.POSITION].count, raw = f.acc(q.attributes.POSITION), wide = raw.length / n, uv = f.acc(q.attributes.TEXCOORD_0), J = f.acc(q.attributes.JOINTS_0), W = f.acc(q.attributes.WEIGHTS_0), index = f.acc(q.indices);
  const p = Array.from({ length: n }, (_, i) => ({ p: V(raw[wide * i], raw[wide * i + 1], raw[wide * i + 2]).applyMatrix4(at), u: [uv[2 * i], uv[2 * i + 1]], w: new Map([0, 1, 2, 3].filter((k) => W[4 * i + k] > 0).map((k) => [J[4 * i + k], W[4 * i + k]])) }));
  const first = new Map(), same = p.map((_, i) => { const k = [0, 1, 2].map((c) => Math.round(raw[wide * i + c] * 16383)).join(); if (!first.has(k)) first.set(k, i); return first.get(k); }), up = same.map((_, i) => i), root = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
  for (let t = 0; t < index.length; t += 3) for (const k of [1, 2]) up[root(same[index[t]])] = root(same[index[t + k]]);
  const parts = new Map(); for (let t = 0; t < index.length; t += 3) { const r = root(same[index[t]]); if (!parts.has(r)) parts.set(r, []); parts.get(r).push([0, 1, 2].map((k) => p[index[t + k]])); }
  return [...parts.values()].map((tris) => ({ tris, points: [...new Set(tris.flat())] }));
}

const blend = (list) => { const m = new Map(); let sum = 0; for (const [w, k] of list) { sum += k; for (const [b, v] of w) m.set(b, (m.get(b) || 0) + k * v); } for (const [b, v] of m) m.set(b, v / sum); return m; };
const centre = (points) => points.reduce((a, v) => a.add(v.p), V(0, 0, 0)).divideScalar(points.length);

/** An older strip as a line: place, direction across and bones at s (0: at the knot, 1: its end). */
function lineOf({ points }, knot, steps = 14) {
  const box = [0, 1].map((k) => [Math.min(...points.map((v) => v.u[k])), Math.max(...points.map((v) => v.u[k]))]), long = box[0][1] - box[0][0] > box[1][1] - box[1][0] ? 0 : 1, of = (v, k) => (v.u[k] - box[k][0]) / (box[k][1] - box[k][0]);
  const near = (s, c) => { const l = points.map((v) => [v, Math.exp(-(((of(v, long) - s) / 0.06) ** 2) - ((of(v, 1 - long) - c) / 0.4) ** 2)]), sum = l.reduce((a, x) => a + x[1], 0); return { p: l.reduce((a, [v, k]) => a.addScaledVector(v.p, k / sum), V(0, 0, 0)), w: blend(l.filter((x) => x[1] > 1e-4).map(([v, k]) => [v.w, k])) }; };
  let line = Array.from({ length: steps + 1 }, (_, i) => { const [a, m, b] = [0, 0.5, 1].map((c) => near(i / steps, c)); return { p: m.p, a: b.p.sub(a.p).normalize(), w: m.w }; });
  if (line[0].p.distanceTo(knot) > line[steps].p.distanceTo(knot)) line = line.reverse();
  return (s) => { const x = clamp(s) * steps, i = Math.min(steps - 1, Math.floor(x)), t = x - i, [a, b] = [line[i], line[i + 1]]; return { p: a.p.clone().lerp(b.p, t), a: a.a.clone().lerp(b.a, t).normalize(), w: blend([[a.w, 1 - t + 1e-6], [b.w, t + 1e-6]]) }; };
}

/** A soft wave of a tail: the shape and the painted sheen follow the same one. */
const waveOf = (s, c) => Math.sin(TAU * (1.5 * s + 0.2 * c) - 0.9) * smooth(0.04, 0.35, s);

/** Makes new bows with open loops in the place of the older ones. */
export function tieBows(f, material, says) {
  const { g } = f, node = g.nodes.find((v) => v.mesh != null && g.meshes[v.mesh].primitives.some((q) => q.material === material)), q = g.meshes[node.mesh].primitives.find((v) => v.material === material), skin = g.skins[node.skin];
  const rest = local(JSON.parse(fs.readFileSync(path.join(REPO, "art/character/game_motion.json"))).restNodes.find((v) => v.name === "Bone_000")), hip = skin.joints.findIndex((j) => g.nodes[j].name === "Bone_000");
  const placed = (s) => new THREE.Matrix4().set(0, 0, SCALE, SHIFT, 0, SCALE, 0, 0, -SCALE, 0, 0, 0, 0, 0, 0, 1).multiply(rest).multiply(new THREE.Matrix4().fromArray(f.acc(s.inverseBindMatrices), 16 * hip)), at = placed(skin), back = at.clone().invert();
  // The cloth below: skirt and petticoat, so that nothing dips into them.
  const below = []; for (const v of g.nodes) if (v.mesh != null) for (const o of g.meshes[v.mesh].primitives) if (o.material !== material && !/Rose[s]?$/.test(g.materials[o.material].name.replace("RoseRibbon", ""))) { const m = placed(g.skins[v.skin]), raw = f.acc(o.attributes.POSITION), w = raw.length / g.accessors[o.attributes.POSITION].count; for (const i of f.acc(o.indices)) below.push(...V(raw[w * i], raw[w * i + 1], raw[w * i + 2]).applyMatrix4(m).toArray()); }
  const ground = new MeshBVH(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(Float32Array.from(below), 3)), { indirect: true }), ray = new THREE.Ray();
  const over = (p, out) => { ray.origin.copy(p).addScaledVector(out, 0.4); ray.direction.copy(out).negate(); const h = ground.raycastFirst(ray, THREE.DoubleSide); return h ? h.distance - 0.4 : 9; }; // how far p stands above the cloth, seen from outside

  const pieces = piecesOf(f, q, at), made = { p: [], n: [], u: [], w: [], tri: [] };
  /** A ribbon: place(s, c) gives a point of its middle, with c from -1 to 1 across; it gets an outside, an inside and round edges. */
  const ribbon = (place, bones, nu, nv, outside, inside, { flip = false, ends = false, pace = (s) => s } = {}) => {
    const row = nv + 1, mid = [], normal = []; for (let i = 0; i <= nu; i++) for (let k = 0; k <= nv; k++) mid.push(place(pace(i / nu), (2 * k) / nv - 1));
    for (let i = 0; i <= nu; i++) for (let k = 0; k <= nv; k++) { const m = (a, b) => mid[clamp(a, 0, nu) * row + clamp(b, 0, nv)], n = m(i + 1, k).clone().sub(m(i - 1, k)).cross(m(i, k + 1).clone().sub(m(i, k - 1))).normalize(); normal.push(flip ? n.negate() : n); }
    const w = mid.map((p, j) => bones(pace(Math.floor(j / row) / nu), p)), put = (p, n, u, b) => made.p.push(p) && made.n.push(n) && made.u.push(u) && made.w.push(b) - 1, uv = (b, s, c) => [lerp(b[0], b[2], s) / S, lerp(b[1], b[3], c) / S];
    const quad = (a, b, c, d, turn) => made.tri.push(...(turn ? [a, c, b, b, c, d] : [a, b, c, b, d, c]));
    for (const side of [1, -1]) { const box = side > 0 ? outside : inside, first = made.p.length; for (let i = 0; i <= nu; i++) for (let k = 0; k <= nv; k++) { const j = i * row + k; put(mid[j].clone().addScaledVector(normal[j], (side * THICK) / 2), normal[j].clone().multiplyScalar(side), uv(box, pace(i / nu), k / nv), w[j]); } for (let i = 0; i < nu; i++) for (let k = 0; k < nv; k++) { const j = first + i * row + k; quad(j, j + row, j + 1, j + row + 1, (side > 0) === flip); } }
    const rim = (list, way, box) => {
      const first = made.p.length, across = 4; list.forEach(([i, k]) => { const j = i * row + k, n = way(i, k); for (let e = 0; e <= across; e++) { const a = (Math.PI * e) / across, up = Math.cos(a), away = Math.sin(a); put(mid[j].clone().addScaledVector(normal[j], (up * THICK) / 2).addScaledVector(n, away * ROLL), normal[j].clone().multiplyScalar(up).addScaledVector(n, away).normalize(), uv(box, clamp(pace(i / nu), 0.004, 0.996), clamp(k / nv, 0.001, 0.999)), w[j]); } });
      for (let i = 0; i < list.length - 1; i++) for (let e = 0; e < across; e++) { const a = first + (across + 1) * i + e, b = a + across + 1, t = made.p, face = t[b].clone().sub(t[a]).cross(t[a + 1].clone().sub(t[a])); quad(a, b, a + 1, b + 1, face.dot(made.n[a].clone().add(made.n[a + 1])) < 0); }
    };
    const cross = (i, k) => mid[i * row + (k ? nv : 0)].clone().sub(mid[i * row + (k ? nv - 1 : 1)]).normalize(); for (const k of [0, nv]) rim(Array.from({ length: nu + 1 }, (_, i) => [i, k]), cross, outside);
    if (ends) rim(Array.from({ length: row }, (_, k) => [nu, k]), (i, k) => mid[nu * row + k].clone().sub(mid[(nu - 1) * row + k]).normalize(), outside);
  };

  for (const b of BOWS) {
    const [band, knot, ...tails] = [b.band, b.knot, ...b.tails].map((i) => pieces[i]), box = boxOf(b), K = centre(knot.points), big = b.half > 0.2;
    // The frame of the bow: out: away from the body, side: along the bow, seen from outside to the right.
    let side = big ? V(0, 0, 1) : (() => { const c = centre(band.points); let a = 0, d = 0; for (const v of band.points) { const x = v.p.x - c.x, z = v.p.z - c.z; a += x * x - z * z; d += 2 * x * z; } const t = 0.5 * Math.atan2(d, a); return V(Math.cos(t), 0, Math.sin(t)); })(), out = V(side.z, 0, -side.x); if (out.dot(V(K.x - 0.2, 0, K.z)) < 0) { out.negate(); } side = V(-out.z, 0, out.x);
    const span = band.points.map((v) => v.p.clone().sub(K).dot(side)), reach = Math.max(...span.map(Math.abs)), held = new Map(), chest = ["Bone_010", "Bone_008", "Bone_015"].map((n) => skin.joints.findIndex((j) => g.nodes[j].name === n)), CHEST = new Map([[chest[0], 0.52], [chest[1], 0.36], [chest[2], 0.12]]);
    // The bones at x (-1 to 1 along the bow) and at a height: the lower part follows the hips, the upper part the chest, as in the older bow; what stands higher than that one goes with the bodice behind it.
    const boneAt = (x, y) => {
      const a = Math.round(20 * x) / 20, h = big ? Math.round(250 * y) / 250 : 0, key = `${a},${h}`; if (held.has(key)) return held.get(key);
      const l = band.points.map((v, i) => [v.w, Math.exp(-(((span[i] - a * reach) / (0.16 * reach)) ** 2) - (big ? ((v.p.y - h) / 0.045) ** 2 : 0)) + 1e-12]), own = blend(l.filter((v) => v[1] > 1e-3 * Math.max(...l.map((o) => o[1])))), high = big ? smooth(0.66, 0.8, h) : 0;
      held.set(key, high ? blend([[own, 1 - high + 1e-6], [CHEST, high]]) : own); return held.get(key);
    };
    const O = K.clone().addScaledVector(out, big ? 0.012 : 0.004), step = 0.01;
    for (const hand of [1, -1]) {
      // One loop. t: 0 at the knot, 0.5 at its far end, 1 at the knot again; first the front, then the back.
      const flat = (t) => { const x = (1 - Math.cos(TAU * t)) / 2, h = Math.sin(TAU * t); return [b.half * (0.02 + 0.98 * x), b.thick * h * (0.25 + 1.05 * x ** 0.7)]; }, ways = [0]; for (let i = 1; i <= 240; i++) { const [a, c] = [flat((i - 1) / 240), flat(i / 240)]; ways.push(ways[i - 1] + Math.hypot(c[0] - a[0], c[1] - a[1])); }
      const timeAt = (s) => { const l = s * ways[240]; let i = 1; while (i < 240 && ways[i] < l) i++; return (i - 1 + (l - ways[i - 1]) / (ways[i] - ways[i - 1])) / 240; };
      const place = (s, c) => {
        const t = timeAt(s), [x, h] = flat(t), r = x / b.half, front = smooth(-0.6, 0.6, h / b.thick), lean = lerp(0.52, 0.76, front), wide = b.wide * lerp(0.24, 1, smooth(0, 0.82, r)), open = smooth(0.08, 0.55, r), up = wide * (((c + 1) / 2) * lerp(1, 0.74, (1 - front) * open) - lerp(0.5, 0.24, smooth(0, 0.6, r)) - 0.13 * (1 - front) * open); // the back half hangs lower and reaches forwards below, so one looks into the loop from above as well
        const pleat = 0.05 * b.half * smooth(0.015, 0.1, r) * (1 - smooth(0.12, 0.72, r)) * Math.sin(2.6 * Math.PI * c + (front > 0.5 ? 0.5 : 2)), belly = 0.09 * b.wide * Math.sin(Math.PI * (c + 1) / 2) * smooth(0.2, 0.7, r), thick = h + (front * 2 - 1) * belly + pleat;
        const p = O.clone().addScaledVector(side, hand * x).addScaledVector(out, thick * Math.cos(lean) - up * Math.sin(lean) - (big ? 0.72 : 0.8) * x * x + (big ? 0.016 * (1 - front) * smooth(0.15, 0.5, r) : 0)).add(V(0, thick * Math.sin(lean) + up * Math.cos(lean) + b.lift * r ** 1.5, 0));
        const high = over(p, out), low = (big ? 0.012 : 0.007) + (h > 0 ? 0.35 * h : 0); if (high < low) p.addScaledVector(out, low - high); return p;
      };
      const grid = new Map(), smoothed = (s, c) => { const k = (a, d) => { const key = `${a.toFixed(4)},${d.toFixed(4)}`; if (!grid.has(key)) grid.set(key, place(clamp(a), clamp(d, -1, 1))); return grid.get(key); }; return k(s, c).clone().multiplyScalar(0.5).addScaledVector(k(s - step, c), 0.25).addScaledVector(k(s + step, c), 0.25); };
      ribbon(smoothed, (s, p) => boneAt((hand * flat(timeAt(s))[0]) / b.half, p.y), b.along, b.across, box.out, box.in, { flip: hand > 0, pace: (s) => s + 0.075 * Math.sin(TAU * s) });
    }
    // The tails: where the older ones lay, narrow at the knot, wide and wavy at the end, cut at a slant.
    tails.forEach((tail) => {
      const line = lineOf(tail, K), end = line(1).p, hand = Math.sign(end.clone().sub(K).dot(side)) || 1, half = big ? 0.062 : 0.0155;
      const low = Math.min(...tail.points.map((v) => v.p.y)), apart = big ? 0 : Math.sign(centre(tail.points).sub(centre(tails.map((o) => centre(o.points)).map((p) => ({ p })))).dot(side)) || 1;
      const lay = (s, c) => {
        if (!big) return { p: K.clone().add(V(0, (low - K.y) * (s - 0.05 * s * (1 + apart * c)), 0)).addScaledVector(side, apart * (0.004 + 0.027 * s ** 0.8) + hand * c * half * lerp(0.35, 1, smooth(0, 0.6, s)) + 0.004 * Math.sin(TAU * s) * apart).addScaledVector(out, 0.004), n: out, t: s, pleat: 0 };
        const t = s * (1 - 0.1 * (1 + hand * c)) * 1.02, o = line(t), a = o.a.clone(); if (a.dot(side) * hand < 0) a.negate();
        const n = V(o.p.x - 0.2, 0.25, o.p.z).normalize(), w = half * lerp(0.3, 1, smooth(0, 0.55, t)); a.addScaledVector(n, -a.dot(n)).normalize();
        return { p: o.p.clone().addScaledVector(a, hand * c * w + 0.016 * Math.sin(TAU * 1.1 * t - 0.4) * smooth(0.05, 0.4, t)), n, t, pleat: 0.1 * half * Math.sin(2.4 * Math.PI * c) * (1 - smooth(0.1, 0.6, t)) };
      };
      const net = [16, 4], raw = Array.from({ length: 17 }, (_, i) => Array.from({ length: 5 }, (_, k) => { const { p, n } = lay(i / 16, k / 2 - 1), h = over(p, n); return h > 0.2 ? null : -h; })), known = raw.flat().filter((v) => v != null), usual = known.reduce((a, v) => a + v, 0) / (known.length || 1);
      // A big tail follows the cloth as a whole, a small one hangs freely in front of the hem.
      const most = clamp(Math.max(0, ...known), 0, 0.05); let need = raw.map((r, i) => r.map((v) => (big ? clamp(v ?? usual, -0.05, 0.07) : most * smooth(0, 5, i))));
      const near = (i, k) => need[clamp(i, 0, 16)][clamp(k, 0, 4)]; need = need.map((r, i) => r.map((v, k) => Math.max(v, 0.75 * Math.max(near(i - 1, k), near(i + 1, k), near(i, k - 1), near(i, k + 1))))); for (let again = 0; again < 3; again++) need = need.map((r, i) => r.map((v, k) => 0.4 * v + 0.2 * (near(i - 1, k) + near(i + 1, k)) + 0.1 * (near(i, k - 1) + near(i, k + 1))));
      const moved = (s, c) => { const x = s * net[0], y = ((c + 1) / 2) * net[1], i = Math.min(15, Math.floor(x)), k = Math.min(3, Math.floor(y)), a = x - i, b2 = y - k; return lerp(lerp(need[i][k], need[i][k + 1], b2), lerp(need[i + 1][k], need[i + 1][k + 1], b2), a); };
      const place = (s, c) => { const { p, n, t, pleat } = lay(s, c); return p.addScaledVector(n, moved(s, c) + (big ? 0.012 : 0.006) + (big ? 0.024 : 0.009) * (1 + waveOf(t, c)) * smooth(0.05, 0.3, t) + pleat); };
      const hung = (s) => { const y = lerp(K.y, low, s); return blend(tail.points.map((v) => [v.w, Math.exp(-(((v.p.y - y) / 0.03) ** 2)) + 1e-9])); };
      ribbon(place, (s) => (big ? line(s).w : hung(s)), big ? 30 : 14, big ? 8 : 4, box.tail, box.tail, { flip: hand < 0, ends: true });
    });
    // The knot: a short band laid round the middle.
    const tall = b.wide * 0.34, broad = b.half * 0.13, deepK = b.thick * 0.62;
    ribbon((s, c) => { const a = TAU * s; return O.clone().addScaledVector(side, c * broad * (1 + 0.12 * Math.cos(a) ** 2)).addScaledVector(out, deepK * Math.cos(a) * (1 + 0.12 * Math.cos(1.5 * Math.PI * c)) + (big ? 0 : 0.004)).add(V(0, tall * Math.sin(a) + b.lift * 0.1, 0)); }, (s, p) => (big ? blend(knot.points.map((v) => [v.w, Math.exp(-(((v.p.y - p.y) / 0.04) ** 2)) + 1e-9])) : boneAt(0, 0)), 22, big ? 8 : 5, box.knot, box.knot, { flip: true });
  }

  // Into the file: places in the space of its own points, four bones each.
  const n = made.p.length, turn = new THREE.Matrix3().setFromMatrix4(at).transpose(), P = new Float32Array(3 * n), M = new Int8Array(4 * n), U = new Uint16Array(2 * n), J = new Uint8Array(4 * n), W = new Uint8Array(4 * n);
  for (let i = 0; i < n; i++) {
    made.p[i].clone().applyMatrix4(back).toArray().forEach((v, c) => { P[3 * i + c] = Math.round(v * 16384) / 16384; }); made.n[i].clone().applyMatrix3(turn).normalize().toArray().forEach((v, c) => { M[4 * i + c] = Math.round(127 * v); }); made.u[i].forEach((v, c) => { U[2 * i + c] = Math.round(65535 * v); });
    const top = [...made.w[i]].sort((a, b) => b[1] - a[1]).slice(0, 4), sum = top.reduce((a, v) => a + v[1], 0); let left = 255; top.forEach(([b, v], k) => { J[4 * i + k] = b; W[4 * i + k] = Math.round((255 * v) / sum); left -= W[4 * i + k]; }); W[4 * i] += left;
  }
  Object.assign(q.attributes, { POSITION: f.add(P, "VEC3", { target: 34962, bounds: true }), NORMAL: f.add(M, "VEC3", { target: 34962, normalized: true, stride: 4 }), TEXCOORD_0: f.add(U, "VEC2", { target: 34962, normalized: true }), JOINTS_0: f.add(J, "VEC4", { target: 34962 }), WEIGHTS_0: f.add(W, "VEC4", { target: 34962, normalized: true }) }); q.indices = f.add(Uint16Array.from(made.tri), "SCALAR", { target: 34963 });
  says.push(`${BOWS.length} bows tied anew: ${made.tri.length / 3} triangles, ${n} points`);
}

/** Paints the ribbons of tieBows() as plain satin into rgb. Returns { high, light, done }: how far the folds stand up, the light the ribbon gives (linear), and where the satin lies. */
export function satinOf(rgb, wish) {
  const high = new Float32Array(N), light = [0, 1, 2].map(() => new Float32Array(N)), line = new Float32Array(N), sheen = new Float32Array(N), full = new Float32Array(N), done = new Uint8Array(N), base = wish.colour;
  const dice = (n, k) => { const v = Math.sin(127.1 * n + 311.7 * k) * 43758.5453; return v - Math.floor(v); }, wave = (v, k) => { const a = Math.floor(v), t = v - a, s = t * t * (3 - 2 * t); return 2 * (dice(a, k) * (1 - s) + dice(a + 1, k) * s) - 1; };
  BOWS.forEach((b, number) => { for (const [kind, [x0, y0, x1, y1]] of Object.entries(b.box || {})) for (let y = y0 - 8; y < y1 + 8; y++) for (let x = x0 - 8; x < x1 + 8; x++) {
    const i = y * S + x, s = clamp((x + 0.5 - x0) / (x1 - x0)), c = clamp((y + 0.5 - y0) / (y1 - y0)), far = Math.max(0, Math.min(y - y0, y1 - 1 - y, kind === "tail" ? x1 - 1 - x : 99)), r = 1 - Math.abs(2 * s - 1), k = 3 * number, inside = kind === "in"; done[i] = 1;
    let fold, strong, round, dark;
    if (kind === "tail") { const w = waveOf(s, 2 * c - 1); fold = 0.6 * wave(4 * c + 0.7 * s, k + 2) + 0.4 * wave(9 * c, k + 3); strong = 0.8 - 0.62 * smooth(0.1, 0.8, s); round = 0.42 * w - 0.06; dark = 0.4 * bell(s, 0.14); }
    else if (kind === "knot") { fold = wave(5 * c, k + 4); strong = 0.55; round = 0.12; dark = 0; }
    else { const fan = c + 0.04 * Math.sin(9 * r + k); fold = 0.62 * wave(wish.many * fan, k + (s > 0.5 ? 5 : 0)) + 0.38 * wave(2.2 * wish.many * fan, k + 1); strong = smooth(0.01, 0.1, r) * (1 - 0.8 * smooth(0.15, 0.85, r)); round = inside ? -0.12 : 0.36 * bell(r - 0.56, 0.2) * (0.75 + 0.5 * c) - 0.1 * bell(r - 1, 0.12); dark = (inside ? 0.5 : 0.42) * bell(r, 0.2); }
    const tone = 1 + wish.folds * 0.55 * strong * fold + wish.sheen * round - wish.deep * dark - 0.16 * (1 - smooth(0, 0.8 * wish.edge, far)), shown = inside ? [0.78, 0.66, 0.86] : [1, 1, 1], over = inside ? 0 : smooth(1.1, 1.6, tone), edge = number ? 0.62 * wish.edge : wish.edge, glow = bell(far - edge, wish.wide * (number ? 0.9 : 1)), thread = wish.weave * (kind === "tail" ? smooth(0.08, 0.34, s) : kind === "knot" ? 0.4 : smooth(0.1, 0.4, r)) * (Math.sin(1.15 * (x + 0.8 * y)) * 0.6 + 0.4 * Math.sin(0.62 * (x - 1.3 * y))); sheen[i] = over; full[i] = clamp(1.1 * tone - 0.25, 0, 1.2) ** 1.5 * (inside ? 0.62 : 1); line[i] = wish.line * glow;
    for (let q = 0; q < 3; q++) rgb[3 * i + q] = clamp(shown[q] * base[q] * Math.max(0.4, Math.min(tone, 1.3)) * (1 + 0.045 * thread) * (tone < 1 ? 1 - 0.18 * (1 - tone) * [0.6, 1.4, 0][q] : 1) + wish.sheen * 0.8 * over * ([0.9, 0.8, 1][q] - base[q]));
    high[i] = wish.high * strong * wish.folds * fold + 2 * smooth(0, 6, far) + 1.8 * glow + 0.5 * thread;
  } });
  const lit = soft(line, 7), wideLit = soft(line, 20); for (let i = 0; i < N; i++) for (let q = 0; q < 3; q++) light[q][i] = done[i] ? wish.tint[q] * (0.9 * line[i] + wish.halo * (0.8 * lit[i] + 0.7 * wideLit[i]) + wish.glow * sheen[i] + wish.fill * full[i]) + 0.55 * line[i] ** 2 * [0.6, 0.75, 0.2][q] : 0;
  return { high, light, done };
}
