// The Golden Maiden set for the Style Studio: skirt, top, arm guards, belt, boots, cape, sleepy sun shield and
// braided hair, after the user's own Golden Maiden outfit. Run in the repo root:
//
//   node tools/wardrobe/golden_maiden.mjs [item ids] [--out <folder>]
//
// Writes public/models/<id>.glb, one file for all six friends.
// Reads the drawings art/wardrobe_prints/golden-charms/ (cut out by cut_prints.mjs), golden-trims.webp and sleepy-sun-shield.webp
// (from ChatGPT Codex), and the hair of the outfit, art/wardrobe_shapes/golden-maiden-hair.bin (points and triangles only).
// Afterwards: fit.mjs <ids>, publish.mjs and item_colours.mjs, like for new_looks.mjs.
// Sizes are in the units of soft_shapes.mjs: front = +x, up = +y, the right paw = +z, 1.36 units for a metre.
import "../character/control_rig/quiet.mjs";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import sharp from "sharp"; // comes with Next.js
import { MeshBVH } from "three-mesh-bvh";
import { openGlb } from "../character/control_rig/glb.mjs";
import { prepareItem } from "../character/control_rig/prepare.mjs";
import { ARM_PARTS, BELT_PARTS, CAPE_PARTS, armFrame, armShares, armWay, beltShares, beltWay, capeShares, capeWay } from "./room_shapes.mjs";
import { REPO, SCALE, THREE, V, around, bodyOf, cloudy, cushion, fromRest, heartOutline, ink, mix, moved, noise, puffs, second, shade, sheet, smooth, standing, starOutline, tube, writeShapes } from "./soft_shapes.mjs";

const PRINTS = path.join(REPO, "art/wardrobe_prints"), TAU = Math.PI * 2;
const CREAM = ink("#ffe3b0"), IVORY = ink("#ffecc8"), BUTTER = ink("#ffc53c"), HONEY = ink("#f0a92c"), GOLD = ink("#ffb733"), PALE = ink("#ffd987"), PINK = ink("#ff9fb6"), ROSE = ink("#ff7d9e"), BROWN = ink("#8a5a1c");
const body = bodyOf("cat"), C = 0.2; // C: the middle of the body, front to back
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t;
const way = (t) => V(Math.cos(t), 0, Math.sin(t));
const paint = (s, colour, more = {}) => Object.assign(s, { paint: typeof colour === "function" ? colour : () => colour, ...more });
const cloth = (colour, k = 0.05) => (p) => shade(colour, 1 - k + 2 * k * cloudy(p, 26));
const weave = (p) => 0.0014 * cloudy(p, 60);

// ---- pictures
const LINEAR = Float32Array.from({ length: 256 }, (_, i) => { const c = i / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
async function picture(file, wide) {
  const { data, info } = await sharp(file).ensureAlpha().resize(wide ? { width: Math.round(wide) } : {}).raw().toBuffer({ resolveWithObject: true });
  return { data, w: info.width, h: info.height };
}
/** The colour at x, y (pixels) with how solid it is: [red, green, blue, solid]. */
function look(img, x, y) {
  x = clamp(x - 0.5, 0, img.w - 1.001); y = clamp(y - 0.5, 0, img.h - 1.001);
  const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, out = [0, 0, 0, 0];
  for (const [a, b, k] of [[i, j, (1 - f) * (1 - g)], [i + 1, j, f * (1 - g)], [i, j + 1, (1 - f) * g], [i + 1, j + 1, f * g]]) { const o = 4 * (Math.min(img.h - 1, b) * img.w + Math.min(img.w - 1, a)), s = (img.data[o + 3] / 255) * k; for (let q = 0; q < 3; q++) out[q] += LINEAR[img.data[o + q]] * s; out[3] += s; }
  if (out[3]) for (let q = 0; q < 3; q++) out[q] /= out[3];
  return out;
}
const CHARM = {};
for (const name of ["sun", "winged-heart", "crown", "star", "flower", "bow"]) CHARM[name] = await picture(path.join(PRINTS, "golden-charms", `${name}.png`));
const TRIMS = await picture(path.join(PRINTS, "golden-trims.webp")), SHIELD = await picture(path.join(PRINTS, "sleepy-sun-shield.webp"));
const STEP = TRIMS.w / 16; // pixels from one scallop or heart to the next
const isPaper = (c) => c[2] > c[0] * 1.6 && c[2] > 0.4;
/** The three trims of the sheet: first and last row, and for scallops the lowest row of cloth per column of one repeat. */
const TRIM = { lace: { top: 64, low: 170 }, ribbon: { top: 316, low: 410 }, stars: { top: 564, low: 660 } };
for (const t of [TRIM.lace, TRIM.stars]) t.edge = Array.from({ length: 136 }, (_, i) => { let y = t.low + 4; while (y > t.top + 30 && isPaper(look(TRIMS, STEP * 3 + i, y))) y--; return y; });
const edgeOf = (t, x) => { const f = ((x % 1) + 1) % 1 * 134, i = Math.floor(f); return lerp(t.edge[i], t.edge[i + 1], f - i) - 1.5; };
/** The trim at repeat x, row y; the blue paper (seen through the little hearts) becomes `through`. */
function trimAt(x, y, through) {
  const px = STEP * (3 + (((x % 1) + 1) % 1)), c = look(TRIMS, px, y);
  return isPaper(c) ? through : c.slice(0, 3);
}

/** Drawings laid on cloth, each by itself: [name, place, facing, size, turn]. Returns paint(p, colour below). */
function charms(list) {
  const CELL = 0.12, cells = new Map(), key = (x, y, z) => `${x},${y},${z}`, at = (x) => Math.floor(x / CELL);
  for (const [name, p, n, size, turn = 0] of list) {
    const img = CHARM[name], most = Math.max(img.w, img.h), z = n.clone().normalize(), up = V(0, 1, 0).addScaledVector(z, -z.y).normalize(), right = up.clone().cross(z), c = Math.cos(turn), s = Math.sin(turn);
    const one = { img, p, z, right: right.clone().multiplyScalar(c).addScaledVector(up, s), up: up.clone().multiplyScalar(c).addScaledVector(right, -s), k: most / size, reach: size * 0.72 };
    const r = Math.ceil(one.reach / CELL);
    for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) for (let k = -r; k <= r; k++) { const id = key(at(p.x) + i, at(p.y) + j, at(p.z) + k); (cells.get(id) || cells.set(id, []).get(id)).push(one); }
  }
  const d = V(0, 0, 0);
  return (p, below) => {
    for (const o of cells.get(key(at(p.x), at(p.y), at(p.z))) || []) {
      d.subVectors(p, o.p); if (Math.abs(d.dot(o.z)) > 0.06 || d.length() > o.reach) continue;
      const x = d.dot(o.right) * o.k + o.img.w / 2, y = o.img.h / 2 - d.dot(o.up) * o.k;
      if (x < 0 || y < 0 || x > o.img.w || y > o.img.h) continue;
      const c = look(o.img, x, y); below = mix(below, c, c[3]);
    }
    return below;
  };
}

// ---- lines around the body
/** f(angle) around the body as a smooth closed line. Where there is nothing, the line goes on smoothly. */
function ring(f, { n = 96, soft = 3 } = {}) {
  let l = Array.from({ length: n }, (_, i) => f((i / n) * TAU) ?? null);
  l = l.map((x, i) => { if (x !== null) return x; let a = 1, b = 1; while (a < n && l[(i + a) % n] === null) a++; while (b < n && l[(i - b + n) % n] === null) b++; return (l[(i + a) % n] * b + l[(i - b + n) % n] * a) / (a + b); });
  for (let k = 0; k < soft; k++) l = l.map((x, i) => x * 0.5 + (l[(i + 1) % n] + l[(i + n - 1) % n]) * 0.25);
  return (t) => { const x = ((t / TAU) % 1 + 1) % 1 * n, i = Math.floor(x); return lerp(l[i % n], l[(i + 1) % n], x - i); };
}
const torsoAt = (y) => (t) => body.torso([C, y, 0], way(t))?.d;
const most = (ys, f) => (t) => { const l = ys.map((y) => f(y)(t)).filter((x) => x !== undefined); return l.length ? Math.max(...l) : undefined; };
const arm = (s) => { const a = body.bone(s > 0 ? "Bone_013" : "Bone_018"), d = body.bone(s > 0 ? "Bone_011" : "Bone_016").sub(a).normalize(); return { a, d, down: (p) => p.clone().sub(a).dot(d), ring: (t, off, n = 48) => { const c = a.clone().addScaledVector(d, t); return { c, line: around(body.hit, c, d, { n, off, max: 0.25 }) }; } }; };
const FRAMES = { 1: armFrame(body, 1), "-1": armFrame(body, -1) };
const ARMS = { 1: arm(1), "-1": arm(-1) }, armOf = (p) => ARMS[p.z > 0 ? 1 : -1];
const neckline = (off, soft, tilt = -0.05, x = 0.22, from = 0.22, to = 0.4) => around(body.torso, [x, 0.965, 0], [tilt, 1, 0], { n: 60, off, most: 0.4, soft }).map((p) => p.setY(p.y + 0.05 * smooth(from, to, Math.abs(p.z))));

// ---- small parts
/** A flat ribbon with little hearts along a line. b: half its width. side: 1 or -1, which way the hearts stand. */
function ribbon(line, { closed = false, b = 0.028, a = 0.009, mid, seg, side = 1, step } = {}) {
  const s = tube(line, { closed, a, b, mid, seg, round: 12, flat: 3 }), long = Math.max(...s.uv.filter((_, i) => i % 2 === 0)), t = TRIM.ribbon, half = (t.low - t.top) / 2, repeats = long / (step || (b * STEP) / half), n = closed ? Math.max(1, Math.round(repeats)) : repeats;
  return paint(s, (p, u, v) => (Math.cos(v * TAU) < -0.2 ? HONEY : trimAt(u * n, t.top + half - side * Math.sin(v * TAU) * half * 0.98, HONEY)));
}
/** A strip with scallops: at(u, v) with v from 0 (above) to 1 (the lowest scallop). n scallops. */
function scallops(kind, at, n, { flip = false, wide, high, through = PINK, above = 0, colour, fine } = {}) {
  const t = TRIM[kind], rows = t.low - t.top, s = sheet((u, v) => at(u, -above + v * (above + (edgeOf(t, u * n) - t.top) / rows)), n * 12, above ? 12 : 6, { flip, wide, high });
  return paint(s, (p, u, v) => { const y = -above + v * (above + (edgeOf(t, u * n) - t.top) / rows); return y < 0 ? colour || through : trimAt(u * n, t.top + y * rows, through); }, fine ? { fine } : {});
}
const heart = (r, high, where, colour, more = {}) => moved(paint(cushion(heartOutline(r), high, { around: 44, rings: 6 }), colour, { fine: 0.4, ...more }), where);
const star = (r, high, where, colour, more = {}) => moved(paint(cushion(starOutline(r), high, { around: 50, rings: 5 }), colour, { fine: 0.4, ...more }), where);
const ball = (p, r, colour, detail = 3) => paint(puffs([[p, r]], { detail }), colour, { fine: 0.3 });
/** A heart in a golden setting: [gold, gem]. */
const gem = (r, where) => [heart(r, r * 0.34, where, GOLD), heart(r * 0.68, r * 0.36, where.clone().multiply(new THREE.Matrix4().makeTranslation(0, r * 0.02, r * 0.16)), (p) => mix(ROSE, PINK, smooth(-0.4, 0.6, noise(p.x * 9, p.y * 9, p.z * 9))))];
/** Rays against a finished shape: from inside outwards, where its cloth is, `off` further out. */
function onto(s) {
  const mesh = new THREE.Mesh(s.g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), ray = new THREE.Raycaster();
  return (from, way, off = 0) => { ray.set(from, way.clone().normalize()); const h = ray.intersectObject(mesh).at(-1); if (!h) return null; const n = h.face.normal.clone(); if (n.dot(way) < 0) n.negate(); return { p: h.point.clone().addScaledVector(n, off), n }; };
}
/** Lays a ribbon down on the cloth where its lower edge stands off. round: points around the ribbon. */
function snug(r, cloth, round = 12, gap = 0.005) {
  const P = r.g.attributes.position, g = cloth.g.clone(), bvh = new MeshBVH(g), rings = P.count / (round + 1), at = (i, j) => V(0, 0, 0).fromBufferAttribute(P, i * (round + 1) + j), hit = {};
  const all = Array.from({ length: rings }, (_, i) => { const q = Array.from({ length: round }, (_, j) => at(i, j)), c = q.reduce((a, p) => a.add(p), V(0, 0, 0)).multiplyScalar(1 / round), low = q.reduce((a, p) => (p.y < a.y ? p : a)); bvh.closestPointToPoint(low, hit); const d = hit.point.clone().sub(low), l = d.length(), n = V(0, 0, 0).fromBufferAttribute(g.attributes.normal, g.index.getX(3 * hit.faceIndex)); return { c, low, move: l > gap && l < 0.06 && d.dot(n) < 0 ? d.multiplyScalar(1 - gap / l) : V(0, 0, 0) }; });
  const move = even(all.map((a) => a.move), 3);
  for (let i = 0; i < rings; i++) { const { c, low } = all[i], down = low.clone().sub(c), l = down.lengthSq() || 1; for (let j = 0; j <= round; j++) { const p = at(i, j), w = 0.7 + 0.3 * clamp(p.clone().sub(c).dot(down) / l, -1, 1); p.addScaledVector(move[i], w); P.setXYZ(i * (round + 1) + j, p.x, p.y, p.z); } }
  return r;
}
/** Takes the small bumps out of a line; its ends stay. */
const even = (line, times = 4) => { for (let k = 0; k < times; k++) line = line.map((p, i) => (i && i < line.length - 1 ? p.clone().multiplyScalar(0.5).addScaledVector(line[i - 1], 0.25).addScaledVector(line[i + 1], 0.25) : p)); return line; };
/** The same shape, turned so its front looks away from the line x = C, z = 0. */
function outside(s, middle = (p) => V(C, p.y, 0)) {
  const P = s.g.attributes.position, N = s.g.attributes.normal; let sum = 0; const p = V(0, 0, 0);
  for (let i = 0; i < P.count; i++) { p.set(P.getX(i), P.getY(i), P.getZ(i)); const o = p.clone().sub(middle(p)); sum += o.x * N.getX(i) + o.y * N.getY(i) + o.z * N.getZ(i); }
  if (sum < 0) { const ix = s.g.index.array; for (let i = 0; i < ix.length; i += 3) [ix[i + 1], ix[i + 2]] = [ix[i + 2], ix[i + 1]]; for (let i = 0; i < N.array.length; i++) N.array[i] *= -1; }
  return s;
}

const CLOTH = { size: 2048, quality: 86, rough: 0.8, sheen: 0.35, sheenColor: "#fff3dc" };
const METAL = { size: 256, rough: 0.3, metal: 0.92 }, GEMS = { size: 256, rough: 0.25, coat: 0.6 };

// ---- skirt
const WAIST = 0.665, HEM = 0.325, SLIT = 0.62;
const waist = ring(most([0.58, 0.62, 0.66, 0.7], torsoAt), { soft: 6 }), hips = ring(most([0.28, 0.34, 0.4, 0.46, 0.52], torsoAt), { soft: 8 });
const skirtR = (t, v) => { const w = waist(t) + 0.018; return w + (Math.max(0, hips(t) + 0.035 - w) + 0.085) * Math.max(0, v) ** 1.15 + 0.012 * v * Math.cos(9 * t + 0.4); };
const onSkirt = (t, v, off = 0) => { const r = skirtR(t, v) + off; return V(C + r * Math.cos(t), WAIST - (WAIST - HEM) * v, r * Math.sin(t)); };
const skirtFacing = (t, v) => onSkirt(t + 0.02, v).sub(onSkirt(t - 0.02, v)).cross(onSkirt(t, v + 0.02).sub(onSkirt(t, v - 0.02))).normalize().multiplyScalar(1);

// ---- the long part of the cape: x from -1 to 1 across the back, v from 0 (under the collar) to 1 (the hem)
const backAt = Array.from({ length: 29 }, (_, i) => 0.96 - i * 0.02).map((y) => ({ y, r: ring(torsoAt(y), { soft: 6 }) }));
const wideAt = (y) => lerp(0.62, 0.86, smooth(0.93, 0.55, y));
const hemAt = (x) => { const a = Math.abs(x); return 0.655 - 0.215 * smooth(0.2, 0.8, a) + 0.05 * smooth(0.8, 1.02, a); };
const LONG = new Map();
/** How far the long cape hangs from the middle of the body, from the top down: it falls from the widest place above and never bends in again. */
function hangs(t) {
  const key = Math.round(t * 400); if (LONG.has(key)) return LONG.get(key);
  let r = 0; const l = backAt.map(({ y, r: skin }) => (r = Math.max(r + 0.003, skin(key / 400) + lerp(0.045, 0.075, smooth(0.9, 0.66, y)))));
  for (let k = 0; k < 6; k++) for (let i = 1; i < l.length - 1; i++) l[i] = Math.max(l[i], (l[i - 1] + 2 * l[i] + l[i + 1]) / 4);
  LONG.set(key, l); return l;
}
function long(x, v, off = 0) {
  const top = 0.93, y = lerp(top, hemAt(x), v), a = x * wideAt(y), t = Math.PI - a, i = clamp((0.96 - y) / 0.02, 0, backAt.length - 1.001), k = Math.floor(i), near = (q) => { const l = hangs(q); return lerp(l[k], l[k + 1], i - k); }, step = 1 / 400, c = Math.floor(t * 400) / 400;
  const r = lerp(near(c), near(c + step), (t - c) / step) + 0.013 * Math.cos(9.5 * a) * smooth(0.86, 0.6, y) + off; return V(C + r * Math.cos(t), y, r * Math.sin(t));
}

// ---- the items
const ITEMS = {
  "golden-maiden-skirt": { slot: "skirt", node: "GoldenMaidenSkirt", make() {
    const START = 0.3, gap = (v) => 0.1 * smooth(START, 1.05, v) ** 1.2, fabric = [], trims = [], gold = [];
    const spots = [["sun", 0, 0.52, 0.185], ["winged-heart", -0.36, 0.56, 0.15, 0.08], ["winged-heart", 0.36, 0.56, 0.15, -0.08]];
    const names = ["crown", "star", "bow", "flower", "sun", "winged-heart"];
    for (let i = 0; i < 11; i++) { const t = SLIT + 0.29 + (i / 10) * (TAU - 2 * SLIT - 0.58); spots.push([names[(i * 5 + 3) % 6], t, i % 2 ? 0.7 : 0.42, i % 2 ? 0.14 : 0.15, i % 2 ? 0.12 : -0.12]); spots.push([i % 2 ? "star" : "flower", t, i % 2 ? 0.24 : 0.82, 0.055, 0.3 * (i % 3 - 1)]); }
    const facing = (t, v) => { const n = skirtFacing(t, v); return n.dot(way(t)) < 0 ? n.negate() : n; };
    const print = charms(spots.map(([name, t, v, size, turn]) => [name, onSkirt(t, v), facing(t, v), size, turn]));
    const round = 0.075, panel = (from, to) => {
      const corner = (v, u) => { const d = Math.min(u, 1 - u) * (to - from) * 0.6; return d < round ? 0.17 * (1 - Math.sqrt(1 - (1 - d / round) ** 2)) : 0; };
      const at = (u, v, off = 0) => { const w = v * (1 - corner(v, u)); return onSkirt(lerp(from + gap(w), to - gap(w), u), w, off); };
      return { at, cloth: outside(paint(sheet((u, v) => at(u, v), Math.round((to - from) * 34), 26, { wide: (to - from) * 0.6, high: 0.37 }), (p) => print(p, cloth(CREAM, 0.03)(p)), { relief: weave })) };
    };
    const edge = ({ at }, n) => { const l = []; for (let v = START; v < 0.86; v += 0.06) l.push(at(0, v, 0.006)); for (let i = 0; i <= n; i++) { const u = i / n; l.push(at(u, 1, 0.006)); } for (let v = 0.84; v >= START; v -= 0.06) l.push(at(1, v, 0.006)); return l; };
    const cuts = [-SLIT, SLIT, Math.PI, TAU - SLIT], front = panel(-SLIT, SLIT), back = panel(SLIT, TAU - SLIT);
    fabric.push(front.cloth, back.cloth); void cuts;
    trims.push(ribbon(edge(front, 26), { mid: [C, 0.4, 0], b: 0.024, seg: 150, side: -1 }), ribbon(edge(back, 60), { mid: [C, 0.4, 0], b: 0.024, seg: 330, side: -1 }));
    for (const s of [1, -1]) gold.push(star(0.046, 0.022, standing(onSkirt(s * SLIT, START - 0.02, 0.016), way(s * SLIT)), GOLD));
    // The pink petticoat with lace under it.
    const N = 30, low = 0.2, tall = 0.105, lace = (u, v) => { const y = low + tall * (1 - v), w = (WAIST - y) / (WAIST - HEM); return onSkirt(u * TAU, w, -0.022 - 0.012 * Math.max(0, v) + 0.006 * Math.max(0, v) * Math.cos(u * TAU * N)); };
    const petticoat = outside(scallops("lace", lace, N, { above: 2.3, wide: 3.9, high: 0.34, through: ink("#ff9db6"), colour: PINK }));
    return { GoldenMaidenSkirt_Cloth: { ...CLOTH, shapes: fabric }, GoldenMaidenSkirt_Lace: { ...CLOTH, size: 2048, shapes: [petticoat, ...trims] }, GoldenMaidenSkirt_Gold: { ...METAL, shapes: gold } };
  }, morphs: { ShirtOn_Fit: (p) => outwards(0.034 * smooth(0.4, 0.58, p.y))(p), SnowPantsOn_Fit: outwards(0.045), ShortsOn_Fit: outwards(0.022) } },

  "golden-maiden-top": { slot: "top", node: "GoldenMaidenTop", make() {
    const hem = (x) => 0.47 + 0.19 * (0.65 - x), cut = 0.105, puff = (p) => Math.sin(Math.PI * clamp((armOf(p).down(p) + 0.05) / (cut + 0.055))) ** 0.7;
    // The neck: round at the back, a V in front that ends at POINT.
    const POINT = 0.825, collar = neckline(0.036, 10, -0.05, 0.22, 0.28, 0.43), corner = collar.reduce((a, p) => (p.x > 0.3 && p.z > 0 && Math.abs(p.z - 0.26) < Math.abs(a.z - 0.26) ? p : a)), vee = (z) => POINT + (corner.y - POINT) * Math.min(1, Math.abs(z) / corner.z) ** 0.92;
    const s = second(body, (p, q) => (q.arm > 0.5 ? armOf(p).down(p) < cut : p.y > hem(p.x) - 0.01 && p.y < (p.x > 0.3 && Math.abs(p.z) < corner.z ? vee(p.z) + 0.004 : 0.99) && q.tail < 0.3), (p, q) => 0.026 + 0.05 * smooth(0.35, 0.75, q.arm) * puff(p) * 0.72, { soft: 3, triangles: 8000, arms: true });
    const bib = (y) => 0.062 + 0.026 * smooth(0.5, 0.82, y), list = [];
    for (const [turn, y, name, size] of [[0.74, 0.68, "flower", 0.1], [-0.74, 0.68, "flower", 0.1], [0.8, 0.86, "bow", 0.1], [-0.8, 0.86, "bow", 0.1], [1.28, 0.62, "winged-heart", 0.12], [-1.28, 0.62, "winged-heart", 0.12], [2.3, 0.86, "flower", 0.095], [-2.3, 0.86, "flower", 0.095], [2.05, 0.68, "bow", 0.1], [-2.05, 0.68, "bow", 0.1], [Math.PI, 0.76, "winged-heart", 0.2]]) { const h = body.torso([0.22, y, 0], way(turn), 0.028); if (h) list.push([name, h.p, h.n, size, 0]); }
    const print = charms(list);
    paint(s, (p, onArm) => { const b = bib(p.y), z = Math.abs(p.z), w = onArm > 0.5 ? 1 : 0; let c = cloth(BUTTER, 0.04)(p); if (p.x > 0.3 && !w) { c = mix(c, CREAM, 1 - smooth(b - 0.002, b + 0.002, z)); c = mix(c, HONEY, smooth(b - 0.008, b - 0.004, z) * (1 - smooth(b + 0.004, b + 0.008, z))); } return print(p, c); }, { relief: (p) => 0.0016 * cloudy(p, 55) });
    const trims = [], bits = [], gold = [], edge = around(body.torso, [0.22, hem(0.22) + 0.012, 0], [0.19, 1, 0], { off: 0.03, n: 60, max: 0.55 });
    const half = (m) => even(Array.from({ length: 15 }, (_, i) => { const k = (i - 1) / 13, z = corner.z * k * m, y = i ? vee(z) : 2 * POINT - vee(z), q = body.torso([0.22, y, z], [1, 0, 0], 0.034).p; return V(lerp(q.x, corner.x, smooth(0.6, 1, k)), y, z); }), 3);
    const back = collar.filter((p) => p.x < 0.3 || Math.abs(p.z) > corner.z + 0.02);
    const neck = ribbon([...half(1).slice(0, -1), ...back, ...half(-1).slice(0, -1).reverse()], { b: 0.026, a: 0.011, mid: [0.22, 0.9, 0], seg: 150 });
    // Both ends go a little too far: cut them off along the middle, so they meet in a neat corner.
    { const P = neck.g.attributes.position, long = Math.max(...neck.uv.filter((_, i) => i % 2 === 0)), a = half(1), T = a[3].clone().sub(a[1]).normalize();
      for (let i = 0; i < P.count; i++) { const m = neck.pat[2 * i] < 0.5 ? 1 : -1, z = P.getZ(i) * m; if (P.getX(i) < 0.3 || z >= 0) continue; const k = -z / T.z; P.setXYZ(i, P.getX(i) + T.x * k, P.getY(i) + T.y * k, 0); neck.uv[2 * i] += m * k; neck.pat[2 * i] += (m * k) / long; } }
    trims.push(snug(neck, s), ribbon(edge, { closed: true, b: 0.022, mid: [0.22, hem(0.22), 0], seg: 110 }));
    for (const m of [1, -1]) { const { c, line } = ARMS[m].ring(cut - 0.004, 0.034); trims.push(ribbon(line, { closed: true, b: 0.02, a: 0.011, mid: c, seg: 60 })); }
    // One pink lace runs crosswise from hole to hole over the cream front and ends in a bow under the point of the V.
    const chest = onto(s), on = (y, z, off) => chest(V(0.22, y, z), V(1, 0, 0), off), ROWS = [0.775, 0.705, 0.635, 0.565], hole = (y, m) => [y, m * (bib(y) + 0.02)];
    const flat = (y) => lerp(0.32, 1, smooth(0.63, 0.715, y)); // below the waist they lie flatter, so skirts go over them
    const lace = (from, to, high) => paint(tube(even(Array.from({ length: 25 }, (_, i) => { const t = i / 24, k = flat(lerp(from[0], to[0], t)); /* the ends go down into the holes */ return on(lerp(from[0], to[0], t), lerp(from[1], to[1], t), Math.min(high, lerp(-0.006 * k, Math.max(0.0055, high * k), Math.sqrt(clamp(Math.min(t, 1 - t) / 0.12))))).p; }), 1), { a: (t) => 0.0045 * lerp(0.55, 1, flat(lerp(from[0], to[0], t))), b: 0.0105, seg: 30, round: 8, mid: [-0.4, from[0], 0] }), PINK, { fine: 0.6 });
    ROWS.slice(1).forEach((y, i) => { for (const m of [1, -1]) bits.push(lace(hole(ROWS[i], m), hole(y, -m), m > 0 === (i % 2 === 0) ? 0.0175 : 0.0095)); });
    for (const y of ROWS) for (const m of [1, -1]) { const q = on(...hole(y, m), 0.0015), place = standing(q.p, q.n); gold.push(moved(paint(tube(Array.from({ length: 20 }, (_, i) => V(0.0165 * Math.cos((i / 20) * TAU), 0.0165 * Math.sin((i / 20) * TAU), 0)), { closed: true, a: 0.005 * flat(y), b: 0.0055, seg: 24, round: 8, mid: [0, 0, -9] }), GOLD, { fine: 0.3 }), place)); bits.push(moved(paint(cushion((t) => [0.014 * Math.cos(t * TAU), 0.014 * Math.sin(t * TAU)], 0.001, { around: 16, rings: 2, back: 0 }), ROSE, { fine: 0.3 }), place)); }
    const KNOT = 0.804, knot = on(KNOT, 0, 0.02), bow = standing(knot.p, knot.n);
    for (const m of [1, -1]) {
      const low = hole(ROWS[0], m); bits.push(lace(low, [KNOT, 0], 0.016));
      bits.push(moved(paint(cushion((t) => { const x = 0.5 + 0.5 * Math.cos(t * TAU); return [m * 0.07 * x, 0.034 * Math.sin(t * TAU) * (0.3 + 0.7 * x) + 0.012 * x]; }, 0.016, { around: 30, rings: 5 }), PINK, { fine: 0.6 }), bow));
      bits.push(paint(tube(even([[0, 0], [0.018, 0.012], [0.036, 0.022], [0.056, 0.032]].map(([d, z], i) => on(KNOT - d, z * m, 0.024 + 0.005 * i).p), 1), { a: 0.005, b: 0.011, seg: 12, round: 8, mid: [-0.4, KNOT, 0] }), PINK, { fine: 0.6 }));
    }
    bits.push(moved(paint(cushion((t) => [0.016 * Math.cos(t * TAU), 0.018 * Math.sin(t * TAU)], 0.024, { around: 24, rings: 4 }), ROSE, { fine: 0.5 }), bow));
    return { GoldenMaidenTop_Cloth: { ...CLOTH, shapes: [s] }, GoldenMaidenTop_Trim: { ...CLOTH, size: 1024, shapes: [...trims, ...bits] }, GoldenMaidenTop_Gold: { ...METAL, shapes: gold } };
  }, morphs: { PantsOn_Fit: (p) => { const k = 0.04 * smooth(0.78, 0.56, p.y) * (1 - smooth(0.46, 0.52, Math.abs(p.z))); return V(p.x - 0.22, 0, p.z).normalize().multiplyScalar(k); },
    // Some skirts are cut very close at the waist: under them the top lies flat on the skin.
    TightSkirtOn_Fit: (p) => { const d = V(p.x - C, 0, p.z), r = d.length(), skin = body.torso([C, p.y, 0], d)?.d; return skin === undefined || Math.abs(p.z) > 0.47 ? V(0, 0, 0) : d.normalize().multiplyScalar(-0.7 * clamp(r - skin, 0, 0.08) * (1 - smooth(0.655, 0.7, p.y))); } } },

  "golden-maiden-arm-guards": { slot: "gloves", node: "GoldenMaidenArmGuards", make() {
    const gold = [], lining = [], gems = [], N = 60;
    for (const s of [1, -1]) {
      const m = ARMS[s], rows = Array.from({ length: 13 }, (_, i) => 0.06 + i * 0.015).map((t) => ({ t, ...m.ring(t, 0, N) }));
      const x = V(1, 0, 0).addScaledVector(m.d, -m.d.x).normalize(), z = x.clone().cross(m.d), dir = (u) => x.clone().multiplyScalar(Math.cos(u * TAU)).addScaledVector(z, Math.sin(u * TAU)), away = V(0.25, 0.55, s * 0.8).addScaledVector(m.d, -V(0.25, 0.55, s * 0.8).dot(m.d)).normalize();
      const far = (u, t) => { const i = clamp((t - rows[0].t) / 0.015, 0, rows.length - 1.001), a = Math.floor(i), f = (((u % 1) + 1) % 1) * N, b = Math.floor(f), g = (r, k) => r.line[k % N].distanceTo(r.c); return lerp(lerp(g(rows[a], b), g(rows[a], b + 1), f - b), lerp(g(rows[a + 1], b), g(rows[a + 1], b + 1), f - b), i - a); };
      const widest = (u, t) => Math.max(far(u, t), far(u, t + 0.03), far(u, t - 0.03));
      // Above it opens like a cup with a point on the outer side, below it closes softly round the wrist.
      const top = (u) => 0.105 - 0.045 * Math.max(0, dir(u).dot(away)) ** 3, LOW = 0.232;
      const at = (u, v, off = 0) => { const t = lerp(top(u), LOW, v), r = widest(u, t) + 0.017 + 0.045 * (1 - v) ** 2.2 + 0.014 * smooth(0.72, 1, v) + off; return m.a.clone().addScaledVector(m.d, t).addScaledVector(dir(u), r); };
      const middle = (p) => m.a.clone().addScaledVector(m.d, m.down(p));
      gold.push(outside(paint(sheet((u, v) => at(u, v), N, 14, { wide: 1.2, high: 0.18, seam: true }), GOLD, { fine: 0.4 }), middle));
      lining.push(outside(paint(sheet((u, v) => at(u, v * 0.7, -0.008), N, 8, { wide: 1.2, high: 0.1, seam: true }), PINK, { fine: 0.4 }), middle));
      const loop = (v, off) => Array.from({ length: N }, (_, i) => at(i / N, v, off));
      gold.push(paint(tube(loop(0, -0.003), { closed: true, a: 0.0105, seg: 90, round: 8 }), PALE, { fine: 0.3 }), paint(tube(loop(1, -0.003), { closed: true, a: 0.0105, seg: 90, round: 8 }), PALE, { fine: 0.3 }), paint(tube(loop(0.55, 0.002), { closed: true, a: 0.006, seg: 90, round: 6 }), PALE, { fine: 0.3 }));
      let best = 0; for (let i = 0; i < 200; i++) if (dir(i / 200).dot(away) > dir(best).dot(away)) best = i / 200;
      const p = at(best, 0.36, 0.01), n = at(best, 0.36, 0.05).sub(p).addScaledVector(m.d, -0.012).normalize(), place = standing(p, n, { up: m.d.clone().negate() }), [setting, stone] = gem(0.05, place);
      gold.push(setting); gems.push(stone);
      for (const k of [1, -1]) gold.push(moved(paint(cushion((t) => { const a = t * TAU; return [k * (0.052 + 0.034 * Math.cos(a)), 0.014 + 0.017 * Math.sin(a) + 0.012 * Math.cos(a)]; }, 0.012, { around: 24, rings: 3 }), PALE, { fine: 0.3 }), place.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0.004, -0.002))));
    }
    return { GoldenMaidenArmGuards_Gold: { ...METAL, shapes: gold }, GoldenMaidenArmGuards_Lining: { ...CLOTH, size: 128, shapes: lining }, GoldenMaidenArmGuards_Gems: { ...GEMS, size: 128, shapes: gems } };
  }, whole: 0.16, morphs: Object.fromEntries(ARM_PARTS.map((name, i) => [name, (p) => { const m = FRAMES[p.z > 0 ? 1 : -1]; return armWay(m, p).multiplyScalar(0.1 * armShares(m, p)[i]); }])) },

  "golden-maiden-belt": { slot: "belt", node: "GoldenMaidenBelt", make() {
    // It lies close on the skin; the morphs make room for whatever is worn under it (measure_room.mjs).
    const HANG = 0.607, YS = Array.from({ length: 9 }, (_, i) => 0.47 + 0.03 * i), layers = YS.map((y) => ring(torsoAt(y), { soft: 3 }));
    const skin = (t, y) => { const x = clamp((y - YS[0]) / 0.03, 0, YS.length - 1.001), i = Math.floor(x); return lerp(layers[i](t), layers[i + 1](t), x - i); }, on = (t, y, off) => { const r = skin(t, y) + off; return V(C + r * Math.cos(t), y, r * Math.sin(t)); };
    const height = (t) => 0.645 + 0.012 * Math.cos(t), line = Array.from({ length: 72 }, (_, i) => on((i / 72) * TAU, height((i / 72) * TAU), 0.016));
    const band = ribbon(line, { closed: true, a: 0.012, b: 0.04, mid: [C, 0.645, 0], seg: 130 }), P = band.g.attributes.position; // leans with the body
    for (let i = 0; i < P.count; i++) { const x = P.getX(i) - C, y = P.getY(i), z = P.getZ(i), t = Math.atan2(z, x), r = Math.hypot(x, z) + skin(t, y) - skin(t, height(t)); P.setXYZ(i, C + r * Math.cos(t), y, r * Math.sin(t)); }
    const bands = [band], gold = [], gems = [];
    const front = line[0].clone().add(V(0.016, 0, 0)), [setting, stone] = gem(0.098, standing(front, [1, 0.06, 0])); gold.push(setting); gems.push(stone);
    for (const s of [1, -1]) gold.push(moved(paint(cushion((t) => { const a = t * TAU; return [s * (0.105 + 0.05 * Math.cos(a)), 0.02 + 0.024 * Math.sin(a) + 0.02 * Math.cos(a)]; }, 0.018, { around: 30, rings: 4 }), PALE, { fine: 0.3 }), standing(line[0].clone().add(V(0.012, 0, 0)), [1, 0.06, 0])));
    // Short bead chains hang from golden studs on the belt and lie on the hips. None at the back, where the tail is.
    const rim = (t) => on(t, HANG + 0.012 * Math.cos(t), 0.022); // the lower edge of the belt
    for (const s of [1, -1]) {
      const studs = [0.4, 1.08, 1.8, 2.55].map((t) => t * s);
      for (let k = 0; k < 3; k++) {
        const deep = [0.052, 0.05, 0.045][k], at = (u) => { const t = lerp(studs[k], studs[k + 1], u), low = 4 * u * (1 - u), p = rim(t), q = on(t, p.y - deep * low, 0.015); return p.lerp(q, smooth(0, 0.35, low)).setY(q.y); }, path = new THREE.CatmullRomCurve3(Array.from({ length: 25 }, (_, i) => at(i / 24))), beads = Math.round(path.getLength() / 0.0285);
        gold.push(paint(tube(path.getPoints(24), { a: 0.0045, seg: 26, round: 5, caps: false }), GOLD, { fine: 0.2 }));
        for (let i = 1; i < beads; i++) gold.push(ball(path.getPointAt(i / beads), i * 2 === beads || (beads % 2 && Math.abs(i * 2 - beads) === 1) ? 0.0175 : 0.0125, Math.abs(i * 2 - beads) < 2 ? PALE : GOLD, 1));
      }
      for (const t of studs) gold.push(ball(rim(t), 0.0185, PALE, 2));
      // A star on one side and a heart on the other hang from the second stud.
      const t = studs[1], p = rim(t), n = way(t), q = on(t, 0.532, 0.02); gold.push(paint(tube([p, p.clone().lerp(q, 0.55)], { a: 0.0055, seg: 5, round: 6 }), GOLD, { fine: 0.3 }));
      if (s < 0) gold.push(star(0.047, 0.02, standing(q, n), GOLD)); else { const [a, b] = gem(0.043, standing(q, n)); gold.push(a); gems.push(b); }
    }
    return { GoldenMaidenBelt_Band: { ...CLOTH, size: 1024, rough: 0.55, shapes: bands }, GoldenMaidenBelt_Gold: { ...METAL, shapes: gold }, GoldenMaidenBelt_Gems: { ...GEMS, size: 128, shapes: gems } };
  }, whole: 0.22, morphs: Object.fromEntries(BELT_PARTS.map((name, i) => [name, (p) => beltWay(p).multiplyScalar(0.1 * beltShares(p)[i])])) },

  "golden-maiden-boots": { slot: "shoes", node: "GoldenMaidenBoots", make() {
    const fabric = [], gold = [], gems = [], cuffs = [];
    for (const s of [1, -1]) {
      const place = new THREE.Matrix4().makeTranslation(0.265, 0, s * 0.272).multiply(new THREE.Matrix4().makeRotationY(s * -0.07)), HIGH = 0.195;
      const sole = (t) => { const c = Math.cos(t), n = Math.sin(t); return [0.075 + Math.sign(c) * Math.abs(c) ** 0.8 * 0.332, Math.sign(n) * Math.abs(n) ** 0.9 * 0.226 * (1 + 0.06 * c)]; }, ankle = (t) => [-0.003 + Math.cos(t) * 0.262, Math.sin(t) * 0.236];
      const at = (t, v, off = 0) => { const a = sole(t), b = ankle(t), w = clamp(v) ** 2.1, more = Math.sin(Math.PI * Math.min(1, v * 1.15)) * 0.022 + off, x = a[0] + (b[0] - a[0]) * w, z = a[1] + (b[1] - a[1]) * w, d = Math.hypot(x - 0.03, z); return V(x + ((x - 0.03) / d) * more, 0.05 + HIGH * v ** 0.82, z + (z / d) * more); };
      const put = (list, q) => { for (const x of Array.isArray(q) ? q : [q]) list.push(moved(x, place)); }, mid = (p) => V(0.03, p.y, 0), inner = (t) => smooth(0.2, 0.9, -Math.sin(t) * s); // 1 towards the other leg
      const facing = (t, v) => { const n = at(t + 0.02, v).sub(at(t - 0.02, v)).cross(at(t, v + 0.02).sub(at(t, v - 0.02))).normalize(); return n.dot(at(t, v).sub(V(0.03, 0.05, 0))) < 0 ? n.negate() : n; };
      const print = charms([["winged-heart", at(s * 1.45, 0.34), facing(s * 1.45, 0.34), 0.17, 0], ["star", at(s * 0.72, 0.24), facing(s * 0.72, 0.24), 0.075, 0.2], ["flower", at(s * 2.3, 0.3), facing(s * 2.3, 0.3), 0.075, -0.2], ["flower", at(-s * 0.85, 0.22), facing(-s * 0.85, 0.22), 0.07, 0.2]]);
      put(fabric, outside(paint(sheet((u, v) => at(u * TAU + Math.PI, v), 80, 16, { wide: 1.75, high: 0.3, seam: true }), (p) => print(p, cloth(IVORY, 0.03)(p)), { relief: weave }), mid));
      put(fabric, paint(moved(cushion((t) => sole(t * TAU), 0.03, { back: 0.02, around: 40, rings: 3 }), new THREE.Matrix4().makeTranslation(0, 0.045, 0).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2))), HONEY, { fine: 0.2 }));
      put(fabric, paint(tube(Array.from({ length: 60 }, (_, i) => { const q = sole((i / 60) * TAU); return V(0.075 + (q[0] - 0.075) * 1.015, 0.036, q[1] * 1.02); }), { closed: true, a: 0.024, b: 0.034, mid: [0.075, 0.036, 0], seg: 90, round: 10, flat: 3 }), (p) => shade(HONEY, 0.94 + 0.1 * cloudy(p, 20)), { fine: 0.5 }));
      // Golden plate on the instep with a soft point, a golden toe line, and the turned-down cuff with stars.
      const plate = (u, v) => { const w = lerp(0.95, 0.62, v), t = (u * 2 - 1) * w, low = 0.3 - 0.13 * (1 - Math.abs(u * 2 - 1)) ** 1.3; return at(t, lerp(low, 0.8, v), 0.016 + 0.012 * Math.sin(Math.PI * u) * (1 - v)); };
      put(gold, outside(paint(sheet(plate, 24, 10, { wide: 0.5, high: 0.2 }), GOLD, { fine: 0.4 }), mid));
      const rim = [...Array.from({ length: 13 }, (_, i) => plate(0, 1 - i / 12)), ...Array.from({ length: 23 }, (_, i) => plate((i + 1) / 24, 0)), ...Array.from({ length: 13 }, (_, i) => plate(1, i / 12))]; put(gold, paint(tube(rim, { a: 0.009, seg: 70, round: 7 }), PALE, { fine: 0.3 }));
      { const p = plate(0.5, 0.36), n = plate(0.55, 0.36).sub(plate(0.45, 0.36)).cross(plate(0.5, 0.42).sub(plate(0.5, 0.3))).normalize(); if (n.x < 0) n.negate(); const [a, b] = gem(0.05, standing(p.clone().addScaledVector(n, 0.004), n)); put(gold, a); put(gems, b); }
      const turned = (u, v) => { const t = u * TAU, y = 1.02 - 0.46 * v, off = (0.014 + 0.03 * Math.sin(Math.PI * clamp(0.12 + v * 0.75)) ** 0.8) * (1 - 0.6 * inner(t)); return at(t, Math.min(1, y), off).add(V(0, Math.max(0, y - 1) * HIGH, 0)); };
      put(cuffs, outside(scallops("stars", turned, 12, { wide: 1.7, high: 0.12, through: PALE }), mid));
      put(cuffs, paint(tube(Array.from({ length: 48 }, (_, i) => turned(i / 48, 0).lerp(at((i / 48) * TAU, 1, 0.004), 0.5)), { closed: true, a: 0.012, seg: 80, round: 8, mid: [0.03, 0.2, 0] }), IVORY, { fine: 0.4 }));
    }
    return { GoldenMaidenBoots_Cloth: { ...CLOTH, size: 1024, rough: 0.55, coat: 0.2, shapes: fabric }, GoldenMaidenBoots_Cuffs: { ...CLOTH, size: 1024, shapes: cuffs }, GoldenMaidenBoots_Gold: { ...METAL, shapes: gold }, GoldenMaidenBoots_Gems: { ...GEMS, size: 128, shapes: gems } };
  } },

  "golden-maiden-cape": { slot: "scarf", node: "GoldenMaidenCape", make() {
    // The small cape over the shoulders: how far the body and the arms reach out, seen from outside, per height; the cloth hangs from the widest place above it.
    const YS = Array.from({ length: 30 }, (_, i) => 0.985 - i * 0.0185), out = YS.map((y) => ring((t) => { const h = body.hit(V(C, y, 0).addScaledVector(way(t), 2), way(t).negate()); const d = h ? 2 - h.d : null, inside = torsoAt(y)(t); if (y > 0.93 && inside !== undefined) return Math.min(inside, 0.42); return d !== null && d > 0 && d < 0.95 ? d : inside; }, { soft: 5 }));
    const neck = neckline(0.03, 10, -0.05, 0.2), neckAt = ring((t) => { let best = neck[0], near = 9; for (const p of neck) { const a = Math.atan2(p.z, p.x - C), e = Math.abs(Math.atan2(Math.sin(a - t), Math.cos(a - t))); if (e < near) { near = e; best = p; } } return Math.hypot(best.x - C, best.z); }, { soft: 4 }), neckY = ring((t) => 0.985 + 0.03 * smooth(0.5, 1, Math.abs(Math.sin(t))), { soft: 2 });
    const lowest = (t) => { const a = Math.abs(Math.atan2(Math.sin(t), Math.cos(t))); return 0.908 - 0.146 * (1 - smooth(0.42, 0.95, a)) - 0.028 * smooth(1.9, 2.6, a); }; // short over the arms, so it stays clear of sleeves and arm guards
    const profile = new Map(), NV = 22, NU = 130;
    const lineFor = (t) => {
      const pts = [[neckAt(t), neckY(t)]]; let r = neckAt(t);
      for (let i = 1; i < YS.length; i++) { r = Math.max(r + 0.0015, out[i](t) + 0.05); pts.push([r, YS[i]]); }
      for (let k = 0; k < 10; k++) for (let i = 1; i < pts.length - 1; i++) pts[i][0] = Math.max(out[Math.min(i, YS.length - 1)](t) + 0.04, (pts[i - 1][0] + 2 * pts[i][0] + pts[i + 1][0]) / 4);
      const low = lowest(t), cut = pts.filter((p) => p[1] > low); cut.push([pts.find((p) => p[1] <= low)?.[0] ?? r, low]);
      const far = [0]; for (let i = 1; i < cut.length; i++) far.push(far[i - 1] + Math.hypot(cut[i][0] - cut[i - 1][0], cut[i][1] - cut[i - 1][1]));
      return Array.from({ length: NV + 1 }, (_, j) => { const d = (j / NV) * far.at(-1); let i = 1; while (i < far.length - 1 && far[i] < d) i++; const f = (d - far[i - 1]) / (far[i] - far[i - 1] || 1); return [lerp(cut[i - 1][0], cut[i][0], f), lerp(cut[i - 1][1], cut[i][1], f), far.at(-1)]; });
    };
    for (let i = 0; i <= NU; i++) profile.set(i, lineFor((i / NU) * TAU));
    const at = (t, v, off = 0) => { const x = ((t / TAU) % 1 + 1) % 1 * NU, i = Math.floor(x), f = x - i, y = clamp(v) * NV, j = Math.min(NV - 1, Math.floor(y)), g = y - j, pick = (k) => lerp(lerp(profile.get(i)[j][k], profile.get(i)[j + 1][k], g), lerp(profile.get(i + 1)[j][k], profile.get(i + 1)[j + 1][k], g), f);
      const fold = 0.012 * Math.cos(11 * t + 0.6) * smooth(0.3, 1, v), more = v > 1 ? v - 1 : 0, behind = 0.024 * smooth(1.9, 2.5, Math.abs(Math.atan2(Math.sin(t), Math.cos(t)))) * smooth(0.25, 0.9, v) /* stays over the long cape when the back bends */, r = pick(0) + fold + 0.012 * v * v + behind + off, h = pick(1) - more * pick(2); return V(C + r * Math.cos(t), h, r * Math.sin(t)); };
    const normal = (f) => (a, b) => { const n = f(a + 0.03, b).sub(f(a - 0.03, b)).cross(f(a, Math.min(1, b + 0.04)).sub(f(a, b - 0.04))).normalize(), p = f(a, b); return n.dot(V(p.x - C, 0.2, p.z)) < 0 ? n.negate() : n; }, facing = normal(at);
    const open = (v) => 0.1 + 0.36 * v ** 0.8, turn = (u, v) => lerp(open(v), TAU - open(v), u);
    const list = []; for (const [t, v, name, size] of [[0.62, 0.62, "crown", 0.085], [1.28, 0.55, "flower", 0.07], [1.95, 0.55, "star", 0.065], [2.6, 0.55, "flower", 0.06]]) for (const m of [1, -1]) list.push([name, m * t, v, size, m * 0.15]);
    const print = charms(list.map(([name, t, v, size, w]) => [name, at(t, v), facing(t, v), size, w])), above = (p) => V(C, p.y - 0.3, 0);
    const fabric = [outside(paint(sheet((u, v) => at(turn(u, 0.95 * v), 0.95 * v), 170, 22, { wide: 3.2, high: 0.4 }), (p) => print(p, cloth(IVORY, 0.03)(p)), { relief: weave }), above)], trims = [], gold = [], gems = [];
    trims.push(outside(scallops("stars", (u, v) => at(turn(u, 1), 0.84 + 0.3 * v, 0.012), 30, { wide: 3.6, high: 0.11, through: PALE }), above));
    for (const m of [1, -1]) trims.push(ribbon(Array.from({ length: 16 }, (_, i) => { const v = 0.06 + (i / 15) * 0.92; return at(m * open(v), v, 0.006); }), { b: 0.022, a: 0.009, mid: [C - 0.3, 0.6, 0], seg: 50, side: m }));
    fabric.push(paint(tube(Array.from({ length: 64 }, (_, i) => at((i / 64) * TAU, 0, 0.028).add(V(0, 0.002, 0))), { closed: true, a: 0.036, b: 0.05, mid: [C, 0.97, 0], seg: 110, round: 14, ridge: (t) => 0.05 * Math.cos(t * TAU * 14) }), cloth(IVORY, 0.03), { relief: weave }));
    const p = at(0, 0.03, 0.085), [a, b] = gem(0.082, standing(p, [1, 0.25, 0])); gold.push(a); gems.push(b);
    for (const m of [1, -1]) gold.push(moved(paint(cushion((t) => { const w = t * TAU; return [m * (0.09 + 0.044 * Math.cos(w)), 0.02 + 0.021 * Math.sin(w) + 0.017 * Math.cos(w)]; }, 0.016, { around: 30, rings: 4 }), PALE, { fine: 0.3 }), standing(p.clone().add(V(-0.004, 0, 0)), [1, 0.25, 0])));
    // The long cape under it hangs free behind the back and swings; between its two points there is room for the tail.
    const spots = [["winged-heart", 0, 0.585, 0.2], ["sun", 0.56, 0.44, 0.1, 0.1], ["sun", -0.56, 0.44, 0.1, -0.1], ["star", 0.48, 0.7, 0.06, 0.2], ["star", -0.48, 0.7, 0.06, -0.2], ["crown", 0.76, 0.74, 0.09, 0.1], ["crown", -0.76, 0.74, 0.09, -0.1], ["flower", 0.86, 0.36, 0.055], ["flower", -0.86, 0.36, 0.055]];
    const drawn = charms(spots.map(([name, x, v, size, w]) => [name, long(x, v), normal(long)(x, v), size, w])), shown = (q) => V(C, q.y, 0);
    const back = [outside(paint(sheet((u, v) => long(2 * u - 1, v), 96, 30, { wide: 1.1, high: 0.5 }), (q) => drawn(q, cloth(IVORY, 0.03)(q)), { relief: weave }), shown)];
    const HEM = Array.from({ length: 201 }, (_, i) => long(i / 100 - 1, 1)), far = [0]; for (let i = 1; i < HEM.length; i++) far.push(far[i - 1] + HEM[i].distanceTo(HEM[i - 1]));
    const along = (u) => { const d = clamp(u) * far.at(-1); let i = 1; while (i < far.length - 1 && far[i] < d) i++; return (i - 1 + (d - far[i - 1]) / (far[i] - far[i - 1])) / 100 - 1; };
    const edge = [outside(scallops("stars", (u, v) => { const x = along(u), q = long(x, 1, 0.006), up = long(x, 0.97, 0.006).sub(q).normalize(), side = long(Math.min(1, x + 0.02), 1).sub(long(Math.max(-1, x - 0.02), 1)).normalize(); up.addScaledVector(side, -up.dot(side)).normalize(); return q.addScaledVector(up, 0.028 - 0.056 * v); }, 24, { wide: 1.5, high: 0.09, through: PALE }), shown)];
    for (const m of [1, -1]) edge.push(ribbon(Array.from({ length: 16 }, (_, i) => long(m, 0.1 + (i / 15) * 0.9, 0.004)), { b: 0.018, a: 0.008, mid: [C, 0.6, 0], seg: 46, side: -m }));
    return { GoldenMaidenCape_Cloth: { ...CLOTH, size: 1024, shapes: fabric }, GoldenMaidenCape_Trim: { ...CLOTH, size: 1024, shapes: trims }, GoldenMaidenCape_Gold: { ...METAL, shapes: gold }, GoldenMaidenCape_Gems: { ...GEMS, size: 128, shapes: gems }, GoldenMaidenCape_Long: { ...CLOTH, size: 1024, shapes: back }, GoldenMaidenCape_LongTrim: { ...CLOTH, size: 1024, shapes: edge } };
  }, morphs: {
    ShirtOn_Fit: (p, long) => outwards(0.032)(p).multiplyScalar(long ? smooth(0.62, 0.8, p.y) * 0.8 : 1).add(V(0, 0.02, 0).multiplyScalar(long ? 0 : smooth(0.3, 0.5, Math.abs(p.z)))),
    BulkyOn_Fit: (p, long) => outwards(0.04, 0.02)(p).multiplyScalar(long ? smooth(0.62, 0.8, p.y) : 1),
    CollarOn_Fit: (p, long) => (long ? outwards(0.03)(p).multiplyScalar(smooth(0.72, 0.86, p.y)) : outwards(0.038 + 0.014 * smooth(0.78, 0.92, p.y), 0.012)(p).add(V(0, 0.04, Math.sign(p.z) * 0.02).multiplyScalar(smooth(0.3, 0.5, Math.abs(p.z))))),
    BackpackOn_Fit: (p, long) => V((long ? 0.05 : 0.03) * smooth(-0.02, -0.18, p.x) * smooth(0.52, 0.6, p.y) * (1 - smooth(0.26, 0.42, Math.abs(p.z))), 0, 0), // the back lies flat under a bag or the shield
    // The long cape makes room for skirts, coats and belts, just like the Golden Heart Belt.
    ...Object.fromEntries(BELT_PARTS.slice(1).filter((name) => name !== "HipsFront_Room").map((name) => [name, (p, long) => (long ? beltWay(p).multiplyScalar(0.1 * beltShares(p)[BELT_PARTS.indexOf(name)] * smooth(0.84, 0.66, p.y)) : V(0, 0, 0))])),
    // And all of it lifts over collars, bows and studs of the clothes below (measured by measure_room.mjs).
    ...Object.fromEntries(CAPE_PARTS.map((name, i) => [name, (p) => capeWay(p).multiplyScalar(0.1 * capeShares(p)[i])])),
  },
    whole: 0.4, // the brooch moves as one piece
    swing: { name: "Cape", parts: /_Long/, bone: "Bone_009", lines: [-0.72, -0.24, 0.24, 0.72].map((x) => Array.from({ length: 9 }, (_, i) => long(x, 0.3 + (i / 8) * 0.7))), across: (p) => { const x = Math.atan2(p.z, C - p.x) / wideAt(p.y); return (x + 0.72) / 0.48; }, settings: { inward: 0, maxAngle: 0.2, stiffness: 60, boost: 1.8, tailRoom: -0.03 } } },

  "golden-maiden-shield": { slot: "bag", node: "GoldenMaidenShield", make() {
    const place = standing([-0.285, 0.875, 0], [-1, -0.12, 0]), R = 0.285, TALL = 1.06, front = [], gold = [], bits = [], put = (list, q) => { for (const x of Array.isArray(q) ? q : [q]) list.push(moved(x, place)); };
    const oval = (r) => (t) => [r * Math.cos(t * TAU), r * TALL * Math.sin(t * TAU)], dome = cushion(oval(R), 0.055, { back: 0.35, p: 2, around: 90, rings: 12 }), half = SHIELD.w / 2;
    put(front, paint(dome, (p, x, y) => (x > R * 1.02 ? PINK : look(SHIELD, half + (x / R) * half * 0.93, SHIELD.h / 2 - (y / (R * TALL)) * half * 0.93).slice(0, 3))));
    put(gold, paint(tube(Array.from({ length: 80 }, (_, i) => [...oval(R)(i / 80), 0.004]), { closed: true, a: 0.032, b: 0.034, mid: [0, 0, 0.004], seg: 130, round: 12 }), GOLD, { fine: 0.3 }));
    for (let i = 0; i < 8; i++) { const [x, y] = oval(R)((i + 0.5) / 8); put(gold, ball([x, y, 0.034], 0.017, PALE)); }
    { const [x, y] = oval(R)(0.25), w = new THREE.Matrix4().makeTranslation(x, y + 0.012, 0.03); const [a, b] = gem(0.055, w); put(gold, a); put(front, b); }
    // Two soft straps over the shoulders, like on a backpack.
    for (const s of [1, -1]) {
      const line = [], over = (t) => s * (0.2 - 0.07 * smooth(2.4, 3.1, t) + 0.25 * Math.sin(clamp((t + 0.25) / 3.6) * Math.PI) ** 1.5);
      for (let t = Math.PI * 0.98; t > -0.36; t -= 0.16) { const q = body.hit([0.22, 0.76, over(t)], [Math.cos(t), Math.sin(t) * 0.95, 0], 0.022); if (q && q.p.y < 1.05) line.push(q.p); }
      const front = line.at(-1), w0 = Math.abs(Math.atan2(front.z, front.x - 0.22));
      for (let w = w0 + 0.2; w < 3.08; w += 0.16) { const k = (w - w0) / (3.08 - w0), q = body.torso([0.22, front.y - 0.06 * Math.sin(Math.min(1, k * 2) * Math.PI * 0.5) + (0.8 - front.y) * smooth(0.35, 1, k), 0], [Math.cos(w), 0, s * Math.sin(w)], 0.022); if (q) line.push(q.p); }
      for (let k = 0; k < 3; k++) for (let j = 1; j < line.length - 1; j++) line[j].lerp(line[j - 1].clone().add(line[j + 1]).multiplyScalar(0.5), 0.35);
      bits.push(ribbon(line, { a: 0.011, b: 0.027, mid: [0.22, 0.76, s * 0.12], seg: 110 }));
    }
    return { GoldenMaidenShield_Front: { size: 1024, quality: 90, rough: 0.45, coat: 0.35, shapes: front }, GoldenMaidenShield_Gold: { ...METAL, shapes: gold }, GoldenMaidenShield_Straps: { ...CLOTH, size: 1024, shapes: bits } };
  }, morphs: { ShirtOn_Fit: outwards(0.04, 0.025), BulkyOn_Fit: outwards(0.055, 0.045), BackOn_Fit: (p) => V(-0.05 * smooth(-0.1, -0.18, p.x), 0, 0) },
    // The shield itself is stiff and hangs from the back, only the straps bend with the body.
    swing: { name: "Shield", parts: /_(Front|Gold)$/, bone: "Bone_009", stiff: true, line: [V(-0.285, 0.875, 0), V(-0.285, 0.78, 0)], settings: { maxAngle: 0, tailRoom: -1, tailRide: 0.001 } } },

};

// ---- hair
const HEAD = { x: 0.25, y: 1.35, r: [0.515, 0.52, 0.59] }; // the round head all six share: middle and size
const DEG = 180 / Math.PI, HAIR = [ink("#e08a22"), ink("#ffb232"), ink("#ffcb58")]; // deep between the locks, the hair itself, the ends
/** Where a point is on the head: angle from the front (left and right), height above the middle, both in degrees. */
const onHead = (p) => { const x = (p.x - HEAD.x) / HEAD.r[0], y = (p.y - HEAD.y) / HEAD.r[1], z = p.z / HEAD.r[2]; return { side: Math.atan2(z, x) * DEG, high: Math.atan2(y, Math.hypot(x, z)) * DEG }; };
const headAt = (side, high, off = 0) => { const a = side / DEG, b = high / DEG, d = V(Math.cos(b) * Math.cos(a), Math.sin(b), Math.cos(b) * Math.sin(a)), r = 1 / Math.hypot(d.x / HEAD.r[0], d.y / HEAD.r[1], d.z / HEAD.r[2]); return V(HEAD.x, HEAD.y, 0).addScaledVector(d, r + off); };
/** How low the hair may hang: a fringe above the eyes, locks beside the face, short at the back. */
const hairEnd = (side) => { const a = Math.abs(side); return lerp(20, -37, smooth(56, 74, a)) - 3 * smooth(74, 100, a) * (1 - smooth(100, 140, a)); };
const hairPaint = (p, deep) => {
  const { side, high } = onHead(p), fine = noise(side * 0.75, high * 0.035, 3) * 0.6 + noise(side * 2.1, high * 0.06, 9) * 0.4, end = hairEnd(side), tip = 1 - smooth(0, 0.42, (high - end) / (90 - end));
  let c = mix(HAIR[1], HAIR[2], 0.75 * tip ** 1.3); c = mix(c, HAIR[0], clamp(-deep) * 0.85 + 0.22 * smooth(0.62, 0.3, fine));
  const band = smooth(9, 2, Math.abs(high - 47 - 9 * (noise(side * 0.16, 1, 5) - 0.5))) * smooth(0.36, 0.62, fine) * smooth(-0.35, 0.15, deep); // the soft ring of light
  return mix(c, ink("#ffe28a"), 0.6 * band);
};
/** The outfit's own hair, laid round this head: the locks keep their thickness, the hair between them hugs the head. */
function hairCap() {
  const file = fs.readFileSync(path.join(REPO, "art/wardrobe_shapes/golden-maiden-hair.bin")), n = file.readUInt32LE(0), m = file.readUInt32LE(4), P = new Float32Array(file.buffer.slice(file.byteOffset + 8, file.byteOffset + 8 + 12 * n)), T = new Uint16Array(file.buffer.slice(file.byteOffset + 8 + 12 * n, file.byteOffset + 8 + 12 * n + 6 * m));
  const IN = [0.147, 0.146, 0.134], at = [], low = Array.from({ length: 36 }, () => []);
  for (let i = 0; i < n; i++) { const d = V(-(P[3 * i + 1] - 0.053), P[3 * i + 2] - 0.79, -P[3 * i]), r = d.length(); d.multiplyScalar(1 / r); const inner = 1 / Math.hypot(d.x / IN[0], d.y / IN[1], d.z / IN[2]), side = Math.atan2(d.z, d.x) * DEG, high = Math.asin(d.y) * DEG; at.push({ side, high, thick: clamp(r - inner, 0, 0.062), drop: P[3 * i + 2] < 0.665 || (P[3 * i] > 0.05 && P[3 * i + 2] < 0.72 && r > 0.2) }); }
  for (const q of at) if (!q.drop) low[Math.floor(((q.side + 360) % 360) / 10)].push(q.high);
  const start = ring((t) => { const l = low[Math.floor((t * DEG) / 10) % 36].sort((a, b) => a - b); return l.length > 20 ? l[Math.floor(l.length * 0.03)] : undefined; }, { n: 36, soft: 1 });
  let tri = []; for (let i = 0; i < T.length; i += 3) if (![0, 1, 2].some((k) => at[T[i + k]].drop)) tri.push([T[i], T[i + 1], T[i + 2]]);
  // How far a lock stands out from the hair around it.
  const near = at.map(() => new Set()); for (const [a, b, c] of tri) for (const [x, y] of [[a, b], [b, c], [c, a]]) { near[x].add(y); near[y].add(x); }
  let mean = at.map((q) => q.thick); for (let k = 0; k < 14; k++) mean = mean.map((x, i) => { let s = x, c = 1; for (const j of near[i]) { s += mean[j]; c++; } return s / c; });
  let pos = at.map((q) => { const e0 = start(q.side / DEG), e1 = hairEnd(q.side); const h = 90 - (90 - q.high) * ((90 - e1) / (90 - e0)); return headAt(q.side, h < e1 ? e1 - 5 * Math.tanh((e1 - h) / 14) : h, 0.014 + 1.75 * q.thick); });
  for (let k = 0; k < 2; k++) pos = pos.map((p, i) => { if (near[i].size < 3) return p; const s = V(0, 0, 0); for (const j of near[i]) s.add(pos[j]); return p.clone().lerp(s.multiplyScalar(1 / near[i].size), 0.3); });
  // What looks towards the head is never seen.
  const e = V(0, 0, 0), f = V(0, 0, 0), middle = V(HEAD.x, HEAD.y, 0), facing = (t) => e.subVectors(pos[t[1]], pos[t[0]]).cross(f.subVectors(pos[t[2]], pos[t[0]])).normalize().clone();
  { let sum = 0; for (const t of tri) sum += facing(t).dot(pos[t[0]].clone().sub(middle)); if (sum < 0) tri = tri.map(([a, b, c]) => [a, c, b]); }
  tri = tri.filter((t) => facing(t).dot(pos[t[0]].clone().sub(middle).normalize()) > -0.3);
  return mapped(pos, tri, at.map((q, i) => clamp((q.thick - mean[i]) / 0.006, -1, 1)));
}
/** A shape from loose points and triangles: cut into flat pieces that face one way each, so nothing is stretched on its picture. */
function mapped(pos, tri, value) {
  const WAYS = [V(1, 0, 0), V(-1, 0, 0), V(0, 0, 1), V(0, 0, -1), V(0, 1, 0), V(0, -1, 0)], N = pos.map(() => V(0, 0, 0)), e = V(0, 0, 0), f = V(0, 0, 0);
  for (const t of tri) { e.subVectors(pos[t[1]], pos[t[0]]).cross(f.subVectors(pos[t[2]], pos[t[0]])); for (const k of t) N[k].add(e); } for (const x of N) x.normalize();
  const face = tri.map((t) => N[t[0]].clone().add(N[t[1]]).add(N[t[2]]).normalize()), byEdge = new Map(), next = tri.map(() => []);
  tri.forEach((t, i) => { for (let k = 0; k < 3; k++) { const a = t[k], b = t[(k + 1) % 3], id = a < b ? a * 65536 + b : b * 65536 + a, o = byEdge.get(id); if (o === undefined) byEdge.set(id, i); else { next[i].push(o); next[o].push(i); } } });
  let chart = face.map((x) => WAYS.reduce((best, w, k) => (x.dot(w) > x.dot(WAYS[best]) ? k : best), 0));
  for (let k = 0; k < 6; k++) chart = chart.map((c, i) => { const count = [0, 0, 0, 0, 0, 0]; count[c] = 0.9; for (const j of next[i]) count[chart[j]]++; const best = count.indexOf(Math.max(...count)); return face[i].dot(WAYS[best]) > 0.1 ? best : c; });
  // Crumbs join a neighbour.
  for (let round = 0; round < 5; round++) { const seen = new Int32Array(tri.length).fill(-1), size = []; for (let s = 0; s < tri.length; s++) { if (seen[s] >= 0) continue; const id = size.length, todo = [s]; let c = 0; seen[s] = id; for (let i; (i = todo.pop()) !== undefined;) { c++; for (const j of next[i]) if (seen[j] < 0 && chart[j] === chart[s]) { seen[j] = id; todo.push(j); } } size.push(c); } const was = chart.slice(); chart = chart.map((c, i) => { if (size[seen[i]] > 40) return c; let best = c, most = size[seen[i]]; for (const j of next[i]) if (was[j] !== c && size[seen[j]] > most && face[i].dot(WAYS[was[j]]) > 0.05) { most = size[seen[j]]; best = was[j]; } return best; }); }
  const at = new Map(), P = [], U = [], A = [], index = [], n = [];
  tri.forEach((t, i) => { for (const k of t) { const id = k * 6 + chart[i]; if (!at.has(id)) { const p = pos[k], w = chart[i]; at.set(id, P.length / 3); P.push(p.x, p.y, p.z); n.push(N[k].x, N[k].y, N[k].z); U.push(...(w < 2 ? [p.z, p.y] : w < 4 ? [p.x, p.y] : [p.x, p.z])); A.push(value[k], 0); } index.push(at.get(id)); } });
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(n, 3)); g.setIndex(index);
  return { g, uv: Float32Array.from(U), pat: Float32Array.from(A) };
}
/** The braid starts behind the left ear and lies over the shoulder. The first place is inside the hair; it swings from the second on. */
const BRAID = [[0.0, 1.14, -0.555], [0.14, 1.03, -0.635], [0.36, 0.945, -0.635], [0.54, 0.86, -0.565], [0.63, 0.76, -0.49], [0.665, 0.66, -0.44]].map((p) => V(...p));
function braid() {
  const line = new THREE.CatmullRomCurve3(BRAID, false, "centripetal"), long = line.getLength(), locks = [], bits = [], gold = [], gems = [], frame = (t) => { const p = line.getPointAt(clamp(t)), T = line.getTangentAt(clamp(t)), O = p.clone().sub(V(0.12, p.y - 0.12, 0)); O.addScaledVector(T, -O.dot(T)).normalize(); return { p, T, O, S: T.clone().cross(O) }; };
  const TURNS = long / 0.215, slim = (t) => 1 - 0.34 * t;
  for (let k = 0; k < 3; k++) {
    const pts = Array.from({ length: 64 }, (_, i) => { const t = (i / 63) * 0.93, { p, O, S } = frame(t), w = t * TURNS * TAU + (k * TAU) / 3; return p.clone().addScaledVector(S, 0.047 * slim(t) * Math.sin(w)).addScaledVector(O, 0.021 * slim(t) * Math.sin(2 * w)); });
    locks.push(paint(tube(pts, { a: (t) => 0.037 * slim(t), b: (t) => 0.043 * slim(t), seg: 84, round: 12 }), (p, t, w) => { const line2 = noise(w * 16, t * 5, k * 7), edge = Math.abs(((w * 2) % 1) - 0.5) * 2; return mix(mix(HAIR[1], HAIR[2], 0.35 + 0.3 * t), HAIR[0], 0.5 * smooth(0.55, 0.25, line2) + 0.25 * smooth(0.7, 1, edge)); }));
  }
  const end = frame(0.945), tuft = frame(1);
  for (let i = -2; i <= 2; i++) { const a = end.p.clone().addScaledVector(end.S, i * 0.012), b = tuft.p.clone().addScaledVector(end.S, i * 0.03).addScaledVector(end.O, 0.012 - 0.004 * Math.abs(i)), c = tuft.p.clone().addScaledVector(end.T, 0.085 - 0.012 * Math.abs(i)).addScaledVector(end.S, i * 0.027); locks.push(paint(tube([a, b, c], { a: (t) => 0.024 * (1 - 0.75 * t ** 1.6), seg: 16, round: 9 }), (p, t, w) => mix(HAIR[2], HAIR[0], 0.45 * smooth(0.55, 0.25, noise(w * 12, t * 3, i))))); }
  // The bow: two soft loops, two ends and a golden heart.
  const place = standing(end.p.clone().addScaledVector(end.O, 0.034), end.O, { up: end.T.clone().negate(), scale: 1.05 });
  for (const m of [1, -1]) {
    bits.push(moved(paint(cushion((t) => { const a = t * TAU, r = 1 + 0.16 * Math.cos(2 * a); return [m * (0.068 + 0.06 * Math.cos(a) * r), 0.012 + 0.046 * Math.sin(a) * (0.72 + 0.34 * Math.cos(a)) + 0.012 * Math.cos(a)]; }, 0.03, { around: 40, rings: 6, back: 0.5 }), (p, x, y) => mix(ROSE, PINK, smooth(0.02, 0.09, Math.abs(((x + 1) % 0.27) - 0.0)) * 0.5 + 0.5 * smooth(-0.03, 0.03, y)), { fine: 0.7 }), place));
    bits.push(moved(paint(tube([[0, 0, 0.004], [m * 0.03, -0.045, 0.012], [m * 0.055, -0.1, 0.004]], { a: 0.007, b: (t) => 0.013 + 0.014 * t, mid: [0, 0, -1], seg: 14, round: 10, flat: 3 }), PINK, { fine: 0.6 }), place));
  }
  { const [a, b] = gem(0.034, place.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0.004, 0.026))); gold.push(a); gems.push(b); }
  return { locks, bits, gold, gems };
}
ITEMS["golden-maiden-hair"] = { slot: "hat", node: "GoldenMaidenHair", make() {
  const cap = paint(hairCap(), hairPaint), b = braid(), gold = [], gems = [], P = cap.g.attributes.position;
  // Under it a thin layer of hair, so no skin shows between the locks.
  const under = (side) => { const a = Math.abs(side); return lerp(25.5 + 3.5 * Math.abs(Math.sin(side / 7.5 + 0.5)) + 0.004 * a * a, hairEnd(side) + 11, smooth(54, 76, a)); }, low = paint(outside(sheet((u, v) => { const side = u * 360 - 180; return headAt(side, lerp(under(side), 90, v), 0.004); }, 144, 16, { wide: 3.3, high: 0.9, seam: true }), () => V(HEAD.x, HEAD.y, 0)), (p) => hairPaint(p, -0.3), { fine: 0.45 });
  // A golden star clip with a pink heart, and two pearls, beside the parting.
  const clip = (side, high, off = 0.006) => { const out = [0], q = V(0, 0, 0), at = headAt(side, high), n = at.clone().sub(V(HEAD.x, HEAD.y, 0)).normalize(); for (let i = 0; i < P.count; i++) { q.set(P.getX(i), P.getY(i), P.getZ(i)); if (q.distanceTo(at) < 0.12 && Math.hypot(onHead(q).side - side, onHead(q).high - high) < 5) out.push(q.sub(at).dot(n)); } out.sort((a, b) => a - b); const p = headAt(side, high, out[Math.floor((out.length - 1) * 0.8)] + off); // on the hair, not on single strands that stand out
    return { p, n: p.clone().sub(V(HEAD.x, HEAD.y, 0)).normalize() }; };
  // A few loose locks at the back, over the place where the outfit's own braid was cut off.
  const more = [-149, -157, -165, -173].map((side, i) => { const top = 26 + 6 * noise(i, 3, 1), end = hairEnd(side) - 1.5 - 2 * noise(i, 7, 2), pts = Array.from({ length: 8 }, (_, k) => { const t = k / 7; return clip(side + 4 * (i % 2 ? 1 : -1) * t * (1 - t) + 3 * t, lerp(top, end, t), -0.05 + 0.052 * smooth(0, 0.45, t) - 0.01 * smooth(0.7, 1, t)).p; }); return paint(tube(pts, { a: (t) => 0.013 * Math.sin(Math.PI * clamp(0.08 + 0.86 * t)) ** 0.6, b: (t) => 0.056 * Math.sin(Math.PI * clamp(0.1 + 0.82 * t)) ** 0.7, seg: 26, round: 12, mid: [HEAD.x, HEAD.y, 0] }), (p, t, w) => hairPaint(p, 0.6 - 1.6 * Math.abs(((w * 2) % 1) - 0.5))); });
  const q = clip(52, 37), place = standing(q.p, q.n, { turn: -0.2 });
  gold.push(star(0.088, 0.034, place, GOLD)); gems.push(heart(0.034, 0.018, place.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0, 0.03)), ROSE));
  for (const [side, high, r] of [[65, 30, 0.026], [71, 23, 0.02]]) gold.push(ball(clip(side, high).p, r, PALE));
  return { GoldenMaidenHair_Hair: { size: 2048, quality: 84, rough: 0.5, sheen: 0.14, sheenColor: "#ffe08a", shapes: [cap, low, ...more] }, GoldenMaidenHair_Clip: { ...METAL, shapes: gold }, GoldenMaidenHair_ClipGems: { ...GEMS, size: 128, shapes: gems }, GoldenMaidenHair_Braid: { size: 1024, quality: 86, rough: 0.5, sheen: 0.14, sheenColor: "#ffe08a", shapes: b.locks }, GoldenMaidenHair_BraidBow: { ...CLOTH, size: 256, shapes: b.bits }, GoldenMaidenHair_BraidGold: { ...METAL, size: 128, shapes: b.gold }, GoldenMaidenHair_BraidGems: { ...GEMS, size: 128, shapes: b.gems } };
}, swing: { name: "Braid", parts: /_Braid/, line: BRAID.slice(1), settings: { maxAngle: 0.32, inward: 0, gravity: 3 } },
  morphs: { ShirtOn_Fit: (p) => overBraid(p, 0.022), BulkyOn_Fit: (p) => overBraid(p, 0.075), CollarOn_Fit: (p) => overBraid(p, 0.02) } };
/** The braid moves out over thick clothes, more the lower it hangs; the hair on the head stays. */
function overBraid(p, k) { const low = smooth(1.02, 0.86, p.y) * smooth(-0.3, -0.36, p.z); return V(p.x - 0.22, 0, p.z).normalize().multiplyScalar(k * low); }

/** Outwards round the body by k, straight back behind the shoulder blades (so a shield keeps its shape). */
function outwards(k, up = 0) { return (p) => { const back = smooth(-0.12, -0.2, p.x); return V(p.x - 0.22, 0, p.z).normalize().multiplyScalar(k * (1 - back)).add(V(-k * back, up * smooth(0.88, 0.98, p.y) * (1 - back), 0)); }; }

/** For the points of loose parts smaller than `size` (a bead, a gem): the middle of their part. They move as a whole and keep their shape. */
function middles(p, index, size) {
  const n = p.length / 3, up = Int32Array.from({ length: n }, (_, i) => i), root = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, at = new Map(), boxes = new Map();
  for (let i = 0; i < n; i++) { const id = [p[3 * i], p[3 * i + 1], p[3 * i + 2]].map((x) => Math.round(x * 2e4)).join(); if (at.has(id)) up[root(i)] = root(at.get(id)); else at.set(id, i); }
  for (let i = 0; i < index.length; i += 3) { up[root(index[i + 1])] = root(index[i]); up[root(index[i + 2])] = root(index[i]); }
  for (let i = 0; i < n; i++) { const r = root(i); if (!boxes.has(r)) boxes.set(r, new THREE.Box3()); boxes.get(r).expandByPoint(V(p[3 * i], p[3 * i + 1], p[3 * i + 2])); }
  return Array.from({ length: n }, (_, i) => { const b = boxes.get(root(i)), s = b.getSize(V(0, 0, 0)); return Math.max(s.x, s.y, s.z) < size ? b.getCenter(V(0, 0, 0)) : null; });
}
/** Gold that shines, room for clothes underneath, small normals, and everything packed. */
function finish(from, to, materials, { morphs = {}, swing, whole } = {}) {
  const f = openGlb(from), { g } = f, names = Object.keys(morphs);
  for (const name of ["EXT_meshopt_compression", "KHR_mesh_quantization"]) for (const list of ["extensionsUsed", "extensionsRequired"]) if (!(g[list] ??= []).includes(name)) g[list].push(name);
  for (const m of g.materials) if (materials[m.name]?.metal) m.pbrMetallicRoughness.metallicFactor = materials[m.name].metal;
  for (const mesh of g.meshes) {
    for (const q of mesh.primitives) {
      const p = f.acc(q.attributes.POSITION), n = f.acc(q.attributes.NORMAL), uv = f.acc(q.attributes.TEXCOORD_0), count = p.length / 3, small = new Int8Array(count * 4);
      for (let i = 0; i < count; i++) for (let k = 0; k < 3; k++) small[4 * i + k] = Math.round(n[3 * i + k] * 127);
      q.attributes.NORMAL = f.add(small, "VEC3", { target: 34962, normalized: true, stride: 4 }); q.attributes.TEXCOORD_0 = f.add(Float32Array.from(uv), "VEC2", { target: 34962 });
      const swings = !!swing?.parts.test(g.materials[q.material].name), middle = whole && (!swing || g.materials[q.material].name.match(/_(Gold|Gems)$/)) && middles(p, f.acc(q.indices), whole / SCALE);
      if (names.length) q.targets = names.map((name) => { const d = new Float32Array(3 * count); for (let i = 0; i < count; i++) { const m = morphs[name](fromRest(middle?.[i] || V(p[3 * i], p[3 * i + 1], p[3 * i + 2])), swings); d.set([-m.z / SCALE, m.y / SCALE, m.x / SCALE].map((v) => Math.round(v * 8192) / 8192 /* a tenth of a millimetre: packs much smaller */), 3 * i); } return { POSITION: f.add(d, "VEC3", { target: 34962, bounds: true }) }; });
    }
    if (names.length) { mesh.weights = names.map(() => 0); mesh.extras = { ...mesh.extras, targetNames: names }; }
  }
  if (swing) addSwing(f, swing);
  f.pack(to);
}
/**
 * The parts named in `parts` become a mesh of their own that hangs from the head (or `bone`) on a chain of Sway_ bones (snow360HairSway.js).
 * A cape hangs on several: `lines` side by side, and across(p) says between which two a point lies (0 = on the first).
 */
function addSwing(f, { name, parts, line, lines = [line], across = () => 0, settings, bone: hangsFrom = "Bone_015", stiff = false }) {
  const { g } = f, node = g.nodes.find((n) => n.mesh != null), mesh = g.meshes[node.mesh], skin = g.skins[node.skin], own = mesh.primitives.filter((q) => parts.test(g.materials[q.material].name)), head = skin.joints.find((j) => g.nodes[j].name === hangsFrom);
  const world = (i) => { const up = g.nodes.findIndex((n) => n.children?.includes(i)), n = g.nodes[i], m = new THREE.Matrix4().compose(new THREE.Vector3(...(n.translation || [0, 0, 0])), new THREE.Quaternion(...(n.rotation || [0, 0, 0, 1])), new THREE.Vector3(...(n.scale || [1, 1, 1]))); return up < 0 ? m : world(up).multiply(m); };
  const COUNT = stiff ? 2 : 4, inverse = [...f.acc(skin.inverseBindMatrices)], joints = [...skin.joints], first = joints.length, headJoint = joints.indexOf(head);
  const chains = lines.map((l, c) => {
    const curve = new THREE.CatmullRomCurve3(l.map(toRestPoint), false, "centripetal"); let parent = head, from = world(head);
    for (let i = 0; i < COUNT; i++) {
      const here = new THREE.Matrix4().setPosition(curve.getPointAt(i / COUNT)), t = new THREE.Vector3(), r = new THREE.Quaternion(), s = new THREE.Vector3(); from.clone().invert().multiply(here).decompose(t, r, s);
      const id = g.nodes.push({ name: `Sway_${name}${lines.length > 1 ? c : ""}_${i}`, translation: t.toArray(), rotation: r.toArray(), scale: s.toArray(), ...(i ? {} : { extras: { snow360Sway: JSON.stringify(settings) } }) }) - 1;
      (g.nodes[parent].children ??= []).push(id); joints.push(id); inverse.push(...here.clone().invert().toArray()); parent = id; from = here;
    }
    return Array.from({ length: 81 }, (_, i) => curve.getPointAt(i / 80));
  });
  const both = g.skins.push({ joints, inverseBindMatrices: f.add(Float32Array.from(inverse), "MAT4") }) - 1, P = new THREE.Vector3();
  for (const q of own) {
    const p = f.acc(q.attributes.POSITION), n = p.length / 3, J = new Uint8Array(4 * n), W = new Uint8Array(4 * n);
    for (let i = 0; i < n; i++) {
      if (stiff) { J[4 * i] = first; W[4 * i] = 255; continue; }
      P.set(p[3 * i], p[3 * i + 1], p[3 * i + 2]); const share = new Map(), beside = lines.length > 1 ? clamp(across(fromRest(P)), 0, lines.length - 1) : 0, c = Math.min(Math.max(0, lines.length - 2), Math.floor(beside));
      for (const [chain, part] of [[c, 1 - beside + c], [c + 1, beside - c]]) {
        if (part < 0.002) continue;
        let best = 0, near = 9; chains[chain].forEach((d, k) => { const e = d.distanceTo(P); if (e < near) { near = e; best = k / 80; } });
        const x = best * COUNT - 0.5, a = Math.floor(x), k = smooth(0, 1, x - a), bone = (b) => (b < 0 ? headJoint : first + chain * COUNT + Math.min(COUNT - 1, b));
        for (const [b, w] of [[bone(a), 1 - k], [bone(a + 1), k]]) share.set(b, (share.get(b) || 0) + w * part);
      }
      const list = [...share].filter(([, w]) => w > 0.002).sort((a, b) => b[1] - a[1]), sum = list.reduce((a, [, w]) => a + w, 0); let left = 255;
      list.forEach(([b, w], k) => { const x = Math.min(left, Math.round((255 * w) / sum)); J[4 * i + k] = b; W[4 * i + k] = x; left -= x; }); W[4 * i] += left;
    }
    q.attributes.JOINTS_0 = f.add(J, "VEC4", { target: 34962 }); q.attributes.WEIGHTS_0 = f.add(W, "VEC4", { target: 34962, normalized: true });
  }
  mesh.primitives = mesh.primitives.filter((q) => !own.includes(q)); const id = g.nodes.push({ name: `${node.name}_${name}`, mesh: g.meshes.push({ name: `${node.name}_${name}`, primitives: own, ...(mesh.weights && { weights: [...mesh.weights], extras: { ...mesh.extras } }) }) - 1, skin: both }) - 1; g.nodes.find((n) => n.children?.includes(g.nodes.indexOf(node))).children.push(id);
}
const toRestPoint = (p) => V(-p.z / SCALE, p.y / SCALE, (p.x - 0.16) / SCALE);

const argv = process.argv.slice(2), cut = argv.indexOf("--out"), OUT = cut >= 0 ? path.resolve(argv.splice(cut, 2)[1]) : path.join(REPO, "public/models"), ids = argv.length ? argv : Object.keys(ITEMS);
const temp = fs.mkdtempSync(path.join(os.tmpdir(), "snow360-maiden-"));
process.on("exit", () => fs.rmSync(temp, { recursive: true, force: true }));
for (const id of ids) {
  const item = ITEMS[id], began = Date.now();
  if (!item) { console.error(`Unknown item "${id}". Use: ${Object.keys(ITEMS).join(", ")}`); process.exit(1); }
  const raw = path.join(temp, `${id}.glb`), boned = path.join(temp, `${id}-bones.glb`), materials = item.make(), report = await writeShapes(raw, item.node, materials), done = await prepareItem(raw, item.slot, boned);
  const file = path.join(OUT, `${id}.glb`); fs.mkdirSync(path.dirname(file), { recursive: true }); finish(done.file, file, materials, item);
  console.log(`${id}: ${(fs.statSync(file).size / 1e6).toFixed(2)} MB, ${done.triangles} triangles, ${((Date.now() - began) / 1000).toFixed(1)} s\n   ${report.join("\n   ")}${done.notes.concat(done.problems).map((x) => `\n   ${x}`).join("")}`);
}
