// Puts the moves and the clothes fit into the game: node tools/character/control_rig/publish.mjs
//   aliens_motion.json -> public/models/snow360-moves.glb       (one file for all seven aliens)
//   clothes_fit.json   -> public/models/snow360-clothes-fit.json
// Used by every rider with `wardrobe` in components/snow360RiderConfig.js. Run it again after fit.mjs or after changing a move.
import fs from "node:fs"; import path from "node:path"; import { REPO } from "./glb.mjs";
const art = path.join(REPO, "art/character/control_rig"), out = path.join(REPO, "public/models"), motion = JSON.parse(fs.readFileSync(path.join(art, "aliens_motion.json")));

const parts = [], views = [], accessors = []; let length = 0;
const add = (array, type, componentType, normalized) => { const n = { SCALAR: 1, VEC3: 3, VEC4: 4 }[type], b = Buffer.from(array.buffer, array.byteOffset, array.byteLength), a = { bufferView: views.length, componentType, count: array.length / n, type, ...(normalized && { normalized }) };
  if (type === "SCALAR") { a.min = [Math.min(...array)]; a.max = [Math.max(...array)]; } views.push({ buffer: 0, byteOffset: length, byteLength: b.length }); parts.push(b); length += b.length; if (length % 4) { parts.push(Buffer.alloc(4 - length % 4)); length += 4 - length % 4; } accessors.push(a); return accessors.length - 1; };
const steady = v => v.every(x => x.every((y, i) => Math.abs(y - v[0][i]) < 1e-6)), node = new Map(motion.bones.map((b, i) => [b, i + 1])), eyes = {};
const animations = motion.clips.map(c => { const times = new Map(), samplers = [], channels = []; if (c.eyes) eyes[c.name] = c.eyes.map(v => +v.toFixed(4));
  for (const k of c.channels) { let t = k.times, v = k.values; if (steady(v)) { t = [0]; v = [v[0]]; } const key = t.join(); if (!times.has(key)) times.set(key, add(Float32Array.from(t), "SCALAR", 5126));
    const turn = k.path === "rotation", output = turn ? add(Int16Array.from(v.flat(), x => Math.round(Math.max(-1, Math.min(1, x)) * 32767)), "VEC4", 5122, true) : add(Float32Array.from(v.flat()), "VEC3", 5126);
    channels.push({ sampler: samplers.length, target: { node: node.get(k.node), path: k.path } }); samplers.push({ input: times.get(key), output, interpolation: "LINEAR" }); }
  return { name: c.name, samplers, channels }; });
const nodes = [{ name: "Snow360Moves", children: motion.bones.map(b => node.get(b)), extras: { snow360Moves: { fps: motion.fps, bones: motion.bones, bind: motion.bind, eyes } } }, ...motion.bones.map(name => ({ name }))];
const json = Buffer.from(JSON.stringify({ asset: { version: "2.0", generator: "snow360 control rig" }, scene: 0, scenes: [{ nodes: [0] }], nodes, animations, accessors, bufferViews: views, buffers: [{ byteLength: length }] })), J = Buffer.concat([json, Buffer.alloc((4 - json.length % 4) % 4, 32)]), head = Buffer.alloc(20), mid = Buffer.alloc(8);
head.write("glTF", 0, "latin1"); head.writeUInt32LE(2, 4); head.writeUInt32LE(28 + J.length + length, 8); head.writeUInt32LE(J.length, 12); head.writeUInt32LE(0x4E4F534A, 16); mid.writeUInt32LE(length, 0); mid.writeUInt32LE(0x004E4942, 4);
const glb = Buffer.concat([head, J, mid, ...parts]); fs.writeFileSync(path.join(out, "snow360-moves.glb"), glb);
const fit = Buffer.from(JSON.stringify(JSON.parse(fs.readFileSync(path.join(art, "clothes_fit.json"))).items)); fs.writeFileSync(path.join(out, "snow360-clothes-fit.json"), fit);
console.log(`${motion.clips.length} moves, ${Math.round(glb.length / 1024)} KB; clothes fit, ${Math.round(fit.length / 1024)} KB`);
