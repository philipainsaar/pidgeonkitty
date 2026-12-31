// Cut jewels, crystals, pearls, satin bows and stained glass with raised golden lines. Used by pastel_prism.mjs. All sizes in the units of the kit (outfit_kit.mjs).
import path from "node:path";
import sharp from "sharp"; // comes with Next.js
import { LINEAR, TAU, clamp, hollows, lerp, softened } from "./outfit_kit.mjs";
import { laidOn } from "./daydream_shapes.mjs";
import { REPO, THREE, V, cushion, heartOutline, ink, mix, rounded, smooth, tube } from "./soft_shapes.mjs";

const PRINTS = path.join(REPO, "art/wardrobe_prints"), code = (v) => Math.round(255 * clamp(v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055));
/** Always the same "random" number for the same place in a row. */
export const luck = (i, j = 0) => { const x = Math.sin(i * 127.1 + j * 311.7 + 3.7) * 43758.5; return x - Math.floor(x); };

// ---- flat facets
/** Flat facets that do not share their light: list = [{ p: [places], c: a colour, or one for each place }], out: roughly where they look. */
export function facets(list, out) {
  const pos = [], nor = [], pat = [], index = [], tones = [];
  for (const { p, c, w } of list) {
    const n = V(0, 0, 0); for (let i = 1; i < p.length - 1; i++) n.add(p[i].clone().sub(p[0]).cross(p[i + 1].clone().sub(p[0]))); if (n.lengthSq() < 1e-16) continue; n.normalize();
    const turn = n.dot(w || out) < 0, first = pos.length / 3; if (turn) n.negate();
    p.forEach((q, i) => { pat.push(tones.length, 0); tones.push(Array.isArray(c[0]) ? c[i] : c); pos.push(q.x, q.y, q.z); nor.push(n.x, n.y, n.z); });
    for (let i = 1; i < p.length - 1; i++) index.push(first, ...(turn ? [first + i + 1, first + i] : [first + i, first + i + 1]));
  }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(index);
  return { g, uv: new Float32Array(pat.length), pat: Float32Array.from(pat), tint: (_, i) => tones[Math.round(i)] };
}
/** From dark to light through these colours: k from 0 to 1. */
export const ramp = (...list) => { const l = list.map((c) => (typeof c === "string" ? ink(c) : c)); return (k) => { const x = clamp(k) * (l.length - 1), i = Math.min(l.length - 2, Math.floor(x)); return mix(l[i], l[i + 1], x - i); }; };
/** What the jewels look like inside, from their darkest to their lightest facet. */
export const JEWELS = {
  pink: ramp("#c41f74", "#ef3f96", "#ff6fb2", "#ffa6d0", "#fff0f8"), rose: ramp("#e58fc4", "#f3aad6", "#ffd0ea", "#fff3fb", "#e6dcff"), aqua: ramp("#1f9fae", "#3fc3cd", "#7fe0e2", "#b9f3f1", "#f2ffff"),
  lilac: ramp("#7b45c4", "#9f68e2", "#bf93f2", "#dcc2fb", "#f8f0ff"), lemon: ramp("#dda012", "#f6c224", "#ffdc4e", "#ffee97", "#fffbe2"), crystal: ramp("#b69be6", "#d2c0f4", "#f3d3f0", "#e2f2ff", "#ffffff"),
};
const turned = (at, turn) => { const c = Math.cos(turn), s = Math.sin(turn); return (x, y) => [at[0] + c * x - s * y, at[1] + s * x + c * y]; };
/**
 * A cut jewel on a surface on(x, y, off). corners: its outline, a closed row of corners round its middle [0, 0]; high: how far it stands out.
 * It has a wall, a crown of three rows of facets and a flat top, in which facets of its underside can be seen (they are only painted).
 */
export function gem(on, corners, { at = [0, 0], turn = 0, high = 0.03, base = 0, tone = JEWELS.pink, table = 0.52, seed = 1, sink = 0.006, soft = 0.5 } = {}) {
  const n = corners.length, T = turned(at, turn), put = (x, y, z) => on(...T(x, y), base + z).p, half = corners.map(([x, y], i) => { const [u, v] = corners[(i + 1) % n]; return [(x + u) / 2, (y + v) / 2]; });
  const ring = (list, k, z) => list.map(([x, y]) => put(x * k, y * k, z)), W0 = ring(corners, 1, -sink), W1 = ring(corners, 1, high * 0.26), M = ring(half, lerp(1, table, 0.46), high * 0.76), K = ring(corners, table, high), H = ring(half, table * 0.5, high), O = put(0, 0, high), out = on(...T(0, 0), 0).n, list = [];
  // How light a facet is: from the side it looks to (light from above and from the viewer's left) and a little luck, as in a real cut stone.
  const shade = ([x, y], i, row, spread = 0.42) => { const l = Math.hypot(x, y) || 1; return clamp(0.47 + 0.3 * ((-0.55 * x + 0.83 * y) / l) + spread * (luck(i + seed * 17, row) - 0.5) * 2); }, two = (k, d = 0.12) => [tone(k + d * soft), tone(k - d * soft)];
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, h = (i + n - 1) % n, a = shade(half[i], i, 1), b = shade(corners[i], i, 2), c = shade(half[i], i, 3); let [l, d] = two(a * 0.8);
    list.push({ p: [W0[i], W0[j], W1[j], W1[i]], c: tone(0.16 + 0.2 * a), w: put(half[i][0], half[i][1], 0).sub(put(0, 0, -0.1)) }); // the wall
    list.push({ p: [W1[i], W1[j], M[i]], c: [d, d, l] }); [l, d] = two(b, 0.2); list.push({ p: [W1[i], M[i], K[i], M[h]], c: [d, l, l, d] }); [l, d] = two(c, 0.2); list.push({ p: [M[i], K[j], K[i]], c: [d, l, l] });
    // the top is flat: what one sees in it is the other side of the stone, upside down
    const e = clamp(1.02 - shade(half[i], i, 4, 0.3)), f = clamp(1.05 - shade(corners[i], i, 5, 0.34)); [l, d] = two(e, 0.24); list.push({ p: [K[i], K[j], H[i]], c: [l, l, d] }); [l, d] = two(f, 0.24); list.push({ p: [K[i], H[i], H[h]], c: [l, d, d] }); [l, d] = two(clamp(0.35 + 0.6 * luck(i, seed + 9)), 0.2); list.push({ p: [H[h], H[i], O], c: [d, d, l] });
  }
  return facets(list, out);
}
/** Corners along an outline(t). from: where it starts. */
export const cornersOf = (outline, n, from = 0) => Array.from({ length: n }, (_, i) => outline(from + i / n));
/** A heart with a notch and a tip, for gem(): its own corners, so that both stay sharp. */
export const heartCorners = (r) => [[0, 0.5], [0.24, 0.79], [0.55, 0.87], [0.84, 0.72], [0.98, 0.42], [0.92, 0.08], [0.68, -0.27], [0.36, -0.6], [0, -0.92], [-0.36, -0.6], [-0.68, -0.27], [-0.92, 0.08], [-0.98, 0.42], [-0.84, 0.72], [-0.55, 0.87], [-0.24, 0.79]].map(([x, y]) => [x * r, y * r]);
/** The same heart as a soft line, for its setting. */
export const heartLine = (r, soft = 0.24) => rounded(heartCorners(r), soft);
export const ovalCorners = (a, b, n = 14) => Array.from({ length: n }, (_, i) => { const t = ((i + 0.5) / n) * TAU; return [a * Math.cos(t), b * Math.sin(t)]; });
export const dropCorners = (a, b) => [[0, 1], [0.34, 0.5], [0.72, 0.02], [0.92, -0.42], [0.66, -0.84], [0.24, -1], [-0.24, -1], [-0.66, -0.84], [-0.92, -0.42], [-0.72, 0.02], [-0.34, 0.5]].map(([x, y]) => [x * a, y * b]);
export const starCorners = (r, inner = 0.56) => Array.from({ length: 10 }, (_, i) => { const a = Math.PI / 2 + (i * Math.PI) / 5, d = i % 2 ? r * inner : r; return [Math.cos(a) * d, Math.sin(a) * d]; });
/** A cut star: every ray is folded along its middle, with a smaller star of facets inside it. */
export function starGem(on, r, { at = [0, 0], turn = 0, high = 0.04, base = 0, tone = JEWELS.lemon, inner = 0.56, sink = 0.006 } = {}) {
  const T = turned(at, turn), put = ([x, y], z) => on(...T(x, y), base + z).p, C0 = starCorners(r, inner), n = 10, W = C0.map((c) => put(c, -sink)), E = C0.map((c) => put(c, high * 0.3)), I = C0.map(([x, y]) => put([x * 0.5, y * 0.5], high * 0.84)), O = put([0, 0], high), out = on(...T(0, 0), 0).n, list = [];
  for (let i = 0; i < n; i++) { const j = (i + 1) % n, mx = C0[i][0] + C0[j][0], my = C0[i][1] + C0[j][1], l = Math.hypot(mx, my), side = i % 2 ? 1 : -1, k = clamp(0.5 + 0.26 * ((-0.55 * mx + 0.83 * my) / l) + 0.2 * side); list.push({ p: [W[i], W[j], E[j], E[i]], c: tone(0.12), w: put([mx, my], 0).sub(put([0, 0], -0.1)) }, { p: [E[i], E[j], I[j], I[i]], c: [tone(k - 0.08), tone(k - 0.08), tone(k + 0.12), tone(k + 0.12)] }, { p: [I[i], I[j], O], c: [tone(k + 0.24), tone(k + 0.24), tone(clamp(k + 0.02))] }); }
  return facets(list, out);
}
/** The golden setting round a jewel: a thick round wire along its outline. line(t) -> [x, y]. */
export function setting(on, line, r, { at = [0, 0], turn = 0, off = 0.006, n = 72, round = 8, grow = 1 } = {}) { const T = turned(at, turn), q = Array.from({ length: n }, (_, i) => on(...T(...line(i / n).map((v) => v * grow)), off).p); return tube(q, { closed: true, a: r * 1.15, b: r, mid: on(...at, -0.2).p, seg: n, round }); }

// ---- crystals
export const HUES = { rose: ramp("#cf5fb0", "#f08fcb", "#ffc0e4", "#fff2fb"), violet: ramp("#7f55cc", "#a77fe8", "#cfb4fa", "#f6efff"), aqua: ramp("#58a9dc", "#86d2f0", "#bdeefa", "#f3ffff"), lilac: ramp("#a56fd6", "#cd9cf0", "#e8cdfb", "#fbf4ff"), peach: ramp("#ee8fa6", "#ffb9b6", "#ffdfd0", "#fff8f2") };
/** One crystal that lies on a surface: from x, y in the direction `turn` (0 = up), long x wide, high at its ridge. */
export function crystal(on, x, y, turn, long, wide, high, { hue = "rose", base = 0, seed = 1 } = {}) {
  const T = turned([x, y], turn), put = (a, b, z) => on(...T(a * wide, b * long), base + z * high).p, tone = HUES[hue], out = on(...T(0, long / 2), 0).n, tip = 0.7 + 0.08 * luck(seed, 3), m = 0.06 * (luck(seed, 5) - 0.5), list = [];
  const L0 = put(-0.42, 0, 0.1), A0 = put(-0.17 + m, 0, 1), B0 = put(0.2 + m, 0, 0.92), R0 = put(0.42, 0, 0.1), L1 = put(-0.5, tip - 0.03, 0.12), A1 = put(-0.18 + m, tip + 0.02, 1), B1 = put(0.22 + m, tip - 0.02, 0.92), R1 = put(0.5, tip - 0.06, 0.12), P = put(0.02, 1, 0.3), up = (lo, hi) => [tone(lo), tone(lo), tone(hi), tone(hi)];
  list.push({ p: [L0, A0, A1, L1], c: up(0.45, 0.92) }, { p: [A0, B0, B1, A1], c: up(0.2, 0.62) }, { p: [B0, R0, R1, B1], c: up(0.02, 0.34) }, { p: [L1, A1, P], c: [tone(1), tone(0.86), tone(1)] }, { p: [A1, B1, P], c: [tone(0.7), tone(0.6), tone(0.95)] }, { p: [B1, R1, P], c: [tone(0.36), tone(0.28), tone(0.7)] });
  return facets(list, out);
}
/** A cluster of crystals that grows from x, y: the tallest in the middle on top. turn: where it grows to. */
export function cluster(on, x, y, size, { turn = 0, base = 0, high = 0.012, hues = ["rose", "violet", "aqua", "lilac", "rose", "violet", "peach"], n = 7, seed = 1, spread = 1 } = {}) {
  const plan = [[0, 1, 0.3, 0], [0.42, 0.72, 0.26, 0.1], [-0.4, 0.78, 0.27, -0.1], [0.86, 0.5, 0.22, 0.17], [-0.84, 0.54, 0.22, -0.17], [0.2, 0.52, 0.2, 0.13], [-0.18, 0.46, 0.2, -0.08], [1.25, 0.34, 0.18, 0.2], [-1.22, 0.36, 0.18, -0.2]].slice(0, n), c = Math.cos(turn), s = Math.sin(turn);
  return plan.map(([a, l, w, dx], i) => { const L = size * l * (0.92 + 0.16 * luck(i, seed)), ox = dx * size; return crystal(on, x + c * ox, y + s * ox, turn - a * 0.62 * spread + 0.08 * (luck(i, seed + 2) - 0.5), L, size * w * 1.02, high, { hue: hues[(i + seed) % hues.length], base: base + (i > 4 && i < 7 ? 0.0024 : i === 0 ? 0.0016 : 0), seed: seed * 11 + i }); }).reverse();
}

// ---- pearls, scrolls, bows
/** A pearl: a small ball round p. */
export function pearl(p, r, detail = r > 0.011 ? 10 : 8) { const q = new THREE.SphereGeometry(r, detail, Math.round(detail * 0.65)); q.translate(p.x, p.y, p.z); const g = new THREE.BufferGeometry(); g.setAttribute("position", q.attributes.position); g.setAttribute("normal", q.attributes.normal); g.setIndex(q.index); const n = q.attributes.position.count; return { ball: true, g, uv: Float32Array.from(q.attributes.uv.array, (v, i) => v * (i % 2 ? r * 3 : r * 6)), pat: new Float32Array(2 * n) }; }
/** Pearls side by side along a row of places. closed: it runs round. */
export function pearls(line, r, { closed = false, gap = 1.94, detail } = {}) { const c = new THREE.CatmullRomCurve3(line, closed, "centripetal"), n = Math.max(1, Math.round(c.getLength() / (r * gap))); return Array.from({ length: closed ? n : n + 1 }, (_, i) => pearl(c.getPointAt(i / n), r, detail)); }
/** A scroll like on an old picture frame: a wire that rolls up. at: its middle, r: how big, from: where the wire comes from (angle), way: 1 or -1, which way it rolls. */
export function scroll(on, r, { at = [0, 0], from = 0, way = 1, wire = 0.006, off = 0.008, turns = 1.35, tail = [] } = {}) {
  const n = 34, q = [...tail.map(([x, y]) => on(x, y, off).p), ...Array.from({ length: n + 1 }, (_, i) => { const k = i / n, a = from + way * k * turns * TAU, d = r * lerp(1, 0.16, k ** 0.85); return on(at[0] + d * Math.cos(a), at[1] + d * Math.sin(a), off + 0.004 * k).p; })];
  return tube(q, { a: (t) => wire * lerp(1, 0.85, t), b: (t) => wire * lerp(1, 0.85, t), mid: on(...at, -0.2).p, seg: 44, round: 7 });
}
/** A satin bow lying on a surface: two full loops with folds that spring from its knot, and two short ends. w: how far a loop reaches, h: how high it is. */
export function satinBow(on, w, h, { at = [0, 0], high = 0.03, tint, ends = true } = {}) {
  const fold = (m, list, deep) => (x, y) => { const a = Math.atan2(y, m * x), d = Math.hypot(x / w, y / h); let f = 0; for (const [b, wide, k = 1] of list) f -= k * Math.exp(-(((a - b) / wide) ** 2)); return deep * f * smooth(0.02, 0.16, d) * smooth(1.05, 0.5, d); }, out = [];
  const place = (outline, high_, crease, more = {}) => { const s = cushion(outline, high_, { around: 64, rings: 10, back: 0.35, crease }); s.tint = (p) => { const c = crease ? clamp(-crease(p.x, p.y) / (high_ * 0.4)) : 0; return tint.map((v) => v * lerp(1, 0.72, c)); }; out.push(laidOn(on, s, { at, off: 0.004, ...more })); };
  if (ends) for (const m of [1, -1]) place(rounded([[m * 0.04 * w, -0.05 * h], [m * 0.36 * w, -0.3 * h], [m * 0.62 * w, -1.05 * h], [m * 0.4 * w, -0.98 * h], [m * 0.27 * w, -1.18 * h], [m * 0.05 * w, -0.45 * h]], 0.12), high * 0.5, fold(m, [[-1.0, 0.09]], high * 0.2));
  for (const m of [1, -1]) place(rounded([[m * 0.03 * w, 0.2 * h], [m * 0.45 * w, 0.72 * h], [m * 0.86 * w, 0.9 * h], [m * 1.0 * w, 0.55 * h], [m * 0.95 * w, 0.02 * h], [m * 1.0 * w, -0.5 * h], [m * 0.84 * w, -0.78 * h], [m * 0.42 * w, -0.56 * h], [m * 0.03 * w, -0.2 * h]], 0.2), high, fold(m, [[0.0, 0.1], [0.34, 0.08, 0.8], [-0.36, 0.08, 0.8], [0.62, 0.06, 0.5], [-0.62, 0.06, 0.5]], high * 0.42), { off: 0.01 });
  return out;
}
export { heartOutline };

// ---- stained glass
/**
 * A picture of stained glass whose golden lines are raised and round, while the glass between them is smooth and shines: `file` as it is, `tile` units wide.
 * The lines are found by their colour and because they are narrow. line: how wide they are in the picture's own pixels; high: how far they stand up (units).
 */
export async function leaded(file, { tile = 0.8, size = 1024, bright = 1, rich = 1, line = 13, high = 0.0045, quality = 82, bumpy = 768, bumpQuality = 74, glass = 0.12, gold = 0.3, wavy = 0.0006 } = {}) {
  const from = path.join(PRINTS, file), meta = await sharp(from).metadata(), W = size, H = Math.round((size * meta.height) / meta.width), n = W * H, k = W / meta.width, unit = tile / W, data = await sharp(from).removeAlpha().resize(W, H, { fit: "fill", kernel: "lanczos3" }).raw().toBuffer();
  const mask = new Float32Array(n), light = new Float32Array(n), map = Buffer.alloc(3 * n);
  for (let i = 0; i < n; i++) {
    const [r, g, b] = [0, 1, 2].map((q) => data[3 * i + q] / 255), hi = Math.max(r, g, b), lo = Math.min(r, g, b), sat = hi ? (hi - lo) / hi : 0, hue = hi === lo ? 0 : hi === r ? 60 * ((g - b) / (hi - lo)) : hi === g ? 120 + 60 * ((b - r) / (hi - lo)) : 240 + 60 * ((r - g) / (hi - lo));
    mask[i] = smooth(16, 24, hue) * smooth(54, 46, hue) * smooth(0.1, 0.2, sat) * smooth(0.35, 0.5, hi); const c = [0, 1, 2].map((q) => LINEAR[data[3 * i + q]]), l = 0.3 * c[0] + 0.6 * c[1] + 0.1 * c[2]; light[i] = l; c.forEach((v, q) => { map[3 * i + q] = code(bright * Math.max(0, l + rich * (v - l))); });
  }
  // Wide fields of the same colour (peach and lemon glass) are not lines: they are still there when the picture is worn away by the width of a line.
  const w = line * k, soft = softened(mask, W, H, w * 0.12, false), wideField = softened(Float32Array.from(softened(mask, W, H, w * 0.62, false), (v) => smooth(0.86, 0.95, v)), W, H, w * 0.75, false), lead = Float32Array.from(soft, (v, i) => smooth(0.35, 0.7, v) * smooth(0.06, 0.01, wideField[i])), a = softened(lead, W, H, w * 0.14, false), b = softened(lead, W, H, w * 0.34, false), slow = softened(light, W, H, w * 0.9, false), up = Float32Array.from(lead, (_, i) => high * Math.sqrt(clamp(0.45 * a[i] + 0.75 * b[i])) + wavy * clamp((light[i] - slow[i]) / (0.1 + slow[i]), -1, 1) * (1 - lead[i]));
  const at = (x, y) => up[clamp(y, 0, H - 1) * W + clamp(x, 0, W - 1)], bumps = Buffer.alloc(3 * n); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const p = (at(x - 1, y) - at(x + 1, y)) / 2 / unit, q = (at(x, y + 1) - at(x, y - 1)) / 2 / unit, l = Math.hypot(p, q, 1); [p, q, 1].forEach((v, e) => { bumps[3 * (y * W + x) + e] = Math.round(127.5 * (v / l + 1)); }); }
  const { open } = hollows(up, W, H, 1 / unit, { dark: 0.5, round: false }), orm = Buffer.alloc(3 * n); for (let i = 0; i < n; i++) { orm[3 * i] = Math.round(255 * open[i]); orm[3 * i + 1] = Math.round(255 * lerp(glass, gold, lead[i])); }
  const webp = (d, q, to) => sharp(d, { raw: { width: W, height: H, channels: 3 } }).resize(to, Math.round((to * H) / W), { kernel: "lanczos3" }).webp({ effort: 6, quality: q, smartSubsample: true }).toBuffer();
  return { map: await webp(map, quality, W), normal: await webp(bumps, bumpQuality, bumpy), orm: await webp(orm, 64, Math.min(W, 640)), unit: tile, size: W, wide: tile, tall: (tile * H) / W };
}
/** Puts places in units (x to the right, y up) on such a picture: `middle` = the place of its point `spot` (0..1, down). It goes on mirrored beyond its edges. */
export const ontoPicture = (s, art, { middle = [0, 0], spot = [0.5, 0.5], turn = 0, scale = 1, flip = false } = {}) => { const c = Math.cos(turn), k = Math.sin(turn), back = (v) => { const x = ((v % 2) + 2) % 2; return clamp(x > 1 ? 2 - x : x, 0.003, 0.997); }; for (let i = 0; i < s.uv.length; i += 2) { const x = (s.uv[i] - middle[0]) * (flip ? -1 : 1), y = s.uv[i + 1] - middle[1]; s.uv[i] = back(spot[0] + (c * x + k * y) / (art.wide * scale)); s.uv[i + 1] = back(spot[1] - (c * y - k * x) / (art.tall * scale)); } return s; };
