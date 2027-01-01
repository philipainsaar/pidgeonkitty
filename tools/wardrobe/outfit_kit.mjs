// What the scripts of whole outfits share (golden_maiden.mjs, durian_candy.mjs): pictures, lines around the body, small parts,
// hair laid round the head, parts that swing, and writing the files.
// Sizes are in the units of soft_shapes.mjs: front = +x, up = +y, the right paw = +z, 1.36 units for a metre.
import "../character/control_rig/quiet.mjs";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import sharp from "sharp"; // comes with Next.js
import { MeshBVH } from "three-mesh-bvh";
import { fromRepo, openGlb } from "../character/control_rig/glb.mjs";
import { prepareItem } from "../character/control_rig/prepare.mjs";
import { REPO, SCALE, THREE, V, around, bodyOf, cushion, fromRest, heartOutline, moved, puffs, sheet, smooth, starOutline, tube, writeShapes } from "./soft_shapes.mjs";

const { MeshoptSimplifier } = await fromRepo("node_modules/meshoptimizer/meshopt_simplifier.js"); await MeshoptSimplifier.ready;

export const TAU = Math.PI * 2, DEG = 180 / Math.PI;
export const body = bodyOf("cat"), C = 0.2; // C: the middle of the body, front to back
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t;
export const way = (t) => V(Math.cos(t), 0, Math.sin(t));
export const paint = (s, colour, more = {}) => Object.assign(s, { paint: typeof colour === "function" ? colour : () => colour, ...more });

// ---- pictures
export const LINEAR = Float32Array.from({ length: 256 }, (_, i) => { const c = i / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
export async function picture(file, wide) {
  const { data, info } = await sharp(file).ensureAlpha().resize(wide ? { width: Math.round(wide) } : {}).raw().toBuffer({ resolveWithObject: true });
  return { data, w: info.width, h: info.height };
}
/** The colour at x, y (pixels) with how solid it is: [red, green, blue, solid]. */
export function look(img, x, y) {
  x = clamp(x - 0.5, 0, img.w - 1.001); y = clamp(y - 0.5, 0, img.h - 1.001);
  const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, out = [0, 0, 0, 0];
  for (const [a, b, k] of [[i, j, (1 - f) * (1 - g)], [i + 1, j, f * (1 - g)], [i, j + 1, (1 - f) * g], [i + 1, j + 1, f * g]]) { const o = 4 * (Math.min(img.h - 1, b) * img.w + Math.min(img.w - 1, a)), s = (img.data[o + 3] / 255) * k; for (let q = 0; q < 3; q++) out[q] += LINEAR[img.data[o + q]] * s; out[3] += s; }
  if (out[3]) for (let q = 0; q < 3; q++) out[q] /= out[3];
  return out;
}

// ---- real fabric: a seamless close-up, repeated over the cloth. Sharp up close and small as a file.
const encode = (x) => { const c = clamp(x); return Math.round(255 * (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055)); };
/** Colours and heights (size x size, f(x, y) -> { rgb, high }) as the two pictures of a material. wide, tall: how large the picture is on the cloth. */
async function pictures(size, wide, tall, f, { quality = 84, wrap = true, bumpy = size, bumpQuality = quality - 6, full } = {}) {
  const colour = Buffer.alloc(3 * size * size), bumps = Buffer.alloc(3 * size * size), high = new Float32Array(size * size), at = (x, y) => high[(wrap ? (y + size) % size : clamp(y, 0, size - 1)) * size + (wrap ? (x + size) % size : clamp(x, 0, size - 1))];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const o = y * size + x, c = f(x, y); for (let k = 0; k < 3; k++) colour[3 * o + k] = encode(c.rgb[k]); high[o] = c.high; }
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const a = -((at(x + 1, y) - at(x - 1, y)) / 2) * (size / wide), b = ((at(x, y + 1) - at(x, y - 1)) / 2) * (size / tall), l = Math.hypot(a, b, 1), o = 3 * (y * size + x); bumps[o] = Math.round(127.5 * (a / l + 1)); bumps[o + 1] = Math.round(127.5 * (b / l + 1)); bumps[o + 2] = Math.round(127.5 * (1 / l + 1)); }
  const webp = (data, q, to = size) => { const image = sharp(data, { raw: { width: size, height: size, channels: 3 } }); return (to < size ? image.resize(to, to) : image).webp({ effort: 6, quality: q, smartSubsample: true }).toBuffer(); };
  const art = { map: await webp(colour, quality), normal: await webp(bumps, bumpQuality, bumpy), unit: wide, size };
  if (full) { const { open, rough } = hollows(high, size, size, size / wide, full), orm = Buffer.alloc(3 * size * size); for (let i = 0; i < size * size; i++) orm[3 * i] = Math.round(255 * open[i]), orm[3 * i + 1] = Math.round(255 * rough[i]); art.orm = await webp(orm, full.quality ?? 62, Math.min(size, full.size ?? 512)); }
  return art;
}
/** A soft copy of a repeating picture (a: w x h numbers), r: how many pixels to every side. round: it also repeats from top to bottom. */
export function softened(a, w, h, r, round = true) {
  r = Math.max(0, Math.round(r)); if (!r) return a;
  for (let pass = 0; pass < 2; pass++) for (const across of [true, false]) {
    const b = new Float32Array(w * h), n = across ? w : h, lines = across ? h : w, step = across ? 1 : w, next = across ? w : 1, turn = across || round, at = (o, i) => a[o + step * (turn ? ((i % n) + n) % n : clamp(i, 0, n - 1))];
    for (let l = 0; l < lines; l++) { const o = l * next; let sum = 0; for (let d = -r; d <= r; d++) sum += at(o, d); for (let i = 0; i < n; i++) { b[o + step * i] = sum / (2 * r + 1); sum += at(o, i + r + 1) - at(o, i - r); } }
    a = b;
  }
  return a;
}
/**
 * What the heights of a cloth do to light: open (1 on top, darker down in the hollows) and rough (threads on top shine more than what lies deep; 0.75 is the middle).
 * dense: pixels per unit. dark: how dark the hollows get. gloss: how much the shine differs.
 */
export function hollows(high, w, h, dense, { dark = 1, gloss = 0.5, round = true } = {}) {
  const n = w * h, open = new Float32Array(n).fill(0), rough = new Float32Array(n);
  for (const r of [2, 5, 12, 26]) { const s = softened(high, w, h, (r * w) / 1024, round), reach = (1.6 * r * w) / 1024 / dense; for (let i = 0; i < n; i++) open[i] += Math.max(0, s[i] - high[i]) / reach; }
  const slow = softened(high, w, h, (30 * w) / 1024, round); let mean = 0; for (let i = 0; i < n; i++) mean += Math.abs(high[i] - slow[i]) / n;
  for (let i = 0; i < n; i++) { open[i] = Math.exp(-1.5 * dark * open[i]); rough[i] = clamp(0.75 - 0.12 * gloss * clamp((high[i] - slow[i]) / (mean || 1), -2, 2), 0.3, 1); }
  return { open, rough };
}
/**
 * The larger heights in the photo of a cloth (the single threads come from `high` in fabric()): stitches and whole motifs, each as high as it is wide. Pastel colours do not count, only light and shade.
 * puffy: how far everything that has another colour than the ground is lifted (embroidery on plain cloth). Returns heights in units.
 */
function raised(rgb, size, wide, { puffy = 0 } = {}) {
  const n = size * size, k = size / 1024, one = 1024 / size / (1024 / wide) , V0 = new Float32Array(n), out = new Float32Array(n); for (let i = 0; i < n; i++) V0[i] = Math.max(rgb[3 * i], rgb[3 * i + 1], rgb[3 * i + 2]) ** 0.6;
  const steps = [3, 7, 15, 30].map((r) => softened(V0, size, size, r * k)); [4, 8, 12].forEach((w, s) => { for (let i = 0; i < n; i++) out[i] += w * k * (steps[s][i] - steps[s + 1][i]); });
  if (puffy) {
    // the ground is the colour that covers most
    const bins = new Map(), key = (i) => [0, 1, 2].map((c) => Math.round(12 * rgb[3 * i + c] ** 0.45)).join(); for (let i = 0; i < n; i += 7) bins.set(key(i), (bins.get(key(i)) || 0) + 1);
    const ground = [...bins].sort((a, b) => b[1] - a[1])[0][0].split(",").map((x) => x / 12), mask = new Float32Array(n); for (let i = 0; i < n; i++) { const c = [0, 1, 2].map((q) => rgb[3 * i + q] ** 0.45), grey = (x) => { const m = Math.max(...x); return x.map((v) => v / (m || 1)); }, a = grey(c), b = grey(ground); mask[i] = smooth(0.1, 0.22, Math.hypot(...a.map((v, q) => v - b[q]))); }
    const solid = softened(mask, size, size, 1.5 * k), dome = [4, 9, 18].map((r) => softened(solid, size, size, r * k)); for (let i = 0; i < n; i++) out[i] += puffy * 16 * k * smooth(0.25, 0.8, solid[i]) * (dome[0][i] + dome[1][i] + dome[2][i]) / 3;
  }
  return out.map((v) => v * one);
}
const FABRICS = path.join(REPO, "art/wardrobe_prints");
/**
 * file: a seamless close-up in art/wardrobe_prints. colour: what its middle shade becomes. own: how much of its own colours stays (0 to 1).
 * glint: { colour, from, to }: threads and flakes brighter than `from` times the middle take on this colour, fully from `to` times on.
 * bumpy: size of the picture with the bumps, when half the detail is enough for it. deep: how strong its light and dark are. high: how far the threads stand up. wide: how large one repeat is on the cloth.
 * full: { high, puffy, dark, gloss, size }: all pictures of a real cloth: bumps of every size, shadow in the hollows and shine on the threads (components/snow360ClothRelief.js).
 */
export async function fabric(file, { size = 512, wide = 0.3, colour, own = 0.3, deep = 0.8, high = 0.004, quality, bumpy, bumpQuality, glint, full } = {}) {
  const from = path.join(FABRICS, file), { width, height } = await sharp(from).metadata(), tall = (wide * height) / width, { data } = await sharp(from).removeAlpha().resize(size, size, { fit: "fill" }).raw().toBuffer({ resolveWithObject: true });
  const n = size * size, rgb = new Float32Array(3 * n), light = new Float32Array(n), mean = [0, 0, 0]; let middle = 0;
  for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) { rgb[3 * i + k] = LINEAR[data[3 * i + k]]; mean[k] += rgb[3 * i + k] / n; } light[i] = 0.3 * rgb[3 * i] + 0.6 * rgb[3 * i + 1] + 0.1 * rgb[3 * i + 2]; middle += light[i] / n; }
  // Heights: brighter threads lie higher. A little softened, and without the slow shades of the photo.
  const blur = (a, r) => { // a running sum: each step takes one value in and one out
    for (const across of [true, false]) { const b = new Float32Array(n), get = across ? (p, q) => a[p * size + (((q % size) + size) % size)] : (p, q) => a[(((q % size) + size) % size) * size + p];
      for (let p = 0; p < size; p++) { let s = 0; for (let d = -r; d <= r; d++) s += get(p, d); for (let q = 0; q < size; q++) { b[across ? p * size + q : q * size + p] = s / (2 * r + 1); s += get(p, q + r + 1) - get(p, q - r); } } a = b; } return a; };
  const sharpest = blur(light, 1), slow = blur(blur(light, Math.round(size / 14)), Math.round(size / 14)), lift = sharpest.map((x, i) => (x - slow[i]) / middle), tone = Array.isArray(colour) ? colour : mean, heights = full && raised(rgb, size, wide, full);
  const at = (x, y) => { const i = ((Math.floor(y) % size) + size) % size * size + ((Math.floor(x) % size) + size) % size, k = (light[i] / middle) ** deep, g = glint ? smooth(glint.from, glint.to, light[i] / middle) : 0; return { rgb: [0, 1, 2].map((c) => (g ? lerp(tone[c], glint.colour[c], g) : tone[c]) * (k * (1 - own) + own * (rgb[3 * i + c] / mean[c]) ** deep)), high: high * clamp(lift[i], -1.2, 1.2) + (heights ? (full.high ?? 1) * heights[i] : 0) }; };
  return { ...(await pictures(size, wide, tall, at, { quality, bumpy, bumpQuality, full })), wide, tall, at };
}
/**
 * A printed fabric: the picture `print` (its own colours, `tile` units wide and repeating) on the cloth `file`, whose threads stay visible.
 * across: how many times the cloth repeats in one tile. bright: makes the print lighter or darker.
 */
export async function printed(print, file, { tile = 0.68, across = 5, size = 1280, deep = 1, high = 0.0016, bright = 1, quality = 78, bumpy = 640, bumpQuality } = {}) {
  const from = path.join(FABRICS, print), { width, height } = await sharp(from).metadata(), { data } = await sharp(from).removeAlpha().resize(size, size, { fit: "fill", kernel: "lanczos3" }).raw().toBuffer({ resolveWithObject: true }), tall = (tile * height) / width;
  const cloth = await sharp(path.join(FABRICS, file)).metadata(), wide = tile / across, down = Math.max(1, Math.round(tall / ((wide * cloth.height) / cloth.width))), S = 512, knit = await fabric(file, { size: S, wide, colour: [1, 1, 1], own: 0, deep, high, quality: 60, bumpy: 64 });
  return { ...(await pictures(size, tile, tall, (x, y) => { const i = 3 * (y * size + x), c = knit.at(((x * across) / size) * S, ((y * down) / size) * S); return { rgb: [0, 1, 2].map((k) => LINEAR[data[i + k]] * c.rgb[k] * bright), high: c.high }; }, { quality, bumpy, bumpQuality })), wide: tile, tall };
}
/**
 * A huge sports print with raised, glossy gel on it: the picture `file` as it is (it must meet itself left and right), `tile` units wide, on fine knit.
 * drops: [[x, y, half its width, half its height (if not round), how high (1)], ...] clear bubbles in the picture; outlines: [{ at: [x, y], line: [[x, y], ...], high }] other shapes of gel; all in the picture's own pixels.
 * tiles: { wide, high } motifs made of little glossy squares, `wide` pixels of the picture each: every square becomes a small dome of gel, `high` units tall.
 * threads: how far the knit stands up. gloss: how rough the gel is (0.1 = like glass). rich, bright: stronger colours, because the game's light makes them paler.
 */
export async function gelPrint(file, { tile = 1, size = 1536, drops = [], outlines = [], bright = 1, rich = 1, threads = 0.0012, high = 0.3, gloss = 0.16, quality = 82, bumpy = 1024, bumpQuality = 74, dark = 0.5, tiles } = {}) {
  const from = path.join(FABRICS, file), meta = await sharp(from).metadata(), W = size, H = Math.round((size * meta.height) / meta.width), n = W * H, k = W / meta.width, unit = tile / W, tall = H * unit, data = await sharp(from).removeAlpha().resize(W, H, { fit: "fill", kernel: "lanczos3" }).raw().toBuffer();
  const light = new Float32Array(n), gel = new Float32Array(n), up = new Float32Array(n), map = Buffer.alloc(3 * n), lin = new Float32Array(3 * n);
  for (let i = 0; i < n; i++) { const c = [0, 1, 2].map((q) => LINEAR[data[3 * i + q]]), l = 0.3 * c[0] + 0.6 * c[1] + 0.1 * c[2]; light[i] = l; c.forEach((v, q) => { lin[3 * i + q] = v; map[3 * i + q] = encode(bright * Math.max(0, l + rich * (v - l))); }); }
  const dome = (x0, y0, x1, y1, top, d) => { for (let y = Math.floor(y0); y <= y1; y++) for (let x = Math.floor(x0); x <= x1; x++) { if (y < 0 || y >= H) continue; const e = d(x + 0.5, y + 0.5), i = y * W + (((x % W) + W) % W); if (e >= 1.03) continue; gel[i] = Math.max(gel[i], smooth(1.03, 0.97, e)); up[i] = Math.max(up[i], top * Math.sqrt(Math.max(0, 1 - e ** 2.6))); } };
  for (const [x, y, a, b = a, h = 1] of drops) { const [X, Y, A, B] = [x, y, a, b].map((v) => v * k), small = Math.min(A, B) * unit; dome(X - A * 1.05, Y - B * 1.05, X + A * 1.05, Y + B * 1.05, h * high * Math.min(small, 0.045 + 0.18 * small), (p, q) => Math.hypot((p - X) / A, (q - Y) / B)); }
  for (const { at, line, high: h = 1 } of outlines) {
    const [X, Y] = at.map((v) => v * k), l = line.map(([x, y]) => [x * k - X, y * k - Y]), rim = Array.from({ length: 720 }, (_, j) => { const w = (j / 720) * TAU, dx = Math.cos(w), dy = Math.sin(w); let far = 1; for (let i = 0; i < l.length; i++) { const [ax, ay] = l[i], [bx, by] = l[(i + 1) % l.length], ex = bx - ax, ey = by - ay, det = dx * -ey + dy * ex; if (Math.abs(det) < 1e-9) continue; const r = (ax * -ey + ay * ex) / det, t = (dx * ay - dy * ax) / det; if (r > 0 && t >= 0 && t <= 1) far = Math.max(far, r); } return far; }), xs = l.map((p) => p[0]), ys = l.map((p) => p[1]), small = (Math.max(...xs) - Math.min(...xs)) / 2 * unit;
    dome(X + Math.min(...xs) - 4, Y + Math.min(...ys) - 4, X + Math.max(...xs) + 4, Y + Math.max(...ys) + 4, h * high * Math.min(small, 0.045 + 0.18 * small), (p, q) => { const w = ((Math.atan2(q - Y, p - X) / TAU) * 720 + 720) % 720; return Math.hypot(p - X, q - Y) / rim[Math.floor(w) % 720]; });
  }
  // Little squares: lighter than the gaps around them, so each one rises by itself; plain cloth between the motifs stays flat.
  if (tiles) { const r = tiles.wide * k, fine = softened(light, W, H, r * 0.16, false), broad = softened(light, W, H, r * 0.55, false), d = Float32Array.from({ length: n }, (_, i) => (fine[i] - broad[i]) / (0.06 + broad[i])), busy = softened(Float32Array.from(d, Math.abs), W, H, r * 0.6, false); for (let i = 0; i < n; i++) { const on = smooth(0.035, 0.075, busy[i]); gel[i] = Math.max(gel[i], on); up[i] = Math.max(up[i], tiles.high * on * clamp(0.6 + 4 * d[i])); } }
  // The knit: what is lighter or darker than its surroundings by a thread's width. The gel is smooth.
  const near = softened(light, W, H, 2.4 * k, false), knit = Float32Array.from({ length: n }, (_, i) => clamp((light[i] - near[i]) / (0.04 + near[i]), -0.12, 0.12) / 0.12 * threads * (1 - gel[i])), all = Float32Array.from(up, (v, i) => v + knit[i]);
  const g = (x, y) => all[clamp(y, 0, H - 1) * W + (((x % W) + W) % W)], bumps = Buffer.alloc(3 * n); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const a = (g(x - 1, y) - g(x + 1, y)) / 2 / unit, b = (g(x, y + 1) - g(x, y - 1)) / 2 / unit, l = Math.hypot(a, b, 1), o = 3 * (y * W + x); [a, b, 1].forEach((v, q) => { bumps[o + q] = Math.round(127.5 * (v / l + 1)); }); }
  const { open, rough } = hollows(knit, W, H, 1 / unit, { dark, gloss: 0.6, round: false }), orm = Buffer.alloc(3 * n); for (let i = 0; i < n; i++) { orm[3 * i] = Math.round(255 * open[i]); orm[3 * i + 1] = Math.round(255 * lerp(rough[i], gloss, gel[i])); }
  const webp = (d, q, to) => sharp(d, { raw: { width: W, height: H, channels: 3 } }).resize(to, Math.round((to * H) / W), { kernel: "lanczos3" }).webp({ effort: 6, quality: q, smartSubsample: true }).toBuffer();
  return { map: await webp(map, quality, W), normal: await webp(bumps, bumpQuality, bumpy), orm: await webp(orm, 66, 768), unit: tile, size: W, wide: tile, tall };
}
/**
 * Lace with real holes: the picture `file` (white threads, see-through holes, one repeat, from the woven edge down to the tips) as a material.
 * own: the threads keep the colours of the picture, times `colour`. stretch: how much wider than tall-true it lies, so that its scallops are easier to see. Put it on with edging().
 * full: { across, high, plump, dark, gloss }: thick embroidered lace with all pictures (see fabric()); across: how many pixels of the photo one repeat is wide.
 * shadow: { right, down, soft, dark, colour }: the soft shadow on the cloth behind it, in pixels of the photo.
 */
export async function lacework(file, { size = [256, 384], colour = [0.86, 0.85, 0.85], deep = 1.2, high = 0.05, stretch = 1, quality = 80, own = false, full, shadow } = {}) {
  const from = path.join(FABRICS, file), { width, height } = await sharp(from).metadata(), [W, H] = size, { data } = await sharp(from).ensureAlpha().resize(W, H, { fit: "fill" }).raw().toBuffer({ resolveWithObject: true });
  const light = Float32Array.from({ length: W * H }, (_, i) => LINEAR[data[4 * i]]), solid = (x, y) => data[4 * (clamp(y, 0, H - 1) * W + ((x + W) % W)) + 3] / 255, tall = (x, y) => solid(x, y) * (0.5 + 0.5 * light[clamp(y, 0, H - 1) * W + ((x + W) % W)]);
  let middle = 0, n = 0; light.forEach((v, i) => { if (data[4 * i + 3] > 128) { middle += v; n++; } }); middle /= n; const map = Buffer.alloc(4 * W * H), bumps = Buffer.alloc(3 * W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; for (let k = 0; k < 3; k++) map[4 * i + k] = encode(own ? colour[k] * LINEAR[data[4 * i + k]] : colour[k] * (light[i] / middle) ** deep); map[4 * i + 3] = data[4 * i + 3]; const a = ((tall(x - 1, y) - tall(x + 1, y)) / 2) * high * H, b = ((tall(x, y + 1) - tall(x, y - 1)) / 2) * high * H, l = Math.hypot(a, b, 1); [a, b, 1].forEach((v, k) => { bumps[3 * i + k] = Math.round(127.5 * (v / l + 1)); }); }
  let orm;
  if (full) { // thick lace: every thread is round, motifs are plump, hollows are dark
    const n = W * H, k = W / full.across, cover = Float32Array.from({ length: n }, (_, i) => data[4 * i + 3] / 255), inside = softened(cover, W, H, 3 * k, false), shade = Float32Array.from(light, (v, i) => cover[i] * v ** 0.6), even_ = softened(shade, W, H, 3 * k, false), full_ = Float32Array.from({ length: n }, (_, i) => (cover[i] > 0.5 ? light[i] ** 0.6 : even_[i] / Math.max(0.05, inside[i])));
    const steps = [0.7, 2, 5, 12, 26].map((r) => softened(full_, W, H, r * k, false)), domes = [3, 8, 20].map((r) => softened(cover, W, H, r * k, false)), up = new Float32Array(n);
    for (let i = 0; i < n; i++) { [6, 9, 11, 14].forEach((w, q) => { up[i] += w * k * (steps[q][i] - steps[q + 1][i]) * cover[i]; }); up[i] += (full.plump ?? 1) * k * cover[i] * (3 * domes[0][i] + 6 * domes[1][i] + 10 * domes[2][i]); }
    const h = (x, y) => up[clamp(y, 0, H - 1) * W + ((x + W) % W)], hard = full.high ?? 1;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x, a = ((h(x - 1, y) - h(x + 1, y)) / 2) * hard, b = ((h(x, y + 1) - h(x, y - 1)) / 2) * hard, l = Math.hypot(a, b, 1); [a, b, 1].forEach((v, q) => { bumps[3 * i + q] = Math.round(127.5 * (v / l + 1)); }); }
    const { open, rough } = hollows(up, W, H, 1 , { round: false, ...full }), d = Buffer.alloc(3 * n); for (let i = 0; i < n; i++) d[3 * i] = Math.round(255 * open[i]), d[3 * i + 1] = Math.round(255 * rough[i]); orm = d;
    if (shadow) { // what the lace throws on the cloth behind it, seen through its holes
      const near = softened(cover, W, H, shadow.soft * k, false), dx = Math.round(shadow.right * k), dy = Math.round(shadow.down * k), at = (x, y) => near[clamp(y - dy, 0, H - 1) * W + ((((x - dx) % W) + W) % W)];
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x, c = cover[i], s = (1 - c) * shadow.dark * at(x, y), all = c + s; if (all > 0.004) for (let q = 0; q < 3; q++) { const was = LINEAR[map[4 * i + q]]; map[4 * i + q] = encode((was * c + shadow.colour[q] * s) / all); } map[4 * i + 3] = Math.round(255 * all); }
    }
  }
  const webp = (d, channels, q, exact) => sharp(d, { raw: { width: W, height: H, channels } }).webp({ effort: 6, quality: q, alphaQuality: 90, smartSubsample: true, exact }).toBuffer();
  return { map: await webp(map, 4, quality, true), normal: await webp(bumps, 3, quality - 8, false), ...(orm ? { orm: await webp(orm, 3, 64, false) } : {}), unit: 0.1, size: H, cut: 0.4, shape: (stretch * width) / height };
}
/**
 * Photos of real embroidery, see-through around it, as one material with all pictures: plump stitches, twisted cords and patches.
 * files: one or more pictures below each other, each one repeat of a trim (from its upper edge down) or a sheet of motifs. Returns `rows`: for every file { from, to: its place from top (0) to bottom (1), shape: wide / high }.
 * wide: how many pixels the material is across. rich: stronger (above 1) or paler colours; pastels look paler in the game. puffy: how plump the patches are. ground: also lift what has another colour than the ground (hearts on a ribbon).
 */
export async function embroidered(files, { wide = 256, bright = 1, rich = 1, high = 1, puffy = 1, ground = false, quality = 84, bumpQuality = 72, cut = 0.5, dark = 0.7, gloss = 0.9 } = {}) {
  const GAP = 8, list = await Promise.all(files.map(async (file) => { const from = path.join(FABRICS, file), meta = await sharp(from).metadata(), h = Math.round((meta.height * wide) / meta.width); return { h, k: wide / meta.width, shape: meta.width / meta.height, data: await sharp(from).ensureAlpha().resize(wide, h, { fit: "fill" }).raw().toBuffer() }; }));
  const W = wide, H = list.reduce((n, x) => n + x.h + GAP, 0), n = W * H, map = Buffer.alloc(4 * n), bumps = Buffer.alloc(3 * n), up = new Float32Array(n), rows = []; let top = GAP / 2;
  for (const { h, k, shape, data } of list) {
    const m = W * h, cover = new Float32Array(m), rgb = new Float32Array(3 * m), light = new Float32Array(m), soft = (a, r) => softened(a, W, h, r * k, false);
    for (let i = 0; i < m; i++) { cover[i] = data[4 * i + 3] / 255; for (let q = 0; q < 3; q++) rgb[3 * i + q] = LINEAR[data[4 * i + q]]; light[i] = Math.max(rgb[3 * i], rgb[3 * i + 1], rgb[3 * i + 2]) ** 0.6; }
    const steps = [0.8, 2, 5, 12].map((r) => soft(light, r)), solid = Float32Array.from(cover);
    if (ground) { // the ground is the colour that covers most
      const tone = (i) => { const c = [0, 1, 2].map((q) => rgb[3 * i + q] ** 0.45), t = Math.max(...c) || 1; return c.map((v) => v / t); }, bins = new Map(); for (let i = 0; i < m; i += 3) if (cover[i] > 0.9) { const key = tone(i).map((v) => Math.round(12 * v)).join(); bins.set(key, (bins.get(key) || 0) + 1); }
      const base = [...bins].sort((a, b) => b[1] - a[1])[0][0].split(",").map((x) => x / 12); for (let i = 0; i < m; i++) solid[i] *= smooth(0.12, 0.24, Math.hypot(...tone(i).map((v, q) => v - base[q])));
    }
    const near = soft(solid, 1.5), dome = [4, 10, 22, 44].map((r) => soft(near, r)), own = new Float32Array(m);
    for (let i = 0; i < m; i++) { [5, 9, 11].forEach((w, q) => { own[i] += high * w * k * (steps[q][i] - steps[q + 1][i]) * cover[i]; }); own[i] += puffy * k * smooth(0.2, 0.8, near[i]) * (3 * dome[0][i] + 6 * dome[1][i] + 9 * dome[2][i] + 9 * dome[3][i]); }
    for (let y = -GAP / 2; y < h + GAP / 2; y++) for (let x = 0; x < W; x++) { const i = clamp(y, 0, h - 1) * W + x, o = (top + y) * W + x; const l = 0.3 * rgb[3 * i] + 0.6 * rgb[3 * i + 1] + 0.1 * rgb[3 * i + 2]; for (let q = 0; q < 3; q++) map[4 * o + q] = encode(bright * (l + rich * (rgb[3 * i + q] - l))); map[4 * o + 3] = data[4 * i + 3]; up[o] = own[i]; }
    rows.push({ from: top / H, to: (top + h) / H, shape }); top += h + GAP;
  }
  const at = (x, y) => up[clamp(y, 0, H - 1) * W + ((x + W) % W)]; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const a = (at(x - 1, y) - at(x + 1, y)) / 2, b = (at(x, y + 1) - at(x, y - 1)) / 2, l = Math.hypot(a, b, 1); [a, b, 1].forEach((v, q) => { bumps[3 * (y * W + x) + q] = Math.round(127.5 * (v / l + 1)); }); }
  const { open, rough } = hollows(up, W, H, 1, { round: false, dark, gloss }), orm = Buffer.alloc(3 * n); for (let i = 0; i < n; i++) { orm[3 * i] = Math.round(255 * open[i]); orm[3 * i + 1] = Math.round(255 * rough[i]); }
  const webp = (d, channels, q, exact) => sharp(d, { raw: { width: W, height: H, channels } }).webp({ effort: 6, quality: q, alphaQuality: 90, smartSubsample: true, exact }).toBuffer();
  return { map: await webp(map, 4, quality, true), normal: await webp(bumps, 3, bumpQuality, false), orm: await webp(orm, 3, 62, false), unit: 0.1, size: H, cut, rows };
}
/** A strip of lacework: on(q, v) gives its places, q 0..1 along it, v 0 at its woven edge to 1 at its tips. round: it is closed. tall: how high it is. */
export function edging(lace, on, tall, nu, nv = 2, { round = false, facing } = {}) {
  const s = sheet(on, nu, nv, { seam: round }), P = s.g.attributes.position, at = (i, j) => V(0, 0, 0).fromBufferAttribute(P, i * (nv + 1) + j), mid = Math.round(nv / 2), far = [0];
  for (let i = 1; i <= nu; i++) far.push(far[i - 1] + at(i, mid).distanceTo(at(i - 1, mid)));
  const times = Math.max(1, Math.round(far[nu] / (tall * lace.shape))); for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { s.uv[2 * (i * (nv + 1) + j)] = (far[i] / far[nu]) * times; s.uv[2 * (i * (nv + 1) + j) + 1] = 0.002 + 0.994 * (j / nv); }
  return outside(s, facing);
}
/** Puts a fabric on shapes: their uv (in units) become places on the repeating picture. even: closed rounds get a whole number of repeats. turn: threads run the other way. */
export function clad(cloth, shapes, { even: whole = false, turn = false, scale = 1 } = {}) {
  for (const s of shapes) {
    let long = 0; if (whole) for (let i = 0; i < s.uv.length; i += 2) long = Math.max(long, s.uv[i]);
    const w = cloth.wide * scale, t = cloth.tall * scale, n = turn ? t : w, fit = whole ? (Math.max(1, Math.round(long / n)) * n) / long : 1;
    for (let i = 0; i < s.uv.length; i += 2) { const u = s.uv[i] * fit, v = -s.uv[i + 1]; s.uv[i] = turn ? v / w : u / w; s.uv[i + 1] = turn ? u / t : v / t; }
  }
  return shapes;
}
/** The pattern of a tube meets itself on its outer side. This moves that line to the hidden inner side. round: as given to tube(). */
export function seamInside(s, round) { const girth = s.uv[2 * round + 1]; for (let i = 0; i < s.uv.length / 2; i++) if (i % (round + 1) > round / 2) s.uv[2 * i + 1] -= girth; return s; }
/** One picture for all soft spikes of an item: fabric below, another colour towards the tip. across: how wide a spike is, flat. square: for studs() instead of spikes(). */
export const spikeSkin = (cloth, { base, tip, from = 0.75, to = 0.12, across = 0.11, size = 256, dark = 0.86, square = false }) => pictures(size, across, across, (x, y) => {
  const a = x + 0.5 - size / 2, b = y + 0.5 - size / 2, r = (square ? Math.max(Math.abs(a), Math.abs(b)) : Math.hypot(a, b)) / (size / 2), k = across / size, c = cloth.at((x * k * cloth.size) / cloth.wide, (y * k * cloth.size) / cloth.tall), m = 0.6 * (c.rgb[0] / (cloth.at.mean ??= average(cloth))) + 0.4;
  const tone = [0, 1, 2].map((i) => (base[i] + (tip[i] - base[i]) * smooth(from, to, r)) * m * lerp(1, dark, smooth(0.72, 1, r)));
  return { rgb: tone, high: c.high * lerp(0.35, 1, smooth(0.1, 0.5, r)) };
}, { wrap: false, quality: 88 });
/**
 * Rich skin for studs({ tiles }): tiles x tiles different spikes in one picture. On each of the four sides the fibres of `husk` run up to the
 * tip, the ridges are lighter, the foot is dark and sewn on with small stitches. foot, base, tip, end: colours from the bottom to the point.
 * across: how wide a spike is, flat. part: how much of the husk picture one side shows. turns: where base becomes tip.
 */
export const huskSkin = (husk, { foot, base, tip, end = tip, thread = null, across = 0.075, part = 0.16, size = 512, tiles = 2, deep = 1, turns = [0.3, 0.72], quality = 78 }) => pictures(size, across * tiles, across * tiles, (x, y) => {
  const one = size / tiles, tx = Math.floor(x / one), ty = Math.floor(y / one), a = (2 * (x + 0.5 - tx * one)) / one - 1, b = (2 * (y + 0.5 - ty * one)) / one - 1, n = ty * tiles + tx, r = Math.max(Math.abs(a), Math.abs(b)), wide = Math.abs(a) > Math.abs(b);
  const side = wide ? (a > 0 ? 0 : 2) : b > 0 ? 1 : 3, s = (wide ? b : a) / Math.max(r, 0.02), t = 1 - r, e = Math.abs(s), o = n * 4 + side, c = husk.at((0.137 * o + 0.5 * part * s) * husk.size, (0.291 * o + 0.8 * part * t) * husk.size);
  const mean = (husk.at.mean ??= average(husk)), grain = Math.max(0.25, c.rgb[0] / mean) ** deep, lift = [1, 1.06, 0.95, 1.02][n % 4], warm = [0, 0.16, 0.08, 0.24][n % 4];
  const ridge = smooth(0.84, 0.96, e) * smooth(0.02, 0.2, t), valley = smooth(0.6, 0.78, e) * (1 - smooth(0.78, 0.86, e)), sewn = thread ? smooth(0.035, 0.05, t) * smooth(0.125, 0.11, t) * smooth(-0.1, 0.25, Math.sin(s * Math.PI * 4.5 + o)) * (1 - smooth(0.86, 0.92, e)) : 0;
  const tone = [0, 1, 2].map((i) => {
    let q = lerp(foot[i], lerp(base[i], tip[i], warm), smooth(0.02, 0.3, t)); q = lerp(q, tip[i], smooth(turns[0], turns[1], t + 0.07 * (grain - 1))); q = lerp(q, end[i], smooth(0.78, 0.93, t + 0.05 * (grain - 1)));
    q *= lift * grain * (1 + 0.28 * ridge - 0.14 * valley) * lerp(0.55, 1, smooth(0, 0.09, t)); return sewn ? lerp(q, thread[i] * (0.85 + 0.15 * Math.sin(s * 90)), sewn) : q;
  });
  return { rgb: tone, high: 1.4 * c.high + 0.0016 * ridge - 0.0008 * valley + 0.0016 * sewn + 0.0004 * Math.sin(t * 46) * smooth(0.12, 0.3, t) };
}, { wrap: false, quality });
/** Leaves of a fringe (tubes whose u goes round and whose v runs to the tip): a light middle vein, side veins, and a darker edge. */
export const leafSkin = (husk, { from, middle, to, vein, wide = 0.1, tall = 0.17, size = 512, part = 0.3 }) => pictures(size, wide, tall, (x, y) => {
  const u = (x + 0.5) / size, v = (y + 0.5) / size, d = Math.min(u, 1 - u) * 4, c = husk.at(u * part * husk.size, v * part * husk.size), grain = Math.max(0.3, c.rgb[0] / (husk.at.mean ??= average(husk)));
  const k = v + 0.05 * (grain - 1), main = Math.exp(-((d / 0.1) ** 2)) * (1 - 0.6 * v), side = d < 1 ? smooth(0.72, 0.96, Math.cos((v * 11 - d * 0.75) * Math.PI * 2)) * smooth(0.05, 0.2, d) * smooth(1, 0.7, d) : 0, edge = smooth(0.72, 1, d) * smooth(1.5, 1, d);
  return { rgb: [0, 1, 2].map((i) => { const q = lerp(lerp(from[i], middle[i], smooth(0, 0.5, k)), to[i], smooth(0.52, 0.86, k)) * grain * (1 - 0.18 * edge); return lerp(q, vein[i], 0.55 * main + 0.32 * side); }), high: 1.2 * c.high + 0.0022 * main + 0.0011 * side };
}, { wrap: false, quality: 84 });
/** A fabric that goes from one colour to another, from the top of the picture to its bottom (leaves, fringes, straps). */
export const gradient = (cloth, { from, middle, to, wide, tall, size = 256, high = 1 }) => pictures(size, wide, tall, (x, y) => {
  const v = y / size, c = cloth.at((((x / size) * wide) / cloth.wide) * cloth.size, (((y / size) * tall) / cloth.tall) * cloth.size), m = 0.6 * (c.rgb[0] / (cloth.at.mean ??= average(cloth))) + 0.4, tone = v < 0.5 ? smooth(0.08, 0.5, v) : smooth(0.5, 0.95, v), [a, b] = v < 0.5 ? [from, middle] : [middle, to];
  return { rgb: [0, 1, 2].map((i) => (a[i] + (b[i] - a[i]) * tone) * m), high: c.high * high };
}, { wrap: false, quality: 86 });
/**
 * Hair with real locks, for hairOf (across: around the head, down: from the crown to the tips). Big locks with shadows between them, thinner
 * bundles inside, and the single strands of the cloth `strands` on top. streaks: colours that some locks take on. wide must be a whole number of repeats of the strands.
 */
export const locks = (strands, { from, middle, to, streaks = [], wide, tall, size = 1024, big = 9, small = 34, deep = 1, high = 1, quality = 80, bumpy }) => {
  const chance = (i, k) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); }, mean = (strands.at.mean ??= average(strands));
  const bundle = (u, n, k) => { const edge = (i) => (i + 0.62 * (chance(((i % n) + n) % n, k) - 0.5)) / n; let i = Math.floor(u * n); if (u < edge(i)) i--; else if (u >= edge(i + 1)) i++; const a = edge(i), b = edge(i + 1); return { id: ((i % n) + n) % n, s: (2 * (u - a)) / (b - a) - 1 }; };
  return pictures(size, wide, tall, (x, y) => {
    const u0 = (x + 0.5) / size, v = (y + 0.5) / size, u = u0 + 0.014 * Math.sin(TAU * (2 * u0 + 1.4 * v)) + 0.02 * Math.sin(TAU * (0.9 * v + 0.2)) * v, c = strands.at((((x / size) * wide) / strands.wide) * strands.size, (((y / size) * tall) / strands.tall) * strands.size);
    const A = bundle(((u % 1) + 1) % 1, big, 1), B = bundle((((u + 0.006 * Math.sin(TAU * (3 * u0 - 2.2 * v))) % 1) + 1) % 1, small, 2), round = Math.sqrt(1 - Math.min(0.999, A.s * A.s)), thin = Math.sqrt(1 - Math.min(0.999, B.s * B.s)), gap = smooth(0.62, 1, Math.abs(A.s)) * (0.7 + 0.3 * Math.sin(TAU * (1.3 * v + chance(A.id, 9)))), slit = smooth(0.5, 1, Math.abs(B.s)) * (0.55 + 0.45 * Math.sin(TAU * (1.7 * v + chance(B.id, 9)))), born = smooth(0.02, 0.16, v);
    const t = v + 0.16 * (chance(A.id, 3) - 0.5) + 0.12 * (chance(B.id, 4) - 0.5), a = smooth(0.08, 0.5, t), b = smooth(0.5, 0.95, t), pick = chance(B.id, 5), streak = streaks.length && pick < 0.5 ? streaks[Math.floor(pick * 2 * streaks.length)] : null, some = streak ? 0.34 * born * smooth(0, 0.8, thin) * smooth(-0.5, 0.6, Math.sin(TAU * (1.1 * v + chance(B.id, 8)))) : 0;
    const grain = clamp(c.rgb[0] / mean, 0.3, 1.8), tone = 1 + deep * ((0.1 * (chance(B.id, 6) - 0.5) + 0.08 * (chance(A.id, 7) - 0.5) + 0.16 * (round - 0.75)) - 0.3 * gap * born - 0.2 * slit * born);
    return { rgb: [0, 1, 2].map((i) => { let q = lerp(lerp(from[i], middle[i], a), to[i], b); if (streak) q = lerp(q, streak[i] * lerp(1, q / Math.max(0.05, from[i]), 0.6), some); return Math.max(0, q * grain * tone); }), high: high * (0.9 * c.high + (0.0075 * round + 0.0022 * thin) * born) };
  }, { wrap: false, quality, bumpy });
};
const average = (cloth) => { let s = 0; for (let i = 0; i < 400; i++) s += cloth.at((i * 37) % cloth.size, (i * 91) % cloth.size).rgb[0] / 400; return s; };

const SPIKE = [[1, 0], [0.8, 0.24], [0.5, 0.58], [0.24, 0.89]]; // how wide and how high, from the cloth to the round tip
/** Soft, rounded spikes in one shape. list: [{ p: on the cloth, n: outwards, r: half its width, h: height, lean: where the tip bends to }]. They grow out of the cloth. */
export function spikes(list, { sides = 7, sink = 0.006 } = {}) {
  const pos = [], nor = [], uv = [], index = [], flat = new Map(), e = V(0, 0, 0);
  list.forEach(({ p, n, r, h, lean = V(0, 0, 0) }, q) => {
    const base = pos.length / 3, N = n.clone().normalize(), X = (Math.abs(N.y) < 0.9 ? V(0, 1, 0) : V(1, 0, 0)).cross(N).normalize(), Y = N.clone().cross(X), spin = q * 2.4;
    const put = (wide, high, a, facing) => { const c = Math.cos(a), s = Math.sin(a), at = p.clone().addScaledVector(X, c * r * wide).addScaledVector(Y, s * r * wide).addScaledVector(N, high * h - (high ? 0 : sink)).addScaledVector(lean, high ** 1.6 * h); pos.push(at.x, at.y, at.z); e.copy(X).multiplyScalar(c).addScaledVector(Y, s).multiplyScalar(1 - facing).addScaledVector(N, facing).normalize(); nor.push(e.x, e.y, e.z); uv.push(0.5 + 0.485 * wide * Math.cos(a + spin), 0.5 + 0.485 * wide * Math.sin(a + spin)); flat.set(spot(at), { down: N.clone().multiplyScalar(-high * h - 0.004), root: p }); };
    const steep = r / Math.hypot(r, h); SPIKE.forEach(([wide, high], k) => { for (let j = 0; j < sides; j++) put(wide, high, ((j + 0.5 * k) / sides) * TAU, k ? lerp(steep, 0.75, k === 3 ? 0.55 : 0) : 0.8); }); put(0, 1, 0, 1);
    for (let k = 0; k < SPIKE.length; k++) for (let j = 0; j < sides; j++) { const a = base + k * sides + j, b = base + k * sides + ((j + 1) % sides), top = base + SPIKE.length * sides; if (k === SPIKE.length - 1) index.push(a, b, top); else index.push(a, b, a + sides, b, b + sides, a + sides); }
  });
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(index);
  return { g, uv: Float32Array.from(uv), pat: Float32Array.from(uv), flat };
}
/**
 * Four-sided soft pyramids, packed edge to edge like the skin of a durian. list: [{ c: four corners on the cloth, going round, h: height,
 * lean: where the tip bends to, n: which way it looks (otherwise straight out) }]. middle(p): a point inside, to know what is outside.
 */
export function studs(list, { middle = (p) => V(C, p.y, 0), soft = 0.4, sink = 0.004, tiles = 1, long = false } = {}) {
  const pos = [], nor = [], uv = [], index = [], flat = new Map(), RINGS = long ? [[1, 0], [0.5, 0.42], [0.12, 0.9]] : [[1, 0], [0.54, 0.5], [0.15, 0.9]];
  list.forEach(({ c, h, lean = V(0, 0, 0), n: looks }, q) => {
    const tile = tiles > 1 ? Math.floor(((q * 0.618034) % 1) * tiles * tiles) : 0, [tu, tv] = [tile % tiles, Math.floor(tile / tiles)];
    const M = c.reduce((a, p) => a.add(p), V(0, 0, 0)).multiplyScalar(0.25), N = c[2].clone().sub(c[0]).cross(c[3].clone().sub(c[1])).normalize(), out = looks || M.clone().sub(middle(M));
    let k4 = c; if (N.dot(out) < 0) { N.negate(); k4 = [c[0], c[3], c[2], c[1]]; } if (looks) N.lerp(looks.clone().normalize(), 0.75).normalize();
    const at = (j, wide, high) => M.clone().lerp(k4[j % 4], wide).addScaledVector(N, high * h - (high ? 0 : sink)).addScaledVector(lean, high ** 1.5 * h), tip = at(0, 0, 1);
    const sides = [0, 1, 2, 3].map((j) => k4[(j + 1) % 4].clone().sub(k4[j]).cross(tip.clone().sub(k4[j])).normalize()), corner = (j) => sides[j % 4].clone().add(sides[(j + 3) % 4]).normalize();
    const UV = [[-1, -1], [1, -1], [1, 1], [-1, 1]], put = (j, side, wide, high) => { const p = at(j, wide, high), e = sides[side].clone().lerp(wide ? corner(j) : N, wide ? soft : 0.7).lerp(N, high > 0.8 ? 0.35 : 0).normalize(), [a, b] = UV[(j + q) % 4]; pos.push(p.x, p.y, p.z); nor.push(e.x, e.y, e.z); uv.push((tu + 0.5 + 0.485 * wide * a) / tiles, (tv + 0.5 + 0.485 * wide * b) / tiles); flat.set(spot(p), { down: N.clone().multiplyScalar(-high * h - 0.003).addScaledVector(lean, -(high ** 1.5) * h), root: M }); };
    for (let j = 0; j < 4; j++) { const base = pos.length / 3; for (const [wide, high] of RINGS) { put(j, j, wide, high); put(j + 1, j, wide, high); } put(j, j, 0, 1); for (const k of [0, 2]) index.push(base + k, base + k + 1, base + k + 2, base + k + 1, base + k + 3, base + k + 2); index.push(base + 4, base + 5, base + 6); }
  });
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(index);
  return { g, uv: Float32Array.from(uv), pat: Float32Array.from(uv), flat };
}
/** Rows of studs: at(u, v) gives a place on the cloth (or null), us and vs the lines between them. h: height, or a function of the middle of a stud (0: none). */
export function rows(at, us, vs, h, { lean } = {}) {
  const P = us.map((u) => vs.map((v) => at(u, v))), list = [];
  for (let i = 0; i < us.length - 1; i++) for (let j = 0; j < vs.length - 1; j++) { const c = [P[i][j], P[i + 1][j], P[i + 1][j + 1], P[i][j + 1]]; if (c.some((p) => !p)) continue; const mid = c.reduce((a, p) => a.add(p), V(0, 0, 0)).multiplyScalar(0.25), high = typeof h === "function" ? h(mid, i, j) : h; if (high > 0) list.push({ c, h: high, lean: typeof lean === "function" ? lean(mid) : lean }); }
  return list;
}
/** One row of studs along a line on the cloth: line = [{ p, n }...]. wide: along the line, tall: across it, h: height (number or function of 0..1). towards: they bend across the line to this side, by `bend`. */
export function studLine(line, { wide = 0.05, tall = 0.045, h = 0.05, lean = V(0, 0, 0), out = 0, towards, bend = 0.9 } = {}) {
  const curve = new THREE.CatmullRomCurve3(line.map((q) => q.p)), n = Math.max(1, Math.round(curve.getLength() / wide)), near = (p) => line.reduce((a, b) => (b.p.distanceTo(p) < a.p.distanceTo(p) ? b : a)).n;
  return Array.from({ length: n }, (_, i) => { const a = curve.getPointAt(i / n), b = curve.getPointAt((i + 1) / n), N = near(a.clone().lerp(b, 0.5)), S = b.clone().sub(a).cross(N).normalize().multiplyScalar(tall / 2), t = (i + 0.5) / n; a.addScaledVector(N, out); b.addScaledVector(N, out); return { c: [a.clone().sub(S), b.clone().sub(S), b.clone().add(S), a.clone().add(S)], n: N, h: typeof h === "function" ? h(t) : h, lean: towards ? S.clone().normalize().multiplyScalar(bend * (S.dot(towards) < 0 ? -1 : 1)).add(lean) : lean }; });
}
/**
 * Cloth that is closed behind the tail too: friends without one see whole cloth there, and a tail simply comes out through it.
 * hull: rays against the cloth between two heights. Gives at(y, angle, off) -> { p, n } for every angle, and at.patch(): the missing piece of cloth.
 */
export function closed(hull, from, to, { wide = 0.95, under = 0.0025 } = {}) {
  const n = 16, l = Array.from({ length: n + 1 }, (_, i) => ring((t) => hull(V(C, lerp(from, to, i / n), 0), way(t))?.d, { soft: 2 })), far = (y, t) => { const k = clamp((y - from) / (to - from)) * (n - 1e-3), i = Math.floor(k); return lerp(l[i](t), l[i + 1](t), k - i); };
  const at = (y, t, off = 0) => { const h = hull(V(C, y, 0), way(t), off); if (h) return h; const d = way(t); return { p: V(C, y, 0).addScaledVector(d, far(y, t) + off), n: d, d: far(y, t) }; };
  at.patch = (low = from, high = to) => outside(sheet((u, v) => { const t = lerp(Math.PI - wide, Math.PI + wide, u), y = lerp(low, high, v); return V(C, y, 0).addScaledVector(way(t), far(y, t) - under * (1 + 2.2 * smooth(0.6, 1, Math.max(Math.abs(2 * u - 1), Math.abs(2 * v - 1))))); }, 28, n, { wide: wide * 0.8, high: high - low }));
  return at;
}
const spot = (p) => p.toArray().map((x) => Math.round(x * 500)).join();
/** For a point of spikes made before: { down: how it moves when its spike lies flat on the cloth, root: the middle of the spike's foot }, or null. */
export function onSpike(...made) {
  return (p) => { for (const s of made) { const hit = s.flat.get(spot(p)); if (hit) return hit; for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) for (const z of [-1, 0, 1]) { const near = s.flat.get(spot(V(p.x + x * 0.001, p.y + y * 0.001, p.z + z * 0.001))); if (near) return near; } } return null; };
}
/** (p) => whether p is a point of one of these finished shapes, for an adjustment that moves only them. */
export function partOf(shapes) {
  const key = (x, y, z) => [x, y, z].map((v) => Math.round(v * 500)).join(), all = new Set();
  for (const { g } of shapes) { const P = g.attributes.position; for (let i = 0; i < P.count; i++) for (const a of [-0.4, 0.4]) for (const b of [-0.4, 0.4]) for (const c of [-0.4, 0.4]) all.add(key(P.getX(i) + a / 500, P.getY(i) + b / 500, P.getZ(i) + c / 500)); }
  return (p) => all.has(key(p.x, p.y, p.z));
}
/** (p) => how far a point of the shape `from` moves to become the same point of the shape `to` (made alike, point for point). Nothing for other points. */
export function becoming(from, to) {
  const key = (x, y, z) => [x, y, z].map((v) => Math.round(v * 500)).join(), all = new Map(), P = from.g.attributes.position, Q = to.g.attributes.position;
  for (let i = 0; i < P.count; i++) for (const a of [-0.4, 0.4]) for (const b of [-0.4, 0.4]) for (const c of [-0.4, 0.4]) all.set(key(P.getX(i) + a / 500, P.getY(i) + b / 500, P.getZ(i) + c / 500), [Q.getX(i) - P.getX(i), Q.getY(i) - P.getY(i), Q.getZ(i) - P.getZ(i)]);
  return (p) => { const d = all.get(key(p.x, p.y, p.z)); return d ? V(...d) : null; };
}
export const lyingDown = (...made) => { const find = onSpike(...made); return (p) => find(p)?.down || null; };
/** For the points of these shapes: move(p), for all others null. */
export function pointsOf(shapes, move) { const all = new Set(); for (const s of shapes) { const P = s.g.attributes.position; for (let i = 0; i < P.count; i++) for (const x of [-0.4, 0.4]) for (const y of [-0.4, 0.4]) for (const z of [-0.4, 0.4]) all.add(spot(V(P.getX(i) + x * 0.002, P.getY(i) + y * 0.002, P.getZ(i) + z * 0.002))); } return (p) => (all.has(spot(p)) ? move(p) : null); }
/** Cloth around the body with one pattern that runs all the way round, with a whole number of repeats: u around, v along the cloth from top to bottom. */
export function wrapped(s, cloth, { scale = 1, like, repeats = like?.repeats, seam = Math.PI } = {}) { // like: the pattern goes on from this piece, made before
  const P = s.g.attributes.position, N = s.g.attributes.normal, ix = s.g.index.array, L = 60, r = new Float64Array(L), c = new Float64Array(L); let lo = 9, hi = -9;
  for (let i = 0; i < P.count; i++) { lo = Math.min(lo, P.getY(i)); hi = Math.max(hi, P.getY(i)); }
  for (let i = 0; i < P.count; i++) { const k = Math.min(L - 1, Math.floor(((P.getY(i) - lo) / (hi - lo)) * L)); r[k] += Math.hypot(P.getX(i) - C, P.getZ(i)); c[k]++; }
  const size = Array.from(r, (x, k) => (c[k] ? x / c[k] : null)); for (let k = 0; k < L; k++) size[k] ??= size[k - 1] ?? size.find((x) => x !== null); for (let q = 0; q < 4; q++) for (let k = 1; k < L - 1; k++) size[k] = (size[k - 1] + 2 * size[k] + size[k + 1]) / 4;
  const far = [0]; for (let k = 1; k <= L; k++) far.push(far[k - 1] + Math.hypot((hi - lo) / L, (size[Math.min(L - 1, k)] - size[k - 1]) || 0));
  const widest = Math.max(...size), n = repeats || Math.max(1, Math.round((TAU * widest) / (cloth.wide * scale))), down = like?.down || ((y) => { const x = clamp((y - lo) / (hi - lo)) * L, k = Math.min(L - 1, Math.floor(x)); return -lerp(far[k], far[k + 1], x - k) / ((cloth.tall / cloth.wide) * ((TAU * widest) / n)); });
  const pos = [], nor = [], uv = [], index = [], at = new Map();
  for (let i = 0; i < ix.length; i += 3) { const v = [ix[i], ix[i + 1], ix[i + 2]], a = v.map((k) => (((Math.atan2(P.getZ(k), P.getX(k) - C) - seam) % TAU) + TAU) % TAU), over = Math.max(...a) - Math.min(...a) > Math.PI; v.forEach((k, j) => { const w = over && a[j] < Math.PI ? a[j] + TAU : a[j], id = `${[P.getX(k), P.getY(k), P.getZ(k)].map((x) => Math.round(x * 2e4)).join()}|${w > TAU - 1e-6 ? 1 : 0}`; if (!at.has(id)) { at.set(id, pos.length / 3); pos.push(P.getX(k), P.getY(k), P.getZ(k)); nor.push(N.getX(k), N.getY(k), N.getZ(k)); uv.push((w / TAU) * n, down(P.getY(k))); } index.push(at.get(id)); }); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(index);
  return { g, uv: Float32Array.from(uv), pat: Float32Array.from(uv), repeats: n, down };
}

// ---- lines around the body
/** f(angle) around the body as a smooth closed line. Where there is nothing, the line goes on smoothly. */
export function ring(f, { n = 96, soft = 3 } = {}) {
  let l = Array.from({ length: n }, (_, i) => f((i / n) * TAU) ?? null);
  l = l.map((x, i) => { if (x !== null) return x; let a = 1, b = 1; while (a < n && l[(i + a) % n] === null) a++; while (b < n && l[(i - b + n) % n] === null) b++; return (l[(i + a) % n] * b + l[(i - b + n) % n] * a) / (a + b); });
  for (let k = 0; k < soft; k++) l = l.map((x, i) => x * 0.5 + (l[(i + 1) % n] + l[(i + n - 1) % n]) * 0.25);
  return (t) => { const x = ((t / TAU) % 1 + 1) % 1 * n, i = Math.floor(x); return lerp(l[i % n], l[(i + 1) % n], x - i); };
}
export const torsoAt = (y) => (t) => body.torso([C, y, 0], way(t))?.d;
export const most = (ys, f) => (t) => { const l = ys.map((y) => f(y)(t)).filter((x) => x !== undefined); return l.length ? Math.max(...l) : undefined; };
export const arm = (s) => { const a = body.bone(s > 0 ? "Bone_013" : "Bone_018"), d = body.bone(s > 0 ? "Bone_011" : "Bone_016").sub(a).normalize(); return { a, d, down: (p) => p.clone().sub(a).dot(d), ring: (t, off, n = 48) => { const c = a.clone().addScaledVector(d, t); return { c, line: around(body.hit, c, d, { n, off, max: 0.25 }) }; } }; };
export const ARMS = { 1: arm(1), "-1": arm(-1) }, armOf = (p) => ARMS[p.z > 0 ? 1 : -1];
export const neckline = (off, soft, tilt = -0.05, x = 0.22, from = 0.22, to = 0.4) => around(body.torso, [x, 0.965, 0], [tilt, 1, 0], { n: 60, off, most: 0.4, soft }).map((p) => p.setY(p.y + 0.05 * smooth(from, to, Math.abs(p.z))));
/** Takes the small bumps out of a line; its ends stay. */
export const even = (line, times = 4) => { for (let k = 0; k < times; k++) line = line.map((p, i) => (i && i < line.length - 1 ? p.clone().multiplyScalar(0.5).addScaledVector(line[i - 1], 0.25).addScaledVector(line[i + 1], 0.25) : p)); return line; };

// ---- small parts
export const METAL = { size: 256, rough: 0.3, metal: 0.92 }, GEMS = { size: 256, rough: 0.25, coat: 0.6 };
export const heart = (r, high, where, colour, more = {}) => moved(paint(cushion(heartOutline(r), high, { around: 44, rings: 6 }), colour, { fine: 0.4, ...more }), where);
export const star = (r, high, where, colour, more = {}) => moved(paint(cushion(starOutline(r), high, { around: 50, rings: 5 }), colour, { fine: 0.4, ...more }), where);
export const ball = (p, r, colour, detail = 3) => paint(puffs([[p, r]], { detail }), colour, { fine: 0.3 });
/** A clean lower edge: what hangs below y (a height, or a function of the place) is pushed up to it. top: the same for the upper edge. */
export function trimmed(s, y, top = 9) { const P = s.g.attributes.position, at = typeof y === "function" ? y : () => y; for (let i = 0; i < P.count; i++) { const low = at(V(P.getX(i), P.getY(i), P.getZ(i))); P.setY(i, clamp(P.getY(i), low, top)); } return s; }
/** Rays against a finished shape: from inside outwards, where its cloth is, `off` further out. */
export function onto(s) {
  const mesh = new THREE.Mesh(s.g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), ray = new THREE.Raycaster();
  return (from, way, off = 0) => { ray.set(from, way.clone().normalize()); const h = ray.intersectObject(mesh).at(-1); if (!h) return null; const n = h.face.normal.clone(); if (n.dot(way) < 0) n.negate(); return { p: h.point.clone().addScaledVector(n, off), n, d: h.distance }; };
}
/** What stands out most towards the front of a frame (see standing): over(x, y) -> its z there, or -9 where there is nothing. */
export function over(shapes, frame) {
  const back = frame.clone().invert(), all = shapes.map((s) => { const g = new THREE.BufferGeometry(); g.setAttribute("position", s.g.attributes.position.clone().applyMatrix4(back)); g.setIndex([...s.g.index.array]); return new MeshBVH(g); }), ray = new THREE.Ray();
  return (x, y) => all.reduce((far, bvh) => { ray.origin.set(x, y, 2); ray.direction.set(0, 0, -1); const h = bvh.raycastFirst(ray, THREE.DoubleSide); return h ? Math.max(far, h.point.z) : far; }, -9);
}
/** The lowest line without a dent that stays above all `needs` (evenly spaced; -9 = nothing there), like a string laid over them. */
export function overAll(needs) {
  const use = needs.map((z, i) => [i, z]).filter(([, z]) => z > -5), top = []; if (!use.length) return needs.map(() => 0);
  for (const q of use) { while (top.length > 1 && (top.at(-1)[1] - top.at(-2)[1]) * (q[0] - top.at(-2)[0]) <= (q[1] - top.at(-2)[1]) * (top.at(-1)[0] - top.at(-2)[0])) top.pop(); top.push(q); }
  const at = (i) => { if (top.length < 2) return top[0][1]; let k = 1; while (k < top.length - 1 && top[k][0] < i) k++; const [a, b] = [top[k - 1], top[k]]; return lerp(a[1], b[1], (i - a[0]) / (b[0] - a[0])); };
  const line = needs.map((_, i) => at(i)), soft = Array.from({ length: 3 }).reduce((l) => l.map((z, i) => (i && i < l.length - 1 ? (l[i - 1] + 2 * z + l[i + 1]) / 4 : z)), line), up = Math.max(0, ...line.map((z, i) => z - soft[i])); return soft.map((z) => z + up);
}
/** The same for something stiffer, which bends no more than a circle with this radius; wide: from the middle to its end. */
export const bent = (needs, wide, radius = 0.55) => overAll(needs.map((_, i) => Math.max(...needs.map((z, k) => z - (((2 * (i - k)) / (needs.length - 1)) * wide) ** 2 / (2 * radius)))));
/** Lays a flat thing (a bow, in its own frame) on what is under it: it bends a little across its width, and every part of it stays `gap` above. */
export function lie(shapes, frame, under, gap = 0.008, radius = 0.55) {
  const P = shapes.map((s) => s.g.attributes.position), wide = Math.max(...P.map((a) => Math.max(...Array.from({ length: a.count }, (_, i) => Math.abs(a.getX(i)))))), N = 28, high = over(under, frame), needs = Array(N + 1).fill(-9);
  for (const a of P) for (let i = 0; i < a.count; i++) { const z = high(a.getX(i), a.getY(i)), k = Math.round(((a.getX(i) / wide + 1) / 2) * N); if (z > -5) needs[k] = Math.max(needs[k], z - a.getZ(i) + gap); }
  const line = bent(needs, wide, radius), lift = (x) => { const q = clamp((x / wide + 1) / 2) * N, i = Math.min(N - 1, Math.floor(q)); return lerp(line[i], line[i + 1], q - i); };
  for (const s of shapes) { const a = s.g.attributes.position, n = s.g.attributes.normal, q = V(0, 0, 0); for (let i = 0; i < a.count; i++) { const x = a.getX(i); a.setZ(i, a.getZ(i) + lift(x)); q.fromBufferAttribute(n, i); q.x -= (q.z * (lift(x + 0.004) - lift(x - 0.004))) / 0.008; q.normalize(); n.setXYZ(i, q.x, q.y, q.z); } }
  return { shapes: shapes.map((s) => moved(s, frame)), lift };
}
/** Lays a ribbon down on the cloth where its lower edge stands off. round: points around the ribbon. */
export function snug(r, cloth, round = 12, gap = 0.005) {
  const P = r.g.attributes.position, g = cloth.g.clone(), bvh = new MeshBVH(g), rings = P.count / (round + 1), at = (i, j) => V(0, 0, 0).fromBufferAttribute(P, i * (round + 1) + j), hit = {};
  const all = Array.from({ length: rings }, (_, i) => { const q = Array.from({ length: round }, (_, j) => at(i, j)), c = q.reduce((a, p) => a.add(p), V(0, 0, 0)).multiplyScalar(1 / round), low = q.reduce((a, p) => (p.y < a.y ? p : a)); bvh.closestPointToPoint(low, hit); const d = hit.point.clone().sub(low), l = d.length(), n = V(0, 0, 0).fromBufferAttribute(g.attributes.normal, g.index.getX(3 * hit.faceIndex)); return { c, low, move: l > gap && l < 0.06 && d.dot(n) < 0 ? d.multiplyScalar(1 - gap / l) : V(0, 0, 0) }; });
  const move = even(all.map((a) => a.move), 3);
  for (let i = 0; i < rings; i++) { const { c, low } = all[i], down = low.clone().sub(c), l = down.lengthSq() || 1; for (let j = 0; j <= round; j++) { const p = at(i, j), w = 0.7 + 0.3 * clamp(p.clone().sub(c).dot(down) / l, -1, 1); p.addScaledVector(move[i], w); P.setXYZ(i * (round + 1) + j, p.x, p.y, p.z); } }
  return r;
}
/** Cuts a shape along the line where f(place, a) is 0 (a: the first number of its pattern): [where f is below 0, the rest]. */
export function parted(s, f) {
  const P = s.g.attributes.position, N = s.g.attributes.normal, all = Array.from({ length: P.count }, (_, i) => { const p = V(0, 0, 0).fromBufferAttribute(P, i); return { p, n: V(0, 0, 0).fromBufferAttribute(N, i), uv: [s.uv[2 * i], s.uv[2 * i + 1]], pat: [s.pat[2 * i], s.pat[2 * i + 1]], f: f(p, s.pat[2 * i]) || 1e-9 }; }), ix = s.g.index.array, cut = new Map(), sides = [[], []];
  const between = (a, b) => { const key = a < b ? `${a},${b}` : `${b},${a}`; if (!cut.has(key)) { const [x, y] = a < b ? [all[a], all[b]] : [all[b], all[a]], k = x.f / (x.f - y.f), two = (q, r) => q.map((v, i) => lerp(v, r[i], k)); all.push({ p: x.p.clone().lerp(y.p, k), n: x.n.clone().lerp(y.n, k).normalize(), uv: two(x.uv, y.uv), pat: two(x.pat, y.pat), f: 0 }); cut.set(key, all.length - 1); } return cut.get(key); };
  for (let i = 0; i < ix.length; i += 3) {
    let v = [ix[i], ix[i + 1], ix[i + 2]]; const low = v.map((k) => all[k].f < 0), many = low.filter(Boolean).length; if (many === 0 || many === 3) { sides[many ? 0 : 1].push(...v); continue; }
    const one = low.indexOf(many === 1); v = [v[one], v[(one + 1) % 3], v[(one + 2) % 3]]; const a = between(v[0], v[1]), b = between(v[0], v[2]), single = many === 1 ? 0 : 1; sides[single].push(v[0], a, b); sides[1 - single].push(a, v[1], v[2], a, v[2], b);
  }
  return sides.map((index) => { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(all.flatMap((q) => q.p.toArray()), 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(all.flatMap((q) => q.n.toArray()), 3)); g.setIndex(index); return { g, uv: Float32Array.from(all.flatMap((q) => q.uv)), pat: Float32Array.from(all.flatMap((q) => q.pat)) }; });
}
/** The same shape, turned so its front looks away from the line x = C, z = 0. */
export function outside(s, middle = (p) => V(C, p.y, 0)) {
  const P = s.g.attributes.position, N = s.g.attributes.normal; let sum = 0; const p = V(0, 0, 0);
  for (let i = 0; i < P.count; i++) { p.set(P.getX(i), P.getY(i), P.getZ(i)); const o = p.clone().sub(middle(p)); sum += o.x * N.getX(i) + o.y * N.getY(i) + o.z * N.getZ(i); }
  if (sum < 0) { const ix = s.g.index.array; for (let i = 0; i < ix.length; i += 3) [ix[i + 1], ix[i + 2]] = [ix[i + 2], ix[i + 1]]; for (let i = 0; i < N.array.length; i++) N.array[i] *= -1; }
  return s;
}

// ---- cloth cut to size
/** A piece of cloth f(across 0..1, down 0..1), laid flat without stretching: every row keeps its own length, measured from the middle. */
export function panel(f, nu, nv, { middle = 0.5, facing } = {}) {
  const s = sheet((u, v) => f(u, v), nu, nv), P = s.g.attributes.position, at = (i, j) => V(0, 0, 0).fromBufferAttribute(P, i * (nv + 1) + j), m = Math.round(middle * nu); let down = 0;
  for (let j = 0; j <= nv; j++) {
    if (j) down += at(m, j).distanceTo(at(m, j - 1));
    for (const step of [1, -1]) { let far = 0; for (let i = m; i >= 0 && i <= nu; i += step) { if (i !== m) far += at(i, j).distanceTo(at(i - step, j)); s.uv[2 * (i * (nv + 1) + j)] = step * far; s.uv[2 * (i * (nv + 1) + j) + 1] = -down; } }
  }
  return outside(s, facing);
}
/** Cloth around the body f(around 0..1, down 0..1), sewn from `count` equal gores: each lies flat by itself, so the pattern hangs straight in all of them. */
export function gores(f, nu, nv, count, { facing, open = false } = {}) { // the shape remembers u and v of its points in `on`, for shaded()
  const s = sheet(f, nu, nv, { seam: !open }), P = s.g.attributes.position, N = s.g.attributes.normal, each = nu / count, at = (i, j) => V(0, 0, 0).fromBufferAttribute(P, i * (nv + 1) + j), pos = [], nor = [], uv = [], on = [], index = [];
  for (let k = 0; k < count; k++) {
    const first = pos.length / 3, m = Math.round((k + 0.5) * each); let down = 0;
    for (let i = k * each; i <= (k + 1) * each; i++) for (let j = 0; j <= nv; j++) { const q = i * (nv + 1) + j; pos.push(P.getX(q), P.getY(q), P.getZ(q)); nor.push(N.getX(q), N.getY(q), N.getZ(q)); uv.push(0, 0); on.push(i / nu, j / nv); }
    for (let j = 0; j <= nv; j++) { if (j) down += at(m, j).distanceTo(at(m, j - 1)); for (const step of [1, -1]) { let far = 0; for (let i = m; i >= k * each && i <= (k + 1) * each; i += step) { if (i !== m) far += at(i, j).distanceTo(at(i - step, j)); const q = 2 * (first + (i - k * each) * (nv + 1) + j); uv[q] = step * far + k * 0.137; uv[q + 1] = -down + (k % 3) * 0.05; } } }
    for (let i = 0; i < each; i++) for (let j = 0; j < nv; j++) { const a = first + i * (nv + 1) + j, b = a + nv + 1; index.push(a, b, a + 1, a + 1, b, b + 1); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(index);
  return outside({ g, uv: Float32Array.from(uv), pat: Float32Array.from(on) }, facing);
}
/** Folds around the body: round on top, sharp in between; -1..1. */
export const folds = (t, n) => 2 * Math.abs(Math.sin((t * n) / 2)) ** 0.75 - 1;
/** The friend's torso as a smooth surface without arms and tail: on(height, angle, how far off) -> { p, n }. */
export const torso = (() => {
  const from = 0.54, to = 1, n = 46; let l = Array.from({ length: n + 1 }, (_, i) => ring((t) => { const h = body.torso([C, lerp(from, to, i / n), 0], way(t)); return h && h.d > 0.2 ? h.d : undefined; }, { n: 120, soft: 4 }));
  const table = l.map((f) => Array.from({ length: 120 }, (_, k) => f((k / 120) * TAU))); for (let q = 0; q < 5; q++) for (let k = 0; k < 120; k++) for (let i = 1; i < n; i++) table[i][k] = (table[i - 1][k] + 2 * table[i][k] + table[i + 1][k]) / 4;
  const far = (y, t) => { const a = clamp((y - from) / (to - from)) * (n - 1e-6), i = Math.floor(a), b = (((t / TAU) % 1) + 1) % 1 * 120, k = Math.floor(b), g = (j) => lerp(table[j][k % 120], table[j][(k + 1) % 120], b - k); return lerp(g(i), g(i + 1), a - i); }, at = (y, t) => V(C, y, 0).addScaledVector(way(t), far(y, t));
  return (y, t, off = 0) => { const p = at(y, t), n1 = at(y, t + 0.05).sub(at(y, t - 0.05)).cross(at(y + 0.012, t).sub(at(y - 0.012, t))).normalize(); if (n1.dot(way(t)) < 0) n1.negate(); return { p: p.addScaledVector(n1, off), n: n1 }; };
})();
/** The place on the torso next to p, `off` further out. */
export const nearTorso = (p, off) => torso(p.y, Math.atan2(p.z, p.x - C), off);
/** A flat ribbon along points; wide and thick: half its size, numbers or functions of 0..1. */
export const band = (points, wide, { thick = 0.005, mid = [C, 0.8, 0], seg, closed = false, round = 12, flat = 3.2 } = {}) => tube(points, { a: thick, b: wide, mid, seg, closed, round, flat });
export const cord = (points, r = 0.006, more = {}) => tube(points, { a: r, b: r, round: 8, ...more });

// ---- hair
export const HEAD = { x: 0.25, y: 1.35, r: [0.515, 0.52, 0.59] }; // the round head all six share: middle and size
/** Where a point is on the head: angle from the front (left and right), height above the middle, both in degrees. */
export const onHead = (p) => { const x = (p.x - HEAD.x) / HEAD.r[0], y = (p.y - HEAD.y) / HEAD.r[1], z = p.z / HEAD.r[2]; return { side: Math.atan2(z, x) * DEG, high: Math.atan2(y, Math.hypot(x, z)) * DEG }; };
export const headAt = (side, high, off = 0) => { const a = side / DEG, b = high / DEG, d = V(Math.cos(b) * Math.cos(a), Math.sin(b), Math.cos(b) * Math.sin(a)), r = 1 / Math.hypot(d.x / HEAD.r[0], d.y / HEAD.r[1], d.z / HEAD.r[2]); return V(HEAD.x, HEAD.y, 0).addScaledVector(d, r + off); };
/**
 * Hair from an outfit (art/wardrobe_shapes/<file>: points and triangles), laid round this head: the locks keep their thickness,
 * the hair between them hugs the head. middle and inner: the old head, inside its hair. drop(x, y, z, r): what to leave out.
 * end(side): how low the hair may hang there, in degrees. off and thick: how far it stands off the head.
 */
export function hairCap({ file: name, middle: M, inner: IN, drop, end, off = 0.014, thick = 1.75, most = 0.062 }) {
  const file = fs.readFileSync(path.join(REPO, "art/wardrobe_shapes", name)), n = file.readUInt32LE(0), m = file.readUInt32LE(4), P = new Float32Array(file.buffer.slice(file.byteOffset + 8, file.byteOffset + 8 + 12 * n)), T = new Uint16Array(file.buffer.slice(file.byteOffset + 8 + 12 * n, file.byteOffset + 8 + 12 * n + 6 * m));
  const at = [], low = Array.from({ length: 36 }, () => []);
  for (let i = 0; i < n; i++) { const d = V(-(P[3 * i + 1] - M[0]), P[3 * i + 2] - M[1], -P[3 * i]), r = d.length(); d.multiplyScalar(1 / r); const inner = 1 / Math.hypot(d.x / IN[0], d.y / IN[1], d.z / IN[2]), side = Math.atan2(d.z, d.x) * DEG, high = Math.asin(d.y) * DEG; at.push({ side, high, thick: clamp(r - inner, 0, most), drop: drop(P[3 * i], P[3 * i + 1], P[3 * i + 2], r) }); }
  for (const q of at) if (!q.drop) low[Math.floor(((q.side + 360) % 360) / 10)].push(q.high);
  const start = ring((t) => { const l = low[Math.floor((t * DEG) / 10) % 36].sort((a, b) => a - b); return l.length > 20 ? l[Math.floor(l.length * 0.03)] : undefined; }, { n: 36, soft: 1 });
  let tri = []; for (let i = 0; i < T.length; i += 3) if (![0, 1, 2].some((k) => at[T[i + k]].drop)) tri.push([T[i], T[i + 1], T[i + 2]]);
  // How far a lock stands out from the hair around it.
  const near = at.map(() => new Set()); for (const [a, b, c] of tri) for (const [x, y] of [[a, b], [b, c], [c, a]]) { near[x].add(y); near[y].add(x); }
  let mean = at.map((q) => q.thick); for (let k = 0; k < 14; k++) mean = mean.map((x, i) => { let s = x, c = 1; for (const j of near[i]) { s += mean[j]; c++; } return s / c; });
  let pos = at.map((q) => { const e0 = start(q.side / DEG), e1 = end(q.side); const h = 90 - (90 - q.high) * ((90 - e1) / (90 - e0)); return headAt(q.side, h < e1 ? e1 - 5 * Math.tanh((e1 - h) / 14) : h, off + thick * q.thick); });
  for (let k = 0; k < 2; k++) pos = pos.map((p, i) => { if (near[i].size < 3) return p; const s = V(0, 0, 0); for (const j of near[i]) s.add(pos[j]); return p.clone().lerp(s.multiplyScalar(1 / near[i].size), 0.3); });
  // What looks towards the head is never seen.
  const e = V(0, 0, 0), f = V(0, 0, 0), centre = V(HEAD.x, HEAD.y, 0), facing = (t) => e.subVectors(pos[t[1]], pos[t[0]]).cross(f.subVectors(pos[t[2]], pos[t[0]])).normalize().clone();
  { let sum = 0; for (const t of tri) sum += facing(t).dot(pos[t[0]].clone().sub(centre)); if (sum < 0) tri = tri.map(([a, b, c]) => [a, c, b]); }
  tri = tri.filter((t) => facing(t).dot(pos[t[0]].clone().sub(centre).normalize()) > -0.3);
  return mapped(pos, tri, at.map((q, i) => clamp((q.thick - mean[i]) / 0.006, -1, 1)));
}
/**
 * Hair with all its locks and curls as it was made (art/wardrobe_shapes/<file>), made larger to fit this head: size = how much larger
 * across, upwards and front to back; from: the old place that comes to the middle of the head. Nothing goes into the head: what would,
 * lies on it in layers. crown: where the strands begin; the strands' picture runs from there (0) to the longest curls (1).
 */
export function hairOf({ file: name, from, size, crown, shape = (p) => p, off = 0.012, wide = 0.3, long, triangles = 24000, away = 1 }) {
  const file = fs.readFileSync(path.join(REPO, "art/wardrobe_shapes", name)), n = file.readUInt32LE(0), m = file.readUInt32LE(4), P = new Float32Array(file.buffer.slice(file.byteOffset + 8, file.byteOffset + 8 + 12 * n)), T = new Uint16Array(file.buffer.slice(file.byteOffset + 8 + 12 * n, file.byteOffset + 8 + 12 * n + 6 * m)), centre = V(HEAD.x, HEAD.y, 0), S = 0.014;
  const place = (x, y, z) => shape(centre.clone().add(V(-(y - from[1]) * size[2], (z - from[2]) * size[1], -(x - from[0]) * size[0]))), skin = (d) => 1 / Math.hypot(d.x / HEAD.r[0], d.y / HEAD.r[1], d.z / HEAD.r[2]), far = [];
  const pos = Array.from({ length: n }, (_, i) => { const p = place(P[3 * i], P[3 * i + 1], P[3 * i + 2]), d = p.sub(centre), r = d.length(); d.multiplyScalar(1 / r); const o = r - skin(d); far.push(o); const lies = o > 0.2 ? o : S * Math.log(1 + Math.exp((o - off) / S)); return centre.clone().addScaledVector(d, skin(d) + off + (lies > 0.05 ? 0.05 + (lies - 0.05) * away : lies)); });
  // What lies inside the head or looks at it from close by is never seen.
  const e = V(0, 0, 0), f = V(0, 0, 0); let tri = []; for (let i = 0; i < T.length; i += 3) { const t = [T[i], T[i + 1], T[i + 2]], o = Math.max(...t.map((k) => far[k])); if (o < -0.012) continue; e.subVectors(pos[t[1]], pos[t[0]]).cross(f.subVectors(pos[t[2]], pos[t[0]])).normalize(); if (o < 0.035 && e.dot(f.copy(pos[t[0]]).sub(centre).normalize()) < -0.35) continue; tri.push(...t); }
  if (tri.length / 3 > triangles) tri = Array.from(MeshoptSimplifier.simplify(Uint32Array.from(tri), Float32Array.from(pos.flatMap((p) => p.toArray())), 3, triangles * 3, 0.01)[0]);
  // How far along the hair every point is from the crown.
  const near = pos.map(() => new Map()); for (let i = 0; i < T.length; i += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) { const x = T[i + a], y = T[i + b], d = pos[x].distanceTo(pos[y]); near[x].set(y, d); near[y].set(x, d); }
  const start = place(...crown), way0 = new Float64Array(n).fill(1e9), todo = [[]]; const STEP = 0.004, push = (i, d) => { if (d < way0[i] - 1e-9) { way0[i] = d; (todo[Math.floor(d / STEP)] ??= []).push(i); } };
  pos.forEach((p, i) => { const d = p.distanceTo(start); if (d < 0.09) push(i, d); }); for (let b = 0; b < todo.length; b++) for (let k = 0; k < (todo[b]?.length || 0); k++) { const i = todo[b][k]; for (const [j, d] of near[i]) push(j, way0[i] + d); }
  let v = Array.from(way0, (d, i) => (d > 1e8 ? pos[i].distanceTo(start) : d)); for (let k = 0; k < 10; k++) v = v.map((x, i) => { let s = x, c = 1; for (const j of near[i].keys()) { s += v[j]; c++; } return s / c; }); long ||= [...v].sort((a, b) => a - b)[Math.floor(n * 0.985)];
  // Around: strands leave the crown on all sides. The picture's seam lies at the back.
  const turn = pos.map((p) => Math.atan2(p.z, p.x - start.x) / TAU + 0.5), repeats = Math.round((TAU * 0.52) / wide), N = pos.map(() => V(0, 0, 0)); for (let i = 0; i < tri.length; i += 3) { const t = [tri[i], tri[i + 1], tri[i + 2]]; e.subVectors(pos[t[1]], pos[t[0]]).cross(f.subVectors(pos[t[2]], pos[t[0]])); for (const k of t) N[k].add(e); } for (const x of N) x.normalize();
  const at = new Map(), G = [], U = [], Q = [], index = [];
  for (let i = 0; i < tri.length; i += 3) { const t = [tri[i], tri[i + 1], tri[i + 2]], a = t.map((k) => turn[k]), over = Math.max(...a) - Math.min(...a) > 0.5; t.forEach((k, j) => { const more = over && a[j] < 0.5 ? 1 : 0, id = 2 * k + more; if (!at.has(id)) { at.set(id, G.length / 3); G.push(...pos[k].toArray()); Q.push(...N[k].toArray()); U.push((turn[k] + more) * repeats, 0.015 + 0.97 * clamp(v[k] / long)); } index.push(at.get(id)); }); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(G, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(Q, 3)); g.setIndex(index);
  return { g, uv: Float32Array.from(U), pat: Float32Array.from(U) };
}
/** A shape from loose points and triangles: cut into flat pieces that face one way each, so nothing is stretched on its picture. */
export function mapped(pos, tri, value) {
  const WAYS = [V(1, 0, 0), V(-1, 0, 0), V(0, 0, 1), V(0, 0, -1), V(0, 1, 0), V(0, -1, 0)], N = pos.map(() => V(0, 0, 0)), e = V(0, 0, 0), f = V(0, 0, 0);
  for (const t of tri) { e.subVectors(pos[t[1]], pos[t[0]]).cross(f.subVectors(pos[t[2]], pos[t[0]])); for (const k of t) N[k].add(e); } for (const x of N) x.normalize();
  const face = tri.map((t) => N[t[0]].clone().add(N[t[1]]).add(N[t[2]]).normalize()), byEdge = new Map(), next = tri.map(() => []);
  tri.forEach((t, i) => { for (let k = 0; k < 3; k++) { const a = t[k], b = t[(k + 1) % 3], id = a < b ? a * 65536 + b : b * 65536 + a, o = byEdge.get(id); if (o === undefined) byEdge.set(id, i); else { next[i].push(o); next[o].push(i); } } });
  let chart = face.map((x) => WAYS.reduce((best, w, k) => (x.dot(w) > x.dot(WAYS[best]) ? k : best), 0));
  for (let k = 0; k < 6; k++) chart = chart.map((c, i) => { const count = [0, 0, 0, 0, 0, 0]; count[c] = 0.9; for (const j of next[i]) count[chart[j]]++; const best = count.indexOf(Math.max(...count)); return face[i].dot(WAYS[best]) > 0.1 ? best : c; });
  // Crumbs join a neighbour.
  for (let round = 0; round < 5; round++) { const seen = new Int32Array(tri.length).fill(-1), size = []; for (let s = 0; s < tri.length; s++) { if (seen[s] >= 0) continue; const id = size.length, todo = [s]; let c = 0; seen[s] = id; for (let i; (i = todo.pop()) !== undefined;) { c++; for (const j of next[i]) if (seen[j] < 0 && chart[j] === chart[s]) { seen[j] = id; todo.push(j); } } size.push(c); } const was = chart.slice(); chart = chart.map((c, i) => { if (size[seen[i]] > 40) return c; let best = c, most = size[seen[i]]; for (const j of next[i]) if (was[j] !== c && size[seen[j]] > most && face[i].dot(WAYS[was[j]]) > 0.05) { most = size[seen[j]]; best = was[j]; } return best; }); }
  const at = new Map(), P = [], U = [], A = [], index = [], n = [];
  tri.forEach((t, i) => { for (const k of t) { const id = k * 6 + chart[i]; if (!at.has(id)) { const p = pos[k], w = chart[i]; at.set(id, P.length / 3); P.push(p.x, p.y, p.z); n.push(N[k].x, N[k].y, N[k].z); U.push(...(w < 2 ? [p.z, p.y] : w < 4 ? [p.x, p.y] : [p.x, p.z])); A.push(value[k], 0); } index.push(at.get(id)); } });
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(n, 3)); g.setIndex(index);
  return { g, uv: Float32Array.from(U), pat: Float32Array.from(A) };
}

/**
 * Clothes that lie close on the legs, in the place of ready ones that fit already: takes the bones and the listed shape keys of `from`
 * (<from>.glb in originals/new-cloth, else in public/models) and puts new shapes in. keys: { ShapeKey: (p, spike) => extra move of a point, on top of what the cloth there does }.
 */
export async function onLegwear(from, file, { temp, node, materials, spike, keys }) {
  const raw = path.join(temp, `${node}-raw.glb`), report = await writeShapes(raw, node, materials), n = openGlb(raw), f = openGlb(["art/character/control_rig/originals/new-cloth", "public/models"].map((d) => path.join(REPO, d, `${from}.glb`)).find((q) => fs.existsSync(q))), { g } = f, { world, was } = legwear(f);
  const back = world.clone().invert(), turnBack = new THREE.Matrix3().getNormalMatrix(back), old = g.meshes[g.nodes.find((q) => q.mesh != null).mesh], part = old.primitives[0], names = Object.keys(keys), J = f.acc(part.attributes.JOINTS_0), W = f.acc(part.attributes.WEIGHTS_0), shapes = names.map((name) => { const k = old.extras.targetNames.indexOf(name); return k < 0 ? null : f.acc(part.targets[k].POSITION); });
  const CELL = 0.05, cells = new Map(), key = (p, x = 0, y = 0, z = 0) => `${Math.floor(p.x / CELL) + x},${Math.floor(p.y / CELL) + y},${Math.floor(p.z / CELL) + z}`; was.forEach((p, i) => (cells.get(key(p)) || cells.set(key(p), []).get(key(p))).push(i));
  const nearest = (p) => { let best = -1, far = 9; for (let r = 1; best < 0 && r < 5; r++) for (let x = -r; x <= r; x++) for (let y = -r; y <= r; y++) for (let z = -r; z <= r; z++) for (const i of cells.get(key(p, x, y, z)) || []) { const d = was[i].distanceToSquared(p); if (d < far) { far = d; best = i; } } return best; };
  g.images = n.g.images.map(({ mimeType }, i) => ({ mimeType, name: `${node}_${i}` })); n.g.images.forEach(({ bufferView }, i) => { const v = n.g.bufferViews[bufferView]; f.swapPicture(i, n.bin.subarray(v.byteOffset, v.byteOffset + v.byteLength)); });
  Object.assign(g, { textures: n.g.textures, samplers: n.g.samplers, materials: n.g.materials }); for (const name of [...n.g.extensionsUsed, "KHR_mesh_quantization"]) for (const list of ["extensionsUsed", "extensionsRequired"]) if (!(g[list] ??= []).includes(name) && (list === "extensionsUsed" || /webp|meshopt|quant/.test(name))) g[list].push(name);
  old.primitives = n.g.meshes[0].primitives.map((q) => {
    const p = n.acc(q.attributes.POSITION), nor = n.acc(q.attributes.NORMAL), count = p.length / 3, P = new Float32Array(3 * count), N = new Int8Array(4 * count), joints = new Uint8Array(4 * count), weights = new Uint8Array(4 * count), moves = names.map(() => new Float32Array(3 * count)), e = V(0, 0, 0);
    for (let i = 0; i < count; i++) {
      const rest = V(p[3 * i], p[3 * i + 1], p[3 * i + 2]), here = fromRest(rest), on = spike?.(here), i0 = nearest(on?.root || here);
      rest.applyMatrix4(back).toArray(P, 3 * i); e.set(nor[3 * i], nor[3 * i + 1], nor[3 * i + 2]).applyMatrix3(turnBack).normalize(); N.set(e.toArray().map((x) => Math.round(x * 127)), 4 * i);
      let left = 255; const share = [0, 1, 2, 3].map((k) => [J[4 * i0 + k], W[4 * i0 + k]]).sort((a, b) => b[1] - a[1]); share.forEach(([j, w], k) => { const x = k === 3 ? 0 : Math.min(left, Math.round(255 * w)); joints[4 * i + k] = j; weights[4 * i + k] = x; left -= x; }); weights[4 * i] += left;
      names.forEach((name, k) => { const d = shapes[k] ? V(shapes[k][3 * i0], shapes[k][3 * i0 + 1], shapes[k][3 * i0 + 2]) : V(0, 0, 0), more = keys[name](here, on, d.length()); if (more) { const a = toRestPoint(here.clone().add(more)).applyMatrix4(back), b = toRestPoint(here).applyMatrix4(back); d.add(a.sub(b)); } moves[k].set(d.toArray().map((x) => Math.round(x * 8192) / 8192), 3 * i); });
    }
    return { attributes: { POSITION: f.add(P, "VEC3", { target: 34962, bounds: true }), NORMAL: f.add(N, "VEC3", { target: 34962, normalized: true, stride: 4 }), TEXCOORD_0: f.add(Float32Array.from(n.acc(q.attributes.TEXCOORD_0)), "VEC2", { target: 34962 }), JOINTS_0: f.add(joints, "VEC4", { target: 34962 }), WEIGHTS_0: f.add(weights, "VEC4", { target: 34962, normalized: true }) }, indices: f.add((count < 65536 ? Uint16Array : Uint32Array).from(n.acc(q.indices)), "SCALAR", { target: 34963 }), material: q.material, targets: moves.map((d) => ({ POSITION: f.add(d, "VEC3", { target: 34962, bounds: true }) })) };
  });
  old.weights = names.map(() => 0); old.extras = { targetNames: names }; old.name = node; g.nodes.find((q) => q.mesh != null).name = node; f.pack(file); return report;
}
/** The points of a legwear file in the units used here, and the way from its own space to the models' rest space. */
export function legwear(f) {
  const { g } = f, node = g.nodes.find((n) => n.mesh != null), skin = g.skins[node.skin], up = (i) => g.nodes.findIndex((n) => n.children?.includes(i)), at = (i) => { const n = g.nodes[i], m = n.matrix ? new THREE.Matrix4().fromArray(n.matrix) : new THREE.Matrix4().compose(new THREE.Vector3(...(n.translation || [0, 0, 0])), new THREE.Quaternion(...(n.rotation || [0, 0, 0, 1])), new THREE.Vector3(...(n.scale || [1, 1, 1]))); return up(i) < 0 ? m : at(up(i)).multiply(m); };
  const world = at(skin.joints[0]).multiply(new THREE.Matrix4().fromArray([...f.acc(skin.inverseBindMatrices)].slice(0, 16))), q = g.meshes[node.mesh].primitives[0], p = f.acc(q.attributes.POSITION), was = Array.from({ length: p.length / 3 }, (_, i) => fromRest(V(p[3 * i], p[3 * i + 1], p[3 * i + 2]).applyMatrix4(world)));
  return { world, was, index: [...f.acc(q.indices)] };
}

// ---- moving out of the way, and the file
/** Outwards round the body by k, straight back behind the shoulder blades (so a shield keeps its shape). */
export function outwards(k, up = 0) { return (p) => { const back = smooth(-0.12, -0.2, p.x); return V(p.x - 0.22, 0, p.z).normalize().multiplyScalar(k * (1 - back)).add(V(-k * back, up * smooth(0.88, 0.98, p.y) * (1 - back), 0)); }; }
/** For the points of loose parts smaller than `size` (a bead, a gem): the middle of their part. They move as a whole and keep their shape. */
export function middles(p, index, size) {
  const n = p.length / 3, up = Int32Array.from({ length: n }, (_, i) => i), root = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, at = new Map(), boxes = new Map();
  for (let i = 0; i < n; i++) { const id = [p[3 * i], p[3 * i + 1], p[3 * i + 2]].map((x) => Math.round(x * 2e4)).join(); if (at.has(id)) up[root(i)] = root(at.get(id)); else at.set(id, i); }
  for (let i = 0; i < index.length; i += 3) { up[root(index[i + 1])] = root(index[i]); up[root(index[i + 2])] = root(index[i]); }
  for (let i = 0; i < n; i++) { const r = root(i); if (!boxes.has(r)) boxes.set(r, new THREE.Box3()); boxes.get(r).expandByPoint(V(p[3 * i], p[3 * i + 1], p[3 * i + 2])); }
  return Array.from({ length: n }, (_, i) => { const b = boxes.get(root(i)), s = b.getSize(V(0, 0, 0)); return Math.max(s.x, s.y, s.z) < size ? b.getCenter(V(0, 0, 0)) : null; });
}
/** For `still`: 1 for places that belong to one of the shapes `body`, 0 for those of the shapes `arms` (whichever has the closest point). */
export function stays(body, arms) {
  const CELL = 0.02, cells = new Map(), cell = (p) => p.toArray().map((x) => Math.floor(x / CELL));
  for (const [list, k] of [[body, 1], [arms, 0]]) for (const s of list) { const a = s.g.attributes.position; for (let i = 0; i < a.count; i++) { const p = V(a.getX(i), a.getY(i), a.getZ(i)), id = cell(p).join(); (cells.get(id) || cells.set(id, []).get(id)).push({ p, k }); } }
  return (p) => { const [x, y, z] = cell(p); let d = 9, is = 0; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) for (const q of cells.get([x + a, y + b, z + c].join()) || []) { const e = q.p.distanceToSquared(p); if (e < d) { d = e; is = q.k; } } return is; };
}
/** Returns the new joints and weights of the parts it changed. */
function keepStill(f, still) {
  const { g } = f, fresh = new Map(), node = g.nodes.find((n) => n.skin != null), arm = g.skins[node.skin].joints.map((j) => /Bone_01[123678]/.test(g.nodes[j].name)), all = g.meshes[node.mesh].primitives.map((q) => ({ q, p: f.acc(q.attributes.POSITION), j: f.acc(q.attributes.JOINTS_0), w: f.acc(q.attributes.WEIGHTS_0) }));
  const share = ({ j, w }, i) => [0, 1, 2, 3].reduce((s, k) => s + (arm[j[4 * i + k]] ? w[4 * i + k] : 0), 0), givers = []; for (const a of all) for (let i = 0; i < a.p.length / 3; i += 2) if (share(a, i) < 0.02) { const p = V(a.p[3 * i], a.p[3 * i + 1], a.p[3 * i + 2]); if (still(fromRest(p)) > 0) givers.push({ p, a, i }); }
  for (const a of all) {
    const n = a.p.length / 3, joints = Uint8Array.from(a.j), weights = new Uint8Array(4 * n), known = new Map(); let changed = false;
    for (let i = 0; i < n; i++) {
      const p = V(a.p[3 * i], a.p[3 * i + 1], a.p[3 * i + 2]), k = share(a, i) > 0.005 ? still(fromRest(p)) : 0, mix = new Map(), add = (from, at, much) => { for (let c = 0; c < 4; c++) if (from.w[4 * at + c] * much > 0) mix.set(from.j[4 * at + c], (mix.get(from.j[4 * at + c]) || 0) + from.w[4 * at + c] * much); };
      add(a, i, 1 - k); if (k > 0) { const id = p.toArray().map((x) => Math.round(x * 100)).join(); if (!known.has(id)) known.set(id, givers.reduce((b, x) => { const d = x.p.distanceToSquared(p); return d < b.d ? { d, x } : b; }, { d: 9 }).x); add(known.get(id).a, known.get(id).i, k); changed = true; }
      const l = [...mix].sort((x, y) => y[1] - x[1]).slice(0, 4), sum = l.reduce((x, y) => x + y[1], 0); let left = 255; l.forEach(([j, w], c) => { const x = Math.min(left, Math.round((255 * w) / sum)); joints[4 * i + c] = j; weights[4 * i + c] = x; left -= x; }); weights[4 * i] += left;
    }
    if (changed) { fresh.set(a.q, { p: a.p, j: joints, w: Array.from(weights, (x) => x / 255) }); a.q.attributes.JOINTS_0 = f.add(joints, "VEC4", { target: 34962 }); a.q.attributes.WEIGHTS_0 = f.add(weights, "VEC4", { target: 34962, normalized: true }); }
  }
  return fresh;
}
/**
 * Spikes go with the cloth they grow on, never with an arm that happens to be near their tip.
 * parts: the spikes' materials, cloth: the cloth's, find: onSpike(...) of the spikes; where it says false, nothing changes.
 * still(p): how much (0 to 1) a place of the item stays with the body when an arm next to it is lifted (a hem that swings out).
 * Only still, without parts: nothing but that.
 */
function rootSpikes(f, { parts, cloth, find, still }) {
  const { g } = f, fresh = still ? keepStill(f, still) : new Map(); if (!parts) return; const named = (way) => g.meshes.flatMap((m) => m.primitives).filter((q) => way.test(g.materials[q.material].name)), read = (q) => fresh.get(q) || ({ p: f.acc(q.attributes.POSITION), j: f.acc(q.attributes.JOINTS_0), w: f.acc(q.attributes.WEIGHTS_0) }), base = named(cloth).map(read);
  const CELL = 0.03, cells = new Map(), key = (x, y, z) => `${x},${y},${z}`, cell = (p) => p.toArray().map((x) => Math.floor(x / CELL)); base.forEach((b, k) => { for (let i = 0; i < b.p.length / 3; i++) { const p = V(b.p[3 * i], b.p[3 * i + 1], b.p[3 * i + 2]), id = key(...cell(p)); (cells.get(id) || cells.set(id, []).get(id)).push({ p, k, i }); } });
  const nearest = (p) => { const [x, y, z] = cell(p); let best = null, far = 9; for (let r = 1; !best && r < 6; r++) for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) for (let c = -r; c <= r; c++) for (const q of cells.get(key(x + a, y + b, z + c)) || []) { const d = q.p.distanceToSquared(p); if (d < far) { far = d; best = q; } } return best; };
  for (const q of named(parts)) {
    const own = read(q), { p } = own, n = p.length / 3, joints = new Uint8Array(4 * n), weights = new Uint8Array(4 * n);
    for (let i = 0; i < n; i++) { const here = V(p[3 * i], p[3 * i + 1], p[3 * i + 2]), hit = find(fromRest(here), g.materials[q.material].name), from = hit === false ? { i } : nearest(hit && hit.down.length() > 0.008 ? toRestPoint(hit.root) : here), { j, w } = hit === false ? own : base[from.k]; for (let k = 0; k < 4; k++) { joints[4 * i + k] = j[4 * from.i + k]; weights[4 * i + k] = Math.round(w[4 * from.i + k] * 255); } weights[4 * i] += 255 - (weights[4 * i] + weights[4 * i + 1] + weights[4 * i + 2] + weights[4 * i + 3]); }
    q.attributes.JOINTS_0 = f.add(joints, "VEC4", { target: 34962 }); q.attributes.WEIGHTS_0 = f.add(weights, "VEC4", { target: 34962, normalized: true });
  }
}
/** A stiff shell on each shoulder (wide shoulder pads): every point of it moves the same way, `share` of it with the arm and the rest with the body, so that it neither bends nor swings into the head. */
function rideAlong(f, { share }) {
  const { g } = f, node = g.nodes.find((n) => n.skin != null), names = g.skins[node.skin].joints.map((j) => g.nodes[j].name), isArm = names.map((n) => /Bone_01[123678]/.test(n)), sums = { 1: [new Map(), new Map()], "-1": [new Map(), new Map()] }, list = g.meshes.flatMap((m) => m.primitives).map((q) => ({ q, p: f.acc(q.attributes.POSITION), j: f.acc(q.attributes.JOINTS_0), w: f.acc(q.attributes.WEIGHTS_0) })), side_ = (p, i) => (fromRest(V(p[3 * i], p[3 * i + 1], p[3 * i + 2])).z > 0 ? 1 : -1);
  for (const { p, j, w } of list) for (let i = 0; i < p.length / 3; i++) for (let k = 0; k < 4; k++) { const b = j[4 * i + k], x = w[4 * i + k]; if (x > 0) { const m = sums[side_(p, i)][isArm[b] ? 0 : 1]; m.set(b, (m.get(b) || 0) + x); } }
  const whole = Object.fromEntries(Object.entries(sums).map(([m, two]) => { const all = two.flatMap((map, k) => { const l = [...map].sort((a, b) => b[1] - a[1]).slice(0, 2), n = l.reduce((a, x) => a + x[1], 0) || 1; return l.map(([b, x]) => [b, (x / n) * (k ? 1 - share : share)]); }), w = all.map((x) => Math.round(255 * x[1])); w[0] += 255 - w.reduce((a, b) => a + b, 0); return [m, { j: all.map((x) => x[0]), w }]; }));
  for (const { q, p } of list) { const n = p.length / 3, joints = new Uint8Array(4 * n), weights = new Uint8Array(4 * n); for (let i = 0; i < n; i++) { const { j, w } = whole[side_(p, i)]; for (let k = 0; k < j.length; k++) { joints[4 * i + k] = j[k]; weights[4 * i + k] = w[k]; } } q.attributes.JOINTS_0 = f.add(joints, "VEC4", { target: 34962 }); q.attributes.WEIGHTS_0 = f.add(weights, "VEC4", { target: 34962, normalized: true }); }
}
/** Gold that shines, room for clothes underneath, small normals, and everything packed. */
export function finish(from, to, materials, { morphs = {}, swing, whole, rooted, lies, still, ride, asOne, joined } = {}) {
  const f = openGlb(from), { g } = f, names = Object.keys(morphs);
  if (rooted) rootSpikes(f, rooted); if (ride) rideAlong(f, ride);
  for (const name of ["EXT_meshopt_compression", "KHR_mesh_quantization"]) for (const list of ["extensionsUsed", "extensionsRequired"]) if (!(g[list] ??= []).includes(name)) g[list].push(name);
  for (const m of g.materials) if (materials[m.name]?.metal) m.pbrMetallicRoughness.metallicFactor = materials[m.name].metal;
  for (const m of g.materials) if (materials[m.name]?.art?.cut) { m.alphaMode = "MASK"; m.alphaCutoff = materials[m.name].art.cut; } // lace: real holes
  for (const m of g.materials) if (materials[m.name]?.glitter) { if (!materials[m.name].glitter.whole) { m.alphaMode = "BLEND"; delete m.alphaCutoff; } m.extras = { ...m.extras, glitter: materials[m.name].glitter }; } // sheer lace with glitter (snow360Glitter.js)
  for (const m of g.materials) if (materials[m.name]?.across) m.extras = { ...m.extras, band: materials[m.name].across }; // a round seam or strap on a sleeve: everything across it moves alike, and the cloth beside it goes along (holdBands in snow360ClothesFit.js)
  for (const m of g.materials) if (materials[m.name]?.foil) { if (materials[m.name].foil.clear) m.alphaMode = "BLEND"; m.extras = { ...m.extras, foil: materials[m.name].foil }; } // rainbow foil (snow360Foil.js)
  for (const m of g.materials) if (materials[m.name]?.glow) { m.emissiveFactor = [1, 1, 1].map(() => materials[m.name].glow); m.emissiveTexture = { ...m.pbrMetallicRoughness.baseColorTexture }; } // neon: it glows a little in its own colours
  for (const m of g.materials) if (materials[m.name]?.neon) m.extras = { ...m.extras, neon: materials[m.name].neon }; // neon light (snow360Neon.js)
  for (const m of g.materials) if (materials[m.name]?.solid) { m.alphaMode = "BLEND"; m.pbrMetallicRoughness.baseColorFactor = [1, 1, 1, materials[m.name].solid]; } // glass: how much it hides
  for (const m of g.materials) if (materials[m.name]?.gel) m.extras = { ...m.extras, gel: materials[m.name].gel }; // thick clear gel (snow360Gel.js)
  for (const mesh of g.meshes) {
    for (const q of mesh.primitives) {
      const p = f.acc(q.attributes.POSITION), n = f.acc(q.attributes.NORMAL), uv = f.acc(q.attributes.TEXCOORD_0), count = p.length / 3, small = new Int8Array(count * 4);
      for (let i = 0; i < count; i++) for (let k = 0; k < 3; k++) small[4 * i + k] = Math.round(n[3 * i + k] * 127);
      q.attributes.NORMAL = f.add(small, "VEC3", { target: 34962, normalized: true, stride: 4 }); q.attributes.TEXCOORD_0 = f.add(Float32Array.from(uv), "VEC2", { target: 34962 });
      if (q.attributes.COLOR_0 != null && materials[g.materials[q.material].name]?.bright) q.attributes.COLOR_0 = f.add(Float32Array.from(f.acc(q.attributes.COLOR_0)), "VEC3", { target: 34962 }); // brighter than 1, for cloth with a dark picture
      else if (q.attributes.COLOR_0 != null) { const c = f.acc(q.attributes.COLOR_0), t = new Uint8Array(4 * count).fill(255); for (let i = 0; i < count; i++) for (let k = 0; k < 3; k++) t[4 * i + k] = Math.round(255 * clamp(c[3 * i + k])); q.attributes.COLOR_0 = f.add(t, "VEC3", { target: 34962, normalized: true, stride: 4 }); }
      const swings = !!swing?.parts.test(g.materials[q.material].name), middle = whole && (!swing || g.materials[q.material].name.match(/_(Gold|Gems)$/)) && middles(p, f.acc(q.indices), whole / SCALE);
      if (names.length) q.targets = names.map((name) => { const d = new Float32Array(3 * count); for (let i = 0; i < count; i++) { const m = morphs[name](fromRest(middle?.[i] || V(p[3 * i], p[3 * i + 1], p[3 * i + 2])), swings); d.set([-m.z / SCALE, m.y / SCALE, m.x / SCALE].map((v) => Math.round(v * 8192) / 8192 /* a tenth of a millimetre: packs much smaller */), 3 * i); } return { POSITION: f.add(d, "VEC3", { target: 34962, bounds: true }) }; });
    }
    if (names.length) { mesh.weights = names.map(() => 0); mesh.extras = { ...mesh.extras, targetNames: names }; }
  }
  if (swing) addSwing(f, swing);
  if (lies) addLying(f, lies);
  if (still) addStill(f, still);
  if (asOne) moveAsOne(f, asOne);
  if (joined) moveJoined(f, joined);
  f.pack(to);
}
/**
 * A round seam that stays sewn while the arm moves: of(p) says { ring, at, much }: on which seam a point lies, how far round it (0 to 1)
 * and how much it belongs to it (0 to 1). Everything at one place of a seam (both cloths, the piping, the stitches) then moves in the same way,
 * and neighbouring places move nearly alike, so that the seam neither opens nor jumps where the arm meets the tummy.
 */
function moveJoined(f, { of, places = 64, soft = 6 }) {
  const { g } = f, list = g.meshes.flatMap((m) => m.primitives).map((q) => ({ q, p: f.acc(q.attributes.POSITION), j: f.acc(q.attributes.JOINTS_0), w: f.acc(q.attributes.WEIGHTS_0) })), rings = new Map(), empty = () => Array.from({ length: places }, () => new Map());
  const put = (to, from, k) => { for (const [j, w] of from) if (w * k > 0) to.set(j, (to.get(j) || 0) + w * k); }, whole = (m) => { const n = [...m.values()].reduce((a, b) => a + b, 0); return new Map([...m].map(([j, w]) => [j, w / n])); }, own = (a, i) => [0, 1, 2, 3].map((k) => [a.j[4 * i + k], a.w[4 * i + k]]);
  for (const a of list) { a.of = Array.from({ length: a.p.length / 3 }, (_, i) => of(fromRest(V(a.p[3 * i], a.p[3 * i + 1], a.p[3 * i + 2])))); a.of.forEach((h, i) => { if (!(h?.much > 0)) return; const ring = rings.get(h.ring) || rings.set(h.ring, empty()).get(h.ring); put(ring[Math.floor(h.at * places) % places], own(a, i), h.much); }); }
  for (const [name, ring] of rings) {
    let now = ring.map((m, i) => { for (let k = 0; k < places / 2 && !m.size; k++) m = ring[(i + k) % places].size ? ring[(i + k) % places] : ring[(i - k + places) % places]; return whole(m); });
    for (let k = 0; k < soft; k++) now = now.map((m, i) => { const out = new Map(); put(out, m, 0.5); put(out, now[(i + 1) % places], 0.25); put(out, now[(i + places - 1) % places], 0.25); return out; });
    rings.set(name, now);
  }
  for (const { q, p, j, w, of: on } of list) {
    if (!on.some((h) => h?.much > 0)) continue; const n = p.length / 3, J = new Uint8Array(4 * n), W = new Uint8Array(4 * n);
    for (let i = 0; i < n; i++) {
      const mix = new Map(), h = on[i], much = h?.much || 0; put(mix, own({ j, w }, i), 1 - much);
      if (much > 0) { const ring = rings.get(h.ring), x = (((h.at * places - 0.5) % places) + places) % places, a = Math.floor(x); put(mix, ring[a % places], much * (1 - x + a)); put(mix, ring[(a + 1) % places], much * (x - a)); }
      const l = [...mix].sort((a, b) => b[1] - a[1]).slice(0, 4), sum = l.reduce((a, x) => a + x[1], 0); let left = 255; l.forEach(([b, x], k) => { const v = Math.min(left, Math.round((255 * x) / sum)); J[4 * i + k] = b; W[4 * i + k] = v; left -= v; }); W[4 * i] += left;
    }
    q.attributes.JOINTS_0 = f.add(J, "VEC4", { target: 34962 }); q.attributes.WEIGHTS_0 = f.add(W, "VEC4", { target: 34962, normalized: true });
  }
}
/** Loose things that keep their shape (a bow of laces): asOne(p, material) says to which thing a point belongs (any name, or nothing); all points of a thing then move in the same way, as they do on average. */
function moveAsOne(f, asOne) {
  const { g } = f, list = g.meshes.flatMap((m) => m.primitives).map((q) => ({ q, p: f.acc(q.attributes.POSITION), j: f.acc(q.attributes.JOINTS_0), w: f.acc(q.attributes.WEIGHTS_0) })), sums = new Map();
  for (const a of list) { a.of = Array.from({ length: a.p.length / 3 }, (_, i) => asOne(fromRest(V(a.p[3 * i], a.p[3 * i + 1], a.p[3 * i + 2])), g.materials[a.q.material].name) || null); a.of.forEach((id, i) => { if (!id) return; const m = sums.get(id) || sums.set(id, new Map()).get(id); for (let k = 0; k < 4; k++) if (a.w[4 * i + k] > 0) m.set(a.j[4 * i + k], (m.get(a.j[4 * i + k]) || 0) + a.w[4 * i + k]); }); }
  const one = new Map([...sums].map(([id, m]) => { const l = [...m].sort((a, b) => b[1] - a[1]).slice(0, 4), n = l.reduce((a, x) => a + x[1], 0), w = l.map((x) => Math.round((255 * x[1]) / n)); w[0] += 255 - w.reduce((a, b) => a + b, 0); return [id, { j: l.map((x) => x[0]), w }]; }));
  for (const { q, p, j, w, of } of list) {
    if (!of.some(Boolean)) continue; const n = p.length / 3, J = Uint8Array.from(j), W = new Uint8Array(4 * n);
    for (let i = 0; i < n; i++) { const x = of[i] && one.get(of[i]); if (x) for (let k = 0; k < 4; k++) { J[4 * i + k] = x.j[k] ?? 0; W[4 * i + k] = x.w[k] ?? 0; } else { for (let k = 0; k < 4; k++) W[4 * i + k] = Math.round(255 * w[4 * i + k]); W[4 * i] += 255 - (W[4 * i] + W[4 * i + 1] + W[4 * i + 2] + W[4 * i + 3]); } }
    q.attributes.JOINTS_0 = f.add(J, "VEC4", { target: 34962 }); q.attributes.WEIGHTS_0 = f.add(W, "VEC4", { target: 34962, normalized: true });
  }
}
/**
 * Parts that stay stiff with one bone, whatever the game's own weights do there: toe caps keep their shape while the shin leans over them.
 * pieces: [{ name, bone, at (a place inside), share(p, material) }], share: 0..1, how much a point belongs to it; the rest moves as before.
 */
export function addStill(f, pieces) {
  const { g } = f, skins = g.nodes.filter((n) => n.mesh != null).map((n) => [g.skins[n.skin], g.meshes[n.mesh]]);
  const world = (i) => { const up = g.nodes.findIndex((n) => n.children?.includes(i)), n = g.nodes[i], m = new THREE.Matrix4().compose(V(...(n.translation || [0, 0, 0])), new THREE.Quaternion(...(n.rotation || [0, 0, 0, 1])), V(...(n.scale || [1, 1, 1]))); return up < 0 ? m : world(up).multiply(m); };
  for (const [skin, mesh] of skins) {
    const first = skin.joints.length, inverse = [...f.acc(skin.inverseBindMatrices)];
    for (const { name, bone, at } of pieces) {
      const parent = skin.joints.find((j) => g.nodes[j].name === bone), here = new THREE.Matrix4().setPosition(toRestPoint(at)), t = V(0, 0, 0), r = new THREE.Quaternion(), s = V(0, 0, 0); world(parent).invert().multiply(here).decompose(t, r, s);
      const id = g.nodes.push({ name: `Sway_${name}_0`, translation: t.toArray(), rotation: r.toArray(), scale: s.toArray() }) - 1; (g.nodes[parent].children ??= []).push(id); skin.joints.push(id); inverse.push(...here.clone().invert().toArray());
    }
    skin.inverseBindMatrices = f.add(Float32Array.from(inverse), "MAT4");
    for (const q of mesh.primitives) {
      const p = f.acc(q.attributes.POSITION), j = f.acc(q.attributes.JOINTS_0), w = f.acc(q.attributes.WEIGHTS_0), n = p.length / 3, J = new Uint8Array(4 * n), W = new Uint8Array(4 * n), material = g.materials[q.material].name;
      for (let i = 0; i < n; i++) {
        const here = fromRest(V(p[3 * i], p[3 * i + 1], p[3 * i + 2])), parts = pieces.map(({ share }, k) => [first + k, share(here, material)]), stiff = Math.min(1, parts.reduce((a, [, x]) => a + x, 0)), list = parts; for (let k = 0; k < 4; k++) list.push([j[4 * i + k], w[4 * i + k] * (1 - stiff)]);
        const top = list.filter(([, x]) => x > 0.002).sort((a, b) => b[1] - a[1]).slice(0, 4), sum = top.reduce((a, [, x]) => a + x, 0); let left = 255;
        top.forEach(([b, x], k) => { const y = Math.min(left, Math.round((255 * x) / sum)); J[4 * i + k] = b; W[4 * i + k] = y; left -= y; }); W[4 * i] += left;
      }
      q.attributes.JOINTS_0 = f.add(J, "VEC4", { target: 34962 }); q.attributes.WEIGHTS_0 = f.add(W, "VEC4", { target: 34962, normalized: true });
    }
  }
}
/**
 * A garland that lies on the clothes, cut into stiff pieces (snow360Garland.js), each with a bone of its own that hangs from the chest.
 * pieces: [{ at (a frame: x along the garland, y up, z out from the body), feet: [{ p, hold }] (places on the cloth beneath), tips: [p] (its outermost places) }], hold(p) says
 * which pieces a point belongs to: [[number, how much 0..1], ...]. loose: how close the cloth may come to it, in metres.
 */
export function addLying(f, { name, pieces, hold, loose = 0, bone: hangsFrom = "Bone_008" }) {
  const { g } = f, skin = g.skins[g.nodes.find((n) => n.mesh != null).skin], chest = skin.joints.find((j) => g.nodes[j].name === hangsFrom), inverse = [...f.acc(skin.inverseBindMatrices)], first = skin.joints.length, turned = (d) => V(-d.z, d.y, d.x), short = (x) => Math.round(x * 1e4) / 1e4;
  const world = (i) => { const up = g.nodes.findIndex((n) => n.children?.includes(i)), n = g.nodes[i], m = new THREE.Matrix4().compose(V(...(n.translation || [0, 0, 0])), new THREE.Quaternion(...(n.rotation || [0, 0, 0, 1])), V(...(n.scale || [1, 1, 1]))); return up < 0 ? m : world(up).multiply(m); }, from = world(chest).invert();
  pieces.forEach(({ at, feet, tips = [] }, k) => {
    const [x, y, z] = [0, 1, 2].map((c) => turned(V(0, 0, 0).setFromMatrixColumn(at, c)).normalize()), here = new THREE.Matrix4().makeBasis(x, y, z).setPosition(toRestPoint(V(0, 0, 0).setFromMatrixPosition(at))), back = here.clone().invert(), t = V(0, 0, 0), r = new THREE.Quaternion(), s = V(0, 0, 0); from.clone().multiply(here).decompose(t, r, s);
    const id = g.nodes.push({ name: `Sway_${name}${k}_0`, translation: t.toArray(), rotation: r.toArray(), extras: { snow360Sway: JSON.stringify({ lies: { feet: feet.map(({ p, hold }) => [...toRestPoint(p).applyMatrix4(back).toArray().map(short), hold]), tips: tips.map((p) => toRestPoint(p).applyMatrix4(back).toArray().map(short)), loose } }) } }) - 1;
    (g.nodes[chest].children ??= []).push(id); skin.joints.push(id); inverse.push(...back.toArray());
  });
  skin.inverseBindMatrices = f.add(Float32Array.from(inverse), "MAT4");
  for (const q of g.meshes.flatMap((m) => m.primitives)) {
    const p = f.acc(q.attributes.POSITION), n = p.length / 3, J = new Uint8Array(4 * n), W = new Uint8Array(4 * n);
    for (let i = 0; i < n; i++) { let left = 255; const list = hold(fromRest(V(p[3 * i], p[3 * i + 1], p[3 * i + 2])), g.materials[q.material].name).sort((a, b) => b[1] - a[1]); list.forEach(([k, w], c) => { const x = Math.min(left, Math.round(255 * w)); J[4 * i + c] = first + k; W[4 * i + c] = x; left -= x; }); W[4 * i] += left; }
    q.attributes.JOINTS_0 = f.add(J, "VEC4", { target: 34962 }); q.attributes.WEIGHTS_0 = f.add(W, "VEC4", { target: 34962, normalized: true });
  }
}
/**
 * The parts named in `parts` become a mesh of their own that hangs from the head (or `bone`) on a chain of Sway_ bones (snow360HairSway.js).
 * A cape hangs on several: `lines` side by side, and across(p) says between which two a point lies (0 = on the first).
 * Different things that swing by themselves: `chains` [{ name, line, settings }], and hold(p) says what a point hangs from: [[number of the
 * chain, how much 0..1, how far down the chain 0..1 (if not simply the nearest place)], ...]; the rest of it stays with the head. A chain with a `bone` of its own hangs from that one (ribbons on both arms).
 * A skirt: `skirt` { top, count, settings }, see skirtChains; or { chains, hold } made for it: what does not hang from them keeps its own bones.
 */
export function addSwing(f, { name, parts, line, lines = [line], across = () => 0, settings, bone: hangsFrom = "Bone_015", stiff = false, chains: own_, hold, skirt }) {
  const { g } = f, node = g.nodes.find((n) => n.mesh != null), mesh = g.meshes[node.mesh], skin = g.skins[node.skin], own = mesh.primitives.filter((q) => parts.test(g.materials[q.material].name)), head = skin.joints.find((j) => g.nodes[j].name === hangsFrom);
  const world = (i) => { const up = g.nodes.findIndex((n) => n.children?.includes(i)), n = g.nodes[i], m = new THREE.Matrix4().compose(new THREE.Vector3(...(n.translation || [0, 0, 0])), new THREE.Quaternion(...(n.rotation || [0, 0, 0, 1])), new THREE.Vector3(...(n.scale || [1, 1, 1]))); return up < 0 ? m : world(up).multiply(m); };
  if (skirt?.chains) ({ chains: own_, hold } = skirt); else if (skirt) ({ chains: own_, hold } = skirtChains(own.map((q) => ({ p: f.acc(q.attributes.POSITION), index: f.acc(q.indices) })), skirt));
  const COUNT = stiff ? 2 : 4, LAST = skirt ? COUNT - 1 : COUNT /* a skirt's last joint sits on its hem */, inverse = [...f.acc(skin.inverseBindMatrices)], joints = [...skin.joints], first = joints.length, headJoint = joints.indexOf(head);
  const holders = [], chains = (own_ || lines.map((l, c) => ({ name: `${name}${lines.length > 1 ? c : ""}`, line: l, settings }))).map(({ name, line, settings, bone: own }) => {
    const holder = own ? skin.joints.find((j) => g.nodes[j].name === own) : head; holders.push(joints.indexOf(holder));
    const curve = new THREE.CatmullRomCurve3(line.map(toRestPoint), false, "centripetal"); let parent = holder, from = world(holder);
    for (let i = 0; i < COUNT; i++) {
      const here = new THREE.Matrix4().setPosition(curve.getPointAt(i / LAST)), t = new THREE.Vector3(), r = new THREE.Quaternion(), s = new THREE.Vector3(); from.clone().invert().multiply(here).decompose(t, r, s);
      const id = g.nodes.push({ name: `Sway_${name}_${i}`, translation: t.toArray(), rotation: r.toArray(), scale: s.toArray(), ...(i ? {} : { extras: { snow360Sway: JSON.stringify(settings) } }) }) - 1;
      (g.nodes[parent].children ??= []).push(id); joints.push(id); inverse.push(...here.clone().invert().toArray()); parent = id; from = here;
    }
    return Array.from({ length: 81 }, (_, i) => curve.getPointAt(i / 80));
  });
  const both = g.skins.push({ joints, inverseBindMatrices: f.add(Float32Array.from(inverse), "MAT4") }) - 1, P = new THREE.Vector3();
  for (const q of own) {
    const p = f.acc(q.attributes.POSITION), n = p.length / 3, J = new Uint8Array(4 * n), W = new Uint8Array(4 * n), ownJ = skirt?.chains && f.acc(q.attributes.JOINTS_0), ownW = skirt?.chains && f.acc(q.attributes.WEIGHTS_0);
    for (let i = 0; i < n; i++) {
      if (stiff) { J[4 * i] = first; W[4 * i] = 255; continue; }
      P.set(p[3 * i], p[3 * i + 1], p[3 * i + 2]); const share = new Map(), beside = lines.length > 1 ? clamp(across(fromRest(P)), 0, lines.length - 1) : 0, c = Math.min(Math.max(0, lines.length - 2), Math.floor(beside));
      const hung = hold ? hold(fromRest(P)) : [[c, 1 - beside + c], [c + 1, beside - c]]; if (hung.some(([, w]) => !(w >= 0))) throw new Error(`${name}: no share for the point ${P.toArray()}`); if (hold) { const rest = Math.max(0, 1 - hung.reduce((a, [, w]) => a + w, 0)), own = ownJ ? smooth(0.6, 1, rest) : 0; share.set(headJoint, rest * (1 - own)); if (own) for (let k = 0; k < 4; k++) share.set(ownJ[4 * i + k], (share.get(ownJ[4 * i + k]) || 0) + rest * own * ownW[4 * i + k]); }
      for (const [chain, part, along] of hung) {
        if (part < 0.002) continue;
        let best = along ?? 0, near = 9; if (along === undefined) chains[chain].forEach((d, k) => { const e = d.distanceTo(P); if (e < near) { near = e; best = k / 80; } });
        const x = best * LAST - 0.5, a = Math.floor(x), k = smooth(0, 1, x - a), bone = (b) => (b < 0 ? holders[chain] : first + chain * COUNT + Math.min(LAST - 1, b));
        for (const [b, w] of [[bone(a), 1 - k], [bone(a + 1), k]]) share.set(b, (share.get(b) || 0) + w * part);
      }
      const list = [...share].filter(([, w]) => w > 0.002).sort((a, b) => b[1] - a[1]).slice(0, 4), sum = list.reduce((a, [, w]) => a + w, 0); let left = 255;
      list.forEach(([b, w], k) => { const x = Math.min(left, Math.round((255 * w) / sum)); J[4 * i + k] = b; W[4 * i + k] = x; left -= x; }); W[4 * i] += left;
    }
    q.attributes.JOINTS_0 = f.add(J, "VEC4", { target: 34962 }); q.attributes.WEIGHTS_0 = f.add(W, "VEC4", { target: 34962, normalized: true });
  }
  mesh.primitives = mesh.primitives.filter((q) => !own.includes(q)); const id = g.nodes.push({ name: `${node.name}_${name}`, mesh: g.meshes.push({ name: `${node.name}_${name}`, primitives: own, ...(mesh.weights && { weights: [...mesh.weights], extras: { ...mesh.extras } }) }) - 1, skin: both }) - 1; g.nodes.find((n) => n.children?.includes(g.nodes.indexOf(node))).children.push(id);
}
/**
 * The chains of a skirt, for addSwing: `count` of them around it, from the height `top` down to the hem along the inside of its innermost cloth, so
 * that legs and shoes can push it from within (snow360SkirtRoom.js). What lies at the same place around and at the same height hangs from the
 * same bones, however far out: frills, ribbons and bows stay on each other. Everything in kit units; parts: [{ p, index }] at rest.
 */
export function skirtChains(parts, { top, count = 8, settings }) {
  const all = parts.map(({ p, index }) => { const g = new THREE.BufferGeometry(), q = new Float32Array(p.length); for (let i = 0; i < p.length; i += 3) fromRest(V(p[i], p[i + 1], p[i + 2])).toArray(q, i); g.setAttribute("position", new THREE.BufferAttribute(q, 3)); g.setIndex([...index]); return new MeshBVH(g); });
  const ray = new THREE.Ray(), inner = (y, t) => { ray.origin.set(C, y, 0); ray.direction.copy(way(t)); return Math.min(...all.map((bvh) => bvh.raycastFirst(ray, THREE.DoubleSide)?.distance ?? 9)); }, each = TAU / count, STEPS = 24;
  const chains = Array.from({ length: count }, (_, c) => {
    const ring = (y) => Array.from({ length: 9 }, (_, k) => inner(y, (c + (k - 4) / 8) * each)).filter((r) => r < 9); let hem = top; while (hem > 0.02 && ring(hem - 0.01).length > 6) hem -= 0.01;
    const line = []; for (let i = 0; i <= STEPS; i++) { const y = lerp(top, hem, i / STEPS), r = Math.min(...ring(y)); line.push([y, r]); }
    for (let i = STEPS - 1; i >= 0; i--) line[i][1] = Math.min(line[i][1], line[i + 1][1]); // never wider above than below
    const soft = line.map(([y], i) => { const l = [-2, -1, 0, 1, 2].map((d) => line[Math.min(STEPS, Math.max(0, i + d))][1]); return [y, l.reduce((a, b) => a + b, 0) / 5]; });
    return { name: `Skirt${c}`, settings, line: soft.map(([y, r]) => V(C, y, 0).addScaledVector(way(c * each), r)), hem };
  });
  // How far down a chain a height is, by the length of the line.
  const down = chains.map(({ line }) => { const far = [0]; for (let i = 1; i < line.length; i++) far.push(far[i - 1] + line[i].distanceTo(line[i - 1])); return (y) => { if (y >= line[0].y) return 0; if (y <= line.at(-1).y) return 1; let i = 0; while (line[i + 1].y > y) i++; return lerp(far[i], far[i + 1], (line[i].y - y) / (line[i].y - line[i + 1].y)) / far.at(-1); }; });
  const hold = (p) => { const x = ((((Math.atan2(p.z, p.x - C) / each) % count) + count) % count), a = Math.floor(x) % count, b = (a + 1) % count, share = smooth(top + 0.05, top - 0.03, p.y); return [[a, (1 - (x - Math.floor(x))) * share, down[a](p.y)], [b, (x - Math.floor(x)) * share, down[b](p.y)]]; };
  return { chains, hold };
}
export const toRestPoint = (p) => V(-p.z / SCALE, p.y / SCALE, (p.x - 0.16) / SCALE);

/**
 * A piece of the user's model, already in the friend's size, cut into cloths and laid flat (art/wardrobe_shapes/<file>, made by from_model/).
 * Gives one shape for each cloth: { 0: black, 1: white, ... }; their uv are units on the cloth, v running down along the threads.
 */
export function modelOf(file) {
  const b = fs.readFileSync(path.join(REPO, "art/wardrobe_shapes", file)), n = b.readUInt32LE(0), t = b.readUInt32LE(4), f = Array.from({ length: 10 }, (_, i) => b.readFloatLE(8 + 4 * i)); let at = 48;
  const part = (K, count) => { const a = new K(b.buffer.slice(b.byteOffset + at, b.byteOffset + at + count * K.BYTES_PER_ELEMENT)); at += count * K.BYTES_PER_ELEMENT; return a; }, P = part(Uint16Array, 3 * n), U = part(Uint16Array, 2 * n), N = part(Int8Array, 3 * n), L = part(Uint8Array, t); at += at % 2; const T = part(Uint16Array, 3 * t), cloths = {};
  for (const l of new Set(L)) {
    const to = new Map(), pos = [], nor = [], uv = [], index = [];
    for (let i = 0; i < t; i++) if (L[i] === l) for (let k = 0; k < 3; k++) { const v = T[3 * i + k]; if (!to.has(v)) { to.set(v, to.size); for (let c = 0; c < 3; c++) { pos.push(f[c] + (P[3 * v + c] / 65535) * f[3 + c]); nor.push(N[3 * v + c] / 127); } for (let c = 0; c < 2; c++) uv.push(f[6 + c] + (U[2 * v + c] / 65535) * f[8 + c]); } index.push(to.get(v)); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(index); g.normalizeNormals(); cloths[l] = { g, uv: Float32Array.from(uv), pat: Float32Array.from(uv) };
  }
  return cloths;
}
/** Puts a fabric on cloths of modelOf(). */
export function laid(cloth, shapes, { scale = 1, turn = false } = {}) { for (const s of shapes) for (let i = 0; i < s.uv.length; i += 2) { const u = s.uv[i] / scale, v = s.uv[i + 1] / scale; s.uv[i] = (turn ? v : u) / cloth.wide; s.uv[i + 1] = (turn ? -u : v) / cloth.tall; } return shapes; }

/** The same shapes with fewer triangles where they are flat; every point that stays keeps its place on the cloth. */
export function light(shapes, share = 0.38, error = 0.012, edges = false /* true: edges keep all their points, for pieces that meet there */) {
  for (const { g, uv } of shapes) {
    const P = Float32Array.from(g.attributes.position.array), N = g.attributes.normal.array, n = P.length / 3, A = new Float32Array(5 * n); for (let i = 0; i < n; i++) { A.set([N[3 * i], N[3 * i + 1], N[3 * i + 2], uv[2 * i], uv[2 * i + 1]], 5 * i); }
    const T = Uint32Array.from(g.index.array); g.setIndex([...MeshoptSimplifier.simplifyWithAttributes(T, P, 3, A, 5, [0.35, 0.35, 0.35, 0.1, 0.1], null, 3 * Math.round((share * T.length) / 3), error, edges ? ["LockBorder"] : ["Prune"])[0]]);
  }
  return shapes;
}

/** Builds the items named on the command line (all when none is named) into public/models, or the folder after --out. */
export async function makeItems(ITEMS) {
  const argv = process.argv.slice(2), cut = argv.indexOf("--out"), OUT = cut >= 0 ? path.resolve(argv.splice(cut, 2)[1]) : path.join(REPO, "public/models"), ids = argv.length ? argv : Object.keys(ITEMS);
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), "snow360-outfit-"));
  process.on("exit", () => fs.rmSync(temp, { recursive: true, force: true }));
  for (const id of ids) {
    const item = ITEMS[id], began = Date.now();
    if (!item) { console.error(`Unknown item "${id}". Use: ${Object.keys(ITEMS).join(", ")}`); process.exit(1); }
    if (item.files) { for (const [name, text] of await item.files(OUT, temp)) console.log(`${name}: ${(fs.statSync(path.join(OUT, name)).size / 1e6).toFixed(2)} MB\n   ${text}`); continue; }
    const raw = path.join(temp, `${id}.glb`), boned = path.join(temp, `${id}-bones.glb`), materials = await item.make(), report = await writeShapes(raw, item.node, materials), done = await prepareItem(raw, item.slot, boned);
    const file = path.join(OUT, `${id}.glb`); fs.mkdirSync(path.dirname(file), { recursive: true }); finish(done.file, file, materials, item);
    console.log(`${id}: ${(fs.statSync(file).size / 1e6).toFixed(2)} MB, ${done.triangles} triangles, ${((Date.now() - began) / 1000).toFixed(1)} s\n   ${report.join("\n   ")}${done.notes.concat(done.problems).map((x) => `\n   ${x}`).join("")}`);
  }
}
