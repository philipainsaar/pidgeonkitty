/**
 * Dyes our photo of thick wool stitch by stitch, the way two colours are knitted together, so that every edge of a pattern runs along whole stitches.
 *
 *   node tools/wardrobe/dye_knit.mjs   : writes art/wardrobe_prints/tops/checks.webp (charcoal and cream squares) and wool.webp (the same wool, not dyed)
 *
 * Both are 10 stitches wide and 12 rows high and repeat without a seam. The bumps of the dyed wool are made from wool.webp: dark wool lies as high as light wool.
 */
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp"; // comes with Next.js
import { REPO } from "../character/control_rig/glb.mjs";
import { LINEAR, clamp } from "./outfit_kit.mjs";

const PRINTS = path.join(REPO, "art/wardrobe_prints"), ACROSS = 10, HAS = 11, ROWS = 12, { data, info } = await sharp(path.join(PRINTS, "durian-candy/knit.webp")).removeAlpha().raw().toBuffer({ resolveWithObject: true }), { width: W, height: h } = info;
const light = new Float32Array(W * h); let mean = 0; for (let i = 0; i < W * h; i++) { light[i] = 0.3 * LINEAR[data[3 * i]] + 0.59 * LINEAR[data[3 * i + 1]] + 0.11 * LINEAR[data[3 * i + 2]]; mean += light[i] / (W * h); }
const wide = W / ACROSS, high = h / HAS, seen = (x, y) => light[(((Math.round(y) % h) + h) % h) * W + (((Math.round(x) % W) + W) % W)];
// a stitch is a V: its edges are darker than its wool. Where the Vs begin and how steep they are is found where the lines between them are darkest
let best = [9]; const lines = (x0, y0, steep, step) => { let s = 0, n = 0; for (let c = 0; c < ACROSS; c++) for (let r = 0; r < HAS; r++) for (let d = -0.46; d <= 0.46; d += step) { s += seen(x0 + (c + d) * wide, y0 + r * high - steep * Math.abs(d) * wide); n++; } return s / n; };
for (let x0 = 0; x0 < wide; x0 += 4) for (let y0 = 0; y0 < high; y0 += 4) for (let steep = 1.9; steep < 3; steep += 0.15) { const v = lines(x0, y0, steep, 0.115); if (v < best[0]) best = [v, x0, y0, steep]; }
for (const f of [1, 0.25]) { const [, a, b, c] = best; for (let x = -3; x <= 3; x++) for (let y = -3; y <= 3; y++) for (let s = -3; s <= 3; s++) { const l = [a + 1.4 * f * x, b + 1.4 * f * y, c + 0.05 * f * s], v = lines(...l, 0.04); if (v < best[0]) best = [v, ...l]; } }
const [, X0, Y0, STEEP] = best; console.log(`stitches ${wide.toFixed(1)} x ${high.toFixed(1)}, first at ${X0.toFixed(1)}, ${Y0.toFixed(1)}, steep ${STEEP.toFixed(2)}, edges ${(best[0] / mean).toFixed(2)} of the brightness`);

const H = Math.round(ROWS * high), wool = new Float32Array(W * H), soft = 0.55 * high; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const k = clamp((y - (H - soft)) / soft); wool[y * W + x] = ((1 - k) * seen(x, y) + k * seen(x, y - H)) / mean; } // the last row goes over into the first, stitch on stitch
/** The number of the stitch at this place: [column, row], and how near its edge is (0 at the edge), in pixels. */
const stitch = (x, y) => { const c = Math.round((x - X0) / wide), d = Math.abs(x - X0 - c * wide), r = (y - Y0 + STEEP * d) / high; return [c, Math.floor(r)]; };
const SQUARE = [5, 6], dark = (c, r) => (Math.floor((c + 50) / SQUARE[0]) + Math.floor((r + 60) / SQUARE[1])) % 2, CREAM = [0.83, 0.77, 0.68], COAL = [0.031, 0.03, 0.036], cover = new Float32Array(W * H), code = (v) => Math.round(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055));
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let s = 0, n = 0; for (const [a, b] of [[0, 0], [1.6, 0], [-1.6, 0], [0, 1.6], [0, -1.6]]) { const fibre = 5 * (wool[y * W + x] - 1); s += dark(...stitch(x + a + fibre * 0.4, y + b + fibre)); n++; } cover[y * W + x] = s / n; } // single fibres reach over the edge
const dyed = Buffer.alloc(3 * W * H), plain = Buffer.alloc(3 * W * H); for (let i = 0; i < W * H; i++) { const w = wool[i], k = cover[i]; for (let q = 0; q < 3; q++) { dyed[3 * i + q] = code(clamp((1 - k) * CREAM[q] * w ** 0.8 + k * COAL[q] * (0.25 + w ** 1.7))); plain[3 * i + q] = code(clamp(0.6 * w)); } }
fs.mkdirSync(path.join(PRINTS, "tops"), { recursive: true }); for (const [name, d] of [["checks", dyed], ["wool", plain]]) await sharp(d, { raw: { width: W, height: H, channels: 3 } }).webp({ quality: 88, effort: 6 }).toFile(path.join(PRINTS, "tops", `${name}.webp`));
