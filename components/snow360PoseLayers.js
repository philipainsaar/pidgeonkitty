/**
 * Small live changes on top of the playing move, applied by the rider animator right after its mixer:
 *
 *  arm ease   clothes that would pull through the skin hold both arms back a little, and a paw that holds something
 *             joins in less where its item would dip into the body (settings `m` and `h` of clothes_fit.json)
 *
 * The mixer only writes a bone again when its value changes, so every change is taken back before the next update.
 */
import { Matrix4, Quaternion, Vector3 } from "three";
import { ARM_CHAINS } from "./snow360ArmChains.js";

const layersOf = new WeakMap();
const _q = new Quaternion();

/** How the arms hang in Idle_Breathe, read from the moves; `bones` maps name -> the character's bone at rest. */
export function readIdleArms(clips, bones, bind) {
  const idle = clips.find((clip) => clip.name === "Idle_Breathe");
  const first = (bone, property, size) => idle?.tracks.find((track) => track.name === `${bone}.${property}`)?.values.slice(0, size);
  const chest = new Quaternion().setFromRotationMatrix(new Matrix4().fromArray(bind.Bone_008));
  /** A turn around one of the character's own axes, as seen from the shoulder's parent bone. */
  const turned = (axis, angle) => chest.clone().invert().multiply(new Quaternion().setFromAxisAngle(axis, angle)).multiply(chest);
  return ARM_CHAINS.flatMap((chain, side) => chain.map((name) => {
    const q = first(name, "quaternion", 4);
    const p = first(name, "position", 3);
    return {
      name,
      holds: side === 0,
      q: q ? new Quaternion().fromArray(q) : bones.get(name).quaternion.clone(),
      p: p ? new Vector3().fromArray(p) : bones.get(name).position.clone(),
      out: name === "Bone_013" ? turned(new Vector3(0, 0, 1), -0.55) : null,
      forward: name === "Bone_013" ? turned(new Vector3(0, 1, 0), 0.9) : null,
    };
  }));
}

/** Sets (or with null removes) the arm easing of one character: { both: { move: 0..1 }, holding: { move }, idle }. */
export function setArmEase(character, ease) {
  if (!ease) { layersOf.delete(character); return; }
  const bones = new Map();
  character.traverse((object) => { if (object.isBone) bones.set(object.name, object); });
  layersOf.set(character, {
    ...ease,
    arms: ease.idle.map((arm) => ({ ...arm, bone: bones.get(arm.name), q0: new Quaternion(), p0: new Vector3() })),
    applied: false,
  });
}

/** Take back what applyPoseLayers added. Call it before the mixer writes the next pose. */
export function undoPoseLayers(character) {
  const layers = layersOf.get(character);
  if (!layers?.applied) return;
  for (const arm of layers.arms) {
    arm.bone.quaternion.copy(arm.q0);
    arm.bone.position.copy(arm.p0);
  }
  layers.applied = false;
}

/** `playing` = [[move, weight]...]: during a cross-fade the settings blend like the moves do. */
export function applyPoseLayers(character, playing) {
  const layers = layersOf.get(character);
  if (!layers) return;
  let both = 0; let holding = 0; let out = 0; let forward = 0;
  for (const [move, weight] of playing) {
    const h = layers.holding[move] || 0;
    both += weight * (layers.both[move] || 0);
    holding += weight * Math.min(1, Math.max(0, h));
    out += weight * Math.max(0, h - 1);
    forward += weight * Math.max(0, -h);
  }
  for (const arm of layers.arms) {
    const { bone } = arm;
    arm.q0.copy(bone.quaternion);
    arm.p0.copy(bone.position);
    const ease = Math.min(1, Math.max(both, arm.holds ? holding : 0));
    if (ease > 0) {
      bone.quaternion.slerp(arm.q, ease);
      bone.position.lerp(arm.p, ease);
    }
    if (arm.out && out > 0) bone.quaternion.premultiply(_q.identity().slerp(arm.out, out));
    if (arm.forward && forward > 0) bone.quaternion.premultiply(_q.identity().slerp(arm.forward, forward));
  }
  layers.applied = true;
}
