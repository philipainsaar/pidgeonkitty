"use client";

import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { POND, POOL_MID, RAPIDS, pooled } from "./snow360Meadow";
import { NIGHT_NOW } from "./snow360MeadowDay";
import { createSpots } from "./snow360Spots";
import { BUBBLE } from "./snow360WaterSlide";
import { FALLS, WATER_TIME, WAVES } from "./Snow360MeadowPool";

const { PI, sin, cos, min, max, hypot, random } = Math, any = (a, b) => a + random() * (b - a);
const smooth = (a, b, v) => { const u = min(1, max(0, (v - a) / (b - a))); return u * u * (3 - 2 * u); };

/** Soap: seen through in the middle, with colours that wander at its edge. */
export const soap = () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, toneMapped: false, uniforms: { uTime: WATER_TIME, uNight: NIGHT_NOW },
  vertexShader: /* glsl */ `
    varying vec3 vN, vPlace, vLocal; uniform float uTime;
    void main() {
      vec3 at = position; at *= 1.0 + 0.022 * sin(uTime * 3.1 + at.y * 3.0) * sin(uTime * 2.3 + at.x * 3.6); mat4 m = modelMatrix;
      #ifdef USE_INSTANCING
        m = modelMatrix * instanceMatrix;
      #endif
      vLocal = position; vec4 world = m * vec4(at, 1.0); vPlace = world.xyz; vN = normalize(mat3(m) * normal); gl_Position = projectionMatrix * viewMatrix * world;
    }`,
  fragmentShader: /* glsl */ `
    varying vec3 vN, vPlace, vLocal; uniform float uTime, uNight;
    void main() {
      vec3 n = normalize(vN), eye = normalize(cameraPosition - vPlace); float edge = 1.0 - abs(dot(n, eye)), film = edge * 1.3 + 0.35 * sin(vLocal.y * 3.0 + uTime * 0.9 + 1.4 * sin(vLocal.x * 2.6 - uTime * 0.7));
      vec3 colour = 0.72 + 0.28 * cos(6.2831853 * (film + vec3(0.0, 0.33, 0.67))); colour = mix(colour, vec3(1.0), 0.35 + 0.3 * pow(edge, 4.0));
      float glint = 0.75 * smoothstep(0.972, 0.996, dot(n, normalize(vec3(-0.5, 1.0, -0.42) + eye * 0.75))) + 0.4 * smoothstep(0.985, 0.998, dot(n, normalize(vec3(0.5, -0.7, 0.3) + eye * 0.7)));
      gl_FragColor = vec4(colour * mix(1.0, 0.72, uNight) + glint, 0.08 + 0.74 * pow(edge, 2.2) + 0.8 * glint);
      #include <colorspace_fragment>
    }`,
});

/** A crown of water: it shoots up in a ring and falls apart. */
function crown() {
  const N = 72, R = 9, place = [], index = []; for (let i = 0; i <= N; i++) for (let k = 0; k <= R; k++) { place.push((i / N) * 2 * PI, k / R, 0); if (i < N && k < R) { const a = i * (R + 1) + k; index.push(a, a + R + 1, a + 1, a + 1, a + R + 1, a + R + 2); } }
  const shape = new THREE.BufferGeometry(); shape.setAttribute("position", new THREE.Float32BufferAttribute(place, 3)); shape.setIndex(index);
  return [shape, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, uniforms: { uAge: { value: 9 }, uBig: { value: 1 }, uNight: NIGHT_NOW },
    vertexShader: /* glsl */ `
      uniform float uAge, uBig; varying float vUp, vA;
      void main() {
        float a = position.x, u = position.y, jag = 0.62 + 0.38 * sin(a * 9.0) * sin(a * 5.0 + 1.0) + 0.16 * sin(a * 17.0), t = uAge; vUp = u; vA = a;
        float high = max(0.0, (4.4 * t - 5.2 * t * t)) * uBig * jag, wide = (0.42 + 1.25 * t + u * u * (0.24 + 1.0 * t)) * uBig;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(sin(a) * wide, high * u, cos(a) * wide, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uAge, uNight; varying float vUp, vA;
      void main() {
        float streaks = 0.5 + 0.5 * sin(vA * 31.0 + sin(vUp * 6.0 + vA * 3.0) * 1.5), alpha = (0.62 + 0.3 * streaks) * smoothstep(1.0, 0.55 - 0.25 * uAge, vUp * (0.72 + 0.5 * streaks)) * (1.0 - smoothstep(0.45, 0.84, uAge)); if (alpha < 0.01) discard;
        gl_FragColor = vec4(mix(vec3(0.72, 0.93, 1.0), vec3(1.0), max(streaks * 0.6, smoothstep(0.5, 0.95, vUp))) * mix(vec3(1.0), vec3(0.5, 0.52, 0.82), uNight), alpha);
        #include <colorspace_fragment>
      }` })];
}

/** Everything the water does because of a friend: spray in the bends, splashes, rings over the pool, and the bubbles that carry it up. */
export default function Snow360MeadowWaters({ friend, sounds, draws, mobile }) {
  const { water } = friend, ride = useRef(null), waits = useRef([]), foam = useRef(null), crowns = useRef([]), FOAM = mobile ? 26 : 46;
  const made = useMemo(() => ({
    ball: new THREE.SphereGeometry(1, mobile ? 28 : 44, mobile ? 20 : 32), small: new THREE.SphereGeometry(1, 16, 12), soap: soap(), foam: soap(), crowns: [crown(), crown()],
    drops: createSpots(mobile ? 150 : 260, { flat: false, colour: "#f1fcff", shape: "(1.0 - smoothstep(0.45, 1.0, d)) * 0.95", renderOrder: 5 }), mist: createSpots(26, { flat: false, colour: "#f3fbff", shape: "pow(1.0 - d, 1.6) * 0.42", renderOrder: 4 }),
  }), [mobile]);
  useEffect(() => () => { for (const one of [made.ball, made.small, made.soap, made.foam, ...made.crowns.flat()]) one.dispose(); made.drops.userData.dispose(); made.mist.userData.dispose(); }, [made]);
  const bubbles = useMemo(() => { const spots = RAPIDS.lifts.map(({ x, z }) => [x, z, 0.4]); return Array.from({ length: FOAM }, (_, i) => { const [x, z, r] = i % 3 ? [POOL_MID.x, POOL_MID.z, 0] : spots[(i / 3) % 2 | 0]; return { x, z, r, i, age: random(), pace: any(0.11, 0.2), size: any(0.035, 0.1), sway: any(0, 6) }; }); }, [FOAM]);
  useLayoutEffect(() => { foam.current.instanceMatrix.setUsage(THREE.DynamicDrawUsage); }, []);

  useEffect(() => {
    const { drops, mist } = made, now = { event: friend.event?.at, due: 0, haze: 0, wake: 0, wave: 0, crown: 0, was: null }, at = new THREE.Object3D();
    const drop = (x, y, z, vx, vy, vz, wide = 0.03, life = 0.7, floor = -9) => drops.userData.add({ x, y, z, wide: wide * any(0.6, 1.4), life: life * any(0.7, 1.2), strong: (u) => min(1, (1 - u) * 2.4), change: (p, u, t) => { vy -= 6.5 * t; p.x += vx * t; p.y += vy * t; p.z += vz * t; p.long = p.wide * (1 + min(1.6, Math.abs(vy) * 0.3)); if (p.y < floor && vy < 0) p.age = 9; } });
    const wave = (x, z, strong) => { if (pooled(x, z) < 0.1) { WAVES.value[now.wave].set(x, z, 0, strong); now.wave = (now.wave + 1) % 8; } };
    const splash = (x, z, big, vx = 0, vz = 0) => {
      const n = Math.round(big * (mobile ? 40 : 90)); for (let i = 0; i < n; i++) { const a = random() * 2 * PI, out = any(0.5, 2.3) * big; drop(x + sin(a) * 0.35, POND.level + 0.03, z + cos(a) * 0.35, sin(a) * out + vx * 0.25, any(1.6, 4.9) * big ** 0.6, cos(a) * out + vz * 0.25, 0.026 + 0.026 * random() * big, 1.2, POND.level); }
      for (let i = 0; i < 5; i++) mist.userData.add({ x: x + any(-0.5, 0.5), y: POND.level + 0.4 * random(), z: z + any(-0.5, 0.5), wide: 0.5 * big, life: any(0.8, 1.4), strong: (u) => (1 - u) * min(1, u * 6), change: (p, u, t) => { p.wide += t * 0.9; p.y += t * 0.5; } });
      const next = crowns.current[now.crown]; now.crown = (now.crown + 1) % 2; if (next) { next.position.set(x, POND.level, z); next.material.uniforms.uAge.value = 0; next.material.uniforms.uBig.value = 0.55 + 0.55 * big; } wave(x, z, min(1.2, big));
    };
    const pop = (x, y, z) => { for (let i = 0; i < 44; i++) { const a = random() * 2 * PI, b = Math.acos(any(-1, 1)), r = BUBBLE.wide; drop(x + r * sin(b) * sin(a), y + r * cos(b), z + r * sin(b) * cos(a), 1.3 * sin(b) * sin(a), 1.1 * cos(b) + 0.5, 1.3 * sin(b) * cos(a), 0.026, 0.55); } };
    const draw = (dt, camera) => {
      const { place, rapids: r, lift, mode } = friend, wet = mode === "swim" || mode === "ride" || (mode === "dive" && friend.dives.y > POND.level - 0.6);
      for (const one of WAVES.value) one.z += dt;
      if (friend.event && friend.event.at !== now.event) {
        now.event = friend.event.at; const { kind } = friend.event;
        if (kind === "plunge") splash(place.x, place.z, 1.25, sin(friend.heading) * 5, cos(friend.heading) * 5);
        if (kind === "splash" && pooled(place.x, place.z) < 0.2) splash(place.x, place.z, 0.75);
        const wets = { dive: 0.42, surface: 0.34, leap: 0.7, dolphin: 0.85 }[kind], { x: wx, z: wz } = friend.dives ?? place; if (wets) splash(wx, wz, wets, sin(friend.heading) * friend.speed, cos(friend.heading) * friend.speed);
        if (kind === "slosh") for (let i = 0; i < 30; i++) { const a = random() * 2 * PI; drop(place.x + sin(a) * 0.5, place.y - 0.05, place.z + cos(a) * 0.5, sin(a) * 1.5 + sin(friend.heading) * 2.5, any(0.9, 2.6), cos(a) * 1.5 + cos(friend.heading) * 2.5, 0.035, 0.7); }
        if (kind === "pop") pop(place.x, place.y + BUBBLE.middle, place.z);
        if (kind === "ripple") wave(place.x, place.z, 0.3);
      }
      // On the slide: a bow wave on both sides, and a high fan of spray on the outer side of a bend.
      if (r && !r.out && r.up < 0.05) {
        now.due += dt * (18 + 17 * r.speed) * (mobile ? 0.5 : 1); const h = r.heading ?? friend.heading, c = cos(h), s = sin(h), hard = min(1, Math.abs(r.lean) * 1.2);
        while (now.due > 1) { now.due--; const side = random() < 0.5 + 0.45 * hard * Math.sign(r.lean) ? 1 : -1, out = side * any(0.35, 0.58), back = any(-0.35, 0.3), kick = any(0.5, 1.5) + hard * any(0, 1.6), with_ = r.speed * any(0.45, 0.8); drop(place.x + c * out + s * back, place.y + Math.abs(out) * Math.tan(r.lean * side) * 0.55 + any(-0.06, 0.06), place.z - s * out + c * back, c * side * kick * 0.6 + s * with_, any(0.8, 2.1) + hard * 1.1, -s * side * kick * 0.6 + c * with_, 0.03 + 0.012 * random(), 0.65); }
      }
      // In the pool rings go out from whoever swims, and from every ring that drifts about.
      if (wet && (now.wake += dt * (0.7 + friend.speed * 1.1)) > 1) { now.wake = 0; wave(place.x, place.z, 0.16 + 0.1 * min(2, friend.speed)); }
      const far = hypot(camera.position.x - FALLS.x, camera.position.z - FALLS.z);
      if (far < 24 && (now.haze += dt * 9) > 1) { now.haze = 0; const x = FALLS.x + any(-0.8, 0.8), z = FALLS.z + any(-0.25, 0.4); mist.userData.add({ x, y: FALLS.y + 0.08, z, wide: any(0.2, 0.36), life: any(0.8, 1.3), strong: (u) => 0.8 * (1 - u) * min(1, u * 5), change: (p, u, t) => { p.y += t * 0.42; p.wide += t * 0.35; } }); drop(x, FALLS.y + 0.04, z, any(-0.5, 0.5), any(0.7, 1.7), any(-0.5, 0.5), 0.028, 0.6, FALLS.y); }
      drops.userData.update(dt); mist.userData.update(dt);
      crowns.current.forEach((mesh) => { const { uAge } = mesh.material.uniforms; uAge.value += dt; mesh.visible = uAge.value < 0.86; });
      // The bubble around the friend; at the shells the next one grows.
      const one = ride.current; one.visible = Boolean(lift); if (lift) { const u = smooth(0, 0.09, lift.share); one.position.set(place.x, place.y + BUBBLE.middle, place.z); one.scale.setScalar(BUBBLE.wide * (0.9 + 0.1 * u)); }
      water.lifts.forEach(({ x, z, y, away, i }) => { const mesh = waits.current[i], grown = 1 - smooth(0, 1.6, away); mesh.visible = grown > 0.02 && lift?.lift.i !== i; mesh.position.set(x, y + 0.12 + 0.72 * grown + 0.05 * sin(WATER_TIME.value * 1.7 + i), z); mesh.scale.setScalar(max(0.01, 0.72 * grown)); });
      bubbles.forEach((b, i) => { // little ones rise from the pool and from the shells
        b.age += dt * b.pace; if (b.age > 1) { b.age = 0; if (!b.r) { const a = random() * 2 * PI, r = 5.4 * Math.sqrt(random()); b.dx = sin(a) * r; b.dz = cos(a) * r; } }
        const { r } = b, dx = r ? sin(b.i * 2.4) * r : b.dx ?? sin(b.i) * 3, dz = r ? cos(b.i * 2.4) * r : b.dz ?? cos(b.i * 1.7) * 3, base = r ? 0.3 : POND.level, size = b.size * min(1, b.age * 8) * (b.age > 0.97 ? 0 : 1);
        at.position.set(b.x + dx + 0.16 * sin(b.sway + b.age * 9), base + b.age * 2.7, b.z + dz + 0.16 * cos(b.sway + b.age * 7)); at.scale.setScalar(max(1e-4, size)); at.updateMatrix(); foam.current.setMatrixAt(i, at.matrix);
      }); foam.current.instanceMatrix.needsUpdate = true;
    };
    draws.current.add(draw); return () => { draws.current.delete(draw); };
  }, [draws, friend, made, bubbles, water, mobile, sounds]);
  return <>
    <mesh ref={ride} geometry={made.ball} material={made.soap} renderOrder={7} visible={false} />
    {RAPIDS.lifts.map((_, i) => <mesh key={i} ref={(mesh) => { if (mesh) waits.current[i] = mesh; }} geometry={made.ball} material={made.soap} renderOrder={6} />)}
    <instancedMesh ref={foam} args={[made.small, made.foam, FOAM]} renderOrder={6} frustumCulled={false} />
    {made.crowns.map(([shape, material], i) => <mesh key={i} ref={(mesh) => { if (mesh) crowns.current[i] = mesh; else crowns.current.length = 0; }} geometry={shape} material={material} renderOrder={4} frustumCulled={false} visible={false} />)}
    <primitive object={made.drops} dispose={null} /><primitive object={made.mist} dispose={null} />
  </>;
}
