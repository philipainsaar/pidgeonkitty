"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { lookThrough } from "./snow360LookThrough";
import { BED, bowl, endsLow, slidePosts } from "./snow360Toys";
import { useSnowMaterial, wrap } from "./Snow360MeadowScenery";

const UP = new THREE.Vector3(0, 1, 0), v0 = new THREE.Vector3(), { PI, sin, cos, abs, sign, min, max, hypot } = Math;
const smooth = (a, b, v) => { const u = min(1, max(0, (v - a) / (b - a))); return u * u * (3 - 2 * u); }, mix = (a, b, k) => a + (b - a) * k;

/** A stick from one place to another, striped like a candy cane. */
export function stick(from, to, r) {
  const [a, b] = [new THREE.Vector3(...from), new THREE.Vector3(...to)], long = a.distanceTo(b), shape = new THREE.CapsuleGeometry(r, long, 8, 16), { uv, position } = shape.attributes;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2, position.getY(i) / 0.42);
  return shape.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, b.clone().sub(a).normalize())).translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
}

/** Pastel rainbow, from the inner side of a slide to its outer rim; it goes on without a seam. The colours melt into each other a little, as in soft plastic. */
const RAINBOW = ["#ffa3c7", "#ffbfa6", "#ffe79a", "#aee6bf", "#9bdcec", "#a9bdf7", "#d3aef0"];
function rainbow() {
  const canvas = document.createElement("canvas"); canvas.width = 1024; canvas.height = 4; const c = canvas.getContext("2d"), g = c.createLinearGradient(0, 0, 1024, 0), n = RAINBOW.length;
  RAINBOW.forEach((tone, i) => { g.addColorStop((i + 0.2) / n, tone); g.addColorStop((i + 0.8) / n, tone); }); const seam = "#" + new THREE.Color(RAINBOW[0]).lerp(new THREE.Color(RAINBOW[n - 1]), 0.5).getHexString(); g.addColorStop(0, seam); g.addColorStop(1, seam);
  c.fillStyle = g; c.fillRect(0, 0, 1024, 4);
  const map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace; map.wrapS = map.wrapT = THREE.RepeatWrapping; map.anisotropy = 8; return map;
}
const WIDE = 2.5, DRIFT = 0.021; // metres across for one whole rainbow; how much its stripes wander to the side with every metre

/** A skin along a slide. `cuts[i]` = what it looks like across at the place i: [right, up, colour] each. */
function skin(line, cuts, close = false) {
  const place = [], uv = [], index = [], n = cuts[0].length, v = new THREE.Vector3();
  line.forEach(({ at, right, up }, i) => cuts[i].forEach(([r, u, tone], k) => {
    place.push(...v.copy(at).addScaledVector(right, r).addScaledVector(up, u).toArray()); uv.push(tone, 0.5);
    if (i && k) { const a = i * n + k; index.push(a - n - 1, a - n, a - 1, a - n, a, a - 1); }
  }));
  const shape = new THREE.BufferGeometry(); shape.setAttribute("position", new THREE.Float32BufferAttribute(place, 3)); shape.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); shape.setIndex(index); shape.computeVertexNormals();
  if (close) { const { normal } = shape.attributes; for (let i = 0; i < line.length; i++) { const a = i * n, b = a + n - 1; v.fromBufferAttribute(normal, a).add(new THREE.Vector3().fromBufferAttribute(normal, b)).normalize(); normal.setXYZ(a, v.x, v.y, v.z); normal.setXYZ(b, v.x, v.y, v.z); } } // no seam along a round rim
  return shape;
}
/** A soft round rim along places in the world, `tone(i)` = its colour there. */
function tube(places, r, tone) {
  const line = places.map((at, i) => { const along = places[min(places.length - 1, i + 1)].clone().sub(places[max(0, i - 1)]).normalize(), right = along.clone().cross(UP); if (right.lengthSq() < 1e-4) right.set(1, 0, 0); right.normalize(); return { at, right, up: right.clone().cross(along).normalize() }; });
  return skin(line, places.map((_, i) => Array.from({ length: 13 }, (_, k) => { const a = -(k / 12) * 2 * PI; return [cos(a) * r, sin(a) * r, tone(i)]; })), true);
}

/**
 * A slide: a channel with high soft walls and a round rim, all of one piece. One that winds has its inner wall climb up to its pole.
 * Its middle is just what friends walk on (`bowl`); only the walls are higher than that.
 */
function build(slide) {
  const { way, winds } = slide, { half, deep } = BED, last = way.length - 1, thick = 0.075;
  const long = way[last].at, close = [0, 0.012, 0.035, 0.07, 0.115, 0.17, 0.235, 0.31, 0.4, 0.5], step = winds ? 0.1 : 0.2; // close together where its ends are round
  const stops = [...close, ...Array.from({ length: Math.floor((long - 1.1) / step) }, (_, i) => 0.6 + i * step), ...close.map((off) => long - off).reverse()];
  const line = stops.map((at) => {
    const i = min(last - 1, Math.floor(at * 10)), [a, b] = [way[i], way[i + 1]], k = min(1, at * 10 - i), p = { at, ...Object.fromEntries(["x", "y", "z", "down"].map((n) => [n, mix(a[n], b[n], k)])), heading: a.heading + Math.atan2(sin(b.heading - a.heading), cos(b.heading - a.heading)) * k };
    const along = new THREE.Vector3(sin(p.heading) * cos(p.down), -sin(p.down), cos(p.heading) * cos(p.down)), right = UP.clone().cross(along).normalize();
    return { p, at: new THREE.Vector3(p.x, p.y, p.z), right, up: along.clone().cross(right).normalize(), off: min(at, long - at) };
  });
  // The pole lies on the side the slide turns to.
  const round = winds ? way.findIndex(({ coil }) => coil) : 0, side = winds ? -sign(cos(way[round + 20].heading) * (slide.x - way[round + 20].x) - sin(way[round + 20].heading) * (slide.z - way[round + 20].z)) : 1;
  const cuts = line.map(({ p, off }) => {
    const wall = winds ? mix(0.05, 0.4, smooth(0, 1.3, off)) : 0.03, coil = winds ? smooth(way[round].at - 0.6, way[round].at + 0.7, p.at) * smooth(way[last].at - 0.5, way[last].at - 1.7, p.at) : 0, out = [];
    const edge = (u) => { const [a, b] = [half + wall * 0.62, deep + wall * 0.36], [c, d] = [half + 0.05 + wall * 0.42, deep + wall]; return [(1 - u) ** 2 * half + 2 * u * (1 - u) * a + u * u * c, (1 - u) ** 2 * deep + 2 * u * (1 - u) * b + u * u * d]; };
    const climb = (u) => { const [a, b] = [half + 0.27, deep + 0.33], [c, d] = [slide.r - 0.17, deep + 0.98]; return [(1 - u) ** 2 * half + 2 * u * (1 - u) * a + u * u * c, (1 - u) ** 2 * deep + 2 * u * (1 - u) * b + u * u * d]; };
    for (let k = 9; k > 0; k--) { const [a, b] = [edge(k / 9), coil ? climb(k / 9) : [0, 0]]; out.push([-mix(a[0], b[0], coil), mix(a[1], b[1], coil)]); }
    for (let k = 0; k <= 22; k++) { const u = (k / 22) * 2 - 1, s = half * sign(u) * abs(u) ** 0.8; out.push([s, bowl(s) - 0.004]); }
    for (let k = 1; k <= 9; k++) out.push(edge(k / 9));
    // Its ends are round, and low enough to walk over.
    const nip = 1 - 0.42 * (1 - Math.sqrt(1 - (1 - min(1, off / 0.5)) ** 2)), sink = endsLow(off); for (const one of out) { one[0] *= nip; one[1] *= sink; }
    let far = 0; const tones = out.map(([x, y], k) => { if (k) far += hypot(x - out[k - 1][0], y - out[k - 1][1]); return far; }), rim = winds ? far : far / 2 + 0.5 * WIDE; // counted from the outer rim: that is always pink
    return (side > 0 ? out.map(([x, y], k) => [x, y, (tones[k] - rim) / WIDE + p.at * DRIFT]) : out.map(([x, y], k) => [-x, y, (tones[k] - rim) / WIDE + p.at * DRIFT]).reverse());
  });
  const below = cuts.map((cut) => cut.map(([x, y, tone], k) => { const [a, b] = [cut[max(0, k - 1)], cut[min(cut.length - 1, k + 1)]], long = hypot(b[0] - a[0], b[1] - a[1]) || 1; return [x + ((b[1] - a[1]) / long) * thick, y - ((b[0] - a[0]) / long) * thick, tone]; }).reverse());
  const place = (i, [x, y]) => line[i].at.clone().addScaledVector(line[i].right, x).addScaledVector(line[i].up, y), under = (i, k) => { const cut = cuts[i], low = below[i][cut.length - 1 - k]; return [(cut[k][0] + low[0]) / 2, (cut[k][1] + low[1]) / 2]; };
  // One rim that goes all the way round: up one side, across the end, down the other side.
  const n = cuts[0].length, sides = line.map((_, i) => i), first = cuts[0].map((_, k) => k), ring = [...sides.map((i) => [i, 0]), ...first.slice(1, -1).map((k) => [line.length - 1, k]), ...sides.toReversed().map((i) => [i, n - 1]), ...first.slice(1, -1).toReversed().map((k) => [0, k])]; ring.push(ring[0]);
  const flat = ([i, k]) => { const at = place(i, under(i, k)); const end = i === 0 || i === line.length - 1; if (end) at.addScaledVector(line[i].up, -0.03 * smooth(0, 7, min(k, n - 1 - k))); return at; };
  // Evenly spaced and softened where it turns round an end, so that it has no corner.
  const thin = [], spots = []; let far = 0, due = 0, was = null;
  for (const one of ring) { const at = flat(one); if (was) { const by = at.distanceTo(was); while (due <= far + by) { spots.push(was.clone().lerp(at, by ? (due - far) / by : 0)); thin.push(one); due += 0.07; } far += by; } else { spots.push(at.clone()); thin.push(one); due = 0.07; } was = at; }
  spots.pop(); thin.pop(); const size = spots.length, loose = thin.map(([i]) => smooth(1.1, 0.25, line[i].off) * 0.5);
  for (let pass = 0; pass < 14; pass++) { const old = spots.map((at) => at.clone()); spots.forEach((at, i) => at.lerp(v0.addVectors(old[(i + size - 1) % size], old[(i + 1) % size]).multiplyScalar(0.5), loose[i])); }
  spots.push(spots[0].clone()); thin.push(thin[0]);
  return { above: skin(line, cuts), below: skin(line, below), rim: tube(spots, winds ? 0.07 : 0.062, (i) => cuts[thin[i][0]][thin[i][1]][2]) };
}

/** Both slides in the same rainbow: the wide one down the waffle hill, and the one that winds down from the last jelly. */
export default function Snow360MeadowSlides({ slides, candy }) {
  const snow = useSnowMaterial(1.6), made = useMemo(() => slides.map((slide) => {
    const parts = build(slide), posts = slidePosts(slide.way, undefined, slide.posts).map(({ x, y, z, floor }) => stick([x, floor - 0.3, z], [x, y - 0.1, z], 0.07)); if (!slide.winds) return { ...parts, posts };
    // The pole, with the rainbow winding up on it; whipped cream and a cherry on top.
    const shaft = [[0.6, -0.12], [0.6, 0], [0.57, 0.06], [0.47, 0.1], [0.36, 0.17], [0.3, 0.3], [0.273, 0.5], ...Array.from({ length: 30 }, (_, i) => [0.27, 0.6 + ((slide.pole - 0.6) * i) / 29])].map(([r, y]) => new THREE.Vector2(r, y)), pole = new THREE.LatheGeometry(shaft, 40), { uv, position } = pole.attributes; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) + position.getY(i) * 0.32, 0.5);
    const swirl = [[0, -0.02], [0.3, -0.02], [0.36, 0.05], [0.34, 0.13], [0.25, 0.17], [0.27, 0.23], [0.24, 0.3], [0.15, 0.34], [0.15, 0.4], [0.1, 0.46], [0, 0.48]].map(([r, y]) => new THREE.Vector2(r, y));
    return { ...parts, posts, pole, cream: wrap(new THREE.LatheGeometry(new THREE.SplineCurve(swirl).getPoints(40), 40), 1), cherry: new THREE.SphereGeometry(0.105, 24, 18), stalk: new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 0, 0], [0.02, 0.12, 0], [0.09, 0.22, 0.02]].map((p) => new THREE.Vector3(...p))), 12, 0.011, 8), at: [slide.x, 0, slide.z], high: slide.pole };
  }), [slides]);
  const sticks = useMemo(() => lookThrough(candy), [candy]), [icing, red, green] = useMemo(() => [lookThrough(new THREE.MeshPhysicalMaterial({ map: rainbow(), roughness: 0.34, clearcoat: 0.55, clearcoatRoughness: 0.3, side: THREE.DoubleSide })), new THREE.MeshPhysicalMaterial({ color: "#e8305a", roughness: 0.22, clearcoat: 0.8 }), new THREE.MeshStandardMaterial({ color: "#7fbf6a", roughness: 0.6 })], []);
  useEffect(() => () => { for (const one of made) for (const shape of Object.values(one).flat()) shape?.dispose?.(); }, [made]);
  useEffect(() => () => sticks.dispose(), [sticks]);
  useEffect(() => () => { icing.map.dispose(); for (const one of [icing, red, green]) one.dispose(); }, [icing, red, green]);
  return made.map(({ above, below, rim, posts, pole, cream, cherry, stalk, at, high }, i) => <group key={i}>
    <mesh geometry={above} material={icing} receiveShadow /><mesh geometry={below} material={icing} castShadow receiveShadow /><mesh geometry={rim} material={icing} castShadow receiveShadow />
    {posts.map((shape, k) => <mesh key={k} geometry={shape} material={sticks} castShadow />)}
    {pole && <group position={at}><mesh geometry={pole} material={icing} castShadow receiveShadow /><group position={[0, high, 0]}><mesh geometry={cream} material={snow} castShadow /><mesh geometry={cherry} material={red} position={[0, 0.54, 0]} castShadow /><mesh geometry={stalk} material={green} position={[0, 0.63, 0]} /></group></group>}
  </group>);
}
