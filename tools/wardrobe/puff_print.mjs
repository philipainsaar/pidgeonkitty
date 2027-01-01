// Huge street-art prints as thick, glossy, raised rubber: every shape with a dark outline swells up like a cushion, the cloth around it stays flat and keeps its threads.
// Used by pink_tide.mjs; the pictures lie in art/wardrobe_prints.
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { LINEAR, clamp, lerp, softened } from "./outfit_kit.mjs";
import { REPO, smooth } from "./soft_shapes.mjs";

const encode = (x) => { const v = clamp(x); return Math.round(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055)); };
/** How far every pixel is from the nearest one that is set (chamfer distance, in pixels). */
function distance(set, w, h) {
  const d = new Float32Array(w * h).fill(1e6); for (let i = 0; i < d.length; i++) if (set[i]) d[i] = 0; const D = Math.SQRT2;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; let v = d[i]; if (x) v = Math.min(v, d[i - 1] + 1); if (y) { v = Math.min(v, d[i - w] + 1); if (x) v = Math.min(v, d[i - w - 1] + D); if (x < w - 1) v = Math.min(v, d[i - w + 1] + D); } d[i] = v; }
  for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) { const i = y * w + x; let v = d[i]; if (x < w - 1) v = Math.min(v, d[i + 1] + 1); if (y < h - 1) { v = Math.min(v, d[i + w] + 1); if (x < w - 1) v = Math.min(v, d[i + w + 1] + D); if (x) v = Math.min(v, d[i + w - 1] + D); } d[i] = v; }
  return d;
}
/**
 * The picture `file` (bands of cloth below each other, or one motif) as a material, `tile` units wide.
 *   bands   where the bands end, as shares of the height: what touches their left or right edge is cloth, everything else with an outline is rubber
 *   all     true: everything is painted, also the ground (a surfboard)
 *   edge, puff  how high the rubber stands at its edge and how much it swells towards its middle (units)
 *   threads how far the threads of the cloth stand up; gloss: how rough the rubber is; cloth: how rough the cloth is; bright, rich: stronger colours, because the game's light makes them paler; pink: more blue in the pinks, which would look like coral there
 *   foam    how far the loops of pale, finely patterned raised parts stand up (terry foam on a wave): they stay matte, while everything else that is raised shines
 *   raised  a picture as large as `file`, white where something stands up (embroidery without a dark outline all round); stitch: how far the threads of the embroidery stand up; coarse: how wide threads or loops are (pixels of a picture 1536 wide); strong: below 1 makes full colours deeper and leaves white and pale ones as they are
 */
export async function puffPrint(file, { tile = 1, size = 1536, bands = [1], all = false, edge = 0.0042, puff = 0.006, threads = 0.0012, gloss = 0.22, cloth = 0.86, bright = 1, rich = 1.15, pink = 1, dark = 0.3, quality = 82, bumpy = 1280, bumpQuality = 72, raised, stitch = 0, coarse = 2.4, strong = 1, foam = 0 } = {}) {
  const from = path.join(REPO, "art/wardrobe_prints", file), meta = await sharp(from).metadata(), W = size, H = Math.round((size * meta.height) / meta.width), n = W * H, k = W / 1536, unit = tile / W, data = await sharp(from).removeAlpha().resize(W, H, { fit: "fill", kernel: "lanczos3" }).raw().toBuffer();
  const light = new Float32Array(n), line = new Uint8Array(n), map = Buffer.alloc(3 * n);
  for (let i = 0; i < n; i++) { const c = [0, 1, 2].map((q) => LINEAR[data[3 * i + q]]); const hot = clamp(c[0] - c[1]) * clamp(4 * c[2]) * (c[0] > c[2] ? 1 : 0), l = 0.3 * c[0] + 0.6 * c[1] + 0.1 * c[2]; light[i] = l; line[i] = (l < 0.066 && c[0] > 1.6 * c[1] && c[2] < 0.24) || l < 0.018 ? 1 : 0; c.forEach((v, q) => { map[3 * i + q] = encode(bright * (strong === 1 ? 1 : lerp(1, strong, smooth(0.35, 0.85, 1 - Math.min(...c) / Math.max(...c, 1e-4)))) * Math.max(0, l + rich * (v - l)) * (q === 2 ? lerp(1, pink, hot) : 1)); }); }
  // The cloth: what one reaches from the left and right edges of a band without crossing an outline.
  const wall = distance(line, W, H), ground = new Uint8Array(n), stack = [], ends = bands.map((b) => Math.round(b * H)), band = (y) => ends.findIndex((e) => y < e);
  if (raised) { const m = await sharp(path.join(REPO, "art/wardrobe_prints", raised)).greyscale().resize(W, H, { fit: "fill" }).raw().toBuffer(); for (let i = 0; i < n; i++) ground[i] = m[i] < 128 ? 1 : 0; }
  else if (!all) { const go = (x, y) => { const i = y * W + x; if (!ground[i] && wall[i] > 1.2 * k) { ground[i] = 1; stack.push(i); } }; for (let y = 0; y < H; y++) { go(0, y); go(W - 1, y); } while (stack.length) { const i = stack.pop(), x = i % W, y = (i - x) / W; if (x) go(x - 1, y); if (x < W - 1) go(x + 1, y); if (y && band(y - 1) === band(y)) go(x, y - 1); if (y < H - 1 && band(y + 1) === band(y)) go(x, y + 1); } }
  const apart = distance(ground, W, H), gel = softened(Float32Array.from({ length: n }, (_, i) => (all ? 1 : smooth(0.5 * k, 2.5 * k, apart[i]))), W, H, 1.2 * k, false), dome = (d, r) => Math.sqrt(Math.max(0, 1 - (1 - clamp(d / r)) ** 2));
  let up = Float32Array.from({ length: n }, (_, i) => (ground[i] ? 0 : all ? 0.4 * edge * dome(wall[i], 9 * k) + 0.35 * puff * dome(wall[i], 60 * k) : gel[i] * (edge * dome(apart[i], 9 * k) * (0.55 + 0.45 * dome(wall[i], 9 * k)) + puff * (raised ? 0.6 * dome(apart[i], 46 * k) + 0.4 * dome(wall[i], 26 * k) : dome(wall[i], 58 * k))))); up = softened(up, W, H, 1.6 * k, false);
  const near = softened(light, W, H, coarse * k, false), fine = Float32Array.from(light, (v, i) => Math.abs(v - near[i]) / (0.05 + near[i])), busy = foam ? softened(fine, W, H, 9 * k, false) : null, pale = Float32Array.from({ length: n }, (_, i) => { if (!foam) return 0; const c = [0, 1, 2].map((q) => LINEAR[data[3 * i + q]]), most = Math.max(...c, 1e-4); return gel[i] * smooth(0.3, 0.5, near[i]) * smooth(0.42, 0.25, 1 - Math.min(...c) / most) * smooth(0.035, 0.07, busy[i]); }), loops = foam ? softened(pale, W, H, 3 * k, false) : pale;
  const high = Float32Array.from(up, (v, i) => v + (clamp((light[i] - near[i]) / (0.05 + near[i]), -0.2, 0.2) / 0.2) * lerp(lerp(threads, stitch, gel[i]), foam, loops[i]));
  const g = (x, y) => high[clamp(y, 0, H - 1) * W + (((x % W) + W) % W)], bumps = Buffer.alloc(3 * n), orm = Buffer.alloc(3 * n);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const a = (g(x - 1, y) - g(x + 1, y)) / 2 / unit, b = (g(x, y + 1) - g(x, y - 1)) / 2 / unit, l = Math.hypot(a, b, 1), o = 3 * (y * W + x), i = y * W + x; [a, b, 1].forEach((v, q) => { bumps[o + q] = Math.round(127.5 * (v / l + 1)); }); orm[o] = Math.round(255 * (1 - dark * (ground[i] ? smooth(9 * k, 0, wall[i]) : 0.5 * smooth(4 * k, 0, wall[i])))); orm[o + 1] = Math.round(255 * lerp(lerp(cloth, gloss, gel[i]), 0.92, loops[i])); }
  const webp = (d, q, to) => sharp(d, { raw: { width: W, height: H, channels: 3 } }).resize(Math.min(W, to), Math.round((Math.min(W, to) * H) / W), { kernel: "lanczos3" }).webp({ effort: 6, quality: q, smartSubsample: true }).toBuffer();
  const [m, b, o] = await Promise.all([webp(map, quality, W), webp(bumps, bumpQuality, bumpy), webp(orm, 66, 768)]);
  if (process.env.PUFF_LOOK) { fs.writeFileSync(`${process.env.PUFF_LOOK}-bumps.webp`, b); fs.writeFileSync(`${process.env.PUFF_LOOK}-orm.webp`, o); }
  return { map: m, normal: b, orm: o, unit: tile, size: W, wide: tile, tall: H * unit };
}
