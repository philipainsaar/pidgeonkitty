/**
 * Soft ears: the friends were made with ears that are one with the head. Each ear gets a bone of its own here, so it can fold over
 * (snow360SnowFold.js). A point on the ear, or on anything worn over it, gives the head's share of its weight to that bone, from
 * nothing at the root of the ear to all of it a little further out. As long as an ear bone rests nothing changes.
 *
 * Places are rest space as the heads were modelled (metres, feet at the origin, +z is the face), for the right ear (x > 0); the left
 * one is its mirror image. snow360HeadShape.js takes them to the round heads.
 */
import { Bone, Matrix4, Quaternion, Vector3 } from "three";
import { onHeadShape } from "./snow360HeadShape.js";

export const EAR_BONES = ["Ear_L", "Ear_R"];
const TIP = "_Tip";        // each has a second one for its outer half, so the tip gives way first and the ear bends softly
const HEAD = "Bone_015";
const HEADS = new Set([HEAD, "Bone_014"]);

// inner, outer: where the ear leaves the head; tip: its far end; out: which way it lies when folded (0 = straight ahead, 1 = to the side);
// round: how far it reaches beyond both ends of its root; thick: how high above the snow its middle lies; apart: a piece of its own that
// stands in the head, so the head under it stays where it is (earPieces)
const EARS = {
  "alien-cat":      { inner: [0.16, 1.36], outer: [0.43, 1.22], tip: [0.35, 1.458], out: 0.5 },
  "alien-bear":     { inner: [0.17, 1.33], outer: [0.41, 1.17], tip: [0.37, 1.46],  out: 0.5 },
  "alien-lamb":     { inner: [0.41, 1.235], outer: [0.40, 1.09], tip: [0.66, 0.96], out: 0.8, round: 0.12, thick: 0.06, apart: true },
  "alien-tiger":    { inner: [0.19, 1.38], outer: [0.43, 1.19], tip: [0.46, 1.54],  out: 0.55, apart: true },
  "alien-kangaroo": { inner: [0.20, 1.36], outer: [0.44, 1.18], tip: [0.52, 1.84],  out: 0.6, thick: 0.06, apart: true },
  "alien-koala":    { inner: [0.27, 1.37], outer: [0.43, 1.09], tip: [0.78, 1.40],  out: 0.8, round: 0.28, thick: 0.09, apart: true },
};
const Z = 0.04;          // the middle of an ear's thickness
const BEND = 0.09;       // the ear bends over this much of its length; the back of one that is a piece of its own does so inside the
                         // head, or it would come through the inner side when the ear folds to the back
const OWN = [0.06, 0.16]; // ... and begins this deep in the head, over this much, as it is cupped: a shorter bend would tear its rim open
const CURL = [0.3, 0.75]; // between these shares of its length the ear goes over to the bone of the tip
const OVER = 0.06;       // what is worn begins to follow such an ear only here, as the head next to its root stays

const ss = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const made = new Map();

/** [left, right] ear of a friend on its round head: { bone, root, tip, out }, or [] without ears. */
export function earsOf(friend) {
  if (!EARS[friend]) return [];
  if (!made.has(friend)) {
    const { inner, outer, tip, out, round = 0.1, thick = 0.035, apart = false } = EARS[friend];
    made.set(friend, EAR_BONES.map((bone, right) => {
      const k = right ? 1 : -1, at = ([x, y]) => new Vector3(...onHeadShape(friend, [k * x, y, Z]));
      const [a, b, far] = [inner, outer, tip].map(at), root = a.clone().lerp(b, 0.5);
      // Slanted axes: `u` runs along the root from its inner end, `s` out to the tip.
      const cx = b.x - a.x, cy = b.y - a.y, wide = Math.hypot(cx, cy), ex = far.x - root.x, ey = far.y - root.y, long = Math.hypot(ex, ey), turn = (cx * ey - cy * ex) / (wide * long);
      return { bone, root, tip: far, out, round, thick, apart, k, long, wide, a, c: [cx / wide, cy / wide], e: [ex / long, ey / long], turn };
    }));
  }
  return made.get(friend);
}

/** For a friend whose ears are pieces of their own: 1 for each point of the welded body (`p`, `tri`) that belongs to one of them. null = the ears are one with the head. */
export function earPieces(friend, { p, tri }) {
  if (!EARS[friend]?.apart) return null;
  const up = Uint32Array.from({ length: p.length / 3 }, (_, i) => i);
  const top = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
  for (let t = 0; t < tri.length; t += 3) for (const i of [tri[t + 1], tri[t + 2]]) up[top(i)] = top(tri[t]);
  const own = new Set(earsOf(friend).map(({ tip }) => {
    let best = Infinity, at = 0;
    for (let i = 0; i < up.length; i++) { const d = Math.hypot(p[3 * i] - tip.x, p[3 * i + 1] - tip.y, p[3 * i + 2] - tip.z); if (d < best) { best = d; at = i; } }
    return top(at);
  }));
  return Uint8Array.from(up, (_, i) => (own.has(top(i)) ? 1 : 0));
}

/** How far out on this ear a place is: 0 at its root, 1 where only the tip moves it. */
const outer = ({ a, c, turn, long }, x, y) => ss(CURL[0] * long, CURL[1] * long, (c[0] * (y - a.y) - c[1] * (x - a.x)) / turn);

/** How much of a place moves with this ear, 0 to 1. */
function shareOf({ a, c, e, turn, wide, round, apart }, x, y, z, own) {
  const px = x - a.x, py = y - a.y, s = (c[0] * py - c[1] * px) / turn, u = (px * e[1] - py * e[0]) / turn;
  if (own) { // the lobes beside the head go along as well
    const from = BEND * (ss(Z - 0.07, Z + 0.02, z) - 1) - OWN[0];
    return Math.max(ss(from, from + OWN[1], s), ss(0.02, 0.08, Math.max(-u, u - wide)));
  }
  const from = apart ? OVER : 0;
  if (s <= from) return 0;
  return ss(from, from + BEND, s) * ss(-round - 0.08, -round, u) * (1 - ss(wide + round, wide + round + 0.08, u)) * ss(-0.27, -0.17, z) * (1 - ss(0.24, 0.34, z));
}

/** `list` ([[bone, weight], ...] of a point at rest at x, y, z on the round head) with the ears' share taken from the head's; `own` = it belongs to an ear that is a piece of its own. */
export function withEars(friend, list, x, y, z, own = false) {
  if (y < 0.8) return list;
  const ear = earsOf(friend)[x > 0 ? 1 : 0], bend = ear ? outer(ear, x, y) : 0;
  const share = ear ? shareOf(ear, x, y, z, own) : 0;
  if (share <= 0) return list;
  const out = [];
  let taken = 0;
  for (const [bone, w] of list) {
    if (!HEADS.has(bone)) { out.push([bone, w]); continue; }
    taken += w * share;
    if (share < 1) out.push([bone, w * (1 - share)]);
  }
  if (taken && bend < 1) out.push([ear.bone, taken * (1 - bend)]);
  if (taken && bend > 0) out.push([ear.bone + TIP, taken * bend]);
  if (out.length <= 4) return out;
  out.sort((p, q) => q[1] - p[1]).length = 4;
  const sum = out.reduce((all, [, w]) => all + w, 0);
  return out.map(([bone, w]) => [bone, w / sum]);
}

/** Puts the ear bones on a character and returns `info` ({ bones, bind }) with them in it. */
export function addEarBones(friend, bones, info) {
  const ears = earsOf(friend), head = bones.get(HEAD);
  if (!ears.length || !head) return info;
  const bind = { ...info.bind }, back = new Matrix4().fromArray(info.bind[HEAD]).invert(), size = new Vector3();
  for (const { bone: name, root, tip } of ears) {
    const bone = new Bone(), place = new Matrix4().setPosition(root);
    bone.name = name;
    back.clone().multiply(place).decompose(bone.position, bone.quaternion, size);
    bone.userData.rest = bone.quaternion.clone();
    head.add(bone);
    bones.set(name, bone);
    bind[name] = place.toArray();
    const end = new Bone(), middle = tip.clone().sub(root).multiplyScalar(0.5);
    end.name = name + TIP;
    end.position.copy(middle);
    bone.add(end);
    bones.set(end.name, end);
    bind[end.name] = place.clone().setPosition(root.clone().add(middle)).toArray();
  }
  return { ...info, bones: [...info.bones, ...EAR_BONES, ...EAR_BONES.map((name) => name + TIP)], bind };
}

/** The turn that brings an ear pointing `from`, its inner side looking to `front`, to point `to` with its inner side looking to `face` as well as it can. */
export function earTurn(from, front, to, face) {
  const basis = (y, z) => { const x = new Vector3().crossVectors(y, z).normalize(); return new Matrix4().makeBasis(x, y, new Vector3().crossVectors(x, y)); };
  return new Quaternion().setFromRotationMatrix(basis(to, face).multiply(basis(from, front).transpose()));
}

/** The turn, in rest space, that lays an ear on the head: `way` 1 = to the front with its inner side up, -1 = to the back; `lift` = height of the tip over the root. */
export function foldedEar({ e, k, long, out }, way, lift) {
  const up = Math.min(0.9, Math.max(-0.9, lift / long)), level = Math.sqrt(1 - up * up);
  const to = new Vector3(k * out, 0, way * Math.sqrt(1 - out * out)).multiplyScalar(level).setY(up);
  return earTurn(new Vector3(e[0], e[1], 0), new Vector3(0, 0, 1), to, new Vector3(0, -way, 0));
}
