"use client";

import { Suspense, useEffect, useMemo } from "react";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";

const VEST_URL = "/models/snow360-bubblegum-vest-rigged.glb";

/**
 * Bind the garment's SkinnedMesh primitives to the *existing* Alien Cat rig.
 *
 * GLTFLoader sanitizes node names (spaces become underscores) and splits a
 * multi-material glTF mesh into several Three.js SkinnedMeshes. Finding the
 * vest by an exact, unsanitized node name therefore breaks in Three.js r187.
 * Collecting the actual skinned primitives is independent of those names.
 */
function bindVestToCharacter(gltfScene, character) {
  const sourceMeshes = [];
  gltfScene.traverse((object) => {
    if (object.isSkinnedMesh) sourceMeshes.push(object);
  });

  // Invalid or mismatched assets should not take down the whole game.
  if (sourceMeshes.length === 0) {
    console.error("SNOW360: Vest GLB contains no skinned meshes:", VEST_URL);
    return null;
  }

  const targetRig = character.getObjectByName("SmartRigArmature") || character;
  const sourceRig = gltfScene.getObjectByName("SmartRigArmature") || gltfScene;
  const characterBones = new Map();
  character.traverse((object) => {
    if (object.isBone) characterBones.set(object.name, object);
  });

  // Preserve each primitive's local transform relative to the source rig.
  // The supplied vest has identity mesh transforms, but this also supports
  // exports where the garment sits inside an extra group in the GLB.
  gltfScene.updateMatrixWorld(true);
  const sourceRigInverse = sourceRig.matrixWorld.clone().invert();
  const worn = new THREE.Group();
  worn.name = "SNOW360_Bubblegum_Vest_Equipped";
  const skeletons = [];

  for (const source of sourceMeshes) {
    const sourceBones = source.skeleton?.bones;
    if (!sourceBones?.length) {
      console.error("SNOW360: Vest primitive has no skeleton:", source.name);
      skeletons.forEach((skeleton) => skeleton.dispose());
      return null;
    }

    const missing = sourceBones
      .map((bone) => bone.name)
      .filter((name) => !characterBones.has(name));
    if (missing.length) {
      console.error("SNOW360: Vest and Alien Cat rigs differ. Missing bones:", missing);
      skeletons.forEach((skeleton) => skeleton.dispose());
      return null;
    }

    const matchedBones = sourceBones.map((bone) => characterBones.get(bone.name));
    const inverseBindMatrices = source.skeleton.boneInverses.map((matrix) => matrix.clone());
    const skeleton = new THREE.Skeleton(matchedBones, inverseBindMatrices);
    skeletons.push(skeleton);

    // Clone just the skinned primitive. Do not clone the garment's armature,
    // and do not clone another Alien Cat model.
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

function BoundBubblegumVest({ character }) {
  const { scene } = useGLTF(VEST_URL);
  const vest = useMemo(() => bindVestToCharacter(scene, character), [scene, character]);

  useEffect(() => {
    if (!vest) return undefined;
    vest.targetRig.add(vest.worn);
    return () => {
      vest.worn.removeFromParent();
      vest.skeletons.forEach((skeleton) => skeleton.dispose());
      // Cached GLB geometry and materials are deliberately left intact.
    };
  }, [vest]);

  return null;
}

/** Single character model, plus an optional separately skinned jacket. */
export default function Snow360SkinnedWardrobe({ character, top }) {
  if (!character || top !== "bubblegum-vest") return null;
  return (
    <Suspense fallback={null}>
      <BoundBubblegumVest character={character} />
    </Suspense>
  );
}
