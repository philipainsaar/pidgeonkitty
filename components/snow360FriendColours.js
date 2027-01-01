/**
 * The friends in any colour: fur, tummy and stars, each with a hue and a tone from milk white to cocoa dark.
 *
 * The painted picture of a friend stays as it is. Every colour in it is a mixture of a few paints (fur, tummy, star, cheek, ...), so for each
 * colour we know once and for all how much of each paint is in it. New paints then give a small table "this colour becomes that one", and the
 * graphics card looks every dot up in it while it draws. So shading, cheeks, eyes and mouths stay, there are no extra files, and a friend in
 * its own colours ("Standard") looks exactly as it always did.
 *
 * Hues are those of the colour bar for clothes (snow360Colours.js). Saved as `furs` of the outfit: { "alien-cat": { fur: [hue, tone], ... } }.
 */
import { Data3DTexture, LinearFilter, RGBAFormat } from "three";
import { cleanHue } from "./snow360Colours.js";

// ---- the paints ----------------------------------------------------------------------------------------------------

const hex = (text) => [1, 3, 5].map((i) => parseInt(text.slice(i, i + 2), 16) / 255);

/**
 * The paints in each friend's picture, as tools/character/plush_skins.mjs mixed them. `dark`: the stripes, which follow the fur.
 * `rosy`: its cheeks are orange and turn pink on fur in new colours. `pale`: they are on a pale face. `cheeks`: they are on fur that is almost as white as the tummy. The lamb's "fur" is its wool, and its "tummy" the short fur of face, ears and paws.
 */
const PAINTS = {
  "alien-cat": { fur: "#a9ae3d", tummy: "#f6ba83", star: "#fdb852", blush: "#d66564", rosy: true, nose: "#db6b80" },
  "alien-bear": { fur: "#b26424", tummy: "#fbab69", star: "#fdaa52", blush: "#ea6163", rosy: true, nose: "#d0586a" },
  "alien-penguin": { fur: "#8dc0e4", tummy: "#e8ddc4", star: "#e8ca59", blush: "#ea9e9d", rosy: true, pale: true, beak: "#e2c244" },
  "alien-koala": { fur: "#dde2f0", tummy: "#eeece7", star: "#d9bb70", blush: "#eda2c4", nose: "#3a3238", cheeks: true },
  "alien-kangaroo": { fur: "#ecd286", tummy: "#edebe4", star: "#e3a356", blush: "#ea8db6", nose: "#5a3f63" },
  "alien-tiger": { fur: "#ee8614", dark: "#bc4809", tummy: "#f8c89c", star: "#fcd64c", blush: "#f159a1", pink: "#f0668c", pale: true },
  "alien-lamb": { fur: "#fde9c9", tummy: "#fad9ae", star: "#fca337", blush: "#e45b7c", pink: "#f7788e", pale: true, wool: true },
};
const INK = "#2c150b", ROSY = "#ea5f90", WARM = "#c65a7c"; // eyes and mouths; cheeks on new fur, and on dark fur

/** What can have a colour of its own, and what it is called. */
export const FUR_PARTS = ["fur", "tummy", "stars"];
export const furPartName = (friendId, part) => (friendId === "alien-lamb" ? { fur: "Wool", tummy: "Face" }[part] : null) ?? { fur: "Fur", tummy: "Tummy", stars: "Stars" }[part];
export const canDye = (friendId) => Object.hasOwn(PAINTS, friendId);

// ---- hue and tone --------------------------------------------------------------------------------------------------

const RADIANS = Math.PI / 180;
const toLinear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const toScreen = (c) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const step = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const lerp = (a, b, k) => a + (b - a) * k;

function labToScreen(light, a, b) {
  const [l, m, s] = [light + 0.3963377774 * a + 0.2158037573 * b, light - 0.1055613458 * a - 0.0638541728 * b, light - 0.0894841775 * a - 1.291485548 * b].map((x) => x ** 3);
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s].map((x) => toScreen(clamp(x)));
}
function screenToLab(rgb) {
  const [r, g, b] = rgb.map(toLinear);
  const [l, m, s] = [0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b, 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b, 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b].map(Math.cbrt);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}

// Tone -> [how light, how strong]: milk, soft pastel, candy, deep, cocoa. The last one is only for stripes on cocoa.
const TONES = [[0, 0.965, 0.014], [25, 0.9, 0.058], [50, 0.815, 0.112], [75, 0.655, 0.118], [100, 0.43, 0.062], [130, 0.27, 0.045]];
/** How a hue and a tone look on a friend, as [r, g, b] from 0 to 1 on the screen. */
export function furTone([hue, tone]) {
  const k = TONES.findIndex(([at]) => tone <= at) || 1, [from, to] = [TONES[k - 1], TONES[k]], t = (tone - from[0]) / (to[0] - from[0]), angle = hue * RADIANS;
  const light = lerp(from[1], to[1], t) + 0.07 * Math.cos(angle - 1.75) * step(10, 45, tone) * (1 - 0.6 * step(70, 100, tone)); // yellow is a light colour, blue and purple are darker ones
  const strong = lerp(from[2], to[2], t);
  return labToScreen(light, strong * Math.cos(angle), strong * Math.sin(angle));
}
const css = (rgb) => `rgb(${rgb.map((v) => Math.round(255 * v)).join(", ")})`;
/** "rgb(...)" for the knobs of the two bars and the little pictures. */
export const furToneCss = (look) => css(furTone(look));
const owns = new Map();
/** A friend's own colours: "rgb(...)" as seen on it for each part, and in `looks` the places on the two bars that come nearest. */
export function ownFurLook(friendId) {
  if (!owns.has(friendId)) {
    const own = { looks: {} };
    for (const [part, name] of [["fur", "fur"], ["tummy", "tummy"], ["stars", "star"]]) {
      const rgb = seen(hex(PAINTS[friendId][name]).map(toLinear)), [light, a, b] = screenToLab(rgb), strong = Math.hypot(a, b), hue = cleanHue(Math.atan2(b, a) / RADIANS);
      let tone = 0, least = Infinity;
      for (let one = 0; one <= 100; one++) { const [l, x, y] = screenToLab(furTone([hue, one])), off = 2 * Math.abs(l - light) + Math.abs(Math.hypot(x, y) - strong); if (off < least) { least = off; tone = one; } }
      own[part] = css(rgb); own.looks[part] = [hue, tone];
    }
    owns.set(friendId, own);
  }
  return owns.get(friendId);
}
/** The bar of hues at this tone, and the bar of tones in this hue. */
export const furHueBar = (tone) => `linear-gradient(90deg, ${Array.from({ length: 25 }, (_, i) => furToneCss([i * 15, clamp(tone, 20, 88)])).join(", ")})`;
export const furToneBar = (hue) => `linear-gradient(90deg, ${Array.from({ length: 11 }, (_, i) => furToneCss([hue, i * 10])).join(", ")})`;

const cleanPart = (value) => {
  if (!Array.isArray(value)) return null;
  const hue = cleanHue(value[0]), tone = value[1];
  return hue === null || typeof tone !== "number" || !Number.isFinite(tone) ? null : [hue, Math.round(clamp(tone, 0, 100))];
};
/** Keeps what makes sense of saved colours. A friend or a part that is not in them has its own colour. */
export function cleanFurs(value) {
  const furs = {};
  if (value && typeof value === "object") for (const id of Object.keys(PAINTS)) {
    const parts = FUR_PARTS.map((part) => [part, cleanPart(value[id]?.[part])]).filter(([, one]) => one);
    if (parts.length) furs[id] = Object.fromEntries(parts);
  }
  return furs;
}

// ---- from the wish on the screen to the paint ------------------------------------------------------------------------

// The game's lights and film (three.js ACES) and the plush coat change a paint: the same sums as in tools/character/plush_skins.mjs.
const INTO = [[0.59719, 0.35458, 0.04823], [0.076, 0.90834, 0.01566], [0.0284, 0.13383, 0.83777]];
const OUT_OF = [[1.60475, -0.53108, -0.07367], [-0.10208, 1.10813, -0.00605], [-0.00327, -0.07276, 1.07602]];
const times = (m, c) => m.map((row) => row[0] * c[0] + row[1] * c[1] + row[2] * c[2]);
const film = (light) => times(OUT_OF, times(INTO, light.map((c) => c / 0.6)).map((c) => (c * (c + 0.0245786) - 0.000090537) / (c * (0.983729 * c + 0.432951) + 0.238081))).map((c) => toScreen(clamp(c)));
const LIGHT = 1.74;
const seen = (c) => {
  const white = Math.min(...c), pale = 0.03 + 0.06 * step(0, 0.16, white);
  return film(c.map((v, i) => LIGHT * lerp(0.95 * v * lerp(1, v, 0.22) * lerp(1, [1, 0.95, 0.9][i], white), 1.1 * lerp(v, [1, 0.98, 0.86][i], pale), 0.34)));
};
const mixed = new Map();
/** The paint that looks like `wish` in the game, both as on the screen. Very light wishes get the nearest the lights can show; the kind of colour counts more than how bright it is. */
function paintFor(wish) {
  const key = wish.map((v) => v.toFixed(3)).join();
  if (!mixed.has(key)) {
    const miss = (c) => { const [r, g, b] = seen(c).map((v, i) => v - wish[i]); return r * r + g * g + b * b + 3 * (r - g) ** 2 + 3 * (g - b) ** 2; };
    let best = wish.map(toLinear), least = miss(best);
    for (let size = 0.3; size > 0.001; size *= 0.75) for (let i = 0; i < 3; i++) for (const way of [-1, 1]) {
      const now = best.slice(); now[i] = clamp(now[i] + way * size * Math.max(now[i], 0.05), 0.004, 0.97);
      const far = miss(now); if (far < least) { best = now; least = far; }
    }
    if (mixed.size > 200) mixed.clear();
    mixed.set(key, best.map(toScreen));
  }
  return mixed.get(key);
}

// ---- how much of each paint is in a colour ---------------------------------------------------------------------------

const SIZE = 32; // steps of the table in each direction. It holds two: for soft fur, and for what is smooth (stars, noses) or, on the lamb, wool
const BLOCK = 4, TONE = Float32Array.from({ length: SIZE }, (_, i) => toScreen((i / (SIZE - 1)) ** 2)); // what a step means on the screen
const SHADES = [0.55, 0.65, 0.75, 0.84, 0.92, 1, 1.08];
const SHARE = 7; // numbers for every colour: fur, its shade (which of SHADES), tummy, its shade, stars, stripes, cheeks
const RARE = 0.0016; // on what is smooth, a colour near both is a star and no tummy: those of bear and cat are almost alike

/** A paint in the shade: darker, and a little stronger in colour. Light fur has soft shadows, so they never look dirty. */
const shaded = (paint, shade, soft = 0) => { const s = 1 - (1 - shade) * (1 - soft); return paint.map((v) => clamp(v * s * lerp(1, 0.55 + 0.45 * v, clamp(1.2 * (1 - s))))); };

/** In `sums` from `i`: a paint, the way from it to another one, 1 / the length of that way squared, and what each of the two costs. How much of the other is in a colour: */
const shareOf = (sums, i, c0, c1, c2) => {
  const t = ((c0 - sums[i]) * sums[i + 3] + (c1 - sums[i + 1]) * sums[i + 4] + (c2 - sums[i + 2]) * sums[i + 5]) * sums[i + 6];
  return t < 0 ? 0 : t > 1 ? 1 : t;
};
/** How far the colour is from the nearest mixture of the two, squared. */
const missOf = (sums, i, c0, c1, c2) => {
  const t = shareOf(sums, i, c0, c1, c2), d0 = c0 - sums[i] - t * sums[i + 3], d1 = c1 - sums[i + 1] - t * sums[i + 4], d2 = c2 - sums[i + 2] - t * sums[i + 5];
  return d0 * d0 + d1 * d1 + d2 * d2 + sums[i + 7] * (1 - t) + sums[i + 8] * t;
};

const SLOTS = { fur: 0, tummy: 2, star: 4, dark: 5, blush: 6 }; // where the share of a paint stands
const shares = new Map();
/** For every colour of the table, smooth or not: which mixture of the friend's paints comes nearest. Worked out once for each friend. */
function sharesOf(friendId) {
  if (shares.has(friendId)) return shares.get(friendId);
  const own = PAINTS[friendId], all = new Float32Array(2 * SIZE ** 3 * SHARE);
  const paint = (name, shades = [1]) => shades.map((shade) => ({ name, at: SLOTS[name] ?? -1, step: SHADES.indexOf(shade), rgb: shaded(hex(name === "ink" ? INK : own[name]), shade) }));
  for (const smooth of [0, 1]) {
    // On the lamb both tables know the same paints, but what is creamy is wool in one and face in the other.
    const main = own.wool && !smooth ? "tummy" : "fur", fur = paint(main, SHADES), others = [...paint("ink"), ...(smooth || own.wool ? paint("star") : []), ...(own.wool ? [] : paint("tummy", smooth ? [1] : [0.75, 0.84, 1, 1.08]))];
    for (const name of ["blush", "nose", "pink", "dark", "beak"]) if (own[name]) others.push(...paint(name, name === "dark" ? [0.75, 1, 1.08] : [1]));
    const pairs = [...fur.flatMap((a) => others.map((b) => [a, b])), ...others.flatMap((a, i) => others.slice(i + 1).filter((b) => b.name !== a.name).map((b) => [a, b]))]
      .map(([a, b]) => { const way = b.rgb.map((v, i) => v - a.rgb[i]); return { a, b, way, long: way[0] ** 2 + way[1] ** 2 + way[2] ** 2, rare: smooth ? [a, b].map(({ name }) => (name === "tummy" ? RARE : 0)) : own.cheeks && [a.name, b.name].includes("tummy") && (a.name + b.name).includes("blush") ? [RARE, RARE] : [0, 0] }; });
    // Plain lists of numbers: a phone goes through them several times as fast as through the pairs themselves.
    const count = pairs.length, sums = new Float64Array(9 * count), few = new Int32Array(count), away = new Float64Array(count);
    pairs.forEach(({ a: { rgb }, way, long, rare }, i) => sums.set([...rgb, ...way, 1 / long, ...rare], 9 * i));
    // First whole blocks of colours: most of them are in no picture, and for the others only a few mixtures come into question.
    for (let bz = 0; bz < SIZE; bz += BLOCK) for (let by = 0; by < SIZE; by += BLOCK) for (let bx = 0; bx < SIZE; bx += BLOCK) {
      const m0 = (TONE[bx] + TONE[bx + BLOCK - 1]) / 2, m1 = (TONE[by] + TONE[by + BLOCK - 1]) / 2, m2 = (TONE[bz] + TONE[bz + BLOCK - 1]) / 2;
      let near = Infinity, left = 0;
      for (let i = 0; i < count; i++) { away[i] = Math.sqrt(missOf(sums, 9 * i, m0, m1, m2)); if (away[i] < near) near = away[i]; }
      if (near > 0.3) continue;
      for (let i = 0; i < count; i++) if (away[i] < near + 0.24) few[left++] = i;
      for (let z = bz; z < bz + BLOCK; z++) for (let y = by; y < by + BLOCK; y++) for (let x = bx; x < bx + BLOCK; x++) {
        let least = Infinity, best = 0;
        for (let k = 0; k < left; k++) { const miss = missOf(sums, 9 * few[k], TONE[x], TONE[y], TONE[z]); if (miss < least) { least = miss; best = few[k]; } }
        const { a, b } = pairs[best], part = shareOf(sums, 9 * best, TONE[x], TONE[y], TONE[z]), at = SHARE * (x + SIZE * (y + SIZE * (z + SIZE * smooth)));
        if (a.at >= 0) { all[at + a.at] = 1 - part; if (a.at < 4) all[at + a.at + 1] = a.step; }
        if (b.at >= 0) { all[at + b.at] = part; if (b.at < 4) all[at + b.at + 1] = b.step; }
      }
    }
  }
  shares.set(friendId, all);
  return all;
}

// ---- the table -----------------------------------------------------------------------------------------------------

/** Old and new paint of every part that gets a new one. */
function repaints(friendId, look) {
  const own = PAINTS[friendId], one = (from, to) => ({ from: hex(from), to: paintFor(furTone(to)), soft: 0 }), jobs = {};
  for (const [part, name] of [["fur", "fur"], ["tummy", "tummy"], ["stars", "star"]]) if (look?.[part]) {
    const job = jobs[name] = one(own[name], look[part]), [[before], [after]] = [screenToLab(job.from), screenToLab(job.to)].map((lab) => [lab[0]]);
    job.soft = clamp(1.7 * (after - before), 0, 0.55);
  }
  if (jobs.fur && own.dark) jobs.dark = { from: hex(own.dark), to: paintFor(furTone([look.fur[0] - 8, look.fur[1] + 24])) }; // stripes: as much darker than the fur as they were
  const deep = look?.fur && !own.pale ? step(55, 88, look.fur[1]) : 0; // light cheeks would glow on dark fur
  if (own.rosy && (jobs.fur || jobs.tummy) || deep) jobs.blush = { from: hex(own.blush), to: hex(own.rosy ? ROSY : own.blush).map((v, i) => lerp(v, hex(WARM)[i], deep)) }; // orange cheeks belong to green and brown fur only
  // What one whole share of the paint adds, in every shade.
  return Object.entries(jobs).map(([name, { from, to, soft }]) => {
    const at = SLOTS[name], shades = at < 4;
    return { at, shades, adds: (shades ? SHADES : [1]).map((shade) => { const [before, after] = [shaded(from, shade), shaded(to, shade, soft)]; return after.map((v, i) => v - before[i]); }) };
  });
}

const ROOT = Uint8Array.from({ length: 1024 }, (_, i) => Math.round(255 * Math.sqrt(toLinear(i / 1023)))); // as a byte of the table
/** What the colour r, g, b (screen, 0 to 1) becomes, written to `out`. `at`: where its shares stand in `all`. */
function mixInto(out, r, g, b, jobs, all, at) {
  for (const job of jobs) {
    const much = all[at + job.at]; if (!much) continue;
    const add = job.adds[job.shades ? all[at + job.at + 1] : 0];
    r += much * add[0]; g += much * add[1]; b += much * add[2];
  }
  out[0] = r; out[1] = g; out[2] = b;
}

/** The table for a friend in new colours: 4 bytes for every colour, as the square root of the light. */
export function furTable(friendId, look, data = new Uint8Array(2 * SIZE ** 3 * 4)) {
  const all = sharesOf(friendId), jobs = repaints(friendId, look), out = [0, 0, 0];
  for (let layer = 0, at = 0, to = 0; layer < 2 * SIZE; layer++) for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++, at += SHARE, to += 4) {
    mixInto(out, TONE[x], TONE[y], TONE[layer % SIZE], jobs, all, at);
    for (let i = 0; i < 3; i++) data[to + i] = ROOT[Math.round(1023 * clamp(out[i]))];
    data[to + 3] = 255;
  }
  return data;
}

/** A colour of soft fur as the graphics card finds it in the table, between its steps: [r, g, b] as light (linear), in and out. */
export function lookUp(data, rgb) {
  const at = rgb.map((v) => Math.sqrt(clamp(v)) * (SIZE - 1)), low = at.map(Math.floor), out = [0, 0, 0];
  for (let corner = 0; corner < 8; corner++) {
    let share = 1, place = 0;
    for (let k = 2; k >= 0; k--) { const on = (corner >> k) & 1; share *= on ? at[k] - low[k] : 1 - at[k] + low[k]; place = place * SIZE + Math.min(SIZE - 1, low[k] + on); }
    for (let k = 0; k < 3; k++) out[k] += share * data[4 * place + k] / 255;
  }
  return out.map((v) => v * v);
}

// ---- on the graphics card --------------------------------------------------------------------------------------------

/** The values that the fur of one friend needs; all its materials share them. */
export const furValues = () => ({ uFurNew: { value: 0 }, uFurTable: { value: null } });

/** GLSL for the head of the fragment shader: furDyed( colour, smooth ) */
export const FUR_DYE = /* glsl */ `
  uniform float uFurNew;
  uniform highp sampler3D uFurTable;
  vec3 furDyed( vec3 colour, float second ) {
    vec3 at = ( sqrt( clamp( colour, 0.0, 1.0 ) ) * ${(SIZE - 1).toFixed(1)} + 0.5 ) / ${SIZE.toFixed(1)};
    at.z *= 0.5;
    vec3 dyed = second < 0.99 ? textureLod( uFurTable, at, 0.0 ).rgb : vec3( 0.0 );
    if ( second > 0.01 ) dyed = mix( dyed, textureLod( uFurTable, at + vec3( 0.0, 0.0, 0.5 ), 0.0 ).rgb, second );
    return dyed * dyed;
  }`;

const tables = new Map(); // friend -> { table, look }: body and lids, and every copy of the friend, share one
/** Gives the furValues() of one friend a new look and returns the table, or its own colours when `look` is empty: then it returns null. Quick enough for every move of a bar. */
export function dyeFur(values, friendId, look) {
  const parts = look && canDye(friendId) ? cleanFurs({ [friendId]: look })[friendId] : null;
  for (const one of values) one.uFurNew.value = parts ? 1 : 0;
  if (!parts) return null;
  if (!tables.has(friendId)) {
    const table = new Data3DTexture(new Uint8Array(2 * SIZE ** 3 * 4), SIZE, SIZE, 2 * SIZE);
    Object.assign(table, { name: `snow360-fur-${friendId}`, format: RGBAFormat, minFilter: LinearFilter, magFilter: LinearFilter });
    tables.set(friendId, { table, look: "" });
  }
  const mine = tables.get(friendId), now = JSON.stringify(parts);
  for (const one of values) one.uFurTable.value = mine.table;
  if (mine.look !== now) { mine.look = now; furTable(friendId, parts, mine.table.image.data); mine.table.needsUpdate = true; }
  return mine.table.image.data;
}
