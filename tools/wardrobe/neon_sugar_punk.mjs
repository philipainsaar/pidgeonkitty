// The Neon Sugar Punk outfit as loose items, after the user's own model (Neon_Sugar_Punk.blend) and picture. Run in the repo root:
//
//   node tools/wardrobe/neon_sugar_punk.mjs [sugar-punk-jacket sugar-punk-top ...] [--out <folder>]
//
// Cropped jacket and cargo trousers of rainbow foil, big embroidered graffiti patches, neon yellow straps, silver spikes, buckles and chains,
// buckled boots, fingerless gloves, spiky hair, goggles and a hammerhead shark to hold. Foil, webbing and patches are pictures drawn for this
// outfit (art/wardrobe_prints/neon-sugar-punk). The foil changes its colour with every move: components/snow360Foil.js. The jacket goes over any
// top: snow360OverLayer.js. Afterwards: measure_room.mjs, fit.mjs and publish.mjs.
import "../character/control_rig/quiet.mjs";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import sharp from "sharp"; // comes with Next.js
import { ARMS, C, DEG, HEAD, TAU, band, body, clad, clamp, cord, embroidered, even, fabric, gelPrint, headAt, lerp, light, makeItems, neckline, nearTorso, onHead, outside, panel, ring, torso, way } from "./outfit_kit.mjs";
import { ridge, widePants } from "./draped_shapes.mjs";
import { SLEEVE, allRound, buckle, bump, deg, evenly, eyelet, grey, lathe, onCloth, overFolds, pad, round, side, spike, stud, surf, swinging, tankTop } from "./foil_shapes.mjs";
import { looks, smoothArt, tinted, wornGoggles } from "./sewn_shapes.mjs";
import { REPO, THREE, V, cushion, heartOutline, ink, mix, moved, puffs, rounded, sheet, smooth, standing, starOutline, tube } from "./soft_shapes.mjs";

const OUT = "neon-sugar-punk/";
const WHITE = [1, 1, 1], BUTTER = ink("#fff07a"), SILVER = ink("#eceaf8"), PINK = ink("#ff7fc6"), HOT = ink("#ff58b0"), LILAC = ink("#b592ff"), AQUA = ink("#7fdcf2"), PEARL = ink("#efe4ff"), PLUM = ink("#6a3fb0");

// ---- fabrics
const FULL = { high: 0.55, size: 512, dark: 0.45, gloss: 1, quality: 55 };
const foil = (name, more = {}) => fabric(`${OUT}foil-${name}.webp`, { wide: 0.6, size: 896, own: 1, deep: 1, high: 0.007, quality: 76, bumpy: 640, bumpQuality: 60, full: FULL, ...more });
const webbing = (more = {}) => fabric(`${OUT}webbing.webp`, { wide: 0.075, size: 384, colour: BUTTER, own: 0, deep: 1.1, high: 0.0035, quality: 80, bumpy: 320, full: { high: 0.7, size: 256, dark: 0.7 }, ...more });
const satin = (colour, more = {}) => fabric("crimson-ribbon/satin.webp", { wide: 0.1, size: 256, colour, own: 0, deep: 1.2, high: 0.0012, full: { high: 0.3, size: 256, gloss: 0.8 }, ...more });
const knit = (colour, more = {}) => fabric("floating-bubblegum/rib.webp", { wide: 0.16, size: 512, colour, own: 0, deep: 1, high: 0.005, quality: 78, bumpy: 384, full: { high: 0.7, size: 384, dark: 0.6 }, ...more });
const FOIL = { rough: 0.33, coat: 0.25, relief: 1.2, shine: 2, foil: { shift: 0.5, shine: 0.6 } }, NEON = { rough: 0.7, sheen: 0.3, sheenColor: "#fffbe0", glow: 0.5 }, VINYL = { rough: 0.17, coat: 0.5, relief: 1.3, shine: 2.4, foil: { shift: 0.8, shine: 1.1, clear: [0.2, 0.74] }, glitter: { across: 62, down: 62, share: 0.8, bright: 0.95, round: 1 } } /* see-through, like holographic vinyl with glitter in it */, METAL = { rough: 0.22, metal: 0.9, glow: 0.13, art: smoothArt }, PATCH = { rough: 0.7, sheen: 0.25, sheenColor: "#ffffff", relief: 1.3 }, SATIN = { rough: 0.5, sheen: 0.6, sheenColor: "#ffe9f2" };

// ---- graffiti patches
const SHEETS = { a: ["heart", "shark", "skull", "bolt", "kitten", "star"], b: ["candy", "cherries", "cassette", "lolly", "skate", "cloud"] };
/** Only the patches an item wears, on one picture with bumps, shadow and shine. px: how many pixels each is wide. back: the huge one too. */
async function patchwork(names, { px = 384, back = false } = {}) {
  const cols = back ? 3 : Math.min(3, names.length), rows = Math.ceil(names.length / cols), at = path.join(REPO, "art/wardrobe_prints", OUT), dir = fs.mkdtempSync(path.join(os.tmpdir(), "snow360-patches-")), small = path.join(dir, "small.png");
  const tiles = await Promise.all(names.map(async (name, i) => { const [sheet_, list] = Object.entries(SHEETS).find(([, l]) => l.includes(name)), k = list.indexOf(name); return { input: await sharp(path.join(at, `patches-${sheet_}.webp`)).extract({ left: (k % 3) * 512, top: Math.floor(k / 3) * 512, width: 512, height: 512 }).resize(px, px, { kernel: "lanczos3" }).png().toBuffer(), left: (i % cols) * px, top: Math.floor(i / cols) * px }; }));
  await sharp({ create: { width: cols * px, height: rows * px, channels: 4, background: { r: 240, g: 236, b: 250, alpha: 0 } } }).composite(tiles).png().toFile(small);
  const from = path.join(REPO, "art/wardrobe_prints"), art = await embroidered([path.relative(from, small), ...(back ? [`${OUT}back-piece.webp`] : [])], { wide: cols * px, bright: 0.98, rich: 1.22, high: 1, puffy: 0.75, quality: 80, bumpQuality: 66, dark: 0.5, cut: 0.5 });
  fs.rmSync(dir, { recursive: true, force: true });
  const [r, b] = art.rows; art.place = Object.fromEntries(names.map((name, i) => { const c = i % cols, y = Math.floor(i / cols), h = (r.to - r.from) / rows; return [name, [c / cols, r.from + y * h, 1 / cols, h, 1]]; })); if (back) art.place.back = [0, b.from, 1, b.to - b.from, b.shape];
  return art;
}
/** A patch sewn on a surface, `size` units wide. It lies flat on the folds, a little above them. */
function sewn(art, name, S, a0, b0, size, { off = 0.006, n = 12, ...more } = {}) {
  const [u0, v0, w, h, shape] = art.place[name], tall = size / shape, on = onCloth(S, a0, b0, { reach: 0.75 * Math.max(size, tall), ...more }), s = sheet((u, v) => on((u - 0.5) * size, (0.5 - v) * tall, off).p, n, Math.max(6, Math.round(n / shape)));
  const mid = on(0, 0, -0.3).p, l = outside(s, () => mid); for (let i = 0; i < l.uv.length; i += 2) { l.uv[i] = u0 + w * clamp(l.pat[i], 0.002, 0.998); l.uv[i + 1] = v0 + h * clamp(l.pat[i + 1], 0.002, 0.998); } return l;
}

// ---- silver
/** A chain along f(t) -> { p, n }: links that lie flat and stand upright by turns. */
function chain(f, { link = 0.019, r = 0.0042, wide = 0.0098, off = 0.009 } = {}) {
  const fine = Array.from({ length: 161 }, (_, i) => f(i / 160)), far = [0]; for (let i = 1; i <= 160; i++) far.push(far[i - 1] + fine[i].p.distanceTo(fine[i - 1].p));
  const find = (d) => { let i = 1; while (i < 160 && far[i] < d) i++; const k = clamp((d - far[i - 1]) / (far[i] - far[i - 1] || 1)); return { p: fine[i - 1].p.clone().lerp(fine[i].p, k), n: fine[i - 1].n.clone().lerp(fine[i].n, k).normalize() }; }, n = Math.max(2, Math.round(far[160] / link)), out = [];
  for (let i = 0; i < n; i++) { const d = ((i + 0.5) / n) * far[160], a = find(d), T = find(Math.min(far[160], d + 0.004)).p.sub(find(Math.max(0, d - 0.004)).p).normalize(), z = a.n.clone().addScaledVector(T, -a.n.dot(T)).normalize(), y = z.clone().cross(T), m = new THREE.Matrix4().makeBasis(T, y, z).setPosition(a.p.addScaledVector(a.n, off)).multiply(new THREE.Matrix4().makeRotationX(i % 2 ? 1.2 : 0.25)); const L = link * 0.78; out.push(moved(tube(Array.from({ length: 10 }, (_, j) => { const w = (j / 10) * TAU; return [L * Math.sign(Math.cos(w)) * Math.abs(Math.cos(w)) ** 0.8, wide * Math.sin(w), 0]; }), { closed: true, a: r, mid: [0, 0, 0], seg: 12, round: 6 }), m)); }
  return out;
}
const silver = (...l) => tinted(l.flat(9), SILVER);

const ITEMS = {};

// ================================================================ jacket
ITEMS["sugar-punk-jacket"] = { slot: "top", node: "SugarPunkJacket", async make() { // worn as a layer of its own over any top
  const NECK = 0.95, LOW = 0.668, HEM = 0.628, art = await patchwork(["skull", "shark", "kitten", "bolt", "star", "cassette"], { back: true });
  const pink = [], lilac = [], clear = [], neon = [], lining = [], metal = [], charms = [], tape = [];
  const open = (y) => lerp(31.5, 25, clamp((y - HEM) / (NECK - HEM))), off = (y) => 0.034 + 0.03 * smooth(0.955, 0.85, y) + 0.01 * Math.sin(Math.PI * clamp((y - LOW) / 0.24)) - 0.012 * smooth(0.7, 0.66, y);
  const R = 0.5, long = [[[70, 0.86], [38, 0.7], -0.02, 0.01, 0.034], [[74, 0.77], [46, 0.67], -0.015, 0.009, 0.03], [[112, 0.87], [150, 0.72], 0.02, 0.008, 0.036], [[108, 0.78], [138, 0.67], 0.015, 0.009, 0.032]].flatMap(([a, b, bend, high, wide]) => [1, -1].map((m) => ridge({ a: [((a[0] + 3 * m) * m * R) / 57.3, a[1] + 0.006 * m], b: [((b[0] - 2 * m) * m * R) / 57.3, b[1]], bend: bend * m, high: high * (1 + 0.12 * m), wide, from: 0.3, to: 0.35 })));
  const fold = (y, t) => { let f = 0; const a = round(t); for (const r of long) f += r(a * R, y); return f + 0.004 * smooth(0.74, 0.68, y) * Math.sin(19 * t + 1.6 * Math.sin(3 * t)); }, on = (y, t, o = 0) => torso(y, t, off(y) + fold(y, t) + o), S = (t, y, o = 0) => on(y, t, o);
  // The body, open in front, and a pink satin facing inside the opening.
  { const s = panel((u, v) => { const y = lerp(NECK, LOW - 0.008, v), e = deg(open(y)); return on(y, lerp(e, TAU - e, u)).p; }, 132, 20); s.tint = (p, u, v) => { const y = lerp(NECK, LOW, v), e = deg(open(y)), t = lerp(e, TAU - e, u); return grey(lerp(0.8, 1, smooth(-0.7, 0.4, fold(y, t) / 0.01)) * lerp(0.86, 1, smooth(0, 0.022, y - LOW))); }; pink.push(evenly(s, (u, v) => { const y = lerp(NECK, LOW - 0.008, v), e = deg(open(y)); return [lerp(e, TAU - e, u) * 0.4775, -1.15 * v * (NECK - LOW)]; })); }
  for (const m of [1, -1]) lining.push(panel((u, v) => { const y = lerp(NECK, HEM + 0.004, v), t = deg(m * lerp(open(y), open(y) + 30, u)); return on(Math.max(y, LOW), t, -0.006).p.setY(y); }, 8, 16));
  // The hem: neon webbing above a band of foil.
  const hem = (y, o) => Array.from({ length: 90 }, (_, i) => { const e = open(HEM) + 0.6; return torso(0.66, deg(lerp(e, 360 - e, i / 89)), 0.05 + o).p.setY(y); });
  lilac.push(band(hem((LOW + HEM) / 2 - 0.007, 0), (LOW - HEM) / 2, { thick: 0.0125, mid: [C, 0.645, 0], seg: 170, round: 12, flat: 3.6 })); neon.push(band(hem(LOW + 0.004, 0.004), 0.0105, { thick: 0.0115, mid: [C, LOW, 0], seg: 170, round: 10, flat: 3 }));
  // ---- the high collar: it opens outwards, pink satin inside, a neon edge, spikes on its wings; a small hood lies behind it
  const E0 = 26, base = (t) => { const q = torso(0.945, t, 0).p; return Math.hypot(q.x - C, q.z); }, back = (t) => smooth(70, 150, side(t)), form = (t) => { const k = lerp(0.92, 1.06, back(t)) * lerp(0.62, 1, smooth(E0 - 2, E0 + 11, side(t))); return [[-0.018, 0.026], [0.018 * k, 0.036], [0.05 * k, 0.057], [0.077 * k, 0.082], [0.05 * k, 0.0755], [0.018 * k, 0.056], [-0.02, 0.046]]; };
  const collar = (t, v) => { const l = form(t), x = clamp(v) * 6, i = Math.min(5, Math.floor(x)), f = x - i, y = 0.957 + lerp(l[i][0], l[i + 1][0], f), r = base(t) + lerp(l[i][1], l[i + 1][1], f); return V(C, y, 0).addScaledVector(way(t), r); }, CT = (u) => deg(lerp(E0, 360 - E0, u)), low = (p) => V(C, p.y - 0.1, 0);
  lining.push(panel((u, v) => collar(CT(u), v / 2), 96, 7, { facing: (p) => V(C + (p.x - C) * 2.4, p.y + 0.1, p.z * 2.4) })); pink.push(panel((u, v) => collar(CT(u), 0.5 + v / 2), 96, 7, { facing: low }));
  neon.push(cord([...Array.from({ length: 7 }, (_, i) => collar(CT(0), 1 - i / 14)), ...Array.from({ length: 90 }, (_, i) => collar(CT(i / 89), 0.5)), ...Array.from({ length: 7 }, (_, i) => collar(CT(1), 0.5 + i / 14))], 0.0075, { seg: 240, round: 9, mid: [C, 0.9, 0] }));
  const wing = surf((t, v) => collar(t, v), (p) => low(p), 0.01); for (const m of [1, -1]) for (const [d, v, h] of [[35, 0.68, 0.036], [47, 0.63, 0.042], [60, 0.66, 0.04], [73, 0.63, 0.034], [40, 0.86, 0.03], [53, 0.84, 0.034], [67, 0.85, 0.03]]) metal.push(spike(wing(deg(m * d), v), 0.0125, h));
  { const top = (u) => deg(lerp(116, 244, u)), bag = (u, v) => { const t = top(u), w = Math.sin(Math.PI * u) ** 0.7, a = 0.985, b = lerp(0.95, 0.915, w), y = lerp(a, b, v), r = base(t) + 0.055 + 0.045 * Math.sin(Math.PI * clamp(v * 0.94)) ** 0.75 * w - 0.012 * v; return V(C, y - 0.012 * Math.sin(Math.PI * v) * w, 0).addScaledVector(way(t), r); }; const s = panel(bag, 48, 12, { facing: low }); s.tint = (p, u, v) => grey(lerp(1, 0.78, smooth(0.8, 1, v))); clear.push(s); neon.push(cord(Array.from({ length: 40 }, (_, i) => bag(i / 39, 0.985)), 0.0052, { seg: 80 })); }
  // ---- the zip: a tape with metal teeth along both edges, and a big slider on the left one
  for (const m of [1, -1]) {
    const edge = (k, o = 0, x = 0) => { const y = lerp(NECK - 0.004, HEM + 0.002, k), t = deg(m * open(y)) + (m * x) / 0.45, q = y > LOW ? on(y, t, o) : torso(0.66, t, 0.05 + o + 0.008); return { p: q.p.setY(y), n: q.n }; };
    tape.push(band(Array.from({ length: 30 }, (_, i) => edge(i / 29, 0.003, 0.004).p), 0.0125, { thick: 0.005, mid: [C, 0.8, 0], seg: 60, round: 10 }));
    for (let i = 0; i < 34; i++) { const q = edge((i + 0.5) / 34, 0.008, -0.006); metal.push(moved(cushion(rounded([[-0.0095, -0.0028], [0.0095, -0.0028], [0.0095, 0.0028], [-0.0095, 0.0028]], 0.2), 0.0042, { around: 10, rings: 2, back: 0.2 }), standing(q.p, q.n))); }
    if (m < 0) { const q = edge(0.965, 0.0125, -0.004), at = standing(q.p, q.n), low_ = q.p.clone().add(V(0.004, -0.05, 0)), pull = standing(low_, q.n); metal.push(moved(cushion(rounded([[-0.0145, -0.016], [0.0145, -0.016], [0.0115, 0.017], [-0.0115, 0.017]], 0.2), 0.01, { around: 24, rings: 3 }), at), moved(tube([[0, 0.034, 0.002], [0.0165, -0.03, 0.002], [-0.0165, -0.03, 0.002]], { closed: true, a: 0.0048, mid: [0, 0, 0], seg: 30, round: 8 }), pull)); }
  }
  // ---- what is sewn on in front: a flap pocket on each side, a big patch below it, a small one beside; a neon strap with a buckle hangs on the left
  for (const m of [1, -1]) {
    const at = onCloth(S, deg(m * 50), 0.885, { reach: 0.13 }), point = (x) => -0.042 - 0.014 * (1 - Math.abs(x)); lilac.push(pad(at, 0.17, point, 0.016, 0.011)); neon.push(cord(Array.from({ length: 21 }, (_, i) => { const x = i / 10 - 1; return at(x * 0.081, point(x) + 0.006, 0.0115).p; }), 0.0038, { seg: 40 })); metal.push(stud(at(0, -0.036, 0.0115), 0.0095), spike(at(0.056, -0.012, 0.0115), 0.0085, 0.022), spike(at(-0.056, -0.012, 0.0115), 0.0085, 0.022));
    charms.push(sewn(art, m > 0 ? "skull" : "shark", S, deg(m * 52), 0.763, 0.225, { turn: m > 0 ? 0.08 : -0.06, off: 0.0075 }));
    charms.push(sewn(art, m > 0 ? "star" : "cassette", S, deg(m * 85), 0.735, 0.12, { turn: m * 0.2, off: 0.006, n: 8 }));
  }
  { const T = deg(-40), at = (k, o = 0) => { const y = lerp(0.7, 0.565, k), q = torso(Math.max(y, 0.66), T - 0.02 * k, 0.05 + 0.018 + 0.004 * k + o); return { p: q.p.setY(y), n: q.n.clone().setY(0).normalize() }; }; neon.push(band(Array.from({ length: 14 }, (_, i) => at(i / 13).p), 0.0155, { thick: 0.0042, mid: [C, 0.6, 0], seg: 30, round: 10 })); const q = at(0.62, 0.005); metal.push(...buckle(0.021, 0.0155, standing(q.p, q.n, { turn: Math.PI / 2 })), eyelet(at(0.86, 0.005), 0.0045)); }
  charms.push(sewn(art, "back", S, Math.PI, 0.79, 0.445, { n: 28, off: 0.011 }));
  // ---- the sleeves: puffy foil, spikes on the shoulders, a box pocket with a big patch, neon cuffs with a buckle
  const WRIST = 0.226, FROM = -0.085;
  for (const m of [1, -1]) {
    const { put, under, mid, out, up, a, d } = SLEEVE[m], free = (q) => 1 - 0.62 * under(q), crease = (t, q) => 0.011 * Math.sin(66 * t + 1.7 * Math.sin(q + 0.7 * m) + 0.9 * Math.sin(2 * q)) * smooth(0.09, 0.14, t) * smooth(WRIST, WRIST - 0.03, t) + 0.004 * Math.sin(9 * q + m) * smooth(WRIST - 0.05, WRIST - 0.01, t);
    const full = (t) => 0.032 + 0.018 * smooth(-0.02, 0.05, t) + 0.03 * bump(t - 0.135, 0.028) + 0.032 * bump(t - 0.192, 0.024) - 0.012 * bump(t - 0.163, 0.01) - 0.016 * smooth(WRIST - 0.014, WRIST, t), sleeve = (t, q, r = 0) => put(t, q, full(t) * lerp(0.62, 1, free(q)) + crease(t, q) * free(q) + r), F = surf((q, t) => sleeve(t, q), mid, 0.012);
    const s = panel((u, v) => sleeve(lerp(FROM, WRIST, v), u * TAU), 72, 36, { facing: mid }); s.tint = (p, u, v) => { const t = lerp(FROM, WRIST, v); return grey(lerp(0.78, 1, smooth(-1, 0.3, crease(t, u * TAU) / 0.011)) * lerp(0.82, 1, smooth(0, 0.02, WRIST - t)) * (1 - 0.2 * bump(t - 0.163, 0.008))); }; clear.push(evenly(s, (u, v) => [1.2 * u, -1.3 * v * (WRIST - FROM)]));
    lining.push(panel((u, v) => put(lerp(WRIST - 0.006, WRIST + 0.02, v), u * TAU, 0.012), 40, 2, { facing: mid })); // short: the sleeve is clear
    const ringAt = (t, r, n = 48) => Array.from({ length: n }, (_, i) => put(t, (i / n) * TAU, r)), axis = (t) => a.clone().addScaledVector(d, t).toArray();
    neon.push(band(ringAt(WRIST + 0.013, 0.02), 0.022, { thick: 0.0105, closed: true, mid: axis(WRIST + 0.013), seg: 90, round: 12, flat: 3.2 })); const cuff = surf((q, t) => put(t, q, 0.031), mid, 0.012); for (const q of [0.35, 0.72, 1.95, 2.3]) metal.push(spike(cuff(q, WRIST + 0.013), 0.0105, 0.03)); { const q = cuff(1.32, WRIST + 0.013, 0.004); metal.push(...buckle(0.026, 0.026, standing(q.p, q.n, { up: up.toArray() }), 0.006)); }
    // three rows of spikes over the shoulder
    [[-0.034, [0.95, 1.45, 1.95]], [0.004, [0.75, 1.2, 1.65, 2.1]], [0.04, [0.95, 1.45, 1.95]]].forEach(([t, l], r) => l.forEach((q, i) => metal.push(spike(F(q, t), 0.0155, 0.056 - 0.006 * Math.abs(r - 1) - 0.004 * (i % 2)))));
    // the box pocket on the outside, its big flap carries the patch
    const at = onCloth(F, 1.3, 0.122, { up, reach: 0.13 }); clear.push(evenly(pad(at, 0.142, -0.072, 0.05, 0.026, { edge: 0.014 }), (u, v) => [u * 0.17, v * 0.15])); lilac.push(evenly(pad((x, y, o) => at(x, y, o + 0.022), 0.156, 0.034, 0.062, 0.012, { edge: 0.01 }), (u, v) => [u * 0.17, v * 0.04]));
    neon.push(band([-0.052, -0.06, -0.068].map((y) => at(0, y, 0.031).p), 0.013, { thick: 0.004, mid: axis(0.12), seg: 8, round: 8 })); metal.push(stud(at(0, -0.06, 0.0355), 0.009));
    charms.push(sewn(art, m > 0 ? "kitten" : "bolt", (q, t, o = 0) => { const p = F(q, t); return { p: p.p.addScaledVector(p.n, 0.0375 + o), n: p.n }; }, 1.3, 0.108, 0.17, { up, turn: m > 0 ? 0.04 : 0.1, off: 0.004 }));
  }
  const rose = await foil("pink"), sky = await foil("lilac"), web = await webbing(), silk = await satin(ink("#ff9fc0")), zip = await satin(ink("#cdbcf0"), { size: 128 });
  const flat = (upTo) => (p) => { if (p.x > upTo || Math.abs(p.z) > 0.6 || p.y < 0.86) return V(0, 0, 0); const h = nearTorso(p, 0), far = p.clone().sub(h.p).dot(h.n); return h.n.clone().multiplyScalar(-Math.max(0, far - 0.045) * 0.7 * smooth(upTo, upTo - 0.12, p.x)); };
  this.morphs = { BackpackOn_Fit: flat(0.12) };
  return {
    SugarPunkJacket_Foil: { ...FOIL, art: rose, shapes: light(clad(rose, pink), 0.55, 0.004) }, SugarPunkJacket_Sleeves: { ...FOIL, art: sky, shapes: light(clad(sky, lilac), 0.55, 0.004) }, SugarPunkJacket_Clear: { ...VINYL, art: sky, shapes: light(clad(sky, clear), 0.6, 0.003) }, SugarPunkJacket_Neon: { ...NEON, art: web, shapes: light(clad(web, neon, { turn: true }), 0.5, 0.004) },
    SugarPunkJacket_Lining: { ...SATIN, art: silk, shapes: light(clad(silk, lining), 0.6) }, SugarPunkJacket_Zip: { ...SATIN, art: zip, shapes: light(clad(zip, tape)) }, SugarPunkJacket_Patches: { ...PATCH, art, shapes: charms }, SugarPunkJacket_Silver: { ...METAL, shapes: silver(metal) },
  };
} };
// ================================================================ neon tank top
ITEMS["sugar-punk-top"] = { slot: "top", node: "SugarPunkTop", async make() {
  const LOW = 0.612, WIDE = 0.019, cloth = [], belt = [], metal = [];
  const { far, long, printed, trim } = tankTop({ low: LOW, place: (f, y) => art.place(f, y), strip: (k, x) => art.strip(k, x) }), art = await allRound({ from: OUT, long, tall: 0.302, wide: 0.56, top: 0.904 }); // the huge print
  // The silver band below, as in the picture, with a neon edge above and below and small studs.
  belt.push(band(Array.from({ length: 90 }, (_, i) => torso(0.69, (i / 90) * TAU, 0.0225).p.setY(LOW + 0.017)), WIDE, { thick: 0.0085, closed: true, mid: [C, LOW + 0.017, 0], seg: 170, round: 12, flat: 3.6 }));
  for (const y of [LOW + 0.0355, LOW - 0.004]) trim.push(cord(Array.from({ length: 90 }, (_, i) => torso(0.69, (i / 90) * TAU, 0.0255).p.setY(y)), 0.0058, { closed: true, seg: 170 }));
  for (let i = 0; i < 26; i++) { const q = torso(0.69, ((i + 0.5) / 26) * TAU, 0.0305); metal.push(stud({ p: q.p.setY(LOW + 0.017), n: q.n }, 0.0078)); }
  const pulled = (k0) => (p) => V(p.x - C, 0, p.z).normalize().multiplyScalar(k0 * smooth(0.76, 0.68, p.y) * (1 - smooth(0.46, 0.52, Math.abs(p.z))));
  this.morphs = { PantsOn_Fit: pulled(0.02), SkirtOn_Fit: pulled(0.02) };
  const rib = await knit(BUTTER), film = await foil("lilac", { wide: 0.34, size: 512, bumpy: 384 });
  for (const [x, put] of printed) { for (let i = 0; i < x.uv.length; i += 2) x.uv.set(put(x.pat[i], x.pat[i + 1]), i); cloth.push(x); }
  return { SugarPunkTop_Print: { rough: 0.32, coat: 0.3, shine: 2, foil: { shift: 0.55, shine: 0.9 }, glitter: { across: 560, down: 84, share: 0.32, bright: 0.95, whole: 1, round: 1 }, art, shapes: light(cloth, 0.7, 0.003, true) }, SugarPunkTop_Trim: { rough: 0.85, glow: 0.55, art: rib, shapes: light(clad(rib, trim, { turn: true }), 0.6) }, SugarPunkTop_Band: { ...FOIL, art: film, shapes: light(clad(film, belt, { turn: true }), 0.6) }, SugarPunkTop_Silver: { ...METAL, shapes: silver(metal) } };
} };

// ================================================================ spike choker
ITEMS["sugar-punk-choker"] = { slot: "necklace", node: "SugarPunkChoker", async make() {
  const line = new THREE.CatmullRomCurve3(neckline(0.02, 5).map((p) => p.setY(p.y - 0.022 - 0.012 * smooth(0.3, 0.5, p.x))), true, "centripetal"), M = V(0.22, 0.94, 0), collar = [], neon = [], metal = [], flat = new Map(), key = (p) => p.toArray().map((x) => Math.round(x * 400)).join();
  const at = (u) => { const p = line.getPointAt(((u % 1) + 1) % 1), n = p.clone().sub(M).setY(0).normalize(); return { p, n, t: Math.atan2(n.z, n.x) }; };
  const pts = Array.from({ length: 60 }, (_, i) => at(i / 60).p); collar.push(band(pts, 0.0225, { thick: 0.0085, closed: true, mid: M.toArray(), seg: 130, round: 12, flat: 3.4 }));
  for (const dy of [0.0215, -0.0215]) neon.push(cord(pts.map((p) => p.clone().add(V(0, dy, 0))), 0.0052, { closed: true, seg: 130 }));
  // Neon spikes all round, long in front, on silver rings; round studs between them.
  let from = 0; for (let i = 0; i < 400; i++) if (Math.abs(at(i / 400).t) < Math.abs(at(from).t)) from = i / 400;
  // Three of them hang in the opening of the jacket; the next ones begin well behind its edge.
  const long = line.getLength(), GAP = 0.29, more = Math.round((long - 2 * GAP) / 0.128), rest = Array.from({ length: more + 1 }, (_, i) => GAP + (i / more) * (long - 2 * GAP)), pieces = [];
  for (const d of [-0.112, 0, 0.112, ...rest]) {
    const { p, n, t } = at(from + d / long), front = smooth(75, 40, side(t)), h = lerp(0.046, 0.088, front), dir = n.clone().add(V(0, lerp(-0.1, -0.62, front), 0)).normalize(), q = { p: p.clone().addScaledVector(n, 0.006), n: dir };
    const cone = lathe([[0.0162, 0.004], [0.0158, 0.012], [0.0135, h * 0.3], [0.009, h * 0.62], [0.0042, h * 0.9], [0.0018, h * 0.98], [0.0002, h]], 12); neon.push(moved(cone, standing(q.p, q.n))); metal.push(moved(tube(Array.from({ length: 12 }, (_, j) => [0.0172 * Math.cos((j / 12) * TAU), 0.0172 * Math.sin((j / 12) * TAU), 0.007]), { closed: true, a: 0.0042, seg: 20, round: 7 }), standing(q.p, q.n))); pieces.push({ ...q, h, side: side(t) });
  }
  for (const d of [-0.056, 0.056, -0.162, 0.162, -0.226, 0.226, ...rest.slice(1).map((x, i) => (x + rest[i]) / 2)]) { const q = at(from + d / long); metal.push(stud({ p: q.p.clone().addScaledVector(q.n, 0.0082), n: q.n }, 0.0075)); }
  // Under the high collar of a jacket the spikes at the sides and behind lie down.
  this.morphs = { CardiganOn_Fit: (p) => { let best = null, near = 0.03 ** 2; for (const q of pieces) { const k = clamp(p.clone().sub(q.p).dot(q.n), 0, q.h), d = q.p.clone().addScaledVector(q.n, k).distanceToSquared(p); if (d < near) { near = d; best = [q, k]; } } if (!best) return V(0, 0, 0); const [q, k] = best, w = smooth(18, 24, q.side); return q.n.clone().multiplyScalar(-Math.max(0, k - 0.004) * 0.94 * w); } };
  const film = await foil("pink", { wide: 0.3, size: 384, bumpy: 320 }), web = await webbing({ size: 256, bumpy: 256 });
  return { SugarPunkChoker_Band: { ...FOIL, art: film, shapes: light(clad(film, collar, { turn: true })) }, SugarPunkChoker_Neon: { rough: 0.4, coat: 0.3, glow: 0.42, art: smoothArt, shapes: tinted(neon, ink("#ffd93b")) }, SugarPunkChoker_Silver: { ...METAL, shapes: silver(metal) } };
} };
// ================================================================ cargo trousers
ITEMS["sugar-punk-pants"] = { slot: "bottom", node: "SugarPunkPants", async make() {
  const WAIST = 0.592, CROTCH = 0.215, { split, leg, inside } = widePants({ HEM: [0.118, 0.178], cuff: { f: 0.678, b: -0.055, i: 0.006, o: 0.572, from: 0.25, to: 0.15, flat: [0.95, 0.82] }, creases: 0.72, heap: 0.4 });
  const art = await patchwork(["skate", "candy", "lolly", "cherries", "star", "cassette"]), film = [], rose = [], clear = [], neon = [], charms = [], metal = [], cream = [];
  const rows = (v) => (v < 41 / 62 ? ((v * 62) / 41) * split : 1 - (((1 - v) * 62) / 21) * (1 - split)), shade = (h) => grey(lerp(0.76, 1, smooth(-0.9, 0.3, h)));
  const cloth = (f, nu, nv, wide, tall) => { const s = panel((u, v) => f(u, v).p, nu, nv, { facing: (p) => V(p.y < 0.26 ? 0.27 : 0.22, p.y, Math.sign(p.z || 1) * (p.y < 0.26 ? 0.29 : 0.05)) }); s.tint = (p, u, v) => shade(f(u, v).h ?? 1); return evenly(s, (u, v) => [u * wide, -v * tall]); };
  // One place on the outside of a leg by how far round (u, in front 0, behind 1) and how high it is.
  const down = (y) => ((WAIST - y) / (WAIST - CROTCH)) * split, spot = (m) => (u, v, o = 0) => leg(m, u, v, o);
  for (const m of [1, -1]) {
    film.push(cloth((u, v) => leg(m, u, rows(v)), 56, 54, 1.55, 0.56), cloth((u, v) => inside(m, u, v), 18, 18, 0.5, 0.2));
    // Below: a cuff of webbing.
    const loop = (v, o, n = 60) => [...Array.from({ length: n }, (_, i) => leg(m, i / n, v, o).p), ...Array.from({ length: 16 }, (_, i) => inside(m, i / 16, clamp((v - split) / (1 - split)), o).p)], mid = [0.265, 0.12, 0.285 * m];
    const TALL = 0.38 / split, under = (v, o) => clamp((v - split) / (1 - split)), round_ = (V0) => (k, x) => { const u = k * 1.3, v = clamp(V0 - x / 0.16, split, 1); return u <= 1 ? leg(m, u, v) : inside(m, (u - 1) / 0.3, under(v)); };
    neon.push(band(overFolds(round_(0.985), 0.0185, { closed: true, n: 80, lift: 0.004, far: 1.7 }).map((q) => q.p), 0.0185, { thick: 0.0105, closed: true, mid, seg: 120, round: 10, flat: 3.2 }));
    // A strap round the leg, higher on the outside, with a buckle in front.
    const strap = (v, w, at, more = {}) => { const S = (u, o) => leg(m, u, typeof v === "function" ? v(u) : v, o), q = S(at, 0.0145), T = S(at + 0.02, 0.0145).p.sub(S(at - 0.02, 0.0145).p).normalize(), up = q.n.clone().cross(T); metal.push(...buckle(0.027, w * 1.22, standing(q.p, q.n, { up: up.y < 0 ? up.negate().toArray() : up.toArray() }), 0.0058)); for (const k of [0.055, 0.08, 0.105]) metal.push(eyelet(S(at + k, 0.0125), 0.0048)); return S; };
    { const v = (u) => 0.588 - 0.075 * Math.sin(Math.PI * u), S = strap(v, 0.0185, 0.27); neon.push(band(even(overFolds((k, x) => { const u = lerp(0.002, 0.998, k); return leg(m, u, v(u) - x / TALL); }, 0.0185, { lift: 0.0045, sink: 1, n: 90 }).map((q) => q.p), 2), 0.0185, { thick: 0.0062, mid: [0.26, 0.23, 0.2 * m], seg: 100, round: 10, flat: 3 })); }
    // A box pocket on the side: a padded bag with a flap, its patch on the front.
    const at = onCloth(spot(m), 0.52, down(0.4), { reach: 0.17 }); clear.push(evenly(pad(at, 0.185, -0.1, 0.075, 0.036, { edge: 0.018, nu: 20, nv: 18 }), (u, v) => [u * 0.22, v * 0.21])); film.push(evenly(pad((x, y, o) => at(x, y, o + 0.03), 0.2, (x) => 0.022 - 0.012 * (1 - x * x), 0.093, 0.013, { edge: 0.01 }), (u, v) => [u * 0.2, v * 0.08]));
    neon.push(cord(Array.from({ length: 21 }, (_, i) => { const x = i / 10 - 1; return at(x * 0.096, 0.016 - 0.012 * (1 - x * x) + 0.008, 0.044).p; }), 0.0042, { seg: 40 })); for (const x of [-0.066, 0.066]) metal.push(stud(at(x, 0.05, 0.0425), 0.0095));
    charms.push(sewn(art, m > 0 ? "cassette" : "lolly", (u, v, o = 0) => { const q = leg(m, u, v); return { p: q.p.addScaledVector(q.n, 0.0385 + o), n: q.n }; }, 0.52, down(0.365), 0.145, { off: 0.0035, turn: m > 0 ? 0.05 : -0.08 }));
    // Big patches in front, smaller ones on the pockets behind.
    charms.push(sewn(art, m > 0 ? "skate" : "candy", spot(m), m > 0 ? 0.245 : 0.262, down(0.385), 0.235, { turn: m > 0 ? 0.1 : 0.12, off: 0.0075, n: 15 }));
    const rear = onCloth(spot(m), 0.735, down(0.385), { reach: 0.14 }); rose.push(pad(rear, 0.16, (x) => -0.082 - 0.016 * (1 - Math.abs(x)), 0.072, 0.0105, { edge: 0.008 })); neon.push(cord(Array.from({ length: 15 }, (_, i) => rear((i / 7 - 1) * 0.079, 0.067, 0.0105).p), 0.0042, { seg: 30 })); charms.push(sewn(art, m > 0 ? "star" : "cherries", (u, v, o = 0) => { const q = leg(m, u, v); return { p: q.p.addScaledVector(q.n, 0.0115 + o), n: q.n }; }, 0.735, down(0.378), 0.15, { off: 0.0035, turn: m * -0.1, n: 10 }));
  }
  // The belt: pink foil, studs all round, a big silver buckle; loops of webbing hold it.
  const waist = (t, dy = 0, off = 0) => { const a = (((t / TAU) % 1) + 1) % 1, q = a <= 0.5 ? leg(1, 2 * a, 0.012) : leg(-1, 2 - 2 * a, 0.012), d = way(t); return { p: q.p.clone().addScaledVector(d, off).setY(0.584 + dy), n: d }; };
  rose.push(band(Array.from({ length: 80 }, (_, i) => waist((i / 80) * TAU, 0, 0.0055).p), 0.0275, { thick: 0.0095, closed: true, mid: [C, 0.58, 0], seg: 150, round: 12, flat: 3.6 }));
  { const q = waist(0, 0, 0.0185); metal.push(...buckle(0.043, 0.0335, standing(q.p, q.n), 0.0068)); for (const d of [-13, 13]) neon.push(band([-0.034, -0.03, -0.012, 0.012, 0.03, 0.034].map((dy, i) => waist(deg(d), dy, [0.004, 0.014, 0.0185, 0.0185, 0.014, 0.004][i]).p), 0.012, { thick: 0.0045, mid: [C, 0.58, 0], seg: 18, round: 8 })); }
  for (let i = 0; i < 30; i++) { const d = (i + 0.5) * 12; if (Math.abs(((d + 180) % 360) - 180) < 20) continue; const q = waist(deg(d), 0, 0.0145); metal.push(i % 2 ? stud(q, 0.0098) : spike(q, 0.0092, 0.024)); }
  // Chains swing from the belt: two in front on the right with a star, one behind on the right (not over the tail), one short one on the left.
  const swag = (a, b, sag, o = 0.012) => (k) => { const d = lerp(a, b, k), y = 0.566 - sag * Math.sin(Math.PI * k) ** 0.85, m = d >= 0 ? 1 : -1, q = leg(m, Math.abs(d) / 180, down(y), o); return { p: q.p, n: q.n }; };
  for (const [a, b, sag] of [[20, 84, 0.115], [26, 78, 0.068], [98, 142, 0.085], [-52, -92, 0.075]]) metal.push(...chain(swag(a, b, sag)));
  { const q = swag(20, 84, 0.115)(0.42), p = q.p.clone().addScaledVector(q.n, 0.012).add(V(0, -0.034, 0)); metal.push(moved(cushion(starOutline(0.027), 0.012, { around: 40, rings: 4, back: 0.5 }), standing(p, q.n))); }
  // A long neon strap hangs down in front of the left leg, with two silver sliders.
  { const f = (k, o = 0) => { const y = lerp(0.562, 0.2, k), v = y > CROTCH ? down(y) : split + ((CROTCH - y) / (CROTCH - 0.178)) * (1 - split) * 0.85; return leg(-1, lerp(0.125, 0.135, k), v, 0.02 + 0.014 * Math.sin(Math.PI * k) + o); }; neon.push(band(even(Array.from({ length: 24 }, (_, i) => f(i / 23).p), 14), 0.0205, { thick: 0.0048, mid: [0.2, 0.4, -0.12], seg: 60, round: 10 })); for (const k of [0.2, 0.8]) { const q = f(k, 0.0045); metal.push(...buckle(0.024, 0.027, standing(q.p, q.n), 0.0052)); } for (const k of [0.34, 0.42, 0.5]) metal.push(eyelet(f(k, 0.005), 0.0055)); }
  this.morphs = { ShirtOn_Fit: (p) => V(p.x - C, 0, p.z).normalize().multiplyScalar(-0.012 * smooth(0.5, 0.57, p.y)) };
  const sky = await foil("lilac"), pink = await foil("pink", { size: 640, bumpy: 448 }), web = await webbing();
  return {
    SugarPunkPants_Foil: { ...FOIL, art: sky, shapes: light(clad(sky, film), 0.62, 0.004, true) }, SugarPunkPants_Pink: { ...FOIL, art: pink, shapes: light(clad(pink, rose), 0.6, 0.004) }, SugarPunkPants_Clear: { ...VINYL, art: sky, shapes: light(clad(sky, clear), 0.8, 0.002) }, SugarPunkPants_Neon: { ...NEON, art: web, shapes: light(clad(web, neon, { turn: true }), 0.55, 0.004) },
    SugarPunkPants_Patches: { ...PATCH, art, shapes: charms }, SugarPunkPants_Silver: { ...METAL, shapes: silver(metal) },
  };
} };

// ================================================================ buckled boots
ITEMS["sugar-punk-boots"] = { slot: "shoes", node: "SugarPunkBoots", async make() {
  const GROUND = -0.085, HIGH = 0.2, art = await patchwork(["cloud", "bolt"]), upper = [], rose = [], neon = [], sole = [], core = [], lining = [], metal = [], charms = [];
  for (const s of [1, -1]) {
    const place = new THREE.Matrix4().makeTranslation(0.265, 0, s * 0.272).multiply(new THREE.Matrix4().makeRotationY(s * -0.07)), put = (to, ...q) => { for (const x of q.flat()) to.push(moved(x, place)); }, mid = (p) => V(0.03, p.y, 0);
    const out = (t) => { const c = Math.cos(t), n = Math.sin(t); return [0.075 + Math.sign(c) * Math.abs(c) ** 0.76 * 0.33, Math.sign(n) * Math.abs(n) ** 0.88 * 0.222 * (1 + 0.06 * c)]; }, ankle = (t) => [-0.003 + Math.cos(t) * 0.258, Math.sin(t) * 0.232];
    const at = (t, v, off = 0) => { const a = out(t), b = ankle(t), w = clamp(v) ** 2.2, more = Math.sin(Math.PI * clamp(v * 1.12)) * 0.026 + off, x = a[0] + (b[0] - a[0]) * w, z = a[1] + (b[1] - a[1]) * w, d = Math.hypot(x - 0.03, z); return V(x + ((x - 0.03) / d) * more, 0.045 + HIGH * Math.sign(v) * Math.abs(v) ** 0.84, z + (z / d) * more); }, n = looks((t, v) => at(t, v), mid, 0.02), on = (t, v, off = 0) => ({ p: at(t, v, off), n: n(t, clamp(v, 0.03, 0.97)) });
    const crinkle = (t, v) => 0.005 * Math.sin(26 * v + 2 * Math.sin(2 * t)) * smooth(0.45, 0.7, v) * smooth(1, 0.9, v);
    put(upper, evenly(panel((u, v) => { const t = u * TAU + Math.PI, w = lerp(0.98, 0, v); return at(t, w, crinkle(t, w)); }, 88, 18, { facing: mid }), (u, v) => [u * 1.8, v * 0.24]));
    // A pink toe cap and heel, laid on top, with a row of spikes along the toe.
    const top = (t) => 0.4 * Math.max(0, Math.cos(Math.min(1.5, side(t) / DEG * 1.02))) ** 0.55, toe = (u, v) => { const t = lerp(-1.53, 1.53, u); return at(t, top(t) * v, 0.0085 * Math.sqrt(clamp(9 * Math.min(1 - v, 3 * u, 3 - 3 * u)))); }, heel = (u, v) => { const t = Math.PI + lerp(-0.95, 0.95, u), h = 0.1 + 0.72 * Math.sin(Math.PI * u) ** 0.55; return at(t, h * v, 0.0075 * Math.sqrt(clamp(9 * (1 - v)))); };
    put(rose, panel((u, v) => toe(u, 1 - v), 48, 10, { facing: mid }), panel((u, v) => heel(u, 1 - v), 40, 10, { facing: mid })); for (let i = 0; i < 7; i++) { const t = lerp(-0.92, 0.92, i / 6); put(metal, spike(on(t, top(t) * 0.42, 0.0075), 0.0145, 0.036)); }
    // The tongue, lined pink; a soft collar.
    const tongue = (u, v) => { const x = (2 * u - 1) * lerp(0.44, 0.38, v), e = Math.sqrt(clamp(7 * Math.min(u, 1 - u, 1 - v + 0.02))); return at(x, lerp(0.42, 1, v), 0.005 + 0.013 * e); }; put(rose, panel((u, v) => tongue(u, 1 - v), 24, 14, { facing: mid })); put(lining, tube(Array.from({ length: 48 }, (_, i) => at((i / 48) * TAU, 1, -0.006)), { closed: true, a: 0.0145, b: 0.019, mid: [0.03, 0.2, 0], seg: 84, round: 12 }));
    // Two neon straps over the foot and one round the ankle, buckles on the outer side.
    const strap = (f, w, k0, seg = 60) => { put(neon, band(Array.from({ length: 40 }, (_, i) => f(i / 39, 0.0125).p), w, { thick: 0.0062, mid: [0.03, 0.05, 0], seg, round: 10, flat: 3 })); const k = s > 0 ? k0 : 1 - k0, q = f(k, 0.0215), T = f(k + 0.02, 0.0215).p.sub(f(k - 0.02, 0.0215).p).normalize(), up = q.n.clone().cross(T).normalize(); if (up.y < 0) up.negate(); put(metal, buckle(0.03, w * 1.25, standing(q.p, q.n, { up: up.toArray() }), 0.0062)); for (const d of [0.085, 0.12, 0.155]) put(metal, eyelet(f(s > 0 ? k0 - d : 1 - k0 + d, 0.0195), 0.0055)); };
    strap((k, o) => { const t = lerp(-1.36, 1.36, k); return on(t, 0.5 * clamp((Math.cos(t) - 0.21) / 0.79) ** 0.6, o + 0.002); }, 0.0205, 0.72); strap((k, o) => { const t = lerp(-1.78, 1.78, k); return on(t, 0.76 * clamp(Math.cos(t * 0.88)) ** 0.7, o + 0.002); }, 0.0205, 0.69);
    charms.push(...[sewn(art, "cloud", (t, v, o = 0) => { const q = on(t, v, o); return q; }, s * 1.95, 0.27, 0.16, { off: 0.0085, reach: 0.12, turn: 0 })].map((x) => moved(x, place)));
    // The thick sole: a neon layer with a groove, lugs all round underneath.
    const block = (k0, form, notch) => panel((u, v) => { const x = v * (form.length - 1), i = Math.min(form.length - 2, Math.floor(x)), k = lerp(form[i][0], form[i + 1][0], x - i), y = lerp(form[i][1], form[i + 1][1], x - i), t = u * TAU, q = out(t), w = notch ? notch(t, y) : 0; return V(0.075 + (q[0] - 0.075) * (k * k0 - w), y, q[1] * (k * k0 - w)); }, 150, form.length - 1, { facing: () => V(0.075, 0, 0) });
    const wave = (t) => smooth(0.35, 0.6, Math.cos(t * 20)), edge = (lo, hi, r = 0.012) => [[0, lo], [0.7, lo], [0.95, lo + r * 0.1], [0.99, lo + r * 0.45], [1, lo + r], [1, (lo + hi) / 2], [1, hi - r], [0.99, hi - r * 0.45], [0.95, hi - r * 0.1], [0.7, hi], [0, hi]];
    put(sole, block(1.075, edge(-0.02, 0.056, 0.016)), block(1.05, edge(GROUND, -0.016, 0.012), (t, y) => 0.075 * wave(t) * smooth(-0.022, -0.036, y)));
    put(core, block(1.012, [[0, GROUND + 0.022], [0.8, GROUND + 0.022], [1, GROUND + 0.034], [1, 0.044], [0.97, 0.051], [0.8, 0.052]])); // a solid core in the glitter jelly: no foot shows through the sole
    put(rose, tube(Array.from({ length: 70 }, (_, i) => { const q = out((i / 70) * TAU); return [0.075 + (q[0] - 0.075) * 1.078, -0.018, q[1] * 1.078]; }), { closed: true, a: 0.0085, b: 0.0085, mid: [0.075, 0, 0], seg: 130, round: 8 }));
  }
  const sky = await foil("lilac", { size: 640, bumpy: 448 }), pink = await foil("pink", { size: 512, bumpy: 384 }), web = await webbing(), silk = await satin(ink("#ff9fc0")), gum = await fabric("floating-bubblegum/nubuck.webp", { wide: 0.12, size: 256, colour: BUTTER, own: 0, deep: 0.4, high: 0.001, full: { high: 0.25, size: 256 } });
  return {
    SugarPunkBoots_Foil: { ...FOIL, art: sky, shapes: clad(sky, upper) }, SugarPunkBoots_Pink: { ...FOIL, art: pink, shapes: light(clad(pink, rose), 0.7) }, SugarPunkBoots_Neon: { ...NEON, art: web, shapes: light(clad(web, neon, { turn: true }), 0.6) }, SugarPunkBoots_Sole: { rough: 0.2, coat: 0.6, glow: 0.3, shine: 2.2, foil: { shift: 0.5, shine: 0.7, clear: [0.42, 0.9] }, glitter: { across: 13, down: 13, share: 0.8, bright: 0.95, round: 1 }, art: gum, shapes: light(clad(gum, sole), 0.5, 0.004) }, SugarPunkBoots_Core: { rough: 0.5, coat: 0.2, glow: 0.42, art: gum, shapes: light(clad(gum, core), 0.35, 0.006) },
    SugarPunkBoots_Lining: { ...SATIN, art: silk, shapes: clad(silk, lining) }, SugarPunkBoots_Patches: { ...PATCH, art, shapes: charms }, SugarPunkBoots_Silver: { ...METAL, shapes: silver(metal) },
  };
} };

// ================================================================ fingerless gloves
ITEMS["sugar-punk-gloves"] = { slot: "gloves", node: "SugarPunkGloves", async make() {
  const FROM = 0.175, TO = 0.3, art = await patchwork(["star"], { px: 320 }), rose = [], neon = [], metal = [], charms = [], cream = [];
  for (const m of [1, -1]) {
    const { skin, mid, up, a, d } = SLEEVE[m], axis = (t) => a.clone().addScaledVector(d, t).toArray(), glove = (t, q, r = 0) => skin(t, q, 0.0135 + 0.0025 * Math.sin(70 * t + 2 * Math.sin(q)) * smooth(TO, TO - 0.04, t) + r), F = surf((q, t) => glove(t, q), mid, 0.01), loop = (t, r, n = 48) => Array.from({ length: n }, (_, i) => skin(t, (i / n) * TAU, r));
    rose.push(evenly(panel((u, v) => glove(lerp(FROM, TO, v), u * TAU), 60, 14, { facing: mid }), (u, v) => [u * 0.6, -v * 0.13])); neon.push(tube(loop(TO, 0.0135), { closed: true, a: 0.0075, b: 0.0085, mid: axis(TO), seg: 80, round: 9 }), band(loop(0.2, 0.0165), 0.0165, { thick: 0.0068, closed: true, mid: axis(0.2), seg: 80, round: 10, flat: 3 }));
    { const q = F(1.3, 0.2, 0.0115); metal.push(...buckle(0.024, 0.0205, standing(q.p, q.n, { up: up.toArray() }), 0.0055)); }
    // Pads over the knuckles, a small star patch behind them on the back of the paw.
    for (const [q, r] of [[0.62, 0.0165], [1.02, 0.018], [1.42, 0.018], [1.82, 0.0165]]) { const k = F(q, 0.281, 0.001); cream.push(moved(cushion((t) => [r * Math.cos(t * TAU), r * 0.82 * Math.sin(t * TAU)], 0.013, { around: 22, rings: 5, back: 0 }), standing(k.p, k.n, { up: up.toArray() }))); metal.push(spike(F(q, 0.281, 0.0125), 0.0075, 0.018)); }
    charms.push(sewn(art, "star", F, 1.22, 0.242, 0.075, { up, off: 0.0045, reach: 0.06, n: 8 }));
  }
  const pink = await foil("pink", { size: 384, bumpy: 320, wide: 0.4 }), web = await webbing({ size: 256, bumpy: 256 }), sky = await foil("lilac", { size: 256, bumpy: 192, wide: 0.3 });
  return { SugarPunkGloves_Foil: { ...FOIL, art: pink, shapes: clad(pink, rose) }, SugarPunkGloves_Pads: { ...FOIL, art: sky, shapes: clad(sky, cream) }, SugarPunkGloves_Neon: { ...NEON, art: web, shapes: light(clad(web, neon, { turn: true }), 0.6) }, SugarPunkGloves_Patch: { ...PATCH, art, shapes: charms }, SugarPunkGloves_Silver: { ...METAL, shapes: silver(metal) } };
} };
// ================================================================ spiky hair
ITEMS["sugar-punk-hair"] = { slot: "hat", node: "SugarPunkHair", async make() {
  const mids = V(HEAD.x, HEAD.y, 0), away = (s, h) => headAt(s, h, 0.1).sub(headAt(s, h, 0)).normalize(), H = { pink: ink("#ff8ad2"), rose: ink("#ffb0e4"), lilac: ink("#bd9bff"), pearl: ink("#f1e2ff"), sky: ink("#a3cdff"), mint: ink("#a6f3ee"), butter: ink("#fff07a"), white: ink("#fffaff") };
  // ---- locks that lie on the head: between two edges, from the parting to a sharp tip
  const along = (list) => { const c = new THREE.CatmullRomCurve3(list.map(([a, b]) => V(a, b, 0)), false, "centripetal"); return (t) => { const p = c.getPoint(clamp(t)); return [p.x, p.y]; }; };
  const leaf = (left, right, [from, to], { lift = 0.03, thick = 0.03, rise = 0, long = 26, around = 14, furrows = 2, start = 0.6, sink = 0 } = {}) => {
    const L = along(left), Q = along(right), top = Math.round(around * 0.7), s = panel((u, v) => {
      const i = u * around, up = i <= top, x = up ? (2 * i) / top - 1 : 1 - (2 * (i - top)) / (around - top), [a0, b0] = L(v), [a1, b1] = Q(v), k = (x + 1) / 2, form = lerp(start, 1, smooth(0, 0.3, v)) * Math.sqrt(Math.max(0, 1 - clamp((v - 0.8) / 0.2) ** 2));
      const dome = Math.max(0, 1 - Math.abs(x) ** 2.6) ** 0.5, groove = 1 - 0.1 * (0.5 + 0.5 * Math.cos((x + 1) * Math.PI * (furrows + 1))) * smooth(0.02, 0.2, v); return headAt(lerp(a0, a1, k), lerp(b0, b1, k), lift - sink * smooth(0.16, 0, v) + rise * smooth(0.45, 1, v) ** 1.5 + (up ? thick * dome * groove : -0.25 * thick * dome) * form);
    }, around, long, { middle: 0.35, facing: () => mids }); s.tint = (p, u, v) => mix(mix(from, to, smooth(0.4, 0.95, v)), WHITE, 0.05); return s;
  };
  const both = (l, m) => l.map(([a, b]) => [a * m, b]);
  const fringe = [
    leaf([[17, 63], [18, 47], [17, 33], [13, 21], [6, 8]], [[-3, 63], [-6, 47], [-4, 33], [-1, 20], [4, 8]], [H.pink, H.rose], { sink: 0.034, lift: 0.036, thick: 0.036, furrows: 3, around: 18 }),
    leaf([[0, 63], [-4, 47], [-5, 34], [-8, 23], [-17, 12]], [[-17, 63], [-22, 47], [-22, 34], [-22, 24], [-19.5, 12]], [H.lilac, H.sky], { sink: 0.034, lift: 0.032, thick: 0.032 }),
    leaf([[-3, 60], [-7, 45], [-9, 32], [-13, 21], [-13, 9]], [[-9, 60], [-14, 45], [-16, 32], [-18.5, 21], [-15, 9]], [H.butter, H.butter], { sink: 0.05, lift: 0.056, thick: 0.02, around: 10, furrows: 1 }), // butter streaks, as in the picture
    leaf([[33, 63], [36, 47], [35, 34], [31, 23], [21, 11.5]], [[14, 63], [15, 47], [16, 34], [18, 24], [19, 12]], [H.pearl, H.rose], { sink: 0.034, lift: 0.03, thick: 0.032 }),
    leaf([[30, 60], [33, 45], [34, 33], [32, 22], [27, 13]], [[24, 60], [26, 45], [27, 33], [27, 23], [25.5, 13]], [H.butter, H.butter], { sink: 0.05, lift: 0.052, thick: 0.02, around: 10, furrows: 1 }),
    leaf([[-14, 63], [-20, 48], [-23, 36], [-29, 26], [-38, 18]], [[-32, 63], [-39, 48], [-41, 37], [-42, 27], [-40.5, 18]], [H.pink, H.pearl], { sink: 0.034, lift: 0.028, thick: 0.032 }),
    leaf([[50, 63], [55, 47], [55, 34], [51, 24], [42, 16]], [[30, 63], [34, 47], [36, 35], [38, 25], [40, 16.5]], [H.pink, H.lilac], { sink: 0.034, lift: 0.027, thick: 0.03 }),
    ...[1, -1].flatMap((m) => [
      leaf(both([[64, 58], [70, 36], [72, 13], [69, -6], [58, -25]], m), both([[42, 60], [49, 41], [54, 20], [56, 0], [56.5, -25]], m), m > 0 ? [H.lilac, H.pearl] : [H.rose, H.white], { sink: 0.034, lift: 0.032, thick: 0.034, rise: 0.03, long: 30 }),
      leaf(both([[84, 56], [91, 32], [93, 8], [88, -14], [73, -37]], m), both([[60, 58], [67, 35], [70, 11], [70, -12], [71, -37]], m), [H.pink, H.butter], { sink: 0.034, lift: 0.036, thick: 0.036, rise: 0.05, long: 30 }),
      leaf(both([[61, 50], [66, 30], [67, 10], [64, -8], [62, -19]], m), both([[56, 50], [60, 30], [61, 10], [60, -8], [61, -19]], m), [H.sky, H.mint], { sink: 0.05, lift: 0.062, thick: 0.02, rise: 0.03, around: 10, furrows: 1 }),
    ]),
  ];
  const low = (t) => { const d = side(t); return lerp(39, -34, smooth(46, 68, d)) - 3 * smooth(105, 135, d); }, under = panel((u, v) => { const t = u * TAU - Math.PI, h = lerp(89.5, low(t), v); return headAt(t * DEG, h, 0.024 - 0.012 * smooth(0.96, 1, v) + 0.0045 * Math.cos(26 * t) * smooth(0, 0.3, v)); }, 130, 24, { facing: () => mids }); under.tint = (p, u) => mix(H.lilac, H.pink, 0.5 + 0.4 * Math.sin(3 * u * TAU));
  // ---- the spikes: thick at the foot, bent a little, with a sharp tip in another colour. thin: the direction they are flat in; bend: where the tip leans
  const tuft = (s, h, L, wide, [a, b, c], { bend = [0, 0, 0], thin = [1, 0, 0], thick = 0.55, turn = [0, 0, 0] } = {}) => {
    const d = away(s, h).add(V(...turn)).normalize(), p0 = headAt(s, h, -0.035), B = V(...bend), at = (k, x) => p0.clone().addScaledVector(d, L * k).addScaledVector(B, L * x), T = V(...thin), mid = p0.clone().addScaledVector(d, L * 0.5).addScaledVector(T, -3);
    const form = (t) => lerp(1, 0.96, smooth(0, 0.2, t)) * Math.max(0.012, 1 - Math.max(0, (t - 0.16) / 0.84) ** 1.35), l = tube([at(0, 0), at(0.28, 0.01), at(0.55, 0.06), at(0.8, 0.17), at(1, 0.32)], { a: (t) => wide * thick * form(t), b: (t) => wide * form(t), mid: mid.toArray(), seg: 20, round: 12, flat: 2.1, ridge: (t, w) => 0.07 * Math.cos(w * TAU * 4) * smooth(1, 0.75, t) });
    l.tint = (p, u) => mix(mix(mix(a, b, smooth(0.12, 0.55, u)), c, smooth(0.55, 0.92, u)), WHITE, 0.04); return l;
  };
  // ---- combed back: a lock that lies on the head from the front (f0) to behind the antennas (f1) and only then lifts off into a spike of length L. l0, l1: how far to the side
  const over = (l, f) => { const a = l / DEG, b = f / DEG, d = V(Math.cos(a) * Math.cos(b), Math.cos(a) * Math.sin(b), Math.sin(a)); return [Math.atan2(d.z, d.x) * DEG, Math.asin(d.y) * DEG]; }; // f: 0 = the nose, 90 = the top, 180 = the back
  const combed = (l0, l1, f0, f1, L, wide, [a, b, c], { up = 0.03, thick = 0.045 } = {}) => {
    const on = (k, off) => headAt(...over(lerp(l0, l1, k), lerp(f0, f1, k)), off), lie = [on(0, -0.025), on(0.1, up * 0.55), on(0.24, up * 0.95), on(0.42, up), on(0.6, up), on(0.82, up + 0.005), on(1, up + 0.02)], last = lie[6], way_ = last.clone().sub(lie[5]).normalize(), away_ = last.clone().sub(mids).normalize(), d = way_.lerp(away_, 0.85).add(V(0, 0, 0.12 * Math.sign(l1))).normalize();
    const tip = (k, x) => last.clone().addScaledVector(d, L * k).add(V(-L * 0.25 * x, 0, 0)), pts = [...lie, tip(0.3, 0.02), tip(0.62, 0.1), tip(1, 0.3)], curve = new THREE.CatmullRomCurve3(pts, false, "centripetal"), free = L / curve.getLength(), side_ = l1 / DEG, across = V(-Math.sin(side_) * Math.cos(1.6), -Math.sin(side_) * Math.sin(1.6), Math.cos(side_));
    const form = (t) => lerp(0.8, 1, smooth(0, 0.16, t)) * (t < 1 - free ? 1 : Math.max(0.014, 1 - ((t - 1 + free) / free) ** 1.35)), l = tube(pts, { a: (t) => wide * form(t), b: (t) => thick * form(t) * lerp(1, 1.5, smooth(1 - free * 1.3, 1 - free * 0.5, t)), mid: lie[4].clone().addScaledVector(across, -40).toArray(), seg: 34, round: 14, flat: 2.2, ridge: (t, w) => 0.06 * Math.cos(w * TAU * 5) * smooth(1, 0.8, t) });
    l.tint = (p, u) => mix(mix(mix(a, b, smooth(0.25, 0.7, u)), c, smooth(0.78, 0.96, u)), WHITE, 0.04); return l;
  };
  const P = [H.pink, H.rose, H.butter], Q = [H.lilac, H.rose, H.white], R = [H.lilac, H.sky, H.mint], S = [H.pink, H.pearl, H.white], T = [H.rose, H.pearl, H.butter], U = [H.lilac, H.pink, H.butter];
  const crown = (list, more) => list.map(([s, h, L, w, c, z = 0]) => tuft(s, h, L, w, c, more(s, z))), flick = (list) => list.map(([s, w, from, to, c, rise]) => leaf([[s + w * 0.7, from], [s + w, lerp(from, to, 0.35)], [s + w * 0.85, lerp(from, to, 0.7)], [s + 2, to]], [[s - w * 0.7, from], [s - w, lerp(from, to, 0.35)], [s - w * 0.85, lerp(from, to, 0.7)], [s - 2, to]], c, { lift: 0.03, thick: 0.045, rise, long: 20, around: 16, furrows: 3, start: 0.5, sink: 0.05 }));
  const groups = {
    Top: [ // combed back flat from the front, so that the antennas stand free and can swing, then up into spikes behind them
      ...[[-9, -12, 0.33, 0.092, Q, 0], [9, 11, 0.36, 0.092, P, 0], [-25, -27, 0.31, 0.085, T, 2], [26, 28, 0.31, 0.085, U, 2], [-40, -39, 0.26, 0.062, S, 14], [41, 40, 0.26, 0.062, R, 14]].map(([l0, l1, L, w, c, late]) => combed(l0, l1, 56 + late, 111 + late * 0.35, L, w, c, late > 9 ? { up: 0.012, thick: 0.034 } : {})),
      ...[[1, 0, 0.24, 0.03, [H.butter, H.butter, H.butter], 0], [-19, -21, 0.2, 0.026, [H.sky, H.mint, H.mint], 2], [20, 22, 0.2, 0.026, [H.butter, H.butter, H.white], 2]].map(([l0, l1, L, w, c, late]) => combed(l0, l1, 57 + late, 108, L, w, c, { up: 0.052, thick: 0.03 })),
    ],
    Back: [
      ...[[-33, 121, 0.62, 0.13, S], [-17, 122, 0.78, 0.145, P], [0, 121, 0.86, 0.15, Q], [17, 122, 0.8, 0.145, U], [34, 121, 0.62, 0.13, R]].map(([l, f, L, w, c]) => tuft(...over(l, f), L, w, c, { bend: [-0.28, 0.08, Math.sign(l) * 0.3], turn: [-0.02, 0.6, l * 0.006], thin: [1, 0.45, 0] })),
      ...crown([[162, 57, 0.54, 0.145, P], [-162, 57, 0.54, 0.145, R], [128, 50, 0.48, 0.135, S], [-128, 50, 0.48, 0.135, P]], () => ({ bend: [0, 0.45, 0], turn: [0, 0.45, 0], thin: [0.35, 1, 0] })),
      ...crown([[180, 41, 0.46, 0.145, U], [147, 37, 0.42, 0.135, T], [-147, 37, 0.42, 0.135, S], [126, 33, 0.36, 0.115, R], [-126, 33, 0.36, 0.115, T]], () => ({ bend: [0, 0.4, 0], turn: [0, 0.3, 0], thin: [0, 1, 0] })),
    ],
    Low: flick([[166, 15, 27, -21, P, 0.19], [-166, 15, 27, -21, Q, 0.19], [137, 15, 26, -20, R, 0.19], [-137, 15, 26, -20, T, 0.19], [109, 14, 25, -19, U, 0.17], [-109, 14, 25, -19, S, 0.17], [180, 13, 2, -33, S, 0.13], [152, 14, 2, -34, U, 0.14], [-152, 14, 2, -34, P, 0.14], [123, 14, 1, -34, T, 0.14], [-123, 14, 1, -34, R, 0.14], [97, 12, 0, -34, Q, 0.13], [-97, 12, 0, -34, U, 0.13]]),
  };
  const off = (p) => { const { side: s, high } = onHead(p); return p.distanceTo(mids) - headAt(s, high, 0).distanceTo(mids); }; // how far off the head
  const SPRING = { inward: 0, damping: 6, boost: 0.6, gravity: 0, maxAngle: 0.13, stiffness: 95, breeze: 0.6 }, chains = [], marks = [];
  for (const [name, line] of Object.entries({ Top: [headAt(...over(0, 112), 0), 0.42, V(-0.5, 0.86, 0)], Back: [headAt(...over(0, 122), 0), 0.55, V(-0.55, 0.83, 0)], Low: [headAt(180, -10, 0), 0.32, away(180, -10)] })) { const i = chains.push({ name, line: [0, 0.33, 0.66, 1].map((k) => line[0].clone().addScaledVector(line[2], k * line[1])), settings: SPRING }) - 1; for (const s of groups[name]) marks.push([s, (p) => [[i, smooth(0.05, 0.17, off(p))]]]); }
  this.swing = { name: "Swing", parts: /_Swing/, chains, hold: swinging(marks) };
  const hair = await fabric("crimson-ribbon/hair.webp", { wide: 0.24, size: 512, colour: [0.96, 0.96, 0.96], own: 0, deep: 1.3, high: 0.004 }), SHINE = { rough: 0.4, sheen: 0.45, sheenColor: "#ffd9f6", coat: 0.2, shine: 1.6, foil: { shift: 0.35, shine: 0.32 } };
  return { SugarPunkHair_Hair: { ...SHINE, art: hair, shapes: light(clad(hair, [under, ...fringe]), 0.75, 0.003) }, SugarPunkHair_SwingHair: { ...SHINE, art: hair, shapes: light(clad(hair, groups.Low), 0.75, 0.003) }, SugarPunkHair_SwingSpikes: { ...SHINE, art: hair, shapes: light(clad(hair, [...groups.Top, ...groups.Back], { turn: true }), 0.7, 0.004) } };
} };

// ================================================================ goggles
ITEMS["sugar-punk-goggles"] = { slot: "accessory", node: "SugarPunkGoggles", async make() { // three ways to wear them: wornGoggles() in sewn_shapes.mjs
  const { up, morphs } = wornGoggles({
    LENS: [[0.045, 0.02], [0.045, 0.066], [0.062, 0.084], [0.15, 0.09], [0.24, 0.083], [0.27, 0.062], [0.277, 0.0], [0.268, -0.052], [0.24, -0.08], [0.16, -0.087], [0.102, -0.082], [0.078, -0.064], [0.058, -0.026]], RIM: [[0, -0.014], [0.03, -0.02], [0.054, -0.054], [0.082, -0.1], [0.115, -0.117], [0.2, -0.119], [0.27, -0.106], [0.303, -0.066], [0.312, 0], [0.304, 0.07], [0.278, 0.105], [0.2, 0.117], [0.1, 0.117], [0.05, 0.111], [0, 0.102]],
    stretch: [1.0, 1.02], frame: ink("#cdb4ff"), ring: ink("#ff8ad2"), thread: ink("#ff8ad2"), pin: BUTTER,
  });
  this.morphs = morphs; const web = await webbing({ wide: 0.06 }), film = await foil("pink", { wide: 1.15, size: 384, colour: ink("#ff6fc4"), own: 0.8, bright: 1 }); delete film.normal; delete film.orm;
  return { SugarPunkGoggles_Strap: { ...NEON, art: web, shapes: light(clad(web, up.strap, { turn: true }), 0.7, 0.003) }, SugarPunkGoggles_Frame: { rough: 0.24, coat: 0.6, art: smoothArt, foil: { shift: 0.8, shine: 0.9 }, shapes: light(up.rubber, 0.75, 0.002) }, SugarPunkGoggles_Lens: { rough: 0.07, coat: 0.6, art: film, foil: { shift: 1, shine: 1.3 }, shapes: up.lens }, SugarPunkGoggles_Thread: { rough: 0.8, art: smoothArt, shapes: up.thread } };
} };

// ================================================================ the hammerhead shark, held by its belly (metres; the paw is at 0, x is the front)
ITEMS["held/held-hammerhead"] = { slot: "held", node: "HammerheadBuddy", async make() {
  const Z = 0.066, IN_PAW = new THREE.Matrix4().makeRotationY(1.42).setPosition(0.106, -0.12, 0.02), OUT = IN_PAW.clone().invert(), sky = ink("#74d9f2"), lilac = ink("#b79bff"), rose = ink("#ff9fd8"), belly = ink("#ffe3f5"), body_ = [], dark = [], bright = [], neon = [], metal = [], mid = [0, 0.05, Z - 2];
  // Aqua above, lilac towards the tail, a pale belly.
  const skin_ = (p) => mix(mix(mix(sky, lilac, smooth(0.08, -0.1, p.y)), rose, 0.75 * smooth(-0.07, -0.16, p.y)), belly, 0.92 * smooth(0.022, 0.04, p.z - Z) * smooth(0.054, 0.034, Math.abs(p.x)) * smooth(-0.09, -0.05, p.y) * smooth(0.2, 0.16, p.y));
  const fat = (t) => 0.06 * Math.sin(Math.PI * clamp(0.1 + 0.62 * t)) ** 0.9 * lerp(0.4, 1, smooth(0, 0.35, t)); body_.push(tube([[0.035, -0.165, Z + 0.012], [0.02, -0.12, Z + 0.004], [0.004, -0.06, Z], [0, 0.01, Z], [0, 0.09, Z], [0, 0.17, Z], [0, 0.215, Z]], { a: fat, b: (t) => fat(t) * 1.05, mid, seg: 40, round: 26, flat: 2.2, caps: true }));
  // The hammer: wide, flat and round at its ends, a little wave in front.
  const wing = (t) => Math.sqrt(Math.max(0, 1 - Math.abs(2 * t - 1) ** 5)); body_.push(tube(Array.from({ length: 13 }, (_, i) => { const x = i / 6 - 1; return [x * 0.158, 0.236 - 0.012 * x * x + 0.006 * Math.cos(x * 7), Z + 0.012 - 0.022 * x * x]; }), { a: (t) => 0.046 * wing(t) * lerp(1, 0.86, Math.abs(2 * t - 1)), b: (t) => (0.05 + 0.006 * Math.cos((2 * t - 1) * 5)) * wing(t), mid: [0, 0.236, Z - 2], seg: 44, round: 24, flat: 2.3, caps: true }));
  // Fins: two at the sides, one on the back, two lobes at the tail.
  const fin = (line, high, m4) => { const c = new THREE.CatmullRomCurve3(line.map(([x, y]) => V(x, y, 0)), true, "centripetal"); body_.push(moved(cushion((t) => { const p = c.getPoint(t); return [p.x, p.y]; }, high, { around: 34, rings: 6, back: 0.9 }), m4)); }, at = (x, y, z, rx, ry, rz) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z);
  for (const m of [1, -1]) { fin([[-0.02, 0.03], [0.03, 0.02], [0.075, -0.03], [0.085, -0.06], [0.05, -0.045], [0, -0.03], [-0.025, -0.01]].map(([x, y]) => [m * x, y]), 0.013, at(m * 0.045, 0.085, Z + 0.004, 0, m * -0.25, m * -0.12)); fin([[-0.016, 0.018], [0.02, 0.012], [0.062, 0.03], [0.074, 0.05], [0.066, -0.004], [0.03, -0.024], [-0.012, -0.02]].map(([x, y]) => [m * x, -y]), 0.011, at(0.034 + m * 0.008, -0.17, Z + 0.012, 0, 0, m * 0.2 + 0.28)); }
  fin([[-0.045, 0.0], [-0.02, 0.028], [0.03, 0.075], [0.05, 0.082], [0.036, 0.04], [0.045, 0.0], [0, -0.012]].map(([x, y]) => [-y, x * -1]), 0.012, at(0, 0.085, Z - 0.046, 0, -Math.PI / 2, 0)); tinted(body_, skin_);
  // The face: big shining eyes at both ends, a wide smile with two little teeth, rosy cheeks, gills.
  const ball_ = (p, r, flat_ = 0.55, dir = [0, 0, 1]) => { const s = moved(lathe(Array.from({ length: 9 }, (_, i) => { const w = (i / 8) * (Math.PI / 2); return [Math.max(0.0002, r * Math.cos(w)), r * flat_ * Math.sin(w)]; }), 22), standing(V(...p), dir)); return s; };
  for (const m of [1, -1]) { const e = [m * 0.112, 0.236, Z + 0.029], dir = [m * 0.22, 0, 1]; bright.push(...tinted([ball_(e, 0.0315, 0.5, dir)], WHITE)); dark.push(...tinted([ball_([e[0] - m * 0.002, e[1], e[2] + 0.0045], 0.0265, 0.55, dir)], ink("#3a1f5c"))); dark.push(...tinted([ball_([e[0] - m * 0.001, e[1] - 0.007, e[2] + 0.0125], 0.0135, 0.5, dir)], ink("#8b5cf0"))); bright.push(...tinted([ball_([e[0] - 0.007, e[1] + 0.0095, e[2] + 0.0155], 0.0078, 0.6, dir), ball_([e[0] + 0.0085, e[1] - 0.006, e[2] + 0.0165], 0.0038, 0.6, dir)], WHITE)); bright.push(...tinted([moved(cushion((t) => [0.0135 * Math.cos(t * TAU), 0.0075 * Math.sin(t * TAU)], 0.0025, { around: 18, rings: 3, back: 0 }), standing(V(m * 0.06, 0.222, Z + 0.0555), [m * 0.1, -0.1, 1]))], ink("#ff8fc9"))); for (const k of [0, 1, 2]) dark.push(...tinted([tube([[m * (0.05 - 0.001 * k), 0.166 - 0.015 * k, Z + 0.032], [m * (0.0565 - 0.001 * k), 0.16 - 0.015 * k, Z + 0.018], [m * (0.0585 - 0.001 * k), 0.158 - 0.015 * k, Z + 0.004]], { a: 0.0018, seg: 8, round: 6 })], ink("#5a9fd8"))); }
  { const smile = (t) => { const w = t * TAU, x = Math.cos(w), y = Math.sin(w); return [0.026 * x, y > 0 ? 0.004 * y + 0.003 * x * x : 0.0225 * y * (1 - 0.2 * x * x)]; }, spot = standing(V(0, 0.228, Z + 0.0572), [0, -0.04, 1]); dark.push(...tinted([moved(cushion(smile, 0.0035, { around: 34, rings: 4, back: 0.2 }), spot)], ink("#a8246f"))); bright.push(...tinted([moved(cushion((t) => [0.012 * Math.cos(t * TAU), -0.0125 + 0.0065 * Math.sin(t * TAU)], 0.0052, { around: 18, rings: 3, back: 0 }), spot)], ink("#ff8fb8"))); for (const m of [1, -1]) bright.push(...tinted([moved(lathe([[0.0042, 0], [0.003, 0.004], [0.0002, 0.009]], 10), standing(V(m * 0.0145, 0.2288, Z + 0.0605), [0, -1, 0.12]))], WHITE)); }
  // A neon collar with silver spikes, like its friend's.
  { const N = 40, loop = Array.from({ length: N }, (_, i) => { const w = (i / N) * TAU; return [0.0555 * Math.cos(w), 0.128 + 0.006 * Math.sin(w), Z + 0.0525 * Math.sin(w)]; }); neon.push(band(loop, 0.0115, { thick: 0.0045, closed: true, mid: [0, 0.128, Z], seg: 60, round: 10, flat: 3 })); for (let i = 0; i < 9; i++) { const w = ((i + 0.5) / 9) * TAU, n = V(Math.cos(w), 0, Math.sin(w)); metal.push(spike({ p: V(0.0595 * n.x, 0.128 + 0.006 * n.z, Z + 0.0565 * n.z), n }, 0.0062, 0.0185, { sides: 10 })); } }
  for (const l of [body_, dark, bright, neon, metal]) l.forEach((x, i) => { const { tint } = x; l[i] = moved(x, IN_PAW); if (tint) l[i].tint = (p, u, v) => tint(p.clone().applyMatrix4(OUT), u, v); }); // in front of the paw and a little below, clear of wide sleeves
  const web = await webbing({ size: 256, bumpy: 192, wide: 0.045 });
  return { Hammerhead_Skin: { rough: 0.34, coat: 0.5, sheen: 0.3, sheenColor: "#ffe6fb", art: smoothArt, shapes: light(body_, 0.8, 0.0008) }, Hammerhead_Dark: { rough: 0.12, coat: 0.8, art: smoothArt, shapes: dark }, Hammerhead_Bright: { rough: 0.25, coat: 0.4, art: smoothArt, shapes: bright }, Hammerhead_Neon: { ...NEON, art: web, shapes: clad(web, neon, { turn: true }) }, Hammerhead_Silver: { ...METAL, shapes: silver(metal) } };
} };

await makeItems(ITEMS);
