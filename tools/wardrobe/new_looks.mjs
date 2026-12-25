// Eight new items for the Style Studio: Starlight Fleece, Star Beanie, Snow Sneakers, Star Snowsuit, Cloud Earflaps,
// Heart Backpack, Frost Knit Scarf and Star Bow. Run in the repo root:
//
//   node tools/wardrobe/new_looks.mjs [item ids] [--out <folder>]
//
// Writes public/models/<id>.glb, one file for all six friends (same body, and the hats leave room for every head and all ears).
// Afterwards, for the fit and the main colour:
//   node tools/character/control_rig/fit.mjs <ids>, node tools/character/control_rig/publish.mjs, node tools/wardrobe/item_colours.mjs
// Sizes are in the units of soft_shapes.mjs: front = +x, up = +y, 1.36 units for a metre.
import "../character/control_rig/quiet.mjs";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { openGlb } from "../character/control_rig/glb.mjs";
import { prepareItem } from "../character/control_rig/prepare.mjs";
import { REPO, SCALE, THREE, V, around, bodyOf, cloudy, cushion, dice, fromRest, heartOutline, ink, mix, moved, noise, puffRing, puffs, rounded, second, shade, sheet, smooth, standing, starOutline, tube, writeShapes } from "./soft_shapes.mjs";

const LILAC = ink("#b198ee"), PINK = ink("#fba0cb"), CREAM = ink("#f6e9d6"), YELLOW = ink("#ffd977"), ICE = ink("#8cc6f2"), WHITE = ink("#f7f5fd"), MINT = ink("#86dfbb"), HOT = ink("#ff86b6"), PLUM = ink("#6d4a78"), BLUSH = ink("#f58bb0");
const body = bodyOf("cat");
const flat = (colour) => () => colour;
/** A line around the neck: it climbs a little where the shoulders are. */
const neckline = (off, soft, tilt = -0.05, x = 0.22) => around(body.torso, [x, 0.965, 0], [tilt, 1, 0], { n: 60, off, most: 0.4, soft }).map((p) => p.setY(p.y + 0.05 * smooth(0.22, 0.4, Math.abs(p.z))));
const paint = (s, colour, more = {}) => Object.assign(s, { paint: typeof colour === "function" ? colour : flat(colour), ...more });
/** Shades from one colour above to another below. */
const fade = (top, bottom, high, low) => (p) => mix(bottom, top, smooth(low, high, p.y + 0.05 * (noise(p.x * 3, p.y * 3, p.z * 3) - 0.5)));
/** One knitted stitch: `column` and `row` count stitches. */
const stitch = (column, row) => { const f = column - Math.floor(column) - 0.5, r = row + Math.abs(f) * 1.2, v = r - Math.floor(r) - 0.5; return (1 - Math.abs(2 * f) ** 3) * (1 - 4 * v * v); };

// ---- small parts
/** A padded star, with a sleepy face if you like. */
function star(r, high, where, { face = false, colour = YELLOW } = {}) {
  const s = cushion(starOutline(r), high, { around: r > 0.06 ? 70 : 40, rings: r > 0.06 ? 8 : 4 });
  const parts = [paint(s, (p, x, y) => shade(colour, 0.95 + 0.1 * cloudy(V(x, y, 0), 30)), { relief: (p, x, y) => 0.0035 * cloudy(V(x, y, 1), 75) })];
  if (face) parts.push(...sleepy(s, r * 0.86, { y: -r * 0.04, wide: 0.86 }));
  return parts.map((q) => moved(q, where));
}
/** Two closed eyes, a small smile and pink cheeks on a cushion. */
function sleepy(on, s, { y = 0, wide = 1, blush = BLUSH, z = on.z, above = 0 } = {}) {
  const bow = (cx, cy, w, h) => paint(tube(Array.from({ length: 7 }, (_, i) => { const t = (i / 6) * 2 - 1, a = cx + t * w, b = cy + h * (t * t - 1); return [a, b, z(a, b) + s * 0.012 + above]; }), { a: s * 0.028, seg: 12, round: 6 }), PLUM, { fine: 0.3 });
  const cheek = (x, b) => paint(moved(cushion((t) => [Math.cos(t * Math.PI * 2) * s * 0.1, Math.sin(t * Math.PI * 2) * s * 0.065], s * 0.022, { back: 0, around: 18, rings: 3 }), new THREE.Matrix4().makeTranslation(x, b, z(x, b) + above)), blush, { fine: 0.3 });
  return [bow(-s * 0.3 * wide, y + s * 0.06, s * 0.12, s * 0.1), bow(s * 0.3 * wide, y + s * 0.06, s * 0.12, s * 0.1), bow(-s * 0.055, y - s * 0.07, s * 0.055, s * 0.05), bow(s * 0.055, y - s * 0.07, s * 0.055, s * 0.05), cheek(-s * 0.46 * wide, y - s * 0.08), cheek(s * 0.46 * wide, y - s * 0.08)];
}
const heart = (r, high, where, colour = HOT) => [moved(paint(cushion(heartOutline(r), high, { around: 40, rings: 5 }), colour, { fine: 0.5 }), where)];
const zipper = (from, to, off, wide) => { const line = []; for (let y = from; y > to; y -= 0.035) line.push(body.torso([0.22, y, 0], [1, 0, 0], off).p); return paint(tube(line, { a: wide * 0.5, b: wide, mid: [-1, (from + to) / 2, 0], round: 8, flat: 2.6 }), (p) => shade(WHITE, 0.82 + 0.18 * Math.abs(Math.sin(p.y * 200))), { relief: (p) => 0.005 * Math.abs(Math.sin(p.y * 200)) }); };
/** An arm: where it starts, which way it goes, and a line around it that far down. */
const arm = (s) => { const a = body.bone(s > 0 ? "Bone_013" : "Bone_018"), d = body.bone(s > 0 ? "Bone_011" : "Bone_016").sub(a).normalize(); return { a, d, down: (p) => p.clone().sub(a).dot(d), ring: (t, off, n = 36) => { const c = a.clone().addScaledVector(d, t); return { c, line: around(body.hit, c, d, { n, off, max: 0.25 }) }; } }; };
const ARMS = { 1: arm(1), "-1": arm(-1) }, armOf = (p) => ARMS[p.z > 0 ? 1 : -1];

// ---- fabrics
const COTTON = { tile: 0.22, paint: (n) => shade(WHITE, 0.92 + 0.12 * n), rough: 1, sheen: 0.35, sheenColor: "#e6ecff", fur: { shells: 8, length: 0.024, hair: 0.0145, droop: 0.2, curl: 0.3, root: 0.86, vary: 0.05, full: 0.6 } };
const CREAMY = { ...COTTON, paint: (n) => shade(CREAM, 0.92 + 0.12 * n), sheenColor: "#fff0e0", fur: { ...COTTON.fur, root: 0.82 } };
const BITS = { size: 512, rough: 0.8, sheen: 0.3, sheenColor: "#fff2d8" };

/** The outside of a hat: a smooth dome over every head, high above the eyes and low at the back. */
function dome({ thick, edge, top = 0, tilt = 0.27, nu, nv, bump = () => 0 }) {
  const middle = V(0.25, 1.35, 0), up = V(-tilt, 1, 0).normalize(), x = V(1, tilt, 0).normalize(), z = V(0, 0, 1), low = (edge * Math.PI) / 180;
  const point = (turn, rise, off = 0) => { const d = V(0, 0, 0).addScaledVector(x, Math.cos(rise) * Math.cos(turn)).addScaledVector(z, Math.cos(rise) * Math.sin(turn)).addScaledVector(up, Math.sin(rise)); return middle.clone().addScaledVector(d, 1 / Math.sqrt((d.x / 0.515) ** 2 + (d.y / (0.52 + top)) ** 2 + (d.z / 0.59) ** 2) + thick + off); };
  const s = sheet((u, v) => point(u * Math.PI * 2, low + (Math.PI / 2 - low) * v, bump(u, v)), nu, nv, { flip: true, wide: 3.1, high: 0.78, seam: true });
  return { s, point, low };
}

// ---- the items
const ITEMS = {
  "star-fleece": { slot: "top", node: "StarlightFleece", make() {
    const hem = (x) => 0.47 + 0.19 * (0.65 - x), cut = 0.165;
    const cloth = second(body, (p, s) => (s.arm > 0.5 ? armOf(p).down(p) < cut : p.y > hem(p.x) && p.y < 1.0 && s.tail < 0.3), () => 0.04, { soft: 3, triangles: 7000, arms: true });
    const trims = [], bits = [], collar = neckline(0.055, 12), edge = around(body.torso, [0.22, hem(0.22) + 0.012, 0], [0.19, 1, 0], { off: 0.045, n: 60, max: 0.55 });
    trims.push(tube(collar, { closed: true, a: 0.045, b: 0.075, mid: [0.22, 0.965, 0], seg: 90, round: 12 }), tube(edge, { closed: true, a: 0.032, b: 0.045, mid: [0.22, hem(0.22), 0], seg: 90, round: 10 }));
    for (const s of [1, -1]) { const { c, line } = ARMS[s].ring(cut - 0.005, 0.035); trims.push(tube(line, { closed: true, a: 0.03, b: 0.042, mid: c, seg: 48, round: 10 })); }
    bits.push(zipper(0.93, 0.5, 0.088, 0.02));
    { const p = body.torso([0.22, 0.86, 0], [1, 0, 0], 0.105).p; bits.push(...star(0.042, 0.018, standing(p, [1, 0.1, 0]))); }
    { const h = body.torso([0.22, 0.735, 0], [1, 0, -0.62], 0.075); bits.push(...star(0.125, 0.05, standing(h.p, h.n.clone().lerp(V(1, 0, -0.4).normalize(), 0.4), { turn: -0.12 }), { face: true })); }
    const roll = dice(5);
    for (const [turn, y, r] of [[0.75, 0.86, 0.03], [0.62, 0.62, 0.036], [1.15, 0.7, 0.026], [-1.25, 0.64, 0.03], [-1.05, 0.88, 0.026], [2.2, 0.84, 0.036], [2.75, 0.74, 0.028], [3.6, 0.86, 0.034], [4.0, 0.72, 0.03], [3.12, 0.9, 0.026], [3.3, 0.72, 0.03]]) { const h = body.torso([0.22, y, 0], [Math.cos(turn), 0, Math.sin(turn)], 0.082); bits.push(...star(r, r * 0.4, standing(h.p, h.n, { turn: roll() * 1.2 - 0.6 }), { colour: roll() < 0.4 ? WHITE : ink("#ffe08a") })); }
    return { Starlight_Fleece: { shapes: [paint(cloth, fade(LILAC, PINK, 0.98, 0.56))], size: 512, rough: 1, sheen: 0.4, sheenColor: "#fff0fa", fur: { shells: 10, length: 0.033, hair: 0.02, droop: 0.15, curl: 0.3, root: 0.74, vary: 0.07, full: 0.6 } }, Starlight_Trim: { ...CREAMY, shapes: trims }, Starlight_Stars: { ...BITS, shapes: bits } };
  }, morphs: { PantsOn_Fit: (p) => { const k = 0.05 * smooth(0.78, 0.56, p.y) * (1 - smooth(0.46, 0.52, Math.abs(p.z))); return V(p.x - 0.22, 0, p.z).normalize().multiplyScalar(k); } } },

  "star-beanie": { slot: "hat", node: "StarBeanie", make() {
    const RIBS = 44, FOLDS = 56, D = dome({ thick: 0.06, edge: 14, top: 0.05, nu: RIBS * 6, nv: 30, bump: (u, v) => 0.026 * (Math.abs(Math.cos(u * Math.PI * RIBS)) ** 0.6 - 0.5) * Math.min(1, (1 - v) * 3) });
    paint(D.s, (p, u, v) => shade(mix(PINK, LILAC, smooth(0.05, 0.95, v + 0.1 * (noise(p.x * 3, p.y * 3, p.z * 3) - 0.5))), (0.78 + 0.28 * Math.abs(Math.cos(u * Math.PI * RIBS))) * (0.95 + 0.1 * noise(p.x * 90, p.y * 90, p.z * 90))), { relief: (p, u, v) => 0.009 * stitch(u * RIBS + 0.5, v * 40) });
    const line = Array.from({ length: 72 }, (_, i) => D.point((i / 72) * Math.PI * 2, D.low, 0.008));
    const cuff = paint(tube(line, { closed: true, a: 0.042, b: 0.105, mid: [0.25, 1.42, 0], seg: FOLDS * 5, round: 14, flat: 2.8, ridge: (t) => 0.13 * (Math.abs(Math.cos(t * Math.PI * FOLDS)) ** 0.6 - 0.5) }), (p, u) => shade(CREAM, (0.84 + 0.2 * Math.abs(Math.cos(u * Math.PI * FOLDS))) * (0.96 + 0.08 * noise(p.x * 90, p.y * 90, p.z * 90))), { relief: (p, u, v) => 0.009 * stitch(u * FOLDS + 0.5, v * 24) });
    const turn = -0.34, badge = star(0.15, 0.06, standing(D.point(turn, D.low + 0.02, 0.052), [Math.cos(turn), 0.12, Math.sin(turn)], { turn: -0.1 }), { face: true });
    return { StarBeanie_Knit: { shapes: [D.s, cuff], size: 2048, quality: 84, rough: 0.95, sheen: 0.3, sheenColor: "#fff0fa" }, StarBeanie_Star: { ...BITS, shapes: badge }, StarBeanie_Pom: { ...CREAMY, shapes: [puffs([[[0.08, 2.03, 0], 0.13]], { detail: 8 })], fur: { shells: 16, length: 0.075, hair: 0.019, droop: 0.25, curl: 0.45, root: 0.72, vary: 0.06, full: 0.6 } } };
  } },

  "snow-sneakers": { slot: "shoes", node: "SnowSneakers", make() {
    const cloth = [], fluff = [], bits = [];
    for (const s of [1, -1]) {
      const place = new THREE.Matrix4().makeTranslation(0.265, 0, s * 0.272).multiply(new THREE.Matrix4().makeRotationY(s * -0.07)), HIGH = 0.2;
      const sole = (t) => { const c = Math.cos(t), n = Math.sin(t); return [0.075 + Math.sign(c) * Math.abs(c) ** 0.78 * 0.33, Math.sign(n) * Math.abs(n) ** 0.9 * 0.226 * (1 + 0.06 * c)]; }, ankle = (t) => [-0.003 + Math.cos(t) * 0.262, Math.sin(t) * 0.236];
      const at = (t, v, off = 0) => { const a = sole(t), b = ankle(t), w = v ** 2.1, more = Math.sin(Math.PI * Math.min(1, v * 1.15)) * 0.02 + off, x = a[0] + (b[0] - a[0]) * w, z = a[1] + (b[1] - a[1]) * w, d = Math.hypot(x - 0.03, z); return V(x + ((x - 0.03) / d) * more, 0.05 + HIGH * v ** 0.82, z + (z / d) * more); };
      const put = (list, q) => { for (const x of Array.isArray(q) ? q : [q]) list.push(moved(x, place)); };
      // The seam of the picture sits at the heel, under the heart.
      put(cloth, paint(sheet((u, v) => at(u * Math.PI * 2 + Math.PI, v), 72, 16, { flip: true, wide: 1.75, high: 0.27, seam: true }), (p) => mix(PINK, MINT, smooth(0.2, 0.62, p.x)), { relief: (p) => 0.0025 * cloudy(p, 70) }));
      put(cloth, paint(moved(cushion((t) => { const q = sole(t); return [q[0], q[1]]; }, 0.03, { back: 0.02, around: 40, rings: 3 }), new THREE.Matrix4().makeTranslation(0, 0.045, 0).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2))), WHITE, { fine: 0.2 }));
      const inside = (q) => q.y > 0.09 && Math.hypot((q.x - 0.07) / 0.3, q.z / 0.2) < 0.94;
      put(fluff, puffRing(Array.from({ length: 48 }, (_, i) => { const q = sole((i / 48) * Math.PI * 2); return V(q[0], 0.048, q[1]); }), 0.045, 26, { detail: 3, hidden: inside }));
      put(fluff, puffRing(Array.from({ length: 40 }, (_, i) => at((i / 40) * Math.PI * 2, 1, 0.016)), 0.034, 26, { detail: 3 }));
      const tongue = [0.5, 0.68, 0.85, 1, 1.12].map((v) => at(0, Math.min(v, 1)).add(V(0.02, v > 1 ? 0.045 : 0.004, 0)));
      put(cloth, paint(tube(tongue, { a: 0.02, b: (t) => 0.095 * (1 - Math.abs(2 * t - 1) ** 7) ** 0.4 + 0.002, mid: [-0.3, -0.1, 0], seg: 14, round: 14 }), ink("#ffd9ea"), { fine: 0.6 }));
      const wide = (v) => 0.36 + 0.12 * v;
      for (const [i, v] of [0.44, 0.62, 0.8].entries()) for (const m of i % 2 ? [1, -1] : [-1, 1]) {
        put(bits, paint(tube(Array.from({ length: 9 }, (_, j) => { const f = (j - 4) / 4; return at(f * wide(v) * m, v + 0.085 * f, 0.014 + (m * (i % 2 ? 1 : -1) > 0 ? 0.012 : 0.004) * (1 - f * f)); }), { a: 0.009, b: 0.014, seg: 14, round: 8, mid: [-0.2, -0.2, 0] }), WHITE, { fine: 0.5 }));
        const q = at(m * wide(v), v, 0.012); put(bits, paint(puffs([[q, 0.0145]], { detail: 2 }), YELLOW, { fine: 0.4 }));
      }
      { const knot = standing(at(0, 0.93, 0.05), [0.8, 0.6, 0]);
        for (const m of [1, -1]) { put(bits, moved(paint(tube(Array.from({ length: 12 }, (_, i) => { const t = (i / 12) * Math.PI * 2; return [m * (0.055 - 0.055 * Math.cos(t)), 0.032 * Math.sin(t) * (1.2 - Math.cos(t)) * 0.7, 0.014 + 0.012 * Math.sin(t / 2)]; }), { closed: true, a: 0.01, b: 0.012, seg: 26, round: 8 }), WHITE, { fine: 0.5 }), knot)); put(bits, moved(paint(tube([[0, 0, 0.012], [m * 0.03, -0.035, 0.018], [m * 0.05, -0.085, 0]], { a: 0.009, b: 0.011, seg: 10, round: 7 }), WHITE, { fine: 0.5 }), knot)); }
        put(bits, moved(paint(puffs([[[0, 0, 0.018], 0.019]], { detail: 2 }), WHITE, { fine: 0.4 }), knot)); }
      put(bits, star(0.074, 0.026, standing(at(s * 1.62, 0.5, 0.024), [0, 0.3, s], { turn: 0.15 * s })));
      put(bits, heart(0.058, 0.024, standing(at(Math.PI, 0.56, 0.028), [-1, 0.12, 0])));
    }
    return { SnowSneakers_Upper: { shapes: cloth, size: 1024, rough: 0.55, sheen: 0.5, sheenColor: "#ffffff", coat: 0.25 }, SnowSneakers_Fluff: { ...COTTON, shapes: fluff, fur: { ...COTTON.fur, length: 0.017, hair: 0.013 } }, SnowSneakers_Bits: { ...BITS, shapes: bits } };
  } },

  "snow-suit": { slot: "suit", node: "StarSnowsuit", make() {
    const S = 0.155, cut = 0.165, ROW = 0.085, turnOf = (p) => Math.atan2(p.z, p.x - 0.22), quilt = (p) => { const u = turnOf(p) * 0.46; return [(u + p.y) / S, (u - p.y) / S]; };
    // 1 on the outside of the suit, 0 between the legs.
    const outside = (p) => smooth(0.2, 0.31, Math.hypot(p.x - 0.22, p.z) + 1.2 * Math.max(0, p.y - 0.24));
    const puff = (p, sleeve) => { if (sleeve) return Math.abs(Math.sin((armOf(p).down(p) / ROW) * Math.PI)) ** 0.5; const [a, b] = quilt(p); return (Math.abs(Math.sin(a * Math.PI)) * Math.abs(Math.sin(b * Math.PI))) ** 0.42 * outside(p); };
    const cloth = second(body, (p, s) => (s.arm > 0.5 ? armOf(p).down(p) < cut : p.y > 0.115 && p.y < 1.0 && s.tail < 0.3 && !(p.x < -0.1 && Math.hypot(p.y - 0.46, p.z) < 0.13)), (p, s) => 0.03 + 0.042 * puff(p, s.arm > 0.5), { soft: 1, arms: true, legs: 0.24 });
    // One star in the middle of every padded diamond, and three or four around every row of the sleeves.
    const stars = [], put = (h, id) => { if (!h || stars.some((q) => q.p.distanceTo(h.p) < 0.062)) return; const up = V(0, 1, 0).addScaledVector(h.n, -h.n.y).normalize(); stars.push({ p: h.p, n: h.n, up, side: up.clone().cross(h.n), colour: id ? [1, 1, 1] : ink("#ffe18a") }); };
    for (let i = -14; i <= 24; i++) for (let j = -24; j <= 14; j++) { const y = ((i - j) * S) / 2, w = ((i + j + 1) * S) / 2 / 0.46; if (y > 0.13 && y < 1 && Math.abs(w) <= Math.PI) put(body.torso([0.22, y, 0], [Math.cos(w), 0, Math.sin(w)], 0.07), (((i + 2 * j) % 3) + 3) % 3); }
    for (const s of [1, -1]) for (let k = 0; k < 2; k++) for (let i = 0; i < 6; i++) { const m = ARMS[s], w = ((i + k / 2) / 6) * Math.PI * 2, y = V(0, 1, 0).addScaledVector(m.d, -m.d.y).normalize(), x = y.clone().cross(m.d); put(body.hit(m.a.clone().addScaledVector(m.d, (k + 0.5) * ROW), y.multiplyScalar(Math.cos(w)).addScaledVector(x, Math.sin(w)), 0.07), (i + k) % 3); }
    const cells = new Map(), key = (x, y, z) => `${Math.floor(x / 0.08)},${Math.floor(y / 0.08)},${Math.floor(z / 0.08)}`;
    for (const q of stars) for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) for (const z of [-1, 0, 1]) { const id = key(q.p.x + x * 0.08, q.p.y + y * 0.08, q.p.z + z * 0.08); (cells.get(id) || cells.set(id, []).get(id)).push(q); }
    const base = fade(ink("#79b6f5"), ink("#b08bee"), 0.95, 0.2), five = (Math.PI * 2) / 5, d = V(0, 0, 0);
    paint(cloth, (p) => {
      const c = base(p); let best = null, near = 0.05;
      for (const q of cells.get(key(p.x, p.y, p.z)) || []) { const l = q.p.distanceTo(p); if (l < near) { near = l; best = q; } }
      if (!best) return c;
      d.subVectors(p, best.p); const x = d.dot(best.side), y = d.dot(best.up); let t = Math.atan2(x, y); t = Math.abs((((t + five / 2) % five) + five) % five - five / 2); const edge = 0.0215 * (1 - 0.5 * smooth(0, 1, t / (five / 2)));
      return mix(c, best.colour, 1 - smooth(edge - 0.0016, edge + 0.0016, Math.hypot(x, y)));
    }, { relief: (p, sleeve) => 0.012 * puff(p, sleeve > 0.5) + 0.0015 * cloudy(p, 60) });
    const fluff = [], ring = (line, r, n) => fluff.push(puffRing(line, r, n, { detail: 3 }));
    ring(neckline(0.05, 12), 0.06, 32);
    ring(Array.from({ length: 24 }, (_, i) => { const t = (i / 24) * Math.PI * 2, y = Math.cos(t) * 0.142, z = Math.sin(t) * 0.142, h = body.torso([0.15, 0.46 + y, z], [-1, 0, 0]); return V(Math.min(-0.14, (h ? h.p.x : -0.2) - 0.03), 0.46 + y, z); }), 0.034, 18);
    for (const s of [1, -1]) { ring(ARMS[s].ring(cut, 0.03).line, 0.04, 17); ring(around(body.hit, [0.26, 0.125, s * 0.25], [0, 1, 0], { off: 0.028, max: 0.33 }), 0.043, 22); }
    const h = body.torso([0.22, 0.66, 0], [1, 0, -0.05], 0.09), bits = [zipper(0.92, 0.36, 0.078, 0.022), ...star(0.17, 0.065, standing(h.p, h.n, { turn: -0.08 }), { face: true })];
    return { StarSnowsuit_Quilt: { shapes: [cloth], size: 2048, quality: 84, rough: 0.5, sheen: 0.5, sheenColor: "#ffffff", coat: 0.22 }, StarSnowsuit_Fluff: { ...COTTON, shapes: fluff }, StarSnowsuit_Star: { ...BITS, shapes: bits } };
  }, morphs: { BootsOn_Tuck: (p) => { // the legs lie close to the skin, their fluff goes right into the boots
    const side = Math.sign(p.z) || 1, k = smooth(0.4, 0.25, p.y), way = V(p.x - 0.25, 0, p.z - side * 0.25), d = way.length(), skin = k && body.hit([0.25, Math.max(0.13, p.y), side * 0.25], way);
    return skin ? way.multiplyScalar((Math.min(0, skin.d + 0.008 - 0.045 * smooth(0.21, 0.175, p.y) - d) / d) * k).add(V(0, 0.12 * smooth(0.075, 0.03, Math.abs(p.z)) * smooth(0.215, 0.19, p.y), 0)) : V(0, 0, 0); // and up between the legs
  } } },

  "cloud-earflap": { slot: "hat", node: "CloudEarflaps", make() {
    const TOP = ink("#8cc6f2"), LOW = ink("#b59df0"), tint = (p) => mix(LOW, TOP, smooth(1.35, 1.95, p.y + 0.06 * noise(p.x * 4, p.y * 4, p.z * 4))), quilt = (u, v) => { const a = u * 16, b = v * 4.6; return (Math.abs(Math.sin(((a + b) * Math.PI) / 2)) * Math.abs(Math.sin(((a - b) * Math.PI) / 2))) ** 0.45; };
    const D = dome({ thick: 0.04, edge: 15, top: 0.03, nu: 144, nv: 30, bump: (u, v) => 0.04 * quilt(u, v) * Math.min(1, (1 - v) * 5) });
    const cloth = [paint(D.s, (p) => tint(p), { relief: (p, u, v) => 0.01 * quilt(u, v) * Math.min(1, (1 - v) * 5) + 0.0015 * cloudy(p, 55) })], fluff = [], bits = [];
    fluff.push(puffRing(Array.from({ length: 60 }, (_, i) => D.point((i / 60) * Math.PI * 2, D.low + 0.02, 0.012)), 0.086, 30, { uneven: 0.2, detail: 4 }));
    for (const s of [1, -1]) {
      const h = body.hit([0.2, 1.24, 0], [0.3, -0.02, s], 0.05), place = standing(h.p, [0.5, -0.08, s]), edge = rounded([[-0.13, 0.2], [0.13, 0.2], [0.15, -0.02], [0.075, -0.19], [-0.075, -0.19], [-0.15, -0.02]], 0.22);
      cloth.push(moved(paint(cushion(edge, 0.05, { back: 0.3, p: 3, around: 48, rings: 8 }), () => LOW, { relief: (p, x, y) => 0.011 * (Math.abs(Math.sin((x + y) * 19)) * Math.abs(Math.sin((x - y) * 19))) ** 0.4 }), place));
      fluff.push(moved(puffRing(Array.from({ length: 40 }, (_, i) => { const q = edge(i / 40); return V(q[0], q[1], 0); }), 0.034, 26, { detail: 3 }), place));
      bits.push(moved(paint(tube([[0, -0.2, 0.01], [0.01, -0.29, 0.03], [0, -0.37, 0.03]], { a: 0.011, seg: 12, round: 8 }), LOW, { fine: 0.4 }), place));
      fluff.push(moved(puffs([[[0, -0.42, 0.03], 0.05], [[0.045, -0.43, 0.03], 0.035], [[-0.045, -0.435, 0.03], 0.037], [[0, -0.39, 0.05], 0.036]], { detail: 3 }), place));
    }
    { const place = standing(D.point(-0.36, D.low + 0.24, 0.075), [Math.cos(-0.36), 0.55, Math.sin(-0.36)], { scale: 1.12 }), cloud = puffs([[[0, 0, 0], 0.085, 0.85], [[-0.085, -0.018, 0], 0.062], [[0.085, -0.018, 0], 0.062], [[0.04, 0.05, 0], 0.055], [[-0.04, 0.045, 0], 0.058]], { detail: 5, squash: 0.55 }); fluff.push(moved(cloud, place)); bits.push(...sleepy(cloud, 0.13, { y: -0.012, z: (x, y) => 0.55 * Math.sqrt(Math.max(0.0005, 0.085 ** 2 - x * x - (y / 0.85) ** 2)) + 0.013, above: 0.017 }).map((q) => moved(q, place))); }
    fluff.push(puffs([[[0.08, 2.02, 0], 0.1], [[0.11, 2.0, 0.085], 0.075], [[0.1, 2.0, -0.085], 0.078], [[0, 2.0, 0.03], 0.075], [[0.15, 2.0, 0], 0.07], [[0.07, 2.09, 0.03], 0.07], [[0.08, 2.07, -0.045], 0.066]], { detail: 4 }));
    return { CloudEarflaps_Quilt: { shapes: cloth, size: 1024, rough: 0.5, sheen: 0.6, sheenColor: "#ffffff", coat: 0.2 }, CloudEarflaps_Fluff: { ...COTTON, shapes: fluff }, CloudEarflaps_Bits: { ...BITS, size: 256, shapes: bits } };
  } },

  "heart-backpack": { slot: "bag", node: "HeartBackpack", make() {
    const h = body.torso([0.2, 0.8, 0], [-1, 0, 0], 0.085), place = standing(h.p, [-1, 0.12, 0]), edge = heartOutline(0.285), plush = [], fluff = [], bits = [], DEEP = ink("#f57fb2"), PALE = ink("#fba9cd"), put = (list, q) => { for (const x of Array.isArray(q) ? q : [q]) list.push(moved(x, place)); };
    const pillow = cushion(edge, 0.165, { back: 0.45, p: 2.5, around: 110, rings: 14 });
    put(bits, sleepy(pillow, 0.24, { y: 0.035, blush: ink("#ff5f9c"), above: 0.015 }));
    put(plush, paint(pillow, (p, x, y) => mix(DEEP, PALE, smooth(-0.2, 0.25, y))));
    put(bits, paint(tube(Array.from({ length: 70 }, (_, i) => { const q = edge(i / 70); return [q[0], q[1], -0.01]; }), { closed: true, a: 0.014, mid: [0, 0, -0.01], seg: 110, round: 8 }), ink("#fff3f8"), { fine: 0.2 }));
    for (const m of [1, -1]) { const wing = new THREE.Matrix4().makeTranslation(m * 0.235, 0.09, 0).multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0, m * -0.2, m * 0.2))).multiply(new THREE.Matrix4().makeScale(1.25, 1.25, 1.25)); put(fluff, moved(puffs([[0.05, 0, 0.05], [0.1, 0.035, 0.052], [0.155, 0.07, 0.045], [0.2, 0.1, 0.032], [0.1, -0.02, 0.04], [0.145, 0.015, 0.038], [0.185, 0.05, 0.028], [0.08, -0.05, 0.03], [0.12, -0.03, 0.028]].map(([x, y, r]) => [[m * x, y, 0], r]), { detail: 4, squash: 0.55 }), wing)); }
    put(bits, paint(tube([[-0.04, 0.21, -0.02], [-0.035, 0.3, -0.02], [0.035, 0.3, -0.02], [0.04, 0.21, -0.02]], { a: 0.011, b: 0.015, seg: 18, round: 8 }), LILAC, { fine: 0.4 }));
    put(bits, star(0.042, 0.018, new THREE.Matrix4().makeTranslation(0.17, -0.17, 0.05))); put(bits, paint(tube([[0.17, -0.13, 0.05], [0.158, -0.095, 0.05], [0.15, -0.07, 0.05]], { a: 0.005, seg: 6, round: 6 }), YELLOW, { fine: 0.4 }));
    // Each strap goes from the top of the heart over the shoulder, down the chest and back to the heart under the arm.
    for (const s of [1, -1]) {
      const line = [], over = (t) => s * (0.21 - 0.09 * smooth(2.4, 3.1, t) + 0.25 * Math.sin(Math.min(1, Math.max(0, (t + 0.25) / 3.6)) * Math.PI) ** 1.5);
      for (let t = Math.PI * 0.98; t > -0.36; t -= 0.16) { const q = body.hit([0.22, 0.76, over(t)], [Math.cos(t), Math.sin(t) * 0.95, 0], 0.026); if (q && q.p.y < 1.05) line.push(q.p); }
      const front = line.at(-1), w0 = Math.abs(Math.atan2(front.z, front.x - 0.22)), chest = line.length - 4;
      for (let w = w0 + 0.2; w < 3.08; w += 0.16) { const k = (w - w0) / (3.08 - w0), q = body.torso([0.22, front.y - 0.06 * Math.sin(Math.min(1, k * 2) * Math.PI * 0.5) + (0.78 - front.y) * smooth(0.35, 1, k), 0], [Math.cos(w), 0, s * Math.sin(w)], 0.024); if (q) line.push(q.p); }
      for (let k = 0; k < 3; k++) for (let j = 1; j < line.length - 1; j++) line[j].lerp(line[j - 1].clone().add(line[j + 1]).multiplyScalar(0.5), 0.35);
      bits.push(paint(tube(line, { a: 0.012, b: 0.034, mid: [0.22, 0.76, s * 0.12], seg: 80, round: 10, flat: 3 }), (p, t, w) => shade(LILAC, Math.abs(((w * 2) % 1) - 0.5) > 0.36 ? 0.88 : 1), { fine: 0.6 }));
      const q = body.torso([0.22, line[chest].y, line[chest].z * 0.9], [1, 0, 0]); bits.push(...heart(0.045, 0.022, standing(line[chest].clone().add(V(0.012, 0, 0)), q ? q.n : [1, 0, 0])));
    }
    return { HeartBackpack_Plush: { shapes: plush, size: 256, rough: 1, sheen: 0.4, sheenColor: "#fff0fa", fur: { shells: 8, length: 0.016, hair: 0.0125, droop: 0.2, curl: 0.3, root: 0.84, vary: 0.05, full: 0.6 } }, HeartBackpack_Wings: { ...COTTON, shapes: fluff, fur: { ...COTTON.fur, length: 0.016, hair: 0.0125 } }, HeartBackpack_Bits: { ...BITS, size: 1024, shapes: bits } };
  }, morphs: { ShirtOn_Fit: outwards(0.055, 0.035), BulkyOn_Fit: outwards(0.055, 0.045) } },

  "frost-scarf": { slot: "scarf", node: "FrostScarf", make() {
    const COLUMNS = 9, knit = (colour, long, columns = COLUMNS) => ({ paint: (p, u, v) => { const f = v * columns - Math.floor(v * columns) - 0.5, r = u * long + Math.abs(f) * 1.2, w = r - Math.floor(r) - 0.5; return shade(colour(p), 0.8 + 0.26 * (1 - 2 * Math.abs(f)) * (1 - Math.abs(w))); }, relief: (p, u, v) => 0.016 * stitch(v * columns, u * long) }), BLUE = ink("#7fbdf2"), SOFT = ink("#a9c6fa"), ice = (p) => mix(BLUE, SOFT, noise(p.x * 4, p.y * 4, p.z * 4));
    const wool = [], bits = [], one = neckline(0.055, 5, -0.1, 0.2), two = one.map((p, i) => p.clone().add(V(0.02, -0.085 + 0.02 * Math.sin((i / 60) * Math.PI * 2), 0)).add(V(p.x - 0.2, 0, p.z).multiplyScalar(0.1)));
    for (const [line, y] of [[one, 0.965], [two, 0.88]]) wool.push(Object.assign(tube(line, { closed: true, a: 0.062, b: 0.07, mid: [0.2, y, 0], seg: 110, round: 18 }), knit(ice, 56)));
    const snowflake = (r, where) => { for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3, c = Math.cos(a), n = Math.sin(a), at = (d, o) => [c * d - n * o, n * d + c * o, 0.004]; for (const [x, y, w] of [[at(0, 0), at(r, 0), 0.09], [at(r * 0.5, 0), at(r * 0.78, r * 0.27), 0.075], [at(r * 0.5, 0), at(r * 0.78, -r * 0.27), 0.075]]) bits.push(moved(paint(tube([x, y], { a: r * w, seg: 3, round: 6 }), WHITE, { fine: 0.3 }), where)); } };
    for (const [i, [z0, z1, low, more]] of [[-0.1, -0.17, 0.4, 0.02], [-0.17, -0.36, 0.5, 0]].entries()) {
      const line = Array.from({ length: 11 }, (_, j) => { const t = j / 10, z = z0 + (z1 - z0) * t; return body.torso([0.22, 0.86 + (low - 0.86) * t, z * 0.55], [1, 0, z * 0.75], 0.055 + more + 0.06 * Math.max(0, 1 - t * 4)).p; }), tips = (p) => mix(ink("#f59cc8"), ink("#8cc2f4"), smooth(low - 0.02, low + 0.3, p.y));
      wool.push(Object.assign(tube(line, { a: 0.026, b: 0.085, mid: [0.1, 0.6, 0], seg: 40, round: 20, flat: 3, caps: false }), knit(tips, 9)));
      const end = line.at(-1), down = end.clone().sub(line.at(-2)).normalize(), out = V(1, 0, z1 * 0.75).normalize(), side = down.clone().cross(out);
      wool.push(paint(tube([end.clone().addScaledVector(down, -0.012), end.clone().addScaledVector(down, 0.006)], { a: 0.024, b: 0.083, mid: [0.1, 0.6, 0], seg: 6, round: 20, flat: 3 }), tips, { fine: 0.3 }));
      for (let q = -2.5; q <= 2.5; q++) { const a = end.clone().addScaledVector(side, q * 0.03); bits.push(paint(tube([a, a.clone().addScaledVector(down, 0.045).addScaledVector(out, 0.012), a.clone().addScaledVector(down, 0.12).addScaledVector(side, q * 0.009).addScaledVector(out, 0.004)], { a: 0.0125, seg: 9, round: 8 }), (p, u, v) => shade(WHITE, 0.86 + 0.14 * Math.sin(u * 22 + v * 12.56)), { relief: (p, u, v) => 0.004 * Math.sin(u * 22 + v * 12.56), fine: 0.8 })); }
      const curve = new THREE.CatmullRomCurve3(line); for (const [f, r] of i ? [[0.42, 0.045], [0.74, 0.034]] : [[0.4, 0.034], [0.72, 0.048]]) { const T = curve.getTangentAt(f), n = out.clone().addScaledVector(T, -out.dot(T)).normalize(); snowflake(r, standing(curve.getPointAt(f).addScaledVector(n, 0.032), n, { up: T.clone().negate(), turn: f * 2 })); }
    }
    for (const [turn, r] of [[1, 0.034], [2.1, 0.04], [3.1, 0.034], [4.2, 0.04], [5.33, 0.034]]) { const p = two[Math.round((turn / (Math.PI * 2)) * 60) % 60], n = V(p.x - 0.2, 0, p.z).normalize(); snowflake(r, standing(p.clone().addScaledVector(n, 0.068), n, { turn })); }
    return { FrostScarf_Knit: { shapes: wool, size: 2048, quality: 82, rough: 1, sheen: 0.4, sheenColor: "#ffffff" }, FrostScarf_White: { ...BITS, shapes: bits, sheenColor: "#ffffff" } };
  }, morphs: { CollarOn_Fit: (p) => outwards(0.042)(p).add(V(0, 0.022 * smooth(0.8, 0.95, p.y), 0)) } },

  "star-bow": { slot: "belt", node: "StarBow", make() {
    const HEART = ink("#b59ff4"), RIM = ink("#fda9d0"), satin = [], h = body.torso([0.22, 0.735, 0], [-1, 0, 0], 0.05), place = standing(h.p, [-1, 0.18, 0], { scale: 1.16 }), folds = (p) => 0.0012 * cloudy(p, 40);
    satin.push(paint(tube(around(body.torso, [0.22, 0.7, 0], [-0.12, 1, 0], { n: 72, off: 0.014, max: 0.5 }), { closed: true, a: 0.012, b: 0.05, mid: [0.22, 0.7, 0], seg: 90, round: 10, flat: 3 }), (p) => mix(RIM, HEART, smooth(-0.2, 0.6, p.x)), { relief: folds, fine: 0.7 }));
    for (const m of [1, -1]) {
      satin.push(moved(paint(sheet((t, j) => { const w = j * 2 - 1, a = t * Math.PI * 2, r = (1 - Math.cos(a)) / 2, front = Math.sin(a), x = m * (0.01 + 0.37 * r ** 0.62 * (1 - 0.16 * w * w * r)), open = 0.045 + 0.15 * r ** 0.75 - 0.03 * r ** 3, deep = front * 0.115 * Math.max(0, Math.sin(r ** 0.8 * Math.PI * 0.62)) ** 0.8, crease = (0.02 * Math.cos(w * 8) + 0.012 * Math.cos(w * 15 + 1)) * (1 - r) ** 1.3 * Math.min(1, r * 6) * Math.sign(front || 1); return [x, w * open + 0.045 * r, 0.05 + deep + crease - 0.05 * r * r]; }, 56, 24, { flip: m < 0, wide: 0.95, high: 0.32 }), (p, t) => { const r = (1 - Math.cos(t * Math.PI * 2)) / 2; return shade(mix(HEART, RIM, smooth(0.05, 0.75, r)), t < 0.5 ? 1 : 0.84); }, { relief: folds }), place));
      satin.push(moved(paint(sheet((t, j) => { const w = j * 2 - 1, half = 0.03 + 0.055 * t ** 0.7; return [m * (0.02 + 0.13 * t + 0.045 * Math.sin(t * 3.2)) + w * half, -0.01 - 0.4 * t + 0.075 * (1 - Math.abs(w)) * t ** 8 - 0.02 * w * m, 0.03 + 0.05 * Math.sin(t * 5) * t + 0.012 * Math.cos(w * 6) * (1 - t) + 0.035]; }, 34, 12, { flip: true, wide: 0.45, high: 0.13 }), (p, t) => mix(HEART, RIM, smooth(0, 1, t)), { relief: folds }), place));
    }
    satin.push(moved(paint(puffs([[[0, 0, 0], 0.065, 1.08]], { detail: 5, squash: 0.8 }), HEART, { fine: 0.5 }), place.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0, 0.07))));
    return { StarBow_Satin: { shapes: satin, size: 1024, rough: 0.38, sheen: 0.8, sheenColor: "#ffe9f6", coat: 0.3 }, StarBow_Star: { ...BITS, shapes: star(0.095, 0.04, place.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0, 0.105)), { face: true }) } };
  }, morphs: { ShirtOn_Fit: outwards(0.052), SnowPantsOn_Fit: outwards(0.045), ShortsOn_Fit: outwards(0.024), BulkyOn_Fit: outwards(0.055),
    BackOn_Fit: (p) => V(-0.075 * smooth(-0.12, -0.2, p.x), 0, 0), // in front of wings
    BackpackOn_Fit: (p) => V(0.13 * smooth(-0.24, -0.27, p.x) * smooth(0.15, 0.12, Math.hypot(p.y - 0.735, p.z)), 0, 0), // knot and star make room for the backpack
  } },
};

/** Outwards round the body by k, straight back behind the shoulder blades (so a heart or a bow keeps its shape). */
function outwards(k, up = 0) { return (p) => { const back = smooth(-0.12, -0.2, p.x); return V(p.x - 0.22, 0, p.z).normalize().multiplyScalar(k * (1 - back)).add(V(-k * back, up * smooth(0.88, 0.98, p.y) * (1 - back), 0)); }; }

/** Room for clothes underneath, small normals, and everything packed. */
function finish(from, to, morphs = {}) {
  const f = openGlb(from), { g } = f, names = Object.keys(morphs);
  for (const name of ["EXT_meshopt_compression", "KHR_mesh_quantization"]) for (const list of ["extensionsUsed", "extensionsRequired"]) if (!(g[list] ??= []).includes(name)) g[list].push(name);
  for (const mesh of g.meshes) {
    for (const q of mesh.primitives) {
      const p = f.acc(q.attributes.POSITION), n = f.acc(q.attributes.NORMAL), uv = f.acc(q.attributes.TEXCOORD_0), count = p.length / 3, small = new Int8Array(count * 4);
      for (let i = 0; i < count; i++) for (let k = 0; k < 3; k++) small[4 * i + k] = Math.round(n[3 * i + k] * 127);
      q.attributes.NORMAL = f.add(small, "VEC3", { target: 34962, normalized: true, stride: 4 }); q.attributes.TEXCOORD_0 = f.add(Float32Array.from(uv), "VEC2", { target: 34962 });
      if (names.length) q.targets = names.map((name) => { const d = new Float32Array(3 * count); for (let i = 0; i < count; i++) { const m = morphs[name](fromRest(V(p[3 * i], p[3 * i + 1], p[3 * i + 2]))); d.set([-m.z / SCALE, m.y / SCALE, m.x / SCALE], 3 * i); } return { POSITION: f.add(d, "VEC3", { target: 34962, bounds: true }) }; });
    }
    if (names.length) { mesh.weights = names.map(() => 0); mesh.extras = { ...mesh.extras, targetNames: names }; }
  }
  f.pack(to);
}

const argv = process.argv.slice(2), at = argv.indexOf("--out"), OUT = at >= 0 ? path.resolve(argv.splice(at, 2)[1]) : path.join(REPO, "public/models"), ids = argv.length ? argv : Object.keys(ITEMS);
const temp = fs.mkdtempSync(path.join(os.tmpdir(), "snow360-looks-"));
process.on("exit", () => fs.rmSync(temp, { recursive: true, force: true }));
for (const id of ids) {
  const item = ITEMS[id], began = Date.now();
  if (!item) { console.error(`Unknown item "${id}". Use: ${Object.keys(ITEMS).join(", ")}`); process.exit(1); }
  const raw = path.join(temp, `${id}.glb`), boned = path.join(temp, `${id}-bones.glb`), report = await writeShapes(raw, item.node, item.make()), done = await prepareItem(raw, item.slot, boned);
  fs.mkdirSync(OUT, { recursive: true }); finish(done.file, path.join(OUT, `${id}.glb`), item.morphs);
  console.log(`${id}: ${(fs.statSync(path.join(OUT, `${id}.glb`)).size / 1e6).toFixed(2)} MB, ${done.triangles} triangles, ${((Date.now() - began) / 1000).toFixed(1)} s\n   ${report.join("\n   ")}${done.notes.concat(done.problems).map((x) => `\n   ${x}`).join("")}`);
}
