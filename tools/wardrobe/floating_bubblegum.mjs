// Floating Bubblegum Streetwear: cap, goggles, top with flower emblems, flower garland, wide shimmering pants, slouchy jacket and platform shoes,
// after the user's model Floating_Bubblegum_Streetwear.blend and their photo of shimmering, washed denim.
//
//   node tools/wardrobe/floating_bubblegum.mjs                          all items, written to public/models
//   node tools/wardrobe/floating_bubblegum.mjs bubblegum-cap --out dir  one item, written somewhere else
//
// The fabrics (art/wardrobe_prints/floating-bubblegum) were made with Codex: grey close-ups that are dyed here.
// Sizes: front = +x, up = +y, the right paw = +z, 1.36 units for a metre (soft_shapes.mjs).
import path from "node:path";
import sharp from "sharp"; // comes with Next.js
import {
  ARMS, C, DEG, HEAD, TAU, onHead, armOf, band, body, clad, clamp, closed, cord, even, fabric, headAt, lerp, light, makeItems, neckline, onto, outside, paint, panel, printed, ring, stays, studLine, studs, torso, trimmed, way,
} from "./outfit_kit.mjs";
import { MeshBVH } from "three-mesh-bvh";
import { REPO, THREE, V, around, cushion, ink, mix, moved, noise, puffs, rounded, second, shade, sheet, smooth, standing, tube } from "./soft_shapes.mjs";
import { CAP, wornGoggles, looks, skinned, smoothArt, stitches, tinted } from "./sewn_shapes.mjs";
import { croppedTee, finer, tiedHoodie, widePants } from "./draped_shapes.mjs";
import { HOODIE_PARTS, hoodieMoves } from "./room_shapes.mjs";

const OUT = "floating-bubblegum/";
// The game's light makes colours paler, so these are stronger than they look on the friends.
const AQUA = ink("#4fdcd4"), TEE = ink("#4bdccb"), PINK = ink("#ff6fbd"), ROSE = ink("#ff4fa6"), LILAC = ink("#ab7cff"), YELLOW = ink("#ffdc4a"), SKY = ink("#6fc4ff"), CREAM = ink("#ffeabf"), WHITE = [1, 1, 1];

// ---- fabrics
const canvas = (colour, more = {}) => fabric(`${OUT}canvas.webp`, { wide: 0.2, size: 512, colour, own: 0, deep: 0.9, high: 0.0035, ...more });
const jersey = (colour, more = {}) => fabric(`${OUT}jersey.webp`, { wide: 0.21, size: 512, colour, own: 0, deep: 0.8, high: 0.0022, ...more });
const nubuck = (colour, more = {}) => fabric(`${OUT}nubuck.webp`, { wide: 0.26, size: 384, colour, own: 0, deep: 0.9, high: 0.0012, ...more });

// ---- small parts
/** Flat, sharp facets, like cut candy: every triangle gets its own corners. */
function faceted(s) { const g = s.g.toNonIndexed(); g.computeVertexNormals(); const n = g.attributes.position.count; g.setIndex(Array.from({ length: n }, (_, i) => i)); const uv = new Float32Array(2 * n).fill(0.5); return { g, uv, pat: uv.slice() }; }
/** A panel of fallen cloth: at(u, v) -> { p, n, h }. The light follows the whole cloth, so its seams do not show as edges. */
function draped(at, nu, nv, tint) {
  const got = new Map(), look = (u, v) => { const id = `${u.toFixed(5)}|${v.toFixed(5)}`; if (!got.has(id)) got.set(id, at(u, v)); return got.get(id); };
  const s = panel((u, v) => look(u, v).p, nu, nv, { facing: () => V(0, 0, 0) }), N = s.g.attributes.normal, P = s.g.attributes.position, ix = s.g.index.array, e = V(0, 0, 0), f = V(0, 0, 0), a = V(0, 0, 0); let sum = 0;
  for (let i = 0; i < N.count; i++) { const { n } = look(s.pat[2 * i], s.pat[2 * i + 1]); N.setXYZ(i, n.x, n.y, n.z); }
  for (let i = 0; i < ix.length; i += 3) { a.fromBufferAttribute(P, ix[i]); e.fromBufferAttribute(P, ix[i + 1]).sub(a); f.fromBufferAttribute(P, ix[i + 2]).sub(a); sum += e.cross(f).dot(a.fromBufferAttribute(N, ix[i])); }
  if (sum < 0) for (let i = 0; i < ix.length; i += 3) [ix[i + 1], ix[i + 2]] = [ix[i + 2], ix[i + 1]];
  s.tint = (p, u, v) => tint(p, look(u, v).h, u, v); return s;
}
/** Cloth whose rows are not equally long everywhere: the pattern follows each column's own length, so it is not pulled. */
function unpulled(s, nu, nv) { const P = s.g.attributes.position, at = (i, j) => V(0, 0, 0).fromBufferAttribute(P, i * (nv + 1) + j); for (let i = 0; i <= nu; i++) for (let j = 0, d = 0; j <= nv; j++) { if (j) d += at(i, j).distanceTo(at(i, j - 1)); s.uv[2 * (i * (nv + 1) + j) + 1] = -d; } return s; }
/** Worn foil on washed denim: the colour changes over the folds, like light on a soap bubble. high: on top of the fold, deep: between folds, side: washed out here and there. */
const shimmer = ({ base, high, deep, side }) => (p, h) => {
  const a = noise(p.x * 3.1 + 7, p.y * 3.7, p.z * 3.1 + 3), b = noise(p.x * 5.3, p.y * 2.3 + 11, p.z * 5.3 + 5), k = h + 0.9 * (a - 0.5);
  let c = mix(base, high, smooth(0.22, 0.95, k)); c = mix(c, deep, smooth(-0.1, -0.8, k)); c = mix(c, side, 0.75 * smooth(0.52, 0.72, b) * smooth(-0.7, 0.2, h) * smooth(0.3, 0.46, Math.abs(p.z))); const dark = lerp(1, 0.74, smooth(0, -0.9, h)); return c.map((x) => x * dark);
};
/** The cotton of the flower tee; the garland needs it too, because it lies on it. */
function teeCloth() {
  const LOW = 0.622, CUT = 0.142, WIDE = 0.0165, BELTS = [0.682, 0.743], SEAM = 0.042, tee = croppedTee({ CUT, BELTS, SEAM, armOf, wide: WIDE }), fine = finer(body, (p, q) => p.y > 0.53 && p.y < 1.06 && q.tail < 0.3 && (q.arm < 0.5 || armOf(p).down(p) < CUT + 0.05));
  const cloth = second(fine, (p, q) => (q.arm > 0.5 ? armOf(p).down(p) < CUT : p.y > LOW - 0.02 && p.y < 0.985), tee.off, { soft: 1, arms: true }), P = cloth.g.attributes.position;
  for (let i = 0; i < P.count; i++) if (P.getY(i) < LOW && Math.abs(P.getZ(i)) < 0.56) P.setY(i, LOW);
  return { LOW, CUT, WIDE, BELTS, SEAM, tee, cloth };
}
/** The big print goes round the body in one piece, REPEATS times; `CENTRE` (a place on the picture, 0 to 1) sits in the middle of the chest. The sleeves are cut from the same cloth. */
const REPEATS = 4, TILE_WIDE = 0.68, CENTRE = [0.275, 0.355], CHEST = 0.82;
function onTheRound(s, tee, art) {
  const P = s.g.attributes.position, N = s.g.attributes.normal, ix = s.g.index.array, pos = [], nor = [], uv = [], pat = [], index = [], at = new Map(), rim = ring((t) => torso(0.8, t, 0.03).p.distanceTo(V(C, 0.8, 0)), { n: 60, soft: 2 }), v3 = (i) => V(0, 0, 0).fromBufferAttribute(P, i);
  for (let i = 0; i < ix.length; i += 3) {
    const t = [ix[i], ix[i + 1], ix[i + 2]], arm = t.reduce((a, k) => a + s.pat[2 * k], 0) / 3 > 0.5, m = t.reduce((a, k) => a + P.getZ(k), 0) > 0 ? 1 : -1; let first = null;
    for (const k of t) {
      const p = v3(k); let u, v;
      if (arm) { const { t: down, q } = tee.round(p); u = (-m * q) / TAU; v = [0.31 * m, 0.13 + down / art.tall]; if (first === null) first = u; u += Math.round(first - u); u = (u * TAU * 0.15) / art.wide + v[0]; v = v[1]; }
      else { const a = Math.atan2(p.z, p.x - C), r = Math.hypot(p.x - C, p.z); u = -a / TAU; if (first === null) first = u; u += Math.round(first - u); u = u * REPEATS + CENTRE[0]; v = CENTRE[1] - (p.y + 0.75 * Math.max(0, rim(a) - r) * smooth(0.8, 0.9, p.y) - CHEST) / art.tall; }
      const id = `${k}|${arm ? 1 : 0}|${Math.round(u * 500)}`; if (!at.has(id)) { at.set(id, pos.length / 3); pos.push(p.x, p.y, p.z); nor.push(N.getX(k), N.getY(k), N.getZ(k)); uv.push(u, v); pat.push(s.pat[2 * k], 0); } index.push(at.get(id));
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(index); s.g = g; s.uv = Float32Array.from(uv); s.pat = Float32Array.from(pat);
}
/**
 * Flower emblems, sewn on: a puffy five-petalled flower in the colours of the garland with a smooth, round, glossy dome in its middle.
 * list: [{ p, n, w, k }]: place, direction, how wide (half), which colours. of(p): the emblem a point belongs to: { p, along, high }.
 */
function emblems(list, { petals = 35, round = 16 } = {}) {
  const GARLAND = [["#ff62ae", "#ffd94f"], ["#ffd64a", "#ff5fa8"], ["#ff8d6a", "#fff0b8"], ["#b58dff", "#ffd94f"], ["#fff0f7", "#ff6fb5"]].map((l) => l.map(ink)), pos = [], index = [], col = [], all = [];
  list.forEach(({ p, n, w, k: which = 0 }) => {
    const N = n.clone().normalize(), X = V(0, 1, 0).addScaledVector(N, -N.y).normalize(), Y = N.clone().cross(X), [petal, dome] = GARLAND[which % 5], twist = 0.5 * which, at = (a, r, z) => p.clone().addScaledVector(X, r * Math.cos(a + twist)).addScaledVector(Y, r * Math.sin(a + twist)).addScaledVector(N, z);
    const add = (q, c) => { pos.push(q.x, q.y, q.z); col.push(...c); }, strip = (from, count, rows, inwards) => { for (let k = 0; k < rows - 1; k++) for (let j = 0; j < count; j++) { const a = from + k * count + j, b = from + k * count + ((j + 1) % count); index.push(...(inwards ? [a, b, a + count, b, b + count, a + count] : [a, a + count, b, b, a + count, b + count])); } };
    all.push({ p: p.clone(), N, w });
    const first = pos.length / 3; for (const e of [0.42, 0.72, 0.92, 1]) for (let j = 0; j < petals; j++) { // every petal is a circle
      const a = (j / petals + 0.1) * TAU, phi = ((a + TAU / 10) % (TAU / 5)) - TAU / 10, q = Math.cos(2.5 * phi), rim = 0.61 * Math.cos(phi) + Math.sqrt(Math.max(0, 0.152 - (0.61 * Math.sin(phi)) ** 2)), wide = lerp(0.85, rim, smooth(0.35, 0.85, e));
      add(at(a, w * e * wide, -0.0025 + 0.42 * w * (1 - e ** 3.4) * (0.45 + 0.55 * q) * lerp(0.35, 1, smooth(0.4, 0.74, e))), shade(mix(mix(petal, dome, 0.35), mix(petal, WHITE, 0.3 * smooth(0.6, 1, e)), smooth(0.4, 0.8, e)), lerp(0.76, 1, smooth(0, 0.6, q))));
    }
    strip(first, petals, 4);
    // Its back, for when a friend bends and the edge lifts off the cloth.
    const back = pos.length / 3; for (let j = 0; j < petals; j++) { const q = 3 * (first + 3 * petals + j); add(V(pos[q], pos[q + 1], pos[q + 2]), petal); } add(at(0, 0, -0.003), petal); for (let j = 0; j < petals; j++) index.push(back + j, back + petals, back + ((j + 1) % petals));
    const R = 0.47 * w, LOW = 0, HIGH = 0.65 * w, base = pos.length / 3; for (const f of [0, 24, 48, 70]) for (let j = 0; j < round; j++) add(at((j / round) * TAU, R * Math.cos(f / DEG), LOW + HIGH * Math.sin(f / DEG)), mix(shade(dome, f ? 1 : 0.8), WHITE, 0.25 * smooth(20, 90, f))); add(at(0, 0, LOW + HIGH), mix(dome, WHITE, 0.35)); strip(base, round, 4, true);
    for (let j = 0; j < round; j++) index.push(base + 3 * round + j, base + 3 * round + ((j + 1) % round), base + 4 * round);
  });
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(index); g.computeVertexNormals();
  { const N = g.attributes.normal, P = g.attributes.position; let out = 0; for (let i = 0; i < P.count; i++) out += V(P.getX(i) - C, 0, P.getZ(i)).dot(V(N.getX(i), 0, N.getZ(i))); if (out < 0) { for (let i = 0; i < index.length; i += 3) [index[i + 1], index[i + 2]] = [index[i + 2], index[i + 1]]; g.setIndex(index); g.computeVertexNormals(); } }
  const uv = new Float32Array((pos.length / 3) * 2).fill(0.5), pat = Float32Array.from(uv, (_, i) => (i % 2 ? 0 : i / 2)); // pat: the number of the point
  return { g, uv, pat, tint: (p, i) => col.slice(3 * i, 3 * i + 3), of: (p) => { let best = null, far = 9; for (const c of all) { const d = p.clone().sub(c.p), z = d.dot(c.N); if (z < -0.008 || z > c.w) continue; const r = d.addScaledVector(c.N, -z).length(); if (r < 1.08 * c.w && r < far) { far = r; best = { p: c.p, along: c.N, high: z }; } } return best; } };
}
// Gloss comes from a low `rough`; more than a little `coat` turns black where it is seen flat, because there is nothing in the game to mirror.
const THREAD = { rough: 0.75, art: smoothArt }, RUBBER = { rough: 0.28, coat: 0.2, art: smoothArt }, CANDY = { rough: 0.16, coat: 0.25, art: smoothArt };


const ITEMS = {
  "bubblegum-cap": { slot: "hat", node: "BubblegumCap", async make() {
    const { centre, turned, BACK, low, edge, cap } = CAP, crown = [], brim = [], rubber = [], thread = [], mid = () => centre;
    const SEAMS = [0, 60, 120, 180, 240, 300], facing = looks(cap, mid, 0.5);
    for (const s0 of SEAMS) crown.push(panel((u, v) => { const s = s0 + 60 * u, h = lerp(90, edge(s), v ** 0.92), puff = Math.min(1, 7 * Math.min(u, 1 - u)); return cap(s, h, 0.0065 * Math.sqrt(puff) * smooth(90, 80, h)); }, 26, 18, { facing: mid }));
    for (const s of SEAMS) for (const d of [-1, 1]) thread.push(stitches((t) => { const h = lerp(edge(s + d * 3) + 2, 84, t), a = s + (d * 1.45) / Math.max(0.2, Math.cos(h / DEG)); return { p: cap(a, h, 0.0062), n: facing(a, h) }; }, { colour: LILAC }));
    // The edge is bound with the same cloth; two rows of thread above it.
    const rim = Array.from({ length: 72 }, (_, i) => { const s = 180 + BACK + ((360 - 2 * BACK) * i) / 71; return cap(s, low(s), 0.001); }), bow = Array.from({ length: 25 }, (_, i) => { const a = (i / 24) * Math.PI, s = 180 + BACK * Math.cos(a); return cap(s, Math.max(low(s), 11 + 30 * Math.sin(a)), 0.002); });
    crown.push(tube(rim, { a: 0.011, b: 0.014, mid: centre.toArray(), seg: 110, round: 9 }), tube(bow, { a: 0.011, b: 0.013, mid: centre.toArray(), seg: 60, round: 9 }));
    thread.push(stitches((t) => { const s = 180 + BACK + 4 + (360 - 2 * BACK - 8) * t; return { p: cap(s, low(s) + 3.4, 0.0062), n: facing(s, low(s) + 3.4) }; }, { colour: LILAC }));
    thread.push(stitches((t) => { const a = Math.PI * lerp(0.06, 0.94, t), s = 180 + (BACK + 4) * Math.cos(a), h = 11 + 34 * Math.sin(a); return { p: cap(s, h, 0.0062), n: facing(s, h) }; }, { colour: LILAC }));
    // Button on top, two little air holes in every panel.
    rubber.push(...tinted([moved(cushion((t) => [0.03 * Math.cos(t * TAU), 0.03 * Math.sin(t * TAU)], 0.016, { around: 24, rings: 5 }), standing(cap(0, 90, 0), [0, 1, 0], { up: [1, 0, 0] }))], LILAC));
    for (const s of SEAMS.map((x) => x + 30)) for (const d of [-1, 1]) { const p = cap(s + d * 1, 70 - 6 * d, 0.0075), n = facing(s, 70 - 6 * d); if (turned(s) < 60) continue; rubber.push(...tinted([moved(tube(Array.from({ length: 14 }, (_, i) => [0.0105 * Math.cos((i / 14) * TAU), 0.0105 * Math.sin((i / 14) * TAU), 0]), { closed: true, a: 0.0045, seg: 18, round: 7 }), standing(p, n))], LILAC)); }

    // The brim: stiff, a little bent, thick enough to show an edge.
    const WIDE = 60, root = (s) => cap(s, edge(s) + 1, 0.0), out = (s, r) => { const p = root(s), k = Math.abs(s) / WIDE, long = 0.43 * Math.max(0, 1 - k ** 4.6) ** 0.72; return p.add(V(long * r * Math.cos((s * 0.42) / DEG), -0.055 * r * r * (1 - k * k) - 0.05 * k * k * r, long * r * Math.sin((s * 0.42) / DEG))).add(V(0, -0.012, 0)); }, up = looks(out, (p) => V(p.x, p.y - 1, p.z), 0.02), T = 0.0095;
    const curve = [[0, 1], [0.5, 1], [0.9, 1], [0.985, 0.8], [1, 0], [0.985, -0.8], [0.9, -1], [0.5, -1], [0, -1]], along = (v) => { const x = v * 8, i = Math.min(7, Math.floor(x)), f = x - i; return [lerp(curve[i][0], curve[i + 1][0], f), lerp(curve[i][1], curve[i + 1][1], f)]; };
    brim.push(panel((u, v) => { const s = WIDE * 0.999 * Math.sin((2 * u - 1) * 0.5 * Math.PI), [r, side] = along(v); return out(s, r).addScaledVector(up(s, Math.min(0.96, Math.max(0.04, r))), T * side); }, 56, 24, { facing: (p) => V(p.x * 0.5 + 0.3, 1.6, 0) }));
    for (const r of [0.2, 0.36, 0.52, 0.68, 0.84]) thread.push(stitches((t) => { const s = lerp(-0.93, 0.93, t) * WIDE; return { p: out(s, r).addScaledVector(up(s, r), T), n: up(s, r) }; }, { colour: PINK }));

    const cloth = await canvas(AQUA), under = await canvas(LILAC, { size: 384 }), COTTON = { rough: 0.92, sheen: 0.35 };
    return { BubblegumCap_Canvas: { ...COTTON, sheenColor: "#d8fffb", art: cloth, shapes: clad(cloth, crown) }, BubblegumCap_Brim: { ...COTTON, sheenColor: "#efe2ff", art: under, shapes: clad(under, brim) }, BubblegumCap_Rubber: { ...RUBBER, shapes: rubber }, BubblegumCap_Thread: { ...THREAD, shapes: thread } };
  } },

  // As made they sit up on the cap; NoHood_Fit: on the bare forehead, OverEyes_Fit: over the eyes. On other hats and hoods: components/snow360Goggles.js.
  "bubblegum-goggles": { slot: "accessory", node: "BubblegumGoggles", async make() {
    const { up, morphs } = wornGoggles(); this.morphs = morphs;
    const elastic = await canvas(PINK, { size: 256, wide: 0.12 }), film = await fabric(`${OUT}lens.webp`, { wide: 1, size: 512, own: 1, deep: 1.1, high: 0, quality: 86 }); delete film.normal;
    return { BubblegumGoggles_Strap: { rough: 0.92, sheen: 0.35, sheenColor: "#ffd9ee", art: elastic, shapes: clad(elastic, up.strap) }, BubblegumGoggles_Rubber: { ...RUBBER, shapes: up.rubber }, BubblegumGoggles_Lens: { rough: 0.08, coat: 0.3, art: film, shapes: up.lens }, BubblegumGoggles_Thread: { ...THREAD, shapes: up.thread } };
  } },

  "bubblegum-top": { slot: "top", node: "BubblegumTop", async make() {
    // A snug cropped tee with a huge tropical print, short sleeves and a stand-up collar, as in the model. Where that has spikes, this has smooth round
    // flower emblems in the colours of the garland: two rows on straps round it, and larger ones along the shoulder seams.
    const { LOW, CUT, WIDE, BELTS, SEAM, tee, cloth } = teeCloth(), thread = [], ribs = [], straps = [], list = [], angle = (p) => Math.abs(Math.atan2(p.z, p.x - C)) * DEG;
    const at = (() => { const chest = onto(second(finer(body, (p, q) => q.arm < 0.62 && q.tail < 0.3 && p.y > 0.57 && p.y < 0.86, { times: 1 }), (p) => p.y > 0.59 && p.y < 0.84, (p) => tee.loose(p), { soft: 2 })), rings = new Map(); return (y, t, off = 0) => { const id = y.toFixed(4); if (!rings.has(id)) rings.set(id, ring((a) => chest(V(C, y, 0), way(a))?.d, { n: 120, soft: 6 })); const r = rings.get(id), p = V(C, y, 0).addScaledVector(way(t), r(t)), n = way(t + 0.04).multiplyScalar(r(t + 0.04)).sub(way(t - 0.04).multiplyScalar(r(t - 0.04))).cross(V(0, 1, 0)).normalize(); if (n.dot(way(t)) < 0) n.negate(); return { p: p.addScaledVector(n, off), n }; }; })();
    const round = (y, off, n = 110) => Array.from({ length: n }, (_, i) => at(y, (i / n) * TAU, off).p), FINE = { pitch: 0.025, long: 0.7, r: 0.0019 }, SEWN = ink("#dffcf6");
    // Ribbed hem, cuffs and stand-up collar.
    ribs.push(band(round(LOW + 0.002, 0.004), 0.0175, { thick: 0.0075, closed: true, mid: [C, LOW, 0], seg: 150, round: 12, flat: 2.6 }));
    for (const m of [1, -1]) { const { c, line } = ARMS[m].ring(CUT, 0.036, 60); ribs.push(band(line, 0.017, { thick: 0.0085, closed: true, mid: c, seg: 90, round: 12, flat: 2.6 })); }
    ribs.push(band(neckline(0.0255, 8).map((p) => p.setY(p.y - 0.002)), 0.062, { thick: 0.0125, closed: true, mid: [0.22, 0.965, 0], seg: 120, round: 14, flat: 2.6 }));
    // Two straps, sewn along both edges. The emblems on them get smaller towards the arms.
    for (const y of BELTS) {
      straps.push(band(round(y, 0.0065), WIDE, { thick: 0.0042, closed: true, mid: [C, y, 0], seg: 150, round: 12, flat: 4 })); for (const d of [-0.0118, 0.0118]) thread.push(stitches((t) => at(y + d, t * TAU, 0.0107), { ...FINE, colour: SEWN }));
      const line = new THREE.CatmullRomCurve3(round(y, 0.01, 72), true), n = Math.round(line.getLength() / 0.0785 / 2) * 2; for (let i = 0; i < n; i++) { const p = line.getPointAt(((i + (y === BELTS[0] ? 0.5 : 0)) / n) % 1), a = Math.atan2(p.z, p.x - C), g = at(y, a, 0.0095), side = smooth(50, 62, angle(p)) * smooth(116, 106, angle(p)); if (side < 0.8) list.push({ p: g.p, n: g.n, w: lerp(0.0365, 0.03, side), k: i + (y === BELTS[0] ? 2 : 0) }); }
    }
    // The shoulder seams: a thin piping in the groove of the cloth, and emblems on it, the largest on top.
    const skin = onto(cloth); for (const m of [1, -1]) {
      const A = ARMS[m], { c, line } = A.ring(SEAM, 0.024, 72), out = line.map((p) => p.clone().sub(c).normalize()), far = ring((t) => { const i = Math.round((t / TAU) * 72) % 72, hit = skin(c, out[i]); return hit && Math.abs(hit.d - line[i].distanceTo(c)) < 0.02 ? hit.d : line[i].distanceTo(c); }, { n: 72, soft: 2 }), on = (x) => { const i = Math.floor(x), f = x - i, w = out[((i % 72) + 72) % 72].clone().lerp(out[(((i + 1) % 72) + 72) % 72], f).normalize(); return { w, p: c.clone().addScaledVector(w, far((((x / 72) % 1) + 1) % 1 * TAU)) }; };
      ribs.push(tube(Array.from({ length: 72 }, (_, i) => on(i).p), { closed: true, a: 0.0062, b: 0.0062, mid: c, seg: 90, round: 8 }));
      const top = out.reduce((b, q, i) => (q.y > out[b].y ? i : b), 0), COUNT = 5; for (let i = 0; i < COUNT; i++) { const x = (i - (COUNT - 1) / 2) / ((COUNT - 1) / 2), { w, p } = on(top + x * 13.5); list.push({ p: p.addScaledVector(w, 0.001), n: w, w: lerp(0.047, 0.037, Math.abs(x)), k: i + (m > 0 ? 0 : 3) }); }
    }
    const flowers = emblems(list), PRINT = { tile: TILE_WIDE, across: 5 }, art = await printed(`${OUT}tropical.webp`, `${OUT}fleece.webp`, { ...PRINT, size: 1280, deep: 0.9, high: 0.0015, quality: 74, bumpy: 640 }), rib = await fabric(`${OUT}rib.webp`, { wide: 0.115, size: 512, colour: ink("#2fd6cb"), own: 0, deep: 0.95, high: 0.0042, quality: 80, bumpy: 384 }), lacquer = await fabric(`${OUT}patent.webp`, { wide: 0.12, size: 384, colour: ink("#19c3bf"), own: 0, deep: 0.8, high: 0.0008, quality: 80, bumpy: 256 });
    // A little deeper between the folds, beside the straps and under the collar.
    cloth.tint = (p, arm) => { const h = tee.high(p, { arm }), close = arm > 0.5 ? 0 : Math.max(...BELTS.map((y) => smooth(0.012, 0, Math.abs(Math.abs(p.y - y) - WIDE - 0.002)))), under = arm > 0.5 ? 0 : smooth(0.9, 0.94, p.y); return shade(WHITE, lerp(0.7, 1, smooth(-1, 0.3, h)) * (1 - 0.22 * close) * (1 - 0.2 * under)); };
    onTheRound(cloth, tee, art); tinted(ribs, WHITE); tinted(straps, WHITE);
    // Straps, seams and emblems move with the cloth they sit on; every emblem stays stiff.
    const cuff = (p) => { const A = armOf(p), t = A.down(p); return Math.abs(t - CUT) < 0.024 && p.clone().sub(A.a).addScaledVector(A.d, -t).length() < 0.25 && p.y > 0.5 && Math.abs(p.z) > 0.36 ? { root: p.clone().addScaledVector(A.d, CUT - 0.014 - t), down: V(0, 1, 0) } : false; }; // a cuff keeps its width when the arm bends
    const slice = (p) => at(BELTS.reduce((a, b) => (Math.abs(b - p.y) < Math.abs(a - p.y) ? b : a)), Math.atan2(p.z, p.x - C)).p; // every slice of a strap moves as one, so it never folds over
    this.rooted = { parts: /_(Emblems|Strap|Thread|Rib)$/, cloth: /_Jersey$/, find: (p, part) => { if (/_Rib$/.test(part)) return cuff(p); if (/_Emblems$/.test(part)) { const c = flowers.of(p); return c && { root: c.p, down: V(0, 1, 0) }; } return { root: slice(p), down: V(0, 1, 0) }; } };
    this.morphs = {
      CapeOn_Fit: (p) => { const c = flowers.of(p); return c ? c.along.clone().multiplyScalar(-0.5 * Math.max(0, c.high)) : V(0, 0, 0); }, // flatter under a cape
      PantsOn_Fit: (p) => V(p.x - C, 0, p.z).normalize().multiplyScalar(0.03 * smooth(0.7, 0.62, p.y) * (Math.abs(p.z) < 0.56 ? 1 : 0)),
      SkirtOn_Fit: (p) => V(p.x - C, 0, p.z).normalize().multiplyScalar(0.012 * smooth(0.7, 0.62, p.y) * (Math.abs(p.z) < 0.56 ? 1 : 0)),
    };
    return {
      BubblegumTop_Jersey: { rough: 0.88, sheen: 0.35, sheenColor: "#e6fffb", art, shapes: light([cloth], 0.09, 0.003) },
      BubblegumTop_Rib: { rough: 0.95, sheen: 0.45, sheenColor: "#dcfffa", art: rib, shapes: light(clad(rib, ribs, { even: true }), 0.5) },
      BubblegumTop_Strap: { rough: 0.22, coat: 0.2, art: lacquer, shapes: light(clad(lacquer, straps, { even: true }), 0.35) },
      BubblegumTop_Emblems: { rough: 0.17, coat: 0.25, art: smoothArt, shapes: [flowers] }, BubblegumTop_Thread: { ...THREAD, shapes: thread },
    };
  } },

  "bubblegum-necklace": { slot: "necklace", node: "BubblegumNecklace", async make() {
    // A full garland of tropical flowers, as thick as in the model and hanging down to a point in front: hibiscus with a long stamen, frangipani and leaves.
    // Their petals are photographs (petals.webp: hibiscus, frangipani, leaf, grain), cut out along their own ragged edges, bent like real ones and dyed in candy colours.
    const line = new THREE.CatmullRomCurve3(Array.from({ length: 40 }, (_, i) => { const t = (i / 40) * TAU, a = Math.abs(Math.atan2(Math.sin(t), Math.cos(t))), k = smooth(1.3, 0, a) ** 1.15, y = 0.945 + 0.015 * smooth(1.9, 2.7, a) - 0.085 * k; return torso(y, t, 0.06).p; }), true, "centripetal"), long = line.getLength();
    const flowers = [], TILE = { hibiscus: [0, 0], frangipani: [1, 0], leaf: [0, 1], grain: [1, 1] }, { data: sheetOf, info: { width: S } } = await sharp(path.join(REPO, "art/wardrobe_prints", OUT, "petals.webp")).ensureAlpha().raw().toBuffer({ resolveWithObject: true }), T = S / 2;
    /** Where a place of a petal (from its foot: x to the side, y to the tip, 1 long) lies on the picture. */
    const onSheet = ([i, j], x, y) => [(i + 0.5) / 2 + (x * (T - 14)) / S, (j + 1) / 2 - (7 + y * (T - 14)) / S], inPetal = (tile, x, y) => { const [u, v] = onSheet(tile, x, y); return sheetOf[4 * (Math.round(v * S) * S + Math.round(u * S)) + 3] > 127; };
    /** The outline of a petal as lines from its foot: [[angle, length], ...]. */
    const outline = (name, n) => { const reach = (a) => { let r = 0.05; while (r < 1.05 && inPetal(TILE[name], (r + 0.004) * Math.sin(a), (r + 0.004) * Math.cos(a))) r += 0.004; return r; }, end = (m) => { let a = 0; while (a < 1.4 && reach(m * (a + 0.02)) > 0.2) a += 0.02; return m * a; }, [a, b] = [end(-1), end(1)]; return Array.from({ length: n + 1 }, (_, i) => { const t = lerp(a, b, i / n); return [t, reach(t) - 0.006]; }); }, outlines = {}, cut = (name, n) => (outlines[name + n] ??= outline(name, n));
    /** One petal or leaf: thin, seen from both sides. turn: which way it points; bend(x, y, e): how high it stands (e: 0 at the foot, 1 on its edge). */
    const petal = (name, frame, r, turn, bend, tint, nu, nv) => {
      const edge = cut(name, nu), c = Math.cos(turn), n = Math.sin(turn), pos = [], uv = [], pat = [], index = [];
      edge.forEach(([a, R]) => { for (let j = 0; j <= nv; j++) { const e = lerp(0.06, 1, (j / nv) ** 0.85), x = e * R * Math.sin(a), y = e * R * Math.cos(a), p = V((x * n + y * c) * r, (-x * c + y * n) * r, bend(x, y, e) * r).applyMatrix4(frame); pos.push(p.x, p.y, p.z); uv.push(...onSheet(TILE[name], x, y)); pat.push(x, y); } });
      for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + nv + 1; index.push(a, a + 1, b, b, a + 1, b + 1); }
      const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(index); g.computeVertexNormals(); const N = g.attributes.normal, up = V(0, 0, 1).transformDirection(frame); let sum = 0; for (let i = 0; i < N.count; i++) sum += V(N.getX(i), N.getY(i), N.getZ(i)).dot(up); if (sum < 0) { for (let i = 0; i < index.length; i += 3) [index[i + 1], index[i + 2]] = [index[i + 2], index[i + 1]]; g.setIndex(index); g.computeVertexNormals(); }
      return { g, uv: Float32Array.from(uv), pat: Float32Array.from(pat), tint: (p, x, y) => tint(x, y, Math.hypot(x, y)) };
    };
    const grain = (s, colour) => { const P = s.g.attributes.position; s.uv = new Float32Array(2 * P.count); for (let i = 0; i < P.count; i++) { const [u, v] = onSheet(TILE.grain, 0.3 * Math.sin(9 * P.getX(i) + 31 * P.getY(i)), 0.5 + 0.3 * Math.sin(37 * P.getZ(i))); s.uv[2 * i] = u; s.uv[2 * i + 1] = v; } s.pat = s.uv.slice(); s.tint = typeof colour === "function" ? colour : () => colour; s.solid = true; return s; };
    const dot = (p, r, colour) => { const from = new THREE.IcosahedronGeometry(r, 0).attributes.position, at = new Map(), pos = [], nor = [], index = []; for (let i = 0; i < from.count; i++) { const q = V(from.getX(i), from.getY(i), from.getZ(i)), k = q.toArray().map((x) => Math.round(x * 1e5)).join(); if (!at.has(k)) { at.set(k, pos.length / 3); pos.push(q.x + p.x, q.y + p.y, q.z + p.z); const e = q.normalize(); nor.push(e.x, e.y, e.z); } index.push(at.get(k)); } const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(index); return grain({ g }, colour); };
    /** A small cup behind the petals, so that nobody looks through between their feet. high, tint: over the distance from the middle. */
    const heartOf = (f, r, wide, high, tint) => { const pos = [], uv = [], pat = [], index = [], n = 10; for (let k = 0; k < 3; k++) for (let i = 0; i < (k ? n : 1); i++) { const d = (wide * k) / 2, a = (i / n) * TAU, p = V(d * r * Math.cos(a), d * r * Math.sin(a), high(d) * r).applyMatrix4(f); pos.push(p.x, p.y, p.z); uv.push(...onSheet(TILE.grain, d * Math.cos(a), 0.5 + d * Math.sin(a))); pat.push(d, 0); } for (let i = 0; i < n; i++) { const j = (i + 1) % n; index.push(0, 1 + i, 1 + j, 1 + i, 1 + n + i, 1 + j, 1 + j, 1 + n + i, 1 + n + j); } const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(index); g.computeVertexNormals(); return { g, uv: Float32Array.from(uv), pat: Float32Array.from(pat), tint: (p, d) => tint(d) }; };
    const POLLEN = ink("#ffc21f"), LEAF = ink("#7ff08f"), DEEP = ink("#3fbf78");
    /** Five wide petals, each lying over the next, deep in the throat and turned back at the edge; a long column with pollen comes out of it. set: petal, throat, edge. */
    const hibiscus = (f, r, [main, throat, edge], seed, fine) => {
      for (let i = 0; i < 5; i++) { const w = seed * 3 + i * 1.7, open = 1 + 0.12 * Math.sin(w * 2.1); flowers.push(petal("hibiscus", f, r * (1 + 0.05 * Math.sin(w * 3.7)), seed + (i / 5) * TAU, (x, y, e) => { const d = Math.hypot(x, y), a = Math.atan2(x, y); return 0.06 + 0.5 * open * d ** 0.8 - 0.42 * d ** 3.2 + 0.24 * x + 0.12 * x * x + e ** 4 * (0.035 * Math.sin(7 * a + w) + 0.02 * Math.sin(15 * a + 2 * w)); }, (x, y, d) => { const a = Math.atan2(x, y), ray = 0.12 * Math.cos(a * 26) * smooth(0.55, 0.2, d); return shade(mix(mix(throat, main, smooth(0.16, 0.5, d + ray)), edge, 0.8 * smooth(0.6, 1, d)), lerp(0.62, 1, smooth(0.05, 0.42, d))); }, fine ? 18 : 12, fine ? 7 : 5)); }
      flowers.push(heartOf(f, r, 0.42, (d) => 0.06 + 0.5 * d ** 0.8 - 0.42 * d ** 3.2 - 0.075, (d) => mix(throat, main, smooth(0.16, 0.5, d))));
      const lean = V(0.26 * Math.cos(seed + 0.63), 0.26 * Math.sin(seed + 0.63) + 0.1, 0), stem = (k) => V(lean.x * k ** 1.7, lean.y * k ** 1.7, 0.04 + 0.98 * k).multiplyScalar(r), put = (q) => q.applyMatrix4(f), n = fine ? 18 : 12;
      flowers.push(grain(tube([0, 0.3, 0.6, 0.95].map((k) => put(stem(k))), { a: 0.032 * r, seg: 6, round: 5 }), mix(main, CREAM, 0.55)));
      for (let i = 0; i < n; i++) { const k = 0.5 + (0.4 * i) / n, a = i * 2.4, q = stem(k).add(V(Math.cos(a), Math.sin(a), 0.25).multiplyScalar(0.1 * r)); flowers.push(dot(put(q), (0.034 + 0.008 * Math.sin(i * 5)) * r, mix(POLLEN, CREAM, 0.25 + 0.25 * Math.sin(i * 3)))); }
      for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU, q = stem(0.98).add(V(Math.cos(a), Math.sin(a), 0.5).multiplyScalar(0.075 * r)); flowers.push(dot(put(q), 0.032 * r, throat)); }
    };
    /** Five smooth, waxy petals like a windmill, golden in the middle. */
    const frangipani = (f, r, [main, throat, edge], seed, fine) => {
      for (let i = 0; i < 5; i++) { const w = seed * 5 + i * 2.3; flowers.push(petal("frangipani", f, r * (1 + 0.04 * Math.sin(w)), seed + (i / 5) * TAU, (x, y, e) => { const d = Math.hypot(x, y); return 0.04 + (0.34 + 0.05 * Math.sin(w)) * d ** 0.9 - 0.22 * d ** 3 + 0.34 * x + 0.3 * x * x + 0.1 * e ** 5 * smooth(0, 0.3, x); }, (x, y, d) => shade(mix(mix(throat, main, smooth(0.14, 0.52, d + 0.25 * Math.abs(x))), edge, 0.75 * smooth(0.02, 0.32, x) * smooth(0.35, 0.8, d)), lerp(0.75, 1, smooth(0.02, 0.3, d))), fine ? 10 : 7, fine ? 5 : 4)); }
      flowers.push(heartOf(f, r, 0.26, (d) => 0.34 * d ** 0.9 - 0.05, () => shade(throat, 0.8)));
    };
    const leaf = (f, r, turn, seed) => flowers.push(petal("leaf", f, r, turn, (x, y) => 0.02 + 0.25 * y - 0.34 * y ** 2.4 + 0.55 * Math.abs(x) + 0.03 * Math.sin(9 * y + seed), (x, y) => mix(DEEP, LEAF, 0.35 + 0.5 * smooth(0.1, 0.9, y) + 0.12 * Math.sin(seed)), 8, 5));
    const HIBISCUS = [[ink("#ff3f9c"), ink("#a3064a"), ink("#ff8fcb")], [ink("#ffc92e"), ink("#c8143c"), ink("#ffe682")], [ink("#ff7a5c"), ink("#b80f3e"), ink("#ffb07a")], [ink("#b98aff"), ink("#a01070"), ink("#dcc4ff")], [ink("#ffd9ea"), ink("#d3165e"), ink("#fff2f8")]], FRANGIPANI = [[ink("#fff6ee"), ink("#ffbe18"), ink("#ffb3d9")], [ink("#ff9fd2"), ink("#ffb21a"), ink("#ff5fb2")], [ink("#ffeaa0"), ink("#ff9d1c"), ink("#fff3cf")], [ink("#e3d0ff"), ink("#ffc42a"), ink("#c39bff")], [ink("#ffc2a8"), ink("#ffa91a"), ink("#ff8f8a")]];
    // The garland is laid out flat first (x along it, y up, z out from the chest) and only then put round the neck. Flat, it is easy to see what lies over what:
    // every flower is tucked under the ones laid before it and stays above the top, so no petal cuts through another one or through the cloth.
    const start = (() => { let best = 0, far = -9; for (let i = 0; i < 400; i++) { const p = line.getPointAt(i / 400); if (p.x > far && Math.abs(p.z) < 0.02) { far = p.x; best = i / 400; } } return best; })(), on = (x) => { const t = (((start - x / long) % 1) + 1) % 1, p = line.getPointAt(t), along = line.getTangentAt(t).negate(), n = torso(p.y, Math.atan2(p.z, p.x - C), 0).n.clone(); n.y *= 0.3; /* also on the shoulders they look outwards */ n.addScaledVector(along, -n.dot(along)).normalize(); return { p, along, n, up: n.clone().cross(along).normalize() }; };
    const rough = Array.from({ length: 600 }, (_, i) => on((i / 600 - 0.5) * long)), spots = Array.from({ length: 601 }, (_, i) => { const q = rough[i % 600], n = V(0, 0, 0); for (let k = -36; k <= 36; k++) n.addScaledVector(rough[(i + k + 1200) % 600].n, 1 - Math.abs(k) / 37); n.addScaledVector(q.along, -n.dot(q.along)).normalize(); return { ...q, n, up: n.clone().cross(q.along).normalize() }; }), bare = (x, y, z) => { const k = ((((x / long + 0.5) % 1) + 1) % 1) * 599.999, i = Math.floor(k), f = k - i, [a, b] = [spots[i], spots[i + 1]], v = (key) => a[key].clone().lerp(b[key], f); const n = v("n").normalize(), up = v("up").normalize(), along = v("along").normalize(); return { p: v("p").addScaledVector(up, y).addScaledVector(n, z), n, up, along }; };
    const [ground, base] = (() => { // how far the top's cloth stands out, with its collar and, lower down, its emblems; and the same, smooth: the garland lies on that
      const bvh = new MeshBVH(teeCloth().cloth.g.clone()), CELL = 0.01, [W, H] = [Math.ceil(long / CELL), 44], raw = new Float32Array(W * H), at = (l, i, j) => l[(((i % W) + W) % W) * H + clamp(j, 0, H - 1)], from = (l, r, f) => { const out = new Float32Array(W * H); for (let i = 0; i < W; i++) for (let j = 0; j < H; j++) { const near = []; for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) if (Math.hypot(a, b) <= r + 0.5) near.push(at(l, i + a, j + b)); out[i * H + j] = f(near); } return out; };
      for (let i = 0; i < W; i++) for (let j = 0; j < H; j++) { const { p, n } = bare((i / W) * long, (j - H / 2) * CELL, 0.4), hit = bvh.raycastFirst(new THREE.Ray(p, n.clone().negate()), THREE.DoubleSide), foot = bare((i / W) * long, (j - H / 2) * CELL, 0).p; raw[i * H + j] = Math.max(-0.05, hit ? 0.4 - hit.distance : -0.05) + 0.045 * smooth(0.785, 0.765, foot.y) * smooth(0, 0.2, foot.x); if (foot.y > 0.93 && j) raw[i * H + j] = Math.max(raw[i * H + j] + 0.036, raw[i * H + j - 1]); }
      const wide = from(raw, 1, (l) => Math.max(...l)), mean = (l) => l.reduce((a, b) => a + b) / l.length, soft = from(from(from(wide, 4, (l) => Math.max(...l)), 8, mean), 8, mean), look = (l) => (x, y) => { const u = ((((x / long) % 1) + 1) % 1) * W, v = clamp(y / CELL + H / 2, 0, H - 1.001), i = Math.floor(u), j = Math.floor(v); return lerp(lerp(at(l, i, j), at(l, i + 1, j), u - i), lerp(at(l, i, j + 1), at(l, i + 1, j + 1), u - i), v - j); }, b = look(soft), g = look(wide);
      return [(x, y) => g(x, y) - b(x, y) + 0.004, b];
    })(), place = (x, y, z) => bare(x, y, z + base(x, y));
    const GRID = 0.004, WIDE = Math.round(long / GRID), HIGH = 130, over = new Float32Array(WIDE * HIGH).fill(9), cell = (x, y) => [((Math.round(x / GRID) % WIDE) + WIDE) % WIDE, Math.round(y / GRID) + HIGH / 2], NEAR = 8;
    /** The lowest place of everything laid so far, with a slope round it, so that petals bend under an edge instead of breaking at it. */
    const lay = (s) => { const P = s.g.attributes.position, ix = s.g.index.array; for (let i = 0; i < ix.length; i += 3) { const [a, b, c] = [0, 1, 2].map((k) => [P.getX(ix[i + k]), P.getY(ix[i + k]), P.getZ(ix[i + k])]), n = Math.ceil(Math.max(Math.hypot(a[0] - b[0], a[1] - b[1]), Math.hypot(a[0] - c[0], a[1] - c[1]), Math.hypot(c[0] - b[0], c[1] - b[1])) / GRID) + 1; for (let u = 0; u <= n; u++) for (let v = 0; v <= n - u; v++) { const w = n - u - v, at = [0, 1, 2].map((k) => (a[k] * u + b[k] * v + c[k] * w) / n), [gx, gy] = cell(at[0], at[1]); for (let dx = -NEAR; dx <= NEAR; dx++) for (let dy = -NEAR; dy <= NEAR; dy++) { const d = Math.hypot(dx, dy); if (d > NEAR || gy + dy < 0 || gy + dy >= HIGH) continue; const id = (((gx + dx + WIDE) % WIDE) * HIGH) + gy + dy, z = at[2] + Math.max(0, d - 2.5) * GRID * 1.6; if (z < over[id]) over[id] = z; } } } };
    const under = (s, soft = 0.014) => { const P = s.g.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), [gx, gy] = cell(x, y), c = over[gx * HIGH + clamp(gy, 0, HIGH - 1)] - 0.006; let z = P.getZ(i); if (z > c - soft) z = c - soft * Math.exp(-(z - c + soft) / soft); const g = ground(x, y); if (z < g + 0.01) z = g + 0.01 * Math.exp((z - g - 0.01) / 0.01); P.setZ(i, z); } };
    const garland = [], flower = (make, tuck = true) => { const from = flowers.length; make(); const mine = flowers.splice(from), P = mine[0].g.attributes.position, x = P.getX(0); mine.forEach((s) => (s.x = x)); if (tuck) mine.forEach((s) => under(s)); mine.forEach(lay); garland.push(...mine); };
    const frame = (x, turn, out, tilt = 0, high = 0) => standing(V(x, high + Math.sin(turn) * out, Math.cos(turn) * out), V(0, Math.sin(turn) + tilt, Math.cos(turn)).normalize()), big = (x) => lerp(1, 0.78, smooth(0.15, 1.0, Math.abs(x)));
    const N = Math.round(long / 2 / 0.19), step = long / 2 / N, all = Array.from({ length: 2 * N }, (_, i) => i - N + 1).sort((a, b) => Math.abs(a) - Math.abs(b));
    for (const i of all) { const x = i * step, k = Math.abs(i), m = Math.sign(i) || 1; flower(() => hibiscus(frame(x, i ? 0.05 * Math.sin(5 * i) : -0.05, 0.036, 0.1), 0.099 * big(x), HIBISCUS[k % 5], 0.4 + 1.3 * k + (m > 0 ? 0 : 0.7), k < 3), k > 0); }
    const between = all.map((i) => { const x = (i - 0.5) * step, c = Math.floor(Math.abs(x) / step), m = Math.sign(x); return { x, c, m, t: big(x), low: big(x) * (1 - 0.34 * Math.exp(-(((Math.abs(x) - long / 4) / 0.2) ** 2))) /* smaller beside the spikes on the shoulders */, front: Math.abs(x) < 2.6 * step, seed: 0.9 + 1.7 * c + (m > 0 ? 0 : 0.6) }; });
    for (const { x, c, low, front, seed } of between) flower(() => frangipani(frame(x, -0.42, 0.03, 0.12, -0.034 * low), 0.074 * low, FRANGIPANI[(2 * c + 1) % 5], seed, front));
    for (const { x, c, t, front, seed } of between) flower(() => frangipani(frame(x, 0.42, 0.026, 0, 0.044), 0.072 * t, FRANGIPANI[(2 * c) % 5], seed + 0.4, front));
    for (const { x, m, t, low, seed } of between) { flower(() => leaf(frame(x, 0, 0.012, 0, -0.03 * low), 0.125 * low * low, -Math.PI / 2 + 0.38 * m, seed)); flower(() => leaf(frame(x, 0, 0.01, 0, 0.03), 0.12 * t, Math.PI / 2 - 0.3 * m, seed + 1)); }
    // Round the neck.
    for (const s of garland) {
      const P = s.g.attributes.position, was = s.g.attributes.normal, round = s.solid, nor = new Float32Array(3 * P.count), looks = [];
      for (let i = 0; i < P.count; i++) { const q = place(P.getX(i), P.getY(i), P.getZ(i)); if (round) V(0, 0, 0).addScaledVector(q.along, was.getX(i)).addScaledVector(q.up, was.getY(i)).addScaledVector(q.n, was.getZ(i)).normalize().toArray(nor, 3 * i); looks.push(q.n); P.setXYZ(i, q.p.x, q.p.y, q.p.z); }
      if (round) s.g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); else { s.g.computeVertexNormals(); }
    }
    // The garland lies on the clothes in stiff pieces, one for every big flower and one for every gap between two (snow360Garland.js): a flower always stays whole.
    const half = step / 2, COUNT = 4 * N, CELL = 0.006, spots3 = new Map(), spot3 = (p) => p.toArray().map((v) => Math.floor(v / CELL)), number = (x) => ((Math.round(x / half) % COUNT) + COUNT) % COUNT;
    for (const s of garland) { const P = s.g.attributes.position; for (let i = 0; i < P.count; i++) { const p = V(0, 0, 0).fromBufferAttribute(P, i), id = spot3(p).join(); (spots3.get(id) || spots3.set(id, []).get(id)).push({ p, k: number(s.x) }); } }
    const pieceOf = (p) => { const [x, y, z] = spot3(p); let far = 9, hit = 0; for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) for (const c of [-1, 0, 1]) for (const q of spots3.get([x + a, y + b, z + c].join()) || []) { const d = q.p.distanceToSquared(p); if (d < far) { far = d; hit = q.k; } } return hit; };
    this.lies = { name: "Lei", loose: 0.003, pieces: Array.from({ length: COUNT }, (_, k) => {
      const x = k * half, { p, n, along } = place(x, 0, 0), out = n.clone().addScaledVector(along, -n.dot(along)).normalize(), feet = [];
      for (const dy of [-0.17, -0.135, -0.1, -0.065, -0.03, 0.005, 0.04, 0.07]) for (const dx of [-0.055, 0, 0.055]) feet.push({ p: place(x + dx, dy, ground(x + dx, dy) - 0.004).p, hold: dy > 0.01 ? 0.25 : dy < -0.11 ? 0 : 1 });
      const own = garland.filter((s) => number(s.x) === k).flatMap((s) => { const P = s.g.attributes.position; return Array.from({ length: P.count }, (_, i) => V(0, 0, 0).fromBufferAttribute(P, i)); }), tips = [own.reduce((a, b) => (a.distanceTo(p) > b.distanceTo(p) ? a : b))]; while (tips.length < 8) tips.push(own.reduce((best, q) => { const d = Math.min(...tips.map((t) => t.distanceTo(q))); return d > best.d ? { d, q } : best; }, { d: 0 }).q);
      return { at: new THREE.Matrix4().makeBasis(along, out.clone().cross(along).normalize(), out).setPosition(p), feet, tips };
    }), hold: (p, part) => { if (/_Flowers$/.test(part)) return [[pieceOf(p), 1]]; let far = 9, best = 0; for (let i = 0; i < 1200; i++) { const d = stemAt[i].distanceToSquared(p); if (d < far) { far = d; best = i; } } const x = (best / 1200 - 0.5) * long / half, a = Math.floor(x), k = smooth(0, 1, x - a); return [[((a % COUNT) + COUNT) % COUNT, 1 - k], [(((a + 1) % COUNT) + COUNT) % COUNT, k]]; } };
    const stemAt = Array.from({ length: 1200 }, (_, i) => { const x = (i / 1200 - 0.5) * long; return place(x, 0, ground(x, 0) + 0.008).p; });
    flowers.push(...garland); const stem = tinted([(tube(Array.from({ length: 60 }, (_, i) => { const q = place((i / 60 - 0.5) * long, 0, ground((i / 60 - 0.5) * long, 0) + 0.008); return q.p; }), { closed: true, a: 0.009, seg: 72, round: 6 }))], shade(DEEP, 0.55));
    const sheet = await fabric(`${OUT}petals.webp`, { wide: 0.2, size: 768, colour: [0.86, 0.86, 0.86], own: 0, deep: 1.25, high: 0.0022, quality: 82, bumpy: 384 });
    this.morphs = { ShirtOn_Fit: (p) => { const q = torso(p.y, Math.atan2(p.z, p.x - C), 0); return q.n.multiplyScalar(0.022); }, CollarOn_Fit: (p) => V(p.x - C, 0.35, p.z).normalize().multiplyScalar(0.035) };
    return { BubblegumNecklace_Flowers: { rough: 0.62, sheen: 0.35, sheenColor: "#ffe3f1", coat: 0.12, art: sheet, shapes: flowers }, BubblegumNecklace_Stem: { rough: 0.6, art: smoothArt, shapes: stem } };
  } },

  "bubblegum-pants": { slot: "bottom", node: "BubblegumPants", async make() {
    const { split, leg, inside } = widePants(), rows = (v) => (v < 41 / 66 ? (v * 66 / 41) * split : 1 - ((1 - v) * 66 / 25) * (1 - split)) /* row 41 lies on the split, where the inner side begins */, thread = [], shapes = [], bits = [], tube3 = [];
    const colours = shimmer({ base: ink("#c9a2ff"), high: ink("#ff9fdb"), deep: ink("#9cc0ff"), side: ink("#ffe58f") }), sew = (f, more) => thread.push(stitches(f, { colour: ink("#fff3b0"), ...more }));
    for (const m of [1, -1]) {
      shapes.push(draped((u, v) => leg(m, 0.5 * u, rows(v)), 34, 66, colours), draped((u, v) => leg(m, 0.5 + 0.5 * u, rows(v)), 34, 66, colours), draped((u, v) => inside(m, u, v), 18, 25, colours));
      for (const d of [0.006, 0.015]) sew((t) => leg(m, 0.5 - d, lerp(0.07, 0.985, t), 0.0042));
      for (const v of [0.962]) sew((t) => leg(m, lerp(0.004, 0.996, t), v, 0.0042));
      // Slanted pocket in front: its edge is folded over and sewn twice.
      const mouth = (t, o = 0) => { const a = t * Math.PI * 0.5; return [lerp(0.27, 0.485, 1 - Math.cos(a)) - o * 0.6, lerp(0.045, 0.36, Math.sin(a)) + o]; };
      tube3.push(tube(Array.from({ length: 22 }, (_, i) => leg(m, ...mouth(i / 21), 0.002).p), { a: 0.0065, b: 0.0075, mid: [C, 0.45, 0], seg: 44, round: 8 })); for (const o of [0.022, 0.04]) sew((t) => leg(m, ...mouth(lerp(0.05, 0.93, t), o), 0.0042));
      // Patch pocket behind.
      const patch = (x, y) => { const [u, v] = [lerp(0.655, 0.86, x), lerp(0.19, 0.47, y) + 0.035 * (1 - Math.abs(2 * x - 1)) * smooth(0.6, 1, y)], e = Math.min(1, 9 * Math.min(x, 1 - x, y, 1 - y)); return leg(m, u, v, 0.002 + 0.009 * Math.sqrt(Math.max(0, e))); };
      shapes.push(draped(patch, 18, 18, colours)); const edge = rounded([[0.07, 0.07], [0.93, 0.07], [0.93, 0.93], [0.07, 0.93]], 0.06); const lifted = (q) => ({ p: q.p.clone().addScaledVector(q.n, 0.0025), n: q.n }); sew((t) => lifted(patch(...edge(t)))); sew((t) => lifted(patch(lerp(0.08, 0.92, t), 0.17)));
    }
    // The fly, sewn in a curve, and a hem that is rolled.
    const J = (o) => (t) => { const a = Math.min(1, t * 1.35), b = clamp((t * 1.35 - 1) / 0.35); return leg(1, lerp(0.075 - o, 0.0, b ** 1.6), lerp(0.07, 0.39, a) + 0.065 * Math.sin((b * Math.PI) / 2) - o * 0.6 * b, 0.0042); }; for (const o of [0, 0.011]) sew(J(o)); for (const m of [1, -1]) sew((t) => leg(m, 0.011, lerp(m > 0 ? 0.07 : 0.44, 0.99, t), 0.0042));
    tube3.push(tube(Array.from({ length: 30 }, (_, i) => leg(1, 0, lerp(0.05, 0.585, i / 29), 0.001).p), { a: 0.0045, b: 0.008, mid: [C, 0.4, 0], seg: 60, round: 8 }));
    for (const m of [1, -1]) { const hem = [...Array.from({ length: 60 }, (_, i) => leg(m, i / 60, 1).p), ...Array.from({ length: 16 }, (_, i) => inside(m, i / 16, 1).p)]; tube3.push(tube(hem, { closed: true, a: 0.0085, b: 0.012, mid: [0.28, 0.3, 0.31 * m], seg: 130, round: 8 })); }
    // Waistband with loops and a round button.
    const waist = (t, dy = 0, off = 0) => { const a = ((t / TAU) % 1 + 1) % 1, q = a <= 0.5 ? leg(1, 2 * a, 0.012) : leg(-1, 2 - 2 * a, 0.012), d = way(t); return { p: q.p.clone().addScaledVector(d, off).setY(0.584 + dy), n: d }; }, line = Array.from({ length: 80 }, (_, i) => waist((i / 80) * TAU, 0, 0.0045).p);
    const belt = band(line, 0.0285, { thick: 0.0085, closed: true, mid: [C, 0.58, 0], seg: 150, round: 12, flat: 4 }); tube3.push(belt); for (const dy of [-0.019, 0.019]) sew((t) => { const q = waist(t * TAU, dy, 0.013); return q; });
    for (const t of [0.42, -0.42, 1.35, -1.35, 2.35, -2.35, Math.PI]) { tube3.push(band([-0.041, -0.036, -0.012, 0.014, 0.036, 0.04].map((dy, i) => waist(t, dy, [0.01, 0.017, 0.0215, 0.0215, 0.018, 0.009][i]).p), 0.0125, { thick: 0.004, mid: [C, 0.58, 0], seg: 18, round: 10 })); for (const dy of [-0.031, 0.031]) sew((k) => { const q = waist(t + lerp(-0.018, 0.018, k), dy, 0.0228); return q; }, { pitch: 0.007, r: 0.0028 }); }
    { const q = waist(0.02, 0, 0.013), at = standing(q.p, q.n); bits.push(...tinted([moved(cushion((t) => [0.0215 * Math.cos(t * TAU), 0.0215 * Math.sin(t * TAU)], 0.012, { around: 30, rings: 5 }), at)], YELLOW), ...tinted([moved(tube(Array.from({ length: 20 }, (_, i) => [0.0155 * Math.cos((i / 20) * TAU), 0.0155 * Math.sin((i / 20) * TAU), 0.0095]), { closed: true, a: 0.0028, seg: 30, round: 6 }), at)], ROSE)); }
    tinted(tube3, (p) => colours(p, 0.25));
    const foil = await fabric(`${OUT}foil.webp`, { wide: 0.42, size: 768, colour: [0.8, 0.8, 0.8], own: 0, deep: 1.1, high: 0.0035, glint: { colour: [0.6, 0.6, 0.6], from: 1.5, to: 2.6 }, quality: 76, bumpy: 512 });
    this.morphs = { ShirtOn_Fit: (p) => V(p.x - C, 0, p.z).normalize().multiplyScalar(-0.012 * smooth(0.5, 0.57, p.y)) };
    return { BubblegumPants_Denim: { rough: 0.42, sheen: 0.9, sheenColor: "#ffb0e4", coat: 0.2, art: foil, shapes: [...light(clad(foil, shapes), 0.5, 0.006, true), ...light(clad(foil, tube3, { turn: true }), 0.6)] }, BubblegumPants_Bits: { ...CANDY, shapes: bits }, BubblegumPants_Thread: { ...THREAD, shapes: thread } };
  } },

  // A hoodie tied round the waist, so it goes with every top: knotted sleeves in front, hood and body hanging behind. In the shop it is a belt.
  "bubblegum-jacket": { slot: "belt", node: "BubblegumJacket", async make() {
    const H = tiedHoodie(), foil = [], rims = [], soft = [], rib = [], thread = [], bits = [], colours = shimmer({ base: ink("#58e2d6"), high: ink("#c4a8ff"), deep: ink("#45aef5"), side: ink("#ffe27f") }), sew = (f, more) => thread.push(stitches(f, { colour: ink("#ff8fd2"), ...more })), under = (g) => ({ ...g, n: g.n.clone().negate() }), dark = (p, h) => mix(WHITE, ink("#d9a6f0"), 0.7 * smooth(0.2, -0.9, h));
    // Behind: foil outside, bubble lining inside, a ribbed hem.
    for (const [a, b] of [[0, 1 / 3], [1 / 3, 2 / 3], [2 / 3, 1]]) foil.push(draped((u, v) => H.back(lerp(a, b, u), v), 34, 34, colours));
    soft.push(draped((u, v) => under(H.back(lerp(0.003, 0.997, u), v, -0.012)), 72, 26, () => WHITE)); rib.push(draped((u, v) => H.hem(u, v), 110, 4, () => WHITE), draped((u, v) => under(H.hem(u, v, -0.011)), 80, 3, () => shade(WHITE, 0.85)));
    const low = Array.from({ length: 90 }, (_, i) => H.hem(i / 89, 1, -0.0055).p), sides = [0, 1].map((u) => [...Array.from({ length: 34 }, (_, i) => H.back(u, i / 34, -0.006).p), ...Array.from({ length: 5 }, (_, i) => H.hem(u, (i / 4) * 0.93, -0.0055).p)]);
    const ribs = [tube(low, { a: 0.0068, b: 0.0068, mid: [C, 0.3, 0], seg: 130, round: 8 })]; for (const l of sides) rims.push(tube(l, { a: 0.0095, b: 0.0105, mid: [C, 0.4, 0], seg: 60, round: 8 }));
    for (const v of [0.955, 0.982]) sew((t) => H.back(lerp(0.01, 0.99, t), v, 0.004)); for (const s of [0, 1]) for (const d of [0.012, 0.024]) sew((t) => H.back(s ? 1 - d : d, lerp(0.05, 0.985, t), 0.004)); for (const d of [-0.005, 0.005]) sew((t) => H.back(0.5 + d, lerp(0.25, 0.95, t), 0.004));
    // The hood with its drawstrings.
    const all = () => [foil, rims, soft, rib, ribs, bits, thread].flat(), body_ = new Set(all());
    foil.push(draped((u, v) => H.hood(2 * u - 1, v), 64, 30, colours)); soft.push(draped((u, v) => H.pocket(2 * u - 1, v), 56, 16, dark));
    rims.push(tube(Array.from({ length: 60 }, (_, i) => H.lip((2 * i) / 59 - 1)), { a: 0.0125, b: 0.0135, mid: [C, 0.6, 0], seg: 90, round: 10 })); for (const v of [0.1, 0.135]) sew((t) => H.hood(lerp(-0.94, 0.94, t), v, 0.004)); for (const x of [-0.36, 0, 0.36]) for (const d of [-0.012, 0.012]) sew((t) => H.hood(x * (1 - 0.35 * t) + d, lerp(0.15, 0.97, t), 0.004)); // it is sewn from pieces
    for (const m of [1, -1]) {
      const l = H.cord(m), tip = l.at(-1), way2 = tip.clone().sub(l.at(-2)).normalize(); thread.push(...tinted([tube(l, { a: 0.0068, seg: 34, round: 7 })], CREAM)); bits.push(...tinted([tube([tip.clone().addScaledVector(way2, -0.004), tip.clone().addScaledVector(way2, 0.034)], { a: 0.0098, seg: 4, round: 10 })], ROSE));
      { const g = H.hood(0.52 * m, 0.05, 0.004), at = standing(g.p, g.n); bits.push(...tinted([moved(tube(Array.from({ length: 16 }, (_, i) => [0.0125 * Math.cos((i / 16) * TAU), 0.0125 * Math.sin((i / 16) * TAU), 0]), { closed: true, a: 0.004, seg: 24, round: 6 }), at)], YELLOW)); }
    }
    // Round the waist and in front.
    const hood = all().filter((s) => !body_.has(s));
    foil.push(draped((u, v) => H.sash(u, v * TAU), 150, 18, colours), draped((u, v) => H.knot(u * TAU, v), 40, 26, colours)); const still = foil.slice(-2);
    for (const m of [1, -1]) {
      foil.push(draped((u, v) => H.sleeve(m, u * TAU, v), 36, 40, colours)); rib.push(draped((u, v) => H.cuff(m, u * TAU, v), 44, 5, () => WHITE)); soft.push(draped((u, v) => H.inside(m, u * TAU, v), 26, 6, (p, h) => shade(dark(p, h), 0.8)));
      ribs.push(tube(Array.from({ length: 36 }, (_, i) => H.cuff(m, (i / 36) * TAU, 1, -0.004).p), { closed: true, a: 0.0055, b: 0.0055, mid: H.cuff(m, 0, 0.5).p.lerp(H.cuff(m, Math.PI, 0.5).p, 0.5).toArray(), seg: 44, round: 7 })); for (const v of [0.945, 0.975]) sew((t) => H.sleeve(m, t * TAU, v, 0.0035));
    }
    const hold = stays(still, all().filter((s) => !still.includes(s))), calm = stays(hood, all().filter((s) => !hood.includes(s))), top = 0.555, bottom = 0.19;
    this.swing = { name: "Swing", parts: /_(Denim|Lining|Rib|Bits|Thread)$/, bone: "Bone_001", skirt: { chains: H.chains.map((line, c) => ({ name: `Hoodie${c}`, line, settings: { legs: 0.02, stiffness: 120, tipSoftness: 0.7, damping: 10, boost: 0.4, gravity: 3, maxAngle: 0.6, inward: 0.4, breeze: 0.35, travelDrag: 0.03 } })), hold: (p) => {
      const x = (((Math.atan2(p.z, p.x - C) / (TAU / 8)) % 8) + 8) % 8, a = Math.floor(x) % 8, k = x - Math.floor(x), share = smooth(top + 0.06, top - 0.06, p.y) * (hold(p) > 0.5 ? 0 : calm(p) > 0.5 ? 0.22 /* the hood is calmer than the cloth below it */ : 1), along = clamp((top - p.y) / (top - bottom)); return [[a, (1 - k) * share, along], [(a + 1) % 8, k * share, along]];
    } } };
    this.morphs = Object.fromEntries(HOODIE_PARTS.map((name, i) => [name, (p) => hoodieMoves(p)[i].multiplyScalar(0.1)]));
    tinted(rims, (p) => colours(p, 0.3)); tinted(ribs, WHITE);
    const shell = await fabric(`${OUT}foil.webp`, { wide: 0.42, size: 768, colour: [0.8, 0.8, 0.8], own: 0, deep: 1.1, high: 0.0035, glint: { colour: [0.6, 0.6, 0.6], from: 1.5, to: 2.6 }, quality: 76, bumpy: 512 }), bubbles = await fabric(`${OUT}lining.webp`, { wide: 0.3, size: 512, colour: ink("#ff86cb"), own: 0, deep: 2.2, high: 0.005, quality: 78, bumpy: 512 }), knit = await jersey(ink("#ff7cc6"), { wide: 0.62, size: 512, deep: 1.6, high: 0.012 });
    return { BubblegumJacket_Denim: { rough: 0.42, sheen: 0.9, sheenColor: "#c8fff6", coat: 0.2, art: shell, shapes: [...light(clad(shell, foil), 0.5, 0.006), ...light(clad(shell, rims, { turn: true }), 0.55)] }, BubblegumJacket_Lining: { rough: 0.85, sheen: 0.6, sheenColor: "#ffd9f0", art: bubbles, shapes: light(clad(bubbles, soft), 0.6, 0.006) }, BubblegumJacket_Rib: { rough: 0.9, sheen: 0.5, sheenColor: "#ffd9f0", art: knit, shapes: [...clad(knit, rib), ...clad(knit, ribs, { turn: true })] }, BubblegumJacket_Bits: { ...CANDY, shapes: bits }, BubblegumJacket_Thread: { ...THREAD, shapes: thread } };
  } },

  "bubblegum-shoes": { slot: "shoes", node: "BubblegumShoes", async make() {
    // Thick cream platforms with a deep tread, a soft nubuck upper without laces, green-blue lining.
    const upper = [], pale = [], lining = [], sole = [], thread = [], bits = [], GROUND = -0.095, HIGH = 0.185;
    for (const s of [1, -1]) {
      const place = new THREE.Matrix4().makeTranslation(0.265, 0, s * 0.272).multiply(new THREE.Matrix4().makeRotationY(s * -0.07)), put = (to, ...q) => { for (const x of q) to.push(moved(x, place)); }, mid = (p) => V(0.03, p.y, 0), side = (t) => Math.abs(Math.atan2(Math.sin(t), Math.cos(t)));
      const out = (t) => { const c = Math.cos(t), n = Math.sin(t); return [0.075 + Math.sign(c) * Math.abs(c) ** 0.76 * 0.33, Math.sign(n) * Math.abs(n) ** 0.88 * 0.222 * (1 + 0.06 * c)]; }, ankle = (t) => [-0.003 + Math.cos(t) * 0.258, Math.sin(t) * 0.232];
      const at = (t, v, off = 0) => { const a = out(t), b = ankle(t), w = clamp(v) ** 2.2, more = Math.sin(Math.PI * clamp(v * 1.12)) * 0.026 + off, x = a[0] + (b[0] - a[0]) * w, z = a[1] + (b[1] - a[1]) * w, d = Math.hypot(x - 0.03, z); return V(x + ((x - 0.03) / d) * more, 0.045 + HIGH * Math.sign(v) * Math.abs(v) ** 0.84, z + (z / d) * more); }, n = looks((t, v) => at(t, v), mid, 0.02);
      const on = (t, v, off = 0) => ({ p: at(t, v, off), n: n(t, clamp(v, 0.03, 0.97)) }), sew = (f, colour = WHITE) => put(thread, stitches((k) => f(k), { colour }));
      put(upper, panel((u, v) => at(u * TAU + Math.PI, lerp(0.98, 0, v)), 88, 15, { facing: mid }));
      // Lighter pieces laid on top: round the toe, along the sides, round the heel.
      const top = (t) => 0.47 * Math.max(0, Math.cos(Math.min(1.5, side(t) * 1.02))) ** 0.55, toe = (u, v) => { const t = lerp(-1.42, 1.42, u), e = Math.min(1, 9 * Math.min(1 - v, 1)); return at(t, top(t) * v, 0.0065 * Math.sqrt(clamp(e))); }, heel = (u, v) => { const t = Math.PI + lerp(-0.95, 0.95, u), h = 0.1 + 0.72 * Math.sin(Math.PI * u) ** 0.55; return at(t, h * v, 0.0065 * Math.sqrt(clamp(9 * (1 - v)))); };
      put(pale, panel((u, v) => toe(u, 1 - v), 48, 10, { facing: mid }), panel((u, v) => heel(u, 1 - v), 40, 10, { facing: mid }));
      for (const m of [1, -1]) { const wing = (u, v) => { const t = lerp(1.02, 2.3, u) * m, a = -0.02, b = lerp(0.46, 0.6, u) + 0.1 * Math.sin(Math.PI * u); return at(t, lerp(a, b, v), 0.0045 + 0.0055 * Math.sqrt(clamp(8 * Math.min(u, 1 - u, v, 1 - v)))); }; put(pale, panel((u, v) => wing(u, 1 - v), 26, 10, { facing: mid })); for (const v of [0.8, 0.9]) sew((k) => { const u = lerp(0.06, 0.94, k), t = lerp(1.02, 2.3, u) * m; return { p: wing(u, v), n: n(t, 0.4) }; }); }
      for (const d of [0.05, 0.1]) sew((k) => { const t = lerp(-1.3, 1.3, k); return on(t, Math.max(0.02, top(t) - d), 0.0065); }); sew((k) => { const u = lerp(0.06, 0.94, k), t = Math.PI + lerp(-0.95, 0.95, u); return on(t, (0.1 + 0.72 * Math.sin(Math.PI * u) ** 0.55) * 0.9, 0.0065); });
      // Collar, tongue and pull loop.
      put(lining, tube(Array.from({ length: 48 }, (_, i) => at((i / 48) * TAU, 1, -0.006)), { closed: true, a: 0.0165, b: 0.021, mid: [0.03, 0.2, 0], seg: 84, round: 12 }));
      const tongue = (u, v) => { const x = (2 * u - 1) * lerp(0.46, 0.4, v), e = Math.sqrt(clamp(7 * Math.min(u, 1 - u, 1 - v + 0.02))), k = lerp(0.5, 1.2, v); return at(x, Math.min(k, 1), 0.006 + 0.016 * e).add(V(-0.02 * Math.max(0, k - 1) * 5 * 0, Math.max(0, k - 1) * 0.36, 0)); };
      put(upper, panel((u, v) => tongue(u, 1 - v), 24, 14, { facing: mid })); sew((k) => { const u = lerp(0.1, 0.9, k); return { p: tongue(u, 0.9), n: V(0.8, 0.5, 0).normalize() }; });
      { const p = tongue(0.5, 0.62), q = standing(p.add(V(0.004, 0.004, 0)), [0.72, 0.7, 0]); put(bits, ...tinted([moved(cushion(rounded([[-0.052, -0.026], [0.052, -0.026], [0.052, 0.026], [-0.052, 0.026]], 0.2), 0.009, { around: 32, rings: 4 }), q)], LILAC), ...[[-0.022, 0.0125, PINK], [0.003, 0.009, YELLOW], [0.024, 0.0115, AQUA]].flatMap(([x, r, c]) => tinted([moved(cushion((t) => [x + r * Math.cos(t * TAU), r * Math.sin(t * TAU)], 0.0145, { around: 18, rings: 4, back: 0 }), q)], c))); }
      put(lining, band([at(Math.PI, 0.55, 0.012), at(Math.PI, 0.78, 0.02), at(Math.PI, 1, 0.032).add(V(0, 0.02, 0)), at(Math.PI, 1, 0.01).add(V(0, 0.042, 0))], 0.02, { thick: 0.006, mid: [0.03, 0.15, 0], seg: 20, round: 10 }));
      // The sole: two layers with a groove between them, notches all round and blocks underneath.
      const block = (k0, form, notch) => panel((u, v) => { const x = v * (form.length - 1), i = Math.min(form.length - 2, Math.floor(x)), k = lerp(form[i][0], form[i + 1][0], x - i), y = lerp(form[i][1], form[i + 1][1], x - i), t = u * TAU, q = out(t), w = notch ? notch(t, y) : 0; return V(0.075 + (q[0] - 0.075) * (k * k0 - w), y, q[1] * (k * k0 - w)); }, 180, form.length - 1, { facing: () => V(0.075, 0, 0) });
      const wave = (t) => smooth(0.55, 0.8, Math.cos(t * 26)), round = (lo, hi, r = 0.012) => [[0, lo], [0.7, lo], [0.95, lo + r * 0.1], [0.99, lo + r * 0.45], [1, lo + r], [1, (lo + hi) / 2], [1, hi - r], [0.99, hi - r * 0.45], [0.95, hi - r * 0.1], [0.7, hi], [0, hi]];
      put(sole, block(1.075, round(-0.022, 0.058, 0.016)), block(1.045, round(GROUND, -0.018, 0.012), (t, y) => 0.05 * wave(t) * smooth(-0.03, -0.045, y)));
      sew((k) => { const t = k * TAU, q = out(t); return { p: V(0.075 + (q[0] - 0.075) * 1.052, 0.0575, q[1] * 1.052), n: V(0, 1, 0) }; }, PINK);
    }
    const suede = await nubuck(PINK), pastel = await nubuck(ink("#ff9ad4"), { deep: 0.7 }), soft = await jersey(AQUA, { size: 256 }), foam = await nubuck(CREAM, { deep: 0.6, size: 256 }), SUEDE = { rough: 0.85, sheen: 0.45, sheenColor: "#ffd3ec" };
    return { BubblegumShoes_Nubuck: { ...SUEDE, art: suede, shapes: clad(suede, upper) }, BubblegumShoes_Panels: { ...SUEDE, art: pastel, shapes: clad(pastel, pale) }, BubblegumShoes_Lining: { rough: 0.95, sheen: 0.4, sheenColor: "#d8fffb", art: soft, shapes: clad(soft, lining) }, BubblegumShoes_Sole: { rough: 0.55, coat: 0.15, art: foam, shapes: light(clad(foam, sole), 0.45, 0.006) }, BubblegumShoes_Badge: { ...RUBBER, shapes: bits }, BubblegumShoes_Thread: { ...THREAD, shapes: thread } };
  } },
};

await makeItems(ITEMS);
