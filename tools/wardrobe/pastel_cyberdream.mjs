// The Pastel Cyberdream outfit as loose items, after the user's own model (Pastel_Cyberdream.blend) and picture. Run in the repo root:
//
//   node tools/wardrobe/pastel_cyberdream.mjs [cyberdream-top cyberdream-shorts ...] [--out <folder>]
//
// Pearly foil in pink, lilac and mint with a huge dream landscape of glossy pixels, clear puffy sleeves with mint lines of light, a foil headband with a
// little pixel face over silver-white hair, choker, fingerless gloves and chunky runners. The pictures were drawn for this outfit
// (art/wardrobe_prints/pastel-cyberdream); pink and lilac foil come from the Neon Sugar Punk. The sleeves go over any top: snow360OverLayer.js.
// Afterwards: measure_room.mjs, fit.mjs and publish.mjs.
import "../character/control_rig/quiet.mjs";
import { C, DEG, HEAD, TAU, band, body, clad, clamp, cord, even, fabric, headAt, lerp, light, makeItems, neckline, panel, torso } from "./outfit_kit.mjs";
import { ridge, snugShorts } from "./draped_shapes.mjs";
import { SLEEVE, bump, deg, evenly, grey, landscape, onCloth, pad, side, surf, swinging, tankTop } from "./foil_shapes.mjs";
import { looks, smoothArt, tinted } from "./sewn_shapes.mjs";
import sharp from "sharp"; // comes with Next.js
import { THREE, V, around, cushion, heartOutline, ink, mix, moved, rounded, smooth, standing, tube } from "./soft_shapes.mjs";

const OUT = "pastel-cyberdream/", PUNK = "neon-sugar-punk/";
const WHITE = [1, 1, 1], PINK = ink("#ff6cbc"), HOT = ink("#ff3f9f"), LILAC = ink("#a987ff"), MINT = ink("#3ff0bd"), BUTTER = ink("#fff0b8"), CREAM = [1.2, 0.95, 0.56], PEARL = ink("#fbf6ff");

// ---- fabrics
const FULL = { high: 0.55, size: 512, dark: 0.45, gloss: 1, quality: 55 };
const foil = (name, more = {}) => fabric(name === "mint" ? `${OUT}foil-mint.webp` : `${PUNK}foil-${name}.webp`, { wide: 0.5, size: 640, own: 1, ...(name === "mint" ? { own: 0.55, colour: ink("#74f2cd") } : {}), deep: 1, high: 0.006, quality: 76, bumpy: 512, bumpQuality: 60, full: FULL, ...more });
const satin = (colour, more = {}) => fabric("crimson-ribbon/satin.webp", { wide: 0.1, size: 256, colour, own: 0, deep: 1.2, high: 0.0012, full: { high: 0.3, size: 256, gloss: 0.8 }, ...more });
const knit = (colour, more = {}) => fabric("floating-bubblegum/rib.webp", { wide: 0.16, size: 384, colour, own: 0, deep: 1, high: 0.005, quality: 78, bumpy: 320, full: { high: 0.7, size: 320, dark: 0.6 }, ...more });
const FOIL = { rough: 0.33, coat: 0.25, relief: 1.2, shine: 2, foil: { shift: 0.45, shine: 0.6 } }, KNIT = { rough: 0.8, sheen: 0.45, sheenColor: "#f4ecff" }, GEL = { rough: 0.14, coat: 0.35, art: smoothArt }, LIGHT = { rough: 0.4, coat: 0.15, glow: 0.3, art: smoothArt } /* lines of light: they glow a little in the shade */;
const PRINT = { rough: 0.38, coat: 0.2, shine: 1.5, foil: { shift: 0.22, shine: 0.45 } }, VINYL = { rough: 0.17, coat: 0.5, relief: 1.3, shine: 2.4, foil: { shift: 0.55, shine: 1.1, clear: [0.27, 0.74] }, glitter: { across: 62, down: 62, share: 0.55, bright: 0.95, round: 1 } } /* see-through, like pearly raincoats */;

// ---- little squares of glossy gel
const DOT = rounded([[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]], 0.1);
/** A small picture of raised pixels on a surface on(x, y, off) -> { p, n }: rows of letters, colours by letter, `size` units each; at: its middle. */
function pixels(rows, colours, on, size, { at = [0, 0], high = 0.36, up = [0, 1, 0], off = 0.0005, rings = 3 } = {}) {
  const list = []; rows.forEach((row, j) => [...row].forEach((c, i) => { if (!colours[c]) return; const q = on(at[0] + (i - (row.length - 1) / 2) * size, at[1] + ((rows.length - 1) / 2 - j) * size, off), s = moved(cushion((t) => DOT(t).map((x) => x * size * 0.97), size * high, { around: 16, rings, back: 0.1, p: 4 }), standing(q.p, q.n, { up })); s.tint = () => colours[c]; list.push(s); })); return list;
}
const HEART = [".hh.hh.", "hwhhhhh", "hhhhhhh", ".hhhhh.", "..hhh..", "...h..."], EYE = [".hh.hh.", "hwhhhhh", "hhhhhhh", ".hhhhh.", "..hhh..", "...h..."], MOUTH = ["m..m..m", ".mm.mm."], STAR = ["...b...", "..bbb..", "bbbbbbb", ".bbbbb.", ".bb.bb.", ".b...b."], DOTS = [".p.", "ppp", ".p."];

// ---- a little jump and run world printed into clear vinyl, like stained glass
const CELLS = 64, ROWS = 14, DEEP = 2 * ROWS + 3; // squares round the sleeve and from the shoulder to the cuff
const HEART5 = [".h.h.", "hshhh", "hhhhh", ".hhh.", "..h.."], STAR7 = ["...b...", "..bwb..", "bbbbbbb", ".bkbkb.", ".bbbbb.", ".bb.bb.", ".b...b."], SPARK = [".w.", "www", ".w."];
const KITTEN = ["..m...m..", "..l...l..", "pp.....pp", "php...php", "ppppppppp", "pkpppppkp", "pkpwhwpkp", "hpwwwwwph", ".ppppppp."], UFO = ["....ggg....", "...gwggg...", "..lllllll..", ".lyllyllyl.", "...lllll..."], BIG = [".hh.hh.", "hsshhhh", "hshhhhh", "hhhhhhh", ".hhhhh.", "..hhh..", "...h..."];
const CLOUD = ["...WWW....", ".WWWWWWW..", "WWWWWWWWWW", ".VVVVVVVV."], CLOUD2 = ["..WW...", "WWWWWW.", ".VVVVVV"];
/** Both sleeves as pictures of little squares: `glass` is printed, `line` are lines of light, `figures` stand up. Letters are colours; the middle of a picture is the outer side of the arm. */
function world() {
  const empty = () => Array.from({ length: ROWS }, () => Array(CELLS).fill(".")), stamp = (to, rows, x, y) => rows.forEach((row, j) => [...row].forEach((c, i) => { if (c !== "." && y + j >= 0 && y + j < ROWS) to[y + j][(((x + i) % CELLS) + CELLS) % CELLS] = c; }));
  return Object.fromEntries([1, -1].map((m) => {
    const glass = empty(), line = empty(), figures = [], show = (rows, x, y, more) => figures.push({ rows, x: 32 + x * F, y: y + rows.length / 2, ...more }), F = m > 0 ? 1 : -1, put = (to, rows, middle, y) => stamp(to, rows, Math.round(32 + middle - rows[0].length / 2), y); // F: which way the front lies
    const hill = (x) => { const d = (x - 31.5) * F; return Math.abs(d) < 4 ? 10 : Math.abs(d) < 16 ? 11 : Math.abs(d) < 21 ? 10 : Math.abs(d) < 26 ? 9 : 10; };
    for (let x = 0; x < CELLS; x++) for (let y = 7; y < ROWS; y++) { const g = hill(x); if (y === g) glass[y][x] = "G"; else if (y > g) glass[y][x] = (x + 2 * (y - g)) % 4 < 2 ? "P" : "L"; else if (g - y <= 2 && (x + y) % 2 === 0) glass[y][x] = "D"; }
    put(glass, CLOUD2, 18 * F, 3); put(glass, CLOUD2, -18 * F, 1); put(glass, CLOUD, 28, 3); put(glass, CLOUD, -27, 4); for (const [x, y] of [[4, 1], [15, 1], [-5, 6], [-14, 2], [22, 6], [-23, 6]]) put(glass, SPARK, x * F, y);
    // To the front looks a kitten on one arm and a little saucer that picks up a heart on the other; to the back a big heart and a star.
    if (m > 0) { show(KITTEN, 7.6, 1.5); show(BIG, -10, 2.6, { size: 0.0205 }); } else { for (let y = 6; y < 11; y++) { const w = 2 + Math.floor((y - 5) / 2); for (let x = -w; x <= w; x++) glass[y][Math.floor(32 + 9.5 * F) + x] = "B"; } show(UFO, 9.5, 0.6, { size: 0.0165 }); show(HEART5, 9.5, 6.1); show(STAR7, -10, 2.6, { size: 0.0205 }); }
    // Two lines of light run down the outer side in steps, as on the picture they do in zigzags.
    for (const [path, from] of [[[[0, 2], [2, 2], [-3, 3], [2, 3], [0, 4]], 0], [[[0, 1], [-2, 3], [1, 2], [-1, 3], [0, 5]], -3]]) { let x = 32 + from * F, y = 0; for (const [side, down] of path) { for (let i = 0; i < Math.abs(side); i++) { x += Math.sign(side) * F; if (y < ROWS) line[y][x] = "M"; } for (let i = 0; i < down; i++) if (y < ROWS) { line[y][x] = "M"; y++; } } }
    return [m, { glass, line, figures }];
  }));
}
/** The same picture as `pixels`, printed into the clear cloth below them, so that it stays whole where the cloth stretches. Every square takes its colour from the strip below the print. */
const printed_ = (rows, colours, on, size, off = 0.0016) => rows.flatMap((row, j) => [...row].map((c, i) => { if (!colours[c]) return null; const x = (i - row.length / 2) * size, y = (rows.length / 2 - j) * size, s = panel((u, v) => on(x + u * size, y - v * size, off).p, 2, 2, { facing: () => on(x + size / 2, y - size / 2, -0.05).p }), at = Object.keys(colours).indexOf(c) * 6 + 2; return evenly(s, (u, v) => [(at + 0.6 + 0.8 * u + ((i + j) % 2)) / CELLS, (2 * ROWS + 1.1 + 0.8 * v) / DEEP]); }).filter(Boolean));
/** The vinyl with its world: right sleeve in the upper half, left sleeve below. Clear where nothing is printed. */
async function pixelVinyl(worlds, film, colours, { dot = 20, ground = 0.34, grid = 0.13, quality = 80 } = {}) {
  const W = CELLS * dot, H = DEEP * dot, half = ROWS * dot, plain = Object.values(colours), n = W * H, map = Buffer.alloc(4 * n), high = new Float32Array(n), bumps = Buffer.alloc(3 * n), code = (x) => Math.round(255 * clamp(clamp(x) ** (1 / 2.2)));
  const GLASS = { W: [[1.05, 1.0, 1.06], 0.92], V: [ink("#e3c9ff"), 0.86], G: [ink("#35e6b4"), 0.96], P: [ink("#ff86d2"), 0.86], L: [ink("#b795ff"), 0.86], D: [ink("#ff9fe0"), 0.46], Q: [ink("#8f7bff"), 0.95], w: [[1.1, 1.08, 1.1], 0.95], y: [ink("#ffd84a"), 0.95], B: [ink("#fff09a"), 0.62] };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (y >= 2 * half) { const c = plain[Math.min(plain.length - 1, Math.floor(x / dot / 6))], o = y * W + x; c.forEach((v, q) => { map[4 * o + q] = code(v); }); map[4 * o + 3] = 250; continue; }
    const m = y < half ? 1 : -1, j = Math.floor(x / dot), i = Math.floor(y / dot) % ROWS, a = (x + 0.5) / dot - j, b = (y + 0.5) / dot - Math.floor(y / dot), cell = GLASS[worlds[m].glass[i][j]], o = y * W + x, e = Math.min(a, 1 - a, b, 1 - b), f = film.at((x / W) * 2 * film.size, ((y % half) / half) * 0.45 * film.size); let rgb = f.rgb, solid = ground, up = f.high;
    if (cell) { const k = smooth(0.0, 0.07, e), lit = 1 + 0.16 * smooth(0.24, 0.1, Math.min(a, b)) - 0.2 * smooth(0.24, 0.1, Math.min(1 - a, 1 - b)); rgb = cell[0].map((c) => c * lit * lerp(0.72, 1, k)); solid = cell[1] * lerp(0.82, 1, k); up = f.high * 0.5 + 0.0022 * Math.sqrt(1 - (1 - clamp(e / 0.3)) ** 2); }
    else { const l = smooth(0.1, 0.02, e); rgb = rgb.map((c, q) => lerp(c, [0.62, 1.05, 0.92][q], 0.6 * l)); solid += grid * l; }
    for (let q = 0; q < 3; q++) map[4 * o + q] = code(rgb[q]); map[4 * o + 3] = Math.round(255 * solid); high[o] = up;
  }
  const g = (x, y) => high[clamp(y, 0, H - 1) * W + ((x + W) % W)], unit = 1.25 / W; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const a = (g(x - 1, y) - g(x + 1, y)) / 2 / unit, b = (g(x, y + 1) - g(x, y - 1)) / 2 / unit, l = Math.hypot(a, b, 1), o = 3 * (y * W + x); [a, b, 1].forEach((v, q) => { bumps[o + q] = Math.round(127.5 * (v / l + 1)); }); }
  return { map: await sharp(map, { raw: { width: W, height: H, channels: 4 } }).webp({ effort: 6, quality, alphaQuality: 88, smartSubsample: true, exact: true }).toBuffer(), normal: await sharp(bumps, { raw: { width: W, height: H, channels: 3 } }).webp({ effort: 6, quality: 66, smartSubsample: true }).toBuffer(), unit: 1.25, size: W };
}

const ITEMS = {};

// ================================================================ the dream landscape, all round a cropped tank top
ITEMS["cyberdream-top"] = { slot: "top", node: "CyberdreamTop", async make() {
  const LOW = 0.612, HALF = 0.0245, cloth = [], belt = [];
  const { far, long, printed, trim } = tankTop({ low: LOW, place: (f, y) => art.place(f, y), strip: (k, x) => art.strip(k, x) });
  const art = await landscape({ front: `${OUT}print-front.webp`, back: `${OUT}print-back.webp`, long, tall: 0.274, top: 0.891, wide: 0.55, free: { front: [325, 350], back: [320, 345] }, print: { bright: 0.86, rich: 1.75, tiles: { wide: 19, high: 0.0026 } } });
  belt.push(band(Array.from({ length: 90 }, (_, i) => torso(0.69, (i / 90) * TAU, 0.0235).p.setY(LOW + HALF - 0.003)), HALF, { thick: 0.008, closed: true, mid: [C, LOW + 0.02, 0], seg: 170, round: 14, flat: 4 }));
  const pulled = (k0) => (p) => V(p.x - C, 0, p.z).normalize().multiplyScalar(k0 * smooth(0.76, 0.68, p.y) * (1 - smooth(0.46, 0.52, Math.abs(p.z))));
  this.morphs = { PantsOn_Fit: pulled(0.02), SkirtOn_Fit: pulled(0.02) };
  this.rooted = { still: (p) => smooth(0.78, 0.68, p.y) }; // the hem stays with the tummy when an arm is lifted
  const rib = await knit(LILAC);
  for (const [x, put] of printed) { for (let i = 0; i < x.uv.length; i += 2) x.uv.set(put(x.pat[i], x.pat[i + 1]), i); cloth.push(x); }
  return { CyberdreamTop_Print: { ...PRINT, art, shapes: light(cloth, 0.7, 0.003, true) }, CyberdreamTop_Trim: { ...KNIT, art: rib, shapes: light(clad(rib, trim, { turn: true }), 0.6) }, CyberdreamTop_Band: { ...KNIT, art: rib, shapes: light(clad(rib, belt), 0.6) } };
} };

// ================================================================ choker of mint foil
ITEMS["cyberdream-choker"] = { slot: "necklace", node: "CyberdreamChoker", async make() {
  const line = new THREE.CatmullRomCurve3(neckline(0.02, 5).map((p) => p.setY(p.y - 0.022 - 0.012 * smooth(0.3, 0.5, p.x))), true, "centripetal"), M = V(0.22, 0.94, 0), long = line.getLength(), collar = [], rims = [], white = [], pink = [];
  const at = (u) => { const p = line.getPointAt(((u % 1) + 1) % 1), n = p.clone().sub(M).setY(0).normalize(); return { p, n, t: Math.atan2(n.z, n.x) }; };
  let from = 0; for (let i = 0; i < 400; i++) if (Math.abs(at(i / 400).t) < Math.abs(at(from).t)) from = i / 400;
  const sign = Math.sign(round_(at(from + 0.02).t)) || 1, on = (x, y, off = 0) => { const q = at(from - (sign * x) / long); return { p: q.p.clone().addScaledVector(q.n, 0.0088 * Math.sqrt(1 - Math.min(0.96, Math.abs(y / 0.026) ** 3.4)) + off).add(V(0, y, 0)), n: q.n }; }; // x to the right as seen from the front
  const pts = Array.from({ length: 60 }, (_, i) => at(i / 60).p); collar.push(band(pts, 0.026, { thick: 0.0088, closed: true, mid: M.toArray(), seg: 130, round: 14, flat: 3.4 }));
  for (const dy of [0.0245, -0.0245]) rims.push(cord(pts.map((p) => p.clone().add(V(0, dy, 0))), 0.0048, { closed: true, seg: 130 }));
  // Lines of light: long open boxes, as on the picture, and a pixel heart in front.
  const wire = (list, r = 0.0021) => tube(list.map(([x, y]) => on(x, y, 0.0006).p), { a: r, b: r * 1.4, mid: M.toArray(), seg: list.length * 2, round: 6 }), run = (x0, x1, y) => Array.from({ length: 12 }, (_, i) => [lerp(x0, x1, i / 11), y]);
  for (const m of [1, -1]) { white.push(wire([...run(m * 0.078, m * 0.2, 0.0125), [m * 0.2035, 0.009], [m * 0.2035, -0.009], ...run(m * 0.2, m * 0.13, -0.0125)])); pink.push(wire(run(m * 0.078, m * 0.112, -0.0125), 0.0026), wire(run(m * 0.24, m * 0.37, 0), 0.0026)); for (const k of [0.43, 0.6]) white.push(wire(run(m * k, m * (k + 0.11), 0.0125)), wire(run(m * (k + 0.03), m * (k + 0.14), -0.0125))); }
  const hearts = pixels(HEART, { h: HOT, w: WHITE }, on, 0.0118, { at: [0, 0.001], off: 0.0008 });
  const film = await foil("mint", { wide: 0.3, size: 384, bumpy: 320 });
  return { CyberdreamChoker_Foil: { ...FOIL, art: film, shapes: light(clad(film, [...collar, ...rims], { turn: true }), 0.7) }, CyberdreamChoker_Light: { ...LIGHT, shapes: [...tinted(white, PEARL), ...tinted(pink, PINK)] }, CyberdreamChoker_Pixels: { ...GEL, shapes: hearts } };
} };
const round_ = (t) => Math.atan2(Math.sin(t), Math.cos(t));

// ================================================================ biker shorts with moon and heart, star and bow
ITEMS["cyberdream-shorts"] = { slot: "bottom", node: "CyberdreamShorts", async make() {
  const TOP = 0.592, wrinkle = [[[0.02, 0.27], [0.2, 0.34], 0.02], [[0.03, 0.235], [0.3, 0.27], 0.015], [[1.27, 0.27], [1.08, 0.35], -0.02], [[1.26, 0.235], [0.98, 0.27], -0.015]].map(([a, b, bend]) => ridge({ a, b, bend, high: 0.0055, wide: 0.02 }));
  const S = snugShorts({ TOP, creases: [(x, y) => wrinkle.reduce((f, r) => f + r(x, y), 0)] }), { leg, inside, far, long, split, down } = S, film = [], rib = [], waist = [], pink = [], mint = [];
  const art = await landscape({ front: `${OUT}shorts-front.webp`, back: `${OUT}shorts-back.webp`, long, tall: 0.45, top: 0.6, wide: 0.86, free: { front: [215, 165], back: [160, 140] }, gap: 0.065, size: [1152, 896, 320, 640], print: { bright: 0.86, rich: 1.75, tiles: { wide: 19, high: 0.003 } } });
  const rows = (v) => (v < 0.8 ? (v / 0.8) * split : lerp(split, 1, (v - 0.8) / 0.2)), shade = (h) => grey(lerp(0.82, 1, smooth(-0.5, 0.2, h / 0.0055)));
  for (const m of [1, -1]) {
    const s = panel((u, v) => leg(m, u, rows(v)).p, 64, 40, { facing: (p) => V(0.23, Math.max(0.32, p.y), m * 0.06) }); s.tint = (p, u, v) => shade(leg(m, u, rows(v)).h); film.push(evenly(s, (u, v) => art.place(m * far(u), S.height(u, rows(v)))));
    // Between the legs each half goes on across the middle, so that its seam runs along the inside of the leg.
    for (const [a, b] of [[0, 0.5], [0.5, 1]]) film.push(evenly(panel((u, v) => inside(m, lerp(a, b, u), v).p, 10, 6, { facing: (p) => V(p.x, 0.36, m * 0.5) }), (u, v) => { const k = lerp(a, b, u); return art.place(k < 0.5 || (k === 0.5 && b === 0.5) ? -m * (long / 2 - 0.3 * k) : -m * 0.3 * (1 - k), S.under(k, v)); }));
    // The hem of each leg: a narrow lilac band.
    const loop = [...Array.from({ length: 56 }, (_, i) => leg(m, i / 56, 1, 0.0015).p), ...Array.from({ length: 14 }, (_, i) => inside(m, i / 14, 1, 0.0015).p)]; rib.push(band(even(loop, 1), 0.0125, { thick: 0.0062, closed: true, mid: [0.23, 0.19, 0.27 * m], seg: 110, round: 10, flat: 3 }));
    // Two lines of light down each side, pink in front of mint; they run closer together towards the knee.
    for (const [to, u0, u1, w] of [[pink, 0.405, 0.455, 0.0085], [mint, 0.505, 0.525, 0.0085]]) to.push(band(Array.from({ length: 34 }, (_, i) => { const k = i / 33; return leg(m, lerp(u0, u1, k) + 0.018 * Math.sin(Math.PI * k) * (to === pink ? -1 : 1), lerp(down(0.575), 0.985, k), 0.0022).p; }), w, { thick: 0.0032, mid: [0.23, 0.35, 0], seg: 70, round: 8, flat: 3 }));
  }
  waist.push(band(around(body.torso, [C, 0.584, 0], [0, 1, 0], { off: 0.0225, n: 72, max: 0.55 }).map((p) => p.setY(0.584)), 0.03, { thick: 0.0085, closed: true, mid: [C, 0.584, 0], seg: 150, round: 14, flat: 4 }));
  this.morphs = { ShirtOn_Fit: (p) => V(p.x - C, 0, p.z).normalize().multiplyScalar(-0.012 * smooth(0.5, 0.57, p.y)) };
  const lilac = await knit(LILAC), cream = await knit(CREAM);
  return { CyberdreamShorts_Print: { ...PRINT, art, shapes: light(film, 0.75, 0.003, true) }, CyberdreamShorts_Hem: { ...KNIT, art: lilac, shapes: light(clad(lilac, rib), 0.6) }, CyberdreamShorts_Waist: { ...KNIT, sheenColor: "#fff8e6", art: cream, shapes: light(clad(cream, waist), 0.6) }, CyberdreamShorts_Light: { ...LIGHT, shapes: light([...tinted(pink, PINK), ...tinted(mint, MINT)], 0.7) } };
} };

// ================================================================ clear puffy sleeves, worn over any top
const WRIST = 0.207;
ITEMS["cyberdream-sleeves"] = { slot: "top", node: "CyberdreamSleeves", async make() {
  const clear = [], mint = [], steps = [], foils = [], pink = [], charms = [], prints = [], lining = [], TOP = -0.052, worlds = world(), GEL_ = { h: HOT, s: ink("#ffb3e2"), w: [1.05, 1, 1.05], b: ink("#ffd84a"), y: ink("#ffd84a"), m: MINT, l: ink("#a884ff"), p: ink("#ff97d8"), k: ink("#4d2a9c"), g: ink("#7ff5dc") };
  for (const m of [1, -1]) {
    const { put, under, mid, up, a, d } = SLEEVE[m], from = (q) => lerp(-0.052, 0.03, under(q)), free = (q) => 1 - 0.6 * under(q), axis = (t) => a.clone().addScaledVector(d, t).toArray();
    // Slim over the shoulder, a big soft bag above the wrist, long folds that run into the cuff.
    const full = (t) => 0.013 + 0.02 * smooth(-0.05, 0.03, t) + 0.034 * smooth(0.03, 0.135, t) + 0.012 * Math.exp(-(((t - 0.166) / 0.024) ** 2)) - 0.052 * smooth(WRIST - 0.026, WRIST + 0.004, t);
    const crease = (t, q) => 0.0075 * Math.sin(5 * q + 26 * t + m) * smooth(0.08, 0.16, t) * smooth(WRIST + 0.004, WRIST - 0.03, t) + 0.0055 * Math.sin(48 * t + 1.9 * Math.sin(q + m) + 1.2 * Math.sin(2 * q)) * smooth(0.02, 0.07, t) * smooth(WRIST - 0.01, WRIST - 0.05, t) + 0.0045 * Math.sin(13 * q) * smooth(WRIST - 0.05, WRIST - 0.006, t);
    const sleeve = (t, q, r = 0) => put(t, q, full(t) * free(q) + crease(t, q) * free(q) + r), F = surf((q, t) => sleeve(t, q), mid, 0.01), fine = (v) => lerp(v, Math.sin((v * Math.PI) / 2), 0.4);
    const s = panel((u, v) => { const q = u * TAU; return sleeve(lerp(from(q), WRIST, fine(v)), q); }, 76, 40, { facing: mid }); s.tint = (p, u, v) => { const q = u * TAU, t = lerp(from(q), WRIST, fine(v)); return grey(lerp(0.84, 1, smooth(-1, 0.3, crease(t, q) / 0.0085)) * lerp(0.86, 1, smooth(0, 0.02, WRIST - t))); }; const place = (q) => 0.5 + (m * (Math.PI / 2 - q)) / TAU; clear.push(evenly(s, (u, v) => { const q = u * TAU, t = lerp(from(q), WRIST, fine(v)); return [place(q), (clamp((t - TOP) / (WRIST - TOP), 0.004, 0.996) + (m > 0 ? 0 : 1)) * ROWS / DEEP]; }));
    // Its edge on the shoulder is a line of light.
    mint.push(tube(Array.from({ length: 64 }, (_, i) => { const q = (i / 64) * TAU; return F(q, from(q) + 0.002, 0.0005).p; }), { closed: true, a: 0.0048, b: 0.0062, mid: axis(0), seg: 96, round: 8 }));
    // Squares that stand up: each fills one square of the print, whatever the sleeve does there.
    const spot = (x, y) => F(Math.PI / 2 - m * (x / CELLS - 0.5) * TAU, TOP + (y / ROWS) * (WRIST - TOP), 0.0004), cell = (x, y, colour, tall = 0.42) => {
      const o = spot(x + 0.5, y + 0.5); if (TOP + ((y + 0.2) / ROWS) * (WRIST - TOP) < from(Math.PI / 2 - m * ((x + 0.5) / CELLS - 0.5) * TAU)) return null;
      const right = spot(x + 1, y + 0.5).p.sub(spot(x, y + 0.5).p), high = spot(x + 0.5, y).p.sub(spot(x + 0.5, y + 1).p), size = Math.min(right.length(), high.length()), b = moved(cushion((k) => DOT(k).map((v) => v * 0.96), tall, { around: 16, rings: 2, back: 0.1, p: 4 }), new THREE.Matrix4().makeBasis(right, high, o.n.clone().multiplyScalar(size)).setPosition(o.p)); b.tint = () => colour; return b; };
    const all = (rows, to, colours, tall) => rows.forEach((row, y) => row.forEach((c, x) => { const b = colours[c] && cell(x, y, colours[c], tall); if (b) to.push(b); })); for (const { rows, x, y, size = 0.0182 } of worlds[m].figures) { const on = onCloth((q, t, o = 0) => F(q, t, o), Math.PI / 2 - m * (x / CELLS - 0.5) * TAU, TOP + (y / ROWS) * (WRIST - TOP), { up, reach: 0.14 }); prints.push(...printed_(rows, GEL_, on, size)); charms.push(...pixels(rows, GEL_, on, size, { up: up.toArray(), off: 0.0012, high: 0.4, rings: 2 })); } all(worlds[m].line, steps, { M: MINT }, 0.3);
    // The cuff: a band of mint foil with a raised rim above and below and a pink line of light round its middle.
    const ringAt = (t, r, n = 48) => Array.from({ length: n }, (_, i) => put(t, (i / n) * TAU, r)), W = WRIST + 0.014; foils.push(band(ringAt(W, 0.02), 0.0235, { thick: 0.0088, closed: true, mid: axis(W), seg: 90, round: 14, flat: 4 })); for (const k of [-0.0225, 0.0225]) foils.push(tube(ringAt(W + k, 0.0235), { closed: true, a: 0.0068, b: 0.0052, mid: axis(W + k), seg: 90, round: 9 }));
    pink.push(tube(Array.from({ length: 40 }, (_, i) => put(W, lerp(-0.2, 2.1, i / 39), 0.029)), { a: 0.0022, b: 0.0038, mid: axis(W), seg: 60, round: 7 }));
    lining.push(panel((u, v) => put(lerp(WRIST - 0.008, W + 0.022, v), u * TAU, 0.0115), 40, 2, { facing: mid }));
  }
  const film = await pixelVinyl(worlds, { ...(await fabric(`${PUNK}foil-pink.webp`, { wide: 0.6, size: 512, own: 0.22, colour: BUTTER, deep: 0.8, high: 0.007 })), size: 512 }, GEL_), foil_ = await foil("mint", { wide: 0.4, size: 384, bumpy: 320 }), silk = await satin(LILAC);
  return { CyberdreamSleeves_Clear: { ...VINYL, foil: { ...VINYL.foil, shift: 0.3, clear: [0.8, 1] }, glitter: { ...VINYL.glitter, across: 72, down: 38, share: 0.3 }, art: film, shapes: [...light(clear, 0.7, 0.003), ...prints] }, CyberdreamSleeves_Light: { ...LIGHT, shapes: [...light([...tinted(mint, MINT), ...tinted(pink, PINK)], 0.7, 0.004), ...steps] }, CyberdreamSleeves_Foil: { ...FOIL, art: foil_, shapes: light(clad(foil_, foils), 0.65, 0.004) }, CyberdreamSleeves_Pixels: { ...GEL, shapes: charms }, CyberdreamSleeves_Lining: { rough: 0.5, sheen: 0.6, sheenColor: "#efe6ff", art: silk, shapes: clad(silk, lining) } };
} };

// ================================================================ fingerless gloves
ITEMS["cyberdream-gloves"] = { slot: "gloves", node: "CyberdreamGloves", async make() {
  const FROM = 0.2, TO = 0.318, mint = [], lilac = [], cream = [], pink = [], charms = [];
  for (const m of [1, -1]) {
    const { skin, mid, up, a, d } = SLEEVE[m], axis = (t) => a.clone().addScaledVector(d, t).toArray(), glove = (t, q, r = 0) => skin(t, q, 0.0125 + 0.002 * Math.sin(62 * t + 2 * Math.sin(q)) * smooth(TO, TO - 0.04, t) + r), F = surf((q, t) => glove(t, q), mid, 0.01), loop = (t, r, n = 48) => Array.from({ length: n }, (_, i) => skin(t, (i / n) * TAU, r));
    mint.push(evenly(panel((u, v) => glove(lerp(FROM, TO, v), u * TAU), 60, 14, { facing: mid }), (u, v) => [u * 0.6, -v * 0.13])); cream.push(tube(loop(TO, 0.0125), { closed: true, a: 0.0062, b: 0.0068, mid: axis(TO), seg: 80, round: 9 }), tube(loop(FROM, 0.0125), { closed: true, a: 0.0062, b: 0.0068, mid: axis(FROM), seg: 80, round: 9 }));
    // A padded lilac shield over the back of the paw with a pink line of light round it and a small pixel heart.
    const at = onCloth((q, t, o = 0) => F(q, t, o), 1.4, 0.276, { up, reach: 0.09 }), wide = 0.135, low = (x) => -0.03 - 0.004 * (1 - x * x), high = (x) => 0.026 + 0.004 * (1 - x * x);
    lilac.push(pad(at, wide, low, high, 0.0095, { edge: 0.011, nu: 16, nv: 12 })); const rim = [...Array.from({ length: 14 }, (_, i) => [lerp(-1, 1, i / 13), 1]), ...Array.from({ length: 14 }, (_, i) => [lerp(1, -1, i / 13), 0])].map(([x, k]) => at((x * wide) / 2, k ? high(x) : low(x), 0.0035).p); pink.push(tube(rim, { closed: true, a: 0.0032, b: 0.0036, mid: axis(0.25), seg: 90, round: 7 }));
    charms.push(...pixels(HEART, { h: HOT, w: WHITE }, at, 0.0082, { up: up.toArray(), off: 0.0098 }));
  }
  const film = await foil("mint", { size: 384, bumpy: 320, wide: 0.4 }), sky = await foil("lilac", { size: 256, bumpy: 192, wide: 0.3 }), rib = await knit(CREAM, { size: 256, bumpy: 192 });
  return { CyberdreamGloves_Foil: { ...FOIL, art: film, shapes: clad(film, mint) }, CyberdreamGloves_Shield: { ...FOIL, art: sky, shapes: clad(sky, lilac) }, CyberdreamGloves_Trim: { ...KNIT, sheenColor: "#fff8e6", art: rib, shapes: light(clad(rib, cream, { turn: true }), 0.6) }, CyberdreamGloves_Light: { ...LIGHT, shapes: light(tinted(pink, PINK), 0.7) }, CyberdreamGloves_Pixels: { ...GEL, shapes: charms } };
} };

// ================================================================ silver bob with a foil headband
ITEMS["cyberdream-hair"] = { slot: "hat", node: "CyberdreamHair", async make() {
  const mids = V(HEAD.x, HEAD.y, 0), H = { silver: ink("#e6e0f2"), pearl: ink("#f3edf7"), lilac: ink("#bfa8f0"), pink: ink("#f6a6da"), sky: ink("#b2c8fb"), mint: ink("#9deed8") };
  // The band goes round the head higher in front than behind, as in the model. BAND(s): its middle there, in degrees above the level of the nose.
  const HALF = 9.2, OFF = 0.083, BAND = (s) => 17.5 + 24 * Math.cos(deg(s)), low = (s) => BAND(s) - HALF, high = (s) => BAND(s) + HALF;
  let count = 0; const coloured = (l, tip = H.pink, top = 1.75, end = 1) => { const n = count++, own = [1, 0.955, 1.03, 0.93, 1.015, 0.97, 1.04][n % 7], base = [H.silver, H.pearl, H.silver, H.pearl][n % 4]; l.tint = (p) => mix(mix(H.lilac, base, smooth(end, end + 0.45, p.y)), tip, 0.75 * smooth(end + 0.2, end, p.y)).map((x) => x * own); return l; };
  const blunt = (v, tip) => Math.max(0, 1 - clamp((v - tip) / (1 - tip)) ** 3.2) ** 0.5; // locks are cut straight, as in the model
  /** A broad lock on the head along places [a, b] (degrees), a = round, b = up; put(a, b, off) gives the place. */
  const sweep = (put, list, wide, { lift = 0.03, thick = 0.036, long = 36, around: n = 14, furrows = 2, start = 0.75, tip = 0.93, rise = () => 0, facing = () => mids } = {}) => {
    const c = new THREE.CatmullRomCurve3(list.map(([a, b]) => V(a, b, 0)), false, "centripetal"), L = (v) => c.getPoint(clamp(v)), top = Math.round(n * 0.7);
    return panel((u, v) => {
      const i = u * n, up = i <= top, x = up ? (2 * i) / top - 1 : 1 - (2 * (i - top)) / (n - top), p = L(v), p1 = L(v + 0.01), p0 = L(v - 0.01), k = Math.max(0.3, Math.cos(p.y / DEG)), da = (p1.x - p0.x) * k, db = p1.y - p0.y, d = Math.hypot(da, db) || 1, end = blunt(v, tip), w = x * wide * lerp(start, 1, smooth(0, 0.3, v)) * lerp(0.82, 1, end);
      const dome = Math.max(0, 1 - Math.abs(x) ** 3.4) ** 0.5, groove = 1 - 0.13 * (0.5 + 0.5 * Math.cos((x + 1) * Math.PI * (furrows + 1))) * smooth(1, 0.7, Math.abs(x)); return put(p.x + (-db / d) * (w / k), p.y + (da / d) * w, lift + rise(v) + (up ? thick * dome * groove : -0.25 * thick * dome) * lerp(0.12, 1, end));
    }, n, long, { middle: 0.35, facing });
  };
  // Over the crown: l degrees to the side, f from the nose (0) over the top (90) to the back (180).
  const over = (l, f) => { const a = l / DEG, b = f / DEG, d = V(Math.cos(a) * Math.cos(b), Math.cos(a) * Math.sin(b), Math.sin(a)); return [Math.atan2(d.z, d.x) * DEG, Math.asin(d.y) * DEG]; }, top_ = (f, l, off) => headAt(...over(l, f), off), front = (s, h, off) => headAt(s, h, off);
  const crown = [[-60, 0.02], [-46, 0.03], [-31, 0.024], [-16, 0.034], [0, 0.026], [15, 0.036], [30, 0.025], [45, 0.032], [59, 0.021]].map(([l, lift], i) => { const S = Math.sign(l) || 1, a = Math.abs(l), F0 = lerp(45, 52, a / 60), F1 = lerp(187, 166, a / 60); return coloured(sweep(top_, [[F0, l * 0.9 - 2], [lerp(F0, F1, 0.22), l * 1.02 + 3], [lerp(F0, F1, 0.5), l * 1.05 + 2], [lerp(F0, F1, 0.78), l * 1.02 - 3], [F1, l * 0.95]], 9.6 + (i % 3), { lift, thick: 0.036, furrows: 3, long: 44, start: 0.9, tip: 0.97, facing: () => mids }), H.lilac, 1.9, 1.2); });
  const under = panel((u, v) => { const t = u * TAU - Math.PI, s = t * DEG, h = lerp(89.5, BAND(s) - 3, v); return headAt(s, h, 0.024 + 0.004 * Math.cos(30 * t) * smooth(0, 0.4, v)); }, 120, 22, { facing: () => mids }); under.tint = () => mix(H.lilac, H.silver, 0.45);
  // The fringe: straight broad pieces with small gaps, cut level above the eyes.
  const fringe = [[-46, 6.6, 12.5, H.pink], [-33, 6, 16.2, H.sky], [-20.5, 6.6, 18.2, H.lilac], [-6.8, 7.2, 19.6, H.pink], [7.6, 6.9, 19.2, H.sky], [21, 6.4, 18, H.pink], [33.4, 6, 16, H.mint], [46, 6.6, 12.8, H.lilac]].map(([s, w, h, tip], i) => { const l = sweep(front, [[s * 0.95, BAND(s) + 1], [s * 0.985, lerp(BAND(s), h, 0.45)], [s, lerp(BAND(s), h, 0.8)], [s + (i % 2 ? 0.5 : -0.5), h]], w, { lift: 0.031 + 0.007 * (i % 2), thick: 0.034, rise: (v) => 0.012 * Math.sin(Math.PI * v), start: 0.94, long: 26, tip: 0.9 }); l.tint = (p, u, v) => mix(mix(H.lilac, H.pearl, smooth(0.15, 0.6, v)), tip, 0.55 * smooth(0.55, 1, v)).map((x) => x * [1, 0.95, 1.03][i % 3]); return l; });
  // What hangs below the band: broad straight locks behind that turn in at the end, long strands beside the face that swing forward.
  const strip = (d, wide, thick, end, { out = 0.045, close = 0.4, fwd = 0, lift = 0.03, tip = 0.955, point = 0 } = {}) => {
    const y0 = headAt(d, low(d) + 6, 0).y, n = 12, pts = Array.from({ length: n + 1 }, (_, i) => { const k = i / n, y = lerp(y0, end, k), q = clamp((y - HEAD.y) / HEAD.r[1], -0.9, 0.98), own = Math.sqrt(1 - q * q), r = y > HEAD.y ? own : lerp(1, own, close), a = deg(d - Math.sign(d) * fwd * smooth(0.3, 1, k) * DEG), o = lerp(lift, out, smooth(0, 0.4, k)); return V(HEAD.x + (HEAD.r[0] * r + o) * Math.cos(a), y, (HEAD.r[2] * r + o) * Math.sin(a)); }), form = (t) => lerp(0.8, 1, smooth(0, 0.12, t)) * lerp(1, 0.42, point * smooth(0.45, 1, t));
    return tube(even(pts, 2), { a: (t) => thick * form(t) * lerp(0.2, 1, blunt(t, tip)), b: (t) => wide * form(t) * lerp(0.86, 1, blunt(t, tip)), mid: [HEAD.x, 1.05, 0], seg: 40, round: 14, flat: 2.7, ridge: (t, w) => 0.05 * Math.cos(w * TAU * 4) });
  };
  const backs = [], sides = { L: [], R: [] };
  [[180, 0.93, 0], [163, 0.94, 0.014], [197, 0.935, 0.014], [146, 0.945, 0.002], [214, 0.94, 0.002], [129, 0.95, 0.014], [231, 0.945, 0.014], [113, 0.945, 0.002], [247, 0.94, 0.002]].forEach(([d, end, o], i) => backs.push(coloured(strip(d, 0.094, 0.034, end, { out: 0.042 + o, close: 0.62 }), [H.pink, H.lilac, H.sky, H.pink, H.mint][i % 5], 1.5, end)));
  // A plain layer below closes the gaps, from temple to temple.
  const curtain = coloured(panel((u, v) => { const d = lerp(57, 303, u), a = deg(d), y = lerp(headAt(d, low(d) + 5).y, lerp(1.0, 1.16, smooth(100, 60, side(a))), v), q = clamp((y - HEAD.y) / HEAD.r[1], -0.9, 0.98), own = Math.sqrt(1 - q * q), r = y > HEAD.y ? own : lerp(1, own, 0.62), o = 0.024; return V(HEAD.x + (HEAD.r[0] * r + o) * Math.cos(a), y, (HEAD.r[2] * r + o) * Math.sin(a)); }, 70, 12, { facing: () => mids }), H.lilac, 1.5, 0.95);
  // Beside the face the locks lie close together and get longer towards the ears; the longest swings forward to a point.
  for (const m of [1, -1]) sides[m > 0 ? "R" : "L"].push(...[[57, 0.05, 0.024, 1.06, { out: 0.036, fwd: 0.02, point: 0.3 }, H.mint], [68, 0.056, 0.026, 0.95, { out: 0.046, fwd: 0.05, point: 0.4 }, H.pink], [81, 0.064, 0.028, 0.885, { out: 0.054, close: 0.24, fwd: 0.27, point: 0.7, tip: 0.94 }, H.lilac], [97, 0.07, 0.03, 0.93, { out: 0.04, close: 0.5, point: 0.1 }, H.sky]].map(([d, w, t, end, o, tip]) => coloured(strip(m * d, w, t, end, o), tip, 1.45, end)));
  // The headband of mint foil: rounded edges with a rim, white lines of light, slanted pink bars at the sides.
  const PROFILE = [[-1, 0.026], [-1.02, 0.062], [-0.99, 0.079], [-0.9, 0.0865], [-0.6, 0.0885], [-0.3, 0.0895], [0, 0.09], [0.3, 0.0895], [0.6, 0.0885], [0.9, 0.0865], [0.99, 0.079], [1.02, 0.062], [1, 0.026]], prof = (x) => { let i = 1; while (i < PROFILE.length - 1 && PROFILE[i][0] < x) i++; const [a, b] = [PROFILE[i - 1], PROFILE[i]]; return lerp(a[1], b[1], clamp((x - a[0]) / (b[0] - a[0] || 1))); };
  const foils = [evenly(panel((u, v) => { const s = u * 360 - 180, x = v * (PROFILE.length - 1), i = Math.min(PROFILE.length - 2, Math.floor(x)), k = x - i; return headAt(s, BAND(s) + HALF * lerp(PROFILE[i][0], PROFILE[i + 1][0], k), lerp(PROFILE[i][1], PROFILE[i + 1][1], k)); }, 150, PROFILE.length - 1, { facing: () => mids }), (u, v) => [u * 3.4, v * 0.3])], white = [], pink = [];
  const S = surf((a, b) => headAt(a * DEG, BAND(a * DEG) + HALF * b, prof(b)), () => mids, 0.01), run = (x0, x1, y0, y1 = y0, n = 30) => Array.from({ length: n }, (_, i) => S(deg(lerp(x0, x1, i / (n - 1))), lerp(y0, y1, i / (n - 1)), 0.0012).p), wire = (pts, a, more = {}) => tube(pts, { a: a * 0.7, b: a, mid: mids.toArray(), seg: Math.max(12, pts.length), round: 7, ...more });
  for (const y of [-0.8, 0.8]) white.push(wire(Array.from({ length: 90 }, (_, i) => S((i / 90) * TAU, y, 0.0008).p), 0.0046, { closed: true, seg: 140 }));
  for (const m of [1, -1]) { for (const [x0, x1, y0, y1] of [[43, 61, 0.36, 0.22], [52, 72, -0.1, -0.3]]) pink.push(tube(run(m * x0, m * x1, y0, y1, 12), { a: 0.0062, b: 0.0135, mid: mids.toArray(), seg: 24, round: 10, flat: 2.6 })); pink.push(wire(run(m * 9, m * 34, -0.62), 0.0042), wire(run(m * 84, m * 128, 0.5), 0.0042), wire(run(m * 100, m * 150, -0.45), 0.0042)); white.push(wire(run(m * 88, m * 118, 0.02), 0.0042), wire(run(m * 136, m * 172, 0.12), 0.0042)); }
  // A little screen face: heart eyes, a smile, rosy cheeks.
  const at = onCloth((a, b, o = 0) => S(a, b, o), 0, 0, { reach: 0.34 }), charms = [...[1, -1].flatMap((m) => [...pixels(EYE, { h: HOT, w: WHITE }, at, 0.0188, { at: [m * 0.132, 0.008], off: 0.0008 }), ...pixels(["cc"], { c: ink("#ff9fd2") }, at, 0.0165, { at: [m * 0.232, -0.026], off: 0.0008 })]), ...pixels(MOUTH, { m: HOT }, at, 0.0142, { at: [0, -0.022], off: 0.0008 })];
  // What swings (snow360HairSway.js): the strands beside the face and the ends of the bob.
  const SOFT = { inward: 0, damping: 5, boost: 0.8, gravity: 4, maxAngle: 0.24, stiffness: 46, breeze: 1 }, chains = [], chain = (name, line) => chains.push({ name, line, settings: SOFT }) - 1, marks = [], mark = (list, hold) => { for (const x of list) marks.push([x, hold]); }, FREE = (y) => smooth(1.2, 0.98, y);
  for (const m of [1, -1]) { const N = m > 0 ? "R" : "L", i = chain(`Front${N}`, [[0.36, 1.2, 0.64], [0.38, 1.08, 0.64], [0.42, 0.96, 0.63], [0.46, 0.87, 0.61]].map(([x, y, z]) => V(x, y, m * z))); mark(sides[N], (p) => [[i, FREE(p.y)]]); }
  const BACK = [-0.42, 0, 0.42].map((z, i) => chain(`Back${i}`, [1.2, 1.1, 1.0, 0.91].map((y) => V(-0.31 + Math.abs(z) * 0.5, y, z * 1.1)))); mark([...backs, curtain], (p) => { const k = FREE(p.y), x = clamp((p.z + 0.46) / 0.46, 0, 2), i = Math.min(1, Math.floor(x)), f = x - i; return [[BACK[i], k * (1 - f)], [BACK[i + 1], k * f]]; });
  this.swing = { name: "Swing", parts: /_Swing/, chains, hold: swinging(marks) };
  const hair = await fabric("crimson-ribbon/hair.webp", { wide: 0.2, size: 512, colour: [0.97, 0.97, 0.97], own: 0, deep: 0.9, high: 0.003, full: { high: 0.3, size: 448, gloss: 1, dark: 0.25 } }), SHINE = { rough: 0.38, sheen: 0.4, sheenColor: "#f0dcff", coat: 0.2, shine: 1.5, foil: { shift: 0.3, shine: 0.3 } }, film = await foil("mint", { wide: 0.6, size: 640, bumpy: 512 });
  return {
    CyberdreamHair_Hair: { ...SHINE, art: hair, shapes: [...light(clad(hair, [under]), 0.4), ...light(clad(hair, [...fringe, ...crown]), 0.7, 0.003)] }, CyberdreamHair_SwingHair: { ...SHINE, art: hair, shapes: [...light(clad(hair, [curtain]), 0.7, 0.003), ...light(clad(hair, [...backs, ...sides.L, ...sides.R], { turn: true }), 0.6, 0.004)] },
    CyberdreamHair_Band: { ...FOIL, art: film, shapes: light(foils, 0.8, 0.003) }, CyberdreamHair_Light: { ...LIGHT, shapes: light([...tinted(white, PEARL), ...tinted(pink, PINK)], 0.7, 0.004) }, CyberdreamHair_Pixels: { ...GEL, shapes: charms },
  };
} };

// ================================================================ chunky runners
ITEMS["cyberdream-sneakers"] = { slot: "shoes", node: "CyberdreamSneakers", async make() {
  const GROUND = -0.085, HIGH = 0.118, mesh = [], leather = [], sky = [], cream = [], lining = [], tabs = [], lace = [], mid_ = [], sole = [], plates = [], tread = [], ribs = [], mint = [], charms = []; this.still = [];
  for (const s of [1, -1]) {
    const place = new THREE.Matrix4().makeTranslation(0.265, 0, s * 0.272).multiply(new THREE.Matrix4().makeRotationY(s * -0.07)), put = (to, ...q) => { for (const x of q.flat()) to.push(moved(x, place)); }, mid = (p) => V(0.03, p.y, 0), MID = [0.03, 0.1, 0];
    const out = (t) => { const c = Math.cos(t), n = Math.sin(t); return [0.078 + Math.sign(c) * Math.abs(c) ** 0.8 * 0.328, Math.sign(n) * Math.abs(n) ** 0.88 * 0.22 * (1 + 0.05 * c)]; }, ankle = (t) => [0.012 + Math.cos(t) * 0.268, Math.sin(t) * 0.226], back = (t) => smooth(80, 160, side(t));
    const at = (t, v, off = 0) => { const a = out(t), b = ankle(t), w = clamp(v) ** 2, more = Math.sin(Math.PI * clamp(v * 1.12)) * 0.024 + off, x = a[0] + (b[0] - a[0]) * w, z = a[1] + (b[1] - a[1]) * w, d = Math.hypot(x - 0.03, z), rise = 1 + 0.2 * smooth(110, 165, side(t)) + 0.1 * smooth(60, 20, side(t)); return V(x + ((x - 0.03) / d) * more, 0.032 + HIGH * rise * Math.sign(v) * Math.abs(v) ** 0.86, z + (z / d) * more); }, n_ = looks((t, v) => at(t, v), mid, 0.02), on = (t, v, o = 0) => ({ p: at(t, v, o), n: n_(t, clamp(v, 0.04, 0.96)) });
    { const inv = place.clone().invert(); this.still.push({ name: s > 0 ? "ToeR" : "ToeL", bone: s > 0 ? "Bone_002" : "Bone_005", at: V(0.3, 0.05, 0).applyMatrix4(place), share: (p) => { if (p.z * s < 0) return 0; const q = p.clone().applyMatrix4(inv); return smooth(0.12, 0.4, q.x) * smooth(0.17, 0.15, q.y); } }); } // the toe keeps its shape when the shin leans over it
    put(mesh, panel((u, v) => at(u * TAU + Math.PI, lerp(0.99, 0, v)), 88, 15, { facing: mid }));
    // Panels laid on top, each a little padded with a soft edge: f(u, v) -> [t, height].
    const lens = (e) => Math.sqrt(clamp(e)), patch = (to, f, nu, nv, off, thick) => put(to, panel((u, v) => { const [t, h] = f(u, 1 - v), e = lens(8 * Math.min(u, 1 - u, v * 0.9 + 0.02, 1 - v)); return at(t, h, off + thick * e); }, nu, nv, { facing: mid })), edge = (to, f, off, r = 0.0032, n = 40) => put(to, tube(Array.from({ length: n }, (_, i) => { const [t, h] = f(i / (n - 1)); return at(t, h, off); }), { a: r * 0.8, b: r, mid: MID, seg: Math.round(n * 1.4), round: 7 }));
    const cap = (t) => 0.05 + 0.33 * Math.max(0, Math.cos(Math.min(1.5, side(t) / DEG * 1.04))) ** 0.55;
    patch(cream, (u, v) => { const t = lerp(-0.72, 0.72, u); return [t, lerp(cap(t) - 0.03, 0.57 - 0.12 * (t / 0.72) ** 2, v)]; }, 30, 8, 0.0025, 0.006); // the cream panel over the toes
    patch(leather, (u, v) => { const t = lerp(-1.5, 1.5, u); return [t, lerp(-0.03, cap(t), v)]; }, 50, 10, 0.004, 0.0095);
    for (const m of [1, -1]) {
      patch(leather, (u, v) => [m * lerp(lerp(0.3, 0.36, v), lerp(0.98, 0.72, v), u), lerp(0.5 - 0.1 * u, 0.985, v)], 12, 18, 0.0055, 0.0095); // where the laces go through
      const line = (u) => 0.6 + 0.13 * Math.sin(u * 5.1 + 0.6) - 0.16 * u, half = (u) => 0.27 * Math.sin(Math.PI * clamp(0.14 + 0.86 * u)) ** 0.6 * (1 - 0.35 * u); patch(sky, (u, v) => [m * lerp(2.42, 1.02, u), Math.max(-0.02, line(u) + (2 * v - 1) * half(u))], 40, 8, 0.004, 0.0125); // the pearly wave along the side
      edge(mint, (k) => { const u = lerp(0.03, 0.97, k); return [m * lerp(2.42, 1.02, u), Math.max(0.02, line(u) + half(u) + 0.045)]; }, 0.0055, 0.0045);
    }
    patch(leather, (u, v) => { const t = Math.PI + lerp(-0.82, 0.82, u); return [t, lerp(-0.03, 0.34 + 0.4 * Math.sin(Math.PI * u) ** 0.7, v)]; }, 34, 10, 0.0075, 0.0115);
    // A padded collar and tongue; mint webbing loops in front and behind to pull the shoe on.
    put(lining, tube(Array.from({ length: 48 }, (_, i) => at((i / 48) * TAU, 1, -0.005)), { closed: true, a: 0.0175, b: 0.0205, mid: [0.03, 0.17, 0], seg: 84, round: 12 }));
    const flap = (u, v) => { const x = (2 * u - 1) * lerp(0.42, 0.36, v), e = lens(7 * Math.min(u, 1 - u, 1 - v + 0.02)), k = lerp(0.42, 1.08, v); return at(x, Math.min(k, 1), 0.006 + 0.017 * e).add(V(0.02 * Math.max(0, k - 1), Math.max(0, k - 1) * 0.2, 0)); }; put(lining, panel((u, v) => flap(u, 1 - v), 24, 14, { facing: mid }));
    const loop = (pts, w) => tube(pts, { a: 0.0034, b: w, mid: [0.03, 0.1, 0], seg: 34, round: 10, flat: 3 }), T1 = at(0, 1, 0.024), B1 = at(Math.PI, 1, 0.006);
    put(tabs, loop([at(0, 0.88, 0.026), T1.clone().add(V(0.004, 0.004, 0)), T1.clone().add(V(0.012, 0.03, 0)), T1.clone().add(V(0.004, 0.042, 0)), T1.clone().add(V(-0.01, 0.032, 0)), T1.clone().add(V(-0.016, 0.004, 0))], 0.021), loop([at(Math.PI, 0.42, 0.016), at(Math.PI, 0.7, 0.013), B1.clone().add(V(-0.016, 0.012, 0)), B1.clone().add(V(-0.026, 0.038, 0)), B1.clone().add(V(-0.014, 0.05, 0)), B1.clone().add(V(0.0, 0.034, 0)), B1.clone().add(V(0.008, 0.01, 0))], 0.02));
    // Laces: thin, crossed over the tongue, and a real bow with long loops and ends.
    const rows = [0.5, 0.63, 0.76, 0.89], wide = (v) => 0.33 + 0.06 * v; for (let k = 0; k < rows.length; k++) for (const m of k ? [1, -1] : [1]) { const v0 = rows[Math.max(0, k - 1)], v1 = rows[k]; put(lace, tube(Array.from({ length: 13 }, (_, j) => { const q = (j - 6) / 6, v = lerp(v0, v1, j / 12); return at(m * q * wide(v), v, 0.01 + (0.02 + 0.004 * m) * (1 - q ** 4)); }), { a: 0.0046, b: 0.0078, seg: 24, round: 8, flat: 2.6, mid: [-0.2, -0.2, 0] })); }
    { const knot = standing(at(0, 0.9, 0.042), [0.78, 0.62, 0]); for (const m of [1, -1]) put(lace, moved(tube(Array.from({ length: 16 }, (_, i) => { const t = (i / 16) * TAU, x = 0.066 * (1 - Math.cos(t)); return [m * x, 0.03 * Math.sin(t) * (1.25 - Math.cos(t)) * 0.75 - 0.22 * x, 0.013 + 0.015 * Math.sin(t / 2)]; }), { closed: true, a: 0.0046, b: 0.0072, seg: 40, round: 8 }), knot), moved(tube([[0, 0, 0.012], [m * 0.026, -0.03, 0.02], [m * 0.05, -0.07, 0.012], [m * 0.064, -0.104, 0.0]], { a: 0.0044, b: 0.0066, seg: 18, round: 8 }), knot)); put(lace, moved(cushion(rounded([[-0.013, -0.015], [0.013, -0.015], [0.013, 0.015], [-0.013, 0.015]], 0.3), 0.02, { around: 20, rings: 4 }), knot)); }
    // The sole: a cream wave that climbs at the heel, below it pearly foil in big lobes, a ribbed lilac bumper at the toe.
    const heel = (t) => 0.062 * back(t), ground = (t, k, y, grow = 1) => { const q = out(t), w = k * grow + heel(t) * smooth(0.6, 0.95, k); return V(0.078 + (q[0] - 0.078) * w, y, q[1] * w); }, wave = (t) => 0.5 + 0.5 * Math.cos(2 * side(t) / DEG + 0.5), top = (t) => 0.044 + 0.028 * back(t) + 0.012 * wave(t) * (1 - back(t)), seam = (t) => -0.024 + 0.026 * smooth(70, 125, side(t)) - 0.03 * smooth(145, 178, side(t));
    const block = (lo, hi, r, grow, more) => panel((u, v) => { const t = u * TAU, a = lo(t), b = hi(t), form = [[0, a], [0.7, a], [0.95, a + r * 0.1], [0.99, a + r * 0.45], [1, a + r], [1.018, (a + b) / 2], [1, b - r], [0.985, b - r * 0.4], [0.94, b - r * 0.06], [0.7, b], [0, b]], x = v * (form.length - 1), i = Math.min(form.length - 2, Math.floor(x)), f = x - i, k = lerp(form[i][0], form[i + 1][0], f), y = lerp(form[i][1], form[i + 1][1], f); return ground(t, k + (more ? more(t, y) * smooth(0.6, 0.95, k) : 0), y, grow); }, 150, 10, { facing: () => V(0.078, 0, 0) });
    put(mid_, block(seam, top, 0.014, 1.075)); put(sole, block(() => GROUND + 0.007, (t) => seam(t) + 0.006, 0.014, 1.085, (t, y) => 0.045 * (Math.abs(Math.sin(t * 4.5)) ** 0.5 - 0.7) * smooth(GROUND, GROUND + 0.02, y) - 0.03 * smooth(0.5, 0.85, Math.cos(t * 26)) * smooth(GROUND + 0.02, GROUND + 0.006, y)));
    // Underneath: a flat plate with raised bars, a big heart at the heel and a small one at the toes.
    { const G = GROUND + 0.0068, where = (u, v) => ground(u * TAU, lerp(0.02, 0.985, v), G, 1.085), down = (x, z, turn = 0) => standing(V(x, G + 0.001, z), [0, -1, 0], { up: [1, 0, 0], turn }); put(plates, evenly(panel(where, 60, 8, { facing: () => V(0.078, 1, 0) }), (u, v) => { const p = where(u, v); return [p.x / 0.6, p.z / 0.6]; }));
      put(charms, moved(tinted([cushion(heartOutline(0.088), 0.0062, { around: 44, rings: 4, back: 0.1 })], () => HOT)[0], down(-0.115, 0)), moved(tinted([cushion(heartOutline(0.05), 0.0062, { around: 36, rings: 4, back: 0.1 })], () => HOT)[0], down(0.29, 0)));
      const bar = (x, z, l, w, turn) => put(tread, moved(cushion(rounded([[-l, -w], [l, -w], [l, w], [-l, w]], 0.35), 0.0068, { around: 22, rings: 3, back: 0.1, p: 5 }), down(x, z, turn))); for (const x of [0.03, 0.085, 0.14, 0.195]) for (const m of [1, -1]) bar(x, m * 0.085, 0.066, 0.0145, m * 0.35); for (const m of [1, -1]) { bar(0.265, m * 0.13, 0.036, 0.0145, m * 0.8); bar(0.35, m * 0.07, 0.034, 0.0145, m * 0.45); bar(-0.1, m * 0.155, 0.045, 0.0145, m * 1.2); } }
    put(ribs, panel((u, v) => { const w = lerp(0.36, 0.55, smooth(0, 0.75, v)), t = lerp(-w, w, u), y = lerp(0.062, -0.056, v), e = lens(9 * Math.min(u, 1 - u, v, 1 - v)), lean = smooth(0.03, 0.065, y); return ground(t, 1 - 0.05 * lean, y, 1.085).add(V((0.004 + 0.011 * e + 0.0032 * Math.sin(v * TAU * 5.5) * e) * Math.cos(t), 0, (0.004 + 0.011 * e) * Math.sin(t))); }, 28, 34, { facing: () => V(0.078, 0, 0) }));
    { const f = surf((t, y) => ground(t, 1.01, y, 1.075), () => V(0.078, 0, 0), 0.01), spot = onCloth((t, y, o = 0) => f(t, y, o), s * 2.02, 0.036, { reach: 0.06 }); put(charms, pixels(HEART, { h: HOT, w: WHITE }, spot, 0.0092, { off: 0.0002 })); } // a pixel heart on the cream wave, on the outer side
    { const line = Array.from({ length: 90 }, (_, i) => { const t = (i / 90) * TAU; return ground(t, 1.012, seam(t) + 0.003, 1.082); }); put(mint, tube(line, { closed: true, a: 0.0052, b: 0.0046, mid: [0.078, 0, 0], seg: 150, round: 7 })); }
  }
  const net = await fabric(`${OUT}knit-pearl.webp`, { wide: 0.2, size: 512, own: 1, deep: 0.9, high: 0.005, quality: 76, bumpy: 448, full: { high: 0.8, size: 384, dark: 0.7 } }), netCream = await fabric(`${OUT}knit-pearl.webp`, { wide: 0.16, size: 384, colour: CREAM, own: 0, deep: 0.8, high: 0.004, quality: 74, bumpy: 320, full: { high: 0.7, size: 320, dark: 0.6 } }), pink = await foil("pink", { size: 512, bumpy: 384, wide: 0.6 }), lilac = await foil("lilac", { size: 512, bumpy: 384, wide: 0.4 }), silk = await knit(LILAC, { wide: 0.1, size: 256, bumpy: 256 }), web = await fabric(`${PUNK}webbing.webp`, { wide: 0.06, size: 256, colour: MINT, own: 0, deep: 1.1, high: 0.003, quality: 78, bumpy: 256, full: { high: 0.7, size: 256, dark: 0.7 } }), foam = await fabric("floating-bubblegum/nubuck.webp", { wide: 0.2, size: 256, colour: CREAM, own: 0, deep: 0.45, high: 0.001 }), rubber = await fabric("floating-bubblegum/nubuck.webp", { wide: 0.2, size: 256, colour: LILAC, own: 0, deep: 0.45, high: 0.001 }), cotton = await fabric("floating-bubblegum/rib.webp", { wide: 0.05, size: 192, colour: ink("#ff9fd4"), own: 0, deep: 0.7, high: 0.003, bumpy: 192 });
  return {
    CyberdreamSneakers_Mesh: { rough: 0.8, sheen: 0.3, sheenColor: "#ffe6f4", art: net, shapes: light(clad(net, mesh, { even: true }), 0.7, 0.004) }, CyberdreamSneakers_Pink: { ...FOIL, rough: 0.4, art: pink, shapes: light(clad(pink, leather), 0.7, 0.003) }, CyberdreamSneakers_Pearl: { ...FOIL, art: lilac, shapes: [...light(clad(lilac, [...sky, ...sole]), 0.6, 0.003), ...plates] }, CyberdreamSneakers_Cream: { rough: 0.8, sheen: 0.3, sheenColor: "#fff6e0", art: netCream, shapes: light(clad(netCream, cream), 0.7) },
    CyberdreamSneakers_Collar: { ...KNIT, art: silk, shapes: light(clad(silk, lining), 0.7, 0.004) }, CyberdreamSneakers_Tabs: { rough: 0.7, sheen: 0.3, sheenColor: "#e8fff8", art: web, shapes: clad(web, tabs, { turn: true }) }, CyberdreamSneakers_Laces: { ...KNIT, sheenColor: "#ffe6f4", art: cotton, shapes: light(clad(cotton, lace, { turn: true }), 0.6) }, CyberdreamSneakers_Midsole: { rough: 0.5, coat: 0.15, art: foam, shapes: light(clad(foam, mid_), 0.5, 0.004) },
    CyberdreamSneakers_Bumper: { rough: 0.4, coat: 0.2, art: rubber, shapes: light(clad(rubber, ribs), 0.8, 0.002).concat(clad(rubber, tread)) }, CyberdreamSneakers_Light: { ...LIGHT, shapes: light(tinted(mint, MINT), 0.7, 0.004) }, CyberdreamSneakers_Pixels: { ...GEL, shapes: charms },
  };
} };

await makeItems(ITEMS);
