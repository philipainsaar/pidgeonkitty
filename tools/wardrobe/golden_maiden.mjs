// The Golden Maiden set for the Style Studio: skirt, top, arm guards, belt, boots, cape, sleepy sun shield and
// braided hair, after the user's own Golden Maiden outfit. Run in the repo root:
//
//   node tools/wardrobe/golden_maiden.mjs [item ids] [--out <folder>]
//
// Writes public/models/<id>.glb, one file for all six friends.
// Reads the photos of embroidery art/wardrobe_prints/golden-maiden/ (from ChatGPT Codex, after the drawings golden-charms/ and golden-trims.webp),
// sleepy-sun-shield.webp, and the hair of the outfit, art/wardrobe_shapes/golden-maiden-hair.bin (points and triangles only).
// The skirt was made to swing afterwards: when you make it anew, put it in art/character/control_rig/originals/ and run moving_skirts.mjs.
// The hair and the shield are painted: run full_fabrics.mjs golden-maiden-hair golden-maiden-shield after making them.
// Afterwards: fit.mjs <ids>, publish.mjs and item_colours.mjs, like for new_looks.mjs.
// Sizes are in the units of soft_shapes.mjs: front = +x, up = +y, the right paw = +z, 1.36 units for a metre.
import "../character/control_rig/quiet.mjs";
import path from "node:path";
import { ARM_PARTS, BELT_PARTS, CAPE_PARTS, armFrame, armShares, armWay, beltShares, beltWay, capeShares, capeWay } from "./room_shapes.mjs";
import { ARMS, C, GEMS, HEAD, METAL, TAU, arm, armOf, ball, body, clad, clamp, edging, embroidered, even, fabric, hairCap, headAt, heart, lerp, look, makeItems, most, neckline, onHead, onto, outside, outwards, paint, parted, picture, ring, snug, star, torsoAt, way } from "./outfit_kit.mjs";
import { REPO, THREE, V, around, cloudy, cushion, ink, mix, moved, noise, second, shade, sheet, smooth, standing, tube } from "./soft_shapes.mjs";

const PRINTS = path.join(REPO, "art/wardrobe_prints");
const CREAM = ink("#ffe3b0"), IVORY = ink("#ffecc8"), BUTTER = ink("#ffc53c"), HONEY = ink("#f0a92c"), GOLD = ink("#ffb733"), PALE = ink("#ffd987"), PINK = ink("#ff9fb6"), ROSE = ink("#ff7d9e"), BROWN = ink("#8a5a1c");

// ---- fabrics and embroidery (photos from ChatGPT Codex, after the drawings golden-charms/ and golden-trims.webp)
const OUT = "golden-maiden/", SHIELD = await picture(path.join(PRINTS, "sleepy-sun-shield.webp"));
/** The cream cloth with little woven hearts, in other colours too: only its colour picture is made anew. */
const woven = {}; let first;
async function linen(name, colour) {
  if (woven[name]) return woven[name];
  const c = await fabric(`${OUT}cream-cloth.webp`, { wide: 0.27, size: 640, colour, own: 0, deep: 1.25, high: 0.004, quality: 72, bumpy: 512, bumpQuality: 58, full: { high: 1, dark: 0.7, size: 448 } });
  first ??= c; return (woven[name] = { ...c, normal: first.normal, orm: first.orm });
}
const satin = (colour) => fabric("ribbon-doll/silk-ribbon.webp", { wide: 0.07, size: 256, colour, own: 0, deep: 1.6, high: 0.0026, quality: 76, full: { high: 0.5, size: 192, gloss: 0.9 } });
const TRIMS = { hearts: "heart-ribbon", stars: "star-trim", lace: "heart-lace" };
/** The trims `names` in one material: art, and the place of every trim on it. */
async function sewn(...names) { const art = await embroidered(names.map((n) => `${OUT}${TRIMS[n]}.webp`), { ground: true, puffy: 0.8, bright: 1.06, rich: 1.12 }); return { art, ...Object.fromEntries(names.map((n, i) => [n, art.rows[i]])) }; }
const MOTIFS = ["sun", "winged-heart", "crown", "star", "flower", "bow"];
let sheetOfMotifs; const motifs = async () => (sheetOfMotifs ??= await embroidered([`${OUT}motifs.webp`], { wide: 768, puffy: 0.9, bright: 0.92, rich: 1.3, quality: 80 }));
/** Embroidered patches on cloth, each by itself: [name, place, facing, size, turn]. art: motifs(). They lie on the cloth and follow its folds. */
function patches(list, cloth, art) {
  const mesh = new THREE.Mesh(cloth.g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), ray = new THREE.Raycaster(), { from, to } = art.rows[0];
  return list.map(([name, p, n, size, turn = 0]) => {
    const z = n.clone().normalize(), up = V(0, 1, 0).addScaledVector(z, -z.y).normalize(), right = up.clone().cross(z), c = Math.cos(turn), s = Math.sin(turn), X = right.clone().multiplyScalar(c).addScaledVector(up, s), Y = up.clone().multiplyScalar(c).addScaledVector(right, -s);
    const k = MOTIFS.indexOf(name), wide = size / 0.94, N = size > 0.09 ? 9 : 5, back = z.clone().negate();
    const on = (u, v) => { const x = u - 0.5, y = 0.5 - v, q = p.clone().addScaledVector(X, x * wide).addScaledVector(Y, y * wide); ray.set(q.clone().addScaledVector(z, 0.09), back); const h = ray.intersectObject(mesh).sort((a, b) => a.point.distanceToSquared(q) - b.point.distanceToSquared(q))[0]; return (h && h.point.distanceTo(q) < 0.07 ? h.point.clone() : q).addScaledVector(z, 0.0045 + 0.004 * Math.max(0, 1 - 4 * (x * x + y * y))); };
    const s_ = outside(sheet(on, N, N), () => p.clone().addScaledVector(z, -1)); for (let i = 0; i < s_.uv.length / 2; i++) { s_.uv[2 * i] = ((k % 3) + s_.pat[2 * i]) / 3; s_.uv[2 * i + 1] = lerp(from, to, (Math.floor(k / 3) + s_.pat[2 * i + 1]) / 2); }
    return s_;
  });
}

// ---- lines around the body
const FRAMES = { 1: armFrame(body, 1), "-1": armFrame(body, -1) };

// ---- small parts
/** A flat ribbon with little hearts along a line. b: half its width. side: 1 or -1, which way the hearts stand. Its uv become places on the trims with sew(). */
function ribbon(line, { closed = false, b = 0.028, a = 0.009, mid, seg, side = 1 } = {}) {
  const s = tube(line, { closed, a, b, mid, seg, round: 12, flat: 3 }), long = Math.max(...s.uv.filter((_, i) => i % 2 === 0));
  s.hearts = (row) => { const n = long / (2 * b * row.shape), k = (closed ? Math.max(1, Math.round(n)) : n) / long; for (let i = 0; i < s.uv.length / 2; i++) { const w = Math.sin(s.pat[2 * i + 1] * TAU); s.uv[2 * i] *= k; s.uv[2 * i + 1] = lerp(row.from, row.to, 0.5 - side * Math.sign(w) * Math.abs(w) ** (2 / 3) * 0.495); } };
  return s;
}
/** Puts ribbons on the heart ribbon of sewn(). */
const sew = (list, { hearts }) => { for (const s of list) if (s.hearts) { s.hearts(hearts); delete s.hearts; } return list; };
/** A strip with scallops: at(u, v) with v from 0 (above) to 1 (the lowest scallop). row: its place on the trims. stretch: how much wider than true. */
function scallops(row, at, { nu, tall, stretch = 1.12, round = false, facing } = {}) {
  const s = edging({ shape: row.shape * stretch }, at, tall, nu, 5, { round, facing }); for (let i = 1; i < s.uv.length; i += 2) s.uv[i] = lerp(row.from, row.to, s.uv[i]); return s;
}
/** A heart in a golden setting: [gold, gem]. */
const gem = (r, where) => [heart(r, r * 0.34, where, GOLD), heart(r * 0.68, r * 0.36, where.clone().multiply(new THREE.Matrix4().makeTranslation(0, r * 0.02, r * 0.16)), (p) => mix(ROSE, PINK, smooth(-0.4, 0.6, noise(p.x * 9, p.y * 9, p.z * 9))))];

const CLOTH = { size: 2048, quality: 86, rough: 0.8, sheen: 0.35, sheenColor: "#fff3dc" }, SEWN = { rough: 0.6, sheen: 0.2, sheenColor: "#fff3dc", shine: 1.2 };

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
  "golden-maiden-skirt": { slot: "skirt", node: "GoldenMaidenSkirt", async make() {
    const START = 0.3, gap = (v) => 0.1 * smooth(START, 1.05, v) ** 1.2, fabric = [], trims = [], gold = [];
    const spots = [["sun", 0, 0.52, 0.185], ["winged-heart", -0.36, 0.56, 0.15, 0.08], ["winged-heart", 0.36, 0.56, 0.15, -0.08]];
    const names = ["crown", "star", "bow", "flower", "sun", "winged-heart"];
    for (let i = 0; i < 11; i++) { const t = SLIT + 0.29 + (i / 10) * (TAU - 2 * SLIT - 0.58); spots.push([names[(i * 5 + 3) % 6], t, i % 2 ? 0.7 : 0.42, i % 2 ? 0.14 : 0.15, i % 2 ? 0.12 : -0.12]); spots.push([i % 2 ? "star" : "flower", t, i % 2 ? 0.24 : 0.82, 0.055, 0.3 * (i % 3 - 1)]); }
    const facing = (t, v) => { const n = skirtFacing(t, v); return n.dot(way(t)) < 0 ? n.negate() : n; };
    const linens = await linen("cream", CREAM), pink = await linen("pink", ink("#ff9db6")), trim = await sewn("hearts", "lace"), art = await motifs();
    const round = 0.075, panel = (from, to) => {
      const corner = (v, u) => { const d = Math.min(u, 1 - u) * (to - from) * 0.6; return d < round ? 0.17 * (1 - Math.sqrt(1 - (1 - d / round) ** 2)) : 0; };
      const at = (u, v, off = 0) => { const w = v * (1 - corner(v, u)); return onSkirt(lerp(from + gap(w), to - gap(w), u), w, off); };
      return { at, cloth: outside(sheet((u, v) => at(u, v), Math.round((to - from) * 34), 26, { wide: (to - from) * 0.6, high: -0.37 })) };
    };
    const edge = ({ at }, n) => { const l = []; for (let v = START; v < 0.86; v += 0.06) l.push(at(0, v, 0.006)); for (let i = 0; i <= n; i++) { const u = i / n; l.push(at(u, 1, 0.006)); } for (let v = 0.84; v >= START; v -= 0.06) l.push(at(1, v, 0.006)); return l; };
    const cuts = [-SLIT, SLIT, Math.PI, TAU - SLIT], front = panel(-SLIT, SLIT), back = panel(SLIT, TAU - SLIT);
    fabric.push(front.cloth, back.cloth); void cuts;
    const charms = spots.flatMap(([name, t, v, size, turn]) => patches([[name, onSkirt(t, v), facing(t, v), size, turn]], Math.cos(t) > Math.cos(SLIT) ? front.cloth : back.cloth, art)); clad(linens, fabric);
    trims.push(ribbon(edge(front, 26), { mid: [C, 0.4, 0], b: 0.024, seg: 150 }), ribbon(edge(back, 60), { mid: [C, 0.4, 0], b: 0.024, seg: 330 }));
    for (const s of [1, -1]) gold.push(star(0.046, 0.022, standing(onSkirt(s * SLIT, START - 0.02, 0.016), way(s * SLIT)), GOLD));
    // The pink petticoat with lace under it.
    const N = 36, low = 0.2, tall = 0.105, lace = (u, v) => { const y = low + tall * (1 - v), w = (WAIST - y) / (WAIST - HEM); return onSkirt(u * TAU, w, -0.022 - 0.012 * Math.max(0, v) + 0.006 * Math.max(0, v) * Math.cos(u * TAU * N)); };
    const petticoat = clad(pink, [outside(sheet((u, v) => { const w = lerp(-2.3, 0.66, v), p = lace(u, w), k = 0.006 * smooth(-0.5, 0, w), r = Math.hypot(p.x - C, p.z); return V(C + ((p.x - C) * (r - k)) / r, p.y, (p.z * (r - k)) / r); }, N * 8, 11, { seam: true, wide: 3.51, high: -0.31 }))]);
    const frill = scallops(trim.lace, lace, { nu: N * 10, tall, stretch: 1.24, round: true });
    return { GoldenMaidenSkirt_Cloth: { ...CLOTH, art: linens, shapes: fabric }, GoldenMaidenSkirt_Pink: { ...CLOTH, art: pink, shapes: petticoat }, GoldenMaidenSkirt_Lace: { ...SEWN, art: trim.art, shapes: [frill, ...sew(trims, trim)] }, GoldenMaidenSkirt_Charms: { ...SEWN, art, shapes: charms }, GoldenMaidenSkirt_Gold: { ...METAL, shapes: gold } };
  }, morphs: { ShirtOn_Fit: (p) => outwards(0.034 * smooth(0.4, 0.58, p.y))(p), SnowPantsOn_Fit: outwards(0.045), ShortsOn_Fit: outwards(0.022) } },

  "golden-maiden-top": { slot: "top", node: "GoldenMaidenTop", async make() {
    const hem = (x) => 0.47 + 0.19 * (0.65 - x), cut = 0.105, puff = (p) => Math.sin(Math.PI * clamp((armOf(p).down(p) + 0.05) / (cut + 0.055))) ** 0.7;
    // The neck: round at the back, a V in front that ends at POINT.
    const POINT = 0.825, collar = neckline(0.036, 10, -0.05, 0.22, 0.28, 0.43), corner = collar.reduce((a, p) => (p.x > 0.3 && p.z > 0 && Math.abs(p.z - 0.26) < Math.abs(a.z - 0.26) ? p : a)), vee = (z) => POINT + (corner.y - POINT) * Math.min(1, Math.abs(z) / corner.z) ** 0.92;
    const s = second(body, (p, q) => (q.arm > 0.5 ? armOf(p).down(p) < cut : p.y > hem(p.x) - 0.01 && p.y < (p.x > 0.3 && Math.abs(p.z) < corner.z ? vee(p.z) + 0.004 : 0.99) && q.tail < 0.3), (p, q) => 0.026 + 0.05 * smooth(0.35, 0.75, q.arm) * puff(p) * 0.72, { soft: 3, triangles: 8000, arms: true });
    const bib = (y) => 0.062 + 0.026 * smooth(0.5, 0.82, y), list = [];
    for (const [turn, y, name, size] of [[0.74, 0.68, "flower", 0.1], [-0.74, 0.68, "flower", 0.1], [0.8, 0.86, "bow", 0.1], [-0.8, 0.86, "bow", 0.1], [1.28, 0.62, "winged-heart", 0.12], [-1.28, 0.62, "winged-heart", 0.12], [2.3, 0.86, "flower", 0.095], [-2.3, 0.86, "flower", 0.095], [2.05, 0.68, "bow", 0.1], [-2.05, 0.68, "bow", 0.1], [Math.PI, 0.76, "winged-heart", 0.2]]) { const h = body.torso([0.22, y, 0], way(turn), 0.028); if (h) list.push([name, h.p, h.n, size, 0]); }
    // Butter yellow with a cream front; a fine cord lies on the line between them.
    const butter = await linen("butter", BUTTER), cream = await linen("cream", CREAM), pink = await satin(PINK), honey = await satin(HONEY), trim = await sewn("hearts"), art = await motifs(), charms = patches(list, s, art);
    const [front, rest] = parted(s, (p, onArm) => (p.x > 0.3 && onArm < 0.5 ? Math.abs(p.z) - bib(p.y) : 1)); clad(cream, [front]); clad(butter, [rest]);
    const chest_ = onto(s), low_ = hem(0.4) + 0.006, seams = [1, -1].map((m) => tube(even(Array.from({ length: 26 }, (_, i) => { const y = lerp(low_, vee(bib(0.84)) + 0.008, i / 25); return chest_(V(0.22, y, m * bib(y)), V(1, 0, 0), 0.0015)?.p; }).filter(Boolean), 1), { a: 0.0045, b: 0.0048, seg: 40, round: 8, mid: [-0.4, 0.65, 0] })); clad(honey, seams);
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
    const lace = (from, to, high) => tube(even(Array.from({ length: 25 }, (_, i) => { const t = i / 24, k = flat(lerp(from[0], to[0], t)); /* the ends go down into the holes */ return on(lerp(from[0], to[0], t), lerp(from[1], to[1], t), Math.min(high, lerp(-0.006 * k, Math.max(0.0055, high * k), Math.sqrt(clamp(Math.min(t, 1 - t) / 0.12))))).p; }), 1), { a: (t) => 0.0045 * lerp(0.55, 1, flat(lerp(from[0], to[0], t))), b: 0.0105, seg: 30, round: 8, mid: [-0.4, from[0], 0] });
    ROWS.slice(1).forEach((y, i) => { for (const m of [1, -1]) bits.push(lace(hole(ROWS[i], m), hole(y, -m), m > 0 === (i % 2 === 0) ? 0.0175 : 0.0095)); });
    for (const y of ROWS) for (const m of [1, -1]) { const q = on(...hole(y, m), 0.0015), place = standing(q.p, q.n); gold.push(moved(paint(tube(Array.from({ length: 20 }, (_, i) => V(0.0165 * Math.cos((i / 20) * TAU), 0.0165 * Math.sin((i / 20) * TAU), 0)), { closed: true, a: 0.005 * flat(y), b: 0.0055, seg: 24, round: 8, mid: [0, 0, -9] }), GOLD, { fine: 0.3 }), place)); bits.push(moved(cushion((t) => [0.014 * Math.cos(t * TAU), 0.014 * Math.sin(t * TAU)], 0.001, { around: 16, rings: 2, back: 0 }), place)); }
    const KNOT = 0.804, knot = on(KNOT, 0, 0.02), bow = standing(knot.p, knot.n);
    for (const m of [1, -1]) {
      const low = hole(ROWS[0], m); bits.push(lace(low, [KNOT, 0], 0.016));
      bits.push(moved(cushion((t) => { const x = 0.5 + 0.5 * Math.cos(t * TAU); return [m * 0.07 * x, 0.034 * Math.sin(t * TAU) * (0.3 + 0.7 * x) + 0.012 * x]; }, 0.016, { around: 30, rings: 5 }), bow));
      bits.push(tube(even([[0, 0], [0.018, 0.012], [0.036, 0.022], [0.056, 0.032]].map(([d, z], i) => on(KNOT - d, z * m, 0.024 + 0.005 * i).p), 1), { a: 0.005, b: 0.011, seg: 12, round: 8, mid: [-0.4, KNOT, 0] }));
    }
    bits.push(moved(cushion((t) => [0.016 * Math.cos(t * TAU), 0.018 * Math.sin(t * TAU)], 0.024, { around: 24, rings: 4 }), bow));
    return { GoldenMaidenTop_Cloth: { ...CLOTH, art: butter, shapes: [rest] }, GoldenMaidenTop_Front: { ...CLOTH, art: cream, shapes: [front] }, GoldenMaidenTop_Trim: { ...SEWN, art: trim.art, shapes: sew(trims, trim) }, GoldenMaidenTop_Charms: { ...SEWN, art, shapes: charms }, GoldenMaidenTop_Ribbon: { ...SEWN, art: pink, shapes: clad(pink, bits) }, GoldenMaidenTop_Cord: { ...SEWN, art: honey, shapes: seams }, GoldenMaidenTop_Gold: { ...METAL, shapes: gold } };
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

  "golden-maiden-belt": { slot: "belt", node: "GoldenMaidenBelt", async make() {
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
    const trim = await sewn("hearts"); return { GoldenMaidenBelt_Band: { ...SEWN, art: trim.art, shapes: sew(bands, trim) }, GoldenMaidenBelt_Gold: { ...METAL, shapes: gold }, GoldenMaidenBelt_Gems: { ...GEMS, size: 128, shapes: gems } };
  }, whole: 0.22, morphs: Object.fromEntries(BELT_PARTS.map((name, i) => [name, (p) => beltWay(p).multiplyScalar(0.1 * beltShares(p)[i])])) },

  "golden-maiden-boots": { slot: "shoes", node: "GoldenMaidenBoots", async make() {
    const linens = await linen("ivory", IVORY), trim = await sewn("stars"), art = await motifs(), charms = [], soles = [], rims = [], fabric = [], gold = [], gems = [], cuffs = [];
    for (const s of [1, -1]) {
      const place = new THREE.Matrix4().makeTranslation(0.265, 0, s * 0.272).multiply(new THREE.Matrix4().makeRotationY(s * -0.07)), HIGH = 0.195;
      const sole = (t) => { const c = Math.cos(t), n = Math.sin(t); return [0.075 + Math.sign(c) * Math.abs(c) ** 0.8 * 0.332, Math.sign(n) * Math.abs(n) ** 0.9 * 0.226 * (1 + 0.06 * c)]; }, ankle = (t) => [-0.003 + Math.cos(t) * 0.262, Math.sin(t) * 0.236];
      const at = (t, v, off = 0) => { const a = sole(t), b = ankle(t), w = clamp(v) ** 2.1, more = Math.sin(Math.PI * Math.min(1, v * 1.15)) * 0.022 + off, x = a[0] + (b[0] - a[0]) * w, z = a[1] + (b[1] - a[1]) * w, d = Math.hypot(x - 0.03, z); return V(x + ((x - 0.03) / d) * more, 0.05 + HIGH * v ** 0.82, z + (z / d) * more); };
      const put = (list, q) => { for (const x of Array.isArray(q) ? q : [q]) list.push(moved(x, place)); }, mid = (p) => V(0.03, p.y, 0), inner = (t) => smooth(0.2, 0.9, -Math.sin(t) * s); // 1 towards the other leg
      const facing = (t, v) => { const n = at(t + 0.02, v).sub(at(t - 0.02, v)).cross(at(t, v + 0.02).sub(at(t, v - 0.02))).normalize(); return n.dot(at(t, v).sub(V(0.03, 0.05, 0))) < 0 ? n.negate() : n; };
      const spots = [["winged-heart", at(s * 1.45, 0.34), facing(s * 1.45, 0.34), 0.17, 0], ["star", at(s * 0.72, 0.24), facing(s * 0.72, 0.24), 0.075, 0.2], ["flower", at(s * 2.3, 0.3), facing(s * 2.3, 0.3), 0.075, -0.2], ["flower", at(-s * 0.85, 0.22), facing(-s * 0.85, 0.22), 0.07, 0.2]];
      const upper = outside(sheet((u, v) => at(u * TAU + Math.PI, v), 80, 16, { wide: 1.62, high: 0.3, seam: true }), mid); put(charms, patches(spots, upper, art)); put(fabric, upper);
      put(soles, paint(moved(cushion((t) => sole(t * TAU), 0.03, { back: 0.02, around: 40, rings: 3 }), new THREE.Matrix4().makeTranslation(0, 0.045, 0).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2))), HONEY, { fine: 0.2 }));
      put(soles, paint(tube(Array.from({ length: 60 }, (_, i) => { const q = sole((i / 60) * TAU); return V(0.075 + (q[0] - 0.075) * 1.015, 0.036, q[1] * 1.02); }), { closed: true, a: 0.024, b: 0.034, mid: [0.075, 0.036, 0], seg: 90, round: 10, flat: 3 }), (p) => shade(HONEY, 0.94 + 0.1 * cloudy(p, 20)), { fine: 0.5 }));
      // Golden plate on the instep with a soft point, a golden toe line, and the turned-down cuff with stars.
      const plate = (u, v) => { const w = lerp(0.95, 0.62, v), t = (u * 2 - 1) * w, low = 0.3 - 0.13 * (1 - Math.abs(u * 2 - 1)) ** 1.3; return at(t, lerp(low, 0.8, v), 0.016 + 0.012 * Math.sin(Math.PI * u) * (1 - v)); };
      put(gold, outside(paint(sheet(plate, 24, 10, { wide: 0.5, high: 0.2 }), GOLD, { fine: 0.4 }), mid));
      const rim = [...Array.from({ length: 13 }, (_, i) => plate(0, 1 - i / 12)), ...Array.from({ length: 23 }, (_, i) => plate((i + 1) / 24, 0)), ...Array.from({ length: 13 }, (_, i) => plate(1, i / 12))]; put(gold, paint(tube(rim, { a: 0.009, seg: 70, round: 7 }), PALE, { fine: 0.3 }));
      { const p = plate(0.5, 0.36), n = plate(0.55, 0.36).sub(plate(0.45, 0.36)).cross(plate(0.5, 0.42).sub(plate(0.5, 0.3))).normalize(); if (n.x < 0) n.negate(); const [a, b] = gem(0.05, standing(p.clone().addScaledVector(n, 0.004), n)); put(gold, a); put(gems, b); }
      const turned = (u, v) => { const t = u * TAU, y = 1.02 - 0.46 * v, off = (0.014 + 0.03 * Math.sin(Math.PI * clamp(0.12 + v * 0.75)) ** 0.8) * (1 - 0.6 * inner(t)); return at(t, Math.min(1, y), off).add(V(0, Math.max(0, y - 1) * HIGH, 0)); };
      put(cuffs, scallops(trim.stars, turned, { nu: 128, tall: 0.1, round: true, facing: mid }));
      put(rims, tube(Array.from({ length: 48 }, (_, i) => turned(i / 48, 0).lerp(at((i / 48) * TAU, 1, 0.004), 0.5)), { closed: true, a: 0.012, seg: 80, round: 8, mid: [0.03, 0.2, 0] }));
    }
    return { GoldenMaidenBoots_Cloth: { ...CLOTH, art: linens, rough: 0.65, coat: 0.12, shapes: [...clad(linens, fabric, { even: true }), ...clad(linens, rims, { even: true })] }, GoldenMaidenBoots_Sole: { ...CLOTH, size: 256, rough: 0.5, coat: 0.2, shapes: soles }, GoldenMaidenBoots_Cuffs: { ...SEWN, art: trim.art, shapes: cuffs }, GoldenMaidenBoots_Charms: { ...SEWN, art, shapes: charms }, GoldenMaidenBoots_Gold: { ...METAL, shapes: gold }, GoldenMaidenBoots_Gems: { ...GEMS, size: 128, shapes: gems } };
  } },

  "golden-maiden-cape": { slot: "scarf", node: "GoldenMaidenCape", async make() {
    const linens = await linen("ivory", IVORY), trim = await sewn("hearts", "stars"), art = await motifs();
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
    const above = (p) => V(C, p.y - 0.3, 0);
    const fabric = [outside(sheet((u, v) => at(turn(u, 0.95 * v), 0.95 * v), 170, 22, { wide: 3.6, high: -0.3 }), above)], charms = patches(list.map(([name, t, v, size, w]) => [name, at(t, v), facing(t, v), size, w]), fabric[0], art), trims = [], gold = [], gems = [];
    trims.push(scallops(trim.stars, (u, v) => at(turn(u, 1), 0.84 + 0.3 * v, 0.012), { nu: 330, tall: 0.085, facing: above }));
    for (const m of [1, -1]) trims.push(ribbon(Array.from({ length: 16 }, (_, i) => { const v = 0.06 + (i / 15) * 0.92; return at(m * open(v), v, 0.006); }), { b: 0.022, a: 0.009, mid: [C - 0.3, 0.6, 0], seg: 50, side: m }));
    fabric.push(tube(Array.from({ length: 64 }, (_, i) => at((i / 64) * TAU, 0, 0.028).add(V(0, 0.002, 0))), { closed: true, a: 0.036, b: 0.05, mid: [C, 0.97, 0], seg: 110, round: 14, ridge: (t) => 0.05 * Math.cos(t * TAU * 14) }));
    const p = at(0, 0.03, 0.085), [a, b] = gem(0.082, standing(p, [1, 0.25, 0])); gold.push(a); gems.push(b);
    for (const m of [1, -1]) gold.push(moved(paint(cushion((t) => { const w = t * TAU; return [m * (0.09 + 0.044 * Math.cos(w)), 0.02 + 0.021 * Math.sin(w) + 0.017 * Math.cos(w)]; }, 0.016, { around: 30, rings: 4 }), PALE, { fine: 0.3 }), standing(p.clone().add(V(-0.004, 0, 0)), [1, 0.25, 0])));
    // The long cape under it hangs free behind the back and swings; between its two points there is room for the tail.
    const spots = [["winged-heart", 0, 0.585, 0.2], ["sun", 0.56, 0.44, 0.1, 0.1], ["sun", -0.56, 0.44, 0.1, -0.1], ["star", 0.48, 0.7, 0.06, 0.2], ["star", -0.48, 0.7, 0.06, -0.2], ["crown", 0.76, 0.74, 0.09, 0.1], ["crown", -0.76, 0.74, 0.09, -0.1], ["flower", 0.86, 0.36, 0.055], ["flower", -0.86, 0.36, 0.055]];
    const shown = (q) => V(C, q.y, 0);
    const back = [outside(sheet((u, v) => long(2 * u - 1, v), 96, 30, { wide: 1.1, high: -0.42 }), shown)], drawn = patches(spots.map(([name, x, v, size, w]) => [name, long(x, v), normal(long)(x, v), size, w]), back[0], art);
    const HEM = Array.from({ length: 201 }, (_, i) => long(i / 100 - 1, 1)), far = [0]; for (let i = 1; i < HEM.length; i++) far.push(far[i - 1] + HEM[i].distanceTo(HEM[i - 1]));
    const along = (u) => { const d = clamp(u) * far.at(-1); let i = 1; while (i < far.length - 1 && far[i] < d) i++; return (i - 1 + (d - far[i - 1]) / (far[i] - far[i - 1])) / 100 - 1; };
    const edge = [scallops(trim.stars, (u, v) => { const x = along(u), q = long(x, 1, 0.006), up = long(x, 0.97, 0.006).sub(q).normalize(), side = long(Math.min(1, x + 0.02), 1).sub(long(Math.max(-1, x - 0.02), 1)).normalize(); up.addScaledVector(side, -up.dot(side)).normalize(); return q.addScaledVector(up, 0.028 - 0.056 * v); }, { nu: 200, tall: 0.056, facing: shown })];
    for (const m of [1, -1]) edge.push(ribbon(Array.from({ length: 16 }, (_, i) => long(m, 0.1 + (i / 15) * 0.9, 0.004)), { b: 0.018, a: 0.008, mid: [C, 0.6, 0], seg: 46, side: -m }));
    return { GoldenMaidenCape_Cloth: { ...CLOTH, art: linens, shapes: clad(linens, fabric) }, GoldenMaidenCape_Trim: { ...SEWN, art: trim.art, shapes: sew(trims, trim) }, GoldenMaidenCape_Charms: { ...SEWN, art, shapes: charms }, GoldenMaidenCape_Gold: { ...METAL, shapes: gold }, GoldenMaidenCape_Gems: { ...GEMS, size: 128, shapes: gems }, GoldenMaidenCape_Long: { ...CLOTH, art: linens, shapes: clad(linens, back) }, GoldenMaidenCape_LongTrim: { ...SEWN, art: trim.art, shapes: sew(edge, trim) }, GoldenMaidenCape_LongCharms: { ...SEWN, art, shapes: drawn } };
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

  "golden-maiden-shield": { slot: "bag", node: "GoldenMaidenShield", async make() {
    const trim = await sewn("hearts");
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
    return { GoldenMaidenShield_Front: { size: 1024, quality: 90, rough: 0.45, coat: 0.35, shapes: front }, GoldenMaidenShield_Gold: { ...METAL, shapes: gold }, GoldenMaidenShield_Straps: { ...SEWN, art: trim.art, shapes: sew(bits, trim) } };
  }, morphs: { ShirtOn_Fit: outwards(0.04, 0.025), BulkyOn_Fit: outwards(0.055, 0.045), BackOn_Fit: (p) => V(-0.05 * smooth(-0.1, -0.18, p.x), 0, 0) },
    // The shield itself is stiff and hangs from the back, only the straps bend with the body.
    swing: { name: "Shield", parts: /_(Front|Gold)$/, bone: "Bone_009", stiff: true, line: [V(-0.285, 0.875, 0), V(-0.285, 0.78, 0)], settings: { maxAngle: 0, tailRoom: -1, tailRide: 0.001 } } },

};

// ---- hair
const HAIR = [ink("#e08a22"), ink("#ffb232"), ink("#ffcb58")]; // deep between the locks, the hair itself, the ends
/** Single hairs of a photo: how light and how high they are, `u` across and `v` along them (in units). */
const HAIRS = await fabric("crimson-ribbon/hair.webp", { wide: 0.36, size: 512, colour: [1, 1, 1], own: 0, deep: 1, high: 0.0024 }), hairs = (u, v) => { const x = (u / HAIRS.wide) * 512, y = (v / HAIRS.tall) * 512, one = HAIRS.at(x, y); let near = 0; for (let k = -12; k <= 12; k += 3) near += HAIRS.at(x + k, y).rgb[0] / 9; const own = clamp(1 + 0.4 * (one.rgb[0] / (near || 1) - 1), 0.86, 1.12); return { rgb: [own ** 0.7, own, own ** 1.4], high: one.high }; }; // only the single hairs, not the wide streaks of the photo
const onScalp = (p) => { const { side, high } = onHead(p); return hairs(side * 0.0098, high * 0.0095); }, scalp = { relief: (p) => onScalp(p).high };
/** How low the hair may hang: a fringe above the eyes, locks beside the face, short at the back. */
const hairEnd = (side) => { const a = Math.abs(side); return lerp(20, -37, smooth(56, 74, a)) - 3 * smooth(74, 100, a) * (1 - smooth(100, 140, a)); };
const hairPaint = (p, deep) => {
  const { side, high } = onHead(p), fine = noise(side * 0.75, high * 0.035, 3) * 0.6 + noise(side * 2.1, high * 0.06, 9) * 0.4, end = hairEnd(side), tip = 1 - smooth(0, 0.42, (high - end) / (90 - end));
  let c = mix(HAIR[1], HAIR[2], 0.75 * tip ** 1.3); c = mix(c, HAIR[0], clamp(-deep) * 0.85 + 0.22 * smooth(0.62, 0.3, fine));
  const band = smooth(9, 2, Math.abs(high - 47 - 9 * (noise(side * 0.16, 1, 5) - 0.5))) * smooth(0.36, 0.62, fine) * smooth(-0.35, 0.15, deep); // the soft ring of light
  const own = onScalp(p).rgb; return mix(c, ink("#ffe28a"), 0.6 * band).map((x, k) => x * own[k]);
};
const HAIR_CAP = { file: "golden-maiden-hair.bin", middle: [0.053, 0.79], inner: [0.147, 0.146, 0.134], drop: (x, y, z, r) => z < 0.665 || (x > 0.05 && z < 0.72 && r > 0.2), end: hairEnd };
/** The braid starts behind the left ear and lies over the shoulder. The first place is inside the hair; it swings from the second on. */
const BRAID = [[0.0, 1.14, -0.555], [0.14, 1.03, -0.635], [0.36, 0.945, -0.635], [0.54, 0.86, -0.565], [0.63, 0.76, -0.49], [0.665, 0.66, -0.44]].map((p) => V(...p));
async function braid() {
  const line = new THREE.CatmullRomCurve3(BRAID, false, "centripetal"), long = line.getLength(), locks = [], bits = [], gold = [], gems = [], frame = (t) => { const p = line.getPointAt(clamp(t)), T = line.getTangentAt(clamp(t)), O = p.clone().sub(V(0.12, p.y - 0.12, 0)); O.addScaledVector(T, -O.dot(T)).normalize(); return { p, T, O, S: T.clone().cross(O) }; };
  const TURNS = long / 0.215, slim = (t) => 1 - 0.34 * t;
  for (let k = 0; k < 3; k++) {
    const pts = Array.from({ length: 64 }, (_, i) => { const t = (i / 63) * 0.93, { p, O, S } = frame(t), w = t * TURNS * TAU + (k * TAU) / 3; return p.clone().addScaledVector(S, 0.047 * slim(t) * Math.sin(w)).addScaledVector(O, 0.021 * slim(t) * Math.sin(2 * w)); });
    locks.push(paint(tube(pts, { a: (t) => 0.037 * slim(t), b: (t) => 0.043 * slim(t), seg: 84, round: 12 }), (p, t, w) => { const line2 = noise(w * 16, t * 5, k * 7), edge = Math.abs(((w * 2) % 1) - 0.5) * 2, own = hairs(w * 0.25 + k * 0.1, t * long * 1.25).rgb; return mix(mix(HAIR[1], HAIR[2], 0.35 + 0.3 * t), HAIR[0], 0.3 * smooth(0.55, 0.25, line2) + 0.25 * smooth(0.7, 1, edge)).map((x, q) => x * own[q]); }, { relief: (p, t, w) => hairs(w * 0.25 + k * 0.1, t * long * 1.25).high }));
  }
  const end = frame(0.945), tuft = frame(1);
  for (let i = -2; i <= 2; i++) { const a = end.p.clone().addScaledVector(end.S, i * 0.012), b = tuft.p.clone().addScaledVector(end.S, i * 0.03).addScaledVector(end.O, 0.012 - 0.004 * Math.abs(i)), c = tuft.p.clone().addScaledVector(end.T, 0.085 - 0.012 * Math.abs(i)).addScaledVector(end.S, i * 0.027); locks.push(paint(tube([a, b, c], { a: (t) => 0.024 * (1 - 0.75 * t ** 1.6), seg: 16, round: 9 }), (p, t, w) => { const own = hairs(w * 0.14 + i * 0.05, t * 0.12).rgb; return mix(HAIR[2], HAIR[0], 0.3 * smooth(0.55, 0.25, noise(w * 12, t * 3, i))).map((x, q) => x * own[q]); }, { relief: (p, t, w) => hairs(w * 0.14 + i * 0.05, t * 0.12).high })); }
  // The bow: two soft loops, two ends and a golden heart.
  const place = standing(end.p.clone().addScaledVector(end.O, 0.034), end.O, { up: end.T.clone().negate(), scale: 1.05 });
  for (const m of [1, -1]) {
    bits.push(moved(cushion((t) => { const a = t * TAU, r = 1 + 0.16 * Math.cos(2 * a); return [m * (0.068 + 0.06 * Math.cos(a) * r), 0.012 + 0.046 * Math.sin(a) * (0.72 + 0.34 * Math.cos(a)) + 0.012 * Math.cos(a)]; }, 0.03, { around: 40, rings: 6, back: 0.5 }), place));
    bits.push(moved(tube([[0, 0, 0.004], [m * 0.03, -0.045, 0.012], [m * 0.055, -0.1, 0.004]], { a: 0.007, b: (t) => 0.013 + 0.014 * t, mid: [0, 0, -1], seg: 14, round: 10, flat: 3 }), place));
  }
  { const [a, b] = gem(0.034, place.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0.004, 0.026))); gold.push(a); gems.push(b); }
  return { locks, bits, gold, gems, pink: await satin(PINK) };
}
ITEMS["golden-maiden-hair"] = { slot: "hat", node: "GoldenMaidenHair", async make() {
  const cap = paint(hairCap(HAIR_CAP), hairPaint, scalp), b = await braid(), gold = [], gems = [], P = cap.g.attributes.position;
  // Under it a thin layer of hair, so no skin shows between the locks.
  const under = (side) => { const a = Math.abs(side); return lerp(25.5 + 3.5 * Math.abs(Math.sin(side / 7.5 + 0.5)) + 0.004 * a * a, hairEnd(side) + 11, smooth(54, 76, a)); }, low = paint(outside(sheet((u, v) => { const side = u * 360 - 180; return headAt(side, lerp(under(side), 90, v), 0.004); }, 144, 16, { wide: 3.3, high: 0.9, seam: true }), () => V(HEAD.x, HEAD.y, 0)), (p) => hairPaint(p, -0.3), { fine: 0.45, ...scalp });
  // A golden star clip with a pink heart, and two pearls, beside the parting.
  const clip = (side, high, off = 0.006) => { const out = [0], q = V(0, 0, 0), at = headAt(side, high), n = at.clone().sub(V(HEAD.x, HEAD.y, 0)).normalize(); for (let i = 0; i < P.count; i++) { q.set(P.getX(i), P.getY(i), P.getZ(i)); if (q.distanceTo(at) < 0.12 && Math.hypot(onHead(q).side - side, onHead(q).high - high) < 5) out.push(q.sub(at).dot(n)); } out.sort((a, b) => a - b); const p = headAt(side, high, out[Math.floor((out.length - 1) * 0.8)] + off); // on the hair, not on single strands that stand out
    return { p, n: p.clone().sub(V(HEAD.x, HEAD.y, 0)).normalize() }; };
  // A few loose locks at the back, over the place where the outfit's own braid was cut off.
  const more = [-149, -157, -165, -173].map((side, i) => { const top = 26 + 6 * noise(i, 3, 1), end = hairEnd(side) - 1.5 - 2 * noise(i, 7, 2), pts = Array.from({ length: 8 }, (_, k) => { const t = k / 7; return clip(side + 4 * (i % 2 ? 1 : -1) * t * (1 - t) + 3 * t, lerp(top, end, t), -0.05 + 0.052 * smooth(0, 0.45, t) - 0.01 * smooth(0.7, 1, t)).p; }); return paint(tube(pts, { a: (t) => 0.013 * Math.sin(Math.PI * clamp(0.08 + 0.86 * t)) ** 0.6, b: (t) => 0.056 * Math.sin(Math.PI * clamp(0.1 + 0.82 * t)) ** 0.7, seg: 26, round: 12, mid: [HEAD.x, HEAD.y, 0] }), (p, t, w) => hairPaint(p, 0.6 - 1.6 * Math.abs(((w * 2) % 1) - 0.5)), scalp); });
  const q = clip(52, 37), place = standing(q.p, q.n, { turn: -0.2 });
  gold.push(star(0.088, 0.034, place, GOLD)); gems.push(heart(0.034, 0.018, place.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0, 0.03)), ROSE));
  for (const [side, high, r] of [[65, 30, 0.026], [71, 23, 0.02]]) gold.push(ball(clip(side, high).p, r, PALE));
  return { GoldenMaidenHair_Hair: { size: 2048, quality: 70, rough: 0.5, sheen: 0.14, sheenColor: "#ffe08a", shapes: [cap, low, ...more] }, GoldenMaidenHair_Clip: { ...METAL, shapes: gold }, GoldenMaidenHair_ClipGems: { ...GEMS, size: 128, shapes: gems }, GoldenMaidenHair_Braid: { size: 1024, quality: 74, rough: 0.5, sheen: 0.14, sheenColor: "#ffe08a", shapes: b.locks }, GoldenMaidenHair_BraidBow: { ...SEWN, art: b.pink, shapes: clad(b.pink, b.bits) }, GoldenMaidenHair_BraidGold: { ...METAL, size: 128, shapes: b.gold }, GoldenMaidenHair_BraidGems: { ...GEMS, size: 128, shapes: b.gems } };
}, swing: { name: "Braid", parts: /_Braid/, line: BRAID.slice(1), settings: { maxAngle: 0.32, inward: 0, gravity: 3 } },
  morphs: { ShirtOn_Fit: (p) => overBraid(p, 0.022), BulkyOn_Fit: (p) => overBraid(p, 0.075), CollarOn_Fit: (p) => overBraid(p, 0.02) } };
/** The braid moves out over thick clothes, more the lower it hangs; the hair on the head stays. */
function overBraid(p, k) { const low = smooth(1.02, 0.86, p.y) * smooth(-0.3, -0.36, p.z); return V(p.x - 0.22, 0, p.z).normalize().multiplyScalar(k * low); }

await makeItems(ITEMS);
