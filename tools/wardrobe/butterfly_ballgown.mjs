// The Butterfly Princess Ballgown: one gown for all six friends. Run in the repo root:
//
//   node tools/wardrobe/butterfly_ballgown.mjs [--out <folder>]
//
// A heart-shaped bodice, puffed sleeves, a satin sash with a big bow, and a wide bell skirt: swags held up by butterflies over embroidered silk, with
// gathered frills and rose lace at the hem. The butterfly silk and the embroidered butterflies are close-ups in art/wardrobe_prints/butterfly-ballgown,
// the other fabrics come from the Pastel Ribbon Doll. The skirt swings and makes room for the legs (snow360SkirtRoom.js).
// Afterwards: item_colours.mjs, measure_room.mjs, fit.mjs and publish.mjs.
import "../character/control_rig/quiet.mjs";
import { ARMS, C, DEG, TAU, band, body, clad, clamp, closed, cord, edging, embroidered, even, fabric, gores, lacework, lerp, light, makeItems, nearTorso, onto, outside, panel, ring, torso, trimmed, way } from "./outfit_kit.mjs";
import { THREE, V, cushion, ink, moved, rounded, second, sheet, smooth, standing, tube } from "./soft_shapes.mjs";

const OUT = "butterfly-ballgown/", DOLL = "ribbon-doll/", deg = (d) => d / DEG, around = (t) => Math.atan2(Math.sin(t), Math.cos(t)), side = (t) => Math.abs(around(t)) * DEG;
const LILAC = ink("#bd9dff"), PINK = ink("#ff8fc4"), WHITE = [1, 1, 1];
const SILKY = { rough: 0.55, sheen: 0.5, sheenColor: "#fff0fb" }, SATIN = { rough: 0.48, sheen: 0.7, sheenColor: "#ffe9f6" }, SEWN = { rough: 0.62, sheen: 0.4, sheenColor: "#ffffff" }, PEARL = { rough: 0.28, sheen: 0.6, sheenColor: "#ffe6f7", coat: 0.4 };
const LACE = { rough: 0.6, sheen: 0.25, sheenColor: "#ffffff", shine: 2, relief: 2, glitter: { across: 9, down: 18, share: 0.26, bright: 1.1, threads: 1 } };

// ---- fabrics
/** Lilac silk with butterflies, roses and pearls embroidered on it, in its own colours. */
const butterflySilk = () => fabric(`${OUT}butterfly-silk.webp`, { wide: 0.56, size: 1152, own: 1, deep: 1, high: 0.009, quality: 76, bumpy: 832, bumpQuality: 60, full: { high: 0.8, puffy: 0.6, size: 512, dark: 0.45, quality: 55 } });
const organza = (colour) => fabric(`${DOLL}organza.webp`, { wide: 0.17, size: 512, colour, own: 0, deep: 1.6, high: 0.0035, quality: 74, bumpy: 512, full: { high: 0.7 } });
const silk = (colour) => fabric(`${DOLL}silk-ribbon.webp`, { wide: 0.07, size: 384, colour, own: 0, deep: 2, high: 0.0028, quality: 78, bumpy: 384, full: { high: 0.5, size: 256, gloss: 0.9 } });
const lace = () => lacework(`${DOLL}thick-lace.webp`, { size: [256, 512], colour: [0.98, 0.96, 0.975], deep: 0.75, quality: 86, full: { across: 256, high: 1, plump: 1.2, dark: 1.2, gloss: 1 }, shadow: { right: 7, down: 11, soft: 7, dark: 0.34, colour: [0.52, 0.36, 0.62] } });
const wings = () => embroidered([`${OUT}butterflies.webp`], { wide: 1024, puffy: 0.8, bright: 1, rich: 1.25, quality: 82 });

// ---- shapes
/** Soft shadow in the folds: f(u, v) gives 0 (deep in a fold) to 1 (on top of it). The shadow keeps the colour fresh, it does not turn grey. */
const shaded = (s, f, { colour = WHITE, deep = 0.5 } = {}) => { const most = Math.max(...colour), dark = colour.map((x) => x * lerp(1, x / most, 0.75) * (1 - deep)); return Object.assign(s, { tint: (_, u, v) => { const k = clamp(f(u, v)); return colour.map((x, i) => lerp(dark[i], x, k)); } }); };
/** Soft irregular folds, -1..1: about n of them round the body. */
const wave = (t, n, k = 0) => { const x = n * t + 1.1 * Math.sin(2 * t + k) + 0.7 * Math.sin(5 * t + 2.3 * k) + k; return Math.sign(Math.sin(x)) * Math.abs(Math.sin(x)) ** 0.8; };
/** A smooth line through [angle, value] places, the same on both sides. */
const mirrored = (at) => ring((t) => { const d = side(t); let i = 1; while (at[i][0] < d) i++; return lerp(at[i - 1][1], at[i][1], smooth(at[i - 1][0], at[i][0], d)); }, { n: 180, soft: 3 });
/** A swallowtail ribbon end along points. */
const tail = (points, wide, { mid = [C, 0.8, 0], seg = 22, thick = 0.004 } = {}) => {
  const s = tube(points, { a: (t) => thick * (1 - 0.97 * smooth(0.72, 1, t)), b: (t) => wide * (0.6 + 0.4 * smooth(0, 0.5, t)), mid, seg, round: 12, flat: 3.4, caps: false }), P = s.g.attributes.position, end = V(0, 0, 0), dir = V(0, 0, 0), at = (p) => (p.isVector3 ? p : V(...p)); dir.subVectors(at(points.at(-1)), at(points.at(-2))).normalize();
  for (let j = 0; j <= 12; j++) { const i = seg * 13 + j; end.fromBufferAttribute(P, i); end.addScaledVector(dir, wide * lerp(-0.75, 0.35, clamp((1 - Math.abs(Math.cos((j / 12) * TAU))) * 1.15))); P.setXYZ(i, end.x, end.y, end.z); } return s;
};
/** A ribbon bow lying in its own plane: two soft loops and a knot. */
function bow(wide, tall, { high = 0.02, knot = 0.2, sag = 0.05, pleats = 0.28 } = {}) {
  const loop = (m) => cushion(rounded([[m * 0.02 * wide, tall * 0.16], [m * wide * 0.5, tall * 0.42], [m * wide * 0.97, tall * (0.54 - sag)], [m * wide, -tall * (0.36 + sag)], [m * wide * 0.5, -tall * 0.34], [m * 0.02 * wide, -tall * 0.16]], 0.2), high, { around: 52, rings: 10, back: 0.5, crease: (x, y) => { const out = Math.abs(x) / wide, a = y / (tall * (0.17 + 0.36 * out)), fold = 0.5 - 0.5 * Math.cos(Math.PI * (4.4 * a + 0.5 * Math.sin(2 * a + m))); return -high * (0.2 * Math.exp(-((y / (tall * 0.08)) ** 2)) * smooth(0.8, 0.1, out) + pleats * fold * smooth(0.98, 0.3, out) * smooth(1.05, 0.8, Math.abs(a))); } });
  return [loop(1), loop(-1), moved(cushion(rounded([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => [x * tall * knot * 0.85, y * tall * knot * 1.2]), 0.25), high * 0.95, { around: 28, rings: 5, back: 0.5 }), new THREE.Matrix4().makeTranslation(0, 0, high * 0.35))];
}
/** Pearls on a string along points. */
const pearls = (points, r, { closed = false } = {}) => { let long = 0; for (let i = 1; i < points.length; i++) long += points[i].distanceTo(points[i - 1]); if (closed) long += points[0].distanceTo(points.at(-1)); const n = Math.max(2, Math.round(long / (1.95 * r))), size = (t) => r * [0.22, 0.98, 0.98][Math.round(t * 3 * n) % 3]; return tube(points, { a: size, b: size, closed, seg: 3 * n, round: 5, flat: 2 }); };
/** An embroidered butterfly (0 to 5 on the sheet) that has just settled on p, looking along n; its wings are a little open. */
function butterfly(art, kind, p, n, size, { turn = 0, open = 0.5, lift = 0.006 } = {}) {
  const { from, to } = art.rows[0], wide = size * 1.06, tall = wide * 1, s = sheet((u, v) => { const x = (u - 0.5) * wide, y = (0.5 - v) * tall, a = Math.abs(x); return V(x * Math.cos(open * 0.55), y, lift + a * Math.sin(open) * (0.85 + 0.6 * (a / wide))); }, 10, 4);
  for (let i = 0; i < s.uv.length / 2; i++) { const u = s.pat[2 * i], v = s.pat[2 * i + 1]; s.uv[2 * i] = ((kind % 3) + u) / 3; s.uv[2 * i + 1] = lerp(from, to, (Math.floor(kind / 3) + v) / 2); }
  return outside(moved(s, standing(p, n, { turn })), () => p.clone().addScaledVector(n, -1));
}

/** How the skirt swings (snow360HairSway.js): long and heavy, so it moves softly and settles soon. */
const SKIRT = { legs: 0.022, stiffness: 105, tipSoftness: 0.62, damping: 10, boost: 0.4, gravity: 3, maxAngle: 0.72, inward: 0.5, breeze: 0.45, travelDrag: 0.03 };

const ITEMS = {
  "butterfly-ballgown": { slot: "suit", node: "ButterflyBallgown", async make() {
    const white = await lace(), print = await butterflySilk(), wing = await wings(), NECK = 0.955;
    const main = [], puffs = [], frills = [], satin = [], string = [], flying = [], under = [], over = [], ruffles = [], hem = [], tails = [], swarm = [], beads = [];
    const put = (to, p, n, shapes, o = {}) => { const k = standing(p, n, o); to.push(...shapes.map((s) => moved(s, k))); return k; };

    // ---- the bodice: a heart-shaped neckline, cut out under the arms
    const TOP = 0.662, bulge = (y) => 0.02 + 0.022 * Math.sin(Math.PI * clamp((y - 0.66) / 0.27)) ** 0.8, on = (y, t, off = 0) => torso(y, t, bulge(y) + off).p;
    const rim = mirrored([[0, 0.836], [9, 0.858], [24, 0.889], [40, 0.884], [54, 0.852], [66, 0.775], [78, 0.737], [98, 0.79], [110, 0.862], [124, 0.872], [150, 0.866], [180, 0.86]]);
    main.push(panel((u, v) => { const t = lerp(-Math.PI, Math.PI, u); return on(lerp(rim(t), 0.6, v), t); }, 140, 14));
    satin.push(cord(Array.from({ length: 150 }, (_, i) => { const t = (i / 150) * TAU; return on(rim(t), t, 0.001); }), 0.0062, { closed: true, seg: 220 }));
    // Two curved seams with pearls, and the lace that lies along the neckline.
    for (const m of [1, -1]) string.push(pearls([[24, 0.872], [21, 0.82], [17, 0.77], [13, 0.72], [10, 0.675]].map(([d, y]) => on(y, deg(m * d), 0.006)), 0.0085));
    for (const [from, to, k] of [[-58, 58, 0], [116, 244, 1]]) {
      const at = (u) => deg(lerp(from, to, u)), ends = (u) => smooth(0, 0.07, Math.min(u, 1 - u));
      frills.push(edging(white, (u, v) => { const t = at(u), w = Math.sin(t * 34 + k); return on(rim(t) + 0.012 - 0.062 * v * lerp(0.6, 1, ends(u)), t, 0.004 + ends(u) * (0.012 * Math.sin(Math.PI * v * 0.8) + 0.006 * v + 0.0045 * v * w)); }, 0.062, 170, 4));
      string.push(pearls(Array.from({ length: 44 }, (_, i) => { const t = at(i / 43); return on(rim(t) + 0.004, t, 0.009); }), 0.0088));
    }
    { const q = torso(0.835, 0, bulge(0.835) + 0.02); flying.push(butterfly(wing, 1, q.p, q.n, 0.118, { open: 0.42, lift: 0.004 })); }

    // ---- straps over the shoulders with a wide flutter that lies over the puffed sleeves
    for (const m of [1, -1]) {
      const path = [[43, 0.868], [47, 0.9], [54, 0.932], [66, 0.95], [81, 0.958], [97, 0.952], [113, 0.93], [125, 0.892], [129, 0.862]].map(([d, y]) => torso(y, deg(m * d), 0.022 + 0.016 * smooth(0.94, 0.84, y)).p), line = new THREE.CatmullRomCurve3(path, false, "centripetal");
      const mid = line.getPointAt(0.5), sign = Math.sign(line.getTangentAt(0.5).cross(nearTorso(mid, 0).n).z * m) || 1, at = (t) => { const p = line.getPointAt(t), T = line.getTangentAt(t), n = nearTorso(p, 0).n; return { p, T, n, S: T.clone().cross(n).normalize().multiplyScalar(sign) }; };
      satin.push(band(path, 0.021, { thick: 0.0065, seg: 46 }));
      const size = (t) => 0.03 + 0.105 * Math.sin(Math.PI * clamp(t)) ** 0.55, flutter = (t, v, o = 0) => { const { p, n, S, T } = at(t), l = size(t), k = t * 64, b = smooth(0, 0.6, v); return p.clone().addScaledVector(S, l * v * (1 - 0.1 * v)).addScaledVector(n, 0.004 + l * (0.95 * v - 0.3 * v * v) + 0.011 * b * Math.sin(k) + o).addScaledVector(T, 0.008 * b * Math.cos(k)); };
      puffs.push(shaded(panel((t, v) => flutter(t, v), 130, 8, { facing: () => V(C, 0.85, 0.2 * m) }), (t, v) => lerp(1, smooth(-1, 0.6, Math.sin(t * 64)), smooth(0.05, 0.5, v)), { deep: 0.28 }));
      frills.push(edging(white, (t, v) => flutter(t, 0.8 + 0.42 * v, 0.004 + 0.004 * v), 0.055, 150, 3, { facing: () => V(C, 0.85, 0.2 * m) }));
      string.push(pearls(Array.from({ length: 30 }, (_, i) => { const { p, n } = at(i / 29); return p.clone().addScaledVector(n, 0.0085); }), 0.0075));
    }
    const PLEATS = 15;
    for (const m of [1, -1]) {
      const { a, d } = ARMS[m], f = V(1, 0, 0).addScaledVector(d, -d.x).normalize(), o = f.clone().cross(d).normalize(); if (o.z * m < 0) o.negate();
      const out = (t) => f.clone().multiplyScalar(Math.cos(t)).addScaledVector(o, Math.sin(t)), table = Array.from({ length: 16 }, (_, i) => { const { c, line } = ARMS[m].ring(-0.05 + i * 0.025, 0, 48), at = line.map((p) => { const q = p.clone().sub(c); return [Math.atan2(q.dot(o), q.dot(f)), q.length()]; }).sort((x, y) => x[0] - y[0]); return ring((q) => { const w = around(q); let i = at.findIndex(([x]) => x >= w); if (i < 0) i = 0; const [x1, r1] = at[i], [x0, r0] = at[(i + 47) % 48], k = clamp((w - x0) / ((x1 - x0) || 1)); return Math.min(0.185, lerp(r0, r1, k)); }, { n: 48, soft: 3 }); });
      const arm = (t, q) => { const x = clamp((t + 0.05) / 0.025, 0, 14.999), i = Math.floor(x); return lerp(table[i](q), table[i + 1](q), x - i); }, at = (t, q, r) => a.clone().addScaledVector(d, t).addScaledVector(out(q), arm(t, q) + r), free = (q) => 1 - 0.7 * smooth(0.1, -0.75, out(q).z * m), mid = (p) => a.clone().addScaledVector(d, p.clone().sub(a).dot(d));
      const FROM = -0.11, TO = 0.15, puff = (t, q, r = 0) => { const k = clamp((t - FROM) / (TO - FROM)), b = Math.sin(Math.PI * clamp(lerp(0.12, 0.97, k))) ** 0.6, w = wave(q, PLEATS, 0.7 * m), ends = 1 - 0.75 * Math.sin(Math.PI * k) ** 0.7; return at(t, q, lerp(-0.03, 0.02, smooth(0, 0.16, k)) + 0.014 * smooth(0.45, 0.9, k) + smooth(0.02, 0.24, k) * free(q) * (0.108 * b + (0.005 + 0.01 * ends) * w) + r); }; // it grows out of the shoulder, so that no open edge shows when the arm moves
      puffs.push(shaded(gores((u, v) => puff(lerp(FROM, TO, v), u * TAU), PLEATS * 10, 18, PLEATS, { facing: mid }), (u, v) => lerp(smooth(-1, 0.5, wave(u * TAU, PLEATS, 0.7 * m)), 1, Math.sin(Math.PI * clamp(lerp(0.1, 0.95, v))) ** 0.7), { deep: 0.3 }));
      puffs.push(gores((u, v) => at(lerp(0.085, TO + 0.026, v), u * TAU, 0.017), 72, 5, 6, { facing: mid })); // a thin lining, so that no fur shows there when an arm goes up
      const flounce = (from, long, wide, wavy, n, k) => (u, v) => { const q = u * TAU, g = 0.45 + 0.55 * free(q); return at(lerp(from, from + long, v), q, 0.033 + g * (wide * v ** 0.8 + wavy * v ** 0.7 * wave(q, n, k))); };
      frills.push(edging(white, flounce(TO - 0.004, 0.066, 0.05, 0.009, 14, 1.9), 0.076, 196, 4, { round: true, facing: mid }));
      satin.push(band(Array.from({ length: 48 }, (_, i) => at(TO - 0.002, (i / 48) * TAU, 0.037)), 0.0115, { thick: 0.007, closed: true, mid: a.clone().addScaledVector(d, TO).toArray(), seg: 90 }));
      { const q = 0.75, p = at(TO - 0.012, q, 0.05); flying.push(butterfly(wing, m > 0 ? 2 : 3, p, out(q), 0.088, { open: 0.4, turn: 0.15 * m })); }
    }

    // ---- the bell of the skirt
    const HEM = 0.205, hull = ring((t) => Math.max(...[0.545, 0.57, 0.6, 0.63, 0.66].map((y) => { const p = torso(y, t).p; return Math.hypot(p.x - C, p.z); })), { n: 120, soft: 6 }), sides = (d, a, b, c) => lerp(lerp(a, b, smooth(18, 80, d)), c, smooth(105, 160, d));
    const flare = (t) => sides(side(t), 0.262, 0.292, 0.285), behind = (t) => 0.045 * smooth(118, 162, side(t)), FOLDS = 14;
    const far = (t, y) => { const v = clamp((TOP - y) / (TOP - HEM)), more = Math.max(0, HEM - y) * 0.22; return hull(t) + 0.024 + 0.014 * smooth(0.56, 0.6, y) + flare(t) * (1 - (1 - v) ** 1.62) + behind(t) * smooth(0.05, 0.4, v) + 0.034 * Math.exp(-(((180 - side(t)) / 24) ** 2) - (((y - 0.5) / 0.075) ** 2)) + more; }; // room for the short tails of the cat and the bear
    const deepFold = (t, y) => (0.005 + 0.046 * clamp((TOP - 0.03 - y) / (TOP - HEM)) ** 0.85) * wave(t, FOLDS, 0.4), crest = (t) => smooth(-1.1, 0.75, wave(t, FOLDS, 0.4)), skirt = (t, y, o = 0) => V(C, y, 0).addScaledVector(way(t), far(t, y) + deepFold(t, y) + o), outward = (t, y) => { const p = skirt(t, y), a = skirt(t + 0.02, y).sub(p), b = skirt(t, y - 0.01).sub(p), n = a.cross(b).normalize(); return n.dot(way(t)) < 0 ? n.negate() : n; };
    under.push(shaded(gores((u, v) => skirt(u * TAU, lerp(0.6, HEM + 0.012, v), 0), 288, 16, 12), (u, v) => crest(u * TAU) * lerp(0.4, 1, smooth(0, 0.5, v)), { deep: 0.4 }));

    // Six swags: every fold runs from one butterfly to the next, and the cloth hangs deepest between them.
    const SWAGS = 6, HIGH = 0.505, LOW = 0.352, share = (t) => ((((t / TAU) * SWAGS + 0.5) % 1) + 1) % 1, hang = (t) => Math.sin(Math.PI * share(t)), edge = (t) => lerp(HIGH, LOW, hang(t) ** 0.72);
    const swag = (t, v, o = 0) => { const y = lerp(0.622, edge(t), v), s = hang(t), fold = Math.sin(TAU * (3.6 * v ** 0.9 + 0.1)), puffy = Math.sin(Math.PI * clamp(v * 0.94)) ** 0.8; return V(C, y, 0).addScaledVector(way(t), far(t, y) + deepFold(t, y) * lerp(1, 0.35, s * smooth(0.1, 0.5, v)) + 0.018 + s ** 0.6 * (0.03 * puffy + 0.0125 * fold * smooth(0.04, 0.25, v)) + 0.004 * (1 - s) * Math.sin(70 * t) * v + o); };
    over.push(shaded(gores((u, v) => swag(u * TAU, v), 360, 26, 12), (u, v) => { const s = hang(u * TAU); return lerp(crest(u * TAU), smooth(-1, 0.6, Math.sin(TAU * (3.6 * v ** 0.9 + 0.1))), s * smooth(0.05, 0.3, v)) * lerp(0.6, 1, s ** 0.5); }, { deep: 0.42 }));
    hem.push(edging(white, (u, v) => { const t = u * TAU, w = Math.sin(64 * t), b = smooth(0, 1, v), s = hang(t), p = swag(t, 1, 0.004 + 0.01 * b + 0.006 * b * w); return p.add(V(0, 0.012 - 0.06 * v * lerp(0.62, 1, s ** 0.5), 0)); }, 0.06, 384, 3, { round: true }));
    beads.push(pearls(Array.from({ length: 216 }, (_, i) => swag((i / 216) * TAU, 1, 0.007).add(V(0, 0.011, 0))), 0.0105, { closed: true }));
    for (let i = 0; i < SWAGS; i++) { const t = ((i + 0.5) / SWAGS) * TAU, y = HIGH + 0.012, n = outward(t, y).lerp(way(t), 0.4).normalize(), p = V(C, y, 0).addScaledVector(way(t), far(t, y) + deepFold(t, y) + 0.034); put(swarm, p, n, []); swarm.push(butterfly(wing, [0, 1, 2, 3, 5, 4][i], p, n, 0.15, { open: 0.5, turn: i % 2 ? 0.12 : -0.12 })); }

    // Below: a gathered pink frill and the deep rose lace.
    const gathered = (from, long, n, k, out, wavy) => (u, v) => { const t = u * TAU, a = n * t + k, w = 0.5 + 0.5 * Math.sin(a), b = smooth(0, 0.9, v), y = from - long * v + 0.006 * b * w; return skirt(t + (0.4 * b * Math.cos(a)) / n, y, 0).add(V(0, 0.006 * Math.sin(3 * t + 0.8), 0)).addScaledVector(way(t), lerp(out[0], out[1], b) + wavy * b * w); }, light_ = (n, k) => (u, v) => lerp(1, smooth(-0.9, 0.6, Math.sin(n * u * TAU + k)), smooth(0, 0.5, v)) * lerp(0.5, 1, crest(u * TAU));
    ruffles.push(shaded(gores(gathered(0.276, 0.076, 52, 1.7, [0.006, 0.03], 0.018), 312, 5, 13), light_(52, 1.7), { deep: 0.34 }));
    { const n = 40, f = gathered(0.226, 0.094, n, 0.9, [-0.004, 0.01], 0.026), s = edging(white, f, 0.094, n * 9, 5, { round: true }); s.tint = (_, u, v) => { const c = lerp(0.88, 1, crest(u * TAU)) * lerp(1, lerp(0.8, 1, smooth(0, 0.8, 0.5 + 0.5 * Math.sin(n * u * TAU + 0.9))), smooth(0.1, 0.6, v)); return [lerp(1, c, 0.8), lerp(1, c, 1), lerp(1, c, 0.6)]; }; hem.push(s); }

    // ---- the sash with its bow, and two long ends that swing with the skirt
    const belt = (t, y, o = 0) => { const p = torso(y, t).p, r = Math.max(Math.hypot(p.x - C, p.z) + 0.03, hull(t) + 0.045 + 0.03 * smooth(0.615, 0.585, y)); return V(C, y, 0).addScaledVector(way(t), r + o); };
    satin.push(gores((u, v) => { const t = u * TAU, fold = Math.abs(Math.sin(Math.PI * clamp(v * 0.999) * 4)) ** 0.7; return belt(t, lerp(TOP + 0.014, 0.578, v), 0.01 * fold + 0.0025 * wave(t, 21, 1) * (0.4 + 0.6 * fold)); }, 256, 16, 8));
    string.push(pearls(Array.from({ length: 90 }, (_, i) => belt((i / 90) * TAU, TOP + 0.015, 0.004)), 0.0088, { closed: true }));
    { const t = Math.PI, p = belt(t, 0.63, 0.045), n = V(-1, 0.2, 0).normalize(); put(tails, p, n, bow(0.27, 0.235, { high: 0.062, knot: 0.17, sag: 0.02 }));
      for (const m of [1, -1]) tails.push(tail([[180, 0.622, 0.05], [180 + 8 * m, 0.55, 0.086], [180 + 13 * m, 0.46, 0.092], [180 + 16 * m, 0.38, 0.09], [180 + 18 * m, 0.31, 0.075], [180 + 19 * m, 0.25, 0.07]].map(([d, y, o]) => skirt(deg(d), y, o)), 0.045, { mid: [C, 0.45, 0], seg: 30, thick: 0.0045 }));
      swarm.push(butterfly(wing, 5, p.clone().addScaledVector(n, 0.075), n, 0.15, { open: 0.45 })); }

    // ---- under the skirt: short puffed bloomers with a ribbon and lace around each leg, for crawling, swimming and headstands
    const drawers = [], garters = [], cuffs = [];
    { const CUT = 0.3, UP = 0.6, low = (p) => lerp(0.25, CUT, smooth(0.045, 0.12, Math.abs(p.z))), thick = (p) => 0.026 + 0.02 * Math.sin(Math.PI * clamp((UP - p.y) / (UP - CUT))) ** 0.8 + 0.0035 * Math.sin(17 * Math.atan2(p.z - Math.sign(p.z) * 0.245, p.x - 0.23)) * smooth(0.5, 0.36, p.y) * smooth(0.05, 0.12, Math.abs(p.z));
      const cloth = second(body, (p, q) => q.arm < 0.3 && p.y > low(p) - 0.03 && p.y < UP + 0.035 && q.tail < 0.06, thick, { soft: 2, triangles: 7000 }), leg = onto(second(body, (p, q) => q.arm < 0.5 && q.tail < 0.06 && p.y > 0.18 && p.y < 0.72, thick, { soft: 2 })), whole = closed(leg, CUT, 0.605);
      drawers.push(trimmed(cloth, low, UP), whole.patch(CUT + 0.004, 0.596));
      for (const m of [1, -1]) {
        const c = V(0.23, 0, 0.245 * m), at = (y, turn) => { const d = V(Math.cos(turn), 0, Math.sin(turn) * m), h = leg(V(c.x, y, c.z), d); if (h && h.p.z * m > 0) return h.p.clone(); if (d.x > 0) return null; const w = Math.atan2(c.z + 0.3 * d.z, c.x + 0.42 * d.x - C); return whole(y, w, 0).p; };
        const line = new THREE.CatmullRomCurve3(even(Array.from({ length: 64 }, (_, i) => at(CUT + 0.004, lerp(-0.88, Math.PI + 0.97, i / 63))).filter(Boolean), 3)), out = (u) => { const p = line.getPointAt(clamp(u)); return p.sub(V(c.x, p.y, c.z)).normalize(); };
        garters.push(band(Array.from({ length: 40 }, (_, i) => { const u = i / 39; return line.getPointAt(u).addScaledVector(out(u), 0.003); }), 0.011, { thick: 0.0065, mid: [c.x, CUT, c.z], seg: 70 }));
        cuffs.push(edging(white, (u, v) => { const p = line.getPointAt(clamp(u)), d = out(u), middle = smooth(0.03, 0.14, Math.abs(p.z)); return p.addScaledVector(d, 0.004 + (0.024 * v ** 0.8 + 0.007 * smooth(0, 0.8, v) * Math.sin(u * TAU * 15)) * middle).add(V(0, 0.004 - 0.062 * v * lerp(0.55, 1, middle), 0)); }, 0.062, 170, 4, { facing: () => c.clone().setY(CUT) }));
      } }

    this.swing = { name: "Swing", parts: /_Skirt/, bone: "Bone_001", skirt: { top: 0.545, count: 8, settings: SKIRT } };
    const flat = (upTo) => (p) => { if (p.x > upTo || Math.abs(p.z) > 0.6 || p.y < 0.66) return V(0, 0, 0); const h = nearTorso(p, 0), away = p.clone().sub(h.p).dot(h.n); return h.n.multiplyScalar(-Math.max(0, away - 0.024) * 0.75 * smooth(upTo, upTo - 0.12, p.x)); };
    this.morphs = { BackpackOn_Fit: flat(0.12), CapeOn_Fit: flat(0.34) };
    const lilac = await organza(LILAC), blush = await organza(PINK), ribbon = await silk(PINK), cotton = await organza(ink("#ffd9ee")), pearl = await fabric("floating-bubblegum/patent.webp", { wide: 0.2, size: 128, colour: ink("#fff3f6"), own: 0, deep: 0.4, high: 0.0003 });
    return {
      Ballgown_Silk: { ...SEWN, art: print, shapes: light(clad(print, main), 0.6, 0.006) }, Ballgown_Sleeves: { ...SILKY, art: lilac, shapes: light(clad(lilac, puffs), 0.6, 0.006) }, Ballgown_Lace: { ...LACE, art: white, shapes: frills },
      Ballgown_Satin: { ...SATIN, art: ribbon, shapes: light(clad(ribbon, satin, { turn: true }), 0.5) }, Ballgown_Pearls: { ...PEARL, art: pearl, shapes: clad(pearl, string) }, Ballgown_Butterflies: { ...SEWN, art: wing, shapes: flying },
      Ballgown_Bloomers: { ...SILKY, art: cotton, shapes: clad(cotton, drawers) }, Ballgown_BloomersLace: { ...LACE, art: white, shapes: cuffs }, Ballgown_BloomersBand: { ...SATIN, art: ribbon, shapes: clad(ribbon, garters, { turn: true }) },
      Ballgown_SkirtSilk: { ...SEWN, art: print, shapes: light(clad(print, under), 0.7, 0.006) }, Ballgown_SkirtSwags: { ...SILKY, art: lilac, shapes: light(clad(lilac, over), 0.6, 0.006) }, Ballgown_SkirtFrill: { ...SILKY, art: blush, shapes: light(clad(blush, ruffles), 0.7, 0.006) },
      Ballgown_SkirtLace: { ...LACE, art: white, shapes: hem }, Ballgown_SkirtBow: { ...SATIN, art: ribbon, shapes: light(clad(ribbon, tails, { turn: true }), 0.5) }, Ballgown_SkirtPearls: { ...PEARL, art: pearl, shapes: clad(pearl, beads) }, Ballgown_SkirtButterflies: { ...SEWN, art: wing, shapes: swarm },
    };
  } },
};

await makeItems(ITEMS);
