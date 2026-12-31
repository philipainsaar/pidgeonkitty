// Loose, heavy cloth with big folds, shaped by hand: a smooth base plus ridges ("drapes") that run from one place to another
// and rolls that pile up where the cloth lies on something. Used by floating_bubblegum.mjs for the wide pants and the tied hoodie.
import { C, TAU, body, clamp, lerp, ring, way } from "./outfit_kit.mjs";
import { THREE, V, smooth } from "./soft_shapes.mjs";

const hull = (ys, soft = 8) => ring((t) => { const l = ys.map((y) => body.torso([C, y, 0], way(t))?.d).filter(Boolean); return l.length ? Math.max(...l) : undefined; }, { n: 120, soft });
const roll = (i, seed) => { const x = Math.sin(i * 12.9898 + seed * 78.233) * 43758.5453; return 2 * (x - Math.floor(x)) - 1; };
const smax = (a, b, k) => { const h = clamp(0.5 + (0.5 * (a - b)) / k); return lerp(b, a, h) + k * h * (1 - h); };

/**
 * A ridge in the cloth from one place to another: { a: [x, y], b: [x, y], bend, high, wide }. x and y are measured along the cloth.
 * Gives how high the cloth stands at (x, y); beside a ridge it sinks a little.
 */
export function ridge({ a, b, bend = 0, high = 0.03, wide = 0.045, from = 0.25, to = 0.3 }) {
  const N = 14, pts = Array.from({ length: N + 1 }, (_, i) => { const t = i / N, s = bend * Math.sin(Math.PI * t), dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy); return [a[0] + dx * t - (dy / l) * s, a[1] + dy * t + (dx / l) * s]; });
  return (x, y) => {
    let best = 1e9, along = 0; for (let i = 0; i < N; i++) { const [p, q] = [pts[i], pts[i + 1]], ex = q[0] - p[0], ey = q[1] - p[1], t = clamp(((x - p[0]) * ex + (y - p[1]) * ey) / (ex * ex + ey * ey)), d = Math.hypot(x - p[0] - ex * t, y - p[1] - ey * t); if (d < best) { best = d; along = (i + t) / N; } }
    const w = wide * lerp(0.75, 1.3, along), e = smooth(-0.02, from, along) * smooth(1.02, 1 - to, along), d = best / w; return high * e * (Math.exp(-d * d * 1.4) - 0.42 * Math.exp(-((d - 1.75) ** 2) * 1.6));
  };
}
/** Rolls of cloth piled on each other, all the way round: { at, wave, turn, high, wide }. Each hangs over the one below it. */
export const pile = ({ at, wave = 0.02, turn = 0, high = 0.035, wide = 0.05, gap = 0.4 }) => (q, v) => { const c = at + wave * Math.sin(q + turn) + 0.4 * wave * Math.sin(2 * q + 2.3 * turn), d = (v - c) / wide; return high * (1 - gap * (0.5 + 0.5 * Math.sin(q * 1 + 1.7 * turn + 1))) * ((d < 0 ? Math.exp(-((d / 1.25) ** 2)) : Math.exp(-((d / 0.6) ** 2))) - 0.45 * Math.exp(-(((d - 1.15) / 0.45) ** 2))); };

/** Position and direction of a surface p(u, v): direction from its neighbours, always away from middle(u, v). */
export function surface(at, middle, e = 0.004) {
  const cache = new Map();
  return (u, v, off = 0) => {
    const id = `${u.toFixed(6)}|${v.toFixed(6)}`; let g = cache.get(id);
    if (!g) { const { p, h } = at(u, v), a = at(u + e, v).p.sub(at(u - e, v).p), b = at(u, v + e).p.sub(at(u, v - e).p), n = a.cross(b).normalize(); if (n.dot(p.clone().sub(middle(u, v))) < 0) n.negate(); g = { p, n, h }; cache.set(id, g); }
    return { p: g.p.clone().addScaledVector(g.n, off), n: g.n, h: g.h };
  };
}

/**
 * Wide pants that pile up on the shoes. Each leg is a wide tube; above the crotch both melt into one round the belly.
 * leg(m, u, v): outside of a leg (m 1: right, -1: left), u from the seam in front (0) over the side to the seam behind (1), v from waist to hem.
 * inside(m, u, v): between the legs, from the seam behind (u 0) to the seam in front (1), v from crotch to hem.
 */
export function widePants({ WAIST = 0.592, CROTCH = 0.215, SPLIT = 0.62, A = 1.0, HEM = [-0.032, 0.14], cuff = null, creases = 1, heap = 1 } = {}) {
  const levels = [0.24, 0.27, 0.3, 0.33, 0.36, 0.4, 0.44, 0.48, 0.52, 0.56, 0.592], rings = levels.map((y) => hull([y - 0.015, y, y + 0.015], 5)), near = hull([0.55, 0.585]), seat = hull([0.36, 0.42, 0.48, 0.54]);
  const skin = (t, y) => { const i = clamp(levels.findIndex((l) => l > y) - 1, 0, levels.length - 2), k = clamp((y - levels[i]) / (levels[i + 1] - levels[i])); return y < levels[0] ? rings[0](t) * smooth(0.17, 0.24, y) : lerp(rings[i](t), rings[i + 1](t), k); };
  // One leg seen from above at a height: front, back, inner and outer edge.
  const edge = (y) => { const k = clamp((WAIST - y) / (WAIST + 0.035)), e = { f: lerp(0.672, 0.655, smooth(0.5, 1, k)), b: lerp(-0.16, -0.11, k), i: lerp(0.03, 0.012, smooth(0.4, 0.75, k)), o: lerp(0.5, 0.605, smooth(0, 0.75, k)) }; if (cuff) { const g = smooth(cuff.from, cuff.to, y); for (const x of "fbio") e[x] = lerp(e[x], cuff[x], g); } return e; }; // cuff: gathered above the shoe; flat: where the folds end above a band at the hem
  const pow = (x, k) => Math.sign(x) * Math.abs(x) ** k, ringAt = (q, y) => { const { f, b, i, o } = edge(y), x = (f + b) / 2, z = (i + o) / 2; return V(x + ((f - b) / 2) * pow(Math.cos(q), 0.8), y, z + ((o - i) / 2) * pow(Math.sin(q), 0.85)); };
  /** How far the leg reaches from the middle of the body in direction t. */
  const reach = (t, y) => { const { f, b, i, o } = edge(y), x = (f + b) / 2, z = (i + o) / 2, a = (f - b) / 2, c = (o - i) / 2, d = way(t); let lo = 0, hi = 0.9; const hit = (r) => Math.abs((C + d.x * r - x) / a) ** 2.4 + Math.abs((d.z * r - z) / c) ** 2.3 < 1; let last = 0; for (let k = 1; k <= 60; k++) { const r = (k / 60) * hi; if (hit(r)) last = r; } if (!last) return 0; lo = last; hi = last + 0.9 / 60; for (let k = 0; k < 8; k++) { const m = (lo + hi) / 2; if (hit(m)) lo = m; else hi = m; } return lo; };
  const N = 90, M = 40, table = Array.from({ length: M + 1 }, (_, j) => { const y = lerp(0.17, WAIST, j / M); return Array.from({ length: N + 1 }, (_, i) => { const t = (i / N) * Math.PI, k = smooth(WAIST - 0.02, WAIST - 0.2, y), calm = lerp(near(t) + 0.022, seat(t) + 0.03, smooth(WAIST - 0.02, WAIST - 0.12, y)), low = skin(t, y) + 0.02; return lerp(calm, smax(low, reach(t, y), 0.05), k); }); });
  const far = (t, y) => { const a = clamp(t / Math.PI) * N, b = clamp((y - 0.17) / (WAIST - 0.17)) * M, i = Math.min(N - 1, Math.floor(a)), j = Math.min(M - 1, Math.floor(b)); return lerp(lerp(table[j][i], table[j][i + 1], a - i), lerp(table[j + 1][i], table[j + 1][i + 1], a - i), b - j); };
  const turn = (part, u) => (part ? lerp(Math.PI + A, TAU - A, u) : lerp(-A, Math.PI + A, u)), ahead = (q) => smooth(-0.3, 0.85, Math.cos(q)), hem = (q) => lerp(HEM[0], HEM[1], smooth(-0.45, 0.8, Math.cos(q)));
  const down = (part, u, v) => (v <= SPLIT ? lerp(WAIST, CROTCH, v / SPLIT) : lerp(CROTCH, hem(turn(part, u)), (v - SPLIT) / (1 - SPLIT)));
  const outer = (u, v) => { const y = down(0, u, v), t = u * Math.PI, a = V(C, y, 0).addScaledVector(way(t), far(t, y)), b = ringAt(turn(0, u), y); return a.lerp(b, smooth(SPLIT * 0.62, SPLIT + 0.03, v) * smooth(0, 0.16, Math.min(u, 1 - u) + 0.16 * smooth(SPLIT - 0.02, SPLIT + 0.03, v))); };
  const inner = (u, v) => { const a = outer(1, v).lerp(outer(0, v), u), b = ringAt(turn(1, u), down(1, u, v)); a.y = b.y; return a.lerp(b, smooth(SPLIT, SPLIT + 0.08, v)); };
  // The folds: x along the leg from the front (0) over the side to the back (1.25), y down (0 to 0.6).
  const folds = [1, -1].map((m) => {
    let s = 0; const r = (k) => k * roll(++s, m > 0 ? 3 : 8), go = (x0, y0, x1, y1, bend, high, wide) => ridge({ a: [x0 + r(0.02), y0 + r(0.02)], b: [x1 + r(0.04), y1 + r(0.03)], bend: bend * (1 + r(0.3)), high: high * (1 + r(0.2)), wide });
    const lines = [go(0.05, 0.1, 0.42, 0.46, 0.05, 0.04, 0.042), go(0.03, 0.23, 0.25, 0.5, 0.035, 0.036, 0.036), go(0.2, 0.05, 0.56, 0.4, 0.04, 0.032, 0.045), go(0.42, 0.1, 0.66, 0.44, 0.03, 0.026, 0.045), go(1.2, 0.17, 0.8, 0.46, -0.05, 0.036, 0.042), go(1.08, 0.08, 0.68, 0.38, -0.05, 0.03, 0.045), go(1.22, 0.32, 0.98, 0.5, -0.03, 0.03, 0.034)];
    const heaps = [pile({ at: 0.72, wave: 0.035, turn: 0.4 + r(0.7), high: 0.042, wide: 0.05, gap: 0.75 }), pile({ at: 0.835, wave: 0.03, turn: 2.4 + r(0.7), high: 0.05, wide: 0.052, gap: 0.5 }), pile({ at: 0.945, wave: 0.012, turn: 4.2 + r(0.7), high: 0.034, wide: 0.042, gap: 0.5 })];
    return { up: (x, y) => { let a = 0; for (const f of lines) a += f(x, y); return a * creases; }, low: (q, v) => { let a = 0; for (const f of heaps) a += f(q, v); return a * heap; } };
  });
  let outside = null; // the outer side of the leg made last
  const make = (m, part) => {
    const base = part ? inner : outer, own = outside, F = folds[m > 0 ? 0 : 1], e = 0.012;
    const cloth = (u0, v0) => {
      const u = clamp(u0), v = clamp(v0), p = base(u, v), q = turn(part, u), y = down(part, u, v), seam = part ? 0 : smooth(0, 0.07, Math.min(u, 1 - u)), above = 1 - smooth(SPLIT - 0.03, SPLIT + 0.06, v), apart = smooth(SPLIT, SPLIT + 0.04, v); // both legs are sewn together at the split
      let f = (part ? 0 : F.up(u * 1.25, v * 0.6) * smooth(0.05, 0.16, v)) * seam * smooth(1, 0.8, v); const w = 1 - (1 - v) * lerp(1, 0.55, ahead(q)) /* in front the cloth already lies on the toes, so it piles up higher */, g = F.low(q, w) * smooth(...(cuff?.flat ?? [0.995, 0.95]), v) * smooth(SPLIT - 0.02, SPLIT + 0.09, w + 0.12 * seam) * (part ? 0.35 : lerp(0.35, 1, smooth(0, 0.12, Math.min(u, 1 - u)))) * (part || u <= 0 || u >= 1 ? apart : 1); f += g;
      const o = (part ? inner(clamp(u + e), v).sub(inner(clamp(u - e), v)) : outer(clamp(u + e), v).sub(outer(clamp(u - e), v))), n = V(o.z, 0, -o.x).normalize(), c = ringAt(0, y); if (n.x * (p.x - (c.x + ringAt(Math.PI, y).x) / 2) + n.z * (p.z - lerp(0.3, 0.02, above)) < 0) n.negate();
      p.addScaledVector(n, f); p.y -= 0.35 * Math.max(0, g); p.z = part || v > SPLIT ? (apart > 0 ? Math.max(p.z, 0.006 * apart) : 0) : u <= 0 || u >= 1 ? 0 : Math.max(p.z, 0); p.z *= m; return { p, h: clamp(f / 0.03, -1, 1) };
    };
    // The inner side of the leg ends exactly on the edges of the outer one, so no gap can open there.
    const at = part ? (u, v) => { const g = cloth(u, v); for (const k of [0, 1]) { const near = smooth(0.14, 0, Math.abs(clamp(u) - k)); if (near) { const mine = cloth(k, v), its = own(1 - k, v); g.p.addScaledVector(its.p.sub(mine.p), near); g.h += (its.h - mine.h) * near; } } return g; } : cloth;
    if (!part) outside = cloth;
    return surface(at, (u, v) => { const y = down(part, u, v); return V(0.27, y, m * (v > SPLIT * 0.8 ? 0.3 : 0.05)); });
  };
  const legs = { 1: [make(1, 0), make(1, 1)], "-1": [make(-1, 0), make(-1, 1)] };
  return { split: SPLIT, leg: (m, u, v, off) => legs[m][0](u, v, off), inside: (m, u, v, off) => legs[m][1](u, lerp(SPLIT, 1, v), off) };
}

/**
 * Snug sports shorts, measured on the friend: smooth over belly and seat, closed between the legs and behind the tail, with two level leg openings.
 * leg(m, u, v, off): one half (m 1: right, -1: left), u from the seam in front (0) over the side to the seam behind (1), v from the waist (0) over the crotch (split) to the hem (1).
 * inside(m, u, v, off): between the legs, from the seam behind (u 0) to the seam in front (1), v from the crotch (0) to the hem (1). hem(u): how high the hem lies there. down(y): the v of a height above the crotch.
 * far(u): how far round the hips a place is, from the middle of the front; long: all the way round. room: how far the cloth lies off the fur.
 */
export function snugShorts({ TOP = 0.592, CROTCH = 0.196, SPLIT = 0.9, HEM = [0.178, 0.208], A = 1.25, room = 0.017, creases = [] } = {}) {
  const LX = 0.23, LZ = 0.27, pull = (l, k) => ring((t) => l(t), { n: 120, soft: k });
  // Over the legs the friend is measured from the outside; a tail that is in the way is left out.
  const levels = [0.2, 0.215, 0.23, 0.25, 0.275, 0.3, 0.33, 0.37, 0.42, 0.48, 0.54, 0.6], upper = hull([0.33], 4), rings = levels.map((y) => (y > 0.31 ? hull([y - 0.012, y, y + 0.012], 5) : pull((t) => { const d = way(t), h = body.hit(V(C, y, 0).addScaledVector(d, 0.95), d.clone().negate()), r = h ? 0.95 - h.d : undefined; return r > upper(t) + 0.02 ? undefined : r; }, 4)));
  const hip = (t, y) => { const j = levels.findIndex((l) => l > y), i = clamp((j < 0 ? levels.length : j) - 1, 0, levels.length - 2); return lerp(rings[i](t), rings[i + 1](t), clamp((y - levels[i]) / (levels[i + 1] - levels[i]))) + room; };
  const lows = [0.15, 0.17, 0.19, 0.21, 0.23], legs_ = lows.map((y) => pull((q) => { const d = way(q), h = body.hit(V(LX, y, LZ), d), most = d.z < 0 ? (LZ - 0.022) / -d.z : 9; return h ? Math.min(h.d, most) : most < 0.4 ? most : undefined; }, 4)), thigh = (q, y) => { const x = clamp((y - lows[0]) / 0.02, 0, 3.999), i = Math.floor(x); return lerp(legs_[i](q), legs_[i + 1](q), x - i) + room; };
  const turn = (part, u) => (part ? lerp(Math.PI + A, TAU - A, u) : lerp(-A, Math.PI + A, u)), hem = (q) => lerp(HEM[0], HEM[1], smooth(-0.9, 0.6, Math.sin(q))), down = (part, u, v) => (v <= SPLIT ? lerp(TOP, CROTCH, v / SPLIT) : lerp(CROTCH, hem(turn(part, u)), (v - SPLIT) / (1 - SPLIT)));
  const ringAt = (q, y) => { const p = V(LX, y, LZ).addScaledVector(way(q), Math.max(0.02, thigh(q, y))); p.z = Math.max(p.z, 0.008); return p; };
  const outer = (u, v) => { const y = down(0, u, v), t = u * Math.PI, a = V(C, y, 0).addScaledVector(way(t), hip(t, Math.max(y, 0.2))), b = ringAt(turn(0, u), Math.max(y, 0.15)); b.y = y; return a.lerp(b, smooth(SPLIT * 0.72, SPLIT + 0.02, v) * smooth(0, 0.16, Math.min(u, 1 - u) + 0.16 * smooth(SPLIT, 1, v))); };
  const inner = (u, v) => { const x = lerp(SPLIT, 1, v), a = outer(1, x).lerp(outer(0, x), u), b = ringAt(turn(1, u), Math.max(0.15, down(1, u, x))); a.y = b.y = down(1, u, x); return a.lerp(b, smooth(0, 0.8, v)); };
  const cloth = (m, part) => surface((u0, v0) => { const u = clamp(u0), v = clamp(v0), p = part ? inner(u, v) : outer(u, v); if (part) for (const k of [0, 1]) p.addScaledVector(outer(1 - k, lerp(SPLIT, 1, v)).sub(inner(k, v)), smooth(0.2, 0, Math.abs(u - k))); else if (v <= SPLIT && (u <= 0 || u >= 1)) p.z = 0; p.z = Math.max(0, p.z) * m; return { p, h: 0 }; }, (u, v) => V(0.24, part ? 0.4 : Math.max(0.3, down(part, u, v)), part ? m * 0.6 : m * 0.05));
  const made = { 1: [cloth(1, 0), cloth(1, 1)], "-1": [cloth(-1, 0), cloth(-1, 1)] }, N = 80, sums = [0]; { let last = outer(0, SPLIT * 0.42); for (let i = 1; i <= N; i++) { const p = outer(i / N, SPLIT * 0.42); sums.push(sums[i - 1] + p.distanceTo(last)); last = p; } }
  const far = (u) => { const x = clamp(u) * N, i = Math.min(N - 1, Math.floor(x)); return lerp(sums[i], sums[i + 1], x - i); }, fold = (m, u, v) => { let f = 0; for (const c of creases) f += c(far(u), down(0, u, v), m); return f * smooth(0, 0.05, v) * smooth(1, 0.95, v); };
  return { split: SPLIT, leg: (m, u, v, off = 0) => { const h = creases.length ? fold(m, clamp(u), clamp(v)) : 0, q = made[m][0](u, v, off + h); return { ...q, h }; }, inside: (m, u, v, off = 0) => made[m][1](u, v, off), hem: (u) => hem(turn(0, u)), down: (y) => ((TOP - y) / (TOP - CROTCH)) * SPLIT, height: (u, v) => down(0, u, v), under: (u, v) => down(1, u, lerp(SPLIT, 1, v)), far, long: 2 * sums[N] };
}

/**
 * A hoodie tied round the waist. Everything is measured round the body: t = 0 in front, positive to the right, and by height.
 *   back(u, v)     what hangs behind, from its left edge (u 0) to its right one (1), from the waist (v 0) to where the ribbed hem begins (1)
 *   hem(u, v)      the ribbed hem below it
 *   sash(u, q)     the sleeves, rolled up round the waist, from the knot over the right side and the back to the knot again; q round the roll (0 outside, a quarter turn up)
 *   knot(q, v)     the knot in front, sleeve(m, q, v) the end of a sleeve that hangs down from it, cuff(m, q, v) its ribbed cuff, inside(m, q, v) what one sees in it
 *   hood(u, v)     the hood that lies on the back, from its open edge (v 0) to its lowest seam; pocket(u, v) its inside; cord(m) the line of a drawstring
 *   chains         eight lines round it for addSwing: the hoodie swings like a skirt, legs and shoes push it out from within
 */
export function tiedHoodie() {
  const waist = hull([0.57, 0.6, 0.63], 8), table = (l) => (t) => { const a = Math.abs(Math.atan2(Math.sin(t), Math.cos(t))) * (180 / Math.PI); let i = 0; while (i < l.length - 2 && a > l[i + 1][0]) i++; return lerp(l[i][1], l[i + 1][1], smooth(l[i][0], l[i + 1][0], a)); };
  const TOP = 0.6, high = (t) => waist(t) + 0.05, low = table([[0, 0.53], [45, 0.655], [90, 0.625], [120, 0.605], [150, 0.52], [180, 0.475]]) /* room for wide pants */, radius = (t, y) => lerp(high(t), Math.max(high(t), low(t)), smooth(0.57, 0.4, y));
  const crease = (x) => 1.7 * Math.abs(Math.sin(x)) ** 0.7 - 1, bump = (x, w) => Math.exp(-((x / w) ** 2));
  // ---- behind
  const SPAN = 1.78, end = (s) => 0.215 + 0.045 * Math.abs(s) ** 2 + 0.012 * Math.sin(2.6 * s + 0.5), tail = (s, y) => bump(s, 0.2) * bump(y - 0.38, 0.11);
  // Deep folds fall from the two sides of the waist towards the middle, as in the model; between them the cloth hangs in soft waves.
  const pulls = [[-0.86, 0.57, -0.2, 0.33, 0.07, 0.052, 0.05], [0.9, 0.565, 0.24, 0.3, -0.075, 0.052, 0.052], [-0.93, 0.5, -0.45, 0.25, 0.05, 0.049, 0.046], [0.95, 0.49, 0.52, 0.24, -0.05, 0.049, 0.048], [-0.5, 0.58, -0.02, 0.27, 0.05, 0.038, 0.045], [0.55, 0.58, 0.05, 0.25, -0.05, 0.041, 0.045], [0.2, 0.57, 0.3, 0.26, 0.02, 0.029, 0.04], [-0.24, 0.57, -0.33, 0.27, -0.02, 0.029, 0.04]].map(([a, b, c, d, bend, up, wide]) => ridge({ a: [a, b], b: [c, d], bend, high: up, wide, from: 0.15, to: 0.12 }));
  const fall = (s, y) => { let f = 0.012 * smooth(0.55, 0.3, y) * Math.sin(12.5 * s + 1.3 * Math.sin(4 * s + 1) + 2.2 * y); for (const p of pulls) f += p(s, y); return f * (1 - 0.92 * tail(s, y)); };
  const place = (s, y, off) => V(C, y, 0).addScaledVector(way(Math.PI - s * SPAN), radius(Math.PI - s * SPAN, y) + off), full = (v) => 0.03 * bump(v - 0.84, 0.13);
  const back = surface((u0, v0) => { const u = clamp(u0), v = clamp(v0), s = 2 * u - 1, y = lerp(TOP, end(s), v), f = fall(s, y) * smooth(0, 0.12, v) * lerp(1, 0.55, smooth(0.88, 1, v)); return { p: place(s, y - 0.25 * Math.max(0, f), 0.012 + f + full(v)), h: clamp(f / 0.03, -1, 1) }; }, () => V(C, 0.4, 0));
  const hem = surface((u0, v0) => { const u = clamp(u0), v = clamp(v0), s = 2 * u - 1, y = end(s), f = 0.55 * fall(s, y); return { p: place(s, y - 0.052 * v, 0.011 + f + full(1) * (1 - v) - 0.006 * v + 0.0035 * Math.sin(Math.PI * v)), h: 0 }; }, () => V(C, 0.3, 0));
  // ---- the sleeves round the waist
  const middle = (t) => { const a = Math.abs(Math.atan2(Math.sin(t), Math.cos(t))); return V(C, 0.603 - 0.018 * smooth(1.3, 0.15, a), 0).addScaledVector(way(t), waist(t) + 0.076 + 0.014 * smooth(0.5, 0.1, a)); }, turn = (u) => lerp(0.05, TAU - 0.05, clamp(u));
  const sash = surface((u, q) => {
    const t = turn(u), a = Math.min(t, TAU - t), m = t < Math.PI ? 1 : -1, tight = smooth(0.42, 0.08, a), d = way(t), f = (0.0085 * crease(2.5 * q + 3.4 * t + 0.8 * Math.sin(2.3 * t + m)) + 0.006 * crease(1.5 * q - 6.3 * t + 2 * Math.sin(1.7 * t)) * smooth(0.1, 0.5, a)) * (1 - 0.35 * tight) + 0.006 * Math.sin(5.1 * t + 2 * Math.sin(q));
    return { p: middle(t).addScaledVector(d, (0.041 - 0.003 * tight + f) * Math.cos(q)).add(V(0, (lerp(0.058, 0.046, tight) + f) * Math.sin(q), 0)), h: clamp(f / 0.012, -1, 1) };
  }, (u) => middle(turn(u)));
  // ---- the knot: two soft loops over each other
  const front = C + waist(0), K = V(front + 0.112, 0.568, 0), pow = (x, k) => Math.sign(x) * Math.abs(x) ** k;
  const knot = surface((q, v0) => {
    const v = clamp(v0, 0.0001, 0.9999), b = (v - 0.5) * Math.PI, c = pow(Math.cos(b), 0.72), y = pow(Math.sin(b), 0.8), x = c * pow(Math.cos(q), 0.8), z = c * pow(Math.sin(q), 0.8), over = z * 0.75 + y * 0.66, f = 0.0085 * crease(6.2 * over + 0.7 * y) * smooth(1, 0.7, Math.abs(y)) - 0.017 * bump(over - 0.05, 0.13) * smooth(-0.3, 0.4, x);
    return { p: V(K.x + (0.06 + 1.2 * f) * x, K.y + (0.077 + 0.7 * f) * y - 0.014 * z, (0.083 + 1.2 * f) * z), h: clamp(f / 0.012, -1, 1) };
  }, () => K);
  // ---- the ends of the sleeves
  const hang = (y, z) => { const t = Math.atan2(z, 0.55); return C + Math.sqrt(Math.max(0.05, radius(t, y) ** 2 - z * z)) + 0.058; };
  const ends = Object.fromEntries([1, -1].map((m) => {
    const L = m > 0 ? 0.25 : 0.292, W = m > 0 ? 0.172 : 0.15, line = new THREE.CatmullRomCurve3([K.clone().add(V(-0.012, 0.0, 0.012 * m)), K.clone().add(V(0.004, -0.062, 0.04 * m)), V(hang(0.44, 0.09 * m) + 0.008, 0.44, m * W * 0.66), V(hang(0.36, 0.12 * m), 0.36, m * W * 0.93), V(hang(L, 0.13 * m), L, m * W)], false, "centripetal");
    const at = (v) => { const p = line.getPointAt(clamp(v)), T = line.getTangentAt(clamp(v)), n = V(1, 0, 0.35 * m); n.addScaledVector(T, -n.dot(T)).normalize(); return { p, T, n, s: T.clone().cross(n).normalize() }; }, far = Array.from({ length: 61 }, (_, i) => at(i / 60)), frame = (v) => { const x = clamp(v) * 60, i = Math.min(59, Math.floor(x)), k = x - i, [a, b] = [far[i], far[i + 1]]; return { p: a.p.clone().lerp(b.p, k), n: a.n.clone().lerp(b.n, k).normalize(), s: a.s.clone().lerp(b.s, k).normalize(), T: a.T.clone().lerp(b.T, k).normalize() }; };
    const rolls = [pile({ at: 0.36, wave: 0.07, turn: 0.6 + m, high: 0.017, wide: 0.075, gap: 0.8 }), pile({ at: 0.56, wave: 0.08, turn: 2.9 + m, high: 0.02, wide: 0.08, gap: 0.8 }), pile({ at: 0.76, wave: 0.06, turn: 4.6 + m, high: 0.02, wide: 0.075, gap: 0.7 })], wide = (v) => 0.045 + 0.038 * smooth(0.08, 0.6, v) - 0.02 * smooth(0.86, 1, v), deep = (v) => 0.033 + 0.018 * smooth(0.12, 0.6, v) - 0.014 * smooth(0.86, 1, v);
    const sleeve = surface((q, v0) => { const v = clamp(v0), { p, n, s } = frame(v); let f = 0.006 * crease(1.5 * q + 2.4 * v + m) * smooth(0.05, 0.3, v) * smooth(1, 0.85, v); for (const g of rolls) f += g(q, v); return { p: p.addScaledVector(n, (deep(v) + f) * Math.cos(q)).addScaledVector(s, (wide(v) + f) * Math.sin(q)), h: clamp(f / 0.014, -1, 1) }; }, (q, v) => frame(v).p);
    const last = frame(1), ringAt = (q, d, k) => last.p.clone().addScaledVector(last.T, d).addScaledVector(last.n, k * (deep(1) + 0.002) * Math.cos(q)).addScaledVector(last.s, k * (wide(1) + 0.002) * Math.sin(q));
    const cuff = surface((q, v) => ({ p: ringAt(q, lerp(-0.008, 0.052, v), 1.0 + 0.1 * Math.sin(Math.PI * clamp(v)) - 0.06 * v), h: 0 }), (q, v) => ringAt(0, lerp(-0.008, 0.052, v), 0)), inside = surface((q, v) => ({ p: ringAt(q, lerp(0.051, 0.004, v), 0.84 * (1 - clamp(v) ** 3)), h: -v }), (q, v) => ringAt(0, lerp(0.051, 0.004, v), 0));
    return [m, { sleeve, cuff, inside }];
  }));
  // ---- the hood: it lies on the back like a soft bag, open at the top, and hangs in round folds
  const WIDE = 0.94, round = (u) => Math.sqrt(Math.max(0, 1 - Math.abs(u) ** 2.4)), lip = (u) => { const t = Math.PI - u * WIDE; return { t, y: 0.668 - 0.066 * round(u) ** 1.6 + 0.006 * Math.sin(3 * u + 1), r: waist(t) + 0.122 + 0.13 * round(u) }; }, seam = (u) => 0.44 + 0.16 * Math.abs(u) ** 1.8;
  const loops = [[0.2, 0.026, 0.1], [0.46, 0.036, 0.115], [0.73, 0.032, 0.11]], hood = surface((u0, v0) => {
    const u = clamp(u0, -1, 1), v = clamp(v0), { t, y, r } = lip(u), y1 = seam(u), r1 = Math.max(radius(t, y1) + 0.03, waist(t) + 0.1), k = round(u); let f = 0; for (const [at, up, w] of loops) { const x = (v - at + 0.2 * u * u + 0.025 * Math.sin(4 * u + 9 * at)) / w; f += up * (x > 0 ? bump(x, 0.62) : bump(x, 1.25)) - 0.6 * up * bump(x - 1.1, 0.4); } f *= smooth(0, 0.1, v) * smooth(1, 0.88, v) * (0.35 + 0.65 * k); f += 0.006 * Math.sin(9 * u + 3 * v) * Math.sin(Math.PI * v);
    return { p: V(C, lerp(y, y1, v ** 0.95) - 0.3 * Math.max(0, f), 0).addScaledVector(way(t), lerp(r, r1, smooth(0.35, 1, v)) + 0.035 * k * Math.sin(Math.PI * v) ** 0.8 + f), h: clamp(f / 0.026, -1, 1) };
  }, (u) => V(C, 0.55, 0));
  const pocket = surface((u0, v0) => { // down inside its outer wall, and up again on the sleeves behind it: so its lining shows from behind
    const u = clamp(u0, -1, 1), v = clamp(v0), { t, y, r } = lip(u), k = 0.3 + 0.7 * round(u), low = y - 0.022 * k /* above the tail */, turned = v < 0.45 ? smooth(0, 0.45, v) : 1, up = smooth(0.4, 1, v), wave = 0.004 * Math.sin(8 * u + 2) * up;
    return { p: V(C, lerp(lerp(y, low, Math.sin((turned * Math.PI) / 2)), 0.672 - 0.008 * u * u, up), 0).addScaledVector(way(t), lerp(r - 0.006, waist(t) + 0.14 - 0.045 * smooth(0.78, 1, v), Math.min(1, v / 0.55) ** 1.3) + wave), h: -Math.sin(Math.PI * Math.min(1, v * 1.3)) };
  }, (u, v) => { const { t, y, r } = lip(u); return V(C, y + 0.12, 0).addScaledVector(way(t), lerp(r - 0.03, waist(t) + 0.3, smooth(0.4, 0.8, v))); });
  const cord = (m) => [[0.52, -0.02], [0.53, 0.06], [0.545, 0.22], [0.55, 0.4], [0.535, 0.56], [0.52, 0.7]].map(([u, v]) => { const g = hood(m * u, Math.max(0, v), 0.009); return v < 0 ? g.p.add(V(0, 0.012, 0)) : g.p; });
  // ---- how it swings
  const chains = Array.from({ length: 8 }, (_, c) => { const t = (c / 8) * TAU; return Array.from({ length: 13 }, (_, i) => { const y = lerp(0.555, 0.19, i / 12); return V(C, y, 0).addScaledVector(way(t), radius(t, y) - 0.004); }); });
  return { back, hem, sash, knot, hood, pocket, cord, lip: (u) => { const { t, y, r } = lip(u); return V(C, y, 0).addScaledVector(way(t), r); }, sleeve: (m, ...x) => ends[m].sleeve(...x), cuff: (m, ...x) => ends[m].cuff(...x), inside: (m, ...x) => ends[m].inside(...x), chains, K };
}

/** The same body with smaller faces, so that cloth made from it (second) can have real folds. keep(p, share): which part. */
export function finer(b, keep, { times = 2, soft = 3 } = {}) {
  let points = [], share = [], tri = []; const at = new Map(), take = (i) => { if (!at.has(i)) { at.set(i, points.length); points.push(b.points[i].clone()); share.push({ ...b.share[i] }); } return at.get(i); };
  for (let i = 0; i < b.tri.length; i += 3) { const t = [b.tri[i], b.tri[i + 1], b.tri[i + 2]]; if (t.every((k) => keep(b.points[k], b.share[k]))) tri.push(...t.map(take)); }
  const beside = () => { const l = points.map(() => new Set()); for (let i = 0; i < tri.length; i += 3) for (const [a, c] of [[0, 1], [1, 2], [2, 0]]) { l[tri[i + a]].add(tri[i + c]); l[tri[i + c]].add(tri[i + a]); } return l; };
  for (let k = 0; k < times; k++) {
    const mid = new Map(), half = (a, c) => { const id = a < c ? a * 1e6 + c : c * 1e6 + a; if (!mid.has(id)) { mid.set(id, points.length); points.push(points[a].clone().lerp(points[c], 0.5)); share.push(Object.fromEntries(Object.keys(share[a]).map((n) => [n, (share[a][n] + share[c][n]) / 2]))); } return mid.get(id); }, next = [];
    for (let i = 0; i < tri.length; i += 3) { const [a, c, d] = [tri[i], tri[i + 1], tri[i + 2]], x = half(a, c), y = half(c, d), z = half(d, a); next.push(a, x, z, x, c, y, z, y, d, x, y, z); }
    tri = next; const near = beside();
    for (let s = 0; s < soft; s++) for (const k2 of [0.5, -0.52]) points = points.map((p, i) => { const q = V(0, 0, 0); for (const j of near[i]) q.add(points[j]); return p.clone().lerp(q.multiplyScalar(1 / near[i].size), k2); }); // rounds the faces off without making the body smaller
  }
  return { points, share, tri, near: beside(), bone: b.bone };
}

/**
 * The cloth of a snug cropped tee with short sleeves of its own: smooth, with a few long soft folds that run from under the arms, a little fullness
 * over the upper belt, a seam round each armhole and a sleeve that stands up behind it and falls open towards the paw.
 *   off(p, share)  how far it stands off the body        high(p, share)  the folds alone: -1 in the deepest place, 1 on the highest fold
 */
export function croppedTee({ CUT, BELTS, SEAM, armOf, wide = 0.018 }) {
  const turn = (p) => Math.atan2(p.z, p.x - C), near = (x, w) => Math.exp(-((x / w) ** 2)), R = 0.46;
  const long = [ // [angle, height] to [angle, height] in degrees from the front; both sides
    [[60, 0.88], [26, 0.79], -0.02, 0.011, 0.034], [[63, 0.82], [36, 0.775], -0.012, 0.009, 0.026], [[56, 0.94], [40, 0.84], 0.02, 0.007, 0.03],
    [[114, 0.89], [156, 0.79], 0.03, 0.012, 0.04], [[117, 0.82], [144, 0.775], 0.015, 0.009, 0.03], [[126, 0.94], [166, 0.86], 0.03, 0.008, 0.04],
  ].flatMap(([a, b, bend, high, w]) => [1, -1].map((m) => ridge({ a: [((a[0] + 3 * m) * m * R) / 57.3, a[1] + 0.006 * m], b: [((b[0] - 2 * m) * m * R) / 57.3, b[1] - 0.004 * m], bend: bend * m, high: high * (1 + 0.12 * m), wide: w, from: 0.3, to: 0.35 })));
  const belt = (y) => Math.max(...BELTS.map((b) => smooth(wide + 0.012, wide - 0.004, Math.abs(y - b)))), chest = (p) => {
    const t = turn(p), y = p.y; let f = 0; for (const r of long) f += r(t * R, y); const up = Math.max(0, y - BELTS[1] - wide);
    if (y >= BELTS[1]) f += 0.0042 * Math.sin(13 * t + 1.2 * Math.sin(3 * t + 0.4) + 0.8 * Math.sin(5 * t + 2.1)) * near(up - 0.012, 0.04) * lerp(0.4, 1, 0.5 + 0.5 * Math.sin(4 * t + 1)); else f += 0.002 * Math.sin(11 * t + Math.sin(4 * t));
    return f * (1 - belt(y));
  };
  const loose = (p) => { const y = p.y, up = y - BELTS[1] - wide, b = up > 0 ? lerp(0.021, 0.025, smooth(0, 0.03, up)) + 0.005 * near(up - 0.026, 0.02) : y > BELTS[0] ? 0.024 : lerp(0.022, 0.027, smooth(0, 0.05, BELTS[0] - wide - y)); return lerp(lerp(b, 0.02, belt(y)), 0.015, smooth(0.89, 0.935, y)); };
  const round = (p) => { const A = armOf(p), t = A.down(p), e = p.clone().sub(A.a).addScaledVector(A.d, -t), y = V(0, 1, 0).addScaledVector(A.d, -A.d.y).normalize(); return { t, q: Math.atan2(e.dot(y.clone().cross(A.d)), e.dot(y)) }; };
  const arm = (p) => { const { t, q } = round(p), k = clamp((t - SEAM) / (CUT - SEAM)), top = smooth(-0.3, 0.7, Math.cos(q)); return (0.0055 * Math.sin(5.2 * k + 1.3 * Math.sin(q + 0.6)) * smooth(0, 0.2, k) * (1 - 0.5 * top) + 0.004 * Math.sin(4 * q + 3 * k) * smooth(0.25, 0.9, k)) * smooth(1.05, 0.9, k); };
  const puff = (p) => { const { t, q } = round(p), k = clamp((t - SEAM) / (CUT - SEAM)), top = smooth(-0.3, 0.7, Math.cos(q)); return t < SEAM ? 0.024 : lerp(0.022, 0.034 + 0.01 * top, smooth(0, 0.35, k)) - (0.01 + 0.008 * top) * smooth(0.7, 0.92, k); };
  const on = (q) => smooth(0.3, 0.75, q.arm), seam = (p, q) => (q.arm > 0.05 ? near(armOf(p).down(p) - SEAM, 0.009) : 0), high = (p, q) => lerp(chest(p), arm(p), on(q)) * (1 - seam(p, q));
  return { off: (p, q) => lerp(loose(p), puff(p), on(q)) + high(p, q) - 0.007 * seam(p, q), high: (p, q) => clamp(high(p, q) / 0.012 - 0.6 * seam(p, q), -1, 1), loose, belt, round };
}
