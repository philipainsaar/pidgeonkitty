// Where the Golden Heart Belt, the Golden Maiden Arm Guards and the Golden Maiden Cape can make room for clothes under them: each part is one morph.
// golden_maiden.mjs builds the morphs with it, measure_room.mjs measures the clothes with it.
import { V, smooth } from "./soft_shapes.mjs";

const C = 0.2, quarter = (c) => Math.max(0, c) ** 2; // the four quarters of a circle blend into each other and add up to 1
export const BELT_PARTS = ["WaistFront_Room", "WaistSide_Room", "WaistBack_Room", "HipsFront_Room", "HipsSide_Room", "HipsBack_Room"];
/** How much a point round the body belongs to each part. */
export function beltShares(p) {
  const x = p.x - C, r = Math.hypot(x, p.z) || 1, c = x / r, high = smooth(0.535, 0.6, p.y), round = [quarter(c), 1 - c * c, quarter(-c)];
  return [...round.map((v) => v * high), ...round.map((v) => v * (1 - high))];
}
export const beltWay = (p) => V(p.x - C, 0, p.z).normalize();

export const ARM_PARTS = ["ArmOut_Room", "ArmFront_Room", "ArmIn_Room", "ArmBack_Room", "WristOut_Room", "WristFront_Room", "WristIn_Room", "WristBack_Room"];
/** The forearm: a = the elbow, d = towards the paw, out = away from the body, front = square to both. */
export function armFrame(body, side) {
  const a = body.bone(side > 0 ? "Bone_013" : "Bone_018"), d = body.bone(side > 0 ? "Bone_011" : "Bone_016").sub(a).normalize(), x = V(1, 0, 0).addScaledVector(d, -d.x).normalize(), z = x.clone().cross(d);
  const out = V(0, 0.55, side * 0.8); out.addScaledVector(d, -out.dot(d)).normalize(); const front = V(1, 0, 0).addScaledVector(d, -d.x); front.addScaledVector(out, -front.dot(out)).normalize();
  return { side, a, d, x, z, out, front };
}
/** Room that the guards already have over the skin at t along the forearm. */
armFrame.spare = (t) => 0.004 + 0.03 * smooth(0.14, 0.09, t);
export function armShares(m, p) {
  const v = p.clone().sub(m.a), t = v.dot(m.d); v.addScaledVector(m.d, -t); const r = v.length() || 1, o = v.dot(m.out) / r, f = v.dot(m.front) / r, high = 1 - smooth(0.09, 0.225, t), round = [quarter(o), quarter(f), quarter(-o), quarter(-f)];
  return [...round.map((x) => x * high), ...round.map((x) => x * (1 - high))];
}
export const armWay = (m, p) => { const v = p.clone().sub(m.a); return v.addScaledVector(m.d, -v.dot(m.d)).normalize(); };

// The Golden Maiden Cape: the short cape round the shoulders (front, corner, side, back corner, back), its soft collar, and the top of the long cape.
export const CAPE_PARTS = ["CapeFront_Room", "CapeCorner_Room", "CapeSide_Room", "CapeRear_Room", "CapeBack_Room", "CapeCollarSide_Room", "CapeCollarBack_Room", "CapeLong_Room"];
const TURNS = [0, 45, 95, 140, 180];
/** How much a point of the cape belongs to each part. It only depends on the place, so everything that lies on or under the cape there moves along. */
export function capeShares(p) {
  const a = (Math.abs(Math.atan2(p.z, p.x - C)) * 180) / Math.PI, front = 0.05 * smooth(32, 10, a), neck = smooth(0.925 + front, 0.975 + front, p.y); // the brooch moves with the front
  const round = TURNS.map((t, i) => (a <= t ? (i ? smooth(TURNS[i - 1], t, a) : 1) : i < 4 ? smooth(TURNS[i + 1], t, a) : 1)), back = smooth(0.8, 0.88, p.y), high = [1, 1, 1 - smooth(95, 120, a) * smooth(0.82, 0.74, p.y), back, back];
  return [...round.map((v, i) => v * high[i] * (1 - neck)), neck * smooth(8, 65, a) * smooth(180, 110, a), neck * smooth(110, 180, a), smooth(112, 138, a) * smooth(0.915, 0.86, p.y) * smooth(0.46, 0.64, p.y)];
}
// The Bubblegum Tied Hoodie: round the waist (the knot in front, sides, back), the ends of its sleeves in front, what hangs behind, and the place over the tail.
export const HOODIE_PARTS = ["HoodieKnot_Room", "HoodieSide_Room", "HoodieBack_Room", "HoodieSleeves_Room", "HoodieHem_Room", "HoodieTail_Room"];
/** Which way a point of the hoodie goes with each part, times how much it belongs to it. */
export function hoodieMoves(p) {
  const way = beltWay(p), a = Math.abs(Math.atan2(p.z, p.x - C)), low = smooth(0.54, 0.4, p.y), front = smooth(1.05, 0.55, a), back = smooth(1.75, 2.45, a), tail = 1.2 * Math.exp(-(((Math.PI - a) / 0.5) ** 2) - ((p.y - 0.36) / 0.14) ** 2);
  return [front * (1 - low), (1 - front - back) * (1 - low), back * (1 - low), front * low, (1 - front) * low, tail > 0.02 ? tail : 0].map((k) => way.clone().multiplyScalar(k));
}
/** Away from the body, and a little upwards over the shoulders. */
export const capeWay = (p) => { const x = p.x - C, r = Math.hypot(x, p.z) || 1, side = 1 - (x / r) ** 2; return V(x / r, 0.12 + 0.45 * side * smooth(0.78, 0.9, p.y), p.z / r).normalize(); };
