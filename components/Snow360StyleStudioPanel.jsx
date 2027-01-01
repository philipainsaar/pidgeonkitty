"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  WARDROBE_CATEGORIES, WARDROBE_CHARACTERS, isWardrobeItemAvailable, wardrobeCategorySlots, wardrobeItemSlot,
} from "./snow360WardrobeCatalog";
import { wardrobeGroups, wardrobeShelf, wardrobeWornSlots } from "./snow360WardrobeGroups";
import { EMPTY_SNOW360_OUTFIT } from "./snow360Wardrobe";
import { wearing } from "./snow360WearOrder";
import { cleanGoggles, isGoggles } from "./snow360Goggles";
import { HUE_BAR, canColour, hueTone, ownHue } from "./snow360Colours";
import { FRIEND_LOOKS, sameLook } from "./snow360FriendLooks";
import { STUDIO_RING, TENT_RISE, shortWay } from "./snow360StudioRing.js";
import { CATEGORY_ICONS } from "./snow360CategoryIcons.js";
import { COLOURS_ICON, FriendColourBars, FriendLookTiles } from "./Snow360FurPicker";

const MOTIONS = [
  "Idle_Breathe", "Wave_Hello", "Blink_Natural", "HeadTilt_Curious",
  "Antenna_Wiggle", "Tail_Swish", "Hop_Soft", "Dance_Happy",
  "Happy_Jump", "Happy_Twirl", "Victory_Cheer", "Clap_Hands", "Headstand", "Roll_Over", "Big_Hug", "Giggle",
  "Shy_Wiggle", "Look_Around", "Sleepy_Yawn", "Sit_Idle", "Walk", "Trot", "Run", "Scamper", "Crouch_Idle", "Crouch_Walk", "Crawl",
  "SnowboardIdle", "SnowboardCruise", "SnowboardTuck", "SnowboardCarveLeft",
  "SnowboardCarveRight", "SnowboardOllie", "SnowboardLanding", "SnowboardIndy",
  "SnowboardMethod", "SnowboardTailgrab", "SnowboardNosegrab",
  "SnowboardFrontflip", "SnowboardWipeout", "SnowboardRemount",
];
const pretty = name => name.replace(/^Snowboard/, "Snowboard · ").replaceAll("_", " ").replace(/([a-z])([A-Z])/g, "$1 $2");
// On the ring beside the clothes: the colours of the friend itself.
const COLOURS = { id: "colours", label: "Colours", short: "Colours", icon: COLOURS_ICON, items: [] };
const RING = [...WARDROBE_CATEGORIES.map(one => ({ ...one, icon: CATEGORY_ICONS[one.id] })), COLOURS];
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

/**
 * SNOW360 Style Studio V5: same Alien Cat, Welcome camera and rear-view mirror.
 * The categories stand on a ring around the friend (Snow360StudioCircles.jsx draws it in the 3D scene); here are only
 * the clear buttons over its circles. The item gallery is DOM over the original Canvas.
 */
// A phone held sideways (or a very low window): everything stands at the sides, the friend fills the height in between.
const LOW_SCREEN = "(max-height:650px) and (orientation:landscape)";
// Phones and tablets held upright: the lookbook lies below the friend, on wider screens it stands beside them.
const TRAY_SCREEN = "(max-width:1000px)";

/**
 * One sheet of blurred glass, cut to the shape of all the buttons in a group: [left, top, width, height, corner] each.
 * A blur on every button by itself is heavy for a phone. No parent may fade or be masked: the blur stops working then.
 */
const Glass = ({ shapes, style }) => !shapes.length ? null : <i className="s360-v5-glass" aria-hidden="true" style={{...style,
  clipPath: `path("${shapes.map(([x, y, w, h, r]) => `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${2 * r - w}a${r} ${r} 0 0 1 ${-r} ${-r}v${2 * r - h}a${r} ${r} 0 0 1 ${r} ${-r}z`).join("")}")`}}/>;

export default function Snow360StyleStudioPanel({
  outfit, setOutfit, clip, setClip, playing, setPlaying, speed, setSpeed,
  cameraView, setCameraView, mirror, setMirror, rotate, zoom, onRoom, onClose, onSave, tent = false, // tent: opened in the snow meadow's changing tent
}) {
  const [tiles, setTiles] = useState([]); // where the pictures of the open lookbook are, for their glass
  const [rounds, setRounds] = useState([]); // and the round pictures of its groups
  const [shelfHeight, setShelfHeight] = useState(null); // as high as with everything in it, so nothing jumps from group to group
  const [openGroups, setOpenGroups] = useState({}); // the group last open in each category; without one, everything is shown
  const [categoryId, setCategoryId] = useState(null);
  const [touched, setTouched] = useState(null); // the item last tapped in the open category
  const [toolsOpen, setToolsOpen] = useState(false);
  const [furPart, setFurPart] = useState("fur"); // what the colour bars of the friend change
  const namesRef = useRef(null);
  const popupRef = useRef(null);
  const orbitPointer = useRef(null);
  const blockOrbitClick = useRef(false);
  const gridRef = useRef(null);
  const groupsRef = useRef(null);
  const gesturePoints = useRef(new Map());
  const pinchDistance = useRef(0);
  const gestureLength = useRef(0);

  const category = RING.find(c => c.id === categoryId) || null;
  const groups = wardrobeGroups(category);
  const group = groups.find(one => one.id === openGroups[categoryId]) || null, groupId = group?.id ?? null;
  const shelf = useMemo(() => category ? wardrobeShelf(category, groupId) : [], [category, groupId]);
  const character = outfit?.character || WARDROBE_CHARACTERS[0].id;
  const characterInfo = WARDROBE_CHARACTERS.find(c => c.id === character) || WARDROBE_CHARACTERS[0];
  // Layered categories (Legwear) hold several slots: each item is worn in its own slot,
  // "none" is selected when all of them are empty (in an open group: when nothing of it is worn).
  const isSelected = item => !!category && !!item && (item.id === "none"
    ? !wardrobeWornSlots(category, groupId, outfit).length
    : outfit?.[wardrobeItemSlot(category, item)] === item.id);
  // The colour bar is for the item last tapped, or for what the friend already wears.
  const current = shelf.find(item => item.id === touched) || shelf.find(item => item.id !== "none" && isSelected(item)) || null;
  const currentAvailable = isWardrobeItemAvailable(current, character);
  const currentHue = outfit?.colours?.[current?.id] ?? null; // null is "Standard"
  const showColours = !!current?.ready && currentAvailable && canColour(current.id);
  const showGoggles = !!current?.ready && currentAvailable && isGoggles(current.id);
  // The ring in the 3D scene: it is there while no lookbook is open.
  useEffect(() => {
    Object.assign(STUDIO_RING, {open: true, items: RING, angle: 0, now: 0, hot: -1, held: false, at: null});
    return () => { STUDIO_RING.open = false; };
  }, []);
  useEffect(() => { STUDIO_RING.shown = !category; }, [category]);

  // The camera needs to know what the panel leaves free: beside or above the open lookbook, or between the columns of a low screen.
  useLayoutEffect(() => {
    if (!onRoom) return undefined;
    const measure = () => {
      const [w, h, popup] = [window.innerWidth, window.innerHeight, popupRef.current];
      const names = namesRef.current.getBoundingClientRect();
      const near = popup && categoryId === "shoes" ? "feet" : null; // shoes, and what floats in their soles, are looked at from close by
      const low = window.matchMedia(LOW_SCREEN).matches;
      const rise = tent ? TENT_RISE : undefined;
      if (!popup) onRoom(low ? {near: "ring", rise, left: names.right + 6, right: w - 6, top: 6, bottom: h - 4} : {near: "ring", rise, left: 4, right: w - 4, top: names.bottom + 6, bottom: h - 10});
      else if (low) onRoom({near, left: names.right + 4, right: popup.offsetLeft - 10, top: 6, bottom: h - 12});
      else if (window.matchMedia(TRAY_SCREEN).matches) onRoom({near, left: w * .04, right: w * .96, top: names.bottom + 8, bottom: popup.offsetTop - 6});
      else onRoom({near, left: w * .04, right: popup.offsetLeft - 8, top: names.bottom + 12, bottom: h * .94});
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [onRoom, categoryId, shelfHeight, tent]);

  useLayoutEffect(() => {
    const grid = gridRef.current;
    if (!grid) return undefined;
    const count = category.items.length;
    const measure = () => {
      const all = [...grid.querySelectorAll(".s360-v5-tile")], look = getComputedStyle(grid);
      setTiles(all.map(tile => [tile.offsetLeft, tile.offsetTop, tile.offsetWidth, tile.offsetHeight, parseFloat(getComputedStyle(tile).borderTopLeftRadius)]));
      setRounds([...groupsRef.current?.querySelectorAll("i") ?? []].map(one => [one.offsetLeft, one.offsetTop, one.offsetWidth, one.offsetHeight, one.offsetWidth / 2]));
      const rows = Math.ceil(count / look.gridTemplateColumns.split(" ").length), gap = parseFloat(look.rowGap);
      setShelfHeight(count ? Math.ceil(rows * (all[0].offsetHeight + gap) - gap + parseFloat(look.paddingTop) + parseFloat(look.paddingBottom)) : null);
    };
    measure();
    if (typeof ResizeObserver === "undefined") return undefined;
    const observer = new ResizeObserver(measure);
    observer.observe(grid);
    return () => observer.disconnect();
  }, [category, groupId]);

  // Open the lookbook where the worn item is.
  useLayoutEffect(() => {
    const grid = gridRef.current, worn = grid?.querySelector("[aria-pressed=true]");
    if (worn) grid.scrollTop = worn.offsetTop - (grid.clientHeight - worn.clientHeight) / 2;
  }, [categoryId, groupId]);

  useEffect(() => {
    if (!categoryId) return undefined;
    const handleKey = event => {
      if (event.key === "Escape") { event.stopPropagation(); setCategoryId(null); }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [categoryId]);

  const openCategory = useCallback((item, index) => {
    if (blockOrbitClick.current) { blockOrbitClick.current = false; return; }
    STUDIO_RING.angle = shortWay(STUDIO_RING.angle, index, RING.length);
    setCategoryId(item.id);
    setTouched(null);
    setToolsOpen(false);
  }, []);

  const turnRing = by => { STUDIO_RING.angle = Math.round(STUDIO_RING.angle + by); };
  const onOrbitDown = event => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    // The side of the ring under the finger follows it: behind the friend it goes the other way round.
    orbitPointer.current = {id: event.pointerId, at: event.clientX, turn: Number(event.target.style?.zIndex || 40) < 30 ? 1 : -1, distance: 0};
    blockOrbitClick.current = false;
  };
  const onOrbitMove = event => {
    const drag = orbitPointer.current;
    if (!drag || drag.id !== event.pointerId) return;
    const moved = event.clientX - drag.at;
    drag.at = event.clientX;
    drag.distance += Math.abs(moved);
    if (drag.distance > 8 && !blockOrbitClick.current) { blockOrbitClick.current = true; STUDIO_RING.held = true; event.currentTarget.setPointerCapture?.(event.pointerId); }
    if (drag.distance > 5) STUDIO_RING.angle += drag.turn * moved / STUDIO_RING.step;
  };
  const onOrbitEnd = event => {
    if (orbitPointer.current?.id !== event.pointerId) return;
    if (orbitPointer.current.distance > 8) turnRing(0);
    STUDIO_RING.held = false;
    orbitPointer.current = null;
  };

  const onCharacterDown = event => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    event.currentTarget.setPointerCapture?.(event.pointerId);
    if (!gesturePoints.current.size) gestureLength.current = 0;
    gesturePoints.current.set(event.pointerId, {x:event.clientX, y:event.clientY});
  };
  const onCharacterMove = event => {
    const points = gesturePoints.current;
    if (!points.has(event.pointerId)) return;
    const previous = points.get(event.pointerId);
    points.set(event.pointerId, {x:event.clientX, y:event.clientY});
    gestureLength.current += Math.hypot(event.clientX - previous.x, event.clientY - previous.y);
    if (points.size === 1) {
      rotate?.((event.clientX - previous.x) * .012);
    } else if (points.size === 2) {
      const [a,b] = [...points.values()];
      const distance = Math.hypot(a.x-b.x, a.y-b.y);
      if (pinchDistance.current) zoom?.((pinchDistance.current - distance) * .006);
      pinchDistance.current = distance;
    }
  };
  const onCharacterEnd = event => {
    // A tap beside the lookbook closes it; a longer stroke only turned the friend.
    if (event.type === "pointerup" && gesturePoints.current.size === 1 && gestureLength.current < 8) setCategoryId(null);
    gesturePoints.current.delete(event.pointerId);
    pinchDistance.current = 0;
  };

  // A tap tries an item on, a second tap takes it off again. Of a top, shorts and a skirt, the one tapped last lies outside.
  const tryOn = item => {
    setTouched(item.id);
    if (!item.ready || !isWardrobeItemAvailable(item, character)) return;
    if (item.id === "none") {
      setOutfit?.(values => wearing(values, Object.fromEntries(wardrobeWornSlots(category, groupId, values).map(slot => [slot, null]))));
      return;
    }
    const slot = wardrobeItemSlot(category, item);
    setOutfit?.(values => wearing(values, {[slot]: values[slot] === item.id ? null : item.id}));
  };
  // Where several things are worn together, an open group has its own "nothing": "No glasses" leaves the necklace on.
  const nameOf = item => item.id === "none" && group && wardrobeCategorySlots(category).length > 1 ? `No ${group.short.toLowerCase()}` : item.label;
  const openGroup = id => { setOpenGroups(values => ({...values, [categoryId]: id})); setTouched(null); };
  // The arrow keys go from picture to picture, and along the groups.
  const onGridKey = event => {
    const buttons = [...event.currentTarget.querySelectorAll("button")], at = buttons.indexOf(event.target);
    const columns = event.currentTarget === groupsRef.current ? buttons.length : getComputedStyle(gridRef.current).gridTemplateColumns.split(" ").length;
    const step = {ArrowLeft: -1, ArrowRight: 1, ArrowUp: -columns, ArrowDown: columns}[event.key];
    if (!step || at < 0) return;
    event.preventDefault();
    event.nativeEvent.stopPropagation();
    buttons[at + step]?.focus();
  };
  // Moving the bar also puts the item on, so the new colour shows at once.
  const chooseColour = hue => {
    if (!showColours) return;
    const slot = wardrobeItemSlot(category, current);
    setOutfit?.(values => ({...wearing(values, {[slot]: current.id}), colours: {...values.colours, [current.id]: hue}}));
  };
  const chooseStandard = () => setOutfit?.(values => {
    const {[current.id]: _, ...colours} = values.colours || {};
    return {...values, colours};
  });
  // Goggles are worn up, or over the eyes; choosing a place also puts them on.
  const chooseGoggles = place => setOutfit?.(values => ({...wearing(values, {accessory: current.id}), goggles: place}));
  // The friend's own colours: every friend keeps its look while another one is chosen.
  const look = outfit?.furs?.[character] ?? null;
  const chooseLook = next => setOutfit?.(values => {
    const {[values.character]: _, ...furs} = values.furs || {};
    return {...values, furs: next ? {...furs, [values.character]: next} : furs};
  });
  const chooseCharacter = id => setOutfit?.(values => ({...values, character: id}));
  // Welcome writes the outfit (character + every slot) to localStorage.
  const save = () => onSave?.();

  return <div className={`s360-v5-root ${category ? "is-gallery-open" : ""}`} aria-label="SNOW360 Style Studio">
    <style>{`
      .s360-v5-root{position:absolute;inset:0;z-index:15;isolation:isolate;overflow:hidden;pointer-events:none;font-family:Fredoka,system-ui,sans-serif;color:#5c4771;--v5-ink:#625077;--glass:linear-gradient(140deg,#ffffff1a,#ffffff00 55%,#ffffff0d);--glass-blur:blur(4px) saturate(1.15);--glass-edge:#ffffffb8;--glass-shine:inset 0 1px 1px #ffffff8c;--glow:0 0 2px #fff,0 0 3px #fff,0 0 5px #fff,0 0 9px #fff}
      .s360-v5-root *{box-sizing:border-box}
      /* Every button is clear glass: what is behind it shows through, softly blurred. */
      .s360-v5-characters,.s360-v5-pill,.s360-v5-x,.s360-v5-standard,.s360-v5-glass{-webkit-backdrop-filter:var(--glass-blur);backdrop-filter:var(--glass-blur)}
      .s360-v5-glass{position:absolute;pointer-events:none}
      .s360-v5-root button,.s360-v5-root select,.s360-v5-root input{font-family:inherit}
      .s360-v5-root button{touch-action:manipulation;-webkit-tap-highlight-color:transparent}
      .s360-v5-root button:focus-visible,.s360-v5-root select:focus-visible{outline:3px solid #ac7ce2;outline-offset:3px}
      .s360-v5-gesture{position:absolute;inset:0;z-index:0;pointer-events:auto;touch-action:none;cursor:grab}
      .s360-v5-gesture:active{cursor:grabbing}
      .s360-v5-header{position:absolute;top:max(14px,env(safe-area-inset-top));left:clamp(12px,2.4vw,34px);right:clamp(12px,2.4vw,34px);z-index:3;display:flex;align-items:flex-start;justify-content:space-between;gap:12px;pointer-events:none}
      .s360-v5-heading{max-width:55%;text-shadow:0 2px 8px #fff,0 1px 1px #fff;pointer-events:none}
      .s360-v5-eyebrow{font-size:10px;font-weight:900;letter-spacing:.19em;color:#a485bb}
      .s360-v5-title{font-size:clamp(21px,3vw,37px);letter-spacing:-.025em;line-height:1.12;margin:4px 0;color:#49355d;font-weight:1000}
      .s360-v5-title .tiny,.s360-v5-char .tiny{display:none}
      .s360-v5-characters{display:inline-flex;gap:4px;margin-top:6px;padding:4px;border-radius:999px;background:var(--glass);border:1.5px solid var(--glass-edge);box-shadow:var(--glass-shine),0 6px 16px #7b5a9222;pointer-events:auto}
      .s360-v5-char{display:flex;align-items:center;gap:6px;border:0;border-radius:999px;background:transparent;color:#513b69;font-size:13px;padding:7px 13px;min-height:38px;cursor:pointer;text-shadow:var(--glow)}
      .s360-v5-char span{font-size:17px;line-height:1}
      .s360-v5-char.chosen{background:linear-gradient(120deg,#ffb3de66,#cdb4ff66);color:#5a3768;box-shadow:inset 0 1px 1px #ffffffb0,0 2px 8px #c58bbd38}
      .s360-v5-head-actions{pointer-events:auto;display:flex;align-items:center;justify-content:flex-end;flex-wrap:wrap;gap:7px}
      .s360-v5-pill{border:1.6px solid var(--glass-edge);border-radius:999px;background:var(--glass);color:#513b69;text-shadow:var(--glow);padding:12px 15px;font-weight:900;font-size:12px;white-space:nowrap;box-shadow:var(--glass-shine),0 8px 19px #7b5a9226;cursor:pointer;min-height:43px}
      .s360-v5-pill.primary{background:linear-gradient(125deg,#ffb8e25c,#d9b5ff4d,#a6dcff5c);color:#5a3768}
      .s360-v5-tools{pointer-events:auto;position:absolute;top:clamp(64px,8vh,88px);right:clamp(12px,3vw,32px);z-index:6;width:min(346px,calc(100vw - 24px));max-height:min(67dvh,620px);overflow-y:auto;overscroll-behavior:contain;padding:17px;background:#fff8f9f3;border:1.5px solid #fff;border-radius:25px;box-shadow:0 18px 44px #473a7040;backdrop-filter:blur(17px)}
      .s360-v5-tools h3{margin:0 0 9px;font-size:16px}
      .s360-v5-label{font-size:11px;font-weight:900;color:#9876b0;display:block;margin:11px 0 7px}
      .s360-v5-select{width:100%;background:#f8f1fe;border:1px solid #ecdef3;color:#675578;border-radius:13px;padding:11px;font-size:13px}
      .s360-v5-row{display:flex;gap:7px;align-items:center;flex-wrap:wrap}
      .s360-v5-chip{background:#f5edf9;border:1px solid #e8d6f2;color:#715f87;border-radius:999px;padding:8px 11px;min-height:37px;font-size:12px;font-weight:800;cursor:pointer}
      .s360-v5-chip.chosen{background:#f5cee9;border-color:#f8a5dd;color:#88537a}
      .s360-v5-tools input[type=range]{accent-color:#e88fc6;flex:1;min-width:70px}
      /* The ring itself lies on the snow in the 3D scene, which also moves these clear buttons along with its circles. */
      .s360-v5-orbit{position:absolute;inset:0;z-index:3;overflow:hidden;pointer-events:none;outline:none;user-select:none;-webkit-user-select:none}
      .s360-v5-floor{position:absolute;pointer-events:auto;touch-action:none;cursor:grab}
      .s360-v5-floor:active{cursor:grabbing}
      .s360-v5-orbit:focus-visible .s360-v5-floor{outline:2px solid #d7a7f7;outline-offset:-2px;border-radius:999px}
      .s360-v5-root .s360-v5-orb{position:absolute;left:0;top:0;width:var(--orb,0);height:var(--orb,0);padding:0;border:0;border-radius:50%;background:none;transform-origin:0 0;pointer-events:auto;touch-action:none;cursor:pointer}
      .s360-v5-orb>*{position:absolute;opacity:var(--seen,0);pointer-events:none}
      .s360-v5-orb img{left:10%;top:16.6%;width:80%;height:66.8%;object-fit:contain}
      /* The name only for a mouse that rests on the circle, and for the keyboard. */
      .s360-v5-orb b{left:50%;bottom:-6%;transform:translateX(-50%);padding:.35em .8em;border-radius:99px;background:#fffffff2;box-shadow:0 3px 10px #9a7cc038;color:#513b69;font-size:calc(var(--orb,0px)*.15);font-weight:700;line-height:1;white-space:nowrap;visibility:hidden}
      .s360-v5-orb:focus-visible b{visibility:visible}
      @media (hover:hover){.s360-v5-orb:hover b{visibility:visible}}
      .s360-v5-root.is-gallery-open .s360-v5-orbit{visibility:hidden;transition:visibility 0s .3s}
      .s360-v5-root.is-gallery-open .s360-v5-orbit>*{pointer-events:none!important}
      /* A floating lookbook, no dark backdrop or opaque popup window. */
      .s360-v5-screen{pointer-events:none;position:absolute;inset:0;z-index:11;display:flex;align-items:center;justify-content:flex-end;padding:134px clamp(12px,2.7vw,40px) 28px;background:transparent}
      .s360-v5-popup{pointer-events:auto;position:relative;display:flex;flex-direction:column;width:min(560px,38vw);max-height:min(100%,780px);animation:s360V5Pop .3s cubic-bezier(.2,1,.3,1);color:var(--v5-ink);--tile:76px;--round:50px}
      .s360-v5-popuphead{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:0 12px;text-shadow:0 2px 6px white,0 0 16px white}
      .s360-v5-popuphead small{display:block;color:#8b60a3;font-weight:900;letter-spacing:.11em;font-size:10px}
      .s360-v5-popuphead h2{font-size:clamp(24px,4vw,36px);margin:2px 0 0;line-height:1.1}
      .s360-v5-x{display:grid;place-items:center;flex:0 0 42px;width:42px;height:42px;border-radius:50%;border:1.5px solid var(--glass-edge);background:var(--glass);box-shadow:var(--glass-shine),0 5px 14px #7b5a9224;font-size:22px;color:#8d5a9b;cursor:pointer}
      /* The kinds inside a category: small round pictures, like the big ring. A pink dot shows where something is worn. */
      .s360-v5-groups{position:relative;flex:0 0 auto;display:flex;justify-content:safe center;gap:2px;overflow-x:auto;overscroll-behavior:contain;touch-action:pan-x;padding:8px 8px 2px;scrollbar-width:none}
      .s360-v5-group{flex:1 1 0;min-width:46px;max-width:78px;display:flex;flex-direction:column;align-items:center;gap:3px;padding:0;border:0;background:none;color:#513b69;text-shadow:var(--glow);font-size:11.5px;line-height:1.15;cursor:pointer}
      .s360-v5-group i{position:relative;display:grid;place-items:center;width:var(--round);height:var(--round);border-radius:50%;border:2px solid var(--glass-edge);background:var(--glass);box-shadow:var(--glass-shine),0 3px 9px #7b5a921f;transition:background .18s ease,border-color .18s ease}
      .s360-v5-group b{position:relative}
      .s360-v5-group img{width:90%;height:90%;object-fit:contain;pointer-events:none;filter:drop-shadow(0 2px 2px #ab91b538)}
      .s360-v5-group .is-all{grid-template-columns:1fr 1fr;padding:9%;gap:0}
      .s360-v5-group .is-all img{width:100%;height:100%;min-width:0;min-height:0}
      .s360-v5-group u{position:absolute;top:-2px;right:-2px;width:13px;height:13px;border-radius:50%;border:2.5px solid #fff;background:#f07fc2;box-shadow:0 1px 4px #6d4a7c40}
      .s360-v5-group[aria-pressed=true] i{border-color:#f291cb;background:linear-gradient(140deg,#ffb8e080,#ffb0dc40);box-shadow:var(--glass-shine),0 4px 13px #e38fc559}
      .s360-v5-group[aria-pressed=true] b{color:#96507f}
      /* Many items at once: a tap tries one on. */
      .s360-v5-grid{position:relative;flex:0 1 auto;min-height:0;display:grid;align-content:start;grid-template-columns:repeat(auto-fill,minmax(var(--tile),1fr));gap:7px;overflow-y:auto;overscroll-behavior:contain;touch-action:pan-y;padding:8px 10px 12px;scrollbar-width:thin;scrollbar-color:#dcb8e2 transparent}
      .s360-v5-tile{position:relative;min-width:0;display:flex;flex-direction:column;align-items:center;gap:2px;padding:5px 4px 4px;border:2px solid var(--glass-edge);border-radius:18px;background:var(--glass);box-shadow:var(--glass-shine),0 3px 9px #7b5a9212;color:#513b69;text-shadow:var(--glow);font-size:11px;font-weight:700;line-height:1.12;cursor:pointer;transition:background .18s ease,border-color .18s ease}
      .s360-v5-tile img{width:100%;aspect-ratio:1.12;object-fit:contain;pointer-events:none;filter:drop-shadow(0 4px 4px #ab91b52f)}
      .s360-v5-tile span{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;min-height:2.24em;text-align:center;overflow-wrap:anywhere}
      .s360-v5-tile.worn{border-color:#f291cb;background:linear-gradient(140deg,#ffb8e059,#ffb0dc26);box-shadow:var(--glass-shine),0 4px 13px #e38fc540}
      .s360-v5-tile.worn::after{content:"✓";position:absolute;top:5px;right:5px;display:grid;place-items:center;width:19px;height:19px;border-radius:50%;background:#f07fc2;color:#fff;font-size:11px;font-weight:900;text-shadow:none}
      .s360-v5-tile.away>*{opacity:.5}
      /* Pictures that scroll in or out fade at the edge. */
      @supports(animation-timeline:view()){.s360-v5-tile{animation:s360V5Edge linear both;animation-timeline:view()}}
      /* Standard, or any colour from the rainbow bar. */
      .s360-v5-colours{display:flex;align-items:center;justify-content:center;gap:10px;width:min(340px,calc(100% - 24px));height:38px;font-size:12px}
      .s360-v5-standard{flex:0 0 auto;min-height:36px;padding:6px 14px;border-radius:999px;border:2px solid var(--glass-edge);background:var(--glass);color:#513b69;text-shadow:var(--glow);font-size:12px;font-weight:900;cursor:pointer;box-shadow:var(--glass-shine),0 3px 9px #b28fc62e}
      .s360-v5-standard[aria-pressed=true]{background:linear-gradient(140deg,#ffb8e059,#ffb0dc26);border-color:#f291cb;color:#96507f}
      .s360-v5-hue{-webkit-appearance:none;appearance:none;flex:1;min-width:0;height:36px;margin:0;background:transparent;cursor:pointer;touch-action:none}
      .s360-v5-hue::-webkit-slider-runnable-track{height:18px;border-radius:999px;border:2px solid #fff;background:var(--hues);box-shadow:0 3px 9px #b28fc64a}
      .s360-v5-hue::-moz-range-track{height:14px;border-radius:999px;border:2px solid #fff;background:var(--hues);box-shadow:0 3px 9px #b28fc64a}
      .s360-v5-hue::-webkit-slider-thumb{-webkit-appearance:none;appearance:none;width:28px;height:28px;margin-top:-7px;border-radius:50%;border:4px solid #fff;background:var(--hue);box-shadow:0 2px 8px #6d4a7c70}
      .s360-v5-hue::-moz-range-thumb{width:20px;height:20px;border-radius:50%;border:4px solid #fff;background:var(--hue);box-shadow:0 2px 8px #6d4a7c70}
      .s360-v5-hue.is-standard::-webkit-slider-thumb{opacity:.45}
      .s360-v5-hue.is-standard::-moz-range-thumb{opacity:.45}
      .s360-v5-hue:focus-visible{outline:3px solid #ac7ce2;outline-offset:1px;border-radius:999px}
      .s360-v5-goggles{display:flex;gap:6px;margin:3px 0 1px}
      /* The colours of the friend itself: little faces, what to colour, and two bars. */
      .s360-v5-tile.is-look svg{display:block;width:100%;aspect-ratio:1.12;pointer-events:none;filter:drop-shadow(0 3px 3px #ab91b538)}
      .s360-v5-parts{display:flex;justify-content:center;gap:6px;margin:4px 0 2px}
      .s360-v5-parts .s360-v5-standard{display:flex;align-items:center;gap:6px;padding:5px 12px 5px 8px}
      .s360-v5-parts i{width:18px;height:18px;border-radius:50%;border:2.5px solid #fff;box-shadow:0 1px 5px #6d4a7c55}
      .s360-v5-parts .is-back{padding:5px 11px;font-size:15px}
      .s360-v5-parts .is-back:disabled{opacity:.4;cursor:default}
      .s360-v5-bars{width:min(360px,calc(100% - 24px))}
      .s360-v5-bars .s360-v5-hue{display:block;width:100%}
      .s360-v5-dye{position:absolute;top:5px;left:5px;width:18px;height:18px;border-radius:50%;border:3px solid #fff;box-shadow:0 2px 7px #6d4a7c55}
      .s360-v5-popup-foot{flex:0 0 auto;display:flex;flex-direction:column;align-items:center;padding-top:3px;color:#5f4a75;text-align:center;text-shadow:0 1px 5px #fff,0 0 9px #fff}
      .s360-v5-popup-foot strong{font-size:14px;line-height:1.25}
      @keyframes s360V5Edge{entry 0%{opacity:0}entry 100%{opacity:1}exit 0%{opacity:1}exit 100%{opacity:0}}
      @keyframes s360V5Pop{from{transform:translateY(15px) scale(.96)}to{transform:none}}
      @media ${TRAY_SCREEN}{
        .s360-v5-screen{align-items:flex-end;justify-content:center;padding:12px 12px max(20px,env(safe-area-inset-bottom))}
        .s360-v5-popup{width:min(740px,100%);max-height:46dvh;--tile:92px}
      }
      @media(max-width:900px){
        .s360-v5-heading{max-width:53%}
        .s360-v5-title{font-size:clamp(21px,3vw,31px)}
      }
      @media(max-width:620px){
        .s360-v5-header{left:12px;right:12px;top:max(10px,env(safe-area-inset-top));gap:6px}
        .s360-v5-eyebrow{font-size:8px;letter-spacing:.11em}
        .s360-v5-heading{max-width:38%;padding-top:4px}
        .s360-v5-title{font-size:clamp(15px,4vw,22px)}
        .s360-v5-title .long,.s360-v5-char .long{display:none}
        .s360-v5-title .tiny,.s360-v5-char .tiny{display:inline}
        .s360-v5-char{padding:6px 9px;min-height:34px;font-size:11px;gap:4px}
        .s360-v5-head-actions{gap:5px}
        .s360-v5-pill{min-height:37px;padding:9px 11px;font-size:11px}
        .s360-v5-popup{max-height:51dvh;--tile:62px;--round:44px}
        .s360-v5-groups{gap:0;padding:6px 0 1px}
        .s360-v5-group{font-size:10.5px;gap:2px}
        .s360-v5-popuphead h2{font-size:24px}
        .s360-v5-grid{gap:5px;padding:6px 3px 10px}
        /* Pictures only, so many fit; the name of the tapped one stands below. */
        .s360-v5-tile{border-radius:15px;padding:3px}
        .s360-v5-tile span{display:none}
        .s360-v5-tools{top:58px;max-height:68dvh;padding:14px}
      }
      /* An upright phone: the names under the faces, so all seven friends fit side by side. */
      @media(max-width:620px) and (orientation:portrait){
        .s360-v5-characters{display:flex;gap:1px;width:calc(100vw - 24px);padding:3px;border-radius:22px}
        .s360-v5-char{flex:1 1 0;min-width:0;flex-direction:column;justify-content:center;gap:2px;padding:4px 1px;min-height:40px;font-size:10.5px;line-height:1.1;border-radius:19px}
      }
      @media(max-width:350px) and (orientation:portrait){
        .s360-v5-eyebrow{display:none}
        .s360-v5-head-actions{flex-wrap:nowrap;gap:3px}
        .s360-v5-pill{padding:9px 8px;font-size:10.5px}
        .s360-v5-characters{margin-top:14px}
        .s360-v5-popup{--tile:54px;--round:38px}
        .s360-v5-groups{margin:0 -4px}
        .s360-v5-group{min-width:40px;font-size:9px}
      }
      /* A phone held sideways: the friends left, the ring or the clothes right, and the whole height for the friend. */
      @media ${LOW_SCREEN}{
        .s360-v5-header{top:max(8px,env(safe-area-inset-top));left:max(8px,env(safe-area-inset-left));right:max(8px,env(safe-area-inset-right));justify-content:flex-end}
        .s360-v5-title{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
        .s360-v5-eyebrow{display:none}
        .s360-v5-pill{min-height:40px;padding:9px 13px}
        .s360-v5-pill.back{position:absolute;left:0;top:0}
        .s360-v5-head-actions{flex-wrap:nowrap;gap:5px}
        .s360-v5-characters{position:absolute;left:0;top:46px;flex-direction:column;gap:1px;width:62px;margin:0;padding:3px;border-radius:24px}
        .s360-v5-char{flex-direction:column;justify-content:center;gap:1px;padding:0;min-height:0;height:clamp(30px,calc((100dvh - 74px) / ${WARDROBE_CHARACTERS.length}),52px);font-size:10px;line-height:1.1;border-radius:21px}
        .s360-v5-char .long{display:none}
        .s360-v5-char .tiny{display:inline}
        .s360-v5-tools{top:54px;right:max(8px,env(safe-area-inset-right));max-height:calc(100dvh - 62px)}
        .s360-v5-screen{align-items:flex-end;justify-content:flex-end;padding:54px max(12px,env(safe-area-inset-right)) max(8px,env(safe-area-inset-bottom)) 12px}
        .s360-v5-popup{width:clamp(236px,38vw,430px);max-height:100%;--tile:clamp(50px,calc(10dvh + 10px),78px);--round:32px}
        /* The name of the open group stands above. */
        .s360-v5-groups{gap:0;padding:5px 2px 0}
        .s360-v5-group{min-width:32px}
        .s360-v5-group b{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
        .s360-v5-popuphead{padding:0 2px 0 8px}
        .s360-v5-popuphead small{display:none}
        .s360-v5-popuphead h2{font-size:21px;margin:0}
        .s360-v5-x{flex-basis:34px;width:34px;height:34px}
        .s360-v5-grid{gap:5px;padding:6px 3px 10px}
        .s360-v5-tile{border-radius:14px;padding:3px}
        .s360-v5-tile span{display:none}
        .s360-v5-popup-foot{padding-top:0}
        .s360-v5-popup-foot strong{font-size:13px}
        .s360-v5-colours{height:36px}
      }
      @media(prefers-reduced-motion:reduce){.s360-v5-root *{animation:none!important;transition:none!important;scroll-behavior:auto!important}}
    `}</style>

    <div className="s360-v5-gesture" aria-label="Rotate character" role="presentation"
      onPointerDown={onCharacterDown} onPointerMove={onCharacterMove}
      onPointerUp={onCharacterEnd} onPointerCancel={onCharacterEnd}
      onWheel={event => {event.preventDefault(); zoom?.(Math.sign(event.deltaY) * .075);}} />

    <header className="s360-v5-header">
      <div className="s360-v5-heading">
        <div className="s360-v5-eyebrow">✦ {tent ? "CHANGING TENT" : "SNOW360 STYLE STUDIO"}</div>
        <h1 className="s360-v5-title"><span className="long">Your utopian, your style ♡</span><span className="tiny">Style Studio ♡</span></h1>
        <div className="s360-v5-characters" ref={namesRef} role="radiogroup" aria-label="Character">
          {WARDROBE_CHARACTERS.map(c => <button key={c.id} type="button" role="radio"
            aria-checked={character === c.id} aria-label={c.label} title={c.label}
            className={`s360-v5-char ${character === c.id ? "chosen" : ""}`}
            onClick={() => chooseCharacter(c.id)}>
            <span aria-hidden="true">{c.icon}</span><b className="long">{c.label}</b><b className="tiny">{c.short}</b>
          </button>)}
        </div>
      </div>
      <div className="s360-v5-head-actions">
        <button type="button" className="s360-v5-pill back" onClick={onClose}><span className="s360-v5-desktop">← </span>Back</button>
        <button type="button" className="s360-v5-pill primary" onClick={save}>♡ Save Outfit</button>
        <button type="button" className="s360-v5-pill" onClick={() => setToolsOpen(value => !value)} aria-expanded={toolsOpen} aria-controls="s360-v5-tools">✧</button>
      </div>
    </header>

    {toolsOpen && <aside className="s360-v5-tools" id="s360-v5-tools" aria-label="Camera and animation controls">
      <h3>✧ Camera & animations</h3>
      <div className="s360-v5-label">CAMERA</div>
      <div className="s360-v5-row" role="group" aria-label="Camera angle">
        {["front", "side", "back", "mirror"].filter(view => !tent || view !== "mirror").map(view => <button key={view}
          type="button" className={`s360-v5-chip ${cameraView === view ? "chosen" : ""}`}
          aria-pressed={cameraView === view} onClick={() => setCameraView?.(view)}>
          {view[0].toUpperCase() + view.slice(1)}
        </button>)}
      </div>
      <div className="s360-v5-label">MOTION</div>
      <select className="s360-v5-select" aria-label="Character animation" value={clip} onChange={event => setClip?.(event.target.value)}>
        {MOTIONS.map(name => <option key={name} value={name}>{pretty(name)}</option>)}
      </select>
      <div className="s360-v5-row" style={{marginTop:10}}>
        <button type="button" className="s360-v5-chip" onClick={() => setPlaying?.(!playing)} aria-label={playing ? "Pause" : "Play"}>{playing ? "Ⅱ" : "▶"}</button>
        <span style={{fontSize:12,fontWeight:800}}>Speed</span>
        <input type="range" min="0.25" max="1.75" step="0.25" value={speed} onChange={event => setSpeed?.(Number(event.target.value))} aria-label="Animation speed" />
        <span style={{fontSize:12}}>{Number(speed || 1).toFixed(2)}×</span>
      </div>
      <div className="s360-v5-row" style={{marginTop:12}}>
        {!tent && <button type="button" className="s360-v5-chip" aria-pressed={mirror} onClick={() => setMirror?.(!mirror)}>{mirror ? "✧ Mirror on" : "✧ Mirror off"}</button>}
        <button type="button" className="s360-v5-chip" onClick={() => {setOutfit?.(values => {const {[values.character]: _, ...furs} = values.furs || {}; return {...EMPTY_SNOW360_OUTFIT, character: values.character, furs};});setClip?.("Idle_Breathe");setCameraView?.("front");}}>Reset</button>
      </div>
    </aside>}

    <div className="s360-v5-orbit" role="group" aria-label="Clothing categories around your friend. Swipe or use the arrow keys."
      onPointerDown={onOrbitDown} onPointerMove={onOrbitMove} onPointerUp={onOrbitEnd} onPointerCancel={onOrbitEnd}
      onWheel={event => turnRing(Math.sign(event.deltaY))}
      onKeyDown={event => {
        const by = {ArrowRight: 1, ArrowLeft: -1}[event.key];
        if (by) { event.preventDefault(); event.nativeEvent.stopPropagation(); turnRing(by); }
      }} tabIndex={0}>
      <div className="s360-v5-floor" ref={node => { STUDIO_RING.floor = node; }}/>
      {RING.map((item, index) => <button key={item.id} type="button" className="s360-v5-orb" ref={node => { STUDIO_RING.buttons[index] = node; }}
        aria-label={`Browse ${item.label}`} onClick={() => openCategory(item, index)}
        onFocus={event => { if (event.target.matches(":focus-visible")) STUDIO_RING.angle = shortWay(STUDIO_RING.angle, index, RING.length); }}
        onPointerEnter={event => { if (event.pointerType === "mouse") STUDIO_RING.hot = index; }} onPointerLeave={() => { STUDIO_RING.hot = -1; }}><img src={item.icon} alt="" draggable={false}/><b aria-hidden="true">{item.label}</b></button>)}
    </div>

    {category && <div className="s360-v5-screen">
      <section ref={popupRef} className="s360-v5-popup" role="dialog" aria-label={`${category.label} collection`}>
        <header className="s360-v5-popuphead">
          <div><small>✧ {group ? category.label.toUpperCase() : "SNOW360 LOOKBOOK"}</small><h2>{(group ?? category).label}</h2></div>
          <button type="button" className="s360-v5-x" onClick={() => setCategoryId(null)} aria-label="Close collection">×</button>
        </header>
        {groups.length > 0 && <div className="s360-v5-groups" ref={groupsRef} role="group" aria-label={`Kinds of ${category.label}`} onKeyDown={onGridKey}>
          <Glass shapes={rounds} style={{inset: 0}}/>
          {[null, ...groups].map(one => <button key={one?.id ?? "all"} type="button" className="s360-v5-group" aria-pressed={group === one}
            aria-label={one ? `Show ${one.label}` : "Show everything"} title={one?.label ?? "Everything"} onClick={() => openGroup(one?.id ?? null)}>
            <i className={one ? "" : "is-all"}>
              {(one ? [one] : groups.slice(0, 4)).map(({id, image}) => <img key={id} src={image} alt="" decoding="async" draggable={false}/>)}
              {[...one?.items ?? [], ...one?.guests ?? []].some(isSelected) && <u/>}
            </i>
            <b>{one?.short ?? "All"}</b>
          </button>)}
        </div>}
        <div className="s360-v5-grid" key={`${category.id} ${groupId}`} ref={gridRef} role="group" aria-label={`${(group ?? category).label}: tap to try on`} onKeyDown={onGridKey}
          style={shelfHeight && category !== COLOURS ? {flexBasis: shelfHeight} : undefined}>
          <Glass shapes={tiles} style={{left: 0, top: 0, width: "100%", height: Math.max(...tiles.map(([, y,, h]) => y + h))}}/>
          {category === COLOURS && <FriendLookTiles friendId={character} look={look} onLook={chooseLook}/>}
          {shelf.map(item => {
            const wearable = item.ready && isWardrobeItemAvailable(item, character), worn = isSelected(item);
            return <button key={item.id} type="button" aria-pressed={worn} title={nameOf(item)}
              className={`s360-v5-tile ${worn ? "worn" : ""} ${wearable ? "" : "away"}`} onClick={() => tryOn(item)}>
              <img src={item.image} alt="" loading="lazy" decoding="async" draggable={false}/>
              <span>{nameOf(item)}</span>
              {outfit?.colours?.[item.id] != null && <i className="s360-v5-dye" title="Your colour" style={{background:hueTone(outfit.colours[item.id])}}/>}
            </button>;
          })}
        </div>
        <footer className="s360-v5-popup-foot">
          <strong aria-live="polite">{category === COLOURS ? (!look ? `${characterInfo.label} in its own colours` : FRIEND_LOOKS.find(one => sameLook(one, look))?.label ?? "Your very own mix ♡") : !current || current.id === "none" ? "Tap a picture to try it on ♡" : current.label}</strong>
          {showGoggles && <div className="s360-v5-goggles" role="group" aria-label="Where to wear the goggles">
            {[[null, outfit?.hat ? "On the hat" : "On the forehead"], ["eyes", "Over the eyes"]].map(([place, label]) => <button key={label} type="button" className="s360-v5-standard"
              aria-pressed={outfit?.accessory === current.id && cleanGoggles(outfit?.goggles) === place} onClick={() => chooseGoggles(place)}>{label}</button>)}
          </div>}
          {category === COLOURS ? <FriendColourBars friendId={character} look={look} part={furPart} setPart={setFurPart} onLook={chooseLook}/> : showColours ? <div className="s360-v5-colours" role="group" aria-label={`Colour of ${current.label}`}>
            <button type="button" className="s360-v5-standard" aria-pressed={currentHue === null} onClick={chooseStandard}>Standard</button>
            <input type="range" className={`s360-v5-hue ${currentHue === null ? "is-standard" : ""}`} min="0" max="359" step="1"
              value={currentHue ?? ownHue(current.id)} onChange={event => chooseColour(Number(event.target.value))}
              onKeyDown={event => { if (event.key !== "Escape") event.nativeEvent.stopPropagation(); }} // the arrow keys move the bar, not the rider
              aria-label={`Choose a colour for ${current.label}`} aria-valuetext={currentHue === null ? "Standard" : undefined}
              style={{"--hues":HUE_BAR,"--hue":hueTone(currentHue ?? ownHue(current.id))}}/>
          </div> : <div className="s360-v5-colours">
            {!current || current.id === "none" ? "" : !current.ready ? "This is only a picture for now." : !currentAvailable ? `Not fitted to ${characterInfo.label} yet.` : ""}
          </div>}
        </footer>
      </section>
    </div>}
  </div>;
}
