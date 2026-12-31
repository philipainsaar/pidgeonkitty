"use client";

import { useEffect, useImperativeHandle, useRef, useState } from "react";
import { createAwake, push, walks, zooms } from "./snow360Thumbs";

/** A button that answers when the finger comes down; the keyboard's click has no `detail`. After a finger or a mouse it lets go of the keys, so that the space bar jumps again. */
export const tap = (does) => ({ onPointerDown: does, onClick: (event) => { if (event.detail === 0) does(event); else event.currentTarget.blur(); } });

/** A button that counts for as long as it is held down. It may vanish under the finger: then nobody would notice that it was let go. */
export function Hold({ controls, does, children, ...props }) {
  useEffect(() => { const { held } = controls.current; return () => { held[does] = false; }; }, [controls, does]);
  const down = () => { controls.current.held[does] = controls.current.tapped[does] = true; }, up = () => { controls.current.held[does] = false; };
  return <button type="button" {...props} onContextMenu={(event) => event.preventDefault()} onPointerDown={(event) => { event.preventDefault(); event.currentTarget.setPointerCapture(event.pointerId); down(); }}
    onPointerUp={up} onPointerCancel={up} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") down(); }} onKeyUp={up}>{children}</button>;
}

/** The ring that comes under the thumb: at(x, y) shows it there, push(dx, dy) moves its knob, off() hides it. On the slope, too (Snow360SlopeThumbs.jsx). */
export function Ring({ ref }) {
  const ring = useRef(null), knob = useRef(null);
  useImperativeHandle(ref, () => ({
    at(x, y) { Object.assign(ring.current.style, { left: `${x}px`, top: `${y}px` }); ring.current.dataset.on = ""; },
    push(dx, dy) { knob.current.style.transform = `translate(${dx}px,${dy}px)`; },
    off() { delete ring.current?.dataset.on; if (knob.current) knob.current.style.transform = ""; },
  }), []);
  return <div ref={ring} className="s360-m-stick" aria-hidden="true"><i ref={knob} /></div>;
}

/** The steering stick. One sees it only while a thumb walks with it: where the thumb comes down is its middle. The meadow behind it passes the touches on. */
function Stick({ controls, ref }) {
  const ring = useRef(null), thumb = useRef(null);
  useImperativeHandle(ref, () => {
    const lets = () => { thumb.current = null; ring.current?.off(); Object.assign(controls.current.stick, { x: 0, z: 0, run: false }); };
    return {
      /** Takes a finger that comes down where one walks. */
      takes({ pointerType, pointerId: id, clientX: x, clientY: y, timeStamp: at }) {
        if (pointerType !== "touch" || thumb.current || !walks(x, y, window.innerWidth, window.innerHeight)) return false;
        thumb.current = { id, x, y, at, now: [x, y] }; ring.current.at(x, y); return true;
      },
      moves({ pointerId, clientX, clientY }) {
        const own = thumb.current; if (pointerId !== own?.id) return false; own.now = [clientX, clientY];
        const { x, z, run, dx, dy } = push([own.x, own.y], own.now); Object.assign(controls.current.stick, { x, z, run }); ring.current.push(dx, dy); return true;
      },
      ends({ pointerId }) { if (pointerId !== thumb.current?.id) return false; lets(); return true; },
      /** A second finger that wants to zoom gets the thumb: [id, place], or nothing. */
      gives({ clientY: y, timeStamp: at }) { const own = thumb.current; if (!own || !zooms(own, { y, at }, window.innerHeight)) return null; lets(); return [own.id, own.now]; },
      lets,
    };
  }, [controls]);
  useEffect(() => { const { stick } = controls.current; return () => { Object.assign(stick, { x: 0, z: 0, run: false }); }; }, [controls]);
  return <Ring ref={ring} />;
}

/** Whether the thumbs' controls may be seen: while a finger is on the glass and a while after, and once when `starts` comes (then `hint`, too). A touch of the menu does not count. */
export function useAwake(starts) {
  const [awake, setAwake] = useState(false), [hint, setHint] = useState(false), keeper = useRef(null);
  useEffect(() => {
    const own = keeper.current = createAwake((yes) => { setAwake(yes); if (!yes) setHint(false); });
    const down = ({ pointerType, pointerId, target }) => { if (pointerType === "touch" && !target.closest?.(".s360-m-menu")) { own.down(pointerId); setHint(false); } }, up = ({ pointerId }) => own.up(pointerId), gone = () => own.gone();
    const all = [["pointerdown", down], ["pointerup", up], ["pointercancel", up], ["blur", gone]]; for (const [kind, does] of all) window.addEventListener(kind, does, true);
    return () => { own.end(); for (const [kind, does] of all) window.removeEventListener(kind, does, true); };
  }, []);
  useEffect(() => { if (!starts) return; const { current } = keeper; if (!current.awake) { current.hint(); setHint(true); } }, [starts]);
  return { awake, hint };
}

/**
 * What the thumbs need: the stick, and jump and duck. They come when a finger touches the meadow and go when it has been away for a while, so that nothing
 * stands before the meadow. `starts`: the meadow can be seen; then they show themselves once. `stays`: they may not go now.
 */
export default function Snow360MeadowThumbs({ controls, stick, starts, stays, children }) {
  const { awake, hint } = useAwake(starts);
  return <div className="s360-m-thumbs" data-awake={awake || stays || undefined} data-hint={hint || undefined}>
    <Stick controls={controls} ref={stick} /><div className="s360-m-hands">{children}</div>
  </div>;
}
