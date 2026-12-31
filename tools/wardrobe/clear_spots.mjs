/**
 * Takes the two dark round spots off the chest of the Rainbow jacket.
 *
 *   node tools/wardrobe/clear_spots.mjs --out <folder>        writes the six alien-<friend>-wardrobe.glb there, to look at first
 *   --from <folder>     where the friends' files are (public/models)
 *
 * They were the shadows of the hood's two pompoms, stored in the jacket's picture although the hood is not worn. Both halves of the
 * jacket share that part of the picture, so it is one spot there. The light around it is carried on across it, and the fine grain of
 * the cloth stays. The shadow of the zip's star next to it belongs there and stays. A jacket without the spots is refused.
 * Afterwards: tools/character/split_friends.mjs. The shape stays the same, so no new fit is needed.
 */
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp"; // comes with Next.js
import { CHARACTERS, REPO, openCharacter } from "../character/control_rig/glb.mjs";

const args = process.argv.slice(2), option = (name, otherwise) => { const i = args.indexOf(`--${name}`); return i < 0 ? otherwise : args[i + 1]; };
const OUT = option("out"), FROM = path.resolve(option("from", path.join(REPO, "public/models")));
if (!OUT) throw new Error("Say where to write with --out <folder>.");
const SPOT = [0.6567, 0.6802]; // the middle of the spot in the picture, from the left and from the top (0 to 1)
const WIDE = 0.064; // how far it reaches (1 = the whole picture)
const ZIP = 0.043, POCKET = 0.036; // it is cleaned only so far towards the zip, where the shadow of the star begins, and towards the pocket, behind which the picture is black
const GRAIN = 5; // everything finer than this many points is grain of the cloth and stays

const pictures = new Map(); // the picture before -> the clean one, so that all friends go on sharing it
async function clean(data) {
  const { data: raw, info } = await sharp(data).removeAlpha().raw().toBuffer({ resolveWithObject: true }), { width: w, height: h, channels } = info;
  const soft = await sharp(await sharp(raw, { raw: { width: w, height: h, channels } }).extractChannel(0).raw().toBuffer(), { raw: { width: w, height: h, channels: 1 } }).blur(GRAIN).extractChannel(0).raw().toBuffer();
  const [cx, cy, r, zip, pocket] = [SPOT[0] * w, SPOT[1] * h, WIDE * w, ZIP * h, POCKET * w].map(Math.round), size = 2 * r + 3, light = new Float32Array(size * size), inside = [];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const [dx, dy] = [x - r - 1, y - r - 1], i = y * size + x;
    light[i] = soft[(cy + dy) * w + cx + dx];
    if (Math.hypot(dx, dy) < r && dy > -zip && dx > -pocket) inside.push(i);
  }
  const middle = light[(r + 1) * size + r + 1], edge = Array.from({ length: 9 }, (_, k) => k * Math.PI / 16).map((a) => light[Math.round(r + 1 + r * Math.sin(a)) * size + Math.round(r + 1 + r * Math.cos(a))]);
  if (middle > 0.6 * Math.min(...edge)) throw new Error("This jacket has no dark spots (any more).");
  const start = edge.reduce((a, b) => a + b) / edge.length;
  for (const i of inside) light[i] = start;
  for (let pass = 0; pass < 3000; pass++) { // the light from around flows in until it is even
    let most = 0;
    for (const i of inside) { const next = light[i] + 1.96 * ((light[i - 1] + light[i + 1] + light[i - size] + light[i + size]) / 4 - light[i]); most = Math.max(most, Math.abs(next - light[i])); light[i] = next; }
    if (most < 0.01) break;
  }
  for (const i of inside) {
    const at = (cy + Math.floor(i / size) - r - 1) * w + cx + i % size - r - 1;
    raw[channels * at] = Math.min(255, Math.max(0, Math.round(raw[channels * at] - soft[at] + light[i])));
  }
  console.log(`the middle of the spot was ${Math.round(middle)} bright, now ${Math.round(light[(r + 1) * size + r + 1])} (of 255); around it ${Math.round(start)}`);
  return sharp(raw, { raw: { width: w, height: h, channels } }).webp({ quality: 90, smartSubsample: true, effort: 6 }).toBuffer();
}

fs.mkdirSync(OUT, { recursive: true });
for (const friend of CHARACTERS) {
  const file = openCharacter(`alien-${friend}`, FROM), { g, bin } = file;
  const [primitive] = g.meshes[g.nodes.find(({ name }) => name === "Rainbow_Jacket").mesh].primitives, texture = g.textures[g.materials[primitive.material].occlusionTexture.index];
  const image = texture.extensions?.EXT_texture_webp?.source ?? texture.source, view = g.bufferViews[g.images[image].bufferView];
  const data = Buffer.from(bin.subarray(view.byteOffset || 0, (view.byteOffset || 0) + view.byteLength)), key = data.toString("base64");
  if (!pictures.has(key)) pictures.set(key, await clean(data));
  file.swapPicture(image, pictures.get(key));
  file.pack(path.join(OUT, `alien-${friend}-wardrobe.glb`));
}
console.log(`${CHARACTERS.length} friends, ${pictures.size} picture`);
