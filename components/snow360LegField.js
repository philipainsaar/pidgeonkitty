/**
 * One leg/hip weight rule for the plush body AND everything worn on it.
 *
 * The auto-rigged weights are lopsided (one thigh drives a flank up to the armpit, the other
 * barely moves its own leg, the shins move nothing), and every garment inherited them. This
 * rule replaces only the torso/leg share of a vertex, from its rest position alone. Because
 * body and clothes read the same smooth field, they move together. Head, antenna, tail and Sway_
 * weights are kept exactly, and so is what the arm gets; it is only spread over the three bones of the arm.
 *
 * Rest space: SmartRigArmature, glTF axes (+Y up, +Z the character's front), metres.
 */
import { ARM_CHAINS } from "./snow360ArmChains.js";

export const TORSO = ["Bone_000", "Bone_001", "Bone_002", "Bone_003", "Bone_004", "Bone_005",
  "Bone_006", "Bone_007", "Bone_008", "Bone_009", "Bone_010"];
const TORSO_SET = new Set(TORSO);
const CHEST = ["Bone_008", "Bone_009", "Bone_010"];
const HEADS = ["Bone_015", "Bone_014"], NAPE = 0.22, NAPE_Z = [-0.2, 0.1];
// x < 0 is Bone_004/003/002, x > 0 is Bone_007/006/005
const SIDE = { neg: ["Bone_004", "Bone_003", "Bone_002"], pos: ["Bone_007", "Bone_006", "Bone_005"] };

const ss = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

/**
 * Shares of a pure torso point: { bone: weight } summing to 1 ("chest" is split by the caller).
 * `loose` = how far cloth hangs away from the skin (metres): a flared hem blends widely from one leg to the other and
 * leans half on the hips, so it neither tears into steps nor dips when the knees bend. `hang` 0..1 = hangs from the shoulders (capes): no legs at all.
 */
export function legField(x, y, loose = 0, hang = 0) {
  const chest = ss(0.34, 0.62, y);
  const leg = 1 - ss(0.12, 0.40, y);
  const lower = 1 - ss(0.07, 0.24, y);                     // knee at y 0.155
  const foot = 1 - ss(0.02, 0.15, y);                      // ankle at y 0.05, sole locked
  // Fade straight from one leg to the other. Giving the middle to the hips instead looks fine on skin
  // but pulls a skirt's hem up in a V, because the hem spans the gap between the legs.
  const width = 0.03 + 0.11 * ss(0.14, 0.26, y) + 2.5 * Math.min(0.2, loose), calm = 0.5 * ss(0.02, 0.10, loose), off = hang * ss(0.02, 0.10, loose);           // legs are separate below the crotch (y 0.17)
  const pos = ss(-width, width, x), out = { chest, Bone_001: 1 - chest - leg };
  for (const [[thigh, shin, paw], share] of [[SIDE.neg, 1 - pos], [SIDE.pos, pos]]) {
    const low = lower, all = leg * share * (1 - off); out.Bone_001 += leg * share * off;
    out.Bone_001 += all * (1 - low) * calm;
    out[thigh] = all * (1 - low) * (1 - calm); out[shin] = all * low * (1 - foot); out[paw] = all * low * foot;
  }
  return out;
}

// The seat around the tail goes with the hips like the tail itself: with the legs it was drawn away from under the tail, which
// left a deep fold there.
const TAIL = [0, 0.34, -0.24];
function aroundTail(x, y, z, loose) {
  return z === undefined ? 0 : (1 - ss(0.12, 0.28, Math.hypot(x - TAIL[0], y - TAIL[1], z - TAIL[2]))) * (1 - ss(0.02, 0.1, loose));
}

// Ears, skull and hats also carry stray antenna weight, so a swinging antenna dents them. Below the antenna
// balls only the stalk follows it, and its root stays fixed to the head: the bend is spread over y 1.37 - 1.47.
// The stalks stand at |x| .087-.137, z .07-.10 depending on the character; one zone covers all six.
/** How much of a stalk follows its antenna at this height. */
export const stalkRise = (y) => ss(1.37, 1.47, y);
function stalkShare(x, y, z) {
  if (z === undefined || y > 1.47) return 1;
  return stalkRise(y) * (1 - ss(0.075, 0.12, Math.hypot(x - (x < 0 ? -0.112 : 0.122), z - 0.088)));
}

// The arms were made with everything on the shoulder bone. Their share is spread along the arm, from the shoulder over the elbow to
// the paw, so an arm can bend softly. As long as the three bones move as one (all moves but the clap) nothing changes.
const ARMS = ARM_CHAINS.map((chain, right) => { const k = right ? 1 : -1; return { chain, from: [0.35 * k, 0.564, 0.1], way: [0.791 * k, -0.561, 0.246] }; });
/** Shares of shoulder, elbow and paw at a place on one arm. Where the arm grows out of the body (`share` < 1) all stays with the shoulder. */
function armField({ from, way }, x, y, z, share) {
  const along = (x - from[0]) * way[0] + (y - from[1]) * way[1] + (z - from[2]) * way[2], elbow = ss(0.03, 0.14, along) * ss(0.6, 0.95, share), paw = ss(0.1, 0.22, along);
  return [1 - elbow, elbow * (1 - paw), elbow * paw];
}
function bendable(x, y, z, out) {
  for (const arm of ARMS) {
    let share = 0;
    for (const bone of arm.chain) { share += out.get(bone) || 0; out.delete(bone); }
    if (share > 0) armField(arm, x, y, z, share).forEach((part, i) => { if (part > 0) out.set(arm.chain[i], share * part); });
  }
}
/** A point follows four bones at most. The bones of the chest always move as one, so they share a place first. */
export function fewer(out) {
  if (out.size > 4) { const [first, ...rest] = CHEST.filter((bone) => out.has(bone)); for (const bone of rest) { out.set(first, out.get(first) + out.get(bone)); out.delete(bone); } }
  return out;
}

/** New [[bone, weight] x up to 4] for a vertex at rest (x, y, z) with its old [[bone, weight], ...]. */
export function reweight(x, y, old, z, loose = 0, hang = 0) {
  let torso = 0, chestOld = 0; const out = new Map(), chest = {};
  for (const [bone, w] of old) {
    if (w <= 0) continue;
    if (TORSO_SET.has(bone)) { torso += w; if (CHEST.includes(bone)) { chest[bone] = (chest[bone] || 0) + w; chestOld += w; } }
    else if (bone.startsWith("ACATX_Antenna")) {
      const keep = stalkShare(x, y, z);
      out.set(bone, (out.get(bone) || 0) + w * keep); if (keep < 1) out.set("Bone_015", (out.get("Bone_015") || 0) + w * (1 - keep));
    } else out.set(bone, (out.get(bone) || 0) + w);
  }
  if (torso > 0) {
    // The nape of the neck stays with the back. It was tied to the head by half, so that a friend looking up drew it in and left a
    // shelf there. It changes over slowly: a sharp fold would swallow collars and straps. The front of the neck stays as it was.
    let head = 0; for (const bone of HEADS) head += out.get(bone) || 0;
    if (head > 0 && head < 1) { const nape = NAPE * (1 - ss(...NAPE_Z, z ?? 0)), keep = Math.max(0, (head - nape) / (1 - nape)) / head; for (const bone of HEADS) if (out.has(bone)) out.set(bone, out.get(bone) * keep); torso += head * (1 - keep); }
    // The root of a tail belongs to the hips: a long tail must not be tied to the feet it hangs behind.
    // Its root stays still as well (trousers and dresses rest on it); the swing starts a little further out.
    let tail = 0; for (const [bone, w] of out) if (bone.startsWith("ACATX_Tail")) tail += w;
    const field = legField(x, y, loose, hang), part = tail / (tail + torso), hips = Math.max(ss(0, 0.3, part), aroundTail(x, y, z, loose));
    if (tail > 0) { const keep = ss(0.05, 0.5, part); for (const [bone, w] of out) if (bone.startsWith("ACATX_Tail")) out.set(bone, w * keep); torso += tail * (1 - keep); }
    if (hips > 0) for (const bone of [...SIDE.neg, ...SIDE.pos]) { field.Bone_001 += field[bone] * hips; field[bone] *= 1 - hips; }
    for (const [bone, w] of Object.entries(field)) {
      if (w <= 0) continue;
      if (bone !== "chest") { out.set(bone, (out.get(bone) || 0) + w * torso); continue; }
      if (chestOld > 0.05) for (const [b, c] of Object.entries(chest)) out.set(b, (out.get(b) || 0) + w * torso * c / chestOld);
      else out.set("Bone_010", (out.get("Bone_010") || 0) + w * torso);
    }
  }
  if (z !== undefined) bendable(x, y, z, out);
  const top = [...fewer(out)].sort((a, b) => b[1] - a[1]).slice(0, 4);
  const sum = top.reduce((a, b) => a + b[1], 0) || 1;
  return top.map(([b, w]) => [b, w / sum]);
}
