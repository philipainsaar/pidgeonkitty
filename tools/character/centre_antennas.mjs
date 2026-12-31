// Puts the antennas of the bear and the cat in the middle of the head: node tools/character/centre_antennas.mjs
//
// Both stood about 1.5 cm too far to the friend's left; the other four friends have them in the middle. The two stalks and
// their balls move to the side together, with the foot of each stalk; the fur of the head around it
// slides along a little, so the head keeps its shape.
// Only those points of the body in public/models/alien-<friend>-wardrobe.glb change. Running it twice changes nothing more.
// Afterwards: node tools/character/split_friends.mjs
//
//   <friend> ...     only these friends
//   --from <folder>  read the friends from somewhere else
//   --out <folder>   write somewhere else, to compare first
import path from "node:path";
import * as THREE from "three";
import { REPO, openCharacter } from "./control_rig/glb.mjs";

const FRIENDS = ["bear", "cat"];
const FOOT = [1.29, 1.37]; // metres: the head below stays, everything above moves in full
const THICK = [0.072, 0.13]; // from the middle of a stalk: what belongs to it, and where the head begins
const args = process.argv.slice(2);
const take = (name) => { const at = args.indexOf(name); return at < 0 ? undefined : path.resolve(args.splice(at, 2)[1]); };
const from = take("--from"), out = take("--out") ?? path.join(REPO, "public/models");
const step = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

for (const friend of args.length ? args : FRIENDS) {
  if (!FRIENDS.includes(friend)) throw new Error(`"${friend}" has its antennas in the middle. Known: ${FRIENDS.join(", ")}`);
  const file = openCharacter(`alien-${friend}`, from), { g, acc, dequant, bodyNode } = file;
  const [part] = g.meshes[bodyNode.mesh].primitives, toRest = dequant(g, acc, g.skins[bodyNode.skin]);
  const values = acc(part.attributes.POSITION);
  const points = Array.from({ length: values.length / 3 }, (_, i) => new THREE.Vector3().fromArray(values, 3 * i).applyMatrix4(toRest));
  /** The middle of what lies between two heights, on one side. */
  const middle = (side, low, high) => {
    const xs = points.filter((p) => p.y > low && p.y < high && p.z > 0.02 && p.z < 0.23 && side * p.x > 0 && Math.abs(p.x) < (high < 1.5 ? 0.168 : 0.25)).map((p) => p.x);
    return (Math.min(...xs) + Math.max(...xs)) / 2;
  };
  const stalks = [-1, 1].map((side) => middle(side, 1.45, 1.49)), balls = [-1, 1].map((side) => middle(side, 1.58, 1.68));
  const off = { stalk: (stalks[0] + stalks[1]) / 2, ball: (balls[0] + balls[1]) / 2 };
  const mm = (v) => (1000 * v).toFixed(1);
  console.log(`${friend}: stalks at ${stalks.map(mm).join(" and ")} mm, balls at ${balls.map(mm).join(" and ")} mm, off the middle by ${mm(off.stalk)} and ${mm(off.ball)} mm`);
  if (Math.abs(off.stalk) < 0.001 && Math.abs(off.ball) < 0.001) continue;

  const unit = new THREE.Vector3().setFromMatrixScale(toRest).x, old = g.accessors[part.attributes.POSITION];
  const list = new Int16Array(4 * points.length); // four numbers apart, as graphics cards like it
  let moved = 0;
  points.forEach((p, i) => {
    const side = p.x < off.stalk ? 0 : 1, up = step(1.47, 1.6, p.y), away = Math.abs(p.x - (stalks[side] + (balls[side] - stalks[side]) * up));
    const mine = p.y > 1.52 && Math.abs(p.x) < 0.26 ? 1 : 1 - step(THICK[0], THICK[1], Math.hypot(away, Math.max(0, Math.abs(p.z - 0.09) - 0.02)));
    const share = p.y > 1.52 && (Math.abs(p.x) > 0.26 || p.z < 0) ? 0 : mine * step(FOOT[0], FOOT[1], p.y);
    if (share > 0) moved++;
    for (let k = 0; k < 3; k++) list[4 * i + k] = Math.round(32767 * (values[3 * i + k] - (k ? 0 : share * (off.stalk + (off.ball - off.stalk) * up) / unit)));
  });
  if (old.componentType !== 5122 || !old.normalized) throw new Error("Expected the points as normalized whole numbers.");
  part.attributes.POSITION = file.add(list, "VEC3", { target: 34962, normalized: true, stride: 8 });
  Object.assign(g.accessors[part.attributes.POSITION], { min: old.min, max: old.max });
  file.pack(path.join(out, `alien-${friend}-wardrobe.glb`));
  console.log(`  ${moved} points moved`);
}
