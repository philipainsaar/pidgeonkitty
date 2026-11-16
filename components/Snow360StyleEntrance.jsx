"use client";

import Link from "next/link";

/**
 * Non-invasive entrance. It appears only while the existing welcome screen
 * exposes its ready-stage action group, and hides automatically in gameplay.
 */
export default function Snow360StyleEntrance() {
  return <>
    <style>{`
      .snow360-style-entry { display:none; }
      body:has(.snow360-start-actions) .snow360-style-entry {
        display:flex; position:fixed; z-index:45;
        right:clamp(12px,3vw,38px); top:clamp(18px,3vw,36px);
        align-items:center;justify-content:center;gap:9px;
        padding:12px 17px;min-height:45px;
        border:2px solid rgba(255,255,255,.95);border-radius:999px;
        background:linear-gradient(115deg,#ffe4f1f5,#e7d7fff5,#d1edfff5);
        box-shadow:0 8px 22px #2c436d35,inset 0 1px #ffffff;
        color:#584e78;text-decoration:none;
        font:900 14px Fredoka,system-ui,sans-serif;letter-spacing:.02em;
        cursor:pointer;touch-action:manipulation;
      }
      .snow360-style-entry:focus-visible {outline:3px solid #aa86f1;outline-offset:3px}
      .snow360-style-entry:hover {filter:brightness(1.04)}
      @media(max-width:720px),(pointer:coarse){
        body:has(.snow360-start-actions) .snow360-style-entry {
          top:max(71px,env(safe-area-inset-top));right:10px;
          min-height:41px;padding:8px 11px;font-size:12px;
        }
      }
    `}</style>
    <Link href="/style-studio" className="snow360-style-entry" aria-label="Open Alien Cat Style Studio">
      <span aria-hidden="true">♡</span> STYLE STUDIO
    </Link>
  </>;
}
