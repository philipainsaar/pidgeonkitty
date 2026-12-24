// Decode a (meshopt-compressed, quantized) character GLB and dump its body mesh + rig for legwear building.
// usage: node dump_body.mjs <repo> <character.glb> <out.json> <out.bin> [node name, default QuadMesh (the body)]
import fs from "fs";
import path from "path";
import { pathToFileURL } from "url";

const [repo, src, outJson, outBin, nodeName = "QuadMesh"] = process.argv.slice(2);
const { MeshoptDecoder } = await import(pathToFileURL(path.join(repo, "node_modules/meshoptimizer/meshopt_decoder.mjs")).href);
await MeshoptDecoder.ready;

const b = fs.readFileSync(src);
const jl = b.readUInt32LE(12);
const j = JSON.parse(b.subarray(20, 20 + jl).toString());
const binStart = 20 + jl + 8;
const bin = b.subarray(binStart, binStart + b.readUInt32LE(20 + jl));

// decode every bufferView once
const views = j.bufferViews.map((bv) => {
  const ext = bv.extensions?.EXT_meshopt_compression;
  if (!ext) return bin.subarray(bv.byteOffset || 0, (bv.byteOffset || 0) + bv.byteLength);
  const out = new Uint8Array(ext.count * ext.byteStride);
  const source = bin.subarray(ext.byteOffset || 0, (ext.byteOffset || 0) + ext.byteLength);
  MeshoptDecoder.decodeGltfBuffer(out, ext.count, ext.byteStride, source, ext.mode, ext.filter || "NONE");
  return Buffer.from(out.buffer);
});

const COMP = { 5120: [Int8Array, 1, 127], 5121: [Uint8Array, 1, 255], 5122: [Int16Array, 2, 32767], 5123: [Uint16Array, 2, 65535], 5125: [Uint32Array, 4, 0], 5126: [Float32Array, 4, 0] };
const NC = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
function read(i) {
  const a = j.accessors[i];
  const bv = j.bufferViews[a.bufferView];
  const [T, size, max] = COMP[a.componentType];
  const n = NC[a.type];
  const data = views[a.bufferView];
  const stride = bv.byteStride || bv.extensions?.EXT_meshopt_compression?.byteStride || size * n;
  const out = new Float64Array(a.count * n);
  const dv = new DataView(data.buffer, data.byteOffset, data.byteLength);
  for (let k = 0; k < a.count; k++) {
    for (let c = 0; c < n; c++) {
      const off = (a.byteOffset || 0) + k * stride + c * size;
      let v;
      switch (a.componentType) {
        case 5120: v = dv.getInt8(off); break;
        case 5121: v = dv.getUint8(off); break;
        case 5122: v = dv.getInt16(off, true); break;
        case 5123: v = dv.getUint16(off, true); break;
        case 5125: v = dv.getUint32(off, true); break;
        case 5126: v = dv.getFloat32(off, true); break;
      }
      if (a.normalized && max) v = Math.max(v / max, -1);
      out[k * n + c] = v;
    }
  }
  return { data: out, n, count: a.count };
}

const bodyNodeIdx = j.nodes.findIndex((n) => n.name === nodeName);
const bodyNode = j.nodes[bodyNodeIdx];
const mesh = j.meshes[bodyNode.mesh];
const skin = j.skins[bodyNode.skin];
const chunks = [];
let offset = 0;
function put(arr, type) {
  const typed = type === "f32" ? Float32Array.from(arr) : Uint32Array.from(arr);
  const buf = Buffer.from(typed.buffer);
  chunks.push(buf);
  const rec = { offset, length: typed.length, type };
  offset += buf.length;
  return rec;
}
const prims = mesh.primitives.map((p) => {
  const rec = {};
  for (const [k, v] of Object.entries(p.attributes)) {
    const r = read(v);
    rec[k] = { ...put(r.data, "f32"), n: r.n };
  }
  rec.indices = put(read(p.indices).data, "u32");
  rec.targets = (p.targets || []).map((t) => {
    const r = read(t.POSITION);
    return { ...put(r.data, "f32"), n: r.n };
  });
  rec.material = j.materials[p.material]?.name;
  return rec;
});
const ibm = read(skin.inverseBindMatrices);
const out = {
  source: path.basename(src),
  bodyNode: { name: bodyNode.name, t: bodyNode.translation, r: bodyNode.rotation, s: bodyNode.scale },
  targetNames: mesh.extras?.targetNames || [],
  prims,
  joints: skin.joints,
  ibm: put(ibm.data, "f32"),
  nodes: j.nodes.map((n) => ({ name: n.name, t: n.translation, r: n.rotation, s: n.scale, children: n.children, isMesh: n.mesh !== undefined })),
  armature: j.nodes.findIndex((n) => n.name === "SmartRigArmature"),
};
fs.writeFileSync(outJson, JSON.stringify(out));
fs.writeFileSync(outBin, Buffer.concat(chunks));
console.log(path.basename(src), "prims", prims.length, prims.map((p) => [p.material, p.POSITION.length / 3, Object.keys(p).join(","), p.targets.length]), "targets", out.targetNames, "joints", skin.joints.length);
