// Paints the eyelids of tiger, kangaroo and koala in the fur of their face: node tools/character/eyelids.mjs
//
// These lids have no picture: every point carries its own colour (COLOR_0). Each strip of a lid had the colour of the one
// face point it hangs on, all the way to the lashes. So points in the shadow of the eye's rim gave dark streaks, the pink
// cheeks of kangaroo and koala gave pink stripes, and the tiger's lower lids, which hang on its white muzzle, were white.
// Now a closing lid has the colour of the face at its rim and turns into the fur around the eye within `blend` metres.
//
// With open eyes the lids are folded into a hair-thin line around the eye, and that line has to look as it always did.
// So the resting colours stay, and the closing shapes (Blink_, LidFix_) bring the new ones: they are complete as soon as
// the eye is one sixteenth closed, and stay so until it is shut. Every point of the lids also stays in its place.
//
// Only the lids in public/models/alien-<friend>-wardrobe.glb change. Running it twice gives the same files.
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
// beside: metres outside the rim (closed eye) where the face colour is read, clear of the eye's shadow.
// blend: metres from the rim until a lid is all fur. fur: which of the rim's colours are fur, not muzzle or cheek.
const FRIENDS = {
  tiger: { beside: [0.02, 0.028, 0.036], blend: 0.025, fur: () => ({ colour }) => colour[2] < 0.12 }, // white has blue in it, orange has not
  kangaroo: { beside: [0.02, 0.028, 0.036], blend: 0.025, fur: noCheek },
  koala: { beside: [0.02, 0.028, 0.036], blend: 0.025, fur: noCheek },
};
const ALONG = 0.02; // metres along the rim over which the face colour is evened out

const args = process.argv.slice(2), at = args.indexOf("--out");
const [, folder] = at < 0 ? [] : args.splice(at, 2);
const OUT = folder ? path.resolve(folder) : path.join(REPO, "public/models");
for (const friend of args) if (!FRIENDS[friend]) throw new Error(`No colours for the eyelids of "${friend}". Known: ${Object.keys(FRIENDS).join(", ")}`);

const pointsOf = (values, matrix) => Array.from({ length: values.length / 3 }, (_, i) => new THREE.Vector3().fromArray(values, 3 * i).applyMatrix4(matrix));
const toLinear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const smooth = (x) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };
/** The average of `list` ({ at, colour }), where near ones count more. */
function mix(list, weight) {
  const sum = [0, 0, 0]; let total = 0;
  for (const one of list) { const w = weight(one); total += w; one.colour.forEach((c, k) => { sum[k] += w * c; }); }
  return sum.map((c) => c / total);
}

async function paint(friend) {
  const { beside, blend, fur } = FRIENDS[friend];
  const file = openCharacter(`alien-${friend}`);
  const { g, acc, dequant } = file;
  const partOf = (name) => {
    const node = g.nodes.find((one) => one.name === name);
    const mesh = g.meshes[node.mesh];
    return { mesh, part: mesh.primitives[0], toRest: dequant(g, acc, g.skins[node.skin]) };
  };

  // The lids with closed eyes, and their rim: the edge points that never move.
  const lids = partOf("Eyelids");
  const names = lids.mesh.extras.targetNames;
  const open = acc(lids.part.attributes.POSITION);
  const shapes = lids.part.targets.map((target) => acc(target.POSITION));
  const [left, right] = ["Blink_L", "Blink_R"].map((name) => shapes[names.indexOf(name)]);
  const closed = pointsOf(open.map((v, i) => v + left[i] + right[i]), lids.toRest);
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
  }

  // What a closing shape adds to the resting colour. A lid that is b closed has Blink_ at b and the LidFix_ shapes around
  // 16 * b at up to 1, so a LidFix_ that adds the missing 1 - b keeps the sum complete all the way.
  const resting = acc(lids.part.attributes.COLOR_0);
  const STEP = 512; // round numbers make a small file
  names.forEach((name, t) => {
    const [, kind, letter, number] = name.match(/^(Blink|LidFix)_([LR])(?:_(\d+))?$/);
    const share = kind === "Blink" ? 1 : 1 - number / 16;
    const moving = letter === "L" ? left : right;
    const side = Math.sign(closed[closed.findIndex((_, i) => Math.abs(moving[3 * i + 1]) > 1e-3)].x);
    const added = new Float32Array(resting.length);
    closed.forEach((point, i) => {
      if (Math.sign(point.x) !== side) return;
      for (let k = 3 * i; k < 3 * i + 3; k++) added[k] = Math.round((Math.min(1, colours[k]) - resting[k]) * share * STEP) / STEP;
    });
    lids.part.targets[t].COLOR_0 = file.add(added, "VEC3", { target: 34962 });
  });
  const target = path.join(OUT, `alien-${friend}-wardrobe.glb`);
  file.pack(target);
  console.log(`Written: ${target}`);
}

for (const friend of args.length ? args : Object.keys(FRIENDS)) await paint(friend);
