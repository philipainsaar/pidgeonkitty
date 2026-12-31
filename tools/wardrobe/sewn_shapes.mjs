// Small sewn things that several outfits share: thread, smooth skins, the crown of the cap and the big goggles. Used by floating_bubblegum.mjs and neon_sugar_punk.mjs.
import sharp from "sharp"; // comes with Next.js
import { DEG, HEAD, TAU, band, clamp, headAt, lerp, onHead, outside } from "./outfit_kit.mjs";
import { THREE, V, cushion, ink, moved, rounded, smooth, standing, tube } from "./soft_shapes.mjs";

const PINK = ink("#ff6fbd"), ROSE = ink("#ff4fa6"), YELLOW = ink("#ffdc4a"), CREAM = ink("#ffeabf");

/** No picture at all: smooth candy, rubber and thread, which get their colours from tint. */
export const smoothArt = await (async () => ({ map: await sharp({ create: { width: 8, height: 8, channels: 3, background: "#ffffff" } }).webp({ lossless: true }).toBuffer(), unit: 1, size: 8 }))();
export const tinted = (shapes, tint) => { for (const s of shapes) s.tint = typeof tint === "function" ? tint : () => tint; return shapes; };
/** Sewing thread: single stitches along a line. at(t) for t from 0 to 1 -> { p, n }. */
export function stitches(at, { pitch = 0.0225, long = 0.68, r = 0.0032, off = 0.0005, closed: whole = false, colour = CREAM } = {}) {
  const fine = Array.from({ length: 241 }, (_, i) => at(i / 240)), far = [0]; for (let i = 1; i <= 240; i++) far.push(far[i - 1] + fine[i].p.distanceTo(fine[i - 1].p));
  const n = Math.max(1, Math.round(far[240] / pitch)), pos = [], nor = [], index = [], find = (d) => { let i = 1; while (i < 240 && far[i] < d) i++; const k = clamp((d - far[i - 1]) / (far[i] - far[i - 1] || 1)); return { p: fine[i - 1].p.clone().lerp(fine[i].p, k), n: fine[i - 1].n.clone().lerp(fine[i].n, k).normalize() }; };
  for (let i = 0; i < n; i++) {
    const a = find(((i + (1 - long) / 2) / n) * far[240]), b = find(((i + (1 + long) / 2) / n) * far[240]), T = b.p.clone().sub(a.p).normalize(), base = pos.length / 3;
    const put = (q, x, y) => { const S = T.clone().cross(q.n).normalize(), p = q.p.clone().addScaledVector(q.n, off + y * r).addScaledVector(S, x * r), e = q.n.clone().multiplyScalar(0.35 + y).addScaledVector(S, x).normalize(); pos.push(p.x, p.y, p.z); nor.push(e.x, e.y, e.z); }, mid = (k) => ({ p: a.p.clone().lerp(b.p, k), n: a.n.clone().lerp(b.n, k).normalize() });
    put(a, 0, -0.4); for (const k of [0.22, 0.78]) { const q = mid(k); put(q, -1, 0); put(q, 0, 1); put(q, 1, 0); } put(b, 0, -0.4);
    index.push(base, base + 2, base + 1, base, base + 3, base + 2, base + 1, base + 2, base + 4, base + 2, base + 5, base + 4, base + 2, base + 3, base + 5, base + 3, base + 6, base + 5, base + 7, base + 4, base + 5, base + 7, base + 5, base + 6);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(index);
  const uv = new Float32Array((pos.length / 3) * 2).fill(0.5); return { g, uv, pat: uv.slice(), tint: () => colour };
}
/** The way a surface f(a, b) looks, away from `middle`. */
export const looks = (f, middle, e = 0.004) => (a, b) => { const n = f(a + e, b).sub(f(a - e, b)).cross(f(a, b + e).sub(f(a, b - e))).normalize(), p = f(a, b); return n.dot(p.clone().sub(middle(p))) < 0 ? n.negate() : n; };
/** Rows of points as one smooth skin; points on the same spot share their light. rows[i][j], the last row meets the first. mirror: a second half, the other way round. */
export function skinned(rows, { mirror, look } = {}) {
  const pos = [], index = [], at = new Map(), n = rows.length, m = rows[0].length;
  for (const half of mirror ? [rows, mirror] : [rows]) {
    const id = half.map((r) => r.map((p) => { const k = p.toArray().map((x) => Math.round(x * 2e4)).join(); if (!at.has(k)) { at.set(k, pos.length / 3); pos.push(p.x, p.y, p.z); } return at.get(k); })), put = (a, b, c) => { if (a !== b && b !== c && a !== c) index.push(...(half === mirror ? [a, c, b] : [a, b, c])); };
    for (let i = 0; i < n; i++) for (let j = 0; j < m - 1; j++) { const k = (i + 1) % n; put(id[i][j], id[k][j], id[i][j + 1]); put(id[i][j + 1], id[k][j], id[k][j + 1]); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(index); g.computeVertexNormals(); const uv = new Float32Array((pos.length / 3) * 2).fill(0.5), s = { g, uv, pat: uv.slice() }; return look ? outside(s, look) : s;
}
/** The crown of the cap: from the front `s` degrees to the side, `h` degrees up, `off` further out. A full, round dome with upright sides, as in the model, and stiff in front. */
export const CAP = (() => {
  const centre = V(HEAD.x, HEAD.y - 0.1, 0), turned = (s) => Math.abs(((s + 540) % 360) - 180), BACK = 33; // where the cap ends: over the eyes in front, lower behind, with an open arch at the back
  const low = (s) => lerp(31, 11, smooth(25, 140, turned(s))), arch = (s) => { const d = 180 - turned(s); return d < BACK ? 11 + 30 * Math.sqrt(1 - (d / BACK) ** 2) : -9; }, edge = (s) => Math.max(low(s), arch(s));
  const boxy = (h) => ((Math.abs(Math.cos(h / DEG)) ** 2.8 + Math.abs(Math.sin(h / DEG)) ** 2.8) ** (-1 / 2.8) - 1) * 0.52;
  const cap = (s, h, off = 0) => headAt(s, h, 0.03 + 0.04 * smooth(low(s), 62, h) + boxy(h) * smooth(low(s) - 2, low(s) + 16, h) + 0.015 * smooth(75, 10, turned(s)) * smooth(30, 60, h) * smooth(95, 65, h) + off);
  return { centre, turned, BACK, low, edge, cap };
})();
/** What a pair looks like: the outlines of its glass and its frame (right half, from the nose outwards), and its colours. */
const BUBBLE = {
  LENS: [[0.034, 0.03], [0.044, 0.056], [0.07, 0.075], [0.112, 0.084], [0.162, 0.083], [0.217, 0.071], [0.259, 0.044], [0.279, 0.004], [0.272, -0.034], [0.241, -0.064], [0.194, -0.081], [0.137, -0.083], [0.09, -0.066], [0.055, -0.033], [0.036, 0.0]],
  RIM: [[0, -0.016], [0.016, -0.034], [0.038, -0.062], [0.08, -0.095], [0.137, -0.113], [0.2, -0.109], [0.262, -0.083], [0.301, -0.041], [0.311, 0.012], [0.293, 0.06], [0.248, 0.094], [0.182, 0.11], [0.108, 0.113], [0.05, 0.109], [0, 0.106]],
  stretch: [1.1, 1.17], frame: PINK, ring: ROSE, thread: YELLOW, pin: YELLOW,
};
/**
 * Big soft goggles: one wide mask, as in the model, and as big as the friends' own eyes. Two big lenses that come to a point at the nose, a broad bridge, a notch
 * under it, and sides that run back into the strap. The mask is stiff: it is bent like the face and leans against what it lies on.
 *   on(s, h, off)  what it lies on        foot, lean  where the mask stands in front and how far it leans back        least(s), strap  how low it may lie, and its strap at the sides and behind
 */
export function goggles({ on, foot, lean, least, strap: STRAP, style = BUBBLE }) {
  const { LENS, RIM, stretch: [WIDER, TALLER], frame: FRAME, ring: RING, thread: SEAM, pin: PIN } = style;
  const rubber = [], strap = [], lens = [], thread = [], centre = CAP.centre, turned = CAP.turned, facing = looks(on, () => centre, 0.5);
  // Read from the front of the model: x from the nose outwards, y up; for the right half, the left one is its mirror image.
  const curved = (l, whole) => new THREE.CatmullRomCurve3(l.map(([x, y]) => V(x, y, 0)), whole, "centripetal"), lensLine = curved(LENS.map(([x, y]) => [0.152 + (x - 0.152) * WIDER, y * TALLER]), true).getSpacedPoints(160).slice(0, -1), rimLine = curved(RIM, false).getSpacedPoints(160), EYE = V(0.152, 0.002, 0);
  const from = (l, a) => { const d = V(Math.cos(a), Math.sin(a), 0); let best = null; for (let i = 0; i < l.length - 1; i++) { const p = l[i].clone().sub(EYE), q = l[i + 1].clone().sub(EYE), u = d.x * p.y - d.y * p.x, w = d.x * q.y - d.y * q.x; if (u * w > 0) continue; const k = u / (u - w || 1), h = p.lerp(q, k), r = h.dot(d); if (r > 0 && (best === null || r > best)) best = r; } return best === null ? null : EYE.clone().addScaledVector(d, best); };
  const loop = [...lensLine, lensLine[0]], N1 = Math.atan2(-0.016 - EYE.y, -EYE.x) + TAU, T1 = Math.atan2(0.106 - EYE.y, -EYE.x), OUTER = 78, INNER = 16; // round the lens: from the notch along the outer edge to the top, then down the middle
  const turns = [...Array.from({ length: OUTER + 1 }, (_, i) => ({ a: lerp(N1 - TAU, T1, i / OUTER), out: true, k: i / OUTER })), ...Array.from({ length: INNER + 1 }, (_, i) => ({ a: lerp(T1, N1, i / INNER), out: false }))];
  /** On the mask: x from the nose along it, y up, z off it. */
  const WIDTH = 1.72, HEIGHT = 1.7, ROUND = 0.66, wear = (x0, y0, z) => { const a = (x0 * WIDTH) / ROUND, y = (y0 + 0.115) * HEIGHT, x = (ROUND + z) * Math.cos(a) - ROUND; return V(foot.x + x * Math.cos(lean) - y * Math.sin(lean), foot.y - 0.012 + y * Math.cos(lean) + x * Math.sin(lean), (ROUND + z) * Math.sin(a)); };
  /** Where the mask lies on it: straight behind p. */
  const behind = (p, off = -0.004) => { const { side, high } = onHead(p); return on(side, Math.max(high, least(side)), off); };
  const SIDE = onHead(wear(0.3, -0.01, 0.01)), high = (s) => { const d = turned(s); return d < 150 ? lerp(SIDE.high, STRAP + 1, smooth(SIDE.side, 150, d)) : lerp(STRAP + 1, STRAP, smooth(150, 180, d)); }; // where its strap runs
  const PROFILE = [[0, 0.02], [0, 0.042], [0.05, 0.06], [0.16, 0.07], [0.34, 0.0755], [0.56, 0.076], [0.78, 0.073], [0.93, 0.066], [1, 0.056]];
  const half = (m) => turns.map(({ a, out }) => {
    const l = from(loop, a), o = out ? from(rimLine, a) : (() => { const d = V(Math.cos(a), Math.sin(a), 0); return V(0, EYE.y - (EYE.x / d.x) * d.y, 0); })(), dir = o.clone().sub(EYE).normalize(), side = Math.exp(-(((Math.atan2(dir.y, dir.x) + 0.05) / 0.42) ** 2)), close = smooth(0.045, 0, o.x);
    const inner = o.clone().addScaledVector(dir, 0.008); inner.lerp(V(0, o.y + (o.y > 0 ? 0.012 : -0.012), 0), close); const edge = wear(m * o.x, o.y, 0.042), base = behind(wear(m * inner.x, inner.y, 0)), far = behind(wear(m * (inner.x + 0.045 * side), inner.y, 0)); base.lerp(far, side); // the sides run out into the strap
    return [...PROFILE.map(([k, z]) => { const p = l.clone().lerp(o, k); return wear(m * p.x, p.y, out ? z : Math.max(z, 0.074 * smooth(0.1, 0.3, k))); }), ...[0, 0.22, 0.45, 0.68, 0.86, 1].map((k) => (out ? edge.clone().lerp(base, k).addScaledVector(edge.clone().sub(centre).normalize(), 0.012 * Math.sin(Math.PI * k)) : wear(m * o.x, o.y, 0.074)))];
  });
  rubber.push(...tinted([skinned(half(1), { mirror: half(-1), look: () => centre })], FRAME));
  for (const m of [1, -1]) {
    // A thin darker line inside the frame holds the glass.
    const at = (k, z) => turns.map(({ a }) => { const l = from(loop, a); return wear(m * lerp(l.x, EYE.x, k), lerp(l.y, EYE.y, k), z); }); rubber.push(...tinted([tube(at(0.02, 0.04).filter((_, i) => i % 3 === 0 && i < turns.length - 1), { closed: true, a: 0.0065, b: 0.0075, mid: centre.toArray(), seg: 110, round: 8 })], RING));
    // The glass bulges a little; the soap bubble picture lies across both eyes.
    const RINGS = 9, glass = skinned(turns.map(({ a }) => Array.from({ length: RINGS + 1 }, (_, j) => { const k = Math.sin((j / RINGS) * Math.PI / 2), l = from(loop, a), p = EYE.clone().lerp(l, k); return wear(m * p.x, p.y, 0.034 + 0.024 * (1 - k ** 2.6)); })), { look: () => centre }), P = glass.g.attributes.position;
    for (let i = 0; i < P.count; i++) { const p = V(P.getX(i), P.getY(i), P.getZ(i)); glass.uv[2 * i] = 0.5 + 0.85 * p.z; glass.uv[2 * i + 1] = 0.5 - 0.85 * (p.y - 1.8); }
    lens.push(glass);
    for (const d of [-1, 1]) thread.push(stitches((t) => { const s = lerp(SIDE.side + 14, 172, t) * m, h = high(s) + d * 2.6; return { p: on(s, h, 0.016), n: facing(s, h) }; }, { colour: SEAM }));
    rubber.push(...tinted([moved(cushion(rounded([[-0.023, -0.048], [0.023, -0.048], [0.023, 0.048], [-0.023, 0.048]], 0.2), 0.012, { around: 32, rings: 4 }), standing(on((SIDE.side + 15) * m, high(SIDE.side + 15), 0.0165), facing((SIDE.side + 15) * m, high(SIDE.side + 15)), { turn: 0.35 * m }))], RING));
  }
  strap.push(band(Array.from({ length: 66 }, (_, i) => { const s = lerp(SIDE.side + 6, 354 - SIDE.side, i / 65); return on(s, high(s), 0.0105); }), 0.037, { thick: 0.0055, mid: centre.toArray(), seg: 150, round: 10 }));
  // The buckle behind.
  { const p = on(180 - 13, STRAP, 0.02), n = facing(180 - 13, STRAP), box = rounded([[-0.058, -0.04], [0.058, -0.04], [0.058, 0.04], [-0.058, 0.04]], 0.14); rubber.push(...tinted([moved(cushion(box, 0.017, { around: 36, rings: 5 }), standing(p, n))], RING), ...tinted([moved(tube(Array.from({ length: 28 }, (_, i) => { const [x, y] = box(i / 28); return [x * 0.72, y * 0.66, 0.0155]; }), { closed: true, a: 0.003, seg: 40, round: 7 }), standing(p, n))], PIN)); }
  return { rubber, strap, lens, thread };
}
/**
 * A pair that is worn in three ways: { up, morphs }. As made it sits up on the cap; NoHood_Fit: on the bare forehead, OverEyes_Fit: over the eyes.
 * On other hats, hair and hoods components/snow360Goggles.js finds its place.
 */
export function wornGoggles(style) {
  const { cap, low } = CAP, skin = (s, h, off = 0) => headAt(s, h, 0.004 + off), up = goggles({ on: cap, foot: cap(0, low(0) + 1.5, 0.012), lean: 0.36, least: (s) => low(s) + 0.5, strap: 13.5, style });
  const shapes = { NoHood_Fit: goggles({ on: skin, foot: headAt(0, 26, 0.004), lean: 0.86, least: () => -60, strap: 9, style }), OverEyes_Fit: goggles({ on: skin, foot: V(0.772, 1.205, 0), lean: 0.05, least: () => -60, strap: 5, style }) };
  const way = new Map(), band = [], spot = (x) => Math.round(x * 1000), NEAR = [0, -1, 1], names = Object.keys(shapes);
  for (const kind of ["rubber", "strap", "lens"]) up[kind].forEach(({ g }, i) => { const P = g.attributes.position, at = (A, k) => V(A.getX(k), A.getY(k), A.getZ(k)), others = names.map((name) => shapes[name][kind][i].g.attributes.position); if (others.some((Q) => P.count !== Q.count)) throw new Error(`goggles: ${kind} ${i}`); for (let k = 0; k < P.count; k++) { const p = at(P, k), d = others.map((Q) => at(Q, k).sub(p)); way.set(p.toArray().map(spot).join(), d); if (kind === "strap") band.push({ p, d }); } });
  // The stitches go with the strap they are on.
  const moves = (p) => { for (const x of NEAR) for (const y of NEAR) for (const z of NEAR) { const d = way.get([spot(p.x) + x, spot(p.y) + y, spot(p.z) + z].join()); if (d) return d; } return band.reduce((best, q) => (q.p.distanceToSquared(p) < best.p.distanceToSquared(p) ? q : best)).d; };
  return { up, morphs: Object.fromEntries(names.map((name, k) => [name, (p) => moves(p)[k].clone()])) };
}
