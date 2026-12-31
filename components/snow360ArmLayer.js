/**
 * Arms that do something of their own while the rest of the friend walks on: it waves or claps on the way. The arms come out of the
 * standing move (ON_THE_GO in snow360OpenMoves.js) and are laid over the playing one, in front of the chest as it leans and turns just
 * now; chest and head only take over the little sway of it. Legs, feet and tail know nothing of it, so paws and feet stay where they
 * are put down, however fast it walks or claps. A walking friend is seen from behind and from far off: there its wave is a bigger one,
 * out to the side with long strokes, and it leans a little (WAVES).
 *
 *   const arms = createArmLayer(character, clips)       clips: Map name -> AnimationClip
 *   arms.set([{ name, share, weight, wide }, ...], look)      the last one on top; share = how much of it is played (0..1); wide = how much bigger than standing (0..1);
 *                                                             look = how far the head turns aside (radians)
 *   arms.undo() before the mixer writes a pose, arms.apply() after it; arms.playing = [[name, weight, seconds], ...]
 */
import { Quaternion, Vector3 } from "three";
import { ARM_CHAINS } from "./snow360ArmChains.js";
import { ON_THE_GO } from "./snow360OpenMoves.js";

const SWAYS = ["Bone_010", "Bone_015"]; // chest and head
/** The bigger wave: `out` = farther to the side, `up` = higher, `strokes` = up and down, `beat` = seconds of one stroke there and back, highest at `from`, `leans` = away from that arm (radians). */
const WAVES = { out: 0.42, up: 0.06, strokes: 0.36, beat: 0.5, from: 1.29, leans: [0.07, 0.07] };
const UP = new Vector3(0, 1, 0), AHEAD = new Vector3(0, 0, 1), NONE = new Quaternion();

export function createArmLayer(character, clips) {
  const bones = new Map(), known = new Map(), q = new Quaternion(), r = new Quaternion(), p = new Vector3();
  character.traverse((object) => { if (object.isBone && !bones.has(object.name)) bones.set(object.name, object); });
  const names = [...SWAYS, ...ARM_CHAINS.flat()]; if (names.some((name) => !bones.has(name))) return null;
  const parts = names.map((name) => ({ bone: bones.get(name), q0: new Quaternion(), p0: new Vector3() }));
  let list = [], look = 0, changed = false;

  /** Turns a bone around an axis of the friend, not of the bone. */
  const parents = new Quaternion(), turned = new Quaternion();
  function turn(bone, axis, angle) {
    parents.identity(); for (let o = bone.parent; o && o !== character; o = o.parent) parents.premultiply(o.quaternion);
    bone.quaternion.premultiply(turned.setFromAxisAngle(axis, angle).multiply(parents).premultiply(parents.invert()));
  }

  function read(name) {
    if (known.has(name)) return known.get(name);
    const clip = clips.get(name), track = (bone, property) => { const one = clip?.tracks.find((t) => t.name === `${bone}.${property}`); return one ? one.createInterpolant(new Float32Array(one.getValueSize())) : null; };
    const move = clip ? {
      long: clip.duration,
      arms: ON_THE_GO[name].flatMap((side) => ARM_CHAINS[side].map((bone) => ({ bone: bones.get(bone), turn: track(bone, "quaternion"), place: track(bone, "position") }))),
      sways: SWAYS.map((bone) => { const turn = track(bone, "quaternion"); return { bone: bones.get(bone), turn, first: turn && new Quaternion().fromArray(turn.evaluate(0)).invert() }; }).filter(({ turn }) => turn),
    } : null;
    known.set(name, move);
    return move;
  }

  const layer = {
    playing: [], list,
    set(next = [], aside = 0) { list = layer.list = next.filter(({ name, weight }) => weight > 0 && ON_THE_GO[name]); look = aside; },
    undo() {
      if (!changed) return;
      for (const { bone, q0, p0 } of parts) { bone.quaternion.copy(q0); bone.position.copy(p0); }
      changed = false;
    },
    apply() {
      layer.playing = [];
      if (!list.length) return;
      for (const { bone, q0, p0 } of parts) { q0.copy(bone.quaternion); p0.copy(bone.position); }
      changed = true;
      let much = 0;
      for (const { name, share, weight, wide = 0 } of list) {
        const move = read(name); if (!move) continue;
        const time = Math.min(1, Math.max(0, share)) * move.long;
        for (const { bone, turn, first } of move.sways) bone.quaternion.premultiply(r.slerpQuaternions(NONE, q.fromArray(turn.evaluate(time)).multiply(first), weight));
        for (const { bone, turn, place } of move.arms) {
          if (turn) bone.quaternion.slerp(q.fromArray(turn.evaluate(time)), weight);
          if (place) bone.position.lerp(p.fromArray(place.evaluate(time)), weight);
        }
        if (name === "Wave_Hello" && wide) {
          const shoulder = bones.get(ARM_CHAINS[ON_THE_GO[name][0]][0]), much = weight * wide;
          SWAYS.forEach((sway, k) => turn(bones.get(sway), AHEAD, WAVES.leans[k] * much));
          turn(shoulder, UP, WAVES.out * much); turn(shoulder, AHEAD, (WAVES.up + WAVES.strokes * Math.cos((time - WAVES.from) * 2 * Math.PI / WAVES.beat)) * much);
        }
        layer.playing.push([name, weight, time]); much = Math.max(much, weight);
      }
      if (look) turn(bones.get("Bone_015"), UP, look * much); // the head turns to whom it waves
    },
  };
  return layer;
}
