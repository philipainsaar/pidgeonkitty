"use client";

import { Suspense, useCallback, useDeferredValue, useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import useSnow360Character from "./useSnow360Character";
import Snow360SkinnedWardrobe from "./Snow360SkinnedWardrobe";
import { getSnow360Rider } from "./snow360RiderConfig";
import { createExplorer, weightOf } from "./snow360Explorer";
import { BLOCKS, JELLIES, PICNIC, MEADOW, POND, bare, homesFor, inBlock, pooled, shore } from "./snow360Meadow";
import { FALLS } from "./Snow360MeadowPool";
import { HELMET_ROOM, PAIRS, HUGS, carriedPlace } from "./snow360OpenMoves";
import { likesMove } from "./snow360FriendMoments";
import { createSpots } from "./snow360Spots";
import { FOOT, PADS_OF, PAW, SEAT, createFurrow, createPrints, measureSoles } from "./snow360Prints";
import { FRIEND_IN_VIEW } from "./snow360LookThrough";
import { Ball, Gift, Ring } from "./Snow360MeadowScenery";
import Snow360MeadowNeighbour from "./Snow360MeadowNeighbour";
import Snow360MeadowToys from "./Snow360MeadowToys";
import Snow360MeadowTreats, { Tea } from "./Snow360MeadowTreats";
import Snow360MeadowSnowman from "./Snow360MeadowSnowman";
import Snow360MeadowTent from "./Snow360MeadowTent";
import Snow360MeadowBoard from "./Snow360MeadowBoard";
import Snow360MeadowGoals from "./Snow360MeadowGoals";
import Snow360MeadowTennis from "./Snow360MeadowTennis";
import Snow360MeadowIce, { BLADE } from "./Snow360MeadowIce";
import Snow360MeadowWaters from "./Snow360MeadowWaters";
import Snow360MeadowDeep, { paintHaze } from "./Snow360MeadowDeep";
import { UNDER } from "./snow360Deep";
import Snow360MeadowLamps from "./Snow360MeadowLamps";
import { settle } from "./snow360Neighbours";
import { BED, onJelly } from "./snow360Toys";
import { FLIGHT } from "./snow360Sky";
import { STUDIO_RING } from "./snow360StudioRing.js";
import { takesHold } from "./snow360MeadowSounds";
import { frameFriend, glide, slideView } from "./snow360StudioFrame";

/** Behind everything round: the heavier, the deeper and the wider it sinks in. */
const furrowOf = ({ id, r, ...thing }) => { const sinks = Math.min(1, 0.25 + 0.55 * weightOf({ r, ...thing })); return Object.assign(createFurrow({ half: r * (0.36 + 0.24 * sinks), deep: 0.018 + 0.036 * sinks + 0.016 * Math.max(0, r - 0.5) }), { name: id }); };
const WALLS = { waffle: "biscuit", bench: "biscuit", stool: "biscuit", snow: "snow" }; // what paws feel there; everything else is smooth
const FEET = ["Bone_002", "Bone_005"], PAWS = ["Bone_011", "Bone_016"], SINKS = 0.013; // the soles press a little into the snow
const UP = new THREE.Vector3(0, 1, 0), TUNNEL = BLOCKS.find(({ id }) => id === "tunnel");

/** What hangs over the way, for ears and antennae: they fold back under it. */
const ABOVE = BLOCKS.filter(({ bottom }) => bottom > 0).map((block) => {
  const box = new THREE.Box3();
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    const c = Math.cos(block.turn), s = Math.sin(block.turn), lx = x * block.w / 2, lz = z * block.d / 2;
    for (const y of [block.bottom, block.top]) box.expandByPoint(new THREE.Vector3(block.x + c * lx + s * lz, y, block.z - s * lx + c * lz));
  }
  return { block, box };
});

const HEART = "1.0 - smoothstep(-0.02, 0.02, pow(dot(vAt * 1.18, vAt * 1.18) - 0.52, 3.0) - 1.6 * vAt.x * vAt.x * pow(vAt.y + 0.06, 3.0))";
const STAR = "1.0 - smoothstep(0.02, 0.09, abs(vAt.x * vAt.y) + 0.05 * d * d)";
/** What makes no snow fly. */
const NOTE = "clamp(1.0 - smoothstep(0.24, 0.31, length((vAt - vec2(-0.2, -0.5)) * vec2(0.82, 1.1))) + smoothstep(0.02, 0.05, vAt.x) * (1.0 - smoothstep(0.13, 0.16, vAt.x)) * step(-0.5, vAt.y) * step(vAt.y, 0.78) + step(0.05, vAt.x) * (1.0 - smoothstep(0.46, 0.52, vAt.x)) * (1.0 - smoothstep(0.12, 0.18, abs(vAt.y - 0.66 + 1.05 * (vAt.x - 0.07)))), 0.0, 1.0)";
/** When the paws meet in Clap_Hands and Sit_Clap: parts of the move. */
const CLAPS = [0.175, 0.285, 0.395, 0.505, 0.615, 0.725], DANCES = new Set(["Dance_Happy", "Sit_Dance"]), CLAPPING = new Set(["Clap_Hands", "Sit_Clap"]);
const SWEET = new Set(["flip", "winds", "fly", "bell", "slurp", "bite", "yum", "give", "party", "hug", "five", "rapids", "whee", "slosh", "plunge", "bubble", "pop", "pat", "stack", "deco", "awake", "coo", "puff", "curtain", "tada", "whirl", "pirouette", "dive", "surface", "leap", "dolphin", "swoop", "kick", "throw", "goal", "hoop", "rally"]);
const TOWER = BLOCKS.find(({ id }) => id === "tower"), PEG = { x: TOWER.x - 1.36, y: TOWER.top + 0.02, z: TOWER.z + 1.36 }; // the stick with the spare rings
const CONFETTI = ["#ff8fbd", "#ffd36e", "#8fdcc6", "#b8a4f0", "#8cc9f5"];

/** A friend that is steered by `controls` (a ref: x = right, z = forward on the screen, the buttons, and the camera's `look`). */
export default function Snow360MeadowFriend({ friendId, outfit: chosen, mobile, controls, onDressing, onOffer, onNear, onNext, onDips, onExtra, onStars, onScore, onTrick, onGifts, onAway, onReady, onAllHere, memory, trails, sounds, day }) {
  const { character, animations, animator } = useSnow360Character(getSnow360Rider(friendId), mobile);
  const { camera, get } = useThree(), outfit = useDeferredValue(chosen); // new clothes are put on when they have arrived; until then it keeps the old ones on
  const body = useRef(null), thingRefs = useRef({}), draws = useRef(new Set());
  // Another friend goes on where the last one stood, and finds everything where it was left. It may begin before the last one is gone, so `memory` asks that one.
  const friend = useMemo(() => {
    const { homes = homesFor(friendId), who = friendId, ...last } = memory.current?.() ?? {}; // the one that was steered moves in where this one lived
    return createExplorer({ ...MEADOW, ...last, homes: settle(homes, friendId, who) }, Object.fromEntries(animations.map((clip) => [clip.name, clip.duration])));
  }, [animations, memory, friendId]);
  useEffect(() => { friend.helmet = HELMET_ROOM[outfit?.hat] ?? 0; if (friend.tent.open && state.current && !state.current.first) state.current.sweet.push(["wears", friend.place]); }, [friend, outfit]);
  const spots = useMemo(() => ({
    prints: createPrints(), furrows: MEADOW.things().filter(({ r, play }) => r && !play).map((thing) => furrowOf({ ...thing, r: 0.86 * (thing.full ?? thing.r / 0.86) })),
    shade: createSpots(12, { colour: "#5d6fa8", shape: "pow(1.0 - d, 1.5) * 0.62", renderOrder: 0 }),
    puffs: createSpots(70, { flat: false, colour: "#ffffff", shape: "(1.0 - smoothstep(0.1, 1.0, d)) * 0.8", renderOrder: 4 }),
    rings: createSpots(24, { colour: "#ffffff", shape: "smoothstep(0.62, 0.86, d) * (1.0 - smoothstep(0.86, 1.0, d)) * 0.8", renderOrder: 3 }),
    hearts: createSpots(60, { flat: false, colour: "#ff6fa5", shape: HEART, renderOrder: 6 }), stars: createSpots(60, { flat: false, colour: "#ffd97a", shape: STAR, renderOrder: 6 }),
    crumbs: createSpots(40, { flat: false, colour: "#f3cf95", shape: "1.0", renderOrder: 6 }),
    notes: ["#b48cf2", "#ff86b6"].map((colour) => createSpots(24, { flat: false, colour, shape: NOTE, renderOrder: 6 })),
    paper: CONFETTI.map((colour) => createSpots(36, { flat: false, colour, shape: "1.0", renderOrder: 6 })),
  }), []);
  // What the last friends pressed into the snow stays until it has filled up too.
  const before = useMemo(() => trails.current.slice(), [trails]);
  useEffect(() => {
    const own = [spots.prints, ...spots.furrows];
    trails.current = trails.current.filter((mesh) => !own.includes(mesh));
    return () => {
      trails.current.push(...own);
      for (const mesh of trails.current.splice(0, trails.current.length - 3 * own.length)) mesh.userData.dispose();
      for (const mesh of [spots.shade, spots.puffs, spots.rings, spots.hearts, spots.stars, spots.crumbs, ...spots.notes, ...spots.paper]) mesh.userData.dispose();
    };
  }, [spots, trails]);
  const state = useRef(null);
  state.current ??= { lies: new WeakMap(), eye: new THREE.Vector3(), at: new THREE.Vector3(), far: 4.4, feet: [...FEET, ...PAWS].map(() => ({ y: 1, down: true })), soles: null, event: 0, count: 0, low: 0, lift: 0, last: {}, floats: {}, splashes: [], sweet: [], pull: new THREE.Vector3(), ripple: 0, mate: new THREE.Vector3(), meet: 0, paws: {}, tunes: 0, first: true };

  useEffect(() => {
    animator.reset();
    animator.setPose("Idle_Breathe", "start", { fadeSeconds: 0 });
    character.userData.snow360Ground = (x, z) => friend.under(x, z) - SINKS;
    state.current.first = true;
    onReady?.(friendId);
    if (process.env.NODE_ENV !== "production") window.snow360Meadow = { friend, day, character, controls, animator, state, sounds, three: get };
    const asks = () => ({ ...friend.leave(), who: friendId }); memory.current = asks;
    return () => { if (memory.current === asks) { const left = asks(); memory.current = () => left; } animator.dispose(); };
  }, [animator, character, friend, friendId, controls, memory, onReady, sounds]);

  const came = useRef(new Set()), comes = useCallback((id) => { if (came.current.add(id).size >= friend.others.friends.length) onAllHere?.(); }, [friend, onAllHere]); // the other friends, as they arrive
  const solesNow = useCallback(() => state.current.soles, []);
  const tools = useMemo(() => ({ paw: new THREE.Vector3(), v: new THREE.Vector3(), q: new THREE.Quaternion(), aim: new THREE.Vector3(), sway: new THREE.Euler() }), []);
  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05), now = state.current, input = controls.current, { look } = input, { paw, v, q, aim, sway } = tools;
    const s = Math.sin(look.yaw), c = Math.cos(look.yaw); friend.tent.wish = input.dressing;
    friend.step(dt, { x: s * input.z - c * input.x, z: c * input.z + s * input.x, night: day.night, run: input.run, jump: input.jump, crouch: input.crouch, action: input.action, extra: input.extra, trick: input.trick, back: input.z < -0.35 && Math.abs(input.x) < -1.8 * input.z });
    if (input.again) { friend.again(); input.again = false; }
    input.trick = input.tapped.jump = input.tapped.action = input.tapped.extra = input.tapped.crouch = null;
    const { place, move } = friend;

    // The friend
    const wet = friend.mode === "swim", rides = friend.mode === "ride", boards = ["hoist", "hop", "swing", "slide", "rapids", "lift", "mounts", "shreds"].includes(friend.mode), flung = friend.mode === "fling", sky = friend.toys.sky, seat = friend.mode === "swing" ? friend.toys.seats.find(({ by }) => by) : null;
    body.current.position.set(place.x, place.y - (wet || rides || boards ? 0 : SINKS) + (SINKS + BLADE) * friend.ice.worn, place.z);
    body.current.rotation.set(friend.tip, friend.heading, friend.bank - friend.lean, "YXZ");
    character.userData.snow360Rolls = friend.mode === "tumble" || Boolean(friend.rolls);
    if (friend.rolls) { // there and back: the move itself goes straight on, here it follows the hills and slides
      const { x, y, z, heading, tip, gone } = friend.rolls; body.current.rotation.set(tip, heading, friend.bank, "YXZ");
      body.current.position.set(x, y - SINKS, z).sub(v.set(0, 0, gone).applyQuaternion(body.current.quaternion));
    }
    if (flung) body.current.position.add(v.set(0, FLIGHT.middle, 0).sub(aim.set(0, FLIGHT.middle, 0).applyQuaternion(body.current.quaternion))); // it tumbles around its belly
    // Going round fast everything hangs outwards, not down: hair, ears and skirts stay where they are, also upside down.
    now.whirls = (now.whirls ?? 0) + ((seat && seat.spin !== null ? 1 : 0) - (now.whirls ?? 0)) * Math.min(1, dt * 4);
    if (now.whirls > 0.02) {
      const { swing } = friend.toys, spin = seat?.spin ?? 0, out = seat ? (spin * spin) / 9.87 : 0, angle = seat?.angle ?? 0;
      character.userData.snow360Pull = now.pull.set(Math.sin(swing.turn) * Math.sin(angle) * out, -1 - Math.cos(angle) * out, Math.cos(swing.turn) * Math.sin(angle) * out).clampLength(0, 1).lerp(v.set(0, -1, 0), 1 - now.whirls);
    } else character.userData.snow360Pull = null;
    if (rides && friend.rides.tilt) body.current.quaternion.premultiply(q.setFromEuler(sway.set(friend.rides.tilt[0], 0, friend.rides.tilt[1])));
    character.userData.snow360Above = ["climb", "ledge", "over"].includes(friend.mode) ? null : ABOVE.filter(({ block }) => Math.hypot(block.x - place.x, block.z - place.z) < 3 && block.bottom > place.y + 0.5).map(({ box }) => box);
    animator.setPose(move.name, move.id, { oneShot: move.once, timeScale: Math.max(0, move.speed), fadeSeconds: move.fade, startAt: move.startAt });
    animator.setSpeed(move.name, move.speed);
    animator.setArms(friend.hugs > 0 ? [...friend.arms, { name: HUGS.name, share: HUGS.share, weight: friend.hugs * friend.hugs * (3 - 2 * friend.hugs), over: true }] : friend.arms, friend.looks); // both arms stay round a big ball
    animator.update(dt); if ((friend.mode === "trick" && !likesMove(move.name, outfit)) || friend.arms.some(({ name, over }) => !over && !likesMove(name, outfit))) character.userData.snow360PawsBusy = 1; // puts away what it holds, to clap or tumble
    body.current.updateMatrixWorld(true);
    animator.swing(dt);
    for (const draw of draws.current) draw(dt, camera, place);
    if (now.count++ % 30 === 0) character.traverse((mesh) => { if (mesh.isMesh) mesh.castShadow = !mesh.userData.furShell && !mesh.material.transparent; });

    // Gifts and the snowball
    for (const thing of friend.things) {
      const object = thingRefs.current[thing.id];
      if (!object) continue;
      if (thing.r) {
        const last = (now.last[thing.id] ??= { x: thing.x, z: thing.z }), dx = thing.x - last.x, dz = thing.z - last.z, went = Math.hypot(dx, dz);
        if (went > 1e-6) object.quaternion.premultiply(q.setFromAxisAngle(v.set(dz / went, 0, -dx / went), went / thing.r));
        now.last[thing.id] = { x: thing.x, z: thing.z };
        object.position.set(thing.x, thing.y + thing.r * 0.94, thing.z); object.visible = thing.y > -20; if (thing.full) object.scale.setScalar(Math.max(1e-3, (thing.r / thing.full) * (thing.shown ?? 1))); // a small snowball grows
      } else {
        object.position.set(thing.x, thing.y + (thing.seat ? 0 : thing.size * 0.41 - 0.01), thing.z);
        object.quaternion.setFromAxisAngle(UP, thing.turn); if (thing.lies) object.quaternion.setFromEuler(sway.set(thing.lies[0], thing.turn, thing.lies[1], "YXZ")); // on the water slide
        if (thing.slides && thing.y < -20) { const k = friend.things.filter((one) => one.slides && one.y < -20).indexOf(thing); object.position.set(PEG.x, PEG.y + 0.29 * k, PEG.z); }
        if (thing.tilt) object.quaternion.premultiply(q.setFromEuler(sway.set(thing.tilt[0], 0, thing.tilt[1])));
        if (thing.hold > 0) { object.position.lerp(carriedPlace(character, paw), thing.hold); object.quaternion.slerp(seat?.spin != null || flung ? body.current.quaternion : q.setFromAxisAngle(UP, friend.heading), thing.hold); }
        if (thing.by) { // in the paws of the one that gets it, or on the way there
          const gets = friend.others.friends.find(({ id }) => id === thing.by);
          if (gets.body) { object.position.lerp(carriedPlace(gets.body, paw), thing.held); object.position.y += 0.05 * Math.sin(Math.PI * thing.held); object.quaternion.slerp(q.setFromAxisAngle(UP, gets.heading), thing.held); }
        }
        // A gift that opens: it wobbles, jumps up and is gone in a cloud of stars.
        const u = thing.opens ?? 0, pop = u < 0.55 ? 1 + 0.07 * Math.sin(u * 60) * u * 2 : Math.max(0, 1.25 - ((u - 0.55) / 0.45) ** 2 * 1.25); object.visible = u < 1 && !thing.sledge; object.scale.setScalar(Math.max(1e-3, (u ? pop : 1) * (thing.shown ?? 1)));
        if (u) object.position.y += 0.12 * Math.max(0, Math.sin(Math.min(1, u / 0.55) * Math.PI * 3)) * u;
      }
      // Into the water it falls with a splash; then rings go out from where it floats.
      const swims = Boolean(thing.drift) && thing.hold < 0.5, seen = (now.floats[thing.id] ??= { swims, since: 1 });
      if (swims && !seen.swims && !now.first) seen.fell = true;
      if (seen.fell && thing.y < POND.level) { seen.fell = false; now.splashes.push(thing); }
      seen.swims = swims;
    }

    // Prints, puffs and rings
    const { prints, furrows, puffs, rings, shade } = spots, ground = friend.floor(place.x, place.z, place.y), high = place.y - ground, inWater = rides || boards ? ground < POND.level - 0.1 : POND.level - place.y > 0.02 && ground < POND.level && place.y < POND.level;
    const puff = (x, y, z, wide, speed = 0.5) => { const a = Math.random() * 6.3, out = speed * (0.4 + Math.random()); puffs.userData.add({ x, y: y + 0.03, z, wide, life: 0.5 + Math.random() * 0.4, vx: Math.sin(a) * out, vz: Math.cos(a) * out, vy: 0.3 + Math.random() * 0.5 * speed, strong: (u) => 0.75 * (1 - u) ** 1.5, change: (p, u, t) => { p.x += p.vx * t; p.z += p.vz * t; p.vy -= 1.1 * t; p.y = Math.max(ground + 0.02, p.y + p.vy * t); p.wide += t * wide * 1.6; p.vx *= 1 - 2 * t; p.vz *= 1 - 2 * t; } }); };
    // How the snow leans there, so that prints and shadows lie on it; at the edge of a block they stay level.
    const lean = (x, z, y, r) => [[r, 0], [0, r]].map(([dx, dz]) => { const by = (friend.floor(x + dx, z + dz, y) - friend.floor(x - dx, z - dz, y)) / (2 * r); return Math.abs(by) < 0.7 ? by : 0; });
    const ring = (x, z, wide, life = 1.5) => rings.userData.add({ x, y: POND.level + 0.012, z, wide: wide * 0.3, life, strong: (u) => 0.7 * (1 - u), change: (p, u) => { p.wide = wide * (0.3 + u * 1.2); } });
    // Real snow only: no prints on the biscuit.
    const iced = (x, z) => { const bed = friend.toys.bed(x, z); return bed && bed.low <= place.y + BED.step; };
    const rug = (x, z) => { const [lx, lz] = inBlock(PICNIC, x, z); return Math.abs(lx) < PICNIC.w / 2 + 0.1 && Math.abs(lz) < PICNIC.d / 2 + 0.1; };
    const snowy = (x, z) => !rug(x, z) && !onJelly(JELLIES, x, z, place.y) && !iced(x, z) && !friend.ice.holds(x, z) && !BLOCKS.some((block) => { const [lx, lz] = block.seat ? inBlock(block, x, z) : [9, 9]; return Math.abs(lx) < block.w / 2 && Math.abs(lz) < block.d / 2 && place.y > block.top - 0.1; });
    const press = (x, z, print) => { if (snowy(x, z)) prints.userData.press({ x, y: friend.floor(x, z, place.y) + 0.006, z, slope: lean(x, z, place.y, 0.1), turn: friend.heading + (Math.random() - 0.5) * 0.08, ...print }); };
    const fs = Math.sin(friend.heading), fc = Math.cos(friend.heading), foot = (i, print) => { const sole = now.soles[i], [x, , z] = bones[i]; press(x + fc * sole.x + fs * sole.z, z - fs * sole.x + fc * sole.z, { kind: FOOT, mirrored: i === 0, ...print }); };
    if (now.of !== character) { now.of = character; now.bones = [...FEET, ...PAWS].map((name) => character.getObjectByName(name)); now.soles = null; now.shod = outfit?.shoes; }
    const bones = now.bones.map((bone) => bone.getWorldPosition(v).toArray());
    if (now.shod !== outfit?.shoes && friend.mode === "ground" && friend.speed < 0.05 && friend.since > 0.4) { now.shod = outfit?.shoes; now.soles = null; } // other shoes from the tent: other prints
    if (!now.soles && now.count > 2) { // what it stands on: bare soles or any shoes
      now.soles = measureSoles(character, FEET, body.current.position, friend.heading);
      const bare = !outfit?.shoes; prints.userData.paint({ outline: now.soles[1], pads: bare ? PADS_OF[friendId] ?? "paw" : null, bareHands: !outfit?.gloves });
    }
    const crawling = friend.posture === "crawl" && friend.mode === "ground";
    if (now.soles && ["ground", "land", "push"].includes(friend.mode)) bones.forEach(([x, by, z], i) => {
      const step = now.feet[i], up = by - place.y, hand = i > 1;
      if (hand && !crawling) { step.y = 1; step.down = true; return; }
      if (up > step.y + 0.004) step.down = false;
      else if (!step.down && up <= step.y && Math.abs(friend.going) > 0.08) {
        step.low = Math.min(step.low ?? 9, up);
        if (up < step.low + 0.012) {
          step.down = true;
          sounds.play("step", { on: inWater ? "water" : onJelly(JELLIES, x, z, place.y) ? "jelly" : rug(x, z) ? "cloth" : snowy(x, z) ? "snow" : "biscuit", strong: hand || crawling ? 0.5 : friend.going > 2.4 ? 1.1 : 0.8 });
          if (inWater) ring(x, z, 0.3, 1);
          else {
            if (hand) press(x, z, { kind: PAW, mirrored: i === 2 }); else foot(i, crawling ? { deep: 0.55 } : {});
            if (friend.going > 2.4) for (let k = 0; k < 3; k++) puff(x, ground, z, 0.06, 0.6);
          }
        }
      }
      step.low = (step.low ?? up) + 0.0004; step.y = up;
    });
    // Climbing is heard too: each paw that takes hold, the edge, and the way over it.
    const grip = (strong) => { const { block } = friend.wall, low = friend.floor(place.x, place.z, place.y); sounds.play("grip", { on: WALLS[block.kind], strong, high: (place.y - low) / Math.max(3, block.top - low), fast: Math.abs(friend.going) > 1.4 }); };
    if (friend.mode === "climb" && now.mode === "climb") { if (Math.abs(friend.going) > 0.05) for (const i of [2, 3]) if (takesHold(now.feet[i], bones[i][1] - place.y, Math.sign(friend.going))) grip(Math.abs(friend.going) > 1.4 ? 1.1 : 0.85); }
    else for (const i of [2, 3]) { const hand = now.feet[i]; hand.was = undefined; hand.reach = hand.back = 0; }
    if (friend.mode !== now.mode) {
      if (friend.wall && ((friend.mode === "climb" && now.mode !== "ledge") || friend.mode === "ledge")) grip(1);
      if (friend.mode === "over") sounds.play("heave", { who: friendId }); else if (now.mode === "over" && friend.mode === "ground") sounds.play("land", { strong: 0.4 });
      if (friend.mode === "land" && !inWater && now.soles) for (const i of [0, 1]) foot(i, { deep: 1.3 }); // both feet at once, deeper
      if (friend.mode === "stand" && (now.mode === "sit" || now.mode === "gesture") && !inWater) press(place.x + fs * 0.04, place.z + fc * 0.04, { kind: SEAT });
      now.mode = friend.mode;
    }
    for (const furrow of furrows) { const { x, z } = friend.things.find(({ id }) => id === furrow.name); furrow.userData.follow(x, z, MEADOW.ground); }
    if (friend.event && friend.event.at !== now.event) {
      now.event = friend.event.at; const jumps = friend.event.kind; sounds.play(jumps === "ripple" && (rides || boards) ? "plop" : jumps, { strong: jumps === "land" ? 0.8 : 1, who: friendId, other: friend.partner?.id });
      if (jumps === "yum" || jumps === "bite") now.sweet.push([jumps, { x: place.x, y: place.y - (friend.at ? 0.25 : 0), z: place.z, heading: friend.heading }]);
      const { x, z } = friend.climbs?.ring ?? place;
      if (["pat", "stack", "puff"].includes(jumps)) { const { x: mx, z: mz } = friend.snowman, base = MEADOW.ground(mx, mz), n = jumps === "puff" ? 34 : 16; for (let k = 0; k < n; k++) { const a = (k / n) * 6.3, r = 0.5 + 0.2 * Math.random(); puff(mx + Math.sin(a) * r, base + (jumps === "stack" ? 0.95 : jumps === "puff" ? 1.3 * Math.random() : 0.05), mz + Math.cos(a) * r, jumps === "puff" ? 0.16 : 0.09, 1.1); } }
      if (jumps === "deco" || jumps === "awake") now.sweet.push([jumps, friend.snowman]); if (jumps === "tada") now.sweet.push(["awake", friend.place]);
      if (["dive", "surface", "leap", "dolphin"].includes(jumps)) { const at = friend.dives ?? place; ring(at.x, at.z, 0.6); ring(at.x, at.z, 1.1, 1.9); }
      if (friend.event.kind === "splash") { for (let k = 0; k < 14; k++) puff(x, POND.level, z, 0.06, 1.3); ring(x, z, 0.6); ring(x, z, 1); }
      else if (friend.event.kind === "ripple") ring(x, z, 0.75);
      else if (!SWEET.has(friend.event.kind) && !boards) for (let k = 0; k < (friend.event.kind === "land" ? 12 : 6); k++) puff(x, ground, z, 0.09, 0.9);
    }
    for (const { x, z, size = 0.5 } of now.splashes.splice(0)) { sounds.play("splash", { strong: 0.5 }); for (let k = 0; k < 8; k++) puff(x, POND.level, z, 0.045, 1); ring(x, z, size); ring(x, z, size * 1.7); }
    if (rides && !inWater && Math.random() < dt * (4 + 9 * Math.min(4.5, friend.speed))) { const a = Math.random() * 6.3, r = friend.rides.wide, fast = Math.min(4.5, friend.speed); puff(place.x + Math.sin(a) * r, ground, place.z + Math.cos(a) * r, 0.05 + 0.02 * fast, 0.5 + 0.3 * fast); } // it blows the snow about
    if ((wet || rides) && inWater && (now.ripple += dt * (0.8 + Math.abs(friend.speed) * 2.4)) > 1) { now.ripple = 0; ring(place.x, place.z, 0.55, 1.9); }
    // Rolling on it throws up snow, and where its back comes down it leaves a soft dent.
    if (friend.mode === "tumble") { const { share } = friend.shows, dir = friend.tumbles?.way ?? 1; if (!inWater && !iced(place.x, place.z) && share > 0.2 && share < 0.85) { if (Math.random() < dt * (10 + 7 * friend.tumbles.fast)) { const a = (Math.random() - 0.5) * 0.7; puff(place.x + fc * a - fs * 0.15 * dir, ground, place.z - fs * a - fc * 0.15 * dir, 0.075 + 0.025 * Math.max(0, friend.tumbles.fast - 4), 0.5 + 0.22 * friend.tumbles.fast); } if (share > 0.42 && now.rolled !== friend.move.id) { now.rolled = friend.move.id; press(place.x, place.z, { kind: SEAT, deep: 0.8 }); } } }
    if (friend.mode === "push" && friend.speed > 0.1) { const { x, y, z, r } = friend.thing, strong = Math.min(1.4, 0.4 + 0.5 * weightOf(friend.thing)); if (Math.random() < dt * (6 + 5 * friend.speed)) puff(x + fs * r * 0.4, y, z + fc * r * 0.4, 0.05 * strong, 0.5 + 0.3 * friend.speed * strong); }
    // A soft shadow under everything that moves; the friend's shows where it will come down.
    const soft = (x, y, z, wide, strong, slope = lean(x, z, y, 0.3)) => shade.userData.add({ x, y: y + 0.012, z, slope, wide, life: 1e-4, strong: () => strong, age: -dt - 1e-3 });
    // Most of them stand still: how the ground lies under them is looked up again only when they moved, and now and then.
    const lies = (one, x, z, y) => { let own = now.lies.get(one); if (!own || own.x !== x || own.z !== z || own.y !== y || now.count > own.until) now.lies.set(one, own = { x, z, y, floor: friend.floor(x, z, y), until: now.count + 40 + now.count % 7 }); return own; };
    const rests = (own, x, y, z, wide, strong) => { if (own.at !== y) { own.at = y; own.slope = lean(x, z, y, 0.3); } soft(x, y, z, wide, strong, own.slope); };
    // Two who hug or leap for a high five leave their places for a moment: the shadow goes along.
    const stands = (body, at) => { if (friend.mode !== "pair" || !body) return at; const { x, z } = body.getObjectByName("Bone_000").getWorldPosition(paw); return { x, z }; };
    if (friend.dives) { const { x, y, z } = friend.dives, low = bare(x, z), up = Math.max(0, y - low - 0.4); if (low < POND.level - 0.3) soft(x, low + 0.03, z, 0.5 + 0.1 * up, 0.55 / (1 + 0.7 * up)); }
    else if (!inWater && !rides && !boards) { const { x, z } = friend.rolls ?? stands(character, place); soft(x, friend.rolls?.y ?? ground, z, 0.55 + 0.12 * high, 1 / (1 + 1.2 * high)); }
    for (const f of friend.others.friends) { const { x, z } = stands(f === friend.partner ? f.body : null, f), own = lies(f, f.x, f.z, f.y), wide = f.on ? 0.3 : 0.55, strong = f.on ? 0.4 : 1; if (x === f.x && z === f.z) rests(own, x, own.floor, z, wide, strong); else soft(x, own.floor, z, wide, strong); }
    for (const thing of friend.things) if (thing.opens !== 1 && !thing.on && !thing.play && !(thing.held > 0.5)) { // a ring that hovers shows how high
      const own = lies(thing, thing.x, thing.z, thing.y), low = thing.drift ? own.floor : thing.y;
      if (!thing.drift || (thing.seat && low > POND.level)) rests(own, thing.x, low, thing.z, (thing.r ?? thing.wide ?? thing.size) * 1.15, (1 - thing.hold) * (thing.sledge ? 0.75 : 1) * (thing.shown ?? 1) / (1 + 1.4 * Math.max(0, thing.y - low)));
    }
    for (const mesh of [...Object.values(spots).flat(), ...before]) mesh.userData.update(dt);
    // What goes on is heard for as long as it goes on.
    const ride0 = friend.rapids;
    const rolls = friend.mode === "push" ? friend.speed / 2 : friend.mode === "tumble" ? 0.35 + friend.tumbles.fast / 6 : Math.max(0, ...friend.things.map(({ roll }) => (roll ? Math.hypot(roll.x, roll.z) / 4 : 0)));
    sounds.follow(dt, { under: UNDER.value, glide: friend.mode === "glide" ? 0.55 + 0.12 * friend.speed : friend.mode === "air" && friend.rise < -3 ? 0.4 : friend.mode === "swing" ? (seat.spin === null ? 0.09 : 0.06) * friend.speed : flung ? 1 : 0, slide: friend.mode === "slide" ? 0.25 + friend.speed / 7 : friend.mode === "shreds" && !friend.board.flies ? 0.3 + friend.speed / 6 : 0, roll: rolls, sledge: friend.pulls ? friend.pulls.fast / 3 : 0, water: inWater && (wet || rides) ? 0.2 + friend.speed / 2 : 0, ice: friend.mode === "skate" || friend.mode === "whirl" ? Math.min(1, friend.speed / 4) : 0, rapids: ride0 && !ride0.out ? 0.35 + friend.speed / 10 : 0, falls: 1 / (1 + (Math.max(0, Math.hypot(place.x - FALLS.x, place.z - FALLS.z) - 1.5) / 4) ** 2), night: day.night });
    if (seat) {
      const side = Math.cos(seat.phase) > 0, power = friend.toys.power(); if (side !== now.side) { now.side = side; if (power < 0.5) sounds.play("creak", { strong: 0.6 + seat.much }); }
      if ((seat.rounds ?? 0) !== now.rounds) { if (now.rounds !== undefined) sounds.play("whirl", { strong: power, round: seat.rounds }); now.rounds = seat.rounds ?? 0; }
    } else now.rounds = undefined;
    const has = friend.carries?.id ?? null; if (has !== now.has) { if (!now.first && friend.mode !== "give") sounds.play(has ? "pick" : "put"); now.has = has; }

    // Hearts, stars and confetti
    const rise = (mesh, x, y, z, { wide = 0.05, up = 0.6, out = 0.5, life = 1.4, falls = 0, spins = 0 }) => { const a = Math.random() * 6.3, far = out * Math.random(), sway = Math.random() * 6; mesh.userData.add({ x, y, z, wide: wide * (0.7 + 0.6 * Math.random()), turn: spins ? a : (Math.random() - 0.5) * 0.5, life: life * (0.7 + 0.6 * Math.random()), vx: Math.sin(a) * far, vz: Math.cos(a) * far, vy: up * (0.6 + 0.8 * Math.random()), strong: (u) => Math.min(1, u * 9, (1 - u) * 4), change: (p, u, t) => { p.x += (p.vx + 0.12 * Math.sin(sway + u * 9)) * t; p.z += p.vz * t; p.vy -= falls * t; p.vy = Math.max(-0.75, p.vy); p.y += p.vy * t; if (spins) { p.turn += spins * t; p.long = p.wide * (0.25 + 0.75 * Math.abs(Math.cos(sway + u * 14))); } } }); };
    const love = (f, n, more) => { for (let k = 0; k < n; k++) rise(spots.hearts, f.x + (Math.random() - 0.5) * 0.4, f.y + 1.2 + Math.random() * 0.4, f.z + (Math.random() - 0.5) * 0.4, { wide: 0.075, up: 0.45, out: 0.35, ...more }); };
    // On the ice: every push is heard, bends throw up a little snow, and when it freezes it tinkles and glitters.
    const { ice } = friend; if (ice.strokes !== now.strokes) { if (now.strokes !== undefined) sounds.play("skate", { strong: 0.6 + friend.speed / 6 }); now.strokes = ice.strokes; }
    if (friend.mode === "skate" && friend.speed > 1.6 && Math.random() < dt * 60 * Math.max(0, Math.abs(friend.lean) - 0.1)) puff(place.x - fs * 0.1, place.y, place.z - fc * 0.1, 0.035, 0.5 + 0.2 * friend.speed);
    if (friend.mode === "whirl" && Math.random() < dt * 26) { const a = Math.random() * 6.3; rise(spots.stars, place.x + 0.45 * Math.sin(a), place.y + 0.1 + 1.1 * Math.random(), place.z + 0.45 * Math.cos(a), { wide: 0.05, up: 0.5, out: 0.5, life: 0.8 }); }
    if (ice.r > 0.05 && ice.r < ice.full * 0.99 && ice.r > (now.froze ?? 9)) { if (!now.freezes) { now.freezes = true; sounds.play("freeze", { strong: 1 / (1 + Math.max(0, Math.hypot(place.x - ice.x, place.z - ice.z) - 6) * 0.2) }); } if (Math.random() < dt * 40) { const a = Math.random() * 6.3, x = ice.x + ice.r * Math.sin(a), z = ice.z + ice.r * Math.cos(a); if (ice.holds(ice.x + (x - ice.x) * 0.95, ice.z + (z - ice.z) * 0.95)) rise(spots.stars, x, ice.level + 0.05, z, { wide: 0.055, up: 0.4, out: 0.3, life: 0.9 }); } } else if (ice.r < 0.05) now.freezes = false; now.froze = ice.r;
    for (const f of friend.others.friends) if (f.mode === "paddle" && Math.random() < dt * 2.6) ring(f.x, f.z, 0.5, 1.7);
    for (const { kind, friend: f, thing } of friend.others.events.splice(0)) {
      const near = 1 / (1 + Math.max(0, Math.hypot(f.x - place.x, f.z - place.z) - 2) * 0.35); if (kind === "splash") { now.splashes.push({ x: f.x, z: f.z }); continue; } if (kind === "ripple") { sounds.play("ripple", { strong: near }); for (let k = 0; k < 16; k++) puff(f.x, f.y + 0.4 + 0.8 * Math.random(), f.z, 0.035, 1.5); continue; } // it shakes the water off
      if (kind !== "open") sounds.play(kind, { who: f.id, strong: near });
      if (kind === "love") love(f, 7);
      if (kind === "glad") { love(f, 5); if (friend.shows || now.met > 0) love({ ...place, y: place.y - (friend.at ? 0.25 : 0) }, 3); }
      if (kind === "yum" || kind === "bite") now.sweet.push([kind, f]);
      if (kind === "hop") for (let k = 0; k < 6; k++) puff(f.x, f.y, f.z, 0.07, 0.8);
      if (kind === "open") now.opens = { thing, f };
    }
    if (friend.mode === "tumble" && iced(place.x, place.z) && Math.random() < dt * 18) { const wide = (Math.random() - 0.5) * 0.8; rise(spots.stars, place.x + fc * wide, place.y + 0.15, place.z - fs * wide, { wide: 0.05, up: 0.7, out: 0.6, life: 0.6, falls: 1.2 }); } // on the slides there is no snow: little stars
    if (friend.flip && Math.random() < dt * 34) { const a = friend.flip.share * 6.3 + (Math.random() < 0.5 ? 0 : Math.PI), wide = 0.62 * Math.cos(a) * (friend.flip.edge ? 0 : 1); rise(spots.stars, place.x + fs * wide + fc * (Math.random() - 0.5) * 0.7, place.y + FLIGHT.middle + 0.62 * Math.sin(a), place.z + fc * wide - fs * (Math.random() - 0.5) * 0.7, { wide: 0.05, up: 0.35, out: 0.5, life: 0.6, falls: 1 }); } // stars fly off its head and feet
    const waves = friend.arms.at(-1); // little stars at the waving paw, so that the wave shows from behind too
    if (waves?.name === "Wave_Hello" && !waves.over && waves.weight > 0.6 && Math.random() < dt * 9) { const paw = character.getObjectByName("Bone_016"); if (paw) { paw.getWorldPosition(v); rise(spots.stars, v.x, v.y + 0.08, v.z, { wide: 0.045, up: 0.55, out: 0.5, life: 0.6 }); } }
    // Hearts rise for as long as they hug; where paw meets paw there are stars.
    if (friend.mode === "pair") {
      const { partner: f, shows: { trick, share } } = friend, { meets, parts } = PAIRS[trick], x = (place.x + f.x) / 2, z = (place.z + f.z) / 2;
      if (parts && share > meets && share < parts + 0.04 && (now.warm = (now.warm ?? 0) + dt * 5) > 1) { now.warm = 0; rise(spots.hearts, x + (Math.random() - 0.5) * 0.7, place.y + 1.2 + 0.35 * Math.random(), z + (Math.random() - 0.5) * 0.7, { wide: 0.085, up: 0.42, out: 0.2, life: 1.7 }); }
      if (!parts && share >= meets && now.five !== friend.move.id) { now.five = friend.move.id; for (let k = 0; k < 16; k++) rise(spots.stars, x, place.y + 0.9, z, { wide: 0.06, up: 0.9, out: 1.5, life: 0.75, falls: 1.6 }); }
    }
    if (now.opens?.thing.opens >= 0.55) { const { thing: { x, y, z }, f } = now.opens; now.opens = null; sounds.play("open"); for (let k = 0; k < 22; k++) rise(spots.stars, x, y + 0.25, z, { wide: 0.07, up: 1.5, out: 1.1, life: 0.9, falls: 2.2 }); love(f, 9, { life: 1.8 }); }
    for (const [kind, f] of now.sweet.splice(0)) { // crumbs fall, and it was good
      if (kind === "wears") { for (let k = 0; k < 9; k++) { const a = Math.random() * 6.3; rise(k % 3 ? spots.stars : spots.hearts, f.x + 0.42 * Math.sin(a), f.y + 0.3 + 0.9 * Math.random(), f.z + 0.42 * Math.cos(a), { wide: 0.05, up: 0.5, out: 0.5, life: 1 }); } sounds.play("wears"); continue; }
      if (kind === "deco" || kind === "awake") { for (let k = 0; k < (kind === "deco" ? 12 : 26); k++) { const a = Math.random() * 6.3; rise(k % 3 ? spots.stars : spots.hearts, f.x + 0.6 * Math.sin(a), f.y + 0.6 + 1.2 * Math.random(), f.z + 0.6 * Math.cos(a), { wide: 0.07, up: 0.6, out: 0.8, life: 1.3 }); } if (kind === "awake") now.party = 2.6; continue; }
      if (kind === "yum") love(f, 6); else for (let k = 0; k < 6; k++) rise(spots.crumbs, f.x + Math.sin(f.heading) * 0.36, f.y + 0.52, f.z + Math.cos(f.heading) * 0.36, { wide: 0.014, up: 0.35, out: 0.4, life: 0.55, falls: 3.4 });
    }
    const { star } = friend.toys; // the star over the highest jelly
    if (star.on && star.away && !now.star) { sounds.play("star"); for (let k = 0; k < 30; k++) rise(spots.stars, star.on.x, star.on.top + 1.1, star.on.z, { wide: 0.085, up: 1.3, out: 1.8, life: 1.3, falls: 1.4 }); love(friend.place, 6); } now.star = star.away;
    // Hyper speed: sparks fly off the rainbow wheel, and behind whoever flies. A star that is caught bursts into little ones.
    const sparks = seat?.spin != null ? 34 * friend.toys.power() : flung ? 40 : friend.soars ? 9 : 0;
    if ((now.sparks = (now.sparks ?? 0) + dt * sparks) > 1) { now.sparks %= 1; const wide = (Math.random() - 0.5) * 0.7; rise(spots.stars, place.x + fc * wide, place.y + (flung ? 0.5 : 0.2), place.z - fs * wide, { wide: 0.06, up: 0.15, out: 0.5, life: 0.7, falls: 0.8 }); }
    if (sky.caught !== now.caught) {
      if (sky.caught) { const all = sky.caught === sky.stars.length, { x, y, z } = sky.stars.find(({ caught }) => caught === sky.caught); sounds.play("catch", { round: sky.caught }); for (let k = 0; k < 18; k++) rise(spots.stars, x, y, z, { wide: 0.075, up: 0.8, out: 1.9, life: 0.8, falls: 1.4 }); if (all) { sounds.play("party"); now.party = 3.2; love(place, 9, { life: 1.8 }); } }
      now.caught = sky.caught;
    }
    // Trick stars: they fly up around the friend, one more for every trick in a row; ten of them, and it rains stars.
    const { tricks } = friend; now.trick ??= tricks.last?.id ?? 0; now.sprees ??= tricks.sprees;
    if (tricks.last && tricks.last.id !== now.trick) {
      now.trick = tricks.last.id; const { stars: won, combo } = tricks.last; sounds.play("trick", { round: combo }); for (let k = 0; k < 5 + 4 * won; k++) { const a = Math.random() * 6.3; rise(spots.stars, place.x + 0.4 * Math.sin(a), place.y + 0.4 + 0.7 * Math.random(), place.z + 0.4 * Math.cos(a), { wide: 0.05 + 0.012 * won, up: 1.1, out: 1.3, life: 1, falls: 1.3 }); }
      const spree = tricks.sprees !== now.sprees; now.sprees = tricks.sprees; if (spree) { now.shower = 2.8; sounds.play("star", { late: 0.18 }); } onTrick?.({ ...tricks.last, total: tricks.total, spree });
    }
    if (now.shower > 0) { now.shower -= dt; for (let k = 0; k < 2; k++) if (Math.random() < dt * 22) { const a = Math.random() * 6.3, r = 2.4 * Math.sqrt(Math.random()); rise(spots.stars, place.x + Math.sin(a) * r, place.y + 2.6 + Math.random(), place.z + Math.cos(a) * r, { wide: 0.085, up: 0, out: 0.25, life: 2.2, falls: 1.5 }); } }
    const flight = sky.open && (friend.soars || sky.caught) ? `${sky.caught}/${sky.stars.length}` : null; if (flight !== now.flight) { now.flight = flight; onStars?.(flight ? { caught: sky.caught, of: sky.stars.length } : null); }
    const { given, of } = friend.gifts;
    if (`${given}/${of}` !== now.gifts) { if (now.gifts && of && given === of) now.party = 3.2; now.gifts = `${given}/${of}`; onGifts?.({ given, of }); }
    // Paws that clap are heard, and who dances together gets a tune with notes in the air.
    const all = [{ of: "me", at: place, y: place.y - (friend.mode === "gesture" ? 0.25 : 0), heading: friend.heading, move: friend.arms.at(-1) ?? move, share: friend.shows?.share ?? 0 }, ...friend.others.friends.map((f) => ({ of: f.id, at: f, y: f.y - (f.seated ? 0.25 : 0), heading: f.heading, move: f.move, share: f.mode === "along" ? f.since / 4 : 0 }))];
    const dancers = all.filter((one) => DANCES.has(one.move.name) && (one.of === "me" || one.at.mode === "along")), together = dancers.length > 1;
    if (together && !now.dances) sounds.play("dance", { from: friend.shows?.share ?? 0 });
    now.dances = together;
    if (together && (now.tunes += dt * 2.2 * dancers.length) > 1) { now.tunes = 0; const { at, y } = dancers[Math.floor(Math.random() * dancers.length)], side = Math.random() * 6.3; rise(spots.notes[Math.floor(Math.random() * 2)], at.x + 0.42 * Math.sin(side), y + 1.25 + 0.3 * Math.random(), at.z + 0.42 * Math.cos(side), { wide: 0.115, up: 0.42, out: 0.25, life: 1.7 }); }
    for (const { of, at, y, heading, move: { name, id }, share } of all) {
      if (!CLAPPING.has(name)) continue;
      const last = now.paws[of]?.id === id ? now.paws[of].share : share; now.paws[of] = { id, share };
      if (CLAPS.some((when) => last < when && share >= when)) { sounds.play("clap", { strong: 1 / (1 + 0.3 * Math.hypot(at.x - place.x, at.z - place.z)) }); const goes = of === "me" && friend.arms.length > 0; for (let k = 0; k < (goes ? 6 : 2); k++) { const side = goes ? (k % 2 ? 0.46 : -0.46) : 0, ahead = goes ? 0.2 : 0.44; rise(spots.stars, at.x + ahead * Math.sin(heading) + side * Math.cos(heading), y + (goes ? 0.75 : 0.6), at.z + ahead * Math.cos(heading) - side * Math.sin(heading), { wide: goes ? 0.055 : 0.045, up: goes ? 0.9 : 0.5, out: 0.7, life: goes ? 0.65 : 0.5 }); } } // on the way they fly out on both sides: from behind the paws are hidden
    }
    if (now.party > 0) { now.party -= dt; for (const mesh of spots.paper) if (Math.random() < dt * 14) { const a = Math.random() * 6.3, r = 2.6 * Math.sqrt(Math.random()); rise(mesh, place.x + Math.sin(a) * r, place.y + 3 + Math.random(), place.z + Math.cos(a) * r, { wide: 0.045, up: 0, out: 0.3, life: 4.5, falls: 0.9, spins: 4 }); } }
    if (friend.mode === "slide" && Math.random() < dt * 5 * friend.speed) puff(place.x, place.y, place.z, 0.05, 0.6);
    if (friend.mode === "pull" && friend.speed > 0.6 && Math.random() < dt * 5 * friend.speed) { const { x, y, z, turn } = friend.pulls; puff(x - Math.sin(turn) * 0.5, y, z - Math.cos(turn) * 0.5, 0.045, 0.3 + 0.2 * friend.speed); }

    // The camera: behind the friend, unless somebody turns it
    look.rest += dt;
    const { focus } = friend, crawls = friend.posture === "crawl" && friend.mode === "ground", turned = THREE.MathUtils.euclideanModulo(friend.heading - look.yaw + Math.PI, 2 * Math.PI) - Math.PI;
    // Round and round on the winding slide it circles only half as fast as the friend: calm, and behind it again at both ends.
    const winds = friend.toys.bed(place.x, place.z), round = winds?.p.coil && Math.abs(winds.y - place.y) < 0.9 ? Math.atan2(place.x - winds.on.x, place.z - winds.on.z) : null;
    if (round !== null && now.round != null && look.rest > 0.6) look.yaw += 0.5 * Math.atan2(Math.sin(round - now.round), Math.cos(round - now.round));
    now.round = round;
    // Down the water slide it rides along, close behind.
    const ride = friend.rapids, shreds = friend.board.on > 0, along = shreds ? friend.board.turn : ride ? ride.heading ?? friend.heading : friend.lift ? friend.heading : null; /* on the snowboard it stands sideways */ now.ride = (now.ride ?? 0) + ((ride ? 1 : 0) - (now.ride ?? 0)) * (1 - Math.exp(-dt * 2)); now.lean = (now.lean ?? 0) + ((ride && !ride.out ? ride.lean : 0) - (now.lean ?? 0)) * (1 - Math.exp(-dt * 5));
    if (along !== null && look.rest > (shreds ? 0.3 : 0.9)) look.yaw += Math.atan2(Math.sin(along - look.yaw), Math.cos(along - look.yaw)) * (1 - Math.exp(-dt * (shreds ? 2.4 : ride ? 3.2 : 1)));
    if (along === null && round === null && look.rest > 1.4 && Math.abs(friend.going) > 0.1 && Math.abs(turned) < 2.3 && friend.mode !== "over") look.yaw += turned * Math.min(1, dt * (friend.mode === "glide" ? 1.3 : 0.8));
    // Playing ball: from behind, a little from the side of the paw with the ball, so that the ball, its way and the goal or the hoop are all in the picture. At tennis straight from behind and from above, so that left is left: the whole court, the cloud over the net and the friend below.
    const game = friend.sports.game ?? friend.tennis.game, rally = game && game === friend.tennis.game, aims = game && (rally ? friend.tennis.court : game.kind === "kick" ? friend.sports.goal : friend.sports.hoop); now.game = (now.game ?? 0) + ((game ? 1 : 0) - (now.game ?? 0)) * (1 - Math.exp(-dt * 2)); now.rally = (now.rally ?? 0) + ((rally ? 1 : 0) - (now.rally ?? 0)) * (1 - Math.exp(-dt * 2));
    if (aims) { (now.aims ??= new THREE.Vector3()).set(aims.x, 0, aims.z); if (look.rest > 0.6) { const to = Math.atan2(aims.x - place.x, aims.z - place.z) + Math.min(0.74, 0.32 + 0.4 * camera.aspect), turns = (rally ? aims.turn + Math.PI : to) - look.yaw; look.yaw += Math.atan2(Math.sin(turns), Math.cos(turns)) * (1 - Math.exp(-dt * (rally ? 4 : 2.6))); } }
    // Under a low roof it looks along the way, from behind or from in front.
    let under = crawls;
    for (let d = 0.4; d < now.far && !under; d += 0.3) under = passage(now.at.x - Math.sin(look.yaw) * d, now.at.z - Math.cos(look.yaw) * d, place.y);
    now.low += ((under ? 1 : 0) - now.low) * (1 - Math.exp(-dt * 4));
    if (crawls) look.yaw += (Math.abs(turned) < 1.8 ? turned : turned - Math.sign(turned) * Math.PI) * Math.min(1, dt * 3);
    // Doing something together: both of them come into the picture, seen a little from the side.
    const mate = friend.partner ?? (friend.shows && friend.mode !== "tumble" && !friend.flip && !friend.arms.length && friend.others.company(place)); /* whoever rolls or walks on is followed */ now.met = mate ? 0.8 : (now.met ?? 0) - dt;
    if (mate) {
      const axis = Math.atan2(mate.x - place.x, mate.z - place.z), off = THREE.MathUtils.euclideanModulo(look.yaw - axis + Math.PI, 2 * Math.PI) - Math.PI, aside = off > 0.4 ? THREE.MathUtils.clamp(off, 1.38, 2) : -THREE.MathUtils.clamp(-off, 1.38, 2); // from the side, so that both faces show
      if (look.rest > 1) look.yaw += (aside - off) * Math.min(1, dt * 2.6);
      if (now.meet < 0.02) now.mate.set(mate.x, 0, mate.z); else now.mate.lerp(v.set(mate.x, 0, mate.z), Math.min(1, dt * 3));
    }
    now.meet += ((mate ? 1 : 0) - now.meet) * (1 - Math.exp(-dt * 2.4)); now.pair = (now.pair ?? 0) + ((friend.partner ? 1 : 0) - (now.pair ?? 0)) * (1 - Math.exp(-dt * 1.8));
    aim.set(focus.x, focus.y + THREE.MathUtils.lerp(friend.dives ? 0.68 : friend.mode === "swim" ? 1.15 : ["stand", "carry"].includes(friend.posture) ? 1.0 : 0.8, 0.66, now.low), focus.z);
    // At hyper speed the whole wheel shows, from the side and from where it is; high in the sky it looks down on the meadow a little.
    const wheel = seat && seat.spin !== null && !seat.slows, { swing } = friend.toys, high0 = place.y - ground; now.wheel = (now.wheel ?? 0) + ((wheel ? 1 : 0) - (now.wheel ?? 0)) * (1 - Math.exp(-dt * (wheel ? 1.5 : 2.6)));
    now.sky = (now.sky ?? 0) + ((friend.soars ? THREE.MathUtils.smoothstep(high0, 1.2, 5) : 0) - (now.sky ?? 0)) * (1 - Math.exp(-dt * 1.8));
    if (wheel && look.rest > 1) { const to = swing.turn + swing.side - look.yaw; look.yaw += Math.atan2(Math.sin(to), Math.cos(to)) * Math.min(1, dt * 1.7); } // on the side without trees
    if (flung && look.rest > 1) look.yaw += turned * Math.min(1, dt * 1.6);
    aim.x += (swing.x + Math.cos(swing.turn) * (seat?.along ?? 0) - aim.x) * now.wheel; aim.z += (swing.z - Math.sin(swing.turn) * (seat?.along ?? 0) - aim.z) * now.wheel; aim.y += (swing.y + swing.high - aim.y) * now.wheel;
    aim.x += (now.mate.x - focus.x) * 0.42 * now.meet; aim.z += (now.mate.z - focus.z) * 0.42 * now.meet;
    if (now.game > 0.001 && now.aims) { const far = Math.hypot(now.aims.x - focus.x, now.aims.z - focus.z) || 1, on = ((now.game - now.rally) * Math.min(1.5, 0.26 * far)) / far; aim.x += (now.aims.x - focus.x) * on; aim.z += (now.aims.z - focus.z) * on; aim.y += (game?.kind === "kick" ? 0.15 : 0.62) * (now.game - now.rally);
      if (now.rally > 0.001) { const { court } = friend.tennis, own = court.of(focus), p = court.at(own.ahead - 1.5 + 0.25 * (3.2 - own.ahead), 0.55 * own.side); aim.x += (p.x - focus.x) * now.rally; aim.z += (p.z - focus.z) * now.rally; aim.y -= 0.5 * now.rally; } }
    if (now.first) now.at.copy(aim); else { const k = 1 - Math.exp(-dt * 9); now.at.x += (aim.x - now.at.x) * k; now.at.z += (aim.z - now.at.z) * k; now.at.y += (aim.y - now.at.y) * (1 - Math.exp(-dt * (aim.y < now.at.y - 0.25 || flung ? 12 : 6))); } // falls with the friend
    // Held upright, a phone shows little to the sides: farther away, and a wider view.
    const slim = THREE.MathUtils.clamp((1 - camera.aspect) / 0.54, 0, 1), far = Math.max(look.far * (1 - 0.14 * now.meet - 0.16 * now.pair), 3.4 * now.low) * (1 + (0.22 + 0.4 * now.meet) * slim) + now.wheel * Math.max(0, 7.2 + 4 * slim - look.far) + 1.3 * now.sky + (1.1 + (1.7 + 2.6 * slim) * now.rally) * now.game, fov = 42 + 8 * slim + 7 * now.sky + now.ride * (3 + 1.1 * Math.max(0, friend.speed));
    if (Math.abs(camera.fov - fov) > 0.01) { camera.fov = fov; camera.updateProjectionMatrix(); }
    const back = v, low = Math.min(now.at.y, aim.y), spot = (d) => [now.at.x + back.x * d, low + back.y * d, now.at.z + back.z * d];
    const towards = (pitch) => { back.set(-Math.sin(look.yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(look.yaw) * Math.cos(pitch)); };
    /** How far back the camera can go before it meets something, and what that is. */
    const room = (pitch) => {
      towards(pitch);
      for (let d = 0.6; d <= far; d += 0.2) { const wall = inside(...spot(d), Math.min(0.45, 0.06 + 0.12 * d)); if (wall) return [Math.max(1.1, d - 0.2), wall]; } // farther back it keeps more room, so that no wall slides into the picture
      return [far];
    };
    // Something high close behind the friend: the camera looks over it from above.
    const own = THREE.MathUtils.lerp(look.pitch, Math.min(look.pitch, 0.07), now.low) + 0.16 * now.sky + 0.1 * now.ride + 0.24 * now.rally, enough = Math.min(far, 3.1);
    let lift = 0;
    if (!under && room(own)[0] < enough) { let best = 0; for (const more of [0.2, 0.4, 0.6, 0.8, 1]) { const [there] = room(Math.min(1.3, own + more)); if (there > best + 0.3) { best = there; lift = more; } if (there >= enough) break; } }
    now.lift = now.first ? lift : now.lift + (lift - now.lift) * (1 - Math.exp(-dt * (lift > now.lift ? friend.mode === "air" || friend.mode === "glide" ? 7 : 5 : 2)));
    let [free, wall] = room(Math.min(1.3, own + now.lift));
    if (["waffle", "cafe", "tower"].includes(wall?.kind)) free = Math.max(free, Math.min(far, 3.2)); // the hill is looked through where it would hide the friend
    now.far = now.first ? free : now.far + (free - now.far) * (1 - Math.exp(-dt * (free < now.far ? 14 : 3)));
    camera.position.copy(now.at).addScaledVector(back, now.far);
    camera.position.y = Math.max(camera.position.y, Math.max(MEADOW.ground(camera.position.x, camera.position.z), POND.level) + 0.25);
    // It goes under with whoever dives, stays between the ground and the surface, and comes up again with them.
    const deep = friend.dives ? POND.level - friend.dives.y : 0; now.sunk = friend.mode === "dive" && (now.sunk ? deep > 0.42 : deep > 0.8); now.wet = now.first ? 0 : THREE.MathUtils.clamp((now.wet ?? 0) + (now.sunk ? dt * 3.4 : -dt * 4.2), 0, 1);
    if (now.wet > 0) {
      const top = POND.level - 0.16, own = Math.min(look.pitch * 0.75, 0.9), span = Math.min(far, 4.6), y0 = Math.min(now.at.y, top - 0.1);
      let pitch = Math.min(own, Math.asin(THREE.MathUtils.clamp((top - y0) / span, -0.9, 0.9))), free = span; towards(pitch);
      for (let d = 0.5; d <= span; d += 0.15) if (bare(now.at.x + back.x * d, now.at.z + back.z * d) > y0 + back.y * d - 0.24) { free = Math.max(0.9, d - 0.15); break; }
      now.dry = now.wet < 0.02 || now.dry === undefined ? free : now.dry + (free - now.dry) * (1 - Math.exp(-dt * (free < now.dry ? 12 : 3)));
      const k = THREE.MathUtils.smoothstep(now.wet, 0, 1); aim.copy(now.at).addScaledVector(back, now.dry); aim.y = Math.min(y0 + back.y * now.dry, top); camera.position.lerp(aim, k);
      const gap = camera.position.y - POND.level; if (Math.abs(gap) < 0.11) camera.position.y = POND.level + (k > 0.5 ? -0.11 : 0.11); // never half in and half out
    } else now.dry = undefined;
    UNDER.value = camera.position.y < POND.level && (shore(camera.position.x, camera.position.z) < 1.05 || pooled(camera.position.x, camera.position.z) < 0.1) ? 1 : 0; paintHaze(get().scene, day.night);
    camera.lookAt(now.at); if (Math.abs(now.lean) > 0.002) camera.rotateZ(0.16 * now.lean); camera.updateMatrixWorld(); v.copy(now.at).applyMatrix4(camera.matrixWorldInverse); FRIEND_IN_VIEW.value.set(v.x, v.y, v.z, place.y);
    // In the tent the camera stands before the door and shows the whole friend, beside the wardrobe.
    const { tent } = friend, room0 = input.dressing?.room ?? null; now.studio = now.first && tent.open ? 1 : (now.studio ?? 0) + ((tent.open || friend.mode === "tada" ? 1 : 0) - (now.studio ?? 0)) * (1 - Math.exp(-dt * 4.5));
    if (now.studio > 0.002) {
      const { width, height } = get().size, k = THREE.MathUtils.smoothstep(now.studio, 0, 0.96), a = tent.turn - friend.heading, up = 0.09, tall = (now.tall ??= new THREE.Box3().setFromObject(character).getSize(v).y), outline = room0 && character.userData.snow360Outline;
      const shot = frameFriend({ vw: width, vh: height, room: room0, tanV: Math.tan(THREE.MathUtils.degToRad(19)), stored: Math.max(0.5, Math.min(1.5, tall)), outline: outline?.map(([x, y, z]) => [x, y, -z]), dir: { x: -Math.sin(a) * Math.cos(up), y: Math.sin(up), z: -Math.cos(a) * Math.cos(up) } });
      if (now.shot && tent.open) glide(now.shot, shot, dt); else if (tent.open) now.shot = shot;
      if (now.shot) {
        STUDIO_RING.at = { x: place.x, y: place.y - SINKS, z: place.z, tall: Math.max(0.5, Math.min(1.5, tall)), ready: k };
        const { middle, distance, turn, rise } = now.shot, from = tent.turn + turn, far = distance * (input.dressing?.zoom ?? 1), high = place.y - SINKS + middle; look.yaw = tent.turn + Math.PI; look.pitch = 0.12; look.rest = 0.5;
        camera.position.lerp(v.set(place.x + Math.sin(from) * Math.cos(rise) * far, high + Math.sin(rise) * far, place.z + Math.cos(from) * Math.cos(rise) * far), k); camera.lookAt(v.set(place.x, high, place.z).lerp(now.at, 1 - k));
        camera.fov = THREE.MathUtils.lerp(camera.fov, 38, k); slideView(camera, now.shot, width, height, k); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
      }
    } else if (now.shot) { now.shot = null; camera.clearViewOffset(); camera.updateProjectionMatrix(); }
    if (now.dressing !== tent.open) { now.dressing = tent.open; onDressing?.(tent.open); }
    input.sun?.position.set(place.x - 5, place.y + 11, place.z - 6); input.sun?.target.position.set(place.x, place.y, place.z); input.sun?.target.updateMatrixWorld();
    now.first = false;

    // 1: somebody is there to do things with; 2: and has its paws free for a hug.
    const near = friend.carries || !["ground", "sit", "trick", "tumble", "gesture", "pair"].includes(friend.mode) ? 0 : friend.partner || friend.others.partner(place) ? 2 : friend.others.company(place) ? 1 : 0; if (near !== now.near) { now.near = near; onNear?.(near); }
    const { label = null, kind } = friend.offer ?? {}, offer = label && `${kind} ${label}`;
    if (offer !== now.offer) { now.offer = offer; onOffer?.(label && { label, kind }); }
    if (friend.board.gone !== now.away) { now.away = friend.board.gone; if (now.away) onAway?.(); }
    const next = friend.mode === "swim" && !friend.carries && friend.speed > 1.7 ? "Leap" : { spring: "Glide", air: "Glide", glide: "Let go", fling: "Wheee!", dive: "Up", leap: "Wheee!", tennis: "Hit" }[friend.mode] ?? "Jump"; // what the jump button does now
    const { score } = friend.tennis, match = friend.tennis.game ? `${score.own}:${score.cloud}` : null; if (match !== now.match) { now.match = match; onScore?.(match && { ...score }); }
    const extra = friend.extra?.label ?? null; if (extra !== now.extra) { now.extra = extra; onExtra?.(extra); }
    const dips = friend.dips, swims = friend.mode === "swim" || Boolean(friend.dives), does = `${dips} ${swims}`; if (does !== now.dips) { now.dips = does; onDips?.({ does: dips, swims }); }
    if (next !== now.next) { now.next = next; onNext?.(next); }
  });

  return <>
    <group ref={body}>
      <primitive object={character} dispose={null} />
      <Snow360SkinnedWardrobe character={character} characterId={friendId} outfit={outfit} />
    </group>
    <Snow360MeadowToys friend={friend} character={character} draws={draws} />
    <Snow360MeadowTreats friend={friend} character={character} draws={draws} day={day} />
    <Snow360MeadowSnowman friend={friend} draws={draws} />
    <Snow360MeadowTent friend={friend} day={day} draws={draws} />
    <Snow360MeadowBoard friend={friend} draws={draws} />
    <Snow360MeadowGoals friend={friend} character={character} sounds={sounds} draws={draws} mobile={mobile} />
    <Snow360MeadowTennis friend={friend} character={character} sounds={sounds} draws={draws} mobile={mobile} />
    <Snow360MeadowIce friend={friend} friendId={friendId} character={character} bones={FEET} soles={solesNow} day={day} draws={draws} />
    <Snow360MeadowWaters friend={friend} sounds={sounds} draws={draws} mobile={mobile} />
    <Snow360MeadowDeep friend={friend} sounds={sounds} draws={draws} mobile={mobile} />
    <Snow360MeadowLamps day={day} draws={draws} mobile={mobile} />
    {friend.others.friends.map((f) => <Suspense key={f.id} fallback={null}><Snow360MeadowNeighbour f={f} furs={outfit?.furs} mobile={mobile} draws={draws} onHere={comes} /></Suspense>)}
    {friend.things.filter(({ sledge }) => !sledge).map((thing) => thing.play ? <group key={thing.id} ref={(object) => { thingRefs.current[thing.id] = object; }} /> : thing.r
      ? <Ball key={thing.id} thing={thing} ref={(object) => { thingRefs.current[thing.id] = object; }} />
      : thing.seat ? <Ring key={thing.id} thing={thing} ref={(object) => { thingRefs.current[thing.id] = object; }} />
      : <group key={thing.id} ref={(object) => { thingRefs.current[thing.id] = object; }}>{thing.tea ? <Tea thing={thing} draws={draws} /> : <Gift thing={thing} />}</group>)}
    {[...Object.values(spots).flat(), ...before].map((mesh) => <primitive key={mesh.uuid} object={mesh} dispose={null} />)}
  </>;
}

/** The way through the tunnel: who looks along it sees the friend at its other end. */
function passage(x, z, y) {
  const [lx, lz] = inBlock(TUNNEL, x, z);
  return y < 0.5 && Math.abs(lx) < 0.5 && Math.abs(lz) < TUNNEL.d / 2;
}

/** What the camera would be in, if it were there: a block or the snow. Trees do not count: they are looked through. */
function inside(x, y, z, room) {
  if (MEADOW.ground(x, z) > y - 0.15) return true;
  return BLOCKS.find((block) => within(block, x, y, z, room));
}
function within(block, x, y, z, room) {
  const [lx, lz] = inBlock(block, x, z), high = Math.min(room, 0.15);
  return y < block.top + high && y > block.bottom - high && Math.abs(lx) < block.w / 2 + room && Math.abs(lz) < block.d / 2 + room;
}
