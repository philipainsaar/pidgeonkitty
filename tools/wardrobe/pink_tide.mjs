// The Pink Tide Graffiti surf outfit as loose items, after the user's own model (Pink_Tide_Graffiti.blend) and the three drawings they chose, in three looks. Run in the repo root:
//
//   node tools/wardrobe/pink_tide.mjs [tide-wave-tee tide-bubble-hair ...] [--out <folder>]
//
//   tide-wave-...     Pink Wave Mural: one giant pink wave under a yellow sky, turquoise trims
//   tide-bubble-...   Bubble Graffiti: puffy graffiti shapes that spell nothing (the user wants no words on the clothes), violet and lime
//   tide-monster-...  Sea Monster Party: octopus, pufferfish, shark and jellyfish, teal, hot pink and mango
//
// Each look has a cropped T-shirt with a small stand-up collar, wide board shorts, wrist cuffs and ankle straps with big buckles and ribbons that swing, long wavy hair with coloured
// tips, and a surfboard for the paw (held/held-tide-...-board; on the back the long hair would hide it). The pictures were drawn for this outfit (art/wardrobe_prints/pink-tide-graffiti, laid out
// by from_model/tide_prints.py); puff_print.mjs makes thick raised rubber of them. Afterwards: measure_room.mjs, fit.mjs and publish.mjs.
import "../character/control_rig/quiet.mjs";
import { C, DEG, HEAD, TAU, band, body, clad, clamp, cord, even, fabric, headAt, lerp, light, makeItems, neckline, outside, panel, ring, torso, way } from "./outfit_kit.mjs";
import { ridge, widePants } from "./draped_shapes.mjs";
import { SLEEVE, buckle, deg, lathe, onCloth, side, swinging } from "./foil_shapes.mjs";
import { luck } from "./prism_shapes.mjs";
import { puffPrint } from "./puff_print.mjs";
import { smoothArt, stitches, tinted } from "./sewn_shapes.mjs";
import { THREE, V, cushion, ink, mix, moved, rounded, smooth, standing, tube } from "./soft_shapes.mjs";

const OUT = "pink-tide-graffiti/", WHITE = [1, 1, 1], round_ = (t) => Math.atan2(Math.sin(t), Math.cos(t)), grey = (k) => [k, k, k];
const steps = (...list) => { const l = list.map(([k, c]) => [k, ink(c)]); return (x) => { let i = 1; while (i < l.length - 1 && l[i][0] < x) i++; return mix(l[i - 1][1], l[i][1], smooth(0, 1, clamp((x - l[i - 1][0]) / (l[i][0] - l[i - 1][0])))); }; };
const LOOKS = {
  wave: { name: "TideWave", rib: "#08aebb", thread: "#ffd21f", cuff: "#08a9b8", buckle: "#ff1f86", waist: "#f0117c", cord: "#ffffff", tip: "#ff2f94", rim: "#06a3b2", line: "#ffd21f",
    hair: steps([0, "#e00a6c"], [0.44, "#f2187f"], [0.6, "#c82bb0"], [0.71, "#6a5ce0"], [0.81, "#12aed6"], [1, "#12d4d0"]), streaks: [] },
  bubble: { name: "TideBubble", rib: "#5316cf", thread: "#b4ee14", cuff: "#ff1f8f", buckle: "#b4ee14", waist: "#a9e610", cord: "#ff2f9b", tip: "#ffc81c", rim: "#a6e60c", line: "#ffffff",
    hair: steps([0, "#5210cf"], [0.09, "#6a18e2"], [0.2, "#cf1fb8"], [0.32, "#ff2196"], [0.72, "#ff2a96"], [0.83, "#ffb648"], [0.91, "#d2f030"], [1, "#b2f012"]), streaks: ["#b4f012"] },
  monster: { name: "TideMonster", rib: "#ff6a00", thread: "#ff9a1e", cuff: "#ff6200", buckle: "#0a8c9c", waist: "#086a7e", cord: "#ff7a08", tip: "#ffb52e", rim: "#ff6400", line: "#ffffff",
    hair: steps([0, "#ff6222"], [0.3, "#ff5a48"], [0.52, "#fb2f8c"], [0.76, "#cf27b8"], [1, "#6a1ad0"]), streaks: [] },
};
const file = (look, part) => `${OUT}${look}-${part}.webp`;
const PRINT = { rough: 0.72, coat: 0.12, shine: 1.2, relief: 1.1 }, GLOSS = { rough: 0.24, coat: 0.55, shine: 1.9, foil: { shift: 0.03, shine: 0.25 } }, THREAD = { art: smoothArt, rough: 0.55, sheen: 0.2 };
const STRONG = { bright: 0.84, rich: 1.4, pink: 1.6 }; // the game's light makes prints paler
const rib = (colour, more = {}) => fabric("floating-bubblegum/rib.webp", { wide: 0.115, size: 384, colour: ink(colour), own: 0, deep: 0.95, high: 0.0042, quality: 78, bumpy: 320, full: { high: 0.7, size: 320, dark: 0.45 }, ...more });
const vinyl = (more = {}) => fabric("floating-bubblegum/patent.webp", { wide: 0.12, size: 320, colour: WHITE, own: 0, deep: 0.8, high: 0.0008, quality: 78, bumpy: 256, ...more });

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
const CALM = { wave: { tee: 0.055, shorts: 0.05 }, bubble: { tee: 0.12, shorts: 0.045 }, monster: { tee: 0.1, shorts: 0.09 } };

/** Collects the shapes of one item by what they are made of. */
function pieces(look) { const L = LOOKS[look], parts = {}, put = (to, s, colour) => { const list = [s].flat(9).filter(Boolean); if (colour) tinted(list, typeof colour === "string" ? ink(colour) : colour); (parts[to] ||= []).push(...list); return list; }; return { L, parts, put, sew: (at, o = {}) => put("Thread", stitches(at, { pitch: 0.0215, long: 0.7, r: 0.0023, off: 0.0009, colour: ink(L.thread), ...o })) }; }
const ITEMS = {};
/** One item in all three looks: make(look, K, item) returns { part: material without its shapes }; parts of K without one get what is usual for them. */
function item(id, slot, make, more = {}) {
  for (const look of Object.keys(LOOKS)) {
    const name = `${LOOKS[look].name}${id.replace(/(^|-)(.)/g, (_, a, c) => c.toUpperCase())}`;
    ITEMS[slot === "held" ? `held/held-tide-${look}-${id.replace("held-", "")}` : `tide-${look}-${id}`] = { slot, node: name, ...more, async make() {
      const K = pieces(look), own = (await make(look, K, this, name)) || {}, M = {};
      for (const [part, shapes] of Object.entries(K.parts)) {
        const m = own[part] || (part === "Thread" ? THREAD : part === "Gloss" ? { ...GLOSS, art: smoothArt } : null); if (!m) throw new Error(`${name}: what is ${part} made of?`);
        const { share, error = 0.003, edges = false, lay, ...material } = m; if (lay) clad(material.art, shapes, lay === true ? {} : lay); if (share) light(shapes, share, error, edges); M[`${name}_${part}`] = { ...material, shapes };
      }
      return { ...M, ...own.extra };
    } };
  }
}

// ================================================================ the T-shirt: loose and cropped, wide short sleeves, a small ribbed collar that stands up
item("tee", "top", async (look, K, own) => {
  const { L, put, sew } = K, HEM = 0.612, WIDE = 1.15, R = 0.5;
  const collar = even(neckline(0.0225, 8), 1).map((p) => p.setY(p.y - 0.008)), heights = Array.from({ length: 72 }, (_, i) => { const t = (i / 72) * TAU; let best = 9, y = 0; for (const p of collar) { const w = Math.abs(round_(Math.atan2(p.z, p.x - C) - t)); if (w < best) [best, y] = [w, p.y]; } return y; });
  const neck = (t) => { const x = (((t / TAU) % 1) + 1) % 1 * 72, i = Math.floor(x); let sum = 0; for (let k = -2; k <= 2; k++) sum += lerp(heights[(i + k + 72) % 72], heights[(i + k + 73) % 72], x - i); return sum / 5 - 0.012; }; // the edge lies inside the collar
  const long = [[[66, 0.86], [30, 0.7], -0.02, 0.007, 0.04], [[70, 0.78], [40, 0.66], -0.015, 0.0065, 0.034], [[112, 0.86], [150, 0.7], 0.02, 0.0075, 0.042], [[110, 0.78], [140, 0.66], 0.015, 0.0065, 0.036]].flatMap(([a, b, bend, high, wide]) => [1, -1].map((m) => ridge({ a: [((a[0] + 3 * m) * m * R) / 57.3, a[1] + 0.006 * m], b: [((b[0] - 2 * m) * m * R) / 57.3, b[1]], bend: bend * m, high: high * (1 + 0.12 * m), wide, from: 0.3, to: 0.35 })));
  const fold = (y, t) => { let f = 0; const a = round_(t); for (const r of long) f += r(a * R, y); return f + 0.004 * smooth(0.72, 0.64, y) * Math.sin(9 * t + 1.4 * Math.sin(3 * t) + 0.8) * smooth(0.606, 0.63, y); };
  const off = (y) => lerp(0.043, 0.032, smooth(HEM, 0.72, y)) - 0.014 * smooth(0.84, 0.95, y), on = (y, t, o = 0) => torso(y, t, off(y) + fold(y, t) + o), at = (y, t, o = 0) => on(y, t, o).p;
  const below = (d) => d - 0.018 * smooth(0, 0.032, d) * smooth(0.33, 0.16, d); // the picture lies a little lower, so that the collar covers none of it
  const shaded = (f) => grey(lerp(0.84, 1, smooth(-0.006, 0.002, f)));
  // Front and back, sewn together at the sides; the hem is the lower edge of the picture.
  for (const [from, bandOf, TALL] of [[-Math.PI / 2, [0, 0.32], 0.377], [Math.PI / 2, [0.32, 0.64], 0.357]]) {
    const nu = 84, nv = 30, T = (u) => from + u * Math.PI, Y = (u, v) => lerp(neck(T(u)), HEM, v), s = panel((u, v) => at(Y(u, v), T(u), -0.0095 * smooth(0.074, 0.042, neck(T(u)) - Y(u, v))), nu, nv), { across, up } = lengths(s, nu, nv, nu / 2);
    for (let i = 0; i < across.length; i++) s.uv.set(onBand(bandOf, 0.5 - across[i] / WIDE, 0.985 - below(up[i]) / TALL, CALM[look].tee), 2 * i); s.tint = (p, u, v) => shaded(fold(Y(u, v), T(u))); put("Print", s);
  }
  const seamAt = (y, o = 0) => (k) => { const t = k * TAU, q = on(y, t, o); return q; };
  put("Rib", band(Array.from({ length: 110 }, (_, i) => at(HEM, (i / 110) * TAU, 0.0015)), 0.0165, { thick: 0.0085, closed: true, mid: [C, HEM, 0], seg: 180, round: 12, flat: 2.8 })); sew(seamAt(HEM + 0.026)); sew(seamAt(HEM + 0.034));
  // The collar reaches down over the shirt: when the head tips far back it moves up a little, and still no fur shows below it.
  const wide = (y, t) => { const p = torso(y, t, 0).p; return Math.hypot(p.x - C, p.z); }, down = 0.0085, low = collar.map((p) => { const t = Math.atan2(p.z, p.x - C), r = Math.hypot(p.x - C, p.z), k = (r + Math.max(0, wide(p.y - down, t) - wide(p.y, t))) / r; return V(C + (p.x - C) * k, p.y - down, p.z * k); });
  put("Rib", band(low, 0.047, { thick: 0.0105, closed: true, mid: [0.22, 0.96, 0], seg: 130, round: 14, flat: 2.8 }));
  // The sleeves: they come out of the shirt at one round seam and open towards the paw.
  const FROM = -0.09, END = 0.106, HIGH = 0.182; // HIGH: how tall the strip of the sleeve is on the cloth, its middle lies on the outer side of the arm
  for (const m of [1, -1]) {
    const { a, d, put: arm, under, mid } = SLEEVE[m], crease = (t, q) => 0.0055 * Math.sin(46 * t + 1.5 * Math.sin(q + 0.7 * m) + 0.8 * Math.sin(2 * q)) * smooth(0.0, 0.05, t) * smooth(END + 0.01, END - 0.05, t) + 0.0035 * Math.sin(5 * q + 0.6 * m) * smooth(0.03, 0.1, t), full = (t, q) => lerp(0.028, 0.046, smooth(-0.02, 0.09, t)) * lerp(1, 0.55, under(q)), puffed = (t, q) => 0.012 * smooth(0.15, 0.8, Math.abs(Math.cos(q))) * smooth(END, END - 0.05, t), sleeve = (t, q, r = 0) => arm(t, q, full(t, q) + crease(t, q) + puffed(t, q) + r), Q = (u) => -Math.PI / 2 + u * TAU, strip = m > 0 ? [0.642, 0.818] : [0.822, 0.998];
    put("Rib", band(Array.from({ length: 54 }, (_, i) => sleeve(END, (i / 54) * TAU, 0.0012)), 0.0155, { thick: 0.0082, closed: true, mid: a.clone().addScaledVector(d, END).toArray(), seg: 96, round: 12, flat: 2.8 }));
    const ringed = (t, r) => (k) => { const q = k * TAU, p = sleeve(t, q, r), e = p.clone().sub(mid(p)).normalize(); return { p, n: e }; }; sew(ringed(END - 0.026, 0.0005)); sew(ringed(END - 0.034, 0.0005));
    // One round seam where the sleeve leaves the shirt.
    let seam = Array.from({ length: 64 }, (_, i) => { const q = (i / 64) * TAU; let lo = FROM, hi = END - 0.02; const inside = (t) => { const p = sleeve(t, q), y = clamp(p.y, 0.62, 0.96), w = Math.atan2(p.z, p.x - C), e = at(y, w); return Math.hypot(p.x - C, p.z) < Math.hypot(e.x - C, e.z); }; for (let k = 0; k < 14; k++) { const x = (lo + hi) / 2; if (inside(x)) lo = x; else hi = x; } return hi; }); for (let k = 0; k < 3; k++) seam = seam.map((x, i) => (2 * x + seam[(i + 1) % 64] + seam[(i + 63) % 64]) / 4);
    // The binding lies on whichever cloth is further out, so that it stays one whole ring (deep in the armpit it runs on inside).
    let line = seam.map((t, i) => { const p = sleeve(t, (i / 64) * TAU, 0.0012), e = at(clamp(p.y, 0.62, 0.96), Math.atan2(p.z, p.x - C), 0.0012), r = Math.hypot(p.x - C, p.z), more = Math.hypot(e.x - C, e.z) - r; return more > 0 ? V(C + ((p.x - C) * (r + more * smooth(0.032, 0.016, more))) / r, p.y, (p.z * (r + more * smooth(0.032, 0.016, more))) / r) : p; });
    for (let k = 0; k < 2; k++) line = line.map((p, i) => p.clone().multiplyScalar(0.5).addScaledVector(line[(i + 1) % 64], 0.25).addScaledVector(line[(i + 63) % 64], 0.25));
    line = line.map((p, i) => { const k = Math.sin((i / 64) * TAU); return p.clone().add(V(p.x - C, 0, p.z).normalize().multiplyScalar(0.0135 * smooth(-1, -0.72, k) * smooth(0.97, 0.6, k))); }); // a little higher in front and behind, because the shirt comes forward there when the arm hangs down
    put("Rib", cord(line, 0.0078, { closed: true, seg: 128, mid: a.toArray() }));
    // The sleeve begins at that ring, on top of the shirt, so nothing of it runs into the shirt when the arm hangs down.
    const of = (list, q, mix) => { const x = ((((q / TAU) % 1) + 1) % 1) * 64, i = Math.floor(x); return mix(list[i % 64], list[(i + 1) % 64], x - i); }, start = (q) => of(seam, q, lerp), edge = (q) => of(line, q, (x, y, k) => x.clone().lerp(y, k)), sewn = (t, q, r = 0) => sleeve(t, q, r).addScaledVector(edge(q).sub(sleeve(start(q), q)), smooth(0.045, 0, t - start(q))), down = (v, q) => lerp(start(q), END, v);
    const s = panel((u, v) => sewn(down(v, Q(u)), Q(u)), 72, 26, { facing: mid }), { across, up } = lengths(s, 72, 26, 36); for (let i = 0; i < across.length; i++) s.uv.set(onBand(strip, 0.5 - (m * across[i]) / (5.1 * HIGH), 0.985 - up[i] / HIGH, 1, 1), 2 * i); s.tint = (p, u, v) => shaded(crease(down(v, Q(u)), Q(u))); put("Print", s);
    sew((k) => { const q = k * TAU, p = sewn(start(q) + 0.016, q, 0.0005); return { p, n: p.clone().sub(mid(p)).normalize() }; });
  }
  const pulled = (k0) => (p) => V(p.x - C, 0, p.z).normalize().multiplyScalar(k0 * smooth(0.76, 0.66, p.y) * (Math.abs(p.z) < 0.58 ? 1 : 0));
  own.morphs = { PantsOn_Fit: pulled(0.02), SkirtOn_Fit: pulled(0.02) }; own.rooted = { still: (p) => smooth(0.78, 0.68, p.y) }; // the hem stays with the tummy when an arm is lifted
  return { Print: { ...PRINT, art: await puffPrint(file(look, "tee"), { tile: WIDE, bands: [0.32, 0.64, 0.82, 1], cloth: 0.88, ...STRONG }), share: 0.62, error: 0.003, edges: true }, Rib: { rough: 0.85, sheen: 0.25, sheenColor: L.rib, art: await rib(L.rib), lay: { even: true }, share: 0.6 } };
});

// ================================================================ board shorts: wide, down to just above the feet, a ribbed waist with a bow
item("shorts", "bottom", async (look, K, own) => {
  const { L, put, sew } = K, WAIST = 0.592, SPLIT = 0.93, WIDE = 1.52, S = widePants({ WAIST, CROTCH: 0.219, SPLIT, HEM: [0.192, 0.2], creases: 0.3, heap: 0 }), V0 = 0.055, height = (v) => (v - V0) / (1 - V0) * 0.99 + 0.005, FRONT = [0, 0.5], BACK = [0.5, 1];
  const tint = (h) => grey(lerp(0.84, 1, smooth(-0.6, 0.2, h)));
  for (const m of [1, -1]) {
    const facing = (p) => (p.y > 0.24 ? V(0.24, p.y, m * 0.06) : V(0.26, p.y, m * 0.3)), nu = 38, nv = 40;
    for (const [front, bandOf] of [[true, FRONT], [false, BACK]]) {
      const U = (u) => (front ? 0.5 * u : 0.5 + 0.5 * u), s = panel((u, v) => S.leg(m, U(u), v).p, nu, nv, { facing }), { across } = lengths(s, nu, nv, front ? 0 : nu);
      for (let i = 0; i < across.length; i++) s.uv.set(onBand(bandOf, 0.5 + (front ? -m : m) * Math.abs(across[i]) / WIDE, height(s.pat[2 * i + 1]), CALM[look].shorts), 2 * i); s.tint = (p, u, v) => tint(S.leg(m, U(u), v).h); put("Print", s);
      const I = (u) => (front ? 0.5 + 0.5 * u : 0.5 * u), t = panel((u, v) => S.inside(m, I(u), v).p, 12, 8, { facing: (p) => V(0.27, p.y, m * 0.32) }), far = lengths(t, 12, 8, front ? 12 : 0).across;
      for (let i = 0; i < far.length; i++) t.uv.set(onBand(bandOf, 0.5 + (front ? m : -m) * Math.abs(far[i]) / WIDE, height(lerp(SPLIT, 1, t.pat[2 * i + 1])), CALM[look].shorts), 2 * i); put("Print", t);
    }
    // Two rows of stitches above the hem, the seams at the side, slanted pockets in front, patch pockets behind.
    const hem = (v, o) => (k) => { const x = (((k % 1) + 1) % 1), q = x < 0.72 ? S.leg(m, x / 0.72, v, o) : S.inside(m, (x - 0.72) / 0.28, (v - SPLIT) / (1 - SPLIT), o); return { p: q.p, n: q.n }; }; sew(hem(0.965, 0.0006)); sew(hem(0.945, 0.0006));
    put("Edge", cord(Array.from({ length: 72 }, (_, i) => hem(1, 0)(i / 72).p), 0.0062, { closed: true, seg: 120, mid: [0.26, 0.196, m * 0.3] }));
    const line = (f, o = 0) => (k) => { const [u, v] = f(k), q = S.leg(m, clamp(u), clamp(v), o); return { p: q.p, n: q.n }; }, wire = (f, r = 0.0036) => put("Edge", tube(Array.from({ length: 28 }, (_, i) => line(f)(i / 27).p), { a: r, seg: 46, round: 7, mid: [C, 0.4, m * 0.08] }));
    sew(line((k) => [0.507, lerp(0.07, 0.94, k)], 0.0006)); sew(line((k) => [0.493, lerp(0.07, 0.94, k)], 0.0006));
    const pocket = (d) => (k) => [lerp(0.155, 0.49, k) - d * 0.35, 0.055 + 0.285 * Math.sin((Math.PI / 2) * k) ** 0.95 + d]; wire(pocket(0)); sew(line(pocket(0.022), 0.0006)); sew(line(pocket(0.042), 0.0006));
    if (look !== "wave") continue; // no pocket across a face or a heart
    const on = onCloth((u, v) => { const q = S.leg(m, clamp(u), clamp(v)); return { p: q.p, n: q.n }; }, 0.755, 0.41, { reach: 0.2 }), patch = (x) => rounded([[-0.098 + x, 0.075 - x], [0.098 - x, 0.075 - x], [0.093 - x, -0.055 + 0.5 * x], [0, -0.092 + 1.2 * x], [-0.093 + x, -0.055 + 0.5 * x]], 0.08), run = (loop, o) => (k) => on(...loop(((k % 1) + 1) % 1), o);
    put("Edge", tube(Array.from({ length: 64 }, (_, i) => run(patch(0), 0)(i / 64).p), { closed: true, a: 0.0036, seg: 100, round: 7, mid: [C, 0.4, m * 0.08] })); sew(run(patch(0.0115), 0.0006), { closed: true }); sew((k) => on(lerp(-0.08, 0.08, k), 0.047, 0.0006));
  }
  sew((k) => { const q = S.leg(1, 0, lerp(0.075, SPLIT * 0.96, k), 0.0008); return { p: q.p.add(V(0, 0, 0.004)), n: q.n }; }); sew((k) => { const q = S.leg(1, 0.09 * Math.cos((Math.PI / 2) * k ** 3), lerp(0.075, 0.5, k ** 0.8), 0.0008); return { p: q.p, n: q.n }; });
  // The waist, gathered by the cord.
  const belt = Array.from({ length: 120 }, (_, i) => { const x = i / 60, m = x < 1 ? 1 : -1, q = S.leg(m, x < 1 ? x : 2 - x, 0.03, 0.002); return q.p.setY(0.578); });
  put("Waist", tube(belt, { closed: true, a: 0.0125, b: 0.0265, mid: [C, 0.578, 0], seg: 300, round: 12, flat: 2.8, ridge: (t) => 0.13 * Math.cos(TAU * 75 * t) }));
  const F = onCloth((u, v) => { const q = S.leg(u >= 0 ? 1 : -1, Math.abs(u), clamp(v)); return { p: q.p, n: q.n }; }, 0, 0.05, { reach: 0.3 }), lace = (pts, r = 0.0075) => put("Cord", tube(pts.map(([x, y, z]) => F(x, y, 0.017 + z).p), { a: r, seg: pts.length * 9, round: 9 })), tie = 0.004;
  for (const m of [1, -1]) {
    lace([[0, tie, 0.008], [m * 0.03, tie + 0.022, 0.016], [m * 0.068, tie + 0.016, 0.014], [m * 0.082, tie - 0.012, 0.01], [m * 0.055, tie - 0.022, 0.012], [m * 0.02, tie - 0.006, 0.012], [0, tie, 0.006]]);
    const end = m > 0 ? [[0, tie, 0.006], [0.018, tie - 0.03, 0.006], [0.03, tie - 0.07, 0.0], [0.034, tie - 0.115, -0.004]] : [[0, tie, 0.006], [-0.014, tie - 0.03, 0.006], [-0.03, tie - 0.062, 0.0], [-0.03, tie - 0.098, -0.004]]; lace(end); const [x, y, z] = end.at(-1); put("Gloss", tube([[x, y + 0.004, z], [x + m * 0.001, y - 0.022, z]].map(([a, b, c]) => F(a, b, 0.017 + c).p), { a: (k) => 0.0098 - 0.002 * k, seg: 6, round: 10 }), L.tip);
  }
  put("Cord", tube([[-0.013, tie + 0.001, 0.014], [0, tie + 0.002, 0.018], [0.013, tie + 0.001, 0.014]].map(([x, y, z]) => F(x, y, 0.017 + z).p), { a: 0.011, b: 0.0125, seg: 8, round: 10 }));
  own.morphs = { ShirtOn_Fit: (p) => V(p.x - C, 0, p.z).normalize().multiplyScalar(-0.012 * smooth(0.5, 0.57, p.y)) };
  const cloth = { wave: "#0a8794", bubble: "#4517a6", monster: "#c9176f" }[look]; tinted(K.parts.Edge, ink(cloth));
  return { Print: { ...PRINT, art: await puffPrint(file(look, "shorts"), { tile: WIDE, bands: [0.5, 1], cloth: 0.86, ...STRONG }), share: 0.7, error: 0.003, edges: true }, Edge: { art: smoothArt, rough: 0.8 }, Waist: { rough: 0.8, sheen: 0.25, sheenColor: L.waist, art: await rib(L.waist), lay: { even: true } }, Cord: { rough: 0.7, sheen: 0.3, art: await vinyl({ colour: ink(L.cord), wide: 0.05 }), lay: true } };
});

// ================================================================ ribbons and buckled straps
/** A flat ribbon along a line, both sides printed: face(t) is the way its broad side looks. */
function ribbon(line, wide, face, { nu = 34, thick = 0.0022, from = 0, each = 0.55 } = {}) {
  const c = new THREE.CatmullRomCurve3(line, false, "centripetal"), long = c.getLength(), s = panel((u, v) => { const p = c.getPointAt(u), T = c.getTangentAt(u), N = face(u).clone(); N.addScaledVector(T, -N.dot(T)).normalize(); const B = T.clone().cross(N), w = v * 2, back = w > 1, x = back ? 3 - 2 * w : 2 * w - 1, end = 1 - 0.0; return p.addScaledVector(B, x * wide * end).addScaledVector(N, (back ? -1 : 1) * thick * Math.sqrt(Math.max(0, 1 - x ** 6))); }, nu, 12, { facing: () => c.getPointAt(0.5).addScaledVector(face(0.5), -0.2) });
  for (let i = 0; i < s.pat.length; i += 2) { const w = s.pat[i + 1] * 2, x = w > 1 ? 2 - w : w; s.uv.set([from + (s.pat[i] * long) / each, lerp(0.04, 0.96, x)], i); } return s;
}
/** A padded strap with a big buckle round an arm or a leg. S(q, w, r) -> { p, n }: q round it, w across (-1 to 1); q0: where the buckle sits; half: half its width; up: which way is up there. */
function strapped(K, look, S, { half, q0, up, size = 1, thick = 0.02, dir = 1, mid }) {
  const { L, put, sew } = K, bulge = (w) => 0.004 + thick * Math.max(0, 1 - Math.abs(w) ** 3.4) ** 0.5, dark = mix(ink(L.cuff), [0, 0, 0], 0.14), loop = (w, r, n = 60) => Array.from({ length: n }, (_, i) => S((i / n) * TAU, w, r).p);
  put("Cuff", panel((u, v) => { const w = 2 * v - 1; return S(u * TAU, w, bulge(w)).p; }, 72, 12, { facing: mid }), L.cuff); for (const w of [-0.95, 0.95]) put("Cuff", tube(loop(w, 0.007), { closed: true, a: 0.0068 * size, seg: 96, round: 8 }), dark);
  for (const w of [-0.68, 0.68]) sew((k) => S(k * TAU, w, bulge(w) + 0.0004), { r: 0.0021 * size, pitch: 0.02 * size });
  // The narrow belt round its middle, its buckle, its end with holes, and the loop that holds it.
  const flat = (w) => bulge(0) + 0.007 * Math.max(0, 1 - Math.abs(w) ** 4) ** 0.5, W = 0.46; put("Cuff", panel((u, v) => { const w = 2 * v - 1; return S(u * TAU, w * W, flat(w)).p; }, 72, 8, { facing: mid }), mix(ink(L.cuff), WHITE, 0.06));
  const q = S(q0, 0, bulge(0) + 0.0095), at = standing(q.p, q.n, { up }); put("Gloss", buckle(0.034 * size, half * 0.98, at, 0.0082 * size), L.buckle);
  const long = 0.62, tail = (u, v) => { const x = u * long, w = (2 * v - 1) * W * Math.sqrt(Math.max(0.02, 1 - smooth(0.8, 1, u) ** 2)); return S(q0 + dir * x, w, bulge(0) + 0.0065 + 0.006 * Math.max(0, 1 - Math.abs(2 * v - 1) ** 4) ** 0.5).p; }; put("Cuff", panel(tail, 22, 8, { facing: mid }), mix(ink(L.cuff), WHITE, 0.1));
  if (look === "monster") for (let i = 0; i < 9; i++) { const a = q0 - dir * (0.62 + (i * (TAU - 1.6)) / 8.6), p = S(a, 0, flat(0) - 0.0005), r = half * 0.43, m4 = standing(p.p, p.n, { up }); put("Dots", moved(lathe([[r, -0.003], [r, r * 0.16], [r * 0.8, r * 0.36], [r * 0.52, r * 0.3], [r * 0.4, r * 0.12], [r * 0.2, r * 0.16], [0.0002, r * 0.2]], 18), m4), "#fff3e4"); } // little suckers
  else for (const x of [0.24, 0.36, 0.48]) { const p = S(q0 + dir * x, 0, bulge(0) + 0.0128); put("Dots", moved(lathe([[0.0052 * size, -0.002], [0.0052 * size, 0.0012], [0.0036 * size, 0.0026], [0.0022 * size, 0.0004], [0.0002, 0.0002]], 12), standing(p.p, p.n, { up })), mix(ink(L.buckle), WHITE, 0.25)); }
  const h = q0 + dir * 0.42; put("Cuff", tube(Array.from({ length: 9 }, (_, i) => { const w = lerp(-0.62, 0.62, i / 8); return S(h, w, bulge(0) + 0.0135 * Math.sqrt(1 - (Math.abs(w) / 0.7) ** 4)).p; }), { a: 0.0042 * size, b: 0.0075 * size, seg: 16, round: 8, mid: mid(q.p).toArray() }), dark);
}
/** A bow of ribbon: a knot at p, two loops and two ends. ends: [[line], ...], loops: [[line], ...]; what hangs from it swings (chains). */
const CUFF = async (L) => ({ ...GLOSS, rough: 0.34, coat: 0.4, art: await vinyl(), lay: true, share: 0.8, error: 0.002 }), SWAY = { stiffness: 170, tipSoftness: 0.3, damping: 11, boost: 0.1, gravity: 16, maxAngle: 2.2, inward: 0.12, breeze: 1.2, tailRoom: 0.02, backRoom: -9 };

// ================================================================ wrist cuffs with a bow of ribbon that hangs down behind the paw
item("cuffs", "gloves", async (look, K, own) => {
  const { put, L } = K, T = 0.206, half = 0.038, chains = [], marks = [];
  for (const m of [1, -1]) {
    const A = SLEEVE[m], S = (q, w, r) => { const p = A.put(T + w * half, q, r + 0.003); return { p, n: A.out(q) }; }; strapped(K, look, S, { half, q0: 0.62, up: A.up, dir: 1, mid: A.mid });
    // The bow sits at the back of the cuff. Its ends and loops hang straight down.
    const Q = 2.55, k = S(Q, 0.35, 0.03), P = k.p, back = k.n.clone().setY(0).normalize(), along = V(0, 1, 0).cross(back).normalize(), spot = (x, y, z) => P.clone().addScaledVector(along, x).add(V(0, y, 0)).addScaledVector(back, z), knot = tube([spot(-0.015, 0.002, 0.004), spot(0, 0, 0.011), spot(0.015, 0.002, 0.004)], { a: 0.013, b: 0.0185, seg: 10, round: 10, mid: A.mid(P).toArray() }); put("SwingRibbon", knot); let tied = 0;
    const face = (x) => () => back.clone().addScaledVector(along, x);
    for (const s of [1, -1]) {
      const id = chains.push({ name: `Wrist${m > 0 ? "R" : "L"}${s > 0 ? "A" : "B"}`, bone: m > 0 ? "Bone_012" : "Bone_017", settings: SWAY, line: [0, 1, 2, 3, 4].map((i) => spot(s * (0.004 + 0.009 * i), -0.078 * i, 0.004 + 0.003 * i)) }) - 1, long = s * m > 0 ? 0.33 : 0.265;
      const end = ribbon([spot(s * 0.003, 0, 0.006), spot(s * 0.018, -0.04, 0.022), spot(s * 0.03, -long * 0.36, 0.004), spot(s * 0.026, -long * 0.6, 0.024), spot(s * 0.042, -long * 0.82, 0.006), spot(s * 0.038, -long, 0.018)], 0.0195, face(s * 0.25), { from: 0.1 + 0.3 * s }), loop = ribbon([spot(0, 0, 0.004), spot(s * 0.038, 0.018, 0.024), spot(s * 0.084, 0.002, 0.032), spot(s * 0.1, -0.038, 0.026), spot(s * 0.07, -0.05, 0.014), spot(s * 0.028, -0.018, 0.008), spot(0, 0, 0.004)], 0.0185, (u) => { const w = lerp(-0.2, TAU - 1, u); return V(0, Math.cos(w), 0).addScaledVector(along, s * Math.sin(w)).addScaledVector(back, 0.35); }, { from: 0.6 });
      put("SwingRibbon", [end, loop]); marks.push([end, () => [[id, 1]]], [loop, (p) => [[id, 1, 0.13 + 0.12 * clamp(p.distanceTo(P) / 0.08)]]]); if (!tied++) marks.push([knot, () => [[id, 1, 0.13]]]);
    }
  }
  own.swing = { name: "Swing", parts: /_SwingRibbon/, bone: "Bone_012", chains, hold: swinging(marks) };
  const strip = await puffPrint(file(look, "ribbon"), { tile: 0.55, size: 768, bands: [1], all: true, edge: 0.0012, puff: 0.001, gloss: 0.4, bumpy: 768 });
  return { Cuff: await CUFF(L), Dots: { ...GLOSS, art: smoothArt }, SwingRibbon: { rough: 0.5, coat: 0.15, shine: 1.4, art: strip } };
});

// ================================================================ ankle straps with two short ends of ribbon
const LEG = (() => { const x = 0.265, z = 0.25, YS = [0.09, 0.11, 0.13, 0.15, 0.17, 0.19], tables = Object.fromEntries([1, -1].map((m) => [m, YS.map((y) => ring((q) => { const h = body.hit(V(x, y, m * z), way(q)); return h && h.d < 0.3 ? h.d : undefined; }, { n: 72, soft: 4 }))])); return { x, z, far: (m) => (y, q) => { const a = clamp((y - YS[0]) / 0.02, 0, YS.length - 1.001), i = Math.floor(a); return lerp(tables[m][i](q), tables[m][i + 1](q), a - i); } }; })();
item("ankles", "legwarmers", async (look, K, own) => {
  const { put, L } = K, Y = 0.127, half = 0.0215, chains = [], marks = [];
  for (const m of [1, -1]) {
    const far = LEG.far(m), inner = (q) => 1 - 0.5 * smooth(0.2, 0.85, -Math.sin(q) * m), S = (q, w, r) => ({ p: V(LEG.x, Y + w * half, m * LEG.z).addScaledVector(way(q), far(Y + w * half, q) + r * inner(q) + 0.002), n: way(q) }), mid = (p) => V(LEG.x, p.y, m * LEG.z);
    strapped(K, look, S, { half, q0: m * 0.5, up: V(0, 1, 0), size: 0.72, thick: 0.0145, dir: m, mid });
    const Q = m * 1.75, k = S(Q, 0, 0.0225), P = k.p, out = k.n, along = V(0, 1, 0).cross(out).normalize(), spot = (x, y, z) => P.clone().addScaledVector(along, x).add(V(0, y, 0)).addScaledVector(out, z);
    const knot = tube([spot(-0.011, 0.001, 0.002), spot(0, 0, 0.008), spot(0.011, 0.001, 0.002)], { a: 0.0085, b: 0.0115, seg: 10, round: 10, mid: mid(P).toArray() }); put("SwingRibbon", knot); let tied = 0;
    for (const s of [1, -1]) {
      const long = s > 0 ? 0.078 : 0.07, id = chains.push({ name: `Ankle${m > 0 ? "R" : "L"}${s > 0 ? "A" : "B"}`, bone: m > 0 ? "Bone_003" : "Bone_006", settings: { ...SWAY, stiffness: 400, maxAngle: 1.2 }, line: [0, 1, 2, 3].map((i) => spot(s * (0.003 + 0.01 * i), (-long * i) / 3, 0.004 + 0.009 * i)) }) - 1;
      const end = ribbon([spot(s * 0.002, 0, 0.004), spot(s * 0.012, -long * 0.35, 0.016), spot(s * 0.024, -long * 0.7, 0.022), spot(s * 0.034, -long, 0.036)], 0.0115, () => out.clone().addScaledVector(along, s * 0.3), { nu: 18, from: 0.2 + 0.3 * s }), loop = ribbon([spot(0, 0, 0.002), spot(s * 0.022, 0.008, 0.014), spot(s * 0.044, -0.002, 0.018), spot(s * 0.05, -0.022, 0.014), spot(s * 0.034, -0.026, 0.008), spot(s * 0.014, -0.01, 0.004), spot(0, 0, 0.002)], 0.0105, (u) => { const w = lerp(-0.2, TAU - 1, u); return V(0, Math.cos(w), 0).addScaledVector(along, s * Math.sin(w)).addScaledVector(out, 0.35); }, { nu: 26, from: 0.6 });
      put("SwingRibbon", [end, loop]); marks.push([end, () => [[id, 1]]], [loop, () => [[id, 1, 0.12]]]); if (!tied++) marks.push([knot, () => [[id, 1, 0.12]]]);
    }
  }
  own.swing = { name: "Swing", parts: /_SwingRibbon/, bone: "Bone_003", chains, hold: swinging(marks) };
  const strip = await puffPrint(file(look, "ribbon"), { tile: 0.55, size: 768, bands: [1], all: true, edge: 0.0012, puff: 0.001, gloss: 0.4, bumpy: 768 });
  return { Cuff: await CUFF(L), Dots: { ...GLOSS, art: smoothArt }, SwingRibbon: { rough: 0.5, coat: 0.15, shine: 1.4, art: strip } };
});

// ================================================================ the surfboard: `tall` units high, in its own frame (x to the right, y up, the picture looks to +z)
const BOARD = (() => { const half = [[0, 0.5], [0.03, 0.478], [0.075, 0.425], [0.125, 0.345], [0.172, 0.245], [0.21, 0.13], [0.234, 0.01], [0.243, -0.12], [0.236, -0.25], [0.22, -0.36], [0.204, -0.435], [0.186, -0.474], [0.15, -0.492], [0.08, -0.498], [0, -0.5]], c = new THREE.CatmullRomCurve3([...half, ...half.slice(1, -1).reverse().map(([x, y]) => [-x, y])].map(([x, y]) => V(x, y, 0)), true, "centripetal"); return (tall) => (t) => { const p = c.getPointAt(((t % 1) + 1) % 1); return [p.x * tall, p.y * tall]; }; })();
function surfboard(K, tall, { fins = false, place = (s) => s } = {}) {
  const { L } = K, put = (to, s, colour) => K.put(to, [s].flat(9).map(place), colour), loop = BOARD(tall), deck = cushion(loop, 0.026 * tall, { back: 0.75, p: 2.6, around: 120, rings: 12 }), P = deck.g.attributes.position, N = deck.g.attributes.normal;
  for (let i = 0; i < P.count; i++) deck.uv.set([0.5 + (N.getZ(i) >= 0 ? 1 : -1) * (P.getX(i) / tall) * 1.5, 0.5 - (P.getY(i) / tall) * 0.985], 2 * i); put("Board", deck);
  put("Gloss", tube(Array.from({ length: 110 }, (_, i) => [...loop(i / 110), 0]), { closed: true, a: 0.0125 * tall, b: 0.0185 * tall, mid: [0, 0, 0], seg: 190, round: 12 }), L.rim);
  for (const s of [1, -1]) put("Gloss", tube(Array.from({ length: 24 }, (_, i) => { const y = lerp(0.49, -0.49, i / 23) * tall; return [0, y, s * (s > 0 ? deck.z(0, y) : 0.75 * deck.z(0, y))]; }), { a: 0.0036 * tall, b: 0.0062 * tall, mid: [0, 0, -9 * s], seg: 60, round: 8 }), L.line);
  if (fins) for (const [x, y, k] of [[0, -0.4, 1], [-0.11, -0.32, 0.8], [0.11, -0.32, 0.8]]) { const fin = cushion(rounded([[-0.05, 0], [0.045, 0], [0.028, 0.03], [-0.02, 0.078], [-0.044, 0.088], [-0.036, 0.05]].map(([a, b]) => [a * k * tall, b * k * tall]), 0.2), 0.006 * tall, { around: 40, rings: 4, back: 1 }); put("Gloss", moved(fin, new THREE.Matrix4().makeBasis(V(0, 1, 0), V(0, 0, -1), V(-1, 0, 0)).setPosition(x * tall, y * tall, -0.018 * tall)), L.buckle); }
}
const boardArt = (look, tall, size) => puffPrint(file(look, "board"), { tile: tall / 1.5, size, all: true, gloss: 0.2, bumpy: size, rich: 1.12 }), DECK = { rough: 0.3, coat: 0.6, shine: 1.8, foil: { shift: 0.03, shine: 0.25 }, share: 0.7, error: 0.002 };
item("held-board", "held", async (look, K) => {
  const TALL = 1.08, at = new THREE.Matrix4().makeRotationY(1.42).multiply(new THREE.Matrix4().makeRotationZ(-0.05)); at.setPosition(0.0, 0.06, 0.235); surfboard(K, TALL, { fins: true, place: (s) => moved(s, at) });
  return { Board: { ...DECK, art: await boardArt(look, TALL, 1024) } };
});

// ================================================================ long hair: parted beside the star on the forehead, swept to both sides, big waves with coloured tips
item("hair", "hat", async (look, K, own, name) => {
  const L = LOOKS[look], mids = V(HEAD.x, HEAD.y, 0), TOP = 1.86, LOW = 0.86, PART = -7; let count = 0;
  /** Every lock is a little lighter or darker than its neighbour; the colour runs from the crown to the tips. */
  const coloured = (s, { own: c, plain, top = 0.7 } = {}) => { const k0 = plain ? 0.66 : [1, 0.85, 0.96, 0.8, 1.03, 0.89][count % 6]; if (!plain) count++; return Object.assign(s, { tint: (p, u) => { const x = plain ? 0 : Math.min(1, u > top ? 1 : Math.abs((2 * u) / top - 1)), edge = lerp(1.03, 0.62, smooth(0.45, 1, x)), k = clamp((TOP - p.y) / (TOP - LOW)), base = c ? mix(L.hair(k), ink(c), 0.92 * smooth(0.02, 0.17, k)) : L.hair(k), roots = lerp(0.84, 1, smooth(1.85, 1.6, p.y)); return base.map((c1) => c1 * (plain ? lerp(k0, 0.86, smooth(0.5, 0.9, k)) : k0) * roots * edge); } }); };
  const locks = [], fringe = [];
  /** A lock along places on the head [side, height, how far off] and then points in the air [x, y, z]; hanging, its broad side looks towards `face`. */
  const lock = (list, m, face, head, air, w, thick, { tip = 0.5, start = 0.2, begin = 0.42, n = 13, long = 48, furrow = 3, ...o } = {}) => {
    const line = new THREE.CatmullRomCurve3([...head.map(([t, y, q]) => headAt(t, y, q)), ...air.map(([x, y, z]) => V(x, y, m * z))], false, "centripetal"), front = V(face[0], 0, m * face[1]).normalize(), top = Math.round(n * 0.7);
    list.push(coloured(panel((u, v) => {
      const i = u * n, up = i <= top, x = up ? (2 * i) / top - 1 : 1 - (2 * (i - top)) / (n - top), c = line.getPointAt(clamp(v)), T_ = line.getTangentAt(clamp(v)), out = V(c.x - HEAD.x, (c.y - HEAD.y) * 0.9, c.z / 1.25).normalize().lerp(front, air.length ? smooth(1.46, 1.2, c.y) : 0), N_ = out.addScaledVector(T_, -out.dot(T_)).normalize(), B_ = T_.clone().cross(N_);
      const end = Math.sqrt(Math.max(0, 1 - clamp((v - 1 + tip) / tip) ** 2)), form = Math.max(0.02, end) * lerp(start, 1, smooth(0, begin, v)), dome = Math.max(0, 1 - Math.abs(x) ** 2.4) ** 0.55;
      return c.clone().addScaledVector(B_, x * w * form).addScaledVector(N_, (up ? thick * dome * (1 - 0.13 * Math.cos(x * Math.PI * furrow)) : -0.4 * thick * dome) * Math.max(0.1, form));
    }, n, long, { middle: 0.36, facing: () => mids }), o));
  };
  // The fringe: long locks from the parting, each laid a little over the next one; the lowest ends beside the eyes.
  const streak = (i) => L.streaks[i % (L.streaks.length || 1)];
  for (const m of [1, -1]) {
    const wide = m > 0 ? 1 : 0.86, X = (a) => PART + m * a * wide + (m > 0 ? 0 : 2), way_ = (l) => l.map(([a, h, q]) => [X(a), h, q + 0.026 * smooth(62, 76, h)]); // on the crown they lie over the plain hair
    const swept = (list, w, thick, o = {}) => lock(fringe, m, [1, 0.3], way_(list), [], w, thick, { tip: 0.5, start: 0.5, begin: 0.3, long: 44, ...o });
    // [degrees from the parting, height, how far off the head]: they rise from the parting, swoop over the forehead and flick out beside the eyes.
    swept([[0, 59, 0.032], [9, 57, 0.056], [21, 50, 0.066], [33, 40.5, 0.064], [44, 30, 0.062], [54, 21.5, 0.07], [64, 17, 0.1], [73, 18.5, 0.14]], 0.046, 0.06);
    swept([[0, 63, 0.038], [12, 61.5, 0.066], [27, 55, 0.08], [41, 45, 0.08], [53, 33, 0.08], [63, 21, 0.09], [71, 11, 0.115], [80, 8, 0.15], [88, 12, 0.18]], 0.05, 0.068);
    swept([[0, 68, 0.042], [16, 66, 0.066], [34, 59, 0.078], [51, 48.5, 0.078], [63, 35, 0.08], [71, 20, 0.09], [76, 6, 0.105], [83, -3, 0.13], [91, -3, 0.16]], 0.05, 0.066);
    swept([[0, 74, 0.044], [21, 71, 0.066], [43, 63, 0.08], [60, 51, 0.08], [72, 36, 0.082], [79, 20, 0.09], [84, 6, 0.105], [90, -4, 0.13]], 0.05, 0.064, { tip: 0.42 });
    swept([[0, 80, 0.044], [32, 76, 0.058], [57, 66, 0.064], [73, 52, 0.066], [82, 36, 0.07], [87, 19, 0.082], [90, 4, 0.095]], 0.058, 0.058, { tip: 0.4 });
    // Narrow ones on top, a short one on the forehead.
    const thin = { n: 10, tip: 0.6, start: 0.1, begin: 0.4, furrow: 1 };
    swept([[1, 61, 0.064], [13, 58.5, 0.1], [28, 50, 0.112], [42, 38, 0.11], [54, 26, 0.112], [64, 17, 0.13], [73, 14, 0.165], [80, 19, 0.19]], 0.023, 0.028, { ...thin, own: streak(0) });
    swept([[1, 66, 0.066], [15, 63.5, 0.1], [32, 56, 0.114], [48, 44, 0.114], [60, 30, 0.116], [69, 16, 0.128], [77, 7, 0.155], [85, 8, 0.19]], 0.025, 0.03, thin);
    swept([[1, 71, 0.065], [18, 68, 0.1], [38, 60, 0.114], [55, 47.5, 0.114], [67, 32, 0.118], [75, 15, 0.13], [81, 2, 0.15], [89, -3, 0.18]], 0.024, 0.028, { ...thin, own: m < 0 ? streak(0) : undefined });
    swept([[1, 77, 0.062], [25, 73, 0.088], [49, 64, 0.102], [66, 51, 0.106], [77, 35, 0.11], [83, 18, 0.12], [88, 4, 0.14]], 0.024, 0.028, thin);
    swept([[1, 56, 0.036], [7, 52.5, 0.056], [16, 45, 0.062], [26, 37, 0.06], [35, 30, 0.062], [43, 26, 0.076], [49, 26, 0.095]], m > 0 ? 0.026 : 0.02, 0.024, { ...thin, long: 30, tip: 0.7, start: 0.3 });
  }
  // Plain hair below everything, so that no fur shows between the locks.
  const lowest = (t) => { const s = round_(t) * DEG - PART, a = Math.abs(s) / (s > 0 ? 1 : 0.86); return a < 50 ? lerp(57, 21, clamp(a / 50) ** 0.9) : lerp(21, -34, smooth(56, 84, a)) - 4 * smooth(105, 135, a); };
  const under = coloured(panel((u, v) => { const t = u * TAU - Math.PI, h = lerp(90, lowest(t), v); return headAt(t * DEG, h, 0.021 + 0.036 * smooth(64, 82, h) - 0.012 * smooth(0.96, 1, v)); }, 120, 22, { facing: () => mids }), { plain: true });
  // The waves: from the crown over the head, then they hang free, wide at the cheeks. Broad locks lie on a calmer layer below.
  const back = (d) => Math.abs(d - 180), ends = (d) => lerp(0.875, 0.945, smooth(38, 78, back(d))) + 0.02 * smooth(100, 122, back(d));
  const at = (d, end, v, lift, { wave = 1.7, amp = 3, phase, curl = 0, out = 0.012, HANG = 0.36, half } = {}) => {
    const e = d - 180, s = half || Math.sign(e) || 1, a = s * e, ph = phase ?? 0.5 + s * 1.1 * Math.sin(a / 19), y0 = headAt(d, 6).y, all = 0.44 + y0 - end, swing_ = (long) => { const k = clamp(long / all), on = smooth(0.02, 0.4, k), q = k * wave * TAU + ph; return [amp * on * lerp(0.7, 1.35, k) * Math.sin(q), out * on * lerp(0.7, 1.4, k) * Math.cos(q)]; };
    if (v < HANG) { const h = lerp(88.5, 6, v / HANG), k = smooth(80, 34, h), from = a > 70 ? lerp(0, 0.72 * (a - 70), smooth(70, 110, a)) * (1 - k) : 0, [x, z] = swing_(((51 - h) / 45) * 0.44); return headAt(180 + s * (a + from + x), h, lift * lerp(1, 0.62, smooth(20, 85, a) * smooth(75, 50, h)) + z * smooth(45, 12, h) + 0.012 * smooth(20, 6, h)); }
    const k = (v - HANG) / (1 - HANG), y = lerp(y0, end, k), [x, z] = swing_(0.44 + y0 - y), w = deg(180 + s * (a + x + 4 * smooth(0.3, 1, k) * smooth(50, 100, a))), far = smooth(20, 85, a), wide = lerp(0.044, 0.094, far) * Math.sin(Math.PI * 0.56 * smooth(-0.12, 1, k)) ** 1.25 - 0.04 * smooth(0.6, 1, k) ** 1.5 - 0.012 * smooth(0.12, 0, k), r = 0.535 + lift * lerp(1, 0.62, far * smooth(0.5, 0, k)) + wide + z + curl * smooth(0.62, 1, k) ** 1.6 - 0.02 * smooth(1.12, 0.95, y) * smooth(60, 20, a);
    return V(HEAD.x + r * Math.cos(w), y + 0.3 * Math.max(0, curl) * smooth(0.85, 1, k) ** 2, 1.12 * r * Math.sin(w));
  };
  const strand = (d, w, thick, lift, { end = ends(d), n = 11, long = 40, tip = 0.34, start = 0.35, way: own_, ...o } = {}) => { const top = Math.round(n * 0.72), how = { ...own_, half: d >= 180 ? 1 : -1 }; /* a lock over the middle waves to one side only */ locks.push(coloured(panel((u, v) => { const i = u * n, up = i <= top, x = up ? (2 * i) / top - 1 : 1 - (2 * (i - top)) / (n - top), k = Math.sqrt(Math.max(0, 1 - clamp((v - 1 + tip) / tip) ** 2.4)), form = Math.max(0.03, k) * lerp(start < 0.2 ? 0.3 : 1, 1, smooth(0, 0.35, v)), dome = Math.max(0, 1 - Math.abs(x) ** 2.5) ** 0.55; return at(d + x * w * form, end, v, lerp(0.05, lift, smooth(0.04, 0.2, v)) + (up ? thick * dome * (1 - 0.12 * Math.cos(x * Math.PI * 3)) : -0.35 * thick * dome) * lerp(start, 1, smooth(0, start < 0.2 ? 0.42 : 0.2, v)) * Math.max(0.12, k), how); }, n, long, { middle: 0.36, facing: () => mids }), o)); };
  const bright = (d) => { if (L.streaks.length) for (const q of [84, 133, 171, 222, 268]) if (Math.abs(d - q) < 4.2) return streak(0); return undefined; };
  for (let i = 0; i < 31; i++) { const d = 60 + (i * 240) / 30; if (back(d) > 105) continue; strand(d, 6.4, 0.028, 0.028 + 0.005 * (i % 2), { n: 8, long: 34, end: ends(d) + 0.03 + 0.03 * (luck(i) - 0.5) }); }
  const N = 19; for (let i = 0; i < N; i++) { const d = 66 + (i * 228) / (N - 1), a = back(d), side_ = smooth(45, 85, a); if (a > 84) continue; strand(d, lerp(7.6, 6.8, side_), 0.068, 0.046 + 0.02 * (i % 2), { end: ends(d) + 0.07 * (luck(i, 7) - 0.62), n: 12, long: 56, tip: 0.46, start: 0.1, own: bright(d), way: { wave: 1.35 + 0.3 * luck(i, 2), amp: 7 + 2 * luck(i, 3), phase: (i % 2 ? 0.2 : 1.9) + 1.5 * luck(i, 4), curl: lerp(0.035, 0.05, side_) * (luck(i, 5) > 0.35 ? 1 : -0.6), out: lerp(0.022, 0.03, side_) } }); }
  for (let i = 0; i < 11; i++) { const d = 72 + (i * 216) / 10 + 8 * (luck(i + 40) - 0.5); if (back(d) > 80) continue; strand(d, 3.4, 0.036, 0.09, { end: ends(d) + 0.09 * (luck(i + 70) - 0.4), n: 8, long: 48, tip: 0.55, start: 0.06, own: bright(d + 3), way: { wave: 1.35 + 0.3 * luck(i, 12), amp: 8, phase: 6.3 * luck(i, 14), curl: 0.055 * (luck(i, 15) > 0.4 ? 1 : -0.4), out: lerp(0.018, 0.024, smooth(45, 85, back(d))) } }); }
  // Beside the cheeks: a calm layer, and over it loose curls that swing out and in on their way down and flick away at their tips.
  const curl = (m, t, end, w, thick, { high = 46, amp = 0.036, phase = 0, wave = 0.37, off = 0.075, flick = 0.1, ...o } = {}) => {
    const air = [], from = 1.33, N_ = Math.max(6, Math.round((from - end) / 0.045));
    for (let i = 0; i <= N_ + 4; i++) { const more = Math.max(0, i - N_) / 4, k = Math.min(1, i / N_), y = lerp(from, end, k) - 0.022 * Math.sin(Math.PI * more) + 0.05 * more ** 2.2, f = Math.max(0.86, Math.sqrt(Math.max(0, 1 - ((y - HEAD.y) / 0.52) ** 2))), q = phase + ((from - y) / wave) * TAU, on = smooth(0, 0.6, k), r = off + 0.03 * k + amp * on * lerp(Math.sin(q), Math.sin(phase + ((from - end) / wave) * TAU), more) + flick * Math.sin((Math.PI / 2) * more), a = ((t + 4.5 * on * Math.cos(q)) * Math.PI) / 180; air.push([HEAD.x + (0.515 * f + r) * Math.cos(a), y, (0.59 * f + r) * Math.sin(a)]); }
    const a = (t * Math.PI) / 180; lock(locks, m, [0.55 + 0.6 * Math.cos(a), Math.sin(a) * 0.9], [[m * (t - 9), high + 6, 0.04], [m * (t - 3), high - 12, 0.055], [m * t, high - 26, 0.065]], air, w, thick, { n: 12, long: 68, begin: 0.3, tip: 0.5, ...o });
  };
  for (const m of [1, -1]) {
    const free = (...a) => lock(locks, m, ...a), j = m > 0 ? 0 : 0.7;
    free([0.8, 0.8], [[m * 64, 50, 0.03], [m * 73, 30, 0.036], [m * 75, 12, 0.042]], [[0.36, 1.22, 0.68], [0.345, 1.11, 0.7], [0.36, 1.0, 0.7], [0.365, 0.92, 0.7], [0.36, 0.89, 0.73]], 0.08, 0.04, { long: 44, begin: 0.3 });
    free([0.45, 1], [[m * 84, 48, 0.034], [m * 90, 26, 0.04], [m * 88, 8, 0.048]], [[0.2, 1.17, 0.73], [0.18, 1.07, 0.75], [0.205, 0.965, 0.74], [0.2, 0.9, 0.76]], 0.08, 0.04, { long: 44, begin: 0.3 });
    curl(m, 57, 1.03, 0.034, 0.036, { phase: 0.4 + j, high: 34, off: 0.05, amp: 0.028, wave: 0.33, flick: 0.075, n: 10, furrow: 1 });
    curl(m, 64, 0.945, 0.045, 0.046, { phase: 1.5 + j, high: 40, off: 0.062 });
    curl(m, 72, 0.895, 0.05, 0.05, { phase: 0.2 + j, high: 46, off: 0.082, own: streak(0) });
    curl(m, 81, 0.875, 0.05, 0.05, { phase: 2.2 + j, high: 46, off: 0.09 });
    curl(m, 91, 0.865, 0.052, 0.05, { phase: 1.0 + j, high: 46, off: 0.092 });
    curl(m, 101, 0.88, 0.052, 0.05, { phase: 2.9 + j, high: 44, off: 0.09 });
    // Fine curls on top.
    const fine = { n: 8, furrow: 1, tip: 0.62, amp: 0.046 };
    curl(m, 61, 0.99, 0.02, 0.024, { ...fine, phase: 2.4 + j, high: 36, off: 0.095, wave: 0.34, own: streak(0) });
    curl(m, 69, 0.92, 0.024, 0.028, { ...fine, phase: 3.0 + j, high: 44, off: 0.13, flick: 0.11 });
    curl(m, 77, 0.955, 0.022, 0.026, { ...fine, phase: 0.9 + j, high: 48, off: 0.145, wave: 0.35, flick: 0.12 });
    curl(m, 87, 0.9, 0.024, 0.028, { ...fine, phase: 3.6 + j, high: 48, off: 0.145, flick: 0.11, own: m > 0 ? streak(0) : undefined });
    curl(m, 97, 0.93, 0.022, 0.026, { ...fine, phase: 1.7 + j, high: 46, off: 0.14, flick: 0.12 });
  }
  const curtain = coloured(panel((u, v) => { const d = lerp(76, 284, u); return at(d, ends(d) + 0.085, v, 0.002, { amp: 0, out: 0 }).lerp(V(HEAD.x, 1.0, 0), 0.03 * smooth(0.3, 0.6, v)); }, 60, 24, { facing: () => mids }), { plain: true });
  // What swings (snow360HairSway.js): the waves at the cheeks, and the back in three calm chains.
  const SOFT = { inward: 0, damping: 5, boost: 0.8, gravity: 4, maxAngle: 0.2, stiffness: 44, breeze: 1 }, CALM = { ...SOFT, maxAngle: 0.13, sheet: 0.2, backRoom: -0.012 }, chains = [], chain = (n, line, settings) => chains.push({ name: n, line, settings }) - 1, FREE = (y) => smooth(1.22, 1.0, y), LONG = (y) => smooth(1.36, 1.1, y);
  const S = Object.fromEntries([1, -1].map((m) => [m, chain(`Side${m > 0 ? "R" : "L"}`, [[0.36, 1.27, 0.68], [0.36, 1.14, 0.72], [0.36, 1.0, 0.72]].map(([x, y, z]) => V(x, y, m * z)), SOFT)])), B = [-0.36, 0, 0.36].map((z, i) => chain(`Back${i}`, [1.36, 1.24, 1.12, 1.0, 0.89].map((y) => V(-0.35 + Math.abs(z) * 0.45, y, z * 1.12)), CALM));
  const hold = (p) => { const k = FREE(p.y), l = LONG(p.y), a = back(((Math.atan2(p.z / 1.12, p.x - HEAD.x) * DEG) + 360) % 360), o = smooth(48, 84, a), x = clamp((p.z + 0.4) / 0.4, 0, 2), i = Math.min(1, Math.floor(x)), f = smooth(0, 1, x - i); return [[S[p.z > 0 ? 1 : -1], k * o], [B[i], l * (1 - o) * (1 - f)], [B[i + 1], l * (1 - o) * f]]; };
  own.swing = { name: "Swing", parts: /_Swing/, chains, hold: swinging([curtain, ...locks].map((x) => [x, hold])) };
  const hair = await fabric("crimson-ribbon/hair.webp", { wide: 0.2, size: 512, colour: [0.97, 0.97, 0.97], own: 0, deep: 0.95, high: 0.003, full: { high: 0.32, size: 448, gloss: 1, dark: 0.25 } }), SHINE = { rough: 0.42, sheen: 0.12, sheenColor: { wave: "#ff8ac4", bubble: "#c79aff", monster: "#ffb08a" }[look], coat: 0.1, shine: 1.15 };
  return { extra: { [`${name}_Hair`]: { ...SHINE, art: hair, shapes: [...light(clad(hair, [under], { turn: true }), 0.4), ...light(clad(hair, fringe), 0.7, 0.003)] }, [`${name}_SwingHair`]: { ...SHINE, art: hair, shapes: [...clad(hair, [curtain], { turn: true }), ...clad(hair, locks)] } } };
});

await makeItems(ITEMS);
