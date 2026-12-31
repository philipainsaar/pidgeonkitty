"use client";

import { useMemo } from "react";
import { useGLTF } from "@react-three/drei";
import { assertSnow360Clips } from "./snow360RiderConfig";
import { createSnow360RiderAnimator } from "./snow360RiderAnimator";
import { createSnow360Moves } from "./snow360Moves";
import { cloneSnow360Character } from "./snow360Dressing";

export const SNOW360_MOVES_URL = "/models/snow360-moves.glb";

/** One own copy of a rider's character with its moves and animator: the same for the welcome scene, the game and /character. */
export default function useSnow360Character(profile, mobile) {
  const url = mobile ? profile.mobile : profile.desktop;
  if (profile.wardrobe) useGLTF.preload(SNOW360_MOVES_URL); // both files at once
  const base = useGLTF(url);
  const moves = useGLTF(profile.wardrobe ? SNOW360_MOVES_URL : url);
  const animations = useMemo(() => {
    const clips = profile.wardrobe ? createSnow360Moves(base, moves) : base.animations;
    assertSnow360Clips(clips);
    return clips;
  }, [base, moves, profile]);
  const character = useMemo(() => cloneSnow360Character(base, profile.wardrobe ? moves : null, profile.id), [base, moves, profile]);
  const animator = useMemo(() => createSnow360RiderAnimator(character, animations), [character, animations]);
  return { character, animations, animator };
}
