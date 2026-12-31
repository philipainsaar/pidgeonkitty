// Little things of the sea for see-through soles and hems: dolphins, flamingo swimming rings, lemon slices, scallop shells, starfish and rows of pearls.
// Each one lies in its own frame (x to the right, y up, z towards the one who looks) and is about 1 wide; put it in its place with moved(s, frame).
import { TAU, clamp } from "./outfit_kit.mjs";
import { tinted } from "./sewn_shapes.mjs";
import { THREE, cushion, ink, mix, moved, puffs, rounded, sheet, smooth, starOutline, tube } from "./soft_shapes.mjs";

const at = (x, y, z, s = 1, turn = 0) => new THREE.Matrix4().makeTranslation(x, y, z).multiply(new THREE.Matrix4().makeRotationZ(turn)).multiply(new THREE.Matrix4().makeScale(s, s, s)), DARK = ink("#2a1236"), WHITE = [1, 1, 1];
const eye = (x, y, z, r) => [tinted([puffs([[[x, y, z], r]], { detail: 1 })], DARK), tinted([puffs([[[x + 0.3 * r, y + 0.4 * r, z + 0.75 * r], 0.42 * r]], { detail: 0 })], WHITE)];

/** A leaping dolphin that looks to the right, light below. */
export function dolphin(colour, belly = "#fff2fa") {
  const c = ink(colour), b = ink(belly), line = [[-0.44, -0.2, 0], [-0.3, -0.02, 0], [-0.08, 0.11, 0], [0.16, 0.1, 0], [0.34, -0.01, 0], [0.47, -0.12, 0]], r = (t) => 0.02 + 0.135 * smooth(0, 0.5, t) * (1 - 0.62 * smooth(0.72, 0.86, t)) * (1 - 0.35 * smooth(0.86, 1, t)), body = tube(line, { a: (t) => r(t), b: (t) => r(t) * 0.86, seg: 22, round: 10, mid: [0, -0.7, 0] });
  body.tint = (p, t, w) => mix(c, b, smooth(-0.15, -0.6, Math.cos(w * TAU)) * smooth(0.08, 0.3, t));
  const fin = (pts, high) => cushion(rounded(pts, 0.22), high, { around: 16, rings: 3, back: 1 });
  return [body, ...tinted([moved(fin([[-0.1, 0], [0.09, 0], [-0.1, 0.17]], 0.024), at(-0.02, 0.2, 0)), moved(fin([[-0.05, 0.04], [0.06, 0.04], [-0.12, -0.16]], 0.024), at(0.1, -0.02, 0.085)), moved(fin([[0.03, 0.03], [0.03, -0.03], [-0.15, -0.14], [-0.09, 0], [-0.15, 0.14]], 0.028), at(-0.42, -0.19, 0, 1, 0.9))], c), ...eye(0.27, 0.055, 0.098, 0.026)].flat(9);
}
/** A flamingo swimming ring, seen a little from above. */
export function flamingo() {
  const PINK = ink("#ff3f9a"), LIGHT = ink("#ff8cc4"), ring = Array.from({ length: 20 }, (_, i) => { const t = (i / 20) * TAU; return [0.36 * Math.cos(t), -0.2 + 0.11 * Math.sin(t), 0.22 * Math.sin(t)]; });
  const body = tube(ring, { closed: true, a: 0.115, seg: 24, round: 9 }); body.tint = (p) => mix(PINK, LIGHT, smooth(-0.24, -0.08, p.y));
  const neck = tube([[-0.28, -0.12, 0.05], [-0.36, 0.08, 0.05], [-0.27, 0.27, 0.05], [-0.13, 0.36, 0.05], [-0.02, 0.29, 0.05]], { a: (t) => 0.085 - 0.02 * t, seg: 14, round: 9 }), head = puffs([[[-0.03, 0.29, 0.05], 0.095]], { detail: 2 }), beak = tube([[0.04, 0.28, 0.05], [0.12, 0.24, 0.05], [0.16, 0.14, 0.05]], { a: (t) => 0.05 * (1 - 0.6 * t), seg: 8, round: 8 });
  beak.tint = (p, t) => (t > 0.55 ? DARK : ink("#ffd23a")); const tail = tinted([puffs([[[0.42, -0.05, 0], 0.09], [[0.47, 0.03, 0], 0.06]], { detail: 1 })], LIGHT);
  return [body, ...tinted([neck, head], PINK), beak, ...tail, ...eye(-0.02, 0.315, 0.13, 0.02)].flat(9);
}
/** A round slice of lemon. */
export function lemon() {
  const disc = (r, h, c) => tinted([cushion((t) => [r * Math.cos(t * TAU), r * Math.sin(t * TAU)], h, { around: 26, rings: 3, back: 1, p: 5 })], c), wedge = (k) => { const a = (k / 7) * TAU, m = (k + 0.5) / 7 * TAU, d = 0.05; return moved(cushion(rounded([[0, 0], [0.31 * Math.cos(-0.36), 0.31 * Math.sin(-0.36)], [0.35, 0], [0.31 * Math.cos(0.36), 0.31 * Math.sin(0.36)]], 0.16), 0.03, { around: 14, rings: 2, back: 0.2 }), at(d * Math.cos(m), d * Math.sin(m), 0.066, 1, m)); };
  return [...disc(0.45, 0.06, ink("#ffc81e")), ...disc(0.4, 0.075, ink("#fff6cf")), ...tinted(Array.from({ length: 7 }, (_, k) => wedge(k)), ink("#ffdf3c"))].flat(9);
}
/** A scallop shell with round ribs, narrow at its foot. */
export function scallop(colour, light = "#fff4ec", ribs = 9) {
  const c = ink(colour), l = ink(light), WIDE = 2.05, s = sheet((u, v) => { const w = (u - 0.5) * WIDE, wave = Math.abs(Math.cos(Math.PI * ribs * u)), r = 0.86 * (v * (1 - 0.055 * (1 - wave ** 0.6))) * (1 - 0.1 * (2 * u - 1) ** 2), dome = 0.24 * Math.sin(Math.PI * clamp(0.14 + 0.72 * v)) * Math.sqrt(Math.max(0, 1 - (1.02 * (2 * u - 1)) ** 2)); return [r * Math.sin(w), -0.42 + r * Math.cos(w), dome + 0.05 * v * wave ** 0.7]; }, ribs * 5, 7, { flip: true });
  s.tint = (p, u, v) => mix(c, l, clamp(0.25 + 0.5 * Math.abs(Math.cos(Math.PI * ribs * u)) + 0.25 * Math.sin(v * 9)));
  const N = s.g.attributes.normal; let z = 0; for (let i = 0; i < N.count; i++) z += N.getZ(i); if (z < 0) { const x = s.g.index.array; for (let i = 0; i < x.length; i += 3) [x[i + 1], x[i + 2]] = [x[i + 2], x[i + 1]]; for (let i = 0; i < N.count; i++) N.setXYZ(i, -N.getX(i), -N.getY(i), -N.getZ(i)); }
  return [s, ...tinted([moved(cushion(rounded([[-0.17, -0.07], [0.17, -0.07], [0.12, 0.07], [-0.12, 0.07]], 0.2), 0.07, { around: 18, rings: 3 }), at(0, -0.42, 0.03))], l)].flat(9);
}
/** A plump starfish with a row of little pearls on its arms. */
export function starfish(colour = "#ffb92e") {
  const dots = Array.from({ length: 5 }, (_, i) => [0.16, 0.3].map((r) => { const a = Math.PI / 2 + (i / 5) * TAU; return [[r * Math.cos(a), r * Math.sin(a), 0.115 - 0.13 * r], 0.034]; })).flat();
  return [...tinted([cushion(starOutline(0.45, 0.46, 0.24), 0.12, { around: 40, rings: 4 })], ink(colour)), ...tinted([puffs([...dots, [[0, 0, 0.12], 0.045]], { detail: 1 })], ink("#fff3dc"))].flat(9);
}
export const pearl = (r, colour = WHITE, detail = 2) => tinted([puffs([[[0, 0, 0], r]], { detail })], colour);
/** A row of pearls along a line of places. */
export function pearls(points, r, { closed = true, mid, long } = {}) {
  const length = long || new THREE.CatmullRomCurve3(points, closed, "centripetal").getLength(), n = Math.round(length / (1.94 * r)), form = (t) => { const x = 2 * ((t * n) % 1) - 1; return r * Math.max(0.22, Math.sqrt(Math.max(0, 1 - x * x))); };
  return tube(points, { closed, a: form, b: form, seg: n * 6, round: 8, mid });
}
