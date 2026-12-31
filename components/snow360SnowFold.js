/**
 * Headstands and rolls on the snow. Ears, antennae, hats and tails would go right through the ground there, so
 *
 *   ears and antennae  bend where they touch the snow and lie on it, at their full length: to the front in a headstand, to the back in a
 *                      roll. snow360SoftBend.js does this with their bones, on top of the playing move, and also under low things.
 *   all the rest       (hats, hair, bows, a tail, the head itself) is pressed flat where it meets the snow, and what was pressed moves
 *                      outwards. This is done on the finished pose, in the shader of the friend and everything it wears, so every
 *                      new piece of clothing does the same. What lay further out stays further out: nothing goes through anything else.
 *
 * It is only on while a move of SNOW_MOVES plays (otherwise it costs next to nothing).
 *
 *   withSnowFold(material)       the same material, able to be pressed
 *   foldOnSnow(mesh, character)  tells the material where the snow is, each time this mesh is drawn
 *   createSnowPlay(character)    undo() before the mixer writes a pose, update(playing, dt) after it; made by the rider animator
 *
 * A hat or bow around an antenna holds it: character.userData.snow360Antennae = { free: [left, right] with 1 = free, outs: where they
 * come out }. That is done on the bones too: tied to the head by its skin weights a held antenna would collapse when it folds over.
 *
 * Without more the snow is level, at the height of the character's origin. On a slope set character.userData.snow360Ground to a function
 * (x, z) => height of the snow, all in the world. A game that takes the friend along the slope by itself while it rolls says so with
 * character.userData.snow360Rolls = true.
 */
import { Quaternion, Vector2, Vector3, Vector4 } from "three";
import { onHeadShape } from "./snow360HeadShape.js";
import { leanRange, leanShade } from "./snow360Lean.js";
import { borrowsBones, givesBack } from "./snow360SharedBones.js";
import { SAME_ARMS } from "./snow360OpenMoves.js";
import { ROUND, SOFT, createSoftBend } from "./snow360SoftBend.js";

/** Moves in which more than the feet touch the snow, and where ears and antennae fold: 1 = to the front, -1 = to the back. Made for level snow; on a slope see `snow360Ground`. */
export const SNOW_MOVES = new Map([["Headstand", 1], ["Roll_Over", -1], ["Roll_Forward", -1], ["Roll_Backward", -1]]);

const THICK = 0.075; // how thick a folded ear or antenna still is

const uSnowSpot = { value: new Vector4() }; // the middle of the friend (x, z), the height of the snow (y), and how much (w)
const uSnowSize = { value: 1 };             // one metre of the friend, in the world
const uSnowSlope = { value: new Vector2() }; // how much the snow rises per metre of x and z

const HEAD = /* glsl */ `#include <common>
  uniform vec4 uSnowSpot;
  uniform float uSnowSize;
  uniform vec2 uSnowSlope;`;
const FOLD = /* glsl */ `#include <project_vertex>
  if ( uSnowSpot.w > 0.0 ) {
    vec4 snowPlace = modelMatrix * vec4( transformed, 1.0 );
    float snowHigh = ( snowPlace.y - uSnowSpot.y - dot( uSnowSlope, snowPlace.xz - uSnowSpot.xz ) ) / uSnowSize;
    if ( snowHigh < SNOW_SOFT ) {
      float snowDeep = SNOW_SOFT * exp( snowHigh / SNOW_SOFT - 1.0 ) - snowHigh;
      vec2 snowOut = ( snowPlace.xz - uSnowSpot.xz ) / uSnowSize;
      vec3 snowWay = vec3( snowOut.x, 0.0, snowOut.y ) / ( length( snowOut ) + SNOW_ROUND );
      // Folded over, its outer side is on top: so it keeps its thickness, and the light falls on the right side.
      float snowOver = smoothstep( 0.04, 0.2, snowDeep ) * uSnowSpot.w;
      vec3 snowSide = normalize( transformedNormal * mat3( viewMatrix ) );
      float snowRadial = dot( snowSide, snowWay );
      snowPlace.xyz += uSnowSize * ( snowDeep * uSnowSpot.w * ( snowWay + vec3( 0.0, 1.0 + dot( uSnowSlope, snowWay.xz ), 0.0 ) ) + vec3( 0.0, SNOW_THICK * snowOver * ( 0.5 + 0.5 * snowRadial ), 0.0 ) );
      #ifndef FLAT_SHADED
        snowSide += snowOver * ( snowRadial * ( vec3( 0.0, 1.0, 0.0 ) - snowWay ) - snowSide.y * ( snowWay + vec3( 0.0, 1.0, 0.0 ) ) );
        vNormal = normalize( mat3( viewMatrix ) * snowSide );
      #endif
      mvPosition = viewMatrix * snowPlace;
      gl_Position = projectionMatrix * mvPosition;
    }
  }`.replaceAll("SNOW_SOFT", SOFT.toFixed(3)).replaceAll("SNOW_ROUND", ROUND.toFixed(3)).replaceAll("SNOW_THICK", THICK.toFixed(3));

const able = new WeakSet();

export function withSnowFold(material) {
  if (Array.isArray(material)) return material.map(withSnowFold);
  if (able.has(material)) return material;
  able.add(material);
  const before = material.onBeforeCompile;
  const key = Object.hasOwn(material, "customProgramCacheKey") ? material.customProgramCacheKey : () => before.toString();
  material.onBeforeCompile = function (shader, renderer) {
    before.call(this, shader, renderer);
    Object.assign(shader.uniforms, { uSnowSpot, uSnowSize, uSnowSlope });
    shader.vertexShader = shader.vertexShader.replace("#include <common>", HEAD).replace("#include <project_vertex>", FOLD);
  };
  material.customProgramCacheKey = () => `${key.call(material)}|snow360-snow-fold-v1`;
  material.needsUpdate = true;
  return material;
}

/** Seconds of the clap in which both arms are in front. */
export const CLAP_TIME = [0.25, 3.5];
const plays = new WeakMap(); // character -> its createSnowPlay()
const folding = new WeakSet();

export function foldOnSnow(mesh, character) {
  if (folding.has(mesh)) return;
  folding.add(mesh);
  const { onBeforeRender, onAfterRender, onBeforeShadow, onAfterShadow } = mesh;
  mesh.onBeforeRender = function (...all) { onBeforeRender.apply(this, all); const play = plays.get(character); play?.show();
    leanRange(mesh.geometry, play?.claps()); // in a clap the round back of an arm would push through its sleeve: what the cloth hides anyway is left out then, the last triangles of the body
    borrowsBones(mesh);
  };
  mesh.onAfterRender = function (...all) { onAfterRender.apply(this, all); uSnowSpot.value.w = 0; givesBack(mesh); };
  mesh.onBeforeShadow = function (...all) { onBeforeShadow.apply(this, all); leanShade(mesh, all[3], plays.get(character)?.claps()); borrowsBones(mesh); };
  mesh.onAfterShadow = function (...all) { onAfterShadow.apply(this, all); givesBack(mesh); };
}

const CROWN = [0, 1.376, 0.08]; // the top of all heads as they were modelled, and as the moves know it
const FOLDS = [0.15, -0.55];    // on the way up from a roll the ears unfold with the pose: from here to there (height of the way up)
const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

export function createSnowPlay(character) {
  const friend = character.userData?.snow360Friend, bones = {};
  character.traverse((object) => { if (object.isBone) bones[object.name] ??= object; });
  const { Bone_000: root, Bone_015: head, Bone_010: chest } = bones;
  if (!friend || !root || !head || !chest) return null;
  const rig = character.getObjectByName("SmartRigArmature");
  const standing = (bone, out) => { out.identity(); for (let o = bone; o && o !== character; o = o.parent) out.premultiply(o.quaternion); return out; };
  const own = new Quaternion(), up = new Vector3(), from = new Vector3(), to = new Vector3(), size = new Vector3();
  const upOf = [head, chest].map((bone) => new Vector3(0, 1, 0).applyQuaternion(standing(bone, own).invert()));
  const height = (i, bone) => up.copy(upOf[i]).applyQuaternion(standing(bone, own)).y;
  const faceOf = new Vector3(0, 0, 1).applyQuaternion(standing(head, own).invert());
  const crown = onHeadShape(friend, CROWN)[1];
  const soft = createSoftBend(character, friend, bones, standing);

  let amount = 0, down = 0, raised = 0, clapping = 0;
  const spot = new Vector4(), slope = new Vector2(), normal = new Vector3();
  let known = false; // spot and slope for this pose
  /** Where the friend touches the snow: under its head when that is down, else under its chest. */
  function look() {
    known = true;
    size.setFromMatrixScale(character.matrixWorld);
    from.setFromMatrixPosition(chest.matrixWorld).lerp(to.setFromMatrixPosition(head.matrixWorld), down);
    const ground = character.userData.snow360Ground, { x, z } = from, step = 0.3 * size.y;
    spot.set(x, ground ? ground(x, z) : character.matrixWorld.elements[13], z, 0);
    if (ground) slope.set(ground(x + step, z) - ground(x - step, z), ground(x, z + step) - ground(x, z - step)).divideScalar(2 * step);
    else slope.set(0, 0);
  }
  const play = {
    undo() {
      root.position.y -= raised;
      raised = 0;
      soft?.undo();
    },
    /** `playing` = [[move, weight, seconds], ...]; `dt` = seconds since the last frame, null = just this pose, without what was before */
    update(playing, dt = null) {
      play.undo();
      const { snow360Antennae: held, snow360Above: above } = character.userData;
      amount = clapping = 0;
      let way = 0;
      for (const [move, weight, time = 1] of playing) if ((SAME_ARMS[move] ?? move) === "Clap_Hands" && time > CLAP_TIME[0] && time < CLAP_TIME[1]) clapping += weight;
      for (const [move, weight] of playing) if (SNOW_MOVES.has(move)) { amount += weight; way += weight * SNOW_MOVES.get(move); }
      if (!amount) { soft?.bend({ held, above: above?.length ? above : null, dt }); return; }
      const high = height(0, head), soles = rig ? rig.position.y - (rig.userData.snow360RestY ?? rig.position.y) : 0;
      down = smooth(0, 1, -high);
      // The moves know one head and bare feet.
      raised = amount * (down * (crown - CROWN[1]) - soles * (1 - smooth(0.3, 0.95, height(1, chest))));
      const ground = character.userData.snow360Ground;
      if (ground && !character.userData.snow360Rolls) { // a roll goes some way up or down the slope
        root.getWorldPosition(from); to.setFromMatrixPosition(character.matrixWorld); size.setFromMatrixScale(character.matrixWorld);
        raised += amount * (ground(from.x, from.z) - ground(to.x, to.z)) / size.y;
      }
      root.position.y += raised;
      known = false;
      if (!soft) return;
      head.updateWorldMatrix(true, false); chest.updateWorldMatrix(true, false);
      look();
      known = false; // the friend may still be put somewhere else before it is drawn
      // Rolling on over the back of the head, ears lie under it: they come up with the pose.
      const late = way < 0 ? 1 - smooth(0, 0.6, -up.copy(faceOf).applyQuaternion(standing(head, own)).y) : 0;
      soft.bend({ held, dt, snow: {
        way: way < 0 ? -1 : 1, much: Math.min(1, amount), from: spot, slope, normal: normal.set(-slope.x, 1, -slope.y).normalize(),
        high: ({ x, y, z }) => (y - spot.y - slope.x * (x - spot.x) - slope.y * (z - spot.z)) / size.y,
        late: late && { share: late, fold: smooth(...FOLDS, high) },
      } });
    },
    claps: () => clapping > 0.4,
    forget: () => soft?.forget(),
    /** While drawing, when everything has its place. */
    show() {
      const { value } = uSnowSpot;
      value.w = Math.min(1, amount);
      if (!amount) return;
      if (!known) look();
      value.set(spot.x, spot.y, spot.z, value.w);
      uSnowSlope.value.copy(slope);
      uSnowSize.value = size.y;
    },
  };
  plays.set(character, play);
  return play;
}

/** Everything the friend is made of and wears. */
export function readyForSnow(character) {
  character.traverse((object) => { if (object.isMesh) { object.material = withSnowFold(object.material); foldOnSnow(object, character); } });
}
