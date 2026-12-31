// Drawn pictures for the small parts of an outfit: thread, cords, zips, stones, gold, berries. Each is a close-up that already lies in art/wardrobe_prints, in the
// colour of the part (its tint) or in its own colours. emblem() lays a drawn motif, such as a glossy comic heart, exactly on a cushion of the same kind of shape.
import path from "node:path";
import sharp from "sharp"; // comes with Next.js
import { LINEAR, TAU, clamp, fabric, lerp } from "./outfit_kit.mjs";
import { REPO } from "./soft_shapes.mjs";

const PRINTS = path.join(REPO, "art/wardrobe_prints"), grey = (k) => [k, k, k], known = new Map(), once = (key, make) => { if (!known.has(key)) known.set(key, make()); return known.get(key); };
const small = (file, o) => (more = {}) => once(file + JSON.stringify([o, more]), () => fabric(file, { size: 192, colour: grey(0.92), own: 0, deep: 1, high: 0.0006, quality: 74, bumpy: 128, bumpQuality: 60, ...o, ...more }));
/** In shades of white, so that the part keeps its colour, if nothing else is said. */
export const SMALL = {
  thread: small("crimson-ribbon/ribbon.webp", { wide: 0.03, size: 96, bumpy: 64, deep: 1.1, high: 0.0004 }), // fine twisted silk
  webbing: small("neon-sugar-punk/webbing.webp", { wide: 0.055, deep: 1.25, high: 0.0011 }), // woven herringbone
  gold: small("puffbeard/gold.webp", { wide: 0.16, size: 256, bumpy: 224, deep: 1.25, high: 0.0022, colour: grey(0.88) }), // hammered, with engraved curls, hearts and stars
  leather: small("crimson-ribbon/leather.webp", { wide: 0.07, deep: 1.6, high: 0.0006 }),
  wool: small("tops/wool.webp", { wide: 0.09, deep: 1.1, high: 0.0016 }),
  fleece: small("floating-bubblegum/fleece.webp", { wide: 0.1, size: 256, deep: 1.3, high: 0.004 }),
  light: small("pastel-prism-guardian/crystal-film.webp", { wide: 0.09, deep: 2.2, high: 0.0004, bumpy: 96 }), // streaks of light, for stones and lenses
  foil: small("neon-sugar-punk/foil-pink.webp", { wide: 0.16, deep: 1.5, high: 0.0014 }), // soft creases that shine
  bubbles: small("neon-surf-guardian/gel.webp", { wide: 0.12, deep: 1.1, high: 0.001 }), // clear gel with bubbles
};
/** Lays a picture on shapes from the side each spot looks to: for stones, stitches and other shapes without a pattern of their own. */
export function boxed(cloth, shapes) {
  for (const { g, uv } of shapes) { const P = g.attributes.position, N = g.attributes.normal; for (let i = 0; i < P.count; i++) { const n = [N.getX(i), N.getY(i), N.getZ(i)].map(Math.abs), k = n.indexOf(Math.max(...n)), [a, b] = k === 0 ? [P.getZ(i), P.getY(i)] : k === 1 ? [P.getX(i), P.getZ(i)] : [P.getX(i), P.getY(i)]; uv[2 * i] = a / cloth.wide; uv[2 * i + 1] = -b / cloth.tall; } }
  return shapes;
}
const reach = (list) => (w) => { const x = ((((w / TAU) % 1) + 1) % 1) * list.length, i = Math.floor(x) % list.length; return lerp(list[i], list[(i + 1) % list.length], x - Math.floor(x)); };
/** How far a closed outline lies from its middle, for every direction. */
function radius(outline, n = 180) {
  const line = Array.from({ length: 720 }, (_, i) => outline(i / 720)), out = [];
  for (let i = 0; i < n; i++) { const w = (i / n) * TAU, dx = Math.cos(w), dy = Math.sin(w); let far = 0; line.forEach(([ax, ay], j) => { const [bx, by] = line[(j + 1) % 720], ex = bx - ax, ey = by - ay, det = ex * dy - ey * dx; if (Math.abs(det) < 1e-12) return; const r = (ex * ay - ey * ax) / det, s = (dx * ay - dy * ax) / det; if (r > far && s >= -1e-6 && s <= 1 + 1e-6) far = r; }); out.push(far); }
  return reach(out);
}
/**
 * A drawn motif whose see-through part tells its shape. colour(rgb): changes its colours. -> { art, fit(shape, outline): lays it on a cushion with this outline,
 * at(outline): (x, y) -> its colour there }
 */
export async function emblem(file, { size = 256, quality = 86, colour = (c) => c, bright = 1 } = {}) {
  const { data, info } = await sharp(path.join(PRINTS, file)).ensureAlpha().raw().toBuffer({ resolveWithObject: true }), { width: W, height: H } = info, inside = (x, y) => x >= 0 && y >= 0 && x < W && y < H && data[4 * (Math.floor(y) * W + Math.floor(x)) + 3] > 127;
  const encode = (x) => { const v = clamp(x); return Math.round(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055)); }, rgb = Buffer.alloc(3 * W * H), lin = new Float32Array(3 * W * H); for (let i = 0; i < W * H; i++) colour([0, 1, 2].map((k) => LINEAR[data[4 * i + k]])).forEach((v, k) => { lin[3 * i + k] = v * bright; rgb[3 * i + k] = encode(v * bright); });
  let box = [W, 0, H, 0]; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (inside(x, y)) box = [Math.min(box[0], x), Math.max(box[1], x + 1), Math.min(box[2], y), Math.max(box[3], y + 1)];
  const place = (outline) => { // the middle of the outline, at the same spot of the drawn motif
    const l = Array.from({ length: 360 }, (_, i) => outline(i / 360)), X = l.map((q) => q[0]), Y = l.map((q) => q[1]), x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y), cx = lerp(box[0], box[1], -x0 / (x1 - x0)), cy = lerp(box[3], box[2], -y0 / (y1 - y0)), own = radius(outline), drawn = reach(Array.from({ length: 180 }, (_, i) => { const w = (i / 180) * TAU; let r = Math.max(W, H); while (r > 1 && !inside(cx + r * Math.cos(w), cy - r * Math.sin(w))) r -= 0.5; return r; }));
    return (x, y) => { const w = Math.atan2(y, x), s = Math.min(1, Math.hypot(x, y) / own(w)) * 0.985 * drawn(w); return [cx + s * Math.cos(w), cy - s * Math.sin(w)]; };
  };
  const map = await sharp(rgb, { raw: { width: W, height: H, channels: 3 } }).resize(size, size, { fit: "fill", kernel: "lanczos3" }).webp({ effort: 6, quality, smartSubsample: true }).toBuffer();
  return {
    art: { map, unit: 1, size },
    fit(shape, outline) { const to = place(outline), wide = Math.max(...Array.from({ length: 60 }, (_, i) => Math.abs(outline(i / 60)[0]))) * 2 + 0.01; for (let i = 0; i < shape.uv.length; i += 2) { const x = shape.uv[i], [u, v] = to(x > wide / 2 ? x - wide : x, shape.uv[i + 1]); shape.uv[i] = u / W; shape.uv[i + 1] = v / H; } return shape; },
    at(outline) { const to = place(outline); return (x, y) => { const [a, b] = to(x, y), i = 3 * (clamp(Math.round(b), 0, H - 1) * W + clamp(Math.round(a), 0, W - 1)); return [lin[i], lin[i + 1], lin[i + 2]]; }; },
  };
}
/** A close-up for a ball: at(p, across) -> { light (1 = its middle), rgb (the same for each colour), lift }, looked up from three sides so that nothing is stretched. */
export async function rounds(file, size = 512) {
  const data = await sharp(path.join(PRINTS, file)).removeAlpha().resize(size, size, { fit: "fill" }).raw().toBuffer(), n = size * size, rgb = new Float32Array(3 * n), mean = [0, 0, 0]; for (let i = 0; i < 3 * n; i++) { rgb[i] = LINEAR[data[i]]; mean[i % 3] += rgb[i] / n; }
  const look = (x, y, k) => { const X = (((x * size) % size) + size) % size, Y = (((y * size) % size) + size) % size, i = Math.floor(X), j = Math.floor(Y), a = X - i, b = Y - j, q = (p, r) => rgb[3 * (((r + size) % size) * size + ((p + size) % size)) + k]; return (q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b; };
  return (p, across) => { const w = [p.x, p.y, p.z].map((v) => Math.abs(v) ** 5), sum = w[0] + w[1] + w[2], s = across / 2, c = [0, 1, 2].map((k) => (w[0] * look(p.z * s + 0.13, p.y * s, k) + w[1] * look(p.x * s, p.z * s + 0.37, k) + w[2] * look(p.x * s + 0.41, -p.y * s, k)) / sum / mean[k]); return { rgb: c, light: 0.3 * c[0] + 0.6 * c[1] + 0.1 * c[2] }; };
}
