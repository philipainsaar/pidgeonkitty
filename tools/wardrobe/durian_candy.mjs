// The Durian Candy outfit as loose items, after the user's own model (Durian_Candy_Surf_Rider.blend; only its shapes were an example).
// Run in the repo root:
//
//   node tools/wardrobe/durian_candy.mjs [jackfruit-hoodie chameleon-spike-top ...] [--out <folder>]
//
// The fabrics are real-looking close-ups in art/wardrobe_prints/durian-candy (drawn for this outfit, seamless); fabric() in
// outfit_kit.mjs gives them the outfit's colours and bumps. Afterwards: measure_room.mjs, fit.mjs and publish.mjs.
import "../character/control_rig/quiet.mjs";
import path from "node:path";
import { REPO, openGlb } from "../character/control_rig/glb.mjs";
import { ARMS, C, HEAD, TAU, armOf, becoming, body, clad, clamp, closed, even, fabric, gradient, locks, hairOf, headAt, huskSkin, leafSkin, legwear, lerp, lyingDown, makeItems, neckline, onLegwear, onSpike, onto, outside, paint, partOf, rows, seamInside, spikeSkin, spikes, studLine, studs, trimmed, way, wrapped } from "./outfit_kit.mjs";
import { THREE, V, around, cloudy, cushion, ink, mix, moved, puffs, second, shade, sheet, smooth, standing, tube } from "./soft_shapes.mjs";

// ---- colours: creamy durian yellow, soft green and a little candy pink
// (much stronger than they look in the game, where the light makes them pastel)
const YELLOW = ink("#ffcb4e"), BUTTER = ink("#ffdf8a"), GREEN = ink("#8cc152"), LEAF = ink("#5fb04c"), MINT = ink("#62cf98"), PINK = ink("#ff7fa9"), ROSE = ink("#f4588a"), CREAM = ink("#fff0c8");
const OUT = "durian-candy/";

const LIME = ink("#9ec353"), HAIR = ink("#ffd069"), OLIVE = ink("#6f8f2e"), PRINT = ink("#f6c465"), PEARL = ink("#93d6a6"), THREAD = ink("#fff3cf");
/** The fibres of a durian spike, in plain light and dark: every item gives them its own colours. */
let fibres; const husk = () => (fibres ??= fabric(`${OUT}husk.webp`, { wide: 0.3, size: 768, colour: [1, 1, 1], own: 0, deep: 1.5, high: 0.0028 }));
/** Terry cloth with embroidered durians, jackfruit, palm leaves and blossoms, in its own colours. */
const fruity = (more = {}) => fabric(`${OUT}fruitprint.webp`, { wide: 0.52, size: 1024, colour: PRINT, own: 1, deep: 1.05, high: 0.005, quality: 67, bumpy: 512, bumpQuality: 72, ...more });
/** Curly sherpa in durian yellow. */
const fluffy = () => fabric(`${OUT}fleece.webp`, { wide: 0.3, size: 512, colour: YELLOW, own: 0.15, deep: 1.9, high: 0.014, quality: 76, bumpy: 384 });
/** Heavy cable knit with bobbles between the braids. */
const cable = (colour, more = {}) => fabric(`${OUT}cable.webp`, { wide: 0.2, size: 512, colour, own: 0.55, deep: 1.25, high: 0.008, quality: 78, bumpy: 384, ...more });
/** Piping of thick shiny thread, wound round and round. */
const cord = (colour, more = {}) => fabric(`${OUT}husk.webp`, { wide: 0.2, size: 384, colour, own: 0.3, deep: 1.5, high: 0.003, ...more });
/** Spikes are long and slim, each picture holds four different ones. */
const LONG = { tiles: 2, long: true };

// ---- small parts
/** Soft light over cloth whose points lie double along the seams of its pattern. */
function smoothLight(g) {
  g.computeVertexNormals(); const N = g.attributes.normal, P = g.attributes.position, at = new Map();
  for (let i = 0; i < P.count; i++) { const id = [P.getX(i), P.getY(i), P.getZ(i)].map((x) => Math.round(x * 2e4)).join(); (at.get(id) || at.set(id, []).get(id)).push(i); }
  for (const l of at.values()) { const n = V(0, 0, 0); for (const i of l) n.add(V(N.getX(i), N.getY(i), N.getZ(i))); n.normalize(); for (const i of l) N.setXYZ(i, n.x, n.y, n.z); }
}
/** Woven cord: the threads cross each other. */
const weave = (t, w) => Math.sin(t * 95 + w * TAU * 2) * Math.sin(t * 95 - w * TAU * 2), braidOf = (p, t, w) => 0.0012 * weave(t, w), woven = (colour) => (p, t, w) => shade(colour, 0.93 + 0.09 * weave(t, w));
/** A zip that lies on the chest from one height to the other: cloth tape, teeth and a seam. on(y, z, off) gives a place on the chest. */
function zip(from, to, on, { wide = 0.02, tape = GREEN, teeth = CREAM, off = 0.004 } = {}) {
  const line = even(Array.from({ length: 24 }, (_, i) => on(lerp(from, to, i / 23), 0, off).p), 2), s = tube(line, { a: 0.006, b: wide, mid: [-1, (from + to) / 2, 0], seg: 60, round: 14, flat: 3 });
  const tooth = (p, w) => { const side = Math.sin(w * TAU), row = (p.y / 0.0085) % 1, k = Math.abs(side) < 0.34 ? 1 : 0, odd = side > 0 ? 0 : 0.5; return k * smooth(0.12, 0.3, Math.abs((((row + odd) % 1) + 1) % 1 - 0.5) * -1 + 0.5); };
  return paint(s, (p, t, w) => mix(shade(tape, 0.88 + 0.12 * Math.abs(Math.sin(p.y * 520))), teeth, tooth(p, w)), { relief: (p, t, w) => 0.0035 * tooth(p, w) + 0.0006 * Math.sin(p.y * 520) });
}
const leafOutline = (long, wide) => (t) => { const a = t * TAU, y = Math.cos(a); return [wide * Math.sin(a) * (0.62 - 0.3 * y) * 1.3, long * 0.5 * (y + 0.14 * Math.cos(2 * a))]; };
/** A soft leaf with a middle vein, standing at `place`, its tip up. */
const leaf = (long, wide, place, colour = LEAF) => moved(paint(cushion(leafOutline(long, wide), wide * 0.3, { around: 32, rings: 5, crease: (x, y) => -wide * 0.12 * Math.exp(-((x / (wide * 0.12)) ** 2)) }), (p, x, y) => mix(colour, mix(colour, BUTTER, 0.6), 0.75 * Math.exp(-((x / (wide * 0.07)) ** 2)) + 0.35 * smooth(0.5, 1, Math.abs(x) / wide)), { fine: 0.6 }), place);
/** Knitted band: a flat soft tube in the ribs' direction. */
const band = (line, { a, b, mid, seg = 90, closed = true }) => tube(line, { closed, a, b, mid, seg, round: 14, flat: 2.6 });
/** The bottom edge of tops: level all the way round. The tail comes out through the cloth. */
const LOW = 0.49;
const steps = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => lerp(a, b, i / n));
/** Is a point of the body hidden by the upper arm? */
const underArm = (p, room = 0.19) => { const A = armOf(p), t = clamp(A.down(p), -0.04, 0.3); return p.distanceTo(A.a.clone().addScaledVector(A.d, t)) < room; };
/** Long spikes get shorter close to the upper arm, so that it can hang down. */
const roomForArm = (p, h, room = 0.2) => { const A = armOf(p), t = clamp(A.down(p), -0.04, 0.3), d = p.distanceTo(A.a.clone().addScaledVector(A.d, t)); return d < room ? 0 : h * lerp(0.5, 1, smooth(room, room + 0.13, d)); };
/** ... and around the root of the tail, so that no point sticks into it. */
const roomForTail = (p, h) => (p.x < 0.05 && p.y < 0.66 ? h * lerp(0.42, 1, smooth(0.15, 0.27, Math.abs(p.z))) : h);
/** Tops get wider over shorts and trousers. */
const overPants = (k0) => (p) => { const k = k0 * smooth(0.78, 0.56, p.y) * (1 - smooth(0.46, 0.52, Math.abs(p.z))); return V(p.x - 0.22, 0, p.z).normalize().multiplyScalar(k); };
/** Some skirts are cut very close at the waist: under them a thin top lies flat on the skin. */
const closeAtWaist = (p) => { const d = V(p.x - C, 0, p.z), r = d.length(), skin = body.torso([C, p.y, 0], d)?.d; return skin === undefined || Math.abs(p.z) > 0.47 ? V(0, 0, 0) : d.normalize().multiplyScalar(-0.7 * clamp(r - skin, 0, 0.08) * (1 - smooth(0.655, 0.7, p.y))); };
/** Spikes on the back lie down under a backpack, shield or cape. */
const flatBack = (down, upTo = 0.12) => (p) => (p.x < upTo ? down(p) : null) || V(0, 0, 0);

const ITEMS = {
  "jackfruit-hoodie": { slot: "top", node: "JackfruitHoodie", async make() {
    const fleece = await fruity(), pink = await fabric(`${OUT}fleece.webp`, { wide: 0.3, size: 384, colour: PINK, own: 0, deep: 1.4, high: 0.01 }), knit = await cable(GREEN, { wide: 0.16 }), wound = await cord(LEAF);
    // Smooth sleeves with two big soft puffs, the lower one larger.
    const WRIST = 0.255, bulge = (t, m, w) => Math.exp(-(((t - m) / w) ** 2)), puff = (t) => 0.03 + 0.032 * bulge(t, 0.068, 0.034) + 0.052 * bulge(t, 0.182, 0.036);
    // The neck: a V in front that ends at POINT, the hood behind.
    const POINT = 0.845, line = neckline(0.05, 10, -0.05, 0.22, 0.28, 0.43), corner = line.reduce((a, p) => (p.x > 0.3 && p.z > 0 && Math.abs(p.z - 0.24) < Math.abs(a.z - 0.24) ? p : a)), vee = (z) => POINT + (corner.y - POINT) * Math.min(1, Math.abs(z) / corner.z) ** 0.9;
    const keep = (p, q) => (q.arm > 0.5 ? armOf(p).down(p) < WRIST : p.y > LOW - 0.045 && p.y < (p.x > 0.3 && Math.abs(p.z) < corner.z ? vee(p.z) + 0.004 : lerp(0.95, 0.99, smooth(0, 0.25, p.x))) && q.tail < 0.06);
    const off = (p, q) => lerp(0.046, puff(armOf(p).down(p)), smooth(0.35, 0.75, q.arm));
    const cloth = second(body, keep, off, { soft: 2, triangles: 11000, arms: true }); { const P = cloth.g.attributes.position; for (let i = 0; i < P.count; i++) if (P.getY(i) < LOW && Math.abs(P.getZ(i)) < 0.56) P.setY(i, LOW); } const chest = onto(second(body, (p, q) => q.arm < 0.6 && q.tail < 0.06 && p.y > 0.3 && p.y < 1.02, () => 0.046, { soft: 2 })), on = (y, z, o = 0) => chest(V(0.22, y, z), V(1, 0, 0), o), at = closed(chest, LOW - 0.01, 0.8);
    // Jackfruit skin: four-sided bumps packed edge to edge in straight panels, with smooth strips between them.
    const list = [], place = (turn, y) => at(y, turn, 0.001)?.p || null, ROWS = steps(0.905, LOW + 0.036, 7);
    for (const m of [1, -1]) {
      const high = (h) => (p) => ((p.x > 0.25 && p.y > vee(p.z) - 0.05) || p.y > 0.915 ? 0 : roomForTail(p, roomForArm(p, h)) * (p.x < 0.1 ? lerp(0.4, 1, smooth(0.79, 0.68, p.y)) : 1)) /* flatter under the hood */, panel = (from, to, n, h, ys = ROWS) => list.push(...rows(place, steps(from, to, n).map((t) => t * m), ys, high(h), { lean: V(0, -0.1, 0) }));
      panel(0.095, 0.235, 1, 0.07); panel(0.37, 1.72, 10, 0.076); // in front: one row beside the zip, then the cord on a smooth strip, then the wide panel
      panel(Math.PI - 1.36, Math.PI - 0.44, 7, 0.076, ROWS.slice(1)); panel(Math.PI - 0.36, Math.PI - 0.055, 1, 0.09, ROWS.slice(1)); // behind: wide ones on both sides of the spine
      // small ones round the seam of the sleeve
      const A = ARMS[m], r = [0.004, 0.036].map((t) => A.ring(t, 0.037)), N = r[0].line.length; for (let i = 0; i < N; i += 2) { const c = [r[0].line[i], r[0].line[(i + 2) % N], r[1].line[(i + 2) % N], r[1].line[i]].map((p) => p.clone()), out = c[0].clone().sub(r[0].c).normalize(); if (out.y > -0.25 && Math.abs(c[0].z) > 0.3) list.push({ c, n: out, h: 0.052 }); }
    }
    const spiky = studs(list, LONG);
    // The hood lies on the back like a soft round pouch, with its pink lining showing along the edge.
    const half = (m) => even(Array.from({ length: 13 }, (_, i) => { const k = i / 12, z = corner.z * k * m, y = vee(z), q = on(y, z, 0.012)?.p || corner; return V(lerp(q.x, corner.x, smooth(0.6, 1, k)), y, z); }), 3), behind = line.filter((p) => p.x < 0.3 || Math.abs(p.z) > corner.z + 0.02);
    const edge = [...half(1).slice(0, -1), ...behind, ...half(-1).slice(0, -1).reverse()], hood = (t) => smooth(0.24, 0.44, t) * (1 - smooth(0.56, 0.76, t)), lie = (p, out, up, round = 0) => { const d = V(p.x - 0.22, 0, p.z).normalize(), w = smooth(0.15, -0.1, p.x); return p.clone().addScaledVector(d, out * w).add(V(0, up * w - round * smooth(0.05, -0.24, p.x), 0)); };
    const pouch = tube(edge.map((p) => lie(p, 0.075, -0.065, 0.035)), { a: (t) => 0.021 + 0.06 * hood(t), b: (t) => 0.034 + 0.1 * hood(t), mid: [0.22, 0.9, 0], seg: 130, round: 18, flat: 2.2 }), lining = tube(edge.map((p) => lie(p, -0.022, 0.03).add(V(0, 0.012, 0))), { a: (t) => 0.014 + 0.036 * hood(t), b: (t) => 0.026 + 0.012 * hood(t), mid: [0.22, 0.9, 0], seg: 130, round: 12 });
    // Under a cape the hood lies flat on the back.
    const lies = becoming(pouch, tube(edge.map((p) => lie(p, 0.012, -0.075, 0.03)), { a: (t) => 0.021 - 0.006 * hood(t), b: (t) => 0.034 + 0.08 * hood(t), mid: [0.22, 0.9, 0], seg: 130, round: 18, flat: 2.2 }));
    // A thick wound cord is sewn round the opening.
    const rim = tube(edge.map((p) => lie(p, 0.03, 0.02).add(V(0, 0.026, 0))), { a: 0.0125, b: 0.0125, seg: 150, round: 10 });
    const knits = [band(around(body.torso, [0.22, LOW + 0.01, 0], [0, 1, 0], { off: 0.037, n: 60, max: 0.55 }), { a: 0.015, b: 0.028, mid: [0.22, LOW, 0], seg: 110 })];
    for (const m of [1, -1]) { const { c, line: l } = ARMS[m].ring(WRIST + 0.01, 0.018); knits.push(band(l, { a: 0.014, b: 0.03, mid: c, seg: 60 })); }
    // Zip with a leaf to pull it, and two cords out of the hood.
    const bits = [zip(POINT - 0.008, LOW + 0.04, on)], cords = [];
    { const q = on(POINT - 0.03, 0, 0.014), here = standing(q.p, q.n); bits.push(moved(paint(cushion((t) => [0.013 * Math.cos(t * TAU), 0.018 * Math.sin(t * TAU)], 0.009, { around: 20, rings: 4 }), BUTTER, { fine: 0.4 }), here)); const low = on(POINT - 0.075, 0.006, 0.017); bits.push(leaf(0.07, 0.03, standing(low.p, low.n, { turn: Math.PI - 0.12 }))); }
    for (const m of [1, -1]) { const top = vee(0.142) - 0.012, l = even([[0, 0.142], [0.05, 0.146], [0.105, 0.141], [0.155, 0.146], [0.2, 0.143]].map(([y, z], i) => on(top - y, z * m, i ? 0.011 : 0.0).p), 1); cords.push(tube(l, { a: 0.0085, seg: 26, round: 9 }), puffs([[l.at(-1), 0.015]], { detail: 2 }), tube([l.at(-1), l.at(-1).clone().add(V(0.004, -0.022, 0)), l.at(-1).clone().add(V(0.004, -0.04, m * 0.003))], { a: (t) => 0.009 + 0.004 * t, seg: 8, round: 9 })); }
    const skin = await huskSkin(await husk(), { foot: mix(YELLOW, OLIVE, 0.35), base: mix(YELLOW, ink("#ffb52e"), 0.5), tip: GREEN, end: ROSE, thread: THREAD, across: 0.08, turns: [0.38, 0.74] }), down = lyingDown(spiky);
    this.rooted = { parts: /_Bumps$/, cloth: /_Fleece$/, find: onSpike(spiky) };
    this.morphs = { PantsOn_Fit: overPants(0.045), SkirtOn_Fit: (p) => overPants(0.05)(p).add((p.y < 0.73 && down(p)) || V(0, 0, 0)), BackpackOn_Fit: flatBack(down), CapeOn_Fit: (p) => lies(p) || flatBack(down)(p) };
    const SOFT = { rough: 0.95, sheen: 0.45, sheenColor: "#fff2c4" };
    return { JackfruitHoodie_Fleece: { ...SOFT, art: fleece, shapes: clad(fleece, [cloth, seamInside(pouch, 18), at.patch(LOW, 0.77)]) }, JackfruitHoodie_Bumps: { ...SOFT, art: skin, shapes: [spiky] }, JackfruitHoodie_Lining: { ...SOFT, sheenColor: "#ffe3ee", art: pink, shapes: clad(pink, [lining, ...cords]) }, JackfruitHoodie_Cord: { rough: 0.7, sheen: 0.3, sheenColor: "#e8ffd8", art: wound, shapes: clad(wound, [rim], { turn: true }) }, JackfruitHoodie_Knit: { rough: 0.95, sheen: 0.3, sheenColor: "#f0ffd0", art: knit, shapes: clad(knit, knits, { even: true }) }, JackfruitHoodie_Bits: { size: 512, rough: 0.55, shapes: bits } };
  } },

  "chameleon-spike-top": { slot: "top", node: "ChameleonSpikeTop", async make() {
    const scales = await fabric(`${OUT}scales2.webp`, { wide: 0.36, size: 1024, colour: PEARL, own: 1, deep: 1.15, high: 0.006, quality: 67, bumpy: 512, bumpQuality: 72 }), suede = await cord(LEAF), knit = await cable(MINT, { wide: 0.18 });
    // No sleeves, a high collar, and a hem that swings out a little.
    const cut = 0.03, swing = (y) => 0.066 * smooth(0.62, 0.485, y), thick = (p) => 0.024 + swing(p.y);
    const cloth = second(body, (p, q) => (q.arm > 0.5 ? armOf(p).down(p) < cut : p.y > LOW - 0.045 && p.y < 0.99 && q.tail < 0.06), thick, { soft: 3, triangles: 8000 }), chest = onto(second(body, (p, q) => q.arm < 0.6 && q.tail < 0.06 && p.y > 0.3 && p.y < 1.02, thick, { soft: 3 })), on = (y, z, o = 0) => chest(V(0.22, y, z), V(1, 0, 0), o), at = closed(chest, LOW - 0.01, 0.8);
    const trims = [], knits = [], list = [], bits = [];
    // Curved seams with rows of pointed scales, the same on both sides: [angle from the front, height]...
    const seam = (path, { wide = 0.048, tall = 0.038, h = 0.082, lean, side, bend = 0.95 } = {}) => {
      const flat = new THREE.CatmullRomCurve3(path.map(([a, y]) => V(a, y, 0)), false, "centripetal");
      for (const m of [1, -1]) {
        const l = flat.getPoints(30).map((q) => at(q.y, q.x * m, 0.002)).filter((q) => q && !underArm(q.p, 0.155)), towards = side && V(side[0], side[1], side[2] * m); if (l.length < 4) continue;
        list.push(...studLine(l, { wide, tall, h, lean, out: 0.002, towards, bend }));
        const pipe = l.map((q, i) => { const S = l[Math.min(i + 1, l.length - 1)].p.clone().sub(l[Math.max(i - 1, 0)].p).cross(q.n).normalize(); return q.p.clone().addScaledVector(S, towards ? (S.dot(towards) < 0 ? 1 : -1) * tall * 0.55 : 0); }); trims.push(tube(even(pipe, 1), { a: 0.0085, b: towards ? 0.0095 : tall * 0.6, mid: [C, 0.7, 0], seg: 44, round: 8 }));
      }
    };
    seam([[1.12, 0.885], [0.8, 0.872], [0.46, 0.835], [0.17, 0.775]], { side: [0, -1, 0] }); // across the chest, down to the zip
    seam([[1.2, 0.795], [0.92, 0.728], [0.76, 0.655], [0.76, 0.58], [0.86, LOW + 0.012]], { side: [0, 0.2, 1], h: 0.096, wide: 0.052 }); // from the armhole round to the hem
    seam([[0.1, 0.66], [0.24, 0.664], [0.37, 0.638], [0.42, 0.57], [0.44, LOW + 0.012]], { side: [0, 0.8, 0.6], h: 0.074, wide: 0.044 }); // an arch over the belly
    seam([[1.62, 0.69], [1.62, 0.6], [1.62, LOW + 0.015]], { h: 0.11, wide: 0.056, tall: 0.05 });
    seam([[Math.PI - 0.66, 0.925], [Math.PI - 0.54, 0.82], [Math.PI - 0.48, 0.68], [Math.PI - 0.54, 0.58], [Math.PI - 0.64, LOW + 0.015]], { h: (t) => 0.125 + 0.075 * Math.sin(Math.PI * clamp(t * 1.15)), wide: 0.062, tall: 0.05, side: [0, 0, 1], bend: 0.35, lean: V(0, 0.25, 0) }); // the crest: two long rows down the back
    const spiky = studs(list, LONG);
    knits.push(band(neckline(0.036, 10).map((p) => p.clone().add(V(0, 0.018, 0))), { a: 0.025, b: 0.058, mid: [0.22, 0.965, 0], seg: 100 }));
    trims.push(tube(around(body.torso, [0.22, LOW - 0.002, 0], [0, 1, 0], { off: thick({ y: LOW }) + 0.003, n: 60, max: 0.55 }), { closed: true, a: 0.0105, b: 0.014, mid: [0.22, LOW, 0], seg: 110, round: 10 }));
    for (const m of [1, -1]) { const { c, line } = ARMS[m].ring(cut - 0.004, 0.024); trims.push(tube(line, { closed: true, a: 0.0105, b: 0.017, mid: c, seg: 60, round: 10 })); }
    // Under the collar a drop-shaped window, and the zip runs down from its point.
    const drop = (a, k, o) => { const y = Math.cos(a), z = 0.046 * k * Math.sin(a) * (0.72 - 0.42 * y) * 1.15; return on(0.862 + 0.066 * k * y * (y < 0 ? 1.12 : 0.9), z, o)?.p; };
    trims.push(tube(steps(0, TAU, 40).slice(0, -1).map((a) => drop(a, 1, 0.004)), { closed: true, a: 0.0085, b: 0.0095, mid: [C, 0.862, 0], seg: 60, round: 9 }));
    bits.push(paint(outside(sheet((u, v) => drop(u * TAU, Math.max(v, 0.02), 0.004 + 0.007 * (1 - v * v)), 36, 6, { wide: 0.3, high: 0.06, seam: true })), (p) => mix(ROSE, PINK, smooth(0.8, 0.92, p.y)), { fine: 0.7 }), zip(0.79, 0.545, on, { tape: PINK, off: 0.004, wide: 0.022 }));
    { const q = on(0.765, 0, 0.013), low = on(0.722, 0, 0.0155), end = on(0.54, 0, 0.006); bits.push(moved(paint(cushion((t) => [0.013 * Math.cos(t * TAU), 0.018 * Math.sin(t * TAU)], 0.009, { around: 20, rings: 4 }), BUTTER, { fine: 0.4 }), standing(q.p, q.n)), moved(paint(cushion((t) => { const a = t * TAU; return [0.02 * Math.sin(a) * (1 - 0.35 * Math.cos(a)), 0.029 * Math.cos(a)]; }, 0.014, { around: 28, rings: 5 }), (p, x, y) => mix(ROSE, PINK, smooth(-0.02, 0.02, y)), { fine: 0.6 }), standing(low.p, low.n)), moved(paint(cushion((t) => [0.021 * Math.cos(t * TAU), 0.017 * Math.sin(t * TAU)], 0.008, { around: 24, rings: 4 }), PINK, { fine: 0.4 }), standing(end.p, end.n))); }
    const skin = await huskSkin(await husk(), { foot: LEAF, base: mix(MINT, LEAF, 0.35), tip: PINK, end: ROSE, thread: THREAD, across: 0.06 }), down = lyingDown(spiky), wide = overPants(0.02);
    // Under a skirt the spikes lie down and the hem hangs straight.
    const straight = (p) => (Math.abs(p.z) > 0.56 || p.y > 0.63 ? V(0, 0, 0) : V(p.x - C, 0, p.z).normalize().multiplyScalar(-0.8 * swing(p.y)));
    this.rooted = { parts: /_Spikes$/, cloth: /_Scales$/, find: onSpike(spiky), still: (p) => smooth(0.7, 0.6, p.y) };
    this.morphs = { PantsOn_Fit: wide, BackpackOn_Fit: flatBack(down), CapeOn_Fit: (p) => straight(p).multiplyScalar(smooth(0.3, 0.05, p.x)).add(flatBack(down, 0.34)(p)), SkirtOn_Fit: (p) => straight(p).add((p.y < 0.71 && down(p)) || V(0, 0, 0)), TightSkirtOn_Fit: (p) => { const q = p.clone().add(straight(p)); return closeAtWaist(q); } };
    const skirt = wrapped(trimmed(cloth, LOW), scales), shine = { rough: 0.42, sheen: 0.5, sheenColor: "#ffc4e4", coat: 0.35 };
    return { ChameleonSpikeTop_Scales: { ...shine, art: scales, shapes: [skirt, wrapped(at.patch(LOW, 0.77), scales, { like: skirt })] }, ChameleonSpikeTop_Spikes: { rough: 0.6, sheen: 0.3, sheenColor: "#ffe0ee", art: skin, shapes: [spiky] }, ChameleonSpikeTop_Suede: { rough: 0.7, sheen: 0.3, sheenColor: "#e8ffd8", art: suede, shapes: clad(suede, trims, { turn: true }) }, ChameleonSpikeTop_Knit: { rough: 0.95, sheen: 0.3, sheenColor: "#e0fff0", art: knit, shapes: clad(knit, knits, { even: true }) }, ChameleonSpikeTop_Bits: { size: 512, rough: 0.5, shapes: bits } };
  } },

  "jackfruit-shorts": { slot: "bottom", node: "JackfruitShorts", async make() {
    const fleece = await fruity(), plain = await fluffy();
    // Smooth and high in the waist, level all the way round.
    const TOP = 0.64, HEM = 0.325, edge = (p) => lerp(0.252, HEM + 0.004, smooth(0.045, 0.12, Math.abs(p.z))), // between the legs the cloth goes lower
      thick = (p) => lerp(0.03, 0.042, smooth(0.62, 0.42, p.y));
    const cloth = second(body, (p, q) => q.arm < 0.3 && p.y > edge(p) - 0.03 && p.y < TOP + 0.035 && q.tail < 0.06, thick, { soft: 3, triangles: 8000 }), hull = onto(second(body, (p, q) => q.arm < 0.5 && q.tail < 0.06 && p.y > 0.2 && p.y < 0.75, thick, { soft: 3 })), whole = closed(hull, HEM, 0.645);
    const waist = tube(around(body.torso, [C, TOP - 0.004, 0], [0, 1, 0], { off: 0.028, n: 60, max: 0.55 }), { closed: true, a: 0.013, b: 0.02, mid: [C, TOP, 0], seg: 110, round: 12 });
    // Around each leg a crown of big spikes that stand out, longest at the sides, and under it a long fringe of pointed leaves.
    const list = [], petals = [];
    for (const m of [1, -1]) {
      const c = V(0.23, 0, 0.245 * m), at = (y, turn, off = 0) => { const d = V(Math.cos(turn), 0, Math.sin(turn) * m), h = hull(V(c.x, y, c.z), d); if (h && h.p.z * m > 0) return h.p.clone().addScaledVector(d, off); if (d.x > 0) return null; const w = Math.atan2(c.z + 0.3 * d.z, c.x + 0.42 * d.x - C); return whole(y, w, off).p; }; // behind the tail the cloth goes on
      const FROM = -0.88, TO = Math.PI + 0.97, line = (y, off, n = 64) => even(Array.from({ length: n }, (_, i) => at(y, lerp(FROM, TO, i / (n - 1)), off)).filter(Boolean), 3);
      const low = new THREE.CatmullRomCurve3(line(HEM + 0.002, 0.002)), high = new THREE.CatmullRomCurve3(line(HEM + 0.056, 0.001)), n = Math.round(low.getLength() / 0.068), out = (p) => p.clone().sub(V(c.x, p.y, c.z)).normalize();
      for (let i = 0; i < n; i++) { const [a, b] = [i / n, (i + 1) / n], d = out(low.getPointAt((a + b) / 2)), side = smooth(-0.1, 0.95, d.z * m); if (Math.abs(low.getPointAt((a + b) / 2).z) < 0.05) continue; list.push({ c: [low.getPointAt(a), low.getPointAt(b), high.getPointAt(b), high.getPointAt(a)], n: d.clone().add(V(0, 0.12, 0)).normalize(), h: roomForTail(low.getPointAt((a + b) / 2), 0.1 + 0.085 * side), lean: V(0, 0.08, 0) }); }
      const from = new THREE.CatmullRomCurve3(line(HEM + 0.012, 0.004)), k = Math.round(from.getLength() / 0.044);
      for (let i = 0; i <= k; i++) { const p = from.getPointAt(clamp((i + 0.1) / (k + 0.2))), d = out(p), front = Math.max(0, d.x), inside = Math.max(0, -d.z * m), odd = i % 2, middle = smooth(0.02, 0.17, Math.abs(p.z)), long = lerp(0.075, 0.172 - 0.03 * front, middle) * (odd ? 0.86 : 1), far = 0.046 + 0.05 * front * middle; if (Math.abs(p.z) < 0.03) continue; // the fringe opens between the legs
        d.z += 0.35 * (1 - middle) * m; d.normalize(); p.addScaledVector(d, odd ? 0.007 : 0); petals.push(tube([p, p.clone().addScaledVector(d, far * 0.4).add(V(0, -long * 0.34, 0)), p.clone().addScaledVector(d, far * 0.8).add(V(0, -long * 0.72, 0)), p.clone().addScaledVector(d, far).add(V(0, -long, 0))], { a: (t) => 0.0078 * (1 - 0.5 * t), b: (t) => 0.031 * (1 - smooth(0.3, 1.02, t) * 0.93), mid: [c.x, HEM - 0.05, c.z], seg: 12, round: 10, flat: 2.4 })); }
    }
    const spiky = studs(list, LONG), skin = await huskSkin(await husk(), { foot: mix(YELLOW, OLIVE, 0.35), base: mix(YELLOW, ink("#ffb52e"), 0.5), tip: GREEN, end: ROSE, thread: THREAD, across: 0.09, turns: [0.45, 0.82] });
    for (const s of petals) for (let i = 0; i < s.uv.length; i += 2) { s.uv[i] = 0.03 + 0.94 * s.pat[i + 1]; s.uv[i + 1] = 0.02 + 0.96 * s.pat[i]; }
    this.morphs = { ShirtOn_Fit: (p) => V(p.x - C, 0, p.z).normalize().multiplyScalar(-0.014 * smooth(0.5, 0.59, p.y)), Feet_Tuck: (p) => (p.y < HEM - 0.012 && p.x > C && Math.abs(p.z) > 0.04 ? V(0.02, 1, 0).multiplyScalar((HEM - 0.012 - p.y) * 0.5 * smooth(C, C + 0.2, p.x)) : V(0, 0, 0)) }; // the waistband pulls in under a top, and with shoes on the leaves are shorter in front
    const fringe = await leafSkin(await husk(), { from: LEAF, middle: GREEN, to: PINK, vein: BUTTER }), SOFT = { rough: 0.95, sheen: 0.45, sheenColor: "#fff2c4" };
    return { JackfruitShorts_Fleece: { ...SOFT, art: fleece, shapes: clad(fleece, [trimmed(cloth, edge, TOP - 0.004), whole.patch(HEM + 0.004, 0.636)]) }, JackfruitShorts_Waist: { ...SOFT, art: plain, shapes: clad(plain, [waist]) }, JackfruitShorts_Spikes: { ...SOFT, art: skin, shapes: [spiky] }, JackfruitShorts_Fringe: { rough: 0.85, sheen: 0.3, sheenColor: "#f4ffd8", art: fringe, shapes: petals } };
  } },

  // Knitted tights with rows of small soft spikes. They take the place of the Strawberry Leggings, which fit each friend's legs already.
  "durian-leggings": { slot: "legs", async files(out, temp) {
    const knit = await cable(LIME, { wide: 0.24, size: 640, high: 0.01, bumpy: 512 }), skin = await huskSkin(await husk(), { foot: OLIVE, base: LIME, tip: BUTTER, end: PINK, thread: THREAD, across: 0.08 }), done = [];
    for (const friend of ["cat", "bear", "penguin"]) {
      const { was, index } = legwear(openGlb(path.join(REPO, `art/character/control_rig/originals/new-cloth/strawberry-leggings-${friend}.glb`))), MID = V(0.23, 0, 0.245);
      // One pattern around each leg, meeting in the middle in front and behind like real tights.
      const pos = [], uv = [], ix = [], at = new Map(), R = 0.27, repeats = Math.round((TAU * R) / knit.wide);
      for (let i = 0; i < index.length; i += 3) { const t = index.slice(i, i + 3), m = t.reduce((a, k) => a + was[k].z, 0) >= 0 ? 1 : -1, a = t.map((k) => { const p = was[k], w = Math.atan2(p.z * m - MID.z, p.x - MID.x) + Math.PI / 2; return ((w % TAU) + TAU) % TAU; }), over = Math.max(...a) - Math.min(...a) > Math.PI; t.forEach((k, j) => { const p = was[k], w = over && a[j] < Math.PI ? a[j] + TAU : a[j], id = `${p.toArray().map((x) => Math.round(x * 2e4)).join()}|${m}|${w > TAU - 1e-6}`; if (!at.has(id)) { at.set(id, pos.length / 3); pos.push(p.x, p.y, p.z); uv.push((m * w * repeats) / TAU, -p.y / knit.tall); } ix.push(at.get(id)); }); }
      const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); smoothLight(g);
      const cloth = { g, uv: Float32Array.from(uv), pat: Float32Array.from(uv) }, hull = onto(cloth), list = [], N = 22;
      // Rows of four-sided spikes all the way round each leg, edge to edge; in the middle both halves meet.
      const LEVEL = 0.52, whole = closed(hull, 0.3, LEVEL), back = clad(knit, [whole.patch(0.3, LEVEL)])[0]; // these tights are closed behind the tail
      for (const m of [1, -1]) {
        const at = (turn, y) => { const d = V(Math.cos(turn), 0, Math.sin(turn) * m), o = V(MID.x, y, MID.z * m), h = hull(o, d), w = Math.atan2(o.z + 0.3 * d.z, o.x + 0.42 * d.x - C); if (d.x < 0 && y > 0.3 && Math.abs(w) > Math.PI - 0.5) { const q = whole(y, w).p; return q.z * m < 0 ? q.setZ(0) : q; } if (h && h.p.z * m > 0.002 && h.p.distanceTo(o) < 0.45) return h.p.addScaledVector(h.n, 0.001); if (y < 0.262) return null; const e = hull(V(MID.x, y, 0.001 * m), V(d.x < 0 ? -1 : 1, 0, 0)); return e && V(e.p.x, y, 0); };
        list.push(...rows(at, steps(-Math.PI / 2, 1.5 * Math.PI, N), steps(0.464, 0.115, 6), (p) => { const rub = -(p.z * m - MID.z) / Math.hypot(p.z * m - MID.z, p.x - MID.x); return p.z * m < 0.016 || (p.y < 0.27 && rub > 0.5) ? 0 : roomForTail(p, 0.078 * lerp(1, 0.55, smooth(0.1, 0.7, rub))); }));
      }
      const top = Math.max(...was.map((p) => p.y)), belt = clad(knit, [band(around((c, d) => hull(c.clone ? c : V(...c), d), [C, top - 0.022, 0], [0, 1, 0], { n: 60, off: 0.004, max: 0.62 }), { a: 0.0085, b: 0.022, mid: [C, top, 0], seg: 110 })], { even: true })[0];
      const spiky = studs(list, { ...LONG, middle: (p) => V(MID.x, p.y, MID.z * Math.sign(p.z)) }), on = onSpike(spiky), name = `durian-leggings-${friend}.glb`;
      const text = await onLegwear(`strawberry-leggings-${friend}`, path.join(out, name), { temp, node: "DurianLeggings", spike: on, materials: { DurianLeggings_Knit: { rough: 0.95, sheen: 0.35, sheenColor: "#f4ffc8", art: knit, shapes: [cloth, back, belt] }, DurianLeggings_Spikes: { rough: 0.95, sheen: 0.35, sheenColor: "#fff6d0", art: skin, shapes: [spiky] } },
        // Under shorts, trousers and boots the spikes lie down.
        keys: { UnderShorts_Fit: (p, q, far) => (q && (far > 1e-4 || q.root.y > 0.17) ? q.down : null), UnderSnowPants_Fit: (p, q, far) => (q && (far > 1e-4 || q.root.y < 0.5) ? q.down : null), PantsOn_Fit: (p, q) => q?.down, SkirtOn_Fit: (p, q) => (q && q.root.y > 0.24 ? q.down.clone().multiplyScalar(0.6) : null), BootsOn_Tuck: (p, q) => (q && q.root.y < 0.285 ? q.down : null) } });
      done.push([name, `${list.length} spikes\n   ${text.join("\n   ")}`]);
    }
    return done;
  } },

  "durian-shoes": { slot: "shoes", node: "DurianShoes", async make() {
    const suede = await fabric(`${OUT}suede.webp`, { wide: 0.22, size: 384, colour: LIME, own: 0.15, deep: 1.5, high: 0.003 }), fleece = await fabric(`${OUT}fleece.webp`, { wide: 0.3, size: 256, colour: YELLOW, own: 0.1, deep: 1.4, high: 0.012 }), upper = [], soft = [], rubber = [], list = [], lace = [], bows = [];
    for (const s of [1, -1]) {
      const place = new THREE.Matrix4().makeTranslation(0.265, 0, s * 0.272).multiply(new THREE.Matrix4().makeRotationY(s * -0.07)), HIGH = 0.195, turnOnly = new THREE.Matrix3().setFromMatrix4(place);
      const sole = (t) => { const c = Math.cos(t), n = Math.sin(t); return [0.075 + Math.sign(c) * Math.abs(c) ** 0.78 * 0.33, Math.sign(n) * Math.abs(n) ** 0.9 * 0.226 * (1 + 0.06 * c)]; }, ankle = (t) => [-0.003 + Math.cos(t) * 0.262, Math.sin(t) * 0.236];
      const at = (t, v, off = 0) => { const a = sole(t), b = ankle(t), w = clamp(v) ** 2.1, more = Math.sin(Math.PI * Math.min(1, v * 1.15)) * 0.022 + off, x = a[0] + (b[0] - a[0]) * w, z = a[1] + (b[1] - a[1]) * w, d = Math.hypot(x - 0.03, z); return V(x + ((x - 0.03) / d) * more, 0.055 + HIGH * v ** 0.82, z + (z / d) * more); };
      const facing = (t, v) => { const n = at(t + 0.02, v).sub(at(t - 0.02, v)).cross(at(t, v + 0.02).sub(at(t, v - 0.02))).normalize(); return n.dot(at(t, v).sub(V(0.03, 0.05, 0))) < 0 ? n.negate() : n; }, put = (to, ...q) => { for (const x of q) to.push(moved(x, place)); }, mid = (p) => V(0.03, p.y, 0);
      put(upper, outside(sheet((u, v) => at(u * TAU + Math.PI, v), 80, 16, { wide: 1.76, high: 0.3, seam: true }), mid));
      // A thick creamy rubber sole with a green line and a round toe cap.
      const rim = (k, y) => Array.from({ length: 60 }, (_, i) => { const q = sole((i / 60) * TAU); return V(0.075 + (q[0] - 0.075) * k, y, q[1] * k); });
      put(rubber, paint(moved(cushion((t) => sole(t * TAU), 0.03, { back: 0.02, around: 40, rings: 3 }), new THREE.Matrix4().makeTranslation(0, 0.05, 0).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2))), CREAM, { fine: 0.2 }));
      put(rubber, paint(tube(rim(1.03, 0.035), { closed: true, a: 0.027, b: 0.035, mid: [0.075, 0.035, 0], seg: 100, round: 14, flat: 3 }), (p, t, w) => mix(shade(CREAM, 0.95 + 0.08 * cloudy(p, 18)), LEAF, smooth(0.0045, 0.003, Math.abs(p.y - 0.045)) * smooth(0, 0.3, Math.cos(w * TAU))), { relief: (p, t, w) => -0.0025 * smooth(0.006, 0.002, Math.abs(p.y - 0.045)) + 0.0018 * Math.sin(t * 420) * smooth(0.026, 0.018, p.y), fine: 0.8 }));
      // Four-sided spikes packed all over, but not under the laces, and flatter where the shoes meet. Round the ankle they stand up.
      const L = Array.from({ length: 241 }, (_, i) => at((i / 240) * TAU, 0.25)), far = [0]; for (let i = 1; i < 241; i++) far.push(far[i - 1] + L[i].distanceTo(L[i - 1]));
      const cut = (n) => Array.from({ length: n + 1 }, (_, k) => { const d = (k / n) * far[240]; let i = 1; while (i < 240 && far[i] < d) i++; return ((i - 1 + (d - far[i - 1]) / (far[i] - far[i - 1])) / 240) * TAU; }), put4 = (t0, t1, v0, v1, h, up = 0, o = 0) => { const n = facing((t0 + t1) / 2, (v0 + v1) / 2); if (up) n.multiplyScalar(1 - up).add(V(0, up, 0)).normalize(); list.push({ c: [at(t0, v0, 0.001), at(t1, v0, 0.001), at(t1, v1, 0.001 + o), at(t0, v1, 0.001 + o)].map((p) => p.applyMatrix4(place)), n: n.applyMatrix3(turnOnly), h, lean: V(0, 0.1, 0) }); };
      const ts = cut(30), vs = [0.03, 0.19, 0.35, 0.51, 0.68, 0.85];
      for (let i = 0; i < 30; i++) for (let j = 0; j < 5; j++) { const t = (ts[i] + ts[i + 1]) / 2, v = (vs[j] + vs[j + 1]) / 2, side = Math.abs(Math.atan2(Math.sin(t), Math.cos(t))), inner = -Math.sin(t) * s; if (v > 0.36 && side < 0.46 + 0.1 * v) continue; if (side > Math.PI - 0.12 && v > 0.5) continue; put4(ts[i], ts[i + 1], vs[j], vs[j + 1], 0.076 * (inner > 0.35 ? 0.24 : lerp(1, 0.8, smooth(0.6, 0.9, v)))); }
      const top = cut(24); for (let i = 0; i < 24; i++) { const t = (top[i] + top[i + 1]) / 2, side = Math.abs(Math.atan2(Math.sin(t), Math.cos(t))), inner = -Math.sin(t) * s; if (side < 0.62 || side > Math.PI - 0.15) continue; put4(top[i], top[i + 1], 0.86, 1, 0.1 * (inner > 0.35 ? 0.42 : 1), 0.66, 0.012); }
      // Fluffy padding inside, a round tongue, crossed laces and a loop at the heel.
      put(soft, tube(Array.from({ length: 48 }, (_, i) => at((i / 48) * TAU, 1, -0.008)), { closed: true, a: 0.015, b: 0.022, mid: [0.03, 0.2, 0], seg: 80, round: 12 }), tube([0.42, 0.56, 0.7, 0.85, 1, 1.15].map((v) => at(0, Math.min(v, 1), 0.004).add(V(v > 1 ? 0.014 : 0, v > 1 ? 0.062 : 0, 0))), { a: 0.021, b: (t) => 0.1 * (1 - Math.abs(2 * t - 1) ** 7) ** 0.4 + 0.002, mid: [-0.3, -0.1, 0], seg: 18, round: 14 }));
      const wide = (v) => 0.36 + 0.1 * v, V4 = [0.42, 0.56, 0.7, 0.84];
      for (let k = 0; k < 3; k++) for (const m of [1, -1]) put(lace, paint(tube(Array.from({ length: 13 }, (_, j) => { const q = (j - 6) / 6, v = lerp(V4[k], V4[k + 1], (q + 1) / 2); return at(q * m * wide(v), v, 0.006 + (0.032 + 0.005 * m) * (1 - q ** 4)); }), { a: 0.0065, b: 0.0105, seg: 20, round: 9, mid: [-0.2, -0.2, 0] }), woven(PINK), { relief: braidOf, fine: 0.8 }));
      for (const v of V4) for (const m of [1, -1]) put(lace, paint(puffs([[at(m * wide(v), v, 0.006), 0.0135]], { detail: 2 }), BUTTER, { fine: 0.3 }));
      const knot = standing(at(0, 0.93, 0.052), [0.8, 0.6, 0]), first = lace.length;
      for (const m of [1, -1]) { put(lace, moved(paint(tube(Array.from({ length: 14 }, (_, i) => { const t = (i / 14) * TAU; return [m * (0.058 - 0.058 * Math.cos(t)), 0.034 * Math.sin(t) * (1.2 - Math.cos(t)) * 0.7, 0.014 + 0.012 * Math.sin(t / 2)]; }), { closed: true, a: 0.0085, b: 0.0105, seg: 30, round: 9 }), woven(PINK), { relief: braidOf, fine: 0.8 }), knot)); put(lace, moved(paint(tube([[0, 0, 0.012], [m * 0.032, -0.036, 0.018], [m * 0.054, -0.088, 0.002]], { a: 0.0075, b: 0.0095, seg: 12, round: 8 }), woven(PINK), { relief: braidOf, fine: 0.8 }), knot)); }
      put(lace, moved(paint(puffs([[[0, 0, 0.018], 0.019]], { detail: 2 }), ROSE, { fine: 0.4 }), knot)); bows.push({ is: partOf(lace.slice(first)), to: at(0, 0.6, 0.06).sub(at(0, 0.93, 0.052)).applyMatrix3(turnOnly) });
      put(lace, paint(tube([at(Math.PI, 0.62, 0.012), at(Math.PI, 0.82, 0.02), at(Math.PI, 1, 0.034).add(V(0, 0.03, 0)), at(Math.PI, 1, 0.012).add(V(0, 0.05, 0))], { a: 0.007, b: 0.02, mid: [0.03, 0.15, 0], seg: 18, round: 10, flat: 3 }), woven(PINK), { relief: braidOf, fine: 0.7 }));
    }
    const spiky = studs(list, LONG), find = onSpike(spiky);
    this.morphs = { UnderShorts_Fit: (p) => { const bow = bows.find((b) => b.is(p)); if (bow) return bow.to.clone(); const q = find(p); return q ? q.down.clone().multiplyScalar(0.8 * smooth(0.12, 0.2, q.root.y)) : V(0, 0, 0); } }; // under shorts the bow slides down over the laces, out of the way of a fringe
    const skin = await huskSkin(await husk(), { foot: OLIVE, base: LIME, tip: BUTTER, end: PINK, thread: THREAD, across: 0.075 });
    return { DurianShoes_Suede: { rough: 0.62, sheen: 0.35, sheenColor: "#f6ffc8", coat: 0.12, art: suede, shapes: clad(suede, upper, { even: true }) }, DurianShoes_Spikes: { rough: 0.55, sheen: 0.3, sheenColor: "#fff6d0", coat: 0.18, art: skin, shapes: [spiky] }, DurianShoes_Fleece: { rough: 0.95, sheen: 0.45, sheenColor: "#fff2c4", art: fleece, shapes: clad(fleece, soft) }, DurianShoes_Rubber: { size: 512, rough: 0.5, coat: 0.15, shapes: rubber }, DurianShoes_Laces: { size: 512, rough: 0.85, sheen: 0.3, sheenColor: "#ffe3ee", shapes: lace } };
  } },

  // The hair of the user's model, with all its locks, its big roll and its curls, laid round this head.
  "tropical-fruit-hair": { slot: "hat", node: "TropicalFruitHair", async make() {
    const strands = await fabric(`${OUT}hair.webp`, { wide: 0.21, size: 512, colour: HAIR, own: 0.4, deep: 4.2, high: 0.004 }), mids = V(HEAD.x, HEAD.y, 0), ends = await locks(strands, { from: HAIR, middle: mix(HAIR, PINK, 0.22), to: PINK, streaks: [ink("#fff0b8"), ink("#e79a2c"), ink("#ff9fb4"), ink("#ffd23e")], wide: 0.42, tall: 0.6, small: 46 });
    const hair = hairOf({ file: "tropical-fruit-hair.bin", from: [0, -0.003, 0.361], size: [6.6, 4.17, 5.28], crown: [0, -0.07, 0.478], away: 0.8, wide: 0.42, shape: (p) => { const front = smooth(0.42, 0.6, p.x) * smooth(0.5, 0.38, Math.abs(p.z)); return p.setY(p.y + 0.05 * front * smooth(1.8, 1.5, p.y)); } }), over = onto(hair);
    // A little durian, a leaf and a flower as a clip.
    const bits = [], fruit = [], clip = (side, high, off = 0) => { const d = headAt(side, high).sub(mids).normalize(), h = over(mids, d); return { p: h.p.clone().addScaledVector(d, off), n: d }; };
    { const q = clip(47, 41, 0.035), R = 0.062, axis = standing(q.p, q.n, { turn: -0.5 }); bits.push(paint(puffs([[q.p, R * 0.94]], { detail: 4 }), LIME, { fine: 0.6 })); const golden = Math.PI * (3 - Math.sqrt(5)); for (let i = 0; i < 74; i++) { const y = 1 - (2 * (i + 0.5)) / 74, r = Math.sqrt(1 - y * y), d = V(r * Math.cos(i * golden), y, r * Math.sin(i * golden)).applyMatrix3(new THREE.Matrix3().setFromMatrix4(axis)); if (d.dot(q.n) < -0.35) continue; fruit.push({ p: q.p.clone().addScaledVector(d, R * 0.92), n: d, r: 0.0145, h: 0.038 }); }
      const top = V(0, R, 0).applyMatrix4(axis), up = V(0, 1, 0).applyMatrix3(new THREE.Matrix3().setFromMatrix4(axis)); bits.push(paint(tube([top.clone().addScaledVector(up, -0.01), top.clone().addScaledVector(up, 0.02), top.clone().addScaledVector(up, 0.04).addScaledVector(q.n, 0.008)], { a: 0.0085, seg: 10, round: 9 }), ink("#a9743f"), { fine: 0.4 })); for (const m of [1, -1]) bits.push(leaf(0.092, 0.038, standing(top.clone().addScaledVector(up, 0.024), q.n.clone().add(V(0, 0.2, 0)), { up: up.toArray(), turn: m * 0.95 }).multiply(new THREE.Matrix4().makeTranslation(0, 0.045, 0.004)))); }
    { const q = clip(60, 30, 0.012), at2 = standing(q.p, q.n, { turn: 0.2 }); for (let i = 0; i < 5; i++) bits.push(moved(paint(cushion((t) => { const a = t * TAU; return [0.0215 * Math.sin(a) * (1 + 0.12 * Math.cos(a)), 0.027 * Math.cos(a)]; }, 0.012, { around: 26, rings: 5 }), (p, x, y) => mix(ROSE, mix(PINK, CREAM, 0.35), smooth(-0.03, 0.02, y)), { fine: 0.6 }), at2.clone().multiply(new THREE.Matrix4().makeRotationZ((i / 5) * TAU)).multiply(new THREE.Matrix4().makeTranslation(0, 0.03, 0)).multiply(new THREE.Matrix4().makeRotationX(0.25)))); bits.push(moved(paint(puffs([[[0, 0, 0.012], 0.0165]], { detail: 3, squash: 1 }), YELLOW, { relief: (p) => 0.002 * cloudy(p, 160), fine: 0.6 }), at2)); }
    const suede = await fabric(`${OUT}suede.webp`, { wide: 0.2, size: 256, colour: LIME, own: 0.1, deep: 1.2, high: 0.002 }), skin = await spikeSkin(await husk(), { base: LIME, tip: BUTTER, from: 0.85, to: 0.2, across: 0.06, size: 256 });
    const SILK = { rough: 0.45, sheen: 0.35, sheenColor: "#fff3c8" };
    return { TropicalFruitHair_Hair: { ...SILK, art: ends, shapes: [hair] }, TropicalFruitHair_Clip: { size: 512, rough: 0.6, sheen: 0.2, shapes: bits }, TropicalFruitHair_Durian: { rough: 0.6, art: skin, shapes: [spikes(fruit, { sides: 6, sink: 0.004 })] } };
  } },

  "durian-sunglasses": { slot: "accessory", node: "DurianSunglasses", async make() {
    const suede = await fabric(`${OUT}suede.webp`, { wide: 0.2, size: 256, colour: YELLOW, own: 0, deep: 0.8, high: 0.0012 }), frame = [], list = [], glass = [], Y = 1.372, TILT = 0.43, X = 0.768, Z = 0.276;
    // Big round-cornered frames with two rows of studs, more on the bridge and along the arms.
    const pow = (x) => Math.sign(x) * Math.abs(x) ** 0.8, eyeOf = (m) => { const n = V(Math.cos(TILT), 0.02, Math.sin(TILT) * m), at = standing(V(X, Y, Z * m), n); return { n, at, on: (a, k = 0, z = 0) => V(pow(Math.cos(a)) * (0.172 + k), pow(Math.sin(a)) * (0.16 + k), z).applyMatrix4(at) }; };
    for (const m of [1, -1]) {
      const { n, at, on } = eyeOf(m), N = 22;
      frame.push(tube(Array.from({ length: 48 }, (_, i) => on((i / 48) * TAU, 0.018)), { closed: true, a: 0.021, b: 0.017, mid: V(X, Y, Z * m).toArray(), seg: 80, round: 12 }));
      for (let i = 0; i < N; i++) { const a = (i / N) * TAU, b = ((i + 1) / N) * TAU, w = (a + b) / 2, d = on(w, 0.03).sub(on(w)).normalize(); list.push({ c: [on(a, -0.002, 0.009), on(b, -0.002, 0.009), on(b, 0.022, 0.019), on(a, 0.022, 0.019)], n: n.clone().addScaledVector(d, -0.25).normalize(), h: 0.026 }, { c: [on(a, 0.022, 0.019), on(b, 0.022, 0.019), on(b, 0.042, -0.006), on(a, 0.042, -0.006)], n: d.clone().addScaledVector(n, 0.45).normalize(), h: 0.056 * (1 - 0.6 * smooth(0.3, 0.7, -d.z * Math.sign(on(w).z)) * smooth(0.35, 0, d.y)) /* room for the nose */ }); }
      glass.push(paint(moved(cushion((t) => [pow(Math.cos(t * TAU)) * 0.17, pow(Math.sin(t * TAU)) * 0.158], 0.03, { around: 48, rings: 7, back: 0 }), at), (p) => { const k = (p.y - Y) / 0.165; return mix(mix(PINK, ROSE, smooth(0.1, 0.9, k)), YELLOW, smooth(0.25, -0.8, k)); }, {}));
      // The arm goes from the frame back along the head and ends behind the cheeks, in the fur.
      const arm = [on(m > 0 ? Math.PI - 0.12 : 0.12, 0.022, -0.004), ...[[58, 0.03], [67, 0.022], [78, 0.018], [90, 0.012], [100, 0.002], [108, -0.022]].map(([a, o]) => headAt(a * m, 3.2, o))], line = new THREE.CatmullRomCurve3(arm, false, "centripetal"); frame.push(tube(arm, { a: 0.01, b: 0.022, mid: [HEAD.x, Y, 0], seg: 46, round: 12, flat: 2.6 }));
      list.push(...studLine(steps(0.1, 0.74, 14).map((t) => { const p = line.getPointAt(t), d = p.clone().sub(V(HEAD.x, p.y, 0)).normalize(); return { p: p.addScaledVector(d, 0.007), n: d }; }), { wide: 0.046, tall: 0.036, h: 0.036 }));
    }
    { const a = eyeOf(1).on(0.3, 0.02), b = eyeOf(-1).on(Math.PI - 0.3, 0.02), arch = even([a, a.clone().lerp(b, 0.25).add(V(0.018, 0.022, 0)), a.clone().lerp(b, 0.5).add(V(0.026, 0.03, 0)), a.clone().lerp(b, 0.75).add(V(0.018, 0.022, 0)), b], 1), line = new THREE.CatmullRomCurve3(arch); frame.push(tube(arch, { a: 0.015, b: 0.024, mid: [0.3, Y - 0.05, 0], seg: 24, round: 12 })); for (const [n, y] of [[V(0.9, 0.5, 0), 0.014], [V(0.95, -0.25, 0), -0.014]]) list.push(...studLine(steps(0.04, 0.96, 8).map((t) => ({ p: line.getPointAt(t).add(V(0.01, y, 0)), n: n.clone().normalize() })), { wide: 0.04, tall: 0.03, h: 0.034 })); }
    const skin = await huskSkin(await husk(), { foot: OLIVE, base: YELLOW, tip: GREEN, end: ROSE, across: 0.05, size: 384 });
    return { DurianSunglasses_Frame: { rough: 0.38, coat: 0.5, art: suede, shapes: clad(suede, frame) }, DurianSunglasses_Spikes: { rough: 0.42, coat: 0.35, art: skin, shapes: [studs(list, { ...LONG, sink: 0.006 })] }, DurianSunglasses_Lens: { size: 256, rough: 0.12, coat: 0.8, solid: 0.5, shapes: glass } };
  } },
};

await makeItems(ITEMS);
