/**
 * Trees and the waffle hill are looked through where they would hide the friend, and right in front of the camera.
 * The camera says every moment where the friend is: FRIEND_IN_VIEW = its head seen from the camera, and how high its feet are.
 * Only what is higher than its feet goes away, so the snow it stands on always stays.
 */
import { Vector4 } from "three";

export const FRIEND_IN_VIEW = { value: new Vector4(0, 0, -5, -99) };
/** `bool gone(vec3 seen, float close)`: not there. `seen` is the place seen from the camera; nearer to it than `close` everything goes. */
export const GONE = /* glsl */ `
  uniform vec4 uFriend;
  bool gone(vec3 seen, float close) {
    float far = length(uFriend.xyz), along = dot(seen, uFriend.xyz) / far, aside = length(seen - uFriend.xyz * along / far);
    float up = cameraPosition.y + dot(seen, (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz) - uFriend.w;
    float away = max((1.0 - smoothstep(0.95, 1.3, aside)) * (1.0 - smoothstep(far - 0.45, far - 0.1, along)) * smoothstep(0.12, 0.2, up), 1.0 - smoothstep(close - 0.6, close, -seen.z));
    return away > 0.01 && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) < away;
  }`;

/** `view`: another FRIEND_IN_VIEW, for something that sometimes stays whole. */
export function lookThrough(own, view = FRIEND_IN_VIEW) {
  const material = own.clone();
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uFriend = view;
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>\n${GONE}`).replace("#include <clipping_planes_fragment>", "#include <clipping_planes_fragment>\nif (gone(-vViewPosition, 1.5)) discard;");
  };
  material.customProgramCacheKey = () => "snow360-look-through";
  return material;
}
