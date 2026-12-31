// Gives finished clothes all pictures of a real cloth: bumps of every size, shadow in the hollows and shine on the threads.
// Shapes, colours, fit and movement stay exactly as they are: only the pictures for the light are made anew, from the colour
// picture and the fine bumps that the file already has. New outfits do not need this: they ask for `full` in outfit_kit.mjs.
// Run in the repo root:
//
//   node tools/wardrobe/full_fabrics.mjs [item ids] [--out <folder>]
//
// Reads and writes public/models/<id>.glb. A material that has its pictures already is left alone, so after remaking one of
// these clothes with its own script, run this again. The game shows them with components/snow360ClothRelief.js.
import "../character/control_rig/quiet.mjs";
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { REPO, openGlb } from "../character/control_rig/glb.mjs";
import { LINEAR, clamp, hollows, softened } from "./outfit_kit.mjs";
import { smooth } from "./soft_shapes.mjs";

/**
 * high: how far the larger heights stand up (stitches, cables, petals). puffy: how far everything in another colour than the ground is
 * lifted (embroidery). fine: how much the single threads count for shadow. dark: how dark the hollows get. gloss: how much the shine differs.
 * size: of the bumps, when more is needed than the file has; to, quality, shade: smaller pictures (bumps at most `to`, shadow and shine at most `shade`) for clothes that are large already. shine, light: for the lamp of snow360ClothRelief.js.
 */
const RIBBON = { high: 0.7, gloss: 0.9, dark: 0.8 }, CREPE = { high: 0.9, dark: 0.9 }, KNIT = { high: 0.9, dark: 0.8 }, SKIN = { high: 0.5, dark: 0.6 }, HAIR = { high: 0.7, gloss: 1, dark: 0.7 };
const FABRICS = {
  // Crimson Ribbon Maid
  CrimsonRibbon_Satin: { high: 0.5, gloss: 1, dark: 0.6 }, CrimsonRibbon_Front: { high: 1.1, dark: 0.8, size: 640 }, CrimsonRibbon_Apron: { high: 1.1, dark: 0.8, size: 640, to: 512, quality: 56, shade: 384 }, CrimsonRibbon_Ruffles: CREPE, CrimsonRibbon_Piping: RIBBON,
  CrimsonRibbon_Waist: RIBBON, CrimsonRibbon_Stripes: RIBBON, CrimsonRibbon_Red: RIBBON, CrimsonRibbon_Blue: RIBBON, CrimsonRibbon_Brocade: { high: 1, puffy: 0.6, by: "light", dark: 0.6, shine: 0.6, size: 640, to: 512, quality: 56, shade: 384 }, CrimsonRibbon_White: SKIN,
  CrimsonRibbonHair_Black: HAIR, CrimsonRibbonHair_White: HAIR, CrimsonRibbonHair_SwingBlack: HAIR, CrimsonRibbonHair_SwingWhite: HAIR, CrimsonRibbonHair_SwingRed: RIBBON,
  // Floating Bubblegum
  Bubblegum_Canvas: { high: 0.8, dark: 0.8 }, Bubblegum_Brim: { high: 0.8, dark: 0.8 }, BubblegumGoggles_Strap: { high: 0.8, dark: 0.8 }, Bubblegum_Denim: { high: 0.8, dark: 0.8, gloss: 0.8 }, Bubblegum_Lining: { high: 0.8, puffy: 0.4, dark: 0.7 },
  Bubblegum_Rib: KNIT, Bubblegum_Jersey: { high: 0.4, puffy: 0.5, dark: 0.4, size: 768, quality: 60 }, BubblegumTop_Strap: SKIN, Bubblegum_Flowers: { high: 0.25, dark: 0.5 }, Bubblegum_Nubuck: SKIN, Bubblegum_Panels: SKIN, Bubblegum_Sole: SKIN,
  // Durian Candy
  Jackfruit_Fleece: { high: 0.9, puffy: 0.6, dark: 0.45, size: 768, to: 576, quality: 50, shade: 384 }, Jackfruit_Bumps: { high: 0.8, dark: 0.6, quality: 60, shade: 384 }, Jackfruit_Lining: { ...KNIT, quality: 60 }, Jackfruit_Cord: { high: 0.9, dark: 0.7, quality: 60 }, Jackfruit_Knit: { ...KNIT, quality: 56 }, Jackfruit_Waist: KNIT,
  Jackfruit_Spikes: { high: 0.8, dark: 0.6 }, Jackfruit_Fringe: { high: 0.8, dark: 0.6 }, Jackfruit_Bits: SKIN, Chameleon_Scales: { high: 1.1, gloss: 1, dark: 0.55, size: 768, quality: 60 }, Chameleon_Spikes: { high: 0.8, dark: 0.6 },
  Chameleon_Suede: { high: 0.9, dark: 0.7 }, Chameleon_Knit: KNIT, Chameleon_Bits: SKIN, Durian_Knit: { high: 1.1, dark: 0.8 }, Durian_Spikes: { high: 0.8, dark: 0.6 }, Durian_Suede: SKIN, Durian_Fleece: { high: 1, dark: 0.8 }, Durian_Laces: SKIN,
  // Golden Maiden: only what is still painted
  GoldenMaidenHair_Hair: { ...HAIR, dark: 0.5, gloss: 0.4, to: 1024, shine: 0.25 }, GoldenMaidenHair_Braid: { ...HAIR, dark: 0.5, to: 768, shine: 0.4 }, GoldenMaidenShield_Front: { high: 0.8, puffy: 1.6, dark: 0.5, gloss: 0.6, size: 1024 },
  TropicalFruit_Hair: HAIR, TropicalFruit_Durian: { high: 0.8, dark: 0.6 },
};
const ITEMS = [
  "crimson-ribbon-top", "crimson-ribbon-skirt", "crimson-ribbon-sleeves", "crimson-ribbon-shoes", "crimson-ribbon-hair",
  "bubblegum-top", "bubblegum-pants", "bubblegum-jacket", "bubblegum-shoes", "bubblegum-cap", "bubblegum-goggles", "bubblegum-necklace",
  "jackfruit-hoodie", "jackfruit-shorts", "chameleon-spike-top", "durian-leggings-cat", "durian-leggings-bear", "durian-leggings-penguin", "durian-shoes", "durian-sunglasses", "tropical-fruit-hair", "golden-maiden-hair", "golden-maiden-shield",
];
const wishFor = (name) => FABRICS[name] || FABRICS[name.replace(/^(CrimsonRibbon|Bubblegum|Jackfruit|Chameleon|Durian|TropicalFruit)[A-Za-z]*_/, "$1_")];

/** The heights of a cloth, in pixels, from its colours (rgb: size x size x 3, 0 to 1): every stitch and motif is as high as it is wide. */
function heightsOf(rgb, size, { high = 1, puffy = 0, by = "colour", fine = 1 }) {
  const n = size * size, k = size / 1024, light = new Float32Array(n), out = new Float32Array(n);
  for (let i = 0; i < n; i++) light[i] = Math.max(rgb[3 * i], rgb[3 * i + 1], rgb[3 * i + 2]) ** 0.6 * 0.6 + 0.4 * (0.3 * rgb[3 * i] + 0.6 * rgb[3 * i + 1] + 0.1 * rgb[3 * i + 2]) ** 0.6;
  const steps = [3, 7, 15, 30].map((r) => softened(light, size, size, r * k));
  [4, 8, 12].forEach((w, s) => { for (let i = 0; i < n; i++) out[i] += high * w * k * (steps[s][i] - steps[s + 1][i]); });
  if (puffy) {
    const mask = new Float32Array(n);
    if (by === "light") { // a motif in a lighter shade of the same colour
      const near = softened(light, size, size, 2 * k), sorted = Float32Array.from(near).sort(), low = sorted[Math.floor(n * 0.2)], top = sorted[Math.floor(n * 0.9)];
      for (let i = 0; i < n; i++) mask[i] = smooth(low + 0.35 * (top - low), low + 0.6 * (top - low), near[i]);
    } else {
      const tone = (i) => { const c = [0, 1, 2].map((q) => rgb[3 * i + q] ** 0.45), m = Math.max(...c) || 1; return c.map((v) => v / m); }, bins = new Map();
      for (let i = 0; i < n; i += 7) { const key = tone(i).map((v) => Math.round(12 * v)).join(); bins.set(key, (bins.get(key) || 0) + 1); }
      const ground = [...bins].sort((a, b) => b[1] - a[1])[0][0].split(",").map((x) => x / 12);
      for (let i = 0; i < n; i++) mask[i] = smooth(0.1, 0.22, Math.hypot(...tone(i).map((v, q) => v - ground[q])));
    }
    const solid = softened(mask, size, size, 1.5 * k), dome = [4, 9, 18].map((r) => softened(solid, size, size, r * k));
    for (let i = 0; i < n; i++) out[i] += (puffy * 16 * k * smooth(0.25, 0.8, solid[i]) * (dome[0][i] + dome[1][i] + dome[2][i])) / 3;
  }
  // Single threads: they count for shadow and shine; their bumps are in the file already.
  const near = softened(light, size, size, 1), slow = steps[2], deep = new Float32Array(n);
  for (let i = 0; i < n; i++) deep[i] = out[i] + fine * 14 * k * clamp(near[i] - slow[i], -0.25, 0.25);
  return { out, deep };
}

async function light(f, id, report) {
  const { g } = f, bytes = new Map(), sourceOf = (t) => { const x = g.textures[t.index]; return x.extensions?.EXT_texture_webp ? x.extensions.EXT_texture_webp : x; };
  const picture = (i) => { if (!bytes.has(i)) { const v = g.bufferViews[g.images[i].bufferView], o = v.byteOffset || 0; bytes.set(i, Buffer.from(f.bin.subarray(o, o + v.byteLength))); } return bytes.get(i); };
  // The same picture twice in one file: keep one.
  const first = new Map(), same = g.images.map((_, i) => { const key = picture(i).toString("latin1"); if (!first.has(key)) first.set(key, i); return first.get(key); });
  for (const t of g.textures) { const s = t.extensions?.EXT_texture_webp || t; s.source = same[s.source]; }
  const made = new Map(), add = (data, like) => {
    g.images.push({ mimeType: "image/webp", bufferView: 0 }); f.swapPicture(g.images.length - 1, data);
    const t = structuredClone(g.textures[like.index]), s = t.extensions?.EXT_texture_webp || t; s.source = g.images.length - 1; g.textures.push(t); return { index: g.textures.length - 1 };
  };
  for (const m of g.materials) {
    const wish = wishFor(m.name), p = m.pbrMetallicRoughness, map = p.baseColorTexture; if (!wish || !map || m.occlusionTexture) continue;
    const from = sourceOf(map).source, old = m.normalTexture && sourceOf(m.normalTexture).source, key = `${from}|${old}|${JSON.stringify(wish)}`;
    if (!made.has(key)) {
      const { width } = await sharp(picture(from)).metadata(), S = Math.min(width, Math.max(wish.size || 0, old === undefined ? 0 : (await sharp(picture(old)).metadata()).width)) || Math.min(width, 512);
      const raw = async (data) => (await sharp(data).removeAlpha().toColourspace("srgb").resize(S, S, { fit: "fill", kernel: "lanczos3" }).raw().toBuffer({ resolveWithObject: true })).data;
      const colour = await raw(picture(from)), rgb = Float32Array.from(colour, (v) => LINEAR[v]), { out, deep } = heightsOf(rgb, S, wish), threads = old === undefined ? null : await raw(picture(old)), bumps = Buffer.alloc(3 * S * S);
      const at = (x, y) => out[((y + S) % S) * S + ((x + S) % S)];
      for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
        const o = 3 * (y * S + x); let a = -(at(x + 1, y) - at(x - 1, y)) / 2, b = (at(x, y + 1) - at(x, y - 1)) / 2;
        if (threads) { const z = Math.max(0.2, threads[o + 2] / 127.5 - 1); a += (threads[o] / 127.5 - 1) / z; b += (threads[o + 1] / 127.5 - 1) / z; }
        const l = Math.hypot(a, b, 1); bumps[o] = Math.round(127.5 * (a / l + 1)); bumps[o + 1] = Math.round(127.5 * (b / l + 1)); bumps[o + 2] = Math.round(127.5 * (1 / l + 1));
      }
      const { open, rough } = hollows(deep, S, S, 1, wish), orm = Buffer.alloc(3 * S * S); for (let i = 0; i < S * S; i++) { orm[3 * i] = Math.round(255 * open[i]); orm[3 * i + 1] = Math.round(255 * rough[i]); }
      const webp = (data, quality, to) => sharp(data, { raw: { width: S, height: S, channels: 3 } }).resize(to, to).webp({ effort: 6, quality, smartSubsample: true }).toBuffer();
      const normal = await webp(bumps, wish.quality ?? 72, Math.min(S, wish.to || S)), shade = await webp(orm, wish.shade ? 52 : 58, Math.min(S, wish.shade || 512)); let middle = 0; for (const v of open) middle += v / open.length;
      made.set(key, { normal: add(normal, map), shade: add(shade, map) }); report.push(`${id} ${m.name.split("_")[1]} ${S}: bumps ${(normal.length / 1000) | 0} kB, shadow and shine ${(shade.length / 1000) | 0} kB, hollows ${middle.toFixed(2)}`);
    }
    const { normal, shade } = made.get(key), place = map.texCoord ? { texCoord: map.texCoord } : {};
    m.normalTexture = { ...normal, ...place }; m.occlusionTexture = { ...shade, ...place, strength: 1 };
    Object.assign(p, { metallicRoughnessTexture: { ...shade, ...place }, roughnessFactor: +Math.min(1, (p.roughnessFactor ?? 1) / 0.75).toFixed(3) });
    m.extras = { ...m.extras, relief: { light: wish.light ?? 1, shine: wish.shine ?? 1 } };
  }
  // Pictures that nobody uses any more go away.
  const used = [...new Set(g.materials.flatMap((m) => [m.pbrMetallicRoughness?.baseColorTexture, m.pbrMetallicRoughness?.metallicRoughnessTexture, m.normalTexture, m.occlusionTexture, m.emissiveTexture].filter(Boolean)))], textures = [], images = [], T = new Map(), I = new Map();
  for (const u of used) { if (!T.has(u.index)) { const t = structuredClone(g.textures[u.index]), s = t.extensions?.EXT_texture_webp || t; if (!I.has(s.source)) { I.set(s.source, images.length); images.push(g.images[s.source]); } s.source = I.get(s.source); T.set(u.index, textures.length); textures.push(t); } }
  for (const u of used) u.index = T.get(u.index); g.textures = textures; g.images = images;
}

const argv = process.argv.slice(2), cut = argv.indexOf("--out"), OUT = cut >= 0 ? path.resolve(argv.splice(cut, 2)[1]) : path.join(REPO, "public/models");
for (const id of argv.length ? argv : ITEMS) {
  const file = path.join(REPO, "public/models", `${id}.glb`), f = openGlb(file), report = []; await light(f, id, report); fs.mkdirSync(OUT, { recursive: true });
  if (report.length) { const to = path.join(OUT, `${id}.glb`); f.pack(to); console.log(report.join("\n")); console.log(`${id}: ${(f.bytes / 1000) | 0} kB before, ${(fs.statSync(to).size / 1000) | 0} kB now`); } else console.log(`${id}: has its pictures already`);
}
