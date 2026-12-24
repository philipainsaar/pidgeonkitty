// Makes the scenery files the game loads: node tools/scenery/shrink_scenery.mjs
//
//   art/scenery/originals/<name>.glb  ->  public/models/<name>.glb
//
// Only the way the pictures are stored changes: WebP at the same size in pixels, instead of PNG and JPEG.
// Shapes and materials are copied as they are. To change one of them, or to add another piece of scenery,
// put the full file into the originals folder and run this again.
// tests/snow360Scenery.test.mjs fails when the game's file does not match its original.
//
//   --out <folder>   write somewhere else, to compare first
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { fileURLToPath, pathToFileURL } from "node:url";
import sharp from "sharp"; // comes with Next.js

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
export const ORIGINALS = path.join(REPO, "art/scenery/originals");
export const MODELS = path.join(REPO, "public/models");
export const sceneryFiles = () => fs.readdirSync(ORIGINALS).filter((name) => name.endsWith(".glb")).sort();

const WEBP = "EXT_texture_webp"; // the friends' pictures use it too
const SETTINGS = { quality: 92, smartSubsample: true, effort: 6 };

/** Pictures that need something else. */
function settingsFor(name, json, index) {
  const usedBy = (kind) => json.materials.some((material) => {
    const texture = json.textures[material[kind]?.index];
    return texture && json.images[texture.source].bufferView === json.images[index].bufferView;
  });
  // The plush relief of the snowboard is so fine that normal WebP smears it. This keeps every pixel within 2 of 255.
  if (name === "snow64-snowboard.glb" && usedBy("normalTexture")) return { nearLossless: true, quality: 60, effort: 6 };
  // The game shows the crystal picture very faintly and the rock picture in grey (components/snow64Obstacles.jsx).
  if (name === "snow64-obstacles.glb") return { ...SETTINGS, quality: 75 };
  return SETTINGS;
}

export const stampOf = (data) => createHash("sha256").update(data).digest("hex");

/** The two parts of a GLB: its description and its data. */
export function readGlb(data) {
  const length = data.readUInt32LE(12);
  const json = JSON.parse(data.subarray(20, 20 + length));
  const bin = data.subarray(28 + length);
  const view = (index) => {
    const { byteOffset = 0, byteLength } = json.bufferViews[index];
    return bin.subarray(byteOffset, byteOffset + byteLength);
  };
  return { json, view };
}

const padded = (data, fill) => Buffer.concat([data, Buffer.alloc((4 - (data.length % 4)) % 4, fill)]);

function writeGlb(json, bin) {
  const text = padded(Buffer.from(JSON.stringify(json)), 0x20);
  const head = Buffer.alloc(20);
  head.write("glTF", 0, "latin1");
  head.writeUInt32LE(2, 4);
  head.writeUInt32LE(28 + text.length + bin.length, 8);
  head.writeUInt32LE(text.length, 12);
  head.write("JSON", 16, "latin1");
  const middle = Buffer.alloc(8);
  middle.writeUInt32LE(bin.length, 0);
  middle.write("BIN\0", 4, "latin1");
  return Buffer.concat([head, text, middle, bin]);
}

export async function shrink(source, name) {
  const { json, view } = readGlb(source);
  const parts = json.bufferViews.map((_, index) => view(index));
  const converted = new Set();
  const smaller = new Map(); // several images can share one picture
  for (const [index, { bufferView }] of json.images.entries()) {
    if (smaller.has(bufferView)) continue;
    const small = await sharp(parts[bufferView]).webp(settingsFor(name, json, index)).toBuffer();
    smaller.set(bufferView, small.length < parts[bufferView].length && small); // or it is already as small as it gets
  }
  for (const [index, image] of json.images.entries()) {
    const small = smaller.get(image.bufferView);
    if (!small) continue;
    parts[image.bufferView] = small;
    image.mimeType = "image/webp";
    converted.add(index);
  }
  for (const texture of json.textures) {
    if (!converted.has(texture.source)) continue;
    texture.extensions = { ...texture.extensions, [WEBP]: { source: texture.source } };
    delete texture.source;
  }
  if (converted.size) for (const list of ["extensionsUsed", "extensionsRequired"]) {
    json[list] = [...new Set([...(json[list] || []), WEBP])];
  }
  let offset = 0;
  const bin = Buffer.concat(parts.map((part, index) => {
    const block = padded(part, 0);
    Object.assign(json.bufferViews[index], { byteOffset: offset, byteLength: part.length });
    offset += block.length;
    return block;
  }));
  json.buffers = [{ byteLength: bin.length }];
  json.asset.extras = { ...json.asset.extras, snow360Source: stampOf(source) };
  return writeGlb(json, bin);
}

/** A file this tool may write over: its own work, or the untouched original. */
export const madeHere = (file, source) => file.equals(source) || !!readGlb(file).json.asset.extras?.snow360Source;

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const at = process.argv.indexOf("--out");
  const out = at > 0 ? path.resolve(process.argv[at + 1]) : MODELS;
  fs.mkdirSync(out, { recursive: true });
  const sizes = await Promise.all(sceneryFiles().map(async (name) => {
    const source = fs.readFileSync(path.join(ORIGINALS, name));
    const file = path.join(out, name);
    if (fs.existsSync(file) && !madeHere(fs.readFileSync(file), source)) {
      console.log(`${name}: skipped. ${path.relative(REPO, file)} is a new file that was not made by this tool. Copy it to art/scenery/originals first to use it.`);
      process.exitCode = 1;
      return [0, 0];
    }
    const small = await shrink(source, name);
    fs.writeFileSync(file, small);
    console.log(`${name}: ${(source.length / 1e6).toFixed(2)} -> ${(small.length / 1e6).toFixed(2)} MB`);
    return [source.length, small.length];
  }));
  const sum = (i) => (sizes.reduce((total, one) => total + one[i], 0) / 1e6).toFixed(1);
  console.log(`together: ${sum(0)} -> ${sum(1)} MB`);
}
