/**
 * Any wardrobe item in any colour (the rainbow bar in the Style Studio).
 *
 * The item's own pictures stay as they are: the graphics card turns the main colour of an item into the chosen hue
 * while it draws, with its shading, pattern, white parts and metal kept. So there are no extra files, and a new
 * colour shows at once. An item without a chosen colour ("Standard") keeps the very material it always had.
 *
 * What the main colour of each item is stands in snow360ItemColours.js (made by tools/wardrobe/item_colours.mjs).
 * Hues are degrees, 0 to 359, in the OKLab colour space: 0 pink, 45 orange, 95 yellow, 165 mint, 245 blue, 305 purple.
 */
import { ITEM_COLOURS } from "./snow360ItemColours.js";

/** One main colour; many colours side by side; or black, white and grey. */
const KINDS = { main: 0, many: 1, grey: 2 };
const RADIANS = Math.PI / 180;

/** Can this item have another colour? */
export const canColour = (itemId) => Object.hasOwn(ITEM_COLOURS, itemId);

/** The item's own hue, where the bar stands as long as it is "Standard". */
export const ownHue = (itemId) => ITEM_COLOURS[itemId]?.[1] ?? 0;

/** A hue from 0 to 359, or null for anything that is not a number. */
export const cleanHue = (hue) => (typeof hue === "number" && Number.isFinite(hue) ? ((Math.round(hue) % 360) + 360) % 360 : null);

/** A pretty light tone of a hue, for the bar and its knob: "rgb(...)". */
export function hueTone(hue) {
  const angle = hue * RADIANS;
  const light = 0.81 + 0.08 * Math.cos(angle - 1.75); // yellow is a light colour, blue and purple are darker ones
  const [a, b] = [0.125 * Math.cos(angle), 0.125 * Math.sin(angle)];
  const [l, m, s] = [
    light + 0.3963377774 * a + 0.2158037573 * b, light - 0.1055613458 * a - 0.0638541728 * b, light - 0.0894841775 * a - 1.291485548 * b,
  ].map((x) => x ** 3);
  const rgb = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ].map((x) => Math.min(1, Math.max(0, x))).map((x) => Math.round(255 * (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055)));
  return `rgb(${rgb.join(", ")})`;
}

/** The rainbow bar, from hue 0 on the left to 359 on the right. */
export const HUE_BAR = `linear-gradient(90deg, ${Array.from({ length: 25 }, (_, i) => hueTone(i * 15)).join(", ")})`;

const SHADER = /* glsl */`
uniform float uColourTo;   // the chosen hue, in radians
uniform vec4 uColourOwn;   // the item itself: kind, hue, how strong, how light
vec3 colourToLab( vec3 c ) {
  c = max( c, vec3( 0. ) );
  vec3 t = vec3( dot( c, vec3( .4122214708, .5363325363, .0514459929 ) ), dot( c, vec3( .2119034982, .6806995451, .1073969566 ) ), dot( c, vec3( .0883024619, .2817188376, .6299787005 ) ) );
  t = pow( t, vec3( 1. / 3. ) );
  return vec3( dot( t, vec3( .2104542553, .793617785, -.0040720468 ) ), dot( t, vec3( 1.9779984951, -2.428592205, .4505937099 ) ), dot( t, vec3( .0259040371, .7827717662, -.808675766 ) ) );
}
vec3 colourToRgb( vec3 c ) {
  vec3 t = vec3( c.x + .3963377774 * c.y + .2158037573 * c.z, c.x - .1055613458 * c.y - .0638541728 * c.z, c.x - .0894841775 * c.y - 1.291485548 * c.z );
  t = t * t * t;
  return vec3( dot( t, vec3( 4.0767416621, -3.3077115913, .2309699292 ) ), dot( t, vec3( -1.2684380046, 2.6097574011, -.3413193965 ) ), dot( t, vec3( -.0041960863, -.7034186147, 1.707614701 ) ) );
}
// The same lightness, only a little less strong where a screen cannot show the colour.
vec3 colourFit( vec3 lab ) {
  vec3 g = vec3( clamp( lab.x * lab.x * lab.x, 0., 1. ) );
  vec3 d = colourToRgb( lab ) - g;
  float k = 1.;
  for ( int i = 0; i < 3; i ++ ) {
    if ( d[ i ] > 1e-5 ) k = min( k, ( 1. - g[ i ] ) / d[ i ] );
    if ( d[ i ] < - 1e-5 ) k = min( k, - g[ i ] / d[ i ] );
  }
  return g + d * clamp( k, 0., 1. );
}
vec3 recolour( vec3 rgb, float amount ) {
  vec3 lab = colourToLab( rgb );
  float light = lab.x, strong = length( lab.yz ), own = uColourOwn.y, change, hue;
  if ( uColourOwn.x < 1.5 ) {
    float away = strong > 1e-4 ? atan( lab.z, lab.y ) - own : 0.;
    away = atan( sin( away ), cos( away ) );
    change = smoothstep( .012, .045, strong ); // white and black parts stay
    if ( uColourOwn.x < .5 ) {
      change *= 1. - smoothstep( .75, 1.25, abs( away ) ); // other colours in the pattern stay
      hue = uColourTo + away * .8;
    } else hue = uColourTo + .6 * sin( away ); // many colours come closer together, but stay different
    strong *= clamp( .07 / max( uColourOwn.z, .02 ), 1., 2.2 ); // very pale items get enough colour to see it
    float natural = .13 * ( cos( uColourTo - 1.83 ) - cos( own - 1.83 ) ); // yellow is light, blue is dark
    light += natural * .8 * smoothstep( .06, .18, uColourOwn.z ) * smoothstep( 0., .35, light ) * ( 1. - smoothstep( .9, 1., light ) );
  } else {
    float dark = 1. - smoothstep( .25, .6, light );
    change = ( 1. - smoothstep( .02, .06, strong ) ) * ( 1. - smoothstep( .22, .42, abs( light - uColourOwn.w ) ) );
    hue = uColourTo;
    strong = mix( .085, .12, dark );
    light = mix( light - .07 * smoothstep( .75, .95, light ), .36 + .5 * light, dark );
  }
  // Dark yellow looks like mud: make it a warm gold.
  float gold = exp( - pow( ( uColourTo - 1.8 ) / .42, 2. ) ) * ( 1. - smoothstep( .6, .88, light ) );
  hue -= .4 * gold;
  light += .09 * gold * smoothstep( .12, .4, light );
  strong *= 1. + .15 * gold;
  return mix( rgb, colourFit( vec3( light, strong * cos( hue ), strong * sin( hue ) ) ), change * amount );
}`;

const settings = new Map(); // item id -> what the shader needs to know; shared by all materials of the item
function settingsOf(itemId) {
  if (!settings.has(itemId)) {
    const [kind, hue, strong, light] = ITEM_COLOURS[itemId];
    settings.set(itemId, { uColourTo: { value: 0 }, uColourOwn: { value: [KINDS[kind], hue * RADIANS, strong, light] } });
  }
  return settings.get(itemId);
}

const coloured = new WeakMap(); // the item's own material -> item id -> the same material that can change colour
function colouredMaterial(material, itemId) {
  if (!material.isMeshStandardMaterial) return material;
  if (!coloured.has(material)) coloured.set(material, new Map());
  const versions = coloured.get(material);
  if (!versions.has(itemId)) {
    const copy = material.clone();
    copy.onBeforeCompile = function (shader, renderer) {
      material.onBeforeCompile.call(this, shader, renderer); // metal shine and fluff
      Object.assign(shader.uniforms, settingsOf(itemId));
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", `#include <common>\n${SHADER}`)
        .replace("#include <metalnessmap_fragment>", `#include <metalnessmap_fragment>
          diffuseColor.rgb = recolour( diffuseColor.rgb, 1. - smoothstep( .3, .7, metalnessFactor ) );`)
        .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
          {
            float most = max( emissive.r, max( emissive.g, emissive.b ) ); // how bright the lamp is, not its picture
            if ( most > 0. ) totalEmissiveRadiance = most * recolour( totalEmissiveRadiance / most, 1. );
          }`);
    };
    copy.customProgramCacheKey = () => `${material.customProgramCacheKey()}|snow360-colour-v1`;
    versions.set(itemId, copy);
  }
  return versions.get(itemId);
}

const standard = new WeakMap(); // mesh -> [the material it was given, the material it shows in its place]

/**
 * Shows one item's meshes in `hue`, or as they always were when `hue` is null. Quick enough to call on every move of the bar.
 * All copies of an item on screen share one hue: they are the same friend (the mirror, the start, the game).
 */
export function paintItem(meshes, itemId, hue) {
  const to = canColour(itemId) ? cleanHue(hue) : null;
  if (to !== null) settingsOf(itemId).uColourTo.value = to * RADIANS;
  for (const mesh of meshes) {
    const [given, shown] = standard.get(mesh) || [];
    const own = given && mesh.material === shown ? given : mesh.material; // dressed anew in between: start from that
    const next = to === null ? own : Array.isArray(own) ? own.map((one) => colouredMaterial(one, itemId)) : colouredMaterial(own, itemId);
    if (mesh.material !== next) mesh.material = next;
    if (next === own) standard.delete(mesh);
    else standard.set(mesh, [own, next]);
  }
}
