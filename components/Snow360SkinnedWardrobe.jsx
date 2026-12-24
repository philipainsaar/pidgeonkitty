"use client";

import { Suspense, use, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { resolveWardrobe, WARDROBE_NODE_NAMES } from "./snow360WardrobeCatalog";
import Snow360HeldItem from "./Snow360HeldItem.jsx";
import { fitSnow360Outfit, wearSnow360Outfit } from "./snow360Dressing.js";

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

/** Shows the equipped in-GLB nodes, sets the outfit's shape keys and raises the rig for platform shoes. */
function setWardrobeNodes(character, wardrobeNodes, resolved) {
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
}

let clothesFit = null;
/** The settings of every garment (tools/character/control_rig/publish.mjs). */
function loadClothesFit() {
  clothesFit ??= fetch("/models/snow360-clothes-fit.json").then((response) => {
    if (!response.ok) throw new Error(`Clothes fit could not be loaded (${response.status})`);
    return response.json();
  }).catch((error) => {
    setTimeout(() => { clothesFit = null; }, 1000); // a later try starts afresh
    throw error;
  });
  return clothesFit;
}

/** Moves swinging parts after the pose of this frame is set. Mounted late, so its useFrame runs after the animator's. */
function SwingingParts({ worn }) {
  useFrame((_, delta) => { for (const sway of worn.current?.sways || []) sway.update(delta); });
  return null;
}

/**
 * Dresses one character (from useSnow360Character) in a saved outfit: shows only the equipped in-GLB wardrobe nodes,
 * drives catalog morphs and binds separate garment GLBs to the skeleton. All pieces are fitted together, so clothes
 * follow the skin and covered layers step back. Suspends until there is something to put on; everything then appears at once.
 */
export default function Snow360SkinnedWardrobe({ character, characterId = "alien-cat", outfit }) {
  const wardrobeNodes = useMemo(() => collectWardrobeNodes(character), [character]);
  const resolved = useMemo(() => resolveWardrobe(outfit, characterId), [outfit, characterId]);
  const table = loadClothesFit();
  for (const url of resolved.urls) useGLTF.preload(url); // all at once, not one after the other
  const scenes = resolved.urls.map((url) => useGLTF(url).scene);
  const garments = useMemo(() => resolved.urls.map((url, i) => ({ url, scene: scenes[i] })), [resolved, scenes.map((scene) => scene.uuid).join()]);
  const fit = use(table);
  const fitted = fitSnow360Outfit(character, { characterId, outfit, resolved, garments, fit });
  const dressed = use(fitted.first);
  const worn = useRef(null);
  const [late, setLate] = useState(false);

  useLayoutEffect(() => {
    setWardrobeNodes(character, wardrobeNodes, resolved);
    const wearing = wearSnow360Outfit(character, fitted, dressed, garments);
    worn.current = wearing;
    return () => { worn.current = null; wearing.takeOff(); };
  }, [character, wardrobeNodes, dressed]); // `resolved` and `garments` change together with `dressed`
  useEffect(() => setLate(true), []);

  return (
    <Suspense fallback={null}>
      {late && <SwingingParts worn={worn} />}
      {late && resolved.helds.map((url) => <Snow360HeldItem key={url} character={character} url={url} />)}
    </Suspense>
  );
}
