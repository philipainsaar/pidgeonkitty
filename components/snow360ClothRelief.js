/**
 * Raised cloth: embroidery, lace and knit that look round and thick, not printed.
 *
 * The game lights everything softly from all sides. Such light has no direction, so the bumps of a cloth hardly show, only
 * the sun brings them out. Clothes with a full set of pictures (colour, bumps, shine, shadow) ask for this helper in their
 * file: extras { relief: { light, shine } }. A soft lamp at the upper left of the viewer then lights the small bumps, and only them:
 * the cloth as a whole keeps its colour and brightness.
 */
const BOUNCE = /* glsl */ `
uniform vec2 uRelief;
/** Shadow in a hollow of coloured cloth: light bounces between its threads, so a pale pink hollow is a deeper pink and never grey. */
vec3 inHollow( float open, vec3 colour ) {
  vec3 a = 2.0404 * colour - .3324, b = -4.7951 * colour + .6417, c = 2.7552 * colour + .6903;
  return clamp( max( vec3( open ), ( ( open * a + b ) * open + c ) * open ), 0., 1. );
}`;
const RELIEF = /* glsl */ `
{
  vec3 lamp = vec3( -.46, .7, .546 );
  #ifdef USE_AOMAP
    float open = ( texture2D( aoMap, vAoMapUv ).r - 1. ) * aoMapIntensity + 1.;
  #else
    float open = 1.;
  #endif
  float raised = dot( normal - nonPerturbedNormal, lamp );
  float lit = clamp( 1. + uRelief.x * raised, .35, 1.5 );
  reflectedLight.indirectDiffuse *= inHollow( open, diffuseColor.rgb ) * inHollow( min( lit, 1. ), diffuseColor.rgb ) * max( lit, 1. );
  reflectedLight.directDiffuse *= inHollow( mix( 1., open, .6 ), diffuseColor.rgb );
  // the threads shine a little where they face the lamp, and not in the hollows
  float rough = max( material.roughness, .2 ), a2 = rough * rough * rough * rough;
  float nh = saturate( dot( normal, normalize( lamp + geometryViewDir ) ) ), d = nh * nh * ( a2 - 1. ) + 1.;
  reflectedLight.directSpecular += uRelief.y * open * open * .04 * min( a2 / ( d * d ), 12. );
}`;

const raisedOnes = new WeakMap(); // source material -> the same with relief, or itself when it asks for none

/** `material` with light on its small bumps when its file asks for it, otherwise `material` itself. */
export function withClothRelief(material) {
  if (Array.isArray(material)) return material.map(withClothRelief);
  if (!raisedOnes.has(material)) {
    let result = material;
    const wish = material.userData?.relief;
    if (wish && material.isMeshStandardMaterial && material.normalMap) {
      result = material.clone();
      const uRelief = { value: [wish.light ?? 1, wish.shine ?? 1] };
      result.onBeforeCompile = function (shader, renderer) {
        material.onBeforeCompile.call(this, shader, renderer);
        shader.uniforms.uRelief = uRelief;
        shader.fragmentShader = shader.fragmentShader
          .replace("#include <common>", `#include <common>\n${BOUNCE}`)
          .replace("#include <aomap_fragment>", RELIEF);
      };
      const key = Object.hasOwn(material, "customProgramCacheKey") ? material.customProgramCacheKey() : "";
      result.customProgramCacheKey = () => `${key}|snow360-relief-v2`;
      raisedOnes.set(result, result);
    }
    raisedOnes.set(material, result);
  }
  return raisedOnes.get(material);
}
