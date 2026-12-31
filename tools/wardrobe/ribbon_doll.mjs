// The Pastel Ribbon Doll outfit as loose items, after the user's own model (Pastel_Ribbon_Doll.blend) and photo. Run in the repo root:
//
//   node tools/wardrobe/ribbon_doll.mjs [ribbon-doll-top ribbon-doll-skirt ...] [--out <folder>]
//
// Corset, short cardigan, ruffled skirt, frill cuffs, strap shoes and long hair with ribbon bows. The fabrics are seamless close-ups in
// art/wardrobe_prints/ribbon-doll, drawn for this outfit after the photo; the lace is thick
// (lacework() in outfit_kit.mjs), with a little glitter (components/snow360Glitter.js). All cloth has bumps, shadow and shine (components/snow360ClothRelief.js). The cardigan goes over any top: snow360OverLayer.js.
// Afterwards: measure_room.mjs, fit.mjs and publish.mjs.
import "../character/control_rig/quiet.mjs";
import sharp from "sharp";
import { ARMS, C, DEG, HEAD, TAU, band, bent, body, clad, clamp, cord, edging, even, fabric, folds, gores, headAt, lacework, lerp, lie, light, makeItems, nearTorso, neckline, onHead, over, overAll, panel, printed, ring, torso, way } from "./outfit_kit.mjs";
import { THREE, V, cushion, heartOutline as heart, ink, moved, puffs, rounded, smooth, standing, tube } from "./soft_shapes.mjs";

const OUT = "ribbon-doll/", OLD = "crimson-ribbon/", deg = (d) => d / DEG, around = (t) => Math.atan2(Math.sin(t), Math.cos(t)), side = (t) => Math.abs(around(t)) * DEG;
// Peach sorbet: peach, lemon, mint and cream, pink bows, mint hair.
const TRIM = ink(process.env.TRIM || "#ff9fc4"); // the ribbed bands of the cardigan
const PEACH = ink("#ff9f74"), CREAM = ink("#f3e6d2"), LEMON = ink("#ffe066"), MINT = ink("#7fe6c0"), PINK = ink("#ff6fa3"), LILAC = ink("#b48bff"), PALE = ink("#ffb3cb"), SNOW = ink("#fff6f0"), WHITE = [1, 1, 1], HAIR = ink("#8cf0cd");
/** Soft shadow in the folds: f(u, v) gives 0 (deep in a fold) to 1 (on top of it). The shadow keeps the colour fresh, it does not turn grey. */
const shaded = (s, f, { colour = WHITE, deep = 0.5 } = {}) => { const most = Math.max(...colour), dark = colour.map((x) => x * lerp(1, x / most, 0.75) * (1 - deep)); return Object.assign(s, { tint: (_, u, v) => { const k = clamp(f(u, v)); return colour.map((x, i) => lerp(dark[i], x, k)); } }); };
const tinted = (colour, ...shapes) => shapes.flat().map((s) => Object.assign(s, { tint: () => colour }));

const organza = (colour, more = {}) => fabric(`${OUT}organza.webp`, { wide: 0.17, size: 512, colour, own: 0, deep: 1.6, high: 0.0035, quality: 74, bumpy: 512, full: { high: 0.7 }, ...more });
const crepe = (colour, more = {}) => fabric(`${OLD}crepe.webp`, { wide: 0.24, size: 384, colour, own: 0, deep: 2.2, high: 0.008, quality: 78, bumpy: 384, full: { high: 0.8, size: 384, dark: 0.7 }, ...more });
const satin = (colour, more = {}) => fabric(`${OLD}satin.webp`, { wide: 0.1, size: 256, colour, own: 0, deep: 1.2, high: 0.0012, full: { high: 0.3, size: 256, gloss: 0.8 }, ...more });
/** Photographed handwork in its own colours: candies, lace scrolls and pearls sewn on fine mint knit; the pink ribbed cuffs; peach cotton with pintucks and rose garlands. */
const candyKnit = (more = {}) => fabric(`${OUT}candy-embroidery.webp`, { wide: 0.58, size: 1152, own: 1, deep: 1, high: 0.012, quality: 74, bumpy: 832, bumpQuality: 58, full: { high: 0.8, puffy: 0.6, size: 512, dark: 0.45, quality: 55 }, ...more });
const pinkRib = (more = {}) => fabric(`${OUT}pink-rib.webp`, { wide: 0.15, size: 512, own: 1, deep: 1, high: 0.008, quality: 80, bumpy: 448, full: { high: 0.8, size: 384, dark: 0.7 }, ...more });
const garlands = (more = {}) => fabric(`${OUT}corset-embroidery.webp`, { wide: 0.34, size: 960, own: 1, deep: 0.95, high: 0.009, quality: 75, bumpy: 704, bumpQuality: 60, full: { high: 0.8, puffy: 0.6, dark: 0.45, quality: 55 }, ...more });
/** Organza with small white embroidery, ribbon silk and quilted hearts, dyed here. */
const stitched = (colour, more = {}) => fabric(`${OUT}skirt-organza.webp`, { wide: 0.4, size: 768, colour, own: 0, deep: 1.5, high: 0.0095, quality: 68, bumpy: 704, bumpQuality: 58, full: { high: 1.2, size: 512, dark: 0.8, quality: 55 }, glint: { colour: WHITE, from: 1.12, to: 1.4 }, ...more });
const silk_ = (colour, more = {}) => fabric(`${OUT}silk-ribbon.webp`, { wide: 0.07, size: 384, colour, own: 0, deep: 2, high: 0.0028, quality: 78, bumpy: 384, full: { high: 0.5, size: 256, gloss: 0.9 }, ...more });
const quilted = (colour, more = {}) => fabric(`${OUT}shoe-leather.webp`, { wide: 0.27, size: 768, colour, own: 0, deep: 1.1, high: 0.008, quality: 80, bumpy: 640, full: { high: 1, dark: 0.8 }, ...more });
const SHADE = { right: 7, down: 11, soft: 7, dark: 0.34, colour: [0.6, 0.36, 0.45] };
/** Lace with swirl lollipops in its scallops, in its own pastel colours, on fine tulle. */
const swirlLace = (more = {}) => lacework(`${OUT}swirl-tulle.webp`, { size: [512, 320], colour: [1.22, 1.2, 1.22], own: true, quality: 82, full: { across: 760, high: 1, plump: 1, dark: 0.7 }, shadow: SHADE, ...more });
/** Boiled sweets: four swirls on one picture, 0-2 peppermints in pink, lemon and lilac, 3 a rainbow lollipop. */
async function sweets(size = 160) {
  const W = 2 * size, map = Buffer.alloc(3 * W * W), flat = Buffer.alloc(3 * W * W, 255), light = (x) => Math.round(255 * (x <= 0.0031308 ? x * 12.92 : 1.055 * x ** (1 / 2.4) - 0.055)), MILK = ink("#fff4f2"), ROUND = [PINK, MILK, LEMON, MILK, LILAC, MILK, MINT, MILK];
  for (let i = 0; i < W * W; i++) {
    const X = i % W, Y = Math.floor(i / W), kind = (X >= size ? 1 : 0) + (Y >= size ? 2 : 0), x = ((X % size) + 0.5) / size * 2 - 1, y = ((Y % size) + 0.5) / size * 2 - 1, q = Math.min(1.1, Math.hypot(x, y) / 0.96), a = Math.atan2(y, x); let c;
    if (kind < 3) { const w = smooth(-0.16, 0.16, Math.sin(6 * a + 4.6 * q ** 1.3)); c = [PINK, LEMON, LILAC][kind].map((v, k) => lerp(v, MILK[k], w)); }
    else { const t = (((a / TAU + q * 2.1) % 1) + 1) % 1 * ROUND.length, n = Math.floor(t), f = smooth(0.86, 1, t - n); c = ROUND[n].map((v, k) => lerp(v, ROUND[(n + 1) % ROUND.length][k], f)); }
    for (let k = 0; k < 3; k++) { map[3 * i + k] = light(clamp(c[k] * lerp(1, 0.86, smooth(0.72, 1, q)))); flat[3 * i + k] = k < 2 ? 128 : 255; }
  }
  const webp = (d, quality) => sharp(d, { raw: { width: W, height: W, channels: 3 } }).webp({ effort: 6, quality, smartSubsample: true }).toBuffer();
  return { map: await webp(map, 86), normal: await sharp(flat, { raw: { width: W, height: W, channels: 3 } }).resize(8, 8).webp({ quality: 90 }).toBuffer(), unit: 0.1, size: W };
}
/** A round sweet lying in its own plane. */
const sweet = (kind, r, high) => { const s = cushion((a) => [r * Math.cos(a * TAU), r * Math.sin(a * TAU)], high, { around: 32, rings: 6, back: 0.4 }), P = s.g.attributes.position; s.uv = new Float32Array(2 * P.count); for (let i = 0; i < P.count; i++) { s.uv[2 * i] = ((P.getX(i) / r) * 0.49 + 0.5 + (kind % 2)) / 2; s.uv[2 * i + 1] = (0.5 - (P.getY(i) / r) * 0.49 + (kind >> 1)) / 2; } return s; };
/** Single hairs, side by side. */
const strands = (colour, more = {}) => fabric(`${OLD}hair.webp`, { wide: 0.24, size: 512, colour, own: 0, deep: 1.7, high: 0.004, full: { high: 0.6, size: 384, gloss: 0.9, dark: 0.7 }, ...more });
/** Thick white lace: plump embroidered roses with a pearl, padded hearts and corded scallops on an open net, with the soft shadow it throws on the cloth behind it. */
const lace = (colour = [0.98, 0.96, 0.955], more = {}) => lacework(`${OUT}thick-lace.webp`, { size: [256, 512], colour, deep: 0.75, quality: 86, full: { across: 256, high: 1, plump: 1.2, dark: 1.2, gloss: 1 }, shadow: SHADE, ...more });

const crochet = (colour, more = {}) => fabric(`${OUT}crochet.webp`, { wide: 0.13, size: 384, colour, own: 0, deep: 1.8, high: 0.008, quality: 78, bumpy: 384, full: { high: 1, size: 384, dark: 0.8 }, ...more });
/** Glossy leather. */
const patent = (colour, more = {}) => fabric("floating-bubblegum/patent.webp", { wide: 0.2, size: 320, colour, own: 0, deep: 0.8, high: 0.0008, ...more });

const PATENT = { rough: 0.24, coat: 0.3 }, COTTON = { rough: 0.88, sheen: 0.25, sheenColor: "#ffffff" }, KNITTED = { rough: 0.92, sheen: 0.45, sheenColor: "#ffffff" }, SILKY = { rough: 0.6, sheen: 0.4, sheenColor: "#fff2ea" }, SATIN = { rough: 0.5, sheen: 0.7, sheenColor: "#ffe9f2" }, LACE = { rough: 0.6, sheen: 0.25, sheenColor: "#ffffff", shine: 2, relief: 2, glitter: { across: 9, down: 18, share: 0.26, bright: 1.1, threads: 1 } }, SWIRLS = { ...LACE, glitter: { across: 40, down: 20, share: 0.12, bright: 1, threads: 1 } };
/** How the skirt swings (snow360HairSway.js). */
const SKIRT = { legs: 0.02, stiffness: 120, tipSoftness: 0.7, damping: 9, boost: 0.4, gravity: 3, maxAngle: 0.7, inward: 0.5, breeze: 0.4, travelDrag: 0.03 };

/** A swallowtail ribbon end along points. */
const tail = (points, wide, { mid = [C, 0.8, 0], seg = 22, thick = 0.004, notch = true } = {}) => {
  const s = tube(points, { a: (t) => thick * (1 - 0.97 * smooth(0.72, 1, t)), b: (t) => wide * (0.6 + 0.4 * smooth(0, 0.5, t)), mid, seg, round: 12, flat: 3.4, caps: false }), P = s.g.attributes.position, end = V(0, 0, 0), dir = V(0, 0, 0), at = (p) => (p.isVector3 ? p : V(...p)); dir.subVectors(at(points.at(-1)), at(points.at(-2))).normalize();
  if (notch) for (let j = 0; j <= 12; j++) { const i = seg * 13 + j; end.fromBufferAttribute(P, i); end.addScaledVector(dir, wide * lerp(-0.75, 0.35, clamp((1 - Math.abs(Math.cos((j / 12) * TAU))) * 1.15))); P.setXYZ(i, end.x, end.y, end.z); } return s;
};
/** A ribbon bow lying in its own plane: two soft loops, a knot, and short ends when wanted: [[sideways, down, half as wide], ...]. */
function bow(wide, tall, { high = 0.02, knot = 0.2, sag = 0.05, ends = [], pleats = 0.34 } = {}) {
  const loop = (m) => cushion(rounded([[m * 0.02 * wide, tall * 0.16], [m * wide * 0.5, tall * 0.42], [m * wide * 0.97, tall * (0.54 - sag)], [m * wide, -tall * (0.36 + sag)], [m * wide * 0.5, -tall * 0.34], [m * 0.02 * wide, -tall * 0.16]], 0.2), high, { around: 52, rings: 10, back: 0.5, crease: (x, y) => { const out = Math.abs(x) / wide, a = y / (tall * (0.17 + 0.36 * out)), fold = 0.5 - 0.5 * Math.cos(Math.PI * (4.4 * a + 0.5 * Math.sin(2 * a + m))); return -high * (0.2 * Math.exp(-((y / (tall * 0.08)) ** 2)) * smooth(0.8, 0.1, out) + pleats * fold * smooth(0.98, 0.3, out) * smooth(1.05, 0.8, Math.abs(a))); } });
  const tails = ends.map(([x, y, w]) => tail([[0, 0, 0.001], [x * 0.35, -y * 0.3, 0.004], [x * 0.75, -y * 0.68, 0.003], [x, -y, 0.001]], w, { mid: [0, 0, -5], seg: 14, thick: 0.0035 }));
  return [...tails, loop(1), loop(-1), moved(cushion(rounded([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => [x * tall * knot * 0.85, y * tall * knot * 1.2]), 0.25), high * 0.95, { around: 28, rings: 5, back: 0.5 }), new THREE.Matrix4().makeTranslation(0, 0, high * 0.35))];
}
/** Soft irregular folds, -1..1: about n of them round the body. */
const wave = (t, n, k = 0) => { const x = n * t + 1.1 * Math.sin(2 * t + k) + 0.7 * Math.sin(5 * t + 2.3 * k) + k; return Math.sign(Math.sin(x)) * Math.abs(Math.sin(x)) ** 0.8; };
/** For parts that swing: what the point nearest to p was marked with. marks: [[shape, hold(p)], ...]. */
const held = (marks) => {
  const CELL = 0.02, cells = new Map(), key = (x, y, z) => `${x},${y},${z}`; let count = 0;
  const fill = () => { for (const [{ g }, hold] of marks) { const P = g.attributes.position; for (const i of new Set(g.index.array)) { const p = V(0, 0, 0).fromBufferAttribute(P, i), k = key(...p.toArray().map((x) => Math.floor(x / CELL))); (cells.get(k) || cells.set(k, []).get(k)).push([p, hold]); count++; } } };
  return (p) => { if (!count) fill(); const [x, y, z] = p.toArray().map((q) => Math.floor(q / CELL)); let best = null, far = 9; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) for (const [q, hold] of cells.get(key(x + a, y + b, z + c)) || []) { const d = q.distanceToSquared(p); if (d < far) { far = d; best = hold; } } if (!best) throw new Error(`nothing swings at ${p.toArray()}`); return best(p); };
};
/** Moves cloth outwards from the middle of the body by k. */
const wider = (k) => (p) => V(p.x - C, 0, p.z).normalize().multiplyScalar(k);
/** A line through [angle, height] places. */
const through = (list) => { const c = new THREE.CatmullRomCurve3(list.map(([a, b]) => V(a, b, 0)), false, "centripetal"); return (t) => { const p = c.getPoint(clamp(t)); return [p.x, p.y]; }; };

/** How thick a leg is just above the foot: far(which)(height, angle), measured on the friend. */
const LEG = (() => { const x = 0.225, z = 0.262, YS = [0.09, 0.12, 0.15, 0.18, 0.21, 0.24, 0.27], tables = Object.fromEntries([1, -1].map((m) => [m, YS.map((y) => ring((q) => { const h = body.hit(V(x, y, m * z), way(q)); return h && h.d < 0.36 ? h.d : undefined; }, { n: 72, soft: 4 }))])); return { x, z, far: (m) => (y, q) => { const a = clamp((y - YS[0]) / 0.03, 0, YS.length - 1.001), i = Math.floor(a); return lerp(tables[m][i](q), tables[m][i + 1](q), a - i); } }; })();

const ITEMS = {
  "ribbon-doll-top": { slot: "top", node: "RibbonDollTop", async make() {
    const white = await lace(), cloth = [], yoke = [], frills = [], trim = [], piping = [], bows = [], LOW = 0.594, NECK = 0.955;
    const bulge = (y) => 0.02 + 0.021 * Math.sin(Math.PI * clamp((y - 0.66) / 0.27)) ** 0.8, on = (y, t, off = 0) => torso(y, t, bulge(y) + off).p;
    // The bodice: high in front and at the back, cut out under the arms.
    const bust = (t) => 0.862 - 0.012 * Math.cos(2 * around(t)) + 0.01 * smooth(20, 50, side(t));
    const rim = ring((t) => { const d = side(t), at = [[0, 0.852], [20, 0.856], [44, 0.872], [56, 0.85], [66, 0.77], [78, 0.735], [98, 0.74], [110, 0.82], [124, 0.875], [150, 0.87], [180, 0.865]]; let i = 1; while (at[i][0] < d) i++; return lerp(at[i - 1][1], at[i][1], smooth(at[i - 1][0], at[i][0], d)); }, { n: 180, soft: 3 });
    cloth.push(panel((u, v) => { const t = lerp(-Math.PI, Math.PI, u), y = lerp(rim(t), LOW, v); return on(y, t); }, 132, 14));
    for (const m of [1, -1]) piping.push(cord(Array.from({ length: 24 }, (_, i) => { const t = deg(m * lerp(50, 124, i / 23)); return on(rim(t), t, 0.001); }), 0.0068)); // the cut-out
    // A thin yoke above it, up to the neck, in front and behind.
    for (const [from, to] of [[-47, 47], [122, 238]]) yoke.push(panel((u, v) => { const x = 2 * u - 1, t = deg(lerp(from, to, u)), top = NECK + 0.012 * x * x, y = lerp(top, rim(t) - 0.012, v); return torso(y, t, lerp(0.013, bulge(y) - 0.004, smooth(0, 0.9, v))).p; }, 34, 8));
    // Straps with a lace frill over the shoulders.
    for (const m of [1, -1]) {
      const path = even([[45, 0.852], [47, 0.895], [54, 0.935], [66, 0.955], [81, 0.965], [97, 0.958], [113, 0.932], [125, 0.892], [128, 0.858]].map(([d, y]) => torso(y, deg(m * d), 0.024 + 0.014 * smooth(0.94, 0.84, y)).p), 1), line = new THREE.CatmullRomCurve3(path, false, "centripetal"), W = 0.034;
      const mid = line.getPointAt(0.5), sign = Math.sign(line.getTangentAt(0.5).cross(nearTorso(mid, 0).n).z * m) || 1, at = (t) => { const p = line.getPointAt(t), T = line.getTangentAt(t), n = nearTorso(p, 0).n; return { p, T, n, S: T.clone().cross(n).normalize().multiplyScalar(sign) }; };
      const strap = (t, w, o = 0) => { const { p, S } = at(t), h = nearTorso(p.clone().addScaledVector(S, w * W), 0); return h.p.addScaledVector(h.n, 0.024 + 0.014 * smooth(0.94, 0.84, p.y) + o); };
      cloth.push(panel((u, v) => strap(v, 2 * u - 1, 0.003 * (1 - (2 * u - 1) ** 4)), 8, 40)); piping.push(cord(Array.from({ length: 30 }, (_, i) => strap(i / 29, 1, 0.002)), 0.0055));
      const size = (t) => 0.02 + 0.042 * Math.sin(Math.PI * clamp(t)) ** 0.6; frills.push(edging(white, (t, v) => { const { n, S, T } = at(t), k = t * 58; return strap(t, 0.94, 0.003).addScaledVector(S, size(t) * v * 0.92).addScaledVector(n, size(t) * (0.42 * v - 0.3 * v * v) + 0.009 * v * Math.sin(k)).addScaledVector(T, 0.006 * v * Math.cos(k)); }, 0.055, 120, 4));
    }
    // The crinkled ruffle round the neck, in two rows.
    { const line = new THREE.CatmullRomCurve3(neckline(0.012, 4).map((p) => p.setY(p.y - 0.03 - 0.012 * smooth(0.3, 0.5, p.x))), true, "centripetal"), M = V(0.22, 0.96, 0);
      const row = (long, drop, n, k, high) => (u, v) => { const p = line.getPointAt(u % 1), d = p.clone().sub(M).setY(0).normalize(), w = wave(u * TAU, n, k), b = v ** 0.8; p.addScaledVector(d, long * v * (1 - 0.18 * v)).add(V(0, high - drop * v * v + 0.007 * b * Math.cos(n * u * TAU + k), 0)); const h = nearTorso(p, 0), far = p.clone().sub(h.p).dot(h.n), need = 0.036 + (high ? 0.014 : 0) + 0.018 * b + 0.015 * b * w; return p.addScaledVector(h.n, Math.max(0, need - far)); }, fold = (n, k, deep) => (s) => shaded(s, (u, v) => lerp(1, smooth(-1, 0.7, wave(u * TAU, n, k)), clamp(v * 2)), { deep });
      trim.push(fold(27, 0.6, 0.3)(gores(row(0.075, 0.075, 27, 0.6, 0), 270, 6, 27, { facing: () => M })), fold(31, 2.1, 0.26)(gores(row(0.05, 0.03, 31, 2.1, 0.008), 310, 5, 31, { facing: () => M }))); piping.push(cord(Array.from({ length: 70 }, (_, i) => line.getPointAt(i / 70).add(V(0, 0.006, 0))), 0.0075, { closed: true, seg: 110 })); }
    // A gathered edge along the bust, curved seams below it, and lace that runs down on both sides.
    trim.push(shaded(gores((u, v) => { const t = deg(lerp(-49, 49, u)), w = wave(t * 3.6, 9, 1); return on(bust(t) + lerp(0.012, -0.03, v), t, 0.004 + 0.016 * Math.sin(Math.PI * clamp(v * 0.85 + 0.12)) + 0.0065 * v ** 0.6 * w).add(V(0, 0.003 * w * v, 0)); }, 200, 5, 20, { open: true }), (u, v) => lerp(1, smooth(-1, 0.6, wave(deg(lerp(-49, 49, u)) * 3.6, 9, 1)), 0.4 + 0.6 * v), { deep: 0.3 })); piping.push(cord(Array.from({ length: 30 }, (_, i) => { const t = deg(lerp(-49, 49, i / 29)); return on(bust(t) + 0.004, t, 0.012); }), 0.0055));
    for (const m of [1, -1]) {
      const seam = through([[2.5, 0.835], [9, 0.812], [22, 0.776], [38, 0.752], [57, 0.742]]); piping.push(cord(Array.from({ length: 22 }, (_, i) => { const [d, y] = seam(i / 21); return on(y, deg(m * d), 0.002); }), 0.0052));
      for (const [d, turn, k] of [[17, 1, 0.4], [35, 1, 2]]) { const top = d < 20 ? 0.782 : 0.75; frills.push(edging(white, (q, v) => { const y = lerp(top, LOW + 0.004, q), t = deg(m * (d - 1.4 * q)), w = Math.sin(q * 26 + k); return on(y, t + (m * turn * (v * 0.046 + 0.003 * w * v)) / 0.47, 0.004 + 0.011 * Math.sin(Math.PI * v * 0.7) + 0.006 * v * w); }, 0.05, 36, 4)); piping.push(cord(Array.from({ length: 12 }, (_, i) => { const q = i / 11; return on(lerp(top, LOW + 0.004, q), deg(m * (d - 1.4 * q)), 0.005); }), 0.0048)); }
    }
    // Lace along the hem, lacing and a bow behind, a small bow in front.
    frills.push(edging(white, (u, v) => { const t = u * TAU; return torso(LOW + lerp(0.018, -0.032, v), t, 0.0225 + 0.006 * v + 0.004 * v * Math.sin(38 * t)).p; }, 0.05, 228, 3, { round: true }));
    const back = (y, d, o) => on(y, Math.PI + deg(d), o), ROWS = [0.835, 0.785, 0.735, 0.685, 0.64], X = 8;
    for (let r = 0; r < 4; r++) for (const m of [1, -1]) bows.push(band(Array.from({ length: 9 }, (_, i) => { const q = i / 8; return back(lerp(ROWS[r], ROWS[r + 1], q), m * lerp(-X, X, q), 0.007 + (m > 0 ? 0.005 : 0) * Math.sin(Math.PI * q)); }), 0.0085, { thick: 0.0035, seg: 12 }));
    for (const m of [1, -1]) piping.push(cord([0.862, 0.8, 0.74, 0.68, 0.61].map((y) => back(y, m * X, 0.004)), 0.0065));
    const pin = (p, n, shapes, o = {}) => shapes.map((s) => moved(s, standing(p, n, o)));
    { const q = torso(0.63, Math.PI, bulge(0.63) + 0.014); bows.push(...pin(q.p, q.n, bow(0.085, 0.07, { high: 0.02, ends: [[0.05, 0.1, 0.014], [-0.045, 0.085, 0.014]] }))); }
    { const q = torso(bust(0) - 0.006, 0, bulge(0.85) + 0.028); bows.push(...pin(q.p, q.n, bow(0.062, 0.05, { high: 0.016, ends: [[0.03, 0.06, 0.0105], [-0.027, 0.055, 0.0105]] }))); }
    { const t = deg(-33), q = torso(0.928, t, 0.062); bows.push(...pin(q.p, q.n, bow(0.056, 0.046, { high: 0.015, ends: [[0.026, 0.058, 0.01], [-0.03, 0.05, 0.01]] }), { turn: 0.25 })); } // as on the model: at the side of the neck
    const pulled = (k0) => (p) => V(p.x - C, 0, p.z).normalize().multiplyScalar(k0 * smooth(0.76, 0.66, p.y) * (1 - smooth(0.46, 0.52, Math.abs(p.z)))), flat = (upTo) => (p) => { if (p.x > upTo || Math.abs(p.z) > 0.6) return V(0, 0, 0); const h = nearTorso(p, 0), far = p.clone().sub(h.p).dot(h.n); return h.n.multiplyScalar(-Math.max(0, far - 0.024) * 0.75 * smooth(upTo, upTo - 0.12, p.x)); };
    const cover = (p) => { const h = nearTorso(p, 0), far = p.clone().sub(h.p).dot(h.n), t = side(Math.atan2(p.z, p.x - C)); return h.n.multiplyScalar(-Math.max(0, far - 0.03) * 0.9 * smooth(24, 34, t) * smooth(0.68, 0.72, p.y)); }; // under the cardigan its frills lie flat
    this.morphs = { PantsOn_Fit: pulled(0.045), SkirtOn_Fit: (p) => pulled(-0.006)(p).add(V(0, 0.02 * smooth(0.6, 0.57, p.y), 0)), BackpackOn_Fit: flat(0.12), CapeOn_Fit: flat(0.34), CardiganOn_Fit: cover };
    const main = await garlands(), thin = await organza(CREAM, { size: 384 }), soft = await crepe(CREAM), silk = await silk_(PINK), edge = await satin(ink("#f2d9c4"), { size: 192 });
    return { RibbonDollTop_Pintuck: { ...COTTON, art: main, shapes: light(clad(main, cloth)) }, RibbonDollTop_Yoke: { ...SILKY, art: thin, shapes: light(clad(thin, yoke), 0.6) }, RibbonDollTop_Ruffles: { ...COTTON, art: soft, shapes: light(clad(soft, trim), 0.6, 0.006) }, RibbonDollTop_Lace: { ...LACE, art: white, shapes: frills }, RibbonDollTop_Piping: { ...SILKY, art: edge, shapes: light(clad(edge, piping, { turn: true })) }, RibbonDollTop_Bows: { ...SATIN, art: silk, shapes: light(clad(silk, bows, { turn: true }), 0.5) } };
  } },

  "ribbon-doll-jacket": { slot: "top", node: "RibbonDollJacket", async make() { // worn as a layer of its own over any top
    const swirls = await swirlLace(), knit = [], ribs = [], frills = [], sugar = [], bows = [], holes = [], sticks = [], NECK = 0.958, LOW = 0.69;
    const off = (y) => 0.032 + 0.012 * smooth(0.957, 0.945, y) + 0.018 * smooth(0.95, 0.86, y) + 0.006 * Math.sin(Math.PI * clamp((y - LOW) / 0.2)), on = (y, t, o = 0) => torso(y, t, off(y) + o).p;
    // How far round it is open at each height: a soft corner at the bottom.
    const edge = through([[21, NECK], [24, 0.91], [28, 0.855], [32, 0.8], [36, 0.752], [41, 0.716], [49, 0.696], [62, LOW]]), line = Array.from({ length: 121 }, (_, i) => edge(i / 120)), open = (y) => { if (y <= LOW) return 62; let i = 1; while (i < 120 && line[i][1] > y) i++; const [a0, y0] = line[i - 1], [a1, y1] = line[i]; return lerp(a0, a1, clamp((y - y0) / (y1 - y0 || 1))); };
    const low = (t) => LOW - 0.012 * smooth(90, 170, side(t)) + 0.004 * Math.sin(7 * t);
    knit.push(panel((u, v) => { const y0 = lerp(NECK, LOW, v ** 1.5), e = deg(open(y0)), t = lerp(e, TAU - e, u), y = y0 + (low(t) - LOW) * smooth(0.6, 1, v), f = 0.004 * smooth(0.5, 1, v) * Math.sin(17 * t + 2 * Math.sin(3 * t)); return on(y, t, f); }, 150, 22));
    { // The print lies evenly round the body, and is not pulled along by the curved fronts.
      const N = 72, H = 200, far = Array.from({ length: N + 1 }, (_, i) => { const t = (i / N) * TAU, d = [0]; for (let j = 1; j <= H; j++) d.push(d[j - 1] + on(lerp(NECK, LOW - 0.02, j / H), t).distanceTo(on(lerp(NECK, LOW - 0.02, (j - 1) / H), t))); return d; }), wide = [0]; for (let i = 1; i <= N; i++) wide.push(wide[i - 1] + on(0.83, (i / N) * TAU).distanceTo(on(0.83, ((i - 1) / N) * TAU)));
      const s = knit[0], P = s.g.attributes.position; if (P.count !== 151 * 23) throw new Error("another grid"); for (let i = 0; i < P.count; i++) { const y0 = lerp(NECK, LOW, ((i % 23) / 22) ** 1.5), e = deg(open(y0)), t = lerp(e, TAU - e, Math.floor(i / 23) / 150), a = (t / TAU) * N, k = Math.min(N - 1, Math.floor(a)), h = clamp((NECK - y0) / (NECK - LOW + 0.02)) * H, j = Math.min(H - 1, Math.floor(h)), row = (n) => lerp(far[n][j], far[n][j + 1], h - j); s.uv[2 * i] = -lerp(wide[k], wide[k + 1], a - k); s.uv[2 * i + 1] = -lerp(row(k), row(k + 1), a - k); } }
    // A ribbed band along the whole edge: down one front, round the hem, up the other front and round the neck.
    const front = (m) => Array.from({ length: 30 }, (_, i) => { const [d, y] = edge(i / 29); return on(y, deg(m * d), 0.003); }), hem = Array.from({ length: 58 }, (_, i) => { const t = deg(lerp(66, 294, i / 57)); return on(low(t), t, 0.003); }), neck = Array.from({ length: 34 }, (_, i) => { const t = deg(lerp(330, 30, i / 33)); return on(NECK + 0.004, t, 0.002); });
    ribs.push(band([...front(1), ...hem, ...front(-1).reverse(), ...neck], 0.0185, { thick: 0.0085, closed: true, seg: 330, round: 12, flat: 2.6 }));
    // Swirl lace all along the edge: it looks out from under the band, down one front, round the hem and up the other front.
    { const list = [...Array.from({ length: 24 }, (_, i) => edge(0.02 + (0.98 * i) / 24)), ...Array.from({ length: 40 }, (_, i) => { const d = lerp(64, 296, i / 39); return [d, low(deg(d))]; }), ...Array.from({ length: 24 }, (_, i) => { const [d, y] = edge(1 - (0.98 * (i + 1)) / 24); return [360 - d, y]; })];
      const base = new THREE.CatmullRomCurve3(list.map(([d, y]) => V(d / 100, y, 0)), false, "centripetal"), put = (d, y, o) => on(y, deg(d), o), spot = (q) => { const p = base.getPoint(clamp(q)); return [p.x * 100, p.y]; }, far = [0]; for (let i = 1; i <= 400; i++) far.push(far[i - 1] + put(...spot(i / 400), 0).distanceTo(put(...spot((i - 1) / 400), 0)));
      const even = (q) => { const x = clamp(q) * far[400]; let i = 1; while (i < 400 && far[i] < x) i++; return (i - 1 + (x - far[i - 1]) / (far[i] - far[i - 1] || 1)) / 400; }, TALL = 0.08;
      frills.push(edging(swirls, (u, v) => { const q = even(u), here = put(...spot(q), 0), way_ = put(...spot(Math.min(1, q + 0.004)), 0).sub(put(...spot(Math.max(0, q - 0.004)), 0)).normalize(), [d, y] = spot(q), n = torso(y, deg(d), 0).n.clone(), out = way_.clone().cross(n).normalize(), hem = smooth(0.74, 0.705, y), x = v - 0.12, w = Math.sin(u * TAU * 44); if (out.y > 0 && hem > 0.5) out.negate(); else if (hem <= 0.5 && Math.sign(around(deg(d))) * out.dot(V(-Math.sin(deg(d)), 0, Math.cos(deg(d)))) > 0) out.negate();
        return here.addScaledVector(out, TALL * x * smooth(0, 0.035, Math.min(u, 1 - u))).addScaledVector(n, 0.004 + hem * (0.006 + 0.052 * v ** 0.8) + (0.002 + 0.005 * hem) * v * w); }, TALL, 420, 3, { facing: (p) => V(C, p.y, 0) })); }
    // Peppermints for buttons on one side, buttonholes on the other, small pockets.
    [0.16, 0.36, 0.56, 0.75].forEach((k, i) => { const [d, y] = edge(k), q = torso(y, deg(-d), off(y) + 0.011); sugar.push(moved(sweet([0, 1, 2, 0][i], 0.0235, 0.0125), standing(q.p, q.n, { turn: i }))); const a = on(y + 0.0035, deg(d - 1.1), 0.0115), b = on(y - 0.0035, deg(d + 1.1), 0.0115); holes.push(cord([a, a.clone().lerp(b, 0.5), b], 0.0028, { seg: 6 })); });
    for (const m of [1, -1]) ribs.push(band([[50, 0.752], [57, 0.757], [64, 0.763]].map(([d, y]) => on(y, deg(m * d), 0.003)), 0.0085, { thick: 0.005, seg: 12 }));
    // The puffed sleeves: gathered at the shoulder and above the elbow, a flounce below, and lace that peeks out.
    const PLEATS = 15;
    for (const m of [1, -1]) {
      const { a, d } = ARMS[m], f = V(1, 0, 0).addScaledVector(d, -d.x).normalize(), o = f.clone().cross(d).normalize(); if (o.z * m < 0) o.negate();
      const out = (t) => f.clone().multiplyScalar(Math.cos(t)).addScaledVector(o, Math.sin(t)), table = Array.from({ length: 16 }, (_, i) => { const { c, line } = ARMS[m].ring(-0.05 + i * 0.025, 0, 48), at = line.map((p) => { const q = p.clone().sub(c); return [Math.atan2(q.dot(o), q.dot(f)), q.length()]; }).sort((x, y) => x[0] - y[0]); return ring((q) => { const w = around(q); let i = at.findIndex(([x]) => x >= w); if (i < 0) i = 0; const [x1, r1] = at[i], [x0, r0] = at[(i + 47) % 48], k = clamp((w - x0) / ((x1 - x0) || 1)); return Math.min(0.185, lerp(r0, r1, k)); }, { n: 48, soft: 3 }); });
      const arm = (t, q) => { const x = clamp((t + 0.05) / 0.025, 0, 14.999), i = Math.floor(x); return lerp(table[i](q), table[i + 1](q), x - i); }, at = (t, q, r) => a.clone().addScaledVector(d, t).addScaledVector(out(q), arm(t, q) + r), free = (q) => 1 - 0.7 * smooth(0.1, -0.75, out(q).z * m), mid = (p) => a.clone().addScaledVector(d, p.clone().sub(a).dot(d));
      const FROM = -0.08, TO = 0.155, puff = (t, q, r = 0) => { const k = clamp((t - FROM) / (TO - FROM)), b = Math.sin(Math.PI * clamp(lerp(0.12, 0.97, k))) ** 0.6, w = wave(q, PLEATS, 0.7 * m), ends = 1 - 0.75 * Math.sin(Math.PI * k) ** 0.7; return at(t, q, 0.02 + 0.014 * smooth(0.45, 0.9, k) + free(q) * (0.098 * b + (0.004 + 0.009 * ends) * w) + r); };
      knit.push(gores((u, v) => puff(lerp(FROM, TO, v), u * TAU), PLEATS * 10, 16, PLEATS, { facing: mid }));
      knit.push(gores((u, v) => at(lerp(0.085, TO + 0.026, v), u * TAU, 0.017), 72, 5, 6, { facing: mid })); // a thin lining at the cuff, so that no fur shows there when an arm goes up
      const flounce = (from, long, wide, wavy, n, k) => (u, v) => { const q = u * TAU, g = 0.45 + 0.55 * free(q); return at(lerp(from, from + long, v), q, 0.033 + g * (wide * v ** 0.8 + wavy * v ** 0.7 * wave(q, n, k))); };
      knit.push(gores(flounce(TO - 0.006, 0.052, 0.05, 0.01, 13, 0.7 * m), 156, 5, 13, { facing: mid })); ribs.push(band(Array.from({ length: 78 }, (_, i) => flounce(TO - 0.006, 0.052, 0.05, 0.01, 13, 0.7 * m)(i / 78, 1)), 0.0065, { thick: 0.0055, closed: true, mid: a.clone().addScaledVector(d, 0.12).toArray(), seg: 156, round: 8 }));
      ribs.push(band(Array.from({ length: 48 }, (_, i) => at(TO - 0.002, (i / 48) * TAU, 0.037)), 0.011, { thick: 0.007, closed: true, mid: a.clone().addScaledVector(d, TO).toArray(), seg: 90 }));
      frills.push(edging(swirls, flounce(TO + 0.01, 0.1, 0.05, 0.009, 14, 1.9), 0.1, 196, 4, { round: true, facing: mid }));
      { const q = 0.9, p = at(TO - 0.002, q, 0.051), k = standing(p, out(q), { up: d.clone().negate().toArray() }); bows.push(...bow(0.072, 0.058, { high: 0.017, ends: [[0.032, 0.064, 0.012], [-0.03, 0.058, 0.012]] }).map((s) => moved(s, k))); sugar.push(moved(moved(sweet(m > 0 ? 1 : 2, 0.0205, 0.013), new THREE.Matrix4().makeTranslation(0, 0, 0.012)), k)); }
    }
    { const q = torso(0.915, deg(-25), off(0.915) + 0.017), k = standing(q.p, q.n, { turn: 0.2 }); bows.push(...bow(0.082, 0.066, { high: 0.02, ends: [[0.038, 0.076, 0.0135], [-0.04, 0.068, 0.0135]] }).map((s) => moved(s, k))); sugar.push(moved(moved(sweet(0, 0.0235, 0.015), new THREE.Matrix4().makeTranslation(0, 0, 0.014)), k)); } // the ribbon from the photo, at the top of the front
    { const q = torso(0.862, deg(37), off(0.862) + 0.01), k = standing(q.p, q.n, { turn: -0.35 }), at = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z); sugar.push(moved(sweet(3, 0.043, 0.02), k)); sticks.push(moved(tube([[0, -0.034, 0.004], [0, -0.07, 0.005], [0, -0.108, 0.004]], { a: 0.0055, b: 0.0055, mid: [0, -0.07, -1], seg: 8, round: 10 }), k)); bows.push(...bow(0.036, 0.03, { high: 0.011 }).map((s) => moved(moved(s, at(0, -0.05, 0.007)), k))); } // a lollipop brooch
    const wool = await candyKnit(), plain = await pinkRib(), silk = await silk_(PINK), swirl = await sweets(), milk = await satin(ink("#fff4f2"), { size: 64 });
    return { RibbonDollJacket_Knit: { ...KNITTED, art: wool, shapes: light(clad(wool, knit), 0.5, 0.004) }, RibbonDollJacket_Bands: { ...KNITTED, art: plain, shapes: [...light(clad(plain, ribs), 0.5, 0.004), ...tinted([0.42, 0.4, 0.42], light(clad(plain, holes)))] }, RibbonDollJacket_Lace: { ...SWIRLS, art: swirls, shapes: frills }, RibbonDollJacket_Bows: { ...SATIN, art: silk, shapes: light(clad(silk, bows, { turn: true }), 0.5) }, RibbonDollJacket_Candy: { rough: 0.2, coat: 0.3, art: swirl, shapes: sugar }, RibbonDollJacket_Sticks: { rough: 0.5, art: milk, shapes: light(clad(milk, sticks)) } };
  } },

  "ribbon-doll-skirt": { slot: "skirt", node: "RibbonDollSkirt", morphs: { ShirtOn_Fit: (p) => wider(0.03 * smooth(0.45, 0.6, p.y))(p), SnowPantsOn_Fit: (p) => wider(0.045)(p), ShortsOn_Fit: (p) => wider(0.022)(p) }, async make() {
    const white = await lace(), tiers = [], waist = [], frills = [], TOP = 0.662, HEM = 0.318, N = 288, FOLDS = 14;
    const hull = ring((t) => Math.max(...[0.545, 0.57, 0.6, 0.63, 0.66].map((y) => { const p = torso(y, t).p; return Math.hypot(p.x - C, p.z); })), { n: 120, soft: 6 }), sides = (d, a, b, c) => lerp(lerp(a, b, smooth(18, 80, d)), c, smooth(105, 160, d));
    const behind = (t) => 0.045 * smooth(118, 162, side(t)), flare = (t) => sides(side(t), 0.2, 0.235, 0.225); // fuller behind: the penguin's little tail stays under it
    const far = (t, y) => { const v = clamp((TOP - y) / (TOP - HEM)), more = Math.max(0, HEM - y) * 0.25; return hull(t) + 0.024 + flare(t) * (1 - (1 - v) ** 1.55) + behind(t) * smooth(0.05, 0.55, v) + 0.034 * Math.exp(-(((180 - side(t)) / 24) ** 2) - (((y - 0.5) / 0.075) ** 2)) + more; }; // and a soft curve for the short tails of the cat and the bear
    // Four ruffles on top of each other. Each starts well under the one above and stands out over the next. The big folds run down through all of them,
    // so that no ruffle comes through its neighbour; only small gathers are its own.
    const T = [{ top: 0.634, hem: 0.525, n: 34, k: 0.4, out: 0.074, lace: 0.038, gathers: 58, colour: ink("#ffb08a") }, { top: 0.58, hem: 0.455, n: 37, k: 1.9, out: 0.064, lace: 0.038, gathers: 62, colour: LEMON }, { top: 0.512, hem: 0.386, n: 41, k: 3.1, out: 0.056, lace: 0.038, gathers: 66, colour: MINT }, { top: 0.444, hem: HEM, n: 44, k: 4.6, out: 0.046, lace: 0.038, gathers: 70, colour: ink("#ffe3d6"), deep: 0.16 }];
    const low = ({ hem }, t) => hem + 0.008 * Math.sin(3 * t + 0.8) + 0.004 * Math.sin(5 * t + 2);
    const deepFold = (t, y) => (0.005 + 0.04 * clamp((TOP - 0.03 - y) / (TOP - HEM)) ** 0.8) * wave(t, FOLDS, 0.4);
    const tier = (q, t, v, o = 0) => { const h = low(q, t), y = lerp(q.top, h, v), b = clamp(v) ** 0.9, w = Math.sin(q.n * t + q.k) * (0.35 + 0.65 * clamp(1.3 - v)); return V(C, y + 0.007 * b * wave(t, FOLDS, 0.4), 0).addScaledVector(way(t), far(t, y) + deepFold(t, y) + lerp(-0.034, q.out, clamp(v) ** 1.5) + (0.003 + 0.0025 * b) * w + o); };
    for (const q of T) {
      tiers.push(shaded(gores((u, v) => tier(q, u * TAU, v), N, 7, 16), (u, v) => smooth(-1.1, 0.75, wave(u * TAU, FOLDS, 0.4) + 0.25 * Math.sin(q.n * u * TAU + q.k)) * lerp(0.35, 1, smooth(0.38, 0.72, v)), { deep: q.deep ?? 0.42 })); { const at = tiers.at(-1).tint, most = Math.max(...q.colour), deep = q.deep ?? 0.42, dark = q.colour.map((x) => lerp(1, x / most, 0.75) * (1 - deep)); tiers.at(-1).tint = (p, u, v) => { const k = clamp((at(p, u, v)[0] - (1 - deep)) / deep); return dark.map((x) => lerp(x, 1, k)); }; }
      const TALL = q.lace, up = 0.55, long = (t) => q.top - low(q, t), G = q.gathers; // gathered lace, sewn on above the hem: it stands away from the cloth in small waves
      frills.push(edging(white, (u, v) => { const t = u * TAU, x = 1 + ((v - up) * TALL) / long(t), w = 0.5 + 0.5 * Math.sin(G * t + q.k), b = smooth(0.06, 1, v); return tier(q, t + (0.35 * b * Math.cos(G * t + q.k)) / G, x, 0.004 + 0.006 * b + 0.01 * b * w).add(V(0, 0.002 * b * w, 0)); }, TALL, G * 6, 3, { round: true }));
      frills.at(-1).tint = (_, u, v) => { const t = u * TAU, c = lerp(0.86, 1, smooth(-1.1, 0.6, wave(t, FOLDS, 0.4))) * lerp(1, lerp(0.8, 1.0, smooth(0, 0.85, 0.5 + 0.5 * Math.sin(G * t + q.k))), smooth(0.05, 0.5, v)); return [lerp(1, c, 0.7), c, lerp(1, c, 0.85)]; };
    }
    // One deep ruffle of lace under the last one, gathered, with the big roses.
    { const n = 40, deep = 0.118, from = HEM + 0.028, on = (u, v) => { const t = u * TAU, a = n * t + 0.9, w = 0.5 + 0.5 * Math.sin(a), b = smooth(0, 0.9, v), y = from - deep * v + 0.006 * b * w; return V(C, y + 0.006 * Math.sin(3 * t + 0.8), 0).addScaledVector(way(t + (0.4 * b * Math.cos(a)) / n), far(t, y) + deepFold(t, y) + lerp(-0.012, 0.004, b) + 0.03 * b * w); };
      frills.push(edging(white, on, deep, n * 9, 5, { round: true })); frills.at(-1).tint = (_, u, v) => { const t = u * TAU, c = lerp(0.88, 1, smooth(-1.1, 0.6, wave(t, FOLDS, 0.4))) * lerp(0.86, 1, smooth(0.05, 0.4, v)) * lerp(1, lerp(0.8, 1, smooth(0, 0.8, 0.5 + 0.5 * Math.sin(n * t + 0.9))), smooth(0.1, 0.6, v)); return [lerp(1, c, 0.7), c, lerp(1, c, 0.85)]; }; }
    // The gathered waistband with its shirring, and the ruffle on top of it.
    const belt = (t, y, o = 0) => { const p = torso(y, t).p, r = Math.max(Math.hypot(p.x - C, p.z) + 0.027, hull(t) + 0.022); return V(C, y, 0).addScaledVector(way(t), r + o); };
    waist.push(gores((u, v) => { const t = u * TAU, puffy = Math.abs(Math.sin(Math.PI * clamp(v * 0.999) * 3)) ** 0.7; return belt(t, lerp(TOP, 0.602, v), 0.0065 * puffy + 0.0034 * wave(t, 46, 1) * (0.5 + 0.5 * puffy)); }, 368, 12, 16));
    frills.push(edging(white, (u, v) => { const t = u * TAU, w = wave(t, 24, 1.3); return belt(t, TOP + 0.008 - 0.047 * v + 0.004 * v * w, 0.006 + 0.032 * v ** 0.75 + 0.0105 * v ** 0.6 * w); }, 0.054, 288, 4, { round: true }));
    waist.push(cord(Array.from({ length: 90 }, (_, i) => belt((i / 90) * TAU, TOP + 0.006, 0.007)), 0.0062, { closed: true, seg: 130 }));
    this.swing = { name: "Swing", parts: /_(Organza[1-4]|Lace)$/, bone: "Bone_001", skirt: { top: 0.545, count: 8, settings: SKIRT } };
    const cloth = await Promise.all(T.map((q) => stitched(q.colour))), parts = {}; T.forEach((q, i) => { parts[`RibbonDollSkirt_Organza${i + 1}`] = { ...SILKY, art: { ...cloth[i], normal: cloth[0].normal }, shapes: light(clad(cloth[i], [tiers[i]]), 0.62, 0.006) }; });
    return { ...parts, RibbonDollSkirt_Waist: { ...SILKY, art: cloth[0], shapes: light(clad(cloth[0], waist), 0.6, 0.006) }, RibbonDollSkirt_Lace: { ...LACE, art: white, shapes: frills } };
  } },

  "ribbon-doll-cuffs": { slot: "shoes", node: "RibbonDollCuffs", async make() { // worn over the ankles
    const white = await lace(), bands = [], tops = [], frills = [], piping = [], bows = [], HIGH = 0.232, LOW = 0.182;
    for (const m of [1, -1]) {
      const M = V(LEG.x, 0, m * LEG.z), at = (y, q, r) => V(M.x, y, M.z).addScaledVector(way(q), LEG.far(m)(y, q) + r), mid = (p) => V(M.x, p.y, M.z), inner = (q) => 1 - 0.6 * smooth(0.15, 0.8, -Math.sin(q) * m); // less where the legs meet
      bands.push(gores((u, v) => { const q = u * TAU, puffy = Math.abs(Math.sin(Math.PI * clamp(v * 0.999) * 2)) ** 0.7; return at(lerp(HIGH, LOW, v), q, 0.012 + 0.007 * puffy + 0.0022 * Math.sin(40 * q)); }, 240, 10, 8, { facing: mid }));
      const frill = (from, up, wide, n, k, amp = 0.01) => (u, v) => { const q = u * TAU, g = inner(q), w = wave(q, n, k); return at(from + up * v + 0.004 * v * w, q, 0.013 + g * (wide * v ** 0.8 + amp * v ** 0.65 * w)); };
      tops.push(shaded(gores(frill(HIGH - 0.006, 0.03, 0.034, 17, 1 * m), 204, 5, 17, { facing: mid }), (u, v) => lerp(0.4, smooth(-1, 0.6, wave(u * TAU, 17, 1 * m)), v), { deep: 0.35 })); piping.push(cord(Array.from({ length: 102 }, (_, i) => frill(HIGH - 0.006, 0.03, 0.034, 17, 1 * m)(i / 102, 1)), 0.0036, { closed: true, seg: 204, round: 6 }));
      frills.push(edging(white, frill(LOW + 0.008, -0.05, 0.04, 15, 2 * m, 0.0105), 0.066, 180, 4, { round: true, facing: mid }), edging(white, frill(LOW + 0.012, -0.03, 0.046, 17, 0.4 * m, 0.0085), 0.052, 180, 4, { round: true, facing: mid }));
      { const q = m * 0.75, p = at(HIGH - 0.02, q, 0.034); bows.push(...bow(0.062, 0.052, { high: 0.016, ends: [[0.028, 0.06, 0.011], [-0.026, 0.054, 0.011]] }).map((s) => moved(s, standing(p, way(q))))); }
    }
    const yarn = await crochet(MINT), soft = await crepe(MINT, { wide: 0.18 }), silk = await silk_(PINK);
    return { RibbonDollCuffs_Crochet: { ...COTTON, art: yarn, shapes: light(clad(yarn, bands), 0.6, 0.006) }, RibbonDollCuffs_Ruffle: { ...COTTON, art: soft, shapes: light(clad(soft, tops), 0.7, 0.005) }, RibbonDollCuffs_Lace: { ...LACE, art: white, shapes: [...frills] }, RibbonDollCuffs_Edge: { ...COTTON, art: soft, shapes: tinted([1, 1, 1], light(clad(soft, piping))) }, RibbonDollCuffs_Bows: { ...SATIN, art: silk, shapes: light(clad(silk, bows, { turn: true }), 0.5) } };
  } },

  "ribbon-doll-shoes": { slot: "shoes", node: "RibbonDollShoes", async make() {
    const upper = [], strap = [], sole = [], lining = [], piping = [], buckle = [], bows = [], GROUND = -0.052; this.still = [];
    for (const s of [1, -1]) {
      const place = new THREE.Matrix4().makeTranslation(0.262, 0, s * 0.268).multiply(new THREE.Matrix4().makeRotationY(s * -0.07)), mid = (p) => V(0.03, p.y, 0), put = (to, ...q) => { for (const x of q) to.push(moved(x, place)); };
      const out = (t) => { const c = Math.cos(t), n = Math.sin(t); return [0.072 + Math.sign(c) * Math.abs(c) ** 0.86 * 0.318, Math.sign(n) * Math.abs(n) ** 0.88 * 0.216 * (1 + 0.05 * c)]; }, ankle = (t) => [-0.003 + Math.cos(t) * 0.262, Math.sin(t) * 0.234], HIGH = 0.19;
      const at = (t, v, off = 0) => { const a = out(t), b = ankle(t), w = clamp(v) ** 2, more = Math.sin(Math.PI * Math.min(1, v * 1.1)) * 0.026 + off, x = a[0] + (b[0] - a[0]) * w, z = a[1] + (b[1] - a[1]) * w, d = Math.hypot(x - 0.03, z); return V(x + ((x - 0.03) / d) * more, 0.03 + HIGH * v ** 0.86, z + (z / d) * more); };
      { const back = place.clone().invert(); this.still.push({ name: s > 0 ? "ToeR" : "ToeL", bone: s > 0 ? "Bone_002" : "Bone_005", at: V(0.3, 0.05, 0).applyMatrix4(place), share: (p, material) => { if (p.z * s < 0) return 0; const q = p.clone().applyMatrix4(back); return /_Bows$/.test(material) ? 1 : smooth(0.12, 0.4, q.x) * smooth(0.18, 0.162, q.y); } }); } // the toe keeps its shape when the shin leans over it
      // How high the shoe goes: a round toe cap with a scooped opening behind it, low sides, a higher heel.
      const top = (t) => { const d = side(t); return lerp(lerp(0.62, 0.36, smooth(20, 66, d)), 0.5, smooth(100, 160, d)); };
      put(upper, panel((u, v) => { const t = lerp(-Math.PI, Math.PI, u), h = top(t); return at(t, lerp(h, 0, v), 0.004 + 0.012 * Math.sin(Math.PI * clamp(v)) * smooth(75, 30, side(t))); }, 96, 14, { facing: mid }));
      put(piping, cord(Array.from({ length: 84 }, (_, i) => { const t = (i / 84) * TAU; return at(t, top(t), 0.004); }), 0.0085, { closed: true, mid: [0.03, 0.05, 0], seg: 130 }));
      put(lining, panel((u, v) => { const t = lerp(-Math.PI, Math.PI, u), h = top(t); return at(t, h - 0.1 * v, -0.004 - 0.02 * v); }, 72, 2, { facing: mid }));
      // Sole: a soft rim, a flat front and a low block heel.
      const block = (line, y0, y1, soft = 0.012, n = 72) => { const c = [0, 1].map((k) => { let q = 0; for (let i = 0; i < 40; i++) q += line((i / 40) * TAU)[k] / 40; return q; }), form = [[0, y0], [0.6, y0], [0.94, y0 + soft * 0.1], [0.985, y0 + soft * 0.4], [1, y0 + soft], [1, (y0 + y1) / 2], [1, y1 - soft], [0.985, y1 - soft * 0.4], [0.94, y1 - soft * 0.1], [0.6, y1], [0, y1]]; return panel((u, v) => { const x = v * (form.length - 1), i = Math.min(form.length - 2, Math.floor(x)), k = lerp(form[i][0], form[i + 1][0], x - i), y = lerp(form[i][1], form[i + 1][1], x - i), q = line(u * TAU); return V(c[0] + (q[0] - c[0]) * k, y, c[1] + (q[1] - c[1]) * k); }, n, form.length - 1, { facing: () => V(c[0], (y0 + y1) / 2, c[1]) }); };
      const half = (x) => { let w = 0.02; for (let i = 0; i < 90; i++) { const a = out((i / 90) * Math.PI), b = out(((i + 1) / 90) * Math.PI); if ((a[0] - x) * (b[0] - x) <= 0 && a[0] !== b[0]) w = Math.max(w, Math.abs(lerp(a[1], b[1], (x - a[0]) / (b[0] - a[0])))); } return w; };
      const part = (from, to) => { const c = [-0.246, 0.39], R = 0.03, up = Array.from({ length: 49 }, (_, i) => { const x = lerp(Math.max(from, c[0] + 0.006), Math.min(to, c[1] - 0.006), 0.5 - 0.5 * Math.cos((i / 48) * Math.PI)), e = Math.min(from > c[0] ? x - from : 9, to < c[1] ? to - x : 9); return [x, half(x) - (e < R ? R - Math.sqrt(R * R - (R - e) ** 2) : 0)]; }), l = [...up.map(([x, z]) => V(x, 0, z)), ...up.slice().reverse().map(([x, z]) => V(x, 0, -z))], line = new THREE.CatmullRomCurve3(l, true, "centripetal"); return (t) => { const p = line.getPointAt((((t / TAU) % 1) + 1) % 1); return [p.x * 1.02, p.z * 1.025]; }; };
      put(sole, block((t) => { const q = out(t); return [q[0] * 1.035, q[1] * 1.045]; }, 0.004, 0.042, 0.012), block(part(0.0, 9), GROUND + 0.022, 0.02, 0.014), block(part(-9, -0.07), GROUND, 0.02, 0.012));
      // The strap over the foot with a heart buckle on the outer side, and the big bow on the toe.
      const over_ = (q) => { const x = Math.abs(2 * q - 1); return [lerp(-1.5, 1.5, q), lerp(0.88, 0.5, x ** 2.2) - 0.36 * smooth(0.84, 1, x)]; };
      put(strap, band(Array.from({ length: 41 }, (_, i) => { const [t, h] = over_(i / 40); const x = Math.abs(i / 20 - 1); return at(t, h, lerp(0.02, -0.005, smooth(0.82, 0.97, x))); }), 0.0235, { thick: 0.0075, mid: [0.03, 0.02, 0], seg: 72, round: 14, flat: 2.8 }));
      { const q = s > 0 ? 0.88 : 0.12, [t, h] = over_(q), p = at(t, h, 0.026), n = V(p.x - 0.03, 0.05, p.z).normalize(), k = standing(p, n); put(buckle, moved(cushion(heart(0.026), 0.012, { around: 40, rings: 6 }), k)); }
      { const p = at(0, 0.44, 0.032), n = V(0.72, 0.7, 0).normalize(), k = standing(p, n); put(bows, ...bow(0.13, 0.1, { high: 0.03, sag: 0.02, knot: 0.19, pleats: 0.22, ends: [[0.07, 0.092, 0.021], [-0.07, 0.092, 0.021]] }).map((x) => moved(x, k))); }
    }
    const gloss = await quilted(ink("#7fe6c0")), cream = await patent(ink("#ffeedd"), { size: 192 }), silk = await silk_(PINK), soft = await crepe(CREAM, { size: 192 });
    return { RibbonDollShoes_Patent: { rough: 0.38, coat: 0.25, sheen: 0.2, sheenColor: "#ffffff", art: gloss, shapes: [...light(clad(gloss, upper), 0.6, 0.004), ...light(clad(gloss, strap))] }, RibbonDollShoes_Sole: { rough: 0.4, coat: 0.25, art: cream, shapes: [...light(clad(cream, sole), 0.35), ...light(clad(cream, piping))] }, RibbonDollShoes_Lining: { ...COTTON, art: soft, shapes: light(clad(soft, lining), 0.6) }, RibbonDollShoes_Buckle: { rough: 0.25, coat: 0.3, art: silk, shapes: tinted([1, 1, 1], light(clad(silk, buckle), 0.6)) }, RibbonDollShoes_Bows: { ...SATIN, art: silk, shapes: light(clad(silk, bows, { turn: true }), 0.55) } };
  } },

  "ribbon-doll-hair": { slot: "hat", node: "RibbonDollHair", async make() {
    const hair = await strands(HAIR), silk = await silk_(WHITE), mids = V(HEAD.x, HEAD.y, 0), flat = new THREE.Matrix4(), SHINE = { rough: 0.46, sheen: 0.4, sheenColor: "#e9fff6", coat: 0.1 };
    const along = (list) => { const c = new THREE.CatmullRomCurve3(list.map(([a, b]) => V(a, b, 0)), false, "centripetal"); return (t) => { const p = c.getPoint(clamp(t)); return [p.x, p.y]; }; };
    let count = 0; /** Every lock is a little lighter or darker than its neighbour, deeper at the roots and lighter towards its tip. */
    const coloured = (s, top = 1.9, low = 0.6) => { const own = [1, 0.88, 0.95, 0.84, 1, 0.91][count++ % 6]; return Object.assign(s, { tint: (p) => { const k = smooth(top, low, p.y); return [lerp(0.8, 1, k) * own, lerp(0.88, 1, k) * own, lerp(0.86, 1, k) * own]; } }); };
    /** A wide lock that lies on the head between two edges, from the parting to its tip: round on top, closed below. full: how many degrees a wide tip is rounded. */
    const leaf = (left, right, { lift = 0.03, thick = 0.03, rise = 0, long = 26, around = 14, furrows = 2, start = 0.55, full = 0 } = {}) => {
      const L = along(left), R = along(right), top = Math.round(around * 0.7), n = around;
      return coloured(panel((u, v) => {
        const i = u * n, up = i <= top, x = up ? (2 * i) / top - 1 : 1 - (2 * (i - top)) / (n - top), w = v ** 1.04, [a0, b0] = L(w), [a1, b1] = R(w), k = (x + 1) / 2, end = Math.sqrt(Math.max(0, 1 - clamp((v - 0.88) / 0.12) ** 2)), form = lerp(start, 1, smooth(0, 0.3, v)) * end;
        const dome = Math.max(0, 1 - Math.abs(x) ** 2.6) ** 0.5, groove = 1 - 0.12 * (0.5 + 0.5 * Math.cos((x + 1) * Math.PI * (furrows + 1))) * smooth(0.02, 0.2, v) * smooth(1, 0.75, Math.abs(x));
        return headAt(lerp(a0, a1, k), lerp(b0, b1, k) - full * (1 - x * x) * smooth(0.7, 1, v), lift + rise * smooth(0.5, 1, v) + (up ? thick * dome * groove : -0.25 * thick * dome) * form);
      }, n, long, { middle: 0.35, facing: () => mids }));
    };
    /** A long lock along points: full in the middle, with a pointed end. */
    const lock = (points, wide, thick, { mid = mids.toArray(), seg = 40, start = 0.45, full = 0.4, tip = 2.1 } = {}) => { const form = (t) => lerp(start, 1, smooth(0, 0.3, t)) * Math.max(0.02, 1 - Math.max(0, (t - full) / (1 - full)) ** tip) ** 0.85; return coloured(tube(points, { a: (t) => thick * form(t), b: (t) => wide * form(t), mid, seg, round: 14, flat: 2.15, ridge: (t, w) => 0.055 * Math.cos(w * TAU * 5) * smooth(1, 0.8, t) })); };
    // The fringe: full and round, a little open in the middle, longer towards the temples.
    const fringe = [], CROWN = 66, bang = (a, wide, tip, shift, o) => { const e = (k) => [[a * 0.22 + k * wide * 0.4, CROWN], [a * 0.52 + k * wide * 0.72, CROWN - 13], [a * 0.8 + k * wide * 0.95, 38], [a * 0.98 + k * wide, 25], [a + shift + k * wide * 0.72, lerp(25, tip, 0.62)], [a + shift * 1.5 + k * wide * 0.22, tip]]; fringe.push(leaf(e(-1), e(1), { around: 16, long: 26, thick: 0.034, full: 1.5, ...o })); };
    for (const [a, wide, tip, shift, lift] of [[0, 8, 15, 1.5, 0.03], [-12.5, 8.5, 13, -1, 0.034], [13, 8.5, 13.5, 1.5, 0.035], [-26, 8.5, 12, -2, 0.03], [26.5, 8.5, 12, 2.5, 0.031], [-39, 8, 7.5, -3, 0.034], [39.5, 8, 7.5, 3, 0.034], [-50, 7, -4, -3, 0.03], [50.5, 7, -4, 3, 0.03]]) bang(a, wide, tip, shift, { lift });
    for (const [a, wide, tip, shift] of [[-6, 3.6, 11, -1.5], [7, 3.6, 11.5, 1.5], [-20, 3.8, 9.5, -2.5], [20.5, 3.6, 10, 2], [-33, 3.8, 6.5, -3], [33.5, 3.8, 6.5, 3]]) bang(a, wide, tip, shift, { lift: 0.052, thick: 0.02, around: 10, furrows: 1, start: 0.1 }); // thin ones on top
    // Plain hair below everything, so that no fur shows between the locks.
    const low = (t) => { const d = side(t); return lerp(38, -34, smooth(46, 66, d)) - 4 * smooth(105, 135, d); }, under = coloured(panel((u, v) => { const t = u * TAU - Math.PI, h = lerp(89.5, low(t), v); return headAt(t * DEG, h, 0.021 - 0.012 * smooth(0.96, 1, v)); }, 120, 22, { facing: () => mids }));
    // The long hair: from the crown over the back of the head, then it hangs down and ends in soft tips.
    const hang = (a, ys, sway, r) => ys.map((y, i) => { const [x, z] = r(i, y); return V(HEAD.x + x * Math.cos(a) - sway[i] * Math.sin(a), y, z * Math.sin(a) + sway[i] * Math.cos(a)); });
    const backs = [], fronts = { L: [], R: [] };
    const longBack = (d, wide, thick, lift, end, curl) => { const a = deg(d), on = [82, 66, 46, 24, 2].map((h, i) => headAt(d, h, lift * [0.6, 0.9, 1, 1, 1][i])), R = (y) => lerp(0.555, 0.5, smooth(1.2, 0.7, y)) + lift; backs.push(lock([...on, ...hang(a, [1.2, 1.05, 0.9, 0.78, lerp(0.78, end, 0.55), end], [0, 0.012, 0.25 * curl - 0.02, curl * 0.55 + 0.02, curl * 0.7 - 0.012, curl * 1.7].map((x, i) => x + 0.012 * Math.sin(1.9 * i + d)), (i, y) => { const flick = i === 5 ? 0.05 : i === 4 ? 0.012 : 0; return [R(y) + flick, R(y) * 1.12 + flick]; })], wide, thick, { seg: 48, start: 0.3, full: 0.62 })); };
    for (const [d, wide, end, curl] of [[180, 0.115, 0.52, 0.02], [159, 0.11, 0.56, -0.04], [201, 0.11, 0.55, 0.045], [139, 0.108, 0.6, -0.05], [221, 0.108, 0.61, 0.05], [120, 0.1, 0.68, -0.045], [240, 0.1, 0.67, 0.045]]) longBack(d, wide * 0.93, 0.056, 0.04, end, curl);
    for (const [d, wide, end, curl] of [[170, 0.05, 0.49, 0.07], [191, 0.044, 0.5, -0.06], [149, 0.05, 0.54, 0.05], [211, 0.05, 0.53, -0.05], [130, 0.046, 0.62, -0.09], [230, 0.046, 0.61, 0.09]]) longBack(d, wide * 0.8, 0.03, 0.084, end, curl);
    // A curtain behind them closes the gaps.
    const curtain = coloured(panel((u, v) => { const d = lerp(92, 268, u), a = deg(d); if (v < 0.4) return headAt(d, lerp(50, -8, v / 0.4), 0.028); const y = lerp(headAt(d, -8).y, 0.7 + 0.04 * Math.cos(9 * a), (v - 0.4) / 0.6), r = lerp(0.545, 0.49, smooth(1.25, 0.72, y)) + 0.02 * smooth(125, 95, side(a)); return V(HEAD.x + r * Math.cos(a), y, r * 1.12 * Math.sin(a)); }, 52, 22, { facing: () => mids }));
    // At the sides it falls past the cheeks, over the front of the shoulders, and curls outwards.
    for (const m of [1, -1]) {
      const S = m > 0 ? "L" : "R", fall = (d, lift, pts, wide, thick, o) => fronts[S].push(lock([...[70, 48, 26, 4, -16].map((h, i) => headAt(m * lerp(d * 0.72, d, smooth(0, 2, i)), h, lift)), ...pts.map(([x, y, z]) => V(x, y, m * z))], wide, thick, { seg: 52, start: 0.32, full: 0.6, mid: [0.05, 1.05, 0], ...o }));
      fall(68, 0.042, [[0.53, 1.02, 0.55], [0.585, 0.9, 0.535], [0.655, 0.8, 0.565], [0.69, 0.7, 0.585], [0.675, 0.61, 0.545], [0.72, 0.55, 0.6]], 0.078, 0.046);
      fall(80, 0.044, [[0.42, 1.03, 0.6], [0.49, 0.91, 0.6], [0.575, 0.82, 0.655], [0.625, 0.73, 0.69], [0.62, 0.65, 0.655], [0.665, 0.59, 0.72]], 0.08, 0.05);
      fall(62, 0.05, [[0.575, 1.03, 0.485], [0.625, 0.91, 0.45], [0.675, 0.81, 0.455], [0.7, 0.71, 0.475], [0.685, 0.61, 0.43], [0.73, 0.54, 0.46]], 0.056, 0.04, { start: 0.2 });
      fall(94, 0.04, [[0.29, 1.04, 0.63], [0.34, 0.93, 0.65], [0.42, 0.86, 0.71], [0.47, 0.79, 0.76], [0.49, 0.72, 0.75], [0.53, 0.68, 0.81]], 0.08, 0.048);
      fall(107, 0.04, [[0.14, 1.04, 0.6], [0.12, 0.92, 0.6], [0.09, 0.82, 0.62], [0.07, 0.73, 0.64], [0.06, 0.65, 0.62], [0.03, 0.6, 0.66]], 0.085, 0.046);
      fall(74, 0.078, [[0.48, 1.03, 0.6], [0.55, 0.91, 0.59], [0.635, 0.81, 0.635], [0.68, 0.7, 0.645], [0.66, 0.6, 0.61], [0.74, 0.55, 0.69]], 0.036, 0.026, { start: 0.1 });
      fall(87, 0.076, [[0.36, 1.03, 0.64], [0.42, 0.92, 0.655], [0.52, 0.83, 0.715], [0.565, 0.75, 0.745], [0.56, 0.67, 0.72], [0.62, 0.63, 0.79]], 0.036, 0.026, { start: 0.1 });
    }
    // Ribbon bows on both sides, with long ends over the hair; small bows and little flowers around them.
    const SOFT = { inward: 0, damping: 5, boost: 0.8, gravity: 4 }, bows = [], ribbons = {}, chains = [], tips = (a, b) => a.map((p, i) => p.clone().lerp(b[i], 0.5)), heads = [...fringe, ...fronts.L, ...fronts.R, ...backs, under];
    const place = (a, b, wide, tall, o = {}) => { const spot = headAt(a, b, 0.06), dir = spot.clone().sub(mids).normalize().lerp(V(1, 0.1, 0), o.front ?? 0.25).normalize(), frame = standing(spot, dir, { turn: o.turn || 0 }), { shapes, lift } = lie(bow(wide, tall, { high: wide * 0.26, pleats: 0.2, sag: 0.02, ...o }), frame, heads, 0.006); bows.push(...tinted(o.colour || PINK, shapes)); return { spot, dir, lift: lift(0) }; };
    const strips = (name, { spot, dir, lift }, list, settings) => {
      const frame = standing(spot, dir), high = over(heads, frame), N = 15, lines = list.map(([x, down, wide], k) => { const at = (t) => [x * (t ** 0.8 + 0.12 * Math.sin(t * 5 + k)), -down * t], line = overAll(Array.from({ length: N + 1 }, (_, i) => { const t = i / N, [a, b] = at(t), z = Math.max(...[-1, -0.5, 0, 0.5, 1].map((w) => high(a + w * wide, b))); return Math.max(z + 0.012 + 0.008 * t, i ? lift - 0.1 * t : lift + 0.004 * k); })); return line.map((z, i) => V(...at(i / N), z).applyMatrix4(frame)); });
      ribbons[name] = lines.map((l, k) => tinted(list[k][3] || PINK, tail(l, list[k][2], { mid: mids.toArray(), seg: 30 }))[0]); chains.push({ name: `Ribbon${name}`, line: tips(lines[0], lines.at(-1)).filter((_, i) => i % 3 === 0), settings });
    };
    // As in the photo: on one side a white bow with three long ribbons between smaller ones, on the other a long pink one and a small one below it.
    const LONG = { ...SOFT, maxAngle: 0.35, stiffness: 40, breeze: 1 }, ends = (k) => [[0.42 * k, 0.86 * k, 0.17 * k], [-0.42 * k, 0.76 * k, 0.17 * k]];
    strips("L", place(63, 22, 0.16, 0.132, { turn: -0.3, front: 0.35, colour: SNOW }), [[-0.09, 0.44, 0.03, SNOW], [-0.01, 0.37, 0.028, PINK], [0.055, 0.33, 0.026, LEMON]], LONG);
    place(47, 40, 0.1, 0.084, { turn: 0.35, ends: ends(0.095) }); place(50, 57, 0.08, 0.066, { turn: -0.35, colour: LEMON, front: 0.1, ends: ends(0.078) }); place(42, 18.5, 0.066, 0.055, { turn: 0.3, colour: PALE, ends: ends(0.066) });
    strips("R", place(-63, 27, 0.135, 0.115, { turn: 0.5, front: 0.35 }), [[-0.005, 0.42, 0.03, PINK], [0.085, 0.34, 0.026, PALE]], LONG);
    place(-40, 31, 0.095, 0.08, { turn: 0.15, colour: PALE, ends: ends(0.09) }); place(-47, 50, 0.084, 0.07, { turn: 0.45, colour: LEMON, front: 0.1, ends: ends(0.082) }); place(-76, 1, 0.08, 0.067, { turn: -0.25, front: 0.2, colour: PINK, ends: ends(0.08) });
    for (const [a, b, size, turn] of [[33, 31, 0.03, 0.3], [56, 7, 0.032, 0.9], [-29, 20, 0.027, 0.1], [-49, 14, 0.032, 0.6], [-31, 45, 0.026, 0.4]]) { const spot = headAt(a, b, 0.06), dir = spot.clone().sub(mids).normalize(), frame = standing(spot, dir, { turn }), petal = (q) => { const r = size * (0.62 + 0.38 * Math.abs(Math.cos(2.5 * q * TAU))); return [r * Math.cos(q * TAU), r * Math.sin(q * TAU)]; }, core = moved(puffs([[[0, 0, size * 0.3], size * 0.3]], { detail: 2 }), flat), { shapes } = lie([cushion(petal, size * 0.42, { around: 60, rings: 6, back: 0.4 }), core], frame, heads, 0.004); bows.push(...tinted(SNOW, shapes[0]), ...tinted(LEMON, shapes[1])); }
    { const L = fronts.L, p = V(0.66, 0.87, 0.6), n = V(0.85, 0.12, 0.45).normalize(), { shapes } = lie(bow(0.075, 0.062, { high: 0.02, ends: [[0.034, 0.07, 0.013], [-0.036, 0.062, 0.013]] }), standing(p, n, { turn: -0.2 }), L, 0.004); ribbons.End = tinted(LEMON, shapes); }
    // What swings (snow360HairSway.js): the front of each side, the back on three chains, and the ribbons.
    const chain = (name, line, settings) => chains.push({ name, line, settings }) - 1, number = (name) => chains.findIndex((c) => c.name === name), marks = [], mark = (list, hold) => { for (const s of list) marks.push([s, hold]); }, FREE = (y) => smooth(1.14, 0.92, y);
    for (const m of [1, -1]) {
      const S = m > 0 ? "L" : "R", front = chain(`Front${S}`, [[0.46, 1.12, 0.57], [0.52, 0.98, 0.56], [0.6, 0.84, 0.58], [0.66, 0.7, 0.62], [0.68, 0.57, 0.6]].map(([x, y, z]) => V(x, y, m * z)), { ...SOFT, maxAngle: 0.26, stiffness: 46, breeze: 1 }), rear = chain(`Side${S}`, [[0.13, 1.12, 0.6], [0.12, 0.98, 0.6], [0.1, 0.84, 0.61], [0.07, 0.72, 0.63], [0.05, 0.6, 0.64]].map(([x, y, z]) => V(x, y, m * z)), { ...SOFT, maxAngle: 0.26, stiffness: 44, breeze: 0.9 });
      mark([...fronts[S], ...(m > 0 ? ribbons.End : [])], (p) => { const k = FREE(p.y), b = smooth(0.36, 0.2, p.x); return [[front, k * (1 - b)], [rear, k * b]]; }); mark(ribbons[S], () => [[number(`Ribbon${S}`), 1]]);
    }
    const BACK = [-0.34, 0, 0.34].map((z, i) => chain(`Back${i}`, [1.12, 0.98, 0.84, 0.7, 0.54].map((y) => V(-0.33 + Math.abs(z) * 0.35, y, z * 1.1)), { ...SOFT, maxAngle: 0.26, stiffness: 42, breeze: 0.9 }));
    mark([...backs, curtain], (p) => { const k = FREE(p.y), x = clamp((p.z + 0.37) / 0.37, 0, 2), i = Math.min(1, Math.floor(x)), f = x - i; return [[BACK[i], k * (1 - f)], [BACK[i + 1], k * f]]; });
    this.swing = { name: "Swing", parts: /_Swing/, chains, hold: held(marks) };
    const drawn = (cloth, list, share = 0.5) => light(clad(cloth, list, { turn: true }), share, 0.006), laid = (cloth, list) => light(clad(cloth, list), 0.7, 0.003), RIBBON = { ...SATIN, sheenColor: "#ffffff" };
    return {
      RibbonDollHair_Hair: { ...SHINE, art: hair, shapes: [...light(clad(hair, [under])), ...laid(hair, fringe)] }, RibbonDollHair_SwingHair: { ...SHINE, art: hair, shapes: [...laid(hair, [curtain]), ...drawn(hair, [...backs, ...fronts.L, ...fronts.R])] },
      RibbonDollHair_Bows: { ...RIBBON, art: silk, shapes: light(clad(silk, bows, { turn: true }), 0.45) }, RibbonDollHair_SwingBows: { ...RIBBON, art: silk, shapes: light(clad(silk, Object.values(ribbons).flat(), { turn: true }), 0.45) },
    };
  } },
};

await makeItems(ITEMS);
