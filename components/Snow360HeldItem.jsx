"use client";

import { useEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { attachHeldItem } from "./snow360HeldItem.js";
import { paintItem } from "./snow360Colours.js";

/**
 * Puts one held item (catalog wear { held: url }) in the character's right paw.
 * Mount it after the component that runs the character's AnimationMixer (e.g. inside
 * Snow360SkinnedWardrobe), so useFrame here runs after the pose for this frame is set.
 */
export default function Snow360HeldItem({ character, url, itemId, hue = null }) {
  const { scene } = useGLTF(url);
  const heldRef = useRef(null);

  // Attach in an effect (not useMemo): attachHeldItem adds the item to the character,
  // and Strict Mode would otherwise leave a second, never-disposed copy behind.
  useEffect(() => {
    const held = character ? attachHeldItem(character, scene) : null;
    if (held) held.update(0);
    heldRef.current = held;
    return () => {
      held?.dispose();
      if (heldRef.current === held) heldRef.current = null;
    };
  }, [character, scene]);

  // The chosen colour; `null` is how the item always looked.
  useEffect(() => {
    const meshes = [];
    heldRef.current?.object.traverse((object) => { if (object.isMesh) meshes.push(object); });
    paintItem(meshes, itemId, hue);
  }, [character, scene, itemId, hue]);

  useFrame((_, delta) => {
    heldRef.current?.update(delta);
  });

  return null;
}
