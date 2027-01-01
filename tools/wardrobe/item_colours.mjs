// Finds the main colour of every wardrobe item, so the Style Studio can turn it into another one. Run in the repo root,
// after adding an item or changing the colours of one:
//
//   node tools/wardrobe/item_colours.mjs            writes components/snow360ItemColours.js
//   node tools/wardrobe/item_colours.mjs --check    only says what would change
//
// It looks at spots spread evenly over the cloth. Metal and see-through spots do not count.
//   main   one colour stands out: only that one changes, other colours in the pattern stay
//   many   many colours side by side: all change, but stay different from each other
//   grey   black, white or grey: the largest of these parts gets the colour
import "../character/control_rig/quiet.mjs";
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp"; // comes with Next.js
import { REPO, fromRepo, openGlb } from "../character/control_rig/glb.mjs";

/** Chosen by hand, where the largest colour is not the one you would want to change: [kind, hue, how strong, how light]. */
const BY_HAND = {
  "rainbow-jacket": ["many", 296, 0.106, 0.81], // the whole rainbow turns, the same for the whole set
  "rainbow-pants": ["many", 296, 0.106, 0.81],
  "rainbow-hood": ["many", 296, 0.106, 0.81],
  "rainbow-boots": ["many", 296, 0.106, 0.81],
  "rainbow-mittens": ["many", 296, 0.106, 0.81],
  "festive-demon-hat": ["main", 25, 0.15, 0.35], // the red hat, not the black hair under it
  "baker-hat": ["main", 8, 0.12, 0.75], // the ribbon, not the white hat
  "cherry-chalet-gloves": ["grey", 0, 0, 0.93],
  "pearl-seashell-visor": ["many", 319, 0.067, 0.84], // all of its pearly colours
  "heart-backpack": ["main", 358, 0.13, 0.74], // the heart, not the straps
  "crimson-ribbon-skirt": ["main", 292, 0.158, 0.66], // the lilac cloth, the same for the whole set, not mixed with the pink bows
  "crimson-ribbon-sleeves": ["main", 292, 0.158, 0.66],
  "golden-maiden-skirt": ["main", 81, 0.096, 0.84], // the gold, the same for the whole set; the pink hearts stay
  "butterfly-ballgown": ["main", 311, 0.13, 0.76], // the lilac silk; the pink sash and frill turn with it and stay a little different
  "ribbon-doll-skirt": ["many", 67, 0.097, 0.77], // all its ruffles turn together
  "sugar-punk-boots": ["main", 322, 0.132, 0.77], // the pink foil, the same for the whole set; the neon stays yellow
  "sugar-punk-gloves": ["main", 322, 0.132, 0.77],
  "sugar-punk-choker": ["main", 322, 0.132, 0.77],
  "cyberdream-top": ["main", 315, 0.155, 0.75], // the pink of the dream print, the same for both; moon, hearts and clouds stay
  "cyberdream-shorts": ["main", 315, 0.155, 0.75],
  "cyberdream-gloves": ["main", 171, 0.126, 0.88], // the mint foil and the lines of light, the same for all three
  "cyberdream-sleeves": ["main", 171, 0.126, 0.88],
  "cyberdream-choker": ["main", 171, 0.126, 0.88],
  "surf-wave-suit": ["many", 196, 0.11, 0.83], // all its swirls turn together, the same for the whole set
  "surf-wave-boots": ["many", 196, 0.11, 0.83],
  "surf-wave-gloves": ["many", 196, 0.11, 0.83],
  "surf-wave-leg-pads": ["many", 196, 0.11, 0.83],
  "surf-wave-shoulders": ["many", 196, 0.11, 0.83],
  "surf-wave-ring": ["many", 196, 0.11, 0.83],
  "surf-wave-helmet": ["many", 196, 0.11, 0.83],
  "surf-jelly-suit": ["main", 212, 0.09, 0.8], // the sea water, the same for the whole set; the little sea friends stay
  "surf-jelly-boots": ["main", 212, 0.09, 0.8],
  "surf-jelly-gloves": ["main", 212, 0.09, 0.8],
  "surf-jelly-leg-pads": ["main", 212, 0.09, 0.8],
  "surf-jelly-shoulders": ["main", 212, 0.09, 0.8],
  "surf-jelly-ring": ["main", 212, 0.09, 0.8],
  "surf-jelly-helmet": ["main", 212, 0.09, 0.8],
  "surf-sunset-suit": ["main", 13, 0.15, 0.74], // the pink lacquer, the same for the whole set; the sea and the leaves stay
  "surf-sunset-boots": ["main", 13, 0.15, 0.74],
  "surf-sunset-gloves": ["main", 13, 0.15, 0.74],
  "surf-sunset-leg-pads": ["main", 13, 0.15, 0.74],
  "surf-sunset-shoulders": ["main", 13, 0.15, 0.74],
  "surf-sunset-ring": ["main", 13, 0.15, 0.74],
  "surf-sunset-helmet": ["main", 13, 0.15, 0.74],
  "dream-cloud-top": ["many", 322, 0.11, 0.79], // the whole sunset turns, the same for the whole set
  "dream-cloud-shorts": ["many", 322, 0.11, 0.79],
  "dream-cloud-shoes": ["many", 322, 0.11, 0.79],
  "dream-cloud-shoulders": ["many", 322, 0.11, 0.79],
  "dream-cloud-gloves": ["many", 322, 0.11, 0.79],
  "dream-cloud-leg-guards": ["many", 322, 0.11, 0.79],
  "dream-cloud-collar": ["many", 322, 0.11, 0.79],
  "dream-candy-top": ["main", 343, 0.145, 0.73], // the pink candy, the same for the whole set; stars, mint and clouds stay
  "dream-candy-shorts": ["main", 343, 0.145, 0.73],
  "dream-candy-shoes": ["main", 343, 0.145, 0.73],
  "dream-candy-shoulders": ["main", 343, 0.145, 0.73],
  "dream-candy-gloves": ["main", 343, 0.145, 0.73],
  "dream-candy-leg-guards": ["main", 343, 0.145, 0.73],
  "dream-candy-collar": ["main", 343, 0.145, 0.73],
  "dream-neon-top": ["main", 305, 0.11, 0.75], // the lilac foil, the same for the whole set; the signs keep their light
  "dream-neon-shorts": ["main", 305, 0.11, 0.75],
  "dream-neon-shoes": ["main", 305, 0.11, 0.75],
  "dream-neon-shoulders": ["main", 305, 0.11, 0.75],
  "dream-neon-gloves": ["main", 305, 0.11, 0.75],
  "dream-neon-leg-guards": ["main", 305, 0.11, 0.75],
  "dream-neon-collar": ["main", 305, 0.11, 0.75],
  "prism-aurora-top": ["many", 281, 0.19, 0.54], // the whole northern lights turn, the same for the whole set
  "prism-aurora-skirt": ["many", 281, 0.19, 0.54],
  "prism-aurora-shoes": ["many", 281, 0.19, 0.54],
  "prism-aurora-shoulders": ["many", 281, 0.19, 0.54],
  "prism-aurora-gloves": ["many", 281, 0.19, 0.54],
  "prism-aurora-leg-guards": ["many", 281, 0.19, 0.54],
  "prism-aurora-collar": ["many", 281, 0.19, 0.54],
  "prism-ruby-top": ["many", 5, 0.16, 0.6], // all the glass turns, the gold lines go a little with it
  "prism-ruby-skirt": ["many", 5, 0.16, 0.6],
  "prism-ruby-shoes": ["many", 5, 0.16, 0.6],
  "prism-ruby-shoulders": ["many", 5, 0.16, 0.6],
  "prism-ruby-gloves": ["many", 5, 0.16, 0.6],
  "prism-ruby-leg-guards": ["many", 5, 0.16, 0.6],
  "prism-ruby-collar": ["many", 5, 0.16, 0.6],
  "prism-royal-top": ["many", 312, 0.17, 0.66], // the whole rainbow turns, the same for the whole set
  "prism-royal-skirt": ["many", 312, 0.17, 0.66],
  "prism-royal-shoes": ["many", 312, 0.17, 0.66],
  "prism-royal-shoulders": ["many", 312, 0.17, 0.66],
  "prism-royal-gloves": ["many", 312, 0.17, 0.66],
  "prism-royal-leg-guards": ["many", 312, 0.17, 0.66],
  "prism-royal-collar": ["many", 312, 0.17, 0.66],
  "prism-crystal-top": ["many", 308, 0.095, 0.82], // the pastel ones of the same shapes
  "prism-crystal-skirt": ["many", 308, 0.095, 0.82],
  "prism-crystal-shoes": ["many", 308, 0.095, 0.82],
  "prism-crystal-shoulders": ["many", 308, 0.095, 0.82],
  "prism-crystal-gloves": ["many", 308, 0.095, 0.82],
  "prism-crystal-leg-guards": ["many", 308, 0.095, 0.82],
  "prism-crystal-collar": ["many", 308, 0.095, 0.82],
  "prism-glass-top": ["many", 337, 0.1, 0.78],
  "prism-glass-skirt": ["many", 337, 0.1, 0.78],
  "prism-glass-shoes": ["many", 337, 0.1, 0.78],
  "prism-glass-shoulders": ["many", 337, 0.1, 0.78],
  "prism-glass-gloves": ["many", 337, 0.1, 0.78],
  "prism-glass-leg-guards": ["many", 337, 0.1, 0.78],
  "prism-glass-collar": ["many", 337, 0.1, 0.78],
  "prism-jewel-top": ["many", 313, 0.09, 0.83],
  "prism-jewel-skirt": ["many", 313, 0.09, 0.83],
  "prism-jewel-shoes": ["many", 313, 0.09, 0.83],
  "prism-jewel-shoulders": ["many", 313, 0.09, 0.83],
  "prism-jewel-gloves": ["many", 313, 0.09, 0.83],
  "prism-jewel-leg-guards": ["many", 313, 0.09, 0.83],
  "prism-jewel-collar": ["many", 313, 0.09, 0.83],
  "tide-wave-tee": ["main", 356, 0.19, 0.62], // the pink waves; turquoise and sunset stay
  "tide-wave-shorts": ["main", 356, 0.19, 0.62],
  "tide-wave-hair": ["many", 356, 0.198, 0.51],
  "tide-wave-cuffs": ["main", 207, 0.107, 0.66],
  "tide-wave-ankles": ["main", 207, 0.107, 0.66],
  "held-tide-wave-board": ["main", 356, 0.19, 0.62],
  "tide-bubble-tee": ["main", 349, 0.22, 0.6], // the pink bubbles; lime, yellow and violet stay
  "tide-bubble-shorts": ["main", 294, 0.239, 0.46],
  "tide-bubble-hair": ["main", 349, 0.212, 0.54],
  "tide-bubble-cuffs": ["main", 349, 0.243, 0.62],
  "tide-bubble-ankles": ["main", 349, 0.243, 0.62],
  "held-tide-bubble-board": ["main", 349, 0.22, 0.6],
  "tide-monster-tee": ["main", 10, 0.21, 0.6],
  "tide-monster-shorts": ["main", 3, 0.228, 0.57],
  "tide-monster-hair": ["many", 20, 0.186, 0.6],
  "tide-monster-cuffs": ["main", 40, 0.197, 0.67],
  "tide-monster-ankles": ["main", 40, 0.197, 0.67],
  "held-tide-monster-board": ["main", 10, 0.214, 0.6],
  "surfdream-dolphin-tee": ["main", 313, 0.217, 0.54], // the violet and pink evening sky; dolphins, sun and turquoise stay
  "surfdream-dolphin-shorts": ["main", 306, 0.221, 0.52],
  "surfdream-dolphin-sneakers": ["main", 345, 0.19, 0.64], // the pink cloth, not the turquoise lining
  "surfdream-dolphin-hair": ["many", 344, 0.18, 0.55],
  "surfdream-flamingo-tee": ["main", 8, 0.213, 0.57], // flamingo, flowers and bands; the turquoise stripes stay
  "surfdream-flamingo-shorts": ["main", 10, 0.225, 0.58],
  "surfdream-flamingo-sneakers": ["main", 8, 0.21, 0.58], // the pink cloth
  "surfdream-flamingo-hair": ["many", 11, 0.18, 0.58],
  "surfdream-pearl-tee": ["main", 323, 0.216, 0.6], // the shiny scales; shells, gold and pearls stay
  "surfdream-pearl-shorts": ["main", 348, 0.191, 0.53],
  "surfdream-pearl-sneakers": ["main", 326, 0.163, 0.68],
  "surfdream-pearl-hair": ["many", 343, 0.16, 0.56],
  "popgirl-art-jacket": ["main", 2, 0.215, 0.56], // the pink cloth; stripes and pictures stay
  "popgirl-art-shorts": ["main", 85, 0.17, 0.82], // the yellow twill; bolt and cherries stay
  "popgirl-art-slippers": ["main", 1, 0.2, 0.62], // the quilted cloth, not the hearts and the sole
  "popgirl-art-hair": ["many", 359, 0.17, 0.5], // pink, blue ends and the yellow strand turn together
  "popgirl-stage-jacket": ["many", 322, 0.2, 0.52], // the whole evening light of the sequins
  "popgirl-stage-slippers": ["main", 350, 0.169, 0.45], // the velvet
  "popgirl-stage-hair": ["many", 340, 0.16, 0.42],
  "popgirl-tuft-jacket": ["main", 5, 0.21, 0.56], // the pink wool; the pictures stay
  "popgirl-tuft-slippers": ["main", 5, 0.21, 0.56], // the pink wool, not the blue sole
  "popgirl-tuft-hair": ["many", 6, 0.16, 0.52],
  "surfpop-soda-hoodie": ["main", 12, 0.2, 0.55], // the raspberry cloth with its cherries; foam, leaves and ice stay
  "surfpop-soda-corset": ["main", 20, 0.15, 0.6], // cherries, stripes and cords; the cream cloth stays
  "surfpop-soda-shorts": ["main", 175, 0.07, 0.82], // the mint satin; soda and cherries stay
  "surfpop-soda-sneakers": ["main", 8, 0.19, 0.6], // soda, toes and cherries; leather and mint stay
  "surfpop-soda-hair": ["many", 12, 0.14, 0.6],
  "surfpop-club-hoodie": ["main", 12, 0.21, 0.56], // the pink towel cloth; sun and palm stay
  "surfpop-club-shorts": ["main", 205, 0.08, 0.48], // the teal corduroy; the flowers stay
  "surfpop-club-sneakers": ["main", 12, 0.2, 0.56], // the pink suede
  "surfpop-club-hair": ["many", 51, 0.13, 0.65],
  "surfpop-club-glasses": ["many", 25, 0.18, 0.53], // frame and sunset turn together
  "surfpop-club-necklace": ["many", 52, 0.15, 0.68],
  "surfpop-shark-hoodie": ["main", 350, 0.225, 0.61], // the pink cloth; the sharks stay
  "surfpop-shark-shorts": ["main", 223, 0.1, 0.5], // cloth and sharks; the bubble gum stays
  "surfpop-shark-sneakers": ["main", 350, 0.22, 0.62], // the pink leather; the sharks stay
  "surfpop-shark-hair": ["many", 235, 0.12, 0.65],
  "puffbeard-coat": ["main", 338, 0.08, 0.45], // the plum velvet and the red sash, the same for both; leather and gold stay
  "puffbeard-hat": ["main", 338, 0.08, 0.45],
};
const SPOTS = 9000;
const OUT = path.join(REPO, "components/snow360ItemColours.js");
const Catalog = await fromRepo("components/snow360WardrobeCatalog.js");
const { pieceFile } = await fromRepo("components/snow360FriendFiles.js");

const degrees = (a, b) => ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360;
const linear = (x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4);
/** Linear red, green, blue -> [how light, how strong, hue] in OKLab. */
function look(r, g, b) {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const x = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, y = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, Math.hypot(x, y), degrees(x, y)];
}

/** Spots spread evenly over the cloth: [how light, how strong, hue]. */
async function spotsOn(url) {
  const file = openGlb(path.join(REPO, "public", url));
  const pictures = new Map();
  const picture = async (info) => {
    const texture = file.g.textures[info.index], index = texture.extensions?.EXT_texture_webp?.source ?? texture.source;
    if (!pictures.has(index)) {
      const image = file.g.images[index], view = file.g.bufferViews[image.bufferView];
      const bytes = image.uri ? fs.readFileSync(path.join(REPO, "public", path.posix.dirname(url), decodeURIComponent(image.uri)))
        : file.bin.subarray(view.byteOffset || 0, (view.byteOffset || 0) + view.byteLength);
      const { data, info: size } = await sharp(bytes).resize(1024, 1024, { fit: "inside", withoutEnlargement: true }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
      pictures.set(index, { data, w: size.width, h: size.height });
    }
    return pictures.get(index);
  };
  const triangles = [];
  let sum = 0;
  for (const part of file.g.meshes.flatMap((mesh) => mesh.primitives)) {
    const material = file.g.materials[part.material].pbrMetallicRoughness || {}, metal = material.metallicFactor ?? 1;
    if (metal > 0.5 && !material.metallicRoughnessTexture) continue;
    const points = file.acc(part.attributes.POSITION), uv = part.attributes.TEXCOORD_0 != null ? file.acc(part.attributes.TEXCOORD_0) : null;
    const index = part.indices != null ? file.acc(part.indices) : [...Array(points.length / 3).keys()];
    // Things with a colour at every point (see tint in outfit_kit.mjs): it is multiplied with the picture.
    const tint = part.attributes.COLOR_0 != null ? { of: file.acc(part.attributes.COLOR_0), n: file.g.accessors[part.attributes.COLOR_0].type === "VEC4" ? 4 : 3 } : null;
    const colour = material.baseColorTexture && uv ? await picture(material.baseColorTexture) : null;
    const shine = material.metallicRoughnessTexture && uv ? await picture(material.metallicRoughnessTexture) : null;
    for (let t = 0; t < index.length; t += 3) {
      const [a, b, c] = [index[t], index[t + 1], index[t + 2]];
      const [e, f] = [b, c].map((i) => [0, 1, 2].map((k) => points[3 * i + k] - points[3 * a + k]));
      sum += Math.hypot(e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]);
      triangles.push({ sum, a, b, c, uv, colour, tint, shine, metal, factor: material.baseColorFactor || [1, 1, 1, 1] });
    }
  }
  let seed = 11;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const spots = [];
  for (let i = 0; i < SPOTS && triangles.length; i++) {
    const x = random() * sum;
    let low = 0, high = triangles.length - 1;
    while (low < high) { const middle = (low + high) >> 1; if (triangles[middle].sum < x) low = middle + 1; else high = middle; }
    const { a, b, c, uv, colour, tint, shine, metal, factor } = triangles[low];
    let r = random(), s = random();
    if (r + s > 1) { r = 1 - r; s = 1 - s; }
    const at = (k) => { const v = uv[2 * a + k] * (1 - r - s) + uv[2 * b + k] * r + uv[2 * c + k] * s; return v - Math.floor(v); };
    const pixel = ({ w, h }) => 4 * (Math.min(h - 1, Math.floor(at(1) * h)) * w + Math.min(w - 1, Math.floor(at(0) * w)));
    if (shine && (metal * shine.data[pixel(shine) + 2]) / 255 > 0.45) continue;
    let rgb = [1, 1, 1];
    if (colour) {
      const o = pixel(colour);
      if (colour.data[o + 3] < 60) continue;
      rgb = [0, 1, 2].map((k) => linear(colour.data[o + k] / 255));
    }
    if (tint) rgb = rgb.map((v, k) => v * (tint.of[tint.n * a + k] * (1 - r - s) + tint.of[tint.n * b + k] * r + tint.of[tint.n * c + k] * s));
    spots.push(look(...rgb.map((v, k) => v * factor[k])));
  }
  return spots;
}

/** [kind, hue, how strong, how light] */
function mainColour(spots) {
  const vivid = spots.filter(([, strong]) => strong > 0.03);
  if (vivid.length < 0.22 * spots.length) {
    const shades = new Array(22).fill(0); // from black to white in steps of 0.05, with an empty one on both ends
    for (const [light] of spots) shades[1 + Math.min(19, Math.floor(light * 20))]++;
    const around = (i) => shades[i - 1] + shades[i] + shades[i + 1];
    let best = 1;
    for (let i = 2; i <= 20; i++) if (around(i) > around(best)) best = i;
    return ["grey", 0, 0, +((best - 0.5) / 20).toFixed(2)];
  }
  const hues = new Array(72).fill(0); // steps of 5 degrees
  for (const [, strong, hue] of vivid) hues[Math.floor(hue / 5) % 72] += Math.min(strong, 0.15);
  const near = (i, wide) => { let total = 0; for (let k = -wide; k <= wide; k++) total += hues[(i + k + 72) % 72]; return total; };
  let best = 0;
  for (let i = 1; i < 72; i++) if (near(i, 4) > near(best, 4)) best = i;
  const mine = vivid.filter(([, , hue]) => { const away = Math.abs(hue - (5 * best + 2.5)); return Math.min(away, 360 - away) < 50; });
  const mean = (value) => mine.reduce((total, spot) => total + value(spot), 0) / mine.length;
  const turn = (hue) => (hue * Math.PI) / 180;
  const hue = Math.round(degrees(mean(([, strong, h]) => strong * Math.cos(turn(h))), mean(([, strong, h]) => strong * Math.sin(turn(h))))) % 360;
  return [near(best, 10) / hues.reduce((a, b) => a + b) > 0.6 ? "main" : "many", hue, +mean(([, strong]) => strong).toFixed(3), +mean(([light]) => light).toFixed(2)];
}

const items = Catalog.WARDROBE_CATEGORIES.flatMap((category) => category.items.filter((item) => item.ready && item.wear));
const found = {};
let next = 0;
await Promise.all(Array.from({ length: 6 }, async () => {
  while (next < items.length) {
    const item = items[next++];
    const character = Catalog.WARDROBE_CHARACTERS.map(({ id }) => id).find((id) => Catalog.wardrobeWearFor(item, id));
    const wear = Catalog.wardrobeWearFor(item, character);
    found[item.id] = BY_HAND[item.id] || mainColour(await spotsOn(wear.nodes ? pieceFile(item.id, character) : wear.url || wear.held));
  }
}));

const text = `// The main colour of every wardrobe item: [kind, hue, how strong, how light]. Written by tools/wardrobe/item_colours.mjs,
// run that again after adding an item. Used by snow360Colours.js.
export const ITEM_COLOURS = {
${items.map(({ id }) => `  ${JSON.stringify(id)}: ${JSON.stringify(found[id]).replaceAll(",", ", ")},`).join("\n")}
};
`;
const before = fs.existsSync(OUT) ? (await fromRepo("components/snow360ItemColours.js")).ITEM_COLOURS : {};
for (const { id } of items) if (JSON.stringify(before[id]) !== JSON.stringify(found[id])) console.log(`${before[id] ? "changed" : "new"}: ${id} ${JSON.stringify(found[id])}`);
if (!process.argv.includes("--check")) fs.writeFileSync(OUT, text);
console.log(`${items.length} items${process.argv.includes("--check") ? " looked at, nothing written" : `, written to ${path.relative(REPO, OUT)}`}`);
