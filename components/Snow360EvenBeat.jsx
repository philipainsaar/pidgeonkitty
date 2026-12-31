"use client";

import { useEffect } from "react";
import { advance, useStore } from "@react-three/fiber";
import { createBeat } from "./snow360EvenBeat";

/** Says on phones and tablets when the next picture is due (snow360EvenBeat.js). Goes into a Canvas with frameloop "never", which has no beat of its own. */
export default function Snow360EvenBeat() {
  const store = useStore();
  useEffect(() => createBeat(store.getState().gl.getContext(), (seconds) => advance(seconds, true, store.getState())), [store]);
  return null;
}
