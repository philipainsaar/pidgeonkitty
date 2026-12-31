/**
 * Eyes of deep, clear glass, like on a real plush toy.
 *
 * The brown picture lies behind the glass: it moves against the rim when the eye is seen from another side, most in the middle
 * (alpha of the picture says how deep it is there). The white spots lie on the glass itself, drawn here, so they stay sharp up close.
 * A material opts in with glTF extras (tools/character/face_shapes.mjs): "glass": { "lights": [[u, v, half width, half height], ...] }.
 */
import { Vector4 } from "three";

const DEEP = 0.16; // how deep the picture lies in the middle, in widths of the picture

const HEAD = /* glsl */ `#include <common>
  uniform vec4 uGlassLights[2];`;

const LOOK_IN = /* glsl */ `
  vec2 glassShift = vec2( 0.0 );
  {
    vec3 across = dFdx( - vViewPosition ), down = dFdy( - vViewPosition ), n = normalize( vNormal );
    vec2 stepX = dFdx( vMapUv ), stepY = dFdy( vMapUv );
    vec3 r1 = cross( down, n ), r2 = cross( n, across );
    float area = dot( across, r1 );
    vec3 alongU = ( r1 * stepX.x + r2 * stepY.x ) * sign( area ), alongV = ( r1 * stepX.y + r2 * stepY.y ) * sign( area );
    vec3 way = refract( - normalize( vViewPosition ), n, 0.69 ); // glass bends the look inwards
    way /= max( 0.35, - dot( way, n ) );
    glassShift = vec2( dot( normalize( alongU ), way ), dot( normalize( alongV ), way ) );
  }
  vec4 sampledDiffuseColor = texture2D( map, vMapUv + ${DEEP.toFixed(2)} * texture2D( map, vMapUv ).a * glassShift );
  diffuseColor.rgb *= sampledDiffuseColor.rgb;
  float glassWhite = 0.0;
  for ( int i = 0; i < 2; i ++ ) {
    vec2 from = ( vMapUv - uGlassLights[ i ].xy ) / uGlassLights[ i ].zw;
    float away = length( from ), soft = max( 0.07, 0.8 * fwidth( away ) );
    float spot = 1.0 - smoothstep( 1.0 - soft, 1.0 + soft, away );
    float shine = 0.8 + 0.2 * ( 1.0 - smoothstep( 0.0, 1.15, length( from + vec2( 0.25, 0.4 ) ) ) ); // brightest above, where the light comes from
    diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.93, 0.905, 0.9 ) * shine, 0.97 * spot );
    glassWhite = max( glassWhite, spot );
  }`;

/** Seen from the side, glass mirrors the sky. */
const SKY = /* glsl */ `
  {
    float edge = 1.0 - clamp( dot( normalize( vNormal ), normalize( vViewPosition ) ), 0.0, 1.0 );
    outgoingLight += vec3( 0.66, 0.6, 0.62 ) * 0.2 * edge * edge * edge * ( 0.4 + 0.6 * smoothstep( -0.2, 0.7, normal.y ) ) * ( 1.0 - glassWhite );
  }
  #include <opaque_fragment>`;

const made = new WeakMap(); // source material -> glass

/** `source` as glass. */
export function withGlass(source) {
  if (!made.has(source)) {
    const material = source.clone();
    material.roughness = 0.32;
    const uGlassLights = { value: source.userData.glass.lights.map((light) => new Vector4(...light)) };
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uGlassLights = uGlassLights;
      shader.fragmentShader = shader.fragmentShader.replace("#include <common>", HEAD).replace("#include <map_fragment>", LOOK_IN).replace("#include <opaque_fragment>", SKY);
    };
    material.customProgramCacheKey = () => "snow360-glass-eyes-v1";
    made.set(source, material);
    made.set(material, material);
  }
  return made.get(source);
}
