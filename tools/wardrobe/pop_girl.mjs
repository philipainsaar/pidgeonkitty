// The Pink Graffiti Pop Girl outfit as loose items, after the user's own model (Pink_Graffiti_Pop_Girl.blend), in three looks. Run in the repo root:
//
//   node tools/wardrobe/pop_girl.mjs [popgirl-art-jacket ...] [--out <folder>]
//
// art: Pop Art Splash (glossy raised comic print on satin), stage: Pop Star Stage (real sequins, clear sleeves, light tubes), tuft: Tufted Graffiti (tufted wool).
// Each look has a cropped zip jacket with a stand-up collar, short shorts, slippers, long straight hair, sunglasses that sit on the hair, two leaf-shaped hair
// clips and a ball to play with in the right paw (a basketball, a football with stars, a tennis ball). The sunglasses are worn up or over the eyes: components/snow360Goggles.js.
// The pictures are laid out by from_model/pop_prints.py. Afterwards: measure_room.mjs, fit.mjs and publish.mjs.
import "../character/control_rig/quiet.mjs";
import { MeshBVH } from "three-mesh-bvh";
import sharp from "sharp"; // comes with Next.js
import { C, DEG, HEAD, TAU, band, clad, clamp, cord, even, fabric, headAt, lerp, light, makeItems, neckline, onHead, panel, torso } from "./outfit_kit.mjs";
import { ball, ballArt, fuzz } from "./ball_cloth.mjs";
import { ridge, widePants } from "./draped_shapes.mjs";
import { airOf, laidOn, lit, pureGlass } from "./daydream_shapes.mjs";
import { SLEEVE, onCloth, side, swinging } from "./foil_shapes.mjs";
import { traced } from "./plate_shapes.mjs";
import { facets, gem, heartCorners, luck, ovalCorners, ramp, setting } from "./prism_shapes.mjs";
import { puffPrint } from "./puff_print.mjs";
import { sequined } from "./sequin_cloth.mjs";
import { looks, stitches, tinted } from "./sewn_shapes.mjs";
import { SMALL, boxed, emblem, rounds } from "./small_cloth.mjs";
import { SCALE, THREE, V, cushion, fromRest, heartOutline, ink, mix, moved, noise, puffs, rounded, smooth, standing, starOutline, toRest, tube } from "./soft_shapes.mjs";
import { onHeadShape } from "../../components/snow360HeadShape.js";

const OUT = "pink-graffiti-pop-girl/", BUBBLE = "floating-bubblegum/", WHITE = [1, 1, 1], round_ = (t) => Math.atan2(Math.sin(t), Math.cos(t)), grey = (k) => [k, k, k], bump = (x, w) => Math.exp(-((x / w) ** 2));
const steps = (...list) => (x) => { const l = list.map(([k, c]) => [k, ink(c)]); let i = 1; while (i < l.length - 1 && l[i][0] < x) i++; return mix(l[i - 1][1], l[i][1], smooth(0, 1, clamp((x - l[i - 1][0]) / (l[i][0] - l[i - 1][0])))); };
const LOOKS = {
  art: { name: "PopgirlArt", stripes: ["#12b4cc", "#ffd000", "#12b4cc"], seam: "#d80a78", thread: "#ff9ccc", zip: "#ffb91e", tape: "#c8086e", waist: "#e4006c", hem: "#ffb800",
    hair: steps([0, "#e60a7c"], [0.6, "#ee1488"], [0.76, "#8a78c8"], [0.88, "#10b8cc"], [1, "#12c4d2"]), glow: ink("#ff8cc8"), streak: steps([0, "#ffa800"], [0.75, "#ffc000"], [1, "#ffcc14"]), frame: "#e00a1e", lens: "#ffb400", lining: "#ffc81e", sole: "#12b4cc" },
  stage: { name: "PopgirlStage", stripes: ["#b0005e", "#b0005e", "#b0005e"], seam: "#b0005e", thread: "#ffd277", zip: "#ffb428", tape: "#8c0a54", waist: "#b0005e", hem: "#5a12c8",
    hair: steps([0, "#b4066a"], [0.45, "#b80c86"], [0.68, "#7a22c4"], [0.86, "#2c3cdc"], [1, "#1e5cf0"]), glow: ink("#ff7ac8"), frame: "#ff7ac4", lens: null, lining: "#8c0a54", sole: "#ff9ad2" },
  tuft: { name: "PopgirlTuft", stripes: ["#1636cc", "#1636cc", "#1636cc"], seam: "#e8148a", thread: "#6f8cff", zip: "#ff7a0a", tape: "#e85a00", waist: "#f0288c", hem: "#1636cc",
    hair: steps([0, "#f03a96"], [0.5, "#f8429a"], [0.7, "#ff7a28"], [0.86, "#d8c010"], [1, "#8cd014"]), glow: ink("#ffa6d2"), frame: null, lens: "#0a5cd8", lining: "#f0148c", sole: "#1636cc" },
};
const file = (look, part) => `${OUT}${look}-${part}.webp`;
// ---- materials
const GLOSS = { rough: 0.22, coat: 0.6, shine: 1.9, foil: { shift: 0.03, shine: 0.25 } }, GOLD = { rough: 0.32, coat: 0.15, shine: 1.6, metal: 0.8, foil: { shift: 0.02, shine: 0.3 } }, CRYSTAL = { rough: 0.1, coat: 0.7, shine: 2.4, glow: 0.1, foil: { shift: 0.35, shine: 0.7 } };
const THREAD = { art: await SMALL.thread(), lay: "box", rough: 0.55, sheen: 0.2 }, PILE = { shells: 9, length: 0.02, hair: 0.0125, droop: 0.12, curl: 0.35, root: 0.66, vary: 0.1, full: 0.62 };
const rib = (more = {}) => fabric(`${BUBBLE}rib.webp`, { wide: 0.115, size: 384, colour: WHITE, own: 0, deep: 0.95, high: 0.0042, quality: 78, bumpy: 320, full: { high: 0.7, size: 320, dark: 0.45 }, ...more });
const satin = (more = {}) => fabric("crimson-ribbon/satin.webp", { wide: 0.1, size: 256, colour: WHITE, own: 0, deep: 1, high: 0.0012, full: { high: 0.3, size: 256, gloss: 0.8 }, ...more });
const SATIN = { rough: 0.44, coat: 0.12, shine: 1.4, foil: { shift: 0.03, shine: 0.22 } }, KNIT = { rough: 0.85, sheen: 0.22 };
const goldSequins = (tile = 0.2, r = 0.0095) => sequined({ colours: ["#b86c06", "#eca81c", "#ffe48a"], tile, size: 448, r, tilt: 0.24, metal: 0.5, gloss: 0.2, bumpy: 448, seed: 3 }), SEQUIN = { rough: 0.34, coat: 0.1, shine: 1.5, relief: 1.25, glow: 0.07, foil: { shift: 0.03, shine: 0.36 } };
/** What the printed cloth of each look is. */
const CLOTH = {
  art: async (part, tile, bands) => ({ rough: part === "jacket" ? 0.72 : 0.8, coat: part === "jacket" ? 0.04 : 0, shine: part === "jacket" ? 1.05 : 0.4, ...(part === "jacket" ? {} : { glow: 0.16 }), relief: 1.1, foil: { shift: 0.03, shine: part === "jacket" ? 0.1 : 0.02 }, art: await puffPrint(file("art", part), { tile, bands, cloth: part === "jacket" ? 0.56 : 0.8, gloss: 0.22, threads: part === "jacket" ? 0.0005 : 0.0016, edge: 0.0048, puff: 0.0075, bright: 0.86, rich: 1.3, pink: 1.35, strong: 0.86 }) }),
  stage: async (part, tile, bands) => (part === "jacket" ? { ...SEQUIN, shine: 0.95, foil: { shift: 0.05, shine: 0.2 }, glow: 0.1, art: await sequined({ file: file("stage", part), tile, bands, r: 0.0098, tilt: 0.24, vary: 0.4, bright: 0.95, rich: 1.35, metal: 0.5, gloss: 0.45, flash: 0.012 }) } : { rough: 0.4, coat: 0.18, shine: 1.5, foil: { shift: 0.16, shine: 0.45 }, art: await puffPrint(file("stage", part), { tile, bands, cloth: 0.48, gloss: 0.4, threads: 0.0004, edge: 0, puff: 0, bright: 0.9, rich: 1.3 }) }),
  tuft: async (part, tile, bands) => ({ rough: 0.95, coat: 0, shine: 0.9, relief: 1.25, art: await puffPrint(file("tuft", part), { tile, bands, raised: file("tuft", `${part}-raised`), cloth: 0.96, gloss: 0.9, threads: part === "jacket" ? 0.006 : 0.003, stitch: 0.006, coarse: 6, edge: 0.0062, puff: 0.011, bright: 0.86, rich: 1.36, pink: 1.35, strong: 0.84, dark: 0.35, quality: 76, bumpQuality: 60 }) }),
};
// ---- laying the pictures on the cloth
/** The lengths along the rows (from the column `from`, right of it positive) and up the columns (from the last row) of a panel. */
function lengths(s, nu, nv, from = 0) {
  const P = s.g.attributes.position, at = (i, j) => V(0, 0, 0).fromBufferAttribute(P, i * (nv + 1) + j), across = new Float32Array(P.count), up = new Float32Array(P.count);
  for (let j = 0; j <= nv; j++) for (const step of [1, -1]) for (let i = from + step, far = 0; i >= 0 && i <= nu; i += step) { far += at(i, j).distanceTo(at(i - step, j)); across[i * (nv + 1) + j] = step * far; }
  for (let i = 0; i <= nu; i++) for (let j = nv - 1, far = 0; j >= 0; j--) { far += at(i, j).distanceTo(at(i, j + 1)); up[i * (nv + 1) + j] = far; }
  return { across, up };
}
/** The same lengths without what single folds add to them, so that straight ribs stay straight: how far along each column lies, times an even width of the rows. */
function evenly(across, nu, nv, from) {
  const end = from ? 0 : nu, W = Array.from({ length: nv + 1 }, (_, j) => Math.abs(across[end * (nv + 1) + j])), wide = W.map((_, j) => { let a = 0, b = 0; W.forEach((x, k) => { const q = Math.exp(-(((k - j) / 9) ** 2)); a += q * x; b += q; }); return a / b; }), out = new Float32Array(across.length);
  for (let i = 0; i <= nu; i++) { let part = 0; for (let j = 0; j <= nv; j++) part += Math.abs(across[i * (nv + 1) + j]) / Math.max(1e-6, W[j]) / (nv + 1); for (let j = 0; j <= nv; j++) out[i * (nv + 1) + j] = part * wide[j]; }
  return out;
}
/** A place on a band of the picture, 0 to 1 both ways. Beyond its sides the plain cloth of the outermost `calm` of the picture goes on (to and fro), above it the topmost strip in the same way. */
const beyond = (x, calm) => { if (x >= 0 && x <= 1) return x; const far = (x < 0 ? -x : x - 1) % (2 * calm), k = far > calm ? 2 * calm - far : far; return x < 0 ? k : 1 - k; }, onBand = ([v0, v1], x, y, calm = 1, top = 0.045) => [clamp(beyond(x, calm), 0.002, 0.998), lerp(v0, v1, clamp(beyond(y, top), 0.006, 0.994))];
/** The glossy comic heart of the shorts as a badge: red, or in another colour. */
const comicHeart = (colour) => emblem(file("art", "heart"), colour ? { colour: ([r, g, b]) => { const w = clamp(Math.min(g, b) * 1.3), k = clamp((r - 0.35) / 0.55), c = ink(colour); return c.map((v) => lerp(v * lerp(0.42, 1, k), 1, w)); } } : { bright: 0.92 });
/** Collects the shapes of one item by what they are made of. */
function pieces(look) { const L = LOOKS[look], parts = {}, put = (to, s, colour) => { const list = [s].flat(9).filter(Boolean); if (colour) tinted(list, typeof colour === "string" ? ink(colour) : colour); (parts[to] ||= []).push(...list); return list; }; return { L, parts, put, sew: (at, o = {}) => put("Thread", stitches(at, { pitch: 0.0215, long: 0.7, r: 0.0023, off: 0.0009, colour: ink(L.thread), ...o })) }; }
const ITEMS = {};
/** One item in all three looks: make(look, K, item) returns { part: material without its shapes }; parts of K without one get what is usual for them. */
function item(id, slot, make, more = {}) {
  for (const look of Object.keys(LOOKS)) {
    const name = `${LOOKS[look].name}${id.replace(/(^|-)(.)/g, (_, a, c) => c.toUpperCase())}`;
    ITEMS[slot === "held" ? `held/held-popgirl-${look}-${id}` : `popgirl-${look}-${id}`] = { slot, node: name, ...more, async make() {
      const K = pieces(look), own = (await make(look, K, this, name)) || {}, M = {}, usual = { Thread: THREAD, Gloss: { ...GLOSS, art: await SMALL.leather(), lay: true }, Gold: { ...GOLD, art: await SMALL.gold(), lay: true, share: 0.6, error: 0.003 }, Stones: { ...CRYSTAL, art: await SMALL.light(), lay: "box" } };
      for (const [part, shapes] of Object.entries(K.parts)) {
        const m = own[part] || usual[part]; if (!m) throw new Error(`${name}: what is ${part} made of?`);
        const { share, error = 0.003, edges = false, lay, ...material } = m; if (lay === "box") boxed(material.art, shapes); else if (lay) clad(material.art, shapes, lay === true ? {} : lay); if (share) light(shapes, share, error, edges); M[`${name}_${part}`] = { ...material, shapes };
      }
      return { ...M, ...own.extra };
    } };
  }
}
/** A surface f(a, b) with the way it looks, away from middle(p). */
const surfaceOf = (f, middle, e = 0.004) => { const n = looks(f, middle, e); return (a, b, off = 0) => { const k = n(a, b); return { p: f(a, b).addScaledVector(k, off), n: k }; }; };
/** A small round crystal with a flat top; each one reflects something else. */
function stone({ p, n }, r, id, tones = [ink("#ffffff"), ink("#ffd0ec"), ink("#b9c4f2"), ink("#8f86c8")]) {
  const at = standing(p, n, Math.abs(n.y) > 0.98 ? { up: [1, 0, 0.1] } : {}), N = 8, w = (i, q, z) => V(q * r * Math.cos((i / N) * TAU), q * r * Math.sin((i / N) * TAU), z * r).applyMatrix4(at), tone = (k) => tones[Math.floor(luck(id, k) * 3.99)], list = [];
  for (let i = 0; i < N; i++) { list.push({ p: [w(i, 1, -0.1), w(i + 1, 1, -0.1), w(i + 0.5, 0.62, 0.52)], c: tone(i) }, { p: [w(i, 1, -0.1), w(i + 0.5, 0.62, 0.52), w(i - 0.5, 0.62, 0.52)], c: tone(i + 9) }); }
  list.push({ p: Array.from({ length: N }, (_, i) => w(i + 0.5, 0.62, 0.52)), c: mix(tone(20), WHITE, 0.4) }); return facets(list, n);
}
/** Stones side by side along a line of places { p, n }. */
const stones = (line, r, id) => line.map((q, i) => stone(q, r, id * 100 + i));
/** A soft woolly pompom. */
const pompom = (p, r) => puffs([[p.toArray(), r]], { detail: 4 });

// ================================================================ the jacket: cropped and softly puffed, with a zip, a stand-up collar and long sleeves in snug cuffs
item("jacket", "top", async (look, K, own) => {
  const { L, put, sew } = K, STAGE = look === "stage", TUFT = look === "tuft", LOW = 0.642, HEM = 0.5875, R = 0.5;
  const collarLine = even(neckline(0.0225, 8), 1).map((p) => p.setY(p.y - 0.008)), heights = Array.from({ length: 72 }, (_, i) => { const t = (i / 72) * TAU; let best = 9, y = 0; for (const p of collarLine) { const w = Math.abs(round_(Math.atan2(p.z, p.x - C) - t)); if (w < best) [best, y] = [w, p.y]; } return y; });
  const neck = (t) => { const x = (((t / TAU) % 1) + 1) % 1 * 72, i = Math.floor(x); let sum = 0; for (let k = -2; k <= 2; k++) sum += lerp(heights[(i + k + 72) % 72], heights[(i + k + 73) % 72], x - i); return sum / 5 - 0.012; };
  const long = [[[66, 0.86], [30, 0.72], -0.02, 0.009, 0.04], [[70, 0.78], [40, 0.68], -0.015, 0.008, 0.034], [[112, 0.86], [150, 0.72], 0.02, 0.0095, 0.042], [[110, 0.78], [140, 0.68], 0.015, 0.008, 0.036]].flatMap(([a, b, bend, high, wide]) => [1, -1].map((m) => ridge({ a: [((a[0] + 3 * m) * m * R) / 57.3, a[1] + 0.006 * m], b: [((b[0] - 2 * m) * m * R) / 57.3, b[1]], bend: bend * m, high: high * (1 + 0.12 * m), wide, from: 0.3, to: 0.35 })));
  const fold = (y, t) => { let f = 0; const a = round_(t); for (const r of long) f += r(a * R, y); return (f + 0.005 * smooth(0.73, 0.66, y) * Math.sin(17 * t + 1.5 * Math.sin(3 * t) + 0.8) * smooth(LOW - 0.004, LOW + 0.018, y)) * smooth(3, 14, side(t)); };
  const HOLES = []; // the cloth dips towards the armholes, so that the seams round them lie on top of it all the way
  const off = (y) => lerp(0.036, 0.066, smooth(LOW - 0.006, LOW + 0.05, y)) - 0.018 * smooth(0.72, 0.84, y) - 0.016 * smooth(0.86, 0.95, y), at0 = (y, t, o = 0) => torso(y, t, off(y) + fold(y, t) + o).p, dip = (y, t) => (HOLES.length ? Math.min(off(y) - 0.016, Math.max(...HOLES.map((h) => h(torso(y, t, off(y)).p)))) : 0), on = (y, t, o = 0) => { const k = dip(y, t); return torso(y, t, off(y) - k + fold(y, t) * smooth(0.012, 0, k) + o); }, at = (y, t, o = 0) => on(y, t, o).p, shaded = (f) => grey(lerp(0.8, 1, smooth(-0.007, 0.002, f)));
  // ---- where the sleeves begin
  const FROM = -0.09, END = 0.214, CUFF = 0.0265;
  const RING = {}; for (const m of [1, -1]) {
    const { a, d, put: arm, out, under, mid, up: along } = SLEEVE[m], crease = (t, q) => 0.0072 * Math.sin(50 * t + 1.5 * Math.sin(q + 0.7 * m) + 0.8 * Math.sin(2 * q)) * smooth(0.01, 0.07, t) * smooth(END, END - 0.05, t) + 0.004 * Math.sin(9 * q + 0.8 * m) * smooth(END - 0.06, END - 0.015, t), full = (t, q) => (lerp(0.03, 0.05, smooth(-0.02, 0.07, t)) + 0.016 * bump(t - (END - 0.045), 0.036) - 0.022 * smooth(END - 0.022, END, t)) * lerp(1, 0.6, under(q)), sleeve = (t, q, r = 0) => arm(t, q, full(t, q) + crease(t, q) + r);
    // One round seam where the sleeve leaves the jacket; it lies on whichever cloth is further out, so that it stays one whole ring.
    let seam = Array.from({ length: 64 }, (_, i) => { const q = (i / 64) * TAU; let lo = FROM, hi = END - 0.03; const inside = (t) => { const p = sleeve(t, q), y = clamp(p.y, 0.655, 0.96), w = Math.atan2(p.z, p.x - C), e = at(y, w); return Math.hypot(p.x - C, p.z) < Math.hypot(e.x - C, e.z); }; for (let k = 0; k < 14; k++) { const x = (lo + hi) / 2; if (inside(x)) lo = x; else hi = x; } return hi; }); for (let k = 0; k < 3; k++) seam = seam.map((x, i) => (2 * x + seam[(i + 1) % 64] + seam[(i + 63) % 64]) / 4);
    let ringed = seam.map((t, i) => { const p = sleeve(t, (i / 64) * TAU, 0.0012), e = at(clamp(p.y, 0.655, 0.96), Math.atan2(p.z, p.x - C), 0.0012), r = Math.hypot(p.x - C, p.z), more = Math.hypot(e.x - C, e.z) - r; return more > 0 ? V(C + ((p.x - C) * (r + more * smooth(0.032, 0.016, more))) / r, p.y, (p.z * (r + more * smooth(0.032, 0.016, more))) / r) : p; });
    for (let k = 0; k < 2; k++) ringed = ringed.map((p, i) => p.clone().multiplyScalar(0.5).addScaledVector(ringed[(i + 1) % 64], 0.25).addScaledVector(ringed[(i + 63) % 64], 0.25));
    ringed = ringed.map((p, i) => { const k = Math.sin((i / 64) * TAU); return p.clone().add(V(p.x - C, 0, p.z).normalize().multiplyScalar(0.0135 * smooth(-1, -0.72, k) * smooth(0.97, 0.6, k))); });
    RING[m] = { seam, ringed };
  }
  for (const m of [1, -1]) { const { a, d } = SLEEVE[m], far = (p) => { const q = p.clone().sub(a); return q.addScaledVector(d, -q.dot(d)).length(); }, ring = RING[m].ringed, wide_ = ring.map(far); HOLES.push((p) => { if (p.z * m < 0.12) return 0; let best = 9, k = 0; ring.forEach((q, i) => { const e = q.distanceTo(p); if (e < best) [best, k] = [e, i]; }); const x = far(p) < wide_[k] ? -best : best; return 0.017 * smooth(0.075, 0.004, x) + 0.022 * smooth(0.004, -0.02, x); }); }
  // Front and back, sewn together at the sides. The picture is as high as the jacket from its ribbed hem to the collar.
  for (const [from, bandOf] of [[-Math.PI / 2, [0, STAGE ? 0.5 : 1 / 3]], [Math.PI / 2, STAGE ? [0.5, 1] : [1 / 3, 2 / 3]]]) {
    const nu = 84, nv = 30, T = (u) => from + u * Math.PI, Y = (u, v) => lerp(neck(T(u)), LOW - 0.008, v), s = panel((u, v) => at(Y(u, v), T(u), -0.0095 * smooth(0.06, 0.03, neck(T(u)) - Y(u, v))), nu, nv), { across, up } = lengths(s, nu, nv, nu / 2), TALL = (own.tall ||= up[(nu / 2) * (nv + 1)] * 1.03);
    for (let i = 0; i < across.length; i++) s.uv.set(onBand(bandOf, 0.5 - across[i] / (3 * TALL), (TALL - up[i]) / TALL, 0.055), 2 * i); s.tint = (p, u, v) => shaded(fold(Y(u, v), T(u)) - 0.01 * smooth(0.03, 0, Y(u, v) - LOW)); put("Print", s);
  }
  // Hem, collar and cuffs: ribbed in stripes, or satin with a row of crystals.
  const [C0, C1, C2] = L.stripes.map((c) => ink(c)), striped = (k) => (STAGE ? C0 : k < 0.33 ? C0 : k < 0.67 ? C1 : C2), MID = (HEM + LOW) / 2 - 0.001, hemAt = (y, o, n = 120) => Array.from({ length: n }, (_, i) => torso(0.63, (i / n) * TAU, 0.0375 + o).p.setY(y));
  put("Rib", band(hemAt(MID, 0), (LOW - HEM) / 2 + 0.002, { thick: 0.0125, closed: true, mid: [C, MID, 0], seg: 200, round: 16, flat: 3.6 }), (p) => striped((p.y - HEM) / (LOW - HEM)));
  // The collar stands up and leans outwards, so that the round head finds its place in it.
  const FORM = [[-0.03, -0.012], [-0.006, -0.008], [0.014, 0.001], [0.03, 0.009], [0.0385, 0.0155], [0.0415, 0.0225], [0.0385, 0.0295], [0.03, 0.0315], [0.014, 0.0275], [-0.004, 0.022], [-0.026, 0.0165], [-0.044, 0.0125], [-0.053, 0.0085], [-0.055, 0.001]];
  const form = (v) => { const x = clamp(v) * (FORM.length - 1), i = Math.min(FORM.length - 2, Math.floor(x)), f = x - i, g = (j, q) => FORM[clamp(j, 0, FORM.length - 1)][q]; return [0, 1].map((q) => { const [a, b, c, d] = [g(i - 1, q), g(i, q), g(i + 1, q), g(i + 2, q)]; return 0.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f ** 3); }); };
  const rises = (t) => lerp(1, 0.2, smooth(30, 75, side(t)) * smooth(150, 105, side(t))), plain = (t, v) => { const [dy, o] = form(v), y = neck(t) - 0.004; return at0(y + Math.min(0, dy), t, o * lerp(0.6, 1, rises(t))).add(V(0, Math.max(0, dy) * rises(t), 0)); };
  // The whole collar moves out where the head needs room, and evenly from place to place.
  let shift = Array.from({ length: 96 }, (_, i) => { const t = (i / 96) * TAU, out = V(Math.cos(t), 0, Math.sin(t)), o = V(HEAD.x, HEAD.y, 0); let far = 0; for (let v = 0; v <= 0.62; v += 0.06) { const p = plain(t, v).addScaledVector(out, far); for (let k = 0; k < 40; k++) { const h = onHead(p); if (p.distanceTo(o) > headAt(h.side, h.high, v < 0.2 ? 0.006 : 0.014).distanceTo(o)) break; p.addScaledVector(out, 0.0025); far += 0.0025; } } return far; });
  for (let k = 0; k < 6; k++) shift = shift.map((x, i) => Math.max(x, (shift[(i + 1) % 96] + shift[(i + 95) % 96]) / 2)); for (let k = 0; k < 5; k++) shift = shift.map((x, i) => (2 * x + shift[(i + 1) % 96] + shift[(i + 95) % 96]) / 4);
  const moves = (t) => { const x = ((((t / TAU) % 1) + 1) % 1) * 96, i = Math.floor(x); return lerp(shift[i % 96], shift[(i + 1) % 96], x - i); }, collar = (t, v) => plain(t, v).add(V(Math.cos(t), 0, Math.sin(t)).multiplyScalar(moves(t) * smooth(1.02, 0.74, v)));
  put("Rib", panel((u, v) => collar(u * TAU, v), 144, 26, { facing: (p) => V(lerp(C, p.x, 0.8), p.y - 0.004, p.z * 0.8) }), (p, u, v) => (v < 0.42 ? mix(STAGE ? C0 : C2, [0, 0, 0], 0.18) : striped((v - 0.42) / 0.56)));
  if (STAGE) { const ringOf = (v, n) => Array.from({ length: n }, (_, i) => { const t = ((i + 0.5) / n) * TAU, p = collar(t, v), n_ = p.clone().sub(collar(t, v - 0.12)).cross(collar(t + 0.02, v).sub(p)).normalize(); return { p, n: n_.dot(V(Math.cos(t), 0.2, Math.sin(t))) < 0 ? n_.negate() : n_ }; }).filter(({ p }) => Math.abs(p.z) > 0.03 || p.x < C); put("Stones", stones(ringOf(0.72, 64), 0.0128, 1)); put("Stones", stones(Array.from({ length: 84 }, (_, i) => { const t = ((i + 0.5) / 84) * TAU, q = torso(0.63, t, 0.05); return { p: q.p.setY(MID), n: q.n.setY(0).normalize() }; }).filter(({ p }) => Math.abs(p.z) > 0.03 || p.x < C), 0.0145, 2)); }
  // ---- the zip: from the hem over the chest up to the edge of the collar
  const way_ = [...[HEM + 0.003, MID, LOW - 0.006].map((y) => torso(0.63, 0, 0.0508).p.setY(y)), ...[LOW + 0.022, 0.7, 0.75, 0.8, 0.85].map((y) => at(y, 0, TUFT ? 0.0155 : 0.0035)), ...[0.93, 0.8, 0.66, 0.56].map((v) => collar(0, v).add(V(0.0022, 0, 0)))], line = new THREE.CatmullRomCurve3(way_, false, "centripetal"), LONG = line.getLength(), zip = (k, x, o = 0) => { const p = line.getPointAt(clamp(k)), T_ = line.getTangentAt(clamp(k)), n = V(T_.y, -T_.x, 0).normalize(); return { p: p.addScaledVector(n, o).add(V(0, 0, x)), n }; };
  put("Tape", panel((u, v) => { const x = 2 * u - 1; return zip(v, 0.0195 * x, 0.0015 + 0.0042 * (1 - x ** 4)).p; }, 8, 40, { facing: () => V(C, 0.75, 0) }), L.tape);
  { const n = Math.round(LONG / 0.0088); for (let i = 0; i < n; i++) { const m = i % 2 ? 1 : -1, q = zip((i + 0.5) / n, 0.0036 * m, 0.0052); put("Zip", moved(cushion(rounded([[-0.0082, -0.0031], [0.0082, -0.0031], [0.0082, 0.0031], [-0.0082, 0.0031]], 0.2), 0.0048, { around: 10, rings: 2, back: 0 }), standing(q.p, q.n)), L.zip); } }
  { // the slider and what one pulls it with: a heart, a star, a woolly pompom
    const S = zip(0.875, 0, 0.0095), T = zip(0.81, 0, 0.014), D = zip(0.735, 0, TUFT ? 0.03 : 0.0185); put("Zip", moved(cushion(rounded([[-0.0125, -0.015], [0.0125, -0.015], [0.01, 0.015], [-0.01, 0.015]], 0.25), 0.0085, { around: 24, rings: 3 }), standing(S.p, S.n)), L.zip);
    put("Zip", tube(Array.from({ length: 16 }, (_, i) => { const w = (i / 16) * TAU, q = zip(0.821 + 0.036 * Math.cos(w), 0.0085 * Math.sin(w), 0.0155); return q.p; }), { closed: true, a: 0.003, b: 0.003, seg: 26, round: 7 }), L.zip); void T;
    if (TUFT) put("Pom", pompom(D.p, 0.026)); else put("Zip", moved(look === "art" ? cushion(heartOutline(0.029), 0.013, { around: 48, rings: 6 }) : cushion(starOutline(0.031, 0.54, 0.1), 0.012, { around: 60, rings: 6 }), standing(D.p, D.n)), L.zip);
  }
  if (look === "art") for (const m of [1, -1]) sew((k) => { const y = lerp(LOW + 0.012, neck(0) - 0.052, k), q = on(y, (m * 0.031) / 0.47, 0.0006); return q; });
  // ---- the sleeves
  for (const m of [1, -1]) {
    const { a, d, put: arm, out, under, mid, up: along } = SLEEVE[m], crease = (t, q) => 0.0072 * Math.sin(50 * t + 1.5 * Math.sin(q + 0.7 * m) + 0.8 * Math.sin(2 * q)) * smooth(0.01, 0.07, t) * smooth(END, END - 0.05, t) + 0.004 * Math.sin(9 * q + 0.8 * m) * smooth(END - 0.06, END - 0.015, t), full = (t, q) => (lerp(0.03, 0.05, smooth(-0.02, 0.07, t)) + 0.016 * bump(t - (END - 0.045), 0.036) - 0.022 * smooth(END - 0.022, END, t)) * lerp(1, 0.6, under(q)), sleeve = (t, q, r = 0) => arm(t, q, full(t, q) + crease(t, q) + r);
    const cuff = (o, n = 54) => Array.from({ length: n }, (_, i) => arm(END + 0.017, (i / n) * TAU, 0.0165 + o)), hub = a.clone().addScaledVector(d, END + 0.017);
    put("Rib", band(cuff(0), CUFF, { thick: 0.0125, closed: true, mid: hub.toArray(), seg: 110, round: 14, flat: 3.4 }), (p) => striped((p.clone().sub(a).dot(d) - (END + 0.017 - CUFF)) / (2 * CUFF)));
    if (STAGE) put("Stones", stones(Array.from({ length: 33 }, (_, i) => { const q = ((i + 0.5) / 33) * TAU; return { p: arm(END + 0.017, q, 0.0292), n: out(q) }; }), 0.0138, 4 + m));
    const { seam, ringed } = RING[m];
    put("Seam", cord(ringed, STAGE ? 0.0075 : 0.0058, { closed: true, seg: 128, mid: a.toArray() }), L.seam);
    const of = (list, q, how) => { const x = ((((q / TAU) % 1) + 1) % 1) * 64, i = Math.floor(x); return how(list[i % 64], list[(i + 1) % 64], x - i); }, start = (q) => of(seam, q, lerp), edge = (q) => of(ringed, q, (x, y, k) => x.clone().lerp(y, k)), sewn = (t, q, r = 0) => sleeve(t, q, r).addScaledVector(edge(q).sub(sleeve(start(q), q)), smooth(0.045, 0, t - start(q))), down = (v, q) => lerp(start(q), END, v);
    // The cloth goes round the arm in two equal halves; each shows the whole strip of the picture, its big motif in front on the outer side.
    const Q0 = 0.72, strip = STAGE ? null : m > 0 ? [0.003, 0.497] : [0.503, 0.997];
    for (const h of [0, 1]) {
      const Q = (u) => Q0 + h * Math.PI + (u - 0.5) * Math.PI, nu = 38, nv = 26, s = panel((u, v) => sewn(down(v, Q(u)), Q(u)), nu, nv, { facing: mid }); s.tint = (p, u, v) => shaded(crease(down(v, Q(u)), Q(u)) - 0.008 * smooth(0.02, 0, END - down(v, Q(u))));
      if (STAGE) { const { across, up } = lengths(s, nu, nv, nu / 2); for (let i = 0; i < across.length; i++) s.uv.set([across[i] + h * 0.7, up[i]], 2 * i); put("Vinyl", s); } else { for (let i = 0; i < s.uv.length; i += 2) s.uv.set([lerp(...strip, m > 0 ? 1 - s.pat[i] : s.pat[i]), lerp(1024.5 / 1536, 1343.5 / 1536, clamp(s.pat[i + 1]))], i); put("Print", s); }
    }
    if (STAGE) { // on the clear sleeves: raised notes, golden stars, and golden ribbons that wind round the arm
      const skin = surfaceOf((q, t) => sewn(t, q), mid), spot = (q, t, reach = 0.1) => onCloth(skin, q, t, { up: along, reach }), NOTE = (big) => { const e = (x, y) => moved(cushion((t) => [0.17 * Math.cos(t * TAU), 0.125 * Math.sin(t * TAU)], 0.09, { around: 30, rings: 5 }), new THREE.Matrix4().makeTranslation(x, y, 0).multiply(new THREE.Matrix4().makeRotationZ(0.35))), bar = (list, r) => tube(list, { a: 0.05, b: r, seg: 14, round: 8, mid: [0, 0, -1] }); return [e(-0.32, -0.36), e(0.26, -0.28), bar([[-0.18, -0.34, 0.04], [-0.18, 0.36, 0.04]], 0.036), bar([[0.4, -0.26, 0.04], [0.4, 0.44, 0.04]], 0.036), bar([[-0.2, 0.33, 0.045], [0.11, 0.385, 0.045], [0.42, 0.42, 0.045]], 0.075)].map((s) => moved(s, new THREE.Matrix4().makeScale(big, big, big))); };
      for (const [q, t, size, turn] of [[0.62, 0.094, 0.135, -0.16], [2.5, 0.1, 0.12, 0.2], [-1.1, 0.12, 0.1, 0.1]]) { const f = spot(q, t); put("Note", NOTE(size).map((s) => laidOn(f, s, { turn: m * turn, off: 0.0015 })), "#f0148c"); }
      for (const [i, [q, t, r]] of [[1.5, 0.062, 0.031], [1.62, 0.142, 0.022], [-0.12, 0.05, 0.026], [-0.2, 0.146, 0.022], [3.3, 0.066, 0.028], [3.5, 0.15, 0.02], [2.02, 0.15, 0.016], [1.1, 0.155, 0.015], [4.3, 0.09, 0.024]].entries()) put("Gold", laidOn(spot(q, t), cushion(starOutline(r, 0.54, 0.12), r * 0.36, { around: 50, rings: 5 }), { turn: 0.5 * (luck(i, 2) - 0.5), off: 0.001 }), "#ffb428");
      for (const [q0, t0, w] of [[0.1, 0.05, 0.0085], [2.2, 0.085, 0.0065], [4.2, 0.06, 0.0075]]) { const pts = Array.from({ length: 34 }, (_, i) => { const k = i / 33, q = q0 + 2.2 * k * m, t = t0 + 0.085 * k + 0.018 * Math.sin(k * TAU * 1.1); return skin(q, clamp(t, start(q) + 0.012, END - 0.012), 0.0022).p; }); put("Gold", tube(pts, { a: 0.003, b: (k) => w * (0.25 + Math.sin(Math.PI * k) ** 0.7), mid: hub.toArray(), seg: 80, round: 8, flat: 2.6 }), "#ffb428"); }
    } else if (look === "art") sew((k) => { const q = k * TAU, p = sewn(start(q) + 0.015, q, 0.0005); return { p, n: p.clone().sub(mid(p)).normalize() }; });
  }
  if (STAGE) { // on the back between the wings a big crystal heart that glows
    const back = onCloth((u, y) => on(y, Math.PI + u / 0.36), 0, LOW + 0.42 * own.tall, { reach: 0.14 }); put("Heart", gem(back, heartCorners(0.082), { high: 0.034, tone: ramp("#5a0040", "#c8006e", "#ff1f98", "#ff9ad4"), seed: 4 })); put("Gold", setting(back, rounded(heartCorners(0.082), 0.2), 0.0085, { off: 0.0075 }), "#ffb428");
    const ringAt = rounded(heartCorners(0.1), 0.2), glows = Array.from({ length: 72 }, (_, i) => { const [x, y] = ringAt(i / 72); return back(x, y, 0.0085).p; }), mid = [C, LOW + 0.42 * own.tall, 0]; put("Neon", lit(tube(glows, { closed: true, a: 0.0046, b: 0.0046, mid, seg: 110, round: 8 }), "pink")); put("Air", airOf(glows, "pink", { closed: true, r: 0.017, mid, seg: 72 })); // its light
  }
  const pulled = (k0) => (p) => V(p.x - C, 0, p.z).normalize().multiplyScalar(k0 * smooth(0.72, 0.64, p.y) * (Math.abs(p.z) < 0.58 ? 1 : 0));
  own.morphs = { PantsOn_Fit: pulled(0.02), SkirtOn_Fit: pulled(0.02) }; own.rooted = { still: (p) => { const r = Math.hypot(p.x - C, p.z), e = at0(clamp(p.y, 0.655, 0.9), Math.atan2(p.z, p.x - C)); return smooth(0.76, 0.67, p.y) * smooth(0.045, 0.02, r - Math.hypot(e.x - C, e.z)); } }; // the hem stays with the tummy, the sleeves go with the arms
  own.asOne = (p, material) => (/_(Zip|Pom)$/.test(material) && p.distanceTo(zip(0.735, 0, 0.02).p) < 0.045 ? "Puller" : null);
  const wide = 3 * own.tall, ribbed = STAGE ? { ...SATIN, art: await satin(), lay: true, share: 0.7 } : { ...KNIT, sheenColor: L.stripes[0], art: await rib(), lay: { even: true }, share: 0.65, error: 0.002 };
  return { Print: { ...(await CLOTH[look]("jacket", wide, STAGE ? [0.5, 1] : [1 / 3, 2 / 3, 1344 / 1536, 1])), ...(TUFT ? { fur: PILE } : {}), share: 0.62, error: 0.003 }, Rib: ribbed, Seam: STAGE ? { ...SATIN, art: await SMALL.thread({ wide: 0.05 }), lay: true } : { ...KNIT, art: await (TUFT ? SMALL.wool : SMALL.webbing)({ wide: 0.05 }), lay: true }, Tape: { rough: 0.85, art: await SMALL.webbing(), lay: true }, Zip: TUFT ? { ...GLOSS, art: await SMALL.bubbles({ wide: 0.08 }), lay: "box" } : { ...GOLD, art: await SMALL.gold({ wide: 0.1 }), lay: "box" }, Pom: { rough: 1, sheen: 0.3, sheenColor: "#fff2b0", art: await SMALL.fleece({ colour: ink("#ffc21a") }), lay: true, fur: { shells: 12, length: 0.018, hair: 0.0085, droop: 0.05, curl: 0.4, root: 0.7, vary: 0.1, full: 0.6 } },
    Vinyl: { rough: 0.14, coat: 0.5, relief: 1.1, shine: 2.2, foil: { shift: 0.7, shine: 1, clear: [0.16, 0.66] }, glitter: { across: 40, down: 40, share: 0.5, bright: 0.95, round: 1 }, art: await fabric("neon-daydream/vinyl.webp", { wide: 0.36, size: 384, colour: ink("#f3e2ff"), own: 0.9, deep: 1.9, high: 0.009, quality: 80 }), lay: true, share: 0.7 }, Note: { ...GLOSS, art: await SMALL.foil(), lay: true, share: 0.6 }, Heart: { ...CRYSTAL, flat: true, glow: 0, art: await SMALL.light({ wide: 0.13 }), lay: "box" }, Neon: { rough: 0.3, neon: { part: "tube" }, art: await pureGlass() }, Air: { rough: 0.5, solid: 1, neon: { part: "air", strong: 0.5 }, art: await pureGlass(0.5) } };
});

// ================================================================ short shorts with a wide soft waistband
item("shorts", "bottom", async (look, K, own) => {
  const { L, put, sew } = K, STAGE = look === "stage", TUFT = look === "tuft", WAIST = 0.592, SPLIT = 0.93, WIDE = 1.2, CROTCH = 0.226, S = widePants({ WAIST, CROTCH, SPLIT, HEM: [0.212, 0.209], creases: STAGE ? 0.55 : 0.34, heap: 0 }), V0 = 0.045, height = (v) => ((v - V0) / (1 - V0)) * 0.99 + 0.005, FRONT = [0, 0.5], BACK = [0.5, 1], CALM = 0.06;
  const tint = (h) => grey(lerp(0.82, 1, smooth(-0.6, 0.2, h)));
  for (const m of [1, -1]) {
    const facing = (p) => (p.y > 0.24 ? V(0.24, p.y, m * 0.06) : V(0.26, p.y, m * 0.3)), nu = 38, nv = 40, ni = 12;
    for (const [front, bandOf] of [[true, FRONT], [false, BACK]]) {
      const U = (u) => (front ? 0.5 * u : 0.5 + 0.5 * u), s = panel((u, v) => S.leg(m, U(u), v).p, nu, nv, { facing }), { across: far_ } = lengths(s, nu, nv, front ? 0 : nu), across = TUFT ? evenly(far_, nu, nv, front ? 0 : nu) : far_;
      for (let i = 0; i < across.length; i++) s.uv.set(onBand(bandOf, 0.5 + ((front ? -m : m) * Math.abs(across[i])) / WIDE, height(s.pat[2 * i + 1]), CALM, 0.03), 2 * i); s.tint = (p, u, v) => tint(S.leg(m, U(u), v).h); put("Print", s);
      const I = (u) => (front ? 0.5 + 0.5 * u : 0.5 * u), t = panel((u, v) => S.inside(m, I(u), v).p, ni, 8, { facing: (p) => V(0.27, p.y, m * 0.32) }), far = lengths(t, ni, 8, front ? ni : 0).across;
      for (let i = 0; i < far.length; i++) t.uv.set(onBand(bandOf, 0.5 + ((front ? m : -m) * Math.abs(far[i])) / WIDE, height(lerp(SPLIT, 1, t.pat[2 * i + 1])), CALM, 0.03), 2 * i); put("Print", t);
    }
    // Two rows of stitches above the hem, and the seams at the side.
    const hem = (v, o) => (k) => { const x = ((k % 1) + 1) % 1, q = x < 0.72 ? S.leg(m, x / 0.72, v, o) : S.inside(m, (x - 0.72) / 0.28, (v - SPLIT) / (1 - SPLIT), o); return { p: q.p, n: q.n }; };
    sew(hem(0.962, 0.0006)); if (!STAGE) sew(hem(0.942, 0.0006)); put("Edge", cord(Array.from({ length: 72 }, (_, i) => hem(1, 0)(i / 72).p), 0.0066, { closed: true, seg: 120, mid: [0.26, 0.21, m * 0.3] }), L.hem);
    const line = (f, o = 0) => (k) => { const [u, v] = f(k), q = S.leg(m, clamp(u), clamp(v), o); return { p: q.p, n: q.n }; }; for (const d of [0.007, -0.007]) sew(line((k) => [0.5 + d, lerp(0.13, 0.93, k)], 0.0006));
  }
  if (!STAGE) { sew((k) => { const q = S.leg(1, 0, lerp(0.14, SPLIT * 0.96, k), 0.0008); return { p: q.p.add(V(0, 0, 0.004)), n: q.n }; }); }
  // The waistband: satin in small gathers, satin with crystals, or thick ribbed wool.
  const MID = 0.5615, HALF = 0.0275, beltAt = (y, o, n = 120) => Array.from({ length: n }, (_, i) => { const x = i / (n / 2), m = x < 1 ? 1 : -1, q = S.leg(m, x < 1 ? x : 2 - x, ((WAIST - MID) / (WAIST - CROTCH)) * SPLIT, o); return { p: q.p.setY(y), n: q.n.setY(0).normalize() }; });
  put("Waist", band(beltAt(MID, 0.0045).map(({ p }) => p), HALF, { thick: 0.0135, closed: true, mid: [C, MID, 0], seg: 220, round: 16, flat: 3.2, ...(look === "art" ? { ridge: (t) => 0.12 * Math.cos(TAU * 70 * t) } : {}) }), L.waist);
  if (STAGE) put("Stones", stones(beltAt(MID, 0.0182, 84), 0.0145, 9));
  if (STAGE) { // the golden star of sequins, where the rays of light meet
    const F = onCloth((u, v) => { const q = S.leg(u >= 0 ? 1 : -1, Math.abs(u), clamp(v)); return { p: q.p, n: q.n }; }, 0, V0 + 0.45 * (1 - V0), { reach: 0.3 }), big = starOutline(0.108, 0.54, 0.1); put("Star", laidOn(F, cushion(big, 0.02, { around: 90, rings: 9 }), { off: 0.001 })); put("Gold", laidOn(F, tube(Array.from({ length: 90 }, (_, i) => [...big(i / 90), 0.002]), { closed: true, a: 0.0042, b: 0.0042, seg: 150, round: 8 }), { off: 0.001 }), "#e08a10");
  }
  own.morphs = { ShirtOn_Fit: (p) => V(p.x - C, 0, p.z).normalize().multiplyScalar(-0.012 * smooth(0.5, 0.57, p.y)) };
  return { Print: { ...(await CLOTH[look]("shorts", WIDE, [0.5, 1])) }, Edge: { ...(look === "art" ? { rough: 0.8 } : KNIT), art: await (look === "tuft" ? SMALL.wool : look === "art" ? SMALL.webbing : SMALL.thread)({ wide: 0.05 }), lay: true }, Waist: look === "tuft" ? { ...KNIT, sheenColor: L.waist, art: await rib(), lay: { even: true } } : { ...SATIN, art: await satin(), lay: true }, Star: { ...SEQUIN, art: await goldSequins(0.2, 0.0088), lay: true } };
});

// ================================================================ slippers: a big round toe with an emblem on it, a flat sole
item("slippers", "shoes", async (look, K, own) => {
  const HEART = look === "art" && await comicHeart(), { L, put: add } = K, GROUND = -0.045, TUFT = look === "tuft", STAGE = look === "stage"; own.still = []; let star;
  for (const s of [1, -1]) {
    const place = new THREE.Matrix4().makeTranslation(0.265, 0, s * 0.272).multiply(new THREE.Matrix4().makeRotationY(s * -0.07)), put = (to, q, colour) => add(to, [q].flat(9).map((x) => moved(x, place)), colour), mid = (p) => V(0.03, p.y - 0.02, 0);
    const out = (t) => { const c = Math.cos(t), n = Math.sin(t); return [0.078 + Math.sign(c) * Math.abs(c) ** 0.86 * 0.326, Math.sign(n) * Math.abs(n) ** 0.9 * 0.214 * (1 + 0.05 * c)]; }, ankle = (t) => [0.014 + Math.cos(t) * 0.262, Math.sin(t) * 0.222], rim = (t) => 0.106 + 0.07 * smooth(88, 12, side(t)) + 0.03 * smooth(105, 170, side(t));
    /** From the sole (v 0) in a round arch to the opening (1). */
    const at = (t, v, off = 0) => { const a = out(t), b = ankle(t), k = clamp(v), w = k ** 1.75, more = Math.sin(Math.PI * k ** 0.9) * lerp(0.022, 0.034, smooth(80, 10, side(t))) + off, x = lerp(a[0], b[0], w), z = lerp(a[1], b[1], w), d = Math.hypot(x - 0.03, z), up = smooth(0.35, 1, k); return V(x + (((x - 0.03) / d) * more) * lerp(1, 0.72, up), 0.03 + (rim(t) - 0.03) * Math.sign(v) * Math.abs(v) ** 0.8 + more * 0.5 * up, z + (z / d) * more * lerp(1, 0.72, up)); };
    { const inv = place.clone().invert(); own.still.push({ name: s > 0 ? "ToeR" : "ToeL", bone: s > 0 ? "Bone_002" : "Bone_005", at: V(0.3, 0.05, 0).applyMatrix4(place), share: (p) => { if (p.z * s < 0) return 0; const q = p.clone().applyMatrix4(inv); return smooth(0.12, 0.4, q.x) * smooth(0.19, 0.16, q.y); } }); }
    put("Upper", panel((u, v) => at(u * TAU + Math.PI, lerp(0.99, -0.03, v)), 88, 16, { facing: mid }));
    if (!TUFT) { // the front is a piece of its own that lies over the heel piece
      const EDGE = 1.36, high = (t) => 1.0 * Math.max(0, 1 - Math.abs(t / EDGE) ** 4.5) ** 0.5, round = (e) => Math.sqrt(clamp(9 * e)), vamp = (u, w) => { const t = EDGE * (2 * u - 1), v = lerp(-0.03, high(t), w); return at(t, v, 0.003 + 0.0105 * round(Math.min(1 - w, u, 1 - u))); };
      put("Vamp", panel((u, v) => vamp(u, 1 - v), 64, 18, { facing: mid })); const line = Array.from({ length: 70 }, (_, i) => { const t = EDGE * 0.996 * Math.sin((i / 69 - 0.5) * Math.PI); return at(t, Math.max(0, high(t)) - 0.004, 0.0085); }); put("Pipe", tube(line, { a: 0.0068, b: 0.0068, seg: 110, round: 9, mid: [0.05, 0.06, 0] }), STAGE ? "#d8148c" : "#ff5cae");
    }
    put("Lining", tube(Array.from({ length: 56 }, (_, i) => at((i / 56) * TAU, 1, -0.006)), { closed: true, a: TUFT ? 0.021 : 0.0165, b: TUFT ? 0.021 : 0.0185, mid: [0.03, 0.15, 0], seg: 96, round: 12 }));
    // The flat sole with round edges.
    const ground = (t, k, y) => { const q = out(t); return V(0.078 + (q[0] - 0.078) * k, y, q[1] * k); }, block = (lo, hi, r, grow, nv = 16, from = 0) => panel((u, w) => { const form = [[0, lo], [0.6, lo], [0.93, lo + r * 0.06], [0.985, lo + r * 0.4], [1.004, lo + r], [1.012, (lo + hi) / 2], [1.004, hi - r], [0.98, hi - r * 0.35], [0.93, hi - r * 0.04], [0.7, hi]], x = lerp(from, 1, w) * (form.length - 1), i = Math.min(form.length - 2, Math.floor(x)), f = x - i; return ground(u * TAU, lerp(form[i][0], form[i + 1][0], f) * grow, lerp(form[i][1], form[i + 1][1], f)); }, 120, nv, { facing: () => V(0.078, (lo + hi) / 2, 0) });
    if (STAGE) { // clear gel full of glitter, with a shining pink core
      put("Core", block(GROUND + 0.014, 0.03, 0.014, 0.93), (p) => mix(ink("#a01478"), ink("#f0509c"), smooth(-0.03, 0.03, p.y))); put("Shell", block(GROUND, 0.04, 0.019, 1.075, 26), "#ff9ad4"); const tones = ["#ffae00", "#ff1f94", "#fff2ff", "#7a35ff", "#ff5cb8", "#12b0ff"];
      for (let i = 0; i < 420; i++) { const t = ((i + luck(i)) / 420) * TAU, y = lerp(GROUND + 0.013, 0.028, luck(i, 3)), r = 0.0045 + 0.006 * luck(i, 5), k = 6, at_ = standing(ground(t, 0.985 + 0.07 * luck(i, 8), y), [luck(i, 2) - 0.5 + 1.5 * Math.cos(t), luck(i, 4) - 0.5, luck(i, 6) - 0.5 + 1.5 * Math.sin(t)], { turn: 6 * luck(i, 9) }); put("Flakes", moved(cushion((a) => [r * Math.cos(a * TAU), r * Math.sin(a * TAU)], 0.0007, { around: k, rings: 1, back: 1 }), at_), tones[i % 6]); }
    } else put("Sole", block(GROUND, 0.038, TUFT ? 0.03 : 0.02, TUFT ? 1.07 : 1.055, 20));
    // The emblem on the toe.
    const top = onCloth(surfaceOf((a, b) => at(a, b, TUFT ? 0.002 : 0.0135), mid), 0, TUFT ? 0.5 : 0.52, { reach: 0.22 });
    if (look === "art") { const heart = heartOutline(0.088); put("Heart", laidOn(top, HEART.fit(cushion(heart, 0.03, { around: 80, rings: 10 }), heart))); put("Gloss", laidOn(top, tube(Array.from({ length: 80 }, (_, i) => [...heart(i / 80), 0.003]), { closed: true, a: 0.0056, b: 0.0056, seg: 130, round: 8 })), "#a00018"); }
    if (STAGE) { const big = starOutline(0.092, 0.54, 0.1); put("Star", laidOn(top, cushion(big, 0.019, { around: 90, rings: 9 }))); put("Gold", laidOn(top, tube(Array.from({ length: 90 }, (_, i) => [...big(i / 90), 0.002]), { closed: true, a: 0.004, b: 0.004, seg: 140, round: 8 })), "#e08a10"); }
    if (TUFT) { // the smiling daisy of the jacket: a cushion cut along its petals
      const R = [0.428, 0.423, 0.411, 0.391, 0.364, 0.338, 0.372, 0.41, 0.438, 0.452, 0.458, 0.455, 0.438, 0.417, 0.389, 0.441, 0.472, 0.497, 0.505, 0.502, 0.487, 0.461, 0.439, 0.48, 0.505, 0.514, 0.514, 0.503, 0.481, 0.433, 0.427, 0.475, 0.486, 0.469, 0.445, 0.472, 0.492, 0.497, 0.495, 0.481, 0.461, 0.422, 0.466, 0.495, 0.512, 0.512, 0.503, 0.481, 0.442, 0.391, 0.416, 0.444, 0.452, 0.455, 0.447, 0.436, 0.416, 0.38, 0.338, 0.358, 0.386, 0.406, 0.422, 0.43].map((r) => r - 0.012), WIDTH = 0.205, edge = (t) => { const x = (((-t + 0.25) % 1) + 1) % 1 * 64, i = Math.floor(x) % 64, r = lerp(R[i], R[(i + 1) % 64], x - Math.floor(x)) * WIDTH, a = t * TAU; return [r * Math.cos(a), r * Math.sin(a)]; };
      const flower = cushion(edge, 0.03, { around: 128, rings: 10 }), P = flower.g.attributes.position; for (let i = 0; i < P.count; i++) flower.uv.set([0.505 + P.getX(i) / WIDTH, 0.485 - P.getY(i) / WIDTH], 2 * i); put("Daisy", laidOn(top, flower, { off: -0.004 }));
    }
  }
  const upper = { art: async () => ({ rough: 0.45, coat: 0.2, shine: 1.6, relief: 1.2, foil: { shift: 0.04, shine: 0.3 }, art: await fabric(file("art", "quilt"), { wide: 0.36, size: 768, own: 1, deep: 1, high: 0.006, bright: 0.9, quality: 82, full: { high: 0.8, size: 640, dark: 0.4, gloss: 0.7 } }), lay: { even: true } }), stage: async () => ({ rough: 0.9, sheen: 0.22, sheenColor: "#ff2a9a", shine: 0.7, art: await fabric(file("stage", "velvet"), { wide: 0.36, size: 512, own: 1, deep: 1, high: 0.0015, bright: 0.95, quality: 80, full: { high: 0.4, size: 384, dark: 0.3 } }), lay: true }), tuft: async () => ({ rough: 0.95, art: await fabric(file("tuft", "pile"), { wide: 0.46, size: 640, own: 1, deep: 1, high: 0.004, bright: 0.86, quality: 80, full: { high: 0.6, size: 448, dark: 0.4 } }), lay: true, fur: { ...PILE, length: 0.021 } }) }[look], up = await upper(); void star;
  return { Upper: { ...up, share: 0.75, error: 0.003 }, Vamp: { ...up, lay: true, share: 0.8, error: 0.002 }, Heart: { ...GLOSS, art: HEART?.art }, Pipe: { ...SATIN, art: await SMALL.thread({ wide: 0.05 }), lay: true }, Lining: TUFT ? { rough: 1, art: await fabric(`${BUBBLE}fleece.webp`, { wide: 0.1, size: 320, colour: ink(L.lining), own: 0, deep: 1, high: 0.005, full: { high: 0.7, size: 256, dark: 0.5 } }), lay: true, fur: { ...PILE, shells: 7, length: 0.012 } } : { rough: 0.95, sheen: 0.5, sheenColor: L.lining, art: await fabric(`${BUBBLE}fleece.webp`, { wide: 0.1, size: 256, colour: ink(L.lining), own: 0, deep: 0.9, high: 0.004 }), lay: true },
    Sole: TUFT ? { ...KNIT, sheenColor: "#4f6cff", art: await rib({ colour: ink(L.sole) }), lay: { even: true } } : { rough: 0.5, coat: 0.25, art: await fabric(file("art", "dots"), { wide: 0.2, size: 320, colour: ink(L.sole), own: 0, deep: 0.9, high: 0.0008 }), lay: { even: true } }, Core: { rough: 0.25, coat: 0.3, glow: 0.12, foil: { shift: 0.4, shine: 0.7 }, art: await SMALL.foil({ wide: 0.3 }), lay: true, gel: { core: 1, bright: 0.6 } }, Flakes: { rough: 0.2, coat: 0.4, shine: 2.2, glow: 0.12, foil: { shift: 0.12, shine: 0.8 }, art: await SMALL.foil({ wide: 0.05 }), lay: "box" }, Shell: { rough: 0.08, shine: 1, solid: 0.15, gel: { thick: 0.05, bright: 0.35 }, art: await SMALL.bubbles({ wide: 0.22, size: 256 }), lay: { even: true }, share: 0.7 },
    Star: { ...SEQUIN, art: await goldSequins(0.2, 0.0088), lay: true }, Daisy: { rough: 0.95, relief: 1.2, art: await puffPrint(file("tuft", "daisy"), { tile: 0.205, size: 512, bands: [1], raised: null, cloth: 0.96, gloss: 0.9, threads: 0.004, edge: 0, puff: 0, bright: 0.86, rich: 1.36, pink: 1.35, dark: 0.35, bumpy: 384 }), fur: { ...PILE, shells: 8, length: 0.014 } } };
});

// ================================================================ a ball to play with, in the right paw: a comic basketball, a football with golden stars, a fluffy tennis ball
item("ball", "held", async (look) => {
  const R = { art: 0.37, stage: 0.34, tuft: 0.138 }[look], at = (look === "tuft" ? V(0.74, -0.66, 0.12) : V(0.7, -0.58, 0.42)).normalize().multiplyScalar(R + 0.04); // metres from the middle of the paw: to the front, up, away from the body
  const turn = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), V(0.9, 0.14, 0.42).normalize()).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), { art: -0.2, stage: 0.16, tuft: 0.5 }[look])); // its front looks to where the friend looks, and a little outwards
  if (look === "art") return { extra: { PopgirlArtBall_Leather: { rough: 0.46, coat: 0.12, shine: 1.2, relief: 1.2, glow: 0.05, shapes: [ball(R, at)], art: await ballArt("basket", turn, { size: 1280, more: { leather: await rounds("crimson-ribbon/leather.webp"), heart: (await comicHeart()).at(heartOutline(0.36)) } }) } } };
  if (look === "stage") return { extra: { PopgirlStageBall_Leather: { rough: 0.26, coat: 0.4, shine: 1.6, relief: 1.1, foil: { shift: 0.16, shine: 0.45 }, shapes: [ball(R, at)], art: await ballArt("stars", turn, { size: 1280, more: { leather: await rounds("pink-surf-daydream/pearl-leather.webp"), gold: await rounds("puffbeard/gold.webp") } }) } } };
  const toy = ball(R, at), art = await ballArt("tennis", turn, { size: 1024, quality: 78, more: { felt: await rounds("tops/felt.webp") } });
  return { extra: { PopgirlTuftBall_Felt: { rough: 1, sheen: 0.25, sheenColor: "#e8ff9a", shapes: [toy, fuzz(R, at, turn)], art } } };
});

/** How much light reaches a place in the hair (0 to 1): rays from it to all sides, away from the head; what is near counts most. */
function covered(shapes, middle, far = 0.11) {
  const pos = [], index = []; for (const { g } of shapes) { const from = pos.length / 3; for (const x of g.attributes.position.array) pos.push(x); for (const i of g.index.array) index.push(from + i); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(index);
  const bvh = new MeshBVH(g), ray = new THREE.Ray(), DIRS = Array.from({ length: 12 }, (_, i) => { const z = Math.sqrt(1 - (i + 0.5) / 12), a = i * 2.39996, q = Math.sqrt(1 - z * z); return [q * Math.cos(a), q * Math.sin(a), z]; });
  return (p) => { const n = V(p.x - middle.x, Math.max(0, p.y - middle.y), p.z - middle.z).normalize(), x = Math.abs(n.y) < 0.9 ? V(0, 1, 0).cross(n).normalize() : V(1, 0, 0).cross(n).normalize(), y = n.clone().cross(x); let open = 0; ray.origin.copy(p).addScaledVector(n, 0.003);
    for (const [a, b, c] of DIRS) { ray.direction.set(0, 0, 0).addScaledVector(x, a).addScaledVector(y, b).addScaledVector(n, c); const h = bvh.raycastFirst(ray, THREE.DoubleSide); open += h && h.distance < far ? (h.distance / far) ** 0.7 : 1; } return open / DIRS.length; };
}
// ================================================================ long straight hair, cut off straight, with a fringe (Pop Star: parted in the middle, so that the friend's star stays free)
item("hair", "hat", async (look, K, own, name) => {
  const { L } = K, mids = V(HEAD.x, HEAD.y, 0), TOP = 1.86, LOW = 0.9, OPEN = look === "stage", WOOL = look === "tuft"; let count = 0;
  /** The colour goes by the height. Every lock has its own shade, its edges are darker; a soft band of light lies round the head. */
  const coloured = (s, { shade = 1, top = 0.7, edges = 0.64, glow = 1, tone } = {}) => { const i = count++, k0 = shade * [1, 0.85, 1.07, 0.8, 1.12, 0.92, 0.84, 1.03][i % 8], lit_ = 0.3 + 0.9 * luck(i, 5), up_ = 7 * (luck(i, 6) - 0.5), wave = 0.05 * (luck(i, 7) - 0.5); return Object.assign(s, { tint: (p, u, v) => { const x = Math.min(1, u > top ? 1 : Math.abs((2 * u) / top - 1)), { high } = onHead(p), k = clamp((TOP - p.y) / (TOP - LOW) + wave), up = p.y > 1.2 ? Math.exp(-(((high - 40 - up_) / 9) ** 2)) : 0.18 * Math.exp(-(((p.y - 1.05) / 0.05) ** 2)), band_ = up * lit_ * glow, dark = k0 * lerp(1.04, edges, smooth(0.4, 1, x)) * lerp(0.7, 1, smooth(1.9, 1.7, p.y)), base = (tone || L.hair)(k), glow_ = tone ? mix(base, WHITE, 0.4) : p.y > 1.2 ? L.glow : mix(base, WHITE, 0.4); return mix(base, glow_, Math.min(0.6, 0.6 * band_ * (1 - 0.8 * x * x))).map((c) => c * dark * (1 + 0.2 * band_)); } }); };
  /** A flat lock along places: [side, height, how far off] on the head, or points further down. It ends in several straight tips of slightly different length. */
  const FRIENDS = ["cat", "bear", "tiger", "kangaroo", "koala", "penguin"].map((f) => `alien-${f}`);
  const lock = (list, places, w, thick, { hairs = 3, fan = 1, cut = 0.965, tip = 0.1, start = 0.3, begin = 0.4, n = 11, long = 32, furrow = 3, taper = 0, thin = 1, ...o } = {}) => {
    const line = new THREE.CatmullRomCurve3(places.map((q) => (Array.isArray(q) ? headAt(...q) : q)), false, "centripetal"), seed = count + 7 * list.length, lean = 0.2 * thick * (list.length & 1 ? 1 : -1);
    const frame = (t) => { const c = line.getPointAt(clamp(t)), T_ = line.getTangentAt(clamp(t)), out = V(c.x - HEAD.x, Math.max(0, c.y - HEAD.y) * 0.9, c.z / 1.25).normalize(), N_ = out.addScaledVector(T_, -out.dot(T_)).normalize(); return { c, N_, B_: T_.clone().cross(N_) }; }, girth = (t) => lerp(start, 1, smooth(0, begin, t)) * lerp(1, 1 - taper, smooth(0.5, 1, t)), dome = (x) => Math.max(0, 1 - Math.abs(x) ** 2.4) ** 0.55;
    const leaf = (n_, long_, f, how) => { const top = Math.round(n_ * 0.7); list.push(coloured(panel((u, v) => { const i = u * n_, up = i <= top; return f(up ? (2 * i) / top - 1 : 1 - (2 * (i - top)) / (n_ - top), v, up); }, n_, long_, { middle: 0.36, facing: (p) => V(lerp(HEAD.x, p.x, p.y < 1.1 ? 0.2 : 0), Math.min(p.y, HEAD.y), p.y < 1.1 ? p.z * 0.2 : 0) }), { ...o, ...how })); };
    leaf(n, long, (x, v, up) => { const t = v * cut, { c, N_, B_ } = frame(t), end = Math.max(0.03, 1 - clamp((v - 1 + tip) / tip) ** 2.5) ** 0.7, form = girth(t); return c.addScaledVector(B_, x * w * form * lerp(1, end, 0.35)).addScaledVector(N_, ((up ? thick * dome(x) * (1 - 0.13 * Math.cos(x * Math.PI * furrow)) : -0.4 * thick * dome(x)) + lean * x) * form * end); });
    for (let i = 0; i < hairs; i++) {
      const q = (k) => luck(seed + 13 * i, k), x0 = hairs > 1 ? lerp(-0.84, 0.84, i / (hairs - 1)) + 0.2 * (q(1) - 0.5) : 0.3 * (q(1) - 0.5), a = lerp(0.15, 0.5, q(2)), b = lerp(cut - 0.01, 1, i === Math.floor(hairs / 2) ? 1 : q(3)), wide_ = w * lerp(0.24, 0.42, q(4)) * thin, deep = wide_ * 0.42 + 0.002, rise = thick * (0.12 + 0.76 * dome(x0)) + 0.003 * q(6);
      leaf(6, 24, (x, v, up) => { const t = lerp(a, b, v), { c, N_, B_ } = frame(t), g = smooth(0, 0.6, v), f = Math.max(0.02, smooth(0, 0.45, v) * (1 - clamp((v - 0.8) / 0.2) ** 2.6)); return c.addScaledVector(B_, x0 * w * girth(t) * lerp(1, fan, smooth(0.5, 1, t)) + x * wide_ * f).addScaledVector(N_, lean * x0 * girth(t) + lerp(-0.45 * thick, rise * lerp(1, 0.6, smooth(cut - 0.2, 1, t)), g) + (up ? deep : -0.5 * deep) * dome(x) * f); }, { edges: 0.7 });
    }
  };
  // ---- all round it falls from the crown straight down to the shoulders
  const back = [], fringe = [], front = { 1: [], "-1": [] }, off180 = (d) => Math.abs(d - 180), ends = (d) => lerp(OPEN ? 0.9 : 0.915, 0.985, smooth(50, 84, off180(d)));
  const room = (() => { const Y = Array.from({ length: 10 }, (_, i) => 0.62 + i * 0.0405), rows = Y.map((y) => Array.from({ length: 72 }, (_, k) => { const q = torso(y, (k / 72) * TAU, 0).p; return Math.hypot(q.x - C, q.z); })); return (y, e) => { const i = clamp((y - 0.62) / 0.3645) * 9, x = ((((e / TAU) % 1) + 1) % 1) * 72, g = (r) => lerp(r[Math.floor(x) % 72], r[(Math.floor(x) + 1) % 72], x % 1), j = Math.min(8, Math.floor(i)); return lerp(g(rows[j]), g(rows[j + 1]), i - j); }; })();
  /** From the crown over the head, then in one even line down to `end`, clear of the jacket. */
  const fall = (d, end, lift) => { const s = d > 180 ? d - 360 : d, w = d / DEG, r0 = 0.545, need = (() => { let r = 0; for (const y of [1.02, end]) { const x = 0.05, e = Math.atan2(Math.sin(w) * 1.12, Math.cos(w)), R = room(Math.min(y, 0.98), e) + 0.09, dx = Math.cos(w), dz = 1.12 * Math.sin(w), A = dx * dx + dz * dz, B = x * dx, c = x * x - R * R; r = Math.max(r, (-B + Math.sqrt(Math.max(0, B * B - A * c))) / A); } return r; })(), r1 = Math.max(lerp(0.5, 0.535, smooth(60, 100, off180(d))), need);
    return [[s * 0.985, 84, 0.036 + lift * 0.5], [s, 70, 0.05 + lift], [s, 52, 0.046 + lift], [s, 32, 0.044 + lift], [s, 12, 0.04 + lift], ...[0.3, 0.65, 1].map((k) => { const y = lerp(1.32, end, k), r = lerp(r0, r1, smooth(0, 1, k)) + lift; return V(HEAD.x + r * Math.cos(w), y, r * 1.12 * Math.sin(w)); })]; };
  const FROM = 66, wide_ = (d, w) => w * lerp(1, 0.94, smooth(60, 90, off180(d)));
  for (let i = 0; i < 27; i++) { const d = FROM + (i * (360 - 2 * FROM)) / 26; lock(back, fall(d, ends(d) + 0.018 * (luck(i, 31) - 0.5), 0.004 * (i % 2)), wide_(d, 0.062), 0.034, { hairs: 3, long: 26, n: 10 }); }
  for (let i = 0; i < 20; i++) { const d = FROM + 4 + (i * (352 - 2 * FROM)) / 19 + 4 * (luck(i, 41) - 0.5); lock(back, fall(d, ends(d) + 0.03 * (luck(i, 42) - 0.3), 0.024), wide_(d, 0.026), 0.018, { hairs: 1, n: 8, long: 24, furrow: 1, start: 0.12 }); }
  // ---- the fringe
  if (!OPEN) {
    const R = [[-53, 11.5], [-45, 14.5], [-36, 16.5], [-27, 17.6], [-18.5, 18.2], [-10, 17.8], [-1.5, 18.2], [7, 17.8], [15.5, 18.2], [24, 17.6], [33, 16.5], [41.5, 14.5], [49, 12]], jag = WOOL ? 3.4 : 1.6;
    for (const [i, [a, h]] of R.entries()) { const e = h + jag * (luck(i, 51) - 0.5) + (WOOL ? 1.6 * bump(a - 4, 9) : 0), q = 0.004 * (i % 2); lock(fringe, [[a * 0.35 + 1, 72, 0.05], [a * 0.72 + 1, 56, 0.06 + q], [a * 0.95, 42, 0.062 + q], [a, 31, 0.06 + q], [a * 1.01, e, 0.054 + q]], 0.049, 0.032, { hairs: 6, thin: 0.62, long: 24, cut: 0.965, tip: 0.1 }); }
    for (const [i, [a, h]] of R.slice(0, -1).entries()) { const b = a + 4.4, e = h - 0.6 + 2 * jag * (luck(i, 52) - 0.4); lock(fringe, [[b * 0.4 + 1, 69, 0.066], [b * 0.76 + 1, 54, 0.08], [b * 0.97, 40, 0.082], [b, 30, 0.078], [b * 1.01, e, 0.07]], 0.021, 0.017, { hairs: 1, n: 8, long: 20, furrow: 1, start: 0.12, cut: 0.95, tip: 0.2 }); }
    // flat on the forehead below it, so that no fur and no star shows through
    for (let i = 0; i < 10; i++) { const a = -48 + i * 10.4; lock(fringe, [[a * 0.8, 60, 0.03], [a, 42, 0.03], [a, 20.5, 0.024]], 0.06, 0.012, { hairs: 0, n: 8, long: 14, shade: 0.8 }); }
  } else for (const m of [1, -1]) {
    // From the parting two curtains open like those of a stage; the friend's star shines between them.
    const X = (a) => m * a - 3, sweep = (pts, w, o = {}) => lock(fringe, pts.map(([a, h, q]) => [X(a), h, q]), w, 0.036, { long: 34, cut: 0.95, tip: 0.22, taper: 0.3, ...o });
    sweep([[2, 74, 0.045], [8.5, 60, 0.056], [17.5, 46, 0.056], [28, 34, 0.054], [38, 22, 0.052], [47, 8, 0.05], [53, -8, 0.045]], 0.043);
    sweep([[3, 76, 0.05], [12, 62, 0.064], [23, 48, 0.066], [35, 35, 0.064], [46, 21, 0.062], [55, 5, 0.06], [59, -14, 0.056]], 0.05);
    sweep([[5, 78, 0.05], [19, 64, 0.064], [33, 50, 0.066], [46, 36, 0.066], [57, 20, 0.064], [64, 4, 0.062], [66, -14, 0.06]], 0.052);
    sweep([[2, 75, 0.066], [10, 61, 0.082], [20, 46.5, 0.084], [31, 33.5, 0.082], [42, 20.5, 0.08], [51, 5, 0.076], [56, -11, 0.07]], 0.02, { hairs: 1, n: 8, furrow: 1, start: 0.12 });
    sweep([[4, 77, 0.066], [16, 63, 0.084], [28, 49, 0.088], [41, 35, 0.086], [52, 20, 0.084], [60, 4, 0.08], [63, -14, 0.076]], 0.021, { hairs: 1, n: 8, furrow: 1, start: 0.12 });
  }
  // ---- beside the face long locks that fall in front of the shoulders
  for (const m of [1, -1]) {
    const S = m > 0 ? 1 : -1, drop = (a, q, [x, y, z], w, thick, o = {}) => { const from = headAt(a + 2, -8, q), to = V(x, y, z), go = (k, o_) => { const p = from.clone().lerp(to, k), n = V(p.x - 0.1, 0, p.z).normalize(); p.addScaledVector(n, o_); return V(p.x, p.y, m * p.z); }; lock(front[S], [...(OPEN ? [[a * 0.5, 66], [a * 0.82, 48]] : [[a * 0.36, 70], [a * 0.78, 51]]).map(([s, h]) => [m * s, h, q + 0.004]), [m * a, 29, q], [m * (a + 2), 8, q], go(0, 0), go(0.5, 0.012), go(1, 0)], w, thick, { long: 36, begin: 0.3, ...o }); };
    const YELLOW = look === "art" && m > 0, thin = { hairs: 1, n: 8, furrow: 1, start: 0.12 };
    drop(70, 0.05, [0.47, 0.945, 0.6], 0.056, 0.034); drop(62, 0.056, [0.535, 0.905, 0.545], 0.054, 0.034, { shade: 0.95 }); drop(54.5, 0.06, [0.595, 0.875, 0.485], 0.05, 0.034);
    if (YELLOW) { drop(47.5, 0.078, [0.645, 0.86, 0.41], 0.042, 0.033, { tone: L.streak, taper: 0.35, tip: 0.3, hairs: 4, shade: 1.12 }); drop(50, 0.102, [0.66, 0.89, 0.44], 0.018, 0.015, { ...thin, tone: L.streak, taper: 0.5, shade: 1.12 }); }
    else drop(48.5, 0.066, [0.635, 0.885, 0.415], 0.038, 0.03, { taper: 0.4, tip: 0.3 });
    drop(58, 0.083, [0.585, 0.9, 0.525], 0.02, 0.017, thin); drop(66, 0.08, [0.52, 0.925, 0.585], 0.021, 0.017, thin);
  }
  // ---- plain hair below everything, so that no fur shows between the locks
  const EDGE = OPEN ? [[-180, -30], [-72, -30], [-62, -12], [-52, 10], [-40, 24], [-27, 38], [-16, 52], [-3, 66], [10, 52], [21, 38], [34, 24], [46, 10], [56, -12], [66, -30], [180, -30]] : [[-180, -30], [-72, -30], [-62, -14], [-54, 12], [-44, 25], [40, 25], [50, 12], [58, -14], [68, -30], [180, -30]], lowest = (t) => { const s = round_(t) * DEG; let i = 1; while (i < EDGE.length - 1 && EDGE[i][0] < s) i++; const [a, b] = [EDGE[i - 1], EDGE[i]]; return lerp(a[1], b[1], smooth(a[0], b[0], s)); };
  const under = coloured(panel((u, v) => { const t = u * TAU - Math.PI, h = lerp(90, lowest(t), v); return headAt(t * DEG, h, 0.018 + 0.026 * smooth(60, 82, h) - 0.008 * smooth(0.95, 1, v)); }, 120, 24, { facing: () => mids }), { shade: 0.6, top: 2, edges: 1, glow: 0 }), curtain = coloured(panel((u, v) => { const d = lerp(FROM + 2, 358 - FROM, u), c = new THREE.CatmullRomCurve3(fall(d, ends(d) + 0.085, -0.022).slice(3).map((q) => (Array.isArray(q) ? headAt(...q) : q)), false, "centripetal"); return c.getPoint(v); }, 60, 14, { facing: () => mids }), { shade: 0.62, top: 2, edges: 1, glow: 0 });
  for (const s of [under, curtain]) s.tint = ((f) => (p, u, v) => f(p, 1, v))(s.tint);
  // ---- fine glittering threads in the hair of the pop star
  const tinsel = []; if (OPEN) for (let i = 0; i < 13; i++) { const d = FROM + 8 + (i * (344 - 2 * FROM)) / 12 + 5 * (luck(i, 61) - 0.5), line = new THREE.CatmullRomCurve3(fall(d, ends(d) + 0.02, 0.0425).slice(1).map((q) => (Array.isArray(q) ? headAt(...q) : q)), false, "centripetal"), s = tube(line.getSpacedPoints(60), { a: 0.0021, b: 0.0034, mid: mids.toArray(), seg: 90, round: 6 }); s.tint = (p, t) => { const k = luck(Math.floor(t * 88) + 200 * i, 3); return k > 0.55 ? mix(ink("#ffd6ff"), WHITE, k) : mix(L.hair(clamp((TOP - p.y) / (TOP - LOW))), WHITE, 0.25); }; tinsel.push(s); }
  // The game rounds the heads and pushes what is beside the cheeks further out than what is above and below it, which would bend hair that falls straight:
  // here it gives way by as much, so that it comes out straight (the middle of what the six heads do).
  const pushed = (p) => { const m = toRest(p), sum = V(0, 0, 0); for (const f of FRIENDS) { const q = onHeadShape(f, m.toArray()); sum.add(V(q[0], m.y, q[2])); } return fromRest(sum.divideScalar(FRIENDS.length)).sub(p); };
  const straight = (p) => { const k = smooth(1.34, 1.2, p.y); if (!k) return p; const goal = p.clone().add(pushed(V(p.x, 1.26, p.z))), q = p.clone(); for (let i = 0; i < 6; i++) q.add(goal.clone().sub(q).sub(pushed(q)).multiplyScalar(0.8)); return p.clone().lerp(q, k); };
  // ---- what swings: the locks in front, and the back in three parts
  const SOFT = { inward: 0, damping: 5, boost: 0.8, gravity: 4, maxAngle: 0.24, stiffness: 46, breeze: 1 }, CALM = { ...SOFT, maxAngle: 0.12, tailRoom: -9, backRoom: -9 }, chains = [], chain = (n, line, settings) => chains.push({ name: n, line, settings }) - 1, marks = [], mark = (list, hold) => { for (const x of list) marks.push([x, hold]); }, FREE = (y) => smooth(1.18, 0.95, y);
  for (const m of [1, -1]) { const i = chain(`Front${m > 0 ? "R" : "L"}`, [0, 0.33, 0.67, 1].map((k) => { const p = headAt(60, -8, 0.056).lerp(V(0.565, 0.88, 0.515), k); return straight(p.setZ(p.z * m)); }), SOFT); mark(front[m], (p) => [[i, smooth(1.22, 1.0, p.y)]]); }
  for (const x of new Set([...back, curtain, ...tinsel, ...front[1], ...front[-1]])) { const P = x.g.attributes.position, v = V(0, 0, 0); for (let i = 0; i < P.count; i++) { straight(v.fromBufferAttribute(P, i)).toArray(P.array, 3 * i); } x.g.computeVertexNormals?.(); }
  const B = [232, 180, 128].map((d, i) => { const c = new THREE.CatmullRomCurve3(fall(d, ends(d), 0).map((q) => (Array.isArray(q) ? headAt(...q) : q)), false, "centripetal").getSpacedPoints(200); return chain(`Back${i}`, [1.18, 1.08, 0.98, ends(d)].map((y) => c.reduce((a, q) => (Math.abs(q.y - y) < Math.abs(a.y - y) ? q : a))).map(straight), CALM); }); mark([...back, curtain, ...tinsel], (p) => { const k = FREE(p.y), x = clamp((p.z + 0.44) / 0.44, 0, 2), i = Math.min(1, Math.floor(x)), f = smooth(0, 1, x - i); return [[B[i], k * (1 - f)], [B[i + 1], k * f]]; });
  own.swing = { name: "Swing", parts: /_Swing/, chains, hold: swinging(marks) };
  const hair = await fabric("crimson-ribbon/hair.webp", { wide: 0.22, size: 512, colour: [0.97, 0.97, 0.97], own: 0, deep: 1.7, high: 0.003, full: { high: 0.38, size: 448, gloss: 1, dark: 0.28 } }), SHINE = { rough: 0.42, sheen: 0.12, sheenColor: L.glow.map((c) => c), coat: 0.05, shine: 1, foil: { shift: OPEN ? 0.1 : 0.04, shine: 0.14 } }; delete SHINE.sheenColor; SHINE.sheen = 0;
  const still = light(clad(hair, fringe), 0.6, 0.003), base = light(clad(hair, [under]), 0.4), loose = light(clad(hair, [...back, ...front[1], ...front[-1]]), 0.6, 0.003), low = light(clad(hair, [curtain]), 0.6), dim = covered([...still, ...loose, ...base, ...low], mids);
  for (const s of [...still, ...loose, ...base, ...low]) { const f = s.tint; s.tint = (p, u, v) => { const k = dim(p); return f(p, u, v).map((c) => c ** lerp(1.35, 1, k) * lerp(0.5, 1, k)); }; }
  const SHIMMER = OPEN && await SMALL.foil({ wide: 0.05 });
  return { extra: { [`${name}_Hair`]: { ...SHINE, art: hair, shapes: [...base, ...still] }, [`${name}_SwingHair`]: { ...SHINE, art: hair, shapes: [...low, ...loose] }, ...(OPEN ? { [`${name}_SwingTinsel`]: { rough: 0.2, coat: 0.4, shine: 2.4, metal: 0.3, glow: 0.15, foil: { shift: 0.3, shine: 0.9 }, art: SHIMMER, shapes: clad(SHIMMER, tinsel) } } : {}) } };
});

// ================================================================ big sunglasses: pushed up on the hair, on the bare forehead, or over the eyes
item("glasses", "accessory", async (look, K, own) => {
  const { L, put } = K, MARBLE = look === "tuft", CLEAR = look === "stage";
  /** foot: the middle of the bridge; lean: how far they lie back (radians); round: how much the front bends; arm: where the temples run [side, height, off] ... */
  const pair = ({ foot, lean, round, big = 1, arm }) => {
    const frame = [], lens = [], O = foot, cos = Math.cos(lean), sin = Math.sin(lean), wear = (x, y, z) => { const a = (x * big) / round, f = (round + z * big) * Math.cos(a) - round; return V(O.x + f * cos - y * big * sin, O.y + f * sin + y * big * cos, (round + z * big) * Math.sin(a)); }, back_ = V(O.x - cos * 0.6, O.y - sin * 0.6, 0);
    const EYE = 0.212, W = 0.162, H = 0.121, pow = (x, k) => Math.sign(x) * Math.abs(x) ** k, shape = (t, grow = 0) => { const c = Math.cos(t), s = Math.sin(t), x = (W + grow) * pow(c, 0.74), y = (H + grow) * pow(s, 0.78); return [x * (1 + 0.05 * (y / H)), y + 0.016 * smooth(0.02, 0.17, x) * (y > 0 ? 1 : 0.5) - 0.006 * smooth(-0.05, -0.16, x)]; }; // a little wider at the top, its outer corner lifted
    for (const m of [1, -1]) {
      const at = (t, grow, z) => { const [x, y] = shape(t, grow); return wear(m * (EYE + x), y, z); }, N = 72, ring = Array.from({ length: N }, (_, i) => at((i / N) * TAU, 0.017, 0.0)), centre = wear(m * EYE, 0, 0);
      frame.push(tube(ring, { closed: true, a: 0.023 * big, b: 0.0225 * big, mid: centre.toArray(), seg: 120, round: 16, flat: 2.7 }));
      const glass = panel((u, v) => { const k = Math.sin((v * Math.PI) / 2), [x, y] = shape(u * TAU, 0.003); return wear(m * (EYE + x * k), y * k, 0.0 + 0.012 * (1 - k ** 2.4)); }, 56, 9, { facing: () => back_ }), P = glass.g.attributes.position; for (let i = 0; i < P.count; i++) { const [x, y] = shape(glass.pat[2 * i] * TAU, 0.003), k = Math.sin((glass.pat[2 * i + 1] * Math.PI) / 2); glass.pat[2 * i] = x * k; glass.pat[2 * i + 1] = y * k; glass.uv.set(look === "art" ? [0.5 + (x * k) / 0.35, 0.5 - (y * k) / 0.27] : [(m * x * k) / 0.34 + 0.21, 0.4 - (y * k) / 0.34], 2 * i); } lens.push(glass); // the picture lies straight on the glass
      // The temple starts at the outer upper corner and runs back along the head.
      const hinge = [wear(m * (EYE + W + 0.012), 0.062, -0.002), wear(m * (EYE + W + 0.026), 0.06, -0.03)], line = [...hinge, ...arm.map(([s, h, o]) => headAt(m * s, h, o))]; frame.push(tube(line, { a: (t) => 0.0125 * big * lerp(1, 1.15, smooth(0.7, 1, t)), b: (t) => 0.021 * big * lerp(1, 1.2, smooth(0.65, 0.95, t)), mid: [HEAD.x, HEAD.y, 0], seg: 60, round: 12, flat: 2.6 }));
      frame.push(moved(cushion(rounded([[-0.012, -0.0075], [0.012, -0.0075], [0.012, 0.0075], [-0.012, 0.0075]], 0.35), 0.005, { around: 20, rings: 3 }), standing(wear(m * (EYE + W + 0.002), 0.066, 0.0225), wear(m * (EYE + W + 0.002), 0.066, 0.05).sub(wear(m * (EYE + W + 0.002), 0.066, 0)))));
    }
    frame.push(tube([-0.075, -0.05, -0.022, 0, 0.022, 0.05, 0.075].map((x) => wear(x, 0.034 + 0.017 * (1 - (x / 0.07) ** 2), 0.004)), { a: 0.0165 * big, b: 0.0175 * big, mid: back_.toArray(), seg: 26, round: 14, flat: 2.5 }));
    return { frame, lens };
  };
  const up = pair({ foot: headAt(0, 47.5, 0.155), lean: 0.73, round: 0.56, arm: [[64, 41, 0.115], [82, 35, 0.1], [99, 29, 0.086], [113, 24, 0.07]] }), shapes = {
    NoHood_Fit: pair({ foot: headAt(0, 46, 0.045), lean: 0.6, round: 0.56, arm: [[62, 40, 0.035], [80, 34, 0.02], [98, 28, 0.018], [112, 23, 0.018]] }),
    OverEyes_Fit: pair({ foot: V(0.822, 1.378, 0), lean: 0.03, round: 0.68, big: 1.22, arm: [[66, 10, 0.05], [82, 9, 0.026], [98, 7, 0.022], [114, 3, 0.02]] }),
  };
  const way = new Map(), all = [], spot = (x) => Math.round(x * 2000), names = Object.keys(shapes); for (const kind of ["frame", "lens"]) up[kind].forEach(({ g }, i) => { const P = g.attributes.position, others = names.map((n) => shapes[n][kind][i].g.attributes.position), at = (A, k) => V(A.getX(k), A.getY(k), A.getZ(k)); for (let k = 0; k < P.count; k++) { const p = at(P, k), d = others.map((Q) => at(Q, k).sub(p)); way.set(p.toArray().map(spot).join(), d); all.push({ p, d }); } });
  const moves = (p) => way.get(p.toArray().map(spot).join()) || all.reduce((best, q) => (q.p.distanceToSquared(p) < best.p.distanceToSquared(p) ? q : best)).d; own.morphs = Object.fromEntries(names.map((n, k) => [n, (p) => moves(p)[k].clone()]));
  put("Frame", up.frame, MARBLE ? null : CLEAR ? "#ff4fae" : L.frame);
  const rainbow = steps([0, "#ff1e6e"], [0.18, "#ff6a14"], [0.34, "#ffd214"], [0.5, "#22d66a"], [0.66, "#12b4f0"], [0.82, "#3a3cf0"], [1, "#8a1ee6"]); put("Lens", up.lens, CLEAR ? (p, x, y) => rainbow(clamp(0.5 + 2.3 * x - 1.6 * y)) : (p, x, y) => (look === "art" ? mix([1, 1, 1], [1, 0.82, 0.7], smooth(-0.02, 0.12, y)) : mix(ink(L.lens), WHITE, 0.22 * smooth(0.08, -0.1, y))));
  return { Frame: CLEAR ? { rough: 0.1, coat: 0.6, shine: 1.9, foil: { shift: 0.3, shine: 0.7, clear: [0.66, 0.96] }, art: await fabric(`${BUBBLE}foil.webp`, { wide: 0.17, size: 320, colour: grey(0.8), own: 0, deep: 1.1, high: 0.0008, glint: { colour: [1, 1, 1], from: 1.7, to: 2.6 } }), lay: true, glitter: { across: 17, down: 13, share: 0.8, bright: 0.95, round: 1 } } : { rough: 0.16, coat: 0.8, shine: 2, foil: { shift: 0.02, shine: 0.35 }, art: MARBLE ? await fabric(file("tuft", "marble"), { wide: 0.26, size: 384, own: 1, deep: 1, high: 0.0003, quality: 82, bumpy: 128 }) : await fabric(file("art", "dots"), { wide: 0.085, size: 256, colour: grey(1), own: 0, deep: 1.2, high: 0.0003, bumpy: 128 }), lay: true, share: 0.75, error: 0.0015 }, Lens: CLEAR ? { rough: 0.08, coat: 0.7, shine: 2.4, metal: 0.25, foil: { shift: 0.35, shine: 1.1 }, art: await SMALL.light({ size: 256 }) } : { rough: 0.05, coat: 0.7, shine: 2.2, foil: { shift: 0.04, shine: 0.6, clear: [0.74, 0.96] }, art: look === "art" ? await fabric(file("art", "lens"), { wide: 0.35, size: 256, own: 1, deep: 1, high: 0, quality: 84, bumpy: 16 }) : await SMALL.light({ size: 256 }) } };
});

// ================================================================ two leaf-shaped hair clips
item("clips", "ears", async (look, K, own) => {
  const HEART = look === "art" && await comicHeart("#ff1f94"), { put } = K, OFF = 0.112, S = 47, H = 27, leaf = (big) => (t) => { const a = t * TAU, c = Math.cos(a), s = Math.sin(a); return [big * 0.096 * Math.sign(c) * Math.abs(c) ** 0.86, big * 0.053 * Math.sign(s) * Math.abs(s) ** 1.85]; }, places = [];
  for (const m of [1, -1]) {
    const p = headAt(m * S, H, OFF), n = p.clone().sub(headAt(m * S, H, 0)).normalize(), at = standing(p, n, { turn: m * (look === "stage" ? -0.95 : -0.5) }), on = (s) => moved(s, at), up = (x, y, z, r = 0) => new THREE.Matrix4().makeTranslation(x, y, z).multiply(new THREE.Matrix4().makeRotationZ(r)); places.push({ p, n, m });
    if (look === "art") { // aqua enamel, bent like two little wings, with a pink heart
      put("Gloss", on(cushion(leaf(1), 0.018, { around: 60, rings: 7 })), "#12b8cc"); put("Gloss", on(tube(Array.from({ length: 60 }, (_, i) => [...leaf(1.0)(i / 60), 0.002]), { closed: true, a: 0.0045, b: 0.0045, seg: 90, round: 8 })), "#0a8ca4"); put("Heart", on(moved(HEART.fit(cushion(heartOutline(0.03), 0.012, { around: 48, rings: 6 }), heartOutline(0.03)), up(0, 0, 0.0135, m * 0.5))));
    } else if (look === "stage") { // golden leaf with ribs, a pink crystal in it
      put("Gold", on(cushion(leaf(1), 0.012, { around: 60, rings: 7 })), "#eea41c"); put("Gold", on(tube(Array.from({ length: 60 }, (_, i) => [...leaf(1.0)(i / 60), 0.002]), { closed: true, a: 0.0055, b: 0.0055, seg: 90, round: 8 })), "#ffbe3c"); for (const s of [1, -1]) for (const k of [-0.75, -0.45, 0.45, 0.75]) put("Gold", on(tube([[k * 0.05, 0, 0.011], [k * 0.07, s * 0.014, 0.0105], [k * 0.082, s * 0.026 * (1 - 0.4 * Math.abs(k)), 0.005]], { a: 0.0028, b: 0.0032, seg: 10, round: 7 })), "#ffc850");
      const flat = (x, y, z = 0) => ({ p: V(x, y, z + 0.0095).applyMatrix4(at), n }); put("Stones", gem(flat, ovalCorners(0.034, 0.0225), { high: 0.018, tone: ramp("#6a0048", "#d00074", "#ff3aa8", "#ffc4e6"), seed: m + 3 })); put("Gold", setting(flat, rounded(ovalCorners(0.034, 0.0225), 0.2), 0.004, { off: 0.003 }), "#ffc040");
    } else { // a shiny lime leaf with a vein and three orange berries
      const blade = cushion(leaf(1.08), 0.02, { around: 60, rings: 8 }); for (let i = 0; i < blade.uv.length; i += 2) { const x = blade.uv[i] > 0.11 ? 0 : blade.uv[i], y = blade.uv[i + 1]; blade.uv.set([0.5 + y / 0.122, 0.5 - x / 0.24], i); } put("Leaf", on(blade), "#7cc810"); put("Gloss", on(tube([[-0.092, 0, 0.0], [-0.05, 0.002, 0.0145], [0, 0, 0.0205], [0.05, -0.002, 0.0145], [0.092, 0, 0]], { a: 0.0034, b: 0.004, seg: 30, round: 8 })), "#b4e050"); for (const [x, y, r] of [[-0.036, 0.004, 0.0145], [0.0, -0.003, 0.017], [0.037, 0.003, 0.0145]]) put("Berry", on(puffs([[[x, y, 0.0225], r]], { detail: 3 })), "#ff7a0a");
    }
  }
  own.morphs = { NoHood_Fit: (p) => { const q = places[p.z > 0 ? 0 : 1]; return q.n.clone().multiplyScalar(-(OFF - 0.008)); } };
  return { Stones: { ...CRYSTAL, flat: true, glow: 0, art: await SMALL.light({ wide: 0.06 }), lay: "box" }, Heart: { ...GLOSS, art: HEART?.art }, Berry: { ...GLOSS, art: await SMALL.bubbles({ wide: 0.05, deep: 1.3 }), lay: true },
    Leaf: { ...GLOSS, art: await fabric("puffbeard/feather.webp", { wide: 0.12, size: 256, colour: grey(0.8), own: 0, deep: 1.15, high: 0.0022, quality: 80 }) }, // a feather, but in lime it is a leaf with its veins
    ...(look === "art" ? { Gloss: { ...GLOSS, art: await fabric(file("art", "dots"), { wide: 0.075, size: 256, colour: grey(1), own: 0, deep: 1.1, high: 0.0006, quality: 82 }), lay: true } } : {}) };
});

await makeItems(ITEMS);
