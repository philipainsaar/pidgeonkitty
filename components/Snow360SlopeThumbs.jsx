"use client";

import { Ring, useAwake } from "./Snow360MeadowThumbs";
import Snow360Picture from "./Snow360Picture";

/**
 * What the thumbs do on the slope, shown like in the snow meadow: the ring comes under the thumb that steers, the one for jumping while a finger is on the glass. They are only
 * pictures: the whole left half steers and the whole right half jumps. `children`: the buttons for the tricks, if somebody likes those better; they only grow pale.
 * `rests`: nobody rides now.
 */
export default function Snow360SlopeThumbs({ ring, starts, rests, jump, children }) {
  const { awake, hint } = useAwake(starts);
  return <div className="s360-m-on s360-m-thumbs s360-m-ride" data-touch="" data-awake={awake || undefined} data-hint={hint || undefined} data-rests={rests || undefined}>
    <Ring ref={ring} />{jump && <div className="s360-m-hands" aria-hidden="true"><span className="s360-m-jump s360-m-glass"><Snow360Picture name="jump" /></span></div>}{children}
  </div>;
}
