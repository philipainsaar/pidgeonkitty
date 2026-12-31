// Cloth covered with sequins: every sequin is worked out by itself. It takes its colour from the picture below it, is sewn on at its upper edge, lies over the row
// below, and is tilted a little in its own way, so that each one catches the light at another moment. Used by pop_girl.mjs.
import path from "node:path";
import sharp from "sharp"; // comes with Next.js
import { LINEAR, clamp, lerp } from "./outfit_kit.mjs";
import { luck } from "./prism_shapes.mjs";
import { REPO, ink, mix, smooth } from "./soft_shapes.mjs";

const encode = (x) => { const v = clamp(x); return Math.round(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055)); };
/**
 *   file    the picture that the sequins show (in art/wardrobe_prints), `tile` units wide; or
 *   colours [dark, middle, light] for plain ones on a square that repeats in all directions
 *   r       how big one is (half its width, units); tilt: how far they lean; vary: how much lighter or darker single ones are; metal: 0 to 1
 *   flash   how many of them are just caught by the light (share)
 *   bands   where the bands of the picture end, as shares of its height: a sequin takes its colour only from its own band
 */
export async function sequined({ file, colours, tile = 1, size = 1536, r = 0.0125, tilt = 0.2, vary = 0.34, metal = 0.55, gloss = 0.2, bright = 1, rich = 1.2, bands = [1], seed = 1, flash: often = 0.045, quality = 80, bumpy = 1280, bumpQuality = 74 }) {
  let W = size, H = size, data = null;
  if (file) { const from = path.join(REPO, "art/wardrobe_prints", file), meta = await sharp(from).metadata(); H = Math.round((W * meta.height) / meta.width); data = await sharp(from).removeAlpha().resize(W, H, { fit: "fill" }).blur(2).raw().toBuffer(); }
  const unit = tile / W, R0 = r / unit, across = Math.round(W / (1.7 * R0)), dx = W / across, rows = 2 * Math.round(H / (2 * 1.02 * R0)), dy = H / rows, R = dx / 1.7, n = W * H, ends = bands.map((b) => b * H), inks = colours?.map((c) => ink(c));
  const map = new Float32Array(3 * n), nor = new Float32Array(2 * n), shade = new Float32Array(n).fill(1), rough = new Float32Array(n).fill(0.6), round = !file;
  const colourAt = (x, y) => { const k = ends.findIndex((e) => y < e), lo = k > 0 ? ends[k - 1] : 0, hi = ends[k < 0 ? ends.length - 1 : k]; const px = Math.min(W - 1, Math.max(0, Math.round(((x % W) + W) % W))), py = Math.min(Math.round(hi) - 3, Math.max(Math.round(lo) + 2, Math.round(y))), o = 3 * (py * W + px), c = [0, 1, 2].map((q) => LINEAR[data[o + q]]), l = 0.3 * c[0] + 0.6 * c[1] + 0.1 * c[2]; return c.map((v) => Math.max(0, l + rich * (v - l))); };
  const each = (cx, cy, far, last, f) => { for (let y = Math.ceil(cy - far); y <= cy + far; y++) { if ((!round && (y < 0 || y >= H)) || (last && y < 0)) continue; const yy = ((y % H) + H) % H; for (let x = Math.ceil(cx - far); x <= cx + far; x++) f(yy * W + (((x % W) + W) % W), x - cx, y - cy); } };
  // From the lowest row up: every row lies over the one below it.
  const order = Array.from({ length: rows + (round ? 1 : 3) }, (_, k) => rows + (round ? 0 : 1) - k); // on a square that repeats, the first row comes once more at the end: only what hangs over its upper edge
  for (const [step, j] of order.entries()) for (let i = 0; i < across; i++) {
    const last = round && step === rows;
    const jj = ((j % rows) + rows) % rows, id = jj * across + i + seed * 977, l = (k) => luck(id, k), cx = (i + 0.5 * (jj & 1)) * dx + (l(1) - 0.5) * 0.12 * dx, cy = j * dy + (l(2) - 0.5) * 0.12 * dy, a = l(3) * Math.PI * 2, lean = tilt * (0.25 + 0.9 * l(4) ** 1.5), tx = Math.cos(a) * lean, ty = Math.sin(a) * lean - 0.1;
    const base = data ? colourAt(cx, cy) : mix(mix(inks[0], inks[1], smooth(0, 0.55, l(5))), inks[2], smooth(0.62, 1, l(5))), lit = 1 + vary * clamp((0.62 * -tx + 0.78 * -ty) / tilt, -1, 1) + 0.12 * (l(6) - 0.5), flash = l(7) > 1 - often ? 0.75 : 0; // a few are caught by the light
    each(cx, cy + 0.14 * R, 1.24 * R, last, (o, x, y) => { const d = Math.hypot(x, y) / R, k = smooth(1.24, 0.92, d) * 0.52; for (let q = 0; q < 3; q++) map[3 * o + q] *= 1 - k; shade[o] *= 1 - 0.8 * k; });
    each(cx, cy, R, last, (o, x, y) => {
      const d = Math.hypot(x, y) / R; if (d > 1) return; const hole = Math.hypot(x, y + 0.5 * R) / R, edge = smooth(0.78, 1, d), dish = 0.16 * d; let k = lit * (1 + 0.16 * ((-0.6 * x - 0.8 * y) / R) * d) * lerp(1, 1.14, edge * smooth(-0.3, -0.9, y / R)); let c = base.map((v) => v * k * bright); if (flash) c = mix(c, [1, 1, 1].map((w, q) => lerp(w, Math.min(1, 1.7 * base[q]), 0.55)), flash * lerp(1, 0.55, d));
      if (hole < 0.15) c = c.map((v) => v * 0.35);
      for (let q = 0; q < 3; q++) map[3 * o + q] = c[q]; nor[2 * o] = tx + dish * (x / R) + 0.75 * edge * (x / R); nor[2 * o + 1] = ty + dish * (y / R) + 0.75 * edge * (y / R); shade[o] = hole < 0.15 ? 0.5 : 1; rough[o] = hole < 0.15 ? 0.7 : lerp(gloss, gloss + 0.12, edge);
    });
  }
  const colour = Buffer.alloc(3 * n), bumps = Buffer.alloc(3 * n), orm = Buffer.alloc(3 * n);
  for (let o = 0; o < n; o++) { for (let q = 0; q < 3; q++) colour[3 * o + q] = encode(map[3 * o + q]); const a = nor[2 * o], b = -nor[2 * o + 1], l = Math.hypot(a, b, 1); [a, b, 1].forEach((v, q) => { bumps[3 * o + q] = Math.round(127.5 * (v / l + 1)); }); orm[3 * o] = Math.round(255 * shade[o]); orm[3 * o + 1] = Math.round(255 * rough[o]); orm[3 * o + 2] = Math.round(255 * metal); }
  const webp = (d, q, to) => sharp(d, { raw: { width: W, height: H, channels: 3 } }).resize(Math.min(W, to), Math.round((Math.min(W, to) * H) / W), { kernel: "lanczos3" }).webp({ effort: 6, quality: q, smartSubsample: true }).toBuffer();
  const [m, b, o] = await Promise.all([webp(colour, quality, W), webp(bumps, bumpQuality, bumpy), webp(orm, 70, Math.min(1024, bumpy))]);
  return { map: m, normal: b, orm: o, unit: tile, size: W, wide: tile, tall: H * unit };
}
