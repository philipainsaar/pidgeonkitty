// Dump the shipped character + every wearable as plain arrays in rest space, with old and new weights.
// usage: node dump_rig_data.mjs <out dir> [character=alien-cat] [outfits | <spec>.json]     (read-only on public/models)
// "outfits" exports the layered sets of outfits.mjs instead of single items, each with the fit shapes the game would use.
// "<spec>.json" exports only what it lists: { only: [item ids], tries: [{ id, slot, item, label, file }], outfits: { name: { slot: item } }, clips: true|false }. fit.mjs uses this.
import fs from "node:fs"; import path from "node:path"; import * as THREE from "three";
import { reweight } from "./leg_field.mjs"; import { REPO, fromRepo, local, openCharacter, openGlb as open } from "./glb.mjs";
const [out, character = "alien-cat", mode] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true });
const spec = mode?.endsWith(".json") ? JSON.parse(fs.readFileSync(mode)) : null;
const main = openCharacter(character), { g, acc, bind, dequant, parent } = main;
const world = (i, L = j => local(g.nodes[j])) => parent[i] == null || g.nodes[i].name === "SmartRigArmature" ? (g.nodes[i].name === "SmartRigArmature" ? new THREE.Matrix4() : L(i)) : world(parent[i], L).multiply(L(i));

const bodyMesh = g.meshes[g.nodes.find(n => n.name === "QuadMesh").mesh], standing = Object.fromEntries(bodyMesh.extras.targetNames.map((n, i) => [n, bodyMesh.weights?.[i] || 0]));
function dumpMesh(G, A, node, wanted, file) {
  const morphs = { ...standing, ...wanted }, prims = [];
  const mesh = G.meshes[node.mesh], skin = G.skins[node.skin], up = {}, hang = i => { let k = i; while (k != null && !bind[G.nodes[k].name]) k = up[k]; return k == null ? "Bone_015" : G.nodes[k].name; }; G.nodes.forEach((n, i) => (n.children || []).forEach(c => up[c] = i));
  // Sway_ bones hang off a character bone and are simulated live: treat them as rigid with that bone here.
  const raw = skin.joints.map(j => G.nodes[j].name), names = skin.joints.map(j => hang(j)), real = Object.fromEntries(raw.map((r, k) => [r, names[k]])), ib = A(skin.inverseBindMatrices);
  let D = dequant(G, A, skin);
  if (!D) { const k = raw.findIndex(n => bind[n]); D = bind[raw[k]].clone().multiply(new THREE.Matrix4().fromArray(ib, k * 16)); }
  const bones = Object.keys(bind), P = [], I = [], Wo = [], Wn = [], v = new THREE.Vector3(), E = D.elements; let base = 0;
  for (const q of mesh.primitives) {
    const p = A(q.attributes.POSITION), j = A(q.attributes.JOINTS_0), w = A(q.attributes.WEIGHTS_0), idx = A(q.indices), n = p.length / 3;
    const p0 = p.slice(), v0 = new THREE.Vector3();        // weights come from the unmorphed rest shape
    (mesh.extras?.targetNames || []).forEach((name, t) => { const a = morphs[name]; if (!a || !q.targets?.[t]?.POSITION) return; const d = A(q.targets[t].POSITION); for (let i = 0; i < p.length; i++) p[i] += a * d[i]; });
    for (let i = 0; i < n; i++) { v.set(p[3 * i], p[3 * i + 1], p[3 * i + 2]).applyMatrix4(D); P.push(v.x, v.y, v.z); v0.set(p0[3 * i], p0[3 * i + 1], p0[3 * i + 2]).applyMatrix4(D);
      const old = []; for (let c = 0; c < 4; c++) if (w[4 * i + c] > 0) old.push([raw[j[4 * i + c]], w[4 * i + c]]);
      for (const [arr, list] of [[Wo, old], [Wn, reweight(v0.x, v0.y, old, v0.z)]]) for (let c = 0; c < 4; c++) { arr.push(list[c] ? bones.indexOf(real[list[c][0]] || list[c][0]) : 0, list[c]?.[1] || 0); } }
    const mt = G.materials?.[q.material] || {}; prims.push({ start: I.length, count: idx.length, first: base, verts: n, material: mt.name || "", opaque: (mt.alphaMode || "OPAQUE") === "OPAQUE", ...(mt.extras?.foil?.clear ? { clear: true } : {}), ...(mt.extras?.band ? { band: mt.extras.band } : {}), ...(mt.extras?.patch ? { flat: true } : {}), both: !!mt.doubleSided });
    for (const k of idx) I.push(k + base); base += n;
  }
  const buf = Buffer.concat([new Float32Array(P), new Float32Array(Wo), new Float32Array(Wn), new Uint32Array(I)].map(a => Buffer.from(a.buffer)));
  fs.writeFileSync(path.join(out, file + ".bin"), buf); return { file: file + ".bin", verts: P.length / 3, indices: I.length, prims };
}
const Cat = await fromRepo("components/snow360WardrobeCatalog.js");
const data = { character, bones: Object.keys(bind), bind: Object.fromEntries(Object.entries(bind).map(([k, m]) => [k, m.toArray()])), parent: {}, clips: {}, items: [] };
g.nodes.forEach((n, i) => { if (bind[n.name]) data.parent[n.name] = bind[g.nodes[parent[i]].name] ? g.nodes[parent[i]].name : null; });
data.body = dumpMesh(g, acc, g.nodes.find(n => n.name === "QuadMesh"), {}, "body");
if (bodyMesh.extras.targetNames.includes("Feet_Tuck")) data.bodyTucked = dumpMesh(g, acc, g.nodes.find(n => n.name === "QuadMesh"), { Feet_Tuck: 1 }, "body_tucked");      // the penguin's feet inside boots
// shipped clips, sampled at 24 fps as bone deltas (posed * inverse bind)
if (spec?.clips !== false) for (const a of g.animations) { const T = Math.max(...a.samplers.map(s => g.accessors[s.input].max[0])), frames = Math.round(T * 24) + 1, S = a.samplers.map(s => [acc(s.input), acc(s.output)]), rows = [];
  for (let f = 0; f < frames; f++) { const t = Math.min(T, f / 24), pose = {};
    for (const c of a.channels) { const p = c.target.path; if (p === "weights") continue; const [ti, vo] = S[c.sampler], n = p === "rotation" ? 4 : 3; let k = 0; while (k < ti.length - 2 && ti[k + 1] <= t) k++;
      const u = ti.length < 2 ? 0 : Math.min(1, Math.max(0, (t - ti[k]) / (ti[k + 1] - ti[k]))), A0 = vo.slice(k * n, k * n + n), B0 = ti.length < 2 ? A0 : vo.slice((k + 1) * n, (k + 1) * n + n);
      (pose[c.target.node] ??= {})[p] = n === 4 ? new THREE.Quaternion(...A0).slerp(new THREE.Quaternion(...B0), u).toArray() : [...A0].map((x, i) => x + (B0[i] - x) * u); }
    const L = i => local({ ...g.nodes[i], ...pose[i] }), row = {};
    g.nodes.forEach((n, i) => { if (bind[n.name]) row[n.name] = world(i, L).multiply(bind[n.name].clone().invert()).toArray().map(x => +x.toFixed(6)); });
    rows.push(data.bones.map(b => row[b])); }
  data.clips[a.name] = { duration: T, frames: rows }; }
const files = {}; const glb = u => files[u] ??= open(path.join(REPO, "public", u));
const skinned = (f, morphs, name) => f.g.nodes.flatMap((n, i) => n.mesh != null && n.skin != null ? [dumpMesh(f.g, f.acc, n, morphs, `${name}_${i}`)] : []), tries = new Map((spec?.tries || []).map(t => [`${t.slot}|${t.item}`, t]));
if (mode === "outfits" || spec?.outfits) { const OUTFITS = spec?.outfits || (await import("./outfits.mjs")).OUTFITS; data.outfits = [];
  for (const [k, [name, wear]] of Object.entries(OUTFITS).entries()) { const res = Cat.resolveWardrobe(wear, character), items = [], hidden = new Set(Object.entries(wear).flatMap(([s, i]) => Cat.findWardrobeItem(s, i)?.hides || []));
    for (const [slot, id] of Object.entries(wear)) { const mine = tries.get(`${slot}|${id}`); if (mine) { items.push({ id: mine.id, slot, item: id, meshes: skinned(files[mine.file] ??= open(mine.file), res.morphs, `o${k}__${slot}__new`) }); continue; } const item = Cat.findWardrobeItem(slot, id), w = item && !hidden.has(slot) && Cat.wardrobeWearFor(item, character), meshes = []; if (!w) { console.log("not worn:", name, slot, id); continue; }
      for (const n of g.nodes) if (n.mesh != null && w.nodes?.includes(n.name)) meshes.push(dumpMesh(g, acc, n, res.morphs, `o${k}__${slot}__${n.name}`));
      if (w.url) { const f = glb(w.url); f.g.nodes.forEach((n, i) => { if (n.mesh != null && n.skin != null) meshes.push(dumpMesh(f.g, f.acc, n, res.garmentMorphs[w.url] || res.morphs, `o${k}__${slot}__${i}`)); }); }
      if (meshes.length) items.push({ id: `${slot}__${id}`, slot, item: id, meshes }); }
    data.outfits.push({ name, items, tuck: res.morphs.Feet_Tuck === 1 }); } }
for (const t of spec?.tries || []) data.items.push({ id: t.id, slot: t.slot, item: t.item, label: t.label, tuck: t.slot === "shoes", meshes: skinned(open(t.file), {}, `try__${t.slot}__${t.item}`) });
if (mode !== "outfits") for (const cat of Cat.WARDROBE_CATEGORIES) for (const item of cat.items) {
  const slot = Cat.wardrobeItemSlot(cat, item); if (spec && !spec.only?.includes(`${slot}__${item.id}`)) continue; const wear = Cat.wardrobeWearFor(item, character); if (!wear || wear.held) continue;
  const res = Cat.resolveWardrobe({ [slot]: item.id }, character), meshes = []; const id = `${slot}__${item.id}`;
  for (const n of g.nodes) if (n.mesh != null && res.nodes.has(n.name)) meshes.push(dumpMesh(g, acc, n, res.morphs, `${id}__${n.name}`));
  for (const u of res.urls) { const f = glb(u); f.g.nodes.forEach((n, i) => { if (n.mesh != null && n.skin != null) meshes.push(dumpMesh(f.g, f.acc, n, res.garmentMorphs[u] || res.morphs, `${id}__${path.basename(u, ".glb")}_${i}`)); }); }
  if (meshes.length) data.items.push({ id, slot, item: item.id, label: item.label, tuck: res.morphs.Feet_Tuck === 1, meshes });
}
fs.writeFileSync(path.join(out, "rig.json"), JSON.stringify(data));
console.log("items", data.items.length, "body", data.body.verts, "clips", Object.keys(data.clips).length);
