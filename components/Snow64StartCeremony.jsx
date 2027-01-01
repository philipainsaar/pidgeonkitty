"use client";

import { useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { useSnowModel, SnowGLBInstances, SnowGLBVisual } from "./snow64VisualModels";
import { useSnow64Texture } from "./snow64VisualMaterials";
import { resolveSnow360Rider } from "./snow360RiderConfig";
import useSnow360Character from "./useSnow360Character";
import { STUDIO_MOMENTS, WELCOME_MOMENTS, createFriendMoments, likesMove } from "./snow360FriendMoments";
import { frameFriend, glide, slideView, standing } from "./snow360StudioFrame";
import { STUDIO_RING } from "./snow360StudioRing.js";
import { WARDROBE_SLOTS } from "./snow360WardrobeCatalog";
import Snow360SkinnedWardrobe, { preloadSnow360Outfit } from "./Snow360SkinnedWardrobe";
import { readSnow360BrowserOutfit } from "./snow360Wardrobe";

const FRONT_REVEAL = 1.15;
const WALK_END = 2.18;
const MOUNT_END = 3.18;
const INTRO_END = 3.86;
const clamp01 = v => Math.max(0, Math.min(1, v));
const ease = v => { const p = clamp01(v); return p * p * (3 - 2 * p); };
const lerp = THREE.MathUtils.lerp;

// Style Studio camera directions (from the character toward the camera).
// The distance is computed per frame so the whole character always fits.
const STUDIO_VIEW_DIRS = Object.freeze({
  front: new THREE.Vector3(1.05, 1.16, -4.0).normalize(),
  side: new THREE.Vector3(4.75, 1.08, 0).normalize(),
  back: new THREE.Vector3(.65, 1.13, 4.05).normalize(),
  mirror: new THREE.Vector3(1.3, 1.05, -4.35).normalize(),
});

function findWaveBone(root) {
  let best = null, score = -1;
  root.traverse(o => {
    if (!o.isBone) return;
    const n = o.name.toLowerCase().replace(/[^a-z0-9]/g, "");
    const s = (/wing|arm|shoulder/.test(n) ? 6 : 0)
      + (/right|wingr|armr/.test(n) ? 2 : 0)
      + (/hand|wrist/.test(n) ? 1 : 0);
    if (s > score) { score = s; best = o; }
  });
  return score >= 6 ? best : null;
}

// V92: Intro-only Sundae Dream trees. The center riding lane stays clear,
// and all eight trees sit on terrain inside the upper-bank skyline boundary.
// Their PBR GLBs are already shared by Snow64ModelProvider. No new assets.
const INTRO_TREE_LAYOUT = Object.freeze([
  { id: "left-near", side: -1, variant: 0, x: -14.9, z: 7.4, height: 7.0, yaw: .15 },
  { id: "left-mid", side: -1, variant: 2, x: -15.8, z: 16.2, height: 8.0, yaw: .13 },
  { id: "left-back", side: -1, variant: 3, x: -17.0, z: 24.0, height: 7.7, yaw: .12 },
  { id: "left-far", side: -1, variant: 1, x: -18.2, z: 30.3, height: 7.0, yaw: .10 },
  { id: "right-near", side: 1, variant: 1, x: 14.7, z: 9.0, height: 7.2, yaw: -.15 },
  { id: "right-mid", side: 1, variant: 3, x: 15.8, z: 17.9, height: 8.1, yaw: -.12 },
  { id: "right-back", side: 1, variant: 0, x: 17.1, z: 25.0, height: 7.7, yaw: -.11 },
  { id: "right-far", side: 1, variant: 2, x: 18.3, z: 30.5, height: 6.8, yaw: -.10 },
]);

// The portrait mobile camera has a much narrower horizontal field of view.
// Visually bring intro-only trees inward; the actual gameplay forests stay put.
const introTreeX = (tree, mobile) => tree.x * (mobile ? .57 : 1);

function IntroTreeSnow({ trees, groundY, mobile }) {
  const map = useSnow64Texture("snowGround");
  const mesh = useRef(null);
  const obj = useMemo(() => new THREE.Object3D(), []);
  const normal = useMemo(() => new THREE.Vector3(), []);
  const up = useMemo(() => new THREE.Vector3(0, 1, 0), []);

  useLayoutEffect(() => {
    if (!map || !mesh.current) return;
    for (let i = 0; i < trees.length; i++) {
      const tree = trees[i];
      const x = introTreeX(tree, mobile), z = tree.z;
      const step = .4;
      const sx = (groundY(x + step, z) - groundY(x - step, z)) / (2 * step);
      const sz = (groundY(x, z + step) - groundY(x, z - step)) / (2 * step);
      const h = tree.height * (mobile ? .94 : 1);
      const radiusY = h * .041;
      normal.set(-sx, 1, -sz).normalize();
      obj.position.set(x, groundY(x, z) - radiusY * .66, z);
      obj.quaternion.setFromUnitVectors(up, normal);
      obj.scale.set(h * .16, radiusY, h * .14);
      obj.updateMatrix();
      mesh.current.setMatrixAt(i, obj.matrix);
    }
    mesh.current.instanceMatrix.needsUpdate = true;
  }, [trees, groundY, mobile, map, obj, normal, up]);

  if (!map || !trees.length) return null;
  return <instancedMesh ref={mesh} args={[null, null, trees.length]}
    castShadow={false} receiveShadow={false} frustumCulled={false}>
    <sphereGeometry args={[1, 16, 10]} />
    <meshBasicMaterial map={map} color="#fffdfc" fog toneMapped={false} />
  </instancedMesh>;
}

function IntroSundaeTrees({ groundY, mobile }) {
  // Hooks must run in this fixed order even while GLBs are still loading.
  const lavender = useSnowModel("treeLavender");
  const mint = useSnowModel("treeMint");
  const peach = useSnowModel("treePeach");
  const pink = useSnowModel("treePink");
  const models = [lavender, mint, peach, pink];
  const trees = useMemo(
    () => INTRO_TREE_LAYOUT.filter(tree => !!models[tree.variant]),
    [lavender, mint, peach, pink]
  );

  return <group name="SNOW360 V92 · Intro Sundae Tree Avenue">
    <IntroTreeSnow trees={trees} groundY={groundY} mobile={mobile} />
    {models.map((asset, variant) => {
      if (!asset) return null;
      const items = trees.filter(tree => tree.variant === variant);
      if (!items.length) return null;
      const modelHeight = Math.max(.0001, asset.size[1]);
      const width = asset.size[0] / modelHeight;
      const depth = asset.size[2] / modelHeight;
      return <SnowGLBInstances key={variant} asset={asset} type="introSundaeTree"
        items={items}
        pose={tree => {
          const height = tree.height * (mobile ? .94 : 1);
          return {
            position: [introTreeX(tree, mobile), groundY(introTreeX(tree, mobile), tree.z) - height * .075, tree.z],
            // The pink GLB has the opposite modeled front: compensate 180°.
            rotation: [0, tree.yaw + (variant === 3 ? Math.PI : 0), 0],
            dimensions: [height * width, height, height * depth],
          };
        }}
      />;
    })}
  </group>;
}

export default function Snow64StartCeremony({ riderId="alien-cat", mobile, phase, onComplete, groundY, styleStudio=null, visible=true }) {
  // Style Studio passes the live (or last saved) outfit; otherwise read it.
  // A new outfit or character is prepared in the background: the current one stays on until it is ready.
  const wanted = useDeferredValue(JSON.stringify(styleStudio?.outfit || readSnow360BrowserOutfit()));
  const outfit = useMemo(() => JSON.parse(wanted), [wanted]);
  const profile=resolveSnow360Rider(riderId, outfit.character);
  if (profile.wardrobe) preloadSnow360Outfit(outfit);
  const { character, animations, animator } = useSnow360Character(profile, mobile);
  const clips=useMemo(()=>Object.fromEntries(animations.map(c=>[c.name,c])),[animations]);
  const waveBone = useMemo(() => findWaveBone(character), [character]);
  const root = useRef(), rider = useRef(), board = useRef(), dust = useRef();
  const previousPhase = useRef(null), elapsed = useRef(0), finished = useRef(false);
  const studioBlend=useRef(0), studioSpin=useRef(0);
  const asset = useSnowModel("snowboard"), { camera } = useThree();
  // Rest-pose bounds of the character with room for clothes (unscaled), for Style Studio framing.
  const characterBounds = useMemo(() => {
    const frame = character.userData.snow360Frame; // from tools/character/split_friends.mjs
    return frame ? new THREE.Box3(new THREE.Vector3(...frame.min), new THREE.Vector3(...frame.max)) : new THREE.Box3().setFromObject(character);
  }, [character]);
  const studioCam = useMemo(() => new THREE.Vector3(), []), studioAim = useMemo(() => new THREE.Vector3(), []);
  const studioShot = useRef(null);
  const aim = useMemo(() => new THREE.Vector3(), []), goal = useMemo(() => new THREE.Vector3(), []);
  // How far a roll has taken the friend from its place: the camera goes along.
  const hips = useMemo(() => character.getObjectByName("Bone_000"), [character]);
  const hipsAt = useMemo(() => new THREE.Vector3(), []), along = useMemo(() => new THREE.Vector3(), []);
  const matchingGameCamera = useMemo(() => new THREE.Vector3(), []), gameAim = useMemo(() => new THREE.Vector3(), []);

  useEffect(() => {
    animator.reset();
    return () => {animator.dispose();previousPhase.current = null;};
  }, [animator]);
  // The hill rises behind the friend: in a headstand or a roll, ears, hats and capes lie on that snow.
  useEffect(() => {
    character.userData.snow360Ground = (x, z) => groundY(x, z) - .013 * profile.scale; // as deep as the feet stand
    return () => { delete character.userData.snow360Ground; };
  }, [character, groundY, profile]);
  const animate = (name, speed = 1, id = 0, fade = .18) => {
    animator.setPose(name,id?`${name}:${id}`:name,{oneShot:name==="SnowboardRemount",timeScale:speed,fadeSeconds:fade});
    animator.setSpeed(name,speed);
  };

  // What the friend does by itself on the welcome screen and in Style Studio.
  const wearing = useRef(outfit);
  wearing.current = outfit;
  const moments = useMemo(() => {
    const seconds = name => likesMove(name, wearing.current) ? clips[name]?.duration : undefined;
    return profile.wardrobe ? {
      welcome: createFriendMoments(seconds, WELCOME_MOMENTS), studio: createFriendMoments(seconds, STUDIO_MOMENTS),
    } : null;
  }, [clips, profile]);
  useEffect(() => {
    if (!moments) return undefined;
    const wake = () => { moments.welcome.wake(); moments.studio.wake(); };
    const names = ["pointermove", "pointerdown", "keydown", "wheel"];
    for (const name of names) window.addEventListener(name, wake, { passive: true });
    return () => { for (const name of names) window.removeEventListener(name, wake); };
  }, [moments]);
  // A twirl for every new piece, a wave from a new friend.
  const shownOutfit = useRef(outfit);
  useEffect(() => {
    const before = shownOutfit.current;
    shownOutfit.current = outfit;
    if (!styleStudio?.open || !moments) return;
    if (before.character !== outfit.character) moments.studio.play("Wave_Hello");
    else if (WARDROBE_SLOTS.some(slot => outfit[slot] && outfit[slot] !== before[slot])) moments.studio.play("Happy_Twirl");
  }, [outfit]); // only when the clothes on the friend change
  useEffect(() => { if (styleStudio?.saves) moments?.welcome.play("Giggle"); }, [styleStudio?.saves]);

  useFrame(({ clock, size }, delta) => {
    const dt = Math.min(.05, Math.max(0, delta));
    if (previousPhase.current !== phase) {
      previousPhase.current = phase;
      elapsed.current = 0;
      finished.current = false;
      if (phase === "ready") { animator.reset(); }
    }

    const playing = phase === "intro";
    const inStudio = !!styleStudio?.open && !playing;
    studioBlend.current = THREE.MathUtils.damp(studioBlend.current,inStudio?1:0,5.2,dt);
    studioSpin.current = THREE.MathUtils.damp(studioSpin.current,inStudio?(styleStudio.yaw||0):0,7,dt);
    if (playing) elapsed.current = Math.min(INTRO_END, elapsed.current + dt);
    const t = playing ? elapsed.current : 0;
    const walkP = ease((t - .74) / (WALK_END - .74));
    const mountP = ease((t - WALK_END) / (MOUNT_END - WALK_END));
    const z = lerp(1.80, 0, walkP);
    const y = groundY(0, z);

    const waveName=clips[profile.wave] ? profile.wave : "SnowboardIdle";
    const own = moments && !playing && visible
      && (!inStudio ? moments.welcome : styleStudio.animation === "Idle_Breathe" && styleStudio.playing ? moments.studio : null);
    if (own) {
      const speed = inStudio ? styleStudio.speed || 1 : 1;
      const { move, id, fade } = own.update(dt * speed);
      animate(move, speed, id, fade);
    }
    else if (inStudio) animate(clips[styleStudio.animation] ? styleStudio.animation
      : clips.Idle_Breathe ? "Idle_Breathe" : "SnowboardIdle", styleStudio.speed||1);
    else if (!playing || t < .95) animate(waveName, .9);
    else if (t < WALK_END) animate(clips.Walk && !profile.plush ? "Walk" : "Run", .9); // the friends hurry to their board
    else if(t < MOUNT_END) animate("SnowboardRemount",clips.SnowboardRemount.duration/(MOUNT_END-WALK_END));
    else animate("SnowboardCruise");
    animator.update(inStudio && !styleStudio.playing ? 0 : dt);
    if (waveBone && !clips[profile.wave]) {
      const waveAmount = playing ? 1 - ease((t - .45) / .60) : 1;
      waveBone.rotation.x += waveAmount * (.22 + .15 * Math.sin(clock.elapsedTime * 5.5));
      waveBone.rotation.z += waveAmount * (.25 + .31 * Math.sin(clock.elapsedTime * 5.5));
    }

    if (root.current) root.current.position.set(0, y + .12, z);
    if (rider.current) {
      rider.current.rotation.y = (profile.plush ? lerp(Math.PI,Math.PI/2,mountP) : Math.PI/2)
        + studioSpin.current * studioBlend.current;
      rider.current.position.x = profile.offsetX*mountP;
      rider.current.position.y = profile.plush
        ? lerp(-.12-.013*profile.scale,profile.bindingHeight,mountP)
        : lerp(.10, profile.bindingHeight, mountP) + (!playing ? .026 * Math.sin(clock.elapsedTime * 2.3) : 0);
    }
    animator.swing(inStudio && !styleStudio.playing ? 0 : dt);
    if (hips && !playing) {
      hips.getWorldPosition(hipsAt);
      const away = Math.hypot(hipsAt.x, hipsAt.z - z), part = Math.max(0, away - .3) / Math.max(.001, away);
      const x = hipsAt.x * part, back = (hipsAt.z - z) * part;
      hipsAt.set(x, groundY(x, z + back) - y, back);
    } else hipsAt.set(0, 0, 0);
    along.lerp(hipsAt, 1 - Math.exp(-7 * dt));
    if (board.current) {
      // Style Studio is a dressing room: the board stays out of the shot.
      board.current.visible = studioBlend.current < .5;
      board.current.position.set(lerp(.80, 0, mountP), lerp(1.16, .04, mountP), .09 * (1 - mountP));
      board.current.rotation.set(lerp(Math.PI / 2, 0, mountP), 0, lerp(-.14, 0, mountP));
    }
    if (dust.current) {
      dust.current.visible = playing && t >= WALK_END && t <= MOUNT_END;
      dust.current.position.set(0, y + .1, z + .16);
      dust.current.scale.setScalar(.60 + .60 * Math.sin(Math.PI * mountP));
    }

    const startGround = groundY(0, 0);
    const readyAz = -Math.PI;
    const frontAz = readyAz + .74;
    // A wider, slightly lower establishing shot showcases the uphill valley
    // while fitting the enlarged Alien Cat and the decorated side trees.
    const readyRadius = mobile ? 9.4 : 8.6;
    const reveal = ease(t / FRONT_REVEAL);
    const returnP = ease((t - 2.05) / (INTRO_END - 2.05));
    const orbitAz = lerp(readyAz, frontAz, reveal);
    const orbitRadius = lerp(readyRadius, mobile ? 8.0 : 7.3, reveal);

    // V92: look farther UP the hill without sliding the camera toward it.
    // The separate aim and camera Z keep Alien Cat visible in the foreground,
    // and let the castle, snowbanks and intro-only ice-cream trees frame it.
    const centerX = lerp(.30, .10, mountP);
    aim.set(
      centerX,
      y + lerp(mobile ? 1.45 : 1.95, 1.14, mountP),
      z + lerp(mobile ? 6.2 : 4.8, .35, mountP),
    );
    goal.set(
      playing ? centerX + Math.sin(orbitAz) * orbitRadius : 0,
      y + lerp(mobile ? 1.24 : 1.18, mobile ? 1.80 : 1.86, reveal),
      z + Math.cos(orbitAz) * orbitRadius - .75,
    );

    matchingGameCamera.set(mobile ? -.25 : -3.0, startGround + (mobile ? 2.65 : 2.25), mobile ? 7.6 : 5.6);
    goal.lerp(matchingGameCamera, returnP);
    gameAim.set(0, startGround + 1.14, -1.30);
    aim.lerp(gameAim, returnP);

    // Cinematic welcome-to-wardrobe camera dolly: same scene, same character.
    // Frame the whole character (feet to antenna/hood) in the room the panel leaves free.
    const studioFov = mobile ? 43 : 38;
    if (studioBlend.current > .0001) {
      const s = profile.scale;
      const vw = Math.max(1, size.width), vh = Math.max(1, size.height);
      const tanV = Math.tan(THREE.MathUtils.degToRad(studioFov / 2));
      const room = styleStudio?.room || null;
      const dir = STUDIO_VIEW_DIRS[styleStudio?.view] || STUDIO_VIEW_DIRS.front;
      const outline = character.userData.snow360Outline;
      const wantedShot = frameFriend({ vw, vh, room, tanV, dir, size: s,
        stored: Math.max(.5, (characterBounds.max.y - characterBounds.min.y) * s),
        outline: room && outline?.map(([x, y, z]) => [x * s, y * s, -z * s]) }); // the friend stands with its face to -z
      // Opening the clothes or a taller hat lets the camera glide; a turned phone or another view is right at once.
      const layout = `${vw}x${vh} ${styleStudio?.view}`;
      const shot = studioShot.current;
      if (shot?.layout === layout && studioBlend.current > .02) glide(shot, wantedShot, dt);
      else studioShot.current = { ...wantedShot, layout };
      const { middle, distance } = studioShot.current;
      // Rider group sits at the ground; local Y bounds are scaled by profile.scale.
      studioAim.set(0, y + .12 + (-.12 - .013 * s) + characterBounds.min.y * s + middle, z);
      studioCam.copy(standing(dir, studioShot.current)).multiplyScalar(distance * Math.max(.7, Math.min(1.7, styleStudio?.zoom || 1))).add(studioAim);
      STUDIO_RING.at = { x: studioAim.x, y: studioAim.y - middle, z: studioAim.z, tall: (characterBounds.max.y - characterBounds.min.y) * s, ready: studioBlend.current };
      goal.lerp(studioCam, studioBlend.current);
      aim.lerp(studioAim, studioBlend.current);
    }
    goal.addScaledVector(along, 1 - walkP);
    aim.addScaledVector(along, 1 - walkP);
    camera.position.copy(goal);
    camera.lookAt(aim);
    camera.fov = lerp(lerp(mobile ? 55 : 50, mobile ? 43 : 42, returnP),
      studioFov, studioBlend.current);
    slideView(camera, studioShot.current, size.width, size.height, studioBlend.current > .0001 ? studioBlend.current : 0);
    camera.updateProjectionMatrix();

    if (playing && t >= INTRO_END && !finished.current) {
      finished.current = true;
      onComplete();
    }
  });

  return <>
    <IntroSundaeTrees groundY={groundY} mobile={mobile} />
    <group ref={root}>
      <group ref={rider}>
        <primitive object={character} dispose={null} scale={profile.scale} />
        {profile.wardrobe && <Snow360SkinnedWardrobe character={character}
          characterId={profile.id} outfit={outfit}/>}
      </group>
      <group ref={board}>
        {asset ? <SnowGLBVisual asset={asset} type="snowboard" dimensions={[.74, .25, 2.43]} />
          : <mesh><boxGeometry args={[.74, .10, 2.43]} /><meshStandardMaterial color="#f7b8d9" roughness={.54} /></mesh>}
      </group>
    </group>
    <group ref={dust} visible={false}>
      <mesh scale={[.28, .13, .23]}><sphereGeometry args={[1, 8, 6]} />
        <meshBasicMaterial color="#f9ffff" transparent opacity={.48} depthWrite={false} /></mesh>
    </group>
  </>;
}
