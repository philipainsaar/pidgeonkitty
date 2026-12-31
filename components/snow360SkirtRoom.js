/**
 * Room for the legs under a swinging skirt (snow360HairSway.js, setting `legs`).
 *
 * A skirt hangs on a ring of Sway_ chains, each running down along the inside of the cloth. Everything that follows
 * the legs (paws, shoes with their bows, socks, trouser legs) pushes that ring outwards from within, so a lifted knee
 * lifts the hem instead of coming through it.
 */
import * as THREE from "three";

const LEGS = [["Bone_004", "Bone_003", "Bone_002"], ["Bone_007", "Bone_006", "Bone_005"]];
const SLICE = 0.03;  // metres: one ring of points per this much leg
const ROUND = 14;    // points in a ring
const PASSES = 4;
const UP = 0.75;     // how much of a push the cloth above shares: 1 lifts it straight from the waist, 0 kinks it at the shoe
const EARLY = 0.6;   // how far below the hem a shoe begins to open it, in pieces of the chain: nothing happens at once
const BESIDE = 0.3;  // how much of a bulge the cloth beside it shares

const _p = new THREE.Vector3();
const _v = new THREE.Vector3();
const _m = new THREE.Matrix4();

/** The outermost points of both legs and of all that is worn on them, each held by its bones: [{ links: [{ bone, weight, at }], now }]. */
export function readLegs(character, isOwn, restOf) {
  const names = new Map(LEGS.flatMap((list, side) => list.map((name) => [name, side])));
  const cells = new Map();
  character.traverse((mesh) => {
    if (!mesh.isSkinnedMesh || mesh.userData.furShell || !mesh.geometry.attributes.skinIndex) return;
    for (let o = mesh; o && o !== character.parent; o = o.parent) if (!o.visible) return;
    const { bones, boneInverses } = mesh.skeleton;
    if (bones.some(isOwn)) return;
    const whose = (bone) => (names.has(bone.name) || !bone.name.startsWith("Sway_") ? bone : bone.parent || bone); // a stiff toe cap goes with its paw
    const sides = bones.map((bone) => names.get(whose(bone).name) ?? -1);
    if (!sides.some((side) => side >= 0)) return;
    const { skinIndex, skinWeight, position } = mesh.geometry.attributes;
    for (let i = 0; i < position.count; i++) {
      const share = [0, 0];
      let most = 0;
      let main = 0;
      for (let c = 0; c < 4; c++) {
        const weight = skinWeight.getComponent(i, c);
        const bone = skinIndex.getComponent(i, c);
        if (sides[bone] >= 0) share[sides[bone]] += weight;
        if (weight > most) { most = weight; main = bone; }
      }
      const side = share[0] > share[1] ? 0 : 1;
      if (share[side] < 0.5) continue;
      THREE.Mesh.prototype.getVertexPosition.call(mesh, i, _p).applyMatrix4(mesh.bindMatrix); // with its shape keys, not posed
      const held = bones.indexOf(whose(bones[main]));
      const rest = held < 0 ? null : restOf(bones[held].name);
      if (!rest) continue;
      _v.copy(_p).applyMatrix4(_m.multiplyMatrices(rest, boneInverses[held])); // metres at rest
      const x = _v.x - (side ? 0.13 : -0.13);
      const cell = `${side} ${Math.floor(_v.y / SLICE)} ${Math.floor(((Math.atan2(x, _v.z) / Math.PI + 1) / 2) * ROUND) % ROUND}`;
      const far = Math.hypot(x, _v.z);
      if ((cells.get(cell)?.far ?? 0) >= far) continue;
      const links = [];
      for (let c = 0; c < 4; c++) {
        const weight = skinWeight.getComponent(i, c);
        const bone = skinIndex.getComponent(i, c);
        if (weight > 0.02) links.push({ bone: bones[bone], weight, at: _p.clone().applyMatrix4(boneInverses[bone]) });
      }
      const total = links.reduce((sum, { weight }) => sum + weight, 0);
      for (const link of links) link.weight /= total;
      cells.set(cell, { far, links });
    }
  });
  return [...cells.values()].map(({ links }) => ({ links, now: new THREE.Vector3() }));
}

/**
 * The room in a ring of chains, given in their order around the body: [{ pos: [Vector3], size: [length of each piece],
 * gap: how far from the legs }].
 */
export function createSkirtRoom(chains) {
  const n = chains.length;
  const joints = chains[0].pos.length;
  const table = () => chains.map(() => new Float64Array(joints));
  // Everything in the skirt's own directions: height along `down`, and a flat place (a, b).
  const high = table();
  const flatA = table();
  const flatB = table();
  const moved = table();
  const was = table();
  const ways = chains.map(() => [0, 0]);
  const cut = chains.map(() => ({ i: 0, s: 0, a: 0, b: 0, near: 1, out: false }));
  const spot = { c: 0, w: 0, r: 0, far: 0, near: 1 };
  let down;
  let front;
  let side;

  function read() {
    for (let c = 0; c < n; c++) for (let i = 0; i < joints; i++) {
      const p = chains[c].pos[i];
      high[c][i] = p.dot(down);
      flatA[c][i] = p.dot(front);
      flatB[c][i] = p.dot(side);
    }
  }

  /** Finds a point in the ring at its height: between chains c and c + 1 (w), r: how far out the ring is there, far: the point, near: 1 in the skirt, less below its hem. */
  function find(p) {
    const h = p.dot(down);
    let ma = 0;
    let mb = 0;
    let out = 0;
    for (let c = 0; c < n; c++) {
      const ring = cut[c];
      let i = 0;
      while (i < joints - 2 && high[c][i + 1] < h) i++;
      const s = (h - high[c][i]) / Math.max(1e-6, high[c][i + 1] - high[c][i]);
      ring.out = s < 0 || s > 1 + EARLY;
      if (ring.out) out++;
      ring.i = i;
      ring.s = Math.min(1, Math.max(0, s));
      ring.near = s < 1 ? 1 : 1 - (s - 1) / EARLY;
      ring.a = flatA[c][i] + (flatA[c][i + 1] - flatA[c][i]) * ring.s;
      ring.b = flatB[c][i] + (flatB[c][i + 1] - flatB[c][i]) * ring.s;
      ma += ring.a / n;
      mb += ring.b / n;
    }
    if (out === n) return false;
    const pa = p.dot(front) - ma;
    const pb = p.dot(side) - mb;
    spot.far = Math.hypot(pa, pb);
    if (spot.far < 1e-6) return false;
    const angle = Math.atan2(pb, pa);
    for (let c = 0; c < n; c++) {
      const one = cut[c];
      const two = cut[(c + 1) % n];
      const from = Math.atan2(one.b - mb, one.a - ma);
      const span = around(Math.atan2(two.b - mb, two.a - ma) - from);
      const turn = around(angle - from);
      if (turn > span || span > Math.PI) continue;
      const w = turn / span;
      if ((w < 0.5 ? one : two).out) return false; // under the hem here
      spot.c = c;
      spot.w = w;
      spot.near = Math.max(0, (1 - w) * one.near + w * two.near);
      spot.r = (1 - w) * Math.hypot(one.a - ma, one.b - mb) + w * Math.hypot(two.a - ma, two.b - mb);
      return true;
    }
    return false;
  }

  /** Moves joint i of chain c outwards, away from the middle of the ring. */
  function lift(c, i, much) {
    const [a, b] = ways[c];
    chains[c].pos[i].addScaledVector(front, much * a).addScaledVector(side, much * b);
    flatA[c][i] += much * a;
    flatB[c][i] += much * b;
    moved[c][i] += much;
  }

  /** Shares a way out among the four joints around the spot; the waist stays where it is. */
  function share(way) {
    let sum = 0;
    for (const go of [false, true]) for (let k = 0; k < 2; k++) {
      const c = (spot.c + k) % n;
      const { i, s } = cut[c];
      const part = k ? spot.w : 1 - spot.w;
      for (let j = 0; j < 2; j++) {
        const held = part * (j ? s : 1 - s);
        if (i + j === 0 || held < 0.02) continue;
        if (!go) sum += held * held;
        else lift(c, i + j, Math.min(2 * way, (way * held) / sum));
      }
      if (go && !sum) return false;
    }
    return true;
  }

  /** The cloth above goes along, so that it lifts in one curve from the waist, and so does the cloth beside; then it gets its length back. */
  function settle() {
    for (let c = 0; c < n; c++) for (let i = joints - 1; i > 1; i--) {
      const want = (UP * moved[c][i] * (i - 1)) / i - moved[c][i - 1];
      if (want > 0) lift(c, i - 1, want);
    }
    for (let c = 0; c < n; c++) was[c].set(moved[c]);
    for (let c = 0; c < n; c++) for (let i = 1; i < joints; i++) {
      const want = BESIDE * Math.max(was[(c + 1) % n][i], was[(c + n - 1) % n][i]) - was[c][i];
      if (want > 0) lift(c, i, want);
    }
    for (const { pos, size } of chains) for (let i = 1; i < joints; i++) pos[i].sub(pos[i - 1]).setLength(size[i]).add(pos[i - 1]);
    for (const row of moved) row.fill(0);
  }

  return {
    /** Pushes the ring out until every point of the legs lies inside it. to: { down, front, side }, the skirt's own directions now. Returns whether anything moved. */
    clear(legs, to) {
      ({ down, front, side } = to);
      read();
      let ma = 0;
      let mb = 0;
      for (let c = 0; c < n; c++) { ma += flatA[c][0] / n; mb += flatB[c][0] / n; }
      for (let c = 0; c < n; c++) {
        const a = flatA[c][0] - ma;
        const b = flatB[c][0] - mb;
        const far = Math.hypot(a, b) || 1;
        ways[c][0] = a / far;
        ways[c][1] = b / far;
      }
      let touched = false;
      for (let pass = 0; pass < PASSES; pass++) {
        if (touched) read();
        let any = false;
        for (const leg of legs) {
          if (!find(leg.now)) continue;
          const short = (spot.far + chains[spot.c].gap - spot.r) * spot.near;
          if (short > 1e-4) any = share(short) || any;
        }
        if (!any) break;
        touched = true;
        settle();
      }
      return touched;
    },
  };
}

function around(angle) {
  const turn = angle % (2 * Math.PI);
  return turn < 0 ? turn + 2 * Math.PI : turn;
}
