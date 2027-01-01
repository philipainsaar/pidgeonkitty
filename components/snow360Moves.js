/**
 * The remade moves (public/models/snow360-moves.glb): one set of clips for all seven aliens, because they share
 * bones and rest pose. Written by tools/character/control_rig/publish.mjs from aliens_motion.json.
 */
import { AnimationClip, NumberKeyframeTrack } from "three";
import { blinkPath, isEyeShape, poseShape } from "./snow360PoseShapes.js";

const made = new WeakMap();

/** { bones: [name], bind: { name: 16 numbers }, fps, eyes: { clip: [0..1 per frame] } } of the loaded moves file. */
export function movesInfo(moves) {
  let info = null;
  moves.scene.traverse((object) => { info ??= object.userData?.snow360Moves; });
  return info;
}

/**
 * The clips one character plays: the remade body moves, plus its own eyelids. A move without blinks of its own keeps
 * the character's old eye track. Arm shape keys were made for the old weights, so they stay at their resting value.
 */
export function createSnow360Moves(base, moves) {
  if (made.has(base.scene)) return made.get(base.scene);
  const { eyes, fps } = movesInfo(moves);
  const old = new Map(base.animations.map((clip) => [clip.name, clip]));
  const shapeTracks = (old.get("Blink_Natural")?.tracks || []).filter((track) => track.name.includes("morphTargetInfluences"));
  const clips = moves.animations.map((move) => {
    const tracks = [...move.tracks];
    for (const track of shapeTracks) {
      const mesh = base.scene.getObjectByName(track.name.split(".")[0]);
      if (!mesh?.morphTargetDictionary) continue;
      const names = Object.keys(mesh.morphTargetDictionary).sort((a, b) => mesh.morphTargetDictionary[a] - mesh.morphTargetDictionary[b]);
      if (names.some(isEyeShape)) {
        const closed = eyes[move.name];
        const own = old.get(move.name)?.tracks.find((t) => t.name === track.name);
        if (closed) tracks.push(new NumberKeyframeTrack(track.name, closed.map((_, i) => i / fps), closed.flatMap(blinkPath(names, track.times, track.values))));
        else if (own) tracks.push(own);
      } else if (names.some((name) => poseShape(name, 0, 0) !== undefined)) {
        const rest = names.map((name, i) => poseShape(name, 0, 0, mesh.morphTargetInfluences[i]) ?? mesh.morphTargetInfluences[i]);
        tracks.push(new NumberKeyframeTrack(track.name, [0], rest));
      }
    }
    return new AnimationClip(move.name, move.duration, tracks);
  });
  const names = new Set(clips.map((clip) => clip.name));
  const all = [...clips, ...base.animations.filter((clip) => !names.has(clip.name))];
  made.set(base.scene, all);
  return all;
}
