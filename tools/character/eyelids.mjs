// Repairs the eyelids of the six friends: node tools/character/eyelids.mjs
//
// The light, for all six. The lids of half-closed eyes had wrong normals (up to 100 degrees off), which gave a dark band
// above the eye. The closed lids are right, so now every point of a closing lid has the normal of the closed lid at the
// same place. The game itself keeps the lids on the round eye while they close (createLids in snow360PoseShapes.js).
//
// The colours, for tiger, kangaroo and koala. Their lids have no picture: every point carries its own colour (COLOR_0).
// Each strip of a lid had the colour of the one face point it hangs on, all the way to the lashes. So points in the
// shadow of the eye's rim gave dark streaks, the pink cheeks of kangaroo and koala gave pink stripes, and the tiger's
// lower lids, which hang on its white muzzle, were white.
// Now a closing lid has the colour of the face at its rim and turns into the fur around the eye within `blend` metres.
//
// With open eyes the lids are folded into a hair-thin line around the eye, and that line has to look as it always did.
// So the resting colours stay, and the closing shapes (Blink_, LidFix_) bring the new ones: they are complete as soon as
// the eye is one sixteenth closed, and stay so until it is shut.
//
// The tiger's eyes stand further out than those of the others: the upper rim of its lids is up to 14 mm in front of the
// face, and from above a thin dark line was seen in that gap. So its lids get an edge: a strip of fur from the rim
// straight back into the face. From the front it is hidden behind the rim.
//
// Every point of the lids stays in its place. Only the lids in public/models/alien-<friend>-wardrobe.glb change.
// Running it twice gives the same files.
// Afterwards: node tools/character/split_friends.mjs
//
//   <friend> ...     only these friends, such as: koala tiger
//   --out <folder>   write somewhere else, to compare first
import path from "node:path";
import * as THREE from "three";
import sharp from "sharp"; // comes with Next.js
import { REPO, openCharacter } from "./control_rig/glb.mjs";

const pink = ([red, green]) => red - green;
const middle = (list) => [...list].sort((a, b) => a - b)[list.length >> 1];
const noCheek = (rim) => { const most = middle(rim.map(({ colour }) => pink(colour))) + 0.04; return ({ colour }) => pink(colour) < most; };
// Friends without colours here only get the light.
// beside: metres outside the rim (closed eye) where the face colour is read, clear of the eye's shadow.
// blend: metres from the rim until a lid is all fur. fur: which of the rim's colours are fur, not muzzle or cheek.
// edge: closes a gap between the rim and the face.
const FRIENDS = {
  cat: {}, bear: {}, penguin: {},
  tiger: { beside: [0.02, 0.028, 0.036], blend: 0.025, fur: () => ({ colour }) => colour[2] < 0.12, edge: true }, // white has blue in it, orange has not
  kangaroo: { beside: [0.02, 0.028, 0.036], blend: 0.025, fur: noCheek },
  koala: { beside: [0.02, 0.028, 0.036], blend: 0.025, fur: noCheek },
};
const ALONG = 0.02; // metres along the rim over which the face colour is evened out
const GAP = 0.04; // metres; a face further behind the rim than this is another part of the head
const INTO = 0.002; // metres that an edge reaches into the face

const args = process.argv.slice(2), at = args.indexOf("--out");
const [, folder] = at < 0 ? [] : args.splice(at, 2);
const OUT = folder ? path.resolve(folder) : path.join(REPO, "public/models");
for (const friend of args) if (!FRIENDS[friend]) throw new Error(`Unknown friend "${friend}". Known: ${Object.keys(FRIENDS).join(", ")}`);

const pointsOf = (values, matrix) => Array.from({ length: values.length / 3 }, (_, i) => new THREE.Vector3().fromArray(values, 3 * i).applyMatrix4(matrix));
const toLinear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const smooth = (x) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };
/** The average of `list` ({ at, colour }), where near ones count more. */
function mix(list, weight) {
  const sum = [0, 0, 0]; let total = 0;
  for (const one of list) { const w = weight(one); total += w; one.colour.forEach((c, k) => { sum[k] += w * c; }); }
  return sum.map((c) => c / total);
}

const ARRAYS = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5126: Float32Array };
const WHOLE = { 5120: 127, 5121: 255, 5122: 32767, 5123: 65535 };

/** Puts the points and corners of `strip` behind the lids' own. The edge is part of the head: it does not move or change colour. */
function addEdge({ g, acc, add }, { part, toRest }, without, own, strip) {
  const back = toRest.clone().invert(), { points } = strip;
  /** A longer copy of accessor `i`: the lids' own values, then `more(point)` for every point of the edge. */
  const grow = (i, more) => {
    const { type, componentType, normalized, min, max } = g.accessors[i];
    const old = own(i), size = old.length / without.points, List = ARRAYS[componentType], top = normalized ? WHOLE[componentType] : 1;
    const step = Math.ceil(size * List.BYTES_PER_ELEMENT / 4) * 4 / List.BYTES_PER_ELEMENT, list = new List((without.points + points.length) * step);
    [...old, ...points.flatMap(more)].forEach((v, k) => { list[Math.floor(k / size) * step + k % size] = normalized ? Math.round(v * top) : v; });
    const added = add(list, type, { target: 34962, normalized, ...(step === size ? {} : { stride: step * List.BYTES_PER_ELEMENT }) });
    if (min) {
      const now = points.map((point) => more(point).map((v) => v * top));
      Object.assign(g.accessors[added], { min: min.map((v, k) => Math.min(v, ...now.map((p) => Math.round(p[k])))), max: max.map((v, k) => Math.max(v, ...now.map((p) => Math.round(p[k])))) });
    }
    return added;
  };
  const copied = (i) => { const old = own(i), size = old.length / without.points; return ({ from }) => [...old.slice(from * size, (from + 1) * size)]; };
  const placed = ({ at }) => { const p = at.clone().applyMatrix4(back).toArray(); if (Math.max(...p.map(Math.abs)) > 1) throw new Error("The edge does not fit in the number range of the lids."); return p; };
  const values = { POSITION: placed, NORMAL: ({ normal }) => normal.clone().transformDirection(back).toArray(), COLOR_0: ({ colour }) => colour.map((c) => Math.min(1, c)) };
  for (const [name, i] of Object.entries(part.attributes)) part.attributes[name] = grow(i, values[name] ?? copied(i));
  for (const target of part.targets) for (const name of ["POSITION", "NORMAL"]) target[name] = grow(target[name], () => [0, 0, 0]);
  part.indices = add(Uint16Array.from([...acc(part.indices).slice(0, without.corners), ...strip.corners.map((i) => without.points + i)]), "SCALAR", { target: 34963 });
  part.extras = { ...part.extras, withoutEdge: without };
}

/** What a closing shape means: { kind: "Blink" or "LidFix", letter: "L" or "R", closed: 0..1 where it counts in full }. */
function meaning(name) {
  const [, kind, letter, number] = name.match(/^(Blink|LidFix)_([LR])(?:_(\d+))?$/);
  return { kind, letter, closed: kind === "Blink" ? 1 : number / 16 };
}

/**
 * The normals that half-closed lids need to look like the closed ones: [number of the shape, what it adds] for each.
 * The points of a lid lie in columns: they only move up or down, at an even speed. So the closed lid at the same height
 * in the same column is the same place on the eye.
 */
function light({ part }, names, own, open, closed) {
  const resting = own(part.attributes.NORMAL), blink = {};
  names.forEach((name, t) => { const { kind, letter } = meaning(name); if (kind === "Blink") blink[letter] = own(part.targets[t].NORMAL); });
  const shut = Array.from({ length: closed.length }, (_, i) => new THREE.Vector3(...[0, 1, 2].map((k) => resting[3 * i + k] + blink.L[3 * i + k] + blink.R[3 * i + k])).normalize());
  const columnOf = (i) => closed[i].x.toFixed(4);
  const columns = new Map();
  closed.forEach((_, i) => { const key = columnOf(i); if (!columns.has(key)) columns.set(key, []); columns.get(key).push(i); });
  for (const column of columns.values()) column.sort((a, b) => closed[a].y - closed[b].y);
  /** The normal of the closed lids in the column of point `i`, at height `y`. */
  function normalAt(i, y) {
    const column = columns.get(columnOf(i)), above = column.findIndex((one) => closed[one].y >= y);
    if (above <= 0) return shut[column.at(above)];
    const [a, b] = [column[above - 1], column[above]], span = closed[b].y - closed[a].y;
    return shut[a].clone().lerp(shut[b], span > 1e-6 ? (y - closed[a].y) / span : 1).normalize();
  }
  return names.flatMap((name, t) => {
    const { kind, letter, closed: share } = meaning(name);
    if (kind === "Blink") return [];
    const side = blink[letter], added = new Int8Array(4 * closed.length);
    closed.forEach((point, i) => {
      if (![0, 1, 2].some((k) => side[3 * i + k])) return;
      const now = normalAt(i, open[i].y + share * (point.y - open[i].y)).toArray();
      now.forEach((v, k) => { added[4 * i + k] = Math.round(127 * (v - resting[3 * i + k] - share * side[3 * i + k])); });
    });
    return [[t, added]];
  });
}

async function repair(friend) {
  const { beside, blend, fur, edge: wantsEdge } = FRIENDS[friend];
  const file = openCharacter(`alien-${friend}`);
  const { g, acc, dequant } = file;
  const partOf = (name) => {
    const node = g.nodes.find((one) => one.name === name);
    const mesh = g.meshes[node.mesh];
    return { mesh, part: mesh.primitives[0], toRest: dequant(g, acc, g.skins[node.skin]) };
  };

  // The lids with closed eyes, and their rim: the edge points that never move.
  // An edge from an earlier run is left out: `without` says how many points and corners the lids have of their own.
  const lids = partOf("Eyelids");
  const names = lids.mesh.extras.targetNames;
  const without = lids.part.extras?.withoutEdge ?? { points: g.accessors[lids.part.attributes.POSITION].count, corners: g.accessors[lids.part.indices].count };
  const own = (i) => { const values = acc(i); return values.slice(0, without.points * values.length / g.accessors[i].count); };
  const open = own(lids.part.attributes.POSITION);
  const shapes = lids.part.targets.map((target) => own(target.POSITION));
  const [left, right] = ["Blink_L", "Blink_R"].map((name) => shapes[names.indexOf(name)]);
  const closed = pointsOf(open.map((v, i) => v + left[i] + right[i]), lids.toRest);
  const normals = light(lids, names, own, pointsOf(open, lids.toRest), closed);
  /** `extra` = points of an edge: those keep their normal. */
  function write(extra = 0) {
    for (const [t, added] of normals) {
      const list = new Int8Array(added.length + 4 * extra);
      list.set(added);
      lids.part.targets[t].NORMAL = file.add(list, "VEC3", { target: 34962, normalized: true, stride: 4 });
    }
    const target = path.join(OUT, `alien-${friend}-wardrobe.glb`);
    file.pack(target);
    console.log(`Written: ${target}`);
  }
  if (!beside) return write();
  const still = closed.map((_, i) => shapes.every((shape) => Math.abs(shape[3 * i]) + Math.abs(shape[3 * i + 1]) + Math.abs(shape[3 * i + 2]) < 1e-4));

  // The face around the eyes, and its picture.
  const face = partOf("QuadMesh");
  const skin = pointsOf(acc(face.part.attributes.POSITION), face.toRest);
  const uv = acc(face.part.attributes.TEXCOORD_0);
  const box = new THREE.Box3().setFromPoints(closed).expandByScalar(0.08);
  const index = acc(face.part.indices);
  const near = [];
  for (let t = 0; t < index.length; t += 3) if ([0, 1, 2].some((k) => box.containsPoint(skin[index[t + k]]))) near.push([index[t], index[t + 1], index[t + 2]]);
  const texture = g.textures[g.materials[face.part.material].pbrMetallicRoughness.baseColorTexture.index];
  const view = g.bufferViews[g.images[(texture.extensions?.EXT_texture_webp ?? texture).source].bufferView];
  const picture = await sharp(Buffer.from(file.bin.subarray(view.byteOffset || 0, (view.byteOffset || 0) + view.byteLength)))
    .removeAlpha().raw().toBuffer({ resolveWithObject: true });

  /** Where a line from `point` straight back meets the face, with the direction of the face there. */
  function behind(point) {
    const ray = new THREE.Ray(point, new THREE.Vector3(0, 0, -1)), spot = new THREE.Vector3(); let best = null;
    for (const corners of near) {
      const [a, b, c] = corners.map((i) => skin[i]);
      if (!ray.intersectTriangle(a, b, c, false, spot)) continue;
      const far = spot.distanceTo(point);
      if (far < (best?.far ?? GAP)) best = { far, normal: new THREE.Triangle(a, b, c).getNormal(new THREE.Vector3()) };
    }
    return best;
  }
  /** The colour (linear) of the face at the place nearest to `point`. */
  function faceColour(point) {
    const triangle = new THREE.Triangle(), spot = new THREE.Vector3(), best = { d: Infinity };
    for (const corners of near) {
      triangle.set(...corners.map((i) => skin[i]));
      const d = triangle.closestPointToPoint(point, spot).distanceToSquared(point);
      if (d < best.d) Object.assign(best, { d, corners, share: triangle.getBarycoord(spot, new THREE.Vector3()).toArray() });
    }
    const { data, info } = picture;
    const [u, v] = [0, 1].map((k) => best.corners.reduce((sum, i, c) => sum + uv[2 * i + k] * best.share[c], 0));
    const x = Math.min(info.width - 1, Math.floor(u * info.width)), y = Math.min(info.height - 1, Math.floor(v * info.height));
    return [0, 1, 2].map((k) => toLinear(data[(y * info.width + x) * info.channels + k] / 255));
  }

  const colours = new Float64Array(closed.length * 3);
  const strip = { points: [], corners: [] }; // of the edge
  for (const side of [-1, 1]) {
    const mine = closed.map((_, i) => i).filter((i) => Math.sign(closed[i].x) === side);
    const edge = mine.filter((i) => still[i]);
    const centre = edge.reduce((sum, i) => sum.add(closed[i]), new THREE.Vector3()).divideScalar(edge.length);
    const read = edge.map((i) => {
      const away = closed[i].clone().sub(centre).setZ(0).normalize();
      const found = beside.map((far) => ({ colour: faceColour(closed[i].clone().addScaledVector(away, far)) }));
      return { at: closed[i], colour: mix(found, () => 1) };
    });
    const rim = read.map(({ at: spot }) => ({ at: spot, colour: mix(read, (one) => Math.exp(-one.at.distanceToSquared(spot) / (2 * (ALONG / 2) ** 2))) }));
    const plain = rim.filter(fur(rim));
    console.log(`${friend}, ${side < 0 ? "right" : "left"} eye: ${rim.length} rim points, ${plain.length} of them fur`);
    for (const i of mine) {
      const outside = mix(rim, (one) => 1 / (one.at.distanceToSquared(closed[i]) + 1e-6) ** 2);
      const inside = mix(plain, (one) => 1 / (one.at.distanceToSquared(closed[i]) + 1e-3));
      const k = smooth(Math.sqrt(Math.min(...rim.map((one) => one.at.distanceToSquared(closed[i])))) / blend);
      colours.set(outside.map((c, n) => c + (inside[n] - c) * k), 3 * i);
    }
    if (!wantsEdge) continue;
    // Once around the eye: every place of the rim, and the place behind it inside the face.
    const places = [...new Map(edge.map((i) => [closed[i].toArray().map((v) => v.toFixed(4)).join(), i])).values()];
    const around = (i) => Math.atan2(closed[i].y - centre.y, closed[i].x - centre.x);
    places.sort((a, b) => around(a) - around(b));
    const first = strip.points.length;
    let widest = 0;
    places.forEach((from, n) => {
      const away = closed[from].clone().sub(centre).setZ(0).normalize(), face = behind(closed[from]);
      const colour = mix(rim, (one) => 1 / (one.at.distanceToSquared(closed[from]) + 1e-6) ** 2);
      const [a, b] = [first + 2 * n, first + 2 * ((n + 1) % places.length)];
      widest = Math.max(widest, face?.far ?? 0);
      strip.points.push({ from, colour, at: closed[from], normal: away.clone().setZ(1).normalize() });
      strip.points.push({ from, colour, at: closed[from].clone().setZ(closed[from].z - (face?.far ?? 0) - INTO), normal: face?.normal ?? away });
      strip.corners.push(a, a + 1, b, b, a + 1, b + 1);
    });
    console.log(`  its edge: ${places.length} places, up to ${(widest * 1000).toFixed(0)} mm deep`);
  }

  // What a closing shape adds to the resting colour. A lid that is b closed has Blink_ at b and the LidFix_ shapes around
  // 16 * b at up to 1, so a LidFix_ that adds the missing 1 - b keeps the sum complete all the way.
  const resting = own(lids.part.attributes.COLOR_0);
  const STEP = 512; // round numbers make a small file
  names.forEach((name, t) => {
    const { kind, letter, closed: full } = meaning(name);
    const share = kind === "Blink" ? 1 : 1 - full;
    const moving = letter === "L" ? left : right;
    const side = Math.sign(closed[closed.findIndex((_, i) => Math.abs(moving[3 * i + 1]) > 1e-3)].x);
    const added = new Float32Array(resting.length + 3 * strip.points.length); // an edge keeps its colour
    closed.forEach((point, i) => {
      if (Math.sign(point.x) !== side) return;
      for (let k = 3 * i; k < 3 * i + 3; k++) added[k] = Math.round((Math.min(1, colours[k]) - resting[k]) * share * STEP) / STEP;
    });
    lids.part.targets[t].COLOR_0 = file.add(added, "VEC3", { target: 34962 });
  });
  if (wantsEdge) addEdge(file, lids, without, own, strip);
  write(strip.points.length);
}

for (const friend of args.length ? args : Object.keys(FRIENDS)) await repair(friend);
