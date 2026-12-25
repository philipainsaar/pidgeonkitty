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
  "festive-demon-hat": ["main", 25, 0.15, 0.35], // the red hat, not the black hair under it
  "baker-hat": ["main", 8, 0.12, 0.75], // the ribbon, not the white hat
  "rainbow-mittens": ["grey", 0, 0, 0.93], // the white mittens, not only their edge
  "cherry-chalet-gloves": ["grey", 0, 0, 0.93],
  "pearl-seashell-visor": ["many", 319, 0.067, 0.84], // all of its pearly colours
  "heart-backpack": ["main", 358, 0.13, 0.74], // the heart, not the straps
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
    const colour = material.baseColorTexture && uv ? await picture(material.baseColorTexture) : null;
    const shine = material.metallicRoughnessTexture && uv ? await picture(material.metallicRoughnessTexture) : null;
    for (let t = 0; t < index.length; t += 3) {
      const [a, b, c] = [index[t], index[t + 1], index[t + 2]];
      const [e, f] = [b, c].map((i) => [0, 1, 2].map((k) => points[3 * i + k] - points[3 * a + k]));
      sum += Math.hypot(e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]);
      triangles.push({ sum, a, b, c, uv, colour, shine, metal, factor: material.baseColorFactor || [1, 1, 1, 1] });
    }
  }
  let seed = 11;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const spots = [];
  for (let i = 0; i < SPOTS && triangles.length; i++) {
    const x = random() * sum;
    let low = 0, high = triangles.length - 1;
    while (low < high) { const middle = (low + high) >> 1; if (triangles[middle].sum < x) low = middle + 1; else high = middle; }
    const { a, b, c, uv, colour, shine, metal, factor } = triangles[low];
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
