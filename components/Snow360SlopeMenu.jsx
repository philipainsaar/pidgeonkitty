"use client";

import Snow360Controls from "./Snow360Controls";
import Snow360Menu from "./Snow360Menu";
import { tap } from "./Snow360MeadowThumbs";
import Snow360Picture from "./Snow360Picture";
import { MENU_STYLE } from "./snow360MenuStyle";
import { BARE, MUSIC, useSwitch } from "./snow360Switches";

/** A round button that is on or off. */
const Turn = ({ picture, name, on, onTurn }) => <button type="button" aria-pressed={on} aria-label={`${name}: ${on ? "on" : "off"}`} title={`${name}: ${on ? "on" : "off"}`} {...tap(onTurn)}><Snow360Picture name={picture} /></button>;
/** A long one with words: it does something, or it is a link. */
export const Way = ({ picture, does, href, children }) => { const inside = <><Snow360Picture name={picture} /> {children}</>;
  return <div className="s360-m-row">{href ? <a className="s360-m-wide" href={href}>{inside}</a> : <button type="button" className="s360-m-wide" {...tap(does)}>{inside}</button>}</div>; };

/**
 * The menu of the snowboard slope, at the start and while riding. What stands above and below the switches is given to it.
 * Tricks: with drawn lines or with buttons; in the game with the stars there are none, then `pad` is null.
 */
export default function Snow360SlopeMenu({ open, onOpen, stays, name, place, touch, hidden, pad, onPad, loud, onLoud, candy, onCandy, above, children }) {
  const [music, turnMusic] = useSwitch(MUSIC), [bare, turnBare] = useSwitch(BARE);
  return <div className="s360-m-on s360-m-own" data-place={place} data-touch={touch ? "" : undefined} hidden={hidden}>
    <style>{MENU_STYLE}</style>
    <Snow360Menu open={open} onOpen={onOpen} stays={stays} name={name} place={place} how={<Snow360Controls place="slope" touch={touch} tricks={pad === null ? false : pad ? "buttons" : "draw"} />}>
      {above}
      <div className="s360-m-row s360-m-faces s360-m-turns" role="group" aria-label="Settings">
        {pad !== null && <>
          <button type="button" className="s360-m-tricks" aria-pressed={!pad} aria-label="Draw the tricks" title="Draw the tricks" {...tap(() => onPad(false))}><Snow360Picture name="draw" /></button>
          <button type="button" className="s360-m-tricks" aria-pressed={pad} aria-label="Buttons for the tricks" title="Buttons for the tricks" {...tap(() => onPad(true))}><Snow360Picture name="pad" /></button>
        </>}
        <Turn picture={loud ? "loud" : "quiet"} name="Sounds" on={loud} onTurn={onLoud} />
        <Turn picture="music" name="Music" on={music} onTurn={() => turnMusic(!MUSIC.on)} />
        <Turn picture="candy" name="Rainbow colours" on={candy} onTurn={onCandy} />
        <Turn picture="bare" name="Only the picture while riding" on={bare} onTurn={() => turnBare(!BARE.on)} />
      </div>
      {children}
    </Snow360Menu>
  </div>;
}
