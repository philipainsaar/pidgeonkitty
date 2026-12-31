"use client";
/** Draws the goal and the hoop of snow360BallGames.js: candy posts, soft nets that give way to the ball, the heart with its little face, the balls, and what flies about when one is in. */
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { tint } from "./Snow360MeadowJellies";
import { Ball, HEART, PAPER, STAR, ball, candy, candyLook, cushion, faceShapes, heartLine, puffs, rainbow, rise, rolls, rope, starLine, striped, together } from "./Snow360MeadowCandy";
import { NIGHT_NOW } from "./snow360MeadowDay";
import { createSpots } from "./snow360Spots";
import { GOAL, HOOP } from "./snow360BallGames";
import { BIG_BALL, carriedPlace } from "./snow360OpenMoves";
import { SPORTS, ground } from "./snow360Meadow";

const { PI, sin, cos, min, max, abs, hypot, random, exp } = Math, V = (x, y, z) => new THREE.Vector3(x, y, z), W = GOAL.wide / 2;
/** So near the balls that lie there are loaded. */
const NEAR = 17;

// ---------------------------------------------------------------- shapes
const depthAt = (h) => GOAL.deep + (GOAL.top - GOAL.deep) * min(1, max(0, h / GOAL.high));
function goalShapes() {
  const bend = 0.2, r = GOAL.post, x = W, y = GOAL.high, up = [];
  for (const side of [-1, 1]) { const one = [V(side * x, -0.12, 0), V(side * x, 0.5, 0), V(side * x, 1.1, 0), V(side * x, y - bend, 0), V(side * (x - bend * 0.29), y - bend * 0.29, 0), V(side * (x - bend), y, 0)]; up.push(...(side < 0 ? one : one.reverse())); if (side < 0) up.push(V(-0.6, y, 0), V(0.6, y, 0)); }
  const frame = striped(up, r, 0.34, 220), thin = 0.034, back = [];
  for (const side of [-1, 1]) back.push(tint(rope([V(side * x, y - 0.05, -0.02), V(side * x, y - 0.03, -GOAL.top * 0.8), V(side * x, y - 0.12, -GOAL.top - 0.03), V(side * x, y * 0.5, -depthAt(y * 0.5)), V(side * x, 0.12, -depthAt(0.1)), V(side * x, 0.04, -GOAL.deep + 0.12), V(side * x, 0.03, 0)], thin, 70, 12), "#fffafd"));
  back.push(tint(rope([V(-x, 0.045, -GOAL.deep), V(0, 0.045, -GOAL.deep), V(x, 0.045, -GOAL.deep)], thin, 20, 12), "#fffafd"), tint(rope([V(-x, y - 0.12, -GOAL.top - 0.03), V(0, y - 0.15, -GOAL.top - 0.03), V(x, y - 0.12, -GOAL.top - 0.03)], thin, 20, 12), "#fffafd"));
  // The net: over the top, down behind, and at both sides.
  const lines = [], way = [V(0, y, -0.02), V(0, y - 0.04, -GOAL.top), V(0, 0.05, -GOAL.deep)], long = [way[0].distanceTo(way[1]), way[1].distanceTo(way[2])], full = long[0] + long[1], on = (s) => (s < long[0] ? way[0].clone().lerp(way[1], s / long[0]) : way[1].clone().lerp(way[2], (s - long[0]) / long[1])), T = 0.0115, step = 0.205, cols = Math.round(GOAL.wide / step), rows = Math.round(full / step);
  for (let i = 0; i <= cols; i++) { const at = -x + (i / cols) * 2 * x; lines.push(rope(Array.from({ length: 13 }, (_, k) => on((k / 12) * full).setX(at)), T, 26)); }
  for (let k = 1; k < rows; k++) { const p = on((k / rows) * full); lines.push(rope(Array.from({ length: 9 }, (_, i) => p.clone().setX(-x + (i / 8) * 2 * x)), T, 34)); }
  for (const side of [-1, 1]) { for (let h = step; h < y - 0.1; h += step) lines.push(rope([V(side * x, h, 0), V(side * x, h, -depthAt(h) / 2), V(side * x, h, -depthAt(h))], T, 10)); for (let d = step; d < GOAL.deep - 0.05; d += step) { const top = d < GOAL.top ? y - 0.04 : y * (1 - (d - GOAL.top) / (GOAL.deep - GOAL.top)); lines.push(rope([V(side * x, 0.03, -d), V(side * x, top / 2, -d), V(side * x, top, -d)], T, 8)); } }
  const stars = [-1, 1].map((side) => cushion(starLine(0.2), 0.075, 0.8).rotateZ(-side * 0.16).translate(side * (x - 0.02), y + 0.02, 0.06));
  const heaps = [-1, 1].map((side) => new THREE.SphereGeometry(0.24, 26, 12, 0, 2 * PI, 0, PI / 2).scale(1.1, 0.42, 1).translate(side * x, -0.02, 0));
  return { frame, back: together(back), net: rainbow(together(lines), (X) => (X + x) / (2 * x)), stars: together(stars), heaps: together(heaps) };
}
/** Where the heart hangs, seen from the middle of the ring. */
const HEARTS = { y: 0.6, r: 0.92, z: -HOOP.board };
function hoopShapes() {
  const top = HOOP.high + 0.55, pole = striped([V(0, -0.1, -HOOP.pole), V(0, 0.7, -HOOP.pole), V(0, 1.6, -HOOP.pole), V(0, top - 0.3, -HOOP.pole), V(0, top - 0.06, -HOOP.pole + 0.04), V(0, top, -HOOP.board - 0.03)], 0.09, 0.36, 130);
  const ring = [tint(new THREE.TorusGeometry(HOOP.r + HOOP.ring, HOOP.ring, 18, 72).rotateX(PI / 2), "#ff8433")];
  for (const side of [-1, 1]) ring.push(tint(rope([V(side * 0.2, 0, -HOOP.r - HOOP.ring + 0.03), V(side * 0.17, -0.005, -HOOP.r - 0.17), V(side * 0.13, 0, HEARTS.z + 0.03)], 0.03, 14, 10), "#ff8433"));
  // The net: ropes that cross, from the ring down to a narrower end.
  const n = 14, levels = 5, wide = (u) => HOOP.r + (HOOP.low - HOOP.r) * (1 - (1 - u) ** 1.7), lines = [];
  for (let i = 0; i < n; i++) for (const dir of [-1, 1]) lines.push(rope(Array.from({ length: levels * 2 + 1 }, (_, k) => { const u = k / (levels * 2), a = ((i + (dir * k) / 4 + 0.5) / n) * 2 * PI, r = wide(u); return V(r * sin(a), -0.03 - u * HOOP.net, r * cos(a)); }), 0.0125, 30));
  for (let i = 0; i < n; i++) { const a = ((i + 0.5) / n) * 2 * PI; lines.push(rope([V(HOOP.r * sin(a), -0.05, HOOP.r * cos(a)), V((HOOP.r + 0.02) * sin(a), -0.045, (HOOP.r + 0.02) * cos(a)), V((HOOP.r + 0.05) * sin(a), 0.03, (HOOP.r + 0.05) * cos(a))], 0.012, 6)); }
  // The heart: a candy one on a plump one, with pearls all round, and the friends' star behind the ring.
  const line = heartLine(HEARTS.r), pearls = []; let far = 0; for (let i = 0; i < line.length; i++) { const [a, b] = [line[i], line[(i + 1) % line.length]]; far += hypot(a[0] - b[0], a[1] - b[1]); if (far > 0.128) { far = 0; pearls.push(ball(0.047, a[0] * 0.985, a[1] * 0.985, 0.035, "#fff6e0", [1, 1, 1], 14)); } }
  const plump = cushion(line, 0.09, 0.9), front = cushion(heartLine(HEARTS.r * 0.83).map(([x, y]) => [x, y]), 0.075, 0).translate(0, 0, 0.055), star = starLine(0.25), ringed = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(star.filter((_, i) => i % 4 === 0).map(([x, y]) => V(x, y, 0)), true), 120, 0.021, 10, true);
  const dough = new THREE.TorusGeometry(0.33, 0.15, 24, 56).rotateX(PI / 2).translate(0, 0.12, -HOOP.pole), icing = new THREE.TorusGeometry(0.33, 0.158, 22, 56, 2 * PI).rotateX(PI / 2), { position } = icing.attributes;
  for (let i = 0; i < position.count; i++) { const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)], a = Math.atan2(x, z), edge = -0.01 + 0.035 * sin(a * 6) + 0.02 * sin(a * 11 + 1); if (y < edge) { const r = hypot(x, z), k = 1 - min(1, (edge - y) * 3); position.setXYZ(i, (x / r) * (0.33 + (r - 0.33) * 0.9), edge * 0.9 - 0.02 * (1 - k), (z / r) * (0.33 + (r - 0.33) * 0.9)); } }
  icing.computeVertexNormals(); icing.translate(0, 0.12, -HOOP.pole);
  const sweets = Array.from({ length: 34 }, (_, i) => { const a = i * 2.4, v = PI * (0.16 + 0.66 * ((i * 0.618) % 1)), r = 0.163, one = new THREE.CapsuleGeometry(0.012, 0.04, 4, 8).rotateZ(PI / 2).rotateY(i * 1.7).rotateX(0); return tint(one.translate((0.33 + r * cos(v)) * sin(a), 0.12 + r * sin(v), -HOOP.pole + (0.33 + r * cos(v)) * cos(a)), ["#ff6fae", "#ffd45e", "#6fd6b0", "#6cc0f5", "#ffffff"][i % 5]); });
  return { pole, ring: together(ring), net: rainbow(together(lines), (X, Y) => -Y / HOOP.net * 0.98), plump: tint(plump, "#ff5b9f"), front: tint(front, "#ff92c2"), pearls: together(pearls), star: ringed, donut: together([tint(dough, "#f2c287"), tint(icing, "#c9a5f5"), ...sweets]) };
}
export default function Snow360MeadowGoals({ friend, character, sounds, draws, mobile }) {
  const { sports } = friend, [near, setNear] = useState(false), refs = { foot: useRef(null), basket: useRef(null) }, face = useRef([]), hoop = useRef(null), stars = useRef(null);
  const made = useMemo(() => {
    const poke = { goal: { value: new THREE.Vector4(0, 0.8, 0, 0) }, hoop: { value: new THREE.Vector4(0, -9, 0, 0) }, swing: { value: 0 } }, own = [];
    const mat = (more, bend = null) => { const m = candyLook(more, bend && { name: bend, uniforms: { uPoke: poke[bend], uSwing: poke.swing }, head: "uniform vec4 uPoke; uniform float uSwing;", lines: bend === "goal"
      ? "{ vec2 far = position.xy - uPoke.xy; float free = smoothstep(-0.12, -0.7, position.z) * smoothstep(1.66, 1.35, abs(position.x)) * smoothstep(0.0, 0.3, position.y); transformed.z -= uPoke.z * free * exp(-dot(far, far) / 0.34); }"
      : "{ float k = clamp(-position.y / 0.65, 0.0, 1.0); transformed.y += uSwing * 0.62 * k * k; transformed.xz *= 1.0 + abs(uSwing) * 0.5 * k * (1.0 - 0.6 * k); vec3 d = transformed - uPoke.xyz; float l = length(d); if (l < uPoke.w) transformed = uPoke.xyz + d / max(l, 1e-4) * uPoke.w; }" }); own.push(m); return m; };
    const pink = candy(["#ff5c9d", "#fff7fb", "#ffb2d2", "#fff7fb"]), mint = candy(["#7a6cf0", "#fbf9ff", "#7fd8f2", "#fbf9ff"]), snow = new THREE.MeshStandardMaterial({ color: new THREE.Color(1.2, 1.2, 1.24), roughness: 0.95 });
    return {
      poke, own, maps: [pink, mint], snow, goal: goalShapes(), hoop: hoopShapes(), face: faceShapes(),
      posts: mat({ map: pink }), pole: mat({ map: mint }), white: mat({ vertexColors: true, roughness: 0.45 }), netGoal: mat({ vertexColors: true, roughness: 0.8, clearcoat: 0 }, "goal"), netHoop: mat({ vertexColors: true, roughness: 0.8, clearcoat: 0 }, "hoop"),
      gold: mat({ color: "#ffc93c", roughness: 0.22 }), sweet: mat({ vertexColors: true, roughness: 0.24, clearcoat: 0.8 }), heart: mat({ vertexColors: true, roughness: 0.2, clearcoat: 0.9 }),
    };
  }, []);
  const spots = useMemo(() => ({
    shade: createSpots(4, { colour: "#5d6fa8", shape: "pow(1.0 - d, 1.5) * 0.7", renderOrder: 1 }), puffs: createSpots(50, { flat: false, shape: "1.0 - smoothstep(0.1, 1.0, d)", renderOrder: 5 }),
    stars: createSpots(80, { flat: false, colour: "#ffd35c", shape: STAR, renderOrder: 6 }), hearts: createSpots(40, { flat: false, colour: "#ff6fa5", shape: HEART, renderOrder: 6 }), paper: PAPER.map((colour) => createSpots(24, { flat: false, colour, shape: "1.0", renderOrder: 6 })),
  }), []);
  useEffect(() => () => {
    for (const group of [made.goal, made.hoop, made.face]) for (const shape of Object.values(group)) shape.dispose();
    for (const m of [...made.own, made.snow, ...made.maps]) m.dispose(); for (const mesh of Object.values(spots).flat()) mesh.userData.dispose();
  }, [made, spots]);

  useEffect(() => {
    const last = {}, v = V(0, 0, 0), arms = V(0, 0, 0); let glad = 0, bounce = 0, wide = false, time = 0;
    const puff = (...how) => puffs(spots.puffs, ...how);
    const draw = (dt, camera, place) => {
      time += dt; const { balls, nets } = sports, close = hypot(place.x + 12.5, place.z + 21.5) < NEAR, all = Object.values(balls); if (!wide && (close || all.some((b) => hypot(b.x - place.x, b.z - place.z) < NEAR))) { wide = true; setNear(true); }
      const night = NIGHT_NOW.value; for (const m of made.own) m.emissiveIntensity = (m === made.heart ? 0.3 : 0.05) + 0.26 * night; made.snow.color.setScalar(1.2);
      if (!wide && !glad) { for (const mesh of Object.values(spots).flat()) mesh.userData.update(dt); return; }
      for (const { kind, x, y, z, strong } of sports.calls.splice(0)) {
        const near0 = 1 / (1 + max(0, hypot(x - place.x, z - place.z) - 6) * 0.08); sounds.play(kind, { strong: strong * near0 }); const low = ground(x, z);
        if (kind === "bounce") for (let k = 0; k < 9 * strong; k++) puff(x, low, z, 0.09, 1);
        if (kind === "kick") for (let k = 0; k < 14; k++) puff(x, low, z, 0.1, 1.6);
        if (kind === "ping" || kind === "bonk" || kind === "rim") for (let k = 0; k < (kind === "rim" ? 2 : 7); k++) rise(spots.stars, x, y, z, { size: 0.06, up: 0.8, out: 1.4, life: 0.6 });
        if (kind === "net" || kind === "swish") { glad = 2.2; bounce = 1; const many = mobile ? 0.6 : 1, n = 22 + 12 * (sports.more ?? 0); for (let k = 0; k < n * many; k++) rise(spots.stars, x, y, z, { size: 0.11, up: 2.2, out: 2.4 }); for (let k = 0; k < 12 * many; k++) rise(spots.hearts, x, y, z, { size: 0.12, up: 2, out: 1.8, falls: 1.2 }); for (const mesh of spots.paper) for (let k = 0; k < 9 * many; k++) rise(mesh, x, y + 0.2, z, { size: 0.045, up: 3, out: 2.4, life: 2.2, falls: 2.4 }); }
        if (kind === "dribble") for (let k = 0; k < 4 + 8 * strong; k++) puff(x, low, z, 0.08, 0.8);
        if (kind === "kick" || kind === "toss") { const one = last[Object.keys(balls).find((name) => abs(balls[name].x - x) + abs(balls[name].z - z) < 0.01)]; if (one) { const h = friend.heading, way = kind === "kick" ? 11 : -7; one.w.set(cos(h) * way, 0, -sin(h) * way); one.flies = true; } }
      }
      // The heart is glad, and everything wobbles a little.
      glad = max(0, glad - dt); bounce *= exp(-dt * 2.6); const wobble = bounce * sin(time * 17) * 0.09; face.current.forEach((mesh, i) => { if (mesh) mesh.visible = (glad > 0) === (i === 1); }); if (hoop.current) { hoop.current.scale.setScalar(1 + wobble * 0.7); hoop.current.rotation.z = wobble * 0.25; } if (stars.current) stars.current.position.y = abs(wobble) * 0.5;
      const { side, up, push } = nets.goal; made.poke.goal.value.set(side, up, push, 0); made.poke.swing.value = nets.hoop.swing;
      let inNet = null;
      for (const [name, b] of Object.entries(balls)) {
        const mesh = refs[name].current, one = last[name] ??= {}; if (!mesh) continue; mesh.visible = b.shown > 0.01;
        // In both arms, or on the way into them or out of them.
        const { thing } = b, held = b.out ? b.grip : friend.carries === thing || friend.thing === thing ? thing.hold : 0, still = b.out && friend.mode === "plays" && sports.game && !sports.game.gone;
        v.set(b.x, b.y, b.z); if (held > 0) v.lerp(carriedPlace(character, arms, BIG_BALL), held); const low = b.out || held ? ground(v.x, v.z) : thing.y;
        rolls(one, b, b.out ? ground(b.x, b.z) : b.y - b.r - b.hop, dt, still ? 1 : held, friend.heading); mesh.position.copy(v); mesh.quaternion.copy(one.q); mesh.scale.setScalar(max(1e-3, b.r * b.shown));
        const high = max(0, v.y - low - b.r); spots.shade.userData.add({ x: v.x, y: low + 0.016, z: v.z, wide: b.r * (1.15 + 0.25 * high), life: 1e-4, age: -dt - 1e-3, strong: () => (thing.drift ? 0 : 0.95 * b.shown) / (1 + 1.1 * high) });
        if (one.flies && b.out && random() < dt * 40) rise(spots.stars, v.x, v.y, v.z, { size: 0.05, up: 0.2, out: 0.4, life: 0.5, falls: 0.4 });
        const hx = b.x - SPORTS.hoop.x, hz = b.z - SPORTS.hoop.z; if (b.out && hypot(hx, hz) < 1 && b.y > 0.9) inNet = b;
      }
      if (inNet) { const h = SPORTS.hoop, dx = inNet.x - h.x, dz = inNet.z - h.z; made.poke.hoop.value.set(dx * cos(h.turn) - dz * sin(h.turn), inNet.y - ground(h.x, h.z) - HOOP.high, dx * sin(h.turn) + dz * cos(h.turn), inNet.r + 0.018); } else made.poke.hoop.value.set(0, -9, 0, 0);
      for (const mesh of Object.values(spots).flat()) mesh.userData.update(dt);
    };
    draws.current.add(draw); return () => { draws.current.delete(draw); };
  }, [draws, friend, sports, character, made, spots, sounds, mobile]); // eslint-disable-line react-hooks/exhaustive-deps

  const g = SPORTS.goal, h = SPORTS.hoop, solid = { castShadow: true, receiveShadow: true };
  return <>
    <group position={[g.x, ground(g.x, g.z), g.z]} rotation={[0, g.turn, 0]}>
      <mesh geometry={made.goal.frame} material={made.posts} {...solid} /><mesh geometry={made.goal.back} material={made.white} castShadow /><mesh geometry={made.goal.net} material={made.netGoal} frustumCulled={false} castShadow />
      <mesh geometry={made.goal.heaps} material={made.snow} receiveShadow /><group ref={stars}><mesh geometry={made.goal.stars} material={made.gold} castShadow /></group>
    </group>
    <group position={[h.x, ground(h.x, h.z), h.z]} rotation={[0, h.turn, 0]}>
      <mesh geometry={made.hoop.pole} material={made.pole} {...solid} /><mesh geometry={made.hoop.donut} material={made.sweet} {...solid} />
      <group position={[0, HOOP.high, 0]}>
        <mesh geometry={made.hoop.ring} material={made.sweet} {...solid} /><mesh geometry={made.hoop.net} material={made.netHoop} frustumCulled={false} castShadow />
        <group ref={hoop} position={[0, HEARTS.y, HEARTS.z]}>
          <mesh geometry={made.hoop.plump} material={made.heart} {...solid} /><mesh geometry={made.hoop.front} material={made.heart} receiveShadow /><mesh geometry={made.hoop.pearls} material={made.white} castShadow />
          <mesh geometry={made.hoop.star} material={made.gold} position={[0, -0.24, 0.128]} />
          {[made.face.calm, made.face.glad].map((shape, i) => <mesh key={i} ref={(mesh) => { face.current[i] = mesh; }} geometry={shape} material={made.sweet} position={[0, 0.3, 0.128]} visible={i === 0} />)}
        </group>
      </group>
    </group>
    {near && Object.keys(refs).map((kind) => <Suspense key={kind} fallback={null}><Ball kind={kind} ref={refs[kind]} /></Suspense>)}
    {Object.values(spots).flat().map((mesh) => <primitive key={mesh.uuid} object={mesh} dispose={null} />)}
  </>;
}
