"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { JELLIES, bare } from "./snow360Meadow";
import { lookThrough } from "./snow360LookThrough";

const DEEP = 0.3; // how far a jelly on a tower reaches down below its foot
const MACARONS = ["#ffc4da", "#c9b8f5", "#bfeedd", "#ffe6a8", "#bfe0fb", "#ffd0b8"], FILLINGS = ["#fff6ea", "#ffe3ee"];
/** One colour for a whole shape. */
export function tint(shape, colour) {
  const c = new THREE.Color(colour), n = shape.attributes.position.count, all = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(all, i * 3);
  return shape.setAttribute("color", new THREE.BufferAttribute(all, 3));
}
/** A macaron, `high` metres high, standing on y = 0: two shells with ruffled feet and cream between them. */
export function macaron(r, high, shell, cream) {
  const turned = (line, ruffles) => {
    const shape = new THREE.LatheGeometry(line.map(([x, y]) => new THREE.Vector2(x * r, y * high)), 56), { position } = shape.attributes;
    for (let i = 0; i < position.count; i++) {
      const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)], a = Math.atan2(x, z), foot = ruffles(y / high), k = 1 + foot * (0.014 * Math.sin(a * 23) + 0.012 * Math.sin(a * 37 + 1));
      position.setXYZ(i, x * k, y, z * k);
    }
    shape.computeVertexNormals(); return shape;
  };
  const foot = (y) => Math.max(0, 1 - Math.abs(y - 0.36) / 0.09) + Math.max(0, 1 - Math.abs(y - 0.64) / 0.09);
  return [
    tint(turned([[0, 0], [0.84, 0], [0.94, 0.05], [0.985, 0.14], [0.975, 0.26], [0.955, 0.3], [1, 0.33], [0.995, 0.4], [0.9, 0.42]], foot), shell),
    tint(turned([[0.9, 0.4], [0.955, 0.44], [0.97, 0.5], [0.955, 0.56], [0.9, 0.6]], () => 0.4), cream),
    tint(turned([[0.9, 0.58], [0.995, 0.6], [1, 0.67], [0.955, 0.7], [0.975, 0.74], [0.985, 0.86], [0.94, 0.95], [0.84, 1], [0, 1]], foot), shell),
  ];
}

/** What a jelly stands on: macarons, with little drops of cream around the jelly. */
function tower({ x, z, r, high, top, i }) {
  const foot = top - high, parts = [];
  const count = Math.max(1, Math.round((foot - DEEP - bare(x, z)) / 0.68)), each = (foot - DEEP + 0.02 - bare(x, z) + 0.06) / count;
  for (let k = 0; k < count; k++) for (const part of macaron(r * (k === count - 1 ? 1 : 0.985 - 0.02 * (k % 2)), each, MACARONS[(i * 2 + k) % 6], FILLINGS[(i + k) % 2])) parts.push(part.rotateY(k * 1.3).translate(k === count - 1 ? 0 : 0.03 * Math.sin(i * 3 + k * 2.4), bare(x, z) - 0.06 + k * each, k === count - 1 ? 0 : 0.03 * Math.cos(i * 5 + k * 1.9)));
  const pearl = Math.round(r * 15); // little drops of cream where the jelly stands
  for (let k = 0; k < pearl; k++) { const a = (k / pearl) * Math.PI * 2; parts.push(tint(new THREE.SphereGeometry(0.062, 12, 9).scale(1, 0.85, 1).translate((r - 0.005) * Math.sin(a), foot - DEEP + 0.035, (r - 0.005) * Math.cos(a)), k % 2 ? "#fffaf2" : "#ffe9f2")); }
  return parts.map((part) => { part.deleteAttribute("uv"); return part.translate(x, 0, z); });
}

/** A pudding that gives way and wobbles, on the snow or on a tower of macarons. */
function Jelly({ jelly, toys, draws, crumbs }) {
  const body = useRef(null), { x, z, r, high, top, i, low, look } = jelly, foot = low ? bare(x, z) : top - high;
  const [shape, sauce, soft, glaze, fruit] = useMemo(() => {
    const side = low ? [[r + 0.06, -0.1], [r + 0.04, 0.02], [r - 0.02, 0.09], [r - 0.12, 0.155]] : [[r - 0.03, -DEEP], [r, -0.18], [r - 0.015, -0.04], [r - 0.04, 0.05], [r - 0.12, 0.14]];
    const line = [...side, [r - 0.27, 0.192], [r - 0.42, high], [r * 0.4, high + 0.004], [0, high + 0.004]].map(([a, b]) => new THREE.Vector2(a, b));
    const lathe = new THREE.LatheGeometry(new THREE.SplineCurve(line).getPoints(30), 64), { position } = lathe.attributes;
    for (let n = 0; n < position.count; n++) { const [px, py, pz] = [position.getX(n), position.getY(n), position.getZ(n)], k = 1 + (low ? 0.022 : 0.028) * Math.sin((low ? 12 : 18) * Math.atan2(px, pz)) * Math.min(1, Math.max(0, (high - py) / 0.1)); position.setXYZ(n, px * k, py, pz * k); }
    lathe.computeVertexNormals();
    const cover = new THREE.CircleGeometry(r * 0.66, 72).rotateX(-Math.PI / 2), p = cover.attributes.position;
    for (let n = 1; n < p.count; n++) { const a = Math.atan2(p.getX(n), p.getZ(n)), k = 1 + 0.07 * Math.sin(5 * a + i) + 0.05 * Math.sin(8 * a + 1 + i); p.setXYZ(n, p.getX(n) * k, 0, p.getZ(n) * k); }
    const berries = [];
    if (!low) {
      for (let k = 0; k < 11; k++) { const a = (k + 0.3 * Math.sin(k * 5 + i)) * (Math.PI * 2 / 11), out = r - 0.17 - 0.05 * (k % 2), up = -0.13 + 0.06 * Math.sin(k * 2.7 + i); berries.push(tint(new THREE.SphereGeometry(0.075, 14, 10).translate(out * Math.sin(a), up, out * Math.cos(a)), look[2 + (k % 2)])); }
    }
    return [lathe, cover.translate(0, high + 0.011, 0),
      lookThrough(new THREE.MeshPhysicalMaterial({ color: look[0], roughness: 0.16, clearcoat: 0.3, clearcoatRoughness: 0.12, transparent: true, opacity: low ? 0.93 : 0.74, emissive: look[0], emissiveIntensity: low ? 0.12 : 0.22 })),
      lookThrough(new THREE.MeshPhysicalMaterial({ color: new THREE.Color(look[1]).multiplyScalar(1.22), roughness: 0.3, clearcoat: 0.6 })), berries.length ? mergeGeometries(berries) : null];
  }, [r, high, low, i, look]);
  useEffect(() => () => { for (const one of [shape, sauce, soft, glaze, fruit]) one?.dispose(); }, [shape, sauce, soft, glaze, fruit]);
  useEffect(() => {
    const draw = () => { const { push } = toys.wobbles[i], k = 1 - push / high; body.current.scale.set(1 + push * 0.55, Math.max(0.15, k), 1 + push * 0.55); };
    draws.current.add(draw); return () => { draws.current.delete(draw); };
  }, [draws, toys, high, i]);
  return <group ref={body} position={[x, foot, z]}><mesh geometry={shape} material={soft} receiveShadow renderOrder={1} /><mesh geometry={sauce} material={glaze} receiveShadow renderOrder={1} />{fruit && <mesh geometry={fruit} material={crumbs} />}</group>;
}

/** The star over the highest jelly. */
function Star({ star, draws }) {
  const ref = useRef(null), [shape, gold] = useMemo(() => {
    const out = new THREE.Shape(); for (let k = 0; k <= 60; k++) { const a = (k / 60) * Math.PI * 2, r = 0.2 * (1 + 0.24 * Math.cos(5 * a)); out[k ? "lineTo" : "moveTo"](r * Math.sin(a), r * Math.cos(a)); }
    return [new THREE.ExtrudeGeometry(out, { depth: 0.04, bevelEnabled: true, bevelSize: 0.045, bevelThickness: 0.05, bevelSegments: 6 }).translate(0, 0, -0.02), new THREE.MeshPhysicalMaterial({ color: "#ffd45e", emissive: "#ffb52e", emissiveIntensity: 0.55, roughness: 0.25, clearcoat: 1 })];
  }, []);
  useEffect(() => () => { shape.dispose(); gold.dispose(); }, [shape, gold]);
  useEffect(() => {
    let time = 0, shown = 1;
    const draw = (dt) => { // caught: it spins up and away, and is back after a while
      time += dt; shown += ((star.away ? 0 : 1) - shown) * Math.min(1, dt * 3.5);
      ref.current.visible = shown > 0.02; ref.current.scale.setScalar(Math.max(0.001, shown)); ref.current.rotation.y = time * 1.1 + (1 - shown) * 9; ref.current.position.y = star.on.top + 1.22 + 0.05 * Math.sin(time * 2) + (1 - shown) * 0.9;
    };
    draws.current.add(draw); return () => { draws.current.delete(draw); };
  }, [draws, star]);
  return <mesh ref={ref} geometry={shape} material={gold} position={[star.on.x, star.on.top + 1.2, star.on.z]} castShadow />;
}

export default function Snow360MeadowJellies({ toys, draws }) {
  const towers = useMemo(() => mergeGeometries(JELLIES.filter(({ low }) => !low).flatMap(tower)), []); // all in one: they never move
  useEffect(() => () => towers.dispose(), [towers]);
  const crumbs = useMemo(() => lookThrough(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72 })), []);
  useEffect(() => () => crumbs.dispose(), [crumbs]);
  return <><mesh geometry={towers} material={crumbs} castShadow receiveShadow />{JELLIES.map((jelly) => <Jelly key={jelly.i} jelly={jelly} toys={toys} draws={draws} crumbs={crumbs} />)}{toys.star.on && <Star star={toys.star} draws={draws} />}</>;
}
