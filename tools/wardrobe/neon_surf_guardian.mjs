// The Neon Surf Guardian armour as loose items, after the user's own model (Neon_Surf_Guardian.blend), in three looks. Run in the repo root:
//
//   node tools/wardrobe/neon_surf_guardian.mjs [surf-wave-suit surf-jelly-helmet ...] [--out <folder>]
//
//   surf-wave-...    Neon Wave: pearly surfboard resin with one huge wave and lines of light
//   surf-jelly-...   Jelly Aquarium: clear jelly plates with little sea friends inside
//   surf-sunset-...  Sunset Surf: sunset lacquer with a huge sun and hibiscus flowers
//
// The ribbed fabric between the plates is see-through in all three (RIBS). Each look has a suit, boots, hand pads (gloves), leg pads, shoulder pads, neck ring and helmet. The shapes are the same in all three (plate_shapes.mjs), the
// materials and the small things on them differ. The pictures were drawn for this outfit (art/wardrobe_prints/neon-surf-guardian).
// Afterwards: measure_room.mjs, fit.mjs and publish.mjs.
import "../character/control_rig/quiet.mjs";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import sharp from "sharp"; // comes with Next.js
import { ARMS, C, DEG, HEAD, TAU, band, body, clad, clamp, cord, embroidered, even, fabric, lerp, light, makeItems, neckline, outside, panel, stays, torso } from "./outfit_kit.mjs";
import { snugShorts } from "./draped_shapes.mjs";
import { SLEEVE, bump, deg, evenly, grey, landscape, lathe, onCloth, side, surf, tankTop } from "./foil_shapes.mjs";
import { closedUp, crownWay, headWay, knob, onBall, onHeadAt, outline, plate, rim, traced, wall } from "./plate_shapes.mjs";
import { smoothArt, tinted } from "./sewn_shapes.mjs";
import { REPO, THREE, V, around, cushion, heartOutline, ink, mix, moved, sheet, smooth, standing, tube } from "./soft_shapes.mjs";

const OUT = "neon-surf-guardian/";
const WHITE = [1, 1, 1], PEARL = ink("#fbf6ff"), AQUA = ink("#35f2ee"), HOT = ink("#ff3f9f"), PINK = ink("#ff7fc4"), LILAC = ink("#b79bff"), MINT = ink("#46f0b4"), CREAM = [1.2, 0.98, 0.72], PEACH = ink("#ffb184"), SUN = ink("#ffc928"), LEAF = ink("#4fc46a");

// ---- looks
/** One plain colour as a picture, so that lines of light glow in their own colour. */
const solid = async (c) => ({ map: await sharp({ create: { width: 8, height: 8, channels: 3, background: `#${new THREE.Color(...c.map((x) => clamp(x))).getHexString()}` } }).webp({ lossless: true }).toBuffer(), unit: 1, size: 8 });
const FULL = { high: 0.5, size: 384, dark: 0.35, gloss: 1, quality: 55 };
const pearl = (colour, more = {}) => fabric(`${OUT}pearl.webp`, { wide: 0.24, size: 384, colour, own: 0.35, deep: 0.8, high: 0.0006, quality: 74, bumpy: 256, ...more });
const ribs = ({ file, ...more }) => fabric(`${OUT}${file}.webp`, { wide: 0.3, size: 640, own: 0, deep: 1, high: 0.004, quality: 76, bumpy: 512, full: { high: 0.8, size: 384, dark: 0.8 }, ...more });
const LACQUER = { rough: 0.2, coat: 0.6, relief: 0.8, shine: 2, foil: { shift: 0.22, shine: 0.55 } }, GLASS = { rough: 0.1, coat: 0.7, shine: 2.4 };
const CLEAR = { rough: 0.1, coat: 0.7, relief: 0.7, shine: 2.6, foil: { shift: 0.4, shine: 1.1, clear: [0.16, 0.7] }, glitter: { across: 26, down: 26, share: 0.5, bright: 0.95, round: 1 } };
/** Sunset from the top of a plate (1) to its lower edge (0). */
const DUSK = [[0, ink("#ffa287")], [0.25, ink("#ff8a86")], [0.5, ink("#ff70a4")], [0.78, ink("#f57ad0")], [1, ink("#c993f7")]], dusk = (k) => { let i = 1; while (i < DUSK.length - 1 && DUSK[i][0] < k) i++; const [a, b] = [DUSK[i - 1], DUSK[i]]; return mix(a[1], b[1], clamp((k - a[0]) / (b[0] - a[0]))); };
/** The ribbed fabric is clear like the jelly helmet, in the colours of each print, and the ribs stay as soft raised lines: sea water, the swirls of the marble, or the sunset. */
const ribbed = (from, to) => ({ ...CLEAR, relief: 1.5, foil: { shift: 0.3, shine: 0.9, clear: [from, to] }, glitter: { across: 30, down: 30, share: 0.35, bright: 0.9, round: 1 } });
const steps = (list) => (k) => { const x = clamp(k) * (list.length - 1), i = Math.min(list.length - 2, Math.floor(x)); return mix(list[i], list[i + 1], smooth(0, 1, x - i)); };
/** The sunset from above (0) to the edge of the water (1), and the sea from there down to the feet. */
const SKY = steps(["#c04fe0", "#ff3f98", "#ff6a4a", "#ffb52e"].map(ink)), SEA = steps(["#22d6c6", "#08b4c0", "#0a86b8"].map(ink));
const RIBS = {
  wave: { art: { file: "ribs-wave", own: 1 }, more: ribbed(0.46, 0.88) },
  jelly: { art: { file: "ribs-clear", colour: ink("#7cc6ee") }, more: ribbed(0.24, 0.8) },
  sunset: { art: { file: "ribs-clear", colour: [0.86, 0.86, 0.86] }, more: ribbed(0.43, 0.9) },
};
const LOOKS = {
  wave: { plain: PEARL, prints: ["wave-front", "wave-back"], free: { front: [120, 120], back: [150, 150] }, fill: { file: "marble", wide: 0.62 } },
  jelly: { plain: ink("#ecd8ff"), prints: ["jelly-front", "jelly-back"], free: { front: [200, 200], back: [200, 200] }, fill: { file: "gel", wide: 0.42 } },
  sunset: { plain: ink("#ff9d8c"), prints: ["sunset-front", "sunset-back"], free: { front: [170, 110], back: [180, 180] } },
};

// ---- little pictures that lie on the plates or swim in the jelly
const SHEETS = { jelly: ["clownfish", "bluefish", "starfish", "shell", "seahorse", "pearls"], sunset: ["pink", "yellow", "coral", "round", "white", "pair"] };
/** Only the pictures an item needs, on one sheet with bumps, shadow and shine. px: how many pixels each is wide. */
async function charmsOf(look, names, px = 320) {
  const cols = Math.min(3, names.length), rows = Math.ceil(names.length / cols), at = path.join(REPO, "art/wardrobe_prints", OUT), dir = fs.mkdtempSync(path.join(os.tmpdir(), "snow360-charms-")), small = path.join(dir, "small.png"), list = SHEETS[look];
  const tiles = await Promise.all(names.map(async (name, i) => { const k = list.indexOf(name); return { input: await sharp(path.join(at, `${look}-charms.webp`)).extract({ left: (k % 3) * 512, top: Math.floor(k / 3) * 512, width: 512, height: 512 }).resize(px, px, { kernel: "lanczos3" }).png().toBuffer(), left: (i % cols) * px, top: Math.floor(i / cols) * px }; }));
  await sharp({ create: { width: cols * px, height: rows * px, channels: 4, background: { r: 240, g: 220, b: 240, alpha: 0 } } }).composite(tiles).png().toFile(small);
  const art = await embroidered([path.relative(path.join(REPO, "art/wardrobe_prints"), small)], { wide: cols * px, bright: 0.98, rich: 1.2, high: 0.35, puffy: 0.8, quality: 82, bumpQuality: 66, dark: 0.35, cut: 0.5 }); fs.rmSync(dir, { recursive: true, force: true });
  const [r] = art.rows, h = (r.to - r.from) / rows; art.place = Object.fromEntries(names.map((name, i) => [name, [(i % cols) / cols, r.from + Math.floor(i / cols) * h, 1 / cols, h]])); return art;
}
/** A picture on a surface on(x, y, off), `size` units wide, in the middle a little higher; turn: radians, flip: mirrored. */
function charm(name, on, size, { at = [0, 0], off = 0.002, turn = 0, flip = false, dome = 0.12, n = 12 } = {}) {
  const c = Math.cos(turn), s = Math.sin(turn), q = sheet((u, v) => { const x = (u - 0.5) * size, y = (0.5 - v) * size, r = Math.min(1, Math.hypot(u - 0.5, v - 0.5) * 2); return on(at[0] + c * x - s * y, at[1] + s * x + c * y, off + dome * size * (1 - r * r)).p; }, n, n), mid = on(at[0], at[1], -0.2).p;
  return Object.assign(outside(q, () => mid), { charm: name, flip });
}

/** Collects the shapes of one item by what they are made of; the look decides which edges and little things they get. */
function pieces(look) {
  const K = { shell: [], under: [], plain: [], line: [], lens: [], ring: [], cloth: [], print: [], printUnder: [], charms: [], pearls: [], stripes: { cream: [], pink: [], aqua: [] }, hearts: [], frame: null, count: 3 };
  const put = (to, ...s) => { for (const x of s.flat(9)) K[to].push(K.frame ? moved(x, K.frame) : x); return s; };
  /** The edge of a plate: a line of light, a rope of pearl, or a raised lip. */
  const edgeOf = (on, loop, { thick = 0.014, edge = 0.014, base = 0, centre, n = 72 } = {}) => {
    if (look === "wave") put("line", rim(on, loop, { centre, n, far: edge * 1.15, off: base + thick + 0.0006, a: 0.0026, b: 0.0042 }));
    if (look === "jelly") put("plain", rim(on, loop, { centre, n, far: 0.003, off: base + thick * 0.42, a: Math.max(0.0085, thick * 0.55), b: 0.0088, round: 10 }));
    if (look === "sunset") put("plain", rim(on, loop, { centre, n, far: edge * 0.55, off: base + thick * 0.9, a: 0.0042, b: 0.0078, round: 9 }));
  };
  const add = (on, loop, { role = "shell", line = true, place, ...o } = {}) => {
    const s = plate(on, loop, o), k = K.count++, shift = [(k * 0.377) % 1, (k * 0.619) % 1]; s.shift = shift;
    if (place) byPlace(s, place); if (role === "shell" && !place && look === "sunset") s.tint = (p, a, b) => dusk(b);
    put(place ? "print" : role, s);
    if (look === "jelly" && role === "shell") { const { thick = 0.014, base = 0 } = o, i = plate(on, loop, { ...o, thick: thick * 0.22, base }); i.shift = shift; if (place) byPlace(i, place); put(place ? "printUnder" : "under", i); }
    if (line) edgeOf(on, loop, o); return (x, y, off = 0) => on(x, y, (o.base || 0) + (o.thick ?? 0.014) + off);
  };
  const button = (q, r, h, { up } = {}) => { const { foot, dome, at } = knob(q, r, h, { up }); put("ring", foot); dome.tint = look === "wave" ? (p) => { const d = p.distanceTo(q.p.clone().addScaledVector(q.n, h)) / r; return mix(ink("#d8fffb"), ink("#19d3e0"), smooth(0.05, 0.6, d)); } : look === "jelly" ? () => PEARL : () => SUN; if (K.frame) { const t = dome.tint, back = K.frame.clone().invert(); dome.tint = (p, a, b) => t(p.clone().applyMatrix4(back), a, b); } put("lens", dome); if (look === "sunset") { const b = at.clone(); put("charms", charm("round", (x, y, o) => ({ p: V(x, y, h * 1.05 - 0.35 * h * (Math.hypot(x, y) / (0.6 * r)) ** 2 + o).applyMatrix4(b) }), r * 1.05, { off: 0.0015, dome: 0.02, n: 8 })); } };
  const friend = (name, on, size, o = {}) => { if (look === "jelly" && SHEETS.jelly.includes(name)) put("charms", charm(name, on, size, { off: -0.005, dome: 0.05, ...o })); if (look === "sunset" && SHEETS.sunset.includes(name)) put("charms", charm(name, on, size, { off: 0.0015, dome: 0.045, ...o })); };
  return Object.assign(K, { put, add, edgeOf, button, friend });
}
/** The pattern of a shape from where its points are. */
function byPlace(s, place) { const P = s.g.attributes.position; for (let i = 0; i < P.count; i++) s.uv.set(place(V(P.getX(i), P.getY(i), P.getZ(i))), 2 * i); return s; }

/** The materials of an item. name: how its materials begin; print: the big picture of the suit. */
async function dress(look, name, K, { print, jelly = {}, marble = 0.62, soft = {} } = {}) {
  const L = LOOKS[look], M = {}, set = (part, shapes, art, more) => { if (shapes.length) M[`${name}_${part}`] = { art, shapes, ...more }; }, laid = (art, list, o) => { for (const s of clad(art, list, o)) if (s.shift) for (let i = 0; i < s.uv.length; i += 2) { s.uv[i] += s.shift[0]; s.uv[i + 1] += s.shift[1]; } return list; };
  if (K.cloth.length) { const R = RIBS[look], art = await ribs({ ...soft, ...R.art }); if (look === "sunset") for (const q of K.cloth) q.tint ||= K.cuff || ((p) => (p.y > 0.72 ? SKY(1 - (p.y - 0.72) / 0.21) : SEA(1 - clamp((p.y - 0.1) / 0.6)))); set("Neoprene", light(laid(art, K.cloth, { turn: true }), 0.6, 0.004), art, R.more); }
  if (K.print.length) set("Print", light(K.print, 0.75, 0.003, true), print, look === "jelly" ? { ...CLEAR, foil: { ...CLEAR.foil, clear: [0.12, 0.6] } } : { ...LACQUER, relief: 1, foil: { shift: 0.12, shine: 0.55 } });
  if (K.printUnder.length) set("Aquarium", light(K.printUnder, 0.75, 0.003, true), print, { rough: 0.3, coat: 0.4, shine: 1.5 });
  if (look === "wave" && K.shell.length) { const art = await fabric(`${OUT}marble.webp`, { wide: marble, size: 768, own: 1, deep: 1, high: 0.0012, quality: 78, bumpy: 384, bumpQuality: 60 }); set("Resin", light(laid(art, K.shell), 0.75, 0.003), art, LACQUER); }
  if (look === "jelly" && K.shell.length) { const gel = await fabric(`${OUT}gel.webp`, { wide: 0.42, size: 640, own: 1, deep: 1, high: 0.002, quality: 76, bumpy: 384, bumpQuality: 60 }); set("Jelly", light(laid(gel, K.shell), 0.75, 0.003), gel, { ...CLEAR, ...jelly, foil: { ...CLEAR.foil, ...jelly.foil }, glitter: { ...CLEAR.glitter, ...jelly.glitter } }); if (K.under.length) set("Water", light(laid(gel, K.under), 0.7, 0.003), gel, { rough: 0.3, coat: 0.4, shine: 1.5 }); }
  if (look === "sunset" && K.shell.length) { const art = await pearl(WHITE, { wide: 0.3, size: 448, deep: 1.5, own: 0.6 }); set("Lacquer", light(laid(art, K.shell), 0.8, 0.003), art, { ...LACQUER, foil: { shift: 0.08, shine: 0.6 } }); }
  if (K.plain.length) { const art = await pearl(L.plain); set("Pearl", light(laid(art, K.plain), 0.6, 0.004), art, LACQUER); }
  if (K.line.length) set("Light", light(K.line, 0.65, 0.004), await solid(ink("#1cecea")), { rough: 0.35, coat: 0.2, glow: 0.55 });
  if (K.lens.length) set("Lens", K.lens, smoothArt, look === "wave" ? { ...GLASS, glow: 0.12 } : look === "jelly" ? { ...GLASS, foil: { shift: 0.3, shine: 0.8 } } : GLASS);
  if (K.ring.length) { const art = await pearl(look === "wave" ? HOT : look === "jelly" ? ink("#ff97d4") : SUN, { size: 256, bumpy: 192 }); set("Ring", K.ring, art, LACQUER); }
  if (K.pearls.length) set("Pearls", tinted(K.pearls, PEARL), smoothArt, { ...GLASS, foil: { shift: 0.3, shine: 0.7 } });
  if (K.hearts.length) set("Heart", K.hearts, smoothArt, { ...GLASS, glow: 0.1 });
  const stripes = [...tinted(K.stripes.cream, CREAM), ...tinted(K.stripes.pink, HOT), ...tinted(K.stripes.aqua, ink("#39c9d6"))]; if (stripes.length) set("Stripes", light(stripes, 0.7, 0.003), smoothArt, { rough: 0.2, coat: 0.6, shine: 1.8 });
  if (K.charms.length) { const names = [...new Set(K.charms.map((s) => s.charm))], art = await charmsOf(look, names); for (const s of K.charms) { const [u0, v0, w, h] = art.place[s.charm]; for (let i = 0; i < s.uv.length; i += 2) { const u = clamp(s.pat[i], 0.002, 0.998), v = clamp(s.pat[i + 1], 0.002, 0.998); s.uv[i] = u0 + w * (s.flip ? 1 - u : u); s.uv[i + 1] = v0 + h * v; } } set(look === "jelly" ? "Friends" : "Flowers", K.charms, art, { rough: 0.22, coat: 0.5, shine: 1.8, relief: 1, ...(look === "jelly" ? { glow: 0.12 } : {}) }); }
  return M;
}

const ITEMS = {}, NAME = { wave: "SurfWave", jelly: "SurfJelly", sunset: "SurfSunset" };
/** One item in all three looks: make(look, K, item) fills K and may return more for dress(). */
function item(id, slot, make, more = {}) {
  for (const look of Object.keys(LOOKS)) { const name = `${NAME[look]}${id[0].toUpperCase()}${id.slice(1).replace(/-(.)/g, (_, c) => c.toUpperCase())}`; ITEMS[`surf-${look}-${id}`] = { slot, node: name, ...more, async make() { const K = pieces(look), o = await make(look, K, this, name); return { ...(await dress(look, name, K, o)), ...o?.extra }; } }; }
}

// ================================================================ the suit: chest plate, belly plate, belt and hip plates over clear ribbed fabric
item("suit", "suit", async (look, K, own) => {
  const { put, add, button } = K, L = LOOKS[look], TOP = look === "sunset" ? 0.925 : 0.915, TALL = 0.4;
  const neck = (d) => { const E = [[0, 0.93], [26, 0.94], [47, 0.96], [67, 0.978], [82, 0.982], [98, 0.978], [113, 0.968], [126, 0.955], [147, 0.94], [180, 0.932]]; let i = 1; while (i < E.length - 1 && E[i][0] < d) i++; return lerp(E[i - 1][1], E[i][1], smooth(E[i - 1][0], E[i][0], d)); };
  // Ribbed fabric from the neck to the hips, with soft rolls at the waist, and down the short legs.
  const roll = (y) => 0.0045 * Math.cos((y - 0.6) * 170) * smooth(0.72, 0.69, y); put("cloth", panel((u, v) => { const t = lerp(-Math.PI, Math.PI, u), y = lerp(neck(side(t)), 0.565, v); return torso(y, t, 0.0115 + roll(y)).p; }, 110, 48));
  put("cloth", cord(Array.from({ length: 80 }, (_, i) => { const t = (i / 80) * TAU; return torso(neck(side(t)), t, 0.0115).p; }), 0.0105, { closed: true, seg: 130 }));
  const H = snugShorts({ TOP: 0.6, HEM: [0.165, 0.19], room: 0.0125 }), sleeves = [];
  for (const m of [1, -1]) {
    put("cloth", panel((u, v) => H.leg(m, u, v).p, 60, 34, { facing: (p) => V(0.23, Math.max(0.32, p.y), m * 0.06) }), panel((u, v) => H.inside(m, u, v).p, 20, 6, { facing: (p) => V(p.x, 0.36, m * 0.5) }));
    const hem = [...Array.from({ length: 56 }, (_, i) => H.leg(m, i / 56, 1, 0.002).p), ...Array.from({ length: 14 }, (_, i) => H.inside(m, i / 14, 1, 0.002).p)]; put("plain", band(even(hem, 1), 0.0135, { thick: 0.0075, closed: true, mid: [0.23, 0.18, 0.27 * m], seg: 110, round: 10, flat: 3 }));
    // Sleeves in soft rolls, as in the model: a ball at the shoulder, the upper arm, the elbow, and a cuff.
    const { put: arm, mid, a, d } = SLEEVE[m], axis = (t) => a.clone().addScaledVector(d, t).toArray(), END = 0.187, puff = (t) => 0.011 + 0.0135 * Math.max(Math.sqrt(Math.max(0, 1 - ((t - 0.0) / 0.058) ** 2)), Math.sqrt(Math.max(0, 1 - ((t - 0.089) / 0.034) ** 2)), 0.5 * Math.sqrt(Math.max(0, 1 - ((t - 0.149) / 0.028) ** 2)));
    sleeves.push(...put("cloth", panel((u, v) => arm(lerp(-0.125, END, v), u * TAU, puff(lerp(-0.125, END, v)) - 0.034 * smooth(-0.075, -0.125, lerp(-0.125, END, v))), 60, 60, { facing: mid })), ...put("plain", band(Array.from({ length: 48 }, (_, i) => arm(END, (i / 48) * TAU, 0.0135)), 0.0115, { thick: 0.0085, closed: true, mid: axis(END), seg: 90, round: 10, flat: 3 })));
  }
  if (look === "sunset") for (const q of sleeves) if (K.cloth.includes(q)) q.tint = (p, u, v) => SKY(0.12 + 0.95 * smooth(0.25, 1, v));
  K.cloth.sort((p, q) => sleeves.includes(q) - sleeves.includes(p)); // clear: the sleeves are drawn first, so that the shirt does not show through them
  // The chest plate goes all round the friend; its lower edge swings up in the middle, over the belly plate, in front and behind.
  const lowest = (t) => { const d = side(t), E = [[0, 0.7], [14, 0.697], [27, 0.672], [40, 0.66], [60, 0.672], [90, 0.688], [120, 0.678], [140, 0.662], [153, 0.67], [167, 0.692], [180, 0.695]]; let i = 1; while (i < E.length - 1 && E[i][0] < d) i++; return lerp(E[i - 1][1], E[i][1], smooth(E[i - 1][0], E[i][0], d)); };
  const print = { bright: 0.94, rich: look === "sunset" ? 1.12 : 1.25, threads: 0.0004, quality: 78 }, shells = look === "jelly" ? [[0.012, "printUnder"], [0.031, "print"]] : [[0.02, "print"]]; let art, T;
  for (const [thick, to] of shells) {
    T = tankTop({ low: (t) => lowest(t) - 0.02, tuck: [-1, -2], thick, place: (f, y) => art.place(f, y), strip: (k, x) => art.strip(k, x) }); art ||= await landscape({ front: `${OUT}${L.prints[0]}.webp`, back: `${OUT}${L.prints[1]}.webp`, long: T.long, tall: TALL, top: TOP, wide: 0.68, free: L.free, fill: L.fill && { ...L.fill, file: `${OUT}${L.fill.file}.webp` }, size: [1152, 1024, 320, 672], print });
    for (const [s, place] of T.printed) { delete s.tint; put(to, evenly(s, place)); }
    if (to === "print") {
      const hem = Array.from({ length: 150 }, (_, i) => { const t = (i / 150) * TAU; return T.on(lowest(t), t, -0.001).p; }), lines = [...T.lines, hem], down = (p) => torso(p.y, Math.atan2(p.z, p.x - C), 0).n.negate(), rope = look === "jelly" ? 0.0115 : 0.0092;
      for (const l of lines) { put("plain", cord(l, rope, { closed: true, seg: Math.round(l.length * 1.8), round: 10, mid: [C, 0.8, 0] }), outside(wall(l, down, thick + 0.014), (p) => V(2 * p.x - C, p.y, 2 * p.z))); if (look === "wave") put("line", tube(l.map((p) => p.clone().addScaledVector(down(p), -0.0082)), { closed: true, a: 0.0034, b: 0.0044, mid: [C, 0.8, 0], seg: Math.round(l.length * 1.8), round: 7 })); }
    }
  }
  const place = (p) => { const t = Math.atan2(p.z, p.x - C); return art.place(T.far(t), p.y); }, onBody = (d, y) => onCloth((t, h, o = 0) => torso(h, t, 0.0115 + o), deg(d), y, { reach: 0.3 });
  // The belly plate, a soft trapezoid, tucked in under the chest plate, and the same at the back.
  add(onBody(0, 0.65), outline([[-0.19, 0.055], [-0.115, -0.075], [0.115, -0.075], [0.19, 0.055], [0.12, 0.085], [-0.12, 0.085]], 0.16), { place, thick: 0.02, edge: 0.016, n: 84, line: true }); add(onBody(180, 0.65), outline([[-0.15, 0.05], [-0.09, -0.075], [0.09, -0.075], [0.15, 0.05], [0.09, 0.08], [-0.09, 0.08]], 0.16), { place, thick: 0.018, edge: 0.015, n: 84 });
  // The belt: lower in front, rising at the sides, with two small notches, and a jewel in the middle.
  const belt = (t) => 0.578 + 0.02 * smooth(25, 85, side(t)) - 0.008 * smooth(120, 180, side(t)), wide = (t) => 0.027 + 0.008 * smooth(35, 85, side(t)); put("plain", band(Array.from({ length: 100 }, (_, i) => { const t = (i / 100) * TAU; return torso(belt(t), t, 0.028).p; }), (k) => wide(k * TAU), { thick: 0.0145, closed: true, mid: [C, 0.58, 0], seg: 190, round: 16, flat: 3.6 }));
  if (look === "wave") for (const e of [1, -1]) put("line", tube(Array.from({ length: 100 }, (_, i) => { const t = (i / 100) * TAU; return torso(belt(t) + e * wide(t) * 0.7, t, 0.0418).p; }), { closed: true, a: 0.0024, b: 0.0036, mid: [C, 0.58, 0], seg: 190, round: 7 }));
  for (const m of [1, -1]) put(look === "wave" ? "ring" : look === "jelly" ? "pearls" : "ring", moved(cushion(outline([[-0.011, -0.022], [0.011, -0.022], [0.011, 0.022], [-0.011, 0.022]], 0.35), 0.0075, { around: 28, rings: 4 }), (() => { const q = torso(belt(deg(m * 47)), deg(m * 47), 0.0425); return standing(q.p, q.n); })()));
  // Hip plates in front and behind: broad under the belt, narrow between the legs.
  const across = (() => { const list = Array.from({ length: 101 }, (_, i) => H.far(i / 100)); return (x) => { let i = 1; while (i < 100 && list[i] < x) i++; return (i - 1 + clamp((x - list[i - 1]) / (list[i] - list[i - 1] || 1))) / 100; }; })(), half = H.long / 2, onHip = (back) => (x, y, o = 0) => { const X = back ? half - Math.abs(x) : Math.abs(x), m = (x > 0 ? 1 : -1) * (back ? -1 : 1), q = H.leg(m, across(X), H.down(y), 0); if (Math.abs(x) < 0.006) q.n = q.n.clone().setZ(0).normalize(); return { p: q.p.clone().addScaledVector(q.n, o), n: q.n }; };
  for (const back of [false, true]) { const on_ = onHip(back), on = (x, y, o) => on_(x, y, o), w = back ? 0.86 : 1, loop = outline([[-0.215 * w, 0.57], [-0.165 * w, 0.44], [-0.1 * w, 0.33], [-0.062, 0.25], [0.062, 0.25], [0.1 * w, 0.33], [0.165 * w, 0.44], [0.215 * w, 0.57]], 0.2); const top = add(on, loop, { thick: 0.0165, edge: 0.016, n: 96, centre: [0, 0.44], inner: 9, role: "shell" });
    if (!back) { K.friend("shell", top, 0.15, { at: [0, 0.42] }); K.friend("clownfish", top, 0.13, { at: [0.09, 0.505], flip: true }); K.friend("bluefish", top, 0.12, { at: [-0.085, 0.51], flip: true }); K.friend("pink", top, 0.19, { at: [0, 0.455] }); } else { K.friend("starfish", top, 0.11, { at: [0, 0.47] }); K.friend("coral", top, 0.17, { at: [0, 0.47] }); } }
  { const q = torso(belt(0), 0, 0.043), at = standing(q.p.clone().setY(belt(0) + 0.001), q.n); // the jewel on the belt
    if (look === "wave") { put("ring", moved(cushion(heartOutline(0.046), 0.013, { around: 50, rings: 6 }), at)); const h = moved(cushion(heartOutline(0.034), 0.014, { around: 44, rings: 6, back: 0 }), at.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0.0005, 0.0065))); h.tint = () => ink("#3fe9ef"); put("hearts", h); }
    if (look === "jelly") for (let i = -3; i <= 3; i++) { const t = deg(i * 8.2), s = torso(belt(t), t, 0.0425); put("pearls", moved(cushion((k) => { const r = i ? 0.0135 : 0.022; return [r * Math.cos(k * TAU), r * Math.sin(k * TAU)]; }, i ? 0.0125 : 0.018, { around: 26, rings: 6 }), standing(s.p, s.n))); }
    if (look === "sunset") { button(q, 0.044, 0.02); } }
  const trunk = stays([K.cloth, K.plain, K.shell, K.print, K.line, K.under, K.printUnder].flat().filter((q) => !sleeves.includes(q)), sleeves); own.rooted = { still: (p) => smooth(0.82, 0.73, p.y) * trunk(p) }; // the hem stays with the tummy when an arm is lifted, the cuffs go with the arm
  own.morphs = { ShirtOn_Fit: () => V(0, 0, 0) };
  return { print: art };
});

// ================================================================ boots: a shell round the shin with an open V in front, knobs at the side, a stepped toe cap, a split sole
item("boots", "shoes", async (look, K, own) => {
  const { put, add, button, friend } = K, GROUND = -0.085, HIGH = 0.175, sole = [], core = [], groove = []; own.still = [];
  for (const s of [1, -1]) {
    const place = new THREE.Matrix4().makeTranslation(0.265, 0, s * 0.272).multiply(new THREE.Matrix4().makeRotationY(s * -0.07)), mid = (p) => V(0.03, p.y, 0), inv = place.clone().invert(); K.frame = place;
    const out = (t) => { const c = Math.cos(t), n = Math.sin(t); return [0.07 + Math.sign(c) * Math.abs(c) ** 0.72 * (c > 0 ? 0.335 : 0.37), Math.sign(n) * Math.abs(n) ** 0.84 * 0.218 * (1 + 0.05 * c)]; }, ankle = (t) => [0.03 + Math.cos(t) * (Math.cos(t) > 0 ? 0.2 : 0.3), Math.sin(t) * 0.205], tall = (t) => lerp(HIGH, 0.112, smooth(100, 40, side(t)));
    const at = (t, v, off = 0) => { const a = out(t), b = ankle(t), w = clamp(v) ** 1.8, more = Math.sin(Math.PI * clamp(v * 1.12)) * 0.022 + off, x = a[0] + (b[0] - a[0]) * w, z = a[1] + (b[1] - a[1]) * w, d = Math.hypot(x - 0.03, z); return V(x + ((x - 0.03) / d) * more, 0.045 + tall(t) * Math.sign(v) * Math.abs(v) ** 0.86, z + (z / d) * more); }, foot = surf((t, v) => at(t, v), mid, 0.02);
    own.still.push({ name: s > 0 ? "ToeR" : "ToeL", bone: s > 0 ? "Bone_002" : "Bone_005", at: V(0.3, 0.05, 0).applyMatrix4(place), share: (p) => { if (p.z * s < 0) return 0; const q = p.clone().applyMatrix4(inv); return smooth(0.1, 0.36, q.x) * smooth(0.17, 0.15, q.y); } });
    // The foot, and on it a toe cap in two steps.
    put("shell", (() => { const q = panel((u, v) => at(u * TAU + Math.PI, lerp(0.9, 0, v)), 80, 14, { facing: mid }); if (look === "sunset") q.tint = (p, u, v) => dusk(0.55 * (1 - v)); return q; })()); if (look === "jelly") put("under", panel((u, v) => at(u * TAU + Math.PI, lerp(0.9, 0, v), -0.012), 70, 12, { facing: mid }));
    const onFoot = onCloth((t, v, o = 0) => { const q = foot(t, clamp(v, 0.02, 0.98)); return { p: q.p.clone().addScaledVector(q.n, o), n: q.n }; }, 0, 0.3, { up: V(-0.7, 0.7, 0), reach: 0.3 });
    add((x, y, o) => onFoot(x, y, o), outline([[-0.215, -0.07], [-0.175, 0.045], [-0.08, 0.095], [0.08, 0.095], [0.175, 0.045], [0.215, -0.07]], 0.2), { role: "plain", thick: 0.012, edge: 0.016, n: 72 });
    { const top = add((x, y, o) => onFoot(x, y, o), outline([[-0.14, -0.045], [-0.12, 0.028], [-0.055, 0.062], [0.055, 0.062], [0.12, 0.028], [0.14, -0.045]], 0.22), { base: 0.011, thick: 0.0105, edge: 0.014, n: 64 }); friend("round", top, 0.085, { at: [0, 0.008] }); friend("shell", top, 0.08, { at: [0, 0.008] }); }
    // The shell round the shin: wide at its lower edge, open in a V in front.
    const top = (t) => lerp(0.232, 0.17, smooth(66, 0, side(t)) ** 0.85), low = (t) => 0.05 + 0.088 * smooth(84, 12, side(t)) ** 0.9 + 0.012 * smooth(130, 175, side(t)), flare = (k) => 0.018 + 0.018 * (1 - k) ** 2.4 + 0.007 * smooth(0.6, 1, k), leg = (t, y, o) => V(0.03 + Math.cos(t) * ((Math.cos(t) > 0 ? 0.236 : 0.335) + o), y, Math.sin(t) * (0.23 + o)), dome = new Map(), wider = (t) => { // how much wider the lower edge has to be there to lie on the foot
      const id = Math.round(t * 60); if (dome.has(id)) return dome.get(id); const y = low(t), v = clamp((y - 0.045) / 0.175), p = leg(t, y, 0), way = Math.atan2(p.z, p.x - 0.03), have = Math.hypot(p.x - 0.03, p.z) + flare(0); let most = 0; void v;
      for (let i = 0; i < 240; i++) { const a = (i / 240) * TAU, h = clamp((y - 0.045) / tall(a)) ** (1 / 0.86); if (h >= 1) continue; const q = at(a, h), e = Math.atan2(q.z, q.x - 0.03) - way; if (Math.abs(Math.atan2(Math.sin(e), Math.cos(e))) < 0.03) most = Math.max(most, Math.hypot(q.x - 0.03, q.z)); }
      const need = Math.max(0, most + 0.016 - have); dome.set(id, need); return need; }, even_ = (t) => [-0.24, -0.16, -0.08, 0, 0.08, 0.16, 0.24].reduce((x, d) => x + wider(t + d), 0) / 7, shin = (t, k, o = 0) => leg(t, lerp(low(t), top(t), k), flare(k) + 1.12 * even_(t) * (1 - clamp(k)) ** 1.15 + o), S_ = surf((t, k) => shin(t, k), mid, 0.02);
    const shaft = (o) => panel((u, v) => shin(u * TAU + Math.PI, 1 - v, o), 88, 16, { facing: mid }), outer = shaft(0); if (look === "sunset") outer.tint = (p, u, v) => dusk(1 - v); put("shell", outer); if (look === "jelly") put("under", shaft(-0.013)); const loopAt = (k, o) => Array.from({ length: 80 }, (_, i) => shin((i / 80) * TAU, k, o)), lowLine = loopAt(0, -0.003), topLine = loopAt(1, -0.004);
    put("plain", tube(topLine, { closed: true, a: 0.0125, b: 0.0165, mid: [0.03, 0.15, 0], seg: 130, round: 12, flat: 2.4 }), tube(lowLine, { closed: true, a: 0.0085, b: 0.0085, mid: [0.03, 0.06, 0], seg: 130, round: 10 })); if (look === "wave") { put("line", tube(loopAt(0, 0.0052), { closed: true, a: 0.0032, b: 0.0042, mid: [0.03, 0.06, 0], seg: 130, round: 7 })); put("line", tube(topLine.map((p) => p.clone().add(V(((p.x - 0.03) / 0.27) * 0.0118, 0, (p.z / 0.25) * 0.0118))), { closed: true, a: 0.0026, b: 0.004, mid: [0.03, 0.15, 0], seg: 130, round: 7 })); }
    put("cloth", panel((u, v) => shin(u * TAU + Math.PI, lerp(1, 0.2, v), -0.019), 60, 5, { facing: (p) => V(2 * p.x - 0.03, p.y, 2 * p.z) }), tube(loopAt(1, -0.0175), { closed: true, a: 0.007, b: 0.013, mid: [0.03, 0.15, 0], seg: 90, round: 10 })); // lined inside
    put("cloth", panel((u, v) => { const t = lerp(-1.25, 1.25, u), y = lerp(0.224, 0.1, v); return leg(t, y, 0.003 + 0.006 * (1 - v)); }, 40, 8, { facing: mid }), tube(Array.from({ length: 30 }, (_, i) => leg(lerp(-1.25, 1.25, i / 29), 0.224, 0.007)), { a: 0.006, b: 0.007, mid: [0.03, 0.2, 0], seg: 40, round: 8 })); // the tongue in the V
    // Round knobs on the outer side, a padded plate behind.
    { const q = S_(s * 1.7, 0.63, 0.002); button({ p: q.p, n: q.n.clone().setY(q.n.y * 0.4).normalize() }, 0.052, 0.022); const r = S_(s * 1.8, 0.1, 0.0); button({ p: r.p, n: r.n.clone().setY(r.n.y * 0.4).normalize() }, 0.036, 0.018); }
    const onShin = (t, k) => onCloth((a, b, o = 0) => S_(a, clamp(b, 0.02, 0.98), o), t, k, { reach: 0.18 }); { const q = add((x, y, o) => onShin(Math.PI, 0.6)(x, y, o), outline([[-0.05, -0.052], [0.05, -0.052], [0.058, 0.052], [-0.058, 0.052]], 0.3), { thick: 0.0145, edge: 0.013, n: 56 }); friend("shell", q, 0.075); friend("round", q, 0.085); }
    { const on = onShin(s * 1.02, 0.5); friend("pink", (x, y, o = 0) => on(x, y, o), 0.15, { at: [0, 0.0], off: 0.002 }); friend("clownfish", (x, y, o = 0) => on(x, y, o), 0.12, { at: [0, 0], off: -0.004, flip: s < 0 }); }
    // The pattern of a sole spreads from the middle of its underside, so that it has no seam and can be sewn up everywhere (no fine cracks when a friend sits).
    const star = (rows) => (q) => { const P = q.g.attributes.position; for (let i = 0; i < P.count; i += rows) { let far = 0; for (let j = 0; j < rows; j++) { const k = i + j, b = V(0, 0, 0).fromBufferAttribute(P, k); if (j) far += b.distanceTo(V(0, 0, 0).fromBufferAttribute(P, k - 1)); const t = (i / rows / 150) * TAU; q.uv[2 * k] = far * Math.cos(t); q.uv[2 * k + 1] = far * Math.sin(t); } } closedUp(q).g.computeVertexNormals(); return q; };
    // The sole: a broad block with a step, cut in two between ball and heel, with a notch in front.
    const block = (k0, form, notch) => star(form.length)(panel((u, v) => { const x = v * (form.length - 1), i = Math.min(form.length - 2, Math.floor(x)), k = lerp(form[i][0], form[i + 1][0], x - i), y = lerp(form[i][1], form[i + 1][1], x - i), t = u * TAU, q = out(t), w = notch ? notch(t, y) * smooth(0.4, 0.7, k) : 0; /* only at the edge, never past the middle */ return V(0.07 + (q[0] - 0.07) * (k * k0 - w), y, q[1] * (k * k0 - w)); }, 150, form.length - 1, { facing: () => V(0.07, 0, 0) }));
    const edge = (lo, hi, r = 0.012) => [[0, lo], [0.7, lo], [0.95, lo + r * 0.1], [0.99, lo + r * 0.45], [1, lo + r], [1, (lo + hi) / 2], [1, hi - r], [0.99, hi - r * 0.45], [0.95, hi - r * 0.1], [0.7, hi], [0, hi]], cut = (t, y) => 0.085 * bump(side(t) - 116, 5) * smooth(0.02, -0.03, y) + 0.05 * smooth(0.36, 0.3, Math.abs(Math.atan2(Math.sin(t), Math.cos(t)))) * smooth(-0.04, -0.052, y);
    const lowSole = block(1.085, edge(GROUND, 0.02, 0.013), cut), midSole = block(1.05, edge(0.016, 0.058, 0.012)); for (const q of [lowSole, midSole]) q.pat = q.pat; sole.push(moved(lowSole, place)); (look === "sunset" ? K.stripes.cream : sole).push(moved(midSole, place)); if (look !== "sunset") core.push(moved(block(1.0, [[0, GROUND + 0.02], [0.8, GROUND + 0.02], [1, GROUND + 0.032], [1, 0.044], [0.97, 0.052], [0.8, 0.053]]), place));
    put("ring", tube(Array.from({ length: 80 }, (_, i) => { const t = (i / 80) * TAU, q = out(t); return [0.07 + (q[0] - 0.07) * 1.072, 0.018, q[1] * 1.072]; }), { closed: true, a: 0.007, b: 0.006, mid: [0.07, 0, 0], seg: 130, round: 8 }));
    K.frame = null;
  }
  const tone = { wave: ink("#ff5fb4"), jelly: ink("#3fe0cf"), sunset: ink("#ff6388") }[look], gum = await pearl(tone, { size: 256, bumpy: 192, own: 0.2 }), clear = look !== "sunset", name = `${NAME[look]}Boots`;
  return { marble: 0.5, soft: { size: 384, bumpy: 320, wide: 0.24 }, extra: { [`${name}_Sole`]: { ...LACQUER, ...(clear ? {} : { foil: { shift: 0.08, shine: 0.6 } }), ...(clear ? { rough: 0.16, coat: 0.6, glow: 0.18, shine: 2.4, foil: { shift: 0.35, shine: 0.8, clear: [0.42, 0.86] }, glitter: { across: 12, down: 12, share: 0.8, bright: 0.95, round: 1 } } : {}), art: gum, shapes: light(clad(gum, sole), 0.5, 0.004) }, ...(core.length ? { [`${name}_Core`]: { rough: 0.5, coat: 0.2, glow: 0.3, art: gum, shapes: light(clad(gum, core), 0.35, 0.006) } } : {}) } };
});

// ================================================================ hand pads: a guard round the wrist with a button on it, a cover over the back of the paw
item("gloves", "gloves", async (look, K) => {
  const { put, add, button, friend } = K, FROM = 0.205, TO = 0.31;
  for (const m of [1, -1]) {
    const { skin, put: slim, under, mid, up, a, d } = SLEEVE[m], axis = (t) => a.clone().addScaledVector(d, t).toArray(), glove = (t, q, r = 0) => skin(t, q, 0.011 + r);
    if (look === "sunset") K.cuff = () => SKY(1); put("cloth", panel((u, v) => glove(lerp(0.17, TO, v), u * TAU, 0.0015 * Math.sin(90 * lerp(0.17, TO, v))), 56, 20, { facing: mid }), tube(Array.from({ length: 48 }, (_, i) => glove(TO, (i / 48) * TAU)), { closed: true, a: 0.0065, b: 0.0075, mid: axis(TO), seg: 80, round: 9 }));
    // The guard: a round barrel; its upper edge reaches further up the arm on the outer side.
    const high = (q) => smooth(-0.2, 1, Math.sin(q)), t0 = (q) => 0.137 - 0.02 * high(q) + 0.036 * under(q), t1 = 0.228, thick = (k) => 0.033 + 0.015 * Math.sqrt(Math.max(0, 1 - (2 * clamp(k, 0, 1) - 1) ** 4)), flat = (q) => 1 - 0.6 * under(q) /* close to the arm where the tummy is */, barrel = (k, q, o = 0) => slim(lerp(t0(q), t1, k), q, thick(k) * flat(q) + o), B = surf((q, k) => barrel(k, q), mid, 0.012);
    const s = (o) => panel((u, v) => barrel((1 - Math.cos(Math.PI * v)) / 2, u * TAU, o), 72, 18, { facing: mid }), outer = s(0); if (look === "sunset") outer.tint = (p, u, v) => dusk(1 - v); put("shell", outer); if (look === "jelly") put("under", s(-0.014));
    for (const [k, f] of [[0, 0.0005], [1, 0.0005]]) { const l = Array.from({ length: 64 }, (_, i) => barrel(k, (i / 64) * TAU, f)); put("plain", tube(l, { closed: true, a: 0.0115, b: 0.0115, mid: axis(k ? t1 : 0.125), seg: 100, round: 10 }), panel((u, v) => slim(lerp(k ? t1 : t0(u * TAU), k ? t1 - 0.012 : t0(u * TAU) + 0.012, v), u * TAU, lerp(0.033 * flat(u * TAU), 0.009, v)), 48, 2, { facing: () => V(...axis(k ? 0.4 : -0.2)) })); if (look === "wave") put("line", tube(Array.from({ length: 64 }, (_, i) => barrel(k, (i / 64) * TAU, 0.0118)), { closed: true, a: 0.0028, b: 0.0042, mid: axis(k ? t1 : 0.125), seg: 100, round: 7 })); }
    const onGuard = (q, k) => onCloth((x, y, o = 0) => B(x, clamp(y, 0.03, 0.97), o), q, k, { up, reach: 0.16 });
    // On the outer side a round plate with the button; to the front and to the back a little friend or a flower.
    { const on = onGuard(1.5, 0.5), top = add((x, y, o) => on(x, y, o), traced(Array.from({ length: 40 }, (_, i) => { const w = (i / 40) * TAU; return [0.062 * Math.cos(w), 0.04 * Math.sin(w) * (1 + 0.12 * Math.sin(w))]; })), { role: "plain", thick: 0.008, edge: 0.01, n: 48, line: false }); button(top(0, 0), 0.036, 0.018, { up }); }
    for (const [q, name, name2, flip] of [[0.15, "bluefish", "yellow", m < 0], [2.75, "clownfish", "white", m > 0]]) { const on = onGuard(q, 0.5); friend(name, (x, y, o = 0) => on(x, y, o), 0.098, { flip, off: -0.004 }); friend(name2, (x, y, o = 0) => on(x, y, o), 0.082); }
    // The cover over the back of the paw, in two steps.
    const P = surf((q, t) => glove(t, q, 0.004), mid, 0.012), onPaw = onCloth((x, y, o = 0) => P(x, y, o), 1.45, 0.284, { up, reach: 0.18 }), top = add((x, y, o) => onPaw(x, y, o), outline([[-0.12, 0.036], [-0.115, -0.022], [-0.062, -0.046], [0.062, -0.046], [0.115, -0.022], [0.12, 0.036]], 0.2), { thick: 0.016, edge: 0.015, n: 72 });
    add((x, y, o) => onPaw(x, y, o), outline([[-0.072, 0.024], [-0.064, -0.012], [-0.034, -0.029], [0.034, -0.029], [0.064, -0.012], [0.072, 0.024]], 0.22), { role: "plain", base: 0.015, thick: 0.009, edge: 0.011, n: 56, line: look === "wave" }); friend("starfish", top, 0.046, { at: [0, -0.002], off: 0.0095 }); friend("round", top, 0.046, { at: [0, -0.002], off: 0.01 });
  }
  return { marble: 0.4, soft: { size: 320, bumpy: 256, wide: 0.2 } };
});

// ================================================================ leg pads: a thigh plate, a strip with round ends down the side, a knee cap
item("leg-pads", "legwarmers", async (look, K) => {
  const { put, add, button, friend } = K, H = snugShorts({ TOP: 0.6, HEM: [0.13, 0.15], room: 0.0135 });
  for (const m of [1, -1]) {
    const S = (u, v, o = 0) => H.leg(m, u, clamp(v, 0, 0.995), o), on = (u, y) => onCloth(S, u, y > 0.196 ? H.down(y) : H.split + ((1 - H.split) * (0.196 - y)) / 0.05, { reach: 0.24 }), X = m; // X: towards the outer side, as seen from the front
    // A soft band round the leg holds everything.
    { const v = H.down(0.232), ringAt = (w, o) => [...Array.from({ length: 48 }, (_, i) => S(lerp(0.09, 0.93, i / 47), w, o).p)]; put("cloth", band(ringAt(v, 0.004), 0.03, { thick: 0.008, mid: [0.23, 0.23, 0.25 * m], seg: 100, round: 12, flat: 3.4 })); }
    // The thigh plate: higher at the outer side, drawn in towards the knee.
    const T = on(0.33, 0.335), shape = [[-0.16, -0.035], [-0.125, 0.07], [-0.03, 0.15], [0.08, 0.19], [0.155, 0.14], [0.168, 0.02], [0.14, -0.085], [0.075, -0.125], [-0.075, -0.125], [-0.145, -0.09]].map(([x, y]) => [x * X, y]), top = add((x, y, o) => T(x, y, o), outline(shape, 0.17), { thick: 0.023, edge: 0.02, crown: 0.006, n: 84, inner: 7 });
    friend("bluefish", top, 0.17, { at: [0.03 * X, 0.075], flip: m < 0, off: -0.006 }); friend("starfish", top, 0.11, { at: [-0.055 * X, -0.055], off: -0.006 }); friend("pearls", top, 0.095, { at: [0.075 * X, -0.05], off: -0.006 }); friend("pink", top, 0.25, { at: [0.02 * X, 0.03], flip: m < 0 });
    // Down the side: a strip with a round end above and a disc at the knee.
    const Z = on(0.545, 0.385), strip = [[-0.05, 0.115], [-0.052, 0.06], [-0.029, 0.03], [-0.029, -0.05], [0.029, -0.05], [0.029, 0.03], [0.052, 0.06], [0.05, 0.115], [0, 0.14]], side_ = add((x, y, o) => Z(x, y, o), outline(strip, 0.2), { role: "plain", base: 0.012, thick: 0.016, edge: 0.013, n: 80, centre: [0, 0.045] });
    if (look === "sunset") for (const [k, to] of [[-0.0155, "pink"], [0, "cream"], [0.0155, "aqua"]]) put("stripes", []) && K.stripes[to].push(tube(Array.from({ length: 24 }, (_, i) => side_(k, lerp(0.112, -0.052, i / 23), 0.0008).p), { a: 0.003, b: 0.0072, mid: [0.23, 0.33, 0.1 * m], seg: 40, round: 8, flat: 3 }));
    { const D = on(0.545, 0.298), q = D(0, 0, 0.01); button({ p: q.p, n: q.n }, 0.056, 0.024); }
    // The knee cap in front, in the V of the boots.
    const N = on(0.245, 0.206), cap = add((x, y, o) => N(x, y, o), outline([[-0.072, 0.045], [-0.062, -0.035], [-0.03, -0.056], [0.03, -0.056], [0.062, -0.035], [0.072, 0.045], [0.04, 0.066], [-0.04, 0.066]], 0.22), { role: look === "sunset" ? "plain" : "shell", base: 0.012, thick: 0.026, edge: 0.022, crown: 0.006, n: 64 }); friend("shell", cap, 0.09, { off: -0.007 }); friend("round", cap, 0.095, { off: 0.008 });
  }
  return { marble: 0.5, soft: { size: 320, bumpy: 256, wide: 0.2 } };
});

// ================================================================ shoulder pads: two domes on top of each other
item("shoulders", "scarf", async (look, K) => {
  const { add, friend } = K;
  for (const m of [1, -1]) {
    const { a, d } = ARMS[m], c = a.clone().addScaledVector(d, 0.012), pole = V(0.12, 0.93, m * 0.6).normalize(), up = V(0, 0.62, -m * 0.8);
    // How far the shoulder reaches in every direction, made round and even.
    const table = new Map(), far = (w) => { let most = 0; for (const [p, q] of [[0, 0], [0.12, 0], [-0.12, 0], [0, 0.12], [0, -0.12], [0.22, 0.1], [-0.22, 0.1], [0.22, -0.1], [-0.22, -0.1]]) { const e = w.clone().add(V(p, q, p * 0.5)).normalize(), h = body.hit(c, e); most += Math.min(0.175, h ? h.d : 0.175) / 9; } return most; }, radius = (w) => { const id = w.toArray().map((x) => Math.round(x * 40)).join(); if (!table.has(id)) table.set(id, far(w)); return lerp(0.168, table.get(id), 0.35) + 0.046; };
    const on = onBall(c, pole, radius, { up, size: 0.205 }), X = m; // y: towards the neck
    const big = add(on, outline([[-0.15, 0.03], [-0.13, 0.105], [-0.05, 0.125], [0.05, 0.125], [0.13, 0.105], [0.15, 0.035], [0.152, -0.04], [0.1, -0.098], [0.035, -0.09], [0, -0.076], [-0.035, -0.09], [-0.1, -0.098], [-0.152, -0.04]], 0.18), { thick: 0.02, edge: 0.018, sink: 0.022, n: 92, inner: 7 });
    const small = add(on, outline([[-0.11, 0.045], [-0.09, 0.09], [0.09, 0.09], [0.11, 0.045], [0.104, -0.018], [0.06, -0.052], [-0.06, -0.052], [-0.104, -0.018]], 0.2), { role: look === "jelly" ? "shell" : "plain", base: 0.018, thick: 0.014, edge: 0.016, n: 76, inner: 6 });
    friend(m > 0 ? "starfish" : "seahorse", small, 0.12, { at: [0, 0.018], off: -0.005 }); friend(m > 0 ? "yellow" : "pink", small, 0.15, { at: [0, 0.018], flip: X < 0 }); K.add; void big;
  }
  return { marble: 0.42, jelly: { foil: { clear: [0.22, 0.76] } } };
});

// ================================================================ neck ring in two steps
item("ring", "necklace", async (look, K) => {
  const { put } = K, line = (off, y) => new THREE.CatmullRomCurve3(neckline(off, 5).map((p) => p.setY(p.y + y - 0.012 * smooth(0.3, 0.5, p.x))), true, "centripetal"), ring = (off, y, half, thick, to, flat = 3.4) => { const c = line(off, y), pts = Array.from({ length: 64 }, (_, i) => c.getPointAt(i / 64)); put(to, band(pts, half, { thick, closed: true, mid: [0.22, 0.94, 0], seg: 140, round: 16, flat })); return c; }, M = V(0.22, 0.94, 0);
  const low = ring(0.031, -0.034, 0.021, 0.017, look === "sunset" ? "shell" : "plain"), up = ring(0.0165, 0.002, 0.02, 0.012, look === "sunset" ? "plain" : "shell"); if (look === "jelly") { const c = line(0.0165, 0.002); put("under", band(Array.from({ length: 64 }, (_, i) => c.getPointAt(i / 64)), 0.016, { thick: 0.006, closed: true, mid: M.toArray(), seg: 120, round: 10 })); }
  const at = (c, k, out, y = 0) => { const p = c.getPointAt(((k % 1) + 1) % 1), n = p.clone().sub(M).setY(0).normalize(); return { p: p.clone().addScaledVector(n, out).add(V(0, y, 0)), n }; }, all = (c, out, y, a, b) => tube(Array.from({ length: 72 }, (_, i) => at(c, i / 72, out, y).p), { closed: true, a, b, mid: M.toArray(), seg: 150, round: 7 });
  if (look === "sunset") for (const s of K.shell) s.tint = () => dusk(0.55);
  if (look === "wave") put("line", all(low, 0.0172, 0.0, 0.0028, 0.0046), all(up, 0.0118, 0.011, 0.0024, 0.0036));
  let front = 0; for (let i = 0; i < 400; i++) if (low.getPointAt(i / 400).x > low.getPointAt(front).x) front = i / 400;
  if (look === "jelly") for (let i = 0; i < 26; i++) { const q = at(low, front + i / 26, 0.0165), r = i ? 0.0105 : 0.018; put("pearls", moved(cushion((k) => [r * Math.cos(k * TAU), r * Math.sin(k * TAU)], r * 0.95, { around: 22, rings: 5 }), standing(q.p, q.n))); }
  if (look === "sunset") for (const [k, name, size] of [[0, "round", 0.085], [0.055, "white", 0.06], [-0.055, "white", 0.06]]) { const q = at(low, front + k, 0.0185), f = standing(q.p, q.n); put("charms", charm(name, (x, y, o) => ({ p: V(x, y, o - 0.6 * x * x).applyMatrix4(f) }), size, { off: 0.0005, dome: 0.1, n: 10 })); }
  if (look === "wave") { const q = at(low, front, 0.0175), f = standing(q.p, q.n), h = moved(cushion(heartOutline(0.021), 0.01, { around: 40, rings: 5 }), f); h.tint = () => HOT; put("hearts", h); }
  return { marble: 0.3 };
});

// ================================================================ helmet: open in front, a ridge over the crown, discs at the sides, jaw guards, and a sprout with one leaf
item("helmet", "hat", async (look, K, own, name) => {
  const { put, add, button, friend } = K, LIFT = 0.082, RIDGE = 20, mids = V(HEAD.x, HEAD.y, 0), radius = (d) => 1 / Math.hypot(d.x / HEAD.r[0], d.y / HEAD.r[1], d.z / HEAD.r[2]), spot = (d, off = 0) => mids.clone().addScaledVector(d, radius(d) + off);
  // The opening for the face, from the chin up the right side and over the brow: [side, high].
  const BROW = [[0, 25.5], [8, 26], [16, 29], [26, 32], [38, 31.5], [50, 26], [60, 15], [65.5, 1], [66, -14], [64, -27], [62, -44]], BACK = -43;
  const browAt = (s) => { let i = 1; while (i < BROW.length - 1 && BROW[i][0] < s) i++; return lerp(BROW[i - 1][1], BROW[i][1], clamp((s - BROW[i - 1][0]) / (BROW[i][0] - BROW[i - 1][0]))); };
  const frontOf = (l) => { let f = 10; for (let k = 0; k < 60; k++) { const d = crownWay(l, f), s = Math.abs(Math.atan2(d.z, d.x)) * DEG, h = Math.asin(d.y) * DEG; if (h >= browAt(s)) break; f += 0.5; } return f; }, backOf = 180 - BACK;
  // Both sides: large caps, each laid flat round its ear, so that the pattern hardly stretches.
  for (const m of [1, -1]) {
    const on = onHeadAt(m * 100, 6, LIFT - 0.045), run = (list) => list.map(([s, h]) => on.flat(headWay(m * s, h))), edge = [...run(BROW.filter(([s]) => s > 21)), ...run([[70, BACK - 1.5], [80, BACK], [95, BACK], [110, BACK], [125, BACK], [140, BACK], [155, BACK], [162, BACK]]), ...Array.from({ length: 26 }, (_, i) => on.flat(crownWay(m * (RIDGE - 2.5), lerp(backOf - 1, frontOf(RIDGE) + 0.5, i / 25))))];
    const ordered = m > 0 ? edge : edge.slice().reverse(), loop = traced(ordered), o = { thick: 0.045, edge: 0.02, sink: 0.004, n: 128, inner: 14, centre: on.flat(headWay(m * 100, 29)) /* from there the whole edge can be seen, so that nothing folds over */ }, s = plate(on, loop, o); s.shift = [0.2, 0.3 + 0.4 * (m > 0)]; if (look === "sunset") s.tint = (p) => dusk(clamp((p.y - 1.0) / 1.0)); put("shell", s);
  }
  // The ridge between them, a little higher.
  { const f0 = frontOf(0), prof = (x) => 0.0135 * Math.sqrt(1 - (1 - clamp((1 - Math.abs(x)) / 0.12)) ** 2), s = panel((u, v) => { const x = 2 * u - 1, k = Math.sign(x) * (1 - (1 - Math.abs(x)) ** 1.6), l = RIDGE * k, a = lerp(frontOf(Math.abs(l)), f0, 0), f = lerp(a, backOf, v), e = smooth(0, 0.02, v) * smooth(1, 0.98, v); return spot(crownWay(l, f), LIFT - 0.004 + (0.004 + prof(k)) * lerp(0.3, 1, e)); }, 20, 64, { facing: () => mids }); s.shift = [0.6, 0.1]; if (look === "sunset") s.tint = (p) => dusk(clamp((p.y - 1.0) / 1.0)); put("shell", s); }
  const wire = (f, n, more) => tube(Array.from({ length: n }, (_, i) => f(i / (n - 1))), { mid: mids.toArray(), seg: Math.round(n * 1.6), round: 8, ...more });
  for (const m of [1, -1]) { if (look === "wave") put("line", wire((k) => spot(crownWay(m * (RIDGE + 0.6), lerp(frontOf(RIDGE) + 2, backOf - 3, k)), LIFT + 0.0035), 60, { a: 0.0028, b: 0.0042 })); if (look === "jelly") put("plain", wire((k) => spot(crownWay(m * RIDGE, lerp(frontOf(RIDGE), backOf, k)), LIFT + 0.006), 60, { a: 0.0105, b: 0.0095 }));
    if (look === "sunset") for (const [l, w, to] of [[4.2, 0.0165, "cream"], [8.4, 0.0165, m > 0 ? "aqua" : "pink"], [12.6, 0.0165, "cream"]]) K.stripes[to].push(wire((k) => spot(crownWay(m * l, lerp(frontOf(l) + 2.5, backOf - 3, k)), LIFT + 0.0142), 60, { a: 0.0022, b: w, flat: 3.4, round: 10 }));
    // Raised strips beside the ridge; the sunset helmet has its flowers there.
    if (look !== "sunset") { const f0 = 44, f1 = 150, on = onHeadAt(m * 90, 50, LIFT), capsule = [...Array.from({ length: 22 }, (_, i) => [1, i / 21]), ...Array.from({ length: 22 }, (_, i) => [-1, 1 - i / 21])].map(([e, k]) => { const f = lerp(f0, f1, (1 - Math.cos(Math.PI * k)) / 2), room = Math.min(f - f0, f1 - f); return on.flat(crownWay(m * (25.9 - e * 2.3 * Math.sqrt(clamp(1 - (1 - clamp(room / 2.4)) ** 2))), f)); }).filter((_, i) => i !== 22 && i !== 43), loop = traced(capsule); add(on, loop, { role: "plain", thick: 0.0085, edge: 0.012, n: 96, line: false }); } }
  // The rope round the opening and along the lower edge.
  const face = [...BROW.slice(1).reverse().map(([s, h]) => [-s, h]), ...BROW], open = new THREE.CatmullRomCurve3(face.map(([s, h]) => spot(headWay(s, h), LIFT - 0.014)), false, "centripetal"), under = Array.from({ length: 60 }, (_, i) => { const s = lerp(62, 298, i / 59); return spot(headWay(s, lerp(-44, BACK, smooth(0, 6, Math.min(i, 59 - i)))), LIFT - 0.014); });
  const rope = [...open.getSpacedPoints(110).slice(0, -1), ...under.slice(0, -1)]; put("plain", tube(rope, { closed: true, a: 0.026, b: 0.0175, mid: mids.toArray(), seg: 300, round: 14, flat: 2.6 })); if (look === "wave") put("line", tube(rope.map((p) => { const d = p.clone().sub(mids).normalize(); return p.clone().addScaledVector(d, 0.0262); }), { closed: true, a: 0.0032, b: 0.0052, mid: mids.toArray(), seg: 300, round: 7 }));
  // Jaw guards, the plates above the discs, and the discs.
  for (const m of [1, -1]) {
    const J = onHeadAt(m * 66, -28, LIFT - 0.03), jaw = traced([[97, -15], [84, -11], [70, -13], [60, -18], [49, -23], [38, -29], [31, -35], [30, -43], [37, -49], [52, -50], [70, -49], [86, -46], [97, -40], [101, -27]].map(([s, h]) => J.flat(headWay(m * s, h)))); add(J, m > 0 ? jaw : (t) => jaw(1 - t), { role: "plain", thick: 0.05, edge: 0.024, sink: 0.035, n: 96, inner: 7 });
    const inset = traced([[88, -20], [72, -20], [60, -26], [48, -31], [42, -37], [46, -43], [62, -44.5], [80, -43], [90, -37], [93, -28]].map(([s, h]) => J.flat(headWay(m * s, h)))); add(J, m > 0 ? inset : (t) => inset(1 - t), { base: 0.047, thick: 0.013, edge: 0.014, n: 84, inner: 6 });
    const E = onHeadAt(m * 101, 27, LIFT), ear = outline([[-0.1, -0.13], [0.1, -0.13], [0.118, 0.06], [0.06, 0.155], [-0.06, 0.155], [-0.118, 0.06]], 0.24), top = add(E, ear, { thick: 0.013, edge: 0.016, n: 72 }); friend("pearls", top, 0.11, { at: [0, 0.03], off: -0.008 }); void top;
    const D = onHeadAt(m * 101, -7, LIFT), q = D(0, 0, 0.004); button({ p: q.p, n: q.n }, 0.128, 0.062);
    if (look === "jelly") { const F = onHeadAt(m * 54, 43, 0.066); friend(m > 0 ? "clownfish" : "bluefish", F, 0.27, { off: 0, dome: 0.04 }); const G = onHeadAt(m * 134, 14, 0.066); friend(m > 0 ? "bluefish" : "clownfish", G, 0.34, { off: 0, dome: 0.04, flip: true }); const Q = onHeadAt(m * 137, -24, 0.066); friend(m > 0 ? "shell" : "seahorse", Q, m > 0 ? 0.19 : 0.23, { off: 0, dome: 0.04 }); if (m > 0) { friend("starfish", onHeadAt(180, -4, 0.066), 0.25, { off: 0, dome: 0.04 }); friend("pearls", onHeadAt(180, 34, 0.066), 0.18, { off: 0, dome: 0.04 }); } }
    if (look === "sunset") { const F = onHeadAt(m * 51, 47, LIFT); friend(m > 0 ? "yellow" : "pink", F, 0.33, { off: 0.003, flip: m < 0, dome: 0.04, n: 16 }); const G = onHeadAt(m * 146, 14, LIFT); friend(m > 0 ? "pink" : "coral", G, 0.36, { off: 0.003, flip: m < 0, dome: 0.04, n: 16 }); }
  }
  // The sprout stands behind the antennas; its leaf leans to the left paw.
  const F0 = 112, foot = spot(crownWay(0, F0), LIFT + 0.002), way = crownWay(0, F0), stem = new THREE.CatmullRomCurve3([foot.clone().addScaledVector(way, -0.02), foot.clone().addScaledVector(way, 0.05), foot.clone().add(V(-0.03, 0.125, -0.012)), foot.clone().add(V(-0.034, 0.185, -0.036))], false, "centripetal");
  const sprout = tube(stem.getSpacedPoints(14), { a: (t) => lerp(0.085, 0.017, smooth(0, 0.62, t) ** 0.62), b: (t) => lerp(0.085, 0.017, smooth(0, 0.62, t) ** 0.62), seg: 30, round: 18 }), rib = new THREE.CatmullRomCurve3([[0, 0, 0], [-0.006, 0.12, -0.055], [-0.016, 0.265, -0.105], [-0.034, 0.42, -0.14]].map(([x, y, z]) => stem.getPointAt(0.97).add(V(x, y, z))), false, "centripetal"), wide = (v) => 0.112 * Math.sin(Math.PI * clamp(v * 0.985 + 0.015) ** 0.8) ** 0.85 + 0.004 * (1 - v);
  const across = V(0.7, 0.33, 0.63).normalize(), blade = (x, v, o) => { const p = rib.getPointAt(clamp(v)), T = rib.getTangentAt(clamp(v)), S = across.clone().addScaledVector(T, -across.dot(T)).normalize(), N = S.clone().cross(T).normalize(); if (N.y < 0) N.negate(); return { p: p.addScaledVector(S, x * wide(v)).addScaledVector(N, o + 0.32 * Math.abs(x) ** 1.4 * wide(v) - 0.003 * Math.cos(v * 38 - 5 * Math.abs(x)) * smooth(0.06, 0.2, Math.abs(x)) * (1 - Math.abs(x))), n: N }; };
  const leaf = panel((u, v) => { const w = u * TAU, x = Math.cos(w); return blade(x, v, 0.0085 * Math.sin(w) * Math.sqrt(wide(v) / 0.09)).p; }, 32, 34, { facing: (p) => { const k = clamp((p.y - rib.getPointAt(0).y) / 0.43); return rib.getPointAt(k); } });
  const vein = (sign) => tube(Array.from({ length: 20 }, (_, i) => blade(0, lerp(0.0, 0.93, i / 19), sign * 0.0088).p), { a: (t) => lerp(0.0062, 0.0022, t), seg: 34, round: 7 }), GREEN = { wave: [ink("#17d79c"), ink("#6dffd0")], jelly: [ink("#6fe9cf"), ink("#c8fff0")], sunset: [ink("#2fae5b"), ink("#8fe07a")] }[look]; leaf.tint = (p, u, v) => mix(GREEN[0], GREEN[1], clamp(0.25 + 0.5 * v + 0.25 * Math.abs(Math.cos(u * TAU))));
  const veins = [vein(1), vein(-1)]; for (const v of veins) v.tint = () => (look === "wave" ? ink("#d9fff2") : look === "jelly" ? PEARL : ink("#c9f59b")); sprout.tint = () => (look === "wave" ? PEARL : look === "jelly" ? ink("#9df0dc") : LEAF);
  own.swing = { name: "Swing", parts: /_Swing/, chains: [{ name: "Leaf", line: [foot.clone(), stem.getPointAt(0.6), stem.getPointAt(1), rib.getPointAt(0.5), rib.getPointAt(1)], settings: { inward: 0, damping: 4, boost: 0.8, gravity: 2, maxAngle: 0.3, stiffness: 40, breeze: 1 } }], hold: (p) => [[0, smooth(foot.y + 0.03, foot.y + 0.14, p.y)]] };
  const extra = { [`${name}_SwingLeaf`]: { rough: 0.16, coat: 0.7, shine: 2, glow: look === "wave" ? 0.06 : 0, foil: { shift: 0.2, shine: 0.6 }, art: smoothArt, shapes: [sprout, leaf, ...veins] } };
  if (look === "sunset") { const on = (x, y, o = 0) => { const q = blade(clamp(x / 0.09, -1, 1), clamp(0.46 + y / 0.36), 0.012 + o); return q; }, f = charm("round", on, 0.105, { off: 0, dome: 0.05 }); const art = await charmsOf("sunset", ["round"], 256), [u0, v0, w, h] = art.place.round; for (let i = 0; i < f.uv.length; i += 2) { f.uv[i] = u0 + w * clamp(f.pat[i], 0.002, 0.998); f.uv[i + 1] = v0 + h * clamp(f.pat[i + 1], 0.002, 0.998); } extra[`${name}_SwingFlower`] = { rough: 0.22, coat: 0.5, shine: 1.8, art, shapes: [f] }; }
  return { marble: 0.95, jelly: { foil: { shift: 0.3, shine: 0.9, clear: [0.17, 0.72] }, glitter: { across: 20, down: 20, share: 0.4 } }, extra };
});

await makeItems(ITEMS);
