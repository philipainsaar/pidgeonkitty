/**
 * Sheer cloth with glitter: lace and tulle that one can see through, with tiny flakes that twinkle.
 *
 * A material asks for it in its file: extras { glitter: { across, down, share, bright, threads } }, how many places for a flake lie
 * on one repeat of its picture, how many of them hold one (0 to 1), and how bright they are; threads: 1 keeps them out of the holes of the lace;
 * whole: 1 for cloth one cannot see through; round: 1 keeps the flakes round where the picture is stretched. Every flake lies a little
 * differently, so other flakes light up whenever the friend or the camera moves. Further away fewer and bigger ones count, so they never flicker.
 */
const GLITTER = /* glsl */ `
uniform vec4 uGlitter;
uniform float uThreads;
uniform float uRound;
vec4 glitterHash( vec2 p ) {
  vec4 q = fract( vec4( p.xyxy ) * vec4( .1031, .1030, .0973, .1099 ) );
  q += dot( q, q.wzxy + 33.33 );
  return fract( ( q.xxyz + q.yzzw ) * q.zywx );
}
/** One size of flakes at this spot: their light (rgb, already weighed) and how much they cover (a). Most lie turned away and show pink, lilac or aqua, a few flash like a tiny star. */
vec4 glitterLayer( vec2 at, mat2 shape, float pixel, float layer, vec3 facing, vec3 view ) {
  vec2 cell = floor( at ), big = floor( at / 3.2 );
  vec4 one = glitterHash( cell + layer * 17.3 ), two = glitterHash( cell + layer * 17.3 + 71.7 );
  vec2 off = abs( shape * ( fract( at ) - .35 - .3 * two.xy ) );
  float size = max( mix( .13, .32, one.y * one.y ), .6 * pixel );
  float flake = step( one.x, uGlitter.z ) * ( 1. - smoothstep( size * .7, size, max( off.x, off.y ) * .6 + length( off ) * .5 ) );
  float turn = 6.2831853 * one.z + dot( view, vec3( 23., 31., 17. ) * ( two.zwx - .3 ) ) + dot( facing, vec3( 19., 27., 21. ) * ( two.wxz - .3 ) );
  float glint = pow( .5 + .5 * sin( turn ), 5. );
  vec3 tint = .5 + .5 * cos( 6.2831853 * ( .5 + .55 * one.w + vec3( .5, .83, .17 ) ) );
  vec3 colour = mix( .36 + tint * tint, vec3( 1.9 ), glint );
  float cover = flake * ( .75 + .25 * glint );
  // the star flashes: fewer places, longer rays
  vec4 far = glitterHash( big + layer * 31.7 + 5.1 ), way = glitterHash( big + layer * 31.7 + 91.3 );
  vec2 ray = abs( shape * ( fract( at / 3.2 ) - .4 - .2 * way.xy ) ) * 3.2;
  float shine = pow( .5 + .5 * sin( 6.2831853 * far.z + dot( view, vec3( 37., 29., 41. ) * ( way.zwx - .4 ) ) + dot( facing, vec3( 31., 37., 23. ) * ( way.wxz - .4 ) ) ), 10. ) * step( far.x, uGlitter.z * 2. );
  float reach = max( 0., 1. - length( ray ) / ( 1.2 * ( .55 + .45 * shine ) ) ), thin = max( pixel, .035 );
  float star = min( 1., 1.6 * shine ) * max( reach * reach * thin * 1.8 / ( thin + 2.4 * min( ray.x, ray.y ) ), 1. - smoothstep( .12, .24, length( ray ) ) );
  star = clamp( star * 1.7, 0., 1. );
  vec3 halo = .25 + .9 * ( .5 + .5 * cos( 6.2831853 * ( .5 + .55 * far.w + vec3( .5, .83, .17 ) ) ) );
  return vec4( mix( colour * cover, mix( halo, vec3( 2.2 ), smoothstep( .35, .8, star ) ) * star, star ) * uGlitter.w, max( cover, star ) );
}
/** How the places for flakes lie on the cloth: turns a step between them into a real one, as long as the shorter side of a place is 1. */
mat2 glitterShape( vec2 at, vec3 spot ) {
  vec2 ax = dFdx( at ), ay = dFdy( at );
  vec3 px = dFdx( spot ), py = dFdy( spot );
  float det = ax.x * ay.y - ay.x * ax.y;
  if ( uRound < .5 || abs( det ) < 1e-9 ) return mat2( 1. );
  vec3 one = ( px * ay.y - py * ax.y ) / det, two = ( py * ax.x - px * ay.x ) / det;
  float a = max( length( one ), 1e-7 ), b = dot( one, two ) / a, c = sqrt( max( dot( two, two ) - b * b, 1e-12 ) );
  return mat2( a, 0., b, c ) / min( a, length( two ) );
}
/** Flakes at this spot. From further away fewer and bigger ones count, so there is always a little sparkle and never a flicker. */
vec4 glitterAt( vec2 uv, vec3 facing, vec3 view, vec3 spot ) {
  vec2 at = uv * uGlitter.xy, wide = fwidth( at );
  mat2 shape = glitterShape( at, spot );
  float pixel = max( max( wide.x, wide.y ), .0001 ), level = max( 0., log2( pixel * 9. ) ), low = floor( level );
  float a = exp2( low ), k = smoothstep( .3, .7, level - low );
  vec4 fine = glitterLayer( at / a, shape, pixel / a, low, facing, view );
  if ( level <= 0. ) return fine;
  return mix( fine, glitterLayer( at / ( 2. * a ), shape, pixel / ( 2. * a ), low + 1., facing, view ), k );
}`;

const sparkling = new WeakMap(); // source material -> the same with glitter, or itself when it asks for none

/** `material` with glitter when its file asks for it, otherwise `material` itself. */
export function withGlitter(material) {
  if (Array.isArray(material)) return material.map(withGlitter);
  if (!sparkling.has(material)) {
    let result = material;
    const wish = material.userData?.glitter;
    if (wish && material.isMeshStandardMaterial && material.map) {
      result = material.clone();
      // Sheer, but still in front of what lies behind it: holes stay open, threads of a ruffle further back do not shine through.
      if (!wish.whole) Object.assign(result, { transparent: true, depthWrite: true, alphaTest: 0.05, forceSinglePass: true });
      const uGlitter = { value: [wish.across ?? 24, wish.down ?? 16, wish.share ?? 0.4, wish.bright ?? 1] };
      const uThreads = { value: wish.threads ?? 0 };
      const uRound = { value: wish.round ?? 0 };
      result.onBeforeCompile = function (shader, renderer) {
        material.onBeforeCompile.call(this, shader, renderer);
        shader.uniforms.uGlitter = uGlitter;
        shader.uniforms.uThreads = uThreads;
        shader.uniforms.uRound = uRound;
        shader.fragmentShader = shader.fragmentShader
          .replace("#include <common>", `#include <common>\n${GLITTER}`)
          .replace("#include <opaque_fragment>", `{
            vec4 flakes = glitterAt( vMapUv, nonPerturbedNormal, normalize( vViewPosition ), vViewPosition ) * mix( 1., smoothstep( .55, .9, diffuseColor.a ), uThreads );
            float under = diffuseColor.a * ( 1. - flakes.a );
            diffuseColor.a = under + flakes.a;
            outgoingLight = ( outgoingLight * under + flakes.rgb ) / max( diffuseColor.a, .001 );
          }
          #include <opaque_fragment>`);
      };
      const key = Object.hasOwn(material, "customProgramCacheKey") ? material.customProgramCacheKey() : "";
      result.customProgramCacheKey = () => `${key}|snow360-glitter-v3`;
      sparkling.set(result, result);
    }
    sparkling.set(material, result);
  }
  return sparkling.get(material);
}
