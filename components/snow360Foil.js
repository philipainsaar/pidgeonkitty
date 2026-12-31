/**
 * Rainbow foil: shiny cloth whose colour drifts when the friend or the camera moves, like mother of pearl.
 *
 * A material asks for it in its file: extras { foil: { shift, shine } }. shift: how far its own colour turns round the rainbow
 * (radians: at 1 pink reaches lilac on one side and peach on the other), shine: how bright the soft lamps are that it reflects.
 * It starts from the colour the cloth has on this spot, so it also goes with a colour chosen in the Style Studio.
 *
 * clear: [ a, b ] makes it see-through, like holographic vinyl: how much it hides where one looks straight at it (a) and along its edges and
 * folds (b). Its lights stay bright. The fur and the clothes below are drawn, so such parts need their room (snow360OutfitFit.js).
 */
import { FrontSide } from "three";

const TURN = /* glsl */ `
uniform vec2 uFoil;
uniform vec2 uClear;
/** Turns a colour round the grey axis by an angle, as bright as before. */
vec3 foilTurn( vec3 colour, float angle ) {
  const vec3 grey = vec3( .57735 );
  vec3 turned = max( colour * cos( angle ) + cross( grey, colour ) * sin( angle ) + grey * dot( grey, colour ) * ( 1. - cos( angle ) ), 0. );
  const vec3 eye = vec3( .3, .59, .11 );
  return turned * dot( colour, eye ) / max( dot( turned, eye ), .001 );
}`;
const DRIFT = /* glsl */ `
vec3 foilEye = normalize( vViewPosition );
vec3 foilWay = reflect( -foilEye, normalize( mix( nonPerturbedNormal, normal, .7 ) ) );
float foilEdge = 1. - saturate( dot( nonPerturbedNormal, foilEye ) );
{
  float wave = 2.3 * foilWay.y + 1.7 * foilWay.x + 2.6 * foilEdge;
  diffuseColor.rgb = foilTurn( diffuseColor.rgb, - uFoil.x * ( .35 + sin( wave * 1.9 + .4 ) ) * smoothstep( 0., .12, foilEdge + .1 ) );
  diffuseColor.a *= mix( uClear.x, uClear.y, smoothstep( .04, .8, mix( foilEdge, 1. - saturate( dot( normal, foilEye ) ), .6 ) ) );
}
#include <lights_physical_fragment>`;
const SHINE = /* glsl */ `
{
  float bright = dot( reflectedLight.indirectDiffuse + reflectedLight.directDiffuse, vec3( .3, .59, .11 ) ) / max( dot( diffuseColor.rgb, vec3( .3, .59, .11 ) ), .05 );
  // two soft lamps and the bright line of the horizon
  float lamp = smoothstep( .8, .985, dot( foilWay, vec3( -.52, .74, .426 ) ) ) + .6 * smoothstep( .86, .99, dot( foilWay, vec3( .78, .42, .46 ) ) );
  float line = exp( - pow( ( foilWay.y - .06 ) / .09, 2. ) ) * smoothstep( .35, .9, foilEdge );
  outgoingLight += uFoil.y * min( bright, 1.2 ) * ( .5 * lamp + .22 * line ) * mix( vec3( 1. ), foilTurn( diffuseColor.rgb, 1.2 ) * 1.4, .45 );
  outgoingLight += step( uClear.x, .99 ) * diffuseColor.rgb * max( 0., .8 - bright ); // light comes through it: never dark in the shade
  diffuseColor.a += step( uClear.x, .99 ) * ( 1. - diffuseColor.a ) * saturate( dot( reflectedLight.directSpecular, vec3( .4 ) ) + uFoil.y * ( .55 * lamp + .3 * line ) );
}
#include <opaque_fragment>`;

const shimmering = new WeakMap(); // source material -> the same as foil, or itself when it asks for none

/** `material` as rainbow foil when its file asks for it, otherwise `material` itself. */
export function withFoil(material) {
  if (Array.isArray(material)) return material.map(withFoil);
  if (!shimmering.has(material)) {
    let result = material;
    const wish = material.userData?.foil;
    if (wish && material.isMeshStandardMaterial) {
      result = material.clone();
      const uFoil = { value: [wish.shift ?? 0.7, wish.shine ?? 1] };
      const uClear = { value: wish.clear || [1, 1] };
      if (wish.clear) Object.assign(result, { transparent: true, depthWrite: true, side: FrontSide, forceSinglePass: true }); // its far side does not show through
      result.onBeforeCompile = function (shader, renderer) {
        material.onBeforeCompile.call(this, shader, renderer);
        shader.uniforms.uFoil = uFoil;
        shader.uniforms.uClear = uClear;
        shader.fragmentShader = shader.fragmentShader
          .replace("#include <common>", `#include <common>\n${TURN}`)
          .replace("#include <lights_physical_fragment>", DRIFT)
          .replace("#include <opaque_fragment>", SHINE);
      };
      const key = Object.hasOwn(material, "customProgramCacheKey") ? material.customProgramCacheKey() : "";
      result.customProgramCacheKey = () => `${key}|snow360-foil-v3`;
      shimmering.set(result, result);
    }
    shimmering.set(material, result);
  }
  return shimmering.get(material);
}
