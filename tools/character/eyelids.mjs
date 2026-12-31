// Repairs the light on the eyelids of the six friends: node tools/character/eyelids.mjs
//
// The lids of half-closed eyes had wrong normals (up to 100 degrees off), which gave a dark band above the eye. The closed
// lids are right, so every point of a closing lid gets the normal of the closed lid at the same place. The game itself keeps
// the lids on the round eye while they close (createLids in snow360PoseShapes.js).
//
// Their colour, one for the whole lid, comes from plush_skins.mjs; face_shapes.mjs sets them close to the face.
//
// Every point of the lids stays in its place. Only the lids in public/models/alien-<friend>-wardrobe.glb change.
// Running it twice gives the same files. It has been done for all six: only new lids need it.
// Afterwards: node tools/character/split_friends.mjs
//
//   <friend> ...     only these friends, such as: koala tiger
//   --out <folder>   write somewhere else, to compare first
//   --from <folder>  read the friends from somewhere else, such as fresh pictures of plush_skins.mjs
import path from "node:path";
import * as THREE from "three";
import { CHARACTERS, REPO, openCharacter } from "./control_rig/glb.mjs";

const args = process.argv.slice(2), at = args.indexOf("--out");
const [, folder] = at < 0 ? [] : args.splice(at, 2);
const source = args.indexOf("--from"), [, from] = source < 0 ? [] : args.splice(source, 2);
const OUT = folder ? path.resolve(folder) : path.join(REPO, "public/models");
for (const friend of args) if (!CHARACTERS.includes(friend)) throw new Error(`Unknown friend "${friend}". Known: ${CHARACTERS.join(", ")}`);

const pointsOf = (values, matrix) => Array.from({ length: values.length / 3 }, (_, i) => new THREE.Vector3().fromArray(values, 3 * i).applyMatrix4(matrix));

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

function repair(friend) {
  const file = openCharacter(`alien-${friend}`, from && path.resolve(from));
  const { g, acc, dequant } = file, node = g.nodes.find((one) => one.name === "Eyelids"), mesh = g.meshes[node.mesh];
  const lids = { part: mesh.primitives[0], toRest: dequant(g, acc, g.skins[node.skin]) }, names = mesh.extras.targetNames;
  const open = acc(lids.part.attributes.POSITION);
  const [left, right] = ["Blink_L", "Blink_R"].map((name) => acc(lids.part.targets[names.indexOf(name)].POSITION));
  const closed = pointsOf(open.map((v, i) => v + left[i] + right[i]), lids.toRest);
  for (const [t, added] of light(lids, names, acc, pointsOf(open, lids.toRest), closed)) {
    lids.part.targets[t].NORMAL = file.add(added, "VEC3", { target: 34962, normalized: true, stride: 4 });
  }
  const target = path.join(OUT, `alien-${friend}-wardrobe.glb`);
  file.pack(target);
  console.log(`Written: ${target}`);
}

for (const friend of args.length ? args : CHARACTERS) repair(friend);
