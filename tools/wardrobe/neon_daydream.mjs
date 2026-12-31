// The Neon Daydream armour as loose items, after the user's own model (Neon_Daydream.blend) and the three drawings they chose, in three looks. Run in the repo root:
//
//   node tools/wardrobe/neon_daydream.mjs [dream-cloud-top dream-candy-hair ...] [--out <folder>]
//
//   dream-cloud-...   Cloud Dream: a sleeping moon in the clouds over the whole chest, pearl armour, quilted satin with padded clouds and stars
//   dream-candy-...   Glass Candy: clear armour with thick pink edges, gummy hearts, stars and clouds in it, clear vinyl
//   dream-neon-...    Neon Signs: smooth lilac armour with glowing signs of bent glass tubes, lilac satin foil with lemon piping
//
// Each look has a cropped top with a big chest and back plate, shorts with a wide waistband, wide shoulder pads, arm guards with wrist cuffs and gloves, a neck guard,
// shin guards with knee caps, shoes and long hair. The shapes are the same in all three (plate_shapes.mjs), the materials and the things on them differ
// (daydream_shapes.mjs). The pictures were drawn for this outfit (art/wardrobe_prints/neon-daydream). Afterwards: measure_room.mjs, fit.mjs and publish.mjs.
import "../character/control_rig/quiet.mjs";
import { C, DEG, HEAD, TAU, band, clad, clamp, cord, even, fabric, gelPrint, headAt, lerp, light, makeItems, neckline, panel, stays, torso } from "./outfit_kit.mjs";
import { SIGNS, cloudOutline, inlay, haloLight, laidOn, lit, litField, litGlass, poolLight, pureGlass, sign, sweetOn } from "./daydream_shapes.mjs";
import { snugShorts } from "./draped_shapes.mjs";
import { SLEEVE, deg, evenly, onCloth, side, surf, swinging } from "./foil_shapes.mjs";
import { closedUp, outline, plate, rim, traced } from "./plate_shapes.mjs";
import { smoothArt, tinted } from "./sewn_shapes.mjs";
import { THREE, V, cushion, ink, mix, moved, sheet, smooth, starOutline, tube } from "./soft_shapes.mjs";

const OUT = "neon-daydream/", SURF = "neon-surf-guardian/", RIB = "floating-bubblegum/rib.webp";
const WHITE = [1, 1, 1], PEARL = ink("#fbf3ff"), HOT = ink("#ff3f9f"), PINK = ink("#ff93cb"), LILAC = ink("#c79bf2"), FLOOR = ink("#cfa3d6"), LEMON = ink("#ffe552");

// ---- materials
const FULL = { high: 0.5, size: 384, dark: 0.35, gloss: 1, quality: 55 };
const pearl = (colour, more = {}) => fabric(`${SURF}pearl.webp`, { wide: 0.3, size: 384, colour, own: 0.3, deep: 0.6, high: 0.0004, quality: 74, bumpy: 192, ...more });
const ribs = (colour, more = {}) => fabric(RIB, { wide: 0.12, size: 384, colour, own: 0, deep: 1, high: 0.005, quality: 78, bumpy: 320, full: { high: 0.7, size: 384, dark: 0.6 }, ...more });
const LACQUER = { rough: 0.2, coat: 0.6, relief: 0.8, shine: 2, foil: { shift: 0.14, shine: 0.55 } }, PAINT = { rough: 0.42, coat: 0.14, relief: 0.8, shine: 0.8, foil: { shift: 0.03, shine: 0.08 } }, SATIN = { rough: 0.38, coat: 0.18, sheen: 0.3, sheenColor: "#fff0fa", shine: 1.4 }, KNIT = { rough: 0.85, sheen: 0.45, sheenColor: "#fff2fb" }, GLASS = { rough: 0.1, coat: 0.7, shine: 2.4 };
const CLEAR = { rough: 0.09, coat: 0.7, relief: 0.6, shine: 2.6, foil: { shift: 0.35, shine: 0.95, clear: [0.05, 0.42] }, glitter: { across: 22, down: 22, share: 0.55, bright: 0.95, round: 1 } };
const VINYL = { rough: 0.16, coat: 0.5, relief: 1.1, shine: 2, foil: { shift: 0.22, shine: 0.6, clear: [0.84, 0.97] } };
const LIT = { rough: 0.3, coat: 0.3, glow: 0.8, art: await litGlass() }, HALO = { rough: 0.5, solid: 1, glow: 0.75 };
const NEON = { rough: 0.3, neon: { part: "tube" }, art: await pureGlass() }, AIR = { rough: 0.5, solid: 1, neon: { part: "air", strong: 0.5 }, art: await pureGlass(0.5) }, POOL = { rough: 0.5, solid: 1, neon: { part: "pool", strong: 1 }, art: await poolLight() }; // light of its own: components/snow360Neon.js
const steps = (list) => (k) => { const x = clamp(k) * (list.length - 1), i = Math.min(list.length - 2, Math.floor(x)); return mix(list[i], list[i + 1], smooth(0, 1, x - i)); };
const LOOKS = {
  cloud: { name: "DreamCloud", trim: PINK, plain: PEARL, hair: steps(["#ff86c4", "#fb93d1", "#cd9ff4", "#9db0fa", "#80dfec"].map(ink)), streaks: [] },
  candy: { name: "DreamCandy", trim: HOT, plain: ink("#ff9bd2"), hair: steps(["#78e8b8", "#72e2de", "#96b5fa", "#f48bdc", "#ff69be"].map(ink)), streaks: [] },
  neon: { name: "DreamNeon", trim: LEMON, plain: LILAC, hair: steps(["#ff4fae", "#ff59b4", "#ff69bd"].map(ink)), streaks: ["#fff08c", "#96eaf5", "#cfb2ff"].map(ink) },
};

/** Collects the shapes of one item by what they are made of; the look decides which edges and little things they get. */
function pieces(look) {
  const K = { cloth: [], knit: [], trim: [], floor: [], shell: [], front: [], back: [], sky: [], plain: [], gel: [], tubes: [], halos: [], clips: [], airs: [], pools: [], gummies: [], faces: [], fluff: [], gold: [], cords: [], rib: [], frame: null, count: 3 }, L = LOOKS[look];
  const put = (to, ...s) => { for (const x of s.flat(9)) K[to].push(K.frame ? moved(x, K.frame) : x); return s.flat(9); };
  /** Lines of light on a surface. */
  const glow = (on, lines, size = 1, o = {}) => { const { tubes, halos, clips, airs, pools } = sign(on, lines, size, o); put("tubes", tubes); put("airs", airs); put("pools", pools); if (o.halo !== 0) put("halos", halos); if (o.ends) put("clips", clips); };
  /** The thick edge of a piece: pink satin on the clouds, clear pink candy, lemon braid on the foil. line: points; mid: a place inside. */
  const piping = (line, r, { colour = L.trim, mid = [C, 0.8, 0], closed = true, seg = 150, b = r } = {}) => put(look === "cloud" ? "trim" : look === "candy" ? "gel" : "knit", tinted([tube(line, { closed, a: r, b, mid, seg, round: 11, ridge: look === "neon" ? (t, w) => 0.07 * Math.sin(t * seg * 1.6 + w * TAU) : undefined })], colour));
  /** The edge of a plate, with a line of light inside it on the clouds. */
  const edgeOf = (on, loop, { thick = 0.014, edge = 0.014, base = 0, centre, n = 72, r, inset } = {}) => {
    if (look === "neon") return;
    const w = r || (look === "cloud" ? 0.0098 : 0.0118), o = { centre, n, far: 0.002, off: base + thick * 0.5, a: Math.max(w, thick * 0.52), b: w, round: 10 }; put(look === "cloud" ? "trim" : "gel", tinted([rim(on, loop, o)], L.trim));
    if (look === "cloud") put("tubes", lit(rim(on, loop, { centre, n, far: inset || edge * 1.25, off: base + thick + 0.0014, a: 0.0032, b: 0.0042 }), "all", { turns: 2, from: 0.3 }));
  };
  /** A plate with its edge. place(x, y): where its points lie on a big picture. Returns its upper side, and .low: its floor, on which the sweets lie. */
  const add = (on, loop, { role = "shell", line = true, place, tint, ...o } = {}) => {
    const glass = look === "candy" && role === "shell", thick = (o.thick ?? 0.014) + (glass ? 0.013 : 0), k = K.count++, shift = [(k * 0.377) % 1, (k * 0.619) % 1], all = { ...o, thick, calm: true };
    const s = plate(on, loop, all); s.shift = shift; if (tint) s.tint = () => tint; if (place) for (let i = 0; i < s.uv.length; i += 2) s.uv.set(place(s.uv[i], s.uv[i + 1]), i);
    put(role, s); if (glass) { const f = plate(on, loop, { ...all, thick: thick * 0.2, crown: 0 }); f.shift = shift; put("floor", f); }
    if (line) edgeOf(on, loop, all); const base = o.base || 0;
    return Object.assign((x, y, off = 0) => on(x, y, base + thick + off), { low: (x, y, off = 0) => on(x, y, base + thick * 0.2 + off), thick });
  };
  /** Gummy sweets on the floor of a glass plate: [kind, x, y, size, { colour, face, turn, out: on top of the glass, where no glitter covers it }]. */
  const sweets = (top, list) => { if (look === "candy") for (const [kind, x, y, r, { turn = 0, high, out, ...o } = {}] of list) { const g = sweetOn(out ? top : top.low, kind, r, high ?? Math.min(top.thick * 0.72, r * 0.55), { at: [x, y], turn, off: 0.001, ...o }); put("gummies", g.sweet); put("faces", g.face); } };
  const neon = (top, name, size, o) => { if (look === "neon") glow(top, SIGNS[name], size, { ends: true, shine: Math.min(0.034, 0.2 * size), ...o }); /* small signs shine less far */ };
  /** Things sewn on: a padded cloud of white fluff, a padded golden star, a pearl. */
  const sewn = (on, kind, r, { at, turn = 0, face, up, colour } = {}) => {
    if (kind === "cloud") { const s = cushion(cloudOutline(r), r * 0.42, { around: face ? 60 : 44, rings: face ? 8 : 5, back: 0.3 }); s.keep = Boolean(face); s.tint = (p) => mix(ink("#e9d3f2"), WHITE, smooth(-0.5 * r, 0.25 * r, p.y)); const letters = face ? inlay(s, cloudOutline(r), "cloud", face, r, r * 0.42, { up, around: 60, rings: 8 }) : []; put("fluff", laidOn(on, s, { at, turn, off: 0.001 })); put("faces", letters.map((f) => laidOn(on, f, { at, turn, off: 0.001 }))); }
    if (kind === "star") put("gold", laidOn(on, tinted([cushion(starOutline(r, 0.54, 0.22), r * 0.42, { around: 40, rings: 4, back: 0.3 })], colour || ink("#ffd45e"))[0], { at, turn, off: 0.001 }));
    if (kind === "pearl") put("plain", laidOn(on, cushion((t) => [r * Math.cos(t * TAU), r * Math.sin(t * TAU)], r * 0.9, { around: 14, rings: 4, back: 0.2 }), { at, off: 0 }));
  };
  return Object.assign(K, { put, glow, add, edgeOf, piping, sweets, neon, sewn });
}

/** The materials of an item. print: { front, back } big pictures; soft: how large the fabric's pattern is. */
async function dress(look, name, K, { print = {}, soft = {}, plain, wide = 0.42 } = {}) {
  const L = LOOKS[look], M = {}, set = (part, shapes, art, more) => { if (shapes.length) M[`${name}_${part}`] = { art, shapes, ...more }; }, laid = (art, list, o) => { for (const s of clad(art, list, o)) if (s.shift) for (let i = 0; i < s.uv.length; i += 2) { s.uv[i] += s.shift[0]; s.uv[i + 1] += s.shift[1]; } return list; };
  if (K.cloth.length) {
    if (look === "cloud") { const art = await fabric(`${OUT}quilt-plain.webp`, { wide: 0.37, size: 640, own: 1, deep: 0.62, high: 0.006, colour: ink("#b7b3f3"), quality: 80, bumpy: 512, bumpQuality: 62, full: { high: 0.8, size: 448, dark: 0.35, quality: 58 }, ...soft }); set("Quilt", light(laid(art, K.cloth), 0.7, 0.003), art, { rough: 0.45, sheen: 0.35, sheenColor: "#f4f0ff", shine: 1.6, relief: 1 }); }
    if (look === "candy") { const art = await fabric(`${OUT}vinyl.webp`, { wide: 0.5, size: 768, own: 1, deep: 1.25, high: 0.006, quality: 78, bumpy: 512, bumpQuality: 60, full: { ...FULL, high: 0.4 }, ...soft }); for (const c of K.cloth) c.tint ||= () => ink("#e2c3e8"); set("Vinyl", light(laid(art, K.cloth), 0.75, 0.003), art, VINYL); }
    if (look === "neon") { const art = await fabric(`${OUT}lilac-foil.webp`, { wide: 0.52, size: 768, own: 1, deep: 0.9, high: 0.006, quality: 78, bumpy: 512, bumpQuality: 60, full: { ...FULL, high: 0.45, dark: 0.3 }, ...soft }); set("Foil", light(laid(art, K.cloth), 0.7, 0.003), art, { rough: 0.3, coat: 0.25, relief: 1, shine: 1.8, foil: { shift: 0.25, shine: 0.45 } }); }
  }
  if (K.knit.length) { const art = await ribs(WHITE, { size: 256, bumpy: 256, deep: 0.55, full: { high: 0.55, size: 256, dark: 0.25 } }); set("Knit", light(laid(art, K.knit, { turn: true }), 0.6, 0.004), art, KNIT); }
  if (K.rib.length) { const art = await ribs(WHITE, { size: 256, bumpy: 256, deep: 0.7, wide: 0.1, full: { high: 0.6, size: 256, dark: 0.35 } }); set("Rib", light(laid(art, K.rib), 0.7, 0.003), art, KNIT); }
  set("Trim", light(K.trim, 0.65, 0.004), smoothArt, SATIN);
  if (K.front.length) set("Moon", light(K.front, 0.8, 0.002, true), print.front, PAINT);
  if (K.back.length) set("Sunset", light(K.back, 0.8, 0.002, true), print.back, PAINT);
  if (K.sky.length) set("Clouds", light(K.sky, 0.75, 0.003), await gelPrint(`${OUT}puffs.webp`, { tile: 0.42, size: 832, threads: 0.0002, bright: 0.68, rich: 1.1, quality: 80, bumpy: 256, dark: 0.1 }), PAINT);
  if (K.shell.length && look === "neon") { const art = await pearl(WHITE, { deep: 0.35 }); for (const s of K.shell) s.tint ||= () => LILAC; set("Acrylic", light(laid(art, K.shell), 0.75, 0.003), art, { ...LACQUER, rough: 0.24, coat: 0.45, foil: { shift: 0.05, shine: 0.3 } }); }
  if (look === "candy" && K.shell.length) {
    const film = await fabric(`${OUT}vinyl.webp`, { wide, size: 640, own: 1, deep: 1.2, high: 0.002, quality: 76, bumpy: 384, bumpQuality: 60 });
    set("Glass", light(laid(film, K.shell), 0.75, 0.003), film, CLEAR); for (const s of K.floor) s.tint ||= () => FLOOR; set("Floor", light(laid(film, K.floor), 0.6, 0.004), film, { rough: 0.3, coat: 0.4, shine: 1.5, foil: { shift: 0.2, shine: 0.35 } });
  }
  if (K.plain.length) { const art = await pearl(plain || (look === "neon" ? WHITE : L.plain)); if (look === "neon" && !plain) for (const s of K.plain) s.tint ||= () => LILAC; set("Pearl", light(laid(art, K.plain), 0.6, 0.004), art, LACQUER); }
  set("Gel", light(K.gel, 0.65, 0.004), smoothArt, { ...GLASS, glow: 0.12, foil: { shift: 0.08, shine: 0.6 } });
  { const lamp = look === "neon" ? NEON : LIT; set("Light", light(K.tubes, 0.7, 0.003), lamp.art, lamp); } set("Air", light(K.airs, 0.7, 0.003), AIR.art, AIR); set("Pool", K.pools, POOL.art, POOL); if (K.halos.length) set("Glow", K.halos, await haloLight(look === "neon" ? 1 : 0.6), HALO);
  set("Holders", tinted(K.clips, ink("#e9e2f6")), smoothArt, { rough: 0.25, coat: 0.5, metal: 0.6, glow: 0.1 });
  set("Sweets", thin(K.gummies, 0.5, 0.0012), smoothArt, { rough: 0.2, coat: 0.55, shine: 1.7, glow: 0.08, foil: { shift: 0.05, shine: 0.4 } });
  if (K.fluff.length) { const art = await fabric("durian-candy/fleece.webp", { wide: 0.16, size: 320, colour: WHITE, own: 0, deep: 0.5, high: 0.006, quality: 74, bumpy: 256, full: { high: 0.6, size: 256, dark: 0.35 } }); set("Fluff", thin(clad(art, K.fluff), 0.6, 0.003), art, { rough: 0.95, sheen: 0.6, sheenColor: "#ffffff", glow: 0.12 }); }
  set("Gold", light(K.gold, 0.6, 0.003), smoothArt, { rough: 0.32, coat: 0.35, shine: 1.8, glow: 0.1, foil: { shift: 0.03, shine: 0.5 } });
  if (K.cords.length) { const art = await ribs(WHITE, { wide: 0.06, size: 192, bumpy: 192, deep: 0.5 }); set("Cords", light(laid(art, K.cords), 0.6, 0.003), art, { ...KNIT, glow: 0.06 }); }
  set("Smiles", K.faces, smoothArt, { rough: 0.7 });
  return M;
}

const ITEMS = {};
/** One item in all three looks: make(look, K, item) fills K and may return more for dress(). */
function item(id, slot, make, more = {}) {
  for (const look of Object.keys(LOOKS)) { const name = `${LOOKS[look].name}${id[0].toUpperCase()}${id.slice(1).replace(/-(.)/g, (_, c) => c.toUpperCase())}`; ITEMS[`dream-${look}-${id}`] = { slot, node: name, ...more, async make() { const K = pieces(look), o = await make(look, K, this, name); return { ...(await dress(look, name, K, o)), ...o?.extra }; } }; }
}
/** A line given for one side, mirrored to the other: a closed outline from the top down and up again. */
const twoSided = (half) => [...half, ...half.filter(([x]) => x !== 0).reverse().map(([x, y]) => [-x, y])];
/** A round shape with full corners. */
const egg = (w, up, down, full = 2.5, n = 64) => traced(Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU, c = Math.cos(a), s = Math.sin(a), e = 2 / full; return [w * Math.sign(c) * Math.abs(c) ** e, (s > 0 ? up : down) * Math.sign(s) * Math.abs(s) ** e]; }));
const bounced = (k) => { const x = Math.abs(k) % 2; return x > 1 ? 2 - x : x; };
/** Turns the inside of a sheet out. */
const turned = (s) => { const ix = s.g.index.array, N = s.g.attributes.normal.array; for (let i = 0; i < ix.length; i += 3) [ix[i + 1], ix[i + 2]] = [ix[i + 2], ix[i + 1]]; for (let i = 0; i < N.length; i++) N[i] *= -1; return s; };

/** Like light(), but sweets and clouds with a face keep all their points: they share those along the letters with them. */
const thin = (shapes, share, error) => { light(shapes.filter((s) => !s.keep), share, error); return shapes; };
// ================================================================ the top: short puffy sleeves, one big chest plate with the picture all over it, a back plate
item("top", "top", async (look, K, own) => {
  const { put, add, piping, sweets, neon, glow } = K, L = LOOKS[look];
  const hem = (d) => (look === "cloud" ? lerp(0.664, 0.63, smooth(8, 42, d)) : look === "candy" ? lerp(0.652, 0.63, smooth(8, 55, d)) : 0.63); // it swings up in front
  const neck = (d) => { const E = [[0, 0.918], [26, 0.93], [47, 0.955], [67, 0.976], [82, 0.98], [98, 0.976], [113, 0.966], [126, 0.952], [147, 0.935], [180, 0.926]]; let i = 1; while (i < E.length - 1 && E[i][0] < d) i++; return lerp(E[i - 1][1], E[i][1], smooth(E[i - 1][0], E[i][0], d)); };
  const fold = (t, y) => (look === "cloud" ? 0 : 0.0034 * Math.sin(9 * t + 9 * y) * Math.sin(30 * y + 2 * Math.sin(3 * t)) + 0.0025 * Math.sin(26 * t) * smooth(0.7, 0.645, y)), skinOf = (t, y, o = 0) => torso(Math.max(y, 0.62), t, 0.0135 + fold(t, y) + o), trunk = panel((u, v) => { const t = lerp(-Math.PI, Math.PI, u); return skinOf(t, lerp(neck(side(t)), hem(side(t)), v)).p; }, 110, 30);
  put("cloth", trunk); const ringAt = (y, o, n = 100) => Array.from({ length: n }, (_, i) => { const t = (i / n) * TAU; return torso(y(side(t)), t, o).p; });
  piping(ringAt(neck, 0.0135, 80), 0.0088, { seg: 130 }); piping(ringAt(hem, 0.0185), look === "neon" ? 0.0112 : 0.0118, { seg: 190 });
  const sleeves = [];
  for (const m of [1, -1]) {
    const { put: arm, mid, a, d } = SLEEVE[m], axis = (t) => a.clone().addScaledVector(d, t).toArray(), END = 0.092, puff = (t, q) => 0.0125 + 0.027 * Math.sqrt(Math.max(0, 1 - ((t - 0.034) / 0.062) ** 2)) + (look === "cloud" ? 0 : 0.003 * Math.sin(12 * q)) * smooth(0.03, 0.07, t) - 0.034 * smooth(-0.075, -0.125, t);
    sleeves.push(...put("cloth", evenly(panel((u, v) => arm(lerp(-0.125, END, v), u * TAU, puff(lerp(-0.125, END, v), u * TAU)), 64, 34, { facing: mid }), (u, v) => [u * (look === "cloud" ? 0.9 : 1), -lerp(-0.125, END, v)]))); // whole repeats of the fabric round the arm, without a seam
    sleeves.push(...piping(Array.from({ length: 48 }, (_, i) => arm(END, (i / 48) * TAU, 0.0145)), 0.0108, { mid: axis(END), seg: 90 }));
    if (look === "neon") { const l = even(Array.from({ length: 48 }, (_, i) => arm(-0.004, (i / 48) * TAU, puff(-0.004, 0) + 0.004)), 1); sleeves.push(...piping(l, 0.008, { mid: axis(0), seg: 90 })); }
  }
  const Y = 0.785, onBody = (d) => onCloth((t, h, o = 0) => torso(clamp(h, 0.625, 0.985), t, 0.0135 + o), deg(d), Y, { reach: 0.5 }), on = onBody(0), onBack = onBody(180), thick = 0.021;
  if (look === "cloud") {
    // One shell from shoulder to shoulder, down to the hem; the moon sleeps in the middle of it.
    const picture = (x0, y0, w, l, r) => (x, y) => { const u = x0 + x / w; return [u < 0 ? bounced(-u / l) * l : u > 1 ? 1 - bounced((u - 1) / r) * r : u, clamp(y0 - (y * 1.5) / w, 0.004, 0.996)]; }; // at the sides only its outermost clouds go on
    add(on, outline(twoSided([[0, 0.145], [0.2, 0.15], [0.33, 0.135], [0.41, 0.06], [0.446, -0.05], [0.446, -0.13], [0.38, -0.156], [0.29, -0.151], [0.15, -0.13], [0, -0.12]]), 0.14), { role: "front", place: picture(0.51, 0.392, 0.56, 0.2, 0.13), thick, edge: 0.018, n: 150, inner: 12, ridge: 0.33, centre: [0, 0] });
    add(onBack, outline(twoSided([[0, 0.15], [0.2, 0.15], [0.32, 0.13], [0.385, 0.05], [0.4, -0.05], [0.392, -0.13], [0.35, -0.152], [0, -0.156]]), 0.14), { role: "back", place: picture(0.5, 0.42, 0.52, 0.3, 0.3), thick, edge: 0.018, n: 130, inner: 10, ridge: 0.3, centre: [0, 0] });
  } else {
    const w = look === "candy" ? 0.375 : 0.4, front = add(on, egg(w, 0.13, look === "candy" ? 0.134 : 0.142, 2.7), { thick, edge: look === "neon" ? 0.026 : 0.018, n: 130, inner: 12, ridge: w - 0.09, centre: [0, 0] }), back = add(onBack, egg(w - 0.05, 0.13, look === "candy" ? 0.138 : 0.142, 2.5), { thick, edge: look === "neon" ? 0.026 : 0.018, n: 120, inner: 10, ridge: w - 0.14, centre: [0, 0] });
    if (look === "neon") {
      const S = 0.31, at = [-0.005, -0.008], HEAD_ = SIGNS.unicorn[2].line, NECK = [...HEAD_, ...SIGNS.unicorn[3].line.slice().reverse().slice(0, 1), [0.02, -0.3], [0.03, -0.05], [-0.03, 0.12], [-0.14, 0.15], [-0.25, 0.16]]; put("pools", litField(front, NECK, "pink", S, { at }));
      neon(front, "unicorn", S, { at, r: 0.0062 }); neon(front, "bow", 0.3, { at: [0.012, -0.108], r: 0.006 });
      neon(back, "planet", 0.25, { at: [0, -0.012], r: 0.0058 }); for (const [x, y, r] of [[0.225, 0.055, 0.074], [0.2, -0.07, 0.066], [-0.225, 0.05, 0.06]]) neon(back, "star", r, { at: [x, y], r: 0.0046 });
    }
    const wings = [[0.08, 0.034, 0.165, 0.42], [0.086, 0.01, 0.16, 0.16], [0.082, -0.016, 0.138, -0.1], [0.072, -0.04, 0.108, -0.36]], Y0 = -0.026;
    sweets(front, [["heart", 0, Y0, 0.108, { face: "dots", high: 0.036, off: 0.005 }], ...wings.flatMap(([x, y, r, a]) => [["wing", x, Y0 + y, r, { turn: a, high: 0.017 }], ["wing", -x, Y0 + y, r, { turn: Math.PI - a, high: 0.017 }]]), ["star", 0.275, 0.055, 0.034], ["star", -0.285, 0.05, 0.03, { colour: "mint", turn: 0.3 }], ["heart", -0.27, -0.07, 0.03, { turn: 0.25 }], ["star", -0.165, -0.082, 0.03], ["star", 0.27, -0.07, 0.032, { colour: "mint" }], ["heart", 0.17, -0.085, 0.026, { turn: -0.2 }], ["ball", 0.2, 0.088, 0.013, { colour: "pearl" }], ["ball", -0.19, 0.085, 0.014, { colour: "mint" }], ["ball", 0.315, -0.012, 0.012, { colour: "pearl" }], ["ball", -0.325, -0.01, 0.013, { colour: "lilac" }], ["ball", 0.222, -0.045, 0.009, { colour: "pearl" }], ["ball", -0.218, -0.05, 0.01, { colour: "pearl" }], ["ball", 0.11, -0.095, 0.01, { colour: "lilac" }], ["ball", -0.105, -0.095, 0.01, { colour: "pearl" }]]);
    sweets(back, [["star", 0, -0.05, 0.086, { face: "joy", high: 0.034 }], ["arm", -0.0945, -0.0095, 0.029, { colour: "star", turn: Math.PI * 0.72, high: 0.02 }], ["arm", 0.0945, -0.0095, 0.029, { colour: "star", turn: Math.PI * 0.28, high: 0.02 }], ["heart", 0.066, 0.052, 0.022, { turn: -0.2 }], ["heart", -0.17, 0.005, 0.042, { turn: 0.2 }], ["heart", 0.17, 0.005, 0.042, { turn: -0.2 }], ["heart", -0.13, -0.09, 0.024, { colour: "pink" }], ["star", 0.14, -0.088, 0.024, { colour: "mint" }], ["star", -0.24, -0.045, 0.024], ["star", 0.245, -0.04, 0.024], ["star", 0, 0.075, 0.03, { colour: "mint" }], ["ball", 0.128, 0.078, 0.013, { colour: "pearl" }], ["ball", -0.1, 0.07, 0.013, { colour: "lilac" }], ["cloud", 0.23, 0.06, 0.036], ["cloud", -0.23, 0.06, 0.036]]);
  }
  const pulled = (k0) => (p) => V(p.x - C, 0, p.z).normalize().multiplyScalar(k0 * smooth(0.7, 0.64, p.y) * (1 - smooth(0.46, 0.52, Math.abs(p.z))));
  own.morphs = { PantsOn_Fit: pulled(0.018), SkirtOn_Fit: pulled(0.018) };
  const hold = stays([K.cloth, K.knit, K.trim, K.shell, K.front, K.back, K.gel, K.tubes].flat().filter((q) => !sleeves.includes(q)), sleeves); own.rooted = { still: (p) => smooth(0.84, 0.74, p.y) * hold(p) }; // the hem stays with the tummy when an arm is lifted
  void glow; void L;
  return { print: look === "cloud" ? { front: await gelPrint(`${OUT}moon-front.webp`, { tile: 0.56, size: 1152, threads: 0.0002, bright: 0.57, rich: 2, quality: 82, bumpy: 384, dark: 0.1 }), back: await gelPrint(`${OUT}sunset-back.webp`, { tile: 0.52, size: 1024, threads: 0.0002, bright: 0.57, rich: 2, quality: 80, bumpy: 384, dark: 0.1 }) } : {} };
});

// ================================================================ the shorts: a wide waistband of its own, legs cut up in a curve at the sides, big padded things sewn on
item("shorts", "bottom", async (look, K, own) => {
  const { put, piping, sewn } = K, TOP = 0.578, BAND = look === "neon" ? 0.542 : 0.496, H = snugShorts({ TOP, HEM: [0.184, 0.184], room: 0.0165 }), { leg, inside, far, long } = H;
  const WIDE = { cloud: 0.37, candy: 0.5, neon: 0.52 }[look], ALONG = (Math.round(long / WIDE) * WIDE) / long; // a whole number of repeats all round: the pattern meets itself at the back
  const cut = (u) => 0.199 + 0.086 * Math.min(1, 1.7 * Math.sin(Math.PI * clamp(u))) ** 0.8 + 0.12 * Math.exp(-(((u - 0.5) / 0.062) ** 2)), row = (u, v) => H.down(lerp(BAND + 0.006, cut(u), v)); // the legs are cut up in a narrow curve at both sides
  const crease = (m, u, v) => (look === "cloud" ? 0 : 0.0036 * Math.sin(22 * far(u) + 5 * v + 1.5 * Math.sin(9 * v + m)) * Math.sin(9 * v + 2 * Math.sin(6 * far(u))) * smooth(0, 0.12, v) * smooth(1, 0.9, v) + 0.004 * Math.sin(far(u) * 95) * smooth(0.16, 0.0, v)), S = (m, u, v, o = 0) => leg(m, u, v, crease(m, u, v) + o);
  // Any place on them: x to the right as seen from outside, from the middle of the front (or the back), y up.
  const uAt = (x) => { let a = 0, b = 1; for (let i = 0; i < 24; i++) { const c = (a + b) / 2; if (far(c) < x) a = c; else b = c; } return (a + b) / 2; }, spot = (back) => (x, y, o = 0) => { const m = (x > 0 ? 1 : -1) * (back ? 1 : -1), f = back ? long / 2 - Math.abs(x) : Math.abs(x); return leg(m, uAt(Math.max(0.0005, f)), clamp(H.down(y), 0, 0.99), o + (y > BAND ? 0.0135 : 0.002)); }, F = spot(false), B = spot(true), at = (on, x, y) => (a, b, o = 0) => on(x + a, y + b, o);
  for (const m of [1, -1]) {
    put("cloth", evenly(panel((u, v) => S(m, u, row(u, v)).p, 72, 36, { facing: (p) => V(0.23, Math.max(0.32, p.y), m * 0.06) }), (u, v) => [m * far(u) * ALONG, lerp(BAND, cut(u), v)]));
    for (const [a, b] of [[0, 0.5], [0.5, 1]]) put("cloth", panel((u, v) => inside(m, lerp(a, b, u), v).p, 10, 6, { facing: (p) => V(p.x, 0.36, m * 0.5) }));
    piping([...Array.from({ length: 90 }, (_, i) => leg(m, i / 90, row(i / 90, 1), 0.002).p), ...Array.from({ length: 14 }, (_, i) => inside(m, i / 14, 1, 0.002).p)], look === "neon" ? 0.0104 : 0.0112, { mid: [0.23, 0.24, 0.27 * m], seg: 170 });
    // The waistband stands a little further out.
    const wide = evenly(panel((u, v) => leg(m, u, H.down(lerp(TOP, BAND, v)), 0.0115 + 0.005 * Math.sin(Math.PI * v) + (look === "neon" ? 0.0025 * Math.sin(far(u) * 110) : 0)).p, 60, 8, { facing: (p) => V(C, p.y, 0) }), (u, v) => [m * far(u) * ALONG, lerp(TOP, BAND, v)]); put(look === "candy" ? "rib" : "cloth", look === "candy" ? tinted([wide], ink("#cfa6f5")) : wide);
  }
  const round = (y, o, n = 60) => [...Array.from({ length: n }, (_, i) => leg(1, i / n, H.down(y), o).p), ...Array.from({ length: n }, (_, i) => leg(-1, 1 - i / n, H.down(y), o).p)].map((p) => (Math.abs(p.z) < 1e-4 ? p.setZ(0) : p)); piping(even(round(TOP - 0.001, 0.0125), 1), 0.0105, { mid: [C, TOP, 0], seg: 200 }); piping(even(round(BAND, 0.0145), 1), look === "neon" ? 0.0048 : 0.0105, { mid: [C, BAND, 0], seg: 200 });
  if (look === "neon") for (const m of [1, -1]) for (const e of [1, -1]) piping(Array.from({ length: 24 }, (_, i) => { const k = i / 23, u = 0.5 + e * lerp(0.135, 0.085, smooth(0, 1, k)); return S(m, u, H.down(lerp(BAND, cut(u) + 0.006, k)), 0.003).p; }), 0.0078, { mid: [0.23, 0.42, 0], closed: false, seg: 50 });
  if (look === "cloud") {
    for (const [on, k] of [[F, 1], [B, -1]]) {
      for (const [x, y, r] of [[-0.18, 0.546, 0.056], [0.025, 0.541, 0.034], [0.33, 0.546, 0.044]]) sewn(at(on, k * x, y), "cloud", r); for (const [x, y, r, turn] of [[0.165, 0.547, 0.036, 0.15], [-0.36, 0.545, 0.03, -0.2]]) sewn(at(on, k * x, y), "star", r, { turn });
      for (const [x, y, r] of [[-0.2, 0.37, 0.07], [0.225, 0.383, 0.068], [-0.425, 0.42, 0.05]]) sewn(at(on, k * x, y), "cloud", r); for (const [x, y, r, turn] of [[-0.29, 0.45, 0.042, 0.12], [0.1, 0.442, 0.03, -0.2], [0.075, 0.335, 0.026, 0.2], [0.37, 0.44, 0.038, 0.1]]) if (k > 0 || Math.abs(x) > 0.15) sewn(at(on, k * x, y), "star", r, { turn });
      for (const [x, y] of [[-0.075, 0.555], [0.095, 0.53], [0.25, 0.53], [-0.28, 0.555], [-0.17, 0.47], [0.02, 0.47], [0.19, 0.465], [-0.09, 0.4], [-0.085, 0.325], [0.31, 0.35], [-0.33, 0.36], [0.02, 0.385]]) if (k > 0 || Math.abs(x) > 0.15 || y > 0.52) sewn(at(on, k * x, y), "pearl", 0.0105);
    }
  }
  if (look === "candy") {
    const cords = (on, line, lift = 0.004) => { const c = new THREE.CatmullRomCurve3(line.map(([x, y]) => V(x, y, 0)), false, "centripetal"); ["#ff7cc0", "#ffe05e", "#6fe6cf"].forEach((colour, i) => { const pts = Array.from({ length: 40 }, (_, k) => { const p = c.getPoint(k / 39), t = c.getTangent(k / 39); return on(p.x - t.y * (i - 1) * 0.0165, p.y + t.x * (i - 1) * 0.0165, lift).p; }); put("cords", tinted([tube(pts, { a: 0.008, b: 0.0092, mid: [C, 0.4, 0], seg: 50, round: 9 })], ink(colour))); }); }, sweet = (on, kind, x, y, r, o = {}) => { const g = sweetOn(at(on, x, y), kind, r, r * 0.42, { off: 0.001, ...o }); put("gummies", g.sweet); put("faces", g.face); };
    cords(F, [[-0.2, 0.515], [-0.13, 0.543], [-0.06, 0.56]]); cords(F, [[0.05, 0.525], [0.13, 0.553], [0.24, 0.566]]); sewn(at(F, 0, 0.543), "cloud", 0.06, { face: "joy", up: 0.09 });
    cords(F, [[0.02, 0.29], [0.06, 0.36], [0.13, 0.41], [0.22, 0.435]], 0.003); sweet(F, "heart", -0.19, 0.4, 0.07, { turn: 0.05 }); sweet(F, "star", 0.235, 0.41, 0.062, { turn: 0.1 }); sweet(F, "star", -0.36, 0.42, 0.036, { colour: "mint" }); sweet(F, "heart", 0.38, 0.42, 0.036, { turn: -0.2 });
    cords(B, [[-0.36, 0.33], [-0.27, 0.41], [-0.16, 0.45], [-0.05, 0.465], [0.07, 0.46], [0.18, 0.43], [0.27, 0.38]], 0.003); sewn(at(B, 0.27, 0.37), "cloud", 0.072); sewn(at(B, -0.33, 0.44), "cloud", 0.05); sewn(at(B, -0.12, 0.545), "cloud", 0.05); cords(B, [[-0.06, 0.525], [0.04, 0.55], [0.16, 0.562]]); sweet(B, "heart", -0.24, 0.345, 0.034, { turn: 0.2 });
  }
  own.morphs = { ShirtOn_Fit: (p) => V(p.x - C, 0, p.z).normalize().multiplyScalar(-0.012 * smooth(0.5, 0.57, p.y)) };
});

/** The shoe: how far round (t) and how high (v) a place on it lies, in the frame of the foot. The shin guard stands over it. */
const SHOE = (() => {
  const FOOT = 0.004, HIGH = 0.126, out = (t) => { const c = Math.cos(t), n = Math.sin(t); return [0.07 + Math.sign(c) * Math.abs(c) ** 0.76 * (c > 0 ? 0.33 : 0.362), Math.sign(n) * Math.abs(n) ** 0.88 * 0.212 * (1 + 0.05 * c)]; }, ankle = (t) => [0.03 + Math.cos(t) * (Math.cos(t) > 0 ? 0.226 : 0.315), Math.sin(t) * 0.216], tall = (t) => HIGH + 0.012 * smooth(110, 175, side(t));
  const at = (t, v, off = 0) => { const a = out(t), b = ankle(t), w = clamp(v) ** 1.9, more = Math.sin(Math.PI * clamp(v * 1.1)) * 0.02 + off, x = a[0] + (b[0] - a[0]) * w, z = a[1] + (b[1] - a[1]) * w, d = Math.hypot(x - 0.03, z); return V(x + ((x - 0.03) / d) * more, FOOT + tall(t) * Math.sign(v) * Math.abs(v) ** 0.84, z + (z / d) * more); };
  /** How far the shoe reaches from the middle of the shin at the height y, in the direction w. */
  const reach = (y, w) => { let most = 0; for (let i = 0; i < 240; i++) { const a = (i / 240) * TAU, h = clamp((y - FOOT) / tall(a)) ** (1 / 0.84); if (h >= 1) continue; const q = at(a, h, 0.018 * smooth(48, 30, side(a))), e = Math.atan2(q.z, q.x - 0.03) - w; if (Math.abs(Math.atan2(Math.sin(e), Math.cos(e))) < 0.03) most = Math.max(most, Math.hypot(q.x - 0.03, q.z)); } return most; };
  return { FOOT, out, at, reach };
})();

// ================================================================ the shoes: low and round with a tongue plate over the instep, on a clear candy sole
item("shoes", "shoes", async (look, K, own, name) => {
  const { put, add, piping, sweets, sewn } = K, GROUND = -0.062, TOP = 0.012, sole = [], core = []; own.still = [];
  for (const s of [1, -1]) {
    const place = new THREE.Matrix4().makeTranslation(0.265, 0, s * 0.272).multiply(new THREE.Matrix4().makeRotationY(s * -0.07)), mid = (p) => V(0.03, p.y, 0), inv = place.clone().invert(); K.frame = place;
    const { out, at } = SHOE, foot = surf((t, v) => at(t, v), mid, 0.02);
    own.still.push({ name: s > 0 ? "ToeR" : "ToeL", bone: s > 0 ? "Bone_002" : "Bone_005", at: V(0.3, 0.05, 0).applyMatrix4(place), share: (p) => { if (p.z * s < 0) return 0; const q = p.clone().applyMatrix4(inv); return smooth(0.1, 0.36, q.x) * smooth(0.17, 0.15, q.y); } });
    const upper = (o, n = 84) => panel((u, v) => at(u * TAU + Math.PI, lerp(0.985, 0, v), o), n, 16, { facing: mid });
    if (look === "candy") { put("shell", upper(0.012)); put("floor", upper(-0.004, 70)); } else { const u = upper(0); if (look === "neon") u.tint = (p) => mix(ink("#f8f4fc"), ink("#b98cf0"), smooth(-0.15, -0.158, p.clone().applyMatrix4(inv).x)); put("plain", u); } // white, with a lilac heel on the neon ones
    const inner = { cloud: ink("#ffc4e2"), candy: HOT, neon: ink("#e8dcfb") }[look], l = Array.from({ length: 70 }, (_, i) => at((i / 70) * TAU, 0.985, look === "candy" ? 0.006 : 0));
    put("knit", tinted([tube(l, { closed: true, a: 0.0105, b: 0.0125, mid: [0.03, 0.12, 0], seg: 110, round: 11, flat: 2.3 }), panel((u, v) => { const t = u * TAU + Math.PI, p = at(t, 0.985, -0.006); return V(lerp(p.x, 0.03, 0.05 * v), p.y - 0.05 * v, p.z * (1 - 0.05 * v)); }, 60, 3, { facing: (p) => V(2 * p.x - 0.03, p.y, 2 * p.z) })], inner));
    const lift = look === "candy" ? 0.012 : 0, onFoot = onCloth((t, v, o = 0) => { const q = foot(t, clamp(v, 0.02, 0.98)); return { p: q.p.clone().addScaledVector(q.n, o + lift), n: q.n }; }, 0, 0.42, { up: V(-0.7, 0.7, 0), reach: 0.3 });
    // The tongue plate: narrow at the ankle, broad over the toes.
    const tongue = add((x, y, o) => onFoot(x, y, o), outline([[-0.062, 0.06], [0.062, 0.06], [0.082, 0.012], [0.1, -0.036], [0.07, -0.076], [-0.07, -0.076], [-0.1, -0.036], [-0.082, 0.012]], 0.2), { role: look === "cloud" ? "plain" : "shell", tint: { cloud: ink("#f3b5e6"), neon: ink("#ab7bea") }[look], thick: 0.0145, edge: 0.014, n: 80, inner: 7 });
    sweets(tongue, [["heart", 0, -0.012, 0.056, { high: 0.024 }]]); if (look === "cloud") sewn((x, y, o) => tongue(x, y, o), "cloud", 0.056, { at: [0, -0.012] });
    // The pattern of a sole spreads from the middle of its underside, so that it has no seam (no fine cracks when a friend sits).
    const block = (k0, form) => { const n = form.length, q = panel((u, v) => { const x = v * (n - 1), i = Math.min(n - 2, Math.floor(x)), k = lerp(form[i][0], form[i + 1][0], x - i), y = lerp(form[i][1], form[i + 1][1], x - i), e = out(u * TAU); return V(0.07 + (e[0] - 0.07) * k * k0, y, e[1] * k * k0); }, 130, n - 1, { facing: () => V(0.07, -0.02, 0) }), P = q.g.attributes.position; for (let i = 0; i < P.count; i += n) { let d = 0; for (let j = 0; j < n; j++) { const k = i + j, b = V(0, 0, 0).fromBufferAttribute(P, k); if (j) d += b.distanceTo(V(0, 0, 0).fromBufferAttribute(P, k - 1)); const t = (i / n / 130) * TAU; q.uv[2 * k] = d * Math.cos(t); q.uv[2 * k + 1] = d * Math.sin(t); } } closedUp(q).g.computeVertexNormals(); return q; };
    const edge = (lo, hi, r) => [[0, lo], [0.7, lo], [0.95, lo + r * 0.1], [0.99, lo + r * 0.45], [1, lo + r], [1, (lo + hi) / 2], [1, hi - r], [0.99, hi - r * 0.45], [0.95, hi - r * 0.1], [0.7, hi], [0, hi]];
    sole.push(moved(block(1.075, edge(GROUND, TOP, 0.018)), place)); core.push(moved(block(0.99, edge(GROUND + 0.018, TOP - 0.003, 0.01)), place));
    const round = (y, k, a, b) => tube(Array.from({ length: 90 }, (_, i) => { const q = out((i / 90) * TAU); return [0.07 + (q[0] - 0.07) * k, y, q[1] * k]; }), { closed: true, a, b, mid: [0.07, 0, 0], seg: 150, round: 8 });
    if (look === "neon") { for (const [y, k] of [[TOP - 0.004, 1.07], [GROUND + 0.022, 1.074]]) put("airs", lit(round(y, k, 0.021, 0.021), "aqua")); put("tubes", lit(round(TOP - 0.004, 1.07, 0.0066, 0.0078), "aqua")); put("tubes", lit(round(GROUND + 0.022, 1.074, 0.0052, 0.0066), "aqua")); }
    K.frame = null;
  }
  const gum = await pearl({ cloud: ink("#ff8ecb"), candy: ink("#ff6cb8"), neon: ink("#5fe9f4") }[look], { size: 256, bumpy: 192, own: 0.2 });
  return { plain: look === "neon" ? WHITE : null, extra: { [`${name}_Sole`]: { rough: 0.14, coat: 0.6, glow: look === "neon" ? 0.5 : 0.2, shine: 2.4, foil: { shift: 0.2, shine: 0.7, clear: [0.45, 0.86] }, glitter: { across: 12, down: 12, share: 0.8, bright: 0.95, round: 1 }, art: gum, shapes: light(clad(gum, sole), 0.5, 0.004) }, [`${name}_Core`]: { rough: 0.5, coat: 0.2, glow: look === "neon" ? 0.6 : 0.35, art: gum, shapes: light(clad(gum, core), 0.35, 0.006) } } };
});

// ================================================================ the shoulder pads: wide domes that stand out to the sides like small wings, open towards the neck
item("shoulders", "scarf", async (look, K, own) => {
  const { put, piping, neon, sweets } = K; own.ride = { share: 0.42 }; // they turn half as far as the arm, so that they never swing into the head
  for (const m of [1, -1]) {
    const Z0 = 0.292, Z1 = 0.9, MID = 0.285, low = (s) => 0.825 + 0.06 * s, high = (s) => (0.165 + 0.04 * Math.exp(-(((s - 0.4) / 0.3) ** 2))) * Math.sqrt(Math.max(0, 1 - Math.max(0, s) ** 2.3)), deep = (s, front) => (front ? 0.305 : 0.25) /* less behind, where the hair falls */ * Math.sqrt(Math.max(0, 1 - Math.max(0, s) ** 2.7)), middle = (p) => V(MID, 0.78, m * lerp(0.45, 0.62, clamp((Math.abs(p.z) - 0.45) / 0.35)));
    // w: from the lower edge in front (0) over the top to the lower edge behind (1); s: from the neck (0) to the tip (1).
    const form = (w, s) => { const a = clamp(w) * Math.PI, c = Math.cos(a), n = Math.sin(a), e = Math.min(s, 0.9995); return V(MID + deep(e, c > 0) * Math.sign(c) * Math.abs(c) ** 0.88, low(e) + high(e) * Math.abs(n) ** 0.86, m * lerp(Z0, Z1, e)); }, S = surf(form, middle, 0.006), eased = (v) => Math.sin((v * Math.PI) / 2), start = (w) => 0.2 * (Math.exp(-w / 0.06) + Math.exp(-(1 - w) / 0.06)) /* its two lower corners are round */, shell = (o, nu = 44, nv = 18) => { const s = sheet((u, v) => S(u, lerp(start(u), 1, eased(v)), o).p, nu, nv); return closedUp(outsideOf(s, middle)); };
    const lift = look === "candy" ? 0.015 : 0, dome = shell(lift);
    if (look === "cloud") put("sky", evenly(dome, (u, v) => [m * 0.78 * eased(v) + 0.12, lerp(0.95, 0.37, 1 - Math.abs(2 * u - 1))]));
    else { dome.shift = [0.3 * m, 0.2]; put("shell", evenly(dome, (u, v) => [m * 0.5 * eased(v), 0.55 * u])); } if (look === "candy") put("floor", evenly(shell(0, 36, 14), (u, v) => [m * 0.5 * eased(v), 0.55 * u + 0.1]));
    put(look === "candy" ? "gel" : "plain", tinted([turned(shell(-0.014, 32, 12))], { cloud: ink("#ffe3f3"), candy: PINK, neon: LILAC }[look]));
    const border = (d, e) => [...Array.from({ length: 26 }, (_, i) => [d, lerp(e + start(d), 1 - 0.6 * e, eased(i / 26))]), ...Array.from({ length: 26 }, (_, i) => [1 - d, lerp(e + start(d), 1 - 0.6 * e, eased(1 - i / 26))]), ...Array.from({ length: 36 }, (_, i) => { const w = lerp(1 - d, d, (1 - Math.cos((i / 36) * Math.PI)) / 2); return [w, e + start(w)]; })], loop = (d, e, o) => even(border(d, e).map(([w, s]) => S(w, s, o).p), 1);
    if (look === "neon") put("shell", tinted([tube(loop(0, 0, -0.004), { closed: true, a: 0.0115, b: 0.0115, mid: [MID, 0.8, m * 0.55], seg: 170, round: 11 })], ink("#d2b0f6"))); else piping(loop(0, 0, look === "candy" ? 0.006 : -0.002), look === "candy" ? 0.0142 : 0.0118, { mid: [MID, 0.8, m * 0.55], seg: 170 });
    if (look === "cloud") put("tubes", lit(tube(loop(0.05, 0.05, 0.0014), { closed: true, a: 0.0036, b: 0.0052, mid: [MID, 0.8, m * 0.55], seg: 170, round: 7 }), "lemon"));
    // The same sign, or sweets, in front and behind.
    for (const w of [0.2, 0.8]) { const on = onCloth((a, b, o = 0) => S(clamp(b, 0.01, 0.99), clamp(a, 0.01, 0.97), o + lift), 0.44, w < 0.5 ? 0.2 : 0.8, { reach: 0.24 }), top = Object.assign((x, y, o) => on(x, y, o), { thick: 0.0235, low: (x, y, o = 0) => on(x, y, o - 0.0135) }), X = (w < 0.5 ? -m : m); // X: outwards
      neon(top, "storm", 0.27, { at: [0.012 * X, 0.004], r: 0.0062, over: 0.0072 });
      sweets(top, [["star", -0.02 * X, 0.026, 0.058, { face: false, high: 0.022 }], ["heart", 0.092 * X, 0.012, 0.042, { turn: -0.2 * X }], ["heart", -0.112 * X, -0.03, 0.036, { turn: 0.25 * X }], ["star", 0.035 * X, -0.045, 0.028, { colour: "mint" }], ["star", -0.115 * X, 0.045, 0.022, { colour: "mint" }], ["ball", 0.13 * X, -0.04, 0.012, { colour: "pearl" }], ["ball", -0.05 * X, -0.055, 0.012, { colour: "lilac" }], ["ball", 0.045 * X, 0.062, 0.011, { colour: "pink" }], ["ball", -0.155 * X, 0.004, 0.011, { colour: "pearl" }], ["ball", 0.09 * X, -0.062, 0.009, { colour: "pearl" }]]); }
  }
});
/** Looks away from a place that depends on where a point is. */
function outsideOf(s, middle) { const P = s.g.attributes.position, N = s.g.attributes.normal; let sum = 0; for (let i = 0; i < P.count; i++) { const p = V(P.getX(i), P.getY(i), P.getZ(i)), o = p.clone().sub(middle(p)); sum += o.x * N.getX(i) + o.y * N.getY(i) + o.z * N.getZ(i); } return sum < 0 ? turned(s) : s; }

// ================================================================ the arm guards: smooth and wide at the elbow, a wrist cuff of its own, fingerless gloves
item("gloves", "gloves", async (look, K) => {
  const { put, piping, sweets } = K, TO = 0.306, WRIST = 0.2, CUFF = 0.247;
  for (const m of [1, -1]) {
    const { skin, put: slim, under, mid, up, a, d } = SLEEVE[m], axis = (t) => a.clone().addScaledVector(d, t).toArray(), glove = (t, q, r = 0) => skin(t, q, 0.0112 + r), s = panel((u, v) => glove(lerp(0.19, TO, v), u * TAU, look === "candy" ? 0 : 0.0012 * Math.sin(90 * lerp(0.19, TO, v))), 60, 18, { facing: mid });
    if (look === "candy") put("cloth", s); else put("knit", tinted([s], look === "cloud" ? ink("#fbf4fb") : ink("#fbf6ff"))); piping(Array.from({ length: 48 }, (_, i) => glove(TO, (i / 48) * TAU, 0.001)), 0.0082, { mid: axis(TO), seg: 80, colour: { cloud: ink("#fbf4fb"), candy: HOT, neon: ink("#ff6cb8") }[look] });
    if (look === "neon") for (const q of [0.55, 1.5, 2.45]) put("trim", tinted([tube(Array.from({ length: 12 }, (_, i) => glove(lerp(0.24, TO, i / 11), q, 0.003)), { a: 0.0036, b: 0.0048, mid: axis(0.27), seg: 14, round: 7 })], ink("#ff6cb8")));
    // The guard: higher towards the outer side of the elbow; it gets wider there.
    const outer = (q) => smooth(-0.3, 1, Math.sin(q)), t0 = (q) => 0.127 - 0.034 * outer(q) + 0.034 * under(q), flat = (q) => 1 - 0.55 * under(q) /* close to the arm where the tummy is */, thick = (k, q) => 0.022 + 0.012 * Math.sin(Math.PI * clamp(k)) ** 0.8 + 0.02 * outer(q) * smooth(0.6, 0, k), barrel = (k, q, o = 0) => slim(lerp(t0(q), WRIST + 0.01, k), q, thick(k, q) * flat(q) + o), B = surf((q, k) => barrel(k, q), mid, 0.012), even_ = (v) => (1 - Math.cos(Math.PI * v)) / 2;
    const G = look === "candy" ? 0.012 : 0, one = panel((u, v) => barrel(even_(v), u * TAU, G), 76, 20, { facing: mid }); one.shift = [0.3 * (m + 1), 0.2];
    if (look === "cloud") put("sky", evenly(one, (u, v) => [2 * u + 0.25 * (m + 1) + 0.05, lerp(0.36, 0.86, even_(v))])); else put("shell", one); if (look === "candy") put("floor", panel((u, v) => barrel(even_(v), u * TAU, -0.01), 60, 16, { facing: mid }));
    const lined = panel((u, v) => { const q = u * TAU, t = t0(q); return slim(t + 0.012 * v, q, lerp(thick(0, q) * flat(q), 0.009, v)); }, 50, 2, { facing: () => V(...axis(-0.2)) }), rimLine = (k, o) => Array.from({ length: 72 }, (_, i) => barrel(k, (i / 72) * TAU, o)); put(look === "candy" ? "gel" : "plain", tinted([lined], { cloud: ink("#ffd9ee"), candy: PINK, neon: LILAC }[look]));
    if (look === "neon") put("shell", tube(rimLine(0, -0.001), { closed: true, a: 0.0105, b: 0.0115, mid: axis(0.12), seg: 110, round: 10 })); else piping(rimLine(0, G * 0.5), look === "candy" ? 0.0124 : 0.0102, { mid: axis(0.12), seg: 110 });
    if (look === "cloud") { put("tubes", lit(tube(rimLine(0.11, 0.0012), { closed: true, a: 0.003, b: 0.0042, mid: axis(0.12), seg: 110, round: 7 }), "lemon")); put("tubes", lit(tube(Array.from({ length: 20 }, (_, i) => barrel(lerp(0.13, 0.99, i / 19), 0.12, 0.0012)), { a: 0.003, b: 0.004, mid: axis(0.16), seg: 26, round: 7 }), "aqua")); }
    // The cuff: a smooth ring that stands out, a little wider towards the paw.
    const ringAt = (t, r) => Array.from({ length: 60 }, (_, i) => { const q = (i / 60) * TAU; return slim(t, q, r * lerp(1, 0.55, under(q))); }), cuff = (v) => 0.034 + 0.006 * v - 0.012 * (2 * v - 1) ** 6, ring = (o) => panel((u, v) => { const q = u * TAU, x = (Math.min(1, Math.max(0, v))); return slim(lerp(WRIST, CUFF, x), q, (cuff(x) + o) * lerp(1, 0.55, under(q))); }, 60, 10, { facing: mid });
    if (look === "candy") { put("shell", ring(0.004)); put("floor", ring(-0.006)); for (const t of [WRIST, CUFF]) piping(ringAt(t, 0.031), 0.0118, { mid: axis(t), seg: 100 }); } else { put("trim", tinted([ring(0)], look === "cloud" ? ink("#ff9fd0") : ink("#ff9ed2"))); for (const t of [WRIST, CUFF]) put("trim", tinted([tube(ringAt(t, t === CUFF ? 0.0255 : 0.0215), { closed: true, a: 0.0118, b: 0.0095, mid: axis(t), seg: 100, round: 10 })], look === "cloud" ? ink("#ff9fd0") : ink("#ff9ed2"))); }
    const onGuard = (q, k) => { const f = onCloth((x, y, o = 0) => B(x, clamp(y, 0.03, 0.97), o + G), q, k, { up, reach: 0.16 }), g = (x, y, o) => f(x, y, o); return Object.assign(g, { thick: 0.022, low: (x, y, o = 0) => f(x, y, o - 0.0215) }); };
    sweets(onGuard(1.45, 0.42), [["heart", 0, 0.012, 0.03], ["star", 0.056, -0.004, 0.022], ["star", -0.054, 0.0, 0.02, { colour: "mint" }], ["ball", 0.03, 0.034, 0.009, { colour: "pearl" }], ["ball", -0.03, -0.022, 0.009, { colour: "lilac" }]]);
    sweets(onGuard(0.25, 0.5), [["star", 0.012, 0.006, 0.03], ["heart", -0.04, -0.012, 0.018], ["ball", 0.045, -0.018, 0.009, { colour: "pearl" }]]); sweets(onGuard(2.7, 0.5), [["star", -0.008, 0.004, 0.03], ["heart", 0.042, -0.01, 0.018], ["ball", -0.045, -0.016, 0.009, { colour: "pearl" }]]);
  }
  return { soft: look === "candy" ? { wide: 0.4 } : {} };
});

// ================================================================ the shin guards with small oval knee caps
item("leg-guards", "legwarmers", async (look, K) => {
  const { put, piping, sweets, neon } = K, H = snugShorts({ TOP: 0.6, HEM: [0.13, 0.15], room: 0.0135 }), G = look === "candy" ? 0.012 : 0;
  for (const s of [1, -1]) {
    const place = new THREE.Matrix4().makeTranslation(0.265, 0, s * 0.272).multiply(new THREE.Matrix4().makeRotationY(s * -0.07)), mid = (p) => V(0.03, p.y, 0); K.frame = place;
    // A smooth tube, higher at the outer side, with a dip in front for the knee cap; below it stands over the shoe.
    const inner = (t) => smooth(0.35, 1, -s * Math.sin(t)), top = (t) => 0.198 + 0.046 * smooth(-0.35, 0.9, s * Math.sin(t)) + 0.01 * smooth(100, 170, side(t)) - 0.012 * smooth(34, 0, side(t)), low = (t) => 0.05 + 0.056 * smooth(58, 24, side(t)), flare = (k) => 0.016 + 0.02 * (1 - clamp(k)) ** 2 + 0.006 * Math.sin(Math.PI * clamp(k)), leg = (t, y, o) => V(0.03 + Math.cos(t) * ((Math.cos(t) > 0 ? 0.24 : 0.335) + o), y, Math.sin(t) * (0.23 + o));
    const own_ = (t, k) => flare(k) * (1 - 0.45 * inner(t)), known = Array.from({ length: 72 }, (_, i) => { const t = (i / 72) * TAU; let most = 0; for (const k of [0, 0.15, 0.3, 0.45, 0.6]) { const y = lerp(low(t), top(t), k), p = leg(t, y, own_(t, k)), need = SHOE.reach(y, Math.atan2(p.z, p.x - 0.03)); if (need) most = Math.max(most, (need + 0.012 + G - Math.hypot(p.x - 0.03, p.z)) / (1 - k) ** 1.1); } return most; }), calm = known.map((_, i) => [-3, -2, -1, 0, 1, 2, 3].reduce((x, d) => x + Math.max(0, known[(i + d + 72) % 72]) / 7, 0));
    const wider = (t) => { const x = (((t / TAU) % 1) + 1) % 1 * 72, i = Math.floor(x); return lerp(calm[i % 72], calm[(i + 1) % 72], x - i); }; // how much wider its lower edge has to be to stand over the shoe
    const shin = (t, k, o = 0) => leg(t, lerp(low(t), top(t), k), own_(t, k) + wider(t) * (1 - clamp(k)) ** 1.1 + o), S = surf((t, k) => shin(t, k), mid, 0.02), shaft = (o) => panel((u, v) => shin(u * TAU + Math.PI, 1 - v, o), 88, 18, { facing: mid }), outer = shaft(G); outer.shift = [0.25 * (s + 1), 0.1];
    if (look === "cloud") put("sky", evenly(outer, (u, v) => { const t = u * TAU + Math.PI, y = lerp(top(t), low(t), v); return [4 * u + 0.35 + 0.2 * s, clamp(lerp(0.3, 0.95, (0.25 - y) / 0.2), 0.02, 0.98)]; })); else put("shell", outer); if (look === "candy") put("floor", shaft(-0.0105)); if (look === "neon") { const back = place.clone().invert(); outer.tint = (p) => { const q = p.clone().applyMatrix4(back), t = Math.atan2(q.z, q.x - 0.03); return mix(ink("#8a52dc"), LILAC, smooth(0.62, 1.25, Math.abs(t - 0.06 * s))); }; } // deep violet behind the sign, so that its light stands out by day
    put("knit", tinted([panel((u, v) => shin(u * TAU + Math.PI, lerp(1, 0.1, v), -0.0155), 60, 6, { facing: (p) => V(2 * p.x - 0.03, p.y, 2 * p.z) })], { cloud: ink("#ffd3ea"), candy: PINK, neon: ink("#d9bdf8") }[look])); const loopAt = (k, o) => Array.from({ length: 84 }, (_, i) => shin((i / 84) * TAU, k, o)), M = [0.03, 0.12, 0];
    for (const k of [0, 1]) if (look === "neon") put("shell", tube(loopAt(k, -0.003), { closed: true, a: 0.0112, b: 0.0105, mid: M, seg: 140, round: 11, flat: 2.2 })); else piping(loopAt(k, look === "candy" ? G * 0.4 : -0.002), look === "candy" ? 0.0122 : 0.0108, { mid: M, seg: 140 });
    if (look === "cloud") { for (const [k, c] of [[0.1, "lemon"], [0.9, "lemon"]]) put("tubes", lit(tube(loopAt(k, 0.0014), { closed: true, a: 0.0032, b: 0.0044, mid: M, seg: 140, round: 7 }), c)); for (const e of [1, -1]) put("tubes", lit(tube(Array.from({ length: 14 }, (_, i) => shin(e * 1.02, lerp(0.11, 0.89, i / 13), 0.0014)), { a: 0.0032, b: 0.0044, mid: M, seg: 20, round: 7 }), "aqua")); }
    const onShin = (t, k) => { const f = onCloth((a, b, o = 0) => S(a, clamp(b, 0.02, 0.98), o + G), t, k, { reach: 0.2 }), g = (x, y, o) => f(x, y, o); return Object.assign(g, { thick: 0.0225, low: (x, y, o = 0) => f(x, y, o - 0.0215) }); }, F = onShin(0.06 * s, 0.46), O = onShin(s * 1.45, 0.5), R = onShin(Math.PI, 0.5), X = s;
    neon(F, "waffle", 0.142, { at: [0, 0.003], r: 0.0064, over: 0.005, ends: false }); for (const e of [1, -1]) neon(F, "star", 0.066, { at: [e * 0.128, 0.002], r: 0.005, over: 0.005 }); // one big ice cream together with the heart above it
    sweets(F, [["cloud", 0, 0.012, 0.052, { face: s > 0 ? "dots" : "joy", high: 0.013, out: true }], ["star", 0.092, 0.012, 0.026], ["heart", -0.092, 0.012, 0.026], ["ball", 0.066, -0.032, 0.009, { colour: "pearl" }], ["ball", -0.066, -0.03, 0.009, { colour: "mint" }], ["star", 0.14, -0.018, 0.018, { colour: "mint" }], ["star", -0.14, -0.018, 0.018, { colour: "mint" }]]);
    sweets(O, [["heart", 0, 0.014, 0.034], ["star", 0.075 * X, -0.024, 0.024], ["star", -0.07 * X, 0.03, 0.02, { colour: "mint" }], ["ball", 0.05 * X, 0.045, 0.011, { colour: "pearl" }], ["ball", -0.05 * X, -0.036, 0.011, { colour: "lilac" }], ["cloud", -0.135 * X, -0.012, 0.032], ["heart", 0.145 * X, 0.022, 0.02]]);
    sweets(R, [["star", 0, 0.036, 0.034], ["heart", 0.085, 0.004, 0.026], ["heart", -0.085, 0.004, 0.026], ["cloud", 0.0, -0.03, 0.044, { face: s > 0 ? "joy" : "dots", high: 0.012, out: true }], ["star", 0.13, -0.034, 0.018, { colour: "mint" }], ["star", -0.13, -0.034, 0.018, { colour: "mint" }], ["ball", 0.05, 0.062, 0.01, { colour: "pearl" }], ["ball", -0.05, 0.062, 0.01, { colour: "lilac" }]]);
    K.frame = null;
    // The knee cap: a smooth oval over the dip in front, held by a soft band.
    const Q = (u, v, o = 0) => H.leg(s, u, clamp(v, 0, 0.995), o), on = onCloth(Q, 0.245, H.down(0.254), { reach: 0.2 });
    put("knit", tinted([band(Array.from({ length: 48 }, (_, i) => Q(lerp(0.07, 0.94, i / 47), H.down(0.236), 0.003).p), 0.0095, { thick: 0.0055, mid: [0.23, 0.26, 0.25 * s], seg: 100, round: 11, flat: 3.2 })], { cloud: ink("#ffd3ea"), candy: HOT, neon: ink("#e8b7f0") }[look]));
    const cap = K.add((x, y, o) => on(x, y, o), (look === "neon" ? egg(0.082, 0.066, 0.06, 2.1, 48) : egg(0.068, 0.056, 0.05, 2.1, 48)), { role: look === "cloud" ? "plain" : "shell", tint: { cloud: PEARL, neon: ink("#f787c8") }[look], base: 0.012, thick: 0.026, edge: 0.028, n: 72, inner: 6, inset: 0.03 });
    neon(cap, "heart", 0.098, { at: [0, 0.002], r: 0.0064 }); sweets(cap, [[s > 0 ? "star" : "heart", 0, 0, 0.034, { high: 0.02 }], ["ball", 0.042, 0.018, 0.008, { colour: "pearl" }], ["ball", -0.042, -0.014, 0.008, { colour: "mint" }]]);
  }
});

// ================================================================ the neck guard: a high band round the neck, and a shield that runs down to a V on the chest, in two layers
item("collar", "necklace", async (look, K, own) => {
  const { put, piping, sweets } = K, M = V(0.22, 0.94, 0), up = new THREE.CatmullRomCurve3(neckline(0.0165, 5).map((p) => p.setY(p.y - 0.004 - 0.012 * smooth(0.3, 0.5, p.x))), true, "centripetal"), ring = (out, y, n = 90) => Array.from({ length: n }, (_, i) => { const p = up.getPointAt(i / n), q = p.clone().sub(M).setY(0).normalize(); return p.clone().addScaledVector(q, out).add(V(0, y, 0)); }), HALF = 0.0245, G = look === "candy" ? 0.011 : 0;
  const colours = { cloud: [PEARL, PEARL], candy: [], neon: [ink("#ff9ed2"), LILAC] }[look], main = look === "candy" ? "shell" : look === "neon" ? "shell" : "plain";
  const collar = band(ring(0, 0), HALF, { thick: 0.0125, closed: true, mid: M.toArray(), seg: 160, round: 16, flat: 3.4 }); if (look === "candy") { put("floor", collar); put("shell", band(ring(0.004, 0), HALF + 0.002, { thick: 0.018, closed: true, mid: M.toArray(), seg: 160, round: 16, flat: 3.4 })); } else put(main, tinted([collar], colours[1]));
  if (look !== "neon") piping(ring(0.006, HALF * 0.86), 0.0088, { mid: M.toArray(), seg: 170 });
  // The shield: outer layer and inner layer, each from the band down to its own V.
  const DOWN = (k) => [[0, 0.868], [5, 0.871], [12, 0.887], [22, 0.909], [36, 0.929], [52, 0.943], [75, 0.954], [105, 0.95], [130, 0.93], [160, 0.913], [180, 0.91]].map(([d, y]) => [d, lerp(y, 0.962, k * smooth(100, 0, d) * 0.36 + k * 0.12)]), drop = (d, k) => { const l = DOWN(k); let i = 1; while (i < l.length - 1 && l[i][0] < d) i++; return lerp(l[i - 1][1], l[i][1], smooth(l[i - 1][0], l[i][0], d) * 0.5 + 0.5 * clamp((d - l[i - 1][0]) / (l[i][0] - l[i - 1][0]))); };
  const roof = (t) => 0.95 + 0.05 * smooth(42, 78, side(t)) * smooth(150, 110, side(t)), OFF = (v, k) => 0.0395 + 0.006 * k - 0.008 * (1 - v), at = (t, v, k, o = 0) => torso(lerp(roof(t), drop(side(t), k), v), t, OFF(v, k) + o).p, layer = (k, o, n = 120) => panel((u, v) => at(lerp(-Math.PI, Math.PI, u), v, k, o), n, 12);
  const lineOf = (k, o, n = 130) => even(Array.from({ length: n }, (_, i) => at((i / n) * TAU, 1, k, o)), 2);
  for (const k of look === "candy" ? [0] : [0, 1]) {
    if (look === "candy") { put("shell", layer(k, G)); put("floor", layer(k, 0)); } else put(main, tinted([layer(k, 0)], colours[k]));
    const mid = [0.2, 0.86, 0]; if (look === "neon") put("shell", tinted([tube(lineOf(k, -0.004), { closed: true, a: 0.0098, b: 0.0085, mid, seg: 190, round: 11 })], colours[k])); else piping(lineOf(k, look === "candy" ? 0.002 : k ? -0.001 : -0.003), look === "candy" ? 0.0125 : k ? 0.0062 : 0.0102, { mid, seg: 190, colour: look === "cloud" && k ? ink("#ffd0ea") : undefined });
  }
  if (look === "candy") { const f = onCloth((t, y, o = 0) => torso(y, t, 0.037 + o), 0, 0.905, { reach: 0.2 }), on = Object.assign((x, y, o) => f(x, y, o + 0.013), { thick: 0.0165, low: (x, y, o = 0) => f(x, y, o + 0.002) }); sweets(on, [["heart", 0, -0.002, 0.03, { high: 0.014 }], ["star", 0.085, 0.022, 0.018, { colour: "mint" }], ["star", -0.085, 0.022, 0.018, { colour: "mint" }], ["ball", 0.05, 0.008, 0.008, { colour: "pearl" }], ["ball", -0.05, 0.008, 0.008, { colour: "pearl" }], ["ball", 0.14, 0.03, 0.009, { colour: "pink" }], ["ball", -0.14, 0.03, 0.009, { colour: "pink" }]]); }
  own.morphs = { ShirtOn_Fit: () => V(0, 0, 0) };
  return { wide: 0.3 };
});

// ================================================================ the hair: long and straight, full bangs swept to the side of the right paw, one long lock on the other side
item("hair", "hat", async (look, K, own, name) => {
  const L = LOOKS[look], mids = V(HEAD.x, HEAD.y, 0), TOP = 1.86, END = 0.56; let count = 0;
  const along = (list) => { const c = new THREE.CatmullRomCurve3(list.map(([a, b]) => V(a, b, 0)), false, "centripetal"); return (t) => { const p = c.getPoint(clamp(t)); return [p.x, p.y]; }; };
  /** From the crown to the tips the hair runs through the colours of its look; every lock is a little lighter or darker than its neighbour. low: where its own tip is. */
  const coloured = (s, { low = END, own: c, plain } = {}) => { const c0 = c || null, k0 = plain ? 0.8 : c0 ? 1 : [1, 0.86, 0.95, 0.82, 1.02, 0.9][count % 6]; if (!plain) count++; return Object.assign(s, { tint: (p) => { const base = c0 || L.hair((TOP - p.y) / (TOP - Math.min(low, 1.1))), roots = lerp(0.84, 1, smooth(1.85, 1.6, p.y)); return base.map((x) => x * k0 * roots); } }); };
  const leaf = (left, right, { lift = 0.03, thick = 0.03, rise = 0, long = 28, around = 14, furrows = 2, start = 0.55, full = 0, ...more } = {}) => {
    const A = along(left), B = along(right), top = Math.round(around * 0.7), n = around;
    return coloured(panel((u, v) => {
      const i = u * n, up = i <= top, x = up ? (2 * i) / top - 1 : 1 - (2 * (i - top)) / (n - top), w = v ** 1.04, [a0, b0] = A(w), [a1, b1] = B(w), k = (x + 1) / 2, end = Math.sqrt(Math.max(0, 1 - clamp((v - 0.86) / 0.14) ** 2)), form = lerp(start, 1, smooth(0, 0.3, v)) * end;
      const dome = Math.max(0, 1 - Math.abs(x) ** 2.6) ** 0.5, groove = 1 - 0.12 * (0.5 + 0.5 * Math.cos((x + 1) * Math.PI * (furrows + 1))) * smooth(0.02, 0.2, v) * smooth(1, 0.75, Math.abs(x));
      return headAt(lerp(a0, a1, k), lerp(b0, b1, k) - full * (1 - x * x) * smooth(0.7, 1, v), lift + rise * smooth(0.5, 1, v) + (up ? thick * dome * groove : -0.25 * thick * dome) * form);
    }, n, long, { middle: 0.35, facing: () => mids }), more);
  };
  const lock = (points, wide, thick, { mid = mids.toArray(), seg = 44, start = 0.45, full = 0.5, tip = 2.3, ...more } = {}) => { const form = (t) => lerp(start, 1, smooth(0, 0.3, t)) * Math.max(0.02, 1 - Math.max(0, (t - full) / (1 - full)) ** tip) ** 0.85; return coloured(tube(points, { a: (t) => thick * form(t), b: (t) => wide * form(t), mid, seg, round: 14, flat: 2.15, ridge: (t, w) => 0.05 * Math.cos(w * TAU * 5) * smooth(1, 0.8, t) }), more); };
  // The fringe springs from one point in the parting. Its locks lie close together and run in one swing to the side of the right paw.
  const fringe = [], ROOT = [-7, 63], bang = (a, high, w, { lift = 0.032, bend = 0, ...o } = {}) => { const e = (k) => [[ROOT[0] + a * 0.06 + k * w * 0.35, ROOT[1] + 1.5 * k], [lerp(ROOT[0], a, 0.3) + bend * 0.6 + k * w * 0.7, 53], [lerp(ROOT[0], a, 0.62) + bend + k * w * 0.95, 40], [lerp(ROOT[0], a, 0.86) + bend * 0.7 + k * w, lerp(high, 40, 0.42)], [a + k * w * 0.7, lerp(high, 40, 0.14)], [a + 1.5 * Math.sign(a) + k * w * 0.2, high]]; fringe.push(leaf(e(-1), e(1), { lift, thick: 0.033, around: 15, full: 1.2, ...o })); };
  for (const [a, h, w, lift, i] of [[4, 15.5, 7, 0.031], [15, 14, 7.5, 0.034], [26, 12.5, 7.5, 0.031], [36.5, 9, 7, 0.035], [46, 1.5, 6.5, 0.031], [54, -5, 6, 0.045, 0], [60.5, -13, 5.5, 0.03, 1]]) bang(a, h, w, { lift, bend: -2, own: L.streaks[i] });
  for (const [a, h, w, lift] of [[9.5, 12.5, 3, 0.052], [20.5, 11.5, 3.2, 0.052], [31, 8.5, 3.2, 0.054], [41, 3.5, 3, 0.057], [49.5, -3, 2.8, 0.066]]) bang(a, h, w, { lift, thick: 0.019, around: 10, furrows: 1, start: 0.1, bend: -1 });
  for (const [a, h, w] of [[-5, 14.5, 4.5], [-13, 17.5, 3.6], [-9, 13.5, 2.2]]) bang(a, h, w, { lift: 0.034, thick: 0.017, around: 10, furrows: 1, start: 0.1 }); // a few thin ones in the gap
  // On the other side one long lock swings from the parting over the temple down to the cheek.
  const sweep = (shift, w, tip, o) => { const e = (k) => [[-8.5 + k * w * 0.35, 63], [-17 - shift * 0.5 + k * w * 0.7, 52], [-29 - shift + k * w * 0.95, 38], [-40 - shift + k * w, 23], [-47.5 - shift + k * w * 0.9, 7], [-51 - shift + k * w * 0.6, lerp(7, tip, 0.6)], [-49.5 - shift + k * w * 0.18, tip]]; fringe.push(leaf(e(-1), e(1), { around: 15, long: 34, ...o })); };
  sweep(0, 7, -17, { lift: 0.034, thick: 0.034 }); sweep(8, 7, -10, { lift: 0.03, thick: 0.032 }); sweep(3, 2.8, -21, { lift: 0.054, thick: 0.018, around: 10, furrows: 1, start: 0.1 }); sweep(-5.5, 2.6, 1, { lift: 0.05, thick: 0.017, around: 10, furrows: 1, start: 0.1 });
  // Plain hair below everything, so that no fur shows between the locks; on the crown it lies higher (the kangaroo's head is higher between the antennas).
  const lowest = (t) => { const d = side(t); return (t > 0 ? lerp(38, 6, smooth(34, 45, d)) - 40 * smooth(53, 68, d) : lerp(38, -34, smooth(46, 66, d))) - 4 * smooth(105, 135, d); }, under = coloured(panel((u, v) => { const t = u * TAU - Math.PI, h = lerp(90, lowest(t), v); return headAt(t * DEG, h, 0.021 + 0.036 * smooth(64, 82, h) - 0.012 * smooth(0.96, 1, v)); }, 120, 22, { facing: () => mids }), { plain: true });
  // From the crown it falls straight down all round, in fine strands that lie close together: at the sides as far as the shoulder pads, behind in one soft point between them.
  const RING = Array.from({ length: 10 }, (_, i) => { const y = 0.6 + i * 0.045, r = new Array(72).fill(0); for (let k = 0; k < 720; k++) { const q = torso(Math.min(y, 0.985), (k / 720) * TAU, 0).p, e = Math.round((((Math.atan2(q.z, q.x - C) / TAU) % 1) + 1) * 72) % 72; r[e] = Math.max(r[e], Math.hypot(q.x - C, q.z)); } return r; }), room = (y, e) => { const i = clamp((y - 0.6) / 0.405) * 9, x = (((e / TAU) % 1) + 1) * 72, g = (r) => lerp(r[Math.floor(x) % 72], r[(Math.floor(x) + 1) % 72], x % 1), j = Math.min(8, Math.floor(i)); return lerp(g(RING[j]), g(RING[j + 1]), i - j); };
  const R = (y) => lerp(0.535, 0.49, smooth(1.3, 0.72, y)), ends = (d) => { const e = Math.abs(d - 180); return lerp(0.765 + 0.0021 * e + 0.025 * smooth(0, 14, e), 1.04, smooth(72, 86, e)); };
  const strandAt = (d, end, v, lift) => {
    const e = d - 180, hang = [1.24, 1.12, 1.0, 0.89, 0.81].filter((y) => y > end + 0.045), pts = [...[83, 70, 52, 32, 12].map((h, i) => headAt(d, h, lift * [1, 1, 1, 1, 1][i] + [0, 0.014, 0, 0, 0][i])), ...[...hang, end].map((y) => {
      const k = 180 + e * (1 - 0.46 * smooth(1.5, 0.74, y)), w = deg(k), r = R(y) + lift, q = V(HEAD.x + r * Math.cos(w), y, r * 1.12 * Math.sin(w)), back = lerp(1, -0.085 - 0.2 * lift, smooth(1.16, 1.0, y)); if (Math.abs(e) < 80) q.x = Math.min(q.x, back); // behind the pads
      if (y < 1.02) { const x = q.x - C, g = Math.atan2(q.z, x), l = Math.hypot(x, q.z), need = room(y, g) + 0.05 + lift; if (l < need) { q.x = C + (x * need) / l; q.z *= need / l; } } return q; })]; return new THREE.CatmullRomCurve3(pts, false, "centripetal").getPoint(clamp(v));
  };
  const backs = [], fronts = { R: [], L: [] }, strand = (d, w, thick, lift, { end = ends(d), n = 11, long = 24, tip = 0.4, ...o } = {}) => { const top = Math.round(n * 0.72); backs.push(coloured(panel((u, v) => { const i = u * n, up = i <= top, x = up ? (2 * i) / top - 1 : 1 - (2 * (i - top)) / (n - top), k = Math.sqrt(Math.max(0, 1 - clamp((v - 1 + tip) / tip) ** 2.4)), form = Math.max(0.03, k), dome = Math.max(0, 1 - Math.abs(x) ** 2.5) ** 0.55; return strandAt(d + x * w * form, end, v, lift + (up ? thick * dome * (1 - 0.1 * Math.cos(x * Math.PI * 3)) : -0.35 * thick * dome) * lerp(0.35, 1, smooth(0, 0.2, v)) * Math.max(0.12, k)); }, n, long, { middle: 0.36, facing: () => mids }), { low: end, ...o })); };
  const rnd = (i) => { const x = Math.sin(i * 127.1 + 3.7) * 43758.5; return x - Math.floor(x); }, bands = (d) => { if (!L.streaks.length) return undefined; for (const [at, wide, i] of [[74, 3.9, 0], [83, 3.9, 1], [127, 3.9, 2], [151, 4.5, 0], [181, 3.9, 2], [211, 4.5, 0], [220, 3.9, 1], [262, 3.9, 2]]) if (Math.abs(d - at) < wide) return L.streaks[i]; return undefined; };
  for (let i = 0; i < 31; i++) { const d = 64 + (i * 232) / 30; strand(d, 6.2, 0.026, 0.03 + 0.005 * (i % 2), { end: ends(d) + 0.035 * (rnd(i) - 0.35), own: bands(d) }); }
  for (let i = 0; i < 24; i++) { const d = 69 + (i * 222) / 23 + 3 * (rnd(i + 40) - 0.5); strand(d, 2.7, 0.017, 0.051, { end: ends(d) + 0.07 * (rnd(i + 70) - 0.2), n: 8, long: 21, tip: 0.5, own: bands(d) }); }
  const curtain = coloured(panel((u, v) => { const d = lerp(68, 292, u); return strandAt(d, ends(d) + 0.07, v, 0.018); }, 60, 22, { facing: () => mids }), { plain: true, low: 0.74 });
  // Two thin locks fall in front of the ears and end just above the shoulder pads.
  for (const m of [1, -1]) { const S = m > 0 ? "R" : "L", drop = (d, lift, pts, wide, thick, o) => fronts[S].push(lock([...[74, 52, 28, 6, -15].map((h, i) => headAt(m * lerp(d * 0.72, d, smooth(0, 2, i)), h, lift)), ...pts.map(([x, y, z]) => V(x, y, m * z))], wide, thick, { seg: 44, start: 0.3, full: 0.5, mid: [0.05, 1.05, 0], ...o }));
    drop(59, 0.04, [[0.545, 1.09, 0.51], [0.53, 1.0, 0.475]], 0.046, 0.03, { low: 1.0, own: L.streaks[m > 0 ? 0 : undefined] }); drop(67, 0.046, [[0.475, 1.1, 0.585], [0.47, 1.045, 0.565]], 0.046, 0.03, { low: 1.04, own: L.streaks[m > 0 ? 1 : undefined] }); drop(53, 0.044, [[0.6, 1.12, 0.455], [0.595, 1.06, 0.43]], 0.02, 0.016, { start: 0.12, low: 1.06 }); }
  // What swings (snow360HairSway.js): the two locks in front, and the back.
  const SOFT = { inward: 0, damping: 5, boost: 0.8, gravity: 4, maxAngle: 0.26, stiffness: 44, breeze: 1 }, chains = [], chain = (n, line) => chains.push({ name: n, line, settings: SOFT }) - 1, marks = [], mark = (list, hold) => { for (const x of list) marks.push([x, hold]); }, FREE = (y) => smooth(1.14, 0.92, y);
  for (const m of [1, -1]) { const S = m > 0 ? "R" : "L", i = chain(`Front${S}`, [[0.5, 1.2, 0.56], [0.51, 1.12, 0.55], [0.51, 1.02, 0.51]].map(([x, y, z]) => V(x, y, m * z))); mark(fronts[S], (p) => [[i, smooth(1.2, 1.02, p.y)]]); }
  const CALM = { ...SOFT, maxAngle: 0.13, sheet: 0.42, backRoom: -0.002 }, BACK = [-0.36, 0, 0.36].map((z, i) => { const c = chain(`Back${i}`, (z ? [1.17, 1.07, 0.97, 0.88] : [1.17, 1.07, 0.97, 0.88, 0.79]).map((y) => V(-0.33 + Math.abs(z) * 0.45, y, z * lerp(1.15, 0.85, smooth(1.1, 0.75, y))))); chains[c].settings = CALM; return c; }); mark([...backs, curtain], (p) => { const k = FREE(p.y), x = clamp((p.z + 0.4) / 0.4, 0, 2), i = Math.min(1, Math.floor(x)), f = smooth(0, 1, x - i); return [[BACK[i], k * (1 - f)], [BACK[i + 1], k * f]]; }); // little and softly: the curtain is wide, and the armour lies close behind it
  own.swing = { name: "Swing", parts: /_Swing/, chains, hold: swinging(marks) };
  const hair = await fabric("crimson-ribbon/hair.webp", { wide: 0.2, size: 512, colour: [0.97, 0.97, 0.97], own: 0, deep: 0.95, high: 0.003, full: { high: 0.32, size: 448, gloss: 1, dark: 0.25 } }), SHINE = { rough: 0.36, sheen: 0.4, sheenColor: { cloud: "#ffe3f6", candy: "#e3fff6", neon: "#ffd6ef" }[look], coat: 0.2, shine: 1.5, foil: { shift: look === "neon" ? 0.14 : 0.2, shine: 0.3 } };
  return { extra: { [`${name}_Hair`]: { ...SHINE, art: hair, shapes: [...light(clad(hair, [under]), 0.4), ...light(clad(hair, fringe), 0.7, 0.003)] }, [`${name}_SwingHair`]: { ...SHINE, art: hair, shapes: [...clad(hair, [curtain, ...backs]), ...light(clad(hair, [...fronts.L, ...fronts.R], { turn: true }), 0.72, 0.0012)] } } };
});

await makeItems(ITEMS);
