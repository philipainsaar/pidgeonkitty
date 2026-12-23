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
 *
 * Every hair is a round strand in its own UV cell (random length, position, bend and tint) that
 * tapers to its tip. Every shell is a SkinnedMesh on the garment's own skeleton and geometry that
 * shares the garment's morph influences array, so fur follows skinning, fit morphs and body correctives.
 */

const furMaterials = new WeakMap();

/** One cut-out (opaque) material per garment material; each shell sets its level before it draws. */
function getFurMaterial(source, fur) {
  if (furMaterials.has(source)) return furMaterials.get(source);
  const material = source.clone();
  material.name = `${source.name}_Fur`;
  material.transparent = false;
  material.opacity = 1;
  material.depthWrite = true;
  material.normalMap = null;
  material.side = THREE.DoubleSide;
  const uniforms = {
    uShellT: { value: 0 },
    uFurLength: { value: fur.length ?? 0.05 },
    uDroop: { value: fur.droop ?? 0.4 },
    uDensity: { value: fur.density ?? 24 },
    uCurl: { value: fur.curl ?? 0.3 },
    uGreenOnly: { value: fur.greenOnly ? 1 : 0 },
  };
  material.userData = { ...material.userData, furUniforms: uniforms };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float uShellT;\nuniform float uFurLength;\nuniform float uDroop;")
      .replace("#include <skinning_vertex>", `#include <skinning_vertex>
        transformed += normalize( objectNormal ) * ( uFurLength * uShellT );
        transformed.y -= uDroop * uFurLength * uShellT * uShellT;`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>
        uniform float uShellT;
        uniform float uDensity;
        uniform float uCurl;
        uniform float uGreenOnly;
        float furHash( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }`)
      .replace("#include <map_fragment>", `#include <map_fragment>
        {
          if ( diffuseColor.a < 0.5 ) discard;
          if ( uGreenOnly > 0.5 && diffuseColor.g < max( diffuseColor.r, diffuseColor.b ) + 0.12 ) discard;
          vec2 hairUv = vMapUv * uDensity;
          vec2 cell = floor( hairUv );
          float strandLength = 0.3 + 0.7 * furHash( cell );
          if ( uShellT > strandLength ) discard;
          float along = uShellT / strandLength;
          float angle = 6.2831853 * furHash( cell + 23.17 );
          vec2 root = vec2( furHash( cell + 5.3 ), furHash( cell + 9.1 ) ) * 0.4 - 0.2;
          vec2 bend = vec2( cos( angle ), sin( angle ) ) * uCurl * along * along;
          float radius = 0.36 * ( 1.0 - along ) + 0.05;
          if ( length( fract( hairUv ) - 0.5 - root - bend ) > radius ) discard;
          diffuseColor.a = 1.0;
          // dark roots, bright tips, a little tint variation per strand
          diffuseColor.rgb *= mix( 0.6, 1.15, uShellT ) * mix( 0.85, 1.15, furHash( cell + 41.9 ) );
        }`);
  };
  material.customProgramCacheKey = () => "snow360-garment-fur-v3";
  furMaterials.set(source, material);
  return material;
}

/** Fur shells for one bound garment primitive, or [] when its material has no `fur` extras. */
export function createFurShells(skinned, skeleton) {
  const fur = skinned.material?.userData?.fur;
  if (!fur || !skinned.material.map) return [];
  const material = getFurMaterial(skinned.material, fur);
  const uniforms = material.userData.furUniforms;
  const count = Math.max(1, Math.round(fur.shells ?? 16));
  const shells = [];
  for (let i = 1; i <= count; i++) {
    const level = i / count;
    const shell = new THREE.SkinnedMesh(skinned.geometry, material);
    shell.name = `${skinned.name}_FurShell${i}`;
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
    shell.onBeforeRender = () => {
      uniforms.uShellT.value = level;
      material.uniformsNeedUpdate = true;
    };
    shells.push(shell);
  }
  return shells;
}
