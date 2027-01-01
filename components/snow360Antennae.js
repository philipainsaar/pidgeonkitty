/**
 * Where the antennae are and how they bend. The friends were made with two bones in each: one deep inside the head, one near the ball.
 * Those two say how a move and the spring turn it (snow360AntennaSpring.js), but skin that hangs on two joints crumples when it folds
 * over. So each stalk gets a row of small bones of its own along its true middle, and all of it (and of a hat or bow around it) follows
 * them. snow360SoftBend.js lays them in one round curve that begins where the stalk comes out: out of the head, or out of the hat worn
 * over it. Everything below that place stays still, everything above it keeps its length.
 *
 * Places are rest space on the round heads (metres, feet at the origin, +z is the face); left (x < 0) comes first.
 */
import { Bone, Matrix4, Vector3 } from "three";
import { onHeadShape } from "./snow360HeadShape.js";
import { stalkRise } from "./snow360LegField.js";

const FEET = [[-0.133, 1.329, 0.127], [0.138, 1.322, 0.124]]; // the bones, the same in all friends
const BALL = [0.157, 1.645, 0.126], LOW_BALL = [0.127, 1.65, 0.127]; // the middle of the ball as modelled, right side
const LOW = new Set(["alien-cat", "alien-bear", "alien-lamb"]);
const LEAST = 0.11;          // the bend is at least so far above the bone
// at: the middle of each stalk just above the head (right side); half: half its thickness; out: where it leaves a pointed head;
// folded: how far to the side and how far up its ball points when it lies on the back of the head, so that it rests there, clear of the ears
const STALKS = {
  "alien-cat":      { at: [0.096, 1.43, 0.072],  half: 0.053, folded: [0.2, -0.5] },
  "alien-bear":     { at: [0.088, 1.43, 0.062],  half: 0.053, folded: [0.12, -0.5] },
  "alien-lamb":     { at: [0.088, 1.43, 0.062],  half: 0.053, folded: [0.12, -0.5] },
  "alien-tiger":    { at: [0.132, 1.487, 0.089], half: 0.043, folded: [0.12, -0.45] },
  "alien-kangaroo": { at: [0.138, 1.45, 0.1],    half: 0.041, folded: [0.12, -0.7] },
  "alien-koala":    { at: [0.132, 1.44, 0.089],  half: 0.042, folded: [0.35, -0.55] },
  "alien-penguin":  { at: [0.136, 1.517, 0.089], half: 0.045, folded: [0.6, -0.7], out: 0.18 },
};
const JOINTS = 7;
const DEEP = 0.05; // the first one is so far inside the head
/** The bones of the stalks, [left, right], from the head to the ball. The last one carries the ball. */
export const STALK_BONES = ["L", "R"].map((side) => Array.from({ length: JOINTS }, (_, i) => `Stalk_${side}_${i + 1}`));
const STEP = 0.02;
const BESIDE = [0.005, 0.035], ABOVE = [1.42, 1.47]; // low down, skin this far beside a stalk belongs to the head (or the ear) and stays there; higher up all of it is antenna
const HEAD = "Bone_015", ANTENNA = /^ACATX_Antenna_([LR])_/;

const ss = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const made = new Map();

/** [left, right] antenna of a friend: { foot, up (its direction), long (to the middle of the ball), size (half the ball), out (where it leaves the bare head), aside and lie (which way its ball points when it lies on the head) }, measured from the foot;
 *  and its true middle: { root, way (its direction), half (its thickness), ball (how far the middle of the ball is), from, step (where its bones begin, and how far apart they are) }, measured from `root`. */
export function antennaeOf(friend) {
  if (!made.has(friend)) {
    const low = LOW.has(friend), ball = low ? LOW_BALL : BALL;
    made.set(friend, FEET.map((at, i) => {
      const k = i ? 1 : -1, foot = new Vector3(...at), up = new Vector3(...onHeadShape(friend, [k * ball[0], ball[1], ball[2]])).sub(foot), long = up.length();
      const skin = onHeadShape(friend, [k * 0.137, 1.36, 0.125])[1] - at[1];
      const size = low ? 0.09 : 0.08, out = STALKS[friend].out ?? Math.max(LEAST, skin + 0.01), { at: [x, y, z], half, folded: [aside, lie] } = STALKS[friend];
      const root = new Vector3(k * x, y, z), way = up.clone().add(foot).sub(root), far = way.length();
      way.divideScalar(far);
      const from = (foot.y + out - y) / way.y - DEEP;
      return { foot, up: up.divideScalar(long), long, size, out, aside, lie, root, way, half, ball: far, from, step: (far - 0.75 * size - from) / JOINTS };
    }));
  }
  return made.get(friend);
}

/** How far up each stalk is wrapped by what is worn: there it comes out. `skin` = the body (makeSkin), `covered` = coverage() by all clothes. */
export function stalksOut(friend, skin, covered) {
  return antennaeOf(friend).map(({ foot, long, size, out }, i) => {
    const most = long - size - 0.02, all = [], hit = [];
    for (let j = 0; j < covered.length; j++) {
      if (skin.feeler[j] < 0.5 || (skin.p[3 * j] < 0) !== !i) continue;
      const k = Math.floor((skin.p[3 * j + 1] - foot.y) / STEP);
      all[k] = (all[k] || 0) + 1;
      if (covered[j] < Infinity) hit[k] = (hit[k] || 0) + 1;
    }
    let k = Math.floor(out / STEP);
    while ((k + 1) * STEP < most && all[k] && (hit[k] || 0) / all[k] >= 0.5) k++;
    return Math.min(most, Math.max(out, k * STEP + 0.01));
  });
}

/** Puts the bones of the stalks on a character and returns `info` ({ bones, bind }) with them in it. */
export function addStalkBones(friend, bones, info) {
  const head = bones.get("ACATX_Antenna_L_Base")?.parent; // the same as for the two old bones
  if (!STALKS[friend] || !info.bind[head?.name]) return info;
  const bind = { ...info.bind }, back = new Matrix4().fromArray(info.bind[head.name]).invert(), size = new Vector3();
  antennaeOf(friend).forEach(({ root, way, from, step }, i) => STALK_BONES[i].forEach((name, j) => {
    const bone = new Bone(), place = new Matrix4().setPosition(way.clone().multiplyScalar(from + step * (j + 1)).add(root));
    bone.name = name;
    back.clone().multiply(place).decompose(bone.position, bone.quaternion, size);
    head.add(bone);
    bones.set(name, bone);
    bind[name] = place.toArray();
  }));
  return { ...info, bones: [...info.bones, ...STALK_BONES.flat()], bind };
}

/** `list` ([[bone, weight], ...] of a point at rest at x, y, z) with the share of an antenna spread over the bones of its stalk. What is below them belongs to the head. */
export function withAntennae(friend, list, x, y, z) {
  let far = 0;
  for (const [bone, w] of list) if (ANTENNA.test(bone)) far += w;
  if (!far || !STALKS[friend]) return list;
  const side = list.some(([bone]) => ANTENNA.exec(bone)?.[1] === "L") ? 0 : 1, { root, way, half, from, step } = antennaeOf(friend)[side];
  // The rule for all skin (snow360LegField.js) fades the root of a stalk into the head. Here the bones themselves begin softly.
  const px = x - root.x, py = y - root.y, pz = z - root.z, along = px * way.x + py * way.y + pz * way.z;
  const beside = Math.sqrt(Math.max(0, px * px + py * py + pz * pz - along * along)) - half, own = 1 - ss(...BESIDE, beside) * (1 - ss(...ABOVE, y));
  const whole = own * Math.min(1, far / Math.max(0.01, stalkRise(y))), others = far < 0.99 ? (1 - whole) / (1 - far) : 0;
  const at = Math.min(JOINTS, Math.max(0, (along - from) / step)), low = Math.floor(at);
  const kept = new Map();
  const add = (bone, w) => { if (w > 1e-4) kept.set(bone, (kept.get(bone) || 0) + w); };
  for (const [bone, w] of list) if (!ANTENNA.test(bone)) add(bone, w * others);
  if (!others) add(HEAD, 1 - whole);
  add(low ? STALK_BONES[side][low - 1] : HEAD, whole * (1 - at + low));
  if (at > low) add(STALK_BONES[side][low], whole * (at - low));
  const top = [...kept].sort((a, b) => b[1] - a[1]).slice(0, 4), sum = top.reduce((all, [, w]) => all + w, 0);
  return top.map(([bone, w]) => [bone, w / sum]);
}
