// Cuts a sheet with small drawings (from a picture maker: these are from ChatGPT Codex) into single drawings with a clear background,
// for tools/wardrobe/leggings.mjs. Run in the repo root:
//
//   node tools/wardrobe/cut_prints.mjs [sweet-treats sleepy-sky bows-flowers golden-charms]
//
// Reads art/wardrobe_prints/<sheet>.* (not changed) and writes art/wardrobe_prints/<sheet>/<drawing>.png.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp"; // comes with Next.js

const PRINTS = path.join(path.dirname(fileURLToPath(import.meta.url)), "../../art/wardrobe_prints");
const HIGH = 320; // pixels of the longest side of a drawing
/**
 * drawings: name -> a point near its middle. line: the colour of the lines around the drawings.
 * black: the lines are black and get that colour, because black looks hard between the pastel clothes.
 * see: drawings with gaps to look through. holes: points in such a gap, for drawings that are nearly as light as the paper.
 * mend: painted over the sheet first (SVG, in the pixels of the sheet).
 */
const SHEETS = {
  "sweet-treats": {
    file: "sweet-treats.webp", line: [116, 64, 80],
    drawings: { cupcake: [268, 330], "ice-cream": [756, 354], candy: [1246, 370], macaron: [280, 845], heart: [782, 856], star: [1251, 837] },
  },
  "sleepy-sky": {
    file: "sleepy-sky.webp", line: [84, 50, 62], see: ["planet"],
    drawings: { cloud: [290, 249], moon: [1256, 257], star: [768, 475], "small-star": [244, 810], planet: [768, 837], heart: [1294, 813] },
  },
  "bows-flowers": {
    file: "bows-flowers.webp", line: [112, 72, 64], holes: [[1123, 869]],
    drawings: { "pink-bow": [396, 188], "lilac-bow": [1135, 188], daisy: [394, 531], tulip: [1123, 531], butterfly: [398, 869], "pearl-heart": [1123, 869] },
  },
  "golden-charms": {
    file: "golden-charms.webp", line: [116, 66, 18],
    drawings: { sun: [269, 270], "winged-heart": [769, 290], crown: [1276, 260], star: [264, 750], flower: [760, 750], bow: [1271, 730] },
  },
};

const wanted = process.argv.slice(2);
for (const [name, sheet] of Object.entries(SHEETS)) {
  if (wanted.length && !wanted.includes(name)) continue;
  const input = sharp(path.join(PRINTS, sheet.file)), { width: W, height: H } = await input.metadata();
  const layers = sheet.mend ? [{ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${sheet.mend}</svg>`) }] : [];
  const rgb = await input.removeAlpha().composite(layers).removeAlpha().raw().toBuffer();
  const at = (k) => [rgb[3 * k], rgb[3 * k + 1], rgb[3 * k + 2]];
  const beside = (k) => [k % W ? k - 1 : -1, k % W < W - 1 ? k + 1 : -1, k - W, k + W < W * H ? k + W : -1].filter((n) => n >= 0);
  const paper = [0, 1, 2].map((q) => { const row = Array.from({ length: W }, (_, x) => rgb[3 * (3 * W + x) + q]).sort((a, b) => a - b); return row[W >> 1]; });
  const strength = paper.reduce((sum, x) => sum + x * x, 0);
  /** 1 = the dark line, 0 = the paper */
  const ink = (k) => Math.min(1, Math.max(0, (1 - at(k).reduce((sum, x, q) => sum + x * paper[q], 0) / strength) * (sheet.black ? 1.2 : 1.55) - 0.02));
  const isPaper = (k) => Math.hypot(...at(k).map((x, q) => x - paper[q])) < 34;

  // The paper: everything that can be reached from the side of the sheet.
  const clear = new Uint8Array(W * H);
  const flood = (start) => { const todo = start.filter((k) => !clear[k] && isPaper(k)); todo.forEach((k) => { clear[k] = 1; }); for (let k; (k = todo.pop()) !== undefined;) for (const n of beside(k)) if (!clear[n] && isPaper(n)) { clear[n] = 1; todo.push(n); } };
  flood([...Array.from({ length: W }, (_, x) => [x, (H - 1) * W + x]).flat(), ...Array.from({ length: H }, (_, y) => [y * W, y * W + W - 1]).flat()]);
  for (const [x, y] of sheet.holes || []) flood([y * W + x]);

  // The drawings: what is left, in one piece each.
  const part = new Int32Array(W * H).fill(-1), found = [];
  for (let k = 0; k < W * H; k++) {
    if (clear[k] || part[k] >= 0) continue;
    const one = { size: 0, box: [W, H, 0, 0] }, todo = [k], id = found.push(one) - 1;
    part[k] = id;
    for (let i; (i = todo.pop()) !== undefined;) {
      const x = i % W, y = (i - x) / W, b = one.box;
      one.size++;
      one.box = [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)];
      for (const n of beside(i)) if (!clear[n] && part[n] < 0) { part[n] = id; todo.push(n); }
    }
  }

  fs.mkdirSync(path.join(PRINTS, name), { recursive: true });
  for (const [drawing, [cx, cy]] of Object.entries(sheet.drawings)) {
    const id = found.findIndex(({ size, box }) => size > 3000 && cx >= box[0] && cx <= box[2] && cy >= box[1] && cy <= box[3]);
    if (id < 0) throw new Error(`${name}: no drawing at ${cx}, ${cy} (${drawing})`);
    const [left, top, right, bottom] = found[id].box;
    if (sheet.see?.includes(drawing)) for (let y = top; y <= bottom; y++) for (let x = left; x <= right; x++) { const k = y * W + x; if (part[k] === id && isPaper(k) && beside(k).every(isPaper)) { flood([k]); } }
    const w = right - left + 5, h = bottom - top + 5, out = Buffer.alloc(4 * w * h);
    // From the paper inwards the line gets darker; up to its darkest point it is a mix of line and paper.
    const solid = new Float32Array(W * H).fill(-1);
    let front = [];
    for (let y = top - 2; y <= bottom + 2; y++) for (let x = left - 2; x <= right + 2; x++) { const k = y * W + x; if (clear[k]) { solid[k] = 0; if (beside(k).some((n) => !clear[n])) front.push(k); } }
    for (let step = 0; step < 7 && front.length; step++) {
      const next = [];
      for (const k of front) for (const n of beside(k)) if (part[n] === id && solid[n] < 0 && !clear[n]) { const a = ink(n); if (a >= solid[k] && solid[k] < 0.97) { solid[n] = a; next.push(n); } }
      front = next;
    }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const k = (y + top - 2) * W + x + left - 2, o = 4 * (y * w + x), mine = part[k] === id && !clear[k];
      const edge = solid[k] >= 0, colour = at(k), light = Math.max(...colour) / 255;
      const soft = edge || !mine ? sheet.line : sheet.black ? colour.map((c, q) => Math.min(255, c + sheet.line[q] * (1 - light))) : colour;
      soft.forEach((c, q) => { out[o + q] = Math.round(c); });
      out[o + 3] = mine ? Math.round(255 * (edge ? solid[k] : 1)) : 0;
    }
    const file = path.join(PRINTS, name, `${drawing}.png`);
    const made = await sharp(out, { raw: { width: w, height: h, channels: 4 } }).resize({ width: HIGH, height: HIGH, fit: "inside", withoutEnlargement: true }).png({ compressionLevel: 9 }).toFile(file);
    console.log(`${name}/${drawing}: ${w} x ${h} -> ${made.width} x ${made.height}, ${(made.size / 1e3).toFixed()} kB`);
  }
}
