/**
 * Sleeves whose pattern stays true when an arm reaches out.
 *
 * In a clap the short arms become twice as long, and a sleeve with them: embroidery on it would be pulled out of shape. Such clothes
 * have a second pattern in their file (TEXCOORD_1), laid on the sleeve while it reaches out. This helper glides from one to the other by
 * the true length of the arm, as if more cloth came out of the shoulder. Made by tools/wardrobe/new_cloth.mjs; the file asks for it with
 * extras { reach: { arms: [[shoulder, hand], [shoulder, hand]] in the numbers of the mesh, long: how much longer the arms are then } }.
 *
 * The length is measured in the shader from the bones of the drawn friend, so friends who wear the same garment do not disturb each other.
 */
import { Vector3, Vector4 } from "three";

const ARMS = ["Bone_013", "Bone_011", "Bone_018", "Bone_016"]; // shoulder and hand, twice
const uArmBones = { value: new Vector4(-1, -1, -1, -1) };       // where they are in the skeleton of a dressed friend, the same for all seven
const START = 1.08;                                             // arms are never quite the same length: up to here nothing glides

/** Tells the sleeves where the arms are in a skeleton. */
export function knowArms({ bones }) { uArmBones.value.fromArray(ARMS.map((name) => bones.findIndex((bone) => bone?.name === name))); }

const HEAD = /* glsl */ `#include <common>
  attribute vec2 uv1;
  uniform vec4 uArmBones;
  uniform vec3 uArmPlaces[ 4 ];
  uniform float uArmLong;`;
const GLIDE = /* glsl */ `#include <uv_vertex>
  #ifdef USE_SKINNING
  if ( uArmBones.x >= 0.0 ) {
    bool other = distance( position, uArmPlaces[ 2 ] ) < distance( position, uArmPlaces[ 0 ] );
    vec3 from = other ? uArmPlaces[ 2 ] : uArmPlaces[ 0 ], to = other ? uArmPlaces[ 3 ] : uArmPlaces[ 1 ];
    vec3 a = ( bindMatrixInverse * ( getBoneMatrix( other ? uArmBones.z : uArmBones.x ) * ( bindMatrix * vec4( from, 1.0 ) ) ) ).xyz;
    vec3 b = ( bindMatrixInverse * ( getBoneMatrix( other ? uArmBones.w : uArmBones.y ) * ( bindMatrix * vec4( to, 1.0 ) ) ) ).xyz;
    vec3 c = ( bindMatrixInverse * ( getBoneMatrix( other ? uArmBones.z : uArmBones.x ) * ( bindMatrix * vec4( to, 1.0 ) ) ) ).xyz;
    float reaches = clamp( ( distance( a, b ) / max( distance( a, c ), 1e-6 ) - START ) / ( uArmLong - START ), 0.0, 1.2 );
    vec3 glide = vec3( ( uv1 - uv ) * reaches, 0.0 );
    #ifdef USE_MAP
      vMapUv += ( mapTransform * glide ).xy;
    #endif
    #ifdef USE_NORMALMAP
      vNormalMapUv += ( normalMapTransform * glide ).xy;
    #endif
    #ifdef USE_ROUGHNESSMAP
      vRoughnessMapUv += ( roughnessMapTransform * glide ).xy;
    #endif
    #ifdef USE_METALNESSMAP
      vMetalnessMapUv += ( metalnessMapTransform * glide ).xy;
    #endif
    #ifdef USE_AOMAP
      vAoMapUv += ( aoMapTransform * glide ).xy;
    #endif
  }
  #endif`.replaceAll("START", START.toFixed(3));

const able = new WeakMap(); // source material -> the same with gliding sleeves, or itself when it asks for none

/** `material` with sleeves that keep their pattern when its file asks for it, otherwise `material` itself. */
export function withReachingSleeves(material) {
  if (Array.isArray(material)) return material.map(withReachingSleeves);
  if (!able.has(material)) {
    let result = material;
    const wish = material.userData?.reach;
    if (wish?.arms && material.isMeshStandardMaterial) {
      result = material.clone();
      const uArmPlaces = { value: wish.arms.flat().map((place) => new Vector3(...place)) }, uArmLong = { value: wish.long };
      result.onBeforeCompile = function (shader, renderer) {
        material.onBeforeCompile.call(this, shader, renderer);
        Object.assign(shader.uniforms, { uArmBones, uArmPlaces, uArmLong });
        shader.vertexShader = shader.vertexShader.replace("#include <common>", HEAD).replace("#include <uv_vertex>", GLIDE);
      };
      const key = Object.hasOwn(material, "customProgramCacheKey") ? material.customProgramCacheKey() : "";
      result.customProgramCacheKey = () => `${key}|snow360-reach-v1`;
      able.set(result, result);
    }
    able.set(material, result);
  }
  return able.get(material);
}
