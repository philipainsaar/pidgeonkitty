"use client";

import { FUR_PARTS, furHueBar, furPartName, furToneBar, furToneCss, ownFurLook } from "./snow360FriendColours";
import { FRIEND_LOOKS, coloursOf, sameLook, surpriseLook } from "./snow360FriendLooks";

// The ears of every friend, drawn around a head in the middle of 100 x 100. `in`: the inside, in the colour of the tummy.
const round = (x, y, r, inner) => ({ out: <><circle cx={50 - x} cy={y} r={r}/><circle cx={50 + x} cy={y} r={r}/></>, in: <><circle cx={50 - x} cy={y} r={inner}/><circle cx={50 + x} cy={y} r={inner}/></> });
const both = (d) => <><path d={d}/><path d={d} transform="matrix(-1 0 0 1 100 0)"/></>;
const EARS = {
  "alien-cat": { out: both("M17 50 20 24Q21 20 25 22L44 34Z"), in: both("M23 42 24.500 29 35 35Z") },
  "alien-bear": round(25, 34, 12, 6.500),
  "alien-tiger": round(25, 34, 12, 6.500),
  "alien-koala": round(33, 42, 17, 10),
  "alien-kangaroo": { out: both("M24 46Q9 20 17 9Q20 5 25 10Q37 24 39 38Z"), in: both("M25 36Q17 21 20 14Q29 22 32 34Z") },
  "alien-lamb": { out: both("M21 50Q4 50 3 64Q4 72 11 70Q20 66 26 57Z"), in: both("M20 54Q9 55 8 64Q10 67 14 65Z") },
};
const STAR = "M50 37.500l2.700 5.600 6.100.800-4.500 4.300 1.100 6.100-5.400-3-5.400 3 1.100-6.100-4.500-4.300 6.100-.800z";

/** A little picture of a friend's face in some colours. */
export function FriendFace({ friendId, look }) {
  const own = ownFurLook(friendId), at = (part) => (look?.[part] ? furToneCss(look[part]) : own[part]), [fur, tummy, stars] = FUR_PARTS.map(at), ears = EARS[friendId];
  const lamb = friendId === "alien-lamb", penguin = friendId === "alien-penguin", face = lamb ? tummy : fur;
  return <svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">
    <g stroke={face} strokeWidth="5" strokeLinecap="round"><path d="M42 36 38 15M58 36 62 15"/></g>
    <g fill={face}><circle cx="38" cy="14" r="6.500"/><circle cx="62" cy="14" r="6.500"/>{ears && <g>{ears.out}</g>}</g>
    {ears && <g fill={lamb ? "#f79bb0" : tummy}>{ears.in}</g>}
    {lamb && <g fill={fur}>{[[22, 62, 11], [20, 48, 11], [29, 36, 11], [43, 31, 11], [57, 31, 11], [71, 36, 11], [80, 48, 11], [78, 62, 11], [70, 75, 11], [50, 79, 12], [30, 75, 11]].map(([x, y, r]) => <circle key={`${x} ${y}`} cx={x} cy={y} r={r}/>)}</g>}
    <ellipse cx="50" cy={lamb ? 58 : 59} rx={lamb ? 27 : 34} ry={lamb ? 22 : 27} fill={face}/>
    {friendId === "alien-tiger" && <g stroke="#0000" fill="#3a1d2c40"><path d="M36 36q5 2 7 8-6-2-7-8ZM64 36q-5 2-7 8 6-2 7-8ZM17 54q8 0 11 4-8 2-11-4ZM83 54q-8 0-11 4 8 2 11-4Z"/></g>}
    {penguin ? <path d="M50 52Q40 42 29 49Q18 60 26 72Q36 84 50 84Q64 84 74 72Q82 60 71 49Q60 42 50 52Z" fill={tummy}/> : !lamb && <ellipse cx="50" cy="75" rx="13" ry="9.500" fill={tummy}/>}
    <path d={STAR} fill={stars} transform={lamb || penguin ? "translate(0 -2)" : undefined}/>
    <g fill="#35191a"><ellipse cx="32" cy="62" rx="6" ry="7.500"/><ellipse cx="68" cy="62" rx="6" ry="7.500"/></g>
    <g fill="#fff"><circle cx="34" cy="59" r="2.300"/><circle cx="70" cy="59" r="2.300"/></g>
    <g fill="#f47fa5" opacity=".55"><ellipse cx="25" cy="72" rx="5" ry="3.200"/><ellipse cx="75" cy="72" rx="5" ry="3.200"/></g>
    {penguin ? <path d="M44 70Q50 65 56 70Q50 77 44 70Z" fill="#e9c546"/> : <path d="M45 75q2.500 3 5 0q2.500 3 5 0" fill="none" stroke="#5a2a22" strokeWidth="1.800" strokeLinecap="round"/>}
  </svg>;
}

/** The pictures of the looks, as tiles of the lookbook: the friend's own colours, a surprise, and the ready-made ones. */
export function FriendLookTiles({ friendId, look, onLook }) {
  const tile = (key, label, picture, worn, onClick) => <button key={key} type="button" title={label} aria-label={label} aria-pressed={worn} className={`s360-v5-tile is-look ${worn ? "worn" : ""}`} onClick={onClick}>
    {picture}<span>{label}</span>
  </button>;
  return <>
    {tile("own", "Standard", <FriendFace friendId={friendId}/>, !look, () => onLook(null))}
    {tile("surprise", "Surprise!", <svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">
      <defs><linearGradient id="s360Surprise" x1="0" y1="0" x2="1" y2="1">{["#ffb1d2", "#ffd9a8", "#fff2a6", "#b6f0cb", "#aedcff", "#d3b8ff"].map((colour, i) => <stop key={colour} offset={i / 5} stopColor={colour}/>)}</linearGradient></defs>
      <rect x="18" y="20" width="64" height="64" rx="19" fill="url(#s360Surprise)" stroke="#fff" strokeWidth="4"/>
      <g fill="#fff">{[[36, 38], [64, 38], [50, 52], [36, 66], [64, 66]].map(([x, y]) => <circle key={`${x} ${y}`} cx={x} cy={y} r="6"/>)}</g>
    </svg>, false, () => onLook(surpriseLook()))}
    {FRIEND_LOOKS.map((one) => tile(one.id, one.label, <FriendFace friendId={friendId} look={one}/>, sameLook(one, look), () => onLook(coloursOf(one))))}
  </>;
}

const bar = (props) => <input type="range" step="1" onKeyDown={(event) => { if (event.key !== "Escape") event.nativeEvent.stopPropagation(); }} {...props}/>; // the arrow keys move the bar, not the rider

/** Fur, tummy or stars, and two bars: which colour, and how milky or dark. */
export function FriendColourBars({ friendId, look, part, setPart, onLook }) {
  const chosen = look?.[part], [hue, tone] = chosen ?? ownFurLook(friendId).looks[part], name = furPartName(friendId, part), paint = (next) => onLook({ ...look, [part]: next });
  const standard = () => { const { [part]: _, ...rest } = look ?? {}; onLook(Object.keys(rest).length ? rest : null); };
  return <>
    <div className="s360-v5-parts" role="group" aria-label="What to colour">
      {FUR_PARTS.map((one) => <button key={one} type="button" className="s360-v5-standard" aria-pressed={part === one} onClick={() => setPart(one)}>
        <i style={{ background: look?.[one] ? furToneCss(look[one]) : ownFurLook(friendId)[one] }}/>{furPartName(friendId, one)}
      </button>)}
      <button type="button" className="s360-v5-standard is-back" disabled={!chosen} onClick={standard} aria-label={`${name}: back to the own colour`} title="Own colour">↺</button>
    </div>
    <div className="s360-v5-bars">
      {bar({ className: `s360-v5-hue ${chosen ? "" : "is-standard"}`, min: 0, max: 359, value: hue, onChange: (event) => paint([Number(event.target.value), tone]), "aria-label": `${name}: colour`, style: { "--hues": furHueBar(tone), "--hue": furToneCss([hue, tone]) } })}
      {bar({ className: `s360-v5-hue ${chosen ? "" : "is-standard"}`, min: 0, max: 100, value: tone, onChange: (event) => paint([hue, Number(event.target.value)]), "aria-label": `${name}: from milky to dark`, style: { "--hues": furToneBar(hue), "--hue": furToneCss([hue, tone]) } })}
    </div>
  </>;
}

/** The picture on the circle: a soft paw in all colours. */
export const COLOURS_ICON = `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 100"><defs><linearGradient id="a" x1="0" y1="0" x2="1" y2="1">${["#ff9fca", "#ffc99a", "#ffeb94", "#a5ecc0", "#9dd2ff", "#c9a8ff"].map((colour, i) => `<stop offset="${i / 5}" stop-color="${colour}"/>`).join("")}</linearGradient></defs><g fill="url(#a)" stroke="#fff" stroke-width="3.500"><path d="M60 46C44 46 30 62 30 76C30 90 43 94 60 91C77 94 90 90 90 76C90 62 76 46 60 46Z"/><ellipse cx="25" cy="46" rx="10.500" ry="13.500" transform="rotate(-24 25 46)"/><ellipse cx="46" cy="24" rx="11" ry="15" transform="rotate(-8 46 24)"/><ellipse cx="74" cy="24" rx="11" ry="15" transform="rotate(8 74 24)"/><ellipse cx="95" cy="46" rx="10.500" ry="13.500" transform="rotate(24 95 46)"/></g></svg>`)}`;
