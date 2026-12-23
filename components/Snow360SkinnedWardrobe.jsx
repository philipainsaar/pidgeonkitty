"use client";

import { Suspense, useEffect, useLayoutEffect, useMemo } from "react";
import { useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { resolveWardrobe, WARDROBE_MORPH_NAMES, WARDROBE_NODE_NAMES } from "./snow360WardrobeCatalog";
import Snow360HeldItem from "./Snow360HeldItem.jsx";
import { rememberRestPose } from "./snow360HeldItem.js";
import { createFurShells } from "./snow360GarmentFur.js";
import { createSway, createSwayBones, isSwayBone } from "./snow360HairSway.js";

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
    if (object.isBone && !isSwayBone(object.name)) characterBones.set(object.name, object);
  });
  // Swinging parts (twin tails) bring their own bones, which hang off the character's.
  const sway = createSwayBones(sourceMeshes.map((mesh) => mesh.skeleton).filter(Boolean), characterBones);
  const boneFor = (name) => characterBones.get(name) || sway?.bones.get(name);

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
      .filter((name) => !boneFor(name));
    if (missing.length) {
      console.error("SNOW360: Garment and character rigs differ. Missing bones:", missing);
      skeletons.forEach((skeleton) => skeleton.dispose());
      return null;
    }

    const matchedBones = sourceBones.map((bone) => boneFor(bone.name));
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
    // Materials with `fur` extras (e.g. the Lace Stripe Polo's plush) grow hair shells.
    for (const shell of createFurShells(skinned, skeleton)) worn.add(shell);
  }

  return { targetRig, worn, skeletons, sway: sway && createSway(character, sway) };
}

function BoundGarment({ character, url, morphs, morphKey }) {
  const { scene } = useGLTF(url);
  const garment = useMemo(() => bindGarmentToCharacter(scene, character, url), [scene, character, url]);

  useEffect(() => {
    if (!garment) return undefined;
    garment.targetRig.add(garment.worn);
    garment.sway?.attach();
    return () => {
      garment.worn.removeFromParent();
      garment.sway?.dispose();
      garment.skeletons.forEach((skeleton) => skeleton.dispose());
      // Cached GLB geometry and materials are deliberately left intact.
    };
  }, [garment]);

  // The garment mounts after the character's morph pass, so drive its own morphs here.
  useLayoutEffect(() => {
    if (garment) applyMorphs(garment.worn, morphs);
  }, [garment, morphKey]);

  // Garments built from the body skin (legwear) carry its animated shape keys (Shoulder_Lift_*,
  // Wave_Round): the clips only drive the body's, so mirror those every frame or the body and
  // the shorts / tops over it move out from under the legwear.
  const bodyMorphLinks = useMemo(() => (garment ? linkBodyMorphs(character, garment.worn) : []), [garment, character]);
  useFrame((_, delta) => {
    garment?.sway?.update(delta);
    for (const [target, index, source, sourceIndex] of bodyMorphLinks) {
      target.morphTargetInfluences[index] = source.morphTargetInfluences[sourceIndex];
    }
  });

  return null;
}

/** [garmentMesh, index, bodyMesh, bodyIndex] for each body shape key a garment shares (catalog fit morphs excluded). */
function linkBodyMorphs(character, worn) {
  const body = [];
  character.traverse((object) => {
    if (object.isSkinnedMesh && object.name.startsWith("QuadMesh") && object.morphTargetDictionary) body.push(object);
  });
  const catalogMorphs = new Set(WARDROBE_MORPH_NAMES);
  const links = [];
  worn.traverse((object) => {
    const dictionary = object.morphTargetDictionary;
    // Fur shells share their garment's influences array, so the garment's link covers them.
    if (!dictionary || !object.morphTargetInfluences || object.userData.furShell) return;
    for (const [name, index] of Object.entries(dictionary)) {
      if (catalogMorphs.has(name)) continue;
      const source = body.find((mesh) => mesh.morphTargetDictionary[name] !== undefined);
      if (source) links.push([object, index, source, source.morphTargetDictionary[name]]);
    }
  });
  return links;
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

/** [mesh, index, value] of every shape key in `root` that the outfit sets. */
function listMorphs(root, morphs) {
  const list = [];
  root.traverse((object) => {
    if (!object.morphTargetDictionary || !object.morphTargetInfluences) return;
    for (const [name, value] of Object.entries(morphs)) {
      const index = object.morphTargetDictionary[name];
      if (index !== undefined) list.push([object, index, value]);
    }
  });
  return list;
}

/**
 * Sheer layers in one garment (e.g. the tutu's nylon petticoat under its tulle) share a
 * position, so three.js can't depth-sort them reliably: draw inner layers first.
 */
const SHEER_LAYER_ORDER = Object.freeze({
  Pastel_Tutu_Petticoat: 1,
  Pastel_Tutu_Waistband: 2,
  Pastel_Tutu_Tulle: 3,
});

function orderSheerLayers(root) {
  root.traverse((object) => {
    const order = SHEER_LAYER_ORDER[object.material?.name];
    if (order !== undefined) object.renderOrder = order;
  });
}

/**
 * Dresses one character instance from a saved outfit:
 * shows only the equipped in-GLB wardrobe nodes, drives catalog morphs, and
 * binds any separate garment GLBs to the character skeleton.
 */
export default function Snow360SkinnedWardrobe({ character, characterId = "alien-cat", outfit }) {
  // Held items need the rest pose; this first render runs before the AnimationMixer poses the clone.
  rememberRestPose(character);
  const wardrobeNodes = useMemo(() => (character ? collectWardrobeNodes(character) : []), [character]);
  const resolved = useMemo(() => resolveWardrobe(outfit, characterId), [outfit, characterId]);
  const nodeKey = [...resolved.nodes].sort().join("|");
  const morphKey = JSON.stringify([resolved.morphs, resolved.garmentMorphs]);

  useLayoutEffect(() => {
    if (!character) return;
    for (const node of wardrobeNodes) node.visible = resolved.nodes.has(node.name);
    applyMorphs(character, resolved.morphs);
    // Every clip also writes the body's shape keys (Feet_Tuck as 0): the animator sets the outfit's again after each update.
    character.userData.snow360OutfitMorphs = listMorphs(character, resolved.morphs);
    orderSheerLayers(character);
    // Platform shoes (catalog `lift`, metres): raise the whole rig so the soles stand on the ground.
    // No clip animates the armature node itself, and garments + held items hang off it.
    const rig = character.getObjectByName("SmartRigArmature");
    if (rig && rig !== character) {
      if (rig.userData.snow360RestY === undefined) rig.userData.snow360RestY = rig.position.y;
      rig.position.y = rig.userData.snow360RestY + (resolved.lift || 0);
    }
  }, [character, wardrobeNodes, nodeKey, morphKey, resolved.lift]);

  if (!character || (resolved.urls.length === 0 && resolved.helds.length === 0)) return null;
  return (
    <Suspense fallback={null}>
      {resolved.urls.map((url) => <BoundGarment key={url} character={character} url={url} morphs={resolved.garmentMorphs[url] || resolved.morphs} morphKey={morphKey} />)}
      {resolved.helds.map((url) => <Snow360HeldItem key={url} character={character} url={url} />)}
    </Suspense>
  );
}
