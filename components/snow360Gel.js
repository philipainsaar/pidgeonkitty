/**
 * Thick clear glass and gel: soles of shoes one can look into, with small things floating in them.
 *
 * A see-through colour alone looks like thin foil. Glass shows three more things: what is in front of it (a window, the horizon), much more so
 * towards its edges; its own colour, deeper where one looks through more of it; and the light it bends, a bright and a dark line along its rim.
 *
 * A material asks for it in its file: extras { gel: { thick, bright, clear } }. Its own colour is the colour of the glass.
 *   thick   how much colour the glass has where one looks straight through it (0 to 1); towards the edges it gets deeper
 *   bright  how bright the reflections are
 *   core    1 for what lies in the glass and cannot be seen through (a picture, water): it only gets the light along its edges, and lies `deep` (in
 *           metres) behind the surface, so it shifts when the friend or the camera moves
 *   order   -1 for clear things inside of other glass (air bubbles): they are drawn before it
 */
import { FrontSide } from "three";

const LOOK = /* glsl */ `
uniform vec4 uGel; // thick, bright, core, deep
/** What the glass has around it: a bright sky, a white line along the horizon, soft snow below. way: a direction in the world. */
vec3 glassSky( vec3 way ) {
  vec3 sky = mix( vec3( .62, .74, .98 ), vec3( .93, .97, 1.08 ), smoothstep( .0, .9, way.y ) );
  vec3 snow = mix( vec3( .86, .84, .96 ), vec3( .5, .5, .68 ), smoothstep( .0, -.75, way.y ) );
  return mix( snow, sky, smoothstep( -.05, .04, way.y ) ) + .55 * exp( - pow( ( way.y - .05 ) / .07, 2. ) );
}
/** A window with a cross bar, seen in the glass; at: its direction, size: half its width and height. */
float glassWindow( vec3 way, vec3 at, vec2 size, float bar ) {
  vec3 side = normalize( cross( vec3( 0., 1., 0. ), at ) ), up = cross( at, side );
  float front = dot( way, at );
  vec2 p = vec2( dot( way, side ), dot( way, up ) ) / max( front, .05 ) / size;
  vec2 soft = fwidth( p ) + .07, q = abs( p );
  float pane = ( 1. - smoothstep( 1. - soft.x, 1. + soft.x, q.x ) ) * ( 1. - smoothstep( 1. - soft.y, 1. + soft.y, q.y ) );
  return step( .1, front ) * pane * ( 1. - bar * ( 1. - smoothstep( .05, .05 + soft.x, q.x ) ) );
}`;
/** The picture of a core lies deeper than its surface: look it up where the bent look meets it. */
const DEEP = /* glsl */ `
#ifdef USE_MAP
{
  vec3 toEye = normalize( vViewPosition ), face = normalize( vNormal );
  vec3 bent = refract( - toEye, face, .69 );
  vec3 slide = ( bent - face * dot( bent, face ) ) / max( - dot( bent, face ), .35 ) * uGel.w;
  vec3 px = dFdx( - vViewPosition ), py = dFdy( - vViewPosition );
  vec2 tx = dFdx( vMapUv ), ty = dFdy( vMapUv );
  vec3 rx = cross( py, face ), ry = cross( face, px );
  float area = dot( px, rx );
  vec2 shift = ( tx * dot( slide, rx ) + ty * dot( slide, ry ) ) / ( abs( area ) < 1e-12 ? 1e-12 : area );
  diffuseColor *= texture2D( map, vMapUv + clamp( shift, -.12, .12 ), -.4 );
}
#endif`;
const GLASS = /* glsl */ `
{
  vec3 toEye = normalize( vViewPosition ), flat_ = normalize( mix( nonPerturbedNormal, normal, .5 ) );
  float straight = saturate( dot( flat_, toEye ) ), edge = 1. - straight;
  float light = min( dot( reflectedLight.indirectDiffuse + reflectedLight.directDiffuse, vec3( .3, .59, .11 ) ) / max( dot( diffuseColor.rgb, vec3( .3, .59, .11 ) ), .05 ), 1.3 );
  vec3 way = reflect( - toEye, flat_ ), bent = refract( - toEye, flat_, .69 );
  float mirror = .04 + .96 * pow( edge, 5. );
  float panes = glassWindow( way, normalize( vec3( -.62, .16, .77 ) ), vec2( .2, .26 ), 1. ) + .6 * glassWindow( way, normalize( vec3( .8, .1, .55 ) ), vec2( .07, .3 ), 0. );
  vec3 world = inverseTransformDirection( way, viewMatrix );
  float streak = exp( - pow( ( world.y - .3 ) / .07, 2. ) ) * ( .55 + .45 * sin( 5. * way.x + 1. ) ); // a long lamp above
  vec3 shine = light * uGel.y * ( mirror * glassSky( world ) + .5 * streak + .8 * panes * ( .35 + .65 * smoothstep( .02, .5, edge ) ) );
  if ( uGel.z > .5 ) {
    // light runs round inside the glass and comes out along the edges of what lies in it
    outgoingLight = outgoingLight * ( 1. - .45 * smoothstep( .35, .8, edge ) ) + light * .5 * smoothstep( .72, .95, edge ) * vec3( .95, .98, 1. );
  } else {
    // the colour of the glass gathers where the way through it is long, the rim shows the world upside down
    vec3 behind = glassSky( inverseTransformDirection( vec3( bent.x, - bent.y, bent.z ), viewMatrix ) );
    vec3 tint = mix( diffuseColor.rgb, diffuseColor.rgb * diffuseColor.rgb, .3 );
    float deep = 1. - exp( - uGel.x * ( 1. + 22. * edge * edge ) );
    float line = smoothstep( .5, .68, edge ) * ( 1. - smoothstep( .72, .86, edge ) );
    vec3 body = light * mix( tint * ( .44 + .4 * behind ), tint * tint * .7, .6 * line );
    float hides = saturate( deep + .3 * line );
    float lit = saturate( max( shine.r, max( shine.g, shine.b ) ) + dot( reflectedLight.directSpecular, vec3( .5 ) ) );
    diffuseColor.a = hides + ( 1. - hides ) * lit;
    outgoingLight = ( body * hides + shine + reflectedLight.directSpecular ) / max( diffuseColor.a, .001 );
  }
}
#include <opaque_fragment>`;

const clear = new WeakMap(); // source material -> the same as glass, or itself when it asks for none

/** `material` as thick glass when its file asks for it, otherwise `material` itself. */
export function withGel(material) {
  if (Array.isArray(material)) return material.map(withGel);
  if (!clear.has(material)) {
    let result = material;
    const wish = material.userData?.gel;
    if (wish && material.isMeshStandardMaterial) {
      result = material.clone();
      const uGel = { value: [wish.thick ?? 0.2, wish.bright ?? 1, wish.core ? 1 : 0, wish.deep ?? 0] };
      if (!wish.core) Object.assign(result, { transparent: true, opacity: 1, depthWrite: true, side: FrontSide, forceSinglePass: true });
      result.onBeforeCompile = function (shader, renderer) {
        material.onBeforeCompile.call(this, shader, renderer);
        shader.uniforms.uGel = uGel;
        shader.fragmentShader = shader.fragmentShader
          .replace("#include <common>", `#include <common>\n${LOOK}`)
          .replace("#include <opaque_fragment>", GLASS);
        if (wish.deep) shader.fragmentShader = shader.fragmentShader.replace("#include <map_fragment>", DEEP);
      };
      const key = Object.hasOwn(material, "customProgramCacheKey") ? material.customProgramCacheKey() : "";
      result.customProgramCacheKey = () => `${key}|snow360-gel-v1${wish.deep ? "-deep" : ""}`;
      clear.set(result, result);
    }
    clear.set(material, result);
  }
  return clear.get(material);
}
