/**
 * Neon signs: bent glass tubes that really give light.
 *
 * The game softens all bright colours, which makes a lamp pale. Neon light is left out of that: a tube is white hot where one looks into it
 * and shows its pure colour at its sides, and its light lies round it, on the armour and in the air. It needs no lamp of the scene, so at
 * night in the meadow it shines most. It breathes very slowly, a little in each sign, and stands still for people who asked for less movement.
 *
 * A material asks for it in its file: extras { neon: { part, strong } }. part: "tube" the glass, "air" the light close round it (a wider
 * tube that fades to its sides), "pool" the light on what is behind it (its picture says how much). strong: how bright.
 * "print": neon light in a printed cloth. The cloth stays cloth, with its bumps and shine, and the picture of its own light (emissiveTexture)
 * lies on top as bright as a pool. This one light changes with the colour of the item, because it belongs to its pattern.
 * A sign keeps its own colours when its item gets another one in the Style Studio: pink light on mint armour stays pink.
 */
import { CustomBlending, OneFactor, OneMinusSrcAlphaFactor } from "three";

const PARTS = { tube: 0, air: 1, pool: 2, print: 3 };
const still = typeof matchMedia === "function" ? matchMedia("(prefers-reduced-motion: reduce)") : null;
/** How bright the light is at a moment (milliseconds): a calm breath of about four seconds, never dark. */
export const neonBreath = (ms) => 1 + 0.1 * Math.sin(ms / 640) + 0.03 * Math.sin(ms / 270 + 1);
const uNeonBreath = { get value() { return still?.matches ? 1 : neonBreath(performance.now()); } };

const LIGHT = /* glsl */ `
{
  float ahead = saturate( dot( normalize( vNormal ), normalize( vViewPosition ) ) );
  vec3 pure = diffuse; // its own colour, as before snow360Colours.js
  #ifdef USE_MAP
    pure *= sampledDiffuseColor.rgb;
  #endif
  #if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )
    pure *= vColor.rgb;
  #endif
  pure /= max( max( pure.r, pure.g ), max( pure.b, .001 ) );
  if ( uNeon.x < .5 ) outgoingLight = min( mix( pure, vec3( 1. ), .86 * smoothstep( .3, .97, ahead ) ) * mix( .8, 1., ahead ) * ( .85 + .15 * uNeonBreath ), 1. );
  else {
    outgoingLight = pure;
    diffuseColor.a = saturate( uNeon.y * uNeonBreath * ( uNeon.x < 1.5 ? pow( ahead, 2.2 ) : diffuseColor.a ) );
  }
}
#include <opaque_fragment>`;
const PRINT = /* glsl */ `#include <tonemapping_fragment>
{
  vec3 light = neonPrint * uNeon.y * uNeonBreath;
  float much = smoothstep( .12, .7, max( light.r, max( light.g, light.b ) ) ); // the lines cover the cloth, the soft light round them only makes it brighter
  gl_FragColor.rgb = min( gl_FragColor.rgb * ( 1. - .72 * much ) + light, 1. );
}`;

const shining = new WeakMap(); // source material -> the same as neon light, or itself when it asks for none

/** `material` as neon light when its file asks for it, otherwise `material` itself. */
export function withNeon(material) {
  if (Array.isArray(material)) return material.map(withNeon);
  if (!shining.has(material)) {
    let result = material;
    const wish = material.userData?.neon;
    if (wish && material.isMeshStandardMaterial) {
      result = material.clone();
      result.toneMapped = false;
      // Light lies on top: it colours what is behind it and makes it brighter, and hides nothing.
      if (wish.part === "air" || wish.part === "pool") Object.assign(result, { transparent: true, depthWrite: false, forceSinglePass: true, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor });
      if (wish.part === "pool") Object.assign(result, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -120 }); // it lies on the armour and never sinks into it
      if (wish.part === "print") result.toneMapped = material.toneMapped; // the game softens the cloth as ever, only its light is left out
      const uNeon = { value: [PARTS[wish.part] ?? 0, wish.strong ?? 1] };
      result.onBeforeCompile = function (shader, renderer) {
        material.onBeforeCompile.call(this, shader, renderer);
        shader.uniforms.uNeon = uNeon;
        shader.uniforms.uNeonBreath = uNeonBreath;
        shader.fragmentShader = shader.fragmentShader.replace("#include <common>", "#include <common>\nuniform vec2 uNeon;\nuniform float uNeonBreath;");
        if (wish.part === "print") shader.fragmentShader = shader.fragmentShader
          .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\nvec3 neonPrint = totalEmissiveRadiance;\ntotalEmissiveRadiance = vec3( 0. );")
          .replace("#include <tonemapping_fragment>", PRINT);
        else shader.fragmentShader = shader.fragmentShader
          .replace("#include <opaque_fragment>", LIGHT)
          .replace("#include <premultiplied_alpha_fragment>", "if ( uNeon.x > .5 ) { gl_FragColor.rgb *= gl_FragColor.a; gl_FragColor.a *= .72; }");
      };
      const key = Object.hasOwn(material, "customProgramCacheKey") ? material.customProgramCacheKey() : "";
      result.customProgramCacheKey = () => `${key}|snow360-neon-${wish.part === "print" ? "print-v1" : "v2"}`;
      shining.set(result, result);
    }
    shining.set(material, result);
  }
  return shining.get(material);
}
