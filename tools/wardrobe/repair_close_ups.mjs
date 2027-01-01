// Repairs the clothes from picture sheet 19 (art/wardrobe_sheets/19_close_ups.jpg), run in the repo root:
//
//   node tools/wardrobe/repair_close_ups.mjs [--out <folder>] [name ...]
//
// It always starts from the files as they were, kept in art/character/control_rig/originals/close_ups/, and writes to public/models/.
//   icecream-hoodie      its picture held only the chocolate spots, the cream around them was empty (black): painted in
//   cherry-chalet-boots  a baked shadow picture that belongs to another boot made dark flecks in the fur: left out
//   rose-ribbon-leggings one leg was folded over and lower: both legs and the waist are new, in the same pattern
//   scarlet-rose-boots   the boot's torn upper edge stuck out of the pink cuffs: cut off inside the cuff
//   demonette hair       a hidden inner layer went through the chest and came out in front: cut out
// The same shadow fault on the Rainbow and Panda snow pants and boots is repaired in tools/character/split_friends.mjs.
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp"; // comes with Next.js
import * as THREE from "three";
import { CHARACTERS, REPO, openCharacter, openGlb } from "../character/control_rig/glb.mjs";

const MODELS = path.join(REPO, "public/models");
const ORIGINALS = path.join(REPO, "art/character/control_rig/originals/close_ups");
const argv = process.argv.slice(2);
const at = argv.indexOf("--out");
const OUT = at < 0 ? MODELS : path.resolve(argv[at + 1]);
const only = argv.filter((_, i) => at < 0 || (i !== at && i !== at + 1));

/** The file as it was. The first time, a copy is put with the originals. */
function original(name) {
  const kept = path.join(ORIGINALS, name);
  if (!fs.existsSync(kept)) fs.copyFileSync(path.join(MODELS, name), kept);
  return openGlb(kept);
}

const bodies = new Map();
const bodyOf = (friend) => bodies.get(friend) || bodies.set(friend, openCharacter(`alien-${friend}`)).get(friend);

/** From a mesh's own numbers to metres, with the friend standing at rest. */
function toRest(f, node, friend) {
  const skin = f.g.skins[node.skin];
  const { bind } = bodyOf(friend);
  const k = skin.joints.findIndex((j) => bind[f.g.nodes[j].name]);
  return bind[f.g.nodes[skin.joints[k]].name].clone().multiply(new THREE.Matrix4().fromArray(f.acc(skin.inverseBindMatrices), 16 * k));
}

/** The points of one part, in metres. */
function pointsOf(f, part, matrix) {
  const raw = f.acc(part.attributes.POSITION);
  const v = new THREE.Vector3();
  return Array.from({ length: raw.length / 3 }, (_, i) => v.fromArray(raw, 3 * i).applyMatrix4(matrix).toArray());
}

const SIZES = { VEC2: 2, VEC3: 3, VEC4: 4 };
const STORED = { 5120: [Int8Array, 127], 5121: [Uint8Array, 255], 5122: [Int16Array, 32767], 5123: [Uint16Array, 65535], 5126: [Float32Array, 1] };

/** Keeps only `triangles` of a part, and only the points they use. Values stay as exact as they were. Returns the old numbers of those points. */
function keepTriangles(f, part, triangles) {
  const order = [...new Set(triangles)].sort((a, b) => a - b);
  const now = new Map(order.map((old, i) => [old, i]));
  for (const [name, id] of Object.entries(part.attributes)) {
    const accessor = f.g.accessors[id];
    const n = SIZES[accessor.type];
    const [Type, most] = STORED[accessor.componentType];
    const values = f.acc(id);
    const wide = Math.ceil((n * Type.BYTES_PER_ELEMENT) / 4) * 4 / Type.BYTES_PER_ELEMENT;
    const out = new Type(wide * order.length);
    const min = Array(n).fill(Infinity), max = Array(n).fill(-Infinity);
    order.forEach((old, i) => {
      for (let c = 0; c < n; c++) {
        const value = values[n * old + c];
        const whole = accessor.normalized ? Math.round(value * most) : value;
        out[wide * i + c] = whole;
        min[c] = Math.min(min[c], whole); max[c] = Math.max(max[c], whole);
      }
    });
    part.attributes[name] = f.add(out, accessor.type, { target: 34962, normalized: accessor.normalized, stride: wide * Type.BYTES_PER_ELEMENT });
    if (accessor.min) Object.assign(f.g.accessors[part.attributes[name]], { min, max });
  }
  part.indices = f.add(Uint32Array.from(triangles, (i) => now.get(i)), "SCALAR", { target: 34963 });
  return order;
}

const trianglesOf = (f, part) => { const index = [...f.acc(part.indices)]; return Array.from({ length: index.length / 3 }, (_, t) => index.slice(3 * t, 3 * t + 3)); };
const nodeWith = (f, material) => {
  for (const node of f.g.nodes) {
    const part = f.g.meshes[node.mesh]?.primitives.find((one) => f.g.materials[one.material].name === material);
    if (part) return { node, part };
  }
  throw new Error(`no ${material}`);
};
const pictureOf = (f, material) => {
  const texture = f.g.textures[f.g.materials.find((one) => one.name === material).pbrMetallicRoughness.baseColorTexture.index];
  return (texture.extensions?.EXT_texture_webp ?? texture).source;
};
async function readPicture(f, i) {
  const view = f.g.bufferViews[f.g.images[i].bufferView];
  const { data, info } = await sharp(f.bin.subarray(view.byteOffset || 0, (view.byteOffset || 0) + view.byteLength)).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height };
}
const webp = ({ data, width, height }, quality = 90) => sharp(data, { raw: { width, height, channels: 3 } }).webp({ quality, smartSubsample: true, effort: 6 }).toBuffer();

/** Fleece in the cream of the matching hood, with the spots that were there. */
async function icecreamHoodie(f) {
  const i = pictureOf(f, "IC_Fleece");
  const { data, width, height } = await readPicture(f, i);
  const COLOURS = [[112, 72, 54], [226, 128, 170]]; // chocolate, strawberry
  const CREAM = [254, 243, 226];
  const masks = COLOURS.map(([r, g, b]) => {
    const mask = Buffer.alloc(width * height);
    for (let p = 0; p < mask.length; p++) if (Math.hypot(data[3 * p] - r, data[3 * p + 1] - g, data[3 * p + 2] - b) < 40) mask[p] = 255;
    return mask;
  });
  // Close the pinholes and give the spots a smooth edge.
  const smooth = await Promise.all(masks.map((mask) => sharp(mask, { raw: { width, height, channels: 1 } }).blur(4).linear(3.2, -290).blur(1.2).extractChannel(0).raw().toBuffer()));
  const out = Buffer.alloc(3 * width * height);
  let seed = 7;
  for (let p = 0; p < width * height; p++) {
    seed = (seed * 16807) % 2147483647;
    const fleck = (seed / 2147483647 - 0.5) * 9;
    for (let c = 0; c < 3; c++) {
      let value = CREAM[c] + fleck;
      COLOURS.forEach((colour, k) => { value += (colour[c] - value) * (smooth[k][p] / 255); });
      out[3 * p + c] = Math.max(0, Math.min(255, Math.round(value)));
    }
  }
  f.swapPicture(i, await webp({ data: out, width, height }));
}

function cherryBoots(f) {
  delete f.g.materials.find((one) => one.name === "CC_Boots").occlusionTexture;
}

/** The boot goes on to just below the top of its cuff, and no further. */
function scarletBoots(f) {
  const HIGHEST = 0.158; // metres; the cuffs end at 0.178
  const { node, part } = nodeWith(f, "ScarletRose_Boots_Mat");
  const matrix = toRest(f, node, "cat");
  const points = pointsOf(f, part, matrix);
  const left = keepTriangles(f, part, trianglesOf(f, part).filter((t) => t.some((i) => points[i][1] < HIGHEST)).flat());
  const back = matrix.clone().invert();
  const v = new THREE.Vector3();
  const flat = Float32Array.from(left.map((i) => points[i]).flatMap(([x, y, z]) => v.set(x, Math.min(y, HIGHEST), z).applyMatrix4(back).toArray()));
  part.attributes.POSITION = f.add(flat, "VEC3", { target: 34962, bounds: true });
}

/** How far each point is above (+) or below (-) the skin. */
function aboveSkin(friend) {
  const body = bodyOf(friend);
  const part = body.g.meshes[body.bodyNode.mesh].primitives[0];
  const p = pointsOf(body, part, toRest(body, body.bodyNode, friend)).map((q) => new THREE.Vector3(...q));
  const CELL = 0.03;
  const cells = new Map();
  const key = (x, y, z) => `${x},${y},${z}`;
  const cell = (v) => [v.x, v.y, v.z].map((x) => Math.floor(x / CELL));
  const triangle = new THREE.Triangle();
  for (const [a, b, c] of trianglesOf(body, part)) {
    triangle.set(p[a], p[b], p[c]);
    const normal = triangle.getNormal(new THREE.Vector3());
    if (!normal.lengthSq()) continue;
    const middle = triangle.getMidpoint(new THREE.Vector3());
    const id = key(...cell(middle));
    if (!cells.has(id)) cells.set(id, []);
    cells.get(id).push([middle, normal]);
  }
  return (point) => {
    const v = new THREE.Vector3(...point);
    const [x, y, z] = cell(v);
    let best = Infinity, height = Infinity;
    for (let far = 1; far <= 8 && best > ((far - 1) * CELL) ** 2; far++) {
      for (let i = -far; i <= far; i++) for (let j = -far; j <= far; j++) for (let k = -far; k <= far; k++) {
        if (far > 1 && Math.max(Math.abs(i), Math.abs(j), Math.abs(k)) < far) continue;
        for (const [middle, normal] of cells.get(key(x + i, y + j, z + k)) || []) {
          const d = middle.distanceToSquared(v);
          if (d < best) { best = d; height = normal.dot(v) - normal.dot(middle); }
        }
      }
    }
    return height;
  };
}

/** Everything of the long hair that lies in front of the chest or inside the body below the chin. */
function demonetteHair(f, friend) {
  const { node, part } = nodeWith(f, "DemonettePrincess_Hair");
  const points = pointsOf(f, part, toRest(f, node, friend));
  const above = aboveSkin(friend);
  const CHIN = 0.98;
  const chest = ([x, y, z]) => y < CHIN && z > 0.02 && Math.abs(x) < 0.32;
  const near = points.map((p) => (p[1] < CHIN && Math.abs(p[0]) < 0.62 && p[2] > -0.3 ? above(p) : Infinity));
  keepTriangles(f, part, trianglesOf(f, part).filter((t) => !(t.every((i) => chest(points[i])) || t.every((i) => near[i] < -0.012))).flat());
}

/** Fills the small nicks in an edge that should be level at height `level` (`up`: 1 for a waist, -1 for a hem): each nick gets a triangle. */
function closeNicks(points, triangles, level, up) {
  const first = new Map(); // points on the same spot count as one
  const spot = points.map((p, k) => { const id = p.map((x) => Math.round(x * 20000)).join(); if (!first.has(id)) first.set(id, k); return first.get(id); });
  const all = triangles.filter((t) => new Set(t.map((k) => spot[k])).size === 3);
  for (let round = 0; round < 6; round++) {
    const edges = new Set(all.flatMap(([a, b, c]) => [[a, b], [b, c], [c, a]].map((edge) => edge.map((k) => spot[k]).join())));
    const open = [...edges].map((edge) => edge.split(",").map(Number)).filter(([a, b]) => !edges.has(`${b},${a}`));
    const next = new Map();
    for (const [a, b] of open) next.set(a, next.has(a) ? undefined : b); // where two edges meet in one point: next round
    const taken = new Set();
    let filled = 0;
    for (const [a, dip] of open) {
      const b = next.get(dip);
      const depth = up * (level - points[dip][1]);
      if (b === undefined || b === a || depth < 1e-5 || depth > 0.03 || [a, dip, b].some((k) => taken.has(k))) continue;
      if (up * points[a][1] < up * points[dip][1] || up * points[b][1] < up * points[dip][1]) continue;
      all.push([b, dip, a]);
      [a, dip, b].forEach((k) => taken.add(k));
      filled++;
    }
    if (!filled) break;
  }
  return all;
}

/** Moves each little flower (the points `loose`) straight onto the cloth, 2 mm deep. */
function settle(points, loose, cloth, triangles) {
  const flowers = [];
  for (const k of loose) {
    const near = flowers.filter((flower) => flower.some((j) => Math.hypot(...points[j].map((x, c) => x - points[k][c])) < 0.012));
    const one = [k, ...near.flat()];
    for (const old of near) flowers.splice(flowers.indexOf(old), 1);
    flowers.push(one);
  }
  const triangle = new THREE.Triangle(), spot = new THREE.Vector3(), best = new THREE.Vector3(), out = new THREE.Vector3(), v = new THREE.Vector3();
  for (const flower of flowers) {
    const middle = new THREE.Vector3();
    for (const k of flower) middle.add(v.set(...points[k]));
    middle.divideScalar(flower.length);
    let near = Infinity;
    for (const [a, b, c] of triangles) {
      triangle.set(new THREE.Vector3(...cloth[a]), new THREE.Vector3(...cloth[b]), new THREE.Vector3(...cloth[c]));
      const d = triangle.closestPointToPoint(middle, spot).distanceToSquared(middle);
      if (d < near) { near = d; best.copy(spot); triangle.getNormal(out); }
    }
    const lowest = Math.min(...flower.map((k) => v.set(...points[k]).sub(best).dot(out)));
    for (const k of flower) points[k] = v.set(...points[k]).addScaledVector(out, -lowest - 0.002).toArray();
  }
  return flowers.length;
}

/** Both legs and the waist, one smooth shape from the Pastel Leggings, in the pattern of the good leg. */
async function roseLeggings(f) {
  const { node, part } = nodeWith(f, "RoseRibbon_Leggings");
  const matrix = toRest(f, node, "cat");
  const back = matrix.clone().invert();
  const names = f.g.skins[node.skin].joints.map((j) => f.g.nodes[j].name);

  // The picture: the good strip of the pattern and its mirror image, so it goes round the leg without a seam.
  const i = pictureOf(f, "RoseRibbon_Leggings");
  const old = await readPicture(f, i);
  const crop = (left, top, width, height) => sharp(old.data, { raw: { width: old.width, height: old.height, channels: 3 } }).extract({ left, top, width, height });
  const HALF = old.width / 2, BAND = 86, CLOTH = 940, SPACE = 40;
  const strip = await crop(1060, 1084, 948, 494).resize(HALF, CLOTH, { fit: "fill", kernel: "lanczos3" }).png().toBuffer();
  const lace = await crop(140, 1594, 1024, 58).resize(HALF, BAND, { fit: "fill", kernel: "lanczos3" }).png().toBuffer();
  const mirrored = (picture) => sharp(picture).flop().png().toBuffer();
  const below = await sharp(strip).extract({ left: 0, top: CLOTH - 2, width: HALF, height: 1 }).resize(HALF, SPACE, { fit: "fill" }).png().toBuffer();
  const pieces = [[lace, 0], [strip, BAND], [below, BAND + CLOTH]];
  const layers = [];
  for (const [picture, top] of pieces) layers.push({ input: await mirrored(picture), left: 0, top }, { input: picture, left: HALF, top });
  const { data } = await sharp(old.data, { raw: { width: old.width, height: old.height, channels: 3 } }).composite(layers).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  f.swapPicture(i, await webp({ data, width: old.width, height: old.height }));

  // The shape.
  const pastel = openGlb(path.join(REPO, "art/character/control_rig/originals/new-cloth/pastel-leggings-cat.glb"));
  const from = nodeWith(pastel, "Legwear_PastelLeggings_Mat");
  const theirs = pastel.g.skins[from.node.skin].joints.map((j) => pastel.g.nodes[j].name);
  const shape = pointsOf(pastel, from.part, toRest(pastel, from.node, "cat"));
  const turn = new THREE.Matrix3().getNormalMatrix(new THREE.Matrix4().multiplyMatrices(back, toRest(pastel, from.node, "cat")));
  const normals = pastel.acc(from.part.attributes.NORMAL), joints = pastel.acc(from.part.attributes.JOINTS_0), weights = pastel.acc(from.part.attributes.WEIGHTS_0);
  const lowest = Math.min(...shape.map((p) => p[1])), highest = Math.max(...shape.map((p) => p[1]));
  for (const p of shape) if (p[1] > highest - 0.004) p[1] = highest; // a level waist
  for (const p of shape) if (p[1] < lowest + 0.004) p[1] = lowest; // and a level hem
  const cloth = closeNicks(shape, closeNicks(shape, trianglesOf(pastel, from.part), highest, 1), lowest, -1);
  const LEG = [0.19, 0.08]; // where the middle of a leg is, left to right and back to front
  const around = ([x, , z], side) => Math.atan2(z - LEG[1], x * side - LEG[0]) / (2 * Math.PI); // 0 outside, half a turn inside
  const place = { POSITION: [], NORMAL: [], TEXCOORD_0: [], JOINTS_0: [], WEIGHTS_0: [] }, index = [];
  const made = new Map();
  const v = new THREE.Vector3();
  const point = (k, side, round) => {
    const id = `${k} ${side} ${round}`;
    if (made.has(id)) return made.get(id);
    const n = place.POSITION.length / 3;
    made.set(id, n);
    place.POSITION.push(...v.set(...shape[k]).applyMatrix4(back).toArray());
    place.NORMAL.push(...v.fromArray(normals, 3 * k).applyMatrix3(turn).normalize().toArray());
    place.TEXCOORD_0.push(0.5 + around(shape[k], side) + round, ((highest - shape[k][1]) / (highest - lowest)) * ((BAND + CLOTH) / old.height));
    for (let c = 0; c < 4; c++) {
      const joint = names.indexOf(theirs[joints[4 * k + c]]);
      place.JOINTS_0.push(Math.max(0, joint)); place.WEIGHTS_0.push(joint < 0 ? 0 : weights[4 * k + c]);
    }
    return n;
  };
  for (const t of cloth) {
    const side = shape[t[0]][0] + shape[t[1]][0] + shape[t[2]][0] < 0 ? -1 : 1;
    const turns = t.map((k) => around(shape[k], side));
    index.push(...t.map((k, c) => point(k, side, Math.max(...turns) - turns[c] > 0.5 ? 1 : 0)));
  }

  // The little pearl roses of the good leg, on both legs.
  const all = pointsOf(f, part, matrix), was = Object.fromEntries(Object.entries(part.attributes).map(([name, id]) => [name, f.acc(id)]));
  const triangles = trianglesOf(f, part);
  const parent = all.map((_, k) => k), find = (a) => { while (parent[a] !== a) a = parent[a] = parent[parent[a]]; return a; };
  const same = new Map();
  all.forEach((p, k) => { const id = p.map((x) => Math.round(x * 20000)).join(); if (same.has(id)) parent[find(k)] = find(same.get(id)); else same.set(id, k); });
  for (const [a, b, c] of triangles) { parent[find(b)] = find(a); parent[find(c)] = find(a); }
  const size = new Map();
  for (const t of triangles) size.set(find(t[0]), (size.get(find(t[0])) || 0) + 1);
  const roses = triangles.filter((t) => size.get(find(t[0])) < 400 && all[t[0]][0] > 0.15);
  settle(all, [...new Set(roses.flat())], shape, trianglesOf(pastel, from.part));
  for (const side of [1, -1]) {
    const mine = new Map();
    const flip = matrix.clone().invert().multiply(new THREE.Matrix4().makeScale(side, 1, 1)).multiply(matrix);
    const flipNormal = new THREE.Matrix3().getNormalMatrix(flip);
    const rose = (k) => {
      if (mine.has(k)) return mine.get(k);
      const n = place.POSITION.length / 3;
      mine.set(k, n);
      const p = all[k];
      place.POSITION.push(...v.set(p[0] * side, p[1], p[2]).applyMatrix4(back).toArray());
      place.NORMAL.push(...v.fromArray(was.NORMAL, 3 * k).applyMatrix3(flipNormal).normalize().toArray());
      place.TEXCOORD_0.push(was.TEXCOORD_0[2 * k], was.TEXCOORD_0[2 * k + 1]);
      // It moves with the cloth under it (the fit works this out again from the skin).
      let best = 0, near = Infinity;
      shape.forEach((q, c) => { const d = (q[0] - p[0] * side) ** 2 + (q[1] - p[1]) ** 2 + (q[2] - p[2]) ** 2; if (d < near) { near = d; best = c; } });
      for (let c = 0; c < 4; c++) { const joint = names.indexOf(theirs[joints[4 * best + c]]); place.JOINTS_0.push(Math.max(0, joint)); place.WEIGHTS_0.push(joint < 0 ? 0 : weights[4 * best + c]); }
      return n;
    };
    for (const [a, b, c] of roses) index.push(rose(a), ...(side > 0 ? [rose(b), rose(c)] : [rose(c), rose(b)]));
  }

  for (let k = 0; k < place.WEIGHTS_0.length; k += 4) { const sum = place.WEIGHTS_0.slice(k, k + 4).reduce((a, b) => a + b, 0) || 1; for (let c = 0; c < 4; c++) place.WEIGHTS_0[k + c] /= sum; }
  const buffers = { target: 34962 };
  part.attributes = {
    POSITION: f.add(Float32Array.from(place.POSITION), "VEC3", { ...buffers, bounds: true }),
    NORMAL: f.add(Float32Array.from(place.NORMAL), "VEC3", buffers),
    TEXCOORD_0: f.add(Float32Array.from(place.TEXCOORD_0), "VEC2", buffers),
    JOINTS_0: f.add(Uint16Array.from(place.JOINTS_0), "VEC4", buffers),
    WEIGHTS_0: f.add(Float32Array.from(place.WEIGHTS_0), "VEC4", buffers),
  };
  part.indices = f.add(Uint32Array.from(index), "SCALAR", { target: 34963 });
}

const REPAIRS = [
  ...["cat", "bear", "penguin"].map((friend) => [`icecream-hoodie-${friend}.glb`, icecreamHoodie]),
  ["cherry-chalet-boots.glb", cherryBoots],
  ["scarlet-rose-boots.glb", scarletBoots],
  ["rose-ribbon-leggings.glb", roseLeggings],
  ...CHARACTERS.filter((friend) => friend !== "lamb").map((friend) => [`demonette-princess-hair-${friend}.glb`, (f) => demonetteHair(f, friend)]),
];
const triangleCount = (f) => f.g.meshes.flatMap((mesh) => mesh.primitives).reduce((sum, part) => sum + f.g.accessors[part.indices].count / 3, 0);
for (const [name, repair] of REPAIRS) {
  if (only.length && !only.some((word) => name.includes(word))) continue;
  const f = original(name);
  const before = triangleCount(f);
  await repair(f);
  f.pack(path.join(OUT, name));
  console.log(`${name}: ${before} -> ${triangleCount(openGlb(path.join(OUT, name)))} triangles, ${(f.bytes / 1e6).toFixed(2)} -> ${(fs.statSync(path.join(OUT, name)).size / 1e6).toFixed(2)} MB`);
}
