/**
 * The plush coat of the friends: soft fur, like on a real plush toy.
 *
 * One small picture of hairs (snow360PlushFurs.js has the two kinds of fur) is laid over the body from three sides (front, side, top),
 * by the place on the resting body. So the hairs have one size on every friend, do not slide when it moves and have no seams.
 *   withPlushCoat(material)   the skin with the roots of the hairs: light tips, darker roots, soft bumps, a glow at the outline
 *   createPlushLayers(mesh)   thin layers above it, each a slice through the same hairs: together they are the pile
 *   closeAround(body, eyes)   where the eyes are, so that no dark ring stays around them while they are closed
 *   seamOf(line, body)        the line of a closed eye, in the colour of the fur
 *   showPlushLayers(...)      only as many of them as can be seen: all up close, one or two on the slope
 *   plushReady(root)          a promise while the picture of its fur is still loading, otherwise null
 * A material opts in with glTF extras (tools/character/plush_skins.mjs): "plush": { "unit": metres in one unit of its points,
 * "short": true for eyelids: their longer hairs only come out while the eye closes, "velvet": true for the short fur,
 * "lid": colour of the eyelids: the dark edge painted around the eyes turns into it while they close }.
 * In its picture, alpha 1 is fur, a little less is shorter fur, and 0.5 is the top of something smooth that stands out (stars, noses, mouths).
 * "strong": true keeps strong colours free of the white shine of velvet (all but the cat).
 * On velvet, 0.375 is the dark edge of the eyes, and less than 0.3 something shiny.
 * Cloth presses the hairs flat: `plushPressed` of a point is 0 for free fur and 1 for none (snow360OutfitFit.js).
 */
import { Box3, BufferAttribute, CustomBlending, FrontSide, Matrix4, OneFactor, SkinnedMesh, Vector3, ZeroFactor } from "three";
import { FUR_DYE, dyeFur, furValues, lookUp } from "./snow360FriendColours.js";
import { fluffWanted } from "./snow360GarmentFur.js";
import { withGlass } from "./snow360GlassEyes.js";
import { TUFTS, VELVET, furOf } from "./snow360PlushFurs.js";

const VERTEX_HEAD = /* glsl */ `#include <common>
  attribute float plushPressed;
  uniform float uPlushUnit;
  uniform float uPlushLayer;
  varying vec3 vPlush;
  varying vec3 vPlushNormal;
  #ifdef PLUSH_WOOL
    attribute vec4 _wool; // where the surface of the wool looks to, and how much of this place is wool
    attribute float _puff; // metres that the wool stands off the skin
    varying float vWoolly;
  #endif`;

const standUp = (fur) => /* glsl */ `#include <skinning_vertex>
  #ifdef PLUSH_LID
    float plushFlat = max( plushPressed, 1.0 - smoothstep( 0.004, 0.022, distance( vPlush, position * uPlushUnit ) ) ); // unfolded this far
    float plushBehind = 1.0;
  #else
    float plushFlat = plushPressed;
    float plushBehind = 0.85;
  #endif
  float plushUp = uPlushLayer * ${fur.wool ? `mix( ${fur.length.toFixed(4)}, ${fur.wool.length.toFixed(4)}, smoothstep( 0.4, 0.9, _wool.w ) )` : fur.length.toFixed(4)} / uPlushUnit * ( 1.0 - plushFlat );
  transformed += normalize( objectNormal ) * plushUp;`;

/** Hairs count as almost as far away as the skin they grow on, so they never cover cloth that lies flat on it. */
const UNDER_CLOTHES = /* glsl */ `#include <project_vertex>
  vec4 plushRoot = projectionMatrix * ( mvPosition - vec4( 0.0, 0.0, plushBehind * plushUp * length( modelViewMatrix[ 0 ].xyz ), 0.0 ) );
  gl_Position.z = plushRoot.z / plushRoot.w * gl_Position.w;`;

const FRAGMENT_HEAD = /* glsl */ `#include <common>
  uniform sampler2D uPlushHairs;
  uniform float uPlushLayer;
  varying vec3 vPlush;
  varying vec3 vPlushNormal;
  vec3 plushSlope;
  float plushSmooth = 0.0;
  #ifdef PLUSH_WOOL
    uniform sampler2D uPlushWool;
    varying float vWoolly;
  #endif
  #ifdef PLUSH_VELVET
    uniform float uPlushShut;
    uniform vec3 uPlushLid;
    uniform vec3 uPlushEyes[ 4 ]; // for each eye its middle and one through its reach
    float plushGloss = 0.0;
    float plushRound = 0.0; // 1 around an eye that closes
  #endif
  ${FUR_DYE}`;

/** The hairs at this place: how high, how light, and how they slope. */
const hairs = (fur) => /* glsl */ `#include <color_fragment>
  {
    #ifdef USE_MAP
      plushSmooth = clamp( 2.0 - 2.0 * sampledDiffuseColor.a, 0.0, 1.0 );
      diffuseColor.a = 1.0;
    #endif
    if ( uFurNew > 0.5 ) diffuseColor.rgb = furDyed( diffuseColor.rgb, ${fur.wool ? "smoothstep( 0.3, 0.7, vWoolly )" : "smoothstep( 0.1, 0.25, plushSmooth )"} ); // another colour than its own
    #ifdef USE_MAP
      #ifdef PLUSH_VELVET
        plushGloss = 1.0 - smoothstep( 0.2, 0.4, sampledDiffuseColor.a );
        // The dark edge of the eyes gets the colour of the fur while they close, and at last its hairs. Where it runs out into the fur
        // it is a little dark as well: that was a thin ring around closed eyes.
        float around = min( length( ( vPlush - uPlushEyes[ 0 ] ) * uPlushEyes[ 1 ] ), length( ( vPlush - uPlushEyes[ 2 ] ) * uPlushEyes[ 3 ] ) );
        around = 1.0 - smoothstep( 1.2, 1.4, around );
        plushRound = around * min( 1.0, 4.0 * uPlushShut );
        float bright = max( diffuseColor.r, max( diffuseColor.g, diffuseColor.b ) ) / max( uPlushLid.r, max( uPlushLid.g, uPlushLid.b ) );
        float edge = min( 1.0, 4.0 * uPlushShut ) * smoothstep( 0.28, 0.33, sampledDiffuseColor.a ) * max( 1.0 - smoothstep( 0.42, 0.48, sampledDiffuseColor.a ), around * ( 1.0 - smoothstep( 0.96, 0.995, sampledDiffuseColor.a ) ) ) * ( 1.0 - smoothstep( mix( 0.6, 0.94, around ), mix( 0.9, 1.0, around ), bright ) );
        diffuseColor.rgb = mix( diffuseColor.rgb, uPlushLid, edge );
        plushSmooth *= 1.0 - max( 0.95 * edge, plushRound ) * smoothstep( 0.6, 1.0, uPlushShut );
      #endif
    #endif
    vec3 at = vPlush / ${fur.tile.toFixed(3)};
    vec4 fromX = vec4( 0.5 ), fromY = vec4( 0.5 ), fromZ = vec4( 0.5 );${fur.wool ? `
    float woolly = smoothstep( 0.44, 0.56, vWoolly );
    if ( woolly < 1.0 )` : ""} { // where there is nothing but wool, nobody sees the short hairs: looking them up would only cost time
      fromX = texture2D( uPlushHairs, at.zy );
      fromY = texture2D( uPlushHairs, at.xz + 0.37 );
      fromZ = texture2D( uPlushHairs, at.xy + 0.71 );
    }
    // Where two sides meet, the longer hair lies on top.
    vec3 side = 0.15 + vec3( fromX.b, fromY.b, fromZ.b );
    side *= side * pow( abs( normalize( vPlushNormal ) ), vec3( 6.0 ) );
    side /= side.x + side.y + side.z;
    vec2 hair = side.x * fromX.ba + side.y * fromY.ba + side.z * fromZ.ba;
    float fluff = 1.0 - smoothstep( 0.16, 0.36, plushSmooth );${fur.wool ? `
    vec2 curl = vec2( 0.0 );
    vec3 curlSlope = vec3( 0.0 );
    if ( woolly > 0.0 ) {
      vec3 spot = vPlush / ${fur.wool.tile.toFixed(3)};
      vec4 curlX = texture2D( uPlushWool, spot.zy ), curlY = texture2D( uPlushWool, spot.xz + 0.37 ), curlZ = texture2D( uPlushWool, spot.xy + 0.71 );
      vec3 part = 0.15 + vec3( curlX.b, curlY.b, curlZ.b );
      part *= part * pow( abs( normalize( vPlushNormal ) ), vec3( 5.0 ) );
      part /= part.x + part.y + part.z;
      curl = part.x * curlX.ba + part.y * curlY.ba + part.z * curlZ.ba;
      curlX.rg -= 0.5; curlY.rg -= 0.5; curlZ.rg -= 0.5;
      curlSlope = ${(2 * fur.wool.slope * fur.wool.bend / fur.bend).toFixed(2)} * ( part.x * vec3( 0.0, curlX.g, curlX.r ) + part.y * vec3( curlY.r, 0.0, curlY.g ) + part.z * vec3( curlZ.r, curlZ.g, 0.0 ) );
      hair = mix( hair, curl, woolly );
    }` : ""}
    if ( uPlushLayer > 0.0 ) {
      float grown = 1.0 - smoothstep( 0.0, 0.15, plushSmooth );
      if ( uPlushLayer > grown ) discard;
      diffuseColor.a = clamp( 0.5 + ( hair.x - 0.95 * uPlushLayer / grown ) / ( 0.02 + 0.7 * fwidth( hair.x ) ), 0.0, 1.0 );
      if ( diffuseColor.a < 0.05 ) discard;
    }
    vec2 sx = fromX.rg - 0.5, sy = fromY.rg - 0.5, sz = fromZ.rg - 0.5;
    plushSlope = ${(2 * fur.slope).toFixed(1)} * fluff * ( side.x * vec3( 0.0, sx.y, sx.x ) + side.y * vec3( sy.x, 0.0, sy.y ) + side.z * vec3( sz.x, sz.y, 0.0 ) );
${fur.wool ? "    plushSlope = mix( plushSlope, curlSlope, woolly );\n" : ""}    vec3 own = diffuseColor.rgb;
    float white = min( own.r, min( own.g, own.b ) );
    float across = 1.0 - abs( dot( normalize( vNormal ), normalize( vViewPosition ) ) );${fur.shade}${fur.wool ? `{${fur.wool.shade}
      fur = mix( fur, wool, woolly );
    }` : ""}
    diffuseColor.rgb = mix( own, fur, fluff );
  }`;

/** Bends the light over the tufts, and over stars and noses, which stand out from the fur. */
const bumps = (fur) => /* glsl */ `#include <normal_fragment_maps>
  {
    vec3 across = dFdx( - vViewPosition ), down = dFdy( - vViewPosition );
    vec3 restAcross = dFdx( vPlush ), restDown = dFdy( vPlush );
    float larger = ( length( across ) + length( down ) ) / max( length( restAcross ) + length( restDown ), 1e-9 );
    vec2 rise = ${fur.bend} * larger * vec2( dot( plushSlope, restAcross ), dot( plushSlope, restDown ) );
    #if defined( USE_MAP ) && ! defined( PLUSH_HAIRS ) // no hairs grow on what stands out, so they need not look for it
      vec2 stepX = dFdx( vMapUv ), stepY = dFdy( vMapUv );
      float here = texture2D( map, vMapUv ).a;
      #ifdef PLUSH_VELVET
        larger *= 1.0 - plushRound;
      #endif
      rise -= ${fur.raised} * larger * vec2( texture2D( map, vMapUv + stepX ).a - here, texture2D( map, vMapUv + stepY ).a - here );
    #endif
    vec3 r1 = cross( down, normal ), r2 = cross( normal, across );
    float area = dot( across, r1 ) * faceDirection;
    normal = normalize( abs( area ) * normal - sign( area ) * ( rise.x * r1 + rise.y * r2 ) );
  }`;

/** Light that wanders through the pile and comes out again everywhere, most of all at the outline. */
const glow = ({ glow: [much, edge, tips], name }) => /* glsl */ `
  {
    float edge = 1.0 - clamp( dot( normalize( vNormal ) * faceDirection, normalize( vViewPosition ) ), 0.0, 1.0 );
    outgoingLight += diffuseColor.rgb * ( ( ${much} + ( ${edge} + ${tips} * uPlushLayer ) * edge * edge * edge ) * ${name !== "tufts" ? "1.0" : "( 1.0 - plushSmooth )"} );
  }
  #include <opaque_fragment>`;

const coats = new WeakMap(); // source material -> [the skin, layer 1, layer 2, ...], with `shut`: how far the eyes are closed, 0 to 1

function makeCoat(source, layer, { shut, eyes, lid, dye }) {
  const fur = furOf(source), { short, unit, strong } = source.userData.plush, velvet = fur !== TUFTS; // short: a lid unfolds while it closes, its hairs keep to where it is now
  const material = source.clone();
  material.name = layer ? `${source.name}_Hairs` : source.name;
  material.side = layer ? FrontSide : source.side; // the skin needs its inside, too: stalks of antennas turn inside out where they fold
  material.normalMap = null;
  if (layer) {
    material.alphaToCoverage = true; // soft edges for every hair, without sorting
    Object.assign(material, { blending: CustomBlending, blendSrc: OneFactor, blendDst: ZeroFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor }); // but the picture stays solid behind them
  }
  const uniforms = { uPlushHairs: { value: fur.picture() }, uPlushUnit: { value: unit }, uPlushLayer: { value: layer }, uPlushShut: shut, uPlushLid: lid, uPlushEyes: { value: eyes }, ...dye, ...(fur.wool && { uPlushWool: { value: fur.wool.picture() } }) };
  material.defines = { ...material.defines, ...(short && { PLUSH_LID: "" }), ...(velvet && { PLUSH_VELVET: "" }), ...(strong && { PLUSH_STRONG: "" }), ...(fur.wool && { PLUSH_WOOL: "" }), ...(layer && { PLUSH_HAIRS: "" }) };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    if (short) shader.vertexShader = shader.vertexShader
      .replace("#include <morphnormal_vertex>", "#include <morphnormal_vertex>\n  vPlushNormal = objectNormal;")
      .replace("#include <morphtarget_vertex>", "#include <morphtarget_vertex>\n  vPlush = transformed * uPlushUnit;");
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", VERTEX_HEAD)
      .replace("#include <beginnormal_vertex>", `#include <beginnormal_vertex>${fur.wool ? `
  vec3 woolWay = objectNormal;
  objectNormal = normalize( mix( objectNormal, _wool.xyz, 1.0 - plushPressed ) ); // flat under clothes` : ""}
  vPlushNormal = objectNormal;`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>
  vPlush = position * uPlushUnit;${fur.wool ? `
  vPlush += woolWay * _puff;
  vWoolly = _wool.w;
  transformed += woolWay * ( _puff / uPlushUnit * ( 1.0 - plushPressed ) );` : ""}`)
      .replace("#include <skinning_vertex>", standUp(fur))
      .replace("#include <project_vertex>", UNDER_CLOTHES);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", FRAGMENT_HEAD)
      .replace("#include <color_fragment>", hairs(fur))
      .replace("#include <normal_fragment_maps>", bumps(fur))
      .replace("#include <opaque_fragment>", glow(fur));
    if (velvet) shader.fragmentShader = shader.fragmentShader.replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\n  roughnessFactor = mix( roughnessFactor, 0.24, plushGloss );");
  };
  material.customProgramCacheKey = () => `snow360-plush-coat-v6-${fur.name}${short ? "-short" : ""}`;
  return material;
}

/** `material` with a plush coat when it is fur, with depth when it is an eye of glass, otherwise `material` itself. */
export function withPlushCoat(material) {
  if (material?.userData?.glass) return withGlass(material);
  if (!material?.userData?.plush) return material;
  if (!coats.has(material)) {
    const own = { shut: { value: 0 }, lid: { value: [...(material.userData.plush.lid ?? [0, 0, 0])] }, dye: furValues(), eyes: [0, 1, 2, 3].map((k) => new Vector3().setScalar(k % 2 ? 1e6 : 1e3)) }; // eyes: nowhere yet
    const coat = Object.assign([makeCoat(material, 0, own)], own);
    coats.set(material, coat);
    coats.set(coat[0], coat);
  }
  return coats.get(material)[0];
}

/** Keeps the fur of a lid short beside its lashes: they sit on its free edge, the one that moves. */
function freeLashes({ geometry, morphTargetDictionary: names = {} }, unit) {
  const { position, plushPressed } = geometry.attributes, { count } = position;
  const blinks = ["Blink_L", "Blink_R"].map((name) => geometry.morphAttributes.position?.[names[name]]).filter(Boolean);
  if (plushPressed || !blinks.length) return;
  const shut = new Float32Array(3 * count), moved = new Float32Array(count), places = new Map();
  const place = Array.from({ length: count }, (_, i) => {
    const way = [0, 1, 2].map((k) => blinks.reduce((sum, blink) => sum + blink.getComponent(i, k), 0)), rest = [0, 1, 2].map((k) => position.getComponent(i, k));
    way.forEach((d, k) => { shut[3 * i + k] = (rest[k] + d) * unit; });
    moved[i] = Math.hypot(...way) * unit;
    const key = [...rest, ...way].map((v) => Math.round(v * 5000)).join();
    if (!places.has(key)) places.set(key, places.size);
    return places.get(key);
  });
  const edges = new Map(), index = geometry.index?.array ?? place.map((_, i) => i);
  for (let t = 0; t < index.length; t += 3) for (let k = 0; k < 3; k++) {
    const pair = [index[t + k], index[t + (k + 1) % 3]], key = pair.map((i) => place[i]).sort((a, b) => a - b).join();
    edges.set(key, edges.has(key) ? null : pair);
  }
  const lashes = [...new Set([...edges.values()].flatMap((pair) => pair ?? []))].filter((i) => moved[i] > 0.01);
  const flat = Float32Array.from({ length: count }, (_, i) => {
    let near = Infinity;
    for (const j of lashes) near = Math.min(near, Math.hypot(shut[3 * i] - shut[3 * j], shut[3 * i + 1] - shut[3 * j + 1], shut[3 * i + 2] - shut[3 * j + 2]));
    const k = Math.min(1, Math.max(0, (near - 0.004) / 0.018));
    return 1 - k * k * (3 - 2 * k);
  });
  geometry.setAttribute("plushPressed", new BufferAttribute(flat, 1));
}

const eyesOf = new WeakMap(); // layer of a body in velvet -> { shut }: how far its eyes are closed, 0 to 1

/** The longer hairs of one dressed body mesh: thin layers that share its shape, bones and shape keys. They hang on the mesh itself. */
export function createPlushLayers(mesh, count = furOf(mesh.material)?.layers) {
  if (!mesh.material?.userData?.plush) return [];
  const skin = withPlushCoat(mesh.material), coat = coats.get(skin), { short, unit } = mesh.material.userData.plush;
  if (short) freeLashes(mesh, unit);
  const layers = Array.from({ length: count }, (_, i) => {
    // Every layer has a material of its own: three.js sends the height of a layer only with a new material.
    const key = i + 1;
    if (!coat[key]) coats.set(coat[key] = makeCoat(skin, (i + 1) / count, coat), coat);
    const layer = new SkinnedMesh(mesh.geometry, coat[key]);
    layer.name = `Plush_Hairs_${key}`;
    layer.bindMode = mesh.bindMode;
    layer.bind(mesh.skeleton, mesh.bindMatrix);
    layer.morphTargetInfluences = mesh.morphTargetInfluences; // the same list: they move together
    layer.morphTargetDictionary = mesh.morphTargetDictionary;
    layer.frustumCulled = false;
    layer.renderOrder = 2 - (i + 1) / count; // the outermost first: what it covers need not be drawn any more
    layer.userData.furShell = true;
    layer.userData.plushLayer = i;
    layer.userData.plushLid = !!short;
    return layer;
  });
  mesh.renderOrder = 3; // the skin comes after its hairs: most of it is covered then
  if (furOf(skin) !== TUFTS && !short) { // two of the same friend share their materials, but not their eyes
    const eyes = { shut: 0 };
    for (const one of [mesh, ...layers]) one.onBeforeRender = () => { coat.shut.value = eyes.shut; };
    for (const layer of layers) eyesOf.set(layer, eyes);
  }
  return layers;
}

const box = new Box3(), middle = new Vector3(), reach = new Vector3(), over = new Matrix4();
/** Tells the fur of `body` where its two `eyes` are (meshes on the same bones, all at rest). */
export function closeAround(body, eyes) {
  const coat = coats.get(body.material), unit = body.material.userData.plush?.unit; if (!coat || !unit) return;
  eyes.slice(0, 2).forEach((eye, i) => {
    const at = 0, own = body.skeleton.bones.findIndex(({ name }) => name === eye.skeleton.bones[at].name); // any bone will do: at rest all say the same
    if (own < 0) return;
    over.copy(body.skeleton.boneInverses[own]).multiply(body.bindMatrix).invert().multiply(eye.skeleton.boneInverses[at]).multiply(eye.bindMatrix); // from the numbers of the eye to those of the body
    box.makeEmpty();
    const { position } = eye.geometry.attributes;
    for (let k = 0; k < position.count; k++) box.expandByPoint(middle.fromBufferAttribute(position, k).applyMatrix4(over));
    box.getCenter(middle); box.getSize(reach).multiplyScalar(0.5); reach.z = 2 * Math.max(reach.x, reach.z);
    coat.eyes[2 * i].copy(middle).multiplyScalar(unit); coat.eyes[2 * i + 1].set(1 / reach.x, 1 / reach.y, 1 / reach.z).divideScalar(unit);
  });
}

const seams = new WeakMap(), WIDER = 0.0012; // metres
/** The line of a closed eye: a soft seam in a darker tone of its own fur, not a black one, and wide enough to stay in one piece from afar. */
export function seamOf(line, body) {
  const { material } = line, { lid, unit } = body.material.userData.plush, own = body.skeleton.bones.findIndex(({ name }) => name === line.skeleton.bones[0].name);
  if (!seams.has(material)) {
    const seam = material.clone(); seams.set(material, seam); seams.set(seam, seam);
    seam.color.setRGB(...lid.map((v) => 0.3 * v)); seam.roughness = 1;
    Object.assign(seam, { polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -1500 }); // it lies on the lid, not half in it
    over.copy(body.skeleton.boneInverses[Math.max(0, own)]).multiply(body.bindMatrix).invert().multiply(line.skeleton.boneInverses[0]).multiply(line.bindMatrix);
    const wide = (WIDER / (unit * over.getMaxScaleOnAxis())).toFixed(6);
    seam.onBeforeCompile = (shader) => { shader.vertexShader = shader.vertexShader.replace("#include <morphtarget_vertex>", `#include <morphtarget_vertex>
  #ifdef USE_MORPHTARGETS
    transformed += normalize( objectNormal ) * ${wide} * morphTargetInfluences[ 0 ]; // only while the eye is closed
  #endif`); };
    seam.customProgramCacheKey = () => `snow360-seam-${wide}`;
  }
  return seams.get(material);
}

/** Shows a friend, given as its meshes, in a new look ({ fur, tummy, stars }, snow360FriendColours.js), or in its own colours without one. */
export function dyeFriend(meshes, friendId, look) {
  const worn = new Set(meshes.map(({ material }) => coats.get(material)).filter(Boolean));
  const table = dyeFur([...worn].map((coat) => coat.dye), friendId, look);
  for (const coat of worn) { const own = coat[0].userData.plush.lid; if (own) coat.lid.value = table ? lookUp(table, own) : [...own]; } // exactly the colour of the lids
  const { lid } = meshes.map(({ material }) => coats.get(material)).find((coat) => coat?.[0].userData.plush.lid) ?? {};
  if (lid) for (const { name, material } of meshes) if (name.startsWith("BlinkCrease_")) material.color.setRGB(...lid.value.map((v) => 0.3 * v));
}

/** Which of `count` layers to draw when `wanted` are enough: spread evenly, the outermost one always among them. */
export const plushLayerShown = (i, wanted, count) => Math.floor((i + 1) * wanted / count) > Math.floor(i * wanted / count);

let touch = null; // phones and tablets draw the fewest layers, until somebody knows better:
let left = Infinity;
const SMALL = 300; // pixels for a metre, more than in the Style Studio of a phone: nobody can tell two layers from more there
/** So many layers less than a laptop are drawn on phones and tablets (snow360Pace.js). */
export const spareHairs = (count) => { left = count; };

/**
 * How many layers this computer can draw: all of them, until the picture rate stays under about 50 a second. Then two fewer, and so on.
 * It looks at the middle one of 90 pictures, so short stops while something loads do not count.
 */
export function createPlushPace(most = TUFTS.layers) {
  const times = [];
  let last = -Infinity;
  return (now) => {
    const took = now - last;
    if (took < 3) return most; // another friend in the same picture
    last = now;
    if (took < 1000) times.push(took);
    if (times.length === 90) {
      if (times.sort((a, b) => a - b)[45] > 20) most = Math.max(TUFTS.fewest, most - 2);
      times.length = 0;
    }
    return most;
  };
}
const pace = createPlushPace();

/** How far the lids are closed, 0 to 1. Only the blink itself counts, not the small corrections on its way (LidFix_). */
const shutOf = ({ morphTargetDictionary: names = {}, morphTargetInfluences: now }) => Math.max(0, ...Object.keys(names).map((name) => (name.startsWith("Blink_") ? now[names[name]] : 0)));

/**
 * Shows as many layers as the hairs are pixels long on a screen of `height` pixels. Call it after the moves: it also follows the closing eyes.
 * Wool gets half as many on phones and tablets: its curls are wide, so nobody sees it there, and every layer of it costs more than one of hairs.
 * Fluffy clothes get fewer there, too, as many as can be told apart.
 */
export function showPlushLayers(character, camera, height) {
  const layers = character.userData.snow360Plush;
  if (!layers?.length) return;
  touch ??= typeof window !== "undefined" && !!window.matchMedia?.("(pointer: coarse)").matches;
  const { elements: at } = character.matrixWorld, { elements: eye } = camera.matrixWorld;
  const size = Math.hypot(at[4], at[5], at[6]);
  const away = Math.max(0.1, Math.hypot(at[12] - eye[12], at[13] + size - eye[13], at[14] - eye[14]));
  const metre = size * 0.5 * height * camera.projectionMatrix.elements[5] / (camera.isOrthographicCamera ? 1 : away); // in pixels
  if (touch) for (const stack of character.userData.snow360Fluff ?? []) { // the fluff of clothes
    const wanted = fluffWanted(stack.length, metre); stack.forEach((layer, i) => { for (const mesh of layer) mesh.visible = plushLayerShown(i, wanted, stack.length); });
  }
  const spared = touch ? left : TUFTS.layers - pace(performance.now());
  const lid = layers.find((layer) => layer.userData.plushLid), shut = lid ? shutOf(lid) : 0;
  for (const layer of layers) {
    const { plushLayer, plushLid } = layer.userData, fur = furOf(layer.material);
    const wanted = Math.min(touch && metre < SMALL ? 2 : Math.max(fur.fewest, fur.layers - spared), Math.round(1.6 * (touch && fur.wool ? 0.5 : 1) * (fur.longest ?? fur.length) * metre));
    layer.visible = plushLayerShown(plushLayer, wanted, fur.layers) && (!plushLid || shut > 0.02);
    if (fur === TUFTS) continue;
    if (plushLid && layer.parent) layer.parent.visible = shut > 0.18; // before that they are a ragged line around the eyes
    if (!plushLid) eyesOf.get(layer).shut = Math.min(1, Math.max(0, (shut - 0.15) / 0.75)); // the edge goes when the lid is on its way
  }
}

/** A promise while the fur of `root` still waits for its picture, otherwise null. */
export function plushReady(root) {
  let velvet = false;
  root.traverse(({ material }) => { velvet ||= (furOf(material) ?? TUFTS) !== TUFTS; });
  return velvet ? VELVET.load() : null;
}
