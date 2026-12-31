/**
 * SNOW360 held items (Style Studio slot "held").
 *
 * A held-item GLB is a plain (unskinned) model whose root node `HeldItem_<Item>` sits at the grip
 * point and carries `extras.snow360Held` (JSON):
 *   { heldItem, pawBone: "Bone_013", orientBone: "Bone_000", pawRest: [x,y,z], balloon? }
 * The item is NOT skinned to the paw, so it doesn't swing around with the arm:
 *   - position: follows the right paw centre (pawRest carried by the last bone of the arm that begins with pawBone)
 *   - rotation: the upright, relaxed look of the idle pose, carried only by the hips
 *     (orientBone), so whole-body moves like flips still take it along
 *   - balloon: floats up on a damped spring above the paw (world up), and the string
 *     is stretched from the paw to the knot every frame.
 *   - arm lift: when a long item (e.g. the lantern) would reach below the feet, the arm
 *     (pawBone) is swung up sideways just enough to keep the item's lowest point above the
 *     ground (the character's origin), eased in and out so it doesn't snap.
 *
 * Framework-free: call attachHeldItem(character, gltfScene) once, then held.update(dt)
 * every frame AFTER the AnimationMixer update, and held.dispose() when unequipped.
 */
import * as THREE from "three";
import { ARM_CHAINS } from "./snow360ArmChains.js";
import { withMetalShine } from "./snow360MetalShine.js";
import { foldOnSnow, withSnowFold } from "./snow360SnowFold.js";

const _m = new THREE.Matrix4();
const _m2 = new THREE.Matrix4();
const _p = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _s = new THREE.Vector3();
const _v = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);

export function readHeldConfig(gltfScene) {
  let root = null;
  gltfScene.traverse((o) => {
    if (!root && o.userData?.snow360Held) root = o;
  });
  if (!root) return null;
  const raw = root.userData.snow360Held;
  return { root, config: typeof raw === "string" ? JSON.parse(raw) : raw };
}

/** Vertices of `mesh` weighted (> 0.25) to bone `index`. */
function countWeightedVertices(mesh, index) {
  const si = mesh.geometry.attributes.skinIndex;
  const sw = mesh.geometry.attributes.skinWeight;
  if (!si || !sw) return 0;
  let count = 0;
  for (let v = 0; v < si.count; v++) {
    for (let k = 0; k < si.itemSize; k++) {
      if (si.getComponent(v, k) === index && sw.getComponent(v, k) > 0.25) { count++; break; }
    }
  }
  return count;
}

/**
 * The character's skinned body mesh whose skeleton has the given bones: the one with the most
 * vertices weighted to the first bone (the paw). Wardrobe meshes inside the character GLB
 * (boots etc.) can have more vertices than the body, and their skins carry different
 * inverse bind matrices for bones they aren't weighted to, so vertex count alone picks wrong.
 * Gloves are weighted to the paw too, so wardrobe meshes (tagged `wardrobeSlot`) and bound
 * garment GLBs (`SNOW360_Garment_*` groups) are skipped while any other candidate exists.
 */
function isWardrobeMesh(object, character) {
  for (let o = object; o && o !== character; o = o.parent) {
    if (o.userData?.wardrobeSlot || o.name?.startsWith("SNOW360_Garment_")) return true;
  }
  return false;
}

function findSkinnedBody(character, boneNames) {
  return findSkinnedBodyAmong(character, boneNames, (o) => !isWardrobeMesh(o, character))
    || findSkinnedBodyAmong(character, boneNames, () => true);
}

function findSkinnedBodyAmong(character, boneNames, accept) {
  let best = null;
  let bestScore = -1;
  character.traverse((o) => {
    if (!o.isSkinnedMesh || !o.skeleton || !accept(o)) return;
    const names = o.skeleton.bones.map((b) => b.name);
    if (!boneNames.every((n) => names.includes(n))) return;
    const score = countWeightedVertices(o, names.indexOf(boneNames[0]));
    if (score > bestScore || (score === bestScore
      && o.geometry.attributes.position.count > best.geometry.attributes.position.count)) {
      best = o;
      bestScore = score;
    }
  });
  return best;
}

/** Rest (unanimated) local matrix of each root bone, keyed by bone; see rememberRestPose. */
const restRootMatrices = new WeakMap();

/**
 * Remember the character's rest pose (its root bones' local transforms). Call it as soon as the
 * character clone exists, before its AnimationMixer runs (Snow360SkinnedWardrobe does this while
 * rendering). Bones already remembered are kept, so later calls are cheap and harmless.
 */
export function rememberRestPose(character) {
  character?.traverse((o) => {
    if (o.isBone && !o.parent?.isBone && !restRootMatrices.has(o)) {
      restRootMatrices.set(o, new THREE.Matrix4().compose(o.position, o.quaternion, o.scale));
    }
  });
}

/**
 * Matrix from the body mesh's geometry space to character rest space.
 * They differ when the GLB is quantized (KHR_mesh_quantization, e.g. glTF-Transform / gltfpack):
 * the dequantization scale and offset are folded into the skin's inverse bind matrices, so a
 * point given in character rest space (pawRest) must go through the skin, not just the node.
 * Every bone gives the same matrix (restWorld_i * inverseBind_i); the root bone is used because
 * its rest transform is the only one that isn't implied by the inverse bind matrices.
 */
function geometryToCharacter(character, mesh, boneIndex) {
  const sk = mesh.skeleton;
  let root = sk.bones[boneIndex];
  while (root.parent?.isBone) root = root.parent;
  let index = sk.bones.indexOf(root);
  if (index < 0) { root = sk.bones[boneIndex]; index = boneIndex; }
  character.updateWorldMatrix(true, true);
  const rootRest = restRootMatrices.get(root) || root.matrix; // fallback: current pose
  const parentWorld = root.parent ? root.parent.matrixWorld : new THREE.Matrix4();
  return new THREE.Matrix4()
    .copy(character.matrixWorld).invert()
    .multiply(parentWorld)
    .multiply(rootRest)
    .multiply(sk.boneInverses[index])
    .multiply(mesh.bindMatrix);
}

/** World matrix that moves bind-pose points exactly the way skinning moves them for one bone. */
function boneDeformWorld(mesh, index, target) {
  const sk = mesh.skeleton;
  return target
    .copy(mesh.matrixWorld)
    .multiply(mesh.bindMatrixInverse)
    .multiply(sk.bones[index].matrixWorld)
    .multiply(sk.boneInverses[index])
    .multiply(mesh.bindMatrix);
}

function setWorld(object, worldMatrix) {
  object.parent.updateWorldMatrix(true, false);
  _m2.copy(object.parent.matrixWorld).invert().multiply(worldMatrix);
  _m2.decompose(object.position, object.quaternion, object.scale);
  object.updateMatrixWorld(true);
}

/**
 * The balloon string is stretched along its local +Y from the paw (origin) to the knot, but the
 * exported string mesh runs from the origin towards its rest-pose knot, which isn't straight up
 * (it leans ~12 degrees). Re-aim a private copy of its geometry so its far end is at (0, 1, 0);
 * otherwise the string misses the balloon's knot.
 */
function normalizeStringGeometry(string) {
  string.traverse((o) => {
    if (!o.isMesh) return;
    const geometry = o.geometry.clone();
    const position = geometry.attributes.position;
    const tip = new THREE.Vector3();
    for (let i = 0; i < position.count; i++) {
      _v.fromBufferAttribute(position, i);
      if (_v.lengthSq() > tip.lengthSq()) tip.copy(_v);
    }
    const length = tip.length();
    if (length < 1e-6) return;
    geometry.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(tip.divideScalar(length), UP));
    geometry.scale(1, 1 / length, 1);
    o.geometry = geometry;
  });
}

export function attachHeldItem(character, gltfScene, { parent = character } = {}) {
  const found = readHeldConfig(gltfScene);
  if (!found) {
    console.error("SNOW360: held-item GLB has no snow360Held extras");
    return null;
  }
  const { config } = found;
  const body = findSkinnedBody(character, [config.pawBone, config.orientBone]);
  if (!body) {
    console.error("SNOW360: character has no skinned mesh with", config.pawBone, config.orientBone);
    return null;
  }
  const names = body.skeleton.bones.map((b) => b.name);
  const iArm = names.indexOf(config.pawBone);
  const iPaw = Math.max(iArm, names.indexOf(ARM_CHAINS.find(([shoulder]) => shoulder === config.pawBone)?.at(-1)));
  const iHip = names.indexOf(config.orientBone);
  // pawRest is in character rest space; bring it into the body mesh's geometry space
  // (the space skinning starts from). characterToGeometry also turns the bone deform
  // matrices below back into character units, so the item's scale is the character's.
  const characterToGeometry = geometryToCharacter(character, body, iHip).invert();
  const pawRest = new THREE.Vector3().fromArray(config.pawRest).applyMatrix4(characterToGeometry);

  const item = found.root.clone(true);
  item.traverse((o) => {
    if (o.isMesh) { o.frustumCulled = false; o.castShadow = true; o.material = withSnowFold(withMetalShine(o.material)); foldOnSnow(o, character); }
  });
  // Item bounds around the grip (item space), for the arm lift.
  item.position.set(0, 0, 0); item.quaternion.identity(); item.scale.set(1, 1, 1);
  item.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(item, true);
  const corners = [];
  for (let k = 0; k < 8; k++) {
    corners.push(new THREE.Vector3(
      k & 1 ? bounds.max.x : bounds.min.x, k & 2 ? bounds.max.y : bounds.min.y, k & 4 ? bounds.max.z : bounds.min.z));
  }
  parent.add(item);

  let away = null; // 1 = put away, because the paws are needed (climbing, crawling)
  const paw = new THREE.Vector3();
  const hipQ = new THREE.Quaternion();
  const scale = new THREE.Vector3(1, 1, 1);
  const bodyQ = new THREE.Quaternion();
  const restBodyQ = new THREE.Quaternion();
  body.matrixWorld.decompose(_p, restBodyQ, _s);
  const restBodyQInv = restBodyQ.clone().invert();

  function samplePose() {
    character.updateWorldMatrix(true, true);
    boneDeformWorld(body, iPaw, _m);
    paw.copy(pawRest).applyMatrix4(_m);
    boneDeformWorld(body, iHip, _m).multiply(characterToGeometry);
    _m.decompose(_p, hipQ, scale);
    scale.multiplyScalar(Math.max(0.01, 1 - away));
    body.matrixWorld.decompose(_p, bodyQ, _s);
  }

  let balloon = null;
  if (config.balloon) {
    balloon = {
      ball: item.getObjectByName("HeldPart_Balloon"),
      string: item.getObjectByName("HeldPart_BalloonString"),
      outwardRest: new THREE.Vector3().fromArray(config.balloon.outwardRest),
      pos: new THREE.Vector3(), vel: new THREE.Vector3(), started: false,
      length: Math.hypot(config.balloon.up, config.balloon.out),
      stiffness: 18, damping: 3.2,
    };
    if (balloon.string) normalizeStringGeometry(balloon.string);
  }

  const target = new THREE.Vector3();
  const acc = new THREE.Vector3();
  const d = new THREE.Vector3();
  function updateBalloon(dt) {
    const b = balloon;
    const s = scale.x;
    // knot target: straight up (world) from the paw, pushed to the character's outer side
    const out = _v.copy(b.outwardRest).applyQuaternion(bodyQ);
    out.y = 0;
    if (out.lengthSq() > 1e-8) out.normalize();
    target.copy(paw).addScaledVector(UP, config.balloon.up * s).addScaledVector(out, config.balloon.out * s);
    if (!b.started) { b.pos.copy(target); b.vel.set(0, 0, 0); b.started = true; }
    const steps = Math.max(1, Math.ceil(dt * 120));
    const h = dt / steps;
    const L = b.length * s;
    for (let k = 0; k < steps; k++) {
      acc.copy(target).sub(b.pos).multiplyScalar(b.stiffness).addScaledVector(b.vel, -b.damping);
      b.vel.addScaledVector(acc, h);
      b.pos.addScaledVector(b.vel, h);
      d.copy(b.pos).sub(paw);               // the string never stretches
      if (d.length() > L) {
        d.setLength(L);
        b.pos.copy(paw).add(d);
        d.normalize();
        const radial = b.vel.dot(d);
        if (radial > 0) b.vel.addScaledVector(d, -radial);
      }
    }
    const dir = d.copy(b.pos).sub(paw);
    const len = dir.length();
    dir.divideScalar(len || 1);
    // balloon keeps facing like the character (yaw only) and tilts along the string
    const fwd = _v.set(0, 0, 1).applyQuaternion(bodyQ);
    const yaw = new THREE.Quaternion().setFromAxisAngle(UP, Math.atan2(fwd.x, fwd.z));
    const tilt = new THREE.Quaternion().setFromUnitVectors(UP, dir);
    _q.copy(tilt).multiply(yaw);
    setWorld(b.ball, _m.compose(b.pos, _q, scale));
    setWorld(b.string, _m.compose(paw, _q, _s.set(scale.x, len, scale.z)));
  }

  // ---- arm lift: swing the arm up (about the character's forward axis) so the item clears the ground
  const arm = body.skeleton.bones[iArm];
  const lift = { angle: 0, base: new THREE.Quaternion(), written: null, max: 1.5, clearance: 0.03 };
  const pivot = new THREE.Vector3();
  const axis = new THREE.Vector3();
  const r = new THREE.Vector3();
  const qw = new THREE.Quaternion();
  const qp = new THREE.Quaternion();
  const qb = new THREE.Quaternion();
  const ground = new THREE.Vector3();

  function lowestItemY(at) {
    let low = Infinity;
    for (const c of corners) low = Math.min(low, _v.copy(c).multiply(scale).applyQuaternion(hipQ).add(at).y);
    return low;
  }

  /** Paw height after swinging the arm by `angle` (signed) around `axis` through `pivot`. */
  function pawYAt(angle) {
    return pivot.y + _v.copy(r).applyAxisAngle(axis, angle).y;
  }

  /** The mixer rewrites the arm only if the clip animates it: otherwise undo last frame's lift. */
  function lowerArm() {
    if (lift.written && arm.quaternion.equals(lift.written)) arm.quaternion.copy(lift.base);
  }

  function applyLift(dt) {
    lowerArm();
    lift.base.copy(arm.quaternion);
    samplePose();
    ground.setFromMatrixPosition(character.matrixWorld);
    const need = ground.y + lift.clearance * scale.y - lowestItemY(paw);
    arm.getWorldPosition(pivot);
    axis.set(0, 0, 1).applyQuaternion(character.getWorldQuaternion(qw)).normalize(); // character forward
    r.copy(paw).sub(pivot);
    const dir = Math.sign(_v.copy(axis).cross(r).y) || 1;      // the way that raises the paw
    let target = 0;
    if (need > 0) {
      const goal = paw.y + need;
      let lo = 0; let hi = lift.max;
      if (pawYAt(dir * hi) < goal) target = hi;
      else {
        for (let k = 0; k < 18; k++) { const mid = (lo + hi) / 2; if (pawYAt(dir * mid) < goal) lo = mid; else hi = mid; }
        target = hi;
      }
    }
    const ease = dt > 0 ? 1 - Math.exp(-dt * 12) : 1;
    lift.angle += (target - lift.angle) * ease;
    if (lift.angle < 1e-4) { lift.angle = 0; lift.written = null; return; }
    // world rotation about the shoulder -> arm bone local rotation
    qw.setFromAxisAngle(axis, dir * lift.angle);
    arm.getWorldQuaternion(qb);
    arm.parent.getWorldQuaternion(qp);
    arm.quaternion.copy(qp.invert().multiply(qw).multiply(qb));
    lift.written = arm.quaternion.clone();
    samplePose();
  }

  return {
    object: item,
    config,
    /** Current arm lift in radians (0 when the item clears the ground on its own). */
    get armLift() { return lift.angle; },
    update(dt = 1 / 60) {
      const busy = character.userData.snow360PawsBusy > 0.4 ? 1 : 0;
      away = away === null ? busy : away + Math.sign(busy - away) * Math.min(Math.abs(busy - away), dt * 6);
      item.visible = away < 1;
      if (!item.visible) {
        lowerArm();
        lift.angle = 0; lift.written = null;
        if (balloon) balloon.started = false;
        return;
      }
      if (balloon) samplePose();
      else applyLift(dt);
      if (balloon) {
        setWorld(item, _m.compose(paw, bodyQ.clone().multiply(restBodyQInv), scale));
        updateBalloon(Math.min(dt, 0.1));
      } else {
        setWorld(item, _m.compose(paw, hipQ, scale));
      }
    },
    /** Snap the balloon back above the paw (after a teleport or character switch). */
    reset() { if (balloon) balloon.started = false; },
    dispose() {
      lowerArm();
      item.removeFromParent();
      balloon?.string?.traverse((o) => { if (o.isMesh) o.geometry.dispose(); }); // our private copy
    },
  };
}
