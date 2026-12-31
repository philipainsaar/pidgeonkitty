/**
 * Light that is not there costs nothing. three.js works out two things for every dot of the picture even when they come to nothing:
 *
 *   lamps        as much work as the sun, also by day when they are off, and for everything out of their reach. three.js knows whether
 *                a lamp reaches a dot (directLight.visible); here it is asked first
 *   reflections  of the world around: nothing in the meadow or on the slope reflects a picture of it, so all of that was multiplied by zero
 *
 * The picture stays exactly the same. Import this before anything is drawn.
 */
import { ShaderChunk } from "three";

const LAMP = "RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );";
const MIRROR = "#if defined( RE_IndirectSpecular )";

/** The lights of all surfaces, with the lamps asked first. The sun is always there and stays as it is. */
export function sparedLamps(chunk) {
  const from = chunk.indexOf("#if ( NUM_POINT_LIGHTS > 0 )"), to = from < 0 ? -1 : chunk.indexOf("#endif", chunk.indexOf(LAMP, from));
  if (to < 0 || chunk.includes(`if ( directLight.visible ) ${LAMP}`)) return chunk;
  return chunk.slice(0, from) + chunk.slice(from, to).replace(LAMP, `if ( directLight.visible ) ${LAMP}`) + chunk.slice(to);
}
/** Reflections only for surfaces that have something to reflect. */
export const sparedMirrors = (chunk) => chunk.replace(new RegExp(`${MIRROR.replace(/[()]/g, "\\$&")}(?! &&)`), `${MIRROR} && defined( USE_ENVMAP )`);

ShaderChunk.lights_fragment_begin = sparedLamps(ShaderChunk.lights_fragment_begin);
ShaderChunk.lights_fragment_end = sparedMirrors(ShaderChunk.lights_fragment_end);
