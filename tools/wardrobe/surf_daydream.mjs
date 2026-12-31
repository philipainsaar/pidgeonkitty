// The Pink Surf Daydream outfit as loose items, after the user's own model (Pink_Surf_Daydream.blend), in three looks. Run in the repo root:
//
//   node tools/wardrobe/surf_daydream.mjs [surfdream-dolphin-hair ...] [--out <folder>]
//
// Each look has a wide cropped T-shirt, loose surf shorts, chunky sneakers with a clear sole in which small things float, and short, soft, layered hair:
// locks that sweep from one little curl over the forehead to both sides and flick out, with a yellow star on the fringe. Afterwards: measure_room.mjs, fit.mjs and publish.mjs.
import "../character/control_rig/quiet.mjs";
import { MeshBVH } from "three-mesh-bvh";
import { C, DEG, HEAD, TAU, band, clad, clamp, cord, embroidered, even, fabric, headAt, lerp, lie, light, makeItems, neckline, onHead, panel, printed, torso, stays } from "./outfit_kit.mjs";
import { ridge, widePants } from "./draped_shapes.mjs";
import { SLEEVE, onCloth, side, swinging } from "./foil_shapes.mjs";
import { luck } from "./prism_shapes.mjs";
import { dolphin, flamingo, lemon, pearl, pearls, scallop, starfish } from "./sea_friends.mjs";
import { puffPrint } from "./puff_print.mjs";
import { looks, smoothArt, stitches, tinted } from "./sewn_shapes.mjs";
import { THREE, V, cushion, ink, mix, moved, puffs, rounded, smooth, standing, starOutline, tube } from "./soft_shapes.mjs";

const WHITE = [1, 1, 1], round_ = (t) => Math.atan2(Math.sin(t), Math.cos(t));
const steps = (...list) => (x) => { const l = list.map(([k, c]) => [k, ink(c)]); let i = 1; while (i < l.length - 1 && l[i][0] < x) i++; return mix(l[i - 1][1], l[i][1], clamp((x - l[i - 1][0]) / (l[i][0] - l[i - 1][0]))); };
const LOOKS = {
  dolphin: { name: "SurfdreamDolphin", rib: "#0fb0c8", thread: "#a8f0fa", waist: "#0fb0c8", cord: "#ffffff", tip: "#ffffff", hem: "#0fb0c8", hair: steps([0, "#f0208c"], [0.42, "#ee3fae"], [0.64, "#a866e6"], [0.84, "#2fc4e6"], [1, "#19d6de"]), sheen: "#ff9ad0", glow: ink("#ffb6e2"), trim: "#ff5fb0", lace: "#ffffff", bits: ["#ffb0dc", "#a8f2fa", "#ffffff"], shoeLining: "#0fb0c8", tab: "#ff5fb0", edge: "#ff5fb0", eyelet: "#fff0fa", clear: [ink("#12b0ea"), ink("#b07af2")] },
  flamingo: { name: "SurfdreamFlamingo", rib: "#e6106e", thread: "#fff2e0", waist: "#0a9fb0", cord: "#ffc91a", tip: "#ffc91a", hem: "#d80c66", hair: steps([0, "#ea1a74"], [0.42, "#f02f80"], [0.68, "#ff5f7a"], [0.88, "#ff7a5c"], [1, "#ff966c"]), sheen: "#ffb0a0", glow: ink("#ffbcc4"), dusk: ink("#ff3a72"), trim: "#ffffff", lace: "#ffc91a", bits: ["#d8fbff", "#ffffff", "#8ff0fa"], shoeLining: "#0fb0bf", tab: "#e6106e", edge: "#ffffff", eyelet: "#0fb0bf", clear: [ink("#00a2b4"), ink("#28cfd0")] },
  pearl: { name: "SurfdreamPearl", rib: "#d9a23a", thread: "#f0c050", waist: "#1fa3b4", cord: "#e0a830", tip: "#fff0ea", hem: "#d9a23a", hair: steps([0, "#f0559c"], [0.42, "#ee6cb4"], [0.66, "#b486f0"], [0.86, "#5cc2e8"], [1, "#38cad8"]), sheen: "#ffc4e8", glow: ink("#ffcdea"), trim: "#d9a23a", lace: "#d9a23a", bits: ["#fff2ec", "#ffe6f4", "#fff2ec"], shoeLining: "#c79ae8", tab: "#c79ae8", edge: "#d9a23a", eyelet: "#e6b040", clear: [ink("#f3b08e"), ink("#f9aede")] },
};
/** The yellow star on the fringe: where on the head, half its size, its turn, how high its band is; tall: the game stretches the heads of the friends upwards there (snow360HeadShape.js), so the star is made lower. */
const STAR = { at: [-4, 32], r: 0.12, turn: 0.045, tall: 0.84, high: 0.0065, colour: "#ffbe5c" };
const PRINT = { rough: 0.72, coat: 0.12, shine: 1.2, relief: 1.1 }, OUT = "pink-surf-daydream/", file = (look, part) => `${OUT}${look}-${part}.webp`;
/** What each printed cloth is: glossy rubber print on cotton and on silk, embroidery on towel cloth and on canvas, embroidery on sequins and on satin. */
const CLOTH = {
  dolphin: { tee: { how: { cloth: 0.86, bright: 0.88, rich: 1.36, pink: 1.3, strong: 0.78 }, more: {} }, shorts: { how: { cloth: 0.5, threads: 0.0007, bright: 0.9, rich: 1.36, pink: 1.2 }, more: { rough: 0.55, coat: 0.2, shine: 1.5, foil: { shift: 0.06, shine: 0.45 } } } },
  flamingo: { tee: { how: { raised: 1, cloth: 0.97, gloss: 0.5, threads: 0.0062, coarse: 6, stitch: 0.0022, edge: 0.005, puff: 0.0085, bright: 0.9, rich: 1.5, pink: 1.4, strong: 0.8, dark: 0.3, quality: 74, bumpQuality: 58 }, more: { rough: 0.95, coat: 0, shine: 0.9, relief: 1.2 } }, shorts: { how: { raised: 1, cloth: 0.85, gloss: 0.5, stitch: 0.0022, edge: 0.005, puff: 0.0085, bright: 0.84, rich: 1.3, pink: 1.35, dark: 0.45, quality: 78, bumpQuality: 62 }, more: { rough: 0.85, coat: 0, shine: 1 } } },
  pearl: { tee: { how: { raised: 1, cloth: 0.3, gloss: 0.42, threads: 0.0042, coarse: 7, stitch: 0.0022, edge: 0.0055, puff: 0.009, bright: 0.92, rich: 1.3, pink: 1.15, dark: 0.35, quality: 76, bumpQuality: 60 }, more: { rough: 0.6, coat: 0.3, shine: 2, foil: { shift: 0.45, shine: 0.75 } } }, shorts: { how: { raised: 1, cloth: 0.42, gloss: 0.42, threads: 0.0007, stitch: 0.0022, edge: 0.0055, puff: 0.009, bright: 1.5, rich: 1.3, pink: 1.25, dark: 0.35, quality: 80, bumpQuality: 62 }, more: { rough: 0.6, coat: 0.2, shine: 1.7, foil: { shift: 0.14, shine: 0.6 } } } },
};
const printOf = async (look, part, tile, bands) => { const { how: { raised, ...how }, more } = CLOTH[look][part]; return { ...PRINT, ...more, art: await puffPrint(file(look, part), { tile, bands, ...how, ...(raised ? { raised: file(look, `${part}-raised`) } : {}) }) }; };
const GOLD = { rough: 0.42, coat: 0.2, shine: 1.8, sheen: 0.2, foil: { shift: 0.02, shine: 0.45 } }, NACRE = { rough: 0.16, coat: 0.7, shine: 2.4, foil: { shift: 0.25, shine: 0.6 } }, nacre = "#fff0ee";
/** Twisted gold thread. */
const twist = (points, r, more = {}) => { const n = Math.round(new THREE.CatmullRomCurve3(points, !!more.closed, "centripetal").getLength() / (r * 3.8)); return tube(points, { a: r, b: r, round: 7, ...more, seg: Math.min(900, n * 4), ridge: (t, w) => 0.2 * Math.cos(TAU * (n * t + 2 * w)) - 0.1 }); };
const grey = (k) => [k, k, k];
const rib = (colour, more = {}) => fabric("floating-bubblegum/rib.webp", { wide: 0.115, size: 384, colour: ink(colour), own: 0, deep: 0.95, high: 0.0042, quality: 78, bumpy: 320, full: { high: 0.7, size: 320, dark: 0.45 }, ...more });
const vinyl = (more = {}) => fabric("floating-bubblegum/patent.webp", { wide: 0.12, size: 320, colour: WHITE, own: 0, deep: 0.8, high: 0.0008, quality: 78, bumpy: 256, ...more });
const THREAD = { art: smoothArt, rough: 0.55, sheen: 0.2 }, GLOSS = { rough: 0.24, coat: 0.55, shine: 1.9, foil: { shift: 0.03, shine: 0.25 } };

// ---- laying the pictures on the cloth
/** The lengths along the rows (from the column `from`, right of it positive) and up the columns (from the last row) of a panel. */
function lengths(s, nu, nv, from = 0) {
  const P = s.g.attributes.position, at = (i, j) => V(0, 0, 0).fromBufferAttribute(P, i * (nv + 1) + j), across = new Float32Array(P.count), up = new Float32Array(P.count);
  for (let j = 0; j <= nv; j++) for (const step of [1, -1]) for (let i = from + step, far = 0; i >= 0 && i <= nu; i += step) { far += at(i, j).distanceTo(at(i - step, j)); across[i * (nv + 1) + j] = step * far; }
  for (let i = 0; i <= nu; i++) for (let j = nv - 1, far = 0; j >= 0; j--) { far += at(i, j).distanceTo(at(i, j + 1)); up[i * (nv + 1) + j] = far; }
  return { across, up };
}
/** A place on a band of the picture, 0 to 1 both ways. Beyond its sides the plain cloth of the outermost `calm` of the picture goes on (to and fro), above it the topmost strip in the same way. */
const beyond = (x, calm) => { if (x >= 0 && x <= 1) return x; const far = (x < 0 ? -x : x - 1) % (2 * calm), k = far > calm ? 2 * calm - far : far; return x < 0 ? k : 1 - k; }, onBand = ([v0, v1], x, y, calm = 1, top = 0.045) => [clamp(beyond(x, calm), 0.002, 0.998), lerp(v0, v1, clamp(beyond(y, top), 0.006, 0.994))];
/** How far the plain cloth reaches in from the sides of the shirt and the shorts. */
const CALM = { dolphin: { tee: 0.055, shorts: 0.05 }, flamingo: { tee: 0.055, shorts: 0.05 }, pearl: { tee: 0.055, shorts: 0.05 } };
/** Collects the shapes of one item by what they are made of. */
function pieces(look) { const L = LOOKS[look], parts = {}, put = (to, s, colour) => { const list = [s].flat(9).filter(Boolean); if (colour) tinted(list, typeof colour === "string" ? ink(colour) : colour); (parts[to] ||= []).push(...list); return list; }; return { L, parts, put, sew: (at, o = {}) => put("Thread", stitches(at, { pitch: 0.0215, long: 0.7, r: 0.0023, off: 0.0009, colour: ink(L.thread), ...o })) }; }
const ITEMS = {};
/** One item in all three looks: make(look, K, item) returns { part: material without its shapes }; parts of K without one get what is usual for them. */
function item(id, slot, make, more = {}) {
  for (const look of Object.keys(LOOKS)) {
    const name = `${LOOKS[look].name}${id.replace(/(^|-)(.)/g, (_, a, c) => c.toUpperCase())}`;
    ITEMS[`surfdream-${look}-${id}`] = { slot, node: name, ...more, async make() {
      const K = pieces(look), own = (await make(look, K, this, name)) || {}, M = {};
      for (const [part, shapes] of Object.entries(K.parts)) {
        const m = own[part] || (part === "Thread" ? THREAD : part === "Gloss" ? { ...GLOSS, art: smoothArt } : part === "Gold" ? { ...GOLD, art: smoothArt } : part === "Pearls" ? { ...NACRE, art: smoothArt } : null); if (!m) throw new Error(`${name}: what is ${part} made of?`);
        const { share, error = 0.003, edges = false, lay, ...material } = m; if (lay) clad(material.art, shapes, lay === true ? {} : lay); if (share) light(shapes, share, error, edges); M[`${name}_${part}`] = { ...material, shapes };
      }
      return { ...M, ...own.extra };
    } };
  }
}

/** A surface f(a, b) with the way it looks, away from middle(p). */
const surfaceOf = (f, middle, e = 0.004) => { const n = looks(f, middle, e); return (a, b) => ({ p: f(a, b), n: n(a, b) }); };

// ================================================================ the T-shirt: wide, straight and cropped, with a flat ribbed neckline and wide sleeves down to the elbow
item("tee", "top", async (look, K, own) => {
  const { L, put, sew } = K, HEM = 0.604, WIDE = 1.17, R = 0.5, SEA = look === "pearl", charms = SEA && (await embroidered([`${OUT}pearl-charms.webp`], { wide: 896, bright: 0.94, rich: 1.25, puffy: 0.8, dark: 0.5 }));
  const collar = even(neckline(0.0225, 8), 1).map((p) => p.setY(p.y - 0.008)), heights = Array.from({ length: 72 }, (_, i) => { const t = (i / 72) * TAU; let best = 9, y = 0; for (const p of collar) { const w = Math.abs(round_(Math.atan2(p.z, p.x - C) - t)); if (w < best) [best, y] = [w, p.y]; } return y; });
  const neck = (t) => { const x = (((t / TAU) % 1) + 1) % 1 * 72, i = Math.floor(x); let sum = 0; for (let k = -2; k <= 2; k++) sum += lerp(heights[(i + k + 72) % 72], heights[(i + k + 73) % 72], x - i); return sum / 5 - 0.012; }; // the edge lies inside the collar
  const long = [[[66, 0.86], [30, 0.7], -0.02, 0.007, 0.04], [[70, 0.78], [40, 0.66], -0.015, 0.0065, 0.034], [[112, 0.86], [150, 0.7], 0.02, 0.0075, 0.042], [[110, 0.78], [140, 0.66], 0.015, 0.0065, 0.036]].flatMap(([a, b, bend, high, wide]) => [1, -1].map((m) => ridge({ a: [((a[0] + 3 * m) * m * R) / 57.3, a[1] + 0.006 * m], b: [((b[0] - 2 * m) * m * R) / 57.3, b[1]], bend: bend * m, high: high * (1 + 0.12 * m), wide, from: 0.3, to: 0.35 })));
  const fold = (y, t) => { let f = 0; const a = round_(t); for (const r of long) f += r(a * R, y); return f + 0.004 * smooth(0.72, 0.64, y) * Math.sin(9 * t + 1.4 * Math.sin(3 * t) + 0.8) * smooth(0.606, 0.63, y); };
  const off = (y) => lerp(0.05, 0.036, smooth(HEM, 0.76, y)) - 0.014 * smooth(0.84, 0.95, y), on = (y, t, o = 0) => torso(y, t, off(y) + fold(y, t) + o), at = (y, t, o = 0) => on(y, t, o).p;
  const below = (d) => d - 0.018 * smooth(0, 0.032, d) * smooth(0.33, 0.16, d); // the picture lies a little lower, so that the collar covers none of it
  const shaded = (f) => grey(lerp(0.84, 1, smooth(-0.006, 0.002, f)));
  // Front and back, sewn together at the sides; the hem is the lower edge of the picture.
  for (const [from, bandOf, TALL] of [[-Math.PI / 2, [0, 0.32], 0.377], [Math.PI / 2, [0.32, 0.64], 0.357]].map(([a, b, c]) => [a, SEA ? b.map((x) => x / 0.64) : b, c])) {
    const nu = 84, nv = 30, T = (u) => from + u * Math.PI, Y = (u, v) => lerp(neck(T(u)), HEM, v), s = panel((u, v) => at(Y(u, v), T(u), -0.0095 * smooth(0.074, 0.042, neck(T(u)) - Y(u, v))), nu, nv), { across, up } = lengths(s, nu, nv, nu / 2);
    for (let i = 0; i < across.length; i++) s.uv.set(onBand(bandOf, 0.5 - across[i] / WIDE, 0.985 - below(up[i]) / TALL, CALM[look].tee), 2 * i); s.tint = (p, u, v) => shaded(fold(Y(u, v), T(u))); put("Print", s);
  }
  const seamAt = (y, o = 0) => (k) => { const t = k * TAU, q = on(y, t, o); return q; };
  const hemAt = (y, o) => Array.from({ length: 110 }, (_, i) => at(y, (i / 110) * TAU, o));
  if (SEA) { put("Gold", twist(hemAt(HEM + 0.003, 0.0015), 0.0082, { closed: true, mid: [C, HEM, 0] }), L.rib); put("Pearls", pearls(hemAt(HEM + 0.0215, 0.0075), 0.0132, { mid: [C, HEM, 0] }), nacre); put("Gold", twist(hemAt(HEM + 0.0385, 0.002), 0.005, { closed: true, mid: [C, HEM, 0] }), L.rib); }
  else { put("Rib", band(hemAt(HEM, 0.0015), 0.0165, { thick: 0.0085, closed: true, mid: [C, HEM, 0], seg: 180, round: 12, flat: 2.8 })); sew(seamAt(HEM + 0.026)); sew(seamAt(HEM + 0.034)); }
  // The neckline: a flat ribbed band that lies on the shirt all round. It reaches well down, so that no fur shows below it when the head tips far back.
  const DEEP = 0.05, neckBand = (u, v) => { const a = u * TAU, y = neck(a) + 0.006 - v * DEEP, e = Math.max(0, 1 - Math.abs(2 * v - 1) ** 5); return at(y, a, 0.0004 + 0.0085 * e ** 0.6); };
  if (SEA) { // sequins that go on from the shirt, a big row of pearls above and gold thread below
    const s = panel(neckBand, 132, 9, { facing: () => V(C, 0.86, 0) }), far = lengths(s, 132, 9).across; for (let i = 0; i < far.length; i++) s.uv.set(onBand([0, 0.5], 1 + Math.abs(far[i]) / WIDE, 0.42 + 0.16 * s.pat[2 * i + 1], 0.1), 2 * i); put("Print", s);
    const line = (o, y) => Array.from({ length: 132 }, (_, i) => { const a = (i / 132) * TAU; return at(neck(a) + y, a, o); }); put("Pearls", pearls(line(0.0135, -0.006), 0.0165, { mid: [C, 0.86, 0] }), nacre); put("Gold", twist(line(0.0045, 0.006 - DEEP), 0.0062, { closed: true, mid: [C, 0.86, 0] }), L.rib);
  } else { put("Rib", panel(neckBand, 132, 9, { facing: () => V(C, 0.86, 0) })); sew((k) => on(neck(k * TAU) + 0.006 - DEEP - 0.008, k * TAU, 0.0006)); }
  // The sleeves: they come out of the shirt at one round seam and open towards the paw.
  const FROM = -0.09, END = 0.128, HIGH = 0.204; // HIGH: how tall the strip of the sleeve is on the cloth, its middle lies on the outer side of the arm
  for (const m of [1, -1]) {
    const { a, d, put: arm, under, mid } = SLEEVE[m], crease = (t, q) => 0.0055 * Math.sin(46 * t + 1.5 * Math.sin(q + 0.7 * m) + 0.8 * Math.sin(2 * q)) * smooth(0.0, 0.05, t) * smooth(END + 0.01, END - 0.05, t) + 0.0035 * Math.sin(5 * q + 0.6 * m) * smooth(0.03, 0.1, t), full = (t, q) => lerp(0.03, 0.052, smooth(-0.02, 0.11, t)) * lerp(1, 0.55, under(q)), puffed = (t, q) => 0.012 * smooth(0.15, 0.8, Math.abs(Math.cos(q))) * smooth(END, END - 0.05, t), sleeve = (t, q, r = 0) => arm(t, q, full(t, q) + crease(t, q) + puffed(t, q) + r), Q = (u) => -Math.PI / 2 + u * TAU, strip = m > 0 ? [0.642, 0.818] : [0.822, 0.998];
    const cuff = (t, o) => Array.from({ length: 54 }, (_, i) => sleeve(t, (i / 54) * TAU, o)), hub = { closed: true, mid: a.clone().addScaledVector(d, END).toArray() };
    if (SEA) { const over = (t, r) => put("Gold", twist(Array.from({ length: 48 }, (_, i) => sleeve(t, lerp(-0.02, Math.PI + 0.02, i / 47), 0.001 - 0.01 * smooth(3, 0, Math.min(i, 47 - i)))), r, { mid: hub.mid }), L.rib); over(END, 0.0074); put("Pearls", pearls(cuff(END - 0.018, 0.006), 0.0118, hub), nacre); over(END - 0.033, 0.0042); } // not under the arm, where it would be pressed out
    else put("Rib", band(cuff(END, 0.0012), 0.0155, { thick: 0.0082, closed: true, mid: a.clone().addScaledVector(d, END).toArray(), seg: 96, round: 12, flat: 2.8 }));
    const ringed = SEA ? null : (t, r) => (k) => { const q = k * TAU, p = sleeve(t, q, r), e = p.clone().sub(mid(p)).normalize(); return { p, n: e }; }; if (ringed) { sew(ringed(END - 0.026, 0.0005)); sew(ringed(END - 0.034, 0.0005)); }
    // One round seam where the sleeve leaves the shirt.
    let seam = Array.from({ length: 64 }, (_, i) => { const q = (i / 64) * TAU; let lo = FROM, hi = END - 0.02; const inside = (t) => { const p = sleeve(t, q), y = clamp(p.y, 0.62, 0.96), w = Math.atan2(p.z, p.x - C), e = at(y, w); return Math.hypot(p.x - C, p.z) < Math.hypot(e.x - C, e.z); }; for (let k = 0; k < 14; k++) { const x = (lo + hi) / 2; if (inside(x)) lo = x; else hi = x; } return hi; }); for (let k = 0; k < 3; k++) seam = seam.map((x, i) => (2 * x + seam[(i + 1) % 64] + seam[(i + 63) % 64]) / 4);
    // The binding lies on whichever cloth is further out, so that it stays one whole ring (deep in the armpit it runs on inside).
    let line = seam.map((t, i) => { const p = sleeve(t, (i / 64) * TAU, 0.0012), e = at(clamp(p.y, 0.62, 0.96), Math.atan2(p.z, p.x - C), 0.0012), r = Math.hypot(p.x - C, p.z), more = Math.hypot(e.x - C, e.z) - r; return more > 0 ? V(C + ((p.x - C) * (r + more * smooth(0.032, 0.016, more))) / r, p.y, (p.z * (r + more * smooth(0.032, 0.016, more))) / r) : p; });
    for (let k = 0; k < 2; k++) line = line.map((p, i) => p.clone().multiplyScalar(0.5).addScaledVector(line[(i + 1) % 64], 0.25).addScaledVector(line[(i + 63) % 64], 0.25));
    line = line.map((p, i) => { const k = Math.sin((i / 64) * TAU); return p.clone().add(V(p.x - C, 0, p.z).normalize().multiplyScalar(0.0135 * smooth(-1, -0.72, k) * smooth(0.97, 0.6, k))); }); // a little higher in front and behind, because the shirt comes forward there when the arm hangs down
    if (SEA) put("Gold", twist(Array.from({ length: 47 }, (_, i) => { const p = line[(57 + i) % 64].clone(), k = 0.012 * smooth(4, 0, Math.min(i, 46 - i)); return p.add(V(C - p.x, 0, -p.z).normalize().multiplyScalar(k)); }), 0.0066, { mid: a.toArray() }), L.rib); /* its ends go into the shirt before the armpit, where it would stick out beside the cuff */ else put("Rib", cord(line, 0.0062, { closed: true, seg: 128, mid: a.toArray() }));
    // The sleeve begins at that ring, on top of the shirt, so nothing of it runs into the shirt when the arm hangs down.
    const of = (list, q, mix) => { const x = ((((q / TAU) % 1) + 1) % 1) * 64, i = Math.floor(x); return mix(list[i % 64], list[(i + 1) % 64], x - i); }, start = (q) => of(seam, q, lerp), edge = (q) => of(line, q, (x, y, k) => x.clone().lerp(y, k)), sewn = (t, q, r = 0) => sleeve(t, q, r).addScaledVector(edge(q).sub(sleeve(start(q), q)), smooth(0.045, 0, t - start(q))), down = (v, q) => lerp(start(q), END, v);
    const s = panel((u, v) => sewn(down(v, Q(u)), Q(u)), 72, 26, { facing: mid }), { across, up } = lengths(s, 72, 26, 36); for (let i = 0; i < across.length; i++) s.uv.set(onBand(strip, 0.5 - (m * across[i]) / (5.1 * HIGH), 0.985 - up[i] / HIGH, 1, 1), 2 * i); s.tint = (p, u, v) => shaded(crease(down(v, Q(u)), Q(u)));
    if (!SEA) { put("Print", s); sew((k) => { const q = k * TAU, p = sewn(start(q) + 0.016, q, 0.0005); return { p, n: p.clone().sub(mid(p)).normalize() }; }); continue; }
    // See-through organza with little shells sewn on it.
    for (let i = 0; i < across.length; i++) s.uv.set([across[i], up[i]], 2 * i); s.tint = (p, u, v) => mix(ink("#ff5fc4"), ink("#a86cf8"), 0.5 + 0.5 * Math.sin(5 * p.y * 6 + 3 * p.x)).map((c) => c * shaded(crease(down(v, Q(u)), Q(u)))[0]); put("Organza", s);
    const T0 = (q) => start(q), skin = surfaceOf((q, t) => sewn(t, q), mid), { up: along } = SLEEVE[m], [row] = charms.rows, CELL = { shell: [0.171, 0.305], star: [0.5, 0.298], horse: [0.822, 0.298], snail: [0.162, 0.724], coral: [0.483, 0.71], pearl: [0.818, 0.72] };
    for (const [name, q, t, size, turn] of [["shell", 1.45, 0.05, 0.106, 0.1], ["star", 0.62, 0.05, 0.092, -0.3], ["snail", 2.36, 0.05, 0.096, 0.2], ["horse", -0.1, 0.05, 0.09, 0.1], ["pearl", 3.15, 0.05, 0.088, 0.1]]) {
      const c = CELL[name], on_ = onCloth(skin, q, lerp(T0(q), END - 0.038, 0.5) + (t - 0.05), { up: along, reach: 0.09, turn: m * turn }), k = 0.168, patch = panel((u, v) => on_((u - 0.5) * size, (0.5 - v) * size, 0.0045).p, 8, 8, { facing: mid });
      for (let i = 0; i < patch.uv.length; i += 2) patch.uv.set([c[0] + k * (2 * patch.pat[i] - 1), lerp(row.from, row.to, c[1] + k * (2 * patch.pat[i + 1] - 1))], i); put("Shells", patch);
    }
  }
  const pulled = (k0) => (p) => V(p.x - C, 0, p.z).normalize().multiplyScalar(k0 * smooth(0.76, 0.66, p.y) * (Math.abs(p.z) < 0.58 ? 1 : 0));
  own.morphs = { PantsOn_Fit: pulled(0.02), SkirtOn_Fit: pulled(0.02) }; own.rooted = { still: (p) => smooth(0.78, 0.68, p.y) }; // the hem stays with the tummy when an arm is lifted
  const cloth = { Print: { ...(await printOf(look, "tee", WIDE, SEA ? [0.5, 1] : [0.32, 0.64, 0.82, 1])) } };
  if (SEA) return { ...cloth, Shells: { rough: 0.5, coat: 0.2, shine: 1.6, art: charms }, Organza: { rough: 0.3, coat: 0.3, relief: 1.2, shine: 2, foil: { shift: 0.5, shine: 0.9, clear: [0.46, 0.9] }, glitter: { across: 46, down: 46, share: 0.5, bright: 0.95, round: 1 }, art: await fabric("ribbon-doll/organza.webp", { wide: 0.12, size: 256, colour: WHITE, own: 0, deep: 0.6, high: 0.0008 }), lay: true, share: 0.7 }, Gold: { ...GOLD, art: smoothArt, share: 0.55, error: 0.002 }, Pearls: { ...NACRE, art: smoothArt, share: 0.6, error: 0.002 } };
  return { ...cloth, Rib: { rough: 0.85, sheen: 0.25, sheenColor: L.rib, art: await rib(L.rib), lay: { even: true }, share: 0.6 } };
});

// ================================================================ surf shorts: loose, wider towards the hem, a ribbed waist with a thin cord tied in a small bow
item("shorts", "bottom", async (look, K, own) => {
  const { L, put, sew } = K, WAIST = 0.592, SPLIT = 0.93, WIDE = 1.52, SEA = look === "pearl", S = widePants({ WAIST, CROTCH: 0.219, SPLIT, HEM: [0.192, 0.2], creases: 0.3, heap: 0 }), V0 = 0.055, height = (v) => (v - V0) / (1 - V0) * 0.99 + 0.005, FRONT = [0, 0.5], BACK = [0.5, 1];
  const tint = (h) => grey(lerp(0.84, 1, smooth(-0.6, 0.2, h)));
  // The mermaid's hem runs in small bows like the edge of a shell: cut(k) is how much shorter it is at the place k round the leg.
  const cut = (k) => (SEA ? 0.052 * (1 - Math.abs(Math.sin(Math.PI * 10 * k)) ** 0.75) : 0), legV = (u, v) => v - cut(0.72 * u) * smooth(0.72, 1, v), innerV = (i, v) => v * (1 - cut(0.72 + 0.28 * i) / (1 - SPLIT));
  for (const m of [1, -1]) {
    const facing = (p) => (p.y > 0.24 ? V(0.24, p.y, m * 0.06) : V(0.26, p.y, m * 0.3)), nu = SEA ? 60 : 38, nv = 40, ni = SEA ? 28 : 12;
    for (const [front, bandOf] of [[true, FRONT], [false, BACK]]) {
      const U = (u) => (front ? 0.5 * u : 0.5 + 0.5 * u), s = panel((u, v) => S.leg(m, U(u), legV(U(u), v)).p, nu, nv, { facing }), { across } = lengths(s, nu, nv, front ? 0 : nu);
      for (let i = 0; i < across.length; i++) s.uv.set(onBand(bandOf, 0.5 + (front ? -m : m) * Math.abs(across[i]) / WIDE, height(legV(U(s.pat[2 * i]), s.pat[2 * i + 1])), CALM[look].shorts), 2 * i); s.tint = (p, u, v) => tint(S.leg(m, U(u), v).h); put("Print", s);
      const I = (u) => (front ? 0.5 + 0.5 * u : 0.5 * u), t = panel((u, v) => S.inside(m, I(u), innerV(I(u), v)).p, ni, 8, { facing: (p) => V(0.27, p.y, m * 0.32) }), far = lengths(t, ni, 8, front ? ni : 0).across;
      for (let i = 0; i < far.length; i++) t.uv.set(onBand(bandOf, 0.5 + (front ? m : -m) * Math.abs(far[i]) / WIDE, height(lerp(SPLIT, 1, innerV(I(t.pat[2 * i]), t.pat[2 * i + 1]))), CALM[look].shorts), 2 * i); put("Print", t);
    }
    // Two rows of stitches above the hem, the seams at the side, slanted pockets in front, patch pockets behind.
    const hem = (v, o) => (k) => { const x = (((k % 1) + 1) % 1), q = x < 0.72 ? S.leg(m, x / 0.72, v, o) : S.inside(m, (x - 0.72) / 0.28, (v - SPLIT) / (1 - SPLIT), o); return { p: q.p, n: q.n }; };
    if (SEA) { const wavy = (up, o) => Array.from({ length: 220 }, (_, i) => hem(1 - cut(i / 220) - up, o)(i / 220).p), round_ = { closed: true, mid: [0.26, 0.196, m * 0.3] }; put("Gold", twist(wavy(0, 0.001), 0.0062, round_), L.hem); }
    else { sew(hem(0.965, 0.0006)); sew(hem(0.945, 0.0006)); }
    if (!SEA) put("Edge", cord(Array.from({ length: 72 }, (_, i) => hem(1, 0)(i / 72).p), 0.0062, { closed: true, seg: 120, mid: [0.26, 0.196, m * 0.3] }));
    const line = (f, o = 0) => (k) => { const [u, v] = f(k), q = S.leg(m, clamp(u), clamp(v), o); return { p: q.p, n: q.n }; };
    sew(line((k) => [0.507, lerp(0.07, 0.94, k)], 0.0006)); sew(line((k) => [0.493, lerp(0.07, 0.94, k)], 0.0006));
  }
  sew((k) => { const q = S.leg(1, 0, lerp(0.075, SPLIT * 0.96, k), 0.0008); return { p: q.p.add(V(0, 0, 0.004)), n: q.n }; }); sew((k) => { const q = S.leg(1, 0.09 * Math.cos((Math.PI / 2) * k ** 3), lerp(0.075, 0.5, k ** 0.8), 0.0008); return { p: q.p, n: q.n }; });
  // The waist, gathered by the cord.
  const belt = Array.from({ length: 120 }, (_, i) => { const x = i / 60, m = x < 1 ? 1 : -1, q = S.leg(m, x < 1 ? x : 2 - x, 0.03, 0.002); return q.p.setY(0.578); });
  put("Waist", tube(belt, { closed: true, a: 0.0125, b: 0.0265, mid: [C, 0.578, 0], seg: 300, round: 12, flat: 2.8, ridge: (t) => 0.13 * Math.cos(TAU * 75 * t) }));
  const F = onCloth((u, v) => { const q = S.leg(u >= 0 ? 1 : -1, Math.abs(u), clamp(v)); return { p: q.p, n: q.n }; }, 0, 0.05, { reach: 0.3 }), lace = (pts, r = 0.006) => put("Cord", tube(pts.map(([x, y, z]) => F(x, y, 0.017 + z).p), { a: r, seg: pts.length * 9, round: 9 })), tie = 0.004;
  for (const m of [1, -1]) {
    lace([[0, tie, 0.008], [m * 0.03, tie + 0.022, 0.016], [m * 0.068, tie + 0.016, 0.014], [m * 0.082, tie - 0.012, 0.01], [m * 0.055, tie - 0.022, 0.012], [m * 0.02, tie - 0.006, 0.012], [0, tie, 0.006]]);
    const end = m > 0 ? [[0, tie, 0.006], [0.018, tie - 0.03, 0.006], [0.03, tie - 0.07, 0.0], [0.034, tie - 0.115, -0.004]] : [[0, tie, 0.006], [-0.014, tie - 0.03, 0.006], [-0.03, tie - 0.062, 0.0], [-0.03, tie - 0.098, -0.004]]; lace(end); const [x, y, z] = end.at(-1); if (SEA) { put("Pearls", moved(pearl(0.0185)[0], new THREE.Matrix4().makeTranslation(...F(x, y - 0.012, 0.019 + z).p.toArray())), nacre); continue; } put("Gloss", tube([[x, y + 0.004, z], [x + m * 0.001, y - 0.022, z]].map(([a, b, c]) => F(a, b, 0.017 + c).p), { a: (k) => 0.0098 - 0.002 * k, seg: 6, round: 10 }), L.tip);
  }
  put("Cord", tube([[-0.013, tie + 0.001, 0.014], [0, tie + 0.002, 0.018], [0.013, tie + 0.001, 0.014]].map(([x, y, z]) => F(x, y, 0.017 + z).p), { a: 0.011, b: 0.0125, seg: 8, round: 10 }));
  own.morphs = { ShirtOn_Fit: (p) => V(p.x - C, 0, p.z).normalize().multiplyScalar(-0.012 * smooth(0.5, 0.57, p.y)) };
  if (!SEA) tinted(K.parts.Edge, ink(L.hem));
  return { Print: { ...(await printOf(look, "shorts", WIDE, [0.5, 1])) }, Gold: { ...GOLD, art: smoothArt, share: 0.55, error: 0.002 }, Pearls: { ...NACRE, art: smoothArt, share: 0.6, error: 0.002 }, Edge: { art: smoothArt, rough: 0.8 }, Waist: { rough: 0.8, sheen: 0.25, sheenColor: L.waist, art: await rib(L.waist), lay: { even: true } }, Cord: { ...(SEA ? GOLD : { rough: 0.7, sheen: 0.3 }), art: await vinyl({ colour: ink(L.cord), wide: 0.05 }), lay: true } };
});

/** The friends' own star as a raised band, laid down by on(x, y, height): straight sides, sharp corners between the points, softly rounded points. r: to the middle of the band at a point; wide: of the band. */
function starBand({ r, inner = 0.585, wide = 0.205, high, on }) {
  const N = 10, dirs = Array.from({ length: N }, (_, i) => { const a = Math.PI / 2 + (i * TAU) / N, q = i % 2 ? r * inner : r; return [q * Math.cos(a), q * Math.sin(a)]; }), sub = (a, b) => [a[0] - b[0], a[1] - b[1]], len = (a) => Math.hypot(...a), add = (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k];
  /** The outline moved outwards by d, its points rounded with the radius `soft`; every corner and every side has the same number of places. */
  const line = (d, soft) => { const at = dirs.map((p, i) => { const e1 = sub(p, dirs[(i + N - 1) % N]), e2 = sub(dirs[(i + 1) % N], p), n1 = [e1[1] / len(e1), -e1[0] / len(e1)], n2 = [e2[1] / len(e2), -e2[0] / len(e2)], k = d / (1 + n1[0] * n2[0] + n1[1] * n2[1]); return [p[0] + (n1[0] + n2[0]) * k, p[1] + (n1[1] + n2[1]) * k]; }), out = [];
    const corner = at.map((p, i) => { const a = sub(at[(i + N - 1) % N], p), b = sub(at[(i + 1) % N], p), ua = [a[0] / len(a), a[1] / len(a)], ub = [b[0] / len(b), b[1] / len(b)], half = Math.acos(clamp(ua[0] * ub[0] + ua[1] * ub[1], -1, 1)) / 2, R = i % 2 ? 0.0012 : soft, cut = R / Math.tan(half), m = [ua[0] + ub[0], ua[1] + ub[1]], c = add(p, m, R / Math.sin(half) / len(m)), from = add(p, ua, cut), to = add(p, ub, cut); return Array.from({ length: 9 }, (_, j) => { const x = lerp(-1, 1, j / 8), v = [lerp(from[0], to[0], (x + 1) / 2) - c[0], lerp(from[1], to[1], (x + 1) / 2) - c[1]]; return add(c, v, R / Math.max(1e-6, len(v))); }); });
    corner.forEach((c, i) => { out.push(...c); const a = c.at(-1), b = corner[(i + 1) % N][0]; for (let j = 1; j < 6; j++) out.push([lerp(a[0], b[0], j / 6), lerp(a[1], b[1], j / 6)]); }); out.push(out[0]); return out; };
  const w = (wide * r) / 2, form = [[1, -1.6], [1, 0.45], [0.96, 0.74], [0.86, 0.94], [0.7, 1], [0, 1.02], [-0.7, 1], [-0.86, 0.94], [-0.96, 0.74], [-1, 0.45], [-1, -1.6]], rings = form.map(([d]) => line(d * w, lerp(0.03, 0.17, (d + 1) / 2) * r)), n = rings[0].length - 1;
  return panel((u, v) => { const i = Math.round(u * n), k = Math.round(v * (form.length - 1)), p = rings[k][i]; return on(p[0], p[1], form[k][1] * high); }, n, form.length - 1, { facing: () => V(HEAD.x, HEAD.y, 0) });
}
/** How much light reaches a place in the hair (0 to 1): rays from it to all sides, away from the head; what is near counts most. */
function covered(shapes, middle, far = 0.11) {
  const pos = [], index = []; for (const { g } of shapes) { const from = pos.length / 3; for (const x of g.attributes.position.array) pos.push(x); for (const i of g.index.array) index.push(from + i); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(index);
  const bvh = new MeshBVH(g), ray = new THREE.Ray(), DIRS = Array.from({ length: 12 }, (_, i) => { const z = Math.sqrt(1 - (i + 0.5) / 12), a = i * 2.39996, q = Math.sqrt(1 - z * z); return [q * Math.cos(a), q * Math.sin(a), z]; });
  return (p) => { const n = p.clone().sub(middle).normalize(), x = Math.abs(n.y) < 0.9 ? V(0, 1, 0).cross(n).normalize() : V(1, 0, 0).cross(n).normalize(), y = n.clone().cross(x); let open = 0; ray.origin.copy(p).addScaledVector(n, 0.003);
    for (const [a, b, c] of DIRS) { ray.direction.set(0, 0, 0).addScaledVector(x, a).addScaledVector(y, b).addScaledVector(n, c); const h = bvh.raycastFirst(ray, THREE.DoubleSide); open += h && h.distance < far ? (h.distance / far) ** 0.7 : 1; } return open / DIRS.length; };
}
// ================================================================ a short, soft, layered cut: every lock starts at the little curl, sweeps over the forehead to both sides, splits into fine tips and flicks out; a yellow star on the fringe
item("hair", "hat", async (look, K, own, name) => {
  const L = LOOKS[look], mids = V(HEAD.x, HEAD.y, 0), TOP = 1.86, LOW = 1.14, WHORL = [3, 74]; let count = 0;
  const j = (i, k = 0) => luck(i + 31 * k) - 0.5, unit = (s, h) => V(Math.cos(h / DEG) * Math.cos(s / DEG), Math.sin(h / DEG), Math.cos(h / DEG) * Math.sin(s / DEG)), W = unit(...WHORL);
  /** The colour of hair: `tone` runs it along the lock (0 to 1), else it goes by the height. A soft band of light lies round the head, the roots are deeper. */
  const coloured = (s, { shade = 1, tone, bend = 1.15, glow = 1, at = (v) => v, top = 0.7, edges = 0.66 } = {}) => { const i = count++, k0 = shade * [1, 0.86, 1.08, 0.8, 1.12, 0.92, 0.84, 1.04][i % 8], shine = 0.25 + 0.95 * luck(i, 5), up_ = 7 * j(i, 6); return Object.assign(s, { tint: (p, u, v) => { const x = Math.min(1, u > top ? 1 : Math.abs((2 * u) / top - 1)), { high } = onHead(p), far = clamp((TOP - p.y) / (TOP - LOW)), k = tone ? clamp(Math.max(tone * at(v) ** bend, 0.8 * far)) : far, band = Math.exp(-(((high - 44 - up_) / 7.5) ** 2)) * shine * glow, dark = k0 * lerp(1.03, edges, smooth(0.45, 1, x)) * lerp(0.66, 1, smooth(2, 30, W.angleTo(unit(onHead(p).side, high)) * DEG)); return mix(L.hair(k), L.glow, Math.min(0.7, 0.72 * band * (1 - 0.8 * x * x))).map((c, n) => c * (L.dusk && n ? dark ** 0.8 : dark) * (1 + 0.25 * band)); } }); };
  /** A lock along places on the head [side, height, how far off], from the curl on; w: half its width. Its body ends at `cut`, `hairs` finer ones carry on from it, each to its own length. */
  const lock = (list, places, w, thick, { hairs = 4, fan = 0.95, cut = 0.86, tip = 0.46, thin = 1,  start = 0.22, begin = 0.5, n = 11, long = 30, furrow = 3, fine = 1, first = 0.07, low = 0.03, free = false, ...o } = {}) => {
    const [s0, h0, q0] = places[0], to = unit(s0, h0), wide = W.angleTo(to), arc = (k) => { const d = W.clone().multiplyScalar(Math.sin((1 - k) * wide)).addScaledVector(to, Math.sin(k * wide)).divideScalar(Math.sin(wide)); return [Math.atan2(d.z, d.x) * DEG, Math.asin(clamp(d.y, -1, 1)) * DEG, lerp(low, q0, smooth(0, 0.8, k))]; };
    const line = new THREE.CatmullRomCurve3([...(free ? [] : [arc(first), arc(0.36), arc(0.68)]), ...places].map(([t, y, q]) => headAt(t, y, q)), false, "centripetal"), seed = count + 7 * list.length, over_ = 0.2 * thick * (list.length & 1 ? 1 : -1);
    const frame = (t) => { const c = line.getPointAt(clamp(t)), T_ = line.getTangentAt(clamp(t)), out = V(c.x - HEAD.x, (c.y - HEAD.y) * 0.9, c.z / 1.25).normalize(), N_ = out.addScaledVector(T_, -out.dot(T_)).normalize(); return { c, N_, B_: T_.clone().cross(N_) }; }, girth = (t) => lerp(start, 1, smooth(0, begin, t)), dome = (x) => Math.max(0, 1 - Math.abs(x) ** 2.4) ** 0.55;
    const leaf = (n_, long_, f, how) => { const top = Math.round(n_ * 0.7); list.push(coloured(panel((u, v) => { const i = u * n_, up = i <= top; return f(up ? (2 * i) / top - 1 : 1 - (2 * (i - top)) / (n_ - top), v, up); }, n_, long_, { middle: 0.36, facing: () => mids }), { ...o, ...how })); };
    leaf(n, long, (x, v, up) => { const t = v * cut, { c, N_, B_ } = frame(t), end = Math.max(0.02, 1 - clamp((v - 1 + tip) / tip) ** 2), form = girth(t) * end; return c.addScaledVector(B_, x * w * form).addScaledVector(N_, ((up ? thick * dome(x) * (1 - 0.13 * Math.cos(x * Math.PI * furrow)) : -0.4 * thick * dome(x)) + over_ * x) * Math.max(0.12, form)); }, { at: (v) => v * cut });
    for (let i = 0; i < hairs; i++) {
      const L_ = (k) => luck(seed + 13 * i, k), x0 = hairs > 1 ? lerp(-0.86, 0.86, i / (hairs - 1)) + 0.24 * (L_(1) - 0.5) : 0, a = lerp(0.12, 0.4, L_(2)), b = lerp(cut + 0.01, 1, i === Math.floor(hairs / 2) ? 1 : L_(3)), wide_ = w * lerp(0.26, 0.46, L_(4)) * fine * thin, deep = wide_ * 0.42 + 0.002, spread = lerp(0.62, 1.25, L_(5)) * fan, rise = thick * (0.12 + 0.76 * dome(x0)) + 0.003 * L_(6);
      leaf(6, 26, (x, v, up) => { const t = lerp(a, b, v), { c, N_, B_ } = frame(t), g = smooth(0, 0.62, v), f = Math.max(0.02, smooth(0, 0.5, v) * (1 - clamp((v - 0.45) / 0.55) ** 2.2)); return c.addScaledVector(B_, x0 * w * girth(t) * lerp(1, spread, smooth(0.45, 1, t)) + x * wide_ * f).addScaledVector(N_, over_ * x0 * girth(t) * lerp(1, 0.3, t) + lerp(-0.45 * thick, rise * lerp(1, 0.55, smooth(cut - 0.2, 1, t)), g) + (up ? deep : -0.5 * deep) * dome(x) * f); }, { at: (v) => lerp(a, b, v), edges: 0.7 });
    }
  };
  const fringe = [], sides = [], round = [], nape = [], curl = [], wisps = [];
  // The tuft in the middle of the forehead, a little to one side, with its tips between the eyes.
  for (const [a, b, c, d, e, f, w, q] of [[20, 40, 20, 27, 17, 17, 0.036, 0.046], [15, 37, 14, 23, 9, 13, 0.046, 0.054], [8, 36, 5, 20, -2, 9, 0.05, 0.06], [0, 35, -4, 18, -13, 6.5, 0.052, 0.062], [-8, 36, -14, 19, -22, 9, 0.05, 0.058], [-16, 37, -22, 22, -30, 13, 0.046, 0.052], [-23, 41, -30, 28, -38, 20, 0.04, 0.046]]) lock(fringe, [[lerp(3, a, 0.7), 56, q * 0.95], [a, b, q], [c, d, q * 1.05], [e, f, q * 0.95]], w, 0.04, { tone: 0.96 });
  for (const [a, b, c, d, e, f] of [[12, 41, 9, 26, 1, 13], [-4, 40, -9, 24, -18, 11], [-13, 41, -19, 27, -28, 17]]) lock(fringe, [[lerp(3, a, 0.7), 57, 0.066], [a, b, 0.074], [c, d, 0.076], [e, f, 0.074]], 0.024, 0.018, { tone: 0.96, hairs: 2 });
  // Flat on the forehead below it: short locks that cover the friend's own star, also when seen from below.
  for (const [a, b, c, d, w] of [[14, 34, 11.5, 12, 0.044], [10, 33, 9, 10.5, 0.04], [7, 32, 4.5, 9, 0.048], [1, 32, -2, 8.5, 0.048], [-7, 32, -10, 11, 0.048], [-14, 35, -18, 18.5, 0.04]]) lock(fringe, [[a, 54, 0.028], [a, b, 0.021], [(a + c) / 2, (b + d) / 2, 0.02], [c, d, 0.017]], w, 0.012, { tone: 0.9, hairs: 1, n: 8, long: 22, cut: 0.95, shade: 0.9 });
  // The curtains: long locks that swoop over the outer corners of the eyes and flick out, the longer ones over the shorter ones.
  for (const m of [1, -1]) {
    const X = (a) => (m > 0 ? a : -a - 3), sweep = (list, w, o = {}) => lock(fringe, list.map(([a, h, q]) => [X(a), h, q]), w, 0.042, { tone: 0.98, hairs: 3, thin: 1.15, fan: 0.85, cut: 0.94, tip: 0.5, ...o });
    sweep([[12, 55, 0.044], [19, 40, 0.05], [29, 27, 0.054], [41, 18, 0.056], [52, 12, 0.062], [62, 11, 0.076]], 0.042);
    sweep([[20, 57, 0.05], [31, 42, 0.058], [44, 26, 0.062], [56, 13, 0.066], [67, 4, 0.08], [78, 2, 0.104]], 0.054);
    sweep([[29, 60, 0.056], [44, 46, 0.066], [58, 29, 0.07], [70, 12, 0.076], [79, 0, 0.09], [90, -4, 0.114]], 0.058);
    sweep([[41, 63, 0.056], [59, 50, 0.068], [73, 32, 0.074], [82, 13, 0.082], [89, -4, 0.096], [100, -11, 0.12]], 0.06);
    sweep([[54, 67, 0.054], [74, 53, 0.066], [87, 34, 0.075], [94, 13, 0.086], [100, -6, 0.098], [110, -15, 0.122]], 0.06);
    // Locks between them, a little lower, so that no gap opens.
    const low_ = { hairs: 2, shade: 0.86, start: 0.3 };
    sweep([[16, 56, 0.036], [25, 41, 0.042], [37, 27, 0.046], [49, 15, 0.05], [60, 8, 0.064], [69, 7, 0.08]], 0.046, low_);
    sweep([[24, 58, 0.04], [37, 44, 0.047], [51, 28, 0.05], [63, 13, 0.056], [73, 3, 0.072], [83, 0, 0.094]], 0.05, low_);
    sweep([[35, 61, 0.042], [51, 48, 0.05], [66, 31, 0.054], [76, 13, 0.062], [84, -2, 0.078], [94, -7, 0.1]], 0.052, low_);
    sweep([[47, 65, 0.042], [66, 52, 0.05], [80, 33, 0.056], [88, 13, 0.066], [94, -5, 0.082], [105, -13, 0.104]], 0.052, low_);
    // Narrow ones over them.
    const thin = { hairs: 1, n: 8, furrow: 1, start: 0.12 };
    sweep([[16, 56, 0.062], [25, 41.5, 0.07], [37, 27, 0.072], [49, 16, 0.076], [60, 9, 0.088], [69, 8, 0.106]], 0.022, thin);
    sweep([[25, 59, 0.066], [38, 44.5, 0.079], [52, 27.5, 0.083], [64, 11, 0.089], [74, 2, 0.104], [85, 0, 0.126]], 0.024, thin);
    sweep([[35, 62, 0.068], [52, 48, 0.081], [67, 30, 0.087], [77, 11, 0.096], [86, -2, 0.108], [97, -6, 0.132]], 0.024, thin);
    sweep([[48, 66, 0.066], [67, 52, 0.081], [81, 33, 0.088], [89, 12, 0.098], [96, -4, 0.11], [106, -11, 0.136]], 0.023, thin);
  }
  // Below the curtains, beside the cheeks: soft locks that follow the face and flick away from it at the jaw.
  for (const m of [1, -1]) {
    for (let i = 0; i < 11; i++) {
      const l = (k) => luck(i + (m > 0 ? 0 : 40), k), x = i / 10, a = lerp(58, 110, x) + 2 * (l(1) - 0.5), q = lerp(0.036, 0.062, x) + 0.01 * (i % 2), e = -26 - 6 * (i % 2) + 4 * (l(2) - 0.5), flick = lerp(3, 15, smooth(0, 0.5, x)) + 3 * (l(3) - 0.5), away = lerp(0.03, 0.085, smooth(0, 0.4, x));
      lock(sides, [[a - lerp(16, 21, x), 60, 0.034], [a - 2, 37, q], [a + 6, 15, q + 0.012], [a + 6, -5, q + 0.013], [a + 2, e + 11, q + 0.004], [a + 2 + 0.3 * flick, e + 4, q + 0.3 * away], [a + 2 + flick, e + 2, q + away]].map(([d, h, o]) => [m * d, h, o]), 0.05, 0.044, { tone: 0.98, bend: 0.8, hairs: 2, thin: 1.15, cut: 0.95, tip: 0.55, fan: 0.9 });
    }
    for (let i = 0; i < 5; i++) { const l = (k) => luck(i + (m > 0 ? 80 : 120), k), a = 64 + i * 10 + 3 * (l(1) - 0.5), q = 0.068 + 0.004 * i, e = -9 - 12 * l(2); lock(sides, [[a - 18, 59, 0.046], [a - 2, 36, q - 0.006], [a + 5, 14, q], [a + 5, e + 12, q + 0.004], [a + 5, e + 5, q + 0.014], [a + 14, e + 3, q + 0.055]].map(([d, h, o]) => [m * d, h, o]), 0.026, 0.022, { tone: 0.98, bend: 0.8, hairs: 1, n: 8, furrow: 1, start: 0.12, cut: 0.95 }); }
  }
  // The round back, in two layers of different lengths.
  const bulk = (a) => lerp(1.04, 0.86, smooth(20, 90, a)), rim = (a) => lerp(-9, -13, smooth(40, 90, a)), behind = (a, m, w, thick, lift, e, turn, o) => { const d = 180 - m * a, k = bulk(a), s = (x) => 180 - m * a * x; lock(round, [[s(0.9), 72, 0.052 * k + lift], [d - turn * 0.15, 50, 0.07 * k + lift], [d - turn * 0.3, 29, 0.082 * k + lift], [d - turn * 0.2, lerp(29, e, 0.45), 0.084 * k + lift], [d + turn * 0.25, lerp(29, e, 0.77), 0.08 * k + lift * 0.8], [d + turn, e, 0.088 * k + lift * 0.6]], w, thick, { low: 0.036, ...o }); };
  for (const m of [1, -1]) for (const [a, w, e, t] of [[4, 0.05, -5, 4], [13, 0.066, 2, 7], [23, 0.054, -9, 5], [33, 0.07, 0, 8], [43, 0.054, -6, 6], [53, 0.068, 3, 8], [63, 0.054, -8, 6], [73, 0.066, 0, 8], [84, 0.056, -4, 6]]) behind(a, m, w, 0.052, w > 0.06 ? 0.014 : 0, rim(a) + e, -m * t, { hairs: 3, cut: 0.9, tip: 0.42, edges: 0.6, shade: w > 0.06 ? 1.04 : 0.93, fan: 0.8, thin: 1.1 });
  for (const m of [1, -1]) for (let i = 0; i < 6; i++) { const a = 8 + i * 14 + 5 * j(i, m > 0 ? 7 : 8); behind(a, m, 0.026 + 0.008 * luck(i + 20 * m, 11), 0.024, 0.032, rim(a) + 1 + 12 * j(i, m > 0 ? 9 : 10), -m * 7 + 8 * j(i, m > 0 ? 12 : 13), { hairs: 1, n: 8, furrow: 1, start: 0.12, edges: 0.7 }); }
  // Below it the hair at the neck: pointed tips that flick out to both sides.
  for (let i = 0; i < 18; i++) { const a = -84 + i * 9.88, d = 180 + a, s = (Math.sign(Math.round(a)) || 1) * lerp(0.9, 1.4, luck(i, 3)), e = -27 - 7 * (i & 1) - 3 * luck(i + 5) + 4 * smooth(70, 90, Math.abs(a)), q = 0.06 + 0.012 * (i & 1); lock(nape, [[d, 14, q - 0.012], [d - 1.5 * s, 0, q], [d - 2 * s, -12, q - 0.002], [d, e + 9, q - 0.004], [d + 4 * s, e + 3, q + 0.022], [d + 11 * s, e + 2, q + 0.085]], 0.058, 0.044, { hairs: 2, thin: 1.1, first: 0.6, low: 0.03, start: 0.7, n: 10, long: 26, furrow: 2, fan: 0.9, cut: 0.95, tip: 0.66 }); }
  // Single hairs that stand off a little, so that the outline is not smooth.
  for (const i of [0, 1, 2, 3, 4, 5, 6, 17, 18, 19, 20, 21, 22, 23]) { const a = -170 + i * 14.7 + 8 * j(i, 20), front = Math.abs(a) < 45, e = front ? 30 + 12 * j(i, 21) : 8 + 26 * j(i, 21), q = (front ? 0.07 : lerp(0.082, 0.098, smooth(70, 150, Math.abs(a)))) + 0.018 * luck(i, 22), b = 14 * j(i, 23) + 6 * Math.sign(a); lock(wisps, [[a * 0.96, 58, q], [a + b * 0.3, lerp(62, e, 0.5), q + 0.008], [a + b, e, q + 0.026]], 0.0062, 0.005, { hairs: 0, free: true, cut: 1, n: 5, long: 22, tip: 0.8, start: 0.4, ...(front ? { tone: 0.6 } : {}) }); }
  // The little curl.
  const p0 = headAt(...WHORL, 0.045), TO = look === "flamingo" ? 1 : -1;
  for (const [k, w, off] of [[1, 1, 0], [0.93, 0.6, 0.007], [0.86, 0.5, -0.007]]) { const at = [[-0.004, -0.02, -0.01], [0.0, 0.035, -0.006], [0.012, 0.08, 0.012], [0.034, 0.104, 0.046], [0.06, 0.096, 0.086], [0.074, 0.068, 0.114]].map(([x, y, z], i) => V(p0.x + x * k + off * Math.min(1, i / 2), p0.y + y * k * 1.12, p0.z + TO * z * k * 1.15 + off * 0.5)), form = (t) => lerp(0.8, 1, smooth(0, 0.3, t)) * Math.max(0.03, 1 - smooth(0.4, 1, t) ** 1.3); curl.push(coloured(tube(at, { a: (t) => 0.0125 * w * form(t), b: (t) => 0.026 * w * form(t), seg: 36, round: 10, mid: [p0.x + 0.08, p0.y - 0.02, p0.z + TO * 0.03] }), { top: 1, tone: 0.3, shade: 1.4 })); }
  // Plain hair below everything, so that no fur shows between the locks: [side, how low].
  const EDGE = [[-180, -26], [-78, -28], [-72, -16], [-67, 15], [-52, 24], [-38, 36], [-29, 36], [-20, 26], [-4, 24], [8, 28], [14, 38], [20, 43], [34, 35], [50, 24], [65, 15], [70, -16], [76, -28], [180, -26]], lowest = (t) => { const s = round_(t) * DEG; let i = 1; while (i < EDGE.length - 1 && EDGE[i][0] < s) i++; const [a, b] = [EDGE[i - 1], EDGE[i]]; return lerp(a[1], b[1], smooth(a[0], b[0], s)); };
  const under = coloured(panel((u, v) => { const t = u * TAU - Math.PI, h = lerp(90, lowest(t), v), a = Math.abs(t * DEG); return headAt(t * DEG, h, 0.016 + 0.018 * smooth(60, 80, h) + 0.03 * smooth(90, 125, a) * smooth(70, 40, h) * smooth(-24, -4, h) - 0.008 * smooth(0.95, 1, v)); }, 120, 24, { facing: () => mids }), { shade: 0.62, top: 2, edges: 1, glow: 0 }); under.tint = ((f) => (p, u, v) => f(p, 1, v))(under.tint);
  // The star on the fringe: the friends' own star, as a soft raised band.
  const spot = standing(headAt(...STAR.at), headAt(...STAR.at).sub(mids)), on = onHead(headAt(...STAR.at)), lifts = [];
  for (const { g } of fringe) { const P = g.attributes.position; for (let i = 0; i < P.count; i++) { const p = V(0, 0, 0).fromBufferAttribute(P, i), h = onHead(p); if (Math.hypot((h.side - on.side) * Math.cos(on.high / DEG), h.high - on.high) < 11) lifts.push(p.distanceTo(headAt(h.side, h.high)) * Math.sign(p.distanceTo(mids) - headAt(h.side, h.high).distanceTo(mids))); } }
  const lift = lifts.sort((a, b) => a - b)[Math.floor(0.999 * lifts.length)] - 0.0035; K.put("Star", starBand({ ...STAR, on: (x, y, z) => { const c = Math.cos(STAR.turn), q = Math.sin(STAR.turn), h = onHead(V(x * c - y * q, (x * q + y * c) * STAR.tall, 0).applyMatrix4(spot)); return headAt(h.side, h.high, lift + z); } }), STAR.colour);
  // What swings (snow360HairSway.js): the tips at the neck, the locks beside the cheeks and, more than all, the little curl.
  const SOFT = { inward: 0, damping: 6, boost: 0.7, gravity: 4, maxAngle: 0.12, stiffness: 60, breeze: 0.8, tailRoom: -9, backRoom: -9 }, chains = [], chain = (n, line, settings) => chains.push({ name: n, line, settings }) - 1;
  const CURL = chain("Curl", [[0, 0, 0], [0.012, 0.09, 0.013], [0.074, 0.09, 0.13]].map(([x, y, z]) => p0.clone().add(V(x, y, TO * z))), { inward: 0, damping: 3.2, boost: 1.2, gravity: 0, maxAngle: 0.7, stiffness: 90, breeze: 1.4 });
  const S = Object.fromEntries([1, -1].map((m) => [m, chain(`Side${m > 0 ? "R" : "L"}`, [headAt(m * 78, 12, 0.05), headAt(m * 79, -6, 0.05), headAt(m * 82, -22, 0.07)], SOFT)])), B = [-1, 0, 1].map((k, i) => chain(`Back${i}`, [headAt(180 - 48 * k, 2, 0.05), headAt(180 - 48 * k, -16, 0.05), headAt(180 - 48 * k, -34, 0.1)], SOFT));
  const loose = (p) => { const k = smooth(1.36, 1.1, p.y), x = clamp(p.z / 0.42 + 1, 0, 2), i = Math.min(1, Math.floor(x)), f = smooth(0, 1, x - i); return [[B[i], k * (1 - f)], [B[i + 1], k * f]]; };
  own.swing = { name: "Swing", parts: /_Swing/, chains, hold: swinging([...nape.map((s) => [s, loose]), ...sides.map((s) => [s, (p) => [[S[p.z > 0 ? 1 : -1], smooth(1.42, 1.18, p.y)]]]), ...curl.map((s) => [s, (p) => [[CURL, smooth(p0.y - 0.005, p0.y + 0.03, p.y)]]])]) };
  const hair = await fabric("crimson-ribbon/hair.webp", { wide: 0.25, size: 512, colour: [0.97, 0.97, 0.97], own: 0, deep: 2.3, high: 0.003, full: { high: 0.4, size: 448, gloss: 1, dark: 0.3 } }), SHINE = { rough: 0.5, sheen: 0.08, sheenColor: L.sheen, coat: 0.05, shine: 1, ...(look === "pearl" ? { rough: 0.38, foil: { shift: 0.12, shine: 0.4 } } : {}) };
  const front_ = light(clad(hair, [...round, ...fringe]), 0.56, 0.0035), loose_ = [...light([...clad(hair, [...nape, ...sides]), ...clad(hair, curl, { turn: true })], 0.56, 0.0035)], base = light(clad(hair, [under]), 0.4), few = light(clad(hair, wisps), 0.7, 0.004), dim = covered([...front_, ...loose_, ...base], mids);
  for (const s of [...front_, ...loose_, ...base]) { const f = s.tint, least = loose_.includes(s) ? 0.6 : 0.48; s.tint = (p, u, v) => { const k = dim(p); const c0 = f(p, u, v), c1 = c0.map((c) => c ** lerp(1.45, 1, k) * lerp(least, 1, k)); return L.dusk ? mix(c1, L.dusk.map((c) => c * (0.25 + 0.75 * Math.max(...c1))), 0.75 * (1 - k)) : c1; }; } // warm shadows for hair that would turn brown
  return { Star: { art: smoothArt, rough: 0.75, sheen: 0.1, shine: 0.8 }, extra: { [`${name}_Hair`]: { ...SHINE, art: hair, shapes: [...base, ...front_, ...few] }, [`${name}_SwingHair`]: { ...SHINE, art: hair, shapes: loose_ } } };
});

/** A colour that depends on the place, for a shape that was moved by these frames. */
const inOwn = (tint, ...frames) => { const inv = frames.slice(1).reduce((m, f) => f.clone().multiply(m), frames[0].clone()).invert(); return (p, u, v) => tint(p.clone().applyMatrix4(inv), u, v); };

// ================================================================ chunky sneakers with a clear sole in which small things float
item("sneakers", "shoes", async (look, K, own) => {
  const { L, put: add } = K, GROUND = -0.085, HIGH = 0.122, bows = []; own.still = [];
  for (const s of [1, -1]) {
    const place = new THREE.Matrix4().makeTranslation(0.265, 0, s * 0.272).multiply(new THREE.Matrix4().makeRotationY(s * -0.07)), put = (to, q, colour) => add(to, [q].flat(9).map((x) => moved(x, place)), colour), mid = (p) => V(0.03, p.y, 0), MID = [0.03, 0.1, 0];
    const out = (t) => { const c = Math.cos(t), n = Math.sin(t); return [0.078 + Math.sign(c) * Math.abs(c) ** 0.84 * 0.332, Math.sign(n) * Math.abs(n) ** 0.88 * 0.218 * (1 + 0.04 * c)]; }, ankle = (t) => [0.012 + Math.cos(t) * 0.268, Math.sin(t) * 0.226], back = (t) => smooth(80, 160, side(t));
    // The upper runs from the sole (v = 0) to the ankle (1), highest at the heel and at the tongue, lower at the sides.
    const at = (t, v, off = 0) => { const a = out(t), b = ankle(t), w = clamp(v) ** 2, more = Math.sin(Math.PI * clamp(v * 1.12)) * 0.024 + off, x = a[0] + (b[0] - a[0]) * w, z = a[1] + (b[1] - a[1]) * w, d = Math.hypot(x - 0.03, z), rise = 1 + 0.24 * smooth(110, 170, side(t)) + 0.12 * smooth(60, 20, side(t)); return V(x + ((x - 0.03) / d) * more, 0.034 + HIGH * rise * Math.sign(v) * Math.abs(v) ** 0.86, z + (z / d) * more); };
    { const inv = place.clone().invert(); own.still.push({ name: s > 0 ? "ToeR" : "ToeL", bone: s > 0 ? "Bone_002" : "Bone_005", at: V(0.3, 0.05, 0).applyMatrix4(place), share: (p) => { if (p.z * s < 0) return 0; const q = p.clone().applyMatrix4(inv); return smooth(0.12, 0.4, q.x) * smooth(0.17, 0.15, q.y); } }); } // the toe keeps its shape when the shin leans over it
    put("Upper", panel((u, v) => at(u * TAU + Math.PI, lerp(0.99, 0, v)), 88, 15, { facing: mid }));
    const lens = (e) => Math.sqrt(clamp(e)), patch = (to, f, nu, nv, off, thick) => put(to, panel((u, v) => { const [t, h] = f(u, 1 - v), e = lens(8 * Math.min(u, 1 - u, v * 0.9 + 0.02, 1 - v)); return at(t, h, off + thick * e); }, nu, nv, { facing: mid }));
    const cap = (t) => 0.06 + 0.32 * Math.max(0, Math.cos(Math.min(1.5, (side(t) / DEG) * 1.04))) ** 0.55;
    patch("Panel", (u, v) => { const t = lerp(-1.5, 1.5, u); return [t, lerp(-0.03, cap(t), v)]; }, 50, 10, 0.004, 0.009);
    for (const m of [1, -1]) patch("Panel", (u, v) => [m * lerp(lerp(0.3, 0.36, v), lerp(1.0, 0.72, v), u), lerp(0.46 - 0.12 * u, 0.985, v)], 14, 18, 0.0055, 0.009); // where the laces go through
    patch("Panel", (u, v) => { const t = Math.PI + lerp(-0.85, 0.85, u); return [t, lerp(-0.03, 0.36 + 0.42 * Math.sin(Math.PI * u) ** 0.7, v)]; }, 34, 10, 0.0065, 0.011);
    // A padded collar, a high rounded tongue, and a loop at the heel to pull the shoe on.
    put("Lining", tube(Array.from({ length: 48 }, (_, i) => at((i / 48) * TAU, 1, -0.005)), { closed: true, a: 0.0175, b: 0.0205, mid: [0.03, 0.17, 0], seg: 84, round: 12 }));
    const flap = (u, v) => { const k = lerp(0.42, 1.3, v), top = Math.sqrt(Math.max(0.03, 1 - smooth(0.78, 1, v) ** 2.4)), x = (2 * u - 1) * lerp(0.42, 0.38, v) * top, e = lens(7 * Math.min(u, 1 - u, 1 - v + 0.02)); return at(x, Math.min(k, 1), 0.007 + 0.017 * e).add(V(0.055 * Math.max(0, k - 1), Math.max(0, k - 1) * 0.2, 0)); }; put("Tongue", panel((u, v) => flap(u, 1 - v), 24, 20, { facing: mid }));
    const B1 = at(Math.PI, 1, 0.006); put("Tab", tube([at(Math.PI, 0.42, 0.004), at(Math.PI, 0.52, 0.016), at(Math.PI, 0.7, 0.014), B1.clone().add(V(-0.016, 0.012, 0)), B1.clone().add(V(-0.028, 0.044, 0)), B1.clone().add(V(-0.016, 0.06, 0)), B1.clone().add(V(-0.001, 0.04, 0)), B1.clone().add(V(0.008, 0.01, 0))], { a: 0.0036, b: 0.023, mid: MID, seg: 36, round: 10, flat: 3 }));
    // Laces crossed five times over the tongue, and a big bow.
    const rows = [0.44, 0.56, 0.68, 0.8, 0.92], wide = (v) => 0.33 + 0.06 * v; for (let k = 0; k < rows.length; k++) for (const m of k ? [1, -1] : [1]) { const v0 = rows[Math.max(0, k - 1)], v1 = rows[k]; put("Lace", tube(Array.from({ length: 13 }, (_, i) => { const q = (i - 6) / 6, v = lerp(v0, v1, i / 12); return at(m * q * wide(v), v, 0.01 + (0.021 + 0.004 * m) * (1 - q ** 4)); }), { a: 0.0056, b: 0.0072, seg: 24, round: 8, mid: [-0.2, -0.2, 0] })); }
    for (const v of rows) for (const m of [1, -1]) put("Eyelet", moved(cushion((t) => [0.0125 * Math.cos(t * TAU), 0.0125 * Math.sin(t * TAU)], 0.005, { around: 18, rings: 3, back: 0.2 }), (() => { const p = at(m * wide(v) * 1.04, v, 0.0135), n = p.clone().sub(at(m * wide(v) * 1.04, v, -0.01)).normalize(); return standing(p, n); })()), L.eyelet);
    { const was = K.parts.Lace.length, knot = standing(at(0, 0.9, 0.044), [0.78, 0.62, 0]); for (const m of [1, -1]) put("Lace", [moved(tube(Array.from({ length: 16 }, (_, i) => { const t = (i / 16) * TAU, x = 0.074 * (1 - Math.cos(t)); return [m * x, 0.036 * Math.sin(t) * (1.25 - Math.cos(t)) * 0.75 - 0.18 * x, 0.014 + 0.018 * Math.sin(t / 2)]; }), { closed: true, a: 0.0056, b: 0.0066, seg: 44, round: 8 }), knot), moved(tube([[0, 0, 0.012], [m * 0.028, -0.034, 0.022], [m * 0.056, -0.078, 0.014], [m * 0.072, -0.116, 0.0]], { a: 0.0054, b: 0.0062, seg: 18, round: 8 }), knot)]); put("Lace", moved(cushion(rounded([[-0.013, -0.014], [0.013, -0.014], [0.013, 0.014], [-0.013, 0.014]], 0.3), 0.02, { around: 20, rings: 4 }), knot)); bows.push(...K.parts.Lace.slice(was)); }
    // The sole: thick at the heel, a dip below the arch, thick again below the toes. Outside clear gel, inside a coloured sea, and between them the small things.
    const heel = (t) => 0.05 * back(t), ground = (t, k, y) => { const q = out(t), w = (k + heel(t) * smooth(0.6, 0.95, k)) * (1 - 0.05 * smooth(0.5, 0.95, k) * Math.exp(-(((side(t) - 98) / 20) ** 2))); return V(0.078 + (q[0] - 0.078) * w, y, q[1] * w); }, top = (t) => 0.048 + 0.03 * back(t) - 0.012 * Math.exp(-(((side(t) - 95) / 26) ** 2)), floor = (t) => GROUND + 0.012 * smooth(28, 0, side(t)) + 0.012 * Math.exp(-(((side(t) - 95) / 24) ** 2));
    const block = (lo, hi, r, grow, [from, to, rows] = [0, 1, 20], lip = 0) => panel((u, w) => { const v = lerp(from, to, w), t = u * TAU, a = lo(t), b = hi(t), form = [[0, a], [0.6, a], [0.93, a + r * 0.06], [0.985, a + r * 0.4], ...(lip ? [[1.008, a + r * 0.75], [1.012, a + r * 1.15], [1.002, a + r * 1.5], [0.996, a + r * 1.75], [1.006, a + r * 2.1]] : [[1.006, a + r]]), ...(lip ? [[1.022, lerp(a, b, 0.5)], [1.024, lerp(a, b, 0.6)], [1.014, lerp(a, b, 0.76)], [0.994, b - r * 0.7], [0.972, b - r * 0.25]] : [[1.02, (a + b) / 2], [1.004, b - r], [0.98, b - r * 0.35]]), [0.93, b - r * 0.04], [0.7, b], [0, b]], x = v * (form.length - 1), i = Math.min(form.length - 2, Math.floor(x)), f = x - i; return ground(t, lerp(form[i][0], form[i + 1][0], f) * grow, lerp(form[i][1], form[i + 1][1], f)); }, 150, rows, { facing: () => V(0.078, 0, 0) });
    const sea_ = [(t) => floor(t) + 0.014, (t) => top(t) - 0.008, 0.02, 0.925], inner = block(...sea_, [0.25, 1, 15]); const way = [0]; for (let i = 1; i <= 360; i++) { const p = out(((i - 1) / 360) * TAU), q = out((i / 360) * TAU); way.push(way[i - 1] + Math.hypot(p[0] - q[0], p[1] - q[1])); } const seaU = (t) => { const x = clamp((t / TAU) * 360, 0, 360), i = Math.min(359, Math.floor(x)); return ((s > 0 ? -2 : 2) * lerp(way[i], way[i + 1], x - i)) / way[360]; }; // the strip runs round the shoe twice, without being stretched; on the outer sides everything swims towards the toes
    for (let i = 0; i < inner.uv.length; i += 2) { const p = V(0, 0, 0).fromBufferAttribute(inner.g.attributes.position, i / 2); const y = p.y, h = smooth(0.0, -0.25, p.applyMatrix4(place.clone().invert()).x); inner.uv[i] = seaU(inner.pat[i] * TAU); inner.uv[i + 1] = clamp((0.036 + 0.031 * h - y) / (0.122 + 0.022 * h), 0.004, 0.996); }
    if (look === "pearl") put("Sea", inner, (p) => mix(ink("#7a2fc4"), ink("#f25cb4"), smooth(-0.08, 0.05, p.y))); else put("Sea", inner);
    { // From below (in jumps, when climbing or upside down) there is a picture in the clear sole, toes up; both shoes together make one.
      const under = block(...sea_, [0, 0.256, 6]); for (let i = 0; i < under.uv.length; i += 2) { const p = V(0, 0, 0).fromBufferAttribute(under.g.attributes.position, i / 2); under.uv[i] = clamp((s > 0 ? 0.25 : 0.75) - (0.5 * p.z) / 0.45, 0.002, 0.998); under.uv[i + 1] = clamp((0.078 + 0.335 - p.x) / 0.67, 0.002, 0.998); } put("Sole", under);
    }
    for (let i = 0; i < 30; i++) { const t = ((i + 0.6 * luck(i)) / 30) * TAU, y = lerp(floor(t) + 0.03, top(t) - 0.024, luck(i, 3)), r = 0.0045 + 0.0095 * luck(i, 5) ** 2; put("Bubbles", puffs([[ground(t, 1.012 + 0.03 * luck(i, 8), y).toArray(), r]], { detail: 2 }), L.bits[i % L.bits.length]); } // air; drawn before the gel round it
    if (look === "pearl") for (let i = 0; i < 170; i++) { // golden flakes, each one lies differently
      const t = ((i + luck(i)) / 170) * TAU, y = lerp(floor(t) + 0.022, top(t) - 0.02, luck(i, 3) ** 1.3), r = 0.002 + 0.0034 * luck(i, 5), k = 6, at_ = standing(ground(t, 0.97 + 0.08 * luck(i, 8), y), [luck(i, 2) - 0.5 + 1.2 * Math.cos(t), luck(i, 4) - 0.5, luck(i, 6) - 0.5 + 1.2 * Math.sin(t)], { turn: 6 * luck(i, 9) });
      put("Flakes", moved(cushion((a) => [r * Math.cos(a * TAU), r * Math.sin(a * TAU)], 0.0006, { around: k, rings: 1, back: 1 }), at_), ["#f0a818", "#d98a10", "#ffc84a"][i % 3]);
    }
    put("Rim", block((t) => floor(t) + 0.0035, (t) => floor(t) + 0.03, 0.011, 1.062, [0.1, 1, 14]), L.clear[0]); // coloured gel in the lip
    put("Shell", block(floor, top, 0.02, 1.09, [0, 1, 34], 1), (p) => mix(L.clear[0], L.clear[1], smooth(GROUND + 0.02, 0.07, p.y))); // its colour, from the ground up
    // What floats in the gel, all round the shoe: each thing stands upright and looks outwards.
    const N = 11, kinds = { dolphin: [["d1", 0.108], ["d2", 0.1]], flamingo: [["f", 0.1], ["l", 0.066]], pearl: [["s", 0.088], ["st", 0.086], ["s2", 0.082], ["p", 0.036]] }[look], KIND = { d1: () => dolphin("#ff2f9c"), d2: () => dolphin("#06b4e4"), f: flamingo, l: lemon, s: () => scallop("#ff5fae", "#ffe6dc"), s2: () => scallop("#9a62ee", "#f4e2ff"), st: () => starfish("#ff9d10"), p: () => [Object.assign(pearl(0.5)[0], { tint: (p) => mix(ink("#e27cc4"), ink("#fff4ee"), smooth(-0.4, 0.8, p.y + 0.6 * p.z)) })] };
    for (let i = 0; i < N; i++) {
      const t = ((i + 0.2 + 0.25 * luck(i, 2)) / N) * TAU, [kind, size] = kinds[i % kinds.length], y = lerp(floor(t) + 0.034 + 0.3 * size, top(t) - 0.018 - 0.3 * size, 0.3 + 0.4 * luck(i, 3)), p = ground(t, 0.995 + 0.035 * luck(i, 7), y), n = ground(t + 0.03, 1, y).sub(ground(t - 0.03, 1, y)).cross(V(0, 1, 0)).normalize(); if (n.dot(V(p.x - 0.078, 0, p.z)) < 0) n.negate();
      const frame = standing(p, n, { turn: 0.5 * (luck(i, 4) - 0.5) }).multiply(new THREE.Matrix4().makeScale(size, size, size * 0.42)); add("Bits", KIND[kind]().map((x) => { const { tint, pat } = x; const y_ = moved(moved(x, frame), place); return tint ? Object.assign(y_, { tint: inOwn(tint, frame, place) }) : y_; }));
    }
    put("Edge", tube(Array.from({ length: 90 }, (_, i) => { const t = (i / 90) * TAU; return ground(t, 1.075, top(t) + 0.002); }), { closed: true, a: 0.0078, b: 0.0078, mid: [0.078, 0, 0], seg: 150, round: 9 }), L.edge);
  }
  { const isBow = stays(bows, K.parts.Lace.filter((x) => !bows.includes(x))); own.asOne = (p, m) => (/_Lace$/.test(m) && isBow(p) ? (p.z > 0 ? "BowR" : "BowL") : null); } // each bow keeps its shape
  const cloth = (c, wide = 0.2) => fabric("floating-bubblegum/nubuck.webp", { wide, size: 256, colour: ink(c), own: 0, deep: 0.5, high: 0.001 }), knit = (c, wide = 0.1) => fabric("floating-bubblegum/rib.webp", { wide, size: 256, colour: ink(c), own: 0, deep: 0.7, high: 0.003, bumpy: 192 });
  const mesh = (c) => fabric("daydream-sports/cyber-mesh.webp", { wide: 0.06, size: 256, colour: ink(c), own: 0, deep: 0.9, high: 0.003, full: { high: 0.6, size: 256, dark: 0.6 } }), canvas = (c) => fabric("floating-bubblegum/canvas.webp", { wide: 0.14, size: 320, colour: ink(c), own: 0, deep: 0.9, high: 0.0024, full: { high: 0.5, size: 256, dark: 0.4 } }), towel = (c) => fabric("floating-bubblegum/fleece.webp", { wide: 0.1, size: 320, colour: ink(c), own: 0, deep: 1, high: 0.006, full: { high: 0.8, size: 256, dark: 0.6 } });
  const leather = async (o) => ({ rough: 0.34, coat: 0.45, shine: 1.9, foil: { shift: 0.2, shine: 0.55 }, art: await fabric(`${OUT}pearl-leather.webp`, { wide: 0.42, size: 384, own: 1, deep: 1, high: 0.0006, quality: 80, bumpy: 192, ...o }), lay: true });
  const parts = {
    dolphin: async () => ({ Upper: { rough: 0.6, sheen: 0.2, art: await mesh("#25bcd4"), lay: { even: true } }, Panel: await leather({ own: 0.25, colour: ink("#ff5cae") }), Tongue: { rough: 0.6, sheen: 0.2, art: await mesh("#25bcd4"), lay: true } }),
    flamingo: async () => ({ Upper: { rough: 0.85, art: await canvas("#f6f0ea"), lay: { even: true } }, Panel: { rough: 0.85, sheen: 0.2, art: await canvas("#e6106e"), lay: true }, Tongue: { rough: 0.85, sheen: 0.2, art: await canvas("#e6106e"), lay: true } }),
    pearl: async () => ({ Upper: { rough: 0.4, coat: 0.3, shine: 2, foil: { shift: 0.45, shine: 0.75 }, art: await fabric(`${OUT}scales.webp`, { wide: 0.2, size: 384, own: 1, deep: 1, high: 0.003, quality: 82, full: { high: 0.7, size: 320, dark: 0.4 } }), lay: { even: true } }, Panel: await leather({ own: 0.9, colour: ink("#d9a0e8") }), Tongue: await leather({ own: 0.9, colour: ink("#d9a0e8") }) }),
  }[look], own_ = await parts();
  const sea = look === "pearl" ? { rough: 0.25, coat: 0.3, glow: 0.1, foil: { shift: 0.4, shine: 0.6 }, art: smoothArt, share: 0.5, gel: { core: 1, bright: 0.5 } } : { rough: 0.3, coat: 0.2, glow: 0.1, gel: { core: 1, bright: 0.5, deep: 0.02 }, art: await printed(file(look, "sea"), "floating-bubblegum/patent.webp", { tile: 1, across: 1, size: 1024, deep: 0, high: 0, bright: look === "dolphin" ? 0.68 : 0.54, quality: 82, bumpy: 64 }), share: 0.6, edges: true };
  const sole = { rough: 0.3, coat: 0.2, glow: 0.08, art: await printed(file(look, "soles"), "floating-bubblegum/patent.webp", { tile: 1, across: 1, size: 640, deep: 0, high: 0, bright: look === "pearl" ? 0.62 : 0.55, quality: 80, bumpy: 64 }) };
  for (const k of ["Upper", "Panel"]) Object.assign(own_[k], { share: 0.7, error: 0.004 });
  return { ...own_, Lining: { rough: 0.9, sheen: 0.4, art: look === "flamingo" ? await towel(L.shoeLining) : await knit(L.shoeLining), lay: true, share: 0.7 }, Tab: { rough: 0.7, art: await knit(L.tab, 0.06), lay: { turn: true } }, Lace: { ...(look === "pearl" ? GOLD : { rough: 0.85, sheen: 0.3 }), art: await knit(L.lace, 0.05), lay: { turn: true }, share: 0.6 }, Eyelet: { ...GLOSS, art: smoothArt }, Edge: { ...(look === "pearl" ? GOLD : { rough: 0.4, coat: 0.3 }), art: smoothArt, share: 0.6 }, Sea: sea, Sole: sole, ...(look === "pearl" ? { Flakes: { ...GOLD, art: smoothArt } } : {}), Bits: { rough: 0.22, coat: 0.6, shine: 1.6, glow: 0.05, art: smoothArt, share: 0.55, error: 0.004 }, Bubbles: { rough: 0.08, solid: 0.2, gel: { thick: 0.12, bright: 2.6, order: -1 }, art: smoothArt }, Rim: { rough: 0.1, solid: 0.2, gel: { thick: 0.42, bright: 0.35, order: -1 }, art: smoothArt, share: 0.5 }, Shell: { rough: 0.08, shine: 1, solid: 0.15, gel: { thick: 0.12, bright: 1.15 }, art: smoothArt, share: 0.6 } };
});

await makeItems(ITEMS);
