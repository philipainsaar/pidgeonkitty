"use client";

import { Suspense, useEffect, useLayoutEffect, useMemo } from "react";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { resolveWardrobe, WARDROBE_NODE_NAMES } from "./snow360WardrobeCatalog";

/**
 * Bind a garment GLB's SkinnedMesh primitives to the *existing* character rig
 * (catalog items worn as `{ url }`).
 *
 * GLTFLoader sanitizes node names (spaces become underscores) and splits a
 * multi-material glTF mesh into several Three.js SkinnedMeshes. Finding the
 * garment by an exact, unsanitized node name therefore breaks in Three.js r187.
 * Collecting the actual skinned primitives is independent of those names.
 */
function bindGarmentToCharacter(gltfScene, character, url) {
  const sourceMeshes = [];
  gltfScene.traverse((object) => {
    if (object.isSkinnedMesh) sourceMeshes.push(object);
  });

  // Invalid or mismatched assets should not take down the whole game.
  if (sourceMeshes.length === 0) {
    console.error("SNOW360: Garment GLB contains no skinned meshes:", url);
    return null;
  }

  const targetRig = character.getObjectByName("SmartRigArmature") || character;
  const sourceRig = gltfScene.getObjectByName("SmartRigArmature") || gltfScene;
  const characterBones = new Map();
  character.traverse((object) => {
    if (object.isBone) characterBones.set(object.name, object);
  });

  // Preserve each primitive's local transform relative to the source rig.
  gltfScene.updateMatrixWorld(true);
  const sourceRigInverse = sourceRig.matrixWorld.clone().invert();
  const worn = new THREE.Group();
  worn.name = `SNOW360_Garment_${url}`;
  const skeletons = [];

  for (const source of sourceMeshes) {
    const sourceBones = source.skeleton?.bones;
    if (!sourceBones?.length) {
      console.error("SNOW360: Garment primitive has no skeleton:", source.name);
      skeletons.forEach((skeleton) => skeleton.dispose());
      return null;
    }

    const missing = sourceBones
      .map((bone) => bone.name)
      .filter((name) => !characterBones.has(name));
    if (missing.length) {
      console.error("SNOW360: Garment and character rigs differ. Missing bones:", missing);
      skeletons.forEach((skeleton) => skeleton.dispose());
      return null;
    }

    const matchedBones = sourceBones.map((bone) => characterBones.get(bone.name));
    const inverseBindMatrices = source.skeleton.boneInverses.map((matrix) => matrix.clone());
    const skeleton = new THREE.Skeleton(matchedBones, inverseBindMatrices);
    skeletons.push(skeleton);

    // Clone just the skinned primitive, never the garment's armature.
    const skinned = source.clone(false);
    sourceRigInverse.clone().multiply(source.matrixWorld)
      .decompose(skinned.position, skinned.quaternion, skinned.scale);
    skinned.bindMode = source.bindMode;
    skinned.bind(skeleton, source.bindMatrix.clone());
    skinned.frustumCulled = false;
    skinned.castShadow = false;
    skinned.receiveShadow = false;
    worn.add(skinned);
  }

  return { targetRig, worn, skeletons };
}

function BoundGarment({ character, url }) {
  const { scene } = useGLTF(url);
  const garment = useMemo(() => bindGarmentToCharacter(scene, character, url), [scene, character, url]);

  useEffect(() => {
    if (!garment) return undefined;
    garment.targetRig.add(garment.worn);
    return () => {
      garment.worn.removeFromParent();
      garment.skeletons.forEach((skeleton) => skeleton.dispose());
      // Cached GLB geometry and materials are deliberately left intact.
    };
  }, [garment]);

  return null;
}

/** Wardrobe meshes inside the character GLB (catalog names + tagged nodes). */
function collectWardrobeNodes(character) {
  const known = new Set(WARDROBE_NODE_NAMES);
  const nodes = [];
  character.traverse((object) => {
    if (object === character) return;
    if (known.has(object.name) || object.userData?.wardrobeSlot) nodes.push(object);
  });
  return nodes;
}

/** Set catalog-driven morphs (e.g. BootsOn_Tuck) on visible wardrobe meshes. */
function applyMorphs(root, morphs) {
  root.traverse((object) => {
    const dictionary = object.morphTargetDictionary;
    const influences = object.morphTargetInfluences;
    if (!dictionary || !influences) return;
    for (const [name, value] of Object.entries(morphs)) {
      const index = dictionary[name];
      if (index !== undefined) influences[index] = value;
    }
  });
}

/**
 * Dresses one character instance from a saved outfit:
 * shows only the equipped in-GLB wardrobe nodes, drives catalog morphs, and
 * binds any separate garment GLBs to the character skeleton.
 */
export default function Snow360SkinnedWardrobe({ character, characterId = "alien-cat", outfit }) {
  const wardrobeNodes = useMemo(() => (character ? collectWardrobeNodes(character) : []), [character]);
  const resolved = useMemo(() => resolveWardrobe(outfit, characterId), [outfit, characterId]);
  const nodeKey = [...resolved.nodes].sort().join("|");
  const morphKey = JSON.stringify(resolved.morphs);

  useLayoutEffect(() => {
    if (!character) return;
    for (const node of wardrobeNodes) node.visible = resolved.nodes.has(node.name);
    applyMorphs(character, resolved.morphs);
  }, [character, wardrobeNodes, nodeKey, morphKey]);

  if (!character || resolved.urls.length === 0) return null;
  return (
    <Suspense fallback={null}>
      {resolved.urls.map((url) => <BoundGarment key={url} character={character} url={url} />)}
    </Suspense>
  );
}
