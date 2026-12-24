// Replace the image used by one texture inside a GLB (single BIN chunk), shifting later bufferViews.
import fs from "fs";
const [inFile, texIndex, imgFile, outFile] = process.argv.slice(2);
const b = fs.readFileSync(inFile);
const jsonLen = b.readUInt32LE(12);
const j = JSON.parse(b.slice(20, 20 + jsonLen).toString());
const binHeader = 20 + jsonLen;
const binLen = b.readUInt32LE(binHeader);
const bin = b.slice(binHeader + 8, binHeader + 8 + binLen);
const tex = j.textures[+texIndex];
const imgIndex = tex.extensions?.EXT_texture_webp?.source ?? tex.source;
const users = j.textures.filter(t => (t.extensions?.EXT_texture_webp?.source ?? t.source) === imgIndex).length;
const img = j.images[imgIndex];
const bvIndex = img.bufferView, bv = j.bufferViews[bvIndex];
if (j.bufferViews.filter(v => v === bv).length !== 1) throw new Error("shared view");
if ((bv.buffer ?? 0) !== 0) throw new Error("not in buffer 0");
const data = fs.readFileSync(imgFile);
const start = bv.byteOffset || 0, oldEnd = start + bv.byteLength;
const padded = Math.ceil(data.length / 4) * 4;
const oldPadded = Math.ceil(bv.byteLength / 4) * 4;
const delta = padded - oldPadded;
const newBin = Buffer.concat([bin.slice(0, start), data, Buffer.alloc(padded - data.length), bin.slice(start + oldPadded)]);
for (const v of j.bufferViews) {
  if (v === bv) continue;
  if ((v.buffer ?? 0) === 0 && (v.byteOffset || 0) >= oldEnd) v.byteOffset = (v.byteOffset || 0) + delta;
  const m = v.extensions?.EXT_meshopt_compression;
  if (m && (m.buffer ?? 0) === 0 && (m.byteOffset || 0) >= oldEnd) m.byteOffset = (m.byteOffset || 0) + delta;
}
bv.byteLength = data.length;
j.buffers[0].byteLength = newBin.length;
let json = Buffer.from(JSON.stringify(j));
json = Buffer.concat([json, Buffer.alloc((4 - json.length % 4) % 4, 0x20)]);
const header = Buffer.alloc(12); header.write("glTF", 0); header.writeUInt32LE(2, 4);
header.writeUInt32LE(12 + 8 + json.length + 8 + newBin.length, 8);
const jh = Buffer.alloc(8); jh.writeUInt32LE(json.length, 0); jh.write("JSON", 4);
const bh = Buffer.alloc(8); bh.writeUInt32LE(newBin.length, 0); bh.write("BIN\0", 4);
fs.writeFileSync(outFile, Buffer.concat([header, jh, json, bh, newBin]));
console.log(`image ${imgIndex} (${img.name}) used by ${users} texture(s): ${bv.byteLength} bytes, delta ${delta}`);
