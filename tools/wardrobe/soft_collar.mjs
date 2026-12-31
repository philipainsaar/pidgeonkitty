/**
 * Gives the Rainbow jacket a soft, padded edge round the neck in place of its thin, jagged one.
 *
 *   node tools/wardrobe/soft_collar.mjs --out <folder>        writes the six alien-<friend>-wardrobe.glb there, to look at first
 *   --from <folder>     where the friends' files are (public/models)
 *   --puff 0.013        how high the padding rises, in metres
 *   --only cat,bear     some friends only
 *
 *   node tools/wardrobe/soft_collar.mjs --finish          after every fit.mjs of this jacket: notes in clothes_fit.json that the skin of the
 *                                                         neck is always drawn (in the narrow fold between cheek and collar it would be
 *                                                         left out), and that the arms stay a little calmer in the clap.
 *
 * The old edge ended inside the neck in front and at the sides, so fur came through it, and far away from the neck behind.
 * The cloth inside the neckline is cut finer and laid in a round roll from the shoulder to the neck; it ends just under the fur.
 * Everything further out, the colours, the zip and the sleeves stay as they are. A jacket that has its roll already is refused.
 * Afterwards: split_friends.mjs, measure_room.mjs, fit.mjs rainbow-jacket, soft_collar.mjs --finish, publish.mjs (art/character/control_rig/README.md).
 */
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp"; // comes with Next.js
import * as THREE from "three";
import { MeshBVH } from "three-mesh-bvh";
import { CHARACTERS, REPO, openCharacter } from "../character/control_rig/glb.mjs";
import { packSpots, unpackSpots } from "../character/control_rig/wear.mjs";

const args = process.argv.slice(2);
const option = (name, other) => { const at = args.indexOf(`--${name}`); return at < 0 ? other : args[at + 1]; };
const FROM = path.resolve(option("from", path.join(REPO, "public/models")));
const OUT = option("out");
const PUFF = Number(option("puff", 0.013));
const ONLY = option("only", CHARACTERS.join()).split(",");
const JACKET = option("jacket", "Rainbow_Jacket");
const FINISH = args.includes("--finish");
if (!OUT && !FINISH) throw new Error("Say where to write with --out <folder>.");

const ints = (text) => { const b = Buffer.from(text, "base64"); return new Int16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
const DEG = Math.PI / 180, MIDDLE = 0.02; // the neck stands at x 0, z 0.02; angles run from the middle of the front (0) to the back (180)
/** Where the roll starts on the old cloth: how far from the middle of the neck, by angle. */
const START = [[0, 0.326], [8, 0.324], [20, 0.316], [35, 0.319], [50, 0.324], [65, 0.346], [80, 0.353], [95, 0.341], [110, 0.319], [130, 0.284], [155, 0.26], [180, 0.252]];
const ZIP = [4, 13]; // beside the zip the roll fades out, in degrees
const FINE = 0.02; // the longest side of a triangle in the roll, in metres
const TAIL = 0.014; // how far the cloth goes on under the fur
const BEHIND = Number(option("behind", 0.028)); // how much lower the roll lies behind: there the head comes down when a friend looks up
const LIGHT = 205; // how bright the stored shadow becomes in the roll (0 to 255; the old one was nearly black there)
const ROWS = 7; // new rows of cloth past the old edge

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const table = (list, x) => { let k = 1; while (k < list.length - 1 && list[k][0] < x) k++; const [[a, u], [b, v]] = [list[k - 1], list[k]]; return u + (v - u) * smooth(a, b, x); };
const angle = (p) => Math.atan2(p.x, p.z - MIDDLE) / DEG;
const radius = (p) => Math.hypot(p.x, p.z - MIDDLE);
const start = (deg) => table(START, Math.abs(deg));

/** The skin of a friend at rest, in metres. */
function skinOf({ g, acc, dequant, bodyNode }) {
  const at = dequant(g, acc, g.skins[bodyNode.skin]), p = [], index = [], v = new THREE.Vector3();
  for (const q of g.meshes[bodyNode.mesh].primitives) {
    const raw = acc(q.attributes.POSITION), first = p.length / 3;
    for (let i = 0; i < raw.length; i += 3) p.push(...v.fromArray(raw, i).applyMatrix4(at));
    for (const i of acc(q.indices)) index.push(i + first);
  }
  return { p, index };
}

/** The narrowest place of the neck at every angle: how wide and how high, the widest of all friends. */
function neckOf(friends) {
  const ray = new THREE.Ray(), wide = [];
  const bodies = friends.map(skinOf).map(({ p, index }) => new MeshBVH(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(Float32Array.from(p), 3)).setIndex(index)));
  const at = (deg, y) => Math.max(...bodies.map((bvh) => {
    ray.origin.set(0, y, MIDDLE); ray.direction.set(Math.sin(deg * DEG), 0, Math.cos(deg * DEG));
    return bvh.raycastFirst(ray, THREE.DoubleSide, 0.05)?.distance ?? 0;
  }));
  for (let deg = 0; deg <= 180; deg += 5) {
    let best = [9, 0];
    for (let y = 0.66; y <= 0.78; y += 0.0025) { const r = at(deg, y); if (r < best[0]) best = [r, y]; }
    wide.push(best);
  }
  for (let round = 0; round < 3; round++) wide.splice(0, wide.length, ...wide.map((w, i) => w.map((x, c) => (wide[Math.max(0, i - 1)][c] + 2 * x + wide[Math.min(wide.length - 1, i + 1)][c]) / 4)));
  return (deg) => { const x = Math.abs(deg) / 5, i = Math.min(wide.length - 2, Math.floor(x)), t = x - i; return wide[i].map((v, c) => v + (wide[i + 1][c] - v) * t); };
}

/** The points of a mesh with everything they carry; points at one place share a number in `of`. */
function open(friend, primitive, at) {
  const { g, acc } = friend, count = g.accessors[primitive.attributes.POSITION].count, v = new THREE.Vector3();
  const lists = Object.fromEntries(Object.entries(primitive.attributes).map(([name, i]) => [name, acc(i)]));
  const targets = (primitive.targets || []).map((t) => Object.fromEntries(Object.entries(t).map(([name, i]) => [name, acc(i)])));
  const row = (list, i) => Array.from(list.subarray(i * list.length / count, (i + 1) * list.length / count));
  const points = Array.from({ length: count }, (_, i) => ({
    p: v.fromArray(lists.POSITION, 3 * i).applyMatrix4(at).clone(), n: row(lists.NORMAL, i), uv: row(lists.TEXCOORD_0, i),
    bones: row(lists.JOINTS_0, i).map((b, k) => [b, lists.WEIGHTS_0[4 * i + k]]).filter(([, w]) => w > 0),
    morphs: targets.map((t) => Object.fromEntries(Object.entries(t).map(([name, l]) => [name, row(l, i)]))), old: i,
  }));
  return { points, index: Array.from(acc(primitive.indices)) };
}
const mix = (a, b, t) => {
  const bones = new Map();
  for (const [q, s] of [[a, 1 - t], [b, t]]) for (const [bone, w] of q.bones) bones.set(bone, (bones.get(bone) || 0) + s * w);
  const best = [...bones].sort((x, y) => y[1] - x[1]).slice(0, 4), sum = best.reduce((s, [, w]) => s + w, 0);
  const blend = (x, y) => x.map((v, i) => v + (y[i] - v) * t);
  return { p: a.p.clone().lerp(b.p, t), n: blend(a.n, b.n), uv: blend(a.uv, b.uv), bones: best.map(([bone, w]) => [bone, w / sum]), morphs: a.morphs.map((m, k) => Object.fromEntries(Object.keys(m).map((name) => [name, blend(m[name], b.morphs[k][name])]))) };
};
const weld = (points) => { const ids = new Map(); return points.map(({ p }) => { const key = p.toArray().map((x) => Math.round(x * 20000)).join(); if (!ids.has(key)) ids.set(key, ids.size); return ids.get(key); }); };
const pair = (a, b) => (a < b ? `${a}_${b}` : `${b}_${a}`);

/** Cuts every side that is too long and lies in the neckline in half, on both sides of it, until all are short. */
function finer(mesh, inside) {
  for (let round = 0; round < 6; round++) {
    const { points, index } = mesh, of = weld(points), cut = new Map(), next = [];
    let cuts = 0;
    const middle = (a, b) => {
      const key = pair(of[a], of[b]);
      if (!cut.has(key)) { const half = points[a].p.clone().add(points[b].p).multiplyScalar(0.5); cut.set(key, points[a].p.distanceTo(points[b].p) > FINE && inside(half) ? new Map() : null); }
      const made = cut.get(key);
      if (!made) return -1;
      const own = pair(a, b);
      if (!made.has(own)) { made.set(own, points.length); points.push(mix(points[a], points[b], 0.5)); cuts++; }
      return made.get(own);
    };
    for (let t = 0; t < index.length; t += 3) {
      const c = index.slice(t, t + 3), m = [middle(c[0], c[1]), middle(c[1], c[2]), middle(c[2], c[0])], n = m.filter((x) => x >= 0).length;
      if (!n) next.push(...c);
      else if (n === 3) next.push(c[0], m[0], m[2], m[0], c[1], m[1], m[2], m[1], c[2], m[0], m[1], m[2]);
      else if (n === 1) { const k = m.findIndex((x) => x >= 0), [a, b, d] = [c[k], c[(k + 1) % 3], c[(k + 2) % 3]]; next.push(a, m[k], d, m[k], b, d); }
      else { const k = m.findIndex((x) => x < 0), [a, b, d] = [c[k], c[(k + 1) % 3], c[(k + 2) % 3]], [x, y] = [m[(k + 1) % 3], m[(k + 2) % 3]]; next.push(a, b, y, b, x, y, x, d, y); } // a-b stays whole
    }
    mesh.index = next;
    if (!cuts) break;
  }
}

const pictures = new Map(); // the picture before -> the lighter one, so that all friends go on sharing it
/**
 * The picture with the stored shadows was made while the edge lay inside the neck, so it is nearly black there.
 * `much(i)`: how much of it goes at a point; `along(i)`: how far over the roll, for a soft fold line at its start.
 */
async function lighter(file, primitive, points, index, much, along) {
  const { g, bin, swapPicture } = file, texture = g.textures[g.materials[primitive.material].occlusionTexture.index], image = texture.extensions?.EXT_texture_webp?.source ?? texture.source;
  const view = g.bufferViews[g.images[image].bufferView], data = Buffer.from(bin.subarray(view.byteOffset || 0, (view.byteOffset || 0) + view.byteLength)), key = data.toString("base64");
  if (!pictures.has(key)) {
    const { data: raw, info } = await sharp(data).removeAlpha().raw().toBuffer({ resolveWithObject: true }), { width: w, height: h, channels } = info;
    const goal = new Float32Array(w * h), part = new Float32Array(w * h).fill(-1);
    for (let t = 0; t < index.length; t += 3) {
      const c = [0, 1, 2].map((k) => index[t + k]), m = c.map(much), a = c.map(along), [A, B, C] = c.map((i) => [points[i].uv[0] * w, points[i].uv[1] * h]);
      const area = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]);
      if (Math.abs(area) < 1e-9) continue;
      const [x0, x1] = [Math.min(A[0], B[0], C[0]) - 1.5, Math.max(A[0], B[0], C[0]) + 1.5], [y0, y1] = [Math.min(A[1], B[1], C[1]) - 1.5, Math.max(A[1], B[1], C[1]) + 1.5];
      for (let y = Math.max(0, Math.ceil(y0)); y <= Math.min(h - 1, y1); y++) for (let x = Math.max(0, Math.ceil(x0)); x <= Math.min(w - 1, x1); x++) {
        const u = ((x - A[0]) * (C[1] - A[1]) - (y - A[1]) * (C[0] - A[0])) / area, v = ((B[0] - A[0]) * (y - A[1]) - (B[1] - A[1]) * (x - A[0])) / area, s = 1 - u - v;
        const side = Math.max(Math.hypot(B[0] - A[0], B[1] - A[1]), Math.hypot(C[0] - A[0], C[1] - A[1]), Math.hypot(C[0] - B[0], C[1] - B[1])), slack = 1.5 * side / Math.abs(area);
        if (Math.min(u, v, s) < -Math.min(slack, 0.6)) continue;
        const [p, q, r] = [s, u, v].map((k) => clamp(k)), sum = p + q + r, share = (p * m[0] + q * m[1] + r * m[2]) / sum, on = (p * a[0] + q * a[1] + r * a[2]) / sum, i = y * w + x;
        if (share <= part[i]) continue;
        part[i] = share; goal[i] = LIGHT * (1 - 0.35 * Math.exp(-((on / 0.09) ** 2)));
      }
    }
    for (let i = 0; i < part.length; i++) if (part[i] > 0) { const old = raw[channels * i]; raw[channels * i] = Math.round(old + part[i] * Math.max(0, goal[i] - old)); }
    pictures.set(key, await sharp(raw, { raw: { width: w, height: h, channels } }).webp({ quality: 88, smartSubsample: true, effort: 6 }).toBuffer());
  }
  swapPicture(image, pictures.get(key));
}

const friends = CHARACTERS.map((friend) => openCharacter(`alien-${friend}`, FROM)), neck = neckOf(friends);

if (FINISH) {
  const file = path.join(REPO, "art/character/control_rig/clothes_fit.json"), fit = JSON.parse(fs.readFileSync(file)), id = "top__rainbow-jacket", CELL = 0.012;
  const cell = (p) => p.map((x) => Math.round(x / CELL)).join();
  for (const key of Object.keys(fit.items).filter((k) => k === id || k.endsWith(`/${id}`))) {
    const friend = /alien-(\w+)\//.exec(key)?.[1] ?? "cat", { p } = skinOf(friends[CHARACTERS.indexOf(friend)]), old = unpackSpots(ints(fit.items[key].o || "")), spots = new Map();
    for (let i = 0; i < old.length; i += 3) { const at = Array.from(old.subarray(i, i + 3)); spots.set(cell(at), at); }
    const before = spots.size;
    for (let i = 0; i < p.length; i += 3) {
      const at = p.slice(i, i + 3), v = new THREE.Vector3(...at), [r, y] = neck(angle(v));
      if (at[1] > y - 0.012 && at[1] < y + 0.035 && radius(v) < r + 0.05 && !spots.has(cell(at))) spots.set(cell(at), at);
    }
    fit.items[key].o = Buffer.from(packSpots([...spots.values()].flat()).buffer).toString("base64");
    fit.items[key].m = { ...fit.items[key].m, Clap_Hands: Math.max(0.3, fit.items[key].m?.Clap_Hands || 0) };
    console.log(key, `${before} places where the skin is always drawn, now ${spots.size}`);
  }
  fs.writeFileSync(`${file}.tmp`, JSON.stringify(fit));
  fs.renameSync(`${file}.tmp`, file);
  process.exit(0);
}

fs.mkdirSync(OUT, { recursive: true });
for (const friend of ONLY) {
  const file = friends[CHARACTERS.indexOf(friend)], { g, add } = file;
  const node = g.nodes.find((n) => n.name === JACKET), skin = g.skins[node.skin], at = file.dequant(g, file.acc, skin), back = at.clone().invert();
  const turn = new THREE.Matrix3().getNormalMatrix(at), turnBack = turn.clone().invert();
  if (g.meshes[node.mesh].primitives.length !== 1) throw new Error("This jacket is made of several parts.");
  const [primitive] = g.meshes[node.mesh].primitives, mesh = open(file, primitive, at), was = mesh.points.length;
  const inside = (p, more = 0) => { const deg = angle(p); return p.y > 0.66 && Math.abs(deg) > ZIP[0] && radius(p) < start(deg) + more; };
  finer(mesh, (p) => inside(p, 0.012));

  // The old edge, as a chain of sides that belong to one triangle only.
  let of = weld(mesh.points);
  const sides = new Map();
  for (let t = 0; t < mesh.index.length; t += 3) for (let k = 0; k < 3; k++) { const [a, b, c] = [0, 1, 2].map((j) => mesh.index[t + ((k + j) % 3)]), key = pair(of[a], of[b]); sides.set(key, sides.has(key) ? null : [a, b, c]); }
  const edge = [...sides.values()].filter((s) => s && inside(mesh.points[s[0]].p) && inside(mesh.points[s[1]].p));
  if (edge.length < 60) throw new Error("The thin edge of the neck was not found. Has this jacket its roll already?");

  // More cloth past the edge, as much as the way over the roll needs. Its picture runs back over the cloth it hangs on.
  const { points, index } = mesh, rows = new Map(), slope = new Map();
  for (const [a, b, c] of edge) { // how the picture changes per metre away from the edge
    const [A, B, C] = [a, b, c].map((i) => points[i]), line = B.p.clone().sub(A.p), t = C.p.clone().sub(A.p).dot(line) / line.lengthSq(), far = C.p.distanceTo(A.p.clone().addScaledVector(line, t));
    const s = [0, 1].map((k) => (C.uv[k] - A.uv[k] - t * (B.uv[k] - A.uv[k])) / far);
    for (const i of [a, b]) (slope.get(i) || slope.set(i, []).get(i)).push(s);
  }
  const more = (deg) => 0.008 + 0.047 * smooth(100, 135, Math.abs(deg));
  const rowsOf = (i) => {
    if (rows.has(i)) return rows.get(i);
    const base = points[i], list = slope.get(i), s = [0, 1].map((k) => list.reduce((sum, x) => sum + x[k], 0) / list.length), long = more(angle(base.p)), made = [i];
    for (let k = 1; k <= ROWS; k++) {
      const e = long * k / ROWS, wave = 0.016 - Math.abs((e % 0.032) - 0.016);
      made.push(points.length);
      points.push({ ...mix(base, base, 0), past: e, from: i, uv: base.uv.map((x, c) => x + s[c] * wave) });
    }
    rows.set(i, made);
    return made;
  };
  for (const [a, b] of edge) { const [x, y] = [rowsOf(a), rowsOf(b)]; for (let k = 0; k < ROWS; k++) index.push(y[k], x[k], x[k + 1], y[k], x[k + 1], y[k + 1]); }

  // Every point of the neckline gets its place on the way from the start (0) to the end under the fur (1).
  of = weld(points.map((q) => ({ p: q.past ? q.p.clone().add(new THREE.Vector3(0, 10 * q.past, 0)) : q.p })));
  const size = Math.max(...of) + 1, one = new Array(size), near = Array.from({ length: size }, () => new Map());
  points.forEach((q, i) => { one[of[i]] ??= q; });
  const length = (a, b) => (one[a].past || one[b].past ? Math.hypot((one[a].past || 0) - (one[b].past || 0), one[a].p.distanceTo(one[b].p)) : one[a].p.distanceTo(one[b].p));
  for (let t = 0; t < index.length; t += 3) for (let k = 0; k < 3; k++) { const [a, b] = [of[index[t + k]], of[index[t + ((k + 1) % 3)]]]; if (a !== b) { const w = 1 / Math.max(5e-4, length(a, b)); near[a].set(b, w); near[b].set(a, w); } }
  const ends = new Set([...rows.values()].map((r) => of[r[ROWS]])), roll = new Set(), todo = [...ends];
  while (todo.length) { const i = todo.pop(); if (roll.has(i) || !(one[i].past || inside(one[i].p))) continue; roll.add(i); todo.push(...near[i].keys()); }
  const share = new Float64Array(size), free = [...roll].filter((i) => !ends.has(i)), beside = (i) => !roll.has(i) && Math.abs(angle(one[i].p)) <= ZIP[0] + 0.5;
  for (const i of ends) share[i] = 1;
  for (const i of free) share[i] = 0.5;
  for (let round = 0; round < 6000; round++) {
    let change = 0;
    for (const i of free) { let [sum, all] = [0, 0]; for (const [j, w] of near[i]) if (!beside(j)) { sum += w * share[j]; all += w; } const d = sum / all - share[i]; share[i] += 1.7 * d; change = Math.max(change, Math.abs(d)); }
    if (change < 1e-7) break;
  }

  // Where the roll starts: the height of the old cloth there, on a soft line.
  const heights = [];
  for (let deg = -180; deg <= 180; deg += 4) {
    let [sum, all] = [0, 0];
    for (const [i, q] of one.entries()) { if (q.past || q.p.y < 0.65 || q.p.y > 0.79 || roll.has(i)) continue; let d = Math.abs(angle(q.p) - deg); d = Math.min(d, 360 - d); const r = radius(q.p) - start(angle(q.p)); if (d > 12 || Math.abs(r) > 0.012) continue; const w = Math.exp(-((d / 5) ** 2) - (r / 0.004) ** 2); sum += w * q.p.y; all += w; }
    heights.push(all > 1e-6 ? sum / all : null);
  }
  heights.forEach((h, i) => { if (h === null) { const [a, b] = [heights.slice(0, i).findLast((x) => x), heights.slice(i + 1).find((x) => x)]; heights[i] = ((a ?? b) + (b ?? a)) / 2; } });
  for (let round = 0; round < 2; round++) heights.splice(0, heights.length, ...heights.map((h, i) => (heights[Math.max(0, i - 1)] + 2 * h + heights[Math.min(heights.length - 1, i + 1)]) / 4));
  const heightAt = (deg) => { const x = (deg + 180) / 4, i = Math.min(heights.length - 2, Math.floor(x)); return heights[i] + (heights[i + 1] - heights[i]) * (x - i); };

  /** The way over the roll at one angle, in even steps: first up and over, then in under the fur. */
  const ways = new Map(), wayAt = (deg) => {
    const key = Math.round(deg * 4) / 4;
    if (ways.has(key)) return ways.get(key);
    const [r, y] = neck(key), from = new THREE.Vector2(start(key), heightAt(key)), behind = smooth(105, 150, Math.abs(key)), to = new THREE.Vector2(r + 0.002, y - 0.01 - BEHIND * behind);
    const chord = to.clone().sub(from), wide = chord.length(), up = new THREE.Vector2(chord.y, -chord.x).multiplyScalar(1 / wide), high = Math.min(PUFF * (1 - 0.6 * behind), 0.34 * wide), line = [];
    if (up.y < 0) up.negate();
    for (let k = 0; k <= 60; k++) { const t = k / 60; line.push(from.clone().addScaledVector(chord, t).addScaledVector(up, high * Math.sin(Math.PI * t) ** 0.75)); }
    for (let k = 1; k <= 10; k++) line.push(to.clone().add(new THREE.Vector2(-0.75, -0.66).multiplyScalar(TAIL * k / 10)));
    const far = [0]; for (let k = 1; k < line.length; k++) far.push(far[k - 1] + line[k].distanceTo(line[k - 1]));
    const way = (s) => { const d = s * far.at(-1); let k = 1; while (k < far.length - 1 && far[k] < d) k++; return line[k - 1].clone().lerp(line[k], (d - far[k - 1]) / (far[k] - far[k - 1])); };
    ways.set(key, way);
    return way;
  };
  const places = one.map((q) => q.p.clone());
  for (const i of roll) {
    const deg = angle(one[i].p), full = smooth(ZIP[0], ZIP[1], Math.abs(deg)), [r, y] = wayAt(deg)(share[i]).toArray(), goal = new THREE.Vector3(r * Math.sin(deg * DEG), y, MIDDLE + r * Math.cos(deg * DEG));
    // Close to the start the old cloth leads over into the roll.
    places[i].lerp(goal, full * smooth(0, 0.12, share[i]));
    if (one[i].past) places[i].y -= (1 - full) * one[i].past;
  }

  const facing = (list) => { const sums = list.map(() => new THREE.Vector3()); for (let t = 0; t < index.length; t += 3) { const [a, b, c] = [0, 1, 2].map((k) => of[index[t + k]]), n = list[b].clone().sub(list[a]).cross(list[c].clone().sub(list[a])); for (const i of [a, b, c]) sums[i].add(n); } return sums.map((n) => n.normalize()); };
  const after = facing(places), touched = new Set([...roll].flatMap((i) => [i, ...near[i].keys()]));

  // Back into the file, in the way it keeps its numbers.
  const count = points.length, position = new Int16Array(4 * count), normal = new Int8Array(4 * count), uv = new Uint16Array(2 * count), bones = new Uint8Array(4 * count), weights = new Uint8Array(4 * count), v = new THREE.Vector3();
  const kinds = Object.fromEntries(Object.entries(primitive.attributes).map(([name, i]) => [name, g.accessors[i].componentType]));
  if (kinds.POSITION !== 5122 || kinds.NORMAL !== 5120 || kinds.TEXCOORD_0 !== 5123 || kinds.JOINTS_0 !== 5121 || kinds.WEIGHTS_0 !== 5121) throw new Error("This file keeps its points in another way.");
  const raw = file.acc(primitive.attributes.POSITION), low = [9e9, 9e9, 9e9], high = low.map((x) => -x);
  points.forEach((q, i) => {
    const k = of[i];
    if (q.old !== undefined && !roll.has(k)) v.fromArray(raw, 3 * q.old); else v.copy(places[k]).applyMatrix4(back);
    v.toArray().forEach((x, c) => { if (Math.abs(x) > 1) throw new Error("The collar lies outside the box of this file."); const whole = Math.round(x * 32767); position[4 * i + c] = whole; low[c] = Math.min(low[c], whole); high[c] = Math.max(high[c], whole); });
    v.fromArray(q.n);
    if (touched.has(k)) { const own = v.clone().applyMatrix3(turn).normalize(); v.copy(after[k]); if (!roll.has(k)) v.lerp(own, 0.5).normalize(); v.applyMatrix3(turnBack).normalize(); }
    v.normalize().toArray().forEach((x, c) => { normal[4 * i + c] = Math.round(clamp(x, -1, 1) * 127); });
    q.uv.forEach((x, c) => { uv[2 * i + c] = Math.round(clamp(x) * 65535); });
    let left = 255; q.bones.forEach(([bone, w], c) => { bones[4 * i + c] = bone; weights[4 * i + c] = Math.round(w * 255); left -= weights[4 * i + c]; });
    weights[4 * i] += left;
  });
  const put = (name, list, type, more) => { primitive.attributes[name] = add(list, type, { target: 34962, ...more }); };
  put("POSITION", position, "VEC3", { normalized: true, stride: 8 });
  Object.assign(g.accessors[primitive.attributes.POSITION], { min: low, max: high });
  put("NORMAL", normal, "VEC3", { normalized: true, stride: 4 });
  put("TEXCOORD_0", uv, "VEC2", { normalized: true });
  put("JOINTS_0", bones, "VEC4", {});
  put("WEIGHTS_0", weights, "VEC4", { normalized: true });
  (primitive.targets || []).forEach((target, t) => {
    for (const name of Object.keys(target)) {
      const a = g.accessors[target[name]], [Kind, whole, wide] = { 5120: [Int8Array, 127, 4], 5122: [Int16Array, 32767, 4], 5126: [Float32Array, 1, 3] }[a.componentType], list = new Kind(wide * count);
      points.forEach((q, i) => q.morphs[t][name].forEach((x, c) => { list[wide * i + c] = Kind === Float32Array ? x : Math.round(x * (a.normalized ? whole : 1)); }));
      target[name] = add(list, "VEC3", { target: 34962, normalized: !!a.normalized, stride: wide * Kind.BYTES_PER_ELEMENT, bounds: undefined });
      if (name === "POSITION") { const [lo, hi] = [[9e9, 9e9, 9e9], [-9e9, -9e9, -9e9]]; for (let i = 0; i < count; i++) for (let c = 0; c < 3; c++) { lo[c] = Math.min(lo[c], list[wide * i + c]); hi[c] = Math.max(hi[c], list[wide * i + c]); } Object.assign(g.accessors[target[name]], { min: lo, max: hi }); }
    }
  });
  primitive.indices = add(Uint16Array.from(index), "SCALAR", { target: 34963 });
  await lighter(file, primitive, points, index, (i) => {
    // 1 in the roll, less and less on the cloth beside it.
    const k = of[i], q = points[i].p, deg = angle(q);
    if (roll.has(k)) return 1;
    return q.y > 0.6 && Math.abs(deg) > ZIP[0] ? smooth(0.05, 0, radius(q) - start(deg)) * smooth(0.6, 0.65, q.y) : 0;
  }, (i) => (roll.has(of[i]) ? share[of[i]] : 0));
  file.pack(path.join(OUT, `alien-${friend}-wardrobe.glb`));
  console.log(friend, `${was} points, now ${count}; ${roll.size} in the roll, ${edge.length} sides of the old edge`);
}
