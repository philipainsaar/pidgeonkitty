// Pastel Daydream Sports: cropped zip hoodie, leggings, slouchy socks, sneakers and wavy hair with flower clips, after the user's
// model Pastel Daydream Sports.blend, with a huge Frutiger Aero sports print (glass bubbles, rainbow waves, honeycomb, tech lines). Run in the repo root:
//
//   node tools/wardrobe/daydream_sports.mjs [daydream-hoodie daydream-leggings ...] [--out <folder>]
//
// The fabrics are close-ups made with Codex (art/wardrobe_prints/daydream-sports). The two big prints go round the body in one piece,
// three times, so that one glass bubble sits on each side of the zip and on each leg; the bubbles are raised, glossy gel (gelPrint in outfit_kit.mjs).
// Afterwards: measure_room.mjs, fit.mjs and publish.mjs.
import "../character/control_rig/quiet.mjs";
import path from "node:path";
import sharp from "sharp"; // comes with Next.js
import { ARMS, C, DEG, HEAD, TAU, band, becoming, body, clad, clamp, closed, cord, edging, even, fabric, gelPrint, gores, headAt, lacework, legwear, lerp, lie, light, makeItems, nearTorso, onLegwear, onto, outside, over, overAll, panel, ring, torso, way } from "./outfit_kit.mjs";
import { REPO, THREE, V, cushion, heartOutline as heart, ink, mix, moved, puffs, rounded, shade, smooth, standing, tube } from "./soft_shapes.mjs";
import { ridge } from "./draped_shapes.mjs";
import { openGlb } from "../character/control_rig/glb.mjs";

const OUT = "daydream-sports/", deg = (d) => d / DEG, round = (t) => Math.atan2(Math.sin(t), Math.cos(t)), side = (t) => Math.abs(round(t)) * DEG, bump = (x, w) => Math.exp(-((x / w) ** 2));
// Strawberry milk: pink, lilac, butter and mint. The game's light makes colours paler, so these are stronger than they look on the friends.
const PINK = ink("#ff74b8"), ROSE = ink("#ff4f9f"), BUTTER = [1.2, 0.93, 0.4], MINT = ink("#6fe8c4"), AQUA = ink("#5fd2ff"), LILAC = ink("#b592ff"), PEARL = ink("#fff3f8"), WHITE = [1, 1, 1], CARAMEL = ink("#e8a27c");

// ---- fabrics
/** The two big prints with their gel bubbles, in the pictures' own pixels: [x, y, half its width, half its height, how high]. */
const HOODIE_DROPS = [[428, 455, 262], [95, 105, 55], [366, 76, 24], [192, 209, 14], [655, 211, 18], [825, 194, 43], [924, 232, 16], [758, 333, 28], [1137, 135, 25], [1356, 99, 62], [1496, 75, 12], [84, 655, 34, 38], [149, 699, 11], [778, 657, 21], [602, 799, 51], [697, 849, 20], [328, 826, 23], [231, 890, 50], [301, 960, 10], [886, 914, 31], [1053, 886, 14], [1211, 950, 17], [1319, 888, 67], [1444, 709, 33], [1485, 802, 18], [677, 92, 25, 32], [995, 818, 30, 36], [470, 948, 26, 27]];
const HEART = { at: [1157, 475], line: [[1157, 338], [1200, 285], [1262, 248], [1330, 243], [1390, 275], [1428, 330], [1436, 400], [1415, 470], [1370, 540], [1300, 610], [1220, 675], [1178, 706], [1155, 710], [1120, 692], [1040, 625], [960, 550], [905, 480], [878, 410], [880, 340], [910, 285], [970, 250], [1040, 245], [1100, 270], [1145, 322]] };
const LEGGINGS_DROPS = [[452, 452, 225, 215], [1119, 453, 221, 211], [437, 57, 28], [969, 25, 18], [857, 77, 16], [670, 149, 41], [835, 154, 13], [961, 176, 47], [721, 238, 15], [118, 278, 29], [104, 340, 8], [1435, 270, 25], [78, 432, 21], [714, 362, 15], [757, 439, 38], [816, 550, 16], [766, 617, 34], [776, 690, 16], [617, 684, 14], [190, 642, 41], [254, 671, 8], [295, 713, 17], [559, 767, 35], [213, 882, 20], [132, 919, 35], [952, 772, 9], [1208, 837, 14], [831, 851, 19], [588, 952, 16], [1108, 961, 12], [1371, 742, 52, 50], [969, 949, 52, 30], [787, 933, 20], [1470, 396, 63, 54]];
const sky = (file, tile, more = {}) => gelPrint(`${OUT}${file}.webp`, { tile, bright: 0.95, rich: 1.4, ...more });
/** Honeycomb sports mesh, slouchy cable knit and iridescent ripstop, dyed here; the sneaker material in its own colours. */
const mesh = (colour, more = {}) => fabric(`${OUT}cyber-mesh.webp`, { wide: 0.125, size: 512, colour, own: 0, deep: 1, high: 0.005, quality: 78, bumpy: 448, full: { high: 0.9, size: 384, dark: 0.8, gloss: 0.8 }, ...more });
const cable = (colour, more = {}) => fabric(`${OUT}sock-knit.webp`, { wide: 0.17, size: 512, colour, own: 0, deep: 1.1, high: 0.007, quality: 78, bumpy: 448, full: { high: 0.9, size: 384, dark: 0.8 }, ...more });
const aurora = (more = {}) => fabric(`${OUT}aurora-organza.webp`, { wide: 0.2, size: 512, own: 1, deep: 1.1, high: 0.003, quality: 78, bumpy: 384, full: { high: 0.6, size: 384, gloss: 1, dark: 0.6 }, ...more });
const pearl = (more = {}) => fabric(`${OUT}aurora-organza.webp`, { wide: 0.2, size: 384, colour: PEARL, own: 0.28, deep: 0.8, high: 0.003, quality: 78, bumpy: 384, full: { high: 0.6, size: 256, gloss: 1, dark: 0.6 }, ...more });
const jelly = (more = {}) => fabric(`${OUT}gel-sneaker.webp`, { wide: 0.3, size: 768, own: 1, deep: 1.05, high: 0.003, quality: 80, bumpy: 640, full: { high: 1, size: 512, dark: 0.6, gloss: 1 }, ...more });
const rib = (colour, more = {}) => fabric("floating-bubblegum/rib.webp", { wide: 0.115, size: 448, colour, own: 0, deep: 0.6, high: 0.0042, quality: 80, bumpy: 384, full: { high: 0.9, size: 384, dark: 0.8 }, ...more });
/** No picture: clear jelly, rubber and thread get their colours from tint. */
const plain = await (async () => ({ map: await sharp({ create: { width: 8, height: 8, channels: 3, background: "#ffffff" } }).webp({ lossless: true }).toBuffer(), unit: 1, size: 8 }))();
const flat = (s) => { s.uv = new Float32Array(s.uv.length).fill(0.5); return s; }, tinted = (colour, ...shapes) => shapes.flat().map((s) => Object.assign(flat(s), { tint: typeof colour === "function" ? colour : () => colour }));
const SPORT = { rough: 0.75, sheen: 0.25, sheenColor: "#ffffff", shine: 1.6 }, KNIT = { rough: 0.92, sheen: 0.4, sheenColor: "#fffbe8" }, SHEER = { rough: 0.42, sheen: 0.6, sheenColor: "#eafff8", shine: 1.8 }, GEL = { rough: 0.14, coat: 0.3, art: plain };
/** Clear jelly: light where one looks through its rim, deeper in the middle, with a bright spot at the upper left. middle, r: the drop. */
const clear = (colour, middle, r, n) => (p) => { const d = p.clone().sub(middle), x = d.clone().addScaledVector(n, -d.dot(n)), k = x.length() / r, spot = bump(x.y / r - 0.42, 0.3) * bump(k - 0.5, 0.3); return mix(mix(shade(colour, 0.86), mix(colour, WHITE, 0.45), smooth(0.35, 1, k)), WHITE, 0.8 * spot); };
/** A thin line of gel along points. */
const piping = (points, colour, r = 0.0065, more = {}) => tinted(colour, cord(points, r, more))[0];
const wave = (t, n, k = 0) => { const x = n * t + 1.1 * Math.sin(2 * t + k) + 0.7 * Math.sin(5 * t + 2.3 * k) + k; return Math.sign(Math.sin(x)) * Math.abs(Math.sin(x)) ** 0.8; };

// ---- the print round the body: TURNS times, the middle of the picture in the middle of the front
const TURNS = 3;
/** Which place of the print lies at this angle and height. m: which side the angle is measured on, so that nothing jumps at the back. level: the height of the picture's `line` (0 to 1). */
const onPrint = (t, y, art, { level, line }) => [0.5 - (t / TAU) * TURNS, line - (y - level) / art.tall];

/** The same, measured on the cloth itself, so that round bubbles stay round: along the front by length, further back by angle, so that it closes behind. at(y, t): a place on the cloth. */
function roundPrint(at, { from, to, level, line, tile }) {
  const H = 30, N = 90, ys = Array.from({ length: H + 1 }, (_, i) => lerp(from, to, i / H)), arcs = ys.map((y) => { const l = [0]; let last = at(y, 0); for (let k = 1; k <= N; k++) { const p = at(y, (k / N) * Math.PI); l.push(l.at(-1) + p.distanceTo(last)); last = p; } return l; }), down = [0]; for (let i = 1; i <= H; i++) down.push(down.at(-1) + at(ys[i], deg(27)).distanceTo(at(ys[i - 1], deg(27))));
  const place = (y) => { const x = clamp((y - from) / (to - from)) * (H - 1e-6), i = Math.floor(x); return [i, x - i]; }, S = (y) => { const [i, f] = place(y); return lerp(down[i], down[i + 1], f); }, L = (y, t) => { const [i, f] = place(y), x = clamp(t / Math.PI) * (N - 1e-6), k = Math.floor(x), g = (j) => lerp(arcs[j][k], arcs[j][k + 1], x - k); return lerp(g(i), g(i + 1), f); };
  return (t, y) => { const a = Math.abs(round(t)), u = lerp(L(y, a) / tile, (a / TAU) * TURNS, smooth(55, 128, a * DEG)); return [t > Math.PI ? 0.5 - TURNS + u : 0.5 - u, line - (S(y) - S(level)) / ((tile * 2) / 3)]; };
}
/** Soft light over cloth whose points lie double along the seams of its pattern. */
function smoothLight(g) {
  g.computeVertexNormals(); const N = g.attributes.normal, P = g.attributes.position, at = new Map();
  for (let i = 0; i < P.count; i++) { const id = [P.getX(i), P.getY(i), P.getZ(i)].map((x) => Math.round(x * 2e4)).join(); (at.get(id) || at.set(id, []).get(id)).push(i); }
  for (const l of at.values()) { const n = V(0, 0, 0); for (const i of l) n.add(V(N.getX(i), N.getY(i), N.getZ(i))); n.normalize(); for (const i of l) N.setXYZ(i, n.x, n.y, n.z); }
}
/** For parts that swing: what the point nearest to p was marked with. marks: [[shape, hold(p)], ...]. */
const held = (marks) => {
  const CELL = 0.02, cells = new Map(), key = (x, y, z) => `${x},${y},${z}`; let count = 0;
  const fill = () => { for (const [{ g }, hold] of marks) { const P = g.attributes.position; for (const i of new Set(g.index.array)) { const p = V(0, 0, 0).fromBufferAttribute(P, i), k = key(...p.toArray().map((x) => Math.floor(x / CELL))); (cells.get(k) || cells.set(k, []).get(k)).push([p, hold]); count++; } } };
  return (p) => { if (!count) fill(); const [x, y, z] = p.toArray().map((q) => Math.floor(q / CELL)); let best = null, far = 9; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) for (const [q, hold] of cells.get(key(x + a, y + b, z + c)) || []) { const d = q.distanceToSquared(p); if (d < far) { far = d; best = hold; } } if (!best) throw new Error(`nothing swings at ${p.toArray()}`); return best(p); };
};
/** How thick a leg is just above the foot: far(which)(height, angle), measured on the friend. */
const LEG = (() => { const x = 0.225, z = 0.262, YS = [0.09, 0.12, 0.15, 0.18, 0.21, 0.24, 0.27], tables = Object.fromEntries([1, -1].map((m) => [m, YS.map((y) => ring((q) => { const h = body.hit(V(x, y, m * z), way(q)); return h && h.d < 0.36 ? h.d : undefined; }, { n: 72, soft: 4 }))])); return { x, z, far: (m) => (y, q) => { const a = clamp((y - YS[0]) / 0.03, 0, YS.length - 1.001), i = Math.floor(a); return lerp(tables[m][i](q), tables[m][i + 1](q), a - i); } }; })();

const ITEMS = {
  "daydream-hoodie": { slot: "top", node: "DaydreamHoodie", async make() {
    const HEM = 0.497, WAIST = 0.572, NECK = 0.955, POINT = 0.835, main = await sky("aero-pink", 0.985, { drops: HOODIE_DROPS, outlines: [HEART] });
    const body_ = [], hoods = [], lining = [], ribs = [], frills = [], stripes = [], gel = [], teeth = [], tape = [], scrunchie = [];
    // How high the cloth goes: a deep V at the zip, up to the neck at the sides and behind.
    const neck = (t) => { const d = side(t); return lerp(POINT, NECK, smooth(0, 1, clamp(d / 44) ** 0.8)); };
    // Long soft folds from under the arms to the middle, and a little fullness over the ribbed band.
    const R = 0.5, long = [[[66, 0.86], [30, 0.7], -0.02, 0.012, 0.04], [[70, 0.78], [40, 0.64], -0.015, 0.011, 0.034], [[62, 0.93], [44, 0.82], 0.02, 0.007, 0.03], [[112, 0.86], [150, 0.7], 0.02, 0.012, 0.042], [[110, 0.78], [140, 0.64], 0.015, 0.01, 0.036]].flatMap(([a, b, bend, high, wide]) => [1, -1].map((m) => ridge({ a: [((a[0] + 3 * m) * m * R) / 57.3, a[1] + 0.006 * m], b: [((b[0] - 2 * m) * m * R) / 57.3, b[1]], bend: bend * m, high: high * (1 + 0.12 * m), wide, from: 0.3, to: 0.35 })));
    const fold = (y, t) => { let f = 0; const a = round(t); for (const r of long) f += r(a * R, y); const low = smooth(0.66, 0.585, y); return (f + 0.0055 * low * Math.sin(23 * t + 1.6 * Math.sin(3 * t) + 1.1 * Math.sin(7 * t + 1)) * smooth(0.572, 0.6, y)) * smooth(2, 12, side(t)); };
    const off = (y) => lerp(0.03, 0.058, smooth(WAIST - 0.004, 0.622, y)) - 0.012 * smooth(0.68, 0.8, y) - 0.012 * smooth(0.86, 0.95, y), on = (y, t, o = 0) => torso(y, t, off(y) + fold(y, t) + o), at = (y, t, o = 0) => on(y, t, o).p;
    const shown = roundPrint((y, t) => torso(y, t, off(y)).p, { from: WAIST - 0.02, to: 0.96, level: 0.722, line: 0.455, tile: 0.985 });
    { const s = panel((u, v) => { const t = u * TAU; return at(lerp(neck(t), WAIST - 0.008, v), t); }, 168, 30), P = s.g.attributes.position; for (let i = 0; i < P.count; i++) { const t = s.pat[2 * i] * TAU, y = lerp(neck(t), WAIST - 0.008, s.pat[2 * i + 1]); s.uv.set(shown(t, y), 2 * i); } s.tint = (p, u, v) => { const t = u * TAU, y = lerp(neck(t), WAIST - 0.008, v), k = clamp(fold(y, t) / 0.012, -1, 1); return shade(WHITE, lerp(0.8, 1, smooth(-0.8, 0.3, k)) * lerp(0.86, 1, smooth(0.0, 0.025, y - WAIST))); }; body_.push(s); }
    // The wide ribbed band at the waist, snug.
    ribs.push(band(Array.from({ length: 96 }, (_, i) => torso(0.56, (i / 96) * TAU, 0.03).p.setY((HEM + WAIST) / 2)), (WAIST - HEM) / 2 + 0.004, { thick: 0.0135, closed: true, mid: [C, (HEM + WAIST) / 2, 0], seg: 170, round: 14, flat: 3.4 }));
    // ---- sleeves: soft folds, a puffed end, a ribbed cuff; a stripe of honeycomb mesh between two lines of gel runs down the outside
    const WRIST = 0.238;
    for (const m of [1, -1]) {
      const { a, d } = ARMS[m], f = V(1, 0, 0).addScaledVector(d, -d.x).normalize(), o = f.clone().cross(d).normalize(); if (o.z * m < 0) o.negate();
      const out = (t) => f.clone().multiplyScalar(Math.cos(t)).addScaledVector(o, Math.sin(t)), table = Array.from({ length: 16 }, (_, i) => { const { c, line } = ARMS[m].ring(-0.05 + i * 0.025, 0, 48), l = line.map((p) => { const q = p.clone().sub(c); return [Math.atan2(q.dot(o), q.dot(f)), q.length()]; }).sort((x, y) => x[0] - y[0]); return ring((q) => { const w = round(q); let i = l.findIndex(([x]) => x >= w); if (i < 0) i = 0; const [x1, r1] = l[i], [x0, r0] = l[(i + 47) % 48], k = clamp((w - x0) / ((x1 - x0) || 1)); return Math.min(0.185, lerp(r0, r1, k)); }, { n: 48, soft: 3 }); });
      const arm = (t, q) => { const x = clamp((t + 0.05) / 0.025, 0, 14.999), i = Math.floor(x); return lerp(table[i](q), table[i + 1](q), x - i); }, free = (q) => 1 - 0.6 * smooth(0.1, -0.75, out(q).z * m), mid = (p) => a.clone().addScaledVector(d, p.clone().sub(a).dot(d)), slim = (t, q) => Math.min(arm(t, q), lerp(0.185, lerp(0.185, 0.118, smooth(0.05, -0.75, out(q).z * m)), smooth(0.05, 0.13, t))), put = (t, q, r) => a.clone().addScaledVector(d, t).addScaledVector(out(q), slim(t, q) + r);
      const FROM = -0.085, crease = (t, q) => 0.0075 * Math.sin(58 * t + 1.5 * Math.sin(q + 0.7 * m) + 0.8 * Math.sin(2 * q)) * smooth(0.02, 0.08, t) * smooth(WRIST, WRIST - 0.05, t) + 0.0045 * wave(q, 11, 0.8 * m) * smooth(WRIST - 0.05, WRIST - 0.01, t), full = (t) => 0.03 + 0.018 * smooth(-0.02, 0.05, t) + 0.024 * bump(t - (WRIST - 0.04), 0.034) - 0.02 * smooth(WRIST - 0.02, WRIST, t), sleeve = (t, q, r = 0) => put(t, q, full(t) * lerp(0.62, 1, free(q)) + crease(t, q) + r);
      const s = panel((u, v) => sleeve(lerp(FROM, WRIST, v), u * TAU), 84, 34, { facing: mid }), P = s.g.attributes.position, WIDE = 1.24;
      for (let i = 0; i < P.count; i++) { const u = s.pat[2 * i], t = lerp(FROM, WRIST, s.pat[2 * i + 1]); s.uv.set([(m > 0 ? 0.32 : 0.3) - m * (u - 0.2) , 0.66 + (t + 0.02) / (main.tall * WIDE)], 2 * i); }
      s.tint = (p, u, v) => { const t = lerp(FROM, WRIST, v), k = crease(t, u * TAU) / 0.0075; return shade(WHITE, lerp(0.8, 1, smooth(-1, 0.2, k)) * lerp(0.84, 1, smooth(0, 0.02, WRIST - t))); }; body_.push(s);
      ribs.push(band(Array.from({ length: 48 }, (_, i) => put(WRIST + 0.018, (i / 48) * TAU, 0.0165)), 0.029, { thick: 0.0125, closed: true, mid: a.clone().addScaledVector(d, WRIST + 0.018).toArray(), seg: 84, round: 12, flat: 3 }));
      const OUTER = 1.15, half = (t) => 0.036 * lerp(1, 0.72, smooth(0, WRIST, t)), line = (t, k, r) => { const w = half(t) / (arm(t, OUTER) + 0.05); return sleeve(t, OUTER + k * w, r); }, T0 = 0.012, T1 = WRIST - 0.012;
      stripes.push(panel((u, v) => line(lerp(T0, T1, v), 2 * u - 1, 0.0028), 8, 30, { facing: mid })); for (const k of [-1, 1]) gel.push(piping(Array.from({ length: 34 }, (_, i) => line(lerp(T0, T1, i / 33), k, 0.0035)), k * m > 0 ? AQUA : MINT, 0.0058, { mid: a.clone().addScaledVector(d, 0.1).toArray(), seg: 60 }));
      // The seam round the armhole: gel where the sleeve comes out of the body.
      gel.push(piping(Array.from({ length: 60 }, (_, i) => { const q = (i / 60) * TAU; let lo = FROM, hi = 0.14; const inside = (t) => { const p = sleeve(t, q), y = clamp(p.y, 0.56, 0.97), w = Math.atan2(p.z, p.x - C), e = at(y, w); return Math.hypot(p.x - C, p.z) < Math.hypot(e.x - C, e.z); }; for (let k = 0; k < 14; k++) { const x = (lo + hi) / 2; if (inside(x)) lo = x; else hi = x; } return sleeve(hi, q, 0.001); }), PEARL, 0.0065, { closed: true, seg: 110 }));
      if (m > 0) { // the scrunchie, on this wrist only, as in the model
        const n = 13; scrunchie.push(gores((u, v) => { const q = u * TAU, w = v * TAU, ripple = 1 + 0.34 * wave(q, n, 0.7 + 0.5 * Math.sin(w)) * (0.6 + 0.4 * Math.cos(w)); return put(WRIST + 0.028 + 0.03 * ripple * Math.sin(w) * 0.95, q, 0.046 + 0.029 * ripple * Math.cos(w)); }, n * 12, 16, n, { facing: (p) => { const t = p.clone().sub(a).dot(d), c = a.clone().addScaledVector(d, WRIST + 0.028), x = p.clone().sub(a).addScaledVector(d, -t).normalize(); return c.addScaledVector(x, 0.19); } }));
      }
    }
    // ---- the hood: it lies on the back like a soft bag and runs out into two narrow lapels in front
    const back = (t) => smooth(48, 118, side(t)), bag = (flat_) => {
      const loops = [[0.4, 0.026, 0.1], [0.62, 0.03, 0.105], [0.83, 0.022, 0.085]];
      return (t, v) => {
        const k = back(t), b = smooth(95, 170, side(t)), y0 = neck(t), form = [[y0 - 0.012, -0.004], [y0 + lerp(0.004, 0.012, k), lerp(0.014, 0.03, k)], [y0 + lerp(0.002, 0.006, k), lerp(0.024, 0.07 - 0.045 * flat_, k)], [y0 - lerp(0.018, 0.05, k), lerp(0.022, 0.09 - 0.068 * flat_, k)], [y0 - lerp(0.034, 0.085 + 0.13 * b, k), lerp(0.012, 0.066 - 0.048 * flat_, k)], [y0 - lerp(0.04, 0.088 + 0.155 * b, k), -0.006]];
        const x = clamp(v) * 5, i = Math.min(4, Math.floor(x)), f = x - i, g = (j, q) => form[clamp(j, 0, 5)][q], cat = (q) => { const [p0, p1, p2, p3] = [g(i - 1, q), g(i, q), g(i + 1, q), g(i + 2, q)]; return 0.5 * (2 * p1 + (p2 - p0) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f * f + (3 * p1 - p0 - 3 * p2 + p3) * f ** 3); };
        let fo = 0; const sag = (round(t - Math.PI) * 0.42) ** 2; for (const [c, up, w] of loops) { const e = (v - c + 0.5 * sag) / w; fo += up * (e > 0 ? bump(e, 0.6) : bump(e, 1.2)) - 0.5 * up * bump(e - 1.1, 0.4); } fo *= (1 - 0.75 * flat_) * b * smooth(0.22, 0.34, v) * smooth(1, 0.9, v);
        return torso(cat(0) - 0.25 * Math.max(0, fo), t, off(cat(0)) + cat(1) + fo).p;
      };
    }, hood = bag(0), HT = (u) => lerp(0.012, TAU - 0.012, u);
    const outer = panel((u, v) => hood(HT(u), lerp(0.3, 1, v)), 132, 26), flatOuter = panel((u, v) => bag(1)(HT(u), lerp(0.3, 1, v)), 132, 26), inner = panel((u, v) => hood(HT(u), lerp(0, 0.31, v)), 132, 7, { facing: (p) => V(p.x + (p.x - C) * 0.5, p.y - 0.2, p.z * 1.5) }), flatInner = panel((u, v) => bag(1)(HT(u), lerp(0, 0.31, v)), 132, 7, { facing: (p) => V(p.x + (p.x - C) * 0.5, p.y - 0.2, p.z * 1.5) });
    { const P = outer.g.attributes.position; for (let i = 0; i < P.count; i++) { const t = HT(outer.pat[2 * i]), v = outer.pat[2 * i + 1]; outer.uv.set([0.86 - ((t / TAU) * TURNS) / 1.35, 0], 2 * i); } const at_ = (i) => V(0, 0, 0).fromBufferAttribute(P, i), across = 27; for (let c = 0; c * across < P.count; c++) for (let j = 0, d = 0; j < across; j++) { const i = c * across + j; if (j) d += at_(i).distanceTo(at_(i - 1)); outer.uv[2 * i + 1] = 0.745 + d / (main.tall * 1.35); }
      outer.tint = (p, u, v) => { const t = HT(u), b = smooth(95, 170, side(t)), sag = (round(t - Math.PI) * 0.42) ** 2, w = lerp(0.3, 1, v); let k = 0; for (const c of [0.4, 0.62, 0.83]) k = Math.max(k, bump((w - c + 0.5 * sag - 0.105) / 0.045, 1)); return shade(WHITE, 1 - 0.26 * b * k); }; }
    hoods.push(outer); lining.push(inner);
    // White pearly ruffles along the edge of the hood and down one side of the zip.
    { const lip = (t, v) => { const w = wave(t, 44, 0.4), wide = lerp(0.42, 0.2, back(t)), p = hood(t, 0.345 + wide * v), n = torso(neck(t), t, 0).n.lerp(V(0, 1, 0), 0.35 * back(t)).normalize(); return p.addScaledVector(n, 0.005 + 0.013 * v + 0.0105 * w * v ** 0.8); };
      { const f = panel((u, v) => lip(HT(u), v), 440, 4, { facing: (p) => V(C, p.y - 0.12, 0) }); f.tint = (p, u, v) => shade(WHITE, lerp(0.74, 1, smooth(-0.9, 0.3, wave(HT(u), 44, 0.4)) * smooth(0, 0.6, v) + 0.4 * (1 - smooth(0, 0.6, v)))); frills.push(f); }
      gel.push(piping(Array.from({ length: 110 }, (_, i) => hood(HT(i / 109), 0.335).add(V(0, 0.003, 0))), PINK, 0.0066, { seg: 190 }), piping(Array.from({ length: 200 }, (_, i) => lip(HT(i / 199), 1)), PEARL, 0.0032, { seg: 440, round: 6 }));
      const zipFrill = (y, v) => { const w = wave(y * 40, 5, 0.6), t = (y0, x) => torso(y0, x / 0.5, Math.max(off(y0), 0.0475 * smooth(WAIST + 0.016, WAIST, y0))).p; const p = t(y, 0.017 + 0.036 * v ** 0.9), n = torso(y, 0.05, 0).n; return p.addScaledVector(n, 0.009 + 0.012 * v + 0.0085 * w * v); };
      frills.push(panel((u, v) => zipFrill(lerp(POINT + 0.004, HEM + 0.004, u), v), 200, 3)); }
    // ---- the zip: tape, two rows of teeth and a bubble to pull it
    { const zip = (y, x, o = 0) => { const q = torso(y, 0, Math.max(off(y), 0.0465 * smooth(WAIST + 0.016, WAIST, y))); return q.p.addScaledVector(q.n, o).add(V(0, 0, x)); }, top = POINT + 0.006, low = HEM + 0.004;
      tape.push(panel((u, v) => zip(lerp(top, low, v), lerp(-0.0155, 0.0155, u), 0.0035 + 0.0022 * (1 - (2 * u - 1) ** 2)), 6, 24)); const n = 46; for (let i = 0; i < n; i++) { const y = lerp(top - 0.006, low + 0.004, i / (n - 1)), m = i % 2 ? 1 : -1, q = torso(y, 0, 0).n; teeth.push(moved(cushion(rounded([[-0.0052, -0.0022], [0.0052, -0.0022], [0.0052, 0.0022], [-0.0052, 0.0022]], 0.2), 0.0034, { around: 10, rings: 2, back: 0 }), standing(zip(y, 0.0024 * m, 0.0053), q))); }
      const s = zip(top - 0.012, 0, 0.0095), nz = torso(top - 0.012, 0, 0).n; teeth.push(moved(cushion(rounded([[-0.0105, -0.0125], [0.0105, -0.0125], [0.0085, 0.0125], [-0.0085, 0.0125]], 0.2), 0.0065, { around: 24, rings: 3 }), standing(s, nz)));
      const c = zip(top - 0.057, 0, 0.023), r = 0.0225; gel.push(...tinted(clear(AQUA, c, r, nz), puffs([[c, r]], { detail: 5 }))); teeth.push(tube(Array.from({ length: 16 }, (_, i) => { const w = (i / 16) * TAU; return zip(top - 0.027 + 0.0125 * Math.cos(w), 0.007 * Math.sin(w), 0.0165); }), { closed: true, a: 0.0024, b: 0.0024, seg: 24, round: 7 })); }
    // Two thin cords out of the hood, each with a drop of gel at its end.
    for (const m of [1, -1]) { const long_ = m > 0 ? 0.15 : 0.125, start = 10.5, line = Array.from({ length: 12 }, (_, i) => { const k = i / 11, y = neck(deg(start)) - 0.012 - long_ * k, t = deg(m * (start - 1.2 * k + 0.9 * Math.sin(5 * k))); return at(y, t, 0.0045 + 0.012 * bump(k - 0.1, 0.14)); }); tape.push(cord(line, 0.0052, { seg: 40, mid: [C, 0.8, 0] })); const e = line.at(-1), n = V(e.x - C, 0, e.z).normalize(), c = e.clone().addScaledVector(n, 0.006).add(V(0, -0.012, 0)); gel.push(...tinted(clear(m > 0 ? MINT : ROSE, c, 0.0135, n), puffs([[c, 0.0135, 1.35]], { detail: 4 }))); }
    const small = { size: 320, bumpy: 256 }, mint = await mesh(ink("#8df2d6"), small), white = await mesh(ink("#eafcff"), { wide: 0.07, ...small }), butter = await rib(BUTTER, { size: 384, bumpy: 320 }), ruffle = await pearl(), shine = await aurora();
    const lies = becoming(outer, flatOuter), liesIn = becoming(inner, flatInner), low = (k0) => (p) => (Math.abs(p.z) > 0.56 ? V(0, 0, 0) : V(p.x - C, 0, p.z).normalize().multiplyScalar(k0 * smooth(0.66, 0.58, p.y)));
    this.morphs = { PantsOn_Fit: low(0.03), SkirtOn_Fit: low(0.035), CapeOn_Fit: (p) => lies(p) || liesIn(p) || V(0, 0, 0), BackpackOn_Fit: (p) => lies(p) || liesIn(p) || V(0, 0, 0) };
    return {
      DaydreamHoodie_Print: { ...SPORT, sheenColor: "#ffe6f4", art: main, shapes: light([...body_, ...hoods], 0.6, 0.004) },
      DaydreamHoodie_Mesh: { ...SPORT, art: mint, shapes: light(clad(mint, lining), 0.6) }, DaydreamHoodie_Stripe: { ...SPORT, art: white, shapes: clad(white, stripes) },
      DaydreamHoodie_Rib: { ...KNIT, art: butter, shapes: light(clad(butter, ribs, { even: true }), 0.5) }, DaydreamHoodie_Frill: { ...SHEER, sheenColor: "#fff0fa", art: ruffle, shapes: light(clad(ruffle, frills), 0.7, 0.004) },
      DaydreamHoodie_Scrunchie: { ...SHEER, art: shine, shapes: light(clad(shine, scrunchie), 0.7, 0.004) }, DaydreamHoodie_Gel: { ...GEL, shapes: light(gel, 0.6, 0.004) },
      DaydreamHoodie_Zip: { rough: 0.35, coat: 0.2, art: plain, shapes: [...tinted(LILAC, tape), ...tinted(ink("#ffffff"), teeth)] },
    };
  } },

  // Leggings with a high honeycomb waistband. They take the place of the Strawberry Leggings, which fit each friend's legs already.
  "daydream-leggings": { slot: "legs", async files(out, temp) {
    const main = await sky("aero-lilac", 0.985, { drops: LEGGINGS_DROPS }), mint = await mesh(ink("#8df2d6"), { wide: 0.1 }), PRINT = { level: 0.372, line: 0.44 }, done = [];
    for (const friend of ["cat", "bear", "penguin"]) {
      const { was, index } = legwear(openGlb(path.join(REPO, `art/character/control_rig/originals/new-cloth/strawberry-leggings-${friend}.glb`))), FRONT = 0.6, BACK = -0.1, pos = [], uv = [], ix = [], at = new Map();
      // Round the outside the print runs like on the hoodie; between the legs its other half goes from front to back, so that it meets itself again.
      for (let i = 0; i < index.length; i += 3) {
        const t = index.slice(i, i + 3), P = t.map((k) => was[k]), m = P.reduce((a, p) => a + p.z, 0) >= 0 ? 1 : -1, n = P[1].clone().sub(P[0]).cross(P[2].clone().sub(P[0])).normalize(), c = P[0].clone().add(P[1]).add(P[2]).multiplyScalar(1 / 3); if (n.dot(V(c.x - 0.23, 0, c.z - 0.245 * m)) < 0) n.negate(); const inner = c.y < 0.262 && c.z * m < 0.2 && n.z * m < -0.35;
        t.forEach((k, j) => { const p = P[j], w = Math.atan2(p.z * m, p.x - C), back = 0.5 - (Math.max(0, w) / TAU) * TURNS, s = clamp((FRONT - p.x) / (FRONT - BACK)), u = inner ? 0.5 - 0.5 * s : back, id = `${p.toArray().map((x) => Math.round(x * 2e4)).join()}|${m}|${inner}`; if (!at.has(id)) { at.set(id, pos.length / 3); pos.push(p.x, p.y, p.z); uv.push(m > 0 ? u : 1 - u, PRINT.line - (p.y - PRINT.level) / main.tall); } ix.push(at.get(id)); });
      }
      const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); smoothLight(g);
      const cloth = { g, uv: Float32Array.from(uv), pat: Float32Array.from(uv) }, hull = onto(cloth), LEVEL = 0.52, whole = closed(hull, 0.3, LEVEL), back = whole.patch(0.3, LEVEL); // closed behind the tail
      { const Q = back.g.attributes.position; for (let i = 0; i < Q.count; i++) { let w = Math.atan2(Q.getZ(i), Q.getX(i) - C); if (w < 0) w += TAU; back.uv.set([0.5 - (w / TAU) * TURNS, PRINT.line - (Q.getY(i) - PRINT.level) / main.tall], 2 * i); } }
      const top = Math.max(...was.map((p) => p.y)), ringAt = (y, off) => Array.from({ length: 72 }, (_, i) => { const t = (i / 72) * TAU; return whole(Math.min(y, LEVEL - 0.002), t, off).p.setY(y); });
      const belt = clad(mint, [band(ringAt(top - 0.026, 0.0045), 0.03, { thick: 0.0085, closed: true, mid: [C, top, 0], seg: 130, round: 12, flat: 3.4 })], { even: true })[0], gel = [piping(ringAt(top - 0.057, 0.0085), ROSE, 0.0058, { closed: true, seg: 130 }), piping(ringAt(top + 0.003, 0.0075), PEARL, 0.0052, { closed: true, seg: 130 })];
      const name = `daydream-leggings-${friend}.glb`, still = () => null, text = await onLegwear(`strawberry-leggings-${friend}`, path.join(out, name), { temp, node: "DaydreamLeggings", materials: { DaydreamLeggings_Print: { ...SPORT, sheenColor: "#efe6ff", art: main, shapes: [cloth, back] }, DaydreamLeggings_Belt: { ...SPORT, art: mint, shapes: [belt] }, DaydreamLeggings_Gel: { ...GEL, shapes: gel } }, keys: { UnderShorts_Fit: still, UnderSnowPants_Fit: still, PantsOn_Fit: still, SkirtOn_Fit: still, BootsOn_Tuck: still } });
      done.push([name, text.join("\n   ")]);
    }
    return done;
  } },

  "daydream-socks": { slot: "shoes", node: "DaydreamSocks", async make() { // worn over the ankles
    const ruffles = [], shaft = [], slouch = [], gel = [], TOP = 0.274, MID = 0.218;
    for (const m of [1, -1]) {
      const at = (y, q, r) => V(LEG.x, y, m * LEG.z).addScaledVector(way(q), LEG.far(m)(y, q) + r), mid = (p) => V(LEG.x, p.y, m * LEG.z), inner = (q) => 1 - 0.62 * smooth(0.15, 0.8, -Math.sin(q) * m); // less where the legs meet
      shaft.push(gores((u, v) => at(lerp(TOP, MID - 0.02, v), u * TAU, 0.0145), 96, 4, 8, { facing: mid }));
      for (const [y, colour] of [[0.2345, AQUA]]) gel.push(piping(Array.from({ length: 60 }, (_, i) => at(y, (i / 60) * TAU, 0.0165)), colour, 0.0052, { closed: true, seg: 96 }));
      // Two ruffles on top: one stands up, the other falls over the shaft.
      const frill = (up, wide, n, k, amp) => (u, v) => { const q = u * TAU, g = inner(q), w = wave(q, n, k); return at(TOP - 0.004 + up * v + 0.005 * v * w, q, 0.016 + g * (wide * v ** 0.75 + amp * v ** 0.6 * w)); }, RUFFLES = [[0.032, 0.038, 15, 0.9 * m, 0.014], [-0.03, 0.056, 14, 2.1 * m, 0.0135]];
      for (const [up, wide, n, k, amp] of RUFFLES) { const f = frill(up, wide, n, k, amp), s = gores(f, n * 13, 6, n, { facing: mid }); s.tint = (p, u, v) => shade(WHITE, lerp(0.72, 1, smooth(-0.9, 0.4, wave(u * TAU, n, k)) * smooth(0, 0.5, v) + 0.35 * (1 - smooth(0, 0.5, v)))); ruffles.push(s); gel.push(piping(Array.from({ length: 110 }, (_, i) => f(i / 110, 1)), PEARL, 0.0034, { closed: true, seg: 190, round: 6 })); }
      // Below: thick, soft knit that has slid down in rolls, one hanging over the other.
      const rolls = [[0.2, 0.062, 0.3, 0.4], [0.62, 0.084, 0.34, 2.6]], roll = (q, v) => { let r = 0; for (const [c, high, w, turn] of rolls) { const x = (v - c - 0.05 * Math.sin(q + turn * m) - 0.02 * Math.sin(2 * q + 2 * turn)) / w; r = Math.max(r, high * (x > 0 ? Math.sqrt(Math.max(0, 1 - (x / 0.62) ** 2)) : Math.max(0, 1 - (x / 1.05) ** 2) ** 0.8) * (1 + 0.16 * Math.sin(3 * q + turn))); } return r; };
      const s = gores((u, v) => { const q = u * TAU, e = smooth(0, 0.04, v); return at(lerp(MID + 0.006, 0.118, v) - 0.12 * inner(q) * roll(q, v), q, 0.015 + 0.012 * e * inner(q) + inner(q) * roll(q, v) * e + 0.0016 * Math.sin(26 * q)); }, 150, 40, 10, { facing: mid }); s.tint = (p, u, v) => shade(WHITE, lerp(0.66, 1, smooth(0.0, 0.034, roll(u * TAU, v)))); slouch.push(s);
    }
    const shine = await aurora(), butter = await cable(BUTTER), white = await cable(ink("#fbfaff"), { wide: 0.12, size: 384 });
    return { DaydreamSocks_Ruffle: { ...SHEER, art: shine, shapes: light(clad(shine, ruffles), 0.7, 0.004) }, DaydreamSocks_Shaft: { ...KNIT, sheenColor: "#ffffff", art: white, shapes: clad(white, shaft, { even: true }) }, DaydreamSocks_Slouch: { ...KNIT, art: butter, shapes: light(clad(butter, slouch), 0.7, 0.004) }, DaydreamSocks_Gel: { ...GEL, shapes: light(gel, 0.5) } };
  } },

  "daydream-sneakers": { slot: "shoes", node: "DaydreamSneakers", async make() {
    const upper = [], tongue = [], lining = [], gel = [], sole = [], tread = [], lace = [], GROUND = -0.068; this.still = [];
    for (const s of [1, -1]) {
      const place = new THREE.Matrix4().makeTranslation(0.265, 0, s * 0.272).multiply(new THREE.Matrix4().makeRotationY(s * -0.07)), put = (to, ...q) => { for (const x of q) to.push(moved(x, place)); }, mid = (p) => V(0.03, p.y, 0), HIGH = 0.112;
      const out = (t) => { const c = Math.cos(t), n = Math.sin(t); return [0.078 + Math.sign(c) * Math.abs(c) ** 0.8 * 0.328, Math.sign(n) * Math.abs(n) ** 0.88 * 0.22 * (1 + 0.05 * c)]; }, ankle = (t) => [0.012 + Math.cos(t) * 0.268, Math.sin(t) * 0.226];
      const at = (t, v, off = 0) => { const a = out(t), b = ankle(t), w = clamp(v) ** 2, more = Math.sin(Math.PI * clamp(v * 1.12)) * 0.024 + off, x = a[0] + (b[0] - a[0]) * w, z = a[1] + (b[1] - a[1]) * w, d = Math.hypot(x - 0.03, z), rise = 1 + 0.22 * smooth(110, 165, side(t)) + 0.1 * smooth(60, 20, side(t)); return V(x + ((x - 0.03) / d) * more, 0.032 + HIGH * rise * Math.sign(v) * Math.abs(v) ** 0.86, z + (z / d) * more); };
      { const back = place.clone().invert(); this.still.push({ name: s > 0 ? "ToeR" : "ToeL", bone: s > 0 ? "Bone_002" : "Bone_005", at: V(0.3, 0.05, 0).applyMatrix4(place), share: (p) => { if (p.z * s < 0) return 0; const q = p.clone().applyMatrix4(back); return smooth(0.12, 0.4, q.x) * smooth(0.17, 0.15, q.y); } }); } // the toe keeps its shape when the shin leans over it
      put(upper, panel((u, v) => at(u * TAU + Math.PI, lerp(0.99, 0, v)), 88, 15, { facing: mid }));
      // Glossy gel laid on top: a round toe cap, a heel cup and a big wave along both sides.
      const lens = (e) => Math.sqrt(clamp(e)), patch = (f, nu, nv, colour, thick = 0.013) => put(gel, ...tinted(colour, panel((u, v) => { const [t, h] = f(u, 1 - v), e = lens(7 * Math.min(u, 1 - u, v * 0.9 + 0.02, 1 - v)); return at(t, h, 0.003 + thick * e); }, nu, nv, { facing: mid })));
      const glossy = (colour) => (p) => mix(colour, WHITE, 0.32 * smooth(0.03, 0.12, p.y)), cap = (t) => 0.42 * Math.max(0, Math.cos(Math.min(1.55, side(t) / DEG * 1.12))) ** 0.6;
      patch((u, v) => { const t = lerp(-1.36, 1.36, u); return [t, lerp(-0.03, Math.max(0.02, cap(t)), v)]; }, 44, 10, glossy(PINK)); patch((u, v) => { const t = Math.PI + lerp(-0.85, 0.85, u); return [t, lerp(-0.03, 0.12 + 0.52 * Math.sin(Math.PI * u) ** 0.6, v)]; }, 34, 10, glossy(MINT));
      for (const m of [1, -1]) { // the wave: it starts wide at the heel, dips, and runs out in a point beside the toe cap
        const line = (u) => 0.5 + 0.17 * Math.sin(u * 5.1 + 0.4) - 0.22 * u, half = (u) => 0.3 * Math.sin(Math.PI * clamp(0.1 + 0.9 * u)) ** 0.7 * (1 - 0.55 * u);
        patch((u, v) => [m * lerp(2.38, 0.98, u), Math.max(-0.02, line(u) + (2 * v - 1) * half(u))], 40, 8, glossy(MINT), 0.016); put(gel, piping(Array.from({ length: 26 }, (_, i) => { const u = lerp(0.04, 1, i / 25); return at(m * lerp(2.38, 0.94, u), Math.max(0.02, line(u) + half(u) + 0.05), 0.004); }), AQUA, 0.006, { mid: [0.03, 0.1, 0], seg: 44 }));
      }
      // Padded collar and tongue; a gel heart at the heel.
      put(lining, tube(Array.from({ length: 48 }, (_, i) => at((i / 48) * TAU, 1, -0.005)), { closed: true, a: 0.0175, b: 0.0205, mid: [0.03, 0.17, 0], seg: 84, round: 12 }));
      const flap = (u, v) => { const x = (2 * u - 1) * lerp(0.42, 0.36, v), e = lens(7 * Math.min(u, 1 - u, 1 - v + 0.02)), k = lerp(0.42, 1.04, v); return at(x, Math.min(k, 1), 0.006 + 0.017 * e).add(V(0.02 * Math.max(0, k - 1), Math.max(0, k - 1) * 0.2, 0)); };
      put(tongue, panel((u, v) => flap(u, 1 - v), 24, 14, { facing: mid })); put(gel, ...tinted((p) => mix(ROSE, WHITE, 0.5 * smooth(0.06, 0.12, p.y)), moved(cushion(heart(0.036), 0.014, { around: 40, rings: 6, back: 0 }), standing(at(Math.PI, 0.32, 0.013), [-1, 0.1, 0]))));
      // Laces: flat cords over the tongue, and a small bow with long loops.
      const V4 = [0.5, 0.64, 0.78, 0.93], wide = (v) => 0.34 + 0.06 * v; for (let k = 0; k < 4; k++) put(lace, tube(Array.from({ length: 13 }, (_, j) => { const q = (j - 6) / 6; return at(q * wide(V4[k]), V4[k] - 0.03 * (1 - q * q), 0.007 + 0.024 * (1 - q ** 4)); }), { a: 0.0052, b: 0.0125, seg: 22, round: 9, flat: 2.8, mid: [-0.2, -0.2, 0] }));
      for (const v of V4) for (const m of [1, -1]) put(gel, ...tinted(AQUA, puffs([[at(m * wide(v) * 1.02, v, 0.006), 0.0115]], { detail: 2 })));
      { const knot = standing(at(0, 0.86, 0.04), [0.78, 0.62, 0]); for (const m of [1, -1]) { put(lace, moved(tube(Array.from({ length: 14 }, (_, i) => { const t = (i / 14) * TAU; return [m * (0.056 - 0.056 * Math.cos(t)), 0.032 * Math.sin(t) * (1.2 - Math.cos(t)) * 0.7 - 0.1 * (0.056 - 0.056 * Math.cos(t)), 0.012 + 0.013 * Math.sin(t / 2)]; }), { closed: true, a: 0.0048, b: 0.009, seg: 32, round: 8 }), knot), moved(tube([[0, 0, 0.012], [m * 0.03, -0.034, 0.018], [m * 0.05, -0.08, 0.004]], { a: 0.0048, b: 0.0085, seg: 12, round: 8 }), knot)); } put(lace, moved(puffs([[[0, 0, 0.016], 0.0155]], { detail: 2 }), knot)); }
      // The sole: thick white foam that swells towards the heel, a groove with clear air bubbles in it, a mint tread.
      const block = (k0, form, more = () => 0) => panel((u, v) => { const x = v * (form.length - 1), i = Math.min(form.length - 2, Math.floor(x)), f = x - i, k = lerp(form[i][0], form[i + 1][0], f), y = lerp(form[i][1], form[i + 1][1], f), t = u * TAU, q = out(t), w = more(t, y) * smooth(0.6, 0.95, k); return V(0.078 + (q[0] - 0.078) * (k * k0 + w), y, q[1] * (k * k0 + w)); }, 150, form.length - 1, { facing: () => V(0.078, 0, 0) });
      const soft = (lo, hi, r) => [[0, lo], [0.7, lo], [0.95, lo + r * 0.1], [0.99, lo + r * 0.45], [1, lo + r], [1.012, (lo + hi) / 2], [1, hi - r], [0.99, hi - r * 0.45], [0.95, hi - r * 0.1], [0.7, hi], [0, hi]], heel = (t) => 0.05 * smooth(80, 165, side(t));
      put(sole, block(1.065, soft(0.008, 0.05, 0.014), heel), block(1.05, soft(GROUND + 0.012, -0.022, 0.012), (t) => heel(t) * 0.8), block(0.97, [[0, -0.03], [1, -0.03], [1, 0.015], [0, 0.015]], heel)); put(gel, ...[[0.24, 0.074, ROSE], [-0.06, 0.056, AQUA]].map(([x, size, colour]) => tinted((p) => mix(colour, WHITE, 0.25), moved(cushion(heart(size), 0.007, { around: 40, rings: 5, back: 0 }), standing([x, GROUND + 0.001, 0], [0.03, -1, 0])))[0])); put(tread, block(1.03, soft(GROUND, GROUND + 0.02, 0.006), (t, y) => heel(t) * 0.7 - 0.035 * smooth(0.4, 0.8, Math.cos(t * 24)) * smooth(GROUND + 0.016, GROUND + 0.006, y)));
      for (let i = 0; i < 30; i++) { const t = (i / 30) * TAU, q = out(t), k = 1.03 + heel(t), c = V(0.078 + (q[0] - 0.078) * k, -0.0065, q[1] * k), n = V(q[0] - 0.078, 0, q[1]).normalize(), r = 0.022; put(gel, ...tinted(clear([AQUA, PINK, MINT][i % 3], c, r, n), puffs([[c, r]], { detail: 2 }))); }
    }
    const under = (s) => { const P = s.g.attributes.position, N = s.g.attributes.normal; for (let i = 0; i < P.count; i++) if (N.getY(i) < -0.6) s.uv.set([P.getX(i) / 0.2, P.getZ(i) / 0.2], 2 * i); return s; }; // straight honeycomb below the shoe
    const main = await jelly(), grip = await mesh(MINT, { wide: 0.17, size: 384 }), white = await mesh(ink("#f6fbff"), { wide: 0.09, size: 384 }), soft_ = await cable(LILAC, { wide: 0.1, size: 256 }), foam = await fabric("floating-bubblegum/nubuck.webp", { wide: 0.26, size: 256, colour: ink("#fbfbff"), own: 0, deep: 0.5, high: 0.0008 }), cotton = await rib(ink("#fff6dc"), { wide: 0.05, size: 192, bumpy: 192 });
    return { DaydreamSneakers_Upper: { rough: 0.5, coat: 0.15, sheen: 0.2, sheenColor: "#fff0f8", shine: 2, art: main, shapes: light(clad(main, upper, { even: true }), 0.7, 0.004) }, DaydreamSneakers_Tongue: { ...SPORT, art: white, shapes: clad(white, tongue) }, DaydreamSneakers_Lining: { ...KNIT, sheenColor: "#f2eaff", art: soft_, shapes: light(clad(soft_, lining), 0.6) }, DaydreamSneakers_Gel: { ...GEL, shapes: light(gel, 0.6, 0.004) }, DaydreamSneakers_Sole: { rough: 0.5, coat: 0.15, art: foam, shapes: light(clad(foam, sole), 0.4, 0.004) }, DaydreamSneakers_Tread: { rough: 0.4, coat: 0.15, art: grip, shapes: light(clad(grip, tread).map(under), 0.4, 0.004) }, DaydreamSneakers_Laces: { ...KNIT, art: cotton, shapes: light(clad(cotton, lace, { turn: true }), 0.6) } };
  } },
  // Short wavy hair with a middle parting: curtain bangs that sweep to the sides, loose wavy locks, and glossy flower clips. The locks swing.
  "daydream-hair": { slot: "hat", node: "DaydreamHair", async make() {
    const hair = await fabric("crimson-ribbon/hair.webp", { wide: 0.13, size: 512, colour: CARAMEL, own: 0, deep: 0.48, high: 0.0013, full: { high: 0.2, size: 448, gloss: 1, dark: 0.2 } }), mids = V(HEAD.x, HEAD.y, 0), flat_ = new THREE.Matrix4(), SHINE = { rough: 0.4, sheen: 0.5, sheenColor: "#ffe3d2", coat: 0.18 };
    const along = (list) => { const c = new THREE.CatmullRomCurve3(list.map(([a, b]) => V(a, b, 0)), false, "centripetal"); return (t) => { const p = c.getPoint(clamp(t)); return [p.x, p.y]; }; };
    let count = 0; const coloured = (s, top = 1.9, low = 0.7) => { const own = [1.04, 0.9, 1.14, 0.86, 1, 1.18, 0.94][count++ % 7]; return Object.assign(s, { tint: (p) => { const k = smooth(top, low, p.y); return [lerp(0.84, 1.04, k) * own, lerp(0.76, 1.04, k) * own, lerp(0.72, 1.14, k) * own]; } }); };
    /** A wide lock on the head along places [side, height] in degrees: round on top, closed below, with soft furrows. wide(t): half its width in degrees; high(t): how far it stands off the head. */
    const sweep = (list, wide, { lift = 0.03, thick = 0.034, high = () => 0, long = 40, around = 14, furrows = 2, start = 0.5, tip = 0.8 } = {}) => {
      const L = along(list), top = Math.round(around * 0.7);
      return coloured(panel((u, v) => {
        const i = u * around, up = i <= top, x = up ? (2 * i) / top - 1 : 1 - (2 * (i - top)) / (around - top), [a, b] = L(v), [a1, b1] = L(Math.min(1, v + 0.01)), [a0, b0] = L(Math.max(0, v - 0.01)), c = Math.cos(b / DEG), da = (a1 - a0) * c, db = b1 - b0, d = Math.hypot(da, db) || 1, end = Math.sqrt(Math.max(0, 1 - clamp((v - tip) / (1 - tip)) ** 2.2)), w = x * wide * lerp(start, 1, smooth(0, 0.35, v)) * end;
        const dome = Math.max(0, 1 - Math.abs(x) ** 2.6) ** 0.5, groove = 1 - 0.14 * (0.5 + 0.5 * Math.cos((x + 1) * Math.PI * (furrows + 1))) * smooth(0.02, 0.2, v) * smooth(1, 0.75, Math.abs(x)), form = lerp(start, 1, smooth(0, 0.3, v)) * end;
        return headAt(a + (-db / d) * w / Math.max(0.3, c), b + (da / d) * w, lift + high(v) + (up ? thick * dome * groove : -0.3 * thick * dome) * form);
      }, around, long, { middle: 0.35, facing: (p) => p.clone().sub(mids).multiplyScalar(0.7).add(mids) }));
    };
    /** A long lock along points: full in the middle, with a pointed end. */
    const lock = (points, wide, thick, { mid = mids.toArray(), seg = 56, start = 0.4, full = 0.45, tip = 1.8 } = {}) => { const form = (t) => lerp(start, 1, smooth(0, 0.3, t)) * Math.max(0.02, 1 - Math.max(0, (t - full) / (1 - full)) ** tip) ** 0.85; return coloured(tube(points, { a: (t) => thick * form(t), b: (t) => wide * form(t), mid, seg, round: 14, flat: 2.15, ridge: (t, w) => 0.04 * Math.cos(w * TAU * 5) * smooth(1, 0.8, t) })); };
    // Curtain bangs, open in the middle as in the model: from the parting they roll outwards over the forehead and end in a curl beside the eyes.
    const fringe = []; for (const m of [1, -1]) { const S = (list, wide, o) => fringe.push(sweep(list.map(([a, b]) => [a * m, b]), wide, o)), roll = (up) => (v) => up * Math.sin(Math.PI * clamp(v * 1.05)) ** 1.2;
      S([[3, 74], [15, 61], [30, 49], [45, 36], [57, 20], [63, 3], [60, -10], [64, -19]], 9.5, { lift: 0.034, high: roll(0.03) });
      S([[2.5, 71], [11, 57], [22, 45], [36, 35], [49, 24], [57, 11], [55, 0], [60, -8]], 8.5, { lift: 0.04, high: roll(0.045), thick: 0.036 });
      S([[2, 67], [7, 53], [14, 42], [25, 33.5], [37, 27], [47, 18.5], [49, 9], [54, 3]], 7.4, { lift: 0.042, high: roll(0.055), thick: 0.034 });
      S([[1.5, 63], [4, 50], [8, 39], [14, 31.5], [23, 26.5], [32, 23.5], [38, 18.5], [38, 13.5]], 5.4, { lift: 0.044, high: roll(0.05), thick: 0.028, start: 0.3 });
      S([[4, 69], [16, 54], [30, 42], [44, 30], [55, 16], [60, 2]], 3.2, { lift: 0.078, high: roll(0.035), thick: 0.017, around: 10, furrows: 1, start: 0.1 }); S([[3, 62], [9, 48], [18, 37], [30, 30.5], [41, 23], [46, 14]], 2.6, { lift: 0.082, high: roll(0.04), thick: 0.015, around: 10, furrows: 1, start: 0.1 });
    }
    // Plain hair below everything, so that no fur shows between the locks, with a parting in the middle.
    const low = (t) => { const d = side(t); return lerp(34, -36, smooth(44, 64, d)) - 4 * smooth(105, 135, d); }, under = coloured(panel((u, v) => { const t = u * TAU - Math.PI, h = lerp(89.5, low(t), v); return headAt(t * DEG, h, 0.024 - 0.014 * smooth(0.96, 1, v)); }, 120, 22, { facing: () => mids }));
    // Broad locks from the parting over the crown, down the sides and the back, where they hang on in waves.
    const crown = [], backs = [], fronts = { L: [], R: [] };
    for (const m of [1, -1]) for (const [d, wide, lift] of [[76, 12, 0.036], [96, 12.5, 0.034], [116, 12.5, 0.037], [136, 12, 0.034], [156, 11.5, 0.037], [172, 10.5, 0.034]]) { const s = (d / 20) % 2 < 1 ? 1 : -1; crown.push(sweep([...(d > 150 ? [[d * 0.94, 86], [d * 0.96, 71], [d * 0.98, 56]] : [[lerp(8, d, 0.1), 82], [d * 0.62, 71], [d * 0.86, 56]]), [d * 0.97 + s * 2, 38], [d - s * 2.6, 20], [d + s * 3, 3], [d - s * 2, -20]].map(([a, b]) => [a * m, b]), wide, { lift, thick: 0.04, furrows: 3, tip: 0.86 })); }
    const hang = (d, top, end, waves, amp, phase, out, wide, thick, o = {}) => { // hangs from the head at `top` degrees down to the height `end`
      const a = deg(d), on = [66, 46, 26, 8, -8].filter((h) => h <= top).map((h, i) => headAt(d, h, [0.012, 0.042, 0.05, 0.05, 0.05][i])), p0 = on.at(-1), n = 9, S = V(-Math.sin(a), 0, Math.cos(a)), R = V(Math.cos(a), 0, Math.sin(a) * 1.1), r0 = p0.clone().sub(V(HEAD.x, p0.y, 0)).length(); const pts = [...on]; for (let i = 1; i <= n; i++) { const k = i / n, w = Math.sin(k * waves * TAU + phase), c = Math.cos(k * waves * TAU + phase), e = p0.clone().setY(lerp(p0.y, end, k)); e.addScaledVector(S, amp * smooth(0, 0.3, k) * (0.7 + 0.5 * k) * w).addScaledVector(R, out * Math.sin(Math.PI * clamp(k)) ** 0.8 * 0.5 + out * k + 0.4 * amp * k * c); pts.push(e); } return lock(pts, wide, thick, { mid: [HEAD.x - 0.05 * Math.cos(a), 1.05, 0], ...o }); };
    for (const [d, end, waves, amp, phase, out, wide, thick] of [[180, 0.72, 1.15, 0.04, 0.4, 0.085, 0.088, 0.05], [163, 0.66, 1.2, 0.045, 2.8, 0.085, 0.084, 0.048], [197, 0.68, 1.25, 0.045, 0.2, 0.085, 0.084, 0.048], [146, 0.73, 1.1, 0.045, 0.9, 0.085, 0.084, 0.05], [214, 0.72, 1.15, 0.045, 2.4, 0.085, 0.084, 0.05], [129, 0.76, 1.1, 0.042, 3.1, 0.075, 0.082, 0.05], [231, 0.77, 1.1, 0.042, 0.1, 0.075, 0.082, 0.05]]) backs.push(hang(d, [46, 26, 66, 46, 26, 66, 46][backs.length], end, waves, amp, phase, out, wide, thick));
    for (const [d, end, waves, amp, phase, out, wide] of [[171, 0.6, 1.5, 0.05, 1.6, 0.125, 0.04], [190, 0.62, 1.45, 0.05, 1.2, 0.125, 0.036], [154, 0.63, 1.5, 0.055, 0.1, 0.125, 0.04], [206, 0.62, 1.4, 0.055, 3.3, 0.125, 0.04], [137, 0.68, 1.4, 0.05, 2.2, 0.115, 0.038], [222, 0.69, 1.4, 0.05, 1.1, 0.115, 0.038]]) backs.push(hang(d, [46, 26, 8, 46, 26, 8][backs.length - 7], end, waves, amp, phase, out, wide, 0.026, { start: 0.15 }));
    // A curtain behind them closes the gaps.
    const curtain = coloured(panel((u, v) => { const d = lerp(98, 262, u), a = deg(d); if (v < 0.4) return headAt(d, lerp(40, -10, v / 0.4), 0.03); const y = lerp(headAt(d, -10).y, 0.86 + 0.03 * Math.cos(9 * a), (v - 0.4) / 0.6), r = lerp(0.545, 0.59, smooth(1.25, 0.95, y)); return V(HEAD.x + r * Math.cos(a), y, r * 1.12 * Math.sin(a)); }, 52, 22, { facing: () => mids }));
    for (const m of [1, -1]) { const S = m > 0 ? "L" : "R", f = (d, ...x) => fronts[S].push(hang(m * d, ...x)); // beside the cheeks: broad waves behind, thin curls in front
      f(110, 46, 0.76, 1.15, 0.045, m > 0 ? 0.6 : 3.6, 0.045, 0.084, 0.05); f(92, 26, 0.74, 1.2, 0.045, m > 0 ? 2.9 : 5.9, 0.04, 0.08, 0.048); f(77, 8, 0.8, 1.25, 0.04, m > 0 ? 0.4 : 3.4, 0.035, 0.066, 0.042);
      f(100, 8, 0.64, 1.5, 0.055, m > 0 ? 1.5 : 4.7, 0.09, 0.036, 0.025, { start: 0.15 }); f(82, 26, 0.66, 1.55, 0.055, m > 0 ? 3.2 : 0.3, 0.085, 0.034, 0.024, { start: 0.15 }); f(68, -8, 0.78, 1.3, 0.04, m > 0 ? 0.2 : 3.3, 0.05, 0.03, 0.022, { start: 0.12 });
    }
    // Flower clips of clear jelly, in the same places as in the model, with small ones and drops beside them.
    const gel = [], pearls = [], heads = [...fringe, ...crown, under, ...fronts.L, ...fronts.R];
    const flower = (a, b, size, turn, colour, heart_) => { const spot = headAt(a, b, 0.08), dir = spot.clone().sub(mids).normalize().lerp(V(1, 0.05, 0), 0.2).normalize(), frame = standing(spot, dir, { turn }), petals = Array.from({ length: 5 }, (_, i) => { const w = (i / 5) * TAU, line = (q) => { const t = q * TAU, x = Math.cos(t), y = Math.sin(t), notch = 1 - 0.14 * bump(round(t), 0.3); return [size * (0.56 + 0.43 * x * notch), size * 0.37 * y * (1 + 0.18 * x)]; }, s = moved(cushion(line, size * 0.2, { around: 36, rings: 7, back: 0.35 }), new THREE.Matrix4().makeRotationZ(w).multiply(new THREE.Matrix4().makeRotationY(-0.3))); s.tint = (p, u, v) => WHITE; return s; });
      const own = petals.map((s) => { const P = s.g.attributes.position; return Float32Array.from({ length: P.count }, (_, i) => Math.hypot(P.getX(i), P.getY(i)) / size); }), core = moved(puffs([[[0, 0, size * 0.16], size * 0.2]], { detail: 3 }), flat_), { shapes } = lie([...petals, core], frame, heads, 0.004), c0 = frame.clone().invert();
      shapes.forEach((s, i) => { if (i < 5) gel.push(...tinted((p) => { const q = p.clone().applyMatrix4(c0), r = Math.hypot(q.x, q.y) / size, l = bump(r - 0.72, 0.2) * smooth(-0.3, 0.7, q.y / size); return mix(mix(mix(colour, ROSE, 0.55 * smooth(0.5, 0.15, r)), WHITE, 0.4 * smooth(0.7, 1, r)), WHITE, 0.35 * l); }, s)); else pearls.push(...tinted(heart_, s)); }); return own; };
    for (const m of [1, -1]) { flower(60 * m, 26, 0.1, 0.2 * m, PINK, BUTTER); flower(74 * m, 11, 0.066, 0.7 * m, m > 0 ? AQUA : LILAC, PEARL); flower(48 * m, 41, 0.056, -0.4 * m, m > 0 ? LILAC : MINT, PEARL); }
    for (const [a, b, r, c] of [[67, 39, 0.019, AQUA], [76, 26, 0.015, MINT], [-67, 40, 0.017, PINK], [-77, 25, 0.02, AQUA], [57, 9, 0.014, PINK], [-58, 10, 0.014, MINT]]) { const spot = headAt(a, b, 0.08), dir = spot.clone().sub(mids).normalize(), { shapes } = lie([moved(puffs([[[0, 0, r * 0.4], r]], { detail: 3 }), flat_)], standing(spot, dir), heads, 0.002), c0 = headAt(a, b, 0.1); gel.push(...tinted(clear(c, c0, r, dir), shapes)); }
    // What swings (snow360HairSway.js): the waves beside the cheeks and the back, on three chains.
    const SOFT = { inward: 0, damping: 5, boost: 0.8, gravity: 4, maxAngle: 0.26, stiffness: 44, breeze: 1 }, chains = [], chain = (name, line) => chains.push({ name, line, settings: SOFT }) - 1, marks = [], mark = (list, hold) => { for (const s of list) marks.push([s, hold]); }, FREE = (y) => smooth(1.16, 0.94, y);
    for (const m of [1, -1]) { const S = m > 0 ? "L" : "R", front = chain(`Front${S}`, [[0.42, 1.16, 0.6], [0.44, 1.02, 0.61], [0.46, 0.9, 0.63], [0.48, 0.78, 0.65], [0.5, 0.66, 0.66]].map(([x, y, z]) => V(x, y, m * z))), rear = chain(`Side${S}`, [[0.1, 1.16, 0.6], [0.09, 1.02, 0.62], [0.08, 0.9, 0.64], [0.07, 0.78, 0.66], [0.06, 0.66, 0.67]].map(([x, y, z]) => V(x, y, m * z))); mark(fronts[S], (p) => { const k = FREE(p.y), b = smooth(0.42, 0.14, p.x); return [[front, k * (1 - b)], [rear, k * b]]; }); }
    const BACK = [-0.36, 0, 0.36].map((z, i) => chain(`Back${i}`, [1.16, 1.02, 0.9, 0.78, 0.62].map((y) => V(-0.34 + Math.abs(z) * 0.4, y, z * 1.1)))); mark([...backs, curtain], (p) => { const k = FREE(p.y), x = clamp((p.z + 0.4) / 0.4, 0, 2), i = Math.min(1, Math.floor(x)), f = x - i; return [[BACK[i], k * (1 - f)], [BACK[i + 1], k * f]]; });
    this.swing = { name: "Swing", parts: /_Swing/, chains, hold: held(marks) };
    const drawn = (list, share = 0.5) => light(clad(hair, list, { turn: true }), share, 0.006), laid = (list) => light(clad(hair, list), 0.7, 0.003);
    return { DaydreamHair_Hair: { ...SHINE, art: hair, shapes: [...light(clad(hair, [under])), ...laid([...fringe, ...crown])] }, DaydreamHair_SwingHair: { ...SHINE, art: hair, shapes: [...laid([curtain]), ...drawn([...backs, ...fronts.L, ...fronts.R])] }, DaydreamHair_Clips: { ...GEL, shapes: light(gel, 0.6, 0.004) }, DaydreamHair_Pearls: { rough: 0.3, coat: 0.25, art: plain, shapes: light(pearls, 0.6) } };
  } },
};

await makeItems(ITEMS);
