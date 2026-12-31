// The boots of the Rainbow set, sewn anew from the cloths of the Rainbow jacket. Run in the repo root:
//
//   node tools/wardrobe/rainbow_boots.mjs [--out <folder>]
//
// Puffy quilted snow boots with a fluffy collar, a lilac strap with a gold button like on the jacket's sleeves, a pink satin bow with two
// pompoms and a soft thick sole. They take the place of the first ones, whose bristles stood loose. Hood, pants and mittens: rainbow_set.mjs.
// Afterwards: measure_room.mjs, fit.mjs and publish.mjs.
import "../character/control_rig/quiet.mjs";
import { TAU, band, clad, clamp, cord, fabric, lerp, light, makeItems, panel } from "./outfit_kit.mjs";
import { looks } from "./sewn_shapes.mjs";
import { SCALE, THREE, V, cushion, ink, moved, puffs, rounded, smooth, standing, starOutline, tube } from "./soft_shapes.mjs";
import { CLOTH, LIGHT, STRAP, along, cloth, colour, goldButton, goldStar, goldTone, golden, quilting, table, twisted } from "./rainbow_cloth.mjs";

const ITEMS = {}, METRES = new THREE.Matrix4().makeScale(SCALE, SCALE, SCALE); // the golden parts are made in metres
/** A cloth of the jacket, whose sizes are metres, for the shapes here. smaller: a finer pattern. */
const kit = (c, size, smaller = 1) => ({ ...c, size, wide: c.wide * SCALE * smaller, tall: c.tall * SCALE * smaller, unit: c.wide * SCALE * smaller });
const LOOK = [[0, "#FFC3A6"], [0.07, "#FFB0BE"], [0.13, "#FFA9D6"], [0.19, "#E3A8F4"], [0.25, "#CFA9F8"]].map(([y, c]) => [y, colour(c)]); // by height: from the jacket's peach at the toes to the lilac of the pants
const CREAM = colour("#FFF1DC"), FLUFFY = { shells: 12, length: 0.0185, hair: 0.0094, droop: 0.12, curl: 0.3, root: 0.9, vary: 0.05, full: 0.62 };

/** Lays the pattern along the cloth: level round the boot, upwards from the sole, even on both sides of the toe. */
function flowing(s, front) {
  const P = s.g.attributes.position, places = Array.from({ length: P.count }, (_, i) => V(P.getX(i), P.getY(i), P.getZ(i))), ix = s.g.index.array, tris = []; for (let i = 0; i < ix.length; i += 3) tris.push([ix[i], ix[i + 1], ix[i + 2]]);
  const level = (n) => (Math.abs(n.y) > 0.999 ? V(0, 0, 1) : V(0, 1, 0).cross(n).normalize()), u = along(tris, places, (t, n) => level(n)), v = along(tris, places, (t, n) => n.clone().cross(level(n)).normalize());
  let k = 0; places.forEach((p, i) => { if (p.distanceTo(front) < places[k].distanceTo(front)) k = i; }); const [u0, v0] = [u(k), v(k)]; places.forEach((_, i) => { s.uv[2 * i] = u(i) - u0; s.uv[2 * i + 1] = v(i) - v0; }); return s;
}
/** A satin bow in its own plane: two soft loops, a knot and two ends. */
function bow(wide, tall, high, ends) {
  const loop = (m) => cushion(rounded([[m * 0.02 * wide, tall * 0.16], [m * wide * 0.5, tall * 0.44], [m * wide * 0.97, tall * 0.5], [m * wide, -tall * 0.4], [m * wide * 0.5, -tall * 0.34], [m * 0.02 * wide, -tall * 0.16]], 0.2), high, { around: 44, rings: 9, back: 0.5, crease: (x, y) => { const out = Math.abs(x) / wide, a = y / (tall * (0.17 + 0.36 * out)), fold = 0.5 - 0.5 * Math.cos(Math.PI * (4.4 * a + 0.5 * Math.sin(2 * a + m))); return -high * 0.34 * fold * smooth(0.98, 0.3, out) * smooth(1.05, 0.8, Math.abs(a)); } });
  const tails = ends.map(([x, y, w]) => tube([[0, 0, 0.001], [x * 0.35, -y * 0.3, 0.005], [x * 0.75, -y * 0.68, 0.004], [x, -y, 0.001]], { a: 0.004, b: (t) => w * (0.6 + 0.4 * smooth(0, 0.6, t)), mid: [0, 0, -5], seg: 12, round: 10, flat: 3.2 }));
  return [...tails, loop(1), loop(-1), moved(cushion(rounded([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => [x * tall * 0.17, y * tall * 0.24]), 0.25), high, { around: 24, rings: 5, back: 0.5 }), new THREE.Matrix4().makeTranslation(0, 0, high * 0.35))];
}

ITEMS["rainbow-boots"] = { slot: "shoes", node: "Rainbow_Boots", async make() {
  const GROUND = -0.05, HIGH = 0.205, upper = [], fluff = [], strap = [], sole = [], tread = [], piping = [], ribbon = [], gold = [], tab = [];
  for (const s of [1, -1]) {
    const place = new THREE.Matrix4().makeTranslation(0.265, 0, s * 0.272).multiply(new THREE.Matrix4().makeRotationY(s * -0.07)), put = (to, ...q) => { for (const x of q.flat()) to.push(moved(x, place)); }, mid = (p) => V(0.03, p.y, 0);
    // The foot from above, and the ankle; the boot swells between them.
    const out = (t) => { const c = Math.cos(t), n = Math.sin(t); return [0.072 + Math.sign(c) * Math.abs(c) ** 0.8 * 0.325, Math.sign(n) * Math.abs(n) ** 0.9 * 0.226 * (1 + 0.07 * c)]; }, ankle = (t) => [-0.003 + Math.cos(t) * 0.262, Math.sin(t) * 0.236];
    const at = (t, v, off = 0) => { const a = out(t), b = ankle(t), w = clamp(v) ** 2, more = Math.max(0, Math.sin(Math.PI * clamp(v * 1.02 + 0.06))) ** 0.8 * 0.036 + off, x = a[0] + (b[0] - a[0]) * w, z = a[1] + (b[1] - a[1]) * w, d = Math.hypot(x - 0.03, z); return V(x + ((x - 0.03) / d) * more, 0.03 + HIGH * clamp(v) ** 0.88, z + (z / d) * more); };
    const n = looks((t, v) => at(t, v), mid, 0.02), on = (t, v, off = 0) => { const q = n(t, clamp(v, 0.03, 0.97)); return { p: at(t, v).addScaledVector(q, off), n: q }; };
    { const cloth_ = flowing(panel((u, v) => at(u * TAU + Math.PI, lerp(1, 0, v)), 80, 16, { facing: mid }), at(0, 0.45)); cloth_.tint = (p) => { const y = p.y, shade = 0.62 + 0.38 * smooth(0.02, 0.09, y) * (1 - 0.45 * smooth(0.175, 0.225, y)); return table(LOOK, y).map((c) => ((LIGHT * c) / CLOTH) * shade); }; put(upper, cloth_); }
    // A fluffy collar, and a soft roll inside it.
    put(fluff, tube(Array.from({ length: 48 }, (_, i) => at((i / 48) * TAU, 1, 0.006)), { closed: true, a: 0.03, b: 0.036, mid: [0.03, 0.2, 0], seg: 72, round: 14 }));
    // The seam over the toes and the one along the sole, with a cream cord.
    put(piping, cord(Array.from({ length: 56 }, (_, i) => { const k = lerp(-1, 1, i / 55), a = k * 1.571, t = 1.72 * Math.sin(a) * (0.8 + 0.2 * Math.sin(a) ** 2); return on(t, 0.06 + 0.56 * Math.max(0, Math.cos(a)) ** 0.75, 0.002).p; }), 0.0065, { mid: [0.03, 0.05, 0], seg: 84 }), cord(Array.from({ length: 80 }, (_, i) => on((i / 80) * TAU, 0.07, 0.003).p), 0.0065, { closed: true, mid: [0.03, 0.05, 0], seg: 120 }));
    // The lilac strap round the ankle with its gold button on the outer side.
    { const ring = (t, off) => on(t, 0.7 - 0.05 * Math.cos(t), off), k = s * 1.12; put(strap, band(Array.from({ length: 60 }, (_, i) => ring((i / 60) * TAU, 0.004).p), 0.0225, { closed: true, thick: 0.006, mid: [0.03, 0.12, 0], seg: 110, round: 10, flat: 3 }), band(Array.from({ length: 16 }, (_, i) => ring(k + s * lerp(-0.2, 0.3, i / 15), 0.0125).p), 0.0225, { thick: 0.0052, mid: [0.03, 0.12, 0], seg: 22, round: 10, flat: 3 }));
      const b = ring(k, 0.0195), flat_ = b.p.clone().sub(V(0.03, b.p.y, 0)); put(gold, goldButton(0.0155).map((x) => moved(x, standing(b.p, flat_).multiply(METRES)))); }
    // The bow in front, with a gold star and two pompoms on cords.
    { const q = on(0, 0.68, 0.024), n_ = q.n.clone().add(V(0.15, 0.25, 0)).normalize(), to = standing(q.p, n_); put(ribbon, bow(0.098, 0.088, 0.024, [[0.056, 0.082, 0.0135], [-0.056, 0.082, 0.0135]]).map((x) => moved(x, to))); put(gold, goldStar(0.021).map((x) => moved(x, to.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0, 0.027)).multiply(METRES))));
      for (const [z, long] of [[0.045, 0.25], [-0.052, 0.33]]) { const line = Array.from({ length: 8 }, (_, i) => on(z * 4.2 * (i / 7), 0.64 - long * (i / 7), 0.012 + 0.012 * Math.sin((Math.PI * i) / 7)).p), end = on(z * 4.4, 0.62 - long - 0.03, 0.022).p; put(piping, cord(line, 0.0045, { mid: [-1, 0.1, 0], seg: 16 })); put(fluff, puffs([[end, 0.0215]], { detail: 3 })); } }
    // A little loop at the heel to pull them on.
    put(tab, band([on(Math.PI, 0.5, 0.004), on(Math.PI, 0.6, 0.02), on(Math.PI, 0.74, 0.027), on(Math.PI, 0.86, 0.014)].map((q) => q.p), 0.0185, { thick: 0.0045, mid: [0.03, 0.12, 0], seg: 18, round: 10, flat: 3 }));
    // The sole: a soft cream layer, and lilac treads underneath.
    const block = (k0, form, notch) => panel((u, v) => { const x = v * (form.length - 1), i = Math.min(form.length - 2, Math.floor(x)), k = lerp(form[i][0], form[i + 1][0], x - i), y = lerp(form[i][1], form[i + 1][1], x - i), t = u * TAU, q = out(t), w = notch ? notch(t, y) : 0; return V(0.072 + (q[0] - 0.072) * (k * k0 - w), y, q[1] * (k * k0 - w)); }, 132, form.length - 1, { facing: () => V(0.072, (GROUND + 0.03) / 2, 0) });
    const layer = (lo, hi, r) => [[0, lo], [0.7, lo], [0.94, lo + r * 0.08], [0.985, lo + r * 0.4], [1, lo + r], [1, (lo + hi) / 2], [1, hi - r], [0.985, hi - r * 0.4], [0.94, hi - r * 0.08], [0.7, hi], [0, hi]], lug = (t) => smooth(0.3, 0.6, Math.cos(t * 17));
    // Two cream stars under the sole: they show when a friend sits.
    for (const [x, r] of [[0.135, 0.05], [-0.015, 0.03]]) put(sole, moved(cushion(starOutline(r, 0.6, 0.22), 0.004, { around: 60, rings: 5, back: 0, p: 4 }), standing(V(x, GROUND + 0.0005, 0), V(0, -1, 0), { up: [1, 0, 0] })));
    put(sole, block(1.115, layer(-0.024, 0.044, 0.026))); put(tread, block(1.085, layer(GROUND, -0.016, 0.01), (t, y) => 0.06 * lug(t) * smooth(-0.018, -0.03, y)));
  }
  const quilt = kit(await quilting(), 768, 0.86), fleece = kit(await cloth("durian-candy/fleece.webp", { size: 512, wide: 0.12, dye: CREAM.map((c) => 1.12 * c), high: 0.008, rough: 0.92, dark: 0.5, own: 0.9 }), 512), web = kit(await cloth("neon-sugar-punk/webbing.webp", { size: 384, wide: 0.05, dye: STRAP, high: 0.0022, rough: 0.72 }), 384), twine = kit(await twisted(), 128);
  const gilt = kit(await golden(), 256), silk = await fabric("crimson-ribbon/satin.webp", { wide: 0.1, size: 256, colour: ink("#ffa3cb"), own: 0, deep: 1.2, high: 0.0012, full: { high: 0.3, size: 256, gloss: 0.8 } }), gum = (c) => fabric("floating-bubblegum/nubuck.webp", { wide: 0.12, size: 256, colour: c, own: 0, deep: 0.5, high: 0.0012, full: { high: 0.3, size: 256 } }), white = (l) => { for (const s of l) s.tint = () => [1.3, 1.26, 1.22]; return l; };
  return {
    RainbowBoots_Quilt: { art: quilt, bright: true, rough: 0.75, relief: 1, shine: 0.8, shapes: clad(quilt, upper) },
    RainbowBoots_Fluff: { art: fleece, bright: true, rough: 0.95, fur: FLUFFY, shapes: white(clad(fleece, fluff)) },
    RainbowBoots_Strap: { art: web, rough: 0.75, relief: 1, shine: 0.8, shapes: light(clad(web, [...strap, ...tab], { turn: true }), 0.6) },
    RainbowBoots_Cord: { art: twine, rough: 0.75, relief: 0.8, shine: 0.6, shapes: clad(twine, piping, { turn: true }) },
    RainbowBoots_Ribbon: { art: silk, rough: 0.5, sheen: 0.7, sheenColor: "#ffe9f2", shapes: clad(silk, ribbon) },
    RainbowBoots_Sole: { art: await gum(ink("#fff3e4")), rough: 0.7, shapes: light(clad(await gum(ink("#fff3e4")), sole), 0.6, 0.004) },
    RainbowBoots_Tread: { art: await gum(ink("#b79cf0")), rough: 0.7, shapes: light(clad(await gum(ink("#b79cf0")), tread), 0.6, 0.004) },
    RainbowBoots_Gold: { art: gilt, rough: 0.75, metal: 1, relief: 0.6, shine: 1, shapes: clad(gilt, gold).map((x) => Object.assign(x, { tint: (_, deep) => goldTone(deep) })) },
  };
} };
await makeItems(ITEMS);
