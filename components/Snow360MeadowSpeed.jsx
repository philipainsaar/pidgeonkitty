"use client";

import { useEffect, useRef } from "react";
import { addAfterEffect, useFrame, useThree } from "@react-three/fiber";

/**
 * A small sign with how quickly this phone or computer draws the meadow, to be photographed and sent. Only when the address ends in #speed.
 * If a picture takes much longer than the processor works on it, the graphics card is what everything waits for.
 */
export const wantsSpeed = () => typeof window !== "undefined" && /speed/i.test(window.location.hash);

const SHOWS = 1000; // milliseconds from one text to the next
const part = (list, share) => [...list].sort((a, b) => a - b)[Math.min(list.length - 1, Math.floor(share * list.length))] ?? 0;

/** The text of the sign. gaps and works: milliseconds from picture to picture, and of the processor for each. */
export function speedText({ gaps, works, calls, triangles, step, sharp, wide, high, card }) {
  const rate = (gap) => (gap ? Math.round(1000 / gap) : 0);
  return [
    `${rate(part(gaps, 0.5))} pictures a second (slow ones ${rate(part(gaps, 0.95))})`,
    `one picture ${part(gaps, 0.5).toFixed(0)} ms, processor ${part(works, 0.5).toFixed(0)} ms`,
    `${calls} things, ${Math.round(triangles / 1000)}k triangles`,
    `${wide} x ${high} dots (${sharp.toFixed(2)})${step === undefined ? "" : `, step ${step}`}`,
    card,
  ].join("\n");
}

export default function Snow360MeadowSpeed() {
  const gl = useThree((all) => all.gl), scene = useThree((all) => all.scene), start = useRef(0);
  useFrame(() => { start.current = performance.now(); }, -1000); // before everything else in a picture. Negative: the picture is still drawn as always
  useEffect(() => {
    const sign = document.createElement("pre"), own = gl.getContext(), names = own.getExtension("WEBGL_debug_renderer_info"), card = String(names ? own.getParameter(names.UNMASKED_RENDERER_WEBGL) : "graphics card unknown").slice(0, 60);
    sign.setAttribute("aria-label", "Speed"); sign.textContent = "measuring…";
    Object.assign(sign.style, { position: "fixed", left: "10px", top: "calc(66px + env(safe-area-inset-top))", zIndex: 60, margin: 0, padding: "8px 11px", borderRadius: "14px", background: "#fff8fdee", color: "#5b3f74", font: "700 11px/1.45 ui-monospace, monospace", pointerEvents: "none", whiteSpace: "pre-wrap", maxWidth: "88vw" });
    document.body.append(sign);
    let gaps = [], works = [], last = 0, shown = performance.now();
    const stops = addAfterEffect(() => {
      const now = performance.now(); if (last) gaps.push(now - last); last = now; works.push(now - start.current);
      if (now - shown < SHOWS) return; shown = now; const { calls, triangles } = gl.info.render;
      sign.textContent = speedText({ gaps, works, calls, triangles, step: scene.userData.pace?.step, sharp: gl.getPixelRatio(), wide: gl.domElement.width, high: gl.domElement.height, card }); gaps = []; works = [];
    });
    return () => { stops(); sign.remove(); };
  }, [gl, scene]);
  return null;
}
