// The Pastel Prism Guardian armour as loose items, after the user's own model (Pastel_Prism_Guardian.blend) and the three drawings they chose, in three looks. Run in the repo root:
//
//   node tools/wardrobe/pastel_prism.mjs [prism-crystal-top prism-glass-hair ...] [--out <folder>]
//
//   prism-crystal-...  Rainbow Crystal: clear crystal with rainbow light, crystals and little stars in it, a huge cut heart on the chest, glittering organza
//   prism-glass-...    Stained Glass Garden: coloured glass held by raised golden lines, a huge butterfly, a huge flower, tulips, petals at the hips, embroidered satin and lace
//   prism-jewel-...    Magic Jewel: plates like mother of pearl with rose-gold edges, huge cut jewels, a satin bow, pearls, quilted satin and pleats
//
// and the same three in strong colours, from the pictures in .../bold (from_model/bold_prints.py):
//
//   prism-aurora-...   Aurora Crystal: midnight blue and violet with northern lights, silver edges, a magenta heart
//   prism-ruby-...     Ruby Glass Garden: ruby, emerald and purple glass in gold, embroidery on deep purple, golden lace
//   prism-royal-...    Royal Jewel: royal purple, hot pink and turquoise with bright gold
//
// Each look has a body armour that ends in a V, a short skirt with hip plates, shoulder guards with a turned-up edge, arm guards with a plate on the back of the paw, a neck guard,
// leg guards with a knee plate, strap shoes with a heel and wavy hair to the shoulders. The shapes are nearly the same in all three, what they are made of and what lies on
// them differs (prism_shapes.mjs, plate_shapes.mjs). The pictures were drawn for this outfit (art/wardrobe_prints/pastel-prism-guardian).
// Afterwards: measure_room.mjs, fit.mjs and publish.mjs.
import "../character/control_rig/quiet.mjs";
import { C, DEG, HEAD, TAU, band, clad, clamp, edging, even, fabric, folds, gelPrint, gores, headAt, lacework, lerp, light, makeItems, neckline, panel, stays, torso } from "./outfit_kit.mjs";
import { laidOn } from "./daydream_shapes.mjs";
import { snugShorts } from "./draped_shapes.mjs";
import { SLEEVE, deg, evenly, onCloth, side, surf, swinging, tankTop } from "./foil_shapes.mjs";
import { closedUp, onBall, outline, plate, rim, traced } from "./plate_shapes.mjs";
import { HUES, JEWELS, cluster, cornersOf, crystal, dropCorners, facets, gem, heartCorners, heartLine, leaded, luck, ontoPicture, ovalCorners, pearl, pearls, ramp, satinBow, scroll, setting, starGem } from "./prism_shapes.mjs";
import { smoothArt, tinted } from "./sewn_shapes.mjs";
import { THREE, V, cushion, ink as dye, mix, moved, rounded, sheet, smooth, starOutline, tube } from "./soft_shapes.mjs";

const OUT = "pastel-prism-guardian/", SURF = "neon-surf-guardian/", WHITE = [1, 1, 1];

// ---- the same shapes in strong colours: prism-aurora-... (northern lights), prism-ruby-... (ruby, emerald and sapphire glass), prism-royal-... (hot pink, purple, turquoise, bright gold).
// Every colour below that stands in such a list is taken from it; the pictures lie, deepened, in the folder bold/.
const J = (...l) => ramp(...l), STRONG = {
  crystal: { id: "aurora", name: "PrismAurora", dyes: { "#f3ecfb": "#dde5ff", "#ecdcff": "#7f9cff", "#e9dcf8": "#7f9cff", "#d9bdf6": "#12cfe6", "#efe4fb": "#ffffff", "#e4cffb": "#ffffff", "#e6d2fb": "#ffffff", "#f3ecff": "#ffffff", "#f0dcff": "#ffffff", "#ffd94a": "#ffd02e" },
    hair: [[0, "#4316b4"], [0.3, "#3f2cf0"], [0.55, "#1868f6"], [0.78, "#00b4ee"], [1, "#14e8ae"]],
    jewels: { rose: J("#7a0070", "#c0008c", "#f21cae", "#ff52c8", "#ffc4ee"), crystal: J("#1c0ca0", "#4420e8", "#1c86ff", "#3cdcff", "#d8fbff"), lilac: J("#28059a", "#5210dc", "#7a2cff", "#a06aff", "#e2d2ff"), aqua: J("#005090", "#0090d0", "#00ccdc", "#40f0e4", "#d4fffa"), pink: J("#7a0070", "#c0008c", "#f21cae", "#ff52c8", "#ffc4ee") } },
  glass: { id: "ruby", name: "PrismRuby", dyes: { "#e8b06c": "#f0a226", "#fbeedd": "#4c1690", "#f7dfc2": "#c30f42", "#fbe6cf": "#c30f42", "#a6dfe2": "#0aa56c", "#f0b45a": "#ffb42e", "#ffd94a": "#ffc21e", "#e9dcf8": "#b45ce6", "#fff3e4": "#ffe9c4", "#ff8fb8": "#ff3566" },
    hair: [[0, "#860a32"], [0.35, "#c81046"], [0.7, "#ea2860"], [1, "#a812a0"]], streaks: ["#0da466", "#5c1ed4"], lace: [1, 0.62, 0.14],
    jewels: { pink: J("#64001c", "#a80028", "#e00a3c", "#ff3c60", "#ffb4be"), rose: J("#64001c", "#a80028", "#e00a3c", "#ff3c60", "#ffb4be") } },
  jewel: { id: "royal", name: "PrismRoyal", dyes: { "#ee9a84": "#ffae22", "#b68bec": "#7318e4", "#ac7fec": "#5f12d2", "#b07cf0": "#009fd8", "#fb6fb4": "#ff127e", "#55bfe0": "#00b0e2", "#ac7cea": "#7416ee", "#e4cffb": "#ffffff", "#ffdce8": "#ff7cc0", "#e9dcf8": "#ff7cc0", "#a5e2ee": "#00c0e2", "#ecdcff": "#ffffff", "#e6d2fb": "#ffffff", "#ffd94a": "#ffd02e" },
    hair: [[0, "#dc0a78"], [0.4, "#ff2896"], [0.66, "#a226ee"], [0.86, "#4438f4"], [1, "#0aa6f4"]],
    jewels: { pink: J("#7c0058", "#c4007c", "#f80c9c", "#ff42b4", "#ffb8e4"), aqua: J("#005a78", "#0092b4", "#00c8d8", "#3ceee6", "#d4fffa"), lilac: J("#28059a", "#5210dc", "#7a2cff", "#a06aff", "#e2d2ff"), lemon: J("#d07c00", "#f8a400", "#ffc60a", "#ffdf4e", "#fff4c0") } },
};
const SOFT_JEWELS = { ...JEWELS }, SOFT_HUES = { ...HUES }, STRONG_HUES = { rose: J("#8c0078", "#d4109c", "#ff48c4", "#ffc8f2"), violet: J("#3206a4", "#5e1ce0", "#9054ff", "#dccaff"), aqua: J("#0064a8", "#00a4e0", "#20e0f4", "#ccfcff"), lilac: J("#1424b8", "#2a5cf4", "#58a4ff", "#d2eaff"), peach: J("#008060", "#00c08a", "#40f0b4", "#d4ffee") };
let strong = null, LILAC, AQUA, ROSE, CREAM, GOLD, ROSEGOLD, SILVER, LEMON;
const ink = (hex) => dye(strong?.dyes[hex] || hex), drawn = (file) => `${OUT}${strong ? "bold/" : ""}${file}.webp`;
/** Chooses the colours for the next item. */
const paint = (look, bold) => { strong = bold ? STRONG[look] : null; [LILAC, AQUA, ROSE, CREAM, GOLD, ROSEGOLD, SILVER, LEMON] = ["#b68bec", "#8fdcea", "#ff9fcf", "#fbeedd", "#e9be82", "#ee9a84", "#f3ecfb", "#ffd94a"].map(ink); Object.assign(JEWELS, SOFT_JEWELS, strong?.jewels); Object.assign(HUES, SOFT_HUES, strong && STRONG_HUES); LOOKS = looks(); if (strong) Object.assign(LOOKS[look], { name: strong.name, hair: steps(...strong.hair), streaks: (strong.streaks || []).map(dye) }); };

// ---- materials: name -> how it is made; tone: the colour of shapes without a tint of their own
const PLATE = { rough: 0.2, coat: 0.6, relief: 0.8, shine: 2 };
const film = (wide = 0.5, more = {}) => fabric(drawn(strong?.id === "royal" ? "jewel-pearl" : "crystal-film"), { wide, size: 640, own: 1, deep: 1, high: 0.001, quality: 80, bumpy: 256, bumpQuality: 60, ...more });
const pearly = (colour, more = {}) => fabric(`${SURF}pearl.webp`, { wide: 0.3, size: 384, colour, own: 0.3, deep: 0.55, high: 0.0004, quality: 74, bumpy: 192, ...more });
const holo = () => fabric(drawn("jewel-pearl"), { wide: 0.62, size: 640, own: 1, deep: 1, high: 0.0006, quality: 80, bumpy: 192 });
const satin = (more = {}) => fabric("ribbon-doll/silk-ribbon.webp", { wide: 0.16, size: 384, colour: WHITE, own: 0, deep: 0.5, high: 0.0012, quality: 74, bumpy: 256, full: { high: 0.25, size: 256, dark: 0.2 }, ...more });
const print = (file, o) => gelPrint(drawn(file), { threads: 0.0002, bright: 0.68, rich: 1.22, quality: 82, bumpy: 256, dark: 0.1, ...o, ...(strong && FULL) }), pane = (file, o) => leaded(drawn(file), { bright: 0.7, rich: 1.12, ...o, ...(strong && FULL) }), FULL = { bright: 0.96, rich: 1.04 };
const PAINT = { rough: 0.3, coat: 0.4, shine: 1.4, glow: 0.1, foil: { shift: 0.05, shine: 0.3 } }, PANE = { rough: 0.75, coat: 0.55, relief: 1.5, shine: 1.6, glow: 0.12, foil: { shift: 0.04, shine: 0.35 } };
const PALE = { bright: 0.86, rich: 0.85 };
const SPARKLE = (across, share, bright = 0.95) => ({ across, down: across, share, bright, round: 1 });
const materials = () => ({
  // clear crystal, and what one sees through it
  Shell: { make: () => film(0.55), rough: 0.08, coat: 0.7, relief: 0.6, shine: 2.6, foil: { shift: 0.3, shine: 1, clear: [0.06, 0.4] }, glitter: SPARKLE(20, 0.45) },
  Film: { make: () => film(0.55), rough: 0.28, coat: 0.45, shine: 1.6, glow: 0.1, foil: { shift: 0.3, shine: 0.5 }, tone: ink("#f3ecff") },
  Front: { tile: 0.9, make: () => print("crystal-front", { tile: 0.9, size: 1152 }), ...PAINT }, Back: { tile: 0.84, make: () => print("crystal-back", { tile: 0.84, size: 1024 }), ...PAINT },
  Butterfly: { make: () => pane("glass-front", { tile: 0.79, size: 1280 }), ...PANE }, Flower: { make: () => pane("glass-back", { tile: 0.76, size: 1152 }), ...PANE },
  Petal: { make: () => pane("glass-petal", { tile: 0.23, size: 512, line: 11, high: 0.003, bright: 0.82, rich: 1.08 }), ...PANE }, Tulip: { make: () => pane("glass-tulip", { tile: 0.42, size: 640, line: 15 }), ...PANE }, Vine: { make: () => pane(strong ? "glass-leaves" : "glass-vine", { tile: 0.27, size: 576, line: 15, high: 0.0036 }), ...PANE }, Leaves: { make: () => pane("glass-leaves", { tile: 0.26, size: 512, line: 16, high: 0.0036, ...PALE }), ...PANE },
  Holo: { make: holo, ...PLATE, foil: { shift: 0.32, shine: 0.85 }, turn: 0.4 },
  Rim: { make: () => pearly(WHITE, { deep: 0.4 }), rough: 0.2, coat: 0.6, relief: 0.6, shine: 2, foil: { shift: 0.05, shine: 0.6 } },
  Cream: { make: () => pearly(WHITE, { deep: 0.5 }), rough: 0.24, coat: 0.6, relief: 0.7, shine: 1.8, foil: { shift: 0.05, shine: 0.45 }, tone: ink("#f7dfc2") },
  Jewels: { art: smoothArt, flat: true, rough: 0.07, coat: 0.9, shine: 2.2, glow: 0.07, foil: { shift: 0.12, shine: 0.7 } },
  Pearls: { art: smoothArt, rough: 0.22, coat: 0.6, shine: 1.8, foil: { shift: 0.05, shine: 0.6 }, tone: ink("#fff3ee"), whole: true },
  Satin: { make: satin, rough: 0.36, coat: 0.22, sheen: 0.35, sheenColor: "#fff0fa", shine: 1.6, tone: LILAC, foil: { shift: 0.06, shine: 0.3 } },
  Quilt: { make: () => fabric("rainbow-puffer/quilt.webp", { wide: 0.25, size: 512, colour: ink("#ac7fec"), own: 0, deep: 0.9, high: 0.006, quality: 80, bumpy: 512, full: { high: 0.8, size: 384, dark: 0.45 } }), rough: 0.36, coat: 0.2, sheen: 0.35, sheenColor: "#fbeeff", shine: 1.8, foil: { shift: 0.08, shine: 0.35 } },
  Jacquard: { make: () => print("embroidery", { tile: 0.78, size: 1280, bright: 0.8, rich: 1.4, threads: 0.0024, bumpy: 1024, dark: 0.7 }), rough: 0.55, sheen: 0.35, sheenColor: "#fff6e6", coat: 0.06 },
  Lace: { make: () => lacework("ribbon-doll/lace.webp", { size: [256, 384], colour: strong?.lace || [1, 0.9, 0.77], deep: 0.8, full: { across: 256, high: 1, plump: 1, dark: 0.9, gloss: 1 } }), rough: 0.8, sheen: 0.3, sheenColor: "#fff4e4" },
  Organza: { make: () => film(0.8, { size: 512 }), rough: 0.35, coat: 0.2, sheen: 0.4, sheenColor: "#f6eaff", shine: 1.4, foil: { shift: 0.35, shine: 0.7, clear: [0.5, 0.82] }, glitter: SPARKLE(46, 0.6), tone: ink("#e4cffb") },
  Tulle: { make: () => film(0.4, { size: 256 }), rough: 0.5, foil: { shift: 0.4, shine: 0.6, clear: [0.42, 0.75] }, glitter: SPARKLE(26, 0.75, 1.1), tone: ink("#ecdcff") },
  Shimmer: { make: () => film(0.6, { size: 384 }), rough: 0.4, coat: 0.2, shine: 1.4, glow: 0.05, foil: { shift: 0.3, shine: 0.45 }, glitter: { ...SPARKLE(40, 0.6), whole: 1 }, tone: ink("#e6d2fb") }, // glittering cloth one cannot see through
  Fluff: { make: () => fabric("durian-candy/fleece.webp", { wide: 0.16, size: 320, colour: WHITE, own: 0, deep: 0.45, high: 0.006, quality: 74, bumpy: 256, full: { high: 0.6, size: 256, dark: 0.35 } }), rough: 0.95, sheen: 0.6, sheenColor: "#ffffff", glow: 0.12, fur: { shells: 8, length: 0.02, hair: 0.012, droop: 0.2, curl: 0.3, root: 0.8 } },
  Patent: { art: smoothArt, rough: 0.14, coat: 0.8, shine: 2, tone: ink("#fb6fb4"), foil: { shift: 0.06, shine: 0.6 } },
  Pleats: { make: satin, rough: 0.34, coat: 0.22, sheen: 0.35, sheenColor: "#fff0fa", shine: 1.6, foil: { shift: 0.06, shine: 0.3 }, glitter: { ...SPARKLE(12, 0.35), whole: 1 } },
  Heel: { art: smoothArt, flat: true, rough: 0.06, coat: 0.9, shine: 2.2, glow: 0.1, foil: { shift: 0.14, shine: 0.8 } },
  Lining: { art: smoothArt, rough: 0.6, tone: ink("#e9dcf8") },
});
const steps = (...list) => (x) => { const l = list.map(([k, c]) => [k, ink(c)]); let i = 1; while (i < l.length - 1 && l[i][0] < x) i++; return mix(l[i - 1][1], l[i][1], clamp((x - l[i - 1][0]) / (l[i][0] - l[i - 1][0]))); };
const METAL = { rough: 0.24, coat: 0.5, relief: 0.6, metal: 0.62, shine: 2.2, glow: 0.06, foil: { shift: 0.03, shine: 0.5 } };
const looks = () => ({
  crystal: { name: "PrismCrystal", trim: SILVER, wire: 0.0112, hair: steps([0, "#f8c6ea"], [0.3, "#e8b2f1"], [0.55, "#c4a2f7"], [0.8, "#98c6f2"], [1, "#86dcd8"]), streaks: [ink("#ffffff"), ink("#ffd9ee")] },
  glass: { name: "PrismGlass", trim: ink("#e8b06c"), wire: 0.0112, hair: steps([0, "#d96f79"], [0.4, "#e58a8f"], [0.75, "#ee9ea0"], [1, "#cf90c4"]), streaks: [ink("#8fcfb2"), ink("#a583dc")] },
  jewel: { name: "PrismJewel", trim: ROSEGOLD, wire: 0.0088, hair: steps([0, "#ee62a6"], [0.42, "#f27cb8"], [0.68, "#c98ce6"], [0.88, "#93a0f0"], [1, "#7fc2ee"]), streaks: [] },
});
let LOOKS; paint();

/** Collects the shapes of one item by what they are made of. */
function pieces(look) {
  const L = LOOKS[look], K = { parts: {}, frame: null, count: 0 };
  const put = (to, ...s) => { for (const x of s.flat(9)) if (x) (K.parts[to] ||= []).push(K.frame ? moved(x, K.frame) : x); return s.flat(9); };
  /** The round edge of a piece. */
  const wire = (line, r = L.wire, { colour = L.trim, mid = [C, 0.8, 0], closed = true, seg = 150, b = r, round = 8 } = {}) => put("Rim", tinted([tube(line, { closed, a: r, b, mid, seg, round })], colour));
  /** A plate with its edge. to: what it is made of; on the crystal look a clear shell lies over it. Returns its upper side; .low: its floor, on which things lie under the shell. */
  const add = (on, loop, { to, picture, line = L.wire, thick = 0.016, shell = look === "crystal", gap = 0.012, tone, base = 0, ...o } = {}) => {
    const k = K.count++, shift = [(k * 0.377) % 1, (k * 0.619) % 1], s = plate(on, loop, { ...o, base, thick, calm: true }); if (tone) s.tint = () => tone; if (picture) s.picture = picture; else s.shift = shift; put(to, s);
    if (shell) { const c = plate(on, loop, { ...o, base, thick: thick + gap, calm: true }); c.shift = shift; put("Shell", c); }
    const high = thick + (shell ? gap : 0), n = o.n || 72; if (line) put("Rim", tinted([rim(on, loop, { centre: o.centre, n, far: 0.001, off: base + high * 0.46, a: Math.max(line, high * 0.56), b: line, round: 8 })], L.trim));
    return Object.assign((x, y, off = 0) => on(x, y, base + high + off), { low: (x, y, off = 0) => on(x, y, base + thick + off), high });
  };
  /** A cut jewel in its setting. kind: heart, oval, drop, star. */
  const jewel = (on, kind, r, { at = [0, 0], turn = 0, tone, high = r * 0.36, wide = 0.78, gold = L.trim, w = Math.min(0.011, r * 0.12), seed = 1, frame = true, sink } = {}) => {
    const line = { heart: () => heartLine(r), oval: () => (t) => [r * Math.cos(t * TAU), r * wide * Math.sin(t * TAU)], drop: () => outline(dropCorners(r * 0.62, r), 0.12), star: () => rounded(Array.from({ length: 10 }, (_, i) => { const a = Math.PI / 2 + (i * Math.PI) / 5, d = i % 2 ? r * 0.56 : r; return [Math.cos(a) * d, Math.sin(a) * d]; }), 0.14) }[kind]();
    put("Jewels", kind === "star" ? starGem(on, r, { at, turn, high, sink, tone: tone || JEWELS.lemon }) : gem(on, { heart: () => heartCorners(r), oval: () => ovalCorners(r, r * wide), drop: () => dropCorners(r * 0.62, r) }[kind](), { at, turn, high, tone, seed, sink, table: kind === "drop" ? 0.46 : 0.54 }));
    if (frame) put("Rim", tinted([setting(on, line, w, { at, turn, off: Math.min(w * 0.7, high * 0.3), grow: 1 + (0.35 * w) / r })], gold));
  };
  /** A small padded golden star. */
  const star = (on, r, at, turn = 0, colour = LEMON) => put("Pearls", tinted([laidOn(on, cushion(starOutline(r, 0.54, 0.2), r * 0.42, { around: 40, rings: 4, back: 0.3 }), { at, turn, off: 0.0008 })], colour));
  const crystals = (on, x, y, size, o) => put("Jewels", cluster(on, x, y, size, o));
  return Object.assign(K, { put, wire, add, jewel, star, crystals });
}

/** Gives every part its material. more: { [part]: changes }. */
async function dress(look, name, K, { extra, ...more } = {}) {
  const M = { ...extra }, MATERIALS = materials();
  for (const [part, shapes] of Object.entries(K.parts)) {
    const m = { ...MATERIALS[part], ...(part === "Rim" && (look !== "crystal" || strong) ? METAL : {}), ...more[part] }, { make, art = await make(), tone, flat, whole, tile, turn, share = 0.75, error = 0.003, ...looks } = m;
    if (strong) { if (looks.sheen) looks.sheen *= 0.25; if (part === "Jewels") looks.foil = { shift: 0.1, shine: 0.3 }; } // no pale veil over strong colours
    if (tone) for (const s of shapes) s.tint ||= () => tone;
    for (const s of shapes) { if (s.done) continue; if (s.picture) ontoPicture(s, art, s.picture); else if (art.wide) { clad(art, [s], { turn: s.across }); if (s.shift) for (let i = 0; i < s.uv.length; i += 2) { s.uv[i] += s.shift[0]; s.uv[i + 1] += s.shift[1]; } } }
    if (part === "Rim") { /* these are built with as few points as they need; simplified, a round wire gets edges */ } else if (!flat && !whole) light(shapes.filter((s) => !s.keep), share, error, Boolean(shapes[0].picture)); else if (whole) light(shapes.filter((s) => !s.ball), 0.8, 0.004);
    M[`${name}_${part}`] = { ...looks, art, shapes };
  }
  return M;
}
const ITEMS = {};
/** One item in all three looks: make(look, K, item) fills K and may return changes for dress(). */
function item(id, slot, make, more = {}) {
  for (const bold of [false, true]) for (const look of Object.keys(LOOKS)) { const name = `${bold ? STRONG[look].name : LOOKS[look].name}${id.replace(/(^|-)(.)/g, (_, a, c) => c.toUpperCase())}`; ITEMS[`prism-${bold ? STRONG[look].id : look}-${id}`] = { slot, node: name, ...more, async make() { paint(look, bold); const K = pieces(look), o = await make(look, K, this, name); return dress(look, name, K, o); } }; }
}
/** A line given for one side, mirrored to the other: a closed outline from the top down and up again. */
const twoSided = (half) => [...half, ...half.filter(([x]) => x !== 0).reverse().map(([x, y]) => [-x, y])];
/** A bent line through [x, y], the same on both sides. */
const bent = (...l) => (x) => { const a = Math.abs(x); let i = 1; while (i < l.length - 1 && l[i][0] < a) i++; return lerp(l[i - 1][1], l[i][1], clamp((a - l[i - 1][0]) / (l[i][0] - l[i - 1][0]))); };
/** Places along a list of [degrees from the front, height], softly. */
const eased = (list) => (d) => { let i = 1; while (i < list.length - 1 && list[i][0] < d) i++; return lerp(list[i - 1][1], list[i][1], smooth(list[i - 1][0], list[i][0], d)); };

// ================================================================ the body armour: one plate from the neck down to a V over the skirt, a back plate, open at the waist on both sides
item("top", "top", async (look, K, own) => {
  const { put, wire, add, jewel, star, crystals } = K, hem = eased([[0, 0.606], [38, 0.61], [62, 0.655], [104, 0.66], [138, 0.612], [180, 0.606]]), T = tankTop({ low: (t) => hem(side(t)), thick: 0.002, tuck: [0.3, 0.29], place: (x, y) => [x, y], strip: (v, x) => [v * 0.5, x] }), cloth = { crystal: "Film", glass: "Leaves", jewel: "Quilt" }[look];
  const wideAt = (a) => { const q = T.on(0.87, a).p; return Math.hypot(q.x - C, q.z); };
  // The cloth is laid out in one piece by where it is on the body, so that the picture runs on over straps and armholes.
  for (const [s] of T.printed) { const P = s.g.attributes.position; s.uv = new Float32Array(2 * P.count); for (let i = 0; i < P.count; i++) { const x = P.getX(i) - C, z = P.getZ(i), a = Math.atan2(z, x), u = s.pat && Math.abs(Math.abs(a) - Math.PI) < 1e-4 ? (s.pat[2 * i] < 0.5 ? -Math.PI : Math.PI) : a; s.uv[2 * i] = T.far(u); s.uv[2 * i + 1] = P.getY(i) + 0.8 * Math.max(0, wideAt(a) - Math.hypot(x, z)); } const old = s.tint; if (look === "crystal") s.tint = old ? (...a) => mix(ink("#efe4fb"), WHITE, 0).map((v, i) => v * old(...a)[i]) : () => ink("#efe4fb"); if (look === "glass") s.picture = { middle: [0, 0.7], scale: 1 }; put(cloth, s); }
  for (const line of T.lines) wire(line, 0.0098, { seg: line.length > 80 ? 230 : 140 });
  for (const m of [1, -1]) wire(even(Array.from({ length: 50 }, (_, i) => { const t = deg(m * lerp(40, 140, i / 49)); return torso(Math.max(0.6, hem(side(t))), t, 0.018).p.setY(hem(side(t))); }), 1), 0.0092, { seg: 90, closed: false });
  // The surface the plates lie on. Below the waist it stands out a little, to lie over a skirt.
  const Y = 0.705, onBody = (d) => onCloth((t, h, o = 0) => torso(clamp(h, 0.4, 0.985), t, Math.max(T.off(clamp(h, 0.66, 0.985)), 0.02) + 0.003 + o), deg(d), Y, { reach: 0.52 }), F = onBody(0), B = onBody(180);
  if (look !== "jewel") {
    const front = add(F, outline(twoSided([[0, 0.176], [0.2, 0.183], [0.315, 0.166], [0.392, 0.112], [0.428, 0.035], [0.424, -0.04], [0.376, -0.096], [0.3, -0.13], [0.22, -0.172], [0.12, -0.235], [0, -0.285]]), 0.13), { to: look === "crystal" ? "Front" : "Butterfly", picture: look === "crystal" ? { middle: [0, 0.02], spot: [0.5, 0.36] } : { middle: [0, 0.03], spot: [0.5, 0.36] }, thick: 0.02, edge: 0.018, n: 170, inner: 13, ridge: 0.26, centre: [0, 0] });
    const back = add(B, outline(twoSided([[0, 0.17], [0.19, 0.176], [0.285, 0.152], [0.325, 0.09], [0.334, 0.0], [0.316, -0.066], [0.27, -0.108], [0.19, -0.136], [0, -0.148]]), 0.13), { to: look === "crystal" ? "Back" : "Flower", picture: look === "crystal" ? { middle: [0, 0.01], spot: [0.5, 0.52] } : { middle: [0, 0.022], spot: [0.5, 0.425] }, thick: 0.02, edge: 0.018, n: 140, inner: 11, ridge: 0.2, centre: [0, 0] });
    if (look === "crystal") {
      jewel(front, "heart", 0.158, { at: [0, 0.028], tone: JEWELS.rose, high: 0.05, w: 0.0078, seed: 4 });
      crystals(front.low, 0, -0.262, 0.15, { high: 0.0105, seed: 2, spread: 0.72 }); for (const m of [1, -1]) crystals(front.low, m * 0.335, -0.085, 0.12, { high: 0.0105, seed: m > 0 ? 3 : 5, turn: m * 0.12, n: 7 });
      for (const [x, y, r, a] of [[0.215, -0.075, 0.02, 0.2], [-0.225, -0.06, 0.022, -0.1], [0.3, 0.1, 0.018, 0.3], [-0.3, 0.115, 0.017, 0], [0.13, -0.135, 0.015, 0.1], [-0.12, -0.15, 0.016, 0.4]]) star(front.low, r, [x, y], a);
      crystals(back.low, 0, -0.125, 0.19, { high: 0.0105, seed: 6, spread: 0.8 }); for (const m of [1, -1]) crystals(back.low, m * 0.22, -0.1, 0.1, { high: 0.0105, seed: m > 0 ? 8 : 9 });
    } else {
      jewel(front, "heart", 0.042, { at: [0, 0.034], tone: JEWELS.pink, high: 0.024, w: 0.0068 });
      for (let i = 0; i < 9; i++) { const a = (i / 8) * TAU, r = i < 8 ? 0.03 : 0; put("Pearls", tinted([pearl(back(r * Math.cos(a), 0.024 + r * Math.sin(a), 0.004).p, i < 8 ? 0.0125 : 0.018, 12)], ink("#f0b45a"))); }
    }
  } else {
    // Small golden pearls sit where the seams of the quilt cross.
    const turnAt = (x) => { let a = 0, b = Math.PI; for (let i = 0; i < 22; i++) { const c = (a + b) / 2; if (T.far(c) < Math.abs(x)) a = c; else b = c; } return Math.sign(x || 1) * a; }, tile = 0.25;
    for (let i = -11; i <= 11; i++) for (let j = -8; j <= 0; j++) for (const [dx, dy] of [[0, 0], [0.25, 0.26]]) { const x = (0.5 * i + dx) * tile, y = 1 - (0.5 * (j + 8) + dy) * tile, t = turnAt(x), d = side(t); if (Math.abs(x) > T.long / 2 - 0.02 || y > T.rim(t) - 0.02 || y < hem(d) + 0.022 || d < 32 || d > 150) continue; put("Pearls", tinted([pearl(T.on(y, t, 0.0035).p, 0.0085, 8)], ink("#ffd9c2"))); }
    const v = (d) => (on) => add(on, outline(twoSided(d === 0 ? [[0, -0.128], [0.1, -0.098], [0.22, -0.056], [0.36, -0.022], [0.43, -0.03], [0.432, -0.074], [0.38, -0.112], [0.24, -0.166], [0.12, -0.226], [0, -0.284]] : [[0, -0.066], [0.2, -0.05], [0.33, -0.034], [0.345, -0.06], [0.315, -0.1], [0.2, -0.132], [0, -0.146]]), 0.12), { to: "Holo", thick: 0.018, edge: 0.016, n: 170, inner: 5, ridge: d ? 0.3 : 0.39, spine: d ? bent([0, -0.106], [0.2, -0.091], [0.33, -0.064]) : bent([0, -0.206], [0.1, -0.167], [0.22, -0.114], [0.36, -0.072], [0.42, -0.056]), centre: [0, d ? -0.106 : -0.206] }); v(0)(F); v(180)(B);
    put("Satin", satinBow((x, y, o) => F(x, y, o), 0.365, 0.142, { at: [0, 0.052], high: 0.052, tint: ink("#b07cf0") }));
    const top = (x, y, o = 0) => F(x, y, o + 0.034); jewel(top, "heart", 0.132, { at: [0, 0.044], tone: JEWELS.pink, high: 0.05, w: 0.0128, seed: 3 });
    for (const [x, y, r, k] of [[0, -0.158, 0.054, 1], [0.1, -0.104, 0.045, 2], [-0.1, -0.104, 0.045, 5]]) { jewel((a, b, o = 0) => F(a, b, o + 0.021), "drop", r, { at: [x, y], tone: JEWELS.aqua, high: 0.02, w: 0.0062, seed: k }); }
    const ring = Array.from({ length: 80 }, (_, i) => { const a = (i / 80) * TAU; return B(0.176 * Math.cos(a), 0.05 + 0.152 * Math.sin(a), 0.012).p; }); put("Pearls", pearls(ring, 0.0165, { closed: true, detail: 12 })); jewel((x, y, o = 0) => B(x, y, o + 0.004), "star", 0.142, { at: [0, 0.046], high: 0.05, w: 0.0082 });
  }
  const pulled = (k0) => (p) => V(p.x - C, 0, p.z).normalize().multiplyScalar(k0 * smooth(0.68, 0.6, p.y) * (1 - smooth(0.46, 0.52, Math.abs(p.z)))); const E = skirtShape(look), over = (p) => { const t = Math.atan2(p.z, p.x - C), q = torso(clamp(p.y, 0.4, 0.985), t, 0.023).p, far = Math.hypot(q.x - C, q.z); return V(p.x - C, 0, p.z).normalize().multiplyScalar(Math.max(0, E.env(t, Math.min(p.y, E.TOP + 0.03)) + 0.014 - far) * smooth(0.672, 0.612, p.y)); };
  own.morphs = { PantsOn_Fit: pulled(0.018), SkirtOn_Fit: over };
  const hold = stays(Object.values(K.parts).flat(), []); void hold; own.rooted = { still: (p) => smooth(0.84, 0.74, p.y) };
  return { Leaves: { make: () => pane(strong ? "glass-leaves" : "glass-vine", { tile: 0.36, size: 640, line: 15, high: 0.0036 }) } };
});

// ================================================================ the skirt: short, on eight chains that swing; hip plates in front and behind on both sides
/** The shape of the skirt; the body armour makes room for it. env(t, y): how far out it reaches, round all folds. */
const skirtShape = (() => { const kept = {}; return (look) => kept[look] ||= (() => {
  const TOP = 0.604, sides = (d, front, middle, back) => lerp(lerp(front, middle, smooth(18, 80, d)), back, smooth(105, 160, d));
  const hullOf = Array.from({ length: 180 }, (_, i) => { const t = (i / 180) * TAU; return Math.max(...[0.545, 0.57, 0.6].map((y) => { const p = torso(y, t).p; return Math.hypot(p.x - C, p.z); })); }), hullSoft = hullOf.map((_, i) => [-6, -4, -2, 0, 2, 4, 6].reduce((a, k) => a + hullOf[(i + k + 180) % 180] / 7, 0)), hull = (t) => { const x = (((t / TAU) % 1) + 1) % 1 * 180, i = Math.floor(x); return lerp(hullSoft[i % 180], hullSoft[(i + 1) % 180], x - i); };
  const hem = (t) => sides(side(t), ...{ crystal: [0.292, 0.284, 0.262], glass: [0.316, 0.308, 0.284], jewel: [0.296, 0.288, 0.264] }[look]), FLARE = { crystal: [0.12, 0.15, 0.14], glass: [0.115, 0.14, 0.135], jewel: [0.125, 0.16, 0.15] }[look], flare = (t) => sides(side(t), ...FLARE), behind = (t) => 0.03 * smooth(118, 162, side(t)); // fuller behind: the penguin's little tail stays under it
  const WAVES = { crystal: 16, glass: 12, jewel: 30 }[look], AMP = { crystal: 0.013, glass: 0.0065, jewel: 0.011 }[look], w = (t) => (look === "jewel" ? folds(t, WAVES) : Math.sin(WAVES * t + Math.PI / 2)), base = (t, v) => hull(t) + 0.02 + flare(t) * (1 - (1 - clamp(v)) ** 1.45) + behind(t) * smooth(0.05, 0.62, v) + (v > 1 ? (v - 1) * 0.09 : 0);
  const cloth = (t, v, off = 0, deep = 1) => V(C, lerp(TOP, hem(t), v), 0).addScaledVector(way_(t), base(t, v) + deep * AMP * clamp(0.25 + 0.85 * v) * w(t) + off), env = (t, y) => { const v = Math.max(0, (TOP - y) / (TOP - hem(t))); return base(t, v) + AMP * 1.15 + 0.012 * smooth(0, 0.3, v); };
  return { TOP, hem, base, cloth, env, WAVES, AMP };
})(); })();
const SWING = { legs: 0.02, stiffness: 120, tipSoftness: 0.7, damping: 13, boost: 0.4, gravity: 3, maxAngle: 0.6, inward: 0.5, breeze: 0.3, travelDrag: 0.03 };
item("skirt", "skirt", async (look, K, own) => {
  const { put, wire, add, jewel, star, crystals } = K, { TOP, hem, base, cloth, env, WAVES, AMP } = skirtShape(look);
  const frill = (n, from, to, out, amp, phase = 0) => (u, v) => { const t = u * TAU, k = Math.sin(n * t + phase); return cloth(t, lerp(from, to, v), out[0] + (out[1] - out[0]) * v ** 0.8 + amp * v ** 0.7 * k, 0.6 * (1 - v)).add(V(0, 0.005 * v * k, 0)); };
  if (look === "crystal") {
    const inner = gores((u, v) => cloth(u * TAU, 0.9 * v, -0.012), WAVES * 10, 8, WAVES); put("Shimmer", inner); put("Shimmer", gores(frill(40, 0.74, 1.07, [-0.026, -0.006], 0.012), 320, 5, 40)); put("Organza", gores((u, v) => cloth(u * TAU, 0.93 * v, 0.002), WAVES * 10, 9, WAVES)); put("Organza", gores(frill(34, 0.8, 1.06, [0.004, 0.022], 0.015, 0.7), 306, 6, 34));
    wire(Array.from({ length: 306 }, (_, i) => frill(34, 0.8, 1.06, [0.004, 0.022], 0.015, 0.7)(i / 306, 1)), 0.0032, { seg: 420, round: 6, colour: ink("#f0dcff") });
  }
  if (look === "glass") {
    const s = sheet((u, v) => cloth(u * TAU, 0.985 * v), 240, 14, { seam: true }); for (let i = 0; i < s.uv.length; i += 2) { s.uv[i] = s.pat[i] * 5 + 0.5; s.uv[i + 1] = lerp(0.2, 0.955, s.pat[i + 1]); } s.done = true; s.keep = true; put("Jacquard", outsideC(s));
    put("Lining", tinted([gores((u, v) => cloth(u * TAU, 1.06 * v, -0.012), 96, 5, 12)], ink("#fbe6cf"))); const lace = { shape: 512 / 763 }; put("Lace", Object.assign(edging(lace, (u, v) => { const t = u * TAU, k = Math.sin(40 * t); return cloth(t, lerp(0.85, 1.15, v), 0.006 + 0.012 * v + 0.006 * v * k); }, 0.1, 360, 4, { round: true }), { done: true, keep: true }));
  }
  if (look === "jewel") {
    const tone = (t) => mix(ink("#55bfe0"), ink("#ac7cea"), smooth(20, 23, side(t)) * smooth(160, 157, side(t))), s = gores((u, v) => cloth(u * TAU, 0.95 * v), WAVES * 10, 10, WAVES); s.tint = (p) => tone(Math.atan2(p.z, p.x - C)); put("Pleats", s); put("Shimmer", gores((u, v) => cloth(u * TAU, 1.02 * v, -0.034), WAVES * 6, 5, WAVES));
    for (const [n, from, to, out, amp, k] of [[46, 0.78, 1.1, [-0.016, 0.004], 0.011, 0], [40, 0.74, 1.15, [-0.03, -0.012], 0.012, 1]]) put("Tulle", gores(frill(n, from, to, out, amp, k), n * 8, 5, n));
  }
  { const band_ = panel((u, v) => cloth(u * TAU, lerp(-0.05, 0.05, v), 0.006), 120, 3); put(look === "jewel" ? "Holo" : look === "glass" ? "Rim" : "Film", tinted([band_], look === "glass" ? LOOKS.glass.trim : WHITE)); for (const v of [-0.05, 0.05]) wire(Array.from({ length: 100 }, (_, i) => cloth((i / 100) * TAU, v, 0.007, 0)), 0.0068, { seg: 170, mid: [C, TOP, 0] }); }
  // The surface the plates lie on: round all folds. For a place (angle, height).
  const S = surf((t, y) => V(C, y, 0).addScaledVector(way_(t), env(t, y)), (p) => V(C, p.y, 0), 0.006), at = (d, y, reach = 0.75) => onCloth((a, b, o = 0) => S(a, clamp(b, 0.2, 0.72), o), deg(d), y, { reach });
  if (look === "crystal") for (const d of [0, 180]) { const top = add(at(d, 0.42, 0.4), outline(twoSided([[0, 0.15], [0.12, 0.15], [0.155, 0.02], [0.176, -0.12], [0.15, -0.152], [0, -0.158]]), 0.1), { to: "Shimmer", shell: false, line: 0.0072, thick: 0.009, edge: 0.01, base: 0.002, n: 90, inner: 6, ridge: 0.05, centre: [0, 0] }); void top; }
  for (const m of [1, -1]) {
    const on = at(90 * m, 0.46), X = (x) => m * x, turnTo = (list) => list.map(([x, y]) => [X(x), y]);
    if (look === "glass") {
      // Petals of glass, a fan of three in front and one behind, with one more between them; golden stamens where they meet.
      const petal = (x0, y0, a, long, wide, base_) => { const c = Math.cos(a), k = Math.sin(a), pts = [[0.16, 0.03], [0.62, 0.3], [0.96, 0.6], [0.92, 0.8], [0.55, 0.95], [0, 1.02]], loop = outline([[0, 0], ...pts, ...pts.slice(0, -1).reverse().map(([x, y]) => [-x, y])].map(([x, y]) => { const p = x * wide, q = -y * long; return [x0 + c * p - k * q, y0 + k * p + c * q]; }), 0.2); add((x, y, o) => on(x, y, o), loop, { to: "Petal", picture: { middle: [x0, y0], turn: a, spot: [0.5, 0.01], scale: (2.05 * wide) / 0.23 }, line: 0.0094, thick: 0.014, edge: 0.013, base: base_, n: 84, inner: 7, ridge: 0, centre: [x0 + k * long * 0.6, y0 - c * long * 0.6] }); };
      petal(0, 0.1, 0, 0.27, 0.1, 0.004);
      for (const e of [1, -1]) { const x = X(e * (e > 0 ? 0.44 : 0.4)), y = 0.142, f = m * e; petal(x, y, f * 0.86, 0.29, 0.1, 0.012); petal(x, y, -f * 0.8, 0.27, 0.095, 0.014); petal(x, y, f * 0.02, 0.32, 0.108, 0.03);
        for (let i = 0; i < 7; i++) { const a = (i / 6) * TAU, r = i < 6 ? 0.023 : 0; put("Pearls", tinted([pearl(on(x + r * Math.cos(a), y - 0.012 + r * Math.sin(a), 0.05).p, i < 6 ? 0.0115 : 0.0165, 10)], ink("#f0b45a"))); }
        for (const a of [-0.5, -0.17, 0.17, 0.5]) { const L = 0.085, q = Array.from({ length: 7 }, (_, i) => { const d = (i / 6) * L; return on(x + Math.sin(a) * d, y - 0.02 - Math.cos(a) * d, 0.05 + 0.006 * Math.sin((i / 6) * Math.PI)).p; }); wire(q, 0.003, { closed: false, seg: 10, round: 6 }); put("Pearls", tinted([pearl(q[6], 0.0072, 8)], ink("#f0b45a"))); } }
      continue;
    }
    const lower = add((x, y, o) => on(x, y, o), outline(turnTo([[0, 0.13], [0.34, 0.13], [0.57, 0.095], [0.7, 0.0], [0.692, -0.1], [0.56, -0.17], [0.36, -0.145], [0.15, -0.108], [0, -0.1], [-0.13, -0.106], [-0.33, -0.142], [-0.51, -0.164], [-0.63, -0.098], [-0.64, 0.0], [-0.52, 0.095], [-0.32, 0.13]]), 0.14), { to: look === "crystal" ? "Film" : "Holo", thick: 0.015, edge: 0.016, base: 0.004, n: 180, inner: 8, ridge: 0.52, centre: [0, -0.01] });
    const upper = add((x, y, o) => on(x, y, o), outline(turnTo([[0, 0.196], [0.23, 0.186], [0.43, 0.14], [0.55, 0.055], [0.61, -0.012], [0.51, 0.0], [0.38, 0.034], [0.2, 0.066], [0, 0.074], [-0.19, 0.066], [-0.36, 0.034], [-0.48, 0.0], [-0.56, -0.008], [-0.5, 0.055], [-0.39, 0.14], [-0.22, 0.186]]), 0.14), { to: look === "crystal" ? "Film" : "Holo", thick: 0.014, edge: 0.014, base: 0.03, n: 170, inner: 6, ridge: 0.45, centre: [0, 0.11] });
    if (look === "crystal") {
      for (const [x, y, size, a, k] of [[0.52, -0.132, 0.14, 0.05, 1], [-0.46, -0.128, 0.13, -0.05, 2], [0, -0.09, 0.12, 0, 3], [0.26, -0.112, 0.09, 0.1, 4], [-0.2, -0.108, 0.08, -0.1, 5]]) crystals(lower.low, X(x), y, size, { turn: m * -a, high: 0.0105, seed: k + (m > 0 ? 0 : 7) });
      for (const [x, y, r] of [[0.36, -0.02, 0.021], [0.63, 0.0, 0.017], [-0.28, -0.03, 0.021], [-0.5, 0.0, 0.017], [0.12, 0.005, 0.015], [-0.13, 0.0, 0.016]]) star(lower.low, r, [X(x), y], r * 9);
      for (const [x, y, size, k] of [[0.35, 0.058, 0.082, 6], [-0.28, 0.062, 0.078, 8], [0.02, 0.085, 0.08, 9]]) crystals(upper.low, X(x), y, size, { high: 0.0105, n: 5, seed: k + (m > 0 ? 0 : 5) }); for (const [x, y] of [[0.17, 0.13], [-0.15, 0.135]]) star(upper.low, 0.015, [X(x), y], 0.2);
    } else {
      for (const e of [1, -1]) {
        const spot = on(X(e * (e > 0 ? 0.56 : 0.5)), 0.022, 0.05), way = Math.atan2(spot.n.z, spot.n.x * 1.0), to = e > 0 ? way * 0.62 : m * (Math.PI - (Math.PI - Math.abs(way)) * 0.62), N_ = V(Math.cos(to), 0.12, Math.sin(to)).normalize(), R_ = V(0, 1, 0).cross(N_).normalize(), U_ = N_.clone().cross(R_); // it stands upright and looks to the front (or back), so that one sees a heart
        jewel((x, y, o = 0) => ({ p: spot.p.clone().addScaledVector(R_, x).addScaledVector(U_, y).addScaledVector(N_, o), n: N_ }), "heart", 0.066, { at: [0, 0], tone: JEWELS.pink, high: 0.026, w: 0.0092, seed: e + 3, sink: 0.05 });
        put("Rim", tinted([scroll((x, y, o) => on(x, y, o + 0.044), 0.026, { at: [X(e * 0.43), 0.055], from: m * e > 0 ? Math.PI * 0.1 : Math.PI * 0.9, way: m * e, wire: 0.0062 })], ROSEGOLD));
        for (const [low, r, o] of [[-0.105, 0.0118, 0.021], [-0.062, 0.0095, 0.021]]) { const q = Array.from({ length: 15 }, (_, i) => { const k = i / 14, x = lerp(e > 0 ? 0.65 : 0.6, 0.2, k); return on(X(e * x), lerp(0.0, 0.02, k) + (low - 0.02) * Math.sin(Math.PI * k) ** 0.8, o + 0.024 * (1 - Math.sin(Math.PI * k) ** 0.5)).p; }); put("Pearls", pearls(q, r)); }
      }
      jewel((x, y, o = 0) => on(x, y, o + 0.044), "oval", 0.036, { at: [0, 0.13], tone: JEWELS.aqua, high: 0.018, w: 0.006 });
    }
  }
  own.morphs = { ShirtOn_Fit: () => V(0, 0, 0), SnowPantsOn_Fit: (p) => V(p.x - C, 0, p.z).normalize().multiplyScalar(0.045), ShortsOn_Fit: (p) => V(p.x - C, 0, p.z).normalize().multiplyScalar(0.022) };
  own.swing = { name: "Swing", parts: /./, bone: "Bone_001", skirt: { top: 0.545, count: 8, settings: SWING } };
});
function way_(t) { return V(Math.cos(t), 0, Math.sin(t)); }
/** Looks away from the middle line of the body. */
function outsideC(s) { const P = s.g.attributes.position, N = s.g.attributes.normal; let sum = 0; for (let i = 0; i < P.count; i++) sum += (P.getX(i) - C) * N.getX(i) + P.getZ(i) * N.getZ(i); if (sum < 0) turnedOver(s); return s; }
/** Turns the inside of a sheet out. */
function turnedOver(s) { const ix = s.g.index.array, N = s.g.attributes.normal.array; for (let i = 0; i < ix.length; i += 3) [ix[i + 1], ix[i + 2]] = [ix[i + 2], ix[i + 1]]; for (let i = 0; i < N.length; i++) N[i] *= -1; return s; }

// ================================================================ the shoulder guards: round caps with a wavy, turned-up lower edge
item("shoulders", "scarf", async (look, K, own) => {
  const { put, wire, jewel, star, crystals } = K; own.ride = { share: 0.42 }; // they turn half as far as the arm, so that they never swing into the head
  for (const m of [1, -1]) {
    const c = V(0.285, 0.8, 0.5 * m), R = [0.3, 0.215, 0.275], ball = onBall(c, V(0.04, 0.84, 0.54 * m), (d) => 1 / Math.hypot(d.x / R[0], d.y / R[1], d.z / R[2]), { size: 0.245 });
    // Seen from outside: x to the right, y up to the neck. The edge has a lobe in front and behind and a lip at its outer end.
    const loop = outline(twoSided([[0, 0.222], [0.1, 0.218], [0.188, 0.185], [0.25, 0.115], [0.284, 0.04], [0.288, -0.04], [0.264, -0.124], [0.196, -0.176], [0.115, -0.158], [0.056, -0.178], [0, -0.192]]), 0.2), lip = (x, y, k) => (0.044 * smooth(0.03, -0.15, y) * smooth(0.18, 0.04, Math.abs(x)) + 0.026 * smooth(0.08, -0.09, y)) * smooth(0.7, 1, k) ** 1.6;
    const N = 112, L = Array.from({ length: N }, (_, i) => loop(i / N)), at = (i, k, o = 0) => { const [x, y] = L[((i % N) + N) % N].map((v) => v * k); return ball(x, y, lip(...L[((i % N) + N) % N], k) + o).p; };
    const shell = (o, rows = 16) => { const s = sheet((u, v) => at(Math.round(u * N), Math.sin((v * Math.PI) / 2) ** 0.9, o), N, rows, { seam: true }); for (let i = 0; i < s.uv.length; i += 2) { const p = L[Math.round(s.pat[i] * N) % N], k = Math.sin((s.pat[i + 1] * Math.PI) / 2) ** 0.9; s.uv[i] = p[0] * k; s.uv[i + 1] = p[1] * k; } return outsideFrom(closedUp(s), c); }, dome = shell(0), G = look === "crystal" ? 0.013 : 0;
    if (look === "glass") { dome.picture = { middle: [0, 0.03], spot: [0, 0.5], scale: 0.76 }; put("Tulip", dome); } else { dome.shift = [0.3 * m, 0.2]; put(look === "crystal" ? "Film" : "Holo", dome); } if (G) { const s = shell(G); s.shift = [0.1 * m, 0.4]; put("Shell", s); }
    put("Lining", tinted([turnedOver(shell(-0.013, 8))], { crystal: ink("#ecdcff"), glass: strong ? ink("#b45ce6") : CREAM, jewel: ink("#ffdce8") }[look]));
    wire(even(Array.from({ length: N }, (_, i) => at(i, 1, G * 0.4)), 1), look === "crystal" ? 0.0148 : look === "glass" ? 0.0138 : 0.0112, { mid: c.toArray(), seg: 190 });
    const on = (x, y, o = 0) => ball(x, y, lip(x, y, clamp(Math.max(Math.abs(x) / 0.28, -y / 0.185))) + o), X = (e) => e; // e = 1 and -1: in front and behind
    for (const e of [1, -1]) {
      if (look === "crystal") { crystals(on, X(e) * 0.17, -0.115, 0.135, { high: 0.0115, seed: 3 + e + (m > 0 ? 4 : 0) }); for (const [x, y, r] of [[0.17, 0.09, 0.02], [0.08, 0.0, 0.016], [0.235, 0.02, 0.015]]) star(on, r, [X(e) * x, y], x * 2); }
      if (look === "jewel") { jewel(on, "oval", 0.078, { at: [X(e) * 0.142, 0.062], turn: e * -0.5, tone: JEWELS.aqua, high: 0.032, w: 0.009, seed: e + 2, wide: 0.7 }); jewel(on, "oval", 0.05, { at: [X(e) * 0.205, -0.062], turn: e * 0.9, tone: JEWELS.lilac, high: 0.026, w: 0.0076, seed: e + 5, wide: 0.74 });
        put("Rim", tinted([scroll(on, 0.026, { at: [X(e) * 0.07, -0.118], from: e > 0 ? 0.2 : Math.PI - 0.2, way: e, wire: 0.0062, tail: [[X(e) * 0.205, -0.132], [X(e) * 0.15, -0.144]] }), scroll(on, 0.02, { at: [X(e) * 0.118, -0.022], from: e > 0 ? -1.2 : Math.PI + 1.2, way: -e, wire: 0.0054 })], ROSEGOLD)); }
      if (look === "glass") put("Pearls", tinted([pearl(on(X(e) * 0.16, -0.035, 0.003).p, 0.0095, 10)], ink("#f0b45a")));
    }
    if (look === "crystal") crystals(on, 0, -0.125, 0.11, { high: 0.0115, seed: 9 });
  }
});
/** Looks away from a place. */
function outsideFrom(s, c) { const P = s.g.attributes.position, N = s.g.attributes.normal; let sum = 0; for (let i = 0; i < P.count; i++) sum += (P.getX(i) - c.x) * N.getX(i) + (P.getY(i) - c.y) * N.getY(i) + (P.getZ(i) - c.z) * N.getZ(i); return sum < 0 ? turnedOver(s) : s; }

// ================================================================ the arm guards: wide at the elbow, with a wrist ring and a small plate on the back of the paw; the paws stay free
item("gloves", "gloves", async (look, K) => {
  const { put, wire, jewel, star, crystals, add } = K, WRIST = 0.222, G = look === "crystal" ? 0.012 : 0;
  for (const m of [1, -1]) {
    const { put: slim, skin, under, mid, up, a, d } = SLEEVE[m], axis = (t) => a.clone().addScaledVector(d, t).toArray(), outer = (q) => smooth(-0.3, 1, Math.sin(q)), t0 = (q) => 0.112 - 0.026 * outer(q) + 0.03 * under(q), flat = (q) => 1 - 0.55 * under(q) /* close to the arm where the tummy is */, thick = (k, q) => 0.02 + 0.026 * smooth(0.45, 0, k) ** 1.4 + 0.008 * Math.sin(Math.PI * clamp(k)) + 0.014 * smooth(0.72, 1, k) + 0.012 * outer(q) * smooth(0.6, 0, k);
    const barrel = (k, q, o = 0) => slim(lerp(t0(q), WRIST, k), q, thick(k, q) * flat(q) + o), B = surf((q, k) => barrel(k, q), mid, 0.012), soft = (v) => (1 - Math.cos(Math.PI * v)) / 2, tubeOf = (o, nu = 80, nv = 18) => panel((u, v) => barrel(soft(v), u * TAU, o), nu, nv, { facing: mid }), one = tubeOf(0);
    if (look === "glass") { evenly(one, (u, v) => [u * 4 * 0.27, -soft(v) * 0.2]); one.picture = { middle: [0, -0.1], spot: [0.5, 0.5] }; put("Vine", one); } else { one.shift = [0.3 * (m + 1), 0.2]; put(look === "crystal" ? "Film" : "Holo", one); } if (G) { const s = tubeOf(G); s.shift = [0.2, 0.3 * (m + 1)]; put("Shell", s); }
    const line = (k, o) => Array.from({ length: 72 }, (_, i) => barrel(k, (i / 72) * TAU, o)); put("Lining", tinted([panel((u, v) => { const q = u * TAU; return slim(t0(q) + 0.012 * v, q, lerp(thick(0, q) * flat(q), 0.009, v)); }, 50, 2, { facing: () => V(...axis(-0.2)) }), panel((u, v) => { const q = u * TAU; return slim(WRIST - 0.01 * v, q, lerp(thick(1, q) * flat(q), 0.006, v)); }, 50, 2, { facing: () => V(...axis(0.6)) })], { crystal: ink("#ecdcff"), glass: strong ? ink("#b45ce6") : CREAM, jewel: ink("#ffdce8") }[look]));
    wire(line(0, G * 0.5), look === "jewel" ? 0.0094 : 0.0118, { mid: axis(0.12), seg: 110 }); wire(line(1, G * 0.5), look === "jewel" ? 0.0094 : 0.0124, { mid: axis(WRIST), seg: 110 }); if (look === "jewel") wire(line(0.84, 0.001), 0.005, { mid: axis(0.2), seg: 100, round: 8 });
    // The plate on the back of the paw comes out from under the wrist ring.
    const H = surf((q, t) => skin(t, q, 0.012), mid, 0.012), paw = onCloth((x, y, o = 0) => H(x, clamp(y, 0.19, 0.31), o), 1.25, 0.25, { up, reach: 0.1 });
    const top = add((x, y, o) => paw(x, y, o), outline(twoSided([[0, 0.04], [0.045, 0.04], [0.054, 0.0], [0.04, -0.034], [0, -0.05]]), 0.18), { to: { crystal: "Film", glass: "Leaves", jewel: "Holo" }[look], ...(look === "glass" ? { picture: { middle: [0, 0], spot: [0.62, 0.42], scale: 0.7 } } : {}), line: look === "jewel" ? 0.0062 : 0.0078, thick: 0.012, gap: 0.009, edge: 0.012, base: 0.001, n: 60, inner: 5, centre: [0, 0] });
    const onGuard = (q, k) => { const f = onCloth((x, y, o = 0) => B(x, clamp(y, 0.03, 0.97), o), q, k, { up, reach: 0.16 }); return (x, y, o = 0) => f(x, y, o); };
    if (look === "crystal") { for (const [q, k] of [[1.45, 1], [0.35, 2], [2.6, 3]]) { const on = onGuard(q, 0.5); crystals(on, 0, -0.05, 0.09, { high: 0.0105, seed: k + (m > 0 ? 3 : 0) }); star(on, 0.014, [0.07, 0.018], 0.3); star(on, 0.012, [-0.066, 0.03], 0); } crystals(top.low, 0, -0.026, 0.05, { high: 0.0075, n: 5, seed: 4 }); }
    if (look === "jewel") { jewel((x, y, o = 0) => top(x, y, o), "heart", 0.031, { at: [0, 0.001], turn: Math.PI * 0, tone: JEWELS.pink, high: 0.015, w: 0.0056 }); jewel(onGuard(0.55, 0.55), "heart", 0.043, { at: [0, 0], tone: JEWELS.pink, high: 0.02, w: 0.007, seed: 5 }); jewel(onGuard(2.45, 0.55), "heart", 0.036, { at: [0, 0], tone: JEWELS.pink, high: 0.018, w: 0.0064, seed: 7 }); }
    if (look === "glass") put("Pearls", tinted([pearl(top(0, 0.004, 0.002).p, 0.011, 10)], ink("#f0b45a")));
  }
  return { Leaves: { make: () => pane("glass-leaves", { tile: 0.26, size: 256, line: 16, high: 0.003, bumpy: 256, ...PALE }) } };
});

// ================================================================ the neck guard: a high smooth ring
item("collar", "necklace", async (look, K) => {
  const { put, wire, jewel, star } = K, M = V(0.22, 0.94, 0), up = new THREE.CatmullRomCurve3(neckline(0.0245, 5).map((p) => p.setY(p.y - 0.01 - 0.012 * smooth(0.3, 0.5, p.x))), true, "centripetal"), ring = (out, y, n = 100) => Array.from({ length: n }, (_, i) => { const p = up.getPointAt(i / n), q = p.clone().sub(M).setY(0).normalize(); return p.clone().addScaledVector(q, out).add(V(0, y, 0)); }), HALF = 0.031;
  const s = band(ring(0.002, 0), HALF, { thick: 0.0125, closed: true, mid: M.toArray(), seg: 170, round: 16, flat: 3.4 }); put({ crystal: "Film", glass: "Cream", jewel: "Holo" }[look], s); if (look === "crystal") put("Shell", band(ring(0.007, 0), HALF + 0.001, { thick: 0.018, closed: true, mid: M.toArray(), seg: 170, round: 16, flat: 3.4 }));
  for (const e of [1, -1]) wire(ring(look === "crystal" ? 0.014 : 0.009, e * HALF * 0.9), look === "jewel" ? 0.0078 : 0.0092, { mid: M.toArray(), seg: 180 });
  const front = up.getPoints(200).reduce((a, p) => (p.x > a.x ? p : a), V(-9, 0, 0)), on = (x, y, o = 0) => { const curve = new THREE.Vector3(front.x - 0.9 * x * x, front.y + y, -x), n = V(1, 0, -1.8 * x * -1).normalize(); return { p: curve.addScaledVector(V(1, 0, 0), 0.0145 + o), n: V(n.x, 0, 0).normalize() }; };
  if (look === "crystal") { jewel((x, y, o = 0) => on(x, y, o + 0.006), "drop", 0.03, { at: [0, -0.002], turn: 0, tone: JEWELS.rose, high: 0.012, w: 0.0045 }); for (const e of [1, -1]) star((x, y, o = 0) => on(x, y, o + 0.006), 0.014, [e * 0.055, 0], 0.2 * e); }
  if (look === "glass") for (let i = -4; i <= 4; i++) put("Pearls", tinted([pearl(on(i * 0.03, 0, 0.002).p, i ? 0.0085 : 0.0125, 10)], i ? ink("#fff3e4") : ink("#ff8fb8")));
  if (look === "jewel") jewel(on, "heart", 0.027, { at: [0, 0], tone: JEWELS.pink, high: 0.013, w: 0.005 });
});

/** The shoe in the frame of the foot: how far round (t) and how high (v) a place on it lies. The leg guard ends above its cuff. */
const SHOE = (() => {
  const FOOT = 0.004, HIGH = 0.084, out = (t) => { const c = Math.cos(t), n = Math.sin(t); return [0.07 + Math.sign(c) * Math.abs(c) ** 0.76 * (c > 0 ? 0.335 : 0.362), Math.sign(n) * Math.abs(n) ** 0.88 * 0.212 * (1 + 0.05 * c)]; }, ankle = (t) => [0.03 + Math.cos(t) * (Math.cos(t) > 0 ? 0.24 : 0.326), Math.sin(t) * 0.228];
  const at = (t, v, off = 0) => { const a = out(t), b = ankle(t), w = clamp(v) ** 1.9, more = Math.sin(Math.PI * clamp(v * 1.1)) * 0.02 + off, x = a[0] + (b[0] - a[0]) * w, z = a[1] + (b[1] - a[1]) * w, d = Math.hypot(x - 0.03, z); return V(x + ((x - 0.03) / d) * more, FOOT + HIGH * Math.sign(v) * Math.abs(v) ** 0.84, z + (z / d) * more); };
  return { FOOT, HIGH, out, ankle, at };
})();
const PLACE = (s) => new THREE.Matrix4().makeTranslation(0.265, 0, s * 0.272).multiply(new THREE.Matrix4().makeRotationY(s * -0.07));

// ================================================================ the shoes: strap shoes with a heel of cut glass, open at the instep, with a thick soft cuff
item("shoes", "shoes", async (look, K, own) => {
  const { put, wire, add, jewel } = K, GROUND = -0.085, CLOTH = { crystal: "Film", glass: "Cream", jewel: "Patent" }[look], TINT = null; own.still = [];
  const low = (x) => lerp(-0.006, GROUND + 0.014, smooth(-0.07, 0.17, x)); // the heel stands under the back, the front reaches down to the ground
  const slim = (x) => lerp(0.985, 0.87, smooth(-0.02, 0.2, x)); // rounder towards the sole
  for (const s of [1, -1]) {
    const place = PLACE(s), mid = (p) => V(0.03, p.y, 0), inv = place.clone().invert(), G = look === "crystal" ? 0.011 : 0; K.frame = place; const { out, ankle, at } = SHOE, foot = surf((t, v) => at(t, v), mid, 0.02);
    own.still.push({ name: s > 0 ? "ToeR" : "ToeL", bone: s > 0 ? "Bone_002" : "Bone_005", at: V(0.3, 0.05, 0).applyMatrix4(place), share: (p) => { if (p.z * s < 0) return 0; const q = p.clone().applyMatrix4(inv); return smooth(0.1, 0.36, q.x) * smooth(0.13, 0.1, q.y); } });
    const high = (t) => lerp(1, 0.6, smooth(52, 26, side(t))), dye = (x) => (TINT ? tinted([x], TINT) : x), wall = (o, n = 96) => panel((u, v) => { const t = u * TAU + Math.PI; if (v < 0.7) return at(t, lerp(high(t), 0, v / 0.7), o); const [x, z] = out(t), k = (v - 0.7) / 0.3, e = 1 + o * 3; const in_ = lerp(1, slim(x), k * k); return V(0.07 + (x - 0.07) * e * in_, lerp(SHOE.FOOT, low(x), k), z * e * in_); }, n, 22, { facing: mid });
    put(CLOTH, dye(wall(0))); if (G) put("Shell", wall(G));
    put("Satin", tinted([panel((u, v) => at(u * TAU + Math.PI, lerp(1.02, 0.4, v), -0.007), 70, 8, { facing: mid })], { crystal: ink("#d9bdf6"), glass: ink("#a6dfe2"), jewel: ink("#a5e2ee") }[look])); // what shows in the opening
    wire(Array.from({ length: 96 }, (_, i) => { const t = (i / 96) * TAU; return at(t, high(t), 0.001 + G * 0.5); }), 0.0072, { mid: [0.03, 0.02, 0], seg: 150, round: 9, colour: LOOKS[look].trim });
    // the sole: thin, up at the heel
    const slab = (k0, up_, lo) => panel((u, v) => { const [x, z] = out(u * TAU + Math.PI).map((q, i, l) => (i ? q : q - 0.07) * slim(l[0]) + (i ? 0 : 0.07)), rows = [[0.96, up_], [1, up_ - 0.003], [1, lo + 0.003], [0.97, lo], [0.6, lo], [0, lo]], q = v * 5, i = Math.min(4, Math.floor(q)), k = q - i, w = lerp(rows[i][0], rows[i + 1][0], k), y = lerp(rows[i][1], rows[i + 1][1], k), X = 0.07 + (x - 0.07) * k0 * (i >= 4 ? Math.max(w, 1) * 0.97 : w); return V(X, low(X) + y, z * k0 * w); }, 110, 5, { facing: () => V(0.07, 0, 0) }); put("Rim", tinted([slab(1.045, 0.005, -0.014)], { crystal: SILVER, glass: ink("#e8b06c"), jewel: ink("#ee9a84") }[look]));
    // the heel: a cut block
    const H = [...Array.from({ length: 9 }, (_, i) => { const [x, z] = out(lerp(Math.PI * 0.62, Math.PI * 1.38, i / 8)); return [x, z]; })].map(([x, z]) => [Math.min(x, -0.075), z]), top = H.map(([x, z]) => V(x * 0.97, low(x) - 0.013, z * 0.93)), foot_ = H.map(([x, z]) => V(-0.19 + (x + 0.19) * 0.86, GROUND, z * 0.8)), tone = { crystal: JEWELS.crystal, glass: JEWELS.pink, jewel: JEWELS.aqua }[look], M0 = V(-0.19, -0.04, 0), faces = [], n = H.length;
    for (let i = 0; i < n; i++) { const j = (i + 1) % n, c = top[i].clone().lerp(top[j], 0.5).lerp(foot_[i].clone().lerp(foot_[j], 0.5), 0.5), out_ = c.clone().sub(M0).setY(0), k = 0.3 + 0.5 * luck(i, 4); faces.push({ p: [top[i], top[j], c], c: [tone(k + 0.35), tone(k + 0.35), tone(k)], w: out_ }, { p: [foot_[i], foot_[j], c], c: [tone(k), tone(k), tone(k + 0.15)], w: out_ }, { p: [top[i], foot_[i], c], c: [tone(k - 0.1), tone(k - 0.2), tone(k + 0.1)], w: out_ }, { p: [top[j], foot_[j], c], c: [tone(k + 0.2), tone(k + 0.1), tone(k + 0.3)], w: out_ }); } faces.push({ p: foot_, c: tone(0.4), w: V(0, -1, 0) }); put("Heel", facetsOf(faces));
    // the cuff round the ankle
    const ring = (y, more, n_ = 60) => Array.from({ length: n_ }, (_, i) => { const [x, z] = ankle((i / n_) * TAU), d = Math.hypot(x - 0.03, z); return V(x + ((x - 0.03) / d) * more, y, z + (z / d) * more); }), cuff = tube(ring(0.099, 0.004), { closed: true, a: 0.03, b: 0.0265, mid: [0.03, 0.099, 0], seg: 130, round: 14, flat: 2.2, ridge: look === "jewel" ? (t, w) => 0.07 * Math.sin(t * TAU * 17 + 2.4 * Math.sin(t * TAU * 5)) * Math.abs(Math.sin(w * Math.PI)) : undefined }); put({ crystal: "Fluff", glass: "Cream", jewel: "Satin" }[look], cuff);
    const onFoot = onCloth((t, v, o = 0) => { const q = foot(t, clamp(v, 0.02, 0.98)); return { p: q.p.clone().addScaledVector(q.n, o), n: q.n }; }, 0, 0.62, { up: V(-0.7, 0.7, 0), reach: 0.24 });
    if (look === "jewel") { jewel((x, y, o = 0) => onFoot(x, y, o + 0.012), "heart", 0.056, { at: [0, 0.004], tone: JEWELS.pink, high: 0.026, w: 0.0086, seed: 3 }); put("Pearls", pearls(Array.from({ length: 15 }, (_, i) => { const t = lerp(-1.25, 1.25, i / 14); return at(t, lerp(0.92, 0.66, Math.cos((t / 1.25) * (Math.PI / 2)) ** 1.2), 0.012); }).filter((_, i) => Math.abs(i - 7) > 1).slice(0, 6), 0.0125)); put("Pearls", pearls(Array.from({ length: 6 }, (_, i) => { const t = lerp(0.42, 1.25, i / 5); return at(t, lerp(0.92, 0.66, Math.cos((t / 1.25) * (Math.PI / 2)) ** 1.2), 0.012); }), 0.0125)); }
    if (look === "glass") { add((x, y, o) => onFoot(x, y, o + 0.006), traced(Array.from({ length: 48 }, (_, i) => { const a = (i / 48) * TAU; return [0.076 * Math.cos(a), 0.054 * Math.sin(a)]; })), { to: "Flower", picture: { middle: [0, 0], spot: [0.5, 0.425], scale: 0.4 }, line: 0.0088, thick: 0.014, edge: 0.014, n: 48, inner: 6, centre: [0, 0] }); put("Pearls", tinted([pearl(onFoot(0, 0, 0.021).p, 0.0115, 10)], ink("#f0b45a"))); }
    if (look === "crystal") { const strap = Array.from({ length: 24 }, (_, i) => { const t = lerp(-1.1, 1.1, i / 23); return at(t, 0.93, 0.008); }); put("Shell", band(strap, 0.017, { thick: 0.007, mid: [0.03, 0, 0], seg: 40 })); put("Film", band(strap, 0.0145, { thick: 0.0035, mid: [0.03, 0, 0], seg: 40 })); jewel((x, y, o = 0) => onFoot(x, y, o + 0.012), "heart", 0.03, { at: [0, 0.026], tone: JEWELS.rose, high: 0.015, w: 0.005 }); }
    K.frame = null;
  }
  return { Flower: { make: () => pane("glass-back", { tile: 0.76, size: 640, high: 0.004 }) } };
});

// ================================================================ the leg guards: a wide band round the leg with a big plate at the knee
item("leg-guards", "legwarmers", async (look, K) => {
  const { put, wire, add, jewel, star, crystals } = K, G = look === "crystal" ? 0.012 : 0;
  for (const s of [1, -1]) {
    const mid = (p) => V(0.03, p.y, 0); K.frame = PLACE(s); const inner = (t) => smooth(0.35, 1, -s * Math.sin(t)), top = (t) => 0.222 + 0.022 * smooth(-0.35, 0.9, s * Math.sin(t)) + 0.012 * smooth(60, 10, side(t)) - 0.01 * smooth(120, 170, side(t)), low = (t) => 0.126 - 0.012 * smooth(40, 0, side(t)), leg = (t, y, o) => V(0.03 + Math.cos(t) * ((Math.cos(t) > 0 ? 0.24 : 0.335) + o), y, Math.sin(t) * (0.23 + o));
    const shin = (t, k, o = 0) => leg(t, lerp(low(t), top(t), k), (0.022 + 0.018 * (1 - clamp(k)) ** 2 + 0.012 * smooth(0.7, 1, k)) * (1 - 0.5 * inner(t)) + o), S = surf((t, k) => shin(t, k), mid, 0.02), shaft = (o) => panel((u, v) => shin(u * TAU + Math.PI, 1 - v, o), 92, 12, { facing: mid }), one = shaft(0);
    if (look === "glass") { evenly(one, (u, v) => [u * 8 * 0.26 * 0.8, -0.12 * v]); one.picture = { middle: [0, -0.06], spot: [0.5, 0.45], scale: 0.8 }; put("Leaves", one); } else { one.shift = [0.25 * (s + 1), 0.1]; put(look === "crystal" ? "Film" : "Holo", one); } if (G) { const c = shaft(G); c.shift = [0.3, 0.2 * s]; put("Shell", c); }
    put("Lining", tinted([panel((u, v) => shin(u * TAU + Math.PI, lerp(1, 0, v), -0.012), 60, 4, { facing: (p) => V(2 * p.x - 0.03, p.y, 2 * p.z) })], { crystal: ink("#ecdcff"), glass: strong ? ink("#b45ce6") : CREAM, jewel: ink("#ffdce8") }[look])); for (const k of [0, 1]) wire(Array.from({ length: 84 }, (_, i) => shin((i / 84) * TAU, k, G * 0.4 - 0.002)), look === "jewel" ? 0.0092 : 0.0116, { mid: [0.03, 0.17, 0], seg: 140 });
    const F = onCloth((a, b, o = 0) => S(a, clamp(b, -0.75, 1.3), o + G), 0.05 * s, look === "glass" ? 0.3 : 0.6, { reach: 0.16 }), at = (t, k) => { const f = onCloth((a, b, o = 0) => S(a, clamp(b, 0.02, 0.98), o), t, k, { reach: 0.2 }); return (x, y, o = 0) => f(x, y, o); };
    if (look === "crystal") {
      const p = add((x, y, o) => F(x, y, o), outline(twoSided([[0, 0.052], [0.07, 0.056], [0.094, 0.034], [0.06, -0.026], [0, -0.078]]), 0.2), { to: "Film", line: 0.0094, thick: 0.016, edge: 0.016, base: 0.002, n: 70, inner: 5, centre: [0, 0] }); jewel(p, "heart", 0.045, { at: [0, 0.008], tone: JEWELS.rose, high: 0.022, w: 0.0056 }); for (const [t, k] of [[s * 1.0, 1], [-s * 0.95, 2], [s * 1.75, 3], [Math.PI, 4], [-2.3 * s, 5]]) { const on = at(t, 0.5); crystals(on, 0, -0.042, 0.075, { high: 0.0105, seed: k + (s > 0 ? 6 : 0) }); star(on, 0.013, [0.075, 0.01], 0.2); }
    }
    if (look === "glass") { const q = add((x, y, o) => F(x, y, o), (t) => heartLine(0.084)(t), { to: "Tulip", picture: { middle: [0, 0.012], spot: [0.5, 0.36], scale: 0.62 }, line: 0.0096, thick: 0.018, edge: 0.018, base: 0.002, n: 90, inner: 6, centre: [0, 0.012] }); void q; }
    if (look === "jewel") { const p = add((x, y, o) => F(x, y, o), outline(twoSided([[0, 0.066], [0.07, 0.07], [0.1, 0.044], [0.076, -0.03], [0, -0.09]]), 0.2), { to: "Holo", line: 0.0078, thick: 0.016, edge: 0.016, base: 0.002, n: 70, inner: 5, centre: [0, 0] }); jewel(p, "star", 0.066, { at: [0, 0], high: 0.026, w: 0.006 }); }
    K.frame = null;
  }
  return { Tulip: { make: () => pane("glass-tulip", { tile: 0.42, size: 448, line: 15 }) } };
});

// ================================================================ the hair: a full fringe and waves down to the shoulders, wide at the cheeks, with the colour running into the tips
item("hair", "hat", async (look, K, own, name) => {
  const L = LOOKS[look], mids = V(HEAD.x, HEAD.y, 0), TOP = 1.86; let count = 0;
  const along = (list) => { const c = new THREE.CatmullRomCurve3(list.map(([a, b]) => V(a, b, 0)), false, "centripetal"); return (t) => { const p = c.getPoint(clamp(t)); return [p.x, p.y]; }; };
  /** Every lock is a little lighter or darker than its neighbour. from, to: the heights between which the colour runs. */
  const coloured = (s, { own: c, plain, from = TOP, to = 0.94 } = {}) => { const k0 = plain ? 0.82 : [1, 0.88, 0.96, 0.84, 1.02, 0.91][count % 6]; if (!plain) count++; return Object.assign(s, { tint: (p) => { const k = clamp((from - p.y) / (from - to)), base = c ? mix(L.hair(k), c, 0.85) : L.hair(k), roots = lerp(0.86, 1, smooth(1.85, 1.6, p.y)); return base.map((x) => x * k0 * roots); } }); };
  /** A lock of the fringe between two lines of places [side, height] in degrees on the head. */
  const leaf = (left, right, { lift = 0.03, thick = 0.03, rise = 0, long = 26, around = 14, furrows = 2, start = 0.55, full = 0, tip = 0.14, ...more } = {}) => {
    const A = along(left), B = along(right), top = Math.round(around * 0.7), n = around;
    return coloured(panel((u, v) => {
      const i = u * n, up = i <= top, x = up ? (2 * i) / top - 1 : 1 - (2 * (i - top)) / (n - top), w = v ** 1.04, [a0, b0] = A(w), [a1, b1] = B(w), k = (x + 1) / 2, end = Math.sqrt(Math.max(0, 1 - clamp((v - 1 + tip) / tip) ** 2)), form = lerp(start, 1, smooth(0, 0.3, v)) * end;
      const dome = Math.max(0, 1 - Math.abs(x) ** 2.6) ** 0.5, groove = 1 - 0.12 * (0.5 + 0.5 * Math.cos((x + 1) * Math.PI * (furrows + 1))) * smooth(0.02, 0.2, v) * smooth(1, 0.75, Math.abs(x));
      return headAt(lerp(a0, a1, lerp(0.5, k, tip > 0.2 ? Math.max(0.04, end) : 1)), lerp(b0, b1, k) - full * (1 - x * x) * smooth(0.7, 1, v), lift + rise * Math.sin(Math.PI * clamp(v * 1.05)) + (up ? thick * dome * groove : -0.25 * thick * dome) * form);
    }, n, long, { middle: 0.35, facing: () => mids }), more);
  };
  const fringe = [], bang = (m, a, high, w, { lift = 0.032, bend = 2.5, ...o } = {}) => { high += 2.6 * (luck(a * 3.1, m) - 0.5); const e = (k) => [[1.5 + a * 0.05 + k * w * 0.35, 65 + 1.2 * k], [a * 0.34 + bend * 0.6 + k * w * 0.7, 54], [a * 0.66 + bend + k * w * 0.95, 41], [a * 0.88 + bend * 0.7 + k * w, lerp(high, 41, 0.42)], [a + k * w * 0.7, lerp(high, 41, 0.14)], [a - 1 + k * w * 0.2, high]].map(([x, y]) => [m * x, y]); fringe.push(leaf(e(-1), e(1), { lift, thick: 0.034, around: 15, full: 1.4, rise: 0.012, ...o })); };
  const streak = (i) => L.streaks[i];
  for (const m of [1, -1]) {
    for (const [a, h, w, lift] of [[5.5, 18.5, 7.4, 0.032], [17, 17.5, 8.2, 0.036], [29.5, 17, 8.4, 0.033], [42, 13.5, 8.2, 0.038], [53, 3, 7.6, 0.034]]) bang(m, a, h, w, { lift, full: 2.4, tip: 0.24, own: look === "glass" && m < 0 && a === 29.5 ? streak(0) : undefined });
    for (const [a, h, w, lift] of [[11, 18.2, 4.6, 0.054], [23.5, 17.4, 5, 0.055], [36, 15.8, 5, 0.057], [48, 8.6, 4.8, 0.06], [57.5, -4, 4.4, 0.056]]) bang(m, a, h, w, { lift, thick: 0.022, around: 12, furrows: 1, start: 0.12, full: 2.6, tip: 0.24, own: look === "glass" && a === 48 ? streak(m > 0 ? 1 : 0) : undefined });
  } bang(1, -0.5, 18.4, 4.4, { full: 2.4, tip: 0.24, lift: 0.052, thick: 0.02, around: 10, furrows: 1, start: 0.1, bend: 0 });
  // Plain hair below everything, so that no fur shows between the locks; on the crown it lies higher (the kangaroo's head is higher between the antennas).
  const lowest = (t) => { const d = side(t); return lerp(38, -34, smooth(38, 63, d)) - 4 * smooth(105, 135, d); }, under = coloured(panel((u, v) => { const t = u * TAU - Math.PI, h = lerp(90, lowest(t), v); return headAt(t * DEG, h, 0.021 + 0.036 * smooth(64, 82, h) - 0.012 * smooth(0.96, 1, v)); }, 120, 22, { facing: () => mids }), { plain: true });
  // The waves: from the crown over the head, then they hang free, wide at the cheeks, in big soft waves with curling tips. Broad locks lie on a calmer layer below.
  const back = (d) => Math.abs(d - 180), ends = (d) => lerp(0.9, 1.0, smooth(38, 78, back(d))) + 0.02 * smooth(100, 122, back(d));
  const at = (d, end, v, lift, { wave = 1.5, amp = 3, phase, curl = 0, out = 0.01, HANG = 0.4 } = {}) => {
    const e = d - 180, s = Math.sign(e) || 1, a = Math.abs(e), ph = phase ?? 0.5 + s * 1.1 * Math.sin(a / 19), y0 = headAt(d, 6).y, all = 0.44 + y0 - end, swing_ = (long) => { const k = clamp(long / all), on = smooth(0.02, 0.4, k), q = k * wave * TAU + ph; return [amp * on * lerp(0.85, 1.2, k) * Math.sin(q), out * on * Math.cos(q)]; };
    if (v < HANG) { const h = lerp(84, 6, v / HANG), k = smooth(80, 34, h), from = a > 70 ? lerp(0, 0.72 * (a - 70), smooth(70, 110, a)) * (1 - k) : 0, [x, z] = swing_(((51 - h) / 45) * 0.44); return headAt(180 + s * (a + from + x), h, lift * lerp(1, 0.62, smooth(20, 85, a) * smooth(75, 50, h)) + z * smooth(45, 12, h) + 0.012 * smooth(20, 6, h)); }
    const k = (v - HANG) / (1 - HANG), y = lerp(y0, end, k), [x, z] = swing_(0.44 + y0 - y), w = deg(180 + s * (a + x + 3 * smooth(0.3, 1, k) * smooth(60, 100, a))), far = smooth(20, 85, a), wide = lerp(0.036, 0.088, far) * Math.sin(Math.PI * 0.56 * smooth(-0.12, 1, k)) ** 1.25 - 0.045 * smooth(0.6, 1, k) ** 1.5 - 0.012 * smooth(0.12, 0, k), r = 0.535 + lift * lerp(1, 0.62, far * smooth(0.5, 0, k)) + wide + z + curl * smooth(0.62, 1, k) ** 1.6 - 0.03 * smooth(1.12, 0.95, y) * smooth(60, 20, a);
    return V(HEAD.x + r * Math.cos(w), y + 0.3 * Math.max(0, curl) * smooth(0.85, 1, k) ** 2, 1.12 * r * Math.sin(w));
  };
  const locks = [], strand = (d, w, thick, lift, { end = ends(d), n = 11, long = 34, tip = 0.34, start = 0.35, way, ...o } = {}) => { const top = Math.round(n * 0.72); locks.push(coloured(panel((u, v) => { const i = u * n, up = i <= top, x = up ? (2 * i) / top - 1 : 1 - (2 * (i - top)) / (n - top), k = Math.sqrt(Math.max(0, 1 - clamp((v - 1 + tip) / tip) ** 2.4)), form = Math.max(0.03, k) * lerp(start < 0.2 ? 0.3 : 1, 1, smooth(0, 0.35, v)), dome = Math.max(0, 1 - Math.abs(x) ** 2.5) ** 0.55; return at(d + x * w * form, end, v, lerp(Math.min(lift, 0.034), lift, smooth(0, 0.16, v)) + (up ? thick * dome * (1 - 0.1 * Math.cos(x * Math.PI * 3)) : -0.35 * thick * dome) * lerp(start, 1, smooth(0, start < 0.2 ? 0.42 : 0.2, v)) * Math.max(0.12, k), way); }, n, long, { middle: 0.36, facing: () => mids }), o)); };
  const bands = (d) => { if (look !== "glass") return undefined; for (const [q, i] of [[70, 0], [86, 1], [128, 1], [158, 0], [190, 1], [214, 0], [250, 1], [276, 0], [291, 1]]) if (Math.abs(d - q) < 4.1) return streak(i); return undefined; };
  for (let i = 0; i < 31; i++) { const d = 60 + (i * 240) / 30; if (back(d) > 105) continue; strand(d, 6.4, 0.028, 0.028 + 0.005 * (i % 2), { n: 8, long: 30, end: ends(d) + 0.035 + 0.03 * (luck(i) - 0.5), own: bands(d) }); }
  // Broad locks: every one with a wave of its own.
  const N = 19; for (let i = 0; i < N; i++) { const d = 66 + (i * 228) / (N - 1), a = back(d), side_ = smooth(45, 85, a); if (a > 96) continue; strand(d, lerp(6.6, 6, side_), 0.05, 0.044 + 0.012 * (i % 2), { end: ends(d) + 0.055 * (luck(i, 7) - 0.62), n: 12, long: 46, tip: 0.42, start: 0.1, own: bands(d), way: { wave: 1.45 + 0.3 * luck(i, 2), amp: 4.4 + 1.4 * luck(i, 3), phase: (i % 2 ? 0.2 : 1.9) + 1.5 * luck(i, 4), curl: lerp(0.03, 0.045, side_) * (luck(i, 5) > 0.35 ? 1 : -0.6), out: lerp(0.014, 0.024, side_) } }); }
  for (let i = 0; i < 16; i++) { const d = 71 + (i * 218) / 15 + 5 * (luck(i + 40) - 0.5); if (back(d) > 92) continue; strand(d, 2.5, 0.024, 0.074, { end: ends(d) + 0.08 * (luck(i + 70) - 0.35), n: 8, long: 42, tip: 0.5, start: 0.06, own: bands(d + 3), way: { wave: 1.5 + 0.4 * luck(i, 12), amp: 5.6, phase: 6.3 * luck(i, 14), curl: 0.05 * (luck(i, 15) > 0.4 ? 1 : -0.4), out: lerp(0.016, 0.022, smooth(45, 85, back(d))) } }); }
  /** A free lock: first along places on the head [degrees from the front, height, how far off], then along points in the air [x, y, z]. Hanging, its broad side looks towards `face`, so that its tip rolls up like a comma. */
  const curl = (m, face, head, air, w, thick, { tip = 0.5, start = 0.2, n = 13, long = 52, ...o } = {}) => {
    const line = new THREE.CatmullRomCurve3([...head.map(([t, y, q]) => headAt(m * t, y, q)), ...air.map(([x, y, z]) => V(x, y, m * z))], false, "centripetal"), front = V(face[0], 0, m * face[1]).normalize(), top = Math.round(n * 0.7);
    locks.push(coloured(panel((u, v) => {
      const i = u * n, up = i <= top, x = up ? (2 * i) / top - 1 : 1 - (2 * (i - top)) / (n - top), c = line.getPointAt(clamp(v)), T_ = line.getTangentAt(clamp(v)), out = V(c.x - HEAD.x, (c.y - HEAD.y) * 0.9, c.z / 1.25).normalize().lerp(front, smooth(1.52, 1.26, c.y)), N_ = out.addScaledVector(T_, -out.dot(T_)).normalize(), B_ = T_.clone().cross(N_);
      const end = Math.sqrt(Math.max(0, 1 - clamp((v - 1 + tip) / tip) ** 2)), form = Math.max(0.02, end) * lerp(start, 1, smooth(0, 0.42, v)), dome = Math.max(0, 1 - Math.abs(x) ** 2.2) ** 0.6;
      return c.clone().addScaledVector(B_, x * w * form).addScaledVector(N_, (up ? thick * dome * (1 - 0.1 * Math.cos(x * Math.PI * 3)) : -0.45 * thick * dome) * Math.max(0.1, form));
    }, n, long, { middle: 0.36, facing: () => mids }), o));
  };
  // Beside the cheeks big soft curls: they lie close at the temples, swing out at the cheeks and roll in again at their tips.
  for (const m of [1, -1]) {
    const S_ = look === "glass" ? (i) => streak(m > 0 ? i : 1 - i) : () => undefined;
    curl(m, [1, 0.25], [[30, 74, 0.034], [43, 54, 0.044], [52, 36, 0.05], [56, 20, 0.05]], [[0.535, 1.29, 0.612], [0.53, 1.18, 0.668], [0.53, 1.09, 0.658], [0.538, 1.032, 0.61], [0.545, 1.022, 0.56], [0.548, 1.048, 0.532], [0.548, 1.074, 0.55]], 0.058, 0.042);
    curl(m, [1, 0.45], [[34, 74, 0.034], [48, 52, 0.044], [57, 34, 0.05], [61, 18, 0.056]], [[0.49, 1.27, 0.66], [0.465, 1.15, 0.735], [0.505, 1.05, 0.735], [0.51, 0.982, 0.675], [0.515, 0.972, 0.605], [0.515, 1.006, 0.568], [0.515, 1.04, 0.592]], 0.068, 0.05);
    curl(m, [0.8, 0.8], [[52, 74, 0.034], [64, 50, 0.046], [73, 30, 0.052], [75, 12, 0.064]], [[0.345, 1.22, 0.75], [0.315, 1.11, 0.83], [0.365, 1.0, 0.82], [0.38, 0.942, 0.75], [0.39, 0.937, 0.685], [0.395, 0.97, 0.652], [0.395, 1.0, 0.676]], 0.074, 0.056, { own: S_(0) });
    curl(m, [0.45, 1], [[72, 72, 0.034], [84, 48, 0.05], [90, 26, 0.058], [88, 8, 0.072]], [[0.2, 1.17, 0.8], [0.165, 1.07, 0.86], [0.205, 0.975, 0.86], [0.2, 0.92, 0.9], [0.21, 0.925, 0.955], [0.22, 0.96, 0.96]], 0.066, 0.052);
    curl(m, [1, 0.5], [[62, 70, 0.046], [69, 44, 0.066], [69, 22, 0.074]], [[0.46, 1.27, 0.71], [0.455, 1.15, 0.8], [0.455, 1.05, 0.805], [0.455, 0.99, 0.84], [0.455, 0.99, 0.89], [0.455, 1.022, 0.905]], 0.036, 0.034, { n: 10, own: S_(1) });
  }
  const curtain = coloured(panel((u, v) => { const d = lerp(76, 284, u); return at(d, ends(d) + 0.075, v, 0.012); }, 60, 24, { facing: () => mids }), { plain: true });
  // What swings (snow360HairSway.js): the waves at the cheeks, and the back in three calm chains.
  const SOFT = { inward: 0, damping: 5, boost: 0.8, gravity: 4, maxAngle: 0.2, stiffness: 44, breeze: 1 }, CALM = { ...SOFT, maxAngle: 0.13, sheet: 0.2, backRoom: -0.012 }, chains = [], chain = (n, line, settings) => chains.push({ name: n, line, settings }) - 1, FREE = (y) => smooth(1.22, 1.02, y), LONG = (y) => smooth(1.36, 1.12, y);
  const S = Object.fromEntries([1, -1].map((m) => [m, chain(`Side${m > 0 ? "R" : "L"}`, [[0.36, 1.27, 0.68], [0.36, 1.16, 0.7], [0.36, 1.06, 0.68]].map(([x, y, z]) => V(x, y, m * z)), SOFT)])), B = [-0.36, 0, 0.36].map((z, i) => chain(`Back${i}`, [1.36, 1.26, 1.16, 1.06, 0.96].map((y) => V(-0.35 + Math.abs(z) * 0.45, y, z * 1.12)), CALM));
  const hold = (p) => { const k = FREE(p.y), l = LONG(p.y), a = back(((Math.atan2(p.z / 1.12, p.x - HEAD.x) * DEG) + 360) % 360), o = smooth(48, 84, a), x = clamp((p.z + 0.4) / 0.4, 0, 2), i = Math.min(1, Math.floor(x)), f = smooth(0, 1, x - i); return [[S[p.z > 0 ? 1 : -1], k * o], [B[i], l * (1 - o) * (1 - f)], [B[i + 1], l * (1 - o) * f]]; };
  own.swing = { name: "Swing", parts: /_Swing/, chains, hold: swinging([curtain, ...locks].map((x) => [x, hold])) };
  const hair = await fabric("crimson-ribbon/hair.webp", { wide: 0.2, size: 512, colour: [0.97, 0.97, 0.97], own: 0, deep: 0.95, high: 0.003, full: { high: 0.32, size: 448, gloss: 1, dark: 0.25 } }), SHINE = { rough: 0.36, sheen: 0.4, sheenColor: { crystal: "#ffffff", glass: "#ffe3da", jewel: "#ffd6ef" }[look], coat: 0.2, shine: 1.5, foil: { shift: look === "crystal" ? 0.3 : 0.14, shine: 0.3 } };
  return { extra: { [`${name}_Hair`]: { ...SHINE, art: hair, shapes: [...light(clad(hair, [under]), 0.4), ...light(clad(hair, fringe), 0.7, 0.003)] }, [`${name}_SwingHair`]: { ...SHINE, art: hair, shapes: clad(hair, [curtain, ...locks]) } } };
});
const facetsOf = (list) => facets(list, V(0, 0, 1));

await makeItems(ITEMS);
