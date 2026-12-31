// Makes finished skirts swing: eight chains of bones around the hips, pushed out from within by knees and shoes
// (components/snow360HairSway.js, components/snow360SkirtRoom.js). The cloth, its pictures and its shape stay as they are.
//
//   node tools/wardrobe/moving_skirts.mjs [pink-midnight-skirt ...] [--out <folder>]        without names: all of SKIRTS
//
// It starts from the skirt as it was before, art/character/control_rig/originals/<name>.glb (put there on the first run: keep it).
// Afterwards: fit.mjs <names> and publish.mjs, and look at them in all moves.
// New outfits get this from the start with `swing: { skirt }`, see from_model/README.md.
import "../character/control_rig/quiet.mjs";
import fs from "node:fs";
import path from "node:path";
import { openCharacter, openGlb } from "../character/control_rig/glb.mjs";
import { skirtChains, toRestPoint } from "./outfit_kit.mjs";
import { REPO, SCALE, THREE, fromRest } from "./soft_shapes.mjs";

const SWING = { legs: 0.02, stiffness: 120, tipSoftness: 0.7, damping: 9, boost: 0.4, gravity: 3, maxAngle: 0.7, inward: 0.5, breeze: 0.4, travelDrag: 0.03 };
const CALM = { damping: 14 }; // short skirts tremble without it
/** free: where the cloth leaves the hips and begins to swing, 0 = waistband, 1 = hem. settings: what differs from SWING. */
const SKIRTS = {
  "pink-midnight-skirt": { free: 0.15, settings: CALM },
  "strawberry-frill-skirt": { free: 0.15 },
  "rose-ribbon-skirt": { free: 0.26 },
  "demonette-princess-skirt": { free: 0.15 },
  "scarlet-rose-skirt": { free: 0.15, settings: CALM },
  "golden-maiden-skirt": { free: 0.15 },
};
const SOLID = 0.2; // pieces up to this size (roses, gems, small bows; units of soft_shapes.mjs) do not bend with the cloth, they lie on it as a whole
const COUNT = 4, LAST = COUNT - 1; // four joints, the last one on the hem

/** For every point the place that decides how it hangs: its own, or the middle of the small solid piece it belongs to. */
function solidPlaces(p, index) {
  const n = p.length / 3, up = Int32Array.from({ length: n }, (_, i) => i), find = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, seen = new Map(), boxes = new Map();
  for (let i = 0; i < n; i++) { const key = [0, 1, 2].map((c) => Math.round(p[3 * i + c] * 1e4)).join(); if (seen.has(key)) up[find(i)] = find(seen.get(key)); else seen.set(key, i); }
  for (let t = 0; t < index.length; t += 3) { up[find(index[t])] = find(index[t + 1]); up[find(index[t + 1])] = find(index[t + 2]); }
  const box = (i) => { const k = find(i); return boxes.get(k) ?? boxes.set(k, new THREE.Box3()).get(k); }, v = new THREE.Vector3(), out = p.slice();
  for (let i = 0; i < n; i++) box(i).expandByPoint(v.fromArray(p, 3 * i));
  for (let i = 0; i < n; i++) { const b = box(i), size = b.getSize(v); if (Math.max(size.x, size.y, size.z) * SCALE < SOLID) b.getCenter(v).toArray(out, 3 * i); }
  return out;
}

function swing(f, { free, settings }) {
  const { g } = f, { dequant } = openCharacter("alien-cat");
  const nodes = g.nodes.filter((n) => n.mesh != null && n.skin != null), skins = [...new Set(nodes.map((n) => n.skin))];
  const D = new Map(skins.map((k) => [k, dequant(g, f.acc, g.skins[k])]));
  // The skirt at rest, in metres.
  const parts = nodes.flatMap((node) => g.meshes[node.mesh].primitives.map((q) => {
    const at = f.acc(q.attributes.POSITION), p = new Float32Array(at.length), v = new THREE.Vector3();
    for (let i = 0; i < p.length; i += 3) v.set(at[i], at[i + 1], at[i + 2]).applyMatrix4(D.get(node.skin)).toArray(p, i);
    return { q, node, p, index: f.acc(q.indices) };
  }));
  let low = 9, high = -9;
  for (const { p } of parts) for (let i = 1; i < p.length; i += 3) { low = Math.min(low, p[i]); high = Math.max(high, p[i]); }
  const top = (high + (low - high) * free) * SCALE, { chains, hold } = skirtChains(parts, { top, count: 8, settings: { ...SWING, ...settings } });

  // The bones, below the hips.
  const first = g.skins[skins[0]], hips = first.joints.find((j) => g.nodes[j].name === "Bone_001"), ibm = f.acc(first.inverseBindMatrices), at = 16 * first.joints.indexOf(hips);
  const world = D.get(skins[0]).clone().multiply(new THREE.Matrix4().fromArray(ibm, at).invert()), made = [];
  for (const { name, line, settings: own } of chains) {
    const curve = new THREE.CatmullRomCurve3(line.map(toRestPoint), false, "centripetal");
    let parent = hips, from = world;
    for (let i = 0; i < COUNT; i++) {
      const here = new THREE.Matrix4().setPosition(curve.getPointAt(i / LAST)), t = new THREE.Vector3(), r = new THREE.Quaternion(), s = new THREE.Vector3();
      from.clone().invert().multiply(here).decompose(t, r, s);
      const id = g.nodes.push({ name: `Sway_${name}_${i}`, translation: t.toArray(), rotation: r.toArray(), scale: s.toArray(), ...(i ? {} : { extras: { snow360Sway: JSON.stringify(own) } }) }) - 1;
      (g.nodes[parent].children ??= []).push(id);
      made.push({ id, here });
      parent = id;
      from = here;
    }
  }
  const start = new Map(skins.map((k) => {
    const skin = g.skins[k], n = skin.joints.length, inverse = [...f.acc(skin.inverseBindMatrices)];
    for (const { here } of made) inverse.push(...here.clone().invert().multiply(D.get(k)).toArray());
    skin.joints = [...skin.joints, ...made.map(({ id }) => id)];
    skin.inverseBindMatrices = f.add(Float32Array.from(inverse), "MAT4");
    return [k, n];
  }));

  // What hangs from them; the band keeps its own bones, and what is close below it the hips, so that no layer slides through another.
  const P = new THREE.Vector3(), smooth = (x) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };
  for (const { q, node, p, index } of parts) {
    const n = p.length / 3, J = new Uint8Array(4 * n), W = new Uint8Array(4 * n), place = solidPlaces(p, index), joints = f.acc(q.attributes.JOINTS_0), weights = f.acc(q.attributes.WEIGHTS_0), base = start.get(node.skin), hip = g.skins[node.skin].joints.indexOf(hips);
    for (let i = 0; i < n; i++) {
      const share = new Map(), put = (b, w) => w > 0 && share.set(b, (share.get(b) || 0) + w), hung = hold(fromRest(P.fromArray(place, 3 * i))), swings = hung.reduce((sum, [, w]) => sum + w, 0), rest = Math.max(0, 1 - swings), own = 1 - smooth(4 * swings);
      if (rest > 0.002) for (let c = 0; c < 4; c++) put(joints[4 * i + c], rest * own * weights[4 * i + c]);
      put(hip, rest * (1 - own));
      for (const [chain, part, along] of hung) {
        const x = along * LAST - 0.5, a = Math.floor(x), k = smooth(x - a);
        for (const [b, w] of [[a, 1 - k], [a + 1, k]]) put(b < 0 ? hip : base + chain * COUNT + Math.min(LAST - 1, b), w * part);
      }
      const list = [...share].filter(([, w]) => w > 0.002).sort((x, y) => y[1] - x[1]).slice(0, 4), sum = list.reduce((all, [, w]) => all + w, 0);
      let left = 255;
      list.forEach(([b, w], k) => { const x = Math.min(left, Math.round((255 * w) / sum)); J[4 * i + k] = b; W[4 * i + k] = x; left -= x; });
      W[4 * i] += left;
    }
    q.attributes.JOINTS_0 = f.add(J, "VEC4", { target: 34962 });
    q.attributes.WEIGHTS_0 = f.add(W, "VEC4", { target: 34962, normalized: true });
  }
  return `waist ${(high * SCALE).toFixed(2)}, swings from ${top.toFixed(2)}, hem ${chains.map(({ hem }) => hem.toFixed(2)).join(" ")}, hem ring ${chains.map(({ line }) => Math.hypot(line.at(-1).x - 0.2, line.at(-1).z).toFixed(2)).join(" ")}`;
}

const args = process.argv.slice(2), at = args.indexOf("--out"), out = at < 0 ? path.join(REPO, "public/models") : path.resolve(args.splice(at, 2)[1]);
for (const id of args.length ? args : Object.keys(SKIRTS)) {
  if (!SKIRTS[id]) throw new Error(`Not in the list SKIRTS: ${id}`);
  const before = path.join(REPO, "art/character/control_rig/originals", `${id}.glb`), game = path.join(REPO, "public/models", `${id}.glb`);
  if (!fs.existsSync(before)) fs.copyFileSync(game, before);
  const f = openGlb(before);
  if (f.g.nodes.some((n) => n.name?.startsWith("Sway_"))) throw new Error(`${before} swings already: it must be the skirt as it was before.`);
  const about = swing(f, SKIRTS[id]);
  f.pack(path.join(out, `${id}.glb`));
  console.log(`${id}: ${about}, ${(fs.statSync(path.join(out, `${id}.glb`)).size / 1e6).toFixed(2)} MB (before ${(fs.statSync(before).size / 1e6).toFixed(2)})`);
}
