"use client";
/** Draws the tennis court of snow360Tennis.js: the plump cloud with its face, the little net with ten pearls, the heart-shaped racket in its stand or in the paw, and the ball. */
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { tint } from "./Snow360MeadowJellies";
import { Ball, HEART, PAPER, STAR, ball, candy, candyLook, cushion, faceShapes, heartLine, puffs, rainbow, rise, rolls, rope, starLine, striped, together } from "./Snow360MeadowCandy";
import { NIGHT_NOW } from "./snow360MeadowDay";
import { MOVES } from "./snow360Spares";
import { createSpots } from "./snow360Spots";
import { COURT, PEARLS, RALLY, STROKE } from "./snow360Tennis";
import { SPORTS, ground } from "./snow360Meadow";

const { PI, sin, cos, min, max, abs, hypot, random, exp } = Math, V = (x, y, z) => new THREE.Vector3(x, y, z), at = SPORTS.tennis;
/** So near the ball is loaded. */
const NEAR = 10, GLOWS = ["#ff6fae", "#ff9a6a", "#ffc94d", "#62d0a5", "#5fb9f2", "#a98bf0"].map((c) => new THREE.Color(c)), PALE = new THREE.Color("#ffe9f4");

// ---------------------------------------------------------------- the cloud
/** Its puffs: x, y, z, radius. They melt into each other. */
const PUFFS = [[0, 0.74, 0, 0.62], [-0.72, 0.66, -0.02, 0.43], [0.74, 0.62, -0.02, 0.45], [-0.42, 1.22, -0.04, 0.42], [0.36, 1.32, -0.04, 0.47], [-1.12, 0.36, 0, 0.35], [1.14, 0.33, 0, 0.33], [-0.68, 0.24, 0.14, 0.32], [0.64, 0.22, 0.14, 0.31], [0, 0.22, 0.18, 0.34]], FLAT = 0.66, MELT = 0.075;
function away(x, y, z) {
  let d = 9; for (const [a, b, c, r] of PUFFS) { const one = hypot(x - a, y - b, (z - c) / FLAT) - r, h = min(1, max(0, 0.5 + (0.5 * (d - one)) / MELT)); d = d + (one - d) * h - MELT * h * (1 - h); }
  return d;
}
/** From outside towards the middle, until it is met. */
function meets(from, dir) { const p = from.clone(); for (let i = 0; i < 90; i++) { const d = away(p.x, p.y, p.z); if (d < 0.002) break; p.addScaledVector(dir, d * 0.6); if (p.z < -2 && dir.z < -0.9) break; } return p; }
function cloudShape() {
  const shape = new THREE.SphereGeometry(1, 104, 68), { position, normal } = shape.attributes, mid = V(0, 0.72, 0), dir = V(0, 0, 0), up = new THREE.Color("#bff1ff"), low = new THREE.Color("#a99bff"), c = new THREE.Color(), all = new Float32Array(position.count * 3), e = 0.012;
  for (let i = 0; i < position.count; i++) {
    dir.fromBufferAttribute(position, i); const p = meets(mid.clone().addScaledVector(dir, 2.6), dir.negate()); p.y = max(p.y, -0.06); position.setXYZ(i, p.x, p.y, p.z);
    dir.set(away(p.x + e, p.y, p.z) - away(p.x - e, p.y, p.z), away(p.x, p.y + e, p.z) - away(p.x, p.y - e, p.z), away(p.x, p.y, p.z + e) - away(p.x, p.y, p.z - e)).normalize(); normal.setXYZ(i, dir.x, dir.y, dir.z);
    const u = min(1, max(0, 0.62 * (p.y / 1.75) + 0.24 + 0.3 * dir.y)); c.copy(low).lerp(up, u * u * (3 - 2 * u)).toArray(all, i * 3);
  }
  return shape.setAttribute("color", new THREE.BufferAttribute(all, 3));
}
/** Lays something flat on to the front of the cloud. */
function onto(shape, grow, y0, lift) {
  const { position } = shape.attributes, from = V(0, 0, 0), dir = V(0, 0, -1);
  for (let i = 0; i < position.count; i++) { const x = position.getX(i) * grow, y = position.getY(i) * grow + y0; from.set(x, y, 1.4); position.setXYZ(i, x, y, meets(from, dir).z + position.getZ(i) * grow + lift); }
  shape.computeVertexNormals(); return shape;
}

// ---------------------------------------------------------------- net and racket
function netShapes() {
  const x = COURT.wide, y = COURT.net, sag = (u) => 0.035 * (1 - u * u), top = (X) => y - sag(X / x), lines = [], posts = [-1, 1].map((side) => striped([V(side * x, -0.1, 0), V(side * x, 0.2, 0), V(side * x, 0.45, 0), V(side * x, y + 0.13, 0)], 0.06, 0.24, 40));
  for (let i = 1, n = Math.round((2 * x) / 0.16); i < n; i++) { const X = -x + (i / n) * 2 * x; lines.push(rope([V(X, 0.05, 0), V(X, y / 2, 0), V(X, top(X), 0)], 0.0095, 6)); }
  for (let k = 0; k < 3; k++) lines.push(rope(Array.from({ length: 9 }, (_, i) => { const u = (i / 8) * 2 - 1; return V(u * x, 0.06 + k * 0.145 - sag(u) * k * 0.3, 0); }), 0.0095, 40));
  const cord = tint(rope(Array.from({ length: 11 }, (_, i) => { const u = (i / 10) * 2 - 1; return V(u * x, top(u * x), 0); }), 0.026, 60, 14), "#fffafd"), knobs = [-1, 1].map((side) => cushion(heartLine(0.15, 52), 0.07, 0.9, 7).translate(side * x, y + 0.2, 0)), heaps = [-1, 1].map((side) => new THREE.SphereGeometry(0.17, 26, 12, 0, 2 * PI, 0, PI / 2).scale(1.1, 0.45, 1).translate(side * x, -0.015, 0));
  const pearls = Array.from({ length: PEARLS }, (_, i) => { const X = (((i + 0.5) / PEARLS) * 2 - 1) * (x - 0.1); return V(X, top(X) + 0.012, 0); });
  return { posts: together(posts), lines: rainbow(together(lines), (X) => (X + x) / (2 * x)), cord, knobs: together(knobs), heaps: together(heaps), pearl: new THREE.SphereGeometry(0.058, 20, 14), places: pearls };
}
/** The racket: its grip in the paw at 0, its face to +z, the middle of its heart REACH above the grip. */
const REACH = 0.47, HEAD = 0.27;
function racketShapes() {
  const line = heartLine(HEAD), tip = min(...line.map(([, y]) => y)), up = REACH, frame = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(line.filter((_, i) => i % 2 === 0).map(([x, y]) => V(x, y + up, 0)), true), 150, 0.027, 14, true), lines = [], step = 0.052;
  const inside = (x, y) => { let odd = false; for (let i = 0, j = line.length - 1; i < line.length; j = i++) { const [a, b] = line[i], [c, d] = line[j]; if (b > y !== d > y && x < ((c - a) * (y - b)) / (d - b) + a) odd = !odd; } return odd; };
  const spans = (test) => { const out = []; let from = null; for (let s = -HEAD * 1.2; s <= HEAD * 1.2; s += 0.004) { const now = test(s); if (now && from === null) from = s; if (!now && from !== null) { if (s - from > 0.03) out.push([from, s]); from = null; } } return out; };
  for (let k = -6; k <= 6; k++) { const s = k * step; for (const [a, b] of spans((y) => inside(s, y))) lines.push(rope([V(s, a + up, 0.004), V(s, (a + b) / 2 + up, 0.004), V(s, b + up, 0.004)], 0.0055, 4)); for (const [a, b] of spans((x) => inside(x, s))) lines.push(rope([V(a, s + up, -0.004), V((a + b) / 2, s + up, -0.004), V(b, s + up, -0.004)], 0.0055, 4)); }
  const handle = striped([V(0, -0.1, 0), V(0, 0, 0), V(0, 0.1, 0), V(0, tip + up + 0.02, 0)], 0.032, 0.11, 30), knob = ball(0.045, 0, -0.105, 0, "#ffc93c", [1, 0.75, 1]), star = tint(cushion(starLine(0.075).filter((_, i) => i % 2 === 0), 0.03, 0.9, 5).translate(0, tip + up + 0.005, 0.012), "#ffc93c");
  return { frame: tint(frame, "#ff4f97"), strings: rainbow(together(lines), (x, y) => 0.5 + (x * 0.5 + (y - up) * 0.8) / (2 * HEAD)), handle, gold: together([knob, star]) };
}
/** How it is held between two strokes and through a stroke, seen from the friend [right, up, ahead]: where it points, and where its face looks. */
const HOLDS = [[0, [0.42, 0.68, 0.6], [-0.2, -0.55, 0.81]], [0.22, [0.76, 0.2, -0.62], [0.62, 0.12, 0.78]], [0.33, [0.93, 0.02, -0.2], [0.2, 0.02, 0.98]], [STROKE.meets, [0.97, 0.1, 0.18], [-0.18, 0.1, 0.98]], [0.52, [0.5, 0.42, 0.76], [-0.62, -0.3, 0.72]], [0.64, [-0.74, 0.12, 0.66], [0.3, -0.62, 0.72]], [0.76, [-0.72, 0.14, 0.68], [0.3, -0.62, 0.72]], [0.88, [0, 0.42, 0.9], [0, -0.8, 0.5]], [1, [0.42, 0.68, 0.6], [-0.2, -0.55, 0.81]]];
function holds(share, heading, out, tools) {
  let i = 1; while (i < HOLDS.length - 1 && share > HOLDS[i][0]) i++; const [a, b] = [HOLDS[i - 1], HOLDS[i]], u = min(1, max(0, (share - a[0]) / (b[0] - a[0]))), { d, n, r, m } = tools, [s, c] = [sin(heading), cos(heading)];
  const world = (v, k) => { const [x, y, z] = [0, 1, 2].map((j) => a[k][j] + (b[k][j] - a[k][j]) * u); return v.set(z * s - x * c, y, z * c + x * s); };
  world(d, 1).normalize(); world(n, 2).addScaledVector(d, -n.dot(d)).normalize(); r.crossVectors(d, n); return out.setFromRotationMatrix(m.makeBasis(r, d, n));
}

export default function Snow360MeadowTennis({ friend, character, sounds, draws, mobile }) {
  const { tennis } = friend, [near, setNear] = useState(false), ballRef = useRef(null), refs = useRef({ face: [] });
  const made = useMemo(() => {
    const poke = { value: new THREE.Vector4(0, 1, 0, 0) }, own = [], mat = (more, bend) => { const m = candyLook(more, bend); own.push(m); return m; }, pink = candy(["#ff5c9d", "#fff7fb", "#ffd05c", "#fff7fb"]), grip = candy(["#7a6cf0", "#fbf9ff", "#7fd8f2", "#fbf9ff"]);
    const dent = { name: "cloud", uniforms: { uPoke: poke }, head: "uniform vec4 uPoke;", lines: "{ vec2 far = position.xy - uPoke.xy; float front = smoothstep(-0.05, 0.2, position.z); transformed.z -= uPoke.z * front * exp(-dot(far, far) / 0.09); transformed.xy += normalize(far + 1e-4) * uPoke.z * 0.3 * exp(-dot(far, far) / 0.4) * front; }" };
    const { calm, glad } = faceShapes();
    const pearls = new THREE.InstancedMesh(new THREE.BufferGeometry(), mat({ roughness: 0.12, clearcoat: 1 }), PEARLS), net = netShapes(); pearls.geometry = net.pearl; net.places.forEach((p, i) => { pearls.setMatrixAt(i, new THREE.Matrix4().setPosition(p)); pearls.setColorAt(i, PALE); }); pearls.castShadow = true; pearls.frustumCulled = false; Object.assign(pearls.userData, MOVES);
    return { poke, own, maps: [pink, grip], pearls, cloud: cloudShape(), face: { calm: onto(calm, 1.62, 1.02, 0.006), glad: onto(glad, 1.62, 1.02, 0.006) }, net, racket: racketShapes(), snow: new THREE.MeshStandardMaterial({ color: new THREE.Color(1.2, 1.2, 1.24), roughness: 0.95 }),
      soft: mat({ vertexColors: true, roughness: 0.38, clearcoat: 0.45 }, dent), eyes: mat({ vertexColors: true, roughness: 0.24, clearcoat: 0.8 }, dent), posts: mat({ map: pink }), grip: mat({ map: grip }), plain: mat({ vertexColors: true, roughness: 0.4 }), shiny: mat({ vertexColors: true, roughness: 0.2, clearcoat: 0.9 }), hearts: mat({ color: "#ff5b9f", roughness: 0.2, clearcoat: 0.9 }) };
  }, []);
  const spots = useMemo(() => ({
    shade: createSpots(3, { colour: "#5d6fa8", shape: "pow(1.0 - d, 1.5) * 0.7", renderOrder: 1 }), puffs: createSpots(40, { flat: false, shape: "1.0 - smoothstep(0.1, 1.0, d)", renderOrder: 5 }), glow: createSpots(2, { flat: false, colour: "#fff3a0", shape: "pow(1.0 - d, 2.0)", renderOrder: 5 }), ring: createSpots(2, { flat: false, colour: "#ff4f97", shape: "smoothstep(0.76, 0.84, d) * (1.0 - smoothstep(0.92, 1.0, d))", renderOrder: 7 }),
    stars: createSpots(90, { flat: false, colour: "#ffd35c", shape: STAR, renderOrder: 6 }), hearts: createSpots(40, { flat: false, colour: "#ff6fa5", shape: HEART, renderOrder: 6 }), paper: PAPER.map((colour) => createSpots(24, { flat: false, colour, shape: "1.0", renderOrder: 6 })),
  }), []);
  useEffect(() => () => {
    const { net, racket } = made; for (const shape of [made.cloud, made.face.calm, made.face.glad, net.posts, net.lines, net.cord, net.knobs, net.heaps, net.pearl, ...Object.values(racket)]) shape.dispose();
    for (const m of [...made.own, ...made.maps, made.snow, made.pearls]) m.dispose(); for (const mesh of Object.values(spots).flat()) mesh.userData.dispose();
  }, [made, spots]);

  useEffect(() => {
    const one = {}, stand = tennis.court.at(...COURT.stand), rest = V(stand.x, ground(stand.x, stand.z) + 0.24, stand.z), leans = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.12, at.turn - 0.25, 0.14)), q = new THREE.Quaternion(), held = new THREE.Quaternion(), paw = V(0, 0, 0), c = new THREE.Color(), m4 = new THREE.Matrix4(), tools = { d: V(0, 0, 0), n: V(0, 0, 0), r: V(0, 0, 0), m: new THREE.Matrix4() }, glows = new Float32Array(PEARLS);
    let glad = 0, wide = false, time = 0, bone = null, lit = -1, bounce = 0;
    const draw = (dt, camera, place) => {
      time += dt; const { ball: b, racket, wall, game } = tennis, close = hypot(place.x - at.x, place.z - at.z) < NEAR; if (!wide && (close || hypot(b.x - place.x, b.z - place.z) < NEAR)) { wide = true; setNear(true); }
      const night = NIGHT_NOW.value; for (const m of made.own) m.emissiveIntensity = (m === made.soft ? 0.16 : 0.06) + 0.26 * night;
      const many = mobile ? 0.6 : 1;
      for (const { kind, x, y, z, strong } of tennis.calls.splice(0)) {
        sounds.play(kind === "bounce" ? "tick" : kind === "dribble" ? "tick" : kind === "bonk" ? "boop" : kind, { strong: strong / (1 + max(0, hypot(x - place.x, z - place.z) - 6) * 0.08), count: game?.count ?? 0 }); const low = ground(x, z);
        if (kind === "bounce") for (let k = 0; k < 6 * strong; k++) puffs(spots.puffs, x, low, z, 0.06, 0.7);
        if (kind === "pock") { for (let k = 0; k < 10 * many; k++) rise(spots.stars, x, y, z, { size: 0.07, up: 1, out: 1.8, life: 0.6 }); one.w?.set(cos(friend.heading) * -14, 0, sin(friend.heading) * 14); one.flies = true; }
        if (kind === "bonk") { glad = max(glad, 0.55); for (let k = 0; k < 7 * many; k++) rise(spots.hearts, x, y, z, { size: 0.07, up: 0.9, out: 1.2, life: 0.8 }); if (one.w) { one.w.negate(); one.flies = true; } }
        if (kind === "row" || kind === "party") { glad = 2.4; bounce = 1; const n = kind === "party" ? 1.8 : 1; for (let k = 0; k < 26 * many * n; k++) rise(spots.stars, x, y, z, { size: 0.11, up: 2.4, out: 3 }); for (let k = 0; k < 12 * many * n; k++) rise(spots.hearts, x, y, z, { size: 0.12, up: 2, out: 2.4, falls: 1.2 }); for (const mesh of spots.paper) for (let k = 0; k < 7 * many * n; k++) rise(mesh, x, y + 0.2, z, { size: 0.045, up: 3, out: 3, life: 2.2, falls: 2.4 }); }
      }
      // The cloud: dented where the ball hits it, glad for a moment, and always breathing a little.
      glad = max(0, glad - dt); bounce *= exp(-dt * 2.2); const { cloud, face, racket: thing } = refs.current; made.poke.value.set(wall.side, wall.up, wall.push * 1.6, 0);
      if (cloud) { const wobble = bounce * sin(time * 15) * 0.07 + 0.012 * sin(time * 1.7); cloud.scale.set(1 - wobble * 0.6 + abs(wall.push) * 0.18, 1 + wobble - abs(wall.push) * 0.12, 1); cloud.position.y = max(0, bounce * abs(sin(time * 7.5)) * 0.16); cloud.rotation.x = -wall.push * 0.35; }
      face.forEach((mesh, i) => { if (mesh) mesh.visible = (glad > 0) === (i === 1); });
      // The pearls on the net: one more with every stroke.
      let moves = tennis.lit !== lit; lit = tennis.lit; for (let i = 0; i < PEARLS; i++) { const to = i < lit ? 1 : 0; if (abs(glows[i] - to) < 0.004) { glows[i] = to; continue; } glows[i] += (to - glows[i]) * (1 - exp(-dt * 7)); moves = true; }
      if (moves) { for (let i = 0; i < PEARLS; i++) { const g = glows[i], k = (i / (PEARLS - 1)) * (GLOWS.length - 1), j = min(GLOWS.length - 2, Math.floor(k)); c.copy(GLOWS[j]).lerp(GLOWS[j + 1], k - j).multiplyScalar(1.35).lerp(PALE, 1 - g); made.pearls.setColorAt(i, c); m4.makeScale(...Array(3).fill(1 + 0.42 * g + 0.5 * g * (1 - g))).setPosition(made.net.places[i]); made.pearls.setMatrixAt(i, m4); } made.pearls.instanceColor.needsUpdate = made.pearls.instanceMatrix.needsUpdate = true; }
      // The racket: in its stand, in the paw, or on the way.
      if (!bone?.parent) bone = character.getObjectByName("Bone_011");
      if (thing) {
        const { grip } = racket, u = grip * grip * (3 - 2 * grip); thing.position.copy(rest); thing.quaternion.copy(leans);
        if (u > 0 && bone) { holds(tennis.share ?? 0, friend.heading, q, tools); if (u < 0.05) held.copy(q); else held.slerp(q, 1 - exp(-dt * 34)); bone.getWorldPosition(paw); thing.position.lerp(paw, u); thing.position.y += 0.5 * sin(PI * u); thing.quaternion.slerp(held, u); }
      }
      const mesh = ballRef.current;
      if (mesh) {
        const low = b.out ? ground(b.x, b.z) : b.thing.y; rolls(one, b, low, dt, 0, friend.heading); mesh.position.set(b.x, b.y, b.z); mesh.quaternion.copy(one.q); mesh.scale.setScalar(max(1e-3, b.r * b.shown)); const high = max(0, b.y - low - b.r);
        spots.shade.userData.add({ x: b.x, y: low + 0.016, z: b.z, wide: b.r * (1.3 + 0.5 * high), life: 1e-4, age: -dt - 1e-3, strong: () => (b.thing.drift ? 0 : b.shown) / (1 + 0.7 * high) });
        if (b.out && game && game.phase !== "ends") {
          spots.glow.userData.add({ x: b.x, y: b.y, z: b.z, wide: b.r * 2.6, life: 1e-4, age: -dt - 1e-3, strong: () => 0.42 }); if (["out", "back", "up"].includes(game.phase) && random() < dt * 60) rise(spots.stars, b.x, b.y, b.z, { size: 0.05, up: 0.15, out: 0.25, life: 0.5, falls: 0.3 });
          if (game.open) spots.ring.userData.add({ x: b.x, y: b.y, z: b.z, wide: b.r * 1.35 + 0.34 * min(1, game.left / RALLY.early), life: 1e-4, age: -dt - 1e-3, strong: () => 0.95 }); // closes round the ball: now!
        }
      }
      for (const mesh of Object.values(spots).flat()) mesh.userData.update(dt);
    };
    draws.current.add(draw); return () => { draws.current.delete(draw); };
  }, [draws, friend, tennis, character, made, spots, sounds, mobile]);

  const { net, racket } = made, solid = { castShadow: true, receiveShadow: true }, y = ground(at.x, at.z), away0 = COURT.wall, stand = tennis.court.of(tennis.court.at(...COURT.stand));
  return <>
    <group position={[at.x, y, at.z]} rotation={[0, at.turn, 0]}>
      <mesh geometry={net.posts} material={made.posts} {...solid} /><mesh geometry={net.lines} material={made.plain} castShadow /><mesh geometry={net.cord} material={made.plain} castShadow /><mesh geometry={net.knobs} material={made.hearts} castShadow /><mesh geometry={net.heaps} material={made.snow} receiveShadow />
      <primitive object={made.pearls} dispose={null} />
      <group position={[0, 0, away0]}><group ref={(o) => { refs.current.cloud = o; }}>
        <mesh geometry={made.cloud} material={made.soft} {...solid} />{[made.face.calm, made.face.glad].map((shape, i) => <mesh key={i} ref={(mesh) => { refs.current.face[i] = mesh; }} geometry={shape} material={made.eyes} visible={i === 0} />)}
      </group></group>
      <mesh position={[stand.side, -0.02, stand.ahead]} material={made.snow} receiveShadow><sphereGeometry args={[0.24, 30, 14, 0, 2 * PI, 0, PI / 2]} /></mesh>
    </group>
    <group ref={(o) => { refs.current.racket = o; }}>
      <mesh geometry={racket.frame} material={made.shiny} castShadow /><mesh geometry={racket.strings} material={made.plain} castShadow /><mesh geometry={racket.handle} material={made.grip} castShadow /><mesh geometry={racket.gold} material={made.shiny} castShadow />
    </group>
    {near && <Suspense fallback={null}><Ball kind="tennis" ref={ballRef} /></Suspense>}
    {Object.values(spots).flat().map((mesh) => <primitive key={mesh.uuid} object={mesh} dispose={null} />)}
  </>;
}
