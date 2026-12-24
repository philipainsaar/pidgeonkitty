/**
 * SNOW360 swinging garment parts (e.g. the Rose Ribbon twin tails).
 *
 * A garment GLB may carry extra bones the character doesn't have, named `Sway_<Chain>_<n>`
 * (n counts from the root, one unbranched chain per part). Their chain root hangs off a normal character bone (the
 * head). The clips never touch these bones: a small damped spring moves them every frame.
 *
 *   - at rest the chain keeps exactly its modelled shape
 *   - when the head moves, tilts or flips, the chain lags behind, swings and settles
 *   - swinging in towards the body is held back more than swinging out, so hair stays off the arms
 *   - a big tail (tiger, kangaroo) pushes the chain aside when it swings into it
 *
 * A chain can tune its own spring with glTF extras `snow360Sway` on its root bone (see SETTINGS).
 *
 * Framework-free: createSwayBones() while binding, attach() / update(dt) / dispose() after that.
 */
import * as THREE from "three";

export const SWAY_BONE_PREFIX = "Sway_";
export const isSwayBone = (name) => name.startsWith(SWAY_BONE_PREFIX);

const SETTINGS = Object.freeze({
  stiffness: 48,      // pull back to the modelled shape, 1/s^2 (at the root; softer towards the tip)
  tipSoftness: 0.5,   // share of that pull left at the tip
  damping: 3,         // 1/s
  boost: 2.2,         // extra kick from the head's own starts and stops (the clips move it only a little)
  gravity: 5,         // how much a tilted head lets the hair hang towards the ground
  travelDrag: 0.05,   // share of the rider's own travel the hair lags behind
  travelMax: 0.6,     // ... at most this fast (character units per second)
  maxAngle: 0.6,      // radians away from the modelled direction, per bone
  inward: 0.3,        // share of a swing towards the body that is let through
  tailRoom: 0.1,      // distance a chain keeps from the tail's surface (less where it is modelled closer)
  tailRide: 0.12,     // where the tail is modelled through the cloth: cloth up to this far from it moves along with it
  tailIn: 0.02,       // ... but at most this far towards the back
});

const STEP = 1 / 120;
const DOWN = new THREE.Vector3(0, -1, 0);
const ONE = new THREE.Vector3(1, 1, 1);

const _inv = new THREE.Matrix4();
const _head = new THREE.Matrix4();
const _moved = new THREE.Matrix4();
const _v = new THREE.Vector3();
const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _hang = new THREE.Vector3();
const _outward = new THREE.Vector3();
const _front = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _qi = new THREE.Quaternion();
const _qRest = new THREE.Quaternion();
const _qWorld = new THREE.Quaternion();
const _s = new THREE.Vector3();

const TAIL_BONE = /_Tail_/;
const TAIL_BALL = 0.06; // one ball per this much tail
const tailCache = new WeakMap(); // body geometry -> balls

/**
 * The character's tail as a row of balls: { at, r, bones: [[bone index, weight]] }, in the body mesh's bind space.
 * Read from the body mesh itself, so it fits every character's own tail.
 */
function readTail(mesh) {
  const { position, skinIndex, skinWeight } = mesh.geometry.attributes;
  if (tailCache.has(mesh.geometry)) return tailCache.get(mesh.geometry);
  const { bones, boneInverses } = mesh.skeleton;
  const isTail = bones.map((bone) => TAIL_BONE.test(bone.name));
  const root = isTail.indexOf(true);
  const points = [];
  let far = 0;
  if (root >= 0 && skinIndex && skinWeight) {
    const base = new THREE.Vector3().setFromMatrixPosition(_inv.copy(boneInverses[root]).invert());
    for (let i = 0; i < position.count; i++) {
      let share = 0;
      for (let c = 0; c < 4; c++) if (isTail[skinIndex.getComponent(i, c)]) share += skinWeight.getComponent(i, c);
      if (share <= 0.5) continue;
      const at = new THREE.Vector3().fromBufferAttribute(position, i).applyMatrix4(mesh.bindMatrix);
      const away = at.distanceTo(base);
      far = Math.max(far, away);
      points.push({ i, at, away });
    }
  }
  const slices = Array.from({ length: Math.max(1, Math.round(far / TAIL_BALL)) }, () => []);
  for (const point of points) slices[Math.min(slices.length - 1, Math.floor((point.away / far) * slices.length))].push(point);
  const balls = [];
  for (const slice of slices) {
    if (slice.length < 8) continue;
    const at = new THREE.Vector3();
    const weights = new Map();
    for (const point of slice) {
      at.addScaledVector(point.at, 1 / slice.length);
      for (let c = 0; c < 4; c++) {
        const weight = skinWeight.getComponent(point.i, c) / slice.length;
        const bone = skinIndex.getComponent(point.i, c);
        if (weight > 0) weights.set(bone, (weights.get(bone) || 0) + weight);
      }
    }
    const r = slice.reduce((sum, point) => sum + point.at.distanceTo(at), 0) / slice.length;
    const kept = [...weights].sort((a, b) => b[1] - a[1]).slice(0, 4);
    const total = kept.reduce((sum, [, weight]) => sum + weight, 0);
    balls.push({ at, r, bones: kept.map(([bone, weight]) => [bone, weight / total]) });
  }
  tailCache.set(mesh.geometry, balls);
  return balls;
}

/**
 * Make fresh copies of a garment skeleton's sway bones for one character.
 * Rest transforms come from the inverse bind matrices, so quantized GLBs work too.
 * Returns null when the garment has none; `bones` maps name -> new Bone.
 */
export function createSwayBones(sourceSkeletons, characterBones) {
  const bones = new Map();
  const chains = [];
  for (const { bones: source, boneInverses } of sourceSkeletons) {
    const indexOf = new Map(source.map((bone, index) => [bone.name, index]));
    for (const root of source) {
      if (!isSwayBone(root.name) || bones.has(root.name) || isSwayBone(root.parent?.name || "")) continue;
      const anchor = characterBones.get(root.parent?.name);
      if (!anchor || !indexOf.has(root.parent.name)) return null;
      const links = [];
      let parentCopy = null;
      for (let bone = root; bone; bone = bone.children.find((child) => isSwayBone(child.name) && indexOf.has(child.name))) {
        const copy = new THREE.Bone();
        copy.name = bone.name;
        copy.userData = { ...bone.userData };
        copy.matrix.copy(boneInverses[indexOf.get(bone.parent.name)])
          .multiply(_inv.copy(boneInverses[indexOf.get(bone.name)]).invert());
        copy.matrix.decompose(copy.position, copy.quaternion, copy.scale);
        copy.scale.copy(ONE);
        parentCopy?.add(copy);
        parentCopy = copy;
        bones.set(copy.name, copy);
        links.push(copy);
      }
      // The character's own directions at rest, seen from the anchor bone.
      const seen = (x, y, z) => new THREE.Vector3(x, y, z).transformDirection(boneInverses[indexOf.get(anchor.name)]);
      chains.push({ anchor, links, down: seen(0, -1, 0), side: seen(1, 0, 0), front: seen(0, 0, 1) });
    }
  }
  return chains.length ? { bones, chains } : null;
}

/** Per-chain overrides of SETTINGS: glTF extras `snow360Sway` (object or JSON) on the chain's root bone. */
function readSettings(root) {
  const raw = root.userData.snow360Sway;
  return typeof raw === "string" ? JSON.parse(raw) : raw;
}

/** Spring for the chains from createSwayBones. */
export function createSway(character, { chains }, options = {}) {
  const sims = chains.map(({ anchor, links, down, side, front }) => {
    // Everything below is in the anchor bone's own space.
    const rest = [];
    const matrix = new THREE.Matrix4();
    const restQ = links.map((bone) => bone.quaternion.clone());
    for (const bone of links) {
      matrix.multiply(_moved.compose(bone.position, bone.quaternion, ONE));
      rest.push(new THREE.Vector3().setFromMatrixPosition(matrix));
    }
    const tip = rest[rest.length - 1];
    return {
      anchor, links, rest, restQ, down, front, scale: 1,
      // Which way is "away from the body" for this chain: level, from the head towards its tip.
      outward: side.clone().multiplyScalar(side.dot(tip)).addScaledVector(front, front.dot(tip)).normalize(),
      behind: front.dot(tip) < 0,
      settings: { ...SETTINGS, ...options, ...readSettings(links[0]) },
      length: rest.map((point, i) => (i ? point.distanceTo(rest[i - 1]) : 0)),
      target: rest.map(() => new THREE.Vector3()),
      previous: rest.map(() => new THREE.Vector3()),
      speed: rest.map(() => new THREE.Vector3()),
      goal: rest.map(() => new THREE.Vector3()),
      pos: rest.map(() => new THREE.Vector3()),
      vel: rest.map(() => new THREE.Vector3()),
      held: rest.map(() => new THREE.Vector3()),
    };
  });
  const lastWorld = new THREE.Matrix4();
  let started = false;
  let tail = null; // read on the first update, when the character is complete

  /** The tail's balls, and how close to each one every chain sits as modelled. */
  function findTail() {
    tail = [];
    let body = null;
    character.traverse((object) => {
      if (object.isSkinnedMesh && object.name.startsWith("QuadMesh") && (!body || object.geometry.attributes.position.count > body.geometry.attributes.position.count)) body = object;
    });
    if (!body) return;
    const { bones, boneInverses } = body.skeleton;
    for (const ball of readTail(body)) {
      tail.push({
        links: ball.bones.map(([bone, weight]) => ({ bone: bones[bone], weight, at: ball.at.clone().applyMatrix4(boneInverses[bone]) })),
        r: ball.r, now: new THREE.Vector3(), before: new THREE.Vector3(), at: new THREE.Vector3(),
      });
    }
    let through = false;
    for (const sim of sims) {
      const anchor = bones.findIndex((bone) => bone.name === sim.anchor.name);
      sim.room = [];
      sim.ride = [];
      if (anchor < 0) continue;
      const size = _s.setFromMatrixScale(boneInverses[anchor]).x;
      for (let i = 1; i < sim.rest.length; i++) {
        let near = null;
        readTail(body).forEach((ball) => {
          const gap = _a.copy(ball.at).applyMatrix4(boneInverses[anchor]).distanceTo(sim.rest[i]) / size - ball.r;
          if (!near || gap < near.gap) near = { ball, gap };
        });
        if (!near) continue;
        through ||= near.gap < 0;
        near.share = Math.min(1, Math.max(0, 1 - near.gap / sim.settings.tailRide));
        _a.copy(sim.rest[i]).applyMatrix4(_moved.copy(boneInverses[anchor]).invert());
        near.links = near.ball.bones.map(([bone, weight]) => ({ bone: bones[bone], weight, at: _a.clone().applyMatrix4(boneInverses[bone]) }));
        sim.ride[i] = near;
      }
      readTail(body).forEach((ball, b) => {
        _a.copy(ball.at).applyMatrix4(boneInverses[anchor]);
        const keep = ball.r * size + sim.settings.tailRoom * size;
        for (let i = 1; i < sim.rest.length; i++) {
          for (const along of [0.5, 1]) {
            const modelled = _v.lerpVectors(sim.rest[i - 1], sim.rest[i], along).distanceTo(_a);
            sim.room.push({ ball: tail[b], i, along, keep: Math.min(keep, modelled) });
          }
        }
      });
    }
    // Cloth or hair with the tail through it rides on the tail, the rest makes room for it.
    for (const sim of sims) {
      if (!through) sim.ride = [];
      else sim.room = sim.room.filter(({ i }) => !sim.ride[i]?.share);
    }
  }

  /** Where a point of the skin is now (needs _inv). */
  function place(links, out) {
    out.set(0, 0, 0);
    for (const { bone, weight, at } of links) {
      bone.updateWorldMatrix(true, false);
      out.addScaledVector(_v.copy(at).applyMatrix4(bone.matrixWorld), weight);
    }
    return out.applyMatrix4(_inv);
  }

  /** Push a chain out of the tail, never further than it is modelled. */
  function clearTail(sim) {
    for (const { ball, i, along, keep } of sim.room) {
      _v.lerpVectors(sim.pos[i - 1], sim.pos[i], along).sub(ball.at);
      const gap = _v.length();
      if (gap < keep * sim.scale && gap > 1e-6) sim.pos[i].addScaledVector(_v, (keep * sim.scale - gap) / gap / along);
    }
  }

  function step(sim, h, mix, hang, outward, front) {
    const { pos, vel, goal, length, scale, settings } = sim;
    const n = pos.length;
    for (let i = 0; i < n; i++) goal[i].lerpVectors(sim.previous[i], sim.target[i], mix);
    pos[0].copy(goal[0]);
    const damp = Math.exp(-settings.damping * h);
    for (let i = 1; i < n; i++) {
      const t = (i - 1) / Math.max(1, n - 2);
      const pull = settings.stiffness * (1 - (1 - settings.tipSoftness) * t);
      _a.copy(pos[i]);
      vel[i].addScaledVector(_v.copy(goal[i]).sub(pos[i]), pull * h).addScaledVector(hang, h).multiplyScalar(damp);
      pos[i].addScaledVector(vel[i], h);

      // Hold back the part of the swing that heads for the body (sideways in, or forwards).
      _v.copy(pos[i]).sub(goal[i]);
      const held = (1 - settings.inward) * Math.min(1, h * 60);
      const into = _v.dot(outward);
      const ahead = _v.dot(front);
      if (into < 0) pos[i].addScaledVector(outward, -into * held);
      if (sim.behind && ahead > 0) pos[i].addScaledVector(front, -ahead * held);

      // Cloth at the tail goes where the tail goes, without a swing of its own.
      const share = sim.ride?.[i]?.share || 0;
      if (share) pos[i].lerp(goal[i], share);

      // Keep the bone's length and stay within reach of the modelled direction.
      _v.copy(pos[i]).sub(pos[i - 1]).normalize();
      _b.copy(goal[i]).sub(goal[i - 1]).normalize();
      const angle = _b.angleTo(_v);
      if (angle > settings.maxAngle) {
        _q.setFromUnitVectors(_b, _v);
        _v.copy(_b).applyQuaternion(_qi.identity().slerp(_q, settings.maxAngle / angle));
      }
      pos[i].copy(pos[i - 1]).addScaledVector(_v, length[i] * scale);
      vel[i].copy(pos[i]).sub(_a).divideScalar(h);
    }
    if (!sim.room?.length) return;
    for (const ball of tail) ball.at.lerpVectors(ball.before, ball.now, mix);
    for (let i = 1; i < n; i++) sim.held[i].copy(pos[i]);
    for (let pass = 0; pass < 2; pass++) {
      clearTail(sim);
      for (let i = 1; i < n; i++) pos[i].sub(pos[i - 1]).setLength(length[i] * scale).add(pos[i - 1]);
    }
    for (let i = 1; i < n; i++) vel[i].addScaledVector(_v.copy(pos[i]).sub(sim.held[i]), 1 / h);
  }

  return {
    attach() { for (const { anchor, links } of sims) anchor.add(links[0]); },
    /** Snap back to the modelled shape (after a teleport). */
    reset() { started = false; },
    update(dt = 1 / 60) {
      if (!tail) findTail();
      const time = Math.min(Math.max(dt, 0), 0.1);
      const steps = Math.max(1, Math.ceil(time / STEP - 1e-6));
      const h = time / steps;
      character.updateWorldMatrix(true, false);
      _inv.copy(character.matrixWorld).invert();
      // What standing still in the world looks like from the character: the hair is dragged along a little less.
      _moved.copy(_inv).multiply(lastWorld);
      const wasStarted = started;
      for (const ball of tail) {
        ball.before.copy(ball.now);
        place(ball.links, ball.now);
        if (!wasStarted) ball.before.copy(ball.now);
      }
      for (const sim of sims) {
        sim.anchor.updateWorldMatrix(true, false);
        _head.copy(_inv).multiply(sim.anchor.matrixWorld);
        _head.decompose(_a, _q, _s);
        sim.scale = _s.x;
        _front.copy(sim.front).applyQuaternion(_q);
        for (let i = 0; i < sim.rest.length; i++) {
          sim.previous[i].copy(sim.target[i]);
          sim.target[i].copy(sim.rest[i]).applyMatrix4(_head);
          const ride = sim.ride?.[i];
          if (ride?.share) {
            // Along with the tail, but not far forwards into the back.
            place(ride.links, _b).sub(sim.target[i]).multiplyScalar(ride.share);
            const ahead = sim.behind ? _b.dot(_front) - sim.settings.tailIn : 0;
            sim.target[i].add(ahead > 0 ? _b.addScaledVector(_front, -ahead) : _b);
          }
          if (!wasStarted) {
            sim.previous[i].copy(sim.target[i]);
            sim.pos[i].copy(sim.target[i]);
            sim.vel[i].set(0, 0, 0);
            sim.speed[i].set(0, 0, 0);
          } else if (time > 0) {
            _b.copy(sim.target[i]).sub(sim.previous[i]).divideScalar(time);
            sim.vel[i].addScaledVector(_v.copy(sim.speed[i]).sub(_b).clampLength(0, 8 * time), sim.settings.boost);
            sim.speed[i].copy(_b);
          }
        }
        if (h > 0) {
          // The modelled shape already hangs straight down for an upright head: only the difference pulls.
          _hang.copy(DOWN).transformDirection(_inv)
            .sub(_v.copy(sim.down).applyQuaternion(_q)).multiplyScalar(sim.settings.gravity);
          _outward.copy(sim.outward).applyQuaternion(_q);
          _front.copy(sim.front).applyQuaternion(_q);
          for (let i = 1; i < sim.pos.length && wasStarted; i++) {
            _v.copy(sim.pos[i]).applyMatrix4(_moved).sub(sim.pos[i]);
            if (_v.length() < 1) sim.pos[i].add(_v.multiplyScalar(sim.settings.travelDrag).clampLength(0, sim.settings.travelMax * time));
          }
          for (let k = 1; k <= steps; k++) step(sim, h, k / steps, _hang, _outward, _front);
        }
        // Turn each bone so it points at the next joint.
        _head.decompose(_a, _qWorld, _s);
        for (let i = 0; i < sim.links.length - 1; i++) {
          _qRest.copy(_qWorld).multiply(sim.restQ[i]);
          _qi.copy(_qRest).invert();
          _a.copy(sim.links[i + 1].position).normalize();
          _b.copy(sim.pos[i + 1]).sub(sim.pos[i]).applyQuaternion(_qi).normalize();
          _q.setFromUnitVectors(_a, _b);
          sim.links[i].quaternion.copy(sim.restQ[i]).multiply(_q);
          _qWorld.copy(_qRest).multiply(_q);
        }
      }
      lastWorld.copy(character.matrixWorld);
      started = true;
    },
    dispose() { for (const { links } of sims) links[0].removeFromParent(); },
  };
}
