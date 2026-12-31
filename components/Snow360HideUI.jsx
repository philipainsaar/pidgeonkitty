"use client";

import { useEffect } from "react";
import { BARE, useSwitch } from "./snow360Switches";

/**
 * Only the picture while riding: no numbers, no signs, no buttons. It is turned on in the menu of the slope (Snow360SlopeMenu.jsx) or with H.
 * The logo, the course, the music and the steering stay. H, or a tap on the logo on a phone, brings everything back.
 */
export default function Snow360HideUI() {
  const [hidden] = useSwitch(BARE);

  useEffect(() => {
    document.documentElement.setAttribute(
      "data-snow360-hide-ui", hidden ? "on" : "off"
    );
    return () => document.documentElement.removeAttribute("data-snow360-hide-ui");
  }, [hidden]);

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.defaultPrevented || event.repeat || event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.key?.toLowerCase() !== "h") return;
      if (!document.querySelector('main[data-game-phase="playing"]')) return;
      if (event.target?.closest?.('input, textarea, select, [contenteditable="true"]')) return;
      event.preventDefault();
      BARE.turn(!BARE.on);
    };

    // The HUD logo becomes the one unobtrusive way to restore mobile controls.
    // It is clickable ONLY in Hide UI mode. There is no permanent extra button.
    const onLogoClick = (event) => {
      if (document.documentElement.getAttribute("data-snow360-hide-ui") !== "on") return;
      const main = document.querySelector('main[data-game-phase="playing"]');
      const logo = main?.querySelector(
        'div:has(> .snow64-hud) > div:first-child > div:has(> img)'
      );
      if (!logo || !logo.contains(event.target)) return;
      event.preventDefault();
      event.stopPropagation();
      BARE.turn(false);
    };

    window.addEventListener("keydown", onKeyDown, true);
    document.addEventListener("click", onLogoClick, true);
    return () => {
      window.removeEventListener("keydown", onKeyDown, true);
      document.removeEventListener("click", onLogoClick, true);
    };
  }, []);

  return null;
}
