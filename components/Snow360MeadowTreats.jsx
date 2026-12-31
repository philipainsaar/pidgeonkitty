"use client";

import { useCallback, useEffect, useMemo, useRef } from "react";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { BIG_CUP, BLOCKS, PICNIC, PLACES, TABLE, TEAS, inBlock } from "./snow360Meadow";
import { createSignStory } from "./snow360SignStory";
import { CELL, GRID, cellOf, createCupFace, paintFaces } from "./snow360CupFaces";
import { FRIEND_IN_VIEW, GONE, lookThrough } from "./snow360LookThrough";
import { MOVES } from "./snow360Spares";
import { carriedPlace } from "./snow360OpenMoves";
import { macaron, tint } from "./Snow360MeadowJellies";
import { drawn, icing, useSnowMaterial, waffle, wrap } from "./Snow360MeadowScenery";

const UP = new THREE.Vector3(0, 1, 0), PI = Math.PI;
/** Many small coloured shapes as one. */
const together = (parts) => mergeGeometries(parts.map((part) => { const flat = part.index ? part.toNonIndexed() : part; for (const name of Object.keys(flat.attributes)) if (!["position", "normal", "color"].includes(name)) flat.deleteAttribute(name); return flat; }));
const box = (w, h, d, r, x, y, z, colour) => tint(new RoundedBoxGeometry(w, h, d, 4, r).translate(x, y, z), colour);
const ball = (r, x, y, z, colour, flat = 1) => tint(new THREE.SphereGeometry(r, 18, 12).scale(1, flat, 1).translate(x, y, z), colour);
const turned = (line, colour, n = 40, smooth = 0) => tint(new THREE.LatheGeometry(smooth ? new THREE.SplineCurve(line.map(([x, y]) => new THREE.Vector2(x, y))).getPoints(smooth) : line.map(([x, y]) => new THREE.Vector2(x, y)), n), colour);
const pipe = (points, r, colour, n = 40) => tint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), n, r, 10), colour);
const disposeAll = (list) => () => { for (const one of list) { one?.map?.dispose(); one?.bumpMap?.dispose(); one?.dispose(); } };

/** A small strawberry: body, seeds and leaves. */
function strawberry(r, x, y, z, { red = "#ff4f6d", seeds = 14 } = {}) {
  const parts = [turned([[0, -1.15], [0.3, -0.98], [0.62, -0.55], [0.88, 0], [0.92, 0.35], [0.72, 0.68], [0.3, 0.8], [0, 0.8]].map(([a, b]) => [a * r, b * r]), red, 22, 16)];
  for (let i = 0; i < seeds; i++) { const v = -0.75 + 1.25 * ((i + 0.5) / seeds), a = i * 2.4, out = 0.95 * Math.sqrt(Math.max(0.05, 1 - ((v - 0.25) / 1.35) ** 2)) * 0.94; parts.push(tint(new THREE.SphereGeometry(r * 0.07, 6, 5).scale(1, 1.5, 1).translate(out * r * Math.sin(a), v * r, out * r * Math.cos(a)), "#ffe59a")); }
  for (let i = 0; i < 6; i++) { const a = (i / 6) * PI * 2; parts.push(tint(new THREE.SphereGeometry(r * 0.32, 10, 7).scale(0.55, 0.22, 1.35).translate(0, 0, r * 0.4).rotateX(0.32).rotateY(a).translate(0, r * 0.84, 0), i % 2 ? "#6cc47c" : "#84d490")); }
  parts.push(tint(new THREE.CapsuleGeometry(r * 0.07, r * 0.3, 4, 8).translate(0, r * 1.05, 0), "#6cc47c"));
  return parts.map((part) => part.translate(x, y, z));
}

/** All the faces for the cups on one picture; the cups share it. */
const prints = { picture: null, users: 0 };
/** Where a face is on a cup: [width, height, radius of the cup there, height of its middle, how much wider the cup gets per metre up]. */
const ON_GLASS = [0.284, 0.142, 0.1145, 0.016, 0.123], ON_ROOF = [1.02, 0.51, 0.472, 0.6, 0.116];
/** The print on a cup: a kaomoji that moves, and changes into another one (snow360CupFaces.js). `thing`: the cup, if one can take it along. */
function CupFace({ turn, on, thing, draws, position }) {
  const made = useMemo(() => {
    const [wide, high, r, y, lean] = on, shape = new THREE.PlaneGeometry(wide, high, 32, 4), at = shape.attributes.position;
    for (let i = 0; i < at.count; i++) { const up = at.getY(i), a = at.getX(i) / r, far = r + lean * up; at.setXYZ(i, far * Math.sin(a), y + up, far * Math.cos(a)); }
    shape.computeVertexNormals(); prints.picture ??= drawn(CELL[0] * GRID[0], CELL[1] * GRID[1], paintFaces);
    const uniforms = { uCell: { value: new THREE.Vector2() }, uPop: { value: new THREE.Vector3(1, 1, 0) } }, hides = !thing; // the one on the roof is looked through like its house
    const material = new THREE.MeshStandardMaterial({ map: prints.picture, transparent: true, depthWrite: false, roughness: 0.4 });
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms, hides ? { uFriend: FRIEND_IN_VIEW } : {});
      shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>\nuniform vec2 uCell; uniform vec3 uPop;${hides ? GONE : ""}`)
        .replace("#include <clipping_planes_fragment>", `#include <clipping_planes_fragment>\n${hides ? "if (gone(-vViewPosition, 1.5)) discard;" : ""}`)
        .replace("#include <map_fragment>", `{ vec2 at = (vMapUv - 0.5) * vec2(2.0, 1.0); float c = cos(uPop.z), s = sin(uPop.z); at = vec2(c * at.x + s * at.y, c * at.y - s * at.x) / (uPop.xy * vec2(2.0, 1.0));
          vec4 ink = texture2D(map, (uCell + 0.5 + clamp(at, -0.49, 0.49)) / vec2(${GRID[0]}.0, ${GRID[1]}.0), -0.9); vec2 off = step(abs(at), vec2(0.49));
          diffuseColor.rgb *= ink.rgb; diffuseColor.a *= clamp((ink.a - 0.03) / 0.95, 0.0, 1.0) * off.x * off.y; }`);
    };
    material.customProgramCacheKey = () => `snow360-cup-face${hides ? "-roof" : ""}`;
    return { shape, material, uniforms, step: createCupFace(turn) };
  }, [turn, on, thing]);
  useEffect(() => { prints.users++; return () => { if (!--prints.users) prints.picture.dispose(); }; }, []);
  useEffect(() => () => { made.shape.dispose(); made.material.dispose(); }, [made]);
  useEffect(() => { const draw = (dt) => { const { face, beat, tall, wide, tilt } = made.step(dt, thing), [column, row] = cellOf(face, beat); made.uniforms.uCell.value.set(column, GRID[1] - 1 - row); made.uniforms.uPop.value.set(wide, tall, tilt); }; draw(0); draws.current.add(draw); return () => { draws.current.delete(draw); }; }, [draws, made, thing]);
  return <mesh geometry={made.shape} material={made.material} position={position} renderOrder={3} />;
}

const STRAW = 0.02;
/** A cup of bubble tea with a face, a dome of cream and a thick straw that leans to whoever carries it. What is left in it shows. */
export function Tea({ thing, draws }) {
  const inside = useRef(null), solid = useRef(null), glass = useRef(null), look = TEAS.find(({ tea }) => tea === thing.tea);
  const made = useMemo(() => {
    const low = 0.096, high = 0.128, tall = 0.26, foot = -0.129, at = (u) => low + (high - low) * u;
    const parts = [turned([[high + 0.004, 0], [high + 0.012, 0.006], [high + 0.012, 0.02], [high - 0.004, 0.024]].map(([a, b]) => [a, b + foot + tall - 0.006]), "#ffffff", 36)];
    parts.push(tint(new THREE.CylinderGeometry(STRAW, STRAW, 0.4, 14, 1, true).rotateX(-0.2).translate(0, foot + 0.255, -0.018), look.dots));
    for (let i = 0; i < 32; i++) { const a = (i + (i % 2) * 0.12) * (PI / 16), y = i % 2 ? 0.024 : 0.049 + 0.004 * Math.sin(i * 2.3), r = at(y / tall) - 0.0185; parts.push(ball(0.0168, r * Math.sin(a), foot + y, r * Math.cos(a), "#6b4148")); } // the pearls, close behind the glass
    for (let i = 0; i < 14; i++) { const a = i * 2.4, r = 0.062 * Math.sqrt((i + 0.4) / 14); parts.push(ball(0.0168, r * Math.sin(a), foot + 0.036 + 0.01 * Math.sin(i * 1.9), r * Math.cos(a), "#6b4148")); } // and between them, for when the tea is gone
    const full = tall * 0.86, tea = [turned([[0, 0], [at(0) - 0.006, 0], [at(0.86) - 0.006, full]], look.milk, 36), turned([[at(0.86) - 0.006, full - 0.001], [at(0.86) - 0.006, full], [0, full]], look.cream, 36), turned([[at(0.86) - 0.0055, full - 0.03], [at(0.86) - 0.0055, full]], look.cream, 36)];
    const glass = [turned([[0, 0], [low - 0.01, 0], [low, 0.01], [high, tall]], "#ffffff", 40), turned([[high, tall], [high * 0.98, tall + 0.03], [high * 0.8, tall + 0.075], [high * 0.45, tall + 0.1], [0.028, tall + 0.106]], "#ffffff", 40)];
    const cloud = turned([[high * 0.86, 0], [high * 0.9, 0.018], [high * 0.62, 0.04], [high * 0.66, 0.052], [high * 0.34, 0.075], [0, 0.084]].map(([a, b]) => [a, b + foot + tall - 0.012]), look.cream, 28, 18); parts.push(cloud);
    const pour = together(tea), rest = pour.attributes.position.array.slice(), wide = (y) => low + ((high - low) * y) / tall - 0.006;
    /** So much tea is left. It gets narrower on its way down, as the glass does; otherwise it would cover the pearls and the face. */
    const level = (fill) => { const { position } = pour.attributes; for (let i = 0; i < position.count; i++) { const y = rest[3 * i + 1], k = wide(y * fill) / wide(y); position.setXYZ(i, rest[3 * i] * k, y * fill, rest[3 * i + 2] * k); } position.needsUpdate = true; }; pour.attributes.position.setUsage(THREE.DynamicDrawUsage);
    return { solid: together(parts), tea: pour, level, glass: together(glass).translate(0, foot, 0), foot, full,
      matte: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45 }), milk: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35 }),
      clear: new THREE.MeshPhysicalMaterial({ color: "#ffffff", roughness: 0.08, clearcoat: 1, transparent: true, opacity: 0.2, depthWrite: false }) };
  }, [look]);
  useEffect(() => disposeAll([made.solid, made.tea, made.glass, made.matte, made.milk, made.clear]), [made]);
  useEffect(() => { let filled = 1; const draw = (dt, camera) => { const far = Math.hypot(camera.position.x - thing.x, camera.position.z - thing.z); solid.current.castShadow = thing.on !== "cafe"; glass.current.visible = far < 11; inside.current.visible = thing.fill > 0.02; if (thing.fill !== filled) made.level(Math.max(0.02, (filled = thing.fill))); }; draws.current.add(draw); return () => { draws.current.delete(draw); made.level(1); }; }, [draws, made, thing]);
  return <>
    <mesh ref={solid} geometry={made.solid} material={made.matte} castShadow /><group ref={inside} position={[0, made.foot + 0.004, 0]}><mesh geometry={made.tea} material={made.milk} /></group>
    <mesh ref={glass} geometry={made.glass} material={made.clear} renderOrder={2} /><CupFace turn={TEAS.indexOf(look)} on={ON_GLASS} thing={thing} draws={draws} />
  </>;
}

/** The shop sign: small stories made of characters, kaomoji and tapioca pearls (snow360CafeSign.js), and behind them bubbles that drift by, near ones faster than far ones. No words, so everybody can read it. */
const SIGN = { wide: 2.46, high: 0.645, dots: 1024 / 2.46 }, SEEN = 17, LIFT = 0.12; // metres from which its stories go on, and how much higher the big cup stands so that the sign leaves its face free
/** The line around something long with round corners. */
const plate = (w, h, r) => { const [x, y] = [w / 2 - r, h / 2 - r]; return new THREE.Path().moveTo(-x, -y - r).lineTo(x, -y - r).absarc(x, -y, r, -PI / 2, 0).lineTo(x + r, y).absarc(x, y, r, 0, PI / 2).lineTo(-x, y + r).absarc(-x, y, r, PI / 2, PI).lineTo(-x - r, -y).absarc(-x, -y, r, PI, PI * 1.5); };
function bubbles() {
  const W = 2048, H = 512, seed = (n) => { const v = Math.sin(n * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };
  const round = (c, x, y, r, fill) => { c.fillStyle = fill; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
  /** Drawn again beyond both ends, so that it goes round without a seam. */
  const around = (x, r, draw) => { for (const by of [-W, 0, W]) if (x + by > -r - 40 && x + by < W + r + 40) draw(x + by); };
  const shine = (c, x, y, r, stops, fx = 0, fy = 0, from = 0) => { const g = c.createRadialGradient(x + fx * r, y + fy * r, from * r, x, y, r); for (const [at, colour] of stops) g.addColorStop(at, colour); return g; };
  const far = drawn(W, H, (c) => {
    const g = c.createLinearGradient(0, 0, W, 0), tones = ["#ff86b8", "#ffa88c", "#ffd276", "#86dfb8", "#7cc3fa", "#ad92f6", "#ff86b8"]; tones.forEach((tone, i) => g.addColorStop(i / (tones.length - 1), tone)); c.fillStyle = g; c.fillRect(0, 0, W, H);
    const up = c.createLinearGradient(0, 0, 0, H); up.addColorStop(0, "rgba(255,255,255,.22)"); up.addColorStop(0.5, "rgba(255,255,255,0)"); up.addColorStop(1, "rgba(214,60,140,.20)"); c.fillStyle = up; c.fillRect(0, 0, W, H);
    for (let i = 0; i < 46; i++) { const r = 14 + 44 * seed(i + 0.3) ** 2, y = H * seed(i + 7.7); around(W * ((i + 0.8 * seed(i)) / 46), r, (x) => round(c, x, y, r, shine(c, x, y, r, [[0, "rgba(255,255,255,.10)"], [0.72, "rgba(255,255,255,.26)"], [0.9, "rgba(255,255,255,.5)"], [1, "rgba(255,255,255,0)"]]))); }
  });
  const near = drawn(W, H, (c) => {
    c.fillStyle = "rgba(255,236,246,.012)"; c.fillRect(0, 0, W, H);
    const bubble = (x, y, r, i) => {
      round(c, x, y, r, shine(c, x, y, r, [[0, "rgba(255,255,255,.16)"], [0.55, "rgba(255,255,255,.24)"], [0.82, ["rgba(255,206,230,.66)", "rgba(196,236,255,.66)", "rgba(222,208,255,.66)"][i % 3]], [0.93, "rgba(255,255,255,1)"], [1, "rgba(255,255,255,.85)"]]));
      c.lineCap = "round"; c.lineWidth = r * 0.10; for (const [colour, from, to] of [["rgba(140,240,220,.75)", 0.15, 1.15], ["rgba(255,214,130,.65)", 1.25, 2.0], ["rgba(255,140,200,.7)", 2.1, 2.9]]) { c.strokeStyle = colour; c.beginPath(); c.arc(x, y, r * 0.86, from, to); c.stroke(); } // a thin rainbow
      c.strokeStyle = "rgba(255,255,255,.96)"; c.lineWidth = r * 0.17; c.beginPath(); c.arc(x, y, r * 0.66, 3.5, 4.45); c.stroke(); round(c, x - r * 0.05, y - r * 0.7, r * 0.065, "#ffffff"); round(c, x + r * 0.42, y + r * 0.46, r * 0.09, "rgba(255,255,255,.85)");
    };
    const set = []; for (let i = 0; i < 4000 && set.length < 40; i++) { // none touches another, and none is cut off by the frame
      const large = set.length < 9, r = large ? 84 + 40 * seed(i + 0.5) : 16 + 26 * seed(i + 0.5), x = W * seed(i + 0.11), y = large ? 76 + r + (360 - 2 * r) * seed(i + 3.3) : 80 + 350 * seed(i + 3.3);
      if (set.every((one) => { const dx = Math.abs(one.x - x); return Math.hypot(Math.min(dx, W - dx), one.y - y) > one.r + r + 5; })) set.push({ x, y, r });
    }
    set.forEach(({ x, y, r }, i) => around(x, r, (at) => bubble(at, y, r, i)));
  });
  // The frame stands still: a pink rim with a seam, and the light on the glass.
  const { dots } = SIGN, w = Math.round(SIGN.wide * dots), h = Math.round(SIGN.high * dots), rim = 34, frame = drawn(w, h, (c) => {
    c.fillStyle = "#ff8fb8"; c.beginPath(); c.roundRect(3, 3, w - 6, h - 6, h * 0.36); c.fill();
    c.globalCompositeOperation = "destination-out"; c.beginPath(); c.roundRect(rim, rim, w - 2 * rim, h - 2 * rim, h * 0.36 - rim * 0.7); c.fill(); c.globalCompositeOperation = "source-over";
    c.strokeStyle = "rgba(168,62,116,.30)"; c.lineWidth = 7; c.beginPath(); c.roundRect(rim + 2, rim + 3, w - 2 * rim - 4, h - 2 * rim - 4, h * 0.36 - rim * 0.7); c.stroke();
    c.save(); c.beginPath(); c.roundRect(rim + 8, rim + 8, w - 2 * rim - 16, h * 0.3, h * 0.22); c.clip(); const g = c.createLinearGradient(0, rim, 0, rim + h * 0.3); g.addColorStop(0, "rgba(255,255,255,.17)"); g.addColorStop(1, "rgba(255,255,255,.02)"); c.fillStyle = g; c.fillRect(0, 0, w, h); c.restore();
  });
  const story = createSignStory(); frame.wrapS = frame.wrapT = THREE.ClampToEdgeWrapping; far.wrapT = near.wrapT = THREE.ClampToEdgeWrapping;
  const uniforms = { uNear: { value: near }, uFrame: { value: frame }, uStory: { value: story.picture }, uGone: { value: 0 }, uGlow: { value: 0 } }, material = new THREE.MeshStandardMaterial({ map: far, transparent: true, roughness: 0.35 });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", "#include <common>\nuniform sampler2D uNear, uFrame, uStory; uniform float uGone, uGlow;")
      .replace("#include <map_fragment>", `{ vec2 at = vMapUv; float x = at.x * 0.94; vec4 pane = texture2D(map, vec2(x + uGone * 0.4, at.y));
        vec4 swims = texture2D(uNear, vec2(x + uGone, at.y + 0.022 * sin(12.566 * (x + uGone) + uGone * 31.4159265))), rim = texture2D(uFrame, at), told = texture2D(uStory, at, -1.0); told.rgb /= max(told.a, 0.004); told.rgb = mix(pow(told.rgb * 0.9478672986 + 0.0521327014, vec3(2.4)), told.rgb * 0.0773993808, vec3(lessThanEqual(told.rgb, vec3(0.04045))));
        pane.rgb = mix(mix(pane.rgb, swims.rgb, swims.a * 0.5), vec3(1.0), 0.06); pane.rgb = mix(pane.rgb, told.rgb, clamp((told.a - 0.03) / 0.95, 0.0, 1.0)); pane.rgb = mix(pane.rgb, rim.rgb, rim.a);
        vec2 off = abs(at - 0.5) * vec2(${SIGN.wide.toFixed(2)}, ${SIGN.high.toFixed(2)}) - vec2(${(SIGN.wide / 2 - SIGN.high * 0.36).toFixed(4)}, ${(SIGN.high * 0.14).toFixed(4)}); float out_ = length(max(off, 0.0)) - ${(SIGN.high * 0.36 - 0.006).toFixed(4)};
        diffuseColor.rgb *= pane.rgb; diffuseColor.a *= 1.0 - smoothstep(-0.002, 0.002, out_); }`)
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * uGlow;");
  };
  return { material, uniforms, tell: story.tell, dispose() { for (const one of [far, near, frame, story, material]) one.dispose(); } };
}

const STRIPES = ["#ff9fc3", "#fff7f0"];
/** The bubble tea café. */
function Cafe({ snow, crust, matte, draws, day }) {
  const block = BLOCKS.find(({ id }) => id === "cafe"), { w, d, top } = block, front = d / 2;
  const made = useMemo(() => {
    const wall = "#ffd5e4", trim = "#fffaf3", mint = "#bdeeda", parts = [
      box(w, top - 0.02, d / 2 + 0.05, 0.05, 0, top / 2 - 0.01, -d / 4 + 0.025, wall), // the back half; in front of it one looks inside
      ...[-1, 1].map((side) => box(0.42, top - 0.02, d / 2, 0.05, side * (w / 2 - 0.21), top / 2 - 0.01, d / 4, wall)), box(w - 0.5, top - 1.8, d / 2, 0.04, 0, (top + 1.76) / 2, d / 4, wall),
      box(w - 0.7, 0.32, 0.3, 0.03, 0, 0.13, front + 0.1, trim), box(w + 0.05, 0.16, d + 0.05, 0.05, 0, 0.05, 0, "#ffb9d2"),
      ...[-1, 1].map((side) => box(0.09, 1.5, 0.09, 0.03, side * 1.29, 1.05, front + 0.005, trim)), box(2.66, 0.09, 0.09, 0.03, 0, 1.79, front + 0.005, trim),
    ];
    for (let i = 0; i < 12; i++) parts.push(box(0.2, 0.26, 0.04, 0.018, -1.265 + i * 0.23, 0.15, front + 0.41, i % 2 ? "#ffeaf2" : "#ffbfd6"));
    for (const [y, seed] of [[0.86, 1], [1.32, 4]]) { // shelves with sweets for the tea
      parts.push(box(2.5, 0.045, 0.24, 0.015, 0, y, 0.16, trim));
      for (let i = 0; i < 8; i++) { const x = -1.08 + i * 0.31, colour = ["#ff9fbe", "#c7b0f0", "#ffd27a", "#a8e0c4", "#9fd0f7", "#d9a883"][(i * 5 + seed) % 6], high = 0.17 + 0.05 * ((i * 3 + seed) % 3);
        if ((i + seed) % 4 === 3) for (let k = 0; k < 3; k++) for (const part of macaron(0.075, 0.066, ["#ffc4da", "#bfeedd", "#ffe6a8"][k], "#fff6ea")) parts.push(part.translate(x, y + 0.022 + k * 0.066, 0.17));
        else parts.push(turned([[0, 0], [0.078, 0], [0.085, 0.02], [0.085, high - 0.03], [0.06, high], [0, high]], colour, 20).translate(x, y + 0.022, 0.17), turned([[0.07, high], [0.07, high + 0.035], [0, high + 0.045]], trim, 20).translate(x, y + 0.022, 0.17)); }
    }
    // The awning: stripes that end in half moons.
    const n = 11, wide = 3.36 / n, [ya, za, yb, zb] = [2.2, front - 0.02, 1.95, front + 0.66], long = Math.hypot(yb - ya, zb - za), lean = Math.atan2(ya - yb, zb - za);
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * wide, colour = STRIPES[i % 2];
      parts.push(tint(new THREE.BoxGeometry(wide, 0.035, long).rotateX(lean).translate(x, (ya + yb) / 2, (za + zb) / 2), colour), tint(new THREE.CylinderGeometry(wide / 2, wide / 2, 0.035, 18, 1, false, -PI / 2, PI).rotateX(PI / 2).translate(x, yb + 0.012, zb), colour));
    }
    for (const side of [-1, 1]) parts.push(pipe([[side * 1.6, 1.62, front], [side * 1.6, 1.78, front + 0.34], [side * 1.6, 1.95, front + 0.58]], 0.022, trim, 12));
    // Round windows at the sides, with a cross and a sill.
    const glow = [new THREE.PlaneGeometry(w - 0.8, 1.45).translate(0, 1.05, 0.079)];
    for (const side of [-1, 1]) { const x = side * (w / 2);
      parts.push(tint(new THREE.TorusGeometry(0.36, 0.05, 12, 36).rotateY(PI / 2).translate(x, 1.35, -0.1), trim), box(0.05, 0.7, 0.04, 0.015, x + side * 0.012, 1.35, -0.1, trim), box(0.05, 0.04, 0.7, 0.015, x + side * 0.012, 1.35, -0.1, trim));
      glow.push(new THREE.CircleGeometry(0.36, 32).rotateY(side * PI / 2).translate(x + side * 0.008, 1.35, -0.1)); }
    // The big cup on the roof.
    const [cx, cz] = inBlock(block, BIG_CUP.x, BIG_CUP.z), cup = [turned([[0, 0], [0.37, 0], [0.4, 0.03], [0.51, 0.98]], "#ffc0d6", 48), turned([[0.505, 0.86], [0.53, 0.98], [0.56, 0.99], [0.56, 1.07], [0.5, 1.09]], "#ffffff", 48), turned([[0.5, 1.07], [0.49, 1.16], [0.4, 1.32], [0.22, 1.42], [0, 1.45]], "#fff4f7", 48, 24)];
    for (let i = 0; i < 22; i++) { const a = i * 2.4, y = 0.08 + 0.2 * ((i * 0.37) % 1); cup.push(ball(0.062, (0.385 + 0.11 * y) * Math.sin(a), y, (0.385 + 0.11 * y) * Math.cos(a), "#6b444c", 0.9)); }
    cup.push(tint(new THREE.CylinderGeometry(0.075, 0.075, 1.15, 20).rotateZ(-0.16).translate(0.2, 1.62, -0.06), "#8fdcc6"));
    for (const side of [-1, 1]) cup.push(pipe([[side * 0.16, 1.36, 0.16], [side * 0.2, 1.55, 0.19], [side * 0.26, 1.68, 0.19]], 0.028, "#ff9fc3", 12), ball(0.085, side * 0.27, 1.74, 0.19, "#ff9fc3"));
    for (const part of macaron(0.56, 0.36 + LIFT, "#bfeedd", "#fff6ea")) parts.push(part.translate(cx, top - 0.02, cz));
    parts.push(...cup.map((part) => part.translate(cx, top + 0.33 + LIFT, cz)));
    // The sign in front of it, with small lights all around that take turns.
    const { wide: long_, high } = SIGN, up = top + 0.34, bulbs = [[], []];
    parts.push(tint(new THREE.ExtrudeGeometry(new THREE.Shape(plate(long_ + 0.03, high + 0.03, high * 0.36 + 0.03).getPoints(12)), { depth: 0.07, bevelThickness: 0.014, bevelSize: 0.014, bevelSegments: 4 }).translate(0, up, front - 0.099), trim), ...[-1, 1].map((side) => box(0.07, 0.2, 0.07, 0.02, side * 0.7, top + 0.04, front - 0.07, "#ffb9d2")));
    const line = plate(long_ - 0.068, high - 0.068, high * 0.36 - 0.03);
    line.getSpacedPoints(36).slice(0, 36).forEach(({ x, y }, i) => bulbs[i % 2].push(new THREE.SphereGeometry(0.0185, 12, 9).translate(x, up + y, front - 0.008)));
    const berries = Array.from({ length: 12 }, (_, i) => strawberry(0.052, (i - 5.5) * 0.28, yb - 0.21 - 0.02 * Math.cos(i * 2.1), zb - 0.02, { seeds: 7 })).flat(), string = pipe(Array.from({ length: 25 }, (_, i) => [(i - 12) * 0.14, yb - 0.135 - 0.02 * Math.cos(i * PI), zb - 0.02]), 0.006, "#6cc47c", 60);
    const slab = wrap(new RoundedBoxGeometry(w - 0.3, 0.09, 1.34, 4, 0.04).translate(0, 0.305, 0.76), 0.3), cream = icing(w, d, 5);
    return { roof: [cx, top + 0.33 + LIFT, cz], house: together([...parts, string]), glow: mergeGeometries(glow), slab, cream, sign: bubbles(), bulbs: bulbs.map((list) => mergeGeometries(list)), berries: together(berries), label: new THREE.PlaneGeometry(long_, high).translate(0, up, front - 0.0125),
      warm: new THREE.MeshStandardMaterial({ color: "#fff0d8", emissive: "#ffc27a", emissiveIntensity: 0, roughness: 0.9 }), lights: [0, 1].map(() => new THREE.MeshStandardMaterial({ color: "#fff6dc", emissive: "#ffd488", emissiveIntensity: 0, roughness: 0.3 })),
      lit: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, emissive: "#ff1438", emissiveIntensity: 0 }) };
  }, [block, w, d, top, front]);
  const topping = useMemo(() => { const own = lookThrough(snow); own.color.setRGB(1.4, 0.96, 1.12); return own; }, [snow]);
  useEffect(() => disposeAll([made.house, made.glow, made.slab, made.cream, made.berries, made.label, made.warm, made.sign, ...made.bulbs, ...made.lights, made.lit, topping]), [made, topping]);
  const gl = useThree((all) => all.gl), inView = useRef(true), look = useCallback(() => { inView.current = true; }, []); // its stories only go on while one can see it
  useEffect(() => { let time = 0; const draw = (dt, camera) => { const { glow } = day; time += dt; made.sign.tell(gl, time, inView.current && Math.hypot(camera.position.x - block.x, camera.position.z - block.z) < SEEN); inView.current = false; made.sign.uniforms.uGone.value = (time * 0.034) % 5; made.sign.uniforms.uGlow.value = 0.12 + 0.4 * glow; made.lights.forEach((light, i) => { light.emissiveIntensity = 0.2 + (0.35 + 0.65 * glow) * (0.5 + 0.5 * Math.sin(time * 2.4 + i * PI)); }); made.warm.emissiveIntensity = 0.62 * glow; made.lit.emissiveIntensity = 0.1 + 0.95 * glow; }; draws.current.add(draw); return () => { draws.current.delete(draw); }; }, [draws, day, made, block, gl]);
  return <group position={[block.x, 0, block.z]} rotation={[0, block.turn, 0]}>
    <mesh geometry={made.house} material={matte} castShadow receiveShadow /><mesh geometry={made.glow} material={made.warm} /><mesh geometry={made.slab} material={crust} castShadow receiveShadow />
    <mesh geometry={made.cream} material={topping} position={[0, top, 0]} castShadow receiveShadow /><mesh geometry={made.label} material={made.sign.material} onBeforeRender={look} />{made.bulbs.map((bulb, i) => <mesh key={i} geometry={bulb} material={made.lights[i]} />)}<mesh geometry={made.berries} material={made.lit} />
    <CupFace turn={TEAS.length} on={ON_ROOF} draws={draws} position={made.roof} />
  </group>;
}

/** Its table with a sunshade, and two macarons to sit on. */
function Table({ matte, sweet }) {
  // The table itself never gets see-through: there is a cup on it. Its sunshade does.
  const [low, shape] = useMemo(() => {
    const { r, top } = TABLE, low = [turned([[0, top - 0.05], [r - 0.04, top - 0.05], [r, top - 0.035], [r, top - 0.01], [r - 0.02, top], [0, top]], "#fff7f0", 48), turned([[r - 0.03, top - 0.06], [r - 0.02, top - 0.052], [0, top - 0.05]], "#ff9fc3", 48),
      turned([[0.045, top - 0.05], [0.045, 0.1], [0.24, 0.05], [0.27, 0], [0.27, -0.1]], "#ffb9d2", 32)], parts = [turned([[0.024, top], [0.024, 2.36], [0, 2.36]], "#fff7f0", 16), ball(0.06, 0, 2.62, 0, "#ff9fc3")];
    const n = 12; for (let i = 0; i < n; i++) { // the sunshade: soft gores, each one ends in a half moon
      const place = [], index = [], steps = 8, across = 8, from = (i / n) * PI * 2, wide = (PI * 2) / n;
      for (let a = 0; a <= steps; a++) for (let b = 0; b <= across; b++) { const u = a / steps, v = b / across, turn = from + v * wide, far = 1.2 * u + (u === 1 ? 0.05 * Math.sin(v * PI) : 0), y = 2.58 - 0.5 * u ** 1.7 - (u === 1 ? 0.1 * Math.sin(v * PI) : 0) - 0.03 * u * Math.sin(v * PI); place.push(far * Math.sin(turn), y, far * Math.cos(turn)); if (a < steps && b < across) { const k = a * (across + 1) + b; index.push(k, k + across + 1, k + 1, k + 1, k + across + 1, k + across + 2); } }
      const gore = new THREE.BufferGeometry(); gore.setAttribute("position", new THREE.Float32BufferAttribute(place, 3)); gore.setIndex(index); gore.computeVertexNormals(); parts.push(tint(gore, STRIPES[i % 2]));
      const under = gore.clone().translate(0, -0.02, 0); under.setIndex([...index].reverse()); under.computeVertexNormals(); parts.push(tint(under, i % 2 ? "#ffeef4" : "#ffc6da"));
    }
    const all = low.map((part) => part.translate(TABLE.x, 0, TABLE.z));
    BLOCKS.filter(({ kind }) => kind === "stool").forEach((stool, i) => { for (const part of macaron(0.42, stool.top + 0.05, ["#c9b8f5", "#bfeedd"][i], "#fff6ea")) all.push(part.translate(stool.x, -0.04, stool.z)); });
    return [together(all), together(parts.map((part) => part.translate(TABLE.x, 0, TABLE.z)))];
  }, []);
  useEffect(() => () => { low.dispose(); shape.dispose(); }, [low, shape]);
  return <><mesh geometry={low} material={sweet} castShadow receiveShadow /><mesh geometry={shape} material={matte} castShadow receiveShadow /></>;
}

/** The cloth: checks, a hem of lace, strawberries stitched into its corners. */
const cloth = () => drawn(1536, 1344, (c, w, h) => {
  const rim = 78, hole = (x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
  c.clearRect(0, 0, w, h); c.fillStyle = "#fffdfb";
  for (const [long, flip] of [[w, 0], [h, 1]]) { const n = Math.round((long - rim) / 58), step = (long - 2 * 34) / n; for (let i = 0; i <= n; i++) for (const at of [36, (flip ? w : h) - 36]) { const p = 34 + i * step; hole(flip ? at : p, flip ? p : at, 34); } }
  c.fillRect(36, 36, w - 72, h - 72);
  c.globalCompositeOperation = "destination-out"; for (const [long, flip] of [[w, 0], [h, 1]]) { const n = Math.round((long - rim) / 58), step = (long - 2 * 34) / n; for (let i = 0; i <= n; i++) for (const at of [30, (flip ? w : h) - 30]) { const p = 34 + i * step; hole(flip ? at : p, flip ? p : at, 9); for (const k of [-1, 1]) hole(flip ? at + Math.sign(w / 2 - at) * 24 : p + k * 13, flip ? p + k * 13 : at + Math.sign(h / 2 - at) * 24, 5); } } c.globalCompositeOperation = "source-over";
  c.save(); c.beginPath(); c.rect(rim, rim, w - 2 * rim, h - 2 * rim); c.clip(); const size = 46; c.fillStyle = "#fff8fa"; c.fillRect(0, 0, w, h); c.fillStyle = "rgba(255,138,178,.46)"; for (let x = rim; x < w; x += 2 * size) c.fillRect(x, 0, size, h); for (let y = rim; y < h; y += 2 * size) c.fillRect(0, y, w, size);
  c.fillStyle = "rgba(255,255,255,.10)"; for (let y = 0; y < h; y += 4) c.fillRect(0, y, w, 1.5); for (let x = 0; x < w; x += 4) c.fillRect(x, 0, 1.5, h); c.restore();
  c.strokeStyle = "#ff8fb8"; c.lineWidth = 5; c.setLineDash([13, 9]); c.strokeRect(rim + 12, rim + 12, w - 2 * rim - 24, h - 2 * rim - 24); c.setLineDash([]);
  for (const [x, y, a] of [[rim + 105, rim + 105, -0.6], [w - rim - 105, rim + 105, 0.6], [rim + 105, h - rim - 105, -2.5], [w - rim - 105, h - rim - 105, 2.5]]) {
    c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = "#fffdfb"; hole(0, 0, 74); c.fillStyle = "#ff5f7f"; c.beginPath(); c.moveTo(0, 52); c.bezierCurveTo(-46, 22, -50, -26, -22, -30); c.quadraticCurveTo(0, -36, 22, -30); c.bezierCurveTo(50, -26, 46, 22, 0, 52); c.fill();
    c.fillStyle = "#fff0b8"; for (const [px, py] of [[-20, -8], [0, -14], [20, -8], [-12, 10], [12, 10], [0, 28]]) { c.beginPath(); c.ellipse(px, py, 3, 5, 0, 0, 7); c.fill(); }
    c.fillStyle = "#6cc47c"; for (const k of [-0.9, -0.45, 0, 0.45, 0.9]) { c.save(); c.translate(0, -30); c.rotate(k * 1.3); c.beginPath(); c.ellipse(0, -11, 7, 15, 0, 0, 7); c.fill(); c.restore(); } c.restore();
  }
});
const flowers = () => drawn(512, 512, (c, s) => { c.fillStyle = "#ffc3d8"; c.fillRect(0, 0, s, s); for (let i = 0; i < 16; i++) { const x = ((i % 4) + 0.5 + 0.5 * (Math.floor(i / 4) % 2)) * s / 4 % s, y = (Math.floor(i / 4) + 0.5) * s / 4; for (const ox of [-s, 0, s]) { c.fillStyle = i % 2 ? "#fffafc" : "#fff0c4"; for (let k = 0; k < 5; k++) { const a = (k / 5) * PI * 2 + i; c.beginPath(); c.arc(x + ox + 15 * Math.cos(a), y + 15 * Math.sin(a), 11, 0, 7); c.fill(); } c.fillStyle = i % 2 ? "#ffcf6b" : "#ff8fb8"; c.beginPath(); c.arc(x + ox, y, 8, 0, 7); c.fill(); } } });
const checks = () => drawn(256, 256, (c, s) => { c.fillStyle = "#f7fffb"; c.fillRect(0, 0, s, s); c.fillStyle = "rgba(120,205,176,.45)"; for (let i = 0; i < 4; i += 2) { c.fillRect(i * s / 4, 0, s / 4, s); c.fillRect(0, i * s / 4, s, s / 4); } });

function Picnic({ matte }) {
  const { w, d, stand, cushion } = PICNIC;
  const made = useMemo(() => {
    const rug = new THREE.PlaneGeometry(w + 0.16, d + 0.16, 24, 20).rotateX(-PI / 2), { position } = rug.attributes;
    for (let i = 0; i < position.count; i++) { const x = position.getX(i), z = position.getZ(i), edge = Math.max(Math.abs(x) / (w / 2), Math.abs(z) / (d / 2)); position.setY(i, 0.012 + (edge > 0.9 ? 0.008 * Math.sin(x * 9 + z * 7) : 0) + 0.003 * Math.sin(x * 4 + 1) * Math.sin(z * 5)); }
    rug.computeVertexNormals();
    const pad = new THREE.SphereGeometry(1, 40, 24), p = pad.attributes.position, uv = pad.attributes.uv; // a round cushion with a dimple
    for (let i = 0; i < p.count; i++) { const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)], r = Math.hypot(x, z), out = Math.sin(Math.min(1, r) ** 0.6 * PI / 2) || r, k = r > 1e-5 ? out / r : 1, a = Math.atan2(x, z); uv.setXY(i, x * k * 0.9, z * k * 0.9);
      p.setXYZ(i, x * k * cushion * (1 + 0.012 * Math.sin(a * 16)), 0.012 + 0.05 + Math.sign(y) * Math.abs(y) ** 0.7 * 0.05 - (y > 0 ? 0.022 * Math.exp(-((r / 0.2) ** 2)) : 0), z * k * cushion * (1 + 0.012 * Math.sin(a * 16))); }
    pad.computeVertexNormals();
    const white = "#fffdf9", pink = "#ffb3cd", parts = [turned([[0, 0.012], [0.12, 0.012], [0.1, 0.03], [0.03, 0.06], [0.028, 0.11], [stand * 0.8, 0.112], [stand, 0.128], [stand, 0.136], [stand * 0.9, 0.13], [0.02, 0.13], [0.02, 0.31], [0.13, 0.312], [0.16, 0.325], [0.16, 0.333], [0.13, 0.328], [0.018, 0.33], [0.018, 0.47], [0, 0.48]], white, 48), ball(0.035, 0, 0.5, 0, pink)];
    for (let i = 0; i < 24; i++) { const a = (i / 24) * PI * 2; parts.push(ball(0.018, stand * Math.sin(a), 0.131, stand * Math.cos(a), i % 2 ? white : pink)); } for (let i = 0; i < 14; i++) { const a = (i / 14) * PI * 2; parts.push(ball(0.014, 0.16 * Math.sin(a), 0.329, 0.16 * Math.cos(a), i % 2 ? pink : white)); }
    for (const [x, z] of [[0.56, 0.5], [-0.56, -0.5]]) parts.push(turned([[0, 0.014], [0.12, 0.014], [0.2, 0.034], [0.2, 0.042], [0.13, 0.026], [0, 0.026]], white, 40).translate(x, 0, z), tint(new THREE.TorusGeometry(0.197, 0.007, 8, 40).rotateX(PI / 2).translate(x, 0.04, z), pink));
    for (const [x, z, turn] of [[0.52, -0.52, 0.6], [-0.52, 0.52, 3.6]]) { // cups with a heart
      const cup = [turned([[0, 0.014], [0.07, 0.014], [0.125, 0.03], [0.125, 0.036], [0, 0.024]], white, 32), turned([[0, 0.026], [0.05, 0.03], [0.072, 0.06], [0.078, 0.13], [0.071, 0.13], [0.066, 0.1], [0, 0.1]], "#ffe3ee", 32), turned([[0, 0.108], [0.069, 0.108]], "#e8a77f", 24), tint(new THREE.TorusGeometry(0.032, 0.009, 8, 18).translate(0.092, 0.085, 0), "#ffe3ee")];
      for (const side of [-1, 1]) cup.push(tint(new THREE.SphereGeometry(0.017, 10, 8).scale(1, 1, 0.35).translate(side * 0.011, 0.09, 0.0765), "#ff5f8f")); cup.push(tint(new THREE.ConeGeometry(0.0235, 0.034, 14).rotateX(PI).scale(1, 1, 0.3).translate(0, 0.068, 0.0755), "#ff5f8f"));
      parts.push(...cup.map((part) => part.rotateY(turn).translate(x, 0, z)));
    }
    const [check, bloom, plaid] = [cloth(), flowers(), checks()]; check.wrapS = check.wrapT = THREE.ClampToEdgeWrapping;
    return { rug, pad, set: together(parts), check: new THREE.MeshStandardMaterial({ map: check, alphaTest: 0.5, roughness: 0.95, side: THREE.DoubleSide }), bloom: new THREE.MeshStandardMaterial({ map: bloom, roughness: 0.9 }), plaid: new THREE.MeshStandardMaterial({ map: plaid, roughness: 0.9 }) };
  }, [w, d, stand, cushion]);
  useEffect(() => disposeAll([made.rug, made.pad, made.set, made.check, made.bloom, made.plaid]), [made]);
  return <>
    <group position={[PICNIC.x, 0, PICNIC.z]} rotation={[0, PICNIC.turn, 0]}><mesh geometry={made.rug} material={made.check} receiveShadow /><mesh geometry={made.set} material={matte} castShadow receiveShadow /></group>
    {PLACES.filter(({ picnic }) => picnic).map(({ x, z, heading }, i) => <mesh key={i} geometry={made.pad} material={i % 2 ? made.plaid : made.bloom} position={[x, 0, z]} rotation={[0, heading, 0]} castShadow receiveShadow />)}
  </>;
}

/** The cakes. Those that somebody eats go along to its mouth and get smaller with every bite. */
function Cakes({ friend, character, draws, matte }) {
  const refs = useRef({}), { cakes } = friend.treats; // all of one kind in one go
  const kinds = useMemo(() => {
    const cream = "#fffaf3", sponge = "#ffdf9e", round = [turned([[0, 0], [0.074, 0], [0.078, 0.008], [0.078, 0.028], [0, 0.028]], sponge, 30), turned([[0.08, 0.028], [0.081, 0.036], [0.08, 0.042], [0, 0.042]], "#ff9fb8", 30), turned([[0.078, 0.042], [0.078, 0.066], [0, 0.066]], sponge, 30), turned([[0.081, 0.064], [0.085, 0.076], [0.074, 0.09], [0, 0.092]], cream, 30)];
    for (let i = 0; i < 8; i++) { const a = (i / 8) * PI * 2; round.push(ball(0.017, 0.062 * Math.sin(a), 0.096, 0.062 * Math.cos(a), i % 2 ? "#ffd9e6" : cream)); } round.push(...strawberry(0.036, 0, 0.13, 0, { seeds: 10 }));
    const wedge = (y, high, grow, colour) => { const out = new THREE.Shape(); out.moveTo(0, -0.1 - grow); out.lineTo(0.068 + grow, 0.075 + grow); out.quadraticCurveTo(0, 0.1 + grow * 1.2, -0.068 - grow, 0.075 + grow); out.closePath(); return tint(new THREE.ExtrudeGeometry(out, { depth: high, bevelEnabled: false, curveSegments: 10 }).rotateX(-PI / 2).translate(0, y, 0), colour); };
    const slice = [wedge(0, 0.03, 0, "#f7c9a0"), wedge(0.03, 0.014, 0.001, "#fff6ee"), wedge(0.044, 0.028, 0, "#f7c9a0"), wedge(0.072, 0.02, 0.004, "#ffc3d6")];
    for (const k of [-1, 0, 1]) slice.push(ball(0.018, k * 0.042, 0.098, -0.06, "#fffaf3")); slice.push(ball(0.026, 0, 0.12, -0.012, "#e0244f"), ball(0.03, 0, 0.098, -0.012, "#fffaf3", 0.6), pipe([[0, 0.142, -0.012], [0.008, 0.17, -0.01], [0.026, 0.19, -0.004]], 0.0035, "#7fb05f", 8), tint(new THREE.SphereGeometry(0.006, 6, 5).translate(-0.01, 0.131, 0.01), "#ffffff"));
    return { strawberry: together(round), cherry: together(slice) };
  }, []);
  useEffect(() => disposeAll(Object.values(kinds)), [kinds]);
  useEffect(() => {
    const paw = new THREE.Vector3(), q = new THREE.Quaternion(), mesh = new THREE.Object3D(), row = {}; for (const cake of cakes) { cake.row = row[cake.kind] ?? 0; row[cake.kind] = cake.row + 1; }
    const draw = (dt) => { cakes.forEach((cake) => {
      const who = cake.by === "me" ? { body: character, heading: friend.heading } : cake.by && friend.others.friends.find(({ id }) => id === cake.by), k = who?.body ? cake.hold : 0;
      cake.seen = (cake.seen ?? 1) + ((cake.away ? 0 : [0, 0.62, 0.84, 1][Math.round(cake.left * 3)]) - (cake.seen ?? 1)) * Math.min(1, dt * 14); if (cake.away) cake.seen = 0;
      mesh.scale.setScalar(cake.seen > 0.02 ? cake.seen * (1 + 0.75 * k) : 0); mesh.position.set(cake.x, cake.y, cake.z); mesh.quaternion.setFromAxisAngle(UP, cake.turn);
      if (k) { mesh.position.lerp(carriedPlace(who.body, paw).add(new THREE.Vector3(-0.075 * Math.sin(who.heading), -0.055, -0.075 * Math.cos(who.heading))), k); mesh.position.y += 0.12 * Math.sin(PI * k); mesh.quaternion.slerp(q.setFromAxisAngle(UP, who.heading), k); }
      mesh.updateMatrix(); refs.current[cake.kind].setMatrixAt(cake.row, mesh.matrix);
    }); for (const all of Object.values(refs.current)) all.instanceMatrix.needsUpdate = true; };
    draws.current.add(draw); return () => { draws.current.delete(draw); };
  }, [cakes, character, draws, friend]);
  return Object.keys(kinds).map((kind) => <instancedMesh key={kind} ref={(mesh) => { if (mesh) refs.current[kind] = mesh; else delete refs.current[kind]; }} args={[kinds[kind], matte, Math.max(1, cakes.filter((cake) => cake.kind === kind).length)]} userData={MOVES} frustumCulled={false} castShadow />);
}

/** Everything there is to eat and drink. `day` tells how much it glows. */
export default function Snow360MeadowTreats({ friend, character, draws, day }) {
  const snow = useSnowMaterial(1.6);
  // One that stands in many places needs a drawing program of its own: with a material of its own too, nothing has to change back and forth in every picture.
  const [matte, sweet, cake, crust] = useMemo(() => [lookThrough(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62 })), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 }), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 }), new THREE.MeshStandardMaterial({ map: waffle(false), bumpMap: waffle(true), bumpScale: 1.6, roughness: 0.8 })], []);
  useEffect(() => disposeAll([matte, sweet, cake, crust]), [matte, sweet, cake, crust]);
  return <><Cafe snow={snow} crust={crust} matte={matte} draws={draws} day={day} /><Table matte={matte} sweet={sweet} /><Picnic matte={sweet} /><Cakes friend={friend} character={character} draws={draws} matte={cake} /></>;
}
