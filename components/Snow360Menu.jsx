"use client";

import { useEffect, useRef, useState } from "react";
import { Info } from "./Snow360Controls";
import { tap } from "./Snow360MeadowThumbs";

/**
 * One small round button at the top right and the card it opens: the same in the snow meadow and on the slope. How it looks: snow360MenuStyle.js.
 * `how`: how one plays, behind a small "i" on the open card. `beside` stands beside the button and `below` under it while the card is closed. `stays`: only the button closes it, because whatever is behind it closes it by itself.
 */
export default function Snow360Menu({ open, onOpen, stays, name = "Menu", isNew, near, place, how, beside, below, children }) {
  const root = useRef(null), turns = useRef(onOpen); useEffect(() => { turns.current = onOpen; });
  useEffect(() => { // a touch anywhere else closes it
    if (!open || stays) return; const out = (event) => { if (!root.current?.contains(event.target)) turns.current(false); }, key = (event) => { if (event.code === "Escape") turns.current(false); };
    window.addEventListener("pointerdown", out, true); window.addEventListener("keydown", key); return () => { window.removeEventListener("pointerdown", out, true); window.removeEventListener("keydown", key); };
  }, [open, stays]);
  return <div ref={root} className="s360-m-menu" data-near={near ? "" : undefined} data-place={place}>
    <div className="s360-m-bar">
      {!open && beside}
      <button type="button" className="s360-m-open" aria-expanded={open} aria-label={open ? "Close the menu" : name} title={open ? undefined : name} data-new={isNew || undefined} {...tap(() => onOpen(!open))}><i /><i /><i /></button>
    </div>
    {!open && below}
    {open && <Card how={how}>{children}</Card>}
  </div>;
}

/** Every time it opens it shows the menu first. */
function Card({ how, children }) {
  const [tells, setTells] = useState(false);
  return <div className="s360-m-card" role="group" aria-label={tells ? "How to play" : "Menu"}>{how && <Info on={tells} {...tap(() => setTells(!tells))} />}{tells ? how : children}</div>;
}
