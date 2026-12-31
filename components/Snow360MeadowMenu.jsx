"use client";

import { useEffect, useRef, useState } from "react";
import { tap } from "./Snow360MeadowThumbs";
import Snow360Picture from "./Snow360Picture";

export const TRICKS = [["Wave_Hello", "wave", "Wave"], ["Clap_Hands", "clap", "Clap"], ["Dance_Happy", "dance", "Dance"], ["Roll_Over", "flip", "Roll", "Q"], ["Headstand", "headstand", "Headstand"]];
export const FOR_TWO = [["Hug_Friend", "hug", "Hug"], ["High_Five", "five", "High five"]]; // there while a friend is near

/**
 * One small button for everything that is not needed all the time: tricks, friends, sounds, day and night, the slope, gifts and stars.
 * What changes shows itself for a moment beside it. It glows while a friend is near: then the tricks are for two.
 */
export default function Snow360MeadowMenu({ tricks, near, touch, onTrick, friends, friendId, onFriend, loud, onLoud, dark, onDay, gifts, onAgain, stars, slope, onSlope }) {
  const [open, setOpen] = useState(false), root = useRef(null), given = gifts.given >= gifts.of, two = near === 2;
  useEffect(() => { // a touch anywhere else closes it
    if (!open) return; const out = (event) => { if (!root.current?.contains(event.target)) setOpen(false); }, key = (event) => { if (event.code === "Escape") setOpen(false); };
    window.addEventListener("pointerdown", out, true); window.addEventListener("keydown", key); return () => { window.removeEventListener("pointerdown", out, true); window.removeEventListener("keydown", key); };
  }, [open]);
  const does = (what) => tap(() => what());
  const forTwo = ([move, icon, name], words) => <button key={move} type="button" className="s360-m-both" aria-label={name} title={name} {...does(() => onTrick(move))}><Snow360Picture name={icon} />{words && ` ${name}`}</button>;
  return <div ref={root} className="s360-m-menu" data-near={near ? "" : undefined}>
    <div className="s360-m-bar">
      {!open && <span className="s360-m-said" role="status">{`${gifts.given} of ${gifts.of} friends have a gift`}</span>}
      {!open && gifts.given > 0 && <span key={`gifts ${gifts.given}`} aria-hidden="true" className="s360-m-pill s360-m-news"><Snow360Picture name="gift" /> {gifts.given}/{gifts.of}</span>}
      {!open && stars > 0 && <span key={`stars ${stars}`} aria-hidden="true" className="s360-m-pill s360-m-news"><Snow360Picture name="star" /> {stars}</span>}
      <button type="button" className="s360-m-open" aria-expanded={open} aria-label={open ? "Close the menu" : "Menu"} title={open ? undefined : "Menu"} data-new={given || undefined} {...does(() => setOpen((yes) => !yes))}><i /><i /><i /></button>
    </div>
    {!open && two && <div className="s360-m-two">{FOR_TWO.map((one) => forTwo(one, true))}</div>}
    {open && <div className="s360-m-card" role="group" aria-label="Menu">
      <div className="s360-m-row">{tricks.map(([move, icon, name, key]) => { const says = near ? `${name} together` : name;
        return <button key={move} type="button" className={near ? "s360-m-both" : undefined} title={says + (key && !touch ? ` (${key})` : "")} aria-label={says} {...does(() => onTrick(move))}><Snow360Picture name={icon} /></button>; })}{two && FOR_TWO.map((one) => forTwo(one))}</div>
      <div className="s360-m-row s360-m-faces" role="group" aria-label="Friends">{friends.map(({ id, short }) => <button key={id} type="button" aria-pressed={id === friendId} aria-label={short} title={short} {...does(() => { setOpen(false); onFriend(id); })}><Snow360Picture name={id} /></button>)}</div>
      <div className="s360-m-row">
        <button type="button" aria-pressed={!loud} aria-label={loud ? "Turn the sounds off" : "Turn the sounds on"} title={loud ? "Sounds off" : "Sounds on"} {...does(onLoud)}><Snow360Picture name={loud ? "loud" : "quiet"} /></button>
        <button type="button" className="s360-m-day" aria-label={dark ? "Make it day" : "Make it night"} title={dark ? "Make it day (N)" : "Make it night (N)"} {...does(onDay)}><Snow360Picture name={dark ? "day" : "night"} /></button>
        <a className="s360-m-go" href={slope} onClick={onSlope} aria-label="Snowboard, down the slope" title="Down the slope"><Snow360Picture name="board" /></a>
        {given ? <button type="button" className="s360-m-wide s360-m-all" {...does(() => { setOpen(false); onAgain(); })}><Snow360Picture name="again" /> New gifts</button>
          : <span className="s360-m-count" aria-label={`${gifts.given} of ${gifts.of} friends have a gift`}><Snow360Picture name="gift" /> {gifts.given}/{gifts.of}{stars > 0 && <>{" "}<Snow360Picture name="star" /> {stars}</>}</span>}
      </div>
    </div>}
  </div>;
}
