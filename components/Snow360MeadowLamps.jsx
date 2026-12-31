"use client";

import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { LAMPS, bare } from "./snow360Meadow";
import { tint } from "./Snow360MeadowJellies";
import { drawn } from "./Snow360MeadowScenery";
import { lookThrough } from "./snow360LookThrough";
import { STANDS } from "./snow360Spares";

const PI = Math.PI, SIZE = 0.2;
const pipe = (points, r, colour, n = 60, thin = 1) => {
  const shape = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), n, r, 12), curve = shape.parameters.path, { position } = shape.attributes, v = new THREE.Vector3();
  for (let i = 0; i <= n; i++) { const c = curve.getPointAt(i / n), k = 1 + (thin - 1) * (i / n); for (let j = 0; j <= 12; j++) { const at = i * 13 + j; v.fromBufferAttribute(position, at).sub(c).multiplyScalar(k).add(c); position.setXYZ(at, v.x, v.y, v.z); } }
  shape.computeVertexNormals(); return tint(shape, colour);
};
const plain = (part) => { const flat = part.index ? part.toNonIndexed() : part; for (const name of Object.keys(flat.attributes)) if (!["position", "normal", "color"].includes(name)) flat.deleteAttribute(name); return flat; };

/** Strawberries on curly green stems. At night they glow, and so does the snow under them. The friend gets real light from the two nearest. */
export default function Snow360MeadowLamps({ day, draws, mobile }) {
  const stems = useRef(null), berries = useRef(null), seeds = useRef(null), lights = useRef([]), count = 1; // one real light is enough: every further one makes the fur of all friends slow to draw
  const made = useMemo(() => {
    const { high, berry, out } = LAMPS[0], green = "#7fce8b", light = "#a5e2a0", parts = [
      tint(new THREE.LatheGeometry([[0.27, -0.12], [0.27, 0.02], [0.24, 0.06], [0.14, 0.08], [0.11, 0.13], [0.05, 0.17], [0, 0.18]].map(([x, y]) => new THREE.Vector2(x, y)), 32), light),
      pipe([[0, 0.05, 0], [-0.05, 0.45, 0], [0.03, 1, 0], [-0.03, 1.55, 0], [-0.01, 2, 0], [0.12, high - 0.04, 0], [0.32, high, 0], [out, high - 0.13, 0], [out, berry + SIZE * 1.15, 0]], 0.042, green, 90, 0.5),
      pipe([[-0.035, 1.6, 0], [-0.12, 1.85, 0.01], [-0.27, 1.95, 0.02], [-0.38, 1.86, 0.03], [-0.36, 1.73, 0.03], [-0.26, 1.71, 0.03], [-0.235, 1.8, 0.03], [-0.29, 1.83, 0.03]], 0.028, light, 60, 0.45),
      pipe([[0.015, 0.95, 0], [0.12, 1.12, 0], [0.22, 1.12, -0.01], [0.24, 1.03, -0.01], [0.17, 1, -0.01], [0.155, 1.06, -0.01]], 0.02, light, 40, 0.45),
    ];
    for (const [x, y, turn, lean] of [[-0.03, 0.42, 0.4, 0.7], [0.0, 0.68, 3.6, 0.6], [-0.01, 1.34, 2.6, 0.6]]) parts.push(tint(new THREE.SphereGeometry(0.1, 16, 10).scale(0.5, 0.14, 1.25).translate(0, 0, 0.12).rotateX(-lean).rotateY(turn).translate(x, y, 0), light));
    for (let i = 0; i < 7; i++) parts.push(tint(new THREE.SphereGeometry(SIZE * 0.34, 14, 9).scale(0.55, 0.2, 1.4).translate(0, 0, SIZE * 0.46).rotateX(0.38).rotateY((i / 7) * PI * 2).translate(out, berry + SIZE * 0.84, 0), i % 2 ? green : light));
    const body = new THREE.LatheGeometry(new THREE.SplineCurve([[0, -1.2], [0.32, -1.02], [0.66, -0.55], [0.93, 0.02], [0.97, 0.38], [0.76, 0.72], [0.32, 0.84], [0, 0.84]].map(([x, y]) => new THREE.Vector2(x * SIZE, y * SIZE))).getPoints(30), 40), pips = [];
    for (let i = 0; i < 44; i++) { const v = -0.92 + 1.42 * ((i + 0.5) / 44), a = i * 2.4, profile = v < 0.02 ? 0.32 + 0.61 * ((v + 1.02) / 1.04) ** 0.82 : 0.97 - 0.25 * ((v - 0.3) / 0.42) ** 2 * (v > 0.3 ? 1 : 0.2), r = Math.min(0.97, profile) * SIZE * 0.985; pips.push(new THREE.SphereGeometry(SIZE * 0.05, 8, 6).scale(0.8, 1.45, 0.6).translate(0, 0, r).rotateY(a).translate(0, v * SIZE, 0)); }
    // The light on the snow lies on its waves.
    const pools = LAMPS.map(({ x, z, turn }) => { const wide = 2.5, shape = new THREE.PlaneGeometry(2 * wide, 2 * wide, 14, 14).rotateX(-PI / 2), { position } = shape.attributes, [cx, cz] = [x + out * Math.sin(turn), z + out * Math.cos(turn)]; for (let i = 0; i < position.count; i++) { const [px, pz] = [cx + position.getX(i), cz + position.getZ(i)]; position.setXYZ(i, px, bare(px, pz) + 0.03, pz); } return shape; });
    const soft = drawn(128, 128, (c, s) => { const g = c.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); for (let i = 0; i <= 10; i++) g.addColorStop(i / 10, `rgba(255,255,255,${(1 - i / 10) ** 2.2})`); c.fillStyle = g; c.fillRect(0, 0, s, s); });
    const glow = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, map: soft, toneMapped: false, opacity: 0, fog: false };
    return { stem: mergeGeometries(parts.map(plain)), body, pips: mergeGeometries(pips), pools: mergeGeometries(pools), soft,
      leaf: lookThrough(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 })), red: lookThrough(new THREE.MeshPhysicalMaterial({ color: "#ff4766", roughness: 0.3, clearcoat: 0.7, clearcoatRoughness: 0.25, emissive: "#ff1438", emissiveIntensity: 0.08 })), gold: lookThrough(new THREE.MeshStandardMaterial({ color: "#ffe9a6", roughness: 0.4, emissive: "#ffc94f", emissiveIntensity: 0.1 })),
      halo: new THREE.SpriteMaterial({ ...glow, color: "#ff4560" }), pool: new THREE.MeshBasicMaterial({ ...glow, color: "#ff6474", polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }) };
  }, []);
  useEffect(() => () => { for (const one of Object.values(made)) one.dispose(); }, [made]);
  useLayoutEffect(() => {
    const at = new THREE.Object3D();
    LAMPS.forEach(({ x, z, turn, berry, out }, i) => {
      at.position.set(x, bare(x, z), z); at.rotation.set(0, turn - PI / 2, 0); at.updateMatrix(); stems.current.setMatrixAt(i, at.matrix);
      at.position.set(x + out * Math.sin(turn), bare(x, z) + berry, z + out * Math.cos(turn)); at.updateMatrix(); berries.current.setMatrixAt(i, at.matrix); seeds.current.setMatrixAt(i, at.matrix);
    });
    for (const { current } of [stems, berries, seeds]) { current.instanceMatrix.needsUpdate = true; current.computeBoundingSphere(); }
  }, []);
  useEffect(() => {
    let time = 0;
    const draw = (dt, camera, place) => {
      const { glow } = day, breathes = 1 + 0.05 * Math.sin((time += dt) * 1.7); // like something alive
      made.red.emissiveIntensity = 0.08 + 0.95 * glow * breathes; made.gold.emissiveIntensity = 0.1 + 1.2 * glow; made.halo.opacity = 0.5 * glow * breathes; made.pool.opacity = 0.2 * glow * breathes; made.halo.visible = made.pool.visible = glow > 0.01;
      const near = LAMPS.map((lamp, i) => [Math.hypot(lamp.x - place.x, lamp.z - place.z), i]).sort((a, b) => a[0] - b[0]);
      lights.current.forEach((light, k) => { const [far, i] = near[k], { x, z, turn, berry, out } = LAMPS[i], next = near[count]?.[0] ?? 99; // goes out before it moves on to another lamp
        light.position.set(x + (out + 0.05) * Math.sin(turn), bare(x, z) + berry - 0.1, z + (out + 0.05) * Math.cos(turn)); light.intensity = 5.6 * glow * breathes * Math.min(1, Math.max(0, (next - far) / 1.2)) * Math.min(1, Math.max(0, (9 - far) / 3)); });
    };
    draws.current.add(draw); return () => { draws.current.delete(draw); };
  }, [count, day, draws, made]);
  return <>
    <instancedMesh ref={stems} args={[made.stem, made.leaf, LAMPS.length]} userData={STANDS} castShadow receiveShadow /><instancedMesh ref={berries} args={[made.body, made.red, LAMPS.length]} userData={STANDS} castShadow /><instancedMesh ref={seeds} args={[made.pips, made.gold, LAMPS.length]} userData={STANDS} />
    <mesh geometry={made.pools} material={made.pool} renderOrder={1} />
    {LAMPS.map(({ x, z, turn, berry, out }, i) => <sprite key={i} material={made.halo} position={[x + out * Math.sin(turn), bare(x, z) + berry - 0.02, z + out * Math.cos(turn)]} scale={[1.5, 1.5, 1]} renderOrder={5} />)}
    {Array.from({ length: count }, (_, i) => <pointLight key={i} ref={(light) => { if (light) lights.current[i] = light; }} color="#ff8d86" intensity={0} distance={7} decay={1.6} />)}
  </>;
}
