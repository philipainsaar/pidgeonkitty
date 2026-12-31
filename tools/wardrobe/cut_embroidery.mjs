/**
 * Cuts embroidered motifs out of photos with a bright green ground (Codex) and saves them see-through and small, for cut_cloth.mjs.
 *
 *   node tools/wardrobe/cut_embroidery.mjs <folder with the photos> <photo=name[=mint|pearls|plain]> ... (mint: sage green becomes mint; pearls: the motif at the lower right is made of pearls; plain: nothing on this photo is green, so white wool gets no green shimmer and button holes become dark brown) : writes art/wardrobe_prints/legwear/<name>.webp and prints where each motif lies. --into tops: writes into art/wardrobe_prints/tops instead.
 *
 * The green that shines through at the edges is taken out, and the colours of the edge go on under the see-through part, so that no green line shows from far away.
 */
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp"; // comes with Next.js
import { REPO } from "../character/control_rig/glb.mjs";
import { clamp } from "./outfit_kit.mjs";

const args = process.argv.slice(2), into = args.indexOf("--into") < 0 ? "legwear" : args.splice(args.indexOf("--into"), 2)[1], [folder, ...list] = args, OUT = path.join(REPO, "art/wardrobe_prints", into), W = 1152;
if (!list.length) throw new Error("Say which photos, for example: photos strawberry=strawberry sweet_treats=sweet-treats");
fs.mkdirSync(OUT, { recursive: true }); const places = fs.existsSync(path.join(OUT, "motifs.json")) ? JSON.parse(fs.readFileSync(path.join(OUT, "motifs.json"))) : {};
for (const one of list) {
  const [photo, name, special] = one.split("="), mint = special === "mint", plain = special === "plain", { data, info } = await sharp(path.join(folder, `${photo}.png`)).removeAlpha().raw().toBuffer({ resolveWithObject: true }), { width: w, height: h } = info, n = w * h, cover = new Float32Array(n), rgb = new Float32Array(3 * n);
  for (let i = 0; i < n; i++) { // how much of the thread is here: pure green is ground, sage leaves are not
    const [r, g, b] = data.subarray(3 * i, 3 * i + 3), most = Math.max(r, b), a = clamp(1 - (g - most - 40) / 175); cover[i] = a < 0.08 ? 0 : a > 0.94 ? 1 : a;
    const own = [r, g, b].map((v, k) => (a > 0.05 ? (v - (1 - a) * (k === 1 ? 255 : 0)) / a : 0)); if (a < 0.999 || g - most > 34) own[1] = Math.min(own[1], Math.max(own[0], own[2]) * (a < 0.98 || plain ? 1 : 1.2)); if (plain) { own[1] = Math.min(own[1], Math.max(own[0], own[2])); if (g < 190 && g - most > 12 && most < 95) { cover[i] = 1; [0.42, 0.27, 0.17].forEach((k, q) => { own[q] = 14 + k * (0.3 * r + 0.45 * g + 0.11 * b); }); } } own.forEach((v, k) => { rgb[3 * i + k] = clamp(v, 0, 255); });
  }
  if (mint) for (let i = 0; i < n; i++) { const [r, g, b] = rgb.subarray(3 * i, 3 * i + 3), on = clamp((g - r - 3) / 9) * clamp((g - b + 5) / 7); if (on && i / w / h > 0.12) { const l = (0.3 * r + 0.59 * g + 0.11 * b) * 1.2; [0.8, 1.09, 0.98].forEach((k, q) => { rgb[3 * i + q] += on * (Math.min(255, 14 + l * k) - rgb[3 * i + q]); }); } } // the photo needed a green that is not the ground's
  if (special === "pearls") for (let y = h >> 1; y < h; y++) for (let x = Math.round(0.66 * w); x < w; x++) { const i = 3 * (y * w + x), l = 0.3 * rgb[i] + 0.59 * rgb[i + 1] + 0.11 * rgb[i + 2]; [1.03, 0.985, 0.91].forEach((k, q) => { rgb[i + q] = Math.min(255, 1.02 * l * k); }); } // pearls mirror the ground: cream again
  // motifs: what hangs together
  const label = new Int32Array(n).fill(-1), boxes = []; for (let s = 0; s < n; s++) { if (cover[s] < 0.5 || label[s] >= 0) continue; const id = boxes.length, box = [w, h, 0, 0, 0], todo = [s]; label[s] = id; while (todo.length) { const i = todo.pop(), x = i % w, y = (i / w) | 0; box[0] = Math.min(box[0], x); box[1] = Math.min(box[1], y); box[2] = Math.max(box[2], x); box[3] = Math.max(box[3], y); box[4]++; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [-2, 0], [0, 2], [0, -2]]) { const X = x + dx, Y = y + dy, j = Y * w + X; if (X >= 0 && Y >= 0 && X < w && Y < h && cover[j] >= 0.5 && label[j] < 0) { label[j] = id; todo.push(j); } } } boxes.push(box); }
  const cells = Array.from({ length: 6 }, () => null); for (const b of boxes) { if (b[4] < 60) continue; const k = Math.min(1, Math.floor((b[1] + b[3]) / h)) * 3 + Math.min(2, Math.floor((1.5 * (b[0] + b[2])) / w)), c = cells[k]; cells[k] = c ? [Math.min(c[0], b[0]), Math.min(c[1], b[1]), Math.max(c[2], b[2]), Math.max(c[3], b[3]), c[4] + b[4]] : b; }
  // the colours of the edge spread outwards, ring by ring
  let front = []; const known = Uint8Array.from(cover, (_, i) => { for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) if (x * x + y * y < 11 && (cover[i + y * w + x] ?? 0) < 1) return 0; return 1; }); // the outermost threads have some green in them: they take the colour of the threads beside them
   for (let i = 0; i < n; i++) if (known[i]) front.push(i);
  for (let round = 0; round < 40 && front.length; round++) { const next = new Map(); for (const i of front) for (const j of [i - 1, i + 1, i - w, i + w]) if (j >= 0 && j < n && !known[j]) { const s = next.get(j) || next.set(j, [0, 0, 0, 0]).get(j); for (let k = 0; k < 3; k++) s[k] += rgb[3 * i + k]; s[3]++; } for (const [j, s] of next) { known[j] = 1; for (let k = 0; k < 3; k++) rgb[3 * j + k] = s[k] / s[3]; } front = [...next.keys()]; }
  const mean = [0, 0, 0]; let m = 0; for (let i = 0; i < n; i++) if (cover[i] > 0.9) { m++; for (let k = 0; k < 3; k++) mean[k] += rgb[3 * i + k]; } for (let i = 0; i < n; i++) if (!known[i]) for (let k = 0; k < 3; k++) rgb[3 * i + k] = mean[k] / m;
  const all = Buffer.alloc(4 * n); for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) all[4 * i + k] = Math.round(rgb[3 * i + k]); all[4 * i + 3] = Math.round(255 * cover[i]); }
  // colour and cover are made smaller each by itself, otherwise the colours outside get lost
  const H = Math.round((W * h) / w), colour = await sharp(Buffer.from(all.filter((_, i) => i % 4 < 3)), { raw: { width: w, height: h, channels: 3 } }).resize(W, H, { kernel: "lanczos3" }).raw().toBuffer(), hole = await sharp(Buffer.from(Uint8Array.from(cover, (v) => 255 * v)), { raw: { width: w, height: h, channels: 1 } }).resize(W, H).greyscale().raw().toBuffer(), out = Buffer.alloc(4 * W * H); for (let i = 0; i < W * H; i++) { for (let k = 0; k < 3; k++) out[4 * i + k] = colour[3 * i + k]; out[4 * i + 3] = hole[i]; }
  await sharp(out, { raw: { width: W, height: H, channels: 4 } }).webp({ quality: 92, alphaQuality: 95, exact: true, effort: 6 }).toFile(path.join(OUT, `${name}.webp`));
  places[name] = cells.map((b) => b && [b[0] / w, b[1] / h, (b[2] + 1) / w, (b[3] + 1) / h].map((x) => +x.toFixed(4))); console.log(name, `${W} x ${H}`, (fs.statSync(path.join(OUT, `${name}.webp`)).size / 1000) | 0, "kB", JSON.stringify(places[name]));
}
fs.writeFileSync(path.join(OUT, "motifs.json"), JSON.stringify(places, null, 1).replace(/\n\s+(?=[\d.\]])/g, " ")); // motifs from left to right, upper row first: left, top, right, bottom as shares of the picture
