/**
 * New cloth for the older leggings, socks and leg warmers: real knit, real embroidery and real fluff, each with all pictures of a real
 * cloth (components/snow360ClothRelief.js). Shape, fit and movement stay. The motifs are photos of embroidered patches, each laid on the
 * leggings by itself, so none is cut by a seam or stretched between the legs.
 *
 *   node tools/wardrobe/soft_legs.mjs <ids or all> --out <folder> [--only cat,bear] [--from <folder>]
 *
 * --from: the older files (kept in art/character/control_rig/originals/new-cloth). Photos: art/wardrobe_prints/legwear (cut_embroidery.mjs), and fabrics of
 * other outfits, coloured anew. Afterwards: item_colours.mjs for the colour bar. All sizes in metres.
 */
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp"; // comes with Next.js
import * as THREE from "three";
import { MeshBVH } from "three-mesh-bvh";
import { REPO } from "../character/control_rig/glb.mjs";
import { clamp, softened } from "./outfit_kit.mjs";
import { V, cloth as fabric, cutAlong, groups, layPattern, linear, mix, sewn, smooth, takeApart, turnRound, weld } from "./cut_cloth.mjs";
import { BIG, middleOf, motifSheet, normalOf, oldPlace, once, openEdges, farFrom, sewOn, shadeOf, shaded, wholeOn } from "./embroider.mjs";
import { moved, skinOf } from "./mend_cloth.mjs";

const args = process.argv.slice(2), option = (name, otherwise) => { const i = args.indexOf(`--${name}`); return i < 0 ? otherwise : args.splice(i, 2)[1]; };
const OUT = option("out"), ONLY = option("only")?.split(",") || ["cat", "bear", "penguin"], FROM = path.resolve(option("from", path.join(REPO, "art/character/control_rig/originals/new-cloth")));
const PRINTS = path.join(REPO, "art/wardrobe_prints/legwear"), TAU = 2 * Math.PI, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// ---- the cloths: white, and coloured point by point
const WHITE = [0.98, 0.98, 0.98], knit = (photo, wide, more = {}) => () => fabric(photo, { size: 512, wide, colour: WHITE, own: 0, deep: 0.6, high: 0.002, quality: 76, bumpy: 448, bumpQuality: 68, full: { high: 1, dark: 0.45 }, ...more });
const CLOTHS = {
  Jersey: knit("floating-bubblegum/jersey.webp", 0.105, { full: { high: 1.1, dark: 0.45 } }),
  Rib: knit("floating-bubblegum/rib.webp", 0.075, { full: { high: 1.1, dark: 0.45 } }),
  Cable: knit("daydream-sports/sock-knit.webp", 0.13, { size: 640, deep: 0.8, high: 0.004, full: { high: 1, dark: 0.6 } }),
  Hearts: () => fabric("legwear/heart-knit.webp", { size: 768, wide: 0.132, bright: 1.12, own: 1, deep: 0.9, high: 0.002, quality: 80, bumpy: 512, bumpQuality: 70, full: { high: 1, dark: 0.5 } }),
  Cord: knit("legwear/cord.webp", 0.06, { size: 384, deep: 0.45, high: 0.003, full: { high: 0.3, dark: 0.35 } }),
  Plait: knit("legwear/plait.webp", 0.075, { size: 384, deep: 0.45, high: 0.003, full: { high: 0.3, dark: 0.35 } }),
  Fluff: knit("durian-candy/fleece.webp", 0.16, { size: 384, deep: 0.35, high: 0.002, full: { high: 0.6, dark: 0.3 } }),
  Plush: knit("durian-candy/fleece.webp", 0.1, { size: 256, deep: 0.35, high: 0.002, full: { high: 0.6, dark: 0.3 } }),
};
const LOOK = { Jersey: { relief: { light: 1, shine: 0.35 } }, Cuff: { relief: { light: 1, shine: 0.35 } }, Seam: { relief: { light: 1, shine: 0.35 } }, Rib: { relief: { light: 1, shine: 0.35 } }, Cable: { relief: { light: 1, shine: 0.4 } }, Hearts: { relief: { light: 1, shine: 0.35 } }, Cord: { relief: { light: 1, shine: 0.8 } }, Plait: { relief: { light: 1, shine: 0.8 } }, Fluff: { relief: { light: 1, shine: 0.2 }, fur: { shells: 14, length: 0.0105, density: 0.0021, droop: 0.18, curl: 0.55, root: 0.84, vary: 0.05, full: 0.6 } }, Plush: { relief: { light: 1, shine: 0.2 }, fur: { shells: 6, length: 0.003, density: 0.0012, droop: 0.05, curl: 0.3, root: 0.88, vary: 0.04, full: 0.62 } },
  Net: { relief: { light: 1, shine: 0.7 }, blend: true, both: true }, Motifs: { relief: { light: 1, shine: 0.9 }, rough: 0.9, cut: 0.5, flat: true } };
/** Colour and motifs of the leggings. motifs: groups, the big ones first: [number of the motif on its photo, longest side], room from one to the next, and how far from the middle and the edges. fold: how much the cloth may look down there. */
const LEGGINGS = {
  "pastel-leggings": { name: "PastelLeggings", cloth: "Cable", base: "#EFCFEA", band: "#EE9FC6" },
  "strawberry-leggings": { name: "StrawberryLeggings", base: "#FFF3E8", band: "#F78FAC", sheet: "strawberry", motifs: [{ list: [[0, 0.072], [1, 0.07], [4, 0.078]], between: 0.103, middle: 0.044, room: 0.004, fold: 0.7 }, { list: [[2, 0.036], [3, 0.034], [5, 0.028]], between: 0.062, middle: 0.022, room: 0.004, fold: 0.85 }] },
  "sweet-treats-leggings": { name: "SweetTreatsLeggings", base: "#FFCBDB", band: "#96E2C2", sheet: "sweet-treats", motifs: [{ list: [[0, 0.1], [1, 0.108], [2, 0.104], [3, 0.08]], between: 0.118, middle: 0.056, room: 0.002, fold: 0.6 }, { list: [[4, 0.036], [5, 0.038]], between: 0.078, middle: 0.024, room: 0.004, fold: 0.85 }] },
  "sleepy-sky-leggings": { name: "SleepySkyLeggings", base: "#BECAFC", band: "#FFE492", sheet: "sleepy-sky", motifs: [{ list: [[0, 0.108], [1, 0.096], [2, 0.098], [3, 0.104]], between: 0.12, middle: 0.056, room: 0.002, fold: 0.6 }, { list: [[4, 0.038], [5, 0.034]], between: 0.074, middle: 0.024, room: 0.004, fold: 0.85 }] },
  "bows-flowers-leggings": { name: "BowsFlowersLeggings", base: "#C2EEDA", band: "#F7ABC2", sheet: "bows-flowers", motifs: [{ list: [[0, 0.098], [1, 0.108], [2, 0.094], [3, 0.09]], between: 0.116, middle: 0.056, room: 0.002, fold: 0.6 }, { list: [[4, 0.046], [5, 0.056]], between: 0.084, middle: 0.034, room: 0.004, fold: 0.85 }] },
};

/** Where the motifs go: evenly spread, the same on both sides, away from the edges. inside: less room between the legs (the penguin's are short). */
function scatter(cloth, tris, edge, item, sheet, inside) {
  let seed = 5; const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647, sizes = []; let sum = 0; const facing = tris.map((t) => { const n = normalOf(cloth, t); sizes.push((sum += n.length())); return n.normalize(); }), spots = [];
  for (let i = 0; i < 9000; i++) { const x = random() * sum; let low = 0, high = sizes.length - 1; while (low < high) { const m = (low + high) >> 1; if (sizes[m] < x) low = m + 1; else high = m; } let r = random(), s = random(); if (r + s > 1) { r = 1 - r; s = 1 - s; } const [A, B, C] = tris[low].c.map((k) => cloth.points[k].p), p = A.clone().multiplyScalar(1 - r - s).addScaledVector(B, r).addScaledVector(C, s); if (p.x > 0.012) spots.push({ p, n: facing[low], edge: edge(p) }); }
  const put = [], flip = (v) => V(-v.x, v.y, v.z), whole = wholeOn(cloth, tris, sheet);
  for (const { list, between, middle, room: spare, fold } of item.motifs) {
    const stamps = list.map(([k, long]) => { const [l, t, r, b] = sheet.places[k], w = (r - l) * sheet.aspect, h = b - t, s = long / Math.max(w, h); return { k, wide: w * s, high: h * s }; }), away = item.edge + Math.max(...stamps.map((s) => Math.max(s.wide, s.high))) / 2 + spare, room = (q) => Math.min(...put.map((o) => o.p.distanceTo(q.p) / between));
    const large = Math.max(...stamps.map((s) => Math.max(s.wide, s.high))) > BIG[0], crease = ({ x, y, z }) => large && x < 0.15 && y < 0.31 && z < -0.12; // below the tail the cloth folds in when the koala wears it
    const free = spots.filter((q) => q.edge > away && !crease(q.p) && q.p.x > middle && -q.n.y <= fold && -q.n.x <= fold - inside), pick = (p) => { const far = stamps.map((s) => Math.min(9, ...put.filter((o) => o.stamp.k === s.k).map((o) => o.p.distanceTo(p)))); return stamps[far.indexOf(Math.max(...far))]; };
    for (;;) { let next = null, least = 9e9; for (const q of free) { const r = put.length ? room(q) : 1; if (r >= 1 && r < least && !q.no) { least = r; next = q; } } if (!next) break; const one = { ...next, stamp: pick(next.p), turn: (random() - 0.5) * 0.6 }, two = { ...one, p: flip(one.p), n: flip(one.n), turn: -one.turn }; if (whole(one) && whole(two)) put.push(one, two); else next.no = true; }
    for (const q of free) delete q.no;
  }
  return put;
}
/** Leggings: a rib at the waist and at both hems, a straight seam in front, behind and inside the legs, like real ones, and knit that runs down each leg. */
function cutLeggings(cloth, { waist = 0.026, hem = 0.015, main, seam = Math.PI / 2 }) { // seam: the angle of the seam of a leg, from the front inwards
  const { points } = cloth, open = openEdges(cloth), top = open.filter(([a, b]) => Math.min(a.y, b.y) > 0.375 && Math.abs(a.y - b.y) < 0.4 * a.distanceTo(b)), low = open.filter(([a, b]) => Math.max(a.y, b.y) < 0.06), toTop = farFrom(top), toLow = farFrom(low), legs = {};
  for (const s of [1, -1]) { const l = low.filter(([a]) => a.x * s > 0).map(([a]) => a), c = l.length ? new THREE.Box3().setFromPoints(l).getCenter(V(0, 0, 0)) : V(s * 0.145, 0, 0.05); legs[s] = { x: c.x, z: c.z, turn: turnRound(-s * seam, c.x, c.z) }; }
  for (const t of cloth.tris) t.kind = main;
  cutAlong(cloth, points.map((q) => (toTop(q.p) - waist) * 20)); cutAlong(cloth, points.map((q) => (toLow(q.p) - hem) * 20)); cutAlong(cloth, points.map((q) => q.p.x * 20));
  for (const t of cloth.tris) { const m = middleOf(cloth, t); t.side = Math.sign(m.x) || 1; if (toTop(m) < waist) Object.assign(t, { kind: "Rib", tone: "band", hem: "waist" }); else if (toLow(m) < hem) Object.assign(t, { kind: "Rib", tone: "band", hem: "leg" }); else t.tone = "base"; }
  for (const s of [1, -1]) cutAlong(cloth, points.map((q) => (q.p.x * s > -1e-4 && q.p.y < 0.2 ? wrap(legs[s].turn(q.p) + Math.PI) : 9)), { far: 1.2, which: (t) => t.side === s && t.hem !== "waist" });
  return { legs, edge: (p) => Math.min(toTop(p) - waist, toLow(p) - hem) };
}
/** Turns the ribbed edges of leggings inwards, down to the skin, as they are sewn: without it one looks through a gap when the friend crouches. */
function turnedIn(cloth, deep = 0.013) {
  const { points, tris } = cloth, of = weld(points), edges = new Map(), inner = new Map(); for (const t of tris) t.c.forEach((i, k) => { const n = (k + 1) % 3; if (of[i] !== of[t.c[n]]) edges.set(`${of[i]}_${of[t.c[n]]}`, [t, k, n]); });
  for (const [key, [t, k, n]] of [...edges]) {
    const [a, b] = key.split("_"), [i, j] = [t.c[k], t.c[n]], [A, B] = [points[i].p, points[j].p]; if (edges.has(`${b}_${a}`) || t.kind !== "Rib" || Math.abs(A.y - B.y) > 0.6 * A.distanceTo(B) || (A.y > 0.06 && A.y < 0.375)) continue; const s = A.y > 0.2 ? 1 : -1;
    const inside = (q) => { if (!inner.has(of[q])) { const o = points[q], w = V(...o.n).transformDirection(cloth.at).setY(0).normalize(); inner.set(of[q], points.push(moved(cloth, o, o.p.clone().addScaledVector(w, -deep).add(V(0, -s * 0.003, 0)), V(0, s, 0))) - 1); } return inner.get(of[q]); }, up = s * deep, [u, v] = [t.uv[k], t.uv[n]], add = (c, uv) => tris.push({ ...t, c, uv });
    add([j, i, inside(i)], [v, u, [u[0], u[1] + up]]); add([j, inside(i), inside(j)], [v, [u[0], u[1] + up], [v[0], v[1] + up]]);
  }
}
/** Lays the knit on the leggings. */
async function layLeggings(cloth, legs, pictures) {
  const even = [];
  for (const kind of ["Jersey", "Cable", "Rib"]) for (const s of [1, -1]) for (const hem of [undefined, "leg", "waist"]) {
    const list = cloth.tris.filter((t) => t.kind === kind && t.side === s && t.hem === hem); if (!list.length) continue; const { x, z, turn } = legs[s];
    const way = legWay(x, z), c = await pictures[kind];
    const size = layPattern(cloth, list, { way, turn: hem === "waist" ? undefined : turn, ...(hem ? { relax: 4, ...(hem === "leg" ? { whole: c.wide } : {}) } : {}) }); if (!hem) even.push(`${kind} ${size.join("/")}`);
  }
  return even;
}
/** A little more room in the crease between back and leg: the koala's fur came out there when it sits. */
const roomInCrease = (cloth, by = 0.0115) => cloth.points.forEach((q, i) => { const { x, y, z } = q.p, k = by * smooth(0.27, 0.21, Math.abs(x)) * smooth(0.16, 0.21, y) * smooth(0.35, 0.29, y) * smooth(-0.05, -0.1, z); if (k > 1e-5) { const n = V(...q.n).transformDirection(cloth.at); cloth.points[i] = moved(cloth, q, q.p.clone().addScaledVector(n, k), n); } });
/** The hems of the legs lie evenly a little lower and wider than the older ones: where they were flush with the fur, the measured fit had to pull them out in single spots, and the hem got points. */
const widerHem = (cloth, legs, edge, { out = 0.006, down = 0.006 } = {}) => cloth.points.map((q) => (q.p.y < 0.14 ? smooth(0.03, 0.002, edge(q.p)) : 0)).forEach((k, i) => { if (k < 1e-4) return; const q = cloth.points[i], { x, z } = legs[Math.sign(q.p.x) || 1], n = V(...q.n).transformDirection(cloth.at), way = V(q.p.x - x, 0, q.p.z - z).normalize(); cloth.points[i] = moved(cloth, q, q.p.clone().addScaledVector(way, out * k).add(V(0, -down * k, 0)), n); });
async function leggings(id, who, item) {
  const file = `${id}-${who}`, cloth = await takeApart(path.join(FROM, `strawberry-leggings-${who}.glb`), () => "Jersey"), before = fs.statSync(path.join(FROM, `${file}.glb`)).size, main = item.cloth || "Jersey", pictures = { [main]: once(main, CLOTHS[main]), Rib: once("Rib", CLOTHS.Rib) };
  joined(cloth); const { legs, edge } = cutLeggings(cloth, { main }), even = await layLeggings(cloth, legs, pictures); turnedIn(cloth); if (who === "cat") roomInCrease(cloth); widerHem(cloth, legs, edge); shaded(cloth); let motifs = 0, sheet;
  if (item.sheet) { sheet = await motifSheet(item.sheet); const base = cloth.tris.filter((t) => t.kind === main), put = scatter(cloth, base, edge, { ...item, edge: 0 }, sheet, who === "penguin" ? 0.5 : 0.3); motifs = put.length; sewOn(cloth, base, put, sheet); }
  const tones = { base: linear(item.base), band: linear(item.band), motif: [1, 1, 1] }, cloths = {}; for (const [kind, c] of Object.entries(pictures)) cloths[kind] = { name: `${item.name}_${kind}`, ...LOOK[kind], ...(await c) }; if (sheet) cloths.Motifs = { name: `${item.name}_Motifs`, ...LOOK.Motifs, ...sheet };
  write(cloth, cloths, tones, file, before, `${motifs} motifs, evenly: ${even.join(", ")}`);
}
function write(cloth, cloths, tones, file, before, note) {
  const to = path.join(OUT, `${file}.glb`), report = sewn(cloth, cloths, (i, kind, tone) => shadeOf(cloth.points[i].sky ?? 1, tones[tone] || [1, 1, 1]), to, { small: true });
  console.log(`${file}: ${report}; ${note}; ${(before / 1000) | 0} kB before, ${(fs.statSync(to).size / 1000) | 0} kB now`);
}

// ---- socks and leg warmers
const NAMES = { "fishnet-tights": "NetLeggings", "knit-socks": "HeartSocks", "star-socks": "StarSocks", "leg-warmers": "LegWarmers", "fluffy-cuff-warmers": "CuffWarmers", "star-scrunch-warmers": "ScrunchWarmers", "fluffy-ankle-cuffs": "AnkleCuffs" };
const LEG = { x: 0.145, z: 0.05 }, FINE = 96, NONE = 0.003, OVER = 0.005; // OVER: how far above the skin cloth lies at least. LEG: the middle of the left leg. FINE: directions round it. NONE: how near the two legs come to each other
/** How far the skin of the leg is from its middle, at the height y, looking in the direction a (0: to the front, a quarter turn: outwards). All six friends have the cat's legs; the penguin's feet stick out in front of it. */
const legSkin = (() => {
  let rows; const from = 0.012, step = 0.004, count = 46, make = () => {
    const { tree } = skinOf("cat"), ray = new THREE.Ray(); rows = Array.from({ length: count }, (_, k) => Array.from({ length: FINE }, (_, i) => { const a = (i / FINE) * TAU; ray.origin.set(LEG.x, from + k * step, LEG.z); ray.direction.set(Math.sin(a), 0, Math.cos(a)); return Math.max(0, ...tree.raycast(ray, THREE.DoubleSide).map((h) => h.distance).filter((d) => LEG.x + d * Math.sin(a) > 0.001)); }));
    for (let k = 0; k < count; k++) for (let i = 0; i < FINE; i++) if (!(rows[k][i] > 0.03)) rows[k][i] = k ? rows[k - 1][i] : 0.05; for (let i = 0; i < FINE; i++) for (let k = Math.round((0.13 - from) / step); k < count; k++) if (Math.sin((i / FINE) * TAU) < 0 && rows[k][i] > rows[k - 1][i] + 0.006) rows[k][i] = rows[k - 1][i] + 0.001;
    for (let r = 0; r < 2; r++) rows = rows.map((row, k) => row.map((v, i) => (2 * v + row[(i + 1) % FINE] + row[(i + FINE - 1) % FINE] + rows[Math.max(0, k - 1)][i] + rows[Math.min(count - 1, k + 1)][i]) / 6));
  };
  return (a, y) => { if (!rows) make(); const k = clamp((y - from) / step, 0, count - 1.001), i = (((a / TAU) % 1) + 1) % 1 * FINE, [k0, i0] = [Math.floor(k), Math.floor(i)], at = (p) => { const r = rows[p]; return r[i0 % FINE] + (r[(i0 + 1) % FINE] - r[i0 % FINE]) * (i - i0); }; return at(k0) + (at(k0 + 1) - at(k0)) * (k - k0); };
})();
/** The place `off` metres outside the skin of leg s (1: left, +x), at the height y in the direction a. */
const onLeg = (s, a, y, off) => { // between the legs there is little room: the cloth is pressed flat there, but it never lies under the fur
  const skin = legSkin(a, y), r = skin + off, x = LEG.x + r * Math.sin(a), soft = 0.02, flat = x < soft ? NONE + (soft - NONE) * Math.exp((x - soft) / (soft - NONE)) : x; return V(s * (Math.sin(a) < 0 ? Math.min(flat, LEG.x + (skin + Math.min(off, OVER)) * Math.sin(a)) : x), y, LEG.z + r * Math.cos(a)); };
/**
 * A new tube round leg s. rows: from the top down, [height, distance from the skin] or a function of the direction that gives it. more: what its triangles carry (kind, tone).
 * slope: how much lower the tube is on the inside of the leg (0.3: by three tenths), so it keeps clear of the seam of shorts and of the lap when the friend sits. around: points round the leg. c: the cloth, it meets itself in the seam behind. across: the pattern repeats that often from the first row to the last (else: its true size). ring: a closed roll, its last row is its first.
 */
function legTube(cloth, like, s, rows, more, { around = 64, c, across, ring = false, slope = 0.3, over = () => 0 } = {}) {
  const { points, tris } = cloth, R = rows.length, at = rows.map((row) => Array.from({ length: around + 1 }, (_, i) => { const a = Math.PI + (i / around) * TAU, [y, off] = typeof row === "function" ? row(a) : row; return onLeg(s, s * a, y - slope * Math.max(0, y - 0.02) * smooth(-0.1, 0.8, -Math.sin(s * a)), off + over(s, s * a, y)); }));
  const girth = Math.max(...at.map((l) => l.slice(1).reduce((x, p, i) => x + p.distanceTo(l[i]), 0))), wide = Math.max(1, Math.round(girth / c.wide)) * c.wide, down = at[0].map((_, i) => { let v = 0; return at.map((l, k) => (k ? (v += l[i].distanceTo(at[k - 1][i])) : 0)); }), id = [];
  for (let k = 0; k < R; k++) for (let i = 0; i <= around; i++) {
    const [w, e] = [at[k][(i + around - 1) % around], at[k][(i + 1) % around]], up = at[ring ? (k + R - 2) % (R - 1) : Math.max(0, k - 1)][i], low = at[ring ? (k + 1) % (R - 1) : Math.min(R - 1, k + 1)][i], n = e.clone().sub(w).cross(up.clone().sub(low)); if (n.length() < 1e-9) n.set(at[k][i].x - s * LEG.x, 0, at[k][i].z - LEG.z); n.normalize(); id.push(points.push(like(at[k][i], n)) - 1);
  }
  const uv = (k, i) => [(i / around) * wide, across ? -(k / (R - 1)) * across * c.tall : -down[i % around][k]];
  for (let k = 0; k + 1 < R; k++) for (let i = 0; i < around; i++) { const [A, B, C, D] = [[k, i], [k + 1, i], [k + 1, i + 1], [k, i + 1]], put = (...l) => tris.push({ ...more, c: l.map(([p, q]) => id[p * (around + 1) + q]), uv: l.map(([p, q]) => uv(p, q)) }); put(A, B, C); put(A, C, D); }
}
const arc = (y, off, high, thick, from, to, n) => Array.from({ length: n + 1 }, (_, k) => { const a = from + (k / n) * (to - from); return [y + high * Math.sin(a), off + thick * Math.cos(a)]; });
/** A roll of fluff: round in front, open behind. */
const roll = (y, high, thick, off = 0.004) => arc(y, off, high, thick, 1.75, -1.75, 9);
/** A cord round the leg. */
const cordRows = (y, r, off) => arc(y, off, r, r, Math.PI / 2, Math.PI / 2 - TAU, 10);
const HALF = 2; // the photo of a cord shows its front half: twice round it

const RECIPES = {
  /** Net leggings: a net of round cords, true to size everywhere, with a rib round the waist. */
  "fishnet-tights": async (cloth, who) => {
    joined(cloth); const pictures = { Net: await netCloth(), Rib: await once("Rib", CLOTHS.Rib) }, { legs } = cutLeggings(cloth, { main: "Net", waist: 0.02, hem: 0, seam: 2.4 }), sole = 0.016; cutAlong(cloth, cloth.points.map((q) => (q.p.y - sole) * 20));
    for (const t of cloth.tris) if (t.kind === "Net" && middleOf(cloth, t).y < sole) t.hem = "sole"; const even = [];
    const lists = [cloth.tris.filter((t) => t.kind === "Net" && !t.hem), ...[1, -1].flatMap((s) => [cloth.tris.filter((t) => t.kind === "Net" && t.side === s && t.hem), cloth.tris.filter((t) => t.kind === "Rib" && t.side === s)])], inside = (p) => p.y < 0.21 && Math.abs(Math.abs(wrap(legs[p.x < 0 ? -1 : 1].turn(p))) - Math.PI) < 0.02;
    const side = (p) => legWay(...["x", "z"].map((k) => legs[p.x < 0 ? -1 : 1][k])); // one piece in front and between the legs; the seams are behind
    even.push(layPattern(cloth, lists[0], { way: (m) => side(m)(m), cut: (a, b) => (Math.abs(a.x) < 1e-3 && Math.abs(b.x) < 1e-3 && (a.z + b.z) / 2 < -0.085) || (inside(a) && inside(b)), relax: 24 }).join("/"));
    lists.slice(1).forEach((list) => { if (list.length) layPattern(cloth, list, { way: list[0].hem === "sole" ? () => V(1, 0, 0) : (m) => side(m)(m), relax: 6 }); });
    turnedIn(cloth); underFoot(cloth, -0.0012); if (who === "cat") roomInCrease(cloth); backSeam(cloth, pictures.Rib, { kind: "Seam", tone: "band" }); pictures.Seam = pictures.Rib;
    return { pictures, tones: { base: linear("#3A3340"), band: linear("#3A3340") }, note: even.join(", ") };
  },
  /** Heart socks: knitted hearts all the way round, stripes and a ribbed cuff. */
  "knit-socks": async (cloth, who, like) => {
    const pictures = {}; for (const k of ["Hearts", "Rib", "Jersey"]) pictures[k] = await once(k, CLOTHS[k]); const even = socks(cloth, like, "pink", [[0.0175, "Jersey", "white"], [0.0255, "Jersey", "blue"], [0.0315, "Jersey", "white"], [9, "Hearts", "photo"]], pictures, { sole: ["Jersey", "pink"], who });
    return { pictures, tones: { pink: linear("#F6A3BE"), white: linear("#FFF4EA"), blue: linear("#B9D3FA"), photo: [1, 1, 1] }, note: even };
  },
  /** Star socks: white rib with stripes, a frilled edge that is whole again, and a plush star. */
  "star-socks": async (cloth, who, like) => {
    const pictures = {}; for (const k of ["Rib", "Jersey", "Plush"]) pictures[k] = await once(k, CLOTHS[k]); const star = cloth.tris.filter((t) => t.part && middleOf(cloth, t).y < 0.135), feet = cloth.tris.filter((t) => !t.part); cloth.tris = feet; const even = socks(cloth, like, "lilac", [[0.0155, "Rib", "white"], [0.0215, "Rib", "green"], [0.0265, "Rib", "white"], [0.0325, "Rib", "pink"], [9, "Rib", "white"]], pictures, { sole: ["Jersey", "white"], who });
    for (const s of [1, -1]) legTube(cloth, like, s, [0, 0.25, 0.5, 0.75, 1].reverse().map((t) => (a) => [0.138 + 0.021 * t, 0.0085 + t * 0.013 + 0.0062 * t ** 1.3 * Math.sin(27 * a) + 0.002 * t * Math.sin(5 * a)]), { kind: "Frill", tone: "lilac" }, { around: 216, c: pictures.Jersey, slope: 0, over: cloth.over });
    pictures.Frill = pictures.Jersey; stars(cloth, star); return { pictures, tones: { lilac: linear("#DCCEFA"), white: linear("#FFF9F2"), green: linear("#C3E8A8"), pink: linear("#F9BFD6"), star: linear("#FFE9A3") }, note: even };
  },
  /** Leg warmers: a thick cable knit that sits in soft folds, with a cuff of fluff above and below. */
  "leg-warmers": async (cloth, who, like) => {
    const pictures = {}; for (const k of ["Cable", "Fluff"]) pictures[k] = await once(k, CLOTHS[k]); cloth.tris = [];
    for (const s of [1, -1]) { legTube(cloth, like, s, Array.from({ length: 15 }, (_, k) => (a) => { const t = k / 14; return [0.142 - 0.106 * t, 0.013 + 0.0035 * Math.sin(TAU * (2.4 * t + 0.09 * Math.sin(2 * a + s) + 0.05 * Math.sin(3 * a)))]; }), { kind: "Cable", tone: "lilac" }, { around: 72, c: pictures.Cable }); for (const [y, h, thick] of [[0.147, 0.0165, 0.0135], [0.034, 0.015, 0.0135]]) legTube(cloth, like, s, roll(y, h, thick, 0.006), { kind: "Fluff", tone: "white" }, { around: 60, c: pictures.Fluff }); }
    return { pictures, tones: { lilac: linear("#DCCEFA"), white: linear("#FFFBF6") } };
  },
  /** Cuff warmers: three rolls of fluff with a plaited cord between them, and a plush star. */
  "fluffy-cuff-warmers": async (cloth, who, like) => {
    const pictures = {}, star = cloth.tris.filter((t) => t.part); for (const k of ["Plait", "Fluff", "Plush"]) pictures[k] = await once(k, CLOTHS[k]); cloth.tris = [];
    for (const s of [1, -1]) { for (const [y, h] of [[0.1375, 0.0145], [0.0855, 0.0125], [0.0325, 0.0145]]) legTube(cloth, like, s, roll(y, h, 0.014), { kind: "Fluff", tone: "white" }, { around: 60, c: pictures.Fluff }); for (const y of [0.1115, 0.059]) legTube(cloth, like, s, cordRows(y, 0.0105, 0.018), { kind: "Plait", tone: s > 0 ? "pink" : "lilac" }, { around: 72, c: pictures.Plait, across: HALF, ring: true }); }
    stars(cloth, star, who); return { pictures, tones: { lilac: linear("#D3BEFA"), pink: linear("#FBC0DA"), white: linear("#FFFBF6"), star: linear("#FFE9A3") } };
  },
  /** Scrunch warmers: soft white rib pushed together into folds, twisted cords and a plush star. */
  "star-scrunch-warmers": async (cloth, who, like) => {
    const pictures = {}, star = cloth.tris.filter((t) => t.part), folds = 5, rows = 41; for (const k of ["Cord", "Rib", "Plush"]) pictures[k] = await once(k, CLOTHS[k]); cloth.tris = [];
    for (const s of [1, -1]) {
      legTube(cloth, like, s, Array.from({ length: rows }, (_, k) => (a) => { const t = k / (rows - 1), wave = folds * t + 0.42 * Math.sin(a + 1.9 * s) * Math.sin(Math.PI * t) + 0.2 * Math.sin(2 * a + 1.3 * s + 3 * t) + 0.12 * Math.sin(5 * a + 5 * t); return [0.121 - 0.091 * t, 0.008 + 0.0165 * Math.abs(Math.sin(Math.PI * wave)) ** 0.8 * (0.76 + 0.24 * Math.sin(3 * a + 9 * t + s)) * smooth(0, 0.08, t) * smooth(1, 0.92, t)]; }), { kind: "Rib", tone: "white" }, { around: 84, c: pictures.Rib });
      for (const [y, tone] of [[0.144, "pink"], [0.128, "green"], [0.027, "pink"]]) legTube(cloth, like, s, cordRows(y, 0.009, 0.0135), { kind: "Cord", tone }, { around: 72, c: pictures.Cord, across: HALF, ring: true });
    }
    stars(cloth, star, who); return { pictures, tones: { pink: linear("#FBC0DA"), green: linear("#C3E8A8"), white: linear("#FFF9F2"), star: linear("#FFE9A3") } };
  },
  /** Ankle cuffs: one thick roll of fluff between two twisted cords, and a plush star. */
  "fluffy-ankle-cuffs": async (cloth, who, like) => {
    const pictures = {}, star = cloth.tris.filter((t) => t.part); for (const k of ["Cord", "Fluff", "Plush"]) pictures[k] = await once(k, CLOTHS[k]); cloth.tris = [];
    for (const s of [1, -1]) { legTube(cloth, like, s, roll(0.058, 0.022, 0.018), { kind: "Fluff", tone: "white" }, { around: 60, c: pictures.Fluff, slope: 0 }); for (const y of [0.0935, 0.0245]) legTube(cloth, like, s, cordRows(y, 0.0095, 0.015), { kind: "Cord", tone: "pink" }, { around: 72, c: pictures.Cord, across: HALF, ring: true, slope: 0 }); }
    stars(cloth, star, who); return { pictures, tones: { pink: linear("#FBC0DA"), white: linear("#FFFBF6"), star: linear("#FFE9A3") } };
  },
};
/** A narrow knitted tape over the seam in the middle of the back, from the waist down between the legs: there the net meets itself. */
function backSeam(cloth, c, more, { step = 0.004, across = [[-0.0027, 0.0002], [-0.0018, 0.0012], [0, 0.0016], [0.0018, 0.0012], [0.0027, 0.0002]] } = {}) {
  const { points, tris } = cloth, way = ({ p }) => Math.atan2(p.y - 0.33, -(p.z + 0.05)), all = [...new Set(tris.filter((t) => t.kind === "Net").flatMap((t) => t.c))].map((i) => points[i]).filter(({ p }) => Math.abs(p.x) < 1e-4 && p.z < -0.05).sort((a, b) => way(a) - way(b)), path = []; let gone = step;
  all.forEach((q, i) => { if (i) gone += q.p.distanceTo(all[i - 1].p); if (gone >= step || i === all.length - 1) { path.push(q); gone = 0; } });
  const place = path.map((q) => q.p.clone()); let out = path.map((q) => V(...q.n).transformDirection(cloth.at).setX(0).normalize()); for (let n = 0; n < 4; n++) out = out.map((p, i) => (i && i + 1 < out.length ? p.clone().multiplyScalar(2).add(out[i - 1]).add(out[i + 1]).divideScalar(4) : p));
  let v = 0; const id = place.map((p, i) => { if (i) v += p.distanceTo(place[i - 1]); const n = out[i].clone().normalize(); return across.map(([x, high]) => [points.push(moved(cloth, path[i], p.clone().add(V(x, 0, 0)).addScaledVector(n, high), n.clone().add(V(x / 0.004, 0, 0)).normalize())) - 1, [x, v]]); });
  for (let i = 0; i + 1 < id.length; i++) for (let k = 0; k + 1 < across.length; k++) for (const l of [[id[i][k], id[i][k + 1], id[i + 1][k + 1]], [id[i][k], id[i + 1][k + 1], id[i + 1][k]]]) { const [A, B, C] = l.map(([q]) => points[q].p); if (B.clone().sub(A).cross(C.clone().sub(A)).dot(out[i]) < 0) l.reverse(); tris.push({ ...more, side: 1, c: l.map(([q]) => q), uv: l.map(([, uv]) => uv) }); }
}
/** Near its new edge the piece is spread evenly again, so that no small triangle lies folded over. */
function evened(cloth, sheet, base, { wide = 0.016, rounds = 12 } = {}) {
  const { points } = cloth, of = weld(points), fast = new Set(base.flatMap((t) => t.c.map((i) => of[i]))), at = new Map(), beside = new Map(), own = new Map(); for (const t of sheet) t.c.forEach((i, k) => { at.set(of[i], points[i].p.clone()); (own.get(of[i]) || own.set(of[i], new Set()).get(of[i])).add(i); const l = beside.get(of[i]) || beside.set(of[i], new Set()).get(of[i]); l.add(of[t.c[(k + 1) % 3]]).add(of[t.c[(k + 2) % 3]]); });
  const edge = [...at].filter(([k]) => fast.has(k)).map(([, p]) => p), free = [...at].filter(([k, p]) => !fast.has(k) && edge.some((e) => e.distanceTo(p) < wide)).map(([k]) => k);
  for (let n = 0; n < rounds; n++) for (const k of free) { const m = V(0, 0, 0), l = beside.get(k); for (const j of l) m.add(at.get(j)); at.get(k).lerp(m.divideScalar(l.size), 0.6); }
  for (const k of free) for (const i of own.get(k)) points[i] = moved(cloth, points[i], at.get(k).clone());
}
/** The cloth behind the tail lay loose in its hole, a gap of one or two millimetres all round: its edge is sewn to the edge of the leggings, point by point. */
function joined(cloth, reach = 0.0032) {
  const { points } = cloth, line = new THREE.Line3(), at = V(0, 0, 0), SAME = 2e-5, sheets = groups(cloth, cloth.tris).filter((g) => g.length > 30).sort((a, b) => b.length - a.length); let count = 0;
  const rim = (list) => { const of = weld(points), edges = new Map(); for (const t of list) t.c.forEach((i, k) => { const j = t.c[(k + 1) % 3]; if (of[i] !== of[j]) edges.set(`${of[i]}_${of[j]}`, { t, a: i, b: j }); }); return [...edges].filter(([key]) => !edges.has(key.split("_").reverse().join("_"))).map(([, e]) => e).filter(({ a }) => points[a].p.y > 0.2 && points[a].p.y < 0.4 && points[a].p.z < -0.1); };
  const nearest = (edges, p) => { let best = null; for (const e of edges) { line.set(points[e.a].p, points[e.b].p); const t = line.closestPointToPointParameter(p, true), d = line.at(t, at).distanceTo(p); if (!best || d < best.d) best = { e, t, d }; } return best; };
  const split = (list, edges, e, q) => { // a new point on an edge: its triangle becomes two
    const n = points.push(q) - 1, { t, a, b } = e, far = t.c.find((i) => i !== a && i !== b), more = { ...t, c: [n, b, far] }; t.c = [a, n, far]; cloth.tris.push(more); list.push(more); for (const o of edges) if (o !== e && o.t === t && o.a === b) o.t = more; e.b = n; edges.push({ t: more, a: n, b }); return n; };
  const base = sheets[0]; for (const sheet of sheets.slice(1)) {
    const hole = rim(base), edge = rim(sheet), own = new Set(sheet.flatMap((t) => t.c)), seam = new Set(), places = new Map(edge.map(({ a }) => [points[a].p.toArray().join(), points[a].p.clone()]));
    for (const p of places.values()) { // 1. every point on the edge of the loose piece comes to the edge of the leggings
      const hit = nearest(hole, p); if (!hit || hit.d > reach) continue; const { e, t } = hit, long = points[e.a].p.distanceTo(points[e.b].p), to = t * long < 0.0004 ? points[e.a] : (1 - t) * long < 0.0004 ? points[e.b] : points[split(base, hole, e, mix(points[e.a], points[e.b], t))];
      for (const i of own) if (!seam.has(i) && points[i].p.distanceTo(p) < SAME) { points[i] = { ...to, p: to.p.clone() }; seam.add(i); count++; }
    }
    for (const { a } of hole) { // 2. and gets a point wherever the leggings have one
      const { p } = points[a], near = edge.filter((e) => seam.has(e.a) && seam.has(e.b)), hit = near.length && nearest(near, p); if (!hit || hit.d > reach / 2 || [hit.e.a, hit.e.b].some((i) => points[i].p.distanceTo(p) < SAME)) continue; seam.add(split(sheet, edge, hit.e, { ...points[a], p: p.clone() })); }
    evened(cloth, sheet, base); base.push(...sheet);
  }
  const of = weld(points); cloth.tris = cloth.tris.filter((t) => new Set(t.c.map((i) => of[i])).size === 3); return count;
}
/** Which way is right on leggings: round each leg below, round the body above. */
const legWay = (x, z) => (m) => { const k = smooth(0.1, 0.3, m.y), X = x * (1 - k), Z = z * (1 - k) + 0.04 * k; return V(m.z - Z, 0, -(m.x - X)).normalize(); };
/** Moves the cloth under the foot by that much, away from the skin: the net lies closest, the sock over it. */
const underFoot = (cloth, by) => cloth.points.forEach((q, i) => { const n = V(...q.n).transformDirection(cloth.at), k = by * smooth(0.045, 0.02, q.p.y); if (k) cloth.points[i] = moved(cloth, q, q.p.clone().addScaledVector(n, k), n); });
/** The plush stars keep their shape and get new cloth. */
function stars(cloth, list, who) {
  if (who === "penguin") { const ids = new Set(list.flatMap((t) => t.c)); for (const i of ids) { const q = cloth.points[i], s = Math.sign(q.p.x), by = s * 0.95, mid = V(s * LEG.x, 0, LEG.z), up = V(0, 1, 0), n = V(...q.n).transformDirection(cloth.at).applyAxisAngle(up, by); cloth.points[i] = moved(cloth, q, q.p.clone().sub(mid).applyAxisAngle(up, by).add(mid), n); } } // its feet stick out in front: the star sits at the side
  for (const t of list) Object.assign(t, { kind: "Plush", tone: "star" }); cloth.tris.push(...list); for (const t of list) { const n = normalOf(cloth, t).toArray().map(Math.abs), k = n.indexOf(Math.max(...n)), [x, y] = [[2, 1], [0, 2], [0, 1]][k]; t.uv = t.c.map((i) => { const p = cloth.points[i].p.toArray(); return [p[x], p[y]]; }); } }
/** For tubes that lie on a sock: how much further out they have to go because the sock itself stands off the leg there. */
function onSock(cloth, top, thick = 0.0042) {
  const place = [], N = 72, H = 7, step = 0.006; for (const t of cloth.tris) for (const i of t.c) place.push(...cloth.points[i].p.toArray()); const tree = new MeshBVH(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(Float32Array.from(place), 3)), { indirect: true }), ray = new THREE.Ray();
  const maps = Object.fromEntries([1, -1].map((s) => { let rows = Array.from({ length: H }, (_, k) => Array.from({ length: N }, (_, i) => { const a = (i / N) * TAU, y = top - 0.002 - k * step; ray.origin.set(s * LEG.x, y, LEG.z); ray.direction.set(s * Math.sin(a), 0, Math.cos(a)); const far = Math.max(0, ...tree.raycast(ray, THREE.DoubleSide).filter((h) => s * h.point.x > 0.001).map((h) => h.distance)); return Math.max(0, far - legSkin(a, y) - thick); }));
    rows = rows.map((row, k) => row.map((_, i) => Math.max(...[-1, 0, 1].flatMap((d) => [-1, 0, 1].map((e) => rows[clamp(k + d, 0, H - 1)][(i + e + N) % N]))))); for (let n = 0; n < 2; n++) rows = rows.map((row) => row.map((v, i) => (v + row[(i + 1) % N] + row[(i + N - 1) % N]) / 3)); return [s, rows]; }));
  return (s, a, y) => { const k = clamp((top - 0.002 - y) / step, 0, H - 1.001), i = (((a / TAU) % 1) + 1) % 1 * N, [k0, i0] = [Math.floor(k), Math.floor(i)], at = (row) => row[i0 % N] + (row[(i0 + 1) % N] - row[i0 % N]) * (i - i0); return at(maps[s][k0]) + (at(maps[s][k0 + 1]) - at(maps[s][k0])) * (k - k0); };
}
/** Socks: a rib turned over at the top, bands below it, [how far down from the place under the cuff, cloth, colour], and a sole that is laid flat. */
function socks(cloth, like, cuff, bands, pictures, { sole, who }) {
  const stripes = who === "penguin" ? bands.slice(0, -1) : []; if (stripes.length) bands = bands.slice(-1); // above its toes the sock lies in creases: there the stripes are a band of their own
  underFoot(cloth, 0.0014); const { points } = cloth, floor = 0.017, top = 0.13, even = []; for (const y of [top, floor]) cutAlong(cloth, points.map((q) => (q.p.y - y) * 20)); cloth.tris = cloth.tris.filter((t) => middleOf(cloth, t).y < top);
  const down = farFrom(openEdges(cloth).filter(([a, b]) => Math.min(a.y, b.y) > top - 0.002)); for (const [d] of bands) if (d < 1) cutAlong(cloth, points.map((q) => (down(q.p) - d) * 20));
  for (const s of [1, -1]) cutAlong(cloth, points.map((q) => (q.p.x * s > 0 ? wrap(Math.atan2(q.p.x - s * LEG.x, q.p.z - LEG.z) + Math.PI) : 9)), { far: 1.2, which: (t) => middleOf(cloth, t).x * s > 0 });
  for (const t of cloth.tris) { const m = middleOf(cloth, t), d = down(m), [, kind, tone] = bands.find((b) => d < b[0]); Object.assign(t, m.y < floor ? { kind: sole[0], tone: sole[1], hem: "sole" } : { kind, tone, hem: undefined }, { side: Math.sign(m.x) }); }
  for (const s of [1, -1]) for (const kind of new Set([...bands.map((b) => b[1]), sole[0]])) for (const hem of [undefined, "sole"]) { const list = cloth.tris.filter((t) => t.side === s && t.kind === kind && t.hem === hem); if (list.length) even.push(`${kind} ${layPattern(cloth, list, { way: hem ? () => V(1, 0, 0) : (m) => V(m.z - LEG.z, 0, -(m.x - s * LEG.x)).normalize(), turn: hem ? undefined : turnRound(Math.PI, s * LEG.x, LEG.z), whole: hem ? undefined : pictures[kind].wide, relax: 14 }).join("/")}`); }
  const over = onSock(cloth, top); cloth.over = over;
  for (const s of [1, -1]) legTube(cloth, like, s, [[0.132, 0.005], [0.14, 0.0055], [0.1425, 0.0075], [0.1415, 0.0098], [0.136, 0.0108], [0.128, 0.0108], [0.1205, 0.0106], [0.1185, 0.009], [0.119, 0.0068]], { kind: "Cuff", tone: cuff }, { around: 72, c: pictures.Rib, slope: 0, over });
  for (const s of [1, -1]) stripes.forEach(([d, kind, tone], k) => { const from = k ? stripes[k - 1][0] : 0.008, low = k === stripes.length - 1; legTube(cloth, like, s, [0, 0.5, 1].map((t) => [top - from - (d - from) * t, 0.0082 - (low && t === 1 ? 0.003 : 0)]), { kind: "Band", tone }, { around: 72, c: pictures[kind], slope: 0, over }); });
  pictures.Cuff = pictures.Rib; if (stripes.length) pictures.Band = pictures[stripes[0][1]]; return even.join(", "); // cuff and stripes lie on the sock: they go exactly with it
}
/** A net of twisted cords with a small knot at every crossing. */
const netCloth = () => once("Net", async () => {
  const S = 512, wide = 0.064, cells = 2, half = 0.00135, { data, info } = await sharp(path.join(PRINTS, "cord.webp")).greyscale().raw().toBuffer({ resolveWithObject: true }), step = info.channels, tall = wide * 1.12, high = new Float32Array(S * S), dense = new Float32Array(S * S), tone = new Float32Array(S * S), cord = (u, v) => data[step * (clamp(Math.floor(v * info.height), 0, info.height - 1) * info.width + Math.floor((((u % 1) + 1) % 1) * info.width))] / 150;
  const [cw, ch] = [wide / cells, tall / cells], long = Math.hypot(cw, ch), lean = (cw * ch) / long; // each thread runs from corner to corner of a cell
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const X = ((x + 0.5) / S) * wide, Y = ((y + 0.5) / S) * tall; let best = -1, light = 1;
    for (const d of [1, -1]) { const k = X / cw + (d * Y) / ch, off = (k - Math.round(k)) * lean, along = ((X / cw - (d * Y) / ch) / 2) * long, r = Math.abs(off) / half; if (r < 1) { const h = Math.sqrt(1 - r * r) + 0.06 * d; if (h > best) { best = h; light = cord(along / 0.011, 0.5 + 0.46 * (off / half)); } } }
    const kx = X / cw, ky = Y / ch, near = (p, q) => Math.hypot((kx - p) * cw, (ky - q) * ch), knot = Math.min(near(Math.round(kx), Math.round(ky)), near(Math.floor(kx) + 0.5, Math.floor(ky) + 0.5)) / (1.75 * half); if (knot < 1) { const h = 1.25 * Math.sqrt(1 - knot * knot) + 0.3; if (h > best) { best = h; light = 1.05 * cord(knot * 0.3 + X / 0.009, 0.5 + 0.3 * Math.sin(9 * Math.atan2(ky - Math.round(ky), kx - Math.round(kx)))); } }
    const i = y * S + x; dense[i] = best > 0 ? 1 : 0; high[i] = Math.max(0, best); tone[i] = light;
  }
  const soft = softened(dense, S, S, 1), map = Buffer.alloc(4 * S * S), bumps = Buffer.alloc(3 * S * S), orm = Buffer.alloc(3 * S * S), at = (x, y) => high[((y + S) % S) * S + ((x + S) % S)], strong = (half / wide) * S;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = y * S + x, v = Math.round(255 * clamp(0.93 * (0.55 + 0.45 * tone[i]) * (0.72 + 0.28 * clamp(high[i])))) ; map[4 * i] = map[4 * i + 1] = map[4 * i + 2] = v; map[4 * i + 3] = Math.round(255 * soft[i]); const a = ((at(x - 1, y) - at(x + 1, y)) / 2) * strong * 0.8, b = ((at(x, y + 1) - at(x, y - 1)) / 2) * strong * 0.8, l = Math.hypot(a, b, 1); [a, b, 1].forEach((w, k) => { bumps[3 * i + k] = Math.round(127.5 * (w / l + 1)); }); orm[3 * i] = Math.round(255 * (0.6 + 0.4 * clamp(high[i]))); orm[3 * i + 1] = Math.round(255 * clamp(0.82 - 0.12 * (tone[i] - 1))); }
  const webp = (data, channels, quality) => sharp(data, { raw: { width: S, height: S, channels } }).webp({ quality, alphaQuality: 90, effort: 6, smartSubsample: true }).toBuffer(); return { map: await webp(map, 4, 84), normal: await webp(bumps, 3, 76), orm: await webp(orm, 3, 76), wide, tall };
});
async function legs(id, who) {
  const file = `${id}-${who}`, from = path.join(FROM, `${file}.glb`), cloth = await takeApart(from, () => "x", { many: true }), like = oldPlace(cloth, cloth.tris.filter((t) => !t.part)), { pictures, tones, note = "" } = await RECIPES[id](cloth, who, like), scale = V(0, 0, 0).setFromMatrixScale(cloth.at).x, cloths = {};
  shaded(cloth); for (const [kind, c] of Object.entries(pictures)) { const look = LOOK[kind] || LOOK.Jersey, fur = look.fur && { fur: { ...look.fur, length: +(look.fur.length / scale).toFixed(5), density: Math.round(c.wide / look.fur.density) } }; cloths[kind] = { name: `${NAMES[id]}_${kind}`, ...look, ...fur, ...c, ...(kind === "Frill" ? { both: true } : {}), ...(["Cuff", "Band", "Frill", "Seam"].includes(kind) ? { flat: true } : {}) }; }
  write(cloth, cloths, tones, file, fs.statSync(from).size, note);
}

if (!OUT || !args.length) throw new Error(`Say which items and where to write, for example: all --out folder. Known: ${[...Object.keys(LEGGINGS), ...Object.keys(RECIPES)].join(", ")}`);
fs.mkdirSync(OUT, { recursive: true });
for (const [id, item] of Object.entries(LEGGINGS)) if (args.includes(id) || args.includes("all") || args.includes("leggings")) for (const who of ONLY) await leggings(id, who, item);
for (const id of Object.keys(RECIPES)) if (args.includes(id) || args.includes("all") || args.includes("legs")) for (const who of ONLY) await legs(id, who);
