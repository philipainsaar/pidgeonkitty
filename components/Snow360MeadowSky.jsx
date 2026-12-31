"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { createSpots } from "./snow360Spots";

/** The colours of the rainbow slides. */
const RAINBOW = ["#ff9cc4", "#ffbd9f", "#ffe590", "#a5e8bb", "#93daf0", "#a3b8fb", "#d2a8f3"];
const GLSL = /* glsl */ `
  uniform vec3 uBands[7];
  /** Soft stripes: 'at' goes from 0 to 1 across the rainbow. */
  vec3 rainbow(float at) {
    float x = clamp(at, 0.0, 0.9999) * 7.0, i = floor(x), u = smoothstep(0.82, 1.0, fract(x)); vec3 one = uBands[6], two = uBands[6];
    for (int k = 0; k < 6; k++) { if (float(k) == i) { one = uBands[k]; two = uBands[k + 1]; } }
    return mix(one, two, u);
  }`;
const bands = () => ({ value: RAINBOW.map((colour) => new THREE.Color(colour)) });
const painted = (uniforms, vertexShader, fragmentShader) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, uniforms: { uBands: bands(), ...uniforms }, vertexShader, fragmentShader: `${GLSL}\n${fragmentShader}` });

const WIDE = 0.5, ROUND = 0.2;                                    // half as wide as the wheel; how far outside of the seat it runs
/** The rainbow that a seat draws behind it: the faster it goes the longer it gets, and at full speed it is a whole wheel. */
function Wheel({ toys, i, draws }) {
  const { swing } = toys, seat = toys.seats[i], ref = useRef(null);
  const [shape, material] = useMemo(() => {
    const out = new THREE.CylinderGeometry(swing.long + ROUND, swing.long + ROUND, 2 * WIDE, 160, 1, true).rotateZ(Math.PI / 2);
    return [out, painted({ uAt: { value: 0 }, uLong: { value: 0 }, uStrong: { value: 0 } }, /* glsl */ `
      varying vec3 vAt; void main() { vAt = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`, /* glsl */ `
      uniform float uAt, uLong, uStrong; varying vec3 vAt;
      void main() {
        float behind = mod(uAt - atan(vAt.z, -vAt.y), 6.2831853); if (behind > uLong) discard;
        float side = vAt.x / ${(2 * WIDE).toFixed(3)} + 0.5, u = behind / max(uLong, 0.01), edge = smoothstep(0.0, 0.05, side) * smoothstep(1.0, 0.95, side);
        float strong = uStrong * edge * smoothstep(0.0, 0.05, behind) * pow(1.0 - u, 0.55); if (strong < 0.01) discard;
        gl_FragColor = vec4(rainbow(side), strong * 0.86);
        #include <colorspace_fragment>
      }`)];
  }, [swing]);
  useEffect(() => () => { shape.dispose(); material.dispose(); }, [shape, material]);
  useEffect(() => {
    let strong = 0;
    const draw = (dt) => {
      const { uAt, uLong, uStrong } = material.uniforms, fast = seat.spin ?? 0, goes = seat.by && fast > 0 ? Math.min(1, Math.max(0, (fast - 2.5) / 5)) : 0;
      strong += (goes - strong) * Math.min(1, dt * (goes > strong ? 5 : 3.4)); ref.current.visible = strong > 0.01;
      uAt.value = seat.angle; uStrong.value = strong; if (seat.by) uLong.value += (Math.min(6.1, 6.6 * toys.power(seat) ** 1.3) - uLong.value) * Math.min(1, dt * 6);
    };
    draws.current.add(draw); return () => { draws.current.delete(draw); };
  }, [draws, material, seat, toys]);
  return <mesh ref={ref} geometry={shape} material={material} position={[seat.along, swing.high, 0]} renderOrder={5} visible={false} />;
}

const LONG = 56, EVERY = 0.032;
/** The rainbow that stays behind in the sky for a moment, where the friend has flown. */
function Trail({ friend, draws }) {
  const ref = useRef(null);
  const [shape, material] = useMemo(() => {
    const out = new THREE.BufferGeometry(), index = [];
    out.setAttribute("position", new THREE.BufferAttribute(new Float32Array(LONG * 6), 3)); out.setAttribute("look", new THREE.BufferAttribute(new Float32Array(LONG * 4), 2));
    for (let k = 0; k < LONG - 1; k++) index.push(2 * k, 2 * k + 1, 2 * k + 2, 2 * k + 1, 2 * k + 3, 2 * k + 2);
    out.setIndex(index);
    return [out, painted({}, /* glsl */ `
      attribute vec2 look; varying vec2 vLook; varying float vNear;
      void main() { vLook = look; vec4 at = modelViewMatrix * vec4(position, 1.0); vNear = -at.z; gl_Position = projectionMatrix * at; }`, /* glsl */ `
      varying vec2 vLook; varying float vNear;
      void main() {
        float strong = vLook.y * smoothstep(0.0, 0.06, vLook.x) * smoothstep(1.0, 0.94, vLook.x) * smoothstep(0.8, 2.6, vNear); if (strong < 0.01) discard; // nothing right before the camera
        gl_FragColor = vec4(rainbow(vLook.x), strong * 0.84);
        #include <colorspace_fragment>
      }`)];
  }, []);
  useEffect(() => () => { shape.dispose(); material.dispose(); }, [shape, material]);
  useEffect(() => {
    const spots = []; let since = 0, time = 0, low = 0.55, back = 0;
    const draw = (dt) => {
      const { place, soars, mode, board } = friend, rides = mode === "shreds" && board.flies, flies = (soars && mode !== "land") || rides, heading = rides ? board.turn : friend.heading; time += dt; since += dt;
      if (rides) { low = -0.03; back = 0.75; }
      if (flies) {
        // Under the belly; while it tumbles, too: `middle` is where it turns around.
        const turns = mode === "fling", k = turns && !spots.length ? 1 : Math.min(1, dt * 2.2); low += ((turns ? 0.55 : 0.22) - low) * k; back += ((turns ? 0 : 0.12) - back) * k; const spot = { x: place.x - Math.sin(heading) * back, y: place.y + low, z: place.z - Math.cos(heading) * back, sx: Math.cos(heading), sz: -Math.sin(heading), born: time, wide: 0.36 };
        if (since > EVERY || !spots.length) { since = 0; spots.unshift(spot); if (spots.length > LONG) spots.pop(); } else spots[0] = { ...spot, born: spots[0].born };
      }
      const life = EVERY * LONG; while (spots.length && time - spots.at(-1).born > life) spots.pop();
      ref.current.visible = spots.length > 2; if (!ref.current.visible) return;
      const { position, look } = shape.attributes;
      for (let k = 0; k < LONG; k++) {
        const { x, y, z, sx, sz, born, wide } = spots[Math.min(k, spots.length - 1)], u = Math.min(1, (time - born) / life), w = wide * (1 - 0.35 * u), strong = k >= spots.length - 1 ? 0 : (1 - u) ** 1.2;
        position.setXYZ(2 * k, x - sx * w, y, z - sz * w); position.setXYZ(2 * k + 1, x + sx * w, y, z + sz * w); look.setXY(2 * k, 0, strong); look.setXY(2 * k + 1, 1, strong);
      }
      position.needsUpdate = look.needsUpdate = true;
    };
    draws.current.add(draw); return () => { draws.current.delete(draw); };
  }, [draws, friend, shape]);
  return <mesh ref={ref} geometry={shape} material={material} renderOrder={5} frustumCulled={false} visible={false} />;
}

/** A star like a little cushion, both sides round. Its face is on the front, so the picture lies flat over it. */
function cushion() {
  const TURNS = 80, RINGS = 14, at = [], uv = [], index = [], big = 0.52, thick = 0.2;
  for (const side of [1, -1]) {
    const first = at.length / 3;
    for (let r = 0; r <= RINGS; r++) for (let k = 0; k <= TURNS; k++) {
      const a = (k / TURNS) * Math.PI * 2, t = Math.sin((r / RINGS) * Math.PI / 2), edge = big * (0.8 + 0.2 * Math.cos(5 * a) + 0.03 * Math.cos(10 * a)), x = edge * t * Math.sin(a), y = edge * t * Math.cos(a);
      at.push(x, y, side * thick * Math.cos((r / RINGS) * Math.PI / 2) * (1 - 0.25 * t * t * (1 - Math.cos(5 * a)) * 0.5)); uv.push(side > 0 ? 0.5 + x / (2 * big) : 0.02, side > 0 ? 0.5 + y / (2 * big) : 0.02);
    }
    for (let r = 0; r < RINGS; r++) for (let k = 0; k < TURNS; k++) { const a = first + r * (TURNS + 1) + k, b = a + TURNS + 1; index.push(...(side > 0 ? [a, b + 1, b, a, a + 1, b + 1] : [a, b, b + 1, a, b + 1, a + 1])); }
  }
  const out = new THREE.BufferGeometry(); out.setAttribute("position", new THREE.Float32BufferAttribute(at, 3)); out.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); out.setIndex(index); out.computeVertexNormals();
  const n = out.attributes.normal, seam = (TURNS + 1) * (RINGS + 1); // where front and back, and the first and the last piece, meet they shine alike
  for (const from of [0, seam]) for (let r = 0; r <= RINGS; r++) { const a = from + r * (TURNS + 1), b = a + TURNS, x = n.getX(a) + n.getX(b), y = n.getY(a) + n.getY(b), z = n.getZ(a) + n.getZ(b), l = Math.hypot(x, y, z) || 1; for (const i of [a, b]) n.setXYZ(i, x / l, y / l, z / l); }
  for (let k = 0; k <= TURNS; k++) { const a = RINGS * (TURNS + 1) + k, x = n.getX(a), y = n.getY(a), l = Math.hypot(x, y) || 1; for (const i of [a, a + seam]) n.setXYZ(i, x / l, y / l, 0); }
  return out;
}
/** What a star looks like: glad, dreaming, or it winks. */
function face(kind) {
  const canvas = document.createElement("canvas"); canvas.width = canvas.height = 256; const c = canvas.getContext("2d"); c.fillStyle = "#fff"; c.fillRect(0, 0, 256, 256);
  c.strokeStyle = c.fillStyle = "#5b3f63"; c.lineWidth = 7; c.lineCap = "round";
  const eye = (x, closed) => { c.beginPath(); if (closed) { c.arc(x, 124, 12, Math.PI * 1.12, Math.PI * 1.88); c.stroke(); } else { c.ellipse(x, 120, 9.5, 12.5, 0, 0, 7); c.fill(); c.save(); c.fillStyle = "#fff"; c.beginPath(); c.arc(x - 3, 115, 4, 0, 7); c.fill(); c.restore(); } };
  eye(94, kind === "dreams"); eye(162, kind !== "glad"); c.beginPath(); c.arc(128, 131, 12, Math.PI * 0.12, Math.PI * 0.88); c.stroke();
  c.fillStyle = "#ff7fa8"; c.globalAlpha = 0.6; for (const x of [73, 183]) { c.beginPath(); c.ellipse(x, 142, 13, 8.5, 0, 0, 7); c.fill(); }
  const out = new THREE.CanvasTexture(canvas); out.colorSpace = THREE.SRGBColorSpace; out.anisotropy = 4; return out;
}
/** Puffy stars in five colours, each in a soft light of its own; the next one to fly to shines most. */
function Stars({ sky, draws }) {
  const refs = useRef([]);
  const [shape, colours, light] = useMemo(() => {
    return [cushion(),
      [["#ffd23f", "glad"], ["#ff8ec0", "winks"], ["#7fdfae", "glad"], ["#7fcbfb", "dreams"], ["#c09cff", "winks"]].map(([color, kind]) => { const map = face(kind); return new THREE.MeshPhysicalMaterial({ color, map, emissive: color, emissiveMap: map, emissiveIntensity: 0.42, roughness: 0.32, clearcoat: 0.8, clearcoatRoughness: 0.2 }); }),
      createSpots(sky.stars.length, { flat: false, colour: "#fff3c4", shape: "pow(1.0 - d, 2.0) * 0.9", renderOrder: 4 })];
  }, [sky]);
  useEffect(() => () => { shape.dispose(); for (const colour of colours) { colour.map.dispose(); colour.dispose(); } light.userData.dispose(); }, [shape, colours, light]);
  useEffect(() => {
    let time = 0;
    const draw = (dt, camera) => { // they look at whoever comes, and sway a little; caught by the friend they whirl
      time += dt; const last = Math.max(-1, ...sky.stars.map(({ caught, i }) => (caught ? i : -1))), next = sky.stars.find(({ caught, i }) => !caught && i > last);
      sky.stars.forEach((star, i) => {
        const mesh = refs.current[i], size = star.shown * star.shown * (3 - 2 * star.shown) * (star === next ? 1.18 + 0.1 * Math.sin(time * 5) : 1); mesh.visible = size > 0.02 && !star.caught; if (!mesh.visible) return;
        const y = star.y + (star.pull ? 0 : 0.1 * Math.sin(time * 1.7 + i)); mesh.position.set(star.x, y, star.z); mesh.scale.setScalar(size); mesh.rotation.set(0, Math.atan2(camera.position.x - star.x, camera.position.z - star.z) + 0.4 * Math.sin(time * 1.3 + 2 * i) + (star.pull ? time * 12 : 0), 0.16 * Math.sin(time * 1.9 + i));
        light.userData.add({ x: star.x, y, z: star.z, wide: (star === next ? 1.75 : 1.2) * size, life: 1e-4, age: -dt - 1e-3, strong: () => (star === next ? 0.95 : 0.6) });
      });
      light.userData.update(dt);
    };
    draws.current.add(draw); return () => { draws.current.delete(draw); };
  }, [draws, sky, light]);
  return <>{sky.stars.map((star, i) => <mesh key={i} ref={(mesh) => { refs.current[i] = mesh; }} geometry={shape} material={colours[i % 5]} visible={false} />)}<primitive object={light} dispose={null} /></>;
}

/** Whoever has all stars gets a real rainbow over the trees, for a minute. */
function Bow({ sky, draws }) {
  const ref = useRef(null), [shape, material] = useMemo(() => [new THREE.RingGeometry(11.2, 14.4, 120, 1, 0, Math.PI), painted({ uStrong: { value: 0 }, uGrown: { value: 0 } }, /* glsl */ `
    varying vec3 vAt; void main() { vAt = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`, /* glsl */ `
    uniform float uStrong, uGrown; varying vec3 vAt;
    void main() {
      float at = (14.4 - length(vAt.xy)) / 3.2, way = 1.0 - atan(vAt.y, vAt.x) / 3.1415927;
      float strong = uStrong * smoothstep(0.0, 0.1, at) * smoothstep(1.0, 0.9, at) * smoothstep(1.5, 5.5, vAt.y) * smoothstep(way - 0.02, way + 0.08, uGrown * 1.1); if (strong < 0.004) discard;
      gl_FragColor = vec4(rainbow(at), strong * 0.62);
      #include <colorspace_fragment>
    }`)], []);
  useEffect(() => () => { shape.dispose(); material.dispose(); }, [shape, material]);
  useEffect(() => {
    const far = 37; // behind the trees, where the friend looked as it got the last star
    const draw = (dt) => {
      const { uStrong, uGrown } = material.uniforms, on = sky.rainbow > 0; uStrong.value += ((on ? Math.min(1, sky.rainbow / 5) : 0) - uStrong.value) * Math.min(1, dt * 2.5);
      uGrown.value = on ? Math.min(1, uGrown.value + dt / 2.4) : uStrong.value < 0.01 ? 0 : uGrown.value; ref.current.visible = uStrong.value > 0.004; ref.current.position.set(Math.sin(sky.way) * far, -1.6, Math.cos(sky.way) * far); ref.current.rotation.y = sky.way;
    };
    draws.current.add(draw); return () => { draws.current.delete(draw); };
  }, [draws, material, sky]);
  return <mesh ref={ref} geometry={shape} material={material} renderOrder={2} visible={false} />;
}

export default function Snow360MeadowSky({ friend, draws }) {
  const { toys } = friend, { swing, sky } = toys;
  return <>
    <group position={[swing.x, swing.y, swing.z]} rotation={[0, swing.turn, 0]}>{toys.seats.map((_, i) => <Wheel key={i} toys={toys} i={i} draws={draws} />)}</group>
    <Trail friend={friend} draws={draws} /><Stars sky={sky} draws={draws} /><Bow sky={sky} draws={draws} />
  </>;
}
