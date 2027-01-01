"use client";

import { Suspense, use, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { resolveWardrobe, wardrobeFitIds } from "./snow360WardrobeCatalog";
import Snow360HeldItem from "./Snow360HeldItem.jsx";
import { fitSnow360Outfit, wearSnow360Outfit } from "./snow360Dressing.js";
import { plushReady, showPlushLayers } from "./snow360PlushCoat.js";
import { leanFriend } from "./snow360Lean.js";

/** Set catalog-driven morphs (e.g. BootsOn_Tuck) on the character's own meshes. */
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

/** Sets the outfit's shape keys on the character and raises the rig for platform shoes. */
function readyForOutfit(character, resolved) {
  applyMorphs(character, resolved.morphs);
  // Every clip also writes the body's shape keys (Feet_Tuck as 0): the animator sets the outfit's again after each update.
  character.userData.snow360OutfitMorphs = listMorphs(character, resolved.morphs);
  // Platform shoes (catalog `lift`, metres): raise the whole rig so the soles stand on the ground.
  // No clip animates the armature node itself, and garments + held items hang off it.
  const rig = character.getObjectByName("SmartRigArmature");
  if (rig && rig !== character) {
    if (rig.userData.snow360RestY === undefined) rig.userData.snow360RestY = rig.position.y;
    rig.position.y = rig.userData.snow360RestY + (resolved.lift || 0);
  }
}

/** Every file an outfit is made of: pieces that belong to this friend first, then garments shared by all. */
const filesOf = ({ pieces, urls }) => [...pieces, ...urls];

/** Starts loading an outfit early, together with the friend who wears it. */
export function preloadSnow360Outfit(outfit) {
  const resolved = resolveWardrobe(outfit, outfit.character);
  for (const url of [...filesOf(resolved), ...resolved.helds]) useGLTF.preload(url);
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

/** Moves swinging parts after the pose of this frame is set, and grows the friend's fur up close. Mounted late, so its useFrame runs after the animator's. */
function SwingingParts({ character, worn }) {
  useFrame(({ camera, gl }, delta) => {
    for (const sway of worn.current?.sways || []) sway.update(delta);
    showPlushLayers(character, camera, gl.domElement.height);
    leanFriend(character, camera, gl.domElement.height);
  });
  return null;
}

/**
 * Dresses one character (from useSnow360Character) in a saved outfit: drives catalog morphs and binds the garment
 * GLBs to the skeleton. All pieces are fitted together, so clothes
 * follow the skin and covered layers step back. Suspends until there is something to put on; everything then appears at once.
 */
export default function Snow360SkinnedWardrobe({ character, characterId = "alien-cat", outfit }) {
  const resolved = useMemo(() => resolveWardrobe(outfit, characterId), [outfit, characterId]);
  const table = loadClothesFit();
  const files = filesOf(resolved);
  for (const url of files) useGLTF.preload(url); // all at once, not one after the other
  const scenes = files.map((url) => useGLTF(url).scene);
  const ids = useMemo(() => wardrobeFitIds(outfit, characterId), [outfit, characterId]);
  const itemOf = (url) => ids.get(url)?.split("__")[1];
  const garments = useMemo(() => files.map((url, i) => ({ url, scene: scenes[i], item: itemOf(url) })), [resolved, scenes.map((scene) => scene.uuid).join()]);
  const fit = use(table);
  const fur = useMemo(() => plushReady(character), [character]);
  if (fur) use(fur);
  const fitted = fitSnow360Outfit(character, { characterId, outfit, resolved, garments, fit });
  const dressed = use(fitted.first);
  const worn = useRef(null);
  const [late, setLate] = useState(false);

  useLayoutEffect(() => {
    readyForOutfit(character, resolved);
    const wearing = wearSnow360Outfit(character, fitted, dressed, garments);
    worn.current = wearing;
    return () => { worn.current = null; wearing.takeOff(); };
  }, [character, dressed]); // `resolved` and `garments` change together with `dressed`
  // A new colour changes nothing else: no new fit, nothing is put on again.
  const look = outfit.furs?.[characterId]; // the friend's own colours
  useLayoutEffect(() => { worn.current?.paint(outfit.colours, characterId, look); }, [character, dressed, outfit.colours, characterId, look]);
  useEffect(() => setLate(true), []);

  return (
    <Suspense fallback={null}>
      {late && <SwingingParts character={character} worn={worn} />}
      {late && resolved.helds.map((url) => <Snow360HeldItem key={url} character={character} url={url} itemId={itemOf(url)} hue={outfit.colours?.[itemOf(url)]} />)}
    </Suspense>
  );
}
