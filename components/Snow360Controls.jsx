"use client";

import { useState } from "react";
import Snow360Picture from "./Snow360Picture";
import { MENU_STYLE } from "./snow360MenuStyle";

/**
 * How one plays, behind the small "i" of the menu: in the game itself no keys and no words are shown. Each line: the keys, pictures from snow360Pictures.js, and words.
 * `touch`: for thumbs instead of keys. `place`: "meadow" or "slope"; `tricks`: false in the game with the stars, "draw" or "buttons" for the others.
 */
const MEADOW = {
  keys: [[["W", "A", "S", "D"], ["walk"], "walk"], [["Shift"], ["run"], "run, swim and climb fast"], [["Space"], ["jump", "glide"], "jump, again to glide"], [["E"], ["button"], "what the round button shows"], [["C"], ["duck", "dive"], "duck, dive in the water"], [["Q"], ["flip"], "roll"],
    [["1", "–", "5"], ["wave", "clap", "dance", "flip", "headstand"], "tricks"], [["6", "7"], ["hug", "five"], "close to a friend"], [["Shift", "Space"], ["leap"], "dolphin leap in the water"], [["N"], ["night"], "day and night"], [null, ["turn"], "drag to look around"], [null, ["nearer"], "turn the wheel to come closer"]],
  touch: [[null, ["walk"], "left thumb: walk, farther to run or climb fast"], [null, ["jump", "glide"], "jump, again to glide"], [null, ["duck", "dive"], "duck, dive in the water"], [null, ["button"], "a new round button: tap it to do what it shows"], [null, ["turn"], "drag to look around"], [null, ["nearer"], "two fingers to come closer"]],
};
const SLOPE = {
  keys: (tricks) => [[["A", "D"], ["carve"], "carve"], [["W"], ["tuck"], "tuck, to go faster"], [["Space"], ["jump"], "jump"], [["Shift", "Space"], ["ramp"], "a very high jump"], tricks && [["1", "–", "0", "F"], ["turn360", "method", "backflip"], "tricks in the air"], [["C"], ["camera"], "camera"], [["P"], ["soon"], "break"]],
  touch: (tricks) => [[null, ["carve"], "left side: drag to carve"], [null, ["tuck"], "left side: drag up to go faster"], [null, ["jump"], "right side: tap to jump"], tricks === "draw" && [null, ["indy"], "in the air: tap to grab"], tricks === "draw" && [null, ["turn360"], "in the air: flick or draw a trick"], tricks === "buttons" && [null, ["turn360", "backflip"], "tap a picture for a trick"]],
};

export default function Snow360Controls({ place = "meadow", touch, tricks = "draw" }) {
  const kind = touch ? "touch" : "keys", lines = (place === "meadow" ? MEADOW[kind] : SLOPE[kind](tricks)).filter(Boolean);
  return <ul className="s360-m-how" aria-label="How to play">{lines.map(([keys, pictures, words]) => <li key={words}>
    <span className="s360-m-how-what">{keys?.map((key) => key === "–" ? <i key={key}>–</i> : <kbd key={key}>{key}</kbd>)}{pictures.map((name) => <Snow360Picture key={name} name={name} />)}</span><span>{words}</span>
  </li>)}</ul>;
}

/** The small round "i". */
export const Info = ({ on, ...props }) => <button type="button" className="s360-m-info" aria-pressed={on} aria-label="How to play" title="How to play" {...props}><span aria-hidden="true">i</span></button>;

/** The "i" alone, for a page that has no menu yet: the start of the slope. */
export function Snow360ControlsInfo(props) {
  const [on, setOn] = useState(false);
  return <div className="s360-m-on s360-m-own s360-m-alone" data-touch={props.touch ? "" : undefined} onClick={(event) => event.stopPropagation()}><style>{MENU_STYLE}</style><Info on={on} onClick={() => setOn(!on)} />{on && <div className="s360-m-card"><Snow360Controls {...props} /></div>}</div>;
}
