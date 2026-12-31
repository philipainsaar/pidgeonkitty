/**
 * Ears and antennae bend when something touches them: the snow in a headstand or a roll, or something low that the friend goes under.
 * They always keep their full length. Each turns where it comes out of the head (or of the hat), just far enough that nothing of it
 * goes through. The tip of an ear gives way first; an antenna bends in one round curve. Let go, they ease back up.
 *
 * The stalks of the antennae are always laid here, also when nothing touches them: snow360Antennae.js says why.
 *
 *   character.userData.snow360Above = [Box3, ...]   low things over the way, in the world: a branch, a beam, a doorway
 *
 * Used by createSnowPlay() in snow360SnowFold.js, which knows where the snow is. Works on the bones, on top of the playing move.
 */
import { Matrix4, Quaternion, Vector3 } from "three";
import { antennaeOf, STALK_BONES } from "./snow360Antennae.js";
import { earTurn, earsOf, foldedEar } from "./snow360Ears.js";

// How the snow presses the head (snow360SnowFold.js).
export const SOFT = 0.1;    // metres above the snow where the pressing begins
export const ROUND = 0.05;  // near the middle things are pressed straight down, further out than this they fold outwards

const CURL = 0.7;       // radians the tip of an ear is ahead, half way down
const RELAX = 7;        // 1/s: how fast they come up again
const GIVE = 12;        // ... and at most give way
const TURN = 11;        // radians/s: faster than that would be a flick
const RIM = 0.05;       // half as thick as the sides of an ear, metres
// Where the curve of an antenna begins (so far inside the head or hat) and the way it has: all of the stalk while it swings, but a short
// one near the head when it has to fold over, so that it lies down.
const DEEP = [0.02, 0.045], WIDE = 0.12, LEAST = 0.09;
const LIFT = 0.06;      // on the snow the whole antenna may move up into the pressed head by this
const STEPS = 16;
const FRONT = new Vector3(0, 0, 1), UP = new Vector3(0, 1, 0), NONE = new Quaternion();
const ss = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Whether the line from a to b passes nearer than `r` to a box. */
function hits({ min, max }, a, b, r) {
  let from = 0, to = 1;
  for (const c of ["x", "y", "z"]) {
    const way = b[c] - a[c], low = min[c] - r - a[c], high = max[c] + r - a[c];
    if (Math.abs(way) < 1e-9) { if (low > 0 || high < 0) return false; continue; }
    const p = low / way, q = high / way;
    from = Math.max(from, Math.min(p, q));
    to = Math.min(to, Math.max(p, q));
    if (from > to) return false;
  }
  return true;
}

/** The smallest bend from 0 to 1 that is free. With `before` (the last one) it comes from there and goes back at most by `ease`. */
export function leastBend(free, before = null, ease = 0) {
  const between = (yes, no) => { for (let i = 0; i < 7; i++) { const half = (yes + no) / 2; if (free(half)) yes = half; else no = half; } return yes; };
  if (before !== null && free(before)) {
    const goal = Math.max(0, before - ease);
    for (let last = before; last > goal;) {
      const next = Math.max(goal, last - 1 / STEPS);
      if (!free(next)) return between(last, next);
      last = next;
    }
    return goal;
  }
  const start = before ?? 0;
  if (before === null && free(0)) return 0;
  for (let last = start; last < 1;) {
    const next = Math.min(1, last + 1 / STEPS);
    if (free(next)) return between(next, last);
    last = next;
  }
  return 1;
}

/** `standing(bone)` = how a bone is turned in the character, now at rest. null = nothing soft on this friend. */
export function createSoftBend(character, friend, bones, standing) {
  const parts = [];
  /** `turn(share)` in the world comes from `aim`; root, middle and end are where the part begins, bends once more and ends. */
  const add = (bone, tip, more) => {
    if (!bone || !tip) return;
    const parent = standing(bone.parent, new Quaternion()), own = standing(bone, new Quaternion());
    parts.push({ bone, tip, still: parent.invert(), rest: bone.quaternion.clone(), at: bone.position.clone(), tipRest: tip.quaternion.clone(), own: own.invert(),
      wasTurn: new Quaternion(), wasAt: new Vector3(), wasTip: new Quaternion(), before: null, last: null, ...more });
  };
  antennaeOf(friend).forEach((one, i) => {
    const side = i ? "R" : "L", base = bones[`ACATX_Antenna_${side}_Base`], tip = bones[`ACATX_Antenna_${side}_Tip`], row = STALK_BONES[i].map((name) => bones[name]);
    if (!row.every(Boolean)) return;
    // In the space of the head: its direction, and where its line begins.
    const rests = row.map((joint) => joint.quaternion.clone()), way = one.way.clone().applyQuaternion(rests[0]), start = row[0].position.clone().addScaledVector(way, -one.from - one.step);
    add(base, tip, { antenna: one, i, k: i ? 1 : -1, size: one.size, thick: one.size, low: 0.045, row, rests, way, start,
      line: [...row, null].map(() => new Vector3()), turns: row.map(() => new Quaternion()), world: [...row, null].map(() => new Vector3()) });
  });
  for (const ear of earsOf(friend)) add(bones[ear.bone], bones[`${ear.bone}_Tip`], { ear, k: ear.k, size: ear.thick + 0.02, thick: ear.thick, low: ear.thick });
  if (!parts.length) return null;

  const scale = new Vector3(), world = new Quaternion(), body = new Quaternion(), turn = new Quaternion(), curl = new Quaternion(), now = new Quaternion(), q = new Quaternion();
  const v = new Vector3(), root = new Vector3(), middle = new Vector3(), end = new Vector3(), up = new Vector3(), face = new Vector3(), side = new Vector3(), aim = new Vector3(), axis = new Vector3();
  const along = new Vector3(), first = new Vector3(), second = new Vector3(), inner = new Vector3(), back = new Matrix4(), edge = new Vector3(), rim = new Vector3();
  const lean = new Quaternion(), leant = new Quaternion(), away = new Vector3(), shift = new Vector3(), part = new Quaternion();
  let moved = false;

  function undo() {
    if (moved) for (const one of parts) if (one.ear) { one.bone.quaternion.copy(one.wasTurn); one.bone.position.copy(one.wasAt); one.tip.quaternion.copy(one.wasTip); }
    moved = false;
  }

  /**
   * snow: null or { way: 1 | -1, much: 0..1, high(point) -> metres above the snow, from: the middle of the friend, slope, normal,
   *                 late: null or { share, fold }: how much of an ear's bend goes by the pose instead, and that bend }
   * above: null or [Box3]; held: { free, outs }; dt: seconds since the last frame, null = no memory
   */
  function bend({ snow = null, above = null, held = null, dt = null }) {
    undo();
    let parent = null;
    for (const one of parts) {
      const { bone, tip } = one;
      const out = one.antenna ? (one.antenna.foot.y + (held?.outs?.[one.i] ?? one.antenna.out) - one.antenna.root.y) / one.antenna.way.y : 0; // where it comes out, on its own line
      let turned = bone.quaternion;
      if (one.antenna) { // how the move and the spring turn its ball
        turned = lean.copy(bone.quaternion).multiply(tip.quaternion).multiply(q.copy(one.tipRest).invert()).multiply(v4.copy(one.rest).invert());
        const free = held?.free?.[one.i] ?? 1;
        if (free < 1) lean.copy(q.copy(NONE).slerp(lean, free));
        away.set(0, 0, 0);
      } else { one.wasTurn.copy(bone.quaternion); one.wasAt.copy(bone.position); one.wasTip.copy(tip.quaternion); }
      if (snow || above || one.before > 0) {
        if (bone.parent !== parent) {
          parent = bone.parent;
          parent.updateWorldMatrix(true, false);
          parent.matrixWorld.decompose(v, world, scale);
          back.copy(parent.matrixWorld).invert();
        }
        body.copy(world).multiply(one.still); // from rest space to the world
        if (one.antenna) root.copy(one.start).addScaledVector(one.way, out).applyMatrix4(parent.matrixWorld);
        else { root.copy(bone.position).applyMatrix4(parent.matrixWorld); now.copy(world).multiply(bone.quaternion); }
        const touched = reach(one, out, snow, above ?? [], dt);
        if (touched && one.antenna) { lean.copy(leant); away.copy(shift).applyQuaternion(v4.copy(world).invert()).divide(scale); }
        else if (touched) {
          bone.position.copy(root).applyMatrix4(back);
          q.copy(turn).multiply(now);               // the bone in the world
          tip.quaternion.premultiply(v4.copy(q).invert().multiply(curl).multiply(q));
          bone.quaternion.copy(world).invert().multiply(q);
        }
        if (dt) {
          if (one.last) turned.copy(q.copy(one.last).rotateTowards(turned, TURN * dt));
          one.last = touched || one.last?.angleTo(turned) > 1e-3 ? (one.last ?? new Quaternion()).copy(turned) : null;
        }
      } else if (dt) one.before = one.last = null;
      if (one.antenna) {
        curve(one, lean, out);
        one.row.forEach((joint, j) => { joint.position.copy(one.line[j]).add(away); joint.quaternion.copy(one.turns[j]).multiply(one.rests[j]); });
      }
    }
    moved = true;
  }
  const v4 = new Quaternion(), goal = new Quaternion(), posed = new Quaternion();

  /**
   * The middle line of a stalk whose ball is turned by `lean`, in the space of the head: `line` = where its bones are and, last, the
   * middle of the ball; `turns` = how they are turned. A little lean bends all of it, most near the head; when it
   * folds over it bends evenly in a short arch.
   */
  function curve({ antenna: { from, step, ball }, way, start, line, turns }, lean, out) {
    const angle = 2 * Math.acos(Math.min(1, Math.abs(lean.w))), even = ss(0.4, 1.1, angle), fold = ss(0.5, 2, angle);
    const begin = out - DEEP[0] - (DEEP[1] - DEEP[0]) * fold, long = Math.max(LEAST, from + step * turns.length - begin), wide = long + (Math.min(long, WIDE) - long) * fold;
    const share = (at) => { const u = Math.min(1, Math.max(0, (at - begin) / wide)), soft = 1 - (1 - u) ** 2; return soft + (u - soft) * even; };
    v.copy(start).addScaledVector(way, from);
    let at = from;
    turns.forEach((turn, j) => {
      for (let half = 0; half < 2; half++, at += step / 2) v.addScaledVector(axis2.copy(way).applyQuaternion(part.copy(NONE).slerp(lean, share(at + step / 4))), step / 2);
      line[j].copy(v);
      turn.copy(NONE).slerp(lean, share(at));
    });
    line[turns.length].copy(v).addScaledVector(axis2.copy(way).applyQuaternion(turns.at(-1)), ball - at);
  }
  const axis2 = new Vector3();

  /** Works out `root`, `turn` and `curl` in the world, for an antenna `leant` (its lean in the head's space) and `shift` (where it moves to, in the world). false = nothing touches it. */
  function reach(one, out, snow, above, dt) {
    const { ear, antenna, k, size, thick, low } = one, metre = scale.y;
    if (antenna) {
      along.copy(one.way).applyQuaternion(lean).applyQuaternion(world);
      shift.copy(root); // where it was
    } else {
      along.set(ear.e[0], ear.e[1], 0).applyQuaternion(body);
      first.subVectors(ear.tip, ear.root).applyQuaternion(body).multiplyScalar(0.5 * metre);
      second.copy(first);
      edge.set(ear.c[0], ear.c[1], 0).applyQuaternion(body).multiplyScalar(0.4 * ear.wide * metre);
      inner.copy(FRONT).applyQuaternion(body);
    }
    up.copy(UP).applyQuaternion(body); face.copy(FRONT).applyQuaternion(body); side.set(k, 0, 0).applyQuaternion(body);
    const long = antenna ? antenna.ball - out : (first.length() + second.length()) / metre;
    let lift = 0;
    if (snow) {
      const high = snow.high(root);
      if (high > long + thick + 0.05 && !(one.before > 0) && !snow.late?.share) { if (dt) one.before = 0; return false; }
      if (high < low + SOFT) { // the head is pressed flat here: the root moves out with it, and stays on top of the snow
        const deep = (low + SOFT * Math.exp((high - low) / SOFT - 1) - high) * snow.much;
        v.set(root.x - snow.from.x, 0, root.z - snow.from.z).divideScalar(metre);
        v.divideScalar(v.length() + ROUND);
        root.addScaledVector(v.setY(1 + snow.slope.x * v.x + snow.slope.y * v.z), deep * metre);
        lift = deep;
      }
      // Along the snow, the way it points already, and to the front, or to the back.
      // The more the head is upside down, the more: an ear that only touches it from the side is just pushed up.
      const { normal, way } = snow, over = ss(0, 0.8, -up.dot(normal));
      const wide = ear ? ear.out : way > 0 ? 0.6 : 0.35 + 0.35 * ss(-0.1, 0.3, face.dot(normal)); // they come out sideways from under the head
      aim.copy(face).multiplyScalar(way * Math.sqrt(1 - wide * wide)).addScaledVector(side, wide);
      aim.addScaledVector(normal, -aim.dot(normal)).multiplyScalar((ear ? 1.5 : 0.8) * over);
      aim.add(along).addScaledVector(normal, -along.dot(normal));
      // Straight down on the snow it could go any way: then towards the top of the head.
      aim.addScaledVector(v.copy(up).addScaledVector(normal, -up.dot(normal)), 1 - over);
      if (aim.lengthSq() < 1e-6) aim.copy(side);
      const rise = Math.min(0.8, Math.max(0, (thick + 0.01 - snow.high(root)) / long) + (ear ? 0.02 : 0.06));
      aim.normalize().multiplyScalar(Math.sqrt(1 - rise * rise)).addScaledVector(normal, rise);
      if (ear) goal.copy(earTurn(along, inner, aim, v.copy(normal).multiplyScalar(way).lerp(inner, 1 - over)));
    } else if (ear) {
      goal.copy(body).multiply(foldedEar(ear, -1, 0.1 * ear.long)).multiply(posed.copy(body).invert());
      aim.copy(along).applyQuaternion(goal);
    } else aim.copy(face).multiplyScalar(-1).addScaledVector(side, antenna.aside).addScaledVector(up, antenna.lie).normalize();
    axis.crossVectors(along, aim);
    const sine = axis.length(), angle = Math.atan2(sine, along.dot(aim));
    if (sine < 1e-6) axis.copy(side); else axis.divideScalar(sine);

    if (antenna) shift.subVectors(root, shift);
    const { world: spots, line } = one, steady = shift.clone();
    const poseStalk = (share) => {
      leant.copy(world).invert().multiply(turn.setFromAxisAngle(axis, share * angle)).multiply(world).multiply(lean);
      curve(one, leant, out);
      spots.forEach((spot, j) => spot.copy(line[j]).applyMatrix4(one.bone.parent.matrixWorld).add(steady));
      shift.copy(steady);
      if (!snow) return;
      let short = thick - snow.high(spots.at(-1));
      for (let j = 0; j < line.length - 1; j++) if (antenna.from + antenna.step * (j + 1) > out - 0.02) short = Math.max(short, 0.8 * antenna.half - snow.high(spots[j]));
      if (short <= 0) return;
      v.copy(snow.normal).multiplyScalar(Math.min(short, LIFT * share) * metre);
      shift.add(v);
      for (const spot of spots) spot.add(v);
    };
    const freeStalk = (share) => {
      poseStalk(share);
      const last = spots.length - 1, from = spots.findIndex((_, j) => antenna.from + antenna.step * (j + 1) > out - 0.01);
      if (snow) {
        if (snow.high(spots[last]) < thick - 0.005) return false;
        for (let j = from; j < last; j++) if (snow.high(spots[j]) < 0.8 * antenna.half - 0.005) return false;
        return true;
      }
      for (const box of above) {
        if (hits(box, spots[last - 1], spots[last], size * metre)) return false;
        for (let j = from; j < last; j++) if (hits(box, j === from ? root : spots[j - 1], spots[j], 0.8 * antenna.half * metre)) return false;
      }
      return true;
    };
    const pose = (share) => {
      if (antenna) { poseStalk(share); return; }
      turn.copy(NONE).slerp(goal, share);
      curl.setFromAxisAngle(axis, CURL * Math.sin(Math.PI * share) * Math.min(1, angle));
      middle.copy(first).applyQuaternion(turn).add(root);
      end.copy(second).applyQuaternion(turn).applyQuaternion(curl).add(middle);
    };
    const free = (share) => {
      if (antenna) return freeStalk(share);
      pose(share);
      if (snow) {
        if (snow.high(end) < thick || snow.high(middle) < Math.min(thick, 0.04)) return false;
        for (const s of [-1, 1]) if (snow.high(v.copy(edge).multiplyScalar(s).applyQuaternion(turn).applyQuaternion(curl).add(middle).lerp(end, 0.4)) < 0.6 * thick) return false;
        return true;
      }
      for (const box of above) {
        if (hits(box, root, middle, size * metre) || hits(box, middle, end, size * metre)) return false;
        for (const s of [-1, 1]) { // along both sides of the ear
          v.copy(edge).multiplyScalar(s * (1.25 + 1.5 * ear.round)).applyQuaternion(turn);
          rim.copy(v).applyQuaternion(curl).multiplyScalar(0.6).add(end);
          if (hits(box, v.add(middle), rim, RIM * metre)) return false;
        }
      }
      return true;
    };
    // Without a step in time: this pose alone, or (paused) just as it was.
    let share = dt === 0 && one.before !== null ? one.before : leastBend(free, dt ? one.before : null, RELAX * dt);
    if (dt && one.before !== null) share = Math.min(share, one.before + GIVE * dt);
    if (dt) one.before = share;
    share *= snow ? snow.much : 1;
    pose(share);
    if (ear && snow?.late?.share && (snow.late.fold > 0 || share > 0)) { // rolling over the back of the head: the snow presses it, it comes up with the pose
      goal.copy(body).multiply(foldedEar(ear, -1, 0)).multiply(posed.copy(body).invert());
      turn.slerp(posed.copy(NONE).slerp(goal, snow.late.fold), snow.late.share);
      curl.slerp(NONE, snow.late.share);
      return true;
    }
    return share > 0 || lift > 0;
  }

  return { bend, undo, forget() { for (const one of parts) one.before = one.last = null; } };
}
