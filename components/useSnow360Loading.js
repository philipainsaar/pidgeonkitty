"use client";

import { useEffect, useState } from "react";
import { useProgress } from "@react-three/drei";

const PAUSE = 60; // milliseconds
// The server and the page begin with the same: what is really loaded is only read once the page is there.
const BEFORE = { percent: 0, done: false, started: false };

const now = () => {
  const { active, progress, total } = useProgress.getState();
  return { percent: Math.floor(progress || 0), done: !active && progress >= 99.5 && total > 0, started: total > 0 };
};

/**
 * How far loading is: { percent, done, started }. Looks a few times a second at most: many small files finish at
 * the same moment, and drawing the page again for each of them is more than React allows.
 */
export default function useSnow360Loading() {
  const [state, setState] = useState(BEFORE);
  useEffect(() => {
    let timer = 0;
    const read = () => {
      timer = 0;
      const next = now();
      setState((last) => (Object.keys(next).every((key) => next[key] === last[key]) ? last : next));
    };
    const stop = useProgress.subscribe(() => { timer ||= setTimeout(read, PAUSE); });
    read();
    return () => { stop(); clearTimeout(timer); };
  }, []);
  return state;
}
