/**
 * Bouncy antennae: the two balls lag behind when the friend turns, flop forwards on a landing and wobble until they
 * are still again. Runs live on top of every move, with the real movement of the ride in it. Hats and bows that hold
 * an antenna still do so: they take their share out of the skin weights.
 *
 * Call undo() before the mixer writes the next pose and follow(dt) once the friend stands in its place for this frame.
 */
import { Quaternion, Vector3 } from "three";

const STIFFNESS = 330;     // 1/s^2: about three wobbles per second
const DAMPING = 4.6;       // 1/s: still again after about a second
// How much of a push the balls feel: { much, calm }. Pushes well below `calm` (stalk lengths / s^2) hardly count, so the
// friend rides over bumpy snow with quiet antennae and they save their big wobble for turns, take-offs and landings.
const ALONG = { much: 0.9, calm: 45 };   // the way through the world, level: turns, crashes
const UPDOWN = { much: 0.9, calm: 350 }; // ... and up or down: the snow is bumpy all the time
const BODY = { much: 0.7, calm: 330 };   // the head's own movement: the plush body rocks while riding
const NOD = 0.7;           // share of a landing or jump that turns into a nod forwards and outwards
const MAX_BEND = 0.42;     // radians
const MAX_OUT = 0.15;      // ... and outwards, where the kangaroo's ears are
const MAX_STRETCH = 0.16;  // share of the stalk's length
const MAX_KICK = 26;       // largest pull, stalk lengths per second
const STEP = 1 / 120;

const _q = new Quaternion();
const _s = new Vector3();
const _v = new Vector3();
const _w = new Vector3();
const _axis = new Vector3();
const _foot = new Vector3();

/** Adds the change of speed in _v to `out`, the way a ball feels it: the other way round. */
function feel(out, time, { much, calm }) {
  const push = (_v.length() / time) ** 2;
  out.addScaledVector(_v, (-much * push) / (push + calm * calm));
}

/** Soft limit: small values stay as they are, large ones never pass `max`. */
const soft = (value, max) => max * Math.tanh(value / max);

export function createAntennaSpring(character) {
  const bones = {};
  character.traverse((object) => { if (object.isBone) bones[object.name] = object; });
  const sides = ["L", "R"].map((side) => ({ base: bones[`ACATX_Antenna_${side}_Base`], tip: bones[`ACATX_Antenna_${side}_Tip`] }));
  if (sides.some(({ base, tip }) => !base || !tip || !base.parent || base.parent !== sides[0].base.parent || !tip.position.lengthSq())) return null;
  const head = sides[0].base.parent;

  // Everything below is in the head bone's own space, in stalk lengths.
  const apart = new Vector3().subVectors(sides[0].base.position, sides[1].base.position).normalize();
  const antennae = sides.map(({ base, tip }, i) => {
    const stalk = tip.position.clone().applyQuaternion(base.quaternion);
    const length = stalk.length();
    const up = stalk.clone().divideScalar(length);
    const outward = apart.clone().multiplyScalar(i ? -1 : 1);
    outward.addScaledVector(up, -outward.dot(up)).normalize();
    const forward = new Vector3().crossVectors(sides[1].base.position.clone().sub(sides[0].base.position), up).normalize();
    return {
      base, tip, length, up, outward,
      ball: base.position.clone().add(stalk),
      nod: forward.multiplyScalar(0.95).addScaledVector(outward, 0.3).normalize(),
      pace: i ? 1.07 : 0.94, // never quite in step
      place: new Vector3(), speed: new Vector3(),
      push: new Vector3(),
      off: new Vector3(), vel: new Vector3(),
      q0: new Quaternion(), t0: new Quaternion(), p0: new Vector3(),
    };
  });
  const path = { place: new Vector3(), now: new Vector3(), speed: new Vector3(), jolt: new Vector3() };
  let frames = 0; // places known so far: a speed needs two, a kick needs three
  let applied = false;

  function undo() {
    if (!applied) return;
    for (const one of antennae) {
      one.base.quaternion.copy(one.q0);
      one.tip.quaternion.copy(one.t0);
      one.tip.position.copy(one.p0);
    }
    applied = false;
  }

  function reset() {
    undo();
    frames = 0;
    for (const { off, vel } of antennae) { off.set(0, 0, 0); vel.set(0, 0, 0); }
  }

  function swing(one, dt) {
    const steps = Math.max(1, Math.ceil(dt / STEP - 1e-6));
    const h = dt / steps;
    const damp = Math.exp(-DAMPING * h);
    const pull = STIFFNESS * one.pace * one.pace * h;
    for (let i = 0; i < steps; i++) {
      one.vel.addScaledVector(one.off, -pull).multiplyScalar(damp);
      one.off.addScaledVector(one.vel, h);
    }
  }

  function apply(one) {
    const { base, tip, off, up } = one;
    one.q0.copy(base.quaternion);
    one.t0.copy(tip.quaternion);
    one.p0.copy(tip.position);
    const along = off.dot(up);
    _v.copy(off).addScaledVector(up, -along);
    const out = off.dot(one.outward);
    if (out > 0) _v.addScaledVector(one.outward, soft(out, MAX_OUT) - out);
    const side = _v.length();
    if (side > 1e-5) {
      const bend = soft(side, MAX_BEND);
      _axis.crossVectors(up, _v).normalize();
      // The stalk bends at its foot, the ball leans a little further.
      _w.copy(_axis).applyQuaternion(_q.copy(base.quaternion).invert());
      base.quaternion.premultiply(_q.setFromAxisAngle(_axis, bend));
      tip.quaternion.premultiply(_q.setFromAxisAngle(_w, bend * 0.5));
    }
    tip.position.multiplyScalar(1 + soft(along, MAX_STRETCH));
  }

  /** `dt` 0 keeps the antennae as they are (a paused pose). */
  function follow(dt) {
    undo();
    const time = Math.min(Math.max(dt || 0, 0), 0.1);
    if (time > 0) {
      head.updateWorldMatrix(true, false);
      head.matrixWorld.decompose(_v, _q, _s);
      _q.invert();
      const size = Math.abs(_s.x) || 1;
      _foot.setFromMatrixPosition(character.matrixWorld);
      path.now.subVectors(_foot, path.place).divideScalar(time);
      path.place.copy(_foot);
      path.jolt.subVectors(path.now, path.speed);
      path.speed.copy(path.now);
      for (const one of antennae) {
        const scale = 1 / (size * one.length); // everything the ball feels is in stalk lengths
        _v.copy(one.ball).applyMatrix4(head.matrixWorld).sub(_foot);
        _w.subVectors(_v, one.place).multiplyScalar(scale / time);
        one.place.copy(_v);
        if (frames >= 2) {
          one.push.set(0, 0, 0);
          _v.subVectors(_w, one.speed);
          feel(one.push, time, BODY);
          _v.set(path.jolt.x, 0, path.jolt.z).multiplyScalar(scale);
          feel(one.push, time, ALONG);
          _v.set(0, path.jolt.y * scale, 0);
          feel(one.push, time, UPDOWN);
          one.push.applyQuaternion(_q);
          const along = one.push.dot(one.up);
          one.push.addScaledVector(one.nod, -along * NOD);
          one.vel.add(one.push).clampLength(0, MAX_KICK);
        }
        one.speed.copy(_w);
        swing(one, time);
      }
      frames = Math.min(2, frames + 1);
    }
    for (const one of antennae) apply(one);
    applied = true;
  }

  return { undo, follow, reset, antennae };
}
