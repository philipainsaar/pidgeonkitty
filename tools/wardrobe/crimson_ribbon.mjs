// The Crimson Ribbon Maid outfit as loose items, after the user's own model (Crimson_Ribbon_Maid.blend). Run in the repo root:
//
//   node tools/wardrobe/crimson_ribbon.mjs [crimson-ribbon-top crimson-ribbon-skirt ...] [--out <folder>]
//
// Everything is drawn here after the model: each lock, ruffle and colour is its own piece with its own edge, so white and dark never blur
// into each other. The places of the bangs were measured on the model. TONE=pastel, soft or strong makes other colours.
// The fabrics are seamless close-ups in art/wardrobe_prints/crimson-ribbon, drawn for this outfit; fabric() in outfit_kit.mjs gives
// them their colours. Afterwards: measure_room.mjs, fit.mjs and publish.mjs.
import "../character/control_rig/quiet.mjs";
import { ARMS, C, DEG, HEAD, TAU, band, bent, body, clad, clamp, cord, even, fabric, folds, gores, headAt, lerp, lie, light, makeItems, nearTorso, neckline, onHead, outside, over, overAll, panel, ring, torso, way } from "./outfit_kit.mjs";
import { THREE, V, cushion, ink, moved, puffs, rounded, sheet, smooth, standing, tube } from "./soft_shapes.mjs";

const OUT = "crimson-ribbon/", TONES = { neon: ["#977ef6", "#ff58a4", "#55ccff"], soft: ["#48415c", "#e4516c", "#7795ee"], pastel: ["#80779f", "#f08aa0", "#a6bdf8"], strong: ["#26222a", "#d3142c", "#2145c4"] }; // for the model's black, red and blue; strong: as in the model
const [BLACK, RED, BLUE] = TONES[process.env.TONE || "neon"].map(ink), GLOW = "#c9b8ff";

/** Woven silk with roses, bows and hearts. */
const brocade = (more = {}) => fabric(`${OUT}brocade.webp`, { wide: 0.42, size: 768, colour: BLACK, own: 0, deep: 1.35, high: 0.0026, quality: 74, bumpy: 384, ...more });
/** Soft crinkled cotton for the ruffles. */
const crepe = (more = {}) => fabric(`${OUT}crepe.webp`, { wide: 0.26, size: 384, colour: ink("#d6ced4"), own: 0.3, deep: 2.6, high: 0.008, quality: 78, bumpy: 256, ...more });
/** White cloth with stitched flowers and hearts. */
const eyelet = (more = {}) => fabric(`${OUT}eyelet.webp`, { wide: 0.27, size: 640, colour: ink("#dcd5da"), own: 0.2, deep: 2.6, high: 0.0055, quality: 76, bumpy: 384, ...more });
/** Ribbed ribbon. */
const ribbon = (colour, more = {}) => fabric(`${OUT}ribbon.webp`, { wide: 0.16, size: 256, colour, own: 0, deep: 1.1, high: 0.0022, ...more });
/** Single hairs, side by side. */
const strands = (colour, more = {}) => fabric(`${OUT}hair.webp`, { wide: 0.24, size: 512, colour, own: 0, deep: 1.5, high: 0.004, ...more });

/** Smooth woven satin. */
const satin = (more = {}) => fabric(`${OUT}satin.webp`, { wide: 0.12, size: 384, colour: BLACK, own: 0, deep: 1, high: 0.0011, quality: 78, bumpy: 256, ...more });
/** Fine leather, for patent shoes. */
const leather = (colour, more = {}) => fabric(`${OUT}leather.webp`, { wide: 0.22, size: 256, colour, own: 0, deep: 0.8, high: 0.0007, ...more });

const SILK = { rough: 0.62, sheen: 0.4, sheenColor: "#b9b4d8" }, SATIN = { rough: 0.42, sheen: 0.35, sheenColor: "#b9b4d8", coat: 0.15 }, PATENT = { rough: 0.22, coat: 0.85 }, COTTON = { rough: 0.88, sheen: 0.25, sheenColor: "#ffffff" }, RIBBON = { rough: 0.45, sheen: 0.3, sheenColor: "#ffd0d6", coat: 0.15 };

/** How a skirt swings (snow360HairSway.js). */
const SKIRT = { legs: 0.02, stiffness: 120, tipSoftness: 0.7, damping: 9, boost: 0.4, gravity: 3, maxAngle: 0.7, inward: 0.5, breeze: 0.4, travelDrag: 0.03 };

// ---- cloth cut to size
/** Which way is outwards for a strap: the sign that makes its side point to the arm in the middle of the shoulder. */
const outwardSign = (line, m) => { const p = line.getPointAt(0.5), S = line.getTangentAt(0.5).cross(nearTorso(p, 0).n); return S.z * m > 0 ? 1 : -1; };
/** A swallowtail ribbon end that hangs from p: along points, wider towards its tip, with a notch. shut: its end is closed, thin as cloth. */
const tail = (points, wide, { mid = [C, 0.8, 0], seg = 22, thick = 0.004, shut = false } = {}) => {
  const s = tube(points, { a: shut ? (t) => thick * (1 - 0.97 * smooth(0.72, 1, t)) : thick, b: (t) => wide * (0.55 + 0.45 * smooth(0, 0.5, t)), mid, seg, round: 12, flat: 3.4, caps: false }), P = s.g.attributes.position, end = V(0, 0, 0), dir = V(0, 0, 0), a = points.at(-1).isVector3 ? points.at(-1) : V(...points.at(-1)), b = points.at(-2).isVector3 ? points.at(-2) : V(...points.at(-2)); dir.subVectors(a, b).normalize();
  for (let j = 0; j <= 12; j++) { const i = seg * 13 + j; end.fromBufferAttribute(P, i); const c = Math.abs(Math.cos((j / 12) * TAU)), side = 1 - c; end.addScaledVector(dir, wide * lerp(-0.75, 0.35, clamp(side * 1.15))); P.setXYZ(i, end.x, end.y, end.z); } return s;
};
/** A bow lying in its own plane: two soft loops and a knot. */
function bow(place, wide, tall, { high = 0.02, knot = 0.24, sag = 0.12, pleats = 0 } = {}) {
  const loop = (m) => cushion(rounded([[m * 0.02 * wide, tall * 0.2], [m * wide * 0.5, tall * 0.44], [m * wide, tall * (0.52 - sag)], [m * wide * 0.97, -tall * (0.42 + sag)], [m * wide * 0.5, -tall * 0.4], [m * 0.02 * wide, -tall * 0.2]], 0.2), high, { around: 44, rings: 7, back: 0.5, crease: (x, y) => -high * 0.3 * Math.exp(-((y / (tall * 0.09)) ** 2)) * smooth(wide * 0.75, wide * 0.1, Math.abs(x)) - high * pleats * Math.exp(-(((Math.abs(y) - tall * (0.1 + 0.16 * Math.abs(x / wide))) / (tall * 0.05)) ** 2)) * smooth(wide * 0.92, wide * 0.2, Math.abs(x)) });
  return [loop(1), loop(-1), moved(cushion(rounded([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => [x * tall * knot, y * tall * knot * 1.25]), 0.25), high * 0.95, { around: 28, rings: 5, back: 0.5 }), new THREE.Matrix4().makeTranslation(0, 0, high * 0.35))].map((s) => moved(s, place));
}

/** For parts that swing: what the point nearest to p was marked with. marks: [[shape, hold(p)], ...]. */
const held = (marks) => {
  const CELL = 0.02, cells = new Map(), key = (x, y, z) => `${x},${y},${z}`; let count = 0;
  const fill = () => { for (const [{ g }, hold] of marks) { const P = g.attributes.position; for (const i of new Set(g.index.array)) { const p = V(0, 0, 0).fromBufferAttribute(P, i), k = key(...p.toArray().map((x) => Math.floor(x / CELL))); (cells.get(k) || cells.set(k, []).get(k)).push([p, hold]); count++; } } };
  return (p) => { if (!count) fill(); const [x, y, z] = p.toArray().map((q) => Math.floor(q / CELL)); let best = null, far = 9; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) for (const [q, hold] of cells.get(key(x + a, y + b, z + c)) || []) { const d = q.distanceToSquared(p); if (d < far) { far = d; best = hold; } } if (!best) throw new Error(`nothing swings at ${p.toArray()}`); return best(p); };
};
/** Moves cloth outwards from the middle of the body by k. */
const wider = (k) => (p) => V(p.x - C, 0, p.z).normalize().multiplyScalar(k);

const ITEMS = {
  "crimson-ribbon-top": { slot: "top", node: "CrimsonRibbonTop", async make() {
    const black = [], white = [], lace = [], red = [], blue = [], piping = [], rings = [], deg = (d) => d / DEG, FRILL = 0.742, NECK = 0.892;
    const bulge = (y) => 0.022 + 0.02 * Math.sin(Math.PI * clamp((y - FRILL) / (NECK - FRILL + 0.03))) ** 0.8;
    // Bodice: a white front, black sides, a deep V at the back. rim(angle): how high it goes.
    const rim = ring((t) => { const d = Math.abs(Math.atan2(Math.sin(t), Math.cos(t))) * DEG, at = [[0, NECK], [40, NECK], [54, 0.915], [62, 0.86], [70, 0.75], [82, 0.7], [97, 0.72], [108, 0.84], [120, 0.9], [138, 0.88], [160, 0.82], [180, 0.79]]; let i = 1; while (at[i][0] < d) i++; return lerp(at[i - 1][1], at[i][1], smooth(at[i - 1][0], at[i][0], d)); }, { n: 180, soft: 3 }), LOW = FRILL - 0.012;
    const front = 27, bib = (m, v) => deg(m * lerp(front, front - 2.5, v)), body1 = (y, t) => torso(y, t, bulge(y)).p;
    lace.push(panel((u, v) => { const t = bib(2 * u - 1, v), y = lerp(NECK, LOW, v); return torso(y, t, bulge(y) + 0.006 * (1 - (2 * u - 1) ** 6)).p; }, 26, 12));
    black.push(panel((u, v) => { const t = lerp(deg(front - 1), TAU - deg(front - 1), u); return body1(lerp(rim(t), LOW, v), t); }, 96, 10));
    for (const m of [1, -1]) {
      piping.push(cord(Array.from({ length: 12 }, (_, i) => { const v = i / 11, y = lerp(NECK + 0.004, LOW, v); return torso(y, bib(m, v), bulge(y) + 0.004).p; }), 0.0085)); // white edges beside the front, and one more stripe on the black
      piping.push(cord(Array.from({ length: 12 }, (_, i) => { const v = i / 11, t = deg(m * lerp(47, 42, v)), y = lerp(rim(t) - 0.004, LOW, v); return torso(y, t, bulge(y) + 0.002).p; }), 0.007));
      piping.push(cord(Array.from({ length: 26 }, (_, i) => { const t = deg(m * lerp(57, 121, i / 25)); return body1(rim(t), t); }), 0.007));
    }
    black.push(cord(Array.from({ length: 26 }, (_, i) => { const t = deg(lerp(-38, 38, i / 25)); return torso(NECK + 0.002, t, bulge(NECK) + 0.004 - 0.012 * smooth(30, 38, Math.abs(t * DEG))).p; }), 0.0095));
    black.push(cord(Array.from({ length: 40 }, (_, i) => { const t = deg(lerp(128, 232, i / 39)); return body1(rim(t), t); }), 0.007));
    // Corset with crossed white laces, and the frill that stands out above it.
    black.push(panel((u, v) => { const t = lerp(-Math.PI, Math.PI, u), y = lerp(FRILL + 0.004, 0.59, v); return torso(y, t, 0.02 + 0.004 * Math.sin(Math.PI * v)).p; }, 120, 10));
    black.push(cord(Array.from({ length: 80 }, (_, i) => torso(0.592, (i / 80) * TAU, 0.02).p), 0.008, { closed: true, seg: 110 }));
    const wave = (t, k) => Math.sin(t * k + 0.7 * Math.sin(3 * t)), edge = (t, v) => { const h = torso(FRILL + 0.012 - 0.036 * v, t, 0.03 + 0.056 * v ** 0.8), b = wave(t, 26) * v; return h.p.addScaledVector(h.n, 0.013 * b).add(V(0, 0.01 * Math.sin(t * 26 + 1.3) * v, 0)); };
    white.push(panel((u, v) => edge(u * TAU - Math.PI, v), 300, 6)); piping.push(cord(Array.from({ length: 90 }, (_, i) => torso(FRILL + 0.014, (i / 90) * TAU, 0.035).p), 0.007, { closed: true, seg: 130 }));
    const COLUMNS = [-16, -5.4, 5.4, 16], on = (y, d, o) => torso(y, deg(d), 0.021 + o).p, ROWS = [0.71, 0.672, 0.634, 0.6];
    for (const d of [-20.5, 20.5]) piping.push(cord([0.728, 0.69, 0.65, 0.61, 0.592].map((y) => on(y, d, 0.004)), 0.0065));
    for (let r = 0; r < 3; r++) for (const m of [1, -1]) piping.push(cord(Array.from({ length: 11 }, (_, i) => { const q = i / 10; return on(lerp(ROWS[r], ROWS[r + 1], q), m * lerp(COLUMNS[0], COLUMNS[3], q), 0.006 + (m > 0 ? 0.006 : 0) * Math.sin(Math.PI * q)); }), 0.0055));
    for (const y of ROWS) for (const d of [COLUMNS[0], COLUMNS[3]]) { const q = torso(y, deg(d), 0.021); piping.push(moved(puffs([[[0, 0, 0.003], 0.0085]], { detail: 2 }), standing(q.p, q.n))); }
    // Black straps over the shoulders, each with a big white ruffle.
    for (const m of [1, -1]) {
      const path = even([[36, 0.738], [37, 0.79], [39, 0.84], [41, 0.885], [50, 0.93], [64, 0.957], [80, 0.968], [97, 0.962], [114, 0.935], [130, 0.89], [143, 0.835], [150, 0.785], [154, 0.738]].map(([d, y]) => torso(y, deg(m * d), 0.03 + 0.018 * smooth(0.95, 0.8, y)).p), 1), line = new THREE.CatmullRomCurve3(path, false, "centripetal");
      const at = (t) => { const p = line.getPointAt(t), T = line.getTangentAt(t), n = nearTorso(p, 0).n, S = T.clone().cross(n).normalize(); return { p, T, n, S: S.multiplyScalar(outwardSign(line, m)) }; }, W = 0.034;
      const strap = (t, w, o = 0) => { const { p, S } = at(t), q = p.clone().addScaledVector(S, w * W), h = nearTorso(q, 0); return h.p.addScaledVector(h.n, 0.031 + 0.018 * smooth(0.95, 0.8, q.y) * smooth(0.752, 0.785, q.y) - 0.012 * smooth(0.77, 0.745, q.y) + o); };
      black.push(panel((u, v) => strap(v, 2 * u - 1, 0.004 * (1 - (2 * u - 1) ** 4)), 8, 60)); piping.push(cord(Array.from({ length: 40 }, (_, i) => strap(i / 39, -1, 0.001)), 0.006));
      const size = (t) => 0.024 + 0.1 * Math.sin(Math.PI * clamp((t - 0.06) / 0.86)) ** 0.75, frill = (t, v) => { const { n, S, T } = at(t), root = strap(t, 0.96, 0.004), b = v ** 0.8, k = t * 74 + 1.2 * Math.sin(t * 19); return root.addScaledVector(S, size(t) * v * 0.86).addScaledVector(n, size(t) * (0.62 * v - 0.2 * v * v) + 0.0155 * b * Math.sin(k)).addScaledVector(T, 0.012 * b * Math.cos(k)); };
      white.push(panel((u, v) => frill(lerp(0.06, 0.92, u), v), 190, 9)); piping.push(cord(Array.from({ length: 40 }, (_, i) => strap(lerp(0.05, 0.93, i / 39), 0.96, 0.006)), 0.0065));
    }
    // Two black bands cross at the back and end in a small knot.
    for (const m of [1, -1]) black.push(band(Array.from({ length: 16 }, (_, i) => { const q = i / 15; return torso(lerp(0.828, 0.744, q), deg(lerp(180 - m * 31, 180 + m * 27, q)), lerp(0.036, 0.03, q) + (0.012 + 0.005 * m) * Math.sin(Math.PI * q)).p; }), 0.017, { seg: 40 }));
    { const q = torso(0.795, Math.PI, 0.05); black.push(...bow(standing(q.p, q.n), 0.09, 0.06, { high: 0.016 })); }
    // The red ribbon with its crossing tails, and above it the black bow with a white edge and red tips.
    const chest = (y, z, o) => { let t = 0; for (let k = 0; k < 6; k++) { const p = torso(y, t, 0).p; t = Math.atan2(z, p.x - C); } return torso(y, t, bulge(y) + 0.008 + o); }, line = (l, o = 0.004) => l.map(([y, z]) => chest(y, z, o).p);
    for (const m of [1, -1]) {
      red.push(tail(line([[0.855, 0], [0.84, m * 0.05], [0.822, m * 0.105], [0.797, m * 0.158]], 0.006), 0.021), tail(line([[0.852, m * 0.004], [0.825, m * 0.014], [0.795, m * 0.022], [0.768, m * 0.028]], 0.011), 0.02));
      for (const [y, z, w] of [[0.812, 0.232, 0.02]]) { const q = chest(y, m * z, 0.001); red.push(moved(cushion(rounded([[-w, -w * 0.7], [w, -w * 0.7], [m * w * 0.4, w * 0.9]], 0.18), 0.006, { around: 24, rings: 4 }), standing(q.p, q.n))); }
    }
    const q = chest(0.866, 0, 0.012), place = standing(q.p, q.n), LONG = 0.118, TALL = 0.066; black.push(...bow(place, LONG, TALL, { high: 0.021, sag: 0.04 }));
    for (const m of [1, -1]) { const p = (x, y, z) => V(m * x, y, z).applyMatrix4(place); piping.push(cord([p(0.016, 0.018, 0.012), p(LONG * 0.3, TALL * 0.37, 0.011), p(LONG * 0.62, TALL * 0.47, 0.009), p(LONG * 0.93, TALL * 0.44, 0.005)], 0.0075)); red.push(band([p(LONG * 0.955, TALL * 0.43, 0.004), p(LONG * 1.0, TALL * 0.05, 0.007), p(LONG * 0.965, -TALL * 0.44, 0.004)], 0.0085, { thick: 0.0085, flat: 2, mid: p(0, 0, -0.2).toArray(), seg: 16 })); }
    blue.push(moved(puffs([[[0, 0, 0.026], 0.0165]], { detail: 3 }), place)); rings.push(moved(tube(Array.from({ length: 24 }, (_, i) => [0.0155 * Math.cos((i / 24) * TAU), 0.0155 * Math.sin((i / 24) * TAU), 0.0245]), { closed: true, a: 0.0035, round: 8 }), place));
    // Choker: a black band with white edges and a blue stone, just under the chin.
    { const line = (dy, off) => neckline(off, 4).map((p) => p.setY(p.y + dy)), MID = [0.22, 0.95, 0]; black.push(band(line(-0.03, 0.012), 0.0165, { thick: 0.006, closed: true, mid: MID, seg: 90 })); for (const dy of [-0.0125, -0.0475]) piping.push(cord(line(dy, 0.014), 0.0055, { closed: true, mid: MID, seg: 90 }));
      const p = line(-0.03, 0.022)[0], n = V(1, 0.25, 0).normalize(), k = standing(p, n); blue.push(moved(cushion((q) => [0.02 * Math.cos(q * TAU), 0.0165 * Math.sin(q * TAU)], 0.013, { around: 30, rings: 5 }), k)); rings.push(moved(tube(Array.from({ length: 24 }, (_, i) => { const a = (i / 24) * TAU; return [0.021 * Math.cos(a), 0.0175 * Math.sin(a), 0.003]; }), { closed: true, a: 0.0045, round: 8 }), k)); }
    // With trousers or a skirt on, the corset lies over or under their waist; under a backpack or cape the ruffles behind lie flat.
    const pulled = (k0) => (p) => V(p.x - C, 0, p.z).normalize().multiplyScalar(k0 * smooth(0.76, 0.66, p.y) * (1 - smooth(0.46, 0.52, Math.abs(p.z)))), flat = (upTo) => (p) => { if (p.x > upTo || Math.abs(p.z) > 0.6) return V(0, 0, 0); const t = Math.atan2(p.z, p.x - C), h = torso(p.y, t, 0), far = p.clone().sub(h.p).dot(h.n); return h.n.multiplyScalar(-Math.max(0, far - 0.024) * 0.75 * smooth(upTo, upTo - 0.12, p.x)); };
    this.morphs = { PantsOn_Fit: pulled(0.045), SkirtOn_Fit: pulled(-0.006), BackpackOn_Fit: flat(0.12), CapeOn_Fit: flat(0.34) };
    const silk = await satin(), cotton = await crepe(), embroidery = await eyelet(), trim = await ribbon(ink("#ddd6da"), { size: 192 }), scarlet = await ribbon(RED), gem = await leather(BLUE, { size: 128 });
    return { CrimsonRibbonTop_Satin: { ...SATIN, art: silk, shapes: light(clad(silk, black)) }, CrimsonRibbonTop_Front: { ...COTTON, art: embroidery, shapes: clad(embroidery, lace) }, CrimsonRibbonTop_Ruffles: { ...COTTON, art: cotton, shapes: light(clad(cotton, white), 0.55) }, CrimsonRibbonTop_Piping: { ...COTTON, art: trim, shapes: [...light(clad(trim, piping, { turn: true })), ...clad(trim, rings, { turn: true })] }, CrimsonRibbonTop_Red: { ...RIBBON, art: scarlet, shapes: light(clad(scarlet, red, { turn: true })) }, CrimsonRibbonTop_Gem: { rough: 0.12, coat: 1, art: gem, shapes: clad(gem, blue) } };
  } },

  "crimson-ribbon-skirt": { slot: "skirt", node: "CrimsonRibbonSkirt", morphs: { ShirtOn_Fit: (p) => wider(0.032 * smooth(0.45, 0.6, p.y))(p), SnowPantsOn_Fit: (p) => wider(0.045)(p), ShortsOn_Fit: (p) => wider(0.022)(p) }, async make() {
    const black = [], ruffles = [], apron = [], red = [], redLine = [], blue = [], waist = [], ends = { red: [], blue: [] }, deg = (d) => d / DEG, side = (t) => Math.abs(Math.atan2(Math.sin(t), Math.cos(t))) * DEG, TOP = 0.664, PLEATS = 22;
    const hull = ring((t) => Math.max(...[0.545, 0.57, 0.6, 0.63, 0.66].map((y) => { const p = torso(y, t).p; return Math.hypot(p.x - C, p.z); })), { n: 120, soft: 6 }), sides = (d, front, middle, back) => lerp(lerp(front, middle, smooth(18, 80, d)), back, smooth(105, 160, d));
    const hem = (t) => sides(side(t), 0.272, 0.27, 0.232), flare = (t) => sides(side(t), 0.15, 0.225, 0.2), behind = (t) => 0.04 * smooth(118, 162, side(t)); // fuller behind: the penguin's little tail stays under it
    /** The skirt: angle from the front, 0 at the waist to 1 at the hem, how far off, how deep the pleats. */
    const skirt = (t, v, off = 0, deep = 1) => { const d = side(t), e = 1 - (1 - clamp(v)) ** lerp(1.75, 1.3, smooth(40, 80, d) * smooth(150, 115, d)), k = 0.003 + 0.027 * clamp(v) ** 1.2, w = folds(t, PLEATS), r = hull(t) + 0.02 + flare(t) * e + behind(t) * smooth(0.05, 0.62, v) + (v > 1 ? (v - 1) * 0.1 : 0) + deep * k * w + off; return V(C, lerp(TOP, hem(t), v) + deep * 0.008 * v * v * w, 0).addScaledVector(way(t), r); };
    const normal = (t, v) => { const n = skirt(t + 0.03, v, 0, 0).sub(skirt(t - 0.03, v, 0, 0)).cross(skirt(t, v + 0.02, 0, 0).sub(skirt(t, v - 0.02, 0, 0))).normalize(); return n.dot(way(t)) < 0 ? n.negate() : n; }, whole = PLEATS * 12;
    black.push(gores((u, v) => skirt(u * TAU, v * 0.96), whole, 12, PLEATS));
    const hemLine = [[0.94, 0.003], [0.955, 0.009], [0.985, 0.0095], [1.005, 0.003], [0.995, -0.006]]; redLine.push(gores((u, v) => { const [a, o] = hemLine[Math.round(v * 4)]; return skirt(u * TAU, a, o); }, whole, 4, PLEATS));
    // Two white ruffles under it: they go in between the pleats with the skirt, so they never come through it.
    const inner = (t, y) => { const edge = skirt(t, 1), p = y > edge.y ? skirt(t, (TOP - y) / (TOP - edge.y)) : edge; return Math.hypot(p.x - C, p.z) + Math.max(0, edge.y - y) * 1.5; };
    const under = (n, from, to, drop, phase, gap) => (u, v) => { const t = u * TAU, w = folds(t + phase, n), y = hem(t) + 0.045 + 0.06 * Math.max(0, 1 - v * 6) /* starts well under the skirt, which swings */ - drop * v + 0.007 * v * w, r = hull(t) + 0.02 + flare(t) + behind(t) + lerp(from, to, v ** 0.8) + 0.021 * v ** 0.7 * w; return V(C, y, 0).addScaledVector(way(t), Math.min(r, inner(t, y) - gap)); };
    ruffles.push(gores(under(40, -0.045, 0.012, 0.108, 0, 0.012), 440, 6, 40), gores(under(36, -0.06, -0.018, 0.136, 0.08, 0.02), 288, 4, 36)); const frills = [...ruffles];
    /** A ribbon end that lies on what is under it: list = its way in the frame [sideways, up], gap: how far its middle stays above. */
    const hang = (under, place, list, wide, gap) => {
      const path = new THREE.CatmullRomCurve3(list.map(([x, y]) => V(x, y, 0)), false, "centripetal"), high = over(under, place), N = 16, at = Array.from({ length: N + 1 }, (_, i) => [path.getPointAt(i / N), path.getTangentAt(i / N)]);
      const line = bent(at.map(([p, d]) => Math.max(...[-1, -0.66, -0.33, 0, 0.33, 0.66, 1].map((w) => high(p.x - d.y * w * wide, p.y + d.x * w * wide)))), path.getLength() / 2, 0.3);
      return tail(at.map(([p], i) => V(p.x, p.y, line[i] + gap).applyMatrix4(place)), wide, { mid: V(0, 0, -50).applyMatrix4(place), shut: true }); // mid: so far behind that ribbons on top of each other lie parallel
    };
    // Puffs on both sides, gathered by a red bow, with a flounce below.
    for (const m of [1, -1]) {
      const A = 47, B = 133, LOW = 0.69, turn = (u) => deg(m * lerp(A, B, u)), bump = (u) => Math.sin(Math.PI * clamp(u)) ** 0.62, ends_ = (u) => smooth(0.045, 0.3, Math.min(u, 1 - u)) /* the flounce runs out in the seam */, gather = (u) => Math.cos(u * TAU * 7);
      const puff = (u, v) => { const t = turn(u), b = bump(u), k = smooth(0.02, 0.72, v) * (1 - 0.82 * smooth(0.8, 1.02, v)), p = skirt(t, v * LOW, -0.055 * (1 - b) + b * (0.02 + 0.105 * k), 0); return p.addScaledVector(way(t), b * 0.0085 * gather(u) * (1 - 0.55 * Math.sin(Math.PI * clamp(v)))); };
      const flounce = (from, to, long, out) => (u, v) => { const t = turn(u), b = bump(u), w = gather(u), p = skirt(t, LOW, -0.055 * (1 - b) + b * lerp(from, to, v ** 0.8), 0); p.addScaledVector(way(t), b * (0.0085 + out * v) * w).add(V(0, (-long * (0.4 + 0.6 * b) + 0.008 * w) * v * ends_(u), 0));
        const low = clamp((TOP - p.y) / (TOP - hem(t))), q = skirt(t, low, 0, 0), r = Math.hypot(p.x - C, p.z), need = Math.hypot(q.x - C, q.z) + 0.003 + 0.027 * low ** 1.2 + from * 0.45 + 0.012 * smooth(0.84, 0.94, low) + 0.5 * (w + 1) * (0.0085 + out * v); return r < need ? p.addScaledVector(way(t), (need - r) * smooth(0.12, 0.5, b)) : p; }; // on the pleats of the skirt, not in them
      const cloths = [gores(puff, 98, 14, 7, { open: true }), gores((u, v) => flounce(0.03, 0.088, 0.062, 0.016)(u, v * 0.9), 98, 3, 7, { open: true })], small = gores(flounce(0.018, 0.092, 0.098, 0.019), 98, 4, 7, { open: true }); black.push(...cloths); ruffles.push(small);
      const seam = gores((u, v) => { const [a, o] = [[0.8, 0.003], [0.87, 0.009], [0.97, 0.008], [1, 0]][Math.round(v * 3)]; return flounce(0.03, 0.088, 0.062, 0.016)(u, a).addScaledVector(way(turn(u)), o); }, 98, 3, 7, { open: true }); redLine.push(seam);
      const mid = puff(0.5, 0.985), n = way(turn(0.5)).add(V(0, 0.12, 0)).normalize(), knot = mid.clone().addScaledVector(n, 0.022); red.push(...bow(standing(knot, n), 0.115, 0.088, { high: 0.024, sag: 0 }));
      for (const [d, long] of [[-0.082, 0.112], [0.086, 0.12]]) ends.red.push(hang([...cloths, small, seam], standing(knot, n), [[0, -0.01], [d * 0.45, -0.045], [d * 0.85, -0.085], [d, -long]], 0.021, 0.008));
      redLine.push(band(Array.from({ length: 30 }, (_, i) => { const u = lerp(0.03, 0.97, i / 29); return puff(u, 1).addScaledVector(way(turn(u)), 0.004); }), 0.009, { thick: 0.006, mid: [C, 0.4, 0], seg: 60 }));
    }
    // Apron: embroidered, with one clean round edge, a ruffle along it and a red ribbon on the seam.
    const WIDE = 34, LONG = 0.6, E = 0.66, on = (x, v, off = 0) => skirt(deg(x * lerp(WIDE * 0.84, WIDE, smooth(0, 0.5, v))), v, 0.03 + 0.012 * smooth(0, 0.3, v) + off + 0.006 * smooth(0.1, 0.6, v) * Math.cos(x * 11), 0), low = (x) => LONG * Math.max(0, 1 - Math.abs(x) ** (2 / E)) ** (E / 2);
    apron.push(panel((u, v) => { const x = Math.sin((u - 0.5) * Math.PI) * 0.997; return on(x, v * low(x)); }, 48, 16));
    const edge = (q) => { const a = q * Math.PI, c = Math.cos(a), x = -Math.sign(c) * Math.abs(c) ** E, v = LONG * Math.sin(a) ** E; return [x, v]; }, rim = new THREE.CatmullRomCurve3(Array.from({ length: 80 }, (_, i) => on(...edge(lerp(0.004, 0.996, i / 79)))), false, "centripetal");
    const frill = (q, v) => { const p = rim.getPointAt(q), T = rim.getTangentAt(q), t = Math.atan2(p.z, p.x - C), n = normal(t, clamp((TOP - p.y) / (TOP - hem(t)))), S = T.clone().cross(n).normalize(), mid = on(0, LONG * 0.35); if (S.dot(p.clone().sub(mid)) < 0) S.negate(); const w = 0.064 * smooth(-0.02, 0.1, q) * smooth(1.02, 0.9, q), k = Math.cos(q * TAU * 23); return p.addScaledVector(S, w * v).addScaledVector(n, 0.003 + 0.012 * v + 0.0145 * v ** 0.8 * k * Math.min(1, w / 0.05)).addScaledVector(T, 0.008 * v * Math.sin(q * TAU * 23)); };
    ruffles.push(gores((u, v) => frill(u, v), 276, 6, 23, { open: true })); redLine.push(cord(Array.from({ length: 80 }, (_, i) => { const q = i / 79, p = rim.getPointAt(q); return p.addScaledVector(way(Math.atan2(p.z, p.x - C)), 0.006); }), 0.0075, { seg: 150 }));
    // White band round the waist, a big white bow behind, blue ribbons in front and below the hem.
    waist.push(gores((u, v) => { const t = u * TAU, p = torso(lerp(0.676, 0.632, v), t).p, r = Math.max(Math.hypot(p.x - C, p.z) + 0.03, hull(t) + 0.024) + 0.006 * Math.sin(Math.PI * v); return V(C, p.y, 0).addScaledVector(way(t), r); }, 120, 6, 6));
    { const p = V(C, 0.645, 0).addScaledVector(way(Math.PI), hull(Math.PI) + 0.075), n = V(-1, 0.06, 0), place = standing(p, n); ruffles.push(...bow(place, 0.33, 0.24, { high: 0.07, knot: 0.17, sag: -0.03 }));
      for (const m of [1, -1]) { // its two ends: flat cloth, cut like a swallow's tail
        const line = new THREE.CatmullRomCurve3([[0.0, 0.085], [0.1, 0.08], [0.32, 0.05], [0.56, 0.034]].map(([v, o]) => skirt(Math.PI + m * lerp(0.05, 0.92, v), v, o, 0)), false, "centripetal");
        ruffles.push(panel((u, v) => { const x = 2 * u - 1, q = Math.min(1, v * (0.83 + 0.17 * Math.abs(x))), c = line.getPointAt(q), T = line.getTangentAt(q), n0 = way(Math.atan2(c.z, c.x - C)), S = T.clone().cross(n0).normalize(); return c.addScaledVector(S, x * lerp(0.032, 0.066, smooth(0, 0.7, q))).addScaledVector(n0, 0.008 * Math.cos(x * 4.2) * smooth(0, 0.3, q)); }, 12, 16));
      } }
    for (const m of [1, -1]) {
      blue.push(panel((u, v) => { const a = lerp(9.5, 20.5, u) + lerp(0, 2.5, v) * (2 * u - 0.6), e = Math.min(u, 1 - u); return skirt(deg(m * a), lerp(0.42, 0.945, v), 0.0045 + 0.006 * smooth(0, 0.15, e)); }, 14, 14));
      // Two ribbon ends come out from under the hem, in the middle of a pleat, lie on the ruffle and hang down from its edge: a red one, and the blue one on top of it.
      const t = deg(m * 40.9), n = way(t).add(V(0, 0.62, 0)).normalize(), place = standing(skirt(t, 1, 0, 0), n), sideways = (list) => list.map(([x, y]) => [-m * x, y]);
      const short = hang(frills, place, sideways([[-0.024, 0.022], [-0.014, -0.035], [0.004, -0.095], [0.012, -0.155]]), 0.036, 0.009); ends.red.push(short);
      ends.blue.push(hang([...frills, short], place, sideways([[0.01, 0.022], [0.028, -0.035], [0.078, -0.1], [0.108, -0.185]]), 0.046, 0.009));
    }
    // It swings: eight chains around it, pushed out by knees and shoes (snow360SkirtRoom.js). The band round the waist stays on the hips.
    this.swing = { name: "Swing", parts: /_(Brocade|Ruffles|Apron|Red|Blue)$/, bone: "Bone_001", skirt: { top: 0.545, count: 8, settings: SKIRT } };
    const silk = await brocade(), cotton = await crepe(), lace = await eyelet(), scarlet = await ribbon(RED), sky = await ribbon(BLUE), trim = await ribbon(ink("#ddd6da"), { size: 192 });
    return {
      CrimsonRibbonSkirt_Brocade: { ...SILK, art: silk, shapes: light(clad(silk, black), 0.62, 0.006) }, CrimsonRibbonSkirt_Ruffles: { ...COTTON, art: cotton, shapes: light(clad(cotton, ruffles), 0.6, 0.006) }, CrimsonRibbonSkirt_Apron: { ...COTTON, art: lace, shapes: clad(lace, apron) }, CrimsonRibbonSkirt_Waist: { ...COTTON, art: trim, shapes: light(clad(trim, waist)) },
      CrimsonRibbonSkirt_Red: { ...RIBBON, art: scarlet, shapes: [...light([...clad(scarlet, red, { turn: true }), ...clad(scarlet, redLine)], 0.6, 0.006), ...light(clad(scarlet, ends.red, { turn: true }), 0.8, 0.001)] }, CrimsonRibbonSkirt_Blue: { ...RIBBON, sheenColor: "#cfd8ff", art: sky, shapes: [...light(clad(sky, blue), 0.6, 0.006), ...light(clad(sky, ends.blue), 0.8, 0.001)] },
    };
  } },

  "crimson-ribbon-sleeves": { slot: "gloves", node: "CrimsonRibbonSleeves", async make() {
    const black = [], white = [], red = [], stripes = [], redLine = [], PLEATS = 14;
    for (const m of [1, -1]) {
      const { a, d } = ARMS[m], f = V(1, 0, 0).addScaledVector(d, -d.x).normalize(), o = f.clone().cross(d).normalize(); if (o.z * m < 0) o.negate();
      const out = (t) => f.clone().multiplyScalar(Math.cos(t)).addScaledVector(o, Math.sin(t)), ts = Array.from({ length: 16 }, (_, i) => -0.05 + i * 0.025), table = ts.map((t) => { const { c, line } = ARMS[m].ring(t, 0, 48), at = line.map((p) => { const q = p.clone().sub(c); return [Math.atan2(q.dot(o), q.dot(f)), q.length()]; }).sort((x, y) => x[0] - y[0]); return ring((q) => { const w = Math.atan2(Math.sin(q), Math.cos(q)); let i = at.findIndex(([x]) => x >= w); if (i < 0) i = 0; const [x1, r1] = at[i], [x0, r0] = at[(i + 47) % 48], k = clamp((w - x0) / ((x1 - x0) || 1)); return Math.min(0.185, lerp(r0, r1, k)); }, { n: 48, soft: 3 }); });
      const arm = (t, q) => { const x = clamp((t + 0.05) / 0.025, 0, 14.999), i = Math.floor(x); return lerp(table[i](q), table[i + 1](q), x - i); }, at = (t, q, off) => { const D = out(q); return a.clone().addScaledVector(d, t).addScaledVector(D, arm(t, q) + off); };
      const free = (q) => { const D = out(q); return 1 - 0.68 * smooth(0.1, -0.75, D.z * m); }; // less where the arm lies against the body
      const FROM = 0.042, TO = 0.285, puff = (t, q, off = 0) => { const k = clamp((t - FROM) / (TO - FROM)), b = Math.sin(Math.PI * k) ** 0.72, w = folds(q, PLEATS); return at(t, q, 0.014 + free(q) * (0.092 * b + (0.005 + 0.011 * b) * w) + off); }, mid = (p) => a.clone().addScaledVector(d, p.clone().sub(a).dot(d));
      black.push(gores((u, v) => puff(lerp(FROM, TO, v), u * TAU), PLEATS * 10, 16, PLEATS, { facing: mid }));
      // White stripes on the folds, as on the model.
      for (let i = 0; i < PLEATS; i += 2) { const q = ((i + 0.5) / PLEATS) * TAU; if (free(q) < 0.75) continue; stripes.push(band(Array.from({ length: 14 }, (_, k) => puff(lerp(FROM + 0.004, TO - 0.004, k / 13), q, 0.002)), (x) => 0.0075 * (0.6 + 0.7 * Math.sin(Math.PI * x)), { thick: 0.0045, mid: a.clone().addScaledVector(d, 0.16).toArray(), seg: 26, round: 8 })); }
      // Ruffles at the shoulder and round the paw, each held by a red ribbon.
      const cap = (u, v) => { const q = u * TAU, w = folds(q, 20), g = 0.35 + 0.65 * free(q); return at(lerp(0.04, -0.028, v), q, 0.014 + g * (0.066 * v ** 0.85 + 0.015 * v ** 0.7 * w)); }, cuff = (u, v) => { const q = u * TAU, w = folds(q, 18), g = 0.45 + 0.55 * free(q); return at(lerp(TO - 0.004, TO + 0.052, v), q, 0.014 + g * (0.044 * v ** 0.8 + 0.012 * v ** 0.7 * w)); };
      white.push(gores(cap, 200, 6, 20, { facing: mid }), gores(cuff, 180, 5, 18, { facing: mid }));
      for (const [t, off] of [[0.04, 0.019], [TO - 0.002, 0.018]]) redLine.push(band(Array.from({ length: 48 }, (_, i) => at(t, (i / 48) * TAU, off)), 0.0115, { thick: 0.007, closed: true, mid: a.clone().addScaledVector(d, t).toArray(), seg: 80 }));
      // The bow with a fan of ribbons, on the outer front.
      const q0 = 0.95, p0 = at(0.045, q0, 0.046), n0 = out(q0); red.push(...bow(standing(p0, n0, { up: d.clone().negate().toArray() }), 0.105, 0.078, { high: 0.024, sag: 0 }));
      for (const [b, long, w] of [[-0.62, 0.115, 0.025], [-0.2, 0.15, 0.025], [0.24, 0.145, 0.025], [0.66, 0.11, 0.025]]) red.push(tail([at(0.045, q0, 0.04), ...[0.35, 0.7, 1].map((k) => { const t = 0.045 + long * k, q = q0 + b * k ** 0.8; return puff(t, q).addScaledVector(out(q), 0.016 + 0.012 * k); })], w, { mid: a.clone().addScaledVector(d, 0.1).toArray() }));
    }
    const silk = await brocade({ wide: 0.36, size: 512 }), cotton = await crepe(), scarlet = await ribbon(RED), trim = await ribbon(ink("#ddd6da"), { size: 192 });
    return { CrimsonRibbonSleeves_Brocade: { ...SILK, art: silk, shapes: light(clad(silk, black), 0.6, 0.006) }, CrimsonRibbonSleeves_Ruffles: { ...COTTON, art: cotton, shapes: light(clad(cotton, white), 0.6, 0.006) }, CrimsonRibbonSleeves_Stripes: { ...COTTON, art: trim, shapes: light(clad(trim, stripes, { turn: true })) }, CrimsonRibbonSleeves_Red: { ...RIBBON, art: scarlet, shapes: light(clad(scarlet, [...red, ...redLine], { turn: true })) } };
  } },

  "crimson-ribbon-shoes": { slot: "shoes", node: "CrimsonRibbonShoes", async make() {
    const patent = [], sole = [], white = [], ruffles = [], red = [], black = [], piping = [], deg = (d) => d / DEG, GROUND = -0.14, HIGH = 0.19, feet = {};
    for (const s of [1, -1]) { // outline of the sole and of the ankle, seen from above; s: which foot
      const place = new THREE.Matrix4().makeTranslation(0.265, 0, s * 0.272).multiply(new THREE.Matrix4().makeRotationY(s * -0.07)), mid = (p) => V(0.03, p.y, 0), inner = (t) => Math.max(0, -Math.sin(t) * s);
      const out = (t) => { const c = Math.cos(t), n = Math.sin(t); return [0.075 + Math.sign(c) * Math.abs(c) ** 0.8 * 0.33, Math.sign(n) * Math.abs(n) ** 0.88 * 0.222 * (1 + 0.05 * c)]; }, ankle = (t) => [-0.003 + Math.cos(t) * 0.258, Math.sin(t) * 0.232];
      const at = (t, v, off = 0) => { const a = out(t), b = ankle(t), w = clamp(v) ** 2, more = Math.sin(Math.PI * Math.min(1, v * 1.1)) * 0.024 + off, x = a[0] + (b[0] - a[0]) * w, z = a[1] + (b[1] - a[1]) * w, d = Math.hypot(x - 0.03, z); return V(x + ((x - 0.03) / d) * more, 0.045 + HIGH * v ** 0.86, z + (z / d) * more); };
      feet[s] = { at, back: place.clone().invert() };
      const put = (to, ...q) => { for (const x of q) to.push(moved(x, place)); }, side = (t) => Math.abs(Math.atan2(Math.sin(t), Math.cos(t)));
      // Platform: a thin plate, a thick front with a white band round it, and a block heel with a gap between them.
      const block = (line, y0, y1, soft = 0.012, n = 72) => { const c = [0, 1].map((k) => { let q = 0; for (let i = 0; i < 40; i++) q += line((i / 40) * TAU)[k] / 40; return q; }), form = [[0, y0], [0.6, y0], [0.94, y0 + soft * 0.1], [0.985, y0 + soft * 0.4], [1, y0 + soft], [1, (y0 + y1) / 2], [1, y1 - soft], [0.985, y1 - soft * 0.4], [0.94, y1 - soft * 0.1], [0.6, y1], [0, y1]]; return panel((u, v) => { const x = v * (form.length - 1), i = Math.min(form.length - 2, Math.floor(x)), k = lerp(form[i][0], form[i + 1][0], x - i), y = lerp(form[i][1], form[i + 1][1], x - i), q = line(u * TAU); return V(c[0] + (q[0] - c[0]) * k, y, c[1] + (q[1] - c[1]) * k); }, n, form.length - 1, { facing: () => V(c[0], (y0 + y1) / 2, c[1]) }); };
      const half = (x) => { let w = 0.02; for (let i = 0; i < 90; i++) { const a = out((i / 90) * Math.PI), b = out(((i + 1) / 90) * Math.PI); if ((a[0] - x) * (b[0] - x) <= 0 && a[0] !== b[0]) w = Math.max(w, Math.abs(lerp(a[1], b[1], (x - a[0]) / (b[0] - a[0])))); } return w; };
      /** The sole between two places, with round corners where it is cut. */
      const part = (from, to) => { const c = [-0.26, 0.41], R = 0.03, up = Array.from({ length: 49 }, (_, i) => { const x = lerp(Math.max(from, c[0] + 0.006), Math.min(to, c[1] - 0.006), 0.5 - 0.5 * Math.cos((i / 48) * Math.PI)), e = Math.min(from > c[0] ? x - from : 9, to < c[1] ? to - x : 9); return [x, half(x) - (e < R ? R - Math.sqrt(R * R - (R - e) ** 2) : 0)]; }), l = [...up.map(([x, z]) => V(x, 0, z)), ...up.slice().reverse().map(([x, z]) => V(x, 0, -z))], line = new THREE.CatmullRomCurve3(l, true, "centripetal"); return (t) => { const p = line.getPointAt((((t / TAU) % 1) + 1) % 1); return [p.x * 1.03, p.z * 1.035]; }; };
      put(sole, block((t) => { const q = out(t); return [q[0] * 1.03, q[1] * 1.035]; }, 0.012, 0.056, 0.012), block(part(-0.03, 9), GROUND, 0.03, 0.014), block(part(-9, -0.1), GROUND, 0.03, 0.012));
      const ringed = (t, y, k = 1.045) => { const q = out(t); return V(q[0] * k, y, q[1] * k); };
      put(white, panel((u, v) => { const t = lerp(-1.75, 1.75, u), e = Math.min(1, Math.min(v, 1 - v) * 6), g = Math.min(1, Math.min(u, 1 - u) * 14); return ringed(t, lerp(0.05, -0.088, v), 1.012 + 0.036 * Math.sqrt(Math.min(e, g))); }, 64, 12, { facing: mid }));
      // Upper: a glossy toe cap, a white front, patent sides and heel.
      const top = (t) => 0.5 * Math.max(0, Math.cos(side(t) * 0.98)) ** 0.62, FRONT = 0.62, cap = (t, v) => at(t, v * top(t), 0.006 + 0.03 * Math.sin(Math.PI * clamp(v * 0.62)) * smooth(1.6, 0.9, side(t)));
      put(patent, panel((u, v) => cap(lerp(-1.5, 1.5, u), 1 - v), 56, 14, { facing: mid }));
      put(white, panel((u, v) => at(lerp(-FRONT, FRONT, u) * lerp(1.12, 0.94, v), lerp(0.4, 1, v), 0.003), 20, 14, { facing: mid }));
      put(patent, panel((u, v) => { const t = lerp(FRONT, TAU - FRONT, u); return at(t, lerp(1, 0, v)); }, 84, 14, { facing: mid }));
      for (const m of [1, -1]) put(piping, cord(Array.from({ length: 12 }, (_, i) => { const v = lerp(0.36, 1, i / 11); return at(m * FRONT * lerp(1.12, 0.94, (v - 0.4) / 0.6), v, 0.005); }), 0.0075, { mid: [0.03, 0.1, 0] }));
      put(piping, cord(Array.from({ length: 25 }, (_, i) => { const q = i / 24, t = Math.PI + lerp(-0.86, 0.86, q); return at(t, 0.74 * Math.sin(Math.PI * q) ** 0.6 + 0.02, 0.006); }), 0.008, { mid: [0.03, 0.05, 0] }));
      put(patent, panel((u, v) => { const t = Math.PI + lerp(-0.86, 0.86, u); return at(t, lerp(0.74 * Math.sin(Math.PI * u) ** 0.6 + 0.02, 0, v), 0.004 + 0.012 * Math.sin(Math.PI * u) * Math.sin(Math.PI * clamp(0.2 + 0.8 * v))); }, 26, 8, { facing: mid }));
      // Red strap along the toe cap, with a white line in front of it; black band round the ankle.
      put(red, band(Array.from({ length: 33 }, (_, i) => { const t = lerp(-1.72, 1.72, i / 32), e = smooth(1.35, 1.66, Math.abs(t)); return at(t, Math.max(0, (top(t) + 0.02) * (1 - e)), lerp(0.013, -0.012, e)); }), 0.019, { thick: 0.007, mid: [0.03, 0.05, 0], seg: 60 })); put(piping, cord(Array.from({ length: 33 }, (_, i) => { const t = lerp(-1.3, 1.3, i / 32), e = smooth(1.05, 1.28, Math.abs(t)); return at(t, top(t) * 0.86, lerp(0.021, -0.006, e)); }), 0.0055, { mid: [0.03, 0.05, 0] }));
      put(black, band(Array.from({ length: 48 }, (_, i) => at((i / 48) * TAU, 0.93, 0.008)), 0.015, { thick: 0.008, closed: true, mid: [0.03, 0.2, 0], seg: 84 }));
      // The white ruffle on top, smaller where the feet meet.
      const flare = (t, v) => { const p = at(t, 1, 0.002), d = V(p.x - 0.03, 0, p.z).normalize(), k = lerp(1, 0.32, smooth(0.25, 0.75, inner(t))), b = v ** 0.8; return p.addScaledVector(d, k * (0.07 * v + 0.013 * b * Math.sin(t * 19 + 0.8 * Math.sin(2 * t)))).add(V(0, 0.026 * v - 0.034 * v * v + 0.008 * k * b * Math.cos(t * 19), 0)); };
      const low = (t, v) => { const p = at(t, 0.97, 0.004), d = V(p.x - 0.03, 0, p.z).normalize(), k = lerp(1, 0.3, smooth(0.2, 0.7, inner(t))), w = folds(t, 26); return p.addScaledVector(d, k * (0.052 * v ** 0.8 + 0.014 * v ** 0.7 * w)).add(V(0, -0.052 * v + 0.004 * v * w, 0)); };
      put(ruffles, gores((u, v) => flare(u * TAU + Math.PI, v), 168, 6, 14, { facing: mid }), gores((u, v) => low(u * TAU + Math.PI, v), 208, 5, 26, { facing: mid }));
      // A small bow with two tails in front, and a big one with three tails on the outer side.
      const knot = (t, v, off) => { const p = at(t, v, off), n = V(p.x - 0.03, 0.05, p.z).normalize(); return standing(p, n); }, hang = (t, list, wide) => tail(list.map(([d, v, o]) => at(t + d, v, o)), wide, { mid: [0.03, 0.1, 0] });
      { const k = knot(0, 0.68, 0.058); put(red, ...bow(k, 0.125, 0.088, { high: 0.026, sag: 0 })); for (const m of [1, -1]) put(red, hang(0, [[m * 0.02, 0.66, 0.05], [m * 0.12, 0.54, 0.05], [m * 0.24, 0.4, 0.048], [m * 0.35, 0.26, 0.05]], 0.026)); put(piping, moved(puffs([[[0, 0, 0.034], 0.0145]], { detail: 2 }), k)); }
      { const t = s * 1.62, k = knot(t, 0.74, 0.066); put(red, ...bow(k, 0.12, 0.085, { high: 0.024, sag: 0 })); for (const [d, end, w] of [[-0.3, 0.16, 0.024], [0, 0.06, 0.024], [0.3, 0.18, 0.024]]) put(red, hang(t, [[0, 0.72, 0.058], [d * 0.45, lerp(0.72, end, 0.4), 0.052], [d * 0.8, lerp(0.72, end, 0.75), 0.046], [d, end, 0.046]], w)); }
    }
    // Under shorts the ruffles and bows lie closer and lower, but never inside the shoe.
    this.morphs = { UnderShorts_Fit: (p) => { const f = feet[Math.sign(p.z) || 1], q = p.clone().applyMatrix4(f.back), t = Math.atan2(q.z / 0.232, (q.x + 0.003) / 0.258), d = V(q.x - 0.03, 0, q.z), r = d.length(), k = smooth(0.17, 0.235, p.y) * clamp((r - 0.24) / 0.06), down = 0.022 * k, a = f.at(t, clamp((q.y - down - 0.045) / 0.19) ** (1 / 0.86)), room = r - Math.hypot(a.x - 0.03, a.z) - 0.026; return d.normalize().multiplyScalar(-Math.min(0.05 * k, Math.max(0, room))).add(V(0, -down * clamp(room / 0.012), 0)); } };
    const gloss = await leather(BLACK), bright = await leather(ink("#e2dcdf")), cotton = await crepe(), scarlet = await ribbon(RED), trim = await ribbon(ink("#ddd6da"), { size: 192 });
    return { CrimsonRibbonShoes_Patent: { ...PATENT, art: gloss, shapes: light(clad(gloss, [...patent, ...black])) }, CrimsonRibbonShoes_Sole: { rough: 0.45, coat: 0.3, art: gloss, shapes: light(clad(gloss, sole), 0.3) }, CrimsonRibbonShoes_White: { rough: 0.3, coat: 0.6, art: bright, shapes: light(clad(bright, white)) }, CrimsonRibbonShoes_Ruffles: { ...COTTON, art: cotton, shapes: light(clad(cotton, ruffles), 0.6) }, CrimsonRibbonShoes_Piping: { ...COTTON, art: trim, shapes: light(clad(trim, piping, { turn: true })) }, CrimsonRibbonShoes_Red: { ...RIBBON, art: scarlet, shapes: light(clad(scarlet, red, { turn: true })) } };
  } },

  "crimson-ribbon-hair": { slot: "hat", node: "CrimsonRibbonHair", async make() {
    const black = await strands(BLACK), white = await strands(ink("#f1ecf3")), red = await ribbon(RED), gloss = await leather(BLUE, { size: 128 }), mids = V(HEAD.x, HEAD.y, 0);
    const SHINE = { rough: 0.42, sheen: 0.4, sheenColor: GLOW, coat: 0.12 }, PALE = { ...SHINE, sheenColor: "#ffffff" };
    /** A smooth line through [side, high] places on the head. */
    const along = (list) => { const c = new THREE.CatmullRomCurve3(list.map(([a, b]) => V(a, b, 0)), false, "centripetal"); return (t) => { const p = c.getPoint(clamp(t)); return [p.x, p.y]; }; };
    /** A wide lock that lies on the head between two edges, from the parting to its tip: round on top, closed below. full: how many degrees a wide tip is rounded. */
    const leaf = (left, right, { lift = 0.03, thick = 0.03, rise = 0, long = 26, around = 14, furrows = 2, start = 0.55, full = 0 } = {}) => {
      const L = along(left), R = along(right), top = Math.round(around * 0.7), n = around;
      return panel((u, v) => {
        const i = u * n, up = i <= top, x = up ? (2 * i) / top - 1 : 1 - (2 * (i - top)) / (n - top), w = v ** 1.04, [a0, b0] = L(w), [a1, b1] = R(w), k = (x + 1) / 2, end = Math.sqrt(Math.max(0, 1 - clamp((v - 0.9) / 0.1) ** 2)), form = lerp(start, 1, smooth(0, 0.3, v)) * end;
        const dome = Math.max(0, 1 - Math.abs(x) ** 2.6) ** 0.5, groove = 1 - 0.09 * (0.5 + 0.5 * Math.cos((x + 1) * Math.PI * (furrows + 1))) * smooth(0.02, 0.2, v) * smooth(1, 0.75, Math.abs(x));
        return headAt(lerp(a0, a1, k), lerp(b0, b1, k) - full * (1 - x * x) * smooth(0.72, 1, v), lift + rise * smooth(0.55, 1, v) + (up ? thick * dome * groove : -0.25 * thick * dome) * form);
      }, n, long, { middle: 0.35, facing: () => mids });
    };
    // Bangs after the model, one lock after the other. The parting sits a little to one side; positive is the viewer's left.
    const locks = [
      leaf([[28, 63], [31, 51], [30, 38], [26, 25], [17, 15], [7, 5]], [[18, 64], [7, 53], [-4, 39], [-11, 26], [-13, 16], [-7, 6]], { lift: 0.034, thick: 0.04, around: 22, long: 34, furrows: 3, full: 5 }), // the wide one between the eyes
      leaf([[12, 60], [2, 47], [-7, 34], [-12, 23], [-14, 13], [-12, 4]], [[8, 60], [-5, 47], [-14, 33], [-19, 22], [-19, 12], [-13.5, 3]], { lift: 0.026, thick: 0.026 }), // a slim one beside it
      leaf([[22, 63], [8, 54], [-6, 41], [-18, 29], [-28, 21], [-37, 15]], [[16, 67], [-4, 61], [-22, 50], [-35, 37], [-42, 24], [-39, 14]], { lift: 0.03, thick: 0.036, around: 16, long: 28, furrows: 3 }), // to the clip
      leaf([[26, 60], [35, 43], [43, 26], [50, 10], [53, -6], [51, -24]], [[30, 63], [50, 48], [61, 29], [65, 9], [64, -8], [52, -26]], { lift: 0.024, thick: 0.026 }), // inside of the left side
      leaf([[28, 64], [44, 48], [55, 28], [60, 8], [60, -10], [45, -32]], [[31, 68], [53, 57], [67, 34], [72, 10], [71, -13], [46, -34]], { lift: 0.036, thick: 0.036, rise: 0.012, furrows: 2 }),
      leaf([[30, 66], [52, 55], [66, 32], [70, 8], [69, -14], [49, -42]], [[33, 71], [62, 61], [78, 36], [83, 10], [80, -18], [50, -44]], { lift: 0.04, thick: 0.038, rise: 0.02, furrows: 2 }),
      leaf([[32, 69], [62, 58], [77, 34], [81, 8], [80, -16], [61, -47]], [[36, 74], [74, 65], [90, 38], [94, 10], [91, -20], [62, -49]], { lift: 0.036, thick: 0.036, rise: 0.028, furrows: 2 }),
      leaf([[-42, 30], [-49, 18], [-54, 4], [-56, -10], [-53, -22], [-42, -35]], [[-54, 32], [-62, 18], [-66, 3], [-67, -13], [-62, -27], [-43, -37]], { lift: 0.026, thick: 0.03, rise: 0.012 }), // under the clip
      leaf([[16, 66], [-8, 60], [-25, 46], [-41, 30], [-56, 10], [-62, -10], [-60, -30], [-48, -49]], [[18, 72], [-18, 74], [-50, 61], [-69, 40], [-79, 14], [-83, -10], [-76, -33], [-49, -51]], { lift: 0.042, thick: 0.044, rise: 0.022, around: 18, long: 34, furrows: 3 }), // the long one on the right
      leaf([[-40, 66], [-64, 48], [-76, 24], [-80, 2], [-79, -20], [-66, -46]], [[-52, 70], [-78, 52], [-90, 26], [-93, 0], [-90, -24], [-67, -48]], { lift: 0.036, thick: 0.036, rise: 0.028 }),
      // Behind them, down the sides.
      ...[1, -1].flatMap((m) => [[[[84, 40], [90, 20], [92, 0], [90, -20], [80, -46]], [[98, 40], [104, 20], [106, 0], [103, -22], [81, -48]], 0.032, 0.034], [[[98, 34], [103, 16], [105, -4], [103, -24], [96, -43]], [[112, 34], [118, 14], [119, -6], [116, -26], [97, -45]], 0.03, 0.032]].map(([a, b, lift, thick]) => leaf(a.map(([x, y]) => [m * x, y]), b.map(([x, y]) => [m * x, y]), { lift, thick, rise: 0.025 }))),
    ];
    const pale = [
      leaf([[4, 62], [-14, 55], [-28, 45], [-38, 34], [-44, 22]], [[3, 63], [-19, 59], [-35, 48.5], [-45, 36], [-47, 21]], { lift: 0.074, thick: 0.02, around: 10, furrows: 1, start: 0.2 }), // the white streak to the clip
      leaf([[68, 37], [72, 14], [73, -6], [69, -24], [55, -44]], [[69.5, 38], [79, 14], [80.5, -7], [76, -26], [56, -46]], { lift: 0.074, thick: 0.026, rise: 0.034, around: 10, furrows: 1, start: 0.1 }),
      leaf([[-62, 40], [-71, 14], [-73, -8], [-68, -28], [-55, -47]], [[-63.5, 41], [-78, 14], [-80, -9], [-75, -30], [-56, -49]], { lift: 0.082, thick: 0.026, rise: 0.036, around: 10, furrows: 1, start: 0.1 }),
    ];
    // Under the locks: plain hair, so that no fur shows between them. It leaves the face free and stands higher than the longest fur.
    const low = (t) => { const d = Math.abs(Math.atan2(Math.sin(t), Math.cos(t))) * DEG; return lerp(t > 0 ? 40 : 36, -34, smooth(48, 68, d)) - 4 * smooth(105, 135, d); }, under = panel((u, v) => { const t = u * TAU - Math.PI, h = lerp(89.5, low(t), v); return headAt(t * DEG, h, 0.02 - 0.012 * smooth(0.96, 1, v)); }, 120, 22, { facing: () => mids });
    // The back: combed from the parting to the two bows, each side by itself.
    const dirAt = (a, b) => headAt(a, b).sub(mids).normalize(), tieAt = (m) => dirAt(m * 104, 27), slerp = (a, b, t) => { const w = Math.acos(clamp(a.dot(b), -1, 1)), s = Math.sin(w) || 1e-6; return a.clone().multiplyScalar(Math.sin((1 - t) * w) / s).addScaledVector(b, Math.sin(t * w) / s); };
    const combed = (m, u, v) => { const b = lerp(58, 212, u) / DEG, from = V(Math.cos(b), Math.sin(b), 0.36 * (1 - smooth(0, 0.35, u)) * 0.9 - m * 0.012).normalize(), d = slerp(from, tieAt(m), Math.min(0.985, v)), { side, high } = onHead(mids.clone().add(d)); const swell = 0.034 + 0.02 * Math.sin(Math.PI * clamp(v * 1.04)) - 0.02 * (1 - smooth(0, 0.07, v)), g = 0.0055 * Math.cos(u * TAU * 11 + 1.5 * Math.sin(5 * u)) * smooth(0.02, 0.25, v); return headAt(side, high, swell + g - 0.022 * smooth(0.965, 1, u) - 0.02 * smooth(0.03, 0, u)); };
    const backs = [1, -1].map((m) => panel((u, v) => combed(m, u, v), 96, 18, { facing: () => mids }));
    /** One round lock along points: thick in the middle, with a pointed end. */
    const lock = (points, wide, thick, { mid = mids.toArray(), seg = 30, start = 0.45, full = 0.32 } = {}) => { const form = (t) => lerp(start, 1, smooth(0, full, t)) * Math.max(0.02, 1 - Math.max(0, (t - full) / (1 - full)) ** 2.1) ** 0.85; return tube(points, { a: (t) => thick * form(t), b: (t) => wide * form(t), mid, seg, round: 14, flat: 2.15, ridge: (t, w) => 0.05 * Math.cos(w * TAU * 5) * smooth(1, 0.8, t) }); };
    // The twin tails: every lock springs from the bow, rises, and falls outside. ways: 0 front, 90 out, 180 back.
    const tails = { L: [], R: [] }, tailLocks = [], tailPale = [], TIE = [0.12, 1.575, 0.575], CLIP = { at: [-35, 35], long: 0.222, wide: 0.0495, thick: 0.02 };
    const spring = (m, turn, far, up, end, wide, thick, { curl = 0, seg = 32, ...more } = {}) => {
      const a = turn / DEG, H = V(Math.cos(a), 0, m * Math.sin(a)), S = V(-Math.sin(a), 0, m * Math.cos(a)), T = V(TIE[0], TIE[1], m * TIE[2]), F = [[0, 0], [0.24, 0.72], [0.62, 1], [0.93, 0.62], [1.04, 0], [1.0, -0.4], [0.93, -0.75], [0.97, -1]];
      return lock(F.map(([x, y], i) => T.clone().addScaledVector(H, far * x).add(V(0, y > 0 ? up * y : (end - TIE[1]) * -y, 0)).addScaledVector(S, curl * Math.sin((i / 7) * Math.PI * 1.6) * (i / 7) * 1.7).addScaledVector(H, i === 7 ? Math.abs(curl) * 0.7 : 0)), wide, thick, { mid: [0.1, 1.25, m * 0.72], seg, start: 0.4, full: 0.3, ...more });
    };
    for (const m of [1, -1]) {
      for (const q of [[90, 0.42, 0.15, 0.8, 0.1, 0.055, 0.05], [62, 0.4, 0.13, 0.9, 0.09, 0.05, -0.05], [118, 0.42, 0.14, 0.74, 0.1, 0.055, -0.04], [146, 0.4, 0.12, 0.84, 0.095, 0.05, 0.05], [76, 0.29, 0.1, 0.88, 0.085, 0.05, 0.04], [104, 0.3, 0.09, 0.72, 0.085, 0.05, 0.03], [134, 0.29, 0.08, 0.78, 0.085, 0.05, -0.04], [168, 0.33, 0.07, 0.98, 0.075, 0.042, 0.04]]) tailLocks.push(spring(m, q[0] + (m < 0 ? 4 : 0), q[1], q[2], q[3] + (m < 0 ? 0.03 : 0), q[4], q[5], { curl: q[6] * m }));
      for (const q of [[78, 0.45, 0.155, 1.02, 0.02, 0.014, 0.09], [128, 0.46, 0.16, 0.95, 0.02, 0.014, -0.1]]) tailLocks.push(spring(m, q[0], q[1], q[2] + 0.02, q[3], q[4], q[5], { curl: q[6] * m, seg: 40 })); // two thin ones that fly
      for (const q of [[76, 0.452, 0.178, 0.86, 0.05, 0.036, -0.03], [104, 0.476, 0.192, 0.84, 0.042, 0.034, 0.03], [132, 0.458, 0.182, 0.8, 0.054, 0.036, -0.03]]) tailPale.push(spring(m, q[0], q[1], q[2], q[3], q[4], q[5], { curl: q[6] * m, start: 0.42 }));
      tailLocks.push(tube([[TIE[0] - 0.05, TIE[1] - 0.03, m * (TIE[2] - 0.05)], [TIE[0], TIE[1] + 0.01, m * (TIE[2] + 0.02)], [TIE[0] + 0.02, TIE[1] + 0.05, m * (TIE[2] + 0.09)]], { a: 0.075, b: 0.085, mid: mids.toArray(), seg: 10, round: 14 })); // where they are tied
    }
    for (const q of [...tailLocks, ...tailPale]) tails[q.g.attributes.position.getZ(0) > 0 ? "L" : "R"].push(q);
    // The big crossed clip on the fringe: two soft bars that follow the hair under them, the second one over the first.
    const flat = new THREE.Matrix4(), dir = headAt(...CLIP.at).sub(mids).normalize().lerp(V(0.9, 0.1, -0.4).normalize(), 0.5).normalize(), spot = standing(headAt(...CLIP.at, 0.05), dir, { turn: 0.12 }), onHair = over([...locks, ...pale], spot), M = 16;
    const clip = [0.78, -0.78].map((turn, i) => {
      const at = (k, w = 0) => { const s = (2 * k) / M - 1; return [s * CLIP.long * Math.cos(turn) - w * Math.sin(turn), s * CLIP.long * Math.sin(turn) + w * Math.cos(turn), s]; };
      const line = bent(Array.from({ length: M + 1 }, (_, k) => Math.max(...[-1, -0.5, 0, 0.5, 1].map((w) => onHair(...at(k, w * CLIP.wide * 0.8))))), CLIP.long, 0.8);
      return moved(tube(line.map((z, k) => { const [x, y, s] = at(k); return [x, y, z + CLIP.thick * 0.7 + i * CLIP.thick * 1.7 * Math.exp(-((s / 0.3) ** 2))]; }), { a: CLIP.thick, b: CLIP.wide, mid: [0, 0, -1.2], seg: 40, round: 16, flat: 2.6 }), spot);
    });
    // Red bows where the tails are tied. They lie on the hair of the head and of the tail; their ribbons hang by themselves.
    const SOFT = { inward: 0, damping: 5, boost: 0.8, gravity: 4 }; // calm while the friend stands, livelier when it dances or rides
    const bows = [], ribbons = {}, chains = [], tips = (a, b) => a.map((p, i) => p.clone().lerp(b[i], 0.5));
    /** Ribbons that hang from a bow over the hair: [how far to the side, how far down] at the end, half as wide as `wide`. */
    const hang = (name, frame, under, from, list, wide, settings) => {
      const high = over(under, frame), N = 15, lines = list.map(([x, down], k) => {
        const at = (t) => [x * (t ** 0.8 + 0.12 * Math.sin(t * 5 + k)), -down * t], line = overAll(Array.from({ length: N + 1 }, (_, i) => { const t = i / N, [a, b] = at(t), z = Math.max(...[-1, -0.5, 0, 0.5, 1].map((w) => high(a + w * wide, b))); return Math.max(z + 0.014 + 0.01 * t, i ? from - 0.09 * t : from + 0.004 * k); }));
        return line.map((z, i) => V(...at(i / N), z).applyMatrix4(frame));
      });
      ribbons[name] = lines.map((l) => tail(l, wide, { mid: mids.toArray(), seg: 30 })); chains.push({ name: `Ribbon${name}`, line: tips(...lines).filter((_, i) => i % 3 === 0), settings });
    };
    for (const m of [1, -1]) {
      const side = m > 0 ? "L" : "R", own = tails[side], front = V(0.88, 0.16, m * 0.42).normalize(), at = V(0.34, 1.62, m * 0.735), place = standing(at, front, { turn: m * -0.36 }), hairs = [...locks, ...pale, ...own];
      const { shapes, lift } = lie(bow(flat, 0.3, 0.275, { high: 0.062, knot: 0.17, sag: -0.05, pleats: 0.2 }), place, hairs); bows.push(...shapes);
      hang(`Front${side}`, standing(at, front), hairs, lift(0) + 0.004, [[0.13 * m, 0.45], [-0.03 * m, 0.37]], 0.048, { ...SOFT, maxAngle: 0.4, stiffness: 40, breeze: 1 });
      const spot2 = headAt(m * 138, 39, 0.05), back = spot2.clone().sub(mids).normalize(), behind = [...backs, ...locks, ...own], lay = lie(bow(flat, 0.2475, 0.225, { high: 0.05, knot: 0.17, sag: -0.06, pleats: 0.2 }), standing(spot2, back, { turn: m * 0.38 }), behind); bows.push(...lay.shapes);
      hang(`Back${side}`, standing(spot2, headAt(m * 134, 20).sub(mids).normalize()), behind, lay.lift(0) + 0.004, m > 0 ? [[-0.15, 0.6], [0.0, 0.5]] : [[0.15, 0.47], [0.01, 0.55]], 0.046, { ...SOFT, maxAngle: 0.3, stiffness: 40, breeze: 1 });
    }
    { const at = V(0.36, 1.0, -0.95), n = V(0.8, 0.05, -0.6).normalize(), place = standing(at, n, { turn: 0.1 }), { shapes, lift } = lie(bow(flat, 0.1575, 0.135, { high: 0.036, knot: 0.17, sag: -0.04 }), place, tails.R, 0.004); ribbons.End = shapes; // the small one at the end of one tail
      for (const x of [0.052, -0.06]) ribbons.End.push(tail([[0, 0, 0.004], [x, -0.105, 0.016], [x * 1.9, -0.225, 0.01], [x * 2.3, -0.3, 0.014]].map(([a, b, c]) => V(a, b, c + lift(0)).applyMatrix4(standing(at, n))), 0.033, { mid: [0.1, 1, -0.85], seg: 22 })); }
    // The curl that stands up on top, between the antennas.
    const curl = tube([[0.32, 1.83, 0.075], [0.325, 1.92, 0.085], [0.335, 2.01, 0.065], [0.35, 2.065, 0.01], [0.37, 2.065, -0.06], [0.385, 2.025, -0.105], [0.39, 1.985, -0.115]].map((q) => q), { a: (t) => 0.02 * Math.sin(Math.PI * clamp(0.16 + 0.84 * t)) ** 0.7 + 0.001, b: (t) => 0.055 * Math.sin(Math.PI * clamp(0.14 + 0.86 * t)) ** 0.8 + 0.001, mid: [0.36, 1.9, -0.06], seg: 36, round: 14, flat: 2.2 });
    // What swings (snow360HairSway.js): each tail on two chains, front and back, the ribbons, the side locks a little, and the curl.
    // Everything that lies on top of each other moves the same way, so nothing slides through its neighbour.
    const chain = (name, line, settings) => chains.push({ name, line, settings }) - 1, number = (name) => chains.findIndex((c) => c.name === name), marks = [], mark = (list, hold) => { for (const s of list) marks.push([s, hold]); };
    for (const m of [1, -1]) {
      const side = m > 0 ? "L" : "R", swing = { ...SOFT, maxAngle: 0.36, tipSoftness: 0.6 }, z = [0.88, 0.94, 0.95, 0.96, 0.96], y = [1.6, 1.4, 1.17, 0.94, 0.7];
      const front = chain(`Tail${side}front`, y.map((h, i) => V(0.27, h, m * z[i])), { ...swing, stiffness: 44, breeze: 1.1 }), back = chain(`Tail${side}back`, y.map((h, i) => V(-0.14, h, m * z[i])), { ...swing, stiffness: 38, breeze: 1 });
      mark([...tails[side], ...(m < 0 ? ribbons.End : [])], (p) => { const k = smooth(1.66, 1.42, p.y), b = smooth(0.25, -0.12, p.x); return [[front, k * (1 - b)], [back, k * b]]; });
      for (const where of ["Front", "Back"]) mark(ribbons[where + side], () => [[number(`Ribbon${where}${side}`), 1]]);
      const cheek = chain(`Side${side}`, [6, -10, -26, -44].map((high) => headAt(m * 70, high, 0.07)), { ...SOFT, maxAngle: 0.16, stiffness: 52, gravity: 2.5, breeze: 0.7 });
      mark([...locks, ...pale].filter(({ g }) => { g.computeBoundingBox(); return m * (g.boundingBox.min.z + g.boundingBox.max.z) > 0.4 && g.boundingBox.min.y < 1.3; }), (p) => { const { side: a, high } = onHead(p), d = Math.abs(a); return [[cheek, smooth(38, 56, d) * smooth(122, 100, d) * smooth(6, -18, high)]]; });
    }
    const top = chain("Curl", [[0.32, 1.84, 0.075], [0.325, 1.93, 0.085], [0.345, 2.05, 0.03], [0.385, 2.03, -0.1]].map((q) => V(...q)), { ...SOFT, maxAngle: 0.45, inward: 1, stiffness: 60, tipSoftness: 0.7, gravity: 2, breeze: 2 }); mark([curl], () => [[top, 1]]);
    this.swing = { name: "Swing", parts: /_Swing/, chains, hold: held(marks) };
    const swings = new Set(marks.map(([s]) => s)), still = (list) => list.filter((s) => !swings.has(s)), moves = (list) => list.filter((s) => swings.has(s)), drawn = (cloth, list) => light(clad(cloth, list, { turn: true }), 0.55, 0.008), laid = (cloth, list) => light(clad(cloth, list), 0.75, 0.003);
    return {
      CrimsonRibbonHair_Black: { ...SHINE, art: black, shapes: [...light(clad(black, [under])), ...light(clad(black, backs), 0.5, 0.006), ...laid(black, still(locks))] }, CrimsonRibbonHair_White: { ...PALE, art: white, shapes: light(clad(white, still(pale)), 0.6, 0.006) }, CrimsonRibbonHair_Red: { ...RIBBON, art: red, shapes: light(clad(red, bows, { turn: true }), 0.4) }, CrimsonRibbonHair_Clip: { rough: 0.42, coat: 0.3, art: gloss, shapes: light(clad(gloss, clip)) },
      CrimsonRibbonHair_SwingBlack: { ...SHINE, art: black, shapes: [...laid(black, moves(locks)), ...drawn(black, [...tailLocks, curl])] }, CrimsonRibbonHair_SwingWhite: { ...PALE, art: white, shapes: [...light(clad(white, moves(pale)), 0.6, 0.006), ...drawn(white, tailPale)] }, CrimsonRibbonHair_SwingRed: { ...RIBBON, art: red, shapes: light(clad(red, Object.values(ribbons).flat(), { turn: true }), 0.45) },
    };
  } },
};

await makeItems(ITEMS);
