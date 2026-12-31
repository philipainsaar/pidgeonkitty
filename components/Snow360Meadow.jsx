"use client";

import { Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import "./snow360SparedLight";
import Snow64HDRSky from "./Snow64HDRSky";
import EvenBeat from "./Snow360EvenBeat";
import Snow360RiderBoundary from "./Snow360RiderBoundary";
import Snow360MeadowScenery from "./Snow360MeadowScenery";
import Snow360Picture from "./Snow360Picture";
import Snow360MeadowMenu, { FOR_TWO, TRICKS } from "./Snow360MeadowMenu";
import Snow360MeadowThumbs, { Hold, tap } from "./Snow360MeadowThumbs";
import { handheld } from "./snow360Thumbs";
import Snow360MeadowFriend from "./Snow360MeadowFriend";
import Snow360LoadingScreen from "./Snow360LoadingScreen";
import Snow360StyleStudioPanel from "./Snow360StyleStudioPanel";
import useSnow360Loading from "./useSnow360Loading";
import { WARDROBE_CHARACTERS } from "./snow360WardrobeCatalog";
import { EMPTY_SNOW360_OUTFIT, readSnow360BrowserOutfit, writeSnow360Outfit } from "./snow360Wardrobe";
import { likesMove } from "./snow360FriendMoments";
import { BACK, START } from "./snow360Meadow";
import { createMeadowSounds } from "./snow360MeadowSounds";
import { createDay } from "./snow360MeadowDay";
import { paintHaze } from "./Snow360MeadowDeep";
import { registerSnowCulling } from "./snow360InstanceCulling";
import Snow360MeadowSpeed, { wantsSpeed } from "./Snow360MeadowSpeed";
import { createSpares } from "./snow360Spares";
import { createPace, paceOf } from "./snow360Pace";
import { spareHairs } from "./snow360PlushCoat";

/** The slope is a page of its own. It leads back to /#snowboard: then the friend stands beside the board. */
const SLOPE = "/snowboard", FROM_SLOPE = "#snowboard", PATIENCE = 60, OTHERS = 25; // seconds until the loading screen goes in any case, and until it no longer waits for the other friends
const QUIET = "snow360-meadow-quiet"; // whether somebody turned the sounds off, for the next visit
const KEYS = { KeyW: "up", ArrowUp: "up", KeyS: "down", ArrowDown: "down", KeyA: "left", ArrowLeft: "left", KeyD: "right", ArrowRight: "right", ShiftLeft: "run", ShiftRight: "run", Space: "jump", KeyC: "crouch", KeyE: "action", Enter: "action", KeyQ: "extra", KeyN: "night" };

const SHOWER = ["shower", "rainbow", "shine", "rainbow", "shower"], ALL_CAUGHT = ["rainbow", "shower", "shine", "shower", "rainbow"];
const pictures = (names) => names.map((name, i) => <Snow360Picture key={i} name={name} />);

/** All ways to steer, brought together: x = right and z = forward on the screen. `tapped`: pressed since the last picture, so that a quick tap counts too. */
function createControls() {
  const held = {}, tapped = {}, stick = { x: 0, z: 0, run: false };
  return {
    held, tapped, stick, trick: null, sneaks: false, sun: null, dressing: null, look: { yaw: START.heading, pitch: 0.15, far: 5, rest: 9 },
    get x() { return stick.x || (held.right ? 1 : 0) - (held.left ? 1 : 0); },
    get z() { return stick.z || (held.up ? 1 : 0) - (held.down ? 1 : 0); },
    get run() { return !!held.run || stick.run; }, get jump() { return !!(held.jump || tapped.jump); }, get action() { return !!(held.action || tapped.action); }, get extra() { return !!(held.extra || tapped.extra); },
    get crouch() { return !!(held.crouch || tapped.crouch) || this.sneaks; },
  };
}

/** The light of the day, of the evening and of the night: [ambient, from the sky, from the ground, the sun or the moon], with how strong each is. */
const LIGHTS = { day: [["#ffffff", 1.05], ["#eef4ff", 1.25], ["#cfc4e8"], ["#fff0e2", 2.1]], warm: [["#ffe9ee", 0.95], ["#ffdce8", 1.15], ["#cdb6e6"], ["#ffbe96", 2]], night: [["#c3bcff", 0.66], ["#b6bcff", 0.82], ["#a58ed2"], ["#d3d6ff", 0.95]] };
function Light({ controls, day, sky }) {
  const ambient = useRef(null), dome = useRef(null), sun = useRef(null), { scene } = useThree();
  const tones = useMemo(() => Object.fromEntries(Object.entries(LIGHTS).map(([when, list]) => [when, list.map(([colour, strong]) => [new THREE.Color(colour), strong])])), []);
  useFrame((_, dt) => {
    day.step(Math.min(dt, 0.05)); const { night, warm } = day; sky.current.night = night;
    const mix = (i, colour) => { const [d, w, n] = [tones.day[i], tones.warm[i], tones.night[i]]; colour.lerpColors(d[0], n[0], night).lerp(w[0], warm * 0.75); return THREE.MathUtils.lerp(THREE.MathUtils.lerp(d[1] ?? 0, n[1] ?? 0, night), w[1] ?? 0, warm * 0.5); };
    ambient.current.intensity = mix(0, ambient.current.color); dome.current.intensity = mix(1, dome.current.color); mix(2, dome.current.groundColor); sun.current.intensity = mix(3, sun.current.color);
    paintHaze(scene, night);
  });
  return <>
    <ambientLight ref={ambient} intensity={1.05} />
    <hemisphereLight ref={dome} args={["#eef4ff", "#cfc4e8", 1.25]} />
    <directionalLight ref={(light) => { controls.current.sun = sun.current = light; }} intensity={2.1} color="#fff0e2" castShadow
      shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004} shadow-normalBias={0.03} shadow-radius={5}
      shadow-camera-left={-17} shadow-camera-right={17} shadow-camera-top={17} shadow-camera-bottom={-17} shadow-camera-near={1} shadow-camera-far={48} />
  </>;
}

const SEEN = 16, ROUND = 12; // pictures behind the loading screen: every friend is drawn in its first twelve, and the camera looks once all round
/** The loading screen, until all friends are there and the first pictures are drawn. */
function Arrival({ there, onOpen }) {
  const { percent, started } = useSnow360Loading(), [ready, setReady] = useState(false);
  useEffect(() => {
    if (ready) return; let frame = 0, count = 0; const late = setTimeout(() => setReady(true), PATIENCE * 1000);
    const draws = () => { if (++count > SEEN) setReady(true); else frame = requestAnimationFrame(draws); }; if (there) frame = requestAnimationFrame(draws);
    return () => { clearTimeout(late); cancelAnimationFrame(frame); };
  }, [there, ready]);
  useEffect(() => { if (ready) onOpen(); }, [ready, onOpen]);
  return <Snow360LoadingScreen ready={ready} percent={percent} started={started} />;
}

/** Sends all pictures to the graphics card, a few at a time so that the loading screen goes on moving. Otherwise each would stop the game for a moment when it is seen first. */
async function brings(gl, scene, stops) {
  const all = new Set(); let since = performance.now();
  scene.traverse(({ material }) => { for (const one of [material ?? []].flat()) for (const texture of Object.values(one)) if (texture?.isTexture && !texture.isRenderTargetTexture && texture.image) all.add(texture); });
  for (const texture of all) { if (stops()) return; gl.initTexture(texture); if (performance.now() - since > 12) { await new Promise((done) => setTimeout(done)); since = performance.now(); } }
}

// The graphics card needs a drawing program for every kind of surface. Asked for at the first picture it makes them one by one and
// the page stands still; asked for beforehand it makes them all at once. So nothing is drawn (priority 1) until they are there.
function Prepares({ there, onLit }) {
  const gl = useThree((all) => all.gl), scene = useThree((all) => all.scene), camera = useThree((all) => all.camera);
  useFrame(() => {}, 1);
  useEffect(() => {
    if (!there) return; let done = false; const lit = () => { if (!done) { done = true; onLit(); } }, late = setTimeout(lit, 20000);
    gl.compileAsync(scene, camera).then(() => brings(gl, scene, () => done)).then(lit, lit); return () => { done = true; clearTimeout(late); };
  }, [there, gl, scene, camera, onLit]);
  return null;
}
/** Turns once all round behind the loading screen. What is seen for the first time stops a phone for a moment, up to 150 milliseconds each; so that is over before one can see it. */
function LooksRound({ controls }) {
  const turn = useRef({ count: 0, from: 0 });
  useFrame(() => { const { look } = controls.current, now = turn.current; if (now.count > ROUND) return; if (!now.count) now.from = look.yaw; look.yaw = now.from + (now.count === ROUND ? 0 : (now.count * 2 * Math.PI) / ROUND); now.count++; }, -1);
  return null;
}
// The scenery is here before the friend is: its programs can be started already.
function StartsEarly() { const all = useThree(); useEffect(() => { all.gl.compile(all.scene, all.camera); }, []); return null; }

/** Leaves out what cannot be seen (snow360Spares.js). */
function Spares() {
  const gl = useThree((all) => all.gl), scene = useThree((all) => all.scene);
  useEffect(() => { const spare = createSpares(scene, gl.shadowMap); spare.looks(); const stops = registerSnowCulling(scene, (camera) => spare(camera, gl.domElement.height, gl.shadowMap.enabled)); if (process.env.NODE_ENV !== "production") scene.userData.spare = spare; return () => { stops(); spare.end(); }; }, [gl, scene]);
  return null;
}

const PACE = "snow360-pace"; // how much this phone could draw the last time
/** Phones and tablets show what the laptop shows, as sharp as they can at a good pace (snow360Pace.js). `lit`: the game has begun. */
function Pace({ lit, onSharp }) {
  const gl = useThree((all) => all.gl), scene = useThree((all) => all.scene), pace = useRef(null), count = useRef(0);
  const shows = useCallback(() => { const { sharp, hairs } = pace.current.look; onSharp(Math.min(window.devicePixelRatio || 1, sharp)); spareHairs(hairs); }, [onSharp]);
  useLayoutEffect(() => {
    let start = null; try { start = window.localStorage.getItem(PACE); } catch { /* then it guesses */ }
    if (start === null) { const card = gl.getContext(), names = card.getExtension("WEBGL_debug_renderer_info"); start = paceOf(names ? card.getParameter(names.UNMASKED_RENDERER_WEBGL) : ""); }
    pace.current = scene.userData.pace = createPace(Number(start)); shows();
    if (process.env.NODE_ENV !== "production") window.snow360Pace = pace.current;
    return () => { spareHairs(Infinity); gl.shadowMap.autoUpdate = true; };
  }, [gl, scene, shows]);
  useFrame(() => {
    const { look } = pace.current; gl.shadowMap.autoUpdate = look.shade === 1; if (count.current++ % look.shade === 0) gl.shadowMap.needsUpdate = true;
    if (!lit || !pace.current.sees(performance.now())) return;
    shows(); try { window.localStorage.setItem(PACE, pace.current.step); } catch { /* the next time it guesses again */ }
  });
  return null;
}

export default function Snow360Meadow() {
  const controls = useRef(null), memory = useRef(null), trails = useRef([]), sky = useRef({ t: 40, night: 0 }), [day] = useState(createDay), [dark, setDark] = useState(false), page = useRef(null), stick = useRef(null), fingers = useRef(new Map());
  controls.current ??= createControls();
  const [sounds] = useState(createMeadowSounds), [loud, setLoud] = useState(true);
  const [outfit, setOutfit] = useState(null), [friendId, setFriendId] = useState(null), [mobile, setMobile] = useState(null), [touch, setTouch] = useState(false);
  const [offer, setOffer] = useState(null), [near, setNear] = useState(0), [next, setNext] = useState("Jump"), [extra, setExtra] = useState(null), [water, setWater] = useState({ does: null, swims: false }), [stars, setStars] = useState(null), [trick, setTrick] = useState(null), [here, setHere] = useState(null), [sneaks, setSneaks] = useState(false), [gifts, setGifts] = useState({ given: 0, of: 5 }), [broken, setBroken] = useState(false);
  const [leaving, setLeaving] = useState(false); // on the way to the slope
  const [sharp, setSharp] = useState(1.25); // dots for one unit of the page, on phones and tablets
  const [all, setAll] = useState(false); // the other friends are there, too
  const [lit, setLit] = useState(false), onLit = useCallback(() => setLit(true), []); // everything is ready to be drawn
  const [opened, setOpened] = useState(false), onOpen = useCallback(() => setOpened(true), []); // the loading screen goes
  const [dressing, setDressing] = useState(null); // in the changing tent: { before, clip, playing, speed, view }

  useEffect(() => { // the friend and the clothes from the Style Studio; only the tent writes something back
    if (window.location.hash === FROM_SLOPE) { memory.current = () => ({ start: BACK }); controls.current.look.yaw = BACK.heading; window.history.replaceState(null, "", window.location.pathname); }
    const saved = readSnow360BrowserOutfit();
    setOutfit(saved ?? EMPTY_SNOW360_OUTFIT); setFriendId(saved?.character ?? "alien-cat");
    const coarse = handheld((query) => window.matchMedia(query).matches);
    setMobile(coarse || window.matchMedia("(max-width: 700px), (max-height: 480px)").matches);
    setTouch(coarse);
    // What somebody really uses decides which buttons there are.
    const finger = (event) => setTouch(event.pointerType === "touch"), keys = (event) => { if (KEYS[event.code]) setTouch(false); };
    window.addEventListener("pointerdown", finger, true); window.addEventListener("keydown", keys, true);
    return () => { window.removeEventListener("pointerdown", finger, true); window.removeEventListener("keydown", keys, true); };
  }, []);

  useEffect(() => {
    const { held, tapped } = controls.current;
    const key = (down) => (event) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const does = KEYS[event.code];
      if (down && controls.current.dressing) { if (event.code === "Escape" && !document.querySelector(".s360-v5-root.is-gallery-open")) controls.current.dressing.closes?.(); return; } // the keys are for the wardrobe now
      if (event.target.closest?.("button") && ["Space", "Enter"].includes(event.code)) return; // that is for the button
      if (does === "night") { if (down && !event.repeat) controls.current.turnDay?.(); return; }
      if (does) { held[does] = down; if (down && !event.repeat) tapped[does] = true; event.preventDefault(); }
      const trick = down && !event.repeat && [...TRICKS, ...FOR_TWO][Number(/^(?:Digit|Numpad)(\d)$/.exec(event.code)?.[1]) - 1]; // the key itself: with Shift held down it would type a sign
      if (trick) controls.current.trick = trick[0];
    };
    const on = key(true), off = key(false), nothing = () => { for (const name of Object.keys(held)) held[name] = false; };
    window.addEventListener("keydown", on); window.addEventListener("keyup", off); window.addEventListener("blur", nothing);
    return () => { window.removeEventListener("keydown", on); window.removeEventListener("keyup", off); window.removeEventListener("blur", nothing); };
  }, []);

  useEffect(() => { // sounds begin with the first tap or key, and rest while nobody looks
    let quiet = false; try { quiet = window.localStorage.getItem(QUIET) === "yes"; } catch { /* then they are on */ }
    if (quiet) { sounds.on = false; setLoud(false); }
    const wake = () => sounds.wake(), looks = () => (document.hidden ? sounds.sleep() : sounds.wake());
    for (const kind of ["pointerup", "keydown"]) window.addEventListener(kind, wake, true); document.addEventListener("visibilitychange", looks);
    return () => { for (const kind of ["pointerup", "keydown"]) window.removeEventListener(kind, wake, true); document.removeEventListener("visibilitychange", looks); sounds.dispose(); };
  }, [sounds]);
  const hush = () => { const yes = !loud; setLoud(yes); sounds.on = yes; if (yes) sounds.wake(); try { if (yes) window.localStorage.removeItem(QUIET); else window.localStorage.setItem(QUIET, "yes"); } catch { /* only for now */ } };

  useEffect(() => { // the wheel and two fingers bring the camera nearer
    const wheel = (event) => { event.preventDefault(); const { look } = controls.current; look.far = Math.min(8, Math.max(2.2, look.far * Math.exp(event.deltaY * 0.001))); };
    const element = page.current;
    element.addEventListener("wheel", wheel, { passive: false });
    return () => element.removeEventListener("wheel", wheel);
  }, []);
  const lifts = (event) => { stick.current?.ends(event); fingers.current.delete(event.pointerId); };
  const turn = {
    onPointerDown: (event) => { event.currentTarget.setPointerCapture(event.pointerId); document.activeElement?.blur?.(); if (stick.current?.takes(event)) return; const thumb = stick.current?.gives(event); if (thumb) fingers.current.set(...thumb); fingers.current.set(event.pointerId, [event.clientX, event.clientY]); },
    onPointerMove: (event) => {
      if (stick.current?.moves(event)) return;
      const all = fingers.current, last = all.get(event.pointerId), { look } = controls.current;
      if (!last) return;
      const [dx, dy] = [event.clientX - last[0], event.clientY - last[1]], other = [...all].find(([id]) => id !== event.pointerId)?.[1];
      if (other) look.far = Math.min(8, Math.max(2.2, look.far * Math.hypot(last[0] - other[0], last[1] - other[1]) / (Math.hypot(event.clientX - other[0], event.clientY - other[1]) || 1)));
      else { look.yaw -= dx * 0.0055; look.pitch = Math.min(1.25, Math.max(-0.12, look.pitch + dy * 0.004)); look.rest = 0; }
      all.set(event.pointerId, [event.clientX, event.clientY]);
    },
    onPointerUp: lifts, onPointerCancel: lifts,
  };
  /** In the water the duck button is there for diving; whoever ducked before that gets up. */
  const onDips = useCallback((now) => { setWater(now); if (now.does || now.swims) { controls.current.sneaks = false; setSneaks(false); } }, []);
  const turnDay = useCallback(() => { day.turn(); setDark(day.dark); }, [day]);
  useEffect(() => { controls.current.turnDay = turnDay; const watch = setInterval(() => setDark(day.dark), 1000); return () => clearInterval(watch); }, [day, turnDay]);
  // The changing tent: the wardrobe of the Style Studio, right here. What is chosen shows at once; "Back" puts the old clothes on again.
  const wearsNow = useRef({}); useEffect(() => { wearsNow.current = { outfit, friendId }; }, [outfit, friendId]);
  const onDressing = useCallback((open) => {
    if (!open) return;
    const input = controls.current; if (input.dressing) return; // another friend came in: it goes on
    input.dressing = { yaw: 0, zoom: 1, clip: "Idle_Breathe", speed: 1, room: null, ends: null }; for (const name of Object.keys(input.held)) input.held[name] = false; input.sneaks = false; setSneaks(false);
    setDressing({ before: wearsNow.current, clip: "Idle_Breathe", playing: true, speed: 1, view: "front" }); setOutfit((values) => ({ ...values, character: wearsNow.current.friendId }));
  }, []);
  const leaveTent = (ends) => {
    const input = controls.current; if (!input.dressing) return;
    if (ends === "save") { try { setOutfit(writeSnow360Outfit(window.localStorage, outfit)); } catch { /* then they are worn until the page is closed */ } }
    else { setOutfit(dressing.before.outfit); setFriendId(dressing.before.friendId); }
    input.dressing.ends = ends; setDressing(null); setTimeout(() => { input.dressing = null; }, 400);
  };
  useEffect(() => { if (controls.current.dressing) controls.current.dressing.closes = () => leaveTent("back"); });
  const shows = (change) => { setDressing((all) => ({ ...all, ...change })); const own = { ...dressing, ...change }; Object.assign(controls.current.dressing ?? {}, { clip: own.clip, speed: own.playing ? own.speed : 0 }); };
  const tries = useCallback((change) => setOutfit((values) => (typeof change === "function" ? change(values) : change)), []), room = useCallback((free) => { if (controls.current.dressing) controls.current.dressing.room = free; }, []);
  const chosen = dressing && outfit?.character; useEffect(() => { if (chosen) setFriendId(chosen); }, [chosen]);
  // Off to the slope: the friend that is steered now rides there, too. A real change of pages, so that the slope has the whole computer for itself.
  const keeps = useCallback(() => { try { writeSnow360Outfit(window.localStorage, { character: wearsNow.current.friendId }); } catch { /* then the one from before rides */ }
    window.history.replaceState(null, "", window.location.pathname + FROM_SLOPE); // the browser's own way back ends beside the board too
  }, []);
  const onAway = useCallback(() => { keeps(); setLeaving(true); setTimeout(() => window.location.assign(SLOPE), 620); }, [keeps]);
  const ready = useCallback((id) => setHere(id), []), allHere = useCallback(() => setAll(true), []), fails = useCallback(() => setBroken(true), []);
  useEffect(() => { if (here === null || all) return; const late = setTimeout(allHere, OTHERS * 1000); return () => clearTimeout(late); }, [here, all, allHere]);
  const friends = WARDROBE_CHARACTERS, current = friends.find(({ id }) => id === friendId);

  return <><main ref={page} className={dressing ? "s360-m s360-m-tent" : "s360-m"} data-touch={touch || undefined}>
    <div className="s360-m-view" {...turn}>
      {mobile !== null && friendId && <Canvas shadows="percentage" frameloop={mobile ? "never" : "always"} dpr={mobile ? sharp : [1, 1.6]} camera={{ position: [0, 2.6, -13], fov: 42, near: 0.08, far: 260 }}
        gl={{ antialias: true, powerPreference: "high-performance" }}>
        <color attach="background" args={["#d9e3f1"]} /><fog attach="fog" args={["#d9e3f1", 26, 92]} />
        <Snow64HDRSky stateRef={sky} mobile={mobile} last />
        {mobile && <EvenBeat />}{mobile && <Pace lit={lit} onSharp={setSharp} />}
        {lit && wantsSpeed() && <Snow360MeadowSpeed />}
        <Light controls={controls} day={day} sky={sky} />
        {!lit && <Prepares there={(here !== null && all) || broken} onLit={onLit} />}
        {lit && <LooksRound controls={controls} />}
        <Suspense fallback={null}>
          <Snow360MeadowScenery mobile={mobile} />
          <StartsEarly /><Spares />
          <Snow360RiderBoundary key={friendId} onError={fails}>
            <Suspense fallback={null}>
              <Snow360MeadowFriend friendId={friendId} outfit={outfit} mobile={mobile} controls={controls} memory={memory} trails={trails} sounds={sounds} day={day} onDressing={onDressing} onOffer={setOffer} onNear={setNear} onNext={setNext} onDips={onDips} onExtra={setExtra} onStars={setStars} onTrick={setTrick} onGifts={setGifts} onAway={onAway} onReady={ready} onAllHere={allHere} />
            </Suspense>
          </Snow360RiderBoundary>
        </Suspense>
      </Canvas>}
    </div>

    <Snow360MeadowMenu tricks={TRICKS.filter(([move]) => likesMove(move, outfit))} near={near} touch={touch} onTrick={(move) => { controls.current.trick = move; controls.current.sneaks = false; setSneaks(false); }} friends={friends} friendId={friendId} onFriend={setFriendId}
      loud={loud} onLoud={hush} dark={dark} onDay={turnDay} gifts={gifts} onAgain={() => { controls.current.again = true; }} stars={trick?.total ?? 0} slope={SLOPE} onSlope={keeps} />
    {trick && <p key={trick.id} className={trick.spree ? "s360-m-trick s360-m-spree" : "s360-m-trick"} role="status"><span className="s360-m-said">{trick.name}{trick.combo > 1 && `, ${trick.combo} in a row`}{trick.spree && `, star shower, ${trick.total} stars`}</span>
      {trick.row.length > 0 && <small>{pictures(trick.row)}</small>}<b><Snow360Picture name={trick.icon} /></b><i>{pictures(Array(trick.stars).fill("star"))}</i>{trick.spree && <em>{pictures(SHOWER)}</em>}</p>}
    {touch && <Snow360MeadowThumbs controls={controls} stick={stick} starts={opened} stays={sneaks}>
      {water.does || water.swims ? <Hold controls={controls} does="crouch" className="s360-m-small" disabled={!water.does}>{water.does ?? "Dive"}</Hold> : <button type="button" aria-pressed={sneaks} className="s360-m-small" {...tap(() => { controls.current.sneaks = !controls.current.sneaks; setSneaks(controls.current.sneaks); })}>{sneaks ? "Get up" : "Duck"}</button>}
      <Hold controls={controls} does="jump" className="s360-m-jump">{next}</Hold>
    </Snow360MeadowThumbs>}
    <div className="s360-m-offers" data-always={offer?.kind === "sit" && !extra ? "" : undefined}>
      {offer && <Hold controls={controls} does="action" className="s360-m-offer">{!touch && <kbd>E</kbd>}{offer.label}</Hold>}
      {extra && <Hold controls={controls} does="extra" className={extra === "Hyper speed" ? "s360-m-offer s360-m-hyper" : "s360-m-offer"}>{!touch && <kbd>Q</kbd>}{extra === "Hyper speed" && <><Snow360Picture name="hyper" /> </>}{extra}</Hold>}
    </div>
    {stars && <p className={stars.caught === stars.of ? "s360-m-stars s360-m-bow" : "s360-m-stars"} role="status" aria-label={`${stars.caught} of ${stars.of} stars`}>{stars.caught === stars.of ? pictures(ALL_CAUGHT) : Array.from({ length: stars.of }, (_, i) => <i key={i} data-lit={i < stars.caught || undefined}><Snow360Picture name="star" /></i>)}</p>}
    {!touch && water.swims && <p className="s360-m-keys"><kbd>W A S D</kbd> swim <kbd>Shift</kbd> fast {water.does === "Down" ? <><kbd>C</kbd> deeper <kbd>Space</kbd> up, with <kbd>Shift</kbd> a dolphin leap</> : <><kbd>C</kbd> dive <kbd>Shift</kbd> + <kbd>Space</kbd> dolphin leap</>} <kbd>N</kbd> night</p>}
    {!touch && !water.swims && <p className="s360-m-keys"><kbd>W A S D</kbd> walk <kbd>Shift</kbd> run <kbd>Space</kbd> jump, again to glide <kbd>C</kbd> duck {!extra && <><kbd>Q</kbd> roll </>}<kbd>1–5</kbd> tricks {near === 2 && <><kbd>6</kbd> hug <kbd>7</kbd> high five </>}<kbd>N</kbd> night</p>}
    <h1 className="s360-m-said">SNOW360, the snow meadow</h1>
    <Arrival there={lit} onOpen={onOpen} />
    {leaving && <Snow360LoadingScreen enters ready={false} percent={0} started={false} />}
    {here !== friendId && <p className="s360-m-wait" role="status">{broken ? "The friend could not come. Please load the page again." : `${current?.short ?? "Your friend"} is on the way…`}</p>}

    <style>{`
      .s360-m{position:fixed;inset:0;overflow:hidden;background:#d9e3f1;font-family:Fredoka,var(--snow360-fredoka),system-ui,sans-serif;font-weight:700;color:#5b4676;touch-action:none;user-select:none;-webkit-user-select:none;
        --glass:linear-gradient(135deg,#ffffff8c,#ffffff4d);--edge:#ffffffcc;--drop:0 6px 20px #6a6fa833,inset 0 1px 0 #ffffffd9}
      .s360-m-wardrobe{position:fixed;inset:0;pointer-events:none}.s360-m-tent>:not(.s360-m-view,style,.s360-m-wait){display:none!important}
      .s360-m-view{position:absolute;inset:0;cursor:grab;touch-action:none}.s360-m-view:active{cursor:grabbing}
      .s360-m button,.s360-m-pill{font:inherit;font-size:15px;color:inherit;text-decoration:none;border:1.5px solid var(--edge);background:var(--glass);box-shadow:var(--drop);-webkit-backdrop-filter:blur(9px) saturate(1.25);backdrop-filter:blur(9px) saturate(1.25);border-radius:999px;cursor:pointer;touch-action:none;text-shadow:0 1px 0 #ffffffa6}
      ${"" /* on phones and tablets every blurred button would have to be blurred anew in each picture: milk glass looks the same and costs nothing */}
      .s360-m[data-touch]{--glass:linear-gradient(135deg,#ffffffc2,#fbf8ff94)}.s360-m[data-touch] :is(button,.s360-m-pill){-webkit-backdrop-filter:none;backdrop-filter:none}
      .s360-m button:hover,.s360-m-pill:hover{background:#ffffffb3}.s360-m button:active{transform:scale(.95)}
      .s360-m button:focus-visible,.s360-m-pill:focus-visible{outline:3px solid #ff9cc4;outline-offset:2px}
      .s360-m-pill{display:inline-block;padding:10px 16px;line-height:1.2;white-space:nowrap}
      .s360-m-menu{position:absolute;top:max(14px,env(safe-area-inset-top));right:max(14px,env(safe-area-inset-right));display:grid;justify-items:end;gap:10px;pointer-events:none}.s360-m-menu :is(button,a){pointer-events:auto}
      .s360-m-bar{display:flex;gap:8px;align-items:center}.s360-m .s360-m-open{position:relative;width:46px;height:46px;padding:0}
      .s360-m-open i{position:absolute;left:13px;top:21px;width:17px;height:3.4px;border-radius:9px;background:#7a62b8;transition:transform .22s cubic-bezier(.2,1.5,.4,1),opacity .15s}.s360-m-open i:nth-child(1){transform:translateY(-6px)}.s360-m-open i:nth-child(3){transform:translateY(6px)}
      .s360-m-open[aria-expanded=true] i:nth-child(1){transform:rotate(45deg)}.s360-m-open[aria-expanded=true] i:nth-child(2){opacity:0}.s360-m-open[aria-expanded=true] i:nth-child(3){transform:rotate(-45deg)}
      .s360-m-open[data-new]:not([aria-expanded=true])::after{content:"";position:absolute;right:0;top:0;width:11px;height:11px;border-radius:50%;background:#ff7fb2;border:2px solid #fff}
      .s360-m-card{pointer-events:auto;display:grid;gap:9px;padding:12px;border-radius:26px;border:1.5px solid var(--edge);background:linear-gradient(150deg,#fffaffeb,#f3ecffd9);box-shadow:0 10px 30px #6a6fa84d,inset 0 1px 0 #fff;transform-origin:calc(100% - 23px) -20px;width:262px;box-sizing:border-box}
      .s360-m-row{display:flex;flex-wrap:wrap;gap:6px;align-items:center}.s360-m-row :is(button,a){width:42px;height:42px;padding:0;font-size:20px;line-height:1;display:grid;place-items:center;border-radius:50%;text-decoration:none}
      .s360-m-row :is(button,a):not(.s360-m-both,.s360-m-day,.s360-m-all){background:#ffffffc7;border:1.5px solid #fff;box-shadow:0 3px 9px #6a6fa82b}.s360-m-row a:hover{background:#fff}.s360-m-row a:focus-visible{outline:3px solid #ff9cc4;outline-offset:2px}
      .s360-m-faces{gap:4px;padding:8px 0;border-block:1.5px dashed #cdbdf07a}.s360-m-faces button{width:35.8px;height:35.8px;font-size:18px}.s360-m .s360-m-faces button[aria-pressed=true]{background:#ffd3e6;box-shadow:0 0 0 2px #ff9cc4}
      .s360-m-row .s360-m-wide{width:auto;flex:1;height:42px;font-size:14px;display:flex;align-items:center;justify-content:center;gap:5px;border-radius:999px;white-space:nowrap}.s360-m .s360-m-all{background:#ffe0ee}.s360-m-count{flex:1;text-align:center;font-size:15px;white-space:nowrap}
      .s360-m .s360-m-day{background:linear-gradient(135deg,#d9d2ff,#f4f0ff)}.s360-m-news{cursor:default;padding:8px 13px;opacity:0;animation:s360-m-news 3.4s ease-out}@keyframes s360-m-news{0%{opacity:0;transform:translateX(14px) scale(.8)}9%,82%{opacity:1;transform:none}100%{opacity:0}}
      @media (prefers-reduced-motion:no-preference){.s360-m-card{animation:s360-m-card .24s cubic-bezier(.2,1.35,.4,1)}@keyframes s360-m-card{0%{opacity:0;transform:scale(.7)}}}
      .s360-m-two{display:flex;gap:8px}
      .s360-m-two button{padding:10px 16px;line-height:1.2;white-space:nowrap}
      .s360-m .s360-m-both,.s360-m [data-near] .s360-m-open:not([aria-expanded=true]){background:linear-gradient(135deg,#ffe3efe0,#ffffffd0);box-shadow:0 0 0 2px #ff9cc4cc,0 4px 14px #ff8fbd66}
      @media (prefers-reduced-motion:no-preference){.s360-m-both,[data-near] .s360-m-open:not([aria-expanded=true]){animation:s360-m-glow 1.8s ease-in-out infinite}@keyframes s360-m-glow{50%{box-shadow:0 0 0 3px #ffb7d4,0 4px 18px #ff8fbd99}}}
      .s360-m-offers{position:absolute;left:50%;bottom:calc(max(18px,env(safe-area-inset-bottom)) + 52px);translate:-50% 0;display:flex;gap:10px;width:max-content}
      .s360-m-offer{white-space:nowrap;padding:12px 20px;font-size:17px!important;display:flex;gap:10px;align-items:center}
      .s360-m .s360-m-hyper{background:linear-gradient(100deg,#ffb3d1e6,#ffe3a6e6 32%,#b4ecc8e6 60%,#b5cbffe6)}
      .s360-m-stars{position:absolute;left:50%;top:max(14px,env(safe-area-inset-top));translate:-50% 0;margin:0;padding:10px 20px;border-radius:999px;border:1.5px solid var(--edge);background:#ffffffb8;box-shadow:var(--drop);font-size:19px;white-space:nowrap;pointer-events:none}.s360-m-bow{background:linear-gradient(100deg,#ffb3d1f0,#ffe3a6f0 32%,#b4ecc8f0 60%,#b5cbfff0)}
      .s360-m-trick{position:absolute;left:50%;top:max(16px,env(safe-area-inset-top));translate:-50% 0;margin:0;display:grid;justify-items:center;gap:2px;font-size:16px;line-height:1.15;white-space:nowrap;pointer-events:none;filter:drop-shadow(0 0 2px #fff) drop-shadow(0 0 9px #ffffffd9);animation:s360-m-pop 1.9s cubic-bezier(.2,1.2,.4,1) forwards}
      .s360-m-trick b{font-weight:400;font-size:2.1em;line-height:1.1}.s360-m-trick small{font-size:.9em;letter-spacing:.12em;opacity:.9}.s360-m-trick i,.s360-m-trick em{font-style:normal;font-size:.85em;letter-spacing:.06em}.s360-m-trick em{font-size:1.15em}
      .s360-m-said{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}.s360-m-stars i{font-style:normal;opacity:.28;filter:grayscale(1)}.s360-m-stars i[data-lit]{opacity:1;filter:none}.s360-m-spree{animation-duration:3.2s}
      @keyframes s360-m-pop{0%{opacity:0;transform:translateY(18px) scale(.6)}14%{opacity:1;transform:none}72%{opacity:1;transform:translateY(-3px)}100%{opacity:0;transform:translateY(-16px)}}
      @media (prefers-reduced-motion:reduce){@keyframes s360-m-pop{0%,80%{opacity:1}100%{opacity:0}}}
      .s360-m kbd{font:inherit;font-size:.86em;padding:3px 8px;border-radius:8px;background:#ffffffb8;box-shadow:0 1px 0 #b9add6}
      .s360-m-keys{position:absolute;left:0;right:0;bottom:max(14px,env(safe-area-inset-bottom));margin:0;text-align:center;font-size:13.5px;color:#66548a;pointer-events:none;text-shadow:0 0 8px #fff,0 0 3px #fff}.s360-m-keys kbd{margin-left:12px}
      .s360-m-wait{position:absolute;left:50%;top:50%;translate:-50% -50%;margin:0;padding:14px 22px;border-radius:999px;background:#ffffffc4;box-shadow:var(--drop);font-size:17px;pointer-events:none;white-space:nowrap}
      ${"" /* what the thumbs need fades away; then it is not drawn at all, and touches go through to the meadow */}
      .s360-m-thumbs{position:absolute;inset:0;pointer-events:none}.s360-m-stick,.s360-m-hands{opacity:0;transition:opacity .35s}.s360-m-stick[data-on],[data-hint] .s360-m-stick,[data-awake] .s360-m-hands{opacity:1;transition-duration:.12s}
      .s360-m-offers{transition:opacity .35s}.s360-m:has(.s360-m-thumbs:not([data-awake])) .s360-m-offers[data-always]{opacity:0;pointer-events:none}
      .s360-m-stick{position:absolute;left:calc(max(22px,env(safe-area-inset-left)) + 62px);top:calc(100% - max(26px,env(safe-area-inset-bottom)) - 62px);width:124px;height:124px;margin:-62px 0 0 -62px;border-radius:50%;border:1.5px solid var(--edge);background:var(--glass);box-shadow:var(--drop);display:grid;place-items:center}
      .s360-m-stick i{width:56px;height:56px;border-radius:50%;background:#ffffffd9;box-shadow:0 4px 12px #6a6fa84d}
      .s360-m-hands{position:absolute;right:max(22px,env(safe-area-inset-right));bottom:max(26px,env(safe-area-inset-bottom));display:flex;flex-direction:column;align-items:flex-end;gap:12px}[data-awake] .s360-m-hands button{pointer-events:auto}
      .s360-m-jump{width:92px;height:92px;font-size:18px!important}.s360-m-small{padding:12px 16px}.s360-m-small[aria-pressed=true]{background:#ffe0ee}
      .s360-m[data-touch] .s360-m-offers{bottom:calc(max(26px,env(safe-area-inset-bottom)) + 150px)}
      .s360-m:has(.s360-m-stars) .s360-m-trick{top:calc(max(14px,env(safe-area-inset-top)) + 50px)}
      @media (max-width:560px){.s360-m-stars{font-size:14px;padding:9px 14px}}
      @media (max-height:480px){.s360-m[data-touch] .s360-m-offers{bottom:22px}.s360-m-stars{font-size:17px;padding:8px 16px}}
    `}</style>
  </main>
  {dressing && <div className="s360-m-wardrobe"><Snow360StyleStudioPanel tent outfit={outfit} setOutfit={tries} clip={dressing.clip} setClip={(clip) => shows({ clip })} playing={dressing.playing} setPlaying={(playing) => shows({ playing })} speed={dressing.speed} setSpeed={(speed) => shows({ speed })}
    cameraView={dressing.view} setCameraView={(view) => { setDressing((all) => ({ ...all, view })); controls.current.dressing.yaw = { front: 0, side: -Math.PI / 2, back: Math.PI }[view] ?? 0; }} rotate={(by) => { controls.current.dressing.yaw += by; }}
    zoom={(by) => { const own = controls.current.dressing; own.zoom = Math.max(0.7, Math.min(1.7, own.zoom + by)); }} onRoom={room} onClose={() => leaveTent("back")} onSave={() => leaveTent("save")} /></div>}
  </>;
}
