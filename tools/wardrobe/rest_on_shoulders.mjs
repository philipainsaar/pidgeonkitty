/**
 * Lets a collar or a hood that lies on the shoulders stay there when the head tips: what followed the head by more than a
 * little now follows the back. Without this its upper edge goes along with the head and its fluff comes apart.
 *
 *   node tools/wardrobe/rest_on_shoulders.mjs <in.glb> <out.glb> --most 0.7 --from 0.2 --behind 0.1
 *
 * most   how far cloth that followed the head completely still does (the game takes about 0.2 off again at the nape). Much less than
 *        0.7 and the fluff pokes through long hair and hoods when the head leans far back, as in the climb
 * from   cloth that follows the head less than this stays as it is; in between it changes softly
 * behind only what lies further back than this (metres at rest, the middle of the neck is at about 0): the neck band in front
 *        stays with the chin, or a gap opens there; over the 10 cm before it the change fades in
 * Not for hoods and hats that are worn on the head. Afterwards: fit.mjs <id>, publish.mjs (art/character/control_rig/README.md).
 */
import * as THREE from "three";
import { openCharacter, openGlb } from "../character/control_rig/glb.mjs";

const [from, to, ...words] = process.argv.slice(2);
const option = (name, other) => { const at = words.indexOf(`--${name}`); return at < 0 ? other : Number(words[at + 1]); };
const [MOST, FROM, BEHIND] = [option("most", 0.7), option("from", 0.2), option("behind", 0.1)];
const HEAD = new Set(["Bone_015", "Bone_014"]), BACK = "Bone_010";

const friend = openCharacter("alien-cat");
const file = openGlb(from);
const point = new THREE.Vector3();
const { g, acc, add } = file;
for (const node of g.nodes.filter((n) => n.mesh != null && n.skin != null)) {
  const names = g.skins[node.skin].joints.map((joint) => g.nodes[joint].name);
  const back = names.indexOf(BACK);
  const rest = friend.dequant(g, acc, g.skins[node.skin]);
  let [moved, all] = [0, 0];
  for (const primitive of g.meshes[node.mesh].primitives) {
    const { JOINTS_0, WEIGHTS_0, POSITION } = primitive.attributes;
    const [joints, weights, position] = [acc(JOINTS_0), acc(WEIGHTS_0), acc(POSITION)];
    const count = joints.length / 4;
    all += count;
    const nextJoints = new Uint8Array(4 * count), nextWeights = new Uint8Array(4 * count);
    let changed = 0;
    for (let i = 0; i < count; i++) {
      const hold = new Map();
      for (let k = 0; k < 4; k++) if (weights[4 * i + k]) hold.set(joints[4 * i + k], (hold.get(joints[4 * i + k]) || 0) + weights[4 * i + k]);
      const sum = [...hold.values()].reduce((a, b) => a + b, 0);
      const head = [...hold].reduce((a, [joint, weight]) => (HEAD.has(names[joint]) ? a + weight : a), 0) / sum;
      const depth = Math.min(1, Math.max(0, (BEHIND - point.fromArray(position, 3 * i).applyMatrix4(rest).z) / 0.1));
      const much = depth * depth * (3 - 2 * depth);
      if (head > FROM && much > 0) {
        const keep = 1 - much * (1 - (FROM + ((head - FROM) * (MOST - FROM)) / (1 - FROM)) / head);
        for (const [joint, weight] of hold) if (HEAD.has(names[joint])) hold.set(joint, weight * keep);
        hold.set(back, (hold.get(back) || 0) + head * sum * (1 - keep));
        changed++;
      }
      const best = [...hold].sort((a, b) => b[1] - a[1]).slice(0, 4);
      const total = best.reduce((a, [, weight]) => a + weight, 0);
      let left = 255;
      best.forEach(([joint, weight], k) => { const share = Math.min(left, Math.round((255 * weight) / total)); nextJoints[4 * i + k] = joint; nextWeights[4 * i + k] = share; left -= share; });
      nextWeights[4 * i] += left; // together always exactly one
    }
    if (!changed) continue;
    moved += changed;
    primitive.attributes.JOINTS_0 = add(nextJoints, "VEC4", { target: 34962, stride: 4 });
    primitive.attributes.WEIGHTS_0 = add(nextWeights, "VEC4", { target: 34962, normalized: true, stride: 4 });
  }
  console.log(node.name, "points that let go of the head:", moved, "of", all);
}
file.pack(to);
