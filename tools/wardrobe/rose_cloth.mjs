/**
 * The skirt of the Rose Ribbon dress after the Codex picture the user liked best: part of raise_prints.mjs, which calls it for cloths that say `roses` or `blossoms`.
 *
 * paintRoses() paints skirt and petticoat anew: calm violet satin whose folds run down from the waist, one large stitched rose with leaves in the middle and the others evenly round the skirt, buds between them,
 * fine white lace at the lower edge, a row of pearls at the waist and lace with a pink ribbon at the hems. Every pixel knows its place on the skirt, so nothing is stretched and no seam cuts a rose.
 * blossoms() makes the small raised flowers anew: rows of padded petals round a button.
 *
 * The parts are cut out of two Codex pictures, art/wardrobe_prints/rose-ribbon/motifs.webp and trims.webp (on green). Lengths in metres in the space of soft_shapes.mjs; all pictures are worked on at 2048 x 2048.
 */
import fs from "node:fs"; import path from "node:path"; import sharp from "sharp"; import { MeshBVH } from "three-mesh-bvh";
import { REPO, local } from "../character/control_rig/glb.mjs"; import { clamp, lerp, softened } from "./outfit_kit.mjs"; import { SCALE, SHIFT, THREE, V, smooth } from "./soft_shapes.mjs";

const S = 2048, N = S * S, TAU = 2 * Math.PI, RAD = Math.PI / 180, soft = (a, r) => softened(a, S, S, r, true), MIDDLE = SHIFT; // MIDDLE: the axis of the skirt, front to back
const SHEETS = path.join(REPO, "art/wardrobe_prints/rose-ribbon");

/** Where the parts are in the two pictures: [left, top, right, bottom]. */
const PARTS = {
  rose: ["motifs", 12, 258, 782, 782], bud: ["motifs", 760, 124, 1012, 416], bud2: ["motifs", 726, 580, 1050, 892], petal: ["motifs", 1200, 566, 1400, 878], button: ["motifs", 1266, 231, 1342, 307],
  satin: ["trims", 0, 3, 1536, 381], lace: ["trims", 0, 440, 1536, 620], ribbon: ["trims", 0, 674, 1536, 810], pearls: ["trims", 0, 872, 1536, 974],
};

/** Keeps only the largest connected piece of a cut-out: neighbours reach into its box. */
function alone(px, w, h) {
  const of = new Int32Array(w * h), sizes = [0], todo = []; for (let i = 0; i < w * h; i++) { if (of[i] || px[4 * i + 3] < 40) continue; const id = sizes.push(0) - 1; todo.push(i); of[i] = id; while (todo.length) { const o = todo.pop(), x = o % w; sizes[id]++; for (const [j, ok] of [[o - 1, x > 0], [o + 1, x < w - 1], [o - w, o >= w], [o + w, o < w * (h - 1)]]) if (ok && !of[j] && px[4 * j + 3] >= 40) { of[j] = id; todo.push(j); } } }
  const most = sizes.indexOf(Math.max(...sizes)); for (let i = 0; i < w * h; i++) if (of[i] !== most) px[4 * i + 3] = of[i] ? 0 : Math.min(px[4 * i + 3], 39) * (px[4 * i + 3] < 40 ? 0.5 : 0);
}

/** A part without its green, as wide as asked (pixels). at(x, y): colour and cover (0 to 1) there; across: goes on endlessly to both sides. */
async function part(name, wide) {
  const [sheet, x0, y0, x1, y1] = PARTS[name], { data } = await sharp(path.join(SHEETS, `${sheet}.webp`)).removeAlpha().toColourspace("srgb").extract({ left: x0, top: y0, width: x1 - x0, height: y1 - y0 }).raw().toBuffer({ resolveWithObject: true }), n = (x1 - x0) * (y1 - y0), out = Buffer.alloc(4 * n);
  for (let i = 0; i < n; i++) { const [r, g, b] = [data[3 * i], data[3 * i + 1], data[3 * i + 2]], much = (g - Math.max(r, b)) / 255; out[4 * i] = r; out[4 * i + 1] = much > 0.02 ? Math.max(r, b) : g; out[4 * i + 2] = b; out[4 * i + 3] = Math.round(255 * (1 - smooth(0.06, 0.55, much))); }
  if (sheet === "motifs") alone(out, x1 - x0, y1 - y0);
  const w = Math.round(wide), h = Math.round((wide * (y1 - y0)) / (x1 - x0)), px = Float32Array.from(await sharp(out, { raw: { width: x1 - x0, height: y1 - y0, channels: 4 } }).resize(w, h, { fit: "fill" }).raw().toBuffer(), (v) => v / 255), c = [0, 0, 0, 0];
  return { w, h, at: (x, y, endless = false) => {
    x -= 0.5; y -= 0.5; const X = Math.floor(x), Y = Math.floor(y), a = x - X, b = y - Y; c.fill(0); let cover = 0;
    for (const [i, j, k] of [[X, Y, (1 - a) * (1 - b)], [X + 1, Y, a * (1 - b)], [X, Y + 1, (1 - a) * b], [X + 1, Y + 1, a * b]]) { const i2 = endless ? ((i % w) + w) % w : i; if (i2 < 0 || i2 >= w || (!endless && (j < 0 || j >= h))) continue; const o = 4 * (clamp(j, 0, h - 1) * w + i2), f = k * px[o + 3]; cover += f; for (let q = 0; q < 3; q++) c[q] += f * px[o + q]; }
    if (cover > 1e-4) for (let q = 0; q < 3; q++) c[q] /= cover; c[3] = cover; return c;
  } };
}

/** From the points of a file to the space of soft_shapes.mjs. */
export function placedOf(f, skin) {
  const rest = local(JSON.parse(fs.readFileSync(path.join(REPO, "art/character/game_motion.json"))).restNodes.find((v) => v.name === "Bone_000")), hip = skin.joints.findIndex((j) => f.g.nodes[j].name === "Bone_000");
  return new THREE.Matrix4().set(0, 0, SCALE, SHIFT, 0, SCALE, 0, 0, -SCALE, 0, 0, 0, 0, 0, 0, 1).multiply(rest).multiply(new THREE.Matrix4().fromArray(f.acc(skin.inverseBindMatrices), 16 * hip));
}
const primitiveOf = (f, material) => { const node = f.g.nodes.find((v) => v.mesh != null && f.g.meshes[v.mesh].primitives.some((q) => q.material === material)); return { node, q: f.g.meshes[node.mesh].primitives.find((v) => v.material === material), skin: f.g.skins[node.skin] }; };
const pointsOf = (f, q, at) => { const n = f.g.accessors[q.attributes.POSITION].count, raw = f.acc(q.attributes.POSITION), wide = raw.length / n; return Array.from({ length: n }, (_, i) => V(raw[wide * i], raw[wide * i + 1], raw[wide * i + 2]).applyMatrix4(at)); };

/** For every pixel of the picture its place on the cloth: the angle round the skirt (0: the front) and how far it is from the axis. known: 2 where the cloth is, 1 a few pixels beyond its edges. */
function placesOf(f, material, more = 7) {
  const { q, skin } = primitiveOf(f, material), p = pointsOf(f, q, placedOf(f, skin)), uv = f.acc(q.attributes.TEXCOORD_0), at = f.acc(q.indices), X = new Float32Array(N), Y = new Float32Array(N), Z = new Float32Array(N), known = new Uint8Array(N);
  for (const wide of [more, 0]) for (let t = 0; t < at.length; t += 3) { // first with a rim, then exactly
    const i = [at[t], at[t + 1], at[t + 2]], [a, b, c] = i.map((k) => [uv[2 * k] * S, uv[2 * k + 1] * S]), area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); if (Math.abs(area) < 1e-3) continue;
    const longest = Math.max(Math.hypot(b[0] - a[0], b[1] - a[1]), Math.hypot(c[0] - b[0], c[1] - b[1]), Math.hypot(a[0] - c[0], a[1] - c[1])), out = -(wide + 0.6) * (longest / Math.abs(area));
    for (let y = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1]) - wide)); y <= Math.min(S - 1, Math.max(a[1], b[1], c[1]) + wide); y++) for (let x = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0]) - wide)); x <= Math.min(S - 1, Math.max(a[0], b[0], c[0]) + wide); x++) {
      const l1 = ((x + 0.5 - a[0]) * (c[1] - a[1]) - (y + 0.5 - a[1]) * (c[0] - a[0])) / area, l2 = ((b[0] - a[0]) * (y + 0.5 - a[1]) - (b[1] - a[1]) * (x + 0.5 - a[0])) / area, l0 = 1 - l1 - l2; if (l0 < out || l1 < out || l2 < out) continue; const o = y * S + x; if (wide && known[o]) continue;
      known[o] = wide ? 1 : 2; X[o] = l0 * p[i[0]].x + l1 * p[i[1]].x + l2 * p[i[2]].x; Y[o] = l0 * p[i[0]].y + l1 * p[i[1]].y + l2 * p[i[2]].y; Z[o] = l0 * p[i[0]].z + l1 * p[i[1]].z + l2 * p[i[2]].z;
    }
  }
  return { X, Y, Z, known, angle: (o) => Math.atan2(Z[o], X[o] - MIDDLE), out: (o) => Math.hypot(X[o] - MIDDLE, Z[o]), step: (o) => Math.hypot(X[o + S] - X[o], Y[o + S] - Y[o], Z[o + S] - Z[o]) };
}

/** The strips of the two older pictures, from top to bottom (0 to 1): large areas, plain bands, pearls, ribbon lace, and the two edges of the front slit. roses: how many and where the first one is; the rest follows evenly. */
const LAYOUT = {
  RoseRibbon_Petticoat: { panels: [[0.01, 0.235], [0.243, 0.469], [0.475, 0.702]], plain: [[0.71, 0.739], [0.747, 0.777], [0.785, 0.814]], ribbon: [[0.822, 0.846], [0.854, 0.878], [0.886, 0.91]], roses: Array.from({ length: 9 }, (_, i) => 40 * i), buds: Array.from({ length: 9 }, (_, i) => 20 + 40 * i) },
  RoseRibbon_Skirt: { panels: [[0.01, 0.256], [0.264, 0.509], [0.517, 0.763]], edges: { from: 0.72, to: 0.77 }, pearls: [[0.771, 0.821], [0.829, 0.878]], ribbon: [[0.887, 0.916], [0.924, 0.953], [0.961, 0.99]], roses: Array.from({ length: 8 }, (_, i) => 38 + (284 / 7) * i), buds: Array.from({ length: 7 }, (_, i) => 38 + (284 / 7) * (i + 0.5)) },
};

/**
 * rich: how much deeper the pink and green threads are. white: how much whiter the lace is than in the picture, pearl: how wide a pearl, pearlDown: how far down the waistband the row of pearls lies.
 * rose: how wide a rose with its leaves is; bud: how tall a bud; down: where the middle of the roses is (0: waist, 1: lower edge), budDown the same for buds. lace: how tall the lace at the lower edge is. calm: how much flatter the folds are than in the picture, pale: how much lighter the satin gets towards the lace.
 */
export const ROSES = { rose: 0.36, bud: 0.125, down: 0.56, budDown: 0.36, lace: 0.085, white: 0.6, rich: 1, pearl: 0.042, pearlDown: 0.66, folds: 3, calm: 0, pale: 0.06, bright: 0.93, shadow: 0.42, bodiceRose: 0.21, bodiceBud: 0.085, bodiceDown: 0.42, bodiceLace: 0.06, bow: [0.58, 0.36, 0.86] };

/** The threads of roses and leaves: pink ones a deeper colour, green ones a little greener, bright edges as they are. */
const threads = (wish) => (c) => { const l = 0.3 * c[0] + 0.6 * c[1] + 0.1 * c[2], pink = smooth(0.06, 0.2, c[0] - c[1]), k = wish.rich * (1 - smooth(0.62, 0.82, l)), green = (1 - pink) * smooth(0.02, 0.1, c[1] - c[2]); return [[0.05, 0.12], [0.42, -0.06], [0.2, 0.2]].map(([p, g], q) => clamp(c[q] * (1 - k * p * pink - g * green))); };
const laceWhite = (wish) => (c) => [0, 1, 2].map((q) => lerp(c[q], [1, 0.985, 1][q], wish.white));
const VIOLET = [0.6, 0.44, 0.78]; // what one sees through the holes of the lace

/**
 * Bodice, sleeves and their frills: strips one below the other in the picture, their hem at the lower side. panels: [left, top, right, bottom, middle of each rose, ...]; net: white lace; ribbon: lace with a pink ribbon; neck: a crochet edge above a row of pearls;
 * upright: narrow bands that run downwards; satin: pieces of the bows, plain violet satin with a light line along the edges.
 */
const STRIPS = {
  RoseRibbon_Top: { downs: [0.65, 0.42, 0.65], panels: [[0.01, 0.01, 0.692, 0.261, 0.128, 0.347, 0.6], [0.01, 0.272, 0.705, 0.522, 0.14, 0.3575, 0.575], [0.01, 0.533, 0.694, 0.784, 0.166, 0.394, 0.594]], ribbon: [[0.795, 0.826], [0.838, 0.869], [0.88, 0.912], [0.923, 0.951], [0.962, 0.99]], upright: [[0.703, 0.533, 0.722, 0.727], [0.729, 0.533, 0.749, 0.727]] },
  RoseRibbon_TopFrills: { net: [[0.01, 0.097], [0.17, 0.258], [0.274, 0.361], [0.377, 0.465]], ribbon: [[0.48, 0.553], [0.569, 0.641], [0.657, 0.729], [0.745, 0.817]], neck: [[0.833, 0.875], [0.89, 0.932], [0.948, 0.99]], upright: [[0.008, 0.01, 0.033, 0.155], [0.045, 0.01, 0.071, 0.155]] },
  RoseRibbon_Sleeves: { down: 0.55, panels: [[0.01, 0.01, 0.505, 0.303, 0.15, 0.345], [0.009, 0.318, 0.4995, 0.611, 0.094, 0.356], [0.4995, 0.318, 0.982, 0.608, 0.653, 0.906], [0.01, 0.626, 0.501, 0.916, 0.16, 0.37]], satin: [[0.767, 0.624, 0.877, 0.659], [0.515, 0.625, 0.626, 0.658], [0.641, 0.625, 0.752, 0.658], [0.01, 0.931, 0.121, 0.963], [0.414, 0.931, 0.478, 0.951], [0.275, 0.931, 0.33, 0.961], [0.136, 0.931, 0.191, 0.961], [0.493, 0.931, 0.557, 0.951], [0.345, 0.931, 0.4, 0.961], [0.205, 0.931, 0.26, 0.961]] },
  RoseRibbon_SleeveFrills: { net: [[0.01, 0.095], [0.122, 0.207], [0.234, 0.319], [0.346, 0.431], [0.458, 0.543], [0.57, 0.655]], ribbon: [[0.682, 0.739], [0.766, 0.824], [0.851, 0.907], [0.934, 0.99]] },
  RoseRibbon_TopBow: { satin: [[0.32, 0.01, 0.455, 0.221], [0.141, 0.01, 0.275, 0.221], [0.01, 0.01, 0.095, 0.301], [0.5, 0.01, 0.583, 0.143], [0.757, 0.01, 0.839, 0.143], [0.629, 0.01, 0.711, 0.143], [0.01, 0.347, 0.523, 0.478], [0.01, 0.524, 0.523, 0.655], [0.569, 0.524, 0.984, 0.651], [0.01, 0.701, 0.083, 0.824], [0.128, 0.701, 0.201, 0.824], [0.247, 0.701, 0.379, 0.783], [0.603, 0.701, 0.736, 0.783], [0.425, 0.701, 0.558, 0.783], [0.781, 0.701, 0.914, 0.783], [0.01, 0.87, 0.262, 0.948], [0.308, 0.87, 0.407, 0.946], [0.453, 0.87, 0.576, 0.942], [0.79, 0.87, 0.914, 0.942], [0.622, 0.87, 0.745, 0.942]] },
};

/** Nothing of the cloth may stay unpainted: it would show as a pale strip. */
function missed(known, done, name) { let all = 0, bare = 0; for (let o = 0; o < N; o++) if (known[o] === 2) { all++; if (!done[o]) bare++; } if (process.env.SHOW) for (let o = 0, k = 0; o < N && k < 12; o++) if (known[o] === 2 && !done[o]) { console.log(name, "bare at", ((o % S) / S).toFixed(4), (((o / S) | 0) / S).toFixed(4)); o += 40000; k++; } if (bare > 0.0002 * all) throw new Error(`${name}: ${bare} of ${all} pixels are not painted`); }

/** Paints bodice, sleeves, frills and small bows to match the skirt. */
async function paintStrips(rgb, f, material, wish, says) {
  const plan = STRIPS[f.g.materials[material].name], place = placesOf(f, material), { X, Y, Z, known } = place, done = new Uint8Array(N), cover = new Float32Array(N), stitched = threads(wish), white = laceWhite(wish), satin = await part("satin", 1536), pix = (v) => Math.round(v * S);
  const set = (o, c, k = 1) => { for (let q = 0; q < 3; q++) rgb[3 * o + q] = lerp(k < 1 ? rgb[3 * o + q] : 0, c[q], k); }, apart = (o, w) => Math.hypot(X[o] - X[w], Y[o] - Y[w], Z[o] - Z[w]);
  /** How long a pixel is along one direction of a box (by: 1 to the right, S downwards), in the middle of what is cloth there. */
  const pixel = ([x0, y0, x1, y1], by) => { const l = []; for (let y = y0 + 3; y < y1 - 3; y += 2) for (let x = x0 + 3; x < x1 - 3; x += 5) { const o = y * S + x; if (known[o] && known[o + by]) l.push(apart(o, o + by)); } l.sort((a, b) => a - b); return l[l.length >> 1]; };
  /** The way along a line of the picture in metres. */
  const way = (from, n, by) => { const far = new Float32Array(n); for (let i = 1; i < n; i++) { const o = from + i * by; far[i] = far[i - 1] + (known[o] && known[o - by] ? apart(o, o - by) : 0); } return far; };
  const box = ([a, b, c, d]) => [pix(a), pix(b), pix(c), pix(d)], each = ([x0, y0, x1, y1], paint, rim = 6) => { for (let y = Math.max(0, y0 - rim); y < Math.min(S, y1 + rim); y++) for (let x = Math.max(0, x0 - rim); x < Math.min(S, x1 + rim); x++) { const o = y * S + x; if (known[o]) { done[o] = 1; paint(o, x + 0.5, y + 0.5); } } };
  const WIDE = 1.2; // metres of satin in the picture

  for (const [number, p] of (plan.panels || []).entries()) {
    const down = plan.downs?.[number] ?? plan.down ?? wish.bodiceDown, budDown = down - (down > 0.6 ? 0.03 : 0.2); // at the back the frill covers the upper half
    const b = box(p), [x0, y0, x1, y1] = b, mid = Math.round(0.5 * (y0 + y1)), far = way(mid * S, S, 1), step = pixel(b, S), side = pixel(b, 1), tall = (y1 - y0) * step, sew = wish.bodiceLace, lace = await part("lace", Math.min(1536, (sew * (1536 / 180)) / step)), top = 1 - sew / tall, things = [];
    const roses = await part("rose", wish.bodiceRose / step), buds = [await part("bud", (wish.bodiceBud * (1012 - 760)) / (416 - 124) / step), await part("bud2", (wish.bodiceBud * (1050 - 726)) / (892 - 580) / step)], at = p.slice(4).map(pix);
    at.forEach((x) => things.push({ x, y: lerp(y0, y1, down), img: roses, long: wish.bodiceRose })); const between = [0.5 * (x0 + at[0]) - 0.12 * (at[0] - x0), ...at.slice(1).map((x, i) => 0.5 * (x + at[i])), 0.5 * (x1 + at[at.length - 1])]; between.forEach((x, i) => at.every((a) => Math.abs(x - a) * side > 0.5 * wish.bodiceRose + 0.02) && things.push({ x, y: lerp(y0, y1, budDown), img: buds[i % 2], flip: i % 2, long: (wish.bodiceBud * (i % 2 ? 1050 - 726 : 1012 - 760)) / (i % 2 ? 892 - 580 : 416 - 124) }));
    for (const t of things) { const near = [t.x - 0.4 * (t.long / side), t.y - 0.3 * (t.long / step), t.x + 0.4 * (t.long / side), t.y + 0.3 * (t.long / step)].map(Math.round); t.kx = ((pixel(near, 1) || side) / t.long) * t.img.w; t.ky = ((pixel(near, S) || step) / t.long) * t.img.w; }
    each(b, (o, x, y) => {
      const t = (y - y0) / (y1 - y0), c = satin.at((far[Math.min(S - 1, Math.floor(x))] / WIDE) * satin.w, clamp(0.15 + 0.6 * t) * satin.h, true); set(o, c); const v = ((t - top) / (1 - top)) * lace.h * 1.03 + 1;
      if (v > 0 && v < lace.h) { const l = lace.at((far[Math.min(S - 1, Math.floor(x))] / step), v, true), k = l[3]; set(o, VIOLET, 0.4 * (1 - k)); if (k > 0) set(o, white(l), k); }
      for (const { x: a, y: d, img, flip, kx, ky } of things) { const u = (flip ? -1 : 1) * (x - a) * kx + img.w / 2, w = (y - d) * ky + img.h / 2; if (u < -1 || w < -1 || u > img.w + 1 || w > img.h + 1) continue; const l = img.at(u, w); if (l[3] > 0.004) { set(o, stitched(l), Math.min(1, l[3])); cover[o] = Math.max(cover[o], l[3]); } }
    });
  }
  if (plan.panels) { const below = new Float32Array(N); for (let y = 8; y < S; y++) for (let x = 0; x < S; x++) below[y * S + x] = cover[(y - 8) * S + x]; const wide = soft(below, 9), near = soft(cover, 3); for (let o = 0; o < N; o++) if (done[o] && cover[o] < 0.99) { const k = wish.shadow * (1 - cover[o]) * clamp(0.75 * wide[o] + 0.5 * near[o]); if (k > 0.002) [0.95, 1.1, 0.72].forEach((w, q) => { rgb[3 * o + q] *= 1 - k * w; }); } }

  for (const [kind, name, high] of [["net", "lace", 180], ["ribbon", "ribbon", 136]]) for (const [a, d] of plan[kind] || []) {
    const b = [0, pix(a), S - 1, pix(d)], [, y0, , y1] = b, far = way(Math.round(0.5 * (y0 + y1)) * S, S, 1), step = pixel(b, S), long = far[S - 1], n = Math.max(1, Math.round((long / (((y1 - y0) * step) * (1536 / high))) * (kind === "net" ? 6 : 9))) / (kind === "net" ? 6 : 9), img = await part(name, Math.min(1536, (1536 * (y1 - y0)) / high)), usual = (y1 - y0) * step;
    const more = new Float32Array(S).fill(1); for (let x = 0; x < S; x++) { let sum = 0, k = 0; for (let y = y0 + 2; y < y1 - 3; y++) { const o = y * S + x; if (known[o] && known[o + S]) { sum += apart(o, o + S); k++; } } if (k > 5) more[x] = Math.max(1, ((sum / k) * (y1 - y0)) / usual); } for (let r = 0; r < 3; r++) { const l = more.slice(); for (let x = 12; x < S - 12; x++) { let a = 0; for (let d = -12; d <= 12; d++) a += l[x + d]; more[x] = a / 25; } }
    each(b, (o, x, y) => { const t = 1 - (1 - (y - y0) / (y1 - y0)) * more[Math.floor(Math.min(S - 1, x))]; if (t < 0) return set(o, satin.at((far[Math.floor(Math.min(S - 1, x))] / WIDE) * satin.w, 0.4 * satin.h, true)); const c = img.at((far[Math.floor(Math.min(S - 1, x))] / long) * n * img.w, t * img.h, true), k = clamp(1.05 * c[3]), pink = kind === "ribbon" ? smooth(0.12, 0.3, c[0] - c[1]) : 0; set(o, VIOLET); set(o, white(c).map((v, q) => lerp(v, c[q], pink)), k); });
  }
  for (const [a, d] of plan.neck || []) { // scallops upwards, the pearls below them
    const b = [0, pix(a), S - 1, pix(d)], [, y0, , y1] = b, far = way(Math.round(0.5 * (y0 + y1)) * S, S, 1), step = pixel(b, S), long = far[S - 1], tall = (y1 - y0) * step, one = Math.min(wish.pearl * 0.8, 0.5 * tall * (1536 / 102 / 18)), n = 3 * Math.round(long / one / 3), pearls = await part("pearls", (18 * long) / n / step), line = y1 - 0.5 * pearls.h, m = Math.round((6 * long) / (0.62 * tall * (1536 / 180))) / 6, lace = await part("lace", Math.min(1536, (0.62 * (1536 * (y1 - y0))) / 180)); says.push(`${n} pearls at the neck`);
    each(b, (o, x, y) => { const s = far[Math.floor(Math.min(S - 1, x))] / long, l = lace.at(s * m * lace.w, clamp(1 - (y - y0) / (0.62 * (y1 - y0))) * lace.h, true), k = (y - y0) / (0.62 * (y1 - y0)) < 1 ? l[3] : 0; set(o, VIOLET); if (k > 0) set(o, white(l), k); const v = (y - line) / pearls.h + 0.5; if (v > 0.02 && v < 1.2) set(o, pearls.at((s * n * pearls.w) / 18, clamp(v, 0.03, 0.97) * pearls.h, true), smooth(0.02, 0.12, v)); });
  }
  for (const p of plan.upright || []) { // a string of pearls that hangs down
    const b = box(p), [x0, y0, x1, y1] = b, far = way(y0 * S + Math.round(0.5 * (x0 + x1)), y1 - y0, S), side = pixel(b, 1), long = far[y1 - y0 - 1], n = 3 * Math.max(1, Math.round(long / (3 * Math.min(wish.pearl * 0.7, (x1 - x0) * side)))), img = await part("pearls", Math.max(64, (18 * (x1 - x0)) / 1.1)); each(b, (o, x, y) => set(o, img.at(((far[clamp(Math.floor(y - y0), 0, y1 - y0 - 1)] / long) * n * img.w) / 18, clamp((x - 0.5 * (x0 + x1)) / img.h + 0.5, 0.03, 0.97) * img.h, true)), 4);
  }
  const light = plan.panels ? null : plan.satin && [0, 1, 2].map(() => new Float32Array(N));
  for (const p of plan.satin || []) { // the light runs across the ribbon, a light line follows its edges
    const b = box(p), [x0, y0, x1, y1] = b, w = x1 - x0, h = y1 - y0, lying = w > h, wide = Math.min(w, h);
    each(b, (o, x, y) => { const u = lying ? (x - x0) / h : (y - y0) / w, v = lying ? (y - y0) / h : (x - x0) / w, c = satin.at((0.13 * x0 + 210 * u) % satin.w, clamp(0.1 + 0.8 * v) * satin.h, true), l = (0.3 * c[0] + 0.55 * c[1] + 0.15 * c[2]) / 0.62, near = Math.min(x - x0, x1 - x, y - y0, y1 - y) / wide, k = smooth(0.045, 0.07, near) * (1 - smooth(0.095, 0.12, near)); set(o, wish.bow.map((v, q) => clamp(lerp(v * l, 1, 0.55 * smooth(1, 1.5, l) * (q === 1 ? 0.8 : 1))))); set(o, [0.93, 0.84, 1], 0.9 * k); if (light) [[0.5, 0.95], [0.17, 0.62], [1, 1]].forEach(([a, b], q) => { light[q][o] = clamp(0.2 * a * l + 0.8 * b * k); }); });
  }
  missed(known, done, f.g.materials[material].name); return { done, light };
}

/** Paints a whole picture of 2048 x 2048 (rgb, 0 to 1) anew. Returns where it has painted. */
export async function paintRoses(rgb, f, material, wish, says) {
  if (STRIPS[f.g.materials[material].name]) return paintStrips(rgb, f, material, wish, says);
  const name = f.g.materials[material].name, plan = LAYOUT[name], place = placesOf(f, material), { known } = place, done = new Uint8Array(N), cover = new Float32Array(N), relief = new Float32Array(N);
  const satin = await part("satin", 1536), dark = [0.4, 0.22, 0.62], mean = [0, 0, 0]; { let k = 0; for (let y = 2; y < satin.h - 2; y += 7) for (let x = 0; x < satin.w; x += 7) { const c = satin.at(x, y, true); k++; for (let q = 0; q < 3; q++) mean[q] += c[q]; } for (let q = 0; q < 3; q++) mean[q] /= k; }
  const rows = (list) => list.map(([a, b]) => [Math.round(a * S), Math.round(b * S)]), set = (o, c, k = 1) => { for (let q = 0; q < 3; q++) rgb[3 * o + q] = lerp(k < 1 ? rgb[3 * o + q] : 0, c[q], k); };
  const metre = ([y0, y1], x1 = S) => { let sum = 0, k = 0, r = 0; for (let y = y0 + 4; y < y1 - 5; y += 3) for (let x = 24; x < x1; x += 11) { const o = y * S + x; if (known[o] && known[o + S]) { sum += place.step(o); r += place.out(o); k++; } } return { step: sum / k, out: r / k }; }; // how long a pixel is, from top to bottom
  /** Satin like the ground of the skirt: t: 0 at the waist, 1 at the lower edge. */
  const ground = (o, t) => { const c = satin.at((-place.angle(o) / TAU) * wish.folds * satin.w, clamp(t) * satin.h, true), pale = wish.pale * smooth(0.35, 1, t); return [0, 1, 2].map((q) => clamp(wish.bright * lerp(lerp(c[q], mean[q], wish.calm), [0.86, 0.78, 0.96][q], pale))); };
  const evenly = (list, k) => { const m = list.map((r) => metre(r)); return Math.round(m.reduce((a, v, i) => a + (TAU * v.out) / ((list[i][1] - list[i][0]) * v.step * k), 0) / m.length); }; // how often a trim fits round: the same for all strips, so that it goes on from one to the next
  const stitched = threads(wish), white = laceWhite(wish);
  const edge = plan.edges ? plan.edges.from * S : S;

  for (const row of rows(plan.panels)) {
    const end = plan.edges && row[0] === Math.round(plan.panels[2][0] * S) ? edge : S; // only beside the last panel lie the edges of the front slit
    const [y0, y1] = row, { step } = metre(row, edge - 40), tall = (y1 - y0) * step, things = [];
    const roses = await part("rose", wish.rose / step), buds = [await part("bud", (wish.bud * (1012 - 760)) / (416 - 124) / step), await part("bud2", (wish.bud * 1.05 * (1050 - 726)) / (892 - 580) / step)];
    plan.roses.forEach((a) => things.push({ a: a * RAD, down: wish.down, img: roses })); plan.buds.forEach((a, i) => things.push({ a: a * RAD, down: wish.budDown, img: buds[i % 2], flip: i % 4 > 1 }));
    const around = Math.round((TAU * (metre([Math.round(lerp(y0, y1, 0.85)), y1], edge - 40).out)) / (wish.lace * (1536 / 180))), lace = await part("lace", 1536 * Math.min(1, (wish.lace / 180 / step) * 1)), laceTop = 1 - wish.lace / tall;
    for (let y = Math.max(0, y0 - 7); y < Math.min(S, y1 + 7); y++) for (let x = 0; x < end; x++) {
      const o = y * S + x; if (!known[o]) continue; done[o] = 1; const t = (y + 0.5 - y0) / (y1 - y0), angle = place.angle(o), out = place.out(o); set(o, ground(o, t));
      if (t > laceTop - 0.02) { // the lace lies on the satin; what one sees through its holes is in its shadow
        const c = lace.at((-angle / TAU) * around * lace.w, ((t - laceTop) / (1 - laceTop)) * lace.h * 1.03 + 1, true), v = ((t - laceTop) / (1 - laceTop)) * lace.h * 1.03 + 1, k = v < 0 || v > lace.h ? 0 : c[3]; set(o, dark, 0.55 * smooth(laceTop, laceTop + 0.03, t) * (1 - k)); if (k > 0) set(o, white(c), k); relief[o] = k;
      }
      for (const { a, down, img, flip } of things) {
        let d = angle - a; d -= TAU * Math.round(d / TAU); const u = ((flip ? 1 : -1) * d * out) / step + img.w / 2, v = (y + 0.5 - y0) - down * (y1 - y0) + img.h / 2; if (u < -1 || v < -1 || u > img.w + 1 || v > img.h + 1) continue;
        const c = img.at(u, v); if (c[3] > 0.004) { set(o, stitched(c), Math.min(1, c[3])); cover[o] = Math.max(cover[o], c[3]); relief[o] = Math.max(relief[o] * (1 - c[3]), c[3]); }
      }
    }
  }
  // The soft shadow of roses and buds on the cloth below them.
  const below = new Float32Array(N); for (let y = 8; y < S; y++) for (let x = 0; x < S; x++) below[y * S + x] = cover[(y - 8) * S + x]; const wide = soft(below, 9), near = soft(cover, 3);
  for (let o = 0; o < N; o++) if (done[o] && cover[o] < 0.99) { const k = wish.shadow * (1 - cover[o]) * clamp(0.75 * wide[o] + 0.5 * near[o]); if (k > 0.002) [0.95, 1.1, 0.72].forEach((w, q) => { rgb[3 * o + q] *= 1 - k * w; }); }

  const times = evenly(rows(plan.ribbon), 1536 / 136); says.push(`${times} lengths of ribbon lace`);
  for (const row of rows(plan.ribbon)) {
    const [y0, y1] = row, n = times, img = await part("ribbon", Math.max(400, (1536 * (y1 - y0)) / 136));
    for (let y = y0 - 6; y < Math.min(S, y1 + 6); y++) for (let x = 0; x < S; x++) { const o = y * S + x; if (!known[o]) continue; done[o] = 1; const v = ((y + 0.5 - y0) / (y1 - y0)) * img.h, c = img.at((-place.angle(o) / TAU) * n * img.w, v, true), k = clamp(1.05 * c[3]); const pink = smooth(0.12, 0.3, c[0] - c[1]); set(o, [0.6, 0.44, 0.78]); set(o, white(c).map((v, q) => lerp(v, c[q], pink)), k); relief[o] = k; }
  }
  for (const row of rows(plan.pearls || [])) { // a row of pearls on plain satin, evenly along the band, which has folds
    const [y0, y1] = row, { step } = metre(row), mid = Math.round(lerp(y0, y1, wish.pearlDown)), far = new Float32Array(S); let first = -1, last = 0; for (let x = 1; x < S; x++) { const o = mid * S + x; far[x] = far[x - 1]; if (!known[o]) continue; if (first < 0) first = x; else if (known[o - 1]) far[x] += Math.hypot(place.X[o] - place.X[o - 1], place.Y[o] - place.Y[o - 1], place.Z[o] - place.Z[o - 1]); last = x; }
    const [from, to] = [far[first + 7], far[last - 7]], n = 3 * Math.round((to - from) / (3 * wish.pearl)), one = (to - from) / n / step, img = await part("pearls", 18 * one); says.push(`${n} pearls`);
    for (let y = y0 - 6; y < y1 + 6; y++) for (let x = 0; x < S; x++) { const o = y * S + x; if (!known[o]) continue; done[o] = 1; const v = (y + 0.5 - mid) / img.h + 0.5, u = ((far[x] - from) / (to - from)) * n * one, c = img.at(u, clamp(v, 0.03, 0.97) * img.h, true); set(o, c); set(o, ground(o, 0.1), Math.max(smooth(0.1, 0.02, v), smooth(0.9, 0.98, v))); }
  }
  for (const [y0, y1] of rows(plan.plain || [])) for (let y = y0 - 6; y < y1 + 6; y++) for (let x = 0; x < S; x++) { const o = y * S + x; if (known[o]) { done[o] = 1; set(o, ground(o, lerp(0.1, 0.35, (y - y0) / (y1 - y0)))); } }
  if (plan.edges) for (let y = Math.round(plan.panels[2][0] * S) - 6; y < plan.panels[2][1] * S + 6; y++) for (let x = Math.floor(edge); x < plan.edges.to * S; x++) { const o = y * S + x; if (known[o]) { done[o] = 1; const m = Math.abs((((x + 0.5) / S - plan.edges.from) / 0.0225) % 1 - 0.5); set(o, wish.bow.map((v) => v * 0.94)); set(o, [0.93, 0.84, 1], 0.8 * (1 - smooth(0.05, 0.12, m))); } }
  missed(known, done, name); return { done, relief };
}

/** The small raised flowers: where they sit (angle round the skirt and height; the first one is the clasp of the bow), how large they are. All others lie between two roses, below a bud. */
const FLOWERS = [{ clasp: true, r: 0.06 }, ...[58.3, -58.3, 139.4, -139.4, 180].map((a) => ({ a, y: 0.4, r: 0.058 }))];
const BOXES = { petal: [40, 40, 680, 1038], inner: [740, 40, 1380, 1038], button: [40, 1120, 640, 1720] }; // in the picture of the flowers
/** The rows of petals: how many, how long and where they start (in radii), how far they rise (lift), curl back (curl) and how wide they are. */
const ROWS = [{ n: 8, from: 0.2, long: 0.8, up: 0.04, lift: 0.2, curl: 0.2, wide: 1.28, box: "petal" }, { n: 7, from: 0.13, long: 0.58, up: 0.15, lift: 0.36, curl: 0.22, wide: 1.2, box: "petal", turn: 0.5 }, { n: 5, from: 0.07, long: 0.4, up: 0.24, lift: 0.62, curl: 0.26, wide: 1.25, box: "inner", turn: 0.25 }];

/** How wide the petal of the picture is at a height (0: base, 1: tip), as part of its length. */
const widthOf = (img) => { const list = Array.from({ length: 33 }, (_, i) => { const y = clamp(1 - i / 32, 0.5 / img.h, 1 - 0.5 / img.h) * img.h; let a = img.w, b = 0; for (let x = 0; x < img.w; x++) if (img.at(x + 0.5, y)[3] > 0.5) { a = Math.min(a, x); b = Math.max(b, x + 1); } return b > a ? [a / img.w, b / img.w] : [0.5, 0.5]; }); return (s) => { const v = clamp(s) * 32, i = Math.min(31, Math.floor(v)), t = v - i; return [lerp(list[i][0], list[i + 1][0], t), lerp(list[i][1], list[i + 1][1], t)]; }; };

/** Makes the flowers anew in the place of the older ones; each moves as a whole with the cloth under it. */
export async function blossoms(f, material, says) {
  const { g } = f, { q, skin } = primitiveOf(f, material), at = placedOf(f, skin), back = at.clone().invert(), old = pointsOf(f, q, at), J = f.acc(q.attributes.JOINTS_0), W = f.acc(q.attributes.WEIGHTS_0), weigh = (list) => { const m = new Map(); let sum = 0; for (const [j, w, i, k] of list) for (let c = 0; c < 4; c++) if (w[4 * i + c]) { m.set(j[4 * i + c], (m.get(j[4 * i + c]) || 0) + k * w[4 * i + c]); sum += k * w[4 * i + c]; } for (const [b, v] of m) m.set(b, v / sum); return m; };
  const under = []; for (const m of g.materials.keys()) if (/_(Skirt|Petticoat)$/.test(g.materials[m].name)) { const o = primitiveOf(f, m), names = o.skin.joints.map((j) => skin.joints.indexOf(j)); under.push({ p: pointsOf(f, o.q, placedOf(f, o.skin)), at: f.acc(o.q.indices), j: Array.from(f.acc(o.q.attributes.JOINTS_0), (b) => names[b]), w: f.acc(o.q.attributes.WEIGHTS_0) }); }
  const tris = under.flatMap((o) => Array.from(o.at, (i) => [o, i])), tree = new MeshBVH(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(Float32Array.from(tris.flatMap(([o, i]) => o.p[i].toArray())), 3)), { indirect: true }), ray = new THREE.Ray();
  const petal = await part("petal", 400), width = widthOf(petal), tall = petal.h / petal.w, made = { p: [], n: [], u: [], w: [], tri: [] };
  for (const flower of FLOWERS) {
    let K, out, w;
    if (flower.clasp) { const near = old.map((p, i) => [p, i]).filter(([p]) => Math.abs(p.z) < 0.09 && p.x > 0.6 && p.y > 0.5); K = V(0.7885, 0.611, 0); out = V(1, 0.04, 0).normalize(); w = weigh(near.map(([, i]) => [J, W, i, 1])); }
    else {
      const a = flower.a * RAD, dir = V(Math.cos(a), 0, Math.sin(a)), cast = (da, dy) => { const d = V(Math.cos(a + da), 0, Math.sin(a + da)); ray.origin.set(MIDDLE, flower.y + dy, 0).addScaledVector(d, 2); ray.direction.copy(d).negate(); return tree.raycastFirst(ray, THREE.DoubleSide); }, hit = cast(0, 0), [l, r, u, d] = [cast(-0.05, 0), cast(0.05, 0), cast(0, 0.035), cast(0, -0.035)].map((h) => h.point.clone());
      out = r.sub(l).cross(u.sub(d)).normalize(); if (out.dot(dir) < 0) out.negate(); K = hit.point.clone().addScaledVector(out, 0.006); w = weigh([0, 1, 2].map((k) => { const [o, i] = tris[3 * hit.faceIndex + k]; return [o.j, o.w, i, 1]; }));
    }
    const side = V(0, 1, 0).cross(out).normalize(), up = out.clone().cross(side), R = flower.r, put = (p, n, u) => made.p.push(p) && made.n.push(n) && made.u.push(u) && made.w.push(w) - 1;
    for (const row of ROWS) for (let i = 0; i < row.n; i++) {
      const turn = (TAU * (i + (row.turn || 0))) / row.n + 0.07 * Math.sin(5 * i + 3 * row.n), dir = side.clone().multiplyScalar(Math.cos(turn)).addScaledVector(up, Math.sin(turn)), across = out.clone().cross(dir), long = R * row.long * (1 + 0.05 * Math.sin(7 * i + row.n)), box = BOXES[row.box], nu = 6, nv = 4, first = made.p.length;
      const spot = (s, c) => { const [l, r] = width(s), x = ((lerp(l, r, (c + 1) / 2) - 0.5) / tall) * long * row.wide; return K.clone().addScaledVector(dir, R * row.from + long * s * (1 - 0.18 * row.lift * s)).addScaledVector(across, x).addScaledVector(out, R * row.up + long * (row.lift * s - row.curl * s ** 2.2) + 0.13 * long * (1 - c * c) * Math.sin(Math.PI * Math.min(1, 0.12 + 0.8 * s))); };
      for (let a = 0; a <= nu; a++) for (let b = 0; b <= nv; b++) {
        const s = 1 - (1 - a / nu) ** 1.35, c = (2 * b) / nv - 1, e = 0.02, n = spot(Math.min(0.985, s + e), c).sub(spot(Math.max(0, s - e), c)).cross(spot(Math.min(0.96, s), Math.min(1, c + e)).sub(spot(Math.min(0.96, s), Math.max(-1, c - e)))).normalize(); if (n.dot(out) < 0) n.negate();
        const [l, r] = width(s), m = 0.02; put(spot(s, c), n, [lerp(box[0], box[2], lerp(l + m, r - m, b / nv)) / S, lerp(box[3], box[1], lerp(0.01, 0.985, s)) / S]);
      }
      for (let a = 0; a < nu; a++) for (let b = 0; b < nv; b++) { const j = first + a * (nv + 1) + b; made.tri.push(j, j + nv + 1, j + 1, j + 1, j + nv + 1, j + nv + 2); }
    }
    { // the button in the middle
      const first = made.p.length, box = BOXES.button, r = 0.19 * R, h = K.clone().addScaledVector(out, 0.36 * R), rings = 4, n = 12;
      for (let a = 0; a <= rings; a++) for (let b = 0; b <= n; b++) { const t = (a / rings) * 0.62 * Math.PI, z = (TAU * b) / n, d = side.clone().multiplyScalar(Math.cos(z)).addScaledVector(up, Math.sin(z)), dir = d.clone().multiplyScalar(Math.sin(t)).addScaledVector(out, Math.cos(t)), k = 0.49 * Math.min(1, t / (0.5 * Math.PI)); put(h.clone().addScaledVector(dir, r), dir, [lerp(box[0], box[2], 0.5 + k * Math.cos(z)) / S, lerp(box[1], box[3], 0.5 - k * Math.sin(z)) / S]); }
      for (let a = 0; a < rings; a++) for (let b = 0; b < n; b++) { const j = first + a * (n + 1) + b; made.tri.push(j, j + n + 1, j + 1, j + 1, j + n + 1, j + n + 2); }
    }
  }
  // every triangle faces the way its points do
  for (let t = 0; t < made.tri.length; t += 3) { const [a, b, c] = [0, 1, 2].map((k) => made.tri[t + k]), n = made.p[b].clone().sub(made.p[a]).cross(made.p[c].clone().sub(made.p[a])); if (n.dot(made.n[a].clone().add(made.n[b]).add(made.n[c])) < 0) { made.tri[t + 1] = c; made.tri[t + 2] = b; } }
  written(f, q, made, at, back); g.materials[material].doubleSided = true; says.push(`${FLOWERS.length} flowers made anew: ${made.tri.length / 3} triangles, ${made.p.length} points`);
}

/** New points of a cloth into the file: places in the space of its own points, four bones each. */
export function written(f, q, made, at, back) {
  const n = made.p.length, turn = new THREE.Matrix3().setFromMatrix4(at).transpose(), P = new Float32Array(3 * n), M = new Int8Array(4 * n), U = new Uint16Array(2 * n), J = new Uint8Array(4 * n), W = new Uint8Array(4 * n);
  for (let i = 0; i < n; i++) {
    made.p[i].clone().applyMatrix4(back).toArray().forEach((v, c) => { P[3 * i + c] = Math.round(v * 16384) / 16384; }); made.n[i].clone().applyMatrix3(turn).normalize().toArray().forEach((v, c) => { M[4 * i + c] = Math.round(127 * v); }); made.u[i].forEach((v, c) => { U[2 * i + c] = Math.round(65535 * v); });
    const top = [...made.w[i]].sort((a, b) => b[1] - a[1]).slice(0, 4), sum = top.reduce((a, v) => a + v[1], 0); let left = 255; top.forEach(([b, v], k) => { J[4 * i + k] = b; W[4 * i + k] = Math.round((255 * v) / sum); left -= W[4 * i + k]; }); W[4 * i] += left;
  }
  Object.assign(q.attributes, { POSITION: f.add(P, "VEC3", { target: 34962, bounds: true }), NORMAL: f.add(M, "VEC3", { target: 34962, normalized: true, stride: 4 }), TEXCOORD_0: f.add(U, "VEC2", { target: 34962, normalized: true }), JOINTS_0: f.add(J, "VEC4", { target: 34962 }), WEIGHTS_0: f.add(W, "VEC4", { target: 34962, normalized: true }) }); q.indices = f.add(Uint16Array.from(made.tri), "SCALAR", { target: 34963 });
}

/** Paints the flowers: the petal and the button of the Codex picture, the inner petals a little deeper. */
export async function paintBlossoms(rgb) {
  const mask = new Float32Array(N), LIGHT = [1, 0.88, 0.93];
  const done = new Uint8Array(N), petal = await part("petal", BOXES.petal[2] - BOXES.petal[0]), button = await part("button", BOXES.button[2] - BOXES.button[0]);
  for (const [kind, [x0, y0, x1, y1]] of Object.entries(BOXES)) { const img = kind === "button" ? button : petal; for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    const o = y * S + x, c = img.at(((x + 0.5 - x0) / (x1 - x0)) * img.w, ((y + 0.5 - y0) / (y1 - y0)) * img.h); if (c[3] < 0.97) continue; const s = 1 - (y - y0) / (y1 - y0), deep = kind === "button" ? 1 : lerp(kind === "inner" ? 0.3 : 0.12, 1, smooth(0, 0.62, s)); done[o] = 1; [0, 1, 2].forEach((q) => { rgb[3 * o + q] = clamp(c[q] * [0.95, 0.6, 0.76][q] * lerp(1, [0.62, 0.28, 0.46][q], 1 - deep) * (kind === "inner" ? [1, 0.93, 0.96][q] : 1)); }); mask[o] = 1;
  } }
  const near = soft(mask, 40), light = [0, 1, 2].map(() => new Float32Array(N)), lines = new Float32Array(N); // a light rim round every petal, which glows, and a pink glimmer on the whole flower
  for (let o = 0; o < N; o++) if (mask[o]) { const k = smooth(0.96, 0.86, near[o]); lines[o] = k; if (k > 0) for (let q = 0; q < 3; q++) rgb[3 * o + q] = lerp(rgb[3 * o + q], LIGHT[q], 0.9 * k); }
  const halo = soft(lines, 22); for (let o = 0; o < N; o++) for (let q = 0; q < 3; q++) light[q][o] = clamp(0.85 * lines[o] * [1, 0.5, 0.72][q] + 0.4 * halo[o] * [1, 0.16, 0.42][q] + 0.17 * [1, 0.12, 0.36][q] * mask[o]);
  return { done, light };
}
