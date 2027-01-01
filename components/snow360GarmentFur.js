import * as THREE from "three";

/**
 * Shell fur for separately loaded garment GLBs.
 *
 * A garment material opts in with glTF material extras (three.js: material.userData):
 *   "fur": { "shells": 24, "length": 0.055, "density": 24, "droop": 0.45, "curl": 0.35, "greenOnly": true }
 *     shells     layers of hair grown off the surface (more = smoother strands)
 *     length     how far the outermost layer sits off the surface, in the garment mesh's units
 *     density    hair strands per UV unit along each UV axis (match the material's UV density)
 *     droop      how much the tips sag downwards, as a fraction of `length`
 *     curl       how far a strand bends sideways towards its tip, in strand spacings
 *     greenOnly  grow hair only on green texels (e.g. a lace texture whose stripes are green)
 *     root       how bright the roots are, 0.6 unless given (nearer to 1 = whiter, softer fluff)
 *     full       thick, soft hairs that keep their width almost to the tip, for teddy fleece and pompoms:
 *                their thickness in strand spacings, about 0.6 (left out = thin, pointed hairs)
 *     vary       how much brighter or darker a single hair can be, 0.15 unless given
 *
 * Every hair is a round strand in its own UV cell (random length, position, bend and tint) that
 * tapers to its tip. Every shell is a SkinnedMesh on the garment's own skeleton and geometry that
 * shares the garment's morph influences array, so fur follows skinning, fit morphs and body correctives.
 */

const furMaterials = new WeakMap();

/** One thin, pointed hair in every cell of the texture. Leaves `cell`, or nothing where no hair is. */
const THIN_HAIRS = /* glsl */ `
          vec2 cell = floor( hairUv );
          float strandLength = 0.3 + 0.7 * furHash( cell );
          if ( uShellT > strandLength ) discard;
          float along = uShellT / strandLength;
          float angle = 6.2831853 * furHash( cell + 23.17 );
          vec2 root = vec2( furHash( cell + 5.3 ), furHash( cell + 9.1 ) ) * 0.4 - 0.2;
          vec2 bend = vec2( cos( angle ), sin( angle ) ) * uCurl * along * along;
          float radius = 0.36 * ( 1.0 - along ) + 0.05;
          if ( length( fract( hairUv ) - 0.5 - root - bend ) > radius ) discard;`;

/** Thick hairs that may lean into the next cell, so the fluff has no gaps and no grid. */
const FULL_HAIRS = /* glsl */ `
          vec2 cell = vec2( 0.0 );
          bool hair = false;
          for ( int k = 0; k < 4 && ! hair; k ++ ) {
            cell = floor( hairUv - 0.5 ) + vec2( float( k - 2 * ( k / 2 ) ), float( k / 2 ) );
            float strandLength = 0.5 + 0.5 * furHash( cell );
            if ( uShellT > strandLength ) continue;
            float along = uShellT / strandLength;
            float angle = 6.2831853 * furHash( cell + 23.17 );
            vec2 root = vec2( furHash( cell + 5.3 ), furHash( cell + 9.1 ) ) * 0.5 - 0.25;
            vec2 bend = vec2( cos( angle ), sin( angle ) ) * uCurl * along * along;
            hair = length( hairUv - cell - 0.5 - root - bend ) < uFull * sqrt( 1.0 - 0.92 * along );
          }
          if ( ! hair ) discard;`;

/**
 * The cut-out (opaque) materials of one garment material, one for every shell: three.js sends the uniforms of a standard
 * material only when another material was drawn before it, so shells sharing one material would all sit at the same height.
 * They do share one shader program.
 */
function getFurMaterials(source, fur) {
  if (furMaterials.has(source)) return furMaterials.get(source);
  const count = Math.max(1, Math.round(fur.shells ?? 16));
  const materials = Array.from({ length: count }, (_, i) => makeFurMaterial(source, fur, (i + 1) / count));
  furMaterials.set(source, materials);
  return materials;
}

function makeFurMaterial(source, fur, level) {
  const material = source.clone();
  material.name = `${source.name}_Fur`;
  material.transparent = false;
  material.opacity = 1;
  material.depthWrite = true;
  material.normalMap = null;
  material.side = THREE.DoubleSide;
  const uniforms = {
    uShellT: { value: level },
    uFurLength: { value: fur.length ?? 0.05 },
    uDroop: { value: fur.droop ?? 0.4 },
    uDensity: { value: fur.density ?? 24 },
    uCurl: { value: fur.curl ?? 0.3 },
    uGreenOnly: { value: fur.greenOnly ? 1 : 0 },
    uRoot: { value: fur.root ?? 0.6 },
    uVary: { value: fur.vary ?? 0.15 },
    uFull: { value: fur.full ?? 0 },
  };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float uShellT;\nuniform float uFurLength;\nuniform float uDroop;\nattribute float plushPressed;")
      .replace("#include <skinning_vertex>", `#include <skinning_vertex>
        float furLength = uFurLength * ( 1.0 - plushPressed ); // other clothes press it flat (snow360LayerRoom.js)
        transformed += normalize( objectNormal ) * ( furLength * uShellT );
        transformed.y -= uDroop * furLength * uShellT * uShellT;`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>
        uniform float uShellT;
        uniform float uDensity;
        uniform float uCurl;
        uniform float uGreenOnly;
        uniform float uRoot;
        uniform float uVary;
        uniform float uFull;
        float furHash( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }`)
      .replace("#include <map_fragment>", `#include <map_fragment>
        {
          if ( diffuseColor.a < 0.5 ) discard;
          if ( uGreenOnly > 0.5 && diffuseColor.g < max( diffuseColor.r, diffuseColor.b ) + 0.12 ) discard;
          vec2 hairUv = vMapUv * uDensity;
          ${fur.full ? FULL_HAIRS : THIN_HAIRS}
          diffuseColor.a = 1.0;
          // dark roots, bright tips, a little tint variation per strand
          diffuseColor.rgb *= mix( uRoot, 1.15, uShellT ) * mix( 1.0 - uVary, 1.0 + uVary, furHash( cell + 41.9 ) );
        }`);
  };
  material.customProgramCacheKey = () => `snow360-garment-fur-v6${fur.full ? "-full" : ""}`;
  return material;
}

const LAYER = /_Fur(?:Shell)?(\d+)$/;
/** The layers of fluff among `meshes`, stack by stack and from the inside out: [[[mesh, ...], ...], ...]. Some are grown above, some are in the file. */
export function fluffStacks(meshes) {
  const stacks = new Map();
  for (const mesh of meshes) {
    const name = mesh.userData.furShell ? mesh.name : mesh.material.name, level = LAYER.exec(name); if (!level) continue;
    const key = name.slice(0, level.index), stack = stacks.get(key) ?? stacks.set(key, new Map()).get(key);
    (stack.get(+level[1]) ?? stack.set(+level[1], []).get(+level[1])).push(mesh);
  }
  return [...stacks.values()].map((stack) => [...stack].sort(([a], [b]) => a - b).map(([, layer]) => layer));
}

const ALL_FROM = 430; // pixels: twice as big as a friend stands in the Style Studio of a phone
/** So many of `count` layers of fluff look like all of them when a metre is `metre` pixels long: half in the Style Studio of a phone, two from afar. */
export const fluffWanted = (count, metre) => Math.min(count, Math.max(2, Math.ceil(count * metre / ALL_FROM)));

/** Fur shells for one bound garment primitive, or [] when its material has no `fur` extras. */
export function createFurShells(skinned, skeleton) {
  const fur = skinned.material?.userData?.fur;
  if (!fur || !skinned.material.map) return [];
  return getFurMaterials(skinned.material, fur).map((material, i) => {
    const shell = new THREE.SkinnedMesh(skinned.geometry, material);
    shell.name = `${skinned.name}_FurShell${i + 1}`;
    shell.position.copy(skinned.position);
    shell.quaternion.copy(skinned.quaternion);
    shell.scale.copy(skinned.scale);
    shell.bindMode = skinned.bindMode;
    shell.bind(skeleton, skinned.bindMatrix.clone());
    // Same array object: whatever drives the garment's morphs drives its fur too.
    shell.morphTargetInfluences = skinned.morphTargetInfluences;
    shell.morphTargetDictionary = skinned.morphTargetDictionary;
    shell.frustumCulled = false;
    shell.castShadow = false;
    shell.receiveShadow = false;
    shell.userData.furShell = true;
    return shell;
  });
}
