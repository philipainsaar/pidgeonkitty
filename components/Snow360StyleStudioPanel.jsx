"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  WARDROBE_CATEGORIES, WARDROBE_CHARACTERS, isWardrobeItemAvailable, wardrobeCategorySlots, wardrobeItemSlot,
} from "./snow360WardrobeCatalog";
import { EMPTY_SNOW360_OUTFIT } from "./snow360Wardrobe";
import { HUE_BAR, canColour, hueTone, ownHue } from "./snow360Colours";

const MOTIONS = [
  "Idle_Breathe", "Wave_Hello", "Blink_Natural", "HeadTilt_Curious",
  "Antenna_Wiggle", "Tail_Swish", "Hop_Soft", "Dance_Happy",
  "Happy_Jump", "Happy_Twirl", "Victory_Cheer", "Big_Hug", "Giggle",
  "Shy_Wiggle", "Look_Around", "Sleepy_Yawn", "Run",
  "SnowboardIdle", "SnowboardCruise", "SnowboardTuck", "SnowboardCarveLeft",
  "SnowboardCarveRight", "SnowboardOllie", "SnowboardLanding", "SnowboardIndy",
  "SnowboardMethod", "SnowboardTailgrab", "SnowboardNosegrab",
  "SnowboardFrontflip", "SnowboardWipeout", "SnowboardRemount",
];
const pretty = name => name.replace(/^Snowboard/, "Snowboard · ").replaceAll("_", " ").replace(/([a-z])([A-Z])/g, "$1 $2");
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

/**
 * SNOW360 Style Studio V5: same Alien Cat, Welcome camera and rear-view mirror.
 * The category orbit and item gallery are DOM controls over the original Canvas.
 * No extra character, Canvas or mirror is created by this component.
 */
export default function Snow360StyleStudioPanel({
  outfit, setOutfit, clip, setClip, playing, setPlaying, speed, setSpeed,
  cameraView, setCameraView, mirror, setMirror, rotate, zoom, onClose, onSave,
}) {
  const [orbitAngle, setOrbitAngle] = useState(0);
  const [orbitSize, setOrbitSize] = useState({ width: 620, height: 198 });
  const [categoryId, setCategoryId] = useState(null);
  const [slide, setSlide] = useState(0);
  const [toolsOpen, setToolsOpen] = useState(false);
  const [colouring, setColouring] = useState(0); // above 0 while a finger is on the colour bar
  const orbitRef = useRef(null);
  const orbitPointer = useRef(null);
  const blockOrbitClick = useRef(false);
  const galleryRef = useRef(null);
  const galleryMouse = useRef(null);
  const gesturePoints = useRef(new Map());
  const pinchDistance = useRef(0);

  const category = WARDROBE_CATEGORIES.find(c => c.id === categoryId) || null;
  const current = category?.items[slide] || null;
  const character = outfit?.character || WARDROBE_CHARACTERS[0].id;
  const characterInfo = WARDROBE_CHARACTERS.find(c => c.id === character) || WARDROBE_CHARACTERS[0];
  // Layered categories (Legwear) hold several slots: each item is worn in its own slot,
  // "none" is selected when all of them are empty.
  const layered = !!category && wardrobeCategorySlots(category).length > 1;
  const isSelected = item => !!category && !!item && (item.id === "none"
    ? wardrobeCategorySlots(category).every(slot => !outfit?.[slot])
    : outfit?.[wardrobeItemSlot(category, item)] === item.id);
  const currentAvailable = isWardrobeItemAvailable(current, character);
  const currentSelected = isSelected(current);
  const currentHue = outfit?.colours?.[current?.id] ?? null; // null is "Standard"
  const showColours = !!current?.ready && currentAvailable && canColour(current.id);
  const firstSelected = category ? Math.max(0, category.items.findIndex(isSelected)) : 0;
  const twoPi = Math.PI * 2;

  useEffect(() => {
    const node = orbitRef.current;
    if (!node) return;
    const measure = () => setOrbitSize({width: node.clientWidth || 620, height: node.clientHeight || 198});
    measure();
    if (typeof ResizeObserver === "undefined") return undefined;
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!category) return;
    const selectedIndex = firstSelected;
    setSlide(selectedIndex);
    const id = requestAnimationFrame(() => {
      const gallery = galleryRef.current;
      const card = gallery?.querySelectorAll("[data-wardrobe-card]")[selectedIndex];
      if (card) gallery.scrollTo({left: card.offsetLeft - (gallery.clientWidth - card.clientWidth) / 2, behavior: "instant"});
    });
    return () => cancelAnimationFrame(id);
  }, [categoryId]); // Initialize the popup once per opened category.

  useEffect(() => {
    if (!categoryId) return undefined;
    const handleKey = event => {
      if (event.key === "Escape") { event.stopPropagation(); setCategoryId(null); }
      if (event.key === "ArrowLeft") { event.preventDefault(); moveGallery(-1); }
      if (event.key === "ArrowRight") { event.preventDefault(); moveGallery(1); }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [categoryId, slide]);

  const openCategory = useCallback((item, index) => {
    if (blockOrbitClick.current) { blockOrbitClick.current = false; return; }
    setOrbitAngle(index);
    setCategoryId(item.id);
    setToolsOpen(false);
  }, []);

  const onOrbitDown = event => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    orbitPointer.current = {id: event.pointerId, x: event.clientX, distance: 0};
    blockOrbitClick.current = false;
  };
  const onOrbitMove = event => {
    const drag = orbitPointer.current;
    if (!drag || drag.id !== event.pointerId) return;
    const dx = event.clientX - drag.x;
    drag.x = event.clientX;
    drag.distance += Math.abs(dx);
    if (drag.distance > 8) blockOrbitClick.current = true;
    if (drag.distance > 5) setOrbitAngle(value => value + dx / Math.max(72, orbitSize.width * .17));
  };
  const onOrbitEnd = event => {
    if (orbitPointer.current?.id !== event.pointerId) return;
    if (orbitPointer.current.distance > 8) {
      blockOrbitClick.current = true;
      setOrbitAngle(value => Math.round(value));
    }
    orbitPointer.current = null;
  };

  const onCharacterDown = event => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    event.currentTarget.setPointerCapture?.(event.pointerId);
    gesturePoints.current.set(event.pointerId, {x:event.clientX, y:event.clientY});
  };
  const onCharacterMove = event => {
    const points = gesturePoints.current;
    if (!points.has(event.pointerId)) return;
    const previous = points.get(event.pointerId);
    points.set(event.pointerId, {x:event.clientX, y:event.clientY});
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
    gesturePoints.current.delete(event.pointerId);
    pinchDistance.current = 0;
  };

  const goToCard = (index, smooth=true) => {
    if (!category) return;
    const next = clamp(index, 0, category.items.length - 1);
    setSlide(next);
    const gallery = galleryRef.current;
    const card = gallery?.querySelectorAll("[data-wardrobe-card]")[next];
    if (!gallery || !card) return;
    gallery.scrollTo({
      left: card.offsetLeft - (gallery.clientWidth - card.clientWidth) / 2,
      behavior: smooth ? "smooth" : "auto",
    });
  };
  const moveGallery = direction => goToCard(slide + direction);
  const onGalleryScroll = () => {
    const gallery = galleryRef.current;
    if (!gallery || !category) return;
    const midpoint = gallery.scrollLeft + gallery.clientWidth / 2;
    const cards = gallery.querySelectorAll("[data-wardrobe-card]");
    let closest = 0, smallest = Infinity;
    cards.forEach((card, index) => {
      const distance = Math.abs(card.offsetLeft + card.clientWidth / 2 - midpoint);
      if (distance < smallest) { smallest = distance; closest = index; }
    });
    setSlide(closest);
  };
  const onGalleryMouseDown = event => {
    if (event.pointerType !== "mouse" || event.button !== 0) return;
    galleryMouse.current = {id: event.pointerId, x:event.clientX, scroll:galleryRef.current?.scrollLeft||0};
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };
  const onGalleryMouseMove = event => {
    const drag = galleryMouse.current;
    if (!drag || drag.id !== event.pointerId || !galleryRef.current) return;
    galleryRef.current.scrollLeft = drag.scroll + drag.x - event.clientX;
  };
  const onGalleryMouseEnd = event => {
    if (galleryMouse.current?.id === event.pointerId) galleryMouse.current = null;
  };

  const equipCurrent = () => {
    if (!category || !current?.ready || !currentAvailable) return;
    if (current.id === "none") {
      setOutfit?.(values => ({...values, ...Object.fromEntries(wardrobeCategorySlots(category).map(slot => [slot, null]))}));
      return;
    }
    const slot = wardrobeItemSlot(category, current);
    // In a layered category the selected item's button takes just that layer off.
    setOutfit?.(values => ({...values, [slot]: layered && values[slot] === current.id ? null : current.id}));
  };
  // Moving the bar also puts the item on, so the new colour shows at once.
  const chooseColour = hue => {
    if (!showColours) return;
    const slot = wardrobeItemSlot(category, current);
    setOutfit?.(values => ({...values, [slot]: current.id, colours: {...values.colours, [current.id]: hue}}));
  };
  useEffect(() => {
    if (!colouring) return undefined;
    // Let go anywhere: the card comes back after a last look at the colour.
    let timer;
    const letGo = () => { timer = setTimeout(() => setColouring(0), 700); };
    const names = ["pointerup", "pointercancel", "blur"];
    for (const name of names) window.addEventListener(name, letGo, { once: true });
    return () => { clearTimeout(timer); for (const name of names) window.removeEventListener(name, letGo); };
  }, [colouring]);
  const chooseStandard = () => setOutfit?.(values => {
    const {[current.id]: _, ...colours} = values.colours || {};
    return {...values, colours};
  });
  const chooseCharacter = id => setOutfit?.(values => ({...values, character: id}));
  // Welcome writes the outfit (character + every slot) to localStorage.
  const save = () => onSave?.();

  return <div className={`s360-v5-root ${category ? "is-gallery-open" : ""}`} aria-label="SNOW360 Style Studio">
    <style>{`
      .s360-v5-root{position:absolute;inset:0;z-index:15;isolation:isolate;overflow:hidden;pointer-events:none;font-family:Fredoka,system-ui,sans-serif;color:#5c4771;--v5-ink:#625077}
      .s360-v5-root *{box-sizing:border-box}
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
      .s360-v5-characters{display:inline-flex;gap:4px;margin-top:6px;padding:4px;border-radius:999px;background:#ffffffb8;border:1.5px solid #fff;box-shadow:0 6px 16px #7b5a9222;pointer-events:auto;backdrop-filter:blur(10px)}
      .s360-v5-char{display:flex;align-items:center;gap:6px;border:0;border-radius:999px;background:transparent;color:#7a6690;font-size:13px;padding:7px 13px;min-height:38px;cursor:pointer;text-shadow:none}
      .s360-v5-char span{font-size:17px;line-height:1}
      .s360-v5-char.chosen{background:linear-gradient(120deg,#ffd9ee,#e6d9ff);color:#6d4a7c;box-shadow:0 2px 8px #c58bbd40}
      .s360-v5-head-actions{pointer-events:auto;display:flex;align-items:center;justify-content:flex-end;flex-wrap:wrap;gap:7px}
      .s360-v5-pill{border:1.6px solid #fff;border-radius:999px;background:linear-gradient(120deg,#fff7ffef,#e4ecffed);color:#705d80;padding:12px 15px;font-weight:900;font-size:12px;white-space:nowrap;box-shadow:0 8px 19px #7b5a9226;cursor:pointer;min-height:43px;backdrop-filter:blur(12px)}
      .s360-v5-pill.primary{background:linear-gradient(125deg,#ffe1f3,#efd7ff,#cfedff);color:#765179}
      .s360-v5-tools{pointer-events:auto;position:absolute;top:clamp(64px,8vh,88px);right:clamp(12px,3vw,32px);z-index:6;width:min(346px,calc(100vw - 24px));max-height:min(67dvh,620px);overflow-y:auto;overscroll-behavior:contain;padding:17px;background:#fff8f9f3;border:1.5px solid #fff;border-radius:25px;box-shadow:0 18px 44px #473a7040;backdrop-filter:blur(17px)}
      .s360-v5-tools h3{margin:0 0 9px;font-size:16px}
      .s360-v5-label{font-size:11px;font-weight:900;color:#9876b0;display:block;margin:11px 0 7px}
      .s360-v5-select{width:100%;background:#f8f1fe;border:1px solid #ecdef3;color:#675578;border-radius:13px;padding:11px;font-size:13px}
      .s360-v5-row{display:flex;gap:7px;align-items:center;flex-wrap:wrap}
      .s360-v5-chip{background:#f5edf9;border:1px solid #e8d6f2;color:#715f87;border-radius:999px;padding:8px 11px;min-height:37px;font-size:12px;font-weight:800;cursor:pointer}
      .s360-v5-chip.chosen{background:#f5cee9;border-color:#f8a5dd;color:#88537a}
      .s360-v5-tools input[type=range]{accent-color:#e88fc6;flex:1;min-width:70px}
      /* Center the orbit on the actual viewport, not an offset percentage. */
      .s360-v5-orbit{position:absolute;z-index:3;pointer-events:auto;touch-action:none;user-select:none;-webkit-user-select:none;left:50%;bottom:max(7px,env(safe-area-inset-bottom));transform:translateX(-50%);width:min(780px,calc(100vw - 36px));min-width:0;height:clamp(180px,24vh,252px);cursor:grab;outline:none;transition:opacity .27s ease,transform .27s ease}
      .s360-v5-orbit:focus{outline:none}
      .s360-v5-orbit:focus-visible{outline:2px solid #d7a7f7;outline-offset:2px;border-radius:999px}
      .s360-v5-root.is-gallery-open .s360-v5-orbit{opacity:0;pointer-events:none;transform:translate(-50%,12px)}
      .s360-v5-orbit:active{cursor:grabbing}
      .s360-v5-ring{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;overflow:visible;filter:drop-shadow(0 6px 12px #d68cc449)}
      .s360-v5-orb{position:absolute;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;width:clamp(73px,8vw,100px);height:clamp(73px,8vw,100px);padding:6px;border:3px solid white;border-radius:50%;background:radial-gradient(circle at 33% 24%,#fff 0%,#fff7fff0 27%,#e9dfffef 65%,#d2e9ffee 100%);box-shadow:inset 0 1px 10px #fff,0 7px 21px #8164a048;color:#76608a;cursor:pointer;transition:box-shadow .22s ease,background .22s ease,filter .22s ease;backface-visibility:hidden;will-change:transform}
      .s360-v5-orb.is-front{border-color:#fff;box-shadow:inset 0 2px 12px white,0 10px 28px #e685c782,0 0 0 2px #f7c5e6}
      .s360-v5-orb img{width:70%;height:59%;object-fit:contain;pointer-events:none;filter:drop-shadow(0 3px 3px #ac93a333)}
      .s360-v5-orb strong{font-size:clamp(10px,1.2vw,13px);line-height:1.1;pointer-events:none;text-shadow:0 1px 2px white}
      .s360-v5-orb:active{filter:brightness(1.05)}
      /* A floating lookbook, no dark backdrop or opaque popup window. */
      .s360-v5-screen{pointer-events:auto;position:absolute;inset:0;z-index:11;display:flex;align-items:center;justify-content:flex-end;padding:clamp(12px,2.7vw,40px);background:transparent;backdrop-filter:none;-webkit-backdrop-filter:none;animation:s360V5Fade .23s ease-out}
      .s360-v5-popup{position:relative;background:transparent;border:0;border-radius:0;box-shadow:none;width:min(520px,39vw);max-height:min(76dvh,690px);overflow-y:auto;overscroll-behavior:contain;padding:14px 0 12px;scrollbar-width:none;animation:s360V5Pop .3s cubic-bezier(.2,1,.3,1);color:var(--v5-ink)}
      .s360-v5-popup::-webkit-scrollbar{display:none}
      .s360-v5-popuphead{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:0 12px;text-shadow:0 2px 6px white,0 0 16px white}
      .s360-v5-popuphead small{display:block;color:#8b60a3;font-weight:900;letter-spacing:.11em;font-size:10px}
      .s360-v5-popuphead h2{font-size:clamp(24px,4vw,36px);margin:2px 0 0;line-height:1.1}
      .s360-v5-x{display:grid;place-items:center;flex:0 0 42px;width:42px;height:42px;border-radius:50%;border:1.5px solid white;background:linear-gradient(120deg,#ffe5f4,#d9e9ff);font-size:22px;color:#9f6baa;cursor:pointer}
      .s360-v5-gallery{display:flex;gap:14px;align-items:stretch;overflow-x:auto;scroll-snap-type:x mandatory;scroll-padding-inline:calc(50% - 119px);padding:16px max(18px,calc(50% - 119px)) 12px;scrollbar-width:none;touch-action:pan-x;overscroll-behavior-x:contain}
      .s360-v5-gallery::-webkit-scrollbar{display:none}
      .s360-v5-card{flex:0 0 238px;max-width:74vw;min-width:0;height:clamp(230px,34dvh,320px);display:flex;flex-direction:column;align-items:center;justify-content:flex-start;scroll-snap-align:center;scroll-snap-stop:always;overflow:visible;border-radius:27px;border:2px solid transparent;background:transparent;box-shadow:none;padding:12px;position:relative;user-select:none;-webkit-user-select:none;text-shadow:0 1px 5px white,0 1px 11px white}
      .s360-v5-card.active{border-color:#fff9;box-shadow:0 0 25px #f6c0e24d;backdrop-filter:blur(3px);-webkit-backdrop-filter:blur(3px)}
      .s360-v5-card .s360-v5-art{width:100%;height:73%;display:grid;grid-template-rows:minmax(0,1fr);place-items:center;background:radial-gradient(ellipse,#ffffffb8,transparent 74%);pointer-events:none}
      .s360-v5-card img{width:100%;height:100%;object-fit:contain;pointer-events:none;filter:drop-shadow(0 9px 8px #ab91b52f)}
      .s360-v5-card strong{font-size:15px;margin-top:5px;text-align:center}
      .s360-v5-card small{font-size:11px;color:#735b8a;margin-top:3px;text-align:center;text-shadow:0 1px 5px white,0 0 11px white}
      .s360-v5-card .s360-v5-tag{position:absolute;top:10px;right:10px;font-size:10px;font-weight:900;border-radius:999px;padding:5px 9px;background:#ffe3f2;color:#a568a0}
      .s360-v5-card .s360-v5-tag.concept{background:#f0edf7;color:#9588a4}
      .s360-v5-dots{display:flex;justify-content:center;align-items:center;gap:7px;margin-top:5px}
      .s360-v5-dot{width:7px;height:7px;border:0;border-radius:50%;background:#d8c9e5;padding:0;cursor:pointer;transition:width .18s}
      .s360-v5-dot.active{width:22px;background:#ed91cd}
      .s360-v5-gallery-controls{display:flex;align-items:center;gap:10px;justify-content:center;margin-top:10px;padding:0 17px}
      .s360-v5-arrow{width:45px;height:45px;flex:0 0 45px;border-radius:50%;border:2px solid #fff;background:linear-gradient(140deg,#fbe1f1,#d8eaff);color:#846490;font-size:21px;cursor:pointer}
      .s360-v5-arrow:disabled{opacity:.35;cursor:default}
      .s360-v5-equip{min-width:188px;border:2px solid white;border-radius:999px;background:linear-gradient(115deg,#fbc9e8,#e8d9ff,#caeeff);color:#784c80;font-size:14px;font-weight:900;min-height:49px;padding:9px 23px;cursor:pointer;box-shadow:0 5px 14px #d5abd446}
      .s360-v5-equip:disabled{background:#f0eefa;color:#9b90a8;box-shadow:none;cursor:not-allowed}
      /* Standard, or any colour from the rainbow bar. */
      .s360-v5-colours{display:flex;align-items:center;justify-content:center;gap:10px;width:min(340px,calc(100% - 34px));height:40px;margin:9px auto 0}
      .s360-v5-standard{flex:0 0 auto;min-height:36px;padding:6px 14px;border-radius:999px;border:2px solid #fff;background:#ffffffc9;color:#80659a;font-size:12px;font-weight:900;cursor:pointer;box-shadow:0 3px 9px #b28fc62e}
      .s360-v5-standard[aria-pressed=true]{background:#ffe3f2;border-color:#f291cb;color:#96507f}
      .s360-v5-hue{-webkit-appearance:none;appearance:none;flex:1;min-width:0;height:36px;margin:0;background:transparent;cursor:pointer;touch-action:none}
      .s360-v5-hue::-webkit-slider-runnable-track{height:18px;border-radius:999px;border:2px solid #fff;background:var(--hues);box-shadow:0 3px 9px #b28fc64a}
      .s360-v5-hue::-moz-range-track{height:14px;border-radius:999px;border:2px solid #fff;background:var(--hues);box-shadow:0 3px 9px #b28fc64a}
      .s360-v5-hue::-webkit-slider-thumb{-webkit-appearance:none;appearance:none;width:28px;height:28px;margin-top:-7px;border-radius:50%;border:4px solid #fff;background:var(--hue);box-shadow:0 2px 8px #6d4a7c70}
      .s360-v5-hue::-moz-range-thumb{width:20px;height:20px;border-radius:50%;border:4px solid #fff;background:var(--hue);box-shadow:0 2px 8px #6d4a7c70}
      .s360-v5-hue.is-standard::-webkit-slider-thumb{opacity:.45}
      .s360-v5-hue.is-standard::-moz-range-thumb{opacity:.45}
      .s360-v5-hue:focus-visible{outline:3px solid #ac7ce2;outline-offset:1px;border-radius:999px}
      .s360-v5-popuphead,.s360-v5-gallery,.s360-v5-dots{transition:opacity .25s ease}
      .s360-v5-card .s360-v5-dye{position:absolute;top:10px;left:10px;width:22px;height:22px;border-radius:50%;border:3px solid #fff;box-shadow:0 2px 7px #6d4a7c55}
      .s360-v5-popup-foot{display:grid;place-items:center;font-size:11px;color:#725989;text-align:center;padding:0 15px;height:40px;margin-top:9px;text-shadow:0 1px 5px #fff,0 0 9px #fff}
      @keyframes s360V5Fade{from{opacity:0}to{opacity:1}}
      @keyframes s360V5Pop{from{opacity:0;transform:translateY(15px) scale(.96)}to{opacity:1;transform:translateY(0) scale(1)}}
      @media(max-width:1000px){
        .s360-v5-screen{align-items:flex-end;justify-content:center;padding:12px 12px max(20px,env(safe-area-inset-bottom))}
        .s360-v5-popup{width:min(740px,100%);max-height:min(62dvh,600px)}
        /* Here the cards are in front of the friend: out of the way while a colour is chosen. */
        .s360-v5-popup.is-colouring .s360-v5-popuphead,.s360-v5-popup.is-colouring .s360-v5-gallery,.s360-v5-popup.is-colouring .s360-v5-dots{opacity:0}
      }
      @media(max-width:900px){
        .s360-v5-orbit{left:50%;width:min(760px,94vw);min-width:0;height:clamp(164px,23vh,234px)}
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
        .s360-v5-orbit{height:clamp(157px,24vh,190px);width:96vw;bottom:max(8px,env(safe-area-inset-bottom))}
        .s360-v5-orb{width:clamp(61px,17vw,77px);height:clamp(61px,17vw,77px);padding:4px;border-width:2px}
        .s360-v5-orb strong{font-size:10px}
        .s360-v5-popup{max-height:min(57dvh,540px);padding-top:8px}
        .s360-v5-popuphead{padding:0 16px}
        .s360-v5-popuphead h2{font-size:25px}
        .s360-v5-gallery{padding-top:10px;padding-bottom:8px;gap:11px;padding-left:max(15px,calc(50% - 114px));padding-right:max(15px,calc(50% - 114px));scroll-padding-inline:calc(50% - 114px)}
        .s360-v5-card{flex-basis:228px;height:clamp(195px,32dvh,276px);padding:10px}
        .s360-v5-card strong{font-size:13px}
        .s360-v5-equip{min-width:154px;font-size:12px}
        .s360-v5-arrow{flex-basis:40px;width:40px;height:40px}
        .s360-v5-gallery-controls{gap:7px}
        .s360-v5-tools{top:58px;max-height:68dvh;padding:14px}
      }
      /* An upright phone: the names under the faces, so all six friends fit side by side. */
      @media(max-width:620px) and (orientation:portrait){
        .s360-v5-characters{display:flex;gap:1px;width:calc(100vw - 24px);padding:3px;border-radius:22px}
        .s360-v5-char{flex:1 1 0;min-width:0;flex-direction:column;justify-content:center;gap:2px;padding:4px 1px;min-height:40px;font-size:10.5px;line-height:1.1;border-radius:19px}
      }
      @media(max-width:350px) and (orientation:portrait){
        .s360-v5-eyebrow{display:none}
        .s360-v5-head-actions{flex-wrap:nowrap;gap:3px}
        .s360-v5-pill{padding:9px 8px;font-size:10.5px}
        .s360-v5-characters{margin-top:14px}
      }
      /* Small phones, or a browser with its bars showing: everything fits without scrolling. */
      @media(max-width:620px) and (max-height:805px){
        .s360-v5-popup{max-height:66dvh}
        .s360-v5-card{height:clamp(168px,30dvh,230px)}
      }
      @media(max-height:650px) and (orientation:landscape){
        .s360-v5-orbit{height:138px;width:min(600px,69vw);left:48%}
        .s360-v5-orb{width:66px;height:66px}
        .s360-v5-card{height:185px;flex-basis:220px}
        .s360-v5-popup{max-height:84dvh}
        .s360-v5-gallery{padding-top:6px;padding-bottom:6px}
        .s360-v5-screen{padding:8px max(8px,env(safe-area-inset-right)) max(8px,env(safe-area-inset-bottom))}
        .s360-v5-popuphead h2{font-size:23px}
      }
      /* A phone held sideways: names and buttons in one slim row, the clothes beside the friend.
         The camera leaves room for that row (STUDIO_LOW_SCREEN in Snow64StartCeremony). */
      @media(max-height:560px) and (orientation:landscape){
        .s360-v5-header{top:max(8px,env(safe-area-inset-top));left:max(12px,env(safe-area-inset-left));right:max(12px,env(safe-area-inset-right));align-items:center}
        .s360-v5-heading{display:flex;align-items:center;gap:16px;max-width:none}
        .s360-v5-eyebrow{display:none}
        .s360-v5-title{font-size:26px;margin:0;white-space:nowrap}
        .s360-v5-characters{margin-top:0}
        .s360-v5-char{padding:6px 10px;min-height:36px;font-size:12px;gap:5px}
        .s360-v5-char .long{display:none}
        .s360-v5-char .tiny{display:inline}
        .s360-v5-head-actions{flex-wrap:nowrap;gap:5px}
        .s360-v5-pill{min-height:40px;padding:9px 12px}
        .s360-v5-tools{top:62px;max-height:calc(100dvh - 72px)}
        .s360-v5-screen{align-items:flex-end;justify-content:flex-end;padding:58px max(12px,env(safe-area-inset-right)) max(8px,env(safe-area-inset-bottom)) 12px}
        .s360-v5-popup{width:clamp(240px,39vw,390px);max-height:100%;padding:0}
        .s360-v5-popuphead{padding:0 4px 0 12px}
        .s360-v5-popuphead h2{font-size:21px;margin:0}
        .s360-v5-x{flex-basis:36px;width:36px;height:36px}
        .s360-v5-gallery{padding:4px calc(50% - 100px);scroll-padding-inline:calc(50% - 100px);-webkit-mask-image:linear-gradient(90deg,transparent,#000 28px,#000 calc(100% - 28px),transparent);mask-image:linear-gradient(90deg,transparent,#000 28px,#000 calc(100% - 28px),transparent)}
        .s360-v5-card{flex-basis:200px;height:clamp(92px,calc(100dvh - 226px),210px);padding:6px 10px}
        .s360-v5-card .s360-v5-art{flex:1 1 0;height:auto;min-height:0}
        .s360-v5-card strong{font-size:14px;margin-top:3px}
        .s360-v5-card small{margin-top:1px;max-width:100%;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
        .s360-v5-dots{margin-top:3px}
        .s360-v5-colours,.s360-v5-popup-foot{height:38px;margin-top:4px}
        .s360-v5-gallery-controls{margin-top:4px}
        .s360-v5-arrow{flex-basis:40px;width:40px;height:40px}
        .s360-v5-equip{min-width:140px;min-height:42px;padding:7px 18px}
        /* The friend stands beside the cards here, so they can stay while a colour is chosen. */
        .s360-v5-popup.is-colouring .s360-v5-popuphead,.s360-v5-popup.is-colouring .s360-v5-gallery,.s360-v5-popup.is-colouring .s360-v5-dots{opacity:1}
      }
      @media(max-height:560px) and (max-width:1220px) and (orientation:landscape){
        .s360-v5-title{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
      }
      /* Narrower still: only the chosen friend's name is written out. */
      @media(max-height:560px) and (max-width:800px) and (orientation:landscape){
        .s360-v5-characters{gap:1px}
        .s360-v5-char{padding:6px 8px}
        .s360-v5-char:not(.chosen) .tiny{display:none}
      }
      @media(prefers-reduced-motion:reduce){.s360-v5-root *{animation:none!important;transition:none!important;scroll-behavior:auto!important}}
    `}</style>

    <div className="s360-v5-gesture" aria-label="Rotate character" role="presentation"
      onPointerDown={onCharacterDown} onPointerMove={onCharacterMove}
      onPointerUp={onCharacterEnd} onPointerCancel={onCharacterEnd}
      onWheel={event => {event.preventDefault(); zoom?.(Math.sign(event.deltaY) * .075);}} />

    <header className="s360-v5-header">
      <div className="s360-v5-heading">
        <div className="s360-v5-eyebrow">✦ SNOW360 STYLE STUDIO</div>
        <h1 className="s360-v5-title"><span className="long">Your utopian, your style ♡</span><span className="tiny">Style Studio ♡</span></h1>
        <div className="s360-v5-characters" role="radiogroup" aria-label="Character">
          {WARDROBE_CHARACTERS.map(c => <button key={c.id} type="button" role="radio"
            aria-checked={character === c.id} aria-label={c.label} title={c.label}
            className={`s360-v5-char ${character === c.id ? "chosen" : ""}`}
            onClick={() => chooseCharacter(c.id)}>
            <span aria-hidden="true">{c.icon}</span><b className="long">{c.label}</b><b className="tiny">{c.short}</b>
          </button>)}
        </div>
      </div>
      <div className="s360-v5-head-actions">
        <button type="button" className="s360-v5-pill" onClick={onClose}><span className="s360-v5-desktop">← </span>Back</button>
        <button type="button" className="s360-v5-pill primary" onClick={save}>♡ Save Outfit</button>
        <button type="button" className="s360-v5-pill" onClick={() => setToolsOpen(value => !value)} aria-expanded={toolsOpen} aria-controls="s360-v5-tools">✧</button>
      </div>
    </header>

    {toolsOpen && <aside className="s360-v5-tools" id="s360-v5-tools" aria-label="Camera and animation controls">
      <h3>✧ Camera & animations</h3>
      <div className="s360-v5-label">CAMERA</div>
      <div className="s360-v5-row" role="group" aria-label="Camera angle">
        {["front", "side", "back", "mirror"].map(view => <button key={view}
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
        <button type="button" className="s360-v5-chip" aria-pressed={mirror} onClick={() => setMirror?.(!mirror)}>{mirror ? "✧ Mirror on" : "✧ Mirror off"}</button>
        <button type="button" className="s360-v5-chip" onClick={() => {setOutfit?.(values => ({...EMPTY_SNOW360_OUTFIT, character: values.character}));setClip?.("Idle_Breathe");setCameraView?.("front");}}>Reset</button>
      </div>
    </aside>}

    <div className="s360-v5-orbit" ref={orbitRef} role="group" aria-label="Clothing category orbit. Swipe or use arrow keys."
      onPointerDown={onOrbitDown} onPointerMove={onOrbitMove} onPointerUp={onOrbitEnd} onPointerCancel={onOrbitEnd}
      onWheel={event => { event.preventDefault(); setOrbitAngle(value => Math.round(value + Math.sign(event.deltaY))); }}
      onKeyDown={event => { if (event.target !== event.currentTarget) return;
        if (event.key === "ArrowRight") {event.preventDefault();setOrbitAngle(value => value + 1);}
        if (event.key === "ArrowLeft") {event.preventDefault();setOrbitAngle(value => value - 1);}
      }} tabIndex={0}>
      <svg className="s360-v5-ring" viewBox="0 0 800 250" preserveAspectRatio="none" aria-hidden="true">
        <defs><linearGradient id="s360V5Ring" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#b8e8ff" stopOpacity=".90"/>
          <stop offset=".48" stopColor="#ffd7ec" stopOpacity=".96"/>
          <stop offset="1" stopColor="#d7bcff" stopOpacity=".89"/>
        </linearGradient></defs>
        <ellipse cx="400" cy="132" rx="365" ry="78" fill="none" stroke="#ffffffae" strokeWidth="19" />
        <ellipse cx="400" cy="132" rx="365" ry="78" fill="none" stroke="url(#s360V5Ring)" strokeWidth="13" />
      </svg>
      {WARDROBE_CATEGORIES.map((item,index) => {
        const theta = (index - orbitAngle) * twoPi / WARDROBE_CATEGORIES.length;
        const depth = Math.cos(theta);
        const x = Math.sin(theta) * orbitSize.width * (orbitSize.width < 500 ? .40 : .445);
        const y = -depth * orbitSize.height * .31;
        const scale = .75 + .25 * (depth + 1) / 2;
        return <button key={item.id} type="button" className={`s360-v5-orb ${depth > .82 ? "is-front" : ""}`}
          aria-label={`Browse ${item.label}`} title={item.label}
          style={{left:`calc(50% ${x >= 0 ? "+" : "-"} ${Math.abs(x)}px)`,
            top:`calc(53% ${y >= 0 ? "+" : "-"} ${Math.abs(y)}px)`,
            transform:`translate(-50%,-50%) scale(${scale})`,
            opacity:.68 + .32*(depth+1)/2,zIndex:Math.round(30+depth*10)}}
          onClick={() => openCategory(item,index)}>
          <img src={item.icon} alt="" draggable={false}/><strong>{item.short}</strong>
        </button>;
      })}
    </div>

    {category && <div className="s360-v5-screen" onPointerDown={event => {
      if (event.target === event.currentTarget) setCategoryId(null);
    }}>
      <section className={`s360-v5-popup ${colouring ? "is-colouring" : ""}`} role="dialog" aria-modal="true" aria-label={`${category.label} collection`}>
        <header className="s360-v5-popuphead">
          <div><small>✧ SNOW360 LOOKBOOK · {String(slide+1).padStart(2,"0")} / {String(category.items.length).padStart(2,"0")}</small>
            <h2>{category.label}</h2>
          </div>
          <button type="button" className="s360-v5-x" onClick={() => setCategoryId(null)} aria-label="Close collection">×</button>
        </header>
        <div className="s360-v5-gallery" ref={galleryRef} onScroll={onGalleryScroll}
          onPointerDown={onGalleryMouseDown} onPointerMove={onGalleryMouseMove}
          onPointerUp={onGalleryMouseEnd} onPointerCancel={onGalleryMouseEnd}
          role="region" aria-label={`${category.label} previews`}>
          {category.items.map((item,index) => <article data-wardrobe-card key={item.id}
            className={`s360-v5-card ${slide===index ? "active" : ""}`} aria-label={item.label}>
            <div className="s360-v5-art"><img src={item.image} alt={`${item.label} preview`} draggable={false}/></div>
            <strong>{item.label}</strong>
            <small>{isSelected(item) ? "✓ Currently selected" : !item.ready ? "Preview concept" : !isWardrobeItemAvailable(item, character) ? `Not fitted to ${characterInfo.label} yet` : (item.note || "Ready to equip")}</small>
            <span className={`s360-v5-tag ${item.ready && isWardrobeItemAvailable(item, character) ? "" : "concept"}`}>{!item.ready ? "CONCEPT" : !isWardrobeItemAvailable(item, character) ? "SOON" : isSelected(item) ? "EQUIPPED" : "READY"}</span>
            {outfit?.colours?.[item.id] != null && <span className="s360-v5-dye" title="Your colour" style={{background:hueTone(outfit.colours[item.id])}}/>}
          </article>)}
        </div>
        <div className="s360-v5-dots" aria-label="Preview position">
          {category.items.map((item,index) => <button key={item.id} type="button" className={`s360-v5-dot ${index===slide ? "active" : ""}`}
            onClick={() => goToCard(index)} aria-label={`Show ${item.label}`} aria-current={index===slide ? "true" : undefined}/>)}
        </div>
        <div className="s360-v5-actions">
          {showColours ? <div className="s360-v5-colours" role="group" aria-label={`Colour of ${current.label}`}>
            <button type="button" className="s360-v5-standard" aria-pressed={currentHue === null} onClick={chooseStandard}>Standard</button>
            <input type="range" className={`s360-v5-hue ${currentHue === null ? "is-standard" : ""}`} min="0" max="359" step="1"
              value={currentHue ?? ownHue(current.id)} onChange={event => chooseColour(Number(event.target.value))} onPointerDown={() => setColouring(count => count + 1)}
              onKeyDown={event => { if (event.key !== "Escape") event.nativeEvent.stopPropagation(); }} // the arrow keys move the bar, not the gallery or the rider
              aria-label={`Choose a colour for ${current.label}`} aria-valuetext={currentHue === null ? "Standard" : undefined}
              style={{"--hues":HUE_BAR,"--hue":hueTone(currentHue ?? ownHue(current.id))}}/>
          </div> : <div className="s360-v5-popup-foot">
            {!current?.ready ? "Preview image only. This item needs a fitted 3D clothing model before it can be equipped."
              : !currentAvailable ? `This item has not been fitted to ${characterInfo.label} yet.` : ""}
          </div>}
          <div className="s360-v5-gallery-controls">
            <button type="button" className="s360-v5-arrow" aria-label="Previous preview" disabled={slide===0} onClick={() => moveGallery(-1)}>‹</button>
            <button type="button" className="s360-v5-equip" disabled={!current?.ready || !currentAvailable || (currentSelected && !(layered && current.id !== "none"))} onClick={equipCurrent}>
              {currentSelected ? (layered && current.id !== "none" ? "Take off" : "✓ Selected") : (!current?.ready || !currentAvailable) ? "3D model needed" : current?.id === "none" ? "Remove item" : "♡ Equip"}
            </button>
            <button type="button" className="s360-v5-arrow" aria-label="Next preview" disabled={slide===category.items.length-1} onClick={() => moveGallery(1)}>›</button>
          </div>
        </div>
      </section>
    </div>}
  </div>;
}
