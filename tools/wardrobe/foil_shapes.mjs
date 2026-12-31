// What the foil outfits share: a huge print round a shirt, a tank top with round bound armholes, sleeves as wide as the friends' own arms, padded pieces,
// straps that lie on folds, studs, spikes and buckles. Used by neon_sugar_punk.mjs and pastel_cyberdream.mjs.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import sharp from "sharp"; // comes with Next.js
import { ARMS, C, DEG, TAU, clamp, cord, gelPrint, lerp, nearTorso, panel, ring, torso } from "./outfit_kit.mjs";
import { looks } from "./sewn_shapes.mjs";
import { REPO, THREE, V, moved, rounded, sheet, smooth, standing, tube } from "./soft_shapes.mjs";

export const deg = (d) => d / DEG, round = (t) => Math.atan2(Math.sin(t), Math.cos(t)), side = (t) => Math.abs(round(t)) * DEG, bump = (x, w) => Math.exp(-((x / w) ** 2)), grey = (k) => [k, k, k];

// ---- cloth
/**
 * One huge print all round a shirt (print-front, print-back and print-sides in the folder `from`): a motif in front, one behind and a collage at both sides. long: how far round the shirt is, tall: how high the print is, top: where it begins (units).
 * aside: [right paw, left paw] other whole pictures at the sides instead of the collage. print: more for gelPrint.
 * The motif in front gets most of the picture, because it is seen from close by. Returns the fabric with place(far, y): far = units round the shirt from the middle of the front.
 */
export async function allRound({ from: folder, long, tall, top, wide = 1.5 * tall, height = 544, aside, print = {} }) {
  const F = 2 * Math.round(0.76 * height), B = 2 * Math.round(0.58 * height), S = Math.round(1.32 * height), W = F + B + 2 * S, soft = 34, at = path.join(REPO, "art/wardrobe_prints", folder), dir = fs.mkdtempSync(path.join(os.tmpdir(), "snow360-print-")), file = path.join(dir, "print.png"), rest = long / 2 - wide;
  const motif_ = (name, w) => sharp(path.join(at, `${name}.webp`)).resize(w, height, { fit: "fill", kernel: "lanczos3" }).png().toBuffer(), motif = async (name, w) => { const h = height, all = await sharp(path.join(at, `print-${name}.webp`)).resize(w, h, { fit: "fill", kernel: "lanczos3" }).ensureAlpha().raw().toBuffer(); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) all[4 * (y * w + x) + 3] = Math.round(255 * smooth(0, soft, Math.min(x, w - 1 - x))); return sharp(all, { raw: { width: w, height: h, channels: 4 } }).png().toBuffer(); };
  // The drawings at the sides are as large as they can be: each side shows one half of the collage.
  const side_ = async (low) => { if (aside) return motif_(aside[low ? 1 : 0], S + 2 * soft); const cut = Math.min(1024, Math.round((1536 * tall) / (rest + 2 * soft * (wide / F)))), w = S + 2 * soft; return sharp(path.join(at, "print-sides.webp")).extract({ left: 0, top: low ? 1024 - cut : 0, width: 1536, height: cut }).resize(w, height, { fit: "fill", kernel: "lanczos3" }).png().toBuffer(); };
  // from left to right: half of the back, the side of the right paw, the front, the side of the left paw, the other half of the back
  const back = await motif("back", B), half = (l) => sharp(back).extract({ left: l ? 0 : B / 2, top: 0, width: B / 2, height }).png().toBuffer();
  await sharp({ create: { width: W, height, channels: 3, background: "#5a2fd0" } }).composite([{ input: await side_(false), left: B / 2 - soft, top: 0 }, { input: await side_(true), left: B / 2 + S + F - soft, top: 0 }, { input: await motif("front", F), left: B / 2 + S, top: 0 }, { input: await half(false), left: 0, top: 0 }, { input: await half(true), left: W - B / 2, top: 0 }]).png().toFile(file);
  const art = await gelPrint(path.relative(path.join(REPO, "art/wardrobe_prints"), file), { tile: 1, size: W, bright: 1.12, rich: 1.12, threads: 0.0009, quality: 74, bumpy: 1280, bumpQuality: 60, dark: 0.3, ...print }); fs.rmSync(dir, { recursive: true, force: true });
  const across = (far) => { const f = Math.abs(far), x = f < wide / 2 ? (f / wide) * F : f < wide / 2 + rest ? F / 2 + ((f - wide / 2) / rest) * S : F / 2 + S + ((f - wide / 2 - rest) / wide) * B; return 0.5 - (Math.sign(far) * x) / W; }; // seen from outside, the right paw is on the left
  return { ...art, place: (far, y) => [across(far), clamp((top - y) / tall, 0.002, 0.998)], strip: (k, x) => [(B / 2 + S * (0.06 + 0.88 * k)) / W, 0.5 + x / tall] };
}
/**
 * A landscape all round a piece of clothing: one whole picture in front and one behind (files in art/wardrobe_prints). Beyond their edges each goes on in its own mirror image,
 * back and forth between the edge and the motif (free: how many pixels are free beside the motifs, [left, right]), until both meet at the sides.
 *   long: all the way round, tall, top: how high it is and where it begins, wide: how wide one picture lies (units); gap: how far the motifs behind move apart, to make room for a tail; size: [front, back, one side, height] in pixels; print: more for gelPrint
 */
export async function landscape({ front, back, long, tall, top, wide, free = { front: [300, 330], back: [300, 330] }, gap = 0, size: [F, B, S, H] = [1024, 768, 576, 576], print = {}, fill }) {
  const at = (name) => path.join(REPO, "art/wardrobe_prints", name), rest = long / 2 - wide - gap, W = F + B + 2 * S, dir = fs.mkdtempSync(path.join(os.tmpdir(), "snow360-print-")), file = path.join(dir, "print.png"), all = Buffer.alloc(3 * W * H);
  const read = async (name, w) => ({ w, d: await sharp(at(name)).removeAlpha().resize(w, H, { fit: "fill", kernel: "lanczos3" }).raw().toBuffer(), k: w / (await sharp(at(name)).metadata()).width }), [f, b, fs_, bs_] = await Promise.all([read(front, F), read(back, B), read(front, Math.round((S * wide) / rest)), read(back, Math.round((S * wide) / rest))]);
  const pick = (img, x, y, c) => { const q = clamp(x, 0, img.w - 1.001), i = Math.floor(q); return lerp(img.d[3 * (y * img.w + i) + c], img.d[3 * (y * img.w + i + 1) + c], q - i); }, bounce = (d, span) => { const x = d % (2 * span); return x < span ? x : 2 * span - x; };
  const right = (img, d, [, r]) => img.w - 1 - bounce(d, r * img.k), left = (img, d, [l]) => bounce(d, l * img.k); // d pixels beyond the right or left edge
  // fill: { file, wide } a pattern of its own (one tile is `wide` units) takes over at the sides, instead of the mirrored edges of both pictures.
  const more = fill && (await (async () => { const w = Math.round((S * fill.wide) / rest), h = Math.round((H * fill.wide) / tall); return { w, h, d: await sharp(at(fill.file)).removeAlpha().resize(w, h, { fit: "fill", kernel: "lanczos3" }).raw().toBuffer() }; })()), sided = (v, x, y, c, d) => (more ? lerp(v, more.d[3 * ((y % more.h) * more.w + (Math.round(x) % more.w)) + c], smooth(0, 0.14, Math.min(d, S - d) / S)) : v);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) for (let c = 0; c < 3; c++) {
    let v; const a = x - B / 2, e = a - S - F; // seen from outside: half of the back, the side of the right paw, the front, the side of the left paw, the other half of the back
    if (a < 0) v = pick(b, x + B / 2, y, c); else if (a < S) v = lerp(pick(bs_, right(bs_, a, free.back), y, c), pick(fs_, left(fs_, S - a, free.front), y, c), smooth(0.4, 0.6, a / S)), v = sided(v, x, y, c, a); else if (a < S + F) v = pick(f, a - S, y, c); else if (e < S) v = lerp(pick(fs_, right(fs_, e, free.front), y, c), pick(bs_, left(bs_, S - e, free.back), y, c), smooth(0.4, 0.6, e / S)), v = sided(v, x, y, c, e); else v = pick(b, e - S, y, c);
    all[3 * (y * W + x) + c] = Math.round(v);
  }
  await sharp(all, { raw: { width: W, height: H, channels: 3 } }).png().toFile(file);
  const art = await gelPrint(path.relative(path.join(REPO, "art/wardrobe_prints"), file), { tile: long, size: W, threads: 0.0007, quality: 74, bumpy: Math.min(1536, W), bumpQuality: 62, dark: 0.3, ...print }); fs.rmSync(dir, { recursive: true, force: true });
  const behind = (e) => (e < 2 * gap ? e / 2 : e - gap) / wide, across = (d) => { const q = Math.abs(d), x = q < wide / 2 ? (q / wide) * F : q < wide / 2 + rest ? F / 2 + ((q - wide / 2) / rest) * S : F / 2 + S + B / 2 - behind(long / 2 - q) * B; return 0.5 - (Math.sign(d) * x) / W; };
  return { ...art, place: (d, y) => [across(d), clamp((top - y) / tall, 0.002, 0.998)], strip: (k, x, middle = 0.3) => [(B / 2 + S * (0.04 + 0.92 * k)) / W, middle + x / tall] };
}
/**
 * Units on a surface S(a, b) -> { p, n }: on(x, y, off) is the place x to the right and y up from (a0, b0), seen from outside, measured along the cloth. up: which way is up there.
 */
export function onCloth(S, a0, b0, { up = V(0, 1, 0), turn = 0, reach = 0.25, e = 0.002 } = {}) {
  const at = (a, b) => S(a, b), o = at(a0, b0), da = at(a0 + e, b0).p.sub(at(a0 - e, b0).p), db = at(a0, b0 + e).p.sub(at(a0, b0 - e).p), right = up.clone().addScaledVector(o.n, -up.dot(o.n)).normalize().cross(o.n), sa = Math.sign(da.dot(right)) || 1, sb = Math.sign(db.dot(up)) || 1;
  const N = 20, walk = (f) => { const out = [[], []]; for (const [k, dir] of [[0, 1], [1, -1]]) { let v = 0, p = f(0); out[k].push(0); for (let i = 0; i < N; i++) { const step = reach / N, q = f(v + dir * e), r = q.distanceTo(p) / e || 1; v += (dir * step) / r; p = f(v); out[k].push(v); } } return (x) => { const l = out[x >= 0 ? 0 : 1], i = clamp(Math.abs(x) / reach, 0, 1) * (N - 1e-6), j = Math.floor(i); return lerp(l[j], l[j + 1], i - j); }; };
  const down = walk((v) => at(a0, b0 + sb * v).p), across = Array.from({ length: 13 }, (_, i) => { const y = lerp(-reach, reach, i / 12), b = b0 + sb * down(y); return walk((v) => at(a0 + sa * v, b).p); }), c = Math.cos(turn), s = Math.sin(turn);
  return (x0, y0, off = 0) => { const x = c * x0 - s * y0, y = s * x0 + c * y0, b = b0 + sb * down(y), i = clamp((y + reach) / (2 * reach)) * (12 - 1e-6), j = Math.floor(i), a = a0 + sa * lerp(across[j](x), across[j + 1](x), i - j), q = at(a, b); return { p: q.p.clone().addScaledVector(q.n, off), n: q.n }; };
}
/**
 * The middle line of a strap that lies on top of all folds under it. at(k, x): the place k along and x across (units) -> { p, n }.
 * far: how far above the strap folds still count, in half widths; sink 1: both ends go into the cloth, as if sewn into a seam.
 */
export function overFolds(at, w, { n = 64, lift = 0.005, closed = false, soft = 3, far = 1, sink = 0 } = {}) {
  const list = Array.from({ length: n }, (_, i) => { const k = i / (closed ? n : n - 1), q = at(k, 0); return { ...q, need: Math.max(0, ...[-far, -1, -0.5, 0.5, 1].map((x) => at(k, x * w).p.sub(q.p).dot(q.n))) }; }), pick = (i) => list[closed ? (i + n) % n : clamp(i, 0, n - 1)];
  let need = list.map((_, i) => Math.max(...[-2, -1, 0, 1, 2].map((d) => pick(i + d).need))); for (let k = 0; k < soft; k++) need = need.map((x, i) => { const g = (d) => need[closed ? (i + d + n) % n : clamp(i + d, 0, n - 1)]; return Math.max(x * 0.6, (g(-1) + x + g(1)) / 3); });
  return list.map((q, i) => { const deep = sink * smooth(0.055, 0, Math.min(i, n - 1 - i) / (n - 1)); return { p: q.p.clone().addScaledVector(q.n, lerp(need[i] + lift, -0.024, deep)), n: q.n }; });
}

/**
 * A tank top after the user's models: a deep round neck, broad straps, and round armholes with one closed binding. Lazy about its print, so that the print can be made to measure:
 *   place(far, y)  where on the print a place is: `far` units round the shirt from the middle of the front        strip(k, x)  the same for a strap, k along it, x across
 *   low, tuck  where the band at the hem sits, and the heights between which the cloth goes in behind it          edge  the upper edge: [degrees from the front, height], ...
 *   thick  how much further it stands off the friend (a hard shell); low may also be a function of the direction
 * Returns { off, on, rim, far, long, printed: [[shape, (u, v) => place on the print], ...], trim: [bindings], lines: [the lines of the bindings: both armholes, then the neck] }.
 */
export function tankTop({ low: LOW, thick = 0, tuck = [0.66, 0.644], edge: EDGE = [[0, 0.866], [16, 0.87], [26, 0.882], [34, 0.9], [47, 0.902], [52, 0.878], [58, 0.8], [68, 0.752], [80, 0.738], [96, 0.738], [106, 0.756], [116, 0.81], [124, 0.882], [134, 0.905], [147, 0.89], [160, 0.873], [180, 0.867]], place, strip }) {
  const lowest = typeof LOW === "function" ? LOW : () => LOW, lines = [], printed = [], trim = [], off = (y) => 0.0165 + thick + 0.012 * Math.sin(Math.PI * clamp((y - 0.68) / 0.24)) ** 0.8, on = (y, t, o = 0) => torso(y, t, off(y) + o), under = (y) => smooth(...tuck, y); // under: behind the band
  // Upper edge: a deep round neck in front, cut out under the arms, a little higher behind.
  const rim = ring((t) => { const d = side(t), at = EDGE; let i = 1; while (at[i][0] < d) i++; return lerp(at[i - 1][1], at[i][1], smooth(at[i - 1][0], at[i][0], d)); }, { n: 180, soft: 2 });
  // The huge print: how far round the shirt a direction is, measured where it is widest.
  const N = 180, line = Array.from({ length: N + 1 }, (_, k) => torso(0.77, (k / N) * Math.PI, off(0.77)).p), sums = [0]; for (let k = 1; k <= N; k++) sums.push(sums[k - 1] + line[k].distanceTo(line[k - 1]));
  const far = (t) => { const x = (Math.min(Math.PI, Math.abs(t)) / Math.PI) * N, k = Math.min(N - 1, Math.floor(x)); return Math.sign(t) * lerp(sums[k], sums[k + 1], x - k); };
  const wrinkle = (y, t) => 0.0035 * smooth(0.76, 0.7, y) * Math.sin(15 * t + 1.3 * Math.sin(4 * t)) + 0.003 * Math.sin(40 * y + 3 * Math.sin(2 * t)) * smooth(50, 80, side(t));
  { const s = panel((u, v) => { const t = lerp(-Math.PI, Math.PI, u), y = lerp(rim(t), lowest(t) + 0.02, v); return y < 0.69 ? torso(0.69, t, lerp(off(0.69) + wrinkle(y, t), 0.0105, under(y))).p.setY(y).lerp(on(y, t, lerp(wrinkle(y, t), -0.006, under(y))).p, smooth(0.66, 0.69, y)) : on(y, t, wrinkle(y, t)).p; }, 140, 22); s.tint = (p, u, v) => { const t = lerp(-Math.PI, Math.PI, u), y = lerp(rim(t), lowest(t), v); return grey(lerp(0.88, 1, smooth(-0.003, 0.002, wrinkle(y, t)))); }; printed.push([s, (u, v) => { const t = lerp(-Math.PI, Math.PI, u); return place(far(t), lerp(rim(t), lowest(t) + 0.02, v)); }]); }
  // Broad straps over the shoulders; both edges are bound.
  const joints = [];
  for (const m of [1, -1]) {
    const path = [[26, 0.806], [35, 0.856], [43, 0.899], [53, 0.937], [67, 0.957], [82, 0.966], [98, 0.96], [113, 0.941], [126, 0.908], [137, 0.862], [148, 0.808]].map(([d, y]) => torso(y, deg(m * d), off(y)).p), line = new THREE.CatmullRomCurve3(path, false, "centripetal"), mid = line.getPointAt(0.5), sign = Math.sign(line.getTangentAt(0.5).cross(nearTorso(mid, 0).n).z * m) || 1;
    // The strap comes up slanted, so that its edges flow into the neck and the armhole; what lies below the upper edge hides behind the cloth.
    const strap = (t, w, o = 0) => { const p = line.getPointAt(t), T = line.getTangentAt(t), n = nearTorso(p, 0).n, k = 2 * Math.abs(t - 0.5), W = 0.043 + 0.01 * k ** 2, q = p.addScaledVector(T.cross(n).normalize(), sign * w * W), h = nearTorso(q, 0), below = rim(Math.atan2(h.p.z, h.p.x - C)) - h.p.y; return { p: h.p.addScaledVector(h.n, off(p.y) + o - 0.013 * smooth(0, 0.014, below)), n: h.n, below }; };
    const meet = (w, end) => { let a = 0.5, b = end; for (let i = 0; i < 24; i++) { const c = (a + b) / 2; if (strap(c, w).below > 0) b = c; else a = c; } const q = strap(a, w).p; return { t: a, d: side(Math.atan2(q.z, q.x - C)) }; }, ends = [1, -1].map((w) => [meet(w, 0), meet(w, 1)]), [neck, arm] = ends[0][0].d < ends[1][0].d ? ends : ends.slice().reverse();
    printed.push([panel((u, v) => strap(v, 2 * u - 1, 0.0035).p, 10, 56), (u, v) => strip(v, 0.094 * (u - 0.5) * m)]);
    // The armhole is an oval: above it follows the strap, below it runs under the arm. One binding goes all the way round.
    const sg = arm === ends[0] ? 1 : -1, over = Array.from({ length: 41 }, (_, i) => { const q = strap(lerp(arm[0].t, arm[1].t, i / 40), sg).p; return [side(Math.atan2(q.z, q.x - C)), q.y, q]; }), along = (d) => { let i = 1; while (i < 40 && over[i][0] < d) i++; return [over[i - 1], over[i], clamp((d - over[i - 1][0]) / (over[i][0] - over[i - 1][0] || 1))]; }, roof = (d) => { const [a, b, k] = along(d); return lerp(a[1], b[1], k); };
    const MID = 86, HALF = 29, YC = 0.835, DEEP = 0.083, hole = (a, more = 0) => { const c = Math.cos(a), n = Math.sin(a), x = Math.sign(c) * Math.abs(c) ** 0.86, h = Math.abs(n) ** 0.86, d = MID - x * HALF, y = n > 0 ? lerp(YC, roof(d) - 0.001, h) : YC - DEEP * h, away = V((d - MID) * 0.0087, y - YC, 0).normalize(); return [deg(m * (d + (away.x * more) / 0.0087)), y + away.y * more]; };
    const strapped = (a) => Math.sin(a) > 0 ? smooth(0.8, 0.5, Math.abs(Math.cos(a))) : 0, wide = (a) => lerp(0.082, 0.014, strapped(a)), edge = (a, more, o) => { const [t, y] = hole(a, more); return on(y, t, o).p; }, turn = (i, n) => (i / n) * TAU, raw = Array.from({ length: 96 }, (_, i) => edge(turn(i, 96), 0, 0)); let soft = raw; for (let k = 0; k < 14; k++) soft = soft.map((p, i) => p.clone().multiplyScalar(2).add(soft[(i + 1) % 96]).add(soft[(i + 95) % 96]).multiplyScalar(0.25)); // below, the last bumps of the body are taken out of the seam
    const eased = (u, k) => { const x = (((u % 1) + 1) % 1) * 96, i = Math.floor(x) % 96, j = (i + 1) % 96; return soft[i].clone().sub(raw[i]).lerp(soft[j].clone().sub(raw[j]), x - Math.floor(x)).multiplyScalar(k * smooth(0.3, -0.3, Math.sin(turn(u, 1)))); }, held = (u, k) => { const a = turn(u, 1), w = k * strapped(a); if (!(w > 0)) return V(0, 0, 0); const [p, q, x] = along(MID - Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.86 * HALF); return p[2].clone().lerp(q[2], x).sub(edge(a, 0, 0)).multiplyScalar(w); }; // above, it lies on the edge of the strap
    printed.push([panel((u, v) => edge(turn(u, 1), wide(turn(u, 1)) * v, lerp(-0.001, -0.0045, Math.max(smooth(0, 0.25, v), strapped(turn(u, 1))))).add(eased(u, smooth(0.5, 0, v))).add(held(u, 1)), 96, 8, { facing: () => V(C, 0.8, 0) }), (u, v) => { const [t, y] = hole(turn(u, 1), wide(turn(u, 1)) * v); return place(far(t), y > 0.9 ? 1.8 - y : y); }]);
    let seam = Array.from({ length: 72 }, (_, i) => edge(turn(i, 72), 0, 0.0015).add(eased(i / 72, 1)).add(held(i / 72, 1))); for (let k = 0; k < 7; k++) seam = seam.map((p, i) => p.clone().multiplyScalar(2).add(seam[(i + 1) % 72]).add(seam[(i + 71) % 72]).multiplyScalar(0.25)); lines.push(seam); trim.push(cord(seam, 0.0074, { closed: true, seg: 130 })); joints.push({ neck, line: Array.from({ length: 40 }, (_, i) => strap(lerp(neck[0].t, neck[1].t, i / 39), -sg, 0.0025).p) });
  }
  // Where strap, shirt and armhole meet, a small patch behind them closes the last gap.
  for (const m of [1, -1]) for (const [d0, d1, y0, y1] of [[46.5, 52.5, 0.878, 0.902], [120, 126, 0.862, 0.892]]) { const t = (u) => deg(m * lerp(d0, d1, u)), y = (v) => lerp(y1, y0, v); printed.push([panel((u, v) => on(y(v), t(u), -0.0085).p, 5, 5, { facing: () => V(C, 0.8, 0) }), (u, v) => place(far(t(u)), y(v))]); }
  // The neck is bound in one piece too: the front, over one shoulder, the back, over the other; its corners are softened.
  { const [r_, l_] = joints, run = (a, b, n) => Array.from({ length: n }, (_, i) => { const t = deg(lerp(a, b, (i + 0.5) / n)); return on(rim(t), t, 0.001).p; }); let loop = [...run(-l_.neck[0].d, r_.neck[0].d, 34), ...r_.line, ...run(r_.neck[1].d, 360 - l_.neck[1].d, 34), ...l_.line.slice().reverse()]; const n = loop.length; for (let k = 0; k < 5; k++) loop = loop.map((p, i) => p.clone().multiplyScalar(2).add(loop[(i + 1) % n]).add(loop[(i + n - 1) % n]).multiplyScalar(0.25)); lines.push(loop); trim.push(cord(loop, 0.0066, { closed: true, seg: 220 })); }
  return { off, on, rim, far, long: 2 * sums[N], printed, trim, lines };
}

// ---- silver
/** A shape turned round its own z: profile [[radius, height], ...] from the foot to the tip. */
export function lathe(profile, sides = 14) {
  const pos = [], nor = [], index = []; const N = profile.map((_, i) => { const a = profile[Math.max(0, i - 1)], b = profile[Math.min(profile.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; return [dy / l, -dx / l]; });
  profile.forEach(([r, z], i) => { for (let j = 0; j <= sides; j++) { const w = (j / sides) * TAU; pos.push(r * Math.cos(w), r * Math.sin(w), z); nor.push(N[i][0] * Math.cos(w), N[i][0] * Math.sin(w), N[i][1]); } });
  for (let i = 0; i < profile.length - 1; i++) for (let j = 0; j < sides; j++) { const a = i * (sides + 1) + j, b = a + sides + 1; index.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(index); const uv = new Float32Array((pos.length / 3) * 2).fill(0.5); return { g, uv, pat: uv.slice() };
}
/** A cone spike with a little collar at its foot. lean: where its tip bends to. */
export const spike = ({ p, n }, r, h, { sides = 14, lean } = {}) => moved(lathe([[r * 1.28, -0.003], [r * 1.28, 0.002], [r * 1.16, 0.005], [r, 0.006], [r * 0.9, h * 0.14], [r * 0.55, h * 0.5], [r * 0.24, h * 0.82], [r * 0.1, h * 0.96], [0.0002, h]], sides), standing(p, lean ? n.clone().add(lean).normalize() : n, Math.abs(n.y) > 0.98 ? { up: [1, 0, 0.1] } : {}));
/** A round stud. */
export const stud = ({ p, n }, r) => moved(lathe([[r, -0.003], [r, r * 0.18], [r * 0.85, r * 0.5], [r * 0.5, r * 0.74], [0.0002, r * 0.82]], 12), standing(p, n, Math.abs(n.y) > 0.98 ? { up: [1, 0, 0.1] } : {}));
export const eyelet = ({ p, n }, r) => moved(tube(Array.from({ length: 14 }, (_, i) => [r * Math.cos((i / 14) * TAU), r * Math.sin((i / 14) * TAU), 0.001]), { closed: true, a: r * 0.36, seg: 18, round: 7 }), standing(p, n));
/** A buckle, wide x tall, with its pin; at: a frame that looks out of the cloth, the strap runs along its x. */
export const buckle = (w, h, at, r = 0.0055) => { const box = rounded([[-w, -h], [w, -h], [w, h], [-w, h]], 0.16); return [tube(Array.from({ length: 32 }, (_, i) => { const [x, y] = box(i / 32); return [x, y, 0]; }), { closed: true, a: r, b: r * 1.15, mid: [0, 0, 0], seg: 44, round: 8, flat: 2.6 }), tube([[-w, 0, 0.002], [0, 0, r * 1.3], [w * 1.08, 0, r * 1.1]], { a: r * 0.62, seg: 8, round: 7 })].map((s) => moved(s, at)); };

// ---- arms, as wide as the friends' own
export const SLEEVE = Object.fromEntries([1, -1].map((m) => {
  const { a, d } = ARMS[m], f = V(1, 0, 0).addScaledVector(d, -d.x).normalize(), o = f.clone().cross(d).normalize(); if (o.z * m < 0) o.negate();
  const out = (t) => f.clone().multiplyScalar(Math.cos(t)).addScaledVector(o, Math.sin(t)), table = Array.from({ length: 17 }, (_, i) => { const { c, line } = ARMS[m].ring(-0.05 + i * 0.025, 0, 48), l = line.map((p) => { const q = p.clone().sub(c); return [Math.atan2(q.dot(o), q.dot(f)), q.length()]; }).sort((x, y) => x[0] - y[0]); return ring((q) => { const w = round(q); let i = l.findIndex(([x]) => x >= w); if (i < 0) i = 0; const [x1, r1] = l[i], [x0, r0] = l[(i + 47) % 48], k = clamp((w - x0) / ((x1 - x0) || 1)); return Math.min(0.185, lerp(r0, r1, k)); }, { n: 48, soft: 3 }); });
  const arm = (t, q) => { const x = clamp((t + 0.05) / 0.025, 0, 15.999), i = Math.floor(x); return lerp(table[i](q), table[i + 1](q), x - i); }, under = (q) => smooth(0.1, -0.75, out(q).z * m), slim = (t, q) => Math.min(arm(t, q), lerp(0.185, lerp(0.185, 0.118, smooth(0.05, -0.75, out(q).z * m)), smooth(0.05, 0.13, t)));
  // t: along the arm, q: round it, from the front (0) over the outer side (a quarter turn), r: how far off the fur
  return [m, { a, d, out, arm, under, put: (t, q, r) => a.clone().addScaledVector(d, t).addScaledVector(out(q), slim(t, q) + r), skin: (t, q, r) => a.clone().addScaledVector(d, t).addScaledVector(out(q), arm(t, q) + r), mid: (p) => a.clone().addScaledVector(d, p.clone().sub(a).dot(d)), up: d.clone().negate() }];
}));
/** Foil lies evenly on a piece: at(u, v) gives how far across and down (units) each of its points is. */
export const evenly = (s, at) => { for (let i = 0; i < s.uv.length; i += 2) s.uv.set(at(s.pat[i], s.pat[i + 1]), i); return s; };
/** A surface from a function of place only: its direction comes from its neighbours. */
export const surf = (f, middle, e = 0.004) => { const n = looks(f, middle, e); return (a, b, off = 0) => { const k = n(a, b); return { p: f(a, b).addScaledVector(k, off), n: k }; }; };
/** A padded piece on a surface: shape(x) gives its lower and upper edge there (units), w its width; it stands `thick` off the cloth with round edges. */
export function pad(on, w, low, high, thick, { nu = 18, nv = 14, edge = 0.012, base = 0.001 } = {}) {
  const L = typeof low === "function" ? low : () => low, H = typeof high === "function" ? high : () => high, knots = (n) => Array.from({ length: n + 1 }, (_, i) => { const x = i / n; return x < 0.25 ? 0.12 * (x / 0.25) ** 1.7 : x > 0.75 ? 1 - 0.12 * ((1 - x) / 0.25) ** 1.7 : lerp(0.12, 0.88, (x - 0.25) / 0.5); }), U = knots(nu), W = knots(nv), pick = (l, x) => { const q = x * (l.length - 1), i = Math.min(l.length - 2, Math.floor(q)); return lerp(l[i], l[i + 1], q - i); };
  const mid = on(0, (L(0) + H(0)) / 2, -0.2).p; return panel((u, v) => { const a = pick(U, u), b = pick(W, v), x = (a - 0.5) * w, y = lerp(H(x / (w / 2)), L(x / (w / 2)), b), e = Math.min(a * w, (1 - a) * w, b * (H(x / (w / 2)) - L(x / (w / 2))), (1 - b) * (H(x / (w / 2)) - L(x / (w / 2)))), k = clamp(e / edge); return on(x, y, base + thick * Math.sqrt(1 - (1 - k) ** 2)).p; }, nu, nv, { facing: () => mid });
}

/** For things that swing: marks = [[shape, hold], ...], hold(p) -> [[chain, share], ...] for the points of that shape. */
export const swinging = (marks) => { const all = new Map(), key = (p) => p.toArray().map((x) => Math.round(x * 500)).join(); return (p) => { if (!all.size) for (const [{ g }, hold] of marks) { const P = g.attributes.position; for (let i = 0; i < P.count; i++) { const q = V(0, 0, 0).fromBufferAttribute(P, i); all.set(key(q), [q, hold]); } } const own = all.get(key(p)); if (own) return own[1](p); let best = null, far = 9; for (const [q, hold] of all.values()) { const d = q.distanceToSquared(p); if (d < far) { far = d; best = hold; } } return best(p); }; };
