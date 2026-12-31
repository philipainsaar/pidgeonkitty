"use client";
// The meadow and the slope are two pages, and people go back and forth between them. A browser may hold on to the graphics memory
// of a page that was left (about 1 GB each time) until nothing fits any more. So every page gives it back the moment it is left;
// a page that the browser then shows again as it was has no picture any more and is loaded anew.
// Browsers also keep left pages whole for a while (about 400 MB each). One that gets a message there is thrown out at once, so
// every page says "here" to the ones before it. Pages that are open in other tabs hear it too and do nothing.
import { useEffect } from "react";

export default function Snow360LetsGo() {
  useEffect(() => {
    const leaves = () => { for (const canvas of document.querySelectorAll("canvas")) canvas.getContext("webgl2")?.getExtension("WEBGL_lose_context")?.loseContext(); };
    const again = (event) => { if (event.persisted) window.location.reload(); };
    window.addEventListener("pagehide", leaves); window.addEventListener("pageshow", again);
    const others = "BroadcastChannel" in window ? new BroadcastChannel("snow360-pages") : null;
    if (others) { others.onmessage = () => {}; others.postMessage("here"); }
    return () => { others?.close(); window.removeEventListener("pagehide", leaves); window.removeEventListener("pageshow", again); };
  }, []);
  return null;
}
