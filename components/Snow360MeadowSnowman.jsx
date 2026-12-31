"use client";
/** Draws the snowman of snow360Snowman.js: a faint picture of it where it can be built, the balls, its face, scarf, arms and antennas. */
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { drawn, useSnowMaterial } from "./Snow360MeadowScenery";
import { WATER_TIME } from "./Snow360MeadowPool";
import { BODY, HEAD, bodyAt, headAt } from "./snow360Snowman";
import { SNOWMAN, ground } from "./snow360Meadow";
import { NIGHT_NOW } from "./snow360MeadowDay";

const { PI, sin, cos, abs, max, min, exp } = Math, smooth = THREE.MathUtils.smoothstep;
/** Scarf (two colours), mittens, antennas, buttons. */
const COLOURS = [
  { scarf: ["#ff9cc6", "#fff4f8"], arms: "#ff9cc6", tips: "#c9b2fb", stalks: "#e2d4ff", buttons: ["#ff7fb2", "#ffd36e", "#8fdcc6"] },
  { scarf: ["#8fd9c6", "#fff8e2"], arms: "#8fd9c6", tips: "#ff9cc6", stalks: "#ffd3e4", buttons: ["#8cc9f5", "#ff9cc6", "#ffd36e"] },
  { scarf: ["#b8a4f0", "#ffe7a6"], arms: "#b8a4f0", tips: "#ffc86b", stalks: "#ffe9b8", buttons: ["#ffd36e", "#8fdcc6", "#b8a4f0"] },
];
/** Things that are put on come a little too big and settle. */
const pop = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : 1 + 2.7 * (u - 1) ** 3 + 1.7 * (u - 1) ** 2);

/** Not quite round: somebody rolled it by hand. */
function snowball(r, seed) {
  const shape = new THREE.SphereGeometry(r, 56, 40), { position } = shape.attributes, v = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    v.fromBufferAttribute(position, i).normalize(); const front = smooth(v.z, 0.35, 0.8); // smooth where the face is
    const bumps = sin(v.x * 6 + seed) * sin(v.y * 5 + 2 * seed) * sin(v.z * 6 + 1) * 0.022 + sin(v.x * 14 + v.z * 11 + seed) * sin(v.y * 13) * 0.007;
    position.setXYZ(i, ...v.multiplyScalar(r * (1 + bumps * (1 - 0.85 * front))).toArray());
  }
  shape.computeVertexNormals(); return shape;
}
/** Knitted stripes: colours, and how they stand out. */
const knit = (relief, colours = ["#fff", "#fff"]) => drawn(256, 256, (c, size) => {
  const n = 16, w = size / n; c.fillStyle = relief ? "#444" : colours[0]; c.fillRect(0, 0, size, size);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = (i + 0.5) * w, y = (j + 0.5) * w, own = colours[Math.floor(i / 4) % 2];
    for (const side of [-1, 1]) {
      c.save(); c.translate(x + side * w * 0.24, y); c.rotate(side * 0.5); c.beginPath(); c.ellipse(0, 0, w * 0.25, w * 0.62, 0, 0, 2 * PI);
      if (relief) { const g = c.createRadialGradient(0, 0, 1, 0, 0, w * 0.6); g.addColorStop(0, "#fff"); g.addColorStop(1, "#777"); c.fillStyle = g; } else c.fillStyle = own;
      c.fill(); if (!relief) { c.strokeStyle = "rgba(120,70,130,.16)"; c.lineWidth = 1; c.stroke(); } c.restore();
    }
  }
});
/** One end of the scarf: it hangs down over the round belly. */
function tail(lon, long) {
  const shape = new THREE.BoxGeometry(0.145, long, 0.035, 4, 16, 1), { position, uv } = shape.attributes;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i), down = (long / 2 - position.getY(i)) / long, z = position.getZ(i), lat = 0.96 - (down * long) / (BODY + 0.03), side = lon + 0.06 * down * Math.sign(lon) + x / (BODY * max(0.5, cos(lat))), r = BODY + 0.028 + z + 0.012 * sin(down * 7);
    position.setXYZ(i, r * cos(lat) * sin(side), bodyAt() + r * sin(lat), r * cos(lat) * cos(side)); uv.setXY(i, down * 1.1, (x / 0.145) * 0.45);
  }
  shape.computeVertexNormals(); return shape;
}
function fringes(lon, long) {
  const all = []; for (let k = 0; k < 6; k++) { const lat = 0.96 - (long + 0.02) / (BODY + 0.03), side = lon + 0.06 * Math.sign(lon) + ((k - 2.5) * 0.026) / (BODY * cos(lat)), r = BODY + 0.028; all.push([r * cos(lat) * sin(side), bodyAt() + r * sin(lat), r * cos(lat) * cos(side), -lat]); }
  return all;
}
const star = () => { const shape = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = (i / 10) * 2 * PI, r = i % 2 ? 0.032 : 0.062; shape[i ? "lineTo" : "moveTo"](r * sin(a), r * cos(a)); } shape.closePath(); return new THREE.ExtrudeGeometry(shape, { depth: 0.01, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.01, bevelSegments: 3 }); };
/** A place on the head, looking outwards. */
const onHead = (lon, lat, out = 0) => ({ position: [(HEAD + out) * sin(lon) * cos(lat), (HEAD + out) * sin(lat), (HEAD + out) * cos(lon) * cos(lat)], rotation: [-lat, lon, 0, "YXZ"] });

export default function Snow360MeadowSnowman({ friend, draws }) {
  const snow = useSnowMaterial(0.32, 0.9), all = useRef(null), body = useRef(null), top = useRef(null), ghosts = useRef([]), face = useRef(null), eyes = useRef([]), buttons = useRef(null), scarf = useRef(null), arms = useRef([]), stalks = useRef([]), badge = useRef(null), stones = useRef(null);
  const y = useMemo(() => ground(SNOWMAN.x, SNOWMAN.z), []);
  const made = useMemo(() => {
    const std = (more) => new THREE.MeshStandardMaterial({ roughness: 0.7, ...more }), candy = (color, more) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.22, clearcoat: 0.8, clearcoatRoughness: 0.15, ...more });
    const tube = (points, r, n = 24) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), n, r, 10), nose = new THREE.ConeGeometry(0.044, 0.17, 20, 8); nose.rotateX(PI / 2).translate(0, 0, 0.062);
    const { position } = nose.attributes, colour = new THREE.Color(), colours = []; for (let i = 0; i < position.count; i++) { const u = position.getZ(i) / 0.147; colour.set(u > 0.72 ? "#fff3d2" : u > 0.34 ? "#ffb25e" : "#ff8f4d"); colours.push(colour.r, colour.g, colour.b); } nose.setAttribute("color", new THREE.Float32BufferAttribute(colours, 3));
    const smile = [-1, 1].map((side) => tube([0, 0.25, 0.5, 0.75, 1].map((u) => { const lon = side * 0.17 * u, lat = -0.235 - 0.062 * sin(u * PI); return onHead(lon, lat, 0.004).position; }), 0.0105));
    const blush = drawn(64, 64, (c, size) => { const g = c.createRadialGradient(32, 32, 2, 32, 32, 31); g.addColorStop(0, "rgba(255,120,165,.75)"); g.addColorStop(0.55, "rgba(255,130,172,.45)"); g.addColorStop(1, "rgba(255,140,180,0)"); c.clearRect(0, 0, size, size); c.fillStyle = g; c.fillRect(0, 0, size, size); });
    const collar = new THREE.TorusGeometry(0.4, 0.1, 16, 64).rotateX(PI / 2).scale(1, 0.86, 1), { uv } = collar.attributes; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 7, uv.getY(i) * 1.6);
    const looks = COLOURS.map((one) => { const map = knit(false, one.scarf), wool = std({ map, bumpMap: knit(true), bumpScale: 2.2, roughness: 0.95 }); return { wool, yarn: std({ color: one.scarf[0], roughness: 0.95 }), mitten: std({ color: one.arms, roughness: 0.9 }), stalk: std({ color: one.stalks }), tip: std({ color: one.tips, roughness: 0.5 }), buttons: one.buttons.map((c) => candy(c)) }; });
    const ghost = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, uniforms: { uTime: WATER_TIME, uNight: NIGHT_NOW },
      vertexShader: "varying vec3 vN; varying vec3 vP; void main() { vN = normalize(normalMatrix * normal); vec4 p = modelViewMatrix * vec4(position, 1.0); vP = p.xyz; gl_Position = projectionMatrix * p; }",
      fragmentShader: `varying vec3 vN; varying vec3 vP; uniform float uTime, uNight; void main() { float edge = 1.0 - abs(dot(normalize(vN), normalize(vP))), a = 0.1 + 0.85 * pow(edge, 2.0); gl_FragColor = vec4(mix(vec3(0.93, 0.42, 0.72), vec3(1.0, 0.78, 0.95), uNight), a * (0.62 + 0.22 * sin(uTime * 2.1)));
        #include <colorspace_fragment>
      }` });
    return {
      ball: snowball(BODY, 1), head: snowball(HEAD, 4), ghost, looks, nose, smile, collar, tails: [tail(0.2, 0.4), tail(-0.16, 0.3)], ends: [fringes(0.2, 0.4), fringes(-0.16, 0.3)], fringe: new THREE.CapsuleGeometry(0.009, 0.045, 3, 6), star: star(),
      eye: new THREE.SphereGeometry(0.08, 28, 20), dot: new THREE.SphereGeometry(0.021, 12, 10), cheek: new THREE.CircleGeometry(0.105, 24), button: new THREE.SphereGeometry(0.054, 20, 14).scale(1, 1, 0.55),
      stick: new THREE.CapsuleGeometry(0.02, 0.4, 4, 12).translate(0, 0.21, 0), glaze: new THREE.CapsuleGeometry(0.0255, 0.2, 4, 12).translate(0, 0.29, 0), hand: new THREE.SphereGeometry(0.082, 22, 16).scale(1, 1.12, 0.75).translate(0, 0.45, 0), thumb: new THREE.SphereGeometry(0.035, 14, 10).scale(1, 1.3, 0.85), cuff: new THREE.TorusGeometry(0.052, 0.022, 10, 24).rotateX(PI / 2).translate(0, 0.375, 0),
      stalk: tube([[0, -0.03, 0], [0.01, 0.1, 0], [0.035, 0.2, 0.01], [0.075, 0.28, 0.03]], 0.024, 20), tip: new THREE.SphereGeometry(0.068, 24, 18).translate(0.085, 0.325, 0.034), stone: new THREE.SphereGeometry(0.085, 18, 12).scale(1, 0.8, 1),
      dark: candy("#2b1a20", { roughness: 0.12 }), shine: new THREE.MeshBasicMaterial({ color: "#ffffff" }), carrot: std({ vertexColors: true, roughness: 0.45 }), line: std({ color: "#5b3a44" }), pink: new THREE.MeshBasicMaterial({ map: blush, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), biscuit: std({ color: "#eebf83", roughness: 0.8 }), berry: candy("#ff8fb9"), gold: candy("#ffd57a", { roughness: 0.3 }), sugar: candy("#ffffff"),
    };
  }, []);
  useEffect(() => () => { const done = (one) => { if (Array.isArray(one)) one.forEach(done); else if (one?.dispose) { one.map?.dispose(); one.bumpMap?.dispose(); one.dispose(); } else if (one && typeof one === "object") Object.values(one).forEach(done); }; done(made); }, [made]);
  useEffect(() => {
    const at = new THREE.Object3D(), colour = new THREE.Color(), COLS = ["#ff9cc6", "#ffe19a", "#9fe3cb", "#a9d3ff", "#c9b2fb"];
    for (let i = 0; i < 15; i++) { const a = ((i + 0.5) / 15) * 2 * PI, x = SNOWMAN.x + 1.16 * sin(a), z = SNOWMAN.z + 1.16 * cos(a); at.position.set(x, ground(x, z) + 0.015, z); at.updateMatrix(); stones.current.setMatrixAt(i, at.matrix); stones.current.setColorAt(i, colour.set(COLS[i % 5])); }
    stones.current.instanceMatrix.needsUpdate = stones.current.instanceColor.needsUpdate = true; stones.current.computeBoundingSphere();
  }, [made]);
  useEffect(() => {
    const now = { time: 0, squash: 0, fast: 0, stage: -1, look: -1, sway: 0, swings: 0, turned: 0, step: 0 };
    const draw = (dt) => {
      const m = friend.snowman, { base, head } = m; now.time += dt; const t = now.time, live = m.awake > 0 ? 1 : 0;
      if (now.look !== m.look) { now.look = m.look; const look = made.looks[m.look % made.looks.length]; all.current.traverse((o) => { const kind = o.userData.of; if (kind) o.material = Array.isArray(look[kind]) ? look[kind][o.userData.n] : look[kind]; }); }
      // It gives a little when the head lands on it, and when something is put on.
      if (now.stage !== m.stage) { if (now.stage >= 0 && m.stage > now.stage) now.fast -= m.stage === 1 ? 1.2 : 0; now.stage = m.stage; now.landed = m.stage > 2 || (head?.share ?? 1) === 1; } if (head?.share === 1 && !now.landed) { now.landed = true; now.fast -= 3.2; }
      now.fast += (-now.squash * 190 - now.fast * 9) * dt; now.squash += now.fast * dt;
      const hops = m.hops > 0 ? abs(sin(m.hops * 7.2)) * 0.14 * min(1, m.hops * 3) : 0, sways = m.dance > 0 ? sin(t * 7.4) * 0.13 * min(1, m.dance, 3.2 - m.dance + 0.2) : 0, bob = m.dance > 0 ? abs(sin(t * 7.4)) * 0.05 : 0, gone = m.gone, flat = 1 - 0.9 * smooth(gone, 0, 1);
      const breath = 1 + live * 0.008 * sin(t * 2.1) + now.squash, wide = (1 - 0.5 * now.squash - 0.004 * live * sin(t * 2.1)) * (1 + 0.35 * smooth(gone, 0, 1));
      all.current.position.set(base?.x ?? SNOWMAN.x, y + hops + bob, base?.z ?? SNOWMAN.z); all.current.rotation.set(0, m.heading, sways * 0.5); all.current.scale.set(wide, breath * flat, wide); all.current.visible = Boolean(base) && gone < 0.98;
      if (base) { const k = base.r / BODY; body.current.position.y = bodyAt(base.r); body.current.scale.setScalar(k); }
      top.current.visible = Boolean(head);
      if (head) { // hops on top in an arc
        const u = head.share, k = head.r / HEAD, high = headAt(); let hx = 0, hy = high, hz = 0;
        if (u < 1 && head.from) { const dx = head.from.x - SNOWMAN.x, dz = head.from.z - SNOWMAN.z, c = cos(m.heading), n = sin(m.heading), e = u * u * (3 - 2 * u); hx = (c * dx - n * dz) * (1 - e); hz = (n * dx + c * dz) * (1 - e); hy = 0.94 * head.from.r + (high - 0.94 * head.from.r) * e + 4 * 0.75 * u * (1 - u); }
        const tilt = m.waves > 0 ? 0.14 * sin(min(1, m.waves) * PI * 0.5) : 0; top.current.position.set(hx - sways * 0.5, hy, hz); top.current.rotation.set(u < 1 ? (1 - u) * 4.2 : 0.03 * live * sin(t * 1.3), m.turn, u < 1 ? 0 : tilt - sways * 0.8); top.current.scale.setScalar(k);
      }
      ghosts.current[0].visible = !base; ghosts.current[1].visible = !head;
      const f = pop(m.face); face.current.visible = buttons.current.visible = m.face > 0; face.current.scale.setScalar(max(1e-3, 0.94 + 0.06 * f)); face.current.children.forEach((one) => { const { size = [1, 1, 1] } = one.userData; one.scale.set(...size.map((v) => max(1e-3, v * f))); }); buttons.current.children.forEach((one, i) => one.scale.setScalar(max(1e-3, pop(min(1, max(0, m.face * 1.6 - i * 0.3))))));
      const blink = live && (t % 3.7 < 0.13 || (t % 11.1 > 4 && t % 11.1 < 4.12)) ? 0.08 : 1; for (const eye of eyes.current) if (eye) eye.scale.y = blink;
      const s = pop(m.scarf); scarf.current.visible = m.scarf > 0; scarf.current.scale.set(max(1e-3, 0.7 + 0.3 * s), max(1e-3, s), max(1e-3, 0.7 + 0.3 * s));
      arms.current.forEach((arm, i) => { const side = i ? 1 : -1, waves = i && m.waves > 0 ? smooth(m.waves, 0, 0.3) * smooth(1.9 - m.waves, 0, 0.3) : 0, dance = m.dance > 0 ? 0.45 * sin(t * 7.4 + i * PI) : 0, up = 1.0 - 0.75 * waves - (m.hops > 0 ? 0.6 * min(1, m.hops * 3) : 0) - dance + 0.04 * live * sin(t * 2.1); arm.visible = m.scarf > 0; arm.scale.setScalar(max(1e-3, s)); arm.rotation.set(0.18, 0, -side * (up + waves * 0.34 * sin(t * 13))); });
      // Antennas sway behind every movement.
      const pull = (m.turn - now.turned) / max(dt, 1e-3) * 0.05 + sways * 1.4; now.turned = m.turn; now.swings += ((pull - now.sway) * 90 - now.swings * 5) * dt; now.sway += now.swings * dt;
      const a = pop(m.antennas); stalks.current.forEach((stalk, i) => { stalk.visible = m.antennas > 0; stalk.scale.set((i ? 1 : -1) * max(1e-3, a), max(1e-3, a), max(1e-3, a)); stalk.rotation.set(-now.squash * 2 + 0.05 * live * sin(t * 1.9 + i), 0, -now.sway + (i ? -1 : 1) * hops * 1.2); }); badge.current.visible = m.antennas > 0; badge.current.scale.setScalar(max(1e-3, a));
    };
    draws.current.add(draw); return () => { draws.current.delete(draw); };
  }, [draws, friend, made, y]);

  const look = made.looks[0], shade = { castShadow: true, receiveShadow: true };
  return <>
    <instancedMesh ref={stones} args={[made.stone, made.sugar, 15]} receiveShadow />
    <group position={[SNOWMAN.x, y, SNOWMAN.z]}>{[[made.ball, bodyAt()], [made.head, headAt()]].map(([shape, high], i) => <mesh key={i} ref={(mesh) => { ghosts.current[i] = mesh; }} geometry={shape} material={made.ghost} position={[0, high, 0]} renderOrder={5} />)}</group>
    <group ref={all} visible={false}>
      <mesh ref={body} geometry={made.ball} material={snow} {...shade} />
      <group ref={buttons}>{[0.42, 0.12, -0.17].map((lat, n) => <group key={n} position={[0, bodyAt() + BODY * sin(lat), BODY * cos(lat)]} rotation={[-lat, 0, 0]}><mesh geometry={made.button} material={look.buttons[n]} userData={{ of: "buttons", n }} {...shade} /></group>)}</group>
      <group ref={scarf} position={[0, 0, 0]}>
        <mesh geometry={made.collar} material={look.wool} userData={{ of: "wool" }} position={[0, bodyAt() + 0.83 * BODY, 0]} rotation={[0.05, 0, 0]} {...shade} />
        {made.tails.map((shape, i) => <mesh key={i} geometry={shape} material={look.wool} userData={{ of: "wool" }} {...shade} />)}
        {made.ends.flatMap((ends, i) => ends.map(([x, h, z, tilt], k) => <mesh key={`${i}:${k}`} geometry={made.fringe} material={look.yarn} userData={{ of: "yarn" }} position={[x, h, z]} rotation={[tilt * 0.6, 0, 0]} />))}
      </group>
      {[-1, 1].map((side, i) => <group key={side} ref={(arm) => { if (arm) arms.current[i] = arm; else arms.current.length = 0; }} position={[side * BODY * 0.83, bodyAt() + 0.5 * BODY, 0.06]}>
        <mesh geometry={made.stick} material={made.biscuit} {...shade} /><mesh geometry={made.glaze} material={made.berry} {...shade} /><mesh geometry={made.hand} material={look.mitten} userData={{ of: "mitten" }} {...shade} /><mesh geometry={made.thumb} material={look.mitten} userData={{ of: "mitten" }} position={[-side * 0.075, 0.43, 0.02]} rotation={[0, 0, side * 0.7]} {...shade} /><mesh geometry={made.cuff} material={look.yarn} userData={{ of: "yarn" }} {...shade} />
      </group>)}
      <group ref={top}>
        <mesh geometry={made.head} material={snow} {...shade} />
        <group ref={face}>
          {[-1, 1].map((side, i) => <group key={side} {...onHead(side * 0.36, 0.015, -0.006)} userData={{ size: [1, 1, 1] }}><group ref={(eye) => { eyes.current[i] = eye; }}>
            <mesh geometry={made.eye} material={made.dark} scale={[0.95, 1.25, 0.5]} castShadow /><mesh geometry={made.dot} material={made.shine} position={[-0.021, 0.041, 0.037]} scale={[1.25, 1.4, 0.5]} /><mesh geometry={made.dot} material={made.shine} position={[0.024, -0.036, 0.036]} scale={[0.7, 0.75, 0.5]} /></group></group>)}
          {[-1, 1].map((side) => <mesh key={side} geometry={made.cheek} material={made.pink} {...onHead(side * 0.62, -0.17, 0.007)} renderOrder={1} />)}
          <mesh geometry={made.nose} material={made.carrot} {...onHead(0, -0.09, -0.008)} castShadow />{made.smile.map((shape, i) => <mesh key={i} geometry={shape} material={made.line} />)}
        </group>
        <group ref={badge} {...onHead(0, 0.5, -0.002)}><mesh geometry={made.star} material={made.gold} castShadow /></group>
        {[-1, 1].map((side, i) => <group key={side} ref={(stalk) => { if (stalk) stalks.current[i] = stalk; else stalks.current.length = 0; }} position={[side * 0.135, HEAD * 0.945, -0.02]}>
          <mesh geometry={made.stalk} material={look.stalk} userData={{ of: "stalk" }} {...shade} /><mesh geometry={made.tip} material={look.tip} userData={{ of: "tip" }} {...shade} /></group>)}
      </group>
    </group>
  </>;
}
