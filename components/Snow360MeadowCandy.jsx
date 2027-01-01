"use client";
/** What the goal, the hoop and the tennis court of the snow meadow are made of: cushions, ropes, candy canes, little faces; and the balls themselves. */
import { useEffect, useLayoutEffect, useMemo, useState } from "react";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { useGLTF } from "@react-three/drei";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { tint } from "./Snow360MeadowJellies";
import { drawn } from "./Snow360MeadowScenery";
import { glows } from "./Snow360MeadowPool";
import { lookThrough } from "./snow360LookThrough";
import { picturesOf, sendsEarly } from "./snow360EarlyPictures";
import { withMetalShine } from "./snow360MetalShine.js";

const { PI, sin, cos, min, max, hypot, exp } = Math, V = (x, y, z) => new THREE.Vector3(x, y, z);
const FILES = { foot: "/models/meadow/football.glb", basket: "/models/meadow/basketball.glb", tennis: "/models/meadow/tennis-ball.glb" };
export const STAR = "1.0 - smoothstep(0.02, 0.09, abs(vAt.x * vAt.y) + 0.05 * d * d)";
export const HEART = "1.0 - smoothstep(-0.02, 0.02, pow(dot(vAt * 1.18, vAt * 1.18) - 0.52, 3.0) - 1.6 * vAt.x * vAt.x * pow(vAt.y + 0.06, 3.0))";
export const PAPER = ["#ff8fbd", "#ffd36e", "#8fdcc6", "#b8a4f0", "#8cc9f5"];

/** `view` for what the friend holds in its paw: it stays whole, even between the friend and the camera (snow360LookThrough.js). */
export const WHOLE = { value: new THREE.Vector4(0, 0, -5, 99) };
/** Shiny like candy, a little brighter by itself at night. `bend` = lines for the vertex shader and what they need: { name, uniforms, head, lines }, and if it wants `normals` (lines for which way it looks) and `cut` (lines for the fragment shader that leave something out; its own `cutHead`). */
export function candyLook(more, bend = null, view = undefined) {
  const m = lookThrough(new THREE.MeshPhysicalMaterial({ roughness: 0.3, clearcoat: 0.55, clearcoatRoughness: 0.25, emissive: "#ffffff", emissiveIntensity: 0, ...more }), view), hook = m.onBeforeCompile;
  m.onBeforeCompile = (shader, gl) => {
    hook(shader, gl); shader.fragmentShader = shader.fragmentShader.replace("#include <emissivemap_fragment>", "totalEmissiveRadiance *= diffuseColor.rgb;"); if (!bend) return;
    Object.assign(shader.uniforms, bend.uniforms); shader.vertexShader = shader.vertexShader.replace("#include <common>", `#include <common>\n${bend.head}`).replace("#include <beginnormal_vertex>", `#include <beginnormal_vertex>\n${bend.normals ?? ""}`).replace("#include <begin_vertex>", `#include <begin_vertex>\n${bend.lines}`);
    if (bend.cut) shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>\n${bend.cutHead ?? ""}`).replace("#include <clipping_planes_fragment>", `#include <clipping_planes_fragment>\n${bend.cut}`);
  };
  if (bend) m.userData.bends = true; // so that it keeps all its points (snow360Spares.js)
  m.customProgramCacheKey = () => `snow360-goals-${bend?.name ?? "plain"}`; return m;
}
/** Something small that flies up and falls again (a star, a heart, a piece of paper), and a little snow. */
export function rise(mesh, x, y, z, { size: w = 0.08, up = 1.4, out = 1.6, life = 1.3, falls = 2 } = {}) {
  const { random } = Math, a = random() * 6.3, far = out * random(), spin = random() * 6;
  mesh.userData.add({ x, y, z, wide: w * (0.6 + 0.8 * random()), turn: a, life: life * (0.7 + 0.6 * random()), vx: sin(a) * far, vz: cos(a) * far, vy: up * (0.4 + random()), strong: (u) => min(1, (1 - u) * 3), change: (p, u, dt) => { p.vy -= falls * dt; p.x += p.vx * dt + 0.2 * dt * sin(spin + u * 9); p.y += p.vy * dt; p.z += p.vz * dt; p.turn += dt * 3; } });
}
export function puffs(mesh, x, y, z, w, up) {
  const { random } = Math, a = random() * 6.3, far = 0.9 * random();
  mesh.userData.add({ x, y: y + 0.03, z, wide: w * (0.7 + 0.7 * random()), life: 0.35 + 0.35 * random(), strong: (u) => 0.8 * (1 - u) ** 1.3, vx: sin(a) * far, vz: cos(a) * far, vy: up * random(), change: (p, u, dt) => { p.x += p.vx * dt; p.z += p.vz * dt; p.y = max(p.y + p.vy * dt, y); p.vy -= 2.6 * dt; p.wide += 0.12 * dt; } });
}

// ---------------------------------------------------------------- shapes
/** Corners made soft, as a line of points all round; the friends' own star; a heart. */
export function rounded(corners, soft) {
  let q = corners; for (let i = 0; i < 4; i++) { const c = i ? 0.25 : soft; q = q.flatMap((a, j) => { const b = q[(j + 1) % q.length]; return [[a[0] + (b[0] - a[0]) * c, a[1] + (b[1] - a[1]) * c], [a[0] + (b[0] - a[0]) * (1 - c), a[1] + (b[1] - a[1]) * (1 - c)]]; }); } return q;
}
export const starLine = (r) => rounded(Array.from({ length: 10 }, (_, i) => { const a = PI / 2 + (i * PI) / 5, d = i % 2 ? r * 0.56 : r * 1.08; return [cos(a) * d, sin(a) * d]; }), 0.2);
export const heartLine = (r, n = 120) => Array.from({ length: n }, (_, i) => { const a = -(i / n) * 2 * PI; return [r * sin(a) ** 3, r * 0.0625 * (13 * cos(a) - 5 * cos(2 * a) - 2 * cos(3 * a) - 0.6 * cos(4 * a)) + r * 0.1]; });
/** A cushion with that outline, its front to +z, `high` in the middle and flat behind. */
export function cushion(line, high, back = 0.35, rings = 14) {
  const n = line.length, place = [0, 0, high], index = [];
  for (const side of [1, -1]) {
    const base = side > 0 ? 0 : place.length / 3; if (side < 0) place.push(0, 0, -high * back);
    for (let k = 1; k <= rings; k++) { const u = sin((k / rings) * PI / 2), lift = max(0, 1 - u ** 2.4) ** (1 / 2.4) * high * (side > 0 ? 1 : -back); for (const [x, y] of line) place.push(x * u, y * u, lift); }
    for (let k = 0; k < rings; k++) for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = base + 1 + k * n, b = a - n, turn = (...three) => index.push(...(side > 0 ? three : three.reverse())); if (k === 0) turn(base, a + i, a + j); else { turn(b + i, a + i, a + j); turn(b + i, a + j, b + j); } }
  }
  const shape = new THREE.BufferGeometry(); shape.setAttribute("position", new THREE.Float32BufferAttribute(place, 3)); shape.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array((place.length / 3) * 2), 2)); shape.setIndex(index); shape.computeVertexNormals(); return shape;
}
export const rope = (points, r, seg, sides = 5) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points, false, "centripetal"), seg, r, sides);
/** One shape out of many, each in its own colour; what is indexed and what is not is made the same. */
export const together = (parts) => { const flat = parts.map((one) => { const own = one.index ? one.toNonIndexed() : one; if (own !== one) one.dispose(); return own; }), out = mergeGeometries(flat); for (const one of flat) one.dispose(); return out; };
/** Ropes in the colours of the rainbow, from one side to the other. */
export function rainbow(shape, share) {
  const list = ["#ff6fae", "#ff9a8a", "#ffc94d", "#62d0a5", "#5fb9f2", "#a98bf0"].map((c) => new THREE.Color(c)), c = new THREE.Color(), { position } = shape.attributes, all = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) { const u = min(0.9999, max(0, share(position.getX(i), position.getY(i), position.getZ(i)))) * (list.length - 1), k = Math.floor(u); c.copy(list[k]).lerp(list[k + 1], u - k).toArray(all, i * 3); }
  return shape.setAttribute("color", new THREE.BufferAttribute(all, 3));
}
/** The candy cane all posts are made of; `u` runs along them. */
export const candy = (colours) => drawn(128, 128, (c, size) => { const wide = size / colours.length; colours.forEach((colour, i) => { c.fillStyle = colour; for (let k = -1; k < 2; k++) { const x = i * wide + k * size; c.beginPath(); c.moveTo(x, 0); c.lineTo(x + wide + 0.6, 0); c.lineTo(x + wide + 0.6 + size, size); c.lineTo(x + size, size); c.fill(); c.beginPath(); c.moveTo(x - size, 0); c.lineTo(x - size + wide + 0.6, 0); c.lineTo(x + wide + 0.6, size); c.lineTo(x, size); c.fill(); } }); });
export const striped = (points, r, tile, seg, sides = 18) => { const curve = new THREE.CatmullRomCurve3(points, false, "centripetal"), shape = new THREE.TubeGeometry(curve, seg, r, sides), { uv } = shape.attributes, long = curve.getLength(); for (let i = 0; i < uv.count; i++) uv.setX(i, (uv.getX(i) * long) / tile); return shape; };
export const ball = (r, x, y, z, colour, flat = [1, 1, 1], round = 22) => tint(new THREE.SphereGeometry(r, round, Math.round(round * 0.7)).scale(...flat).translate(x, y, z), colour);

/** What little faces are made of, each a list of shapes: eyes that are open, closed for joy, or pressed together; cheeks; a mouth that smiles or laughs. */
export function faceParts() {
  const dark = "#5b2f58", eye = (side) => [ball(0.05, side * 0.25, 0, 0, dark, [0.86, 1.2, 0.42]), ball(0.017, side * 0.25 - 0.014, 0.025, 0.02, "#ffffff", [1, 1, 0.5]), ball(0.009, side * 0.25 + 0.014, -0.02, 0.02, "#ffffff", [1, 1, 0.5])], cheek = (side) => ball(0.055, side * 0.37, -0.09, -0.004, "#ff6fa8", [1.15, 0.68, 0.22]);
  const smile = tint(rope([V(-0.062, -0.068, 0.004), V(-0.034, -0.098, 0.008), V(0, -0.078, 0.01), V(0.034, -0.098, 0.008), V(0.062, -0.068, 0.004)], 0.011, 24, 8), dark), joy = (side) => tint(rope([V(side * 0.25 - 0.06, -0.022, 0), V(side * 0.25 - 0.03, 0.026, 0.004), V(side * 0.25, 0.042, 0.006), V(side * 0.25 + 0.03, 0.026, 0.004), V(side * 0.25 + 0.06, -0.022, 0)], 0.013, 20, 8), dark);
  const press = (side) => tint(rope([V(side * 0.305, 0.05, 0), V(side * 0.25, 0.024, 0.005), V(side * 0.2, 0, 0.006), V(side * 0.25, -0.024, 0.005), V(side * 0.305, -0.05, 0)], 0.013, 24, 8), dark);
  return { calm: [...eye(-1), ...eye(1)], joy: [joy(-1), joy(1)], press: [press(-1), press(1)], cheeks: [cheek(-1), cheek(1)], smile: [smile], laugh: [ball(0.066, 0, -0.085, -0.004, dark, [1, 0.95, 0.3]), ball(0.036, 0, -0.115, 0.012, "#ff7d9c", [1.05, 0.7, 0.3])] };
}
/** A little face: eyes that are open, or closed for joy; a mouth that opens wide. */
export function faceShapes() {
  const { calm, joy, press, cheeks, smile, laugh } = faceParts(); for (const one of press) one.dispose();
  return { calm: together([...calm, ...cheeks.map((one) => one.clone()), ...smile]), glad: together([...joy, ...cheeks, ...laugh]) };
}

// ---------------------------------------------------------------- the balls
const nights = new Map(), GLOW = { tennis: 0.75 };
/** The material of a ball, which stays easy to see in the dark. */
const atNight = (material, kind) => { if (!nights.has(material)) { const shiny = withMetalShine(material); nights.set(material, glows(shiny === material ? material.clone() : shiny, GLOW[kind] ?? 0.4)); } return nights.get(material); };
/** A ball, its middle in the middle, so big that its radius is 1. */
export function Ball({ kind, ref }) {
  const { scene } = useGLTF(FILES[kind]), made = useMemo(() => {
    const all = new THREE.Group(), box = new THREE.Box3(); scene.updateMatrixWorld(true); box.setFromObject(scene, true); const middle = box.getCenter(V(0, 0, 0)), r = box.getSize(V(0, 0, 0)).x / 2;
    scene.traverse((o) => { if (!o.isMesh) return; const mesh = new THREE.Mesh(o.geometry, atNight(o.material, kind)); mesh.matrixAutoUpdate = false; mesh.matrix.copy(o.matrixWorld).premultiply(new THREE.Matrix4().makeTranslation(-middle.x, -middle.y, -middle.z)).premultiply(new THREE.Matrix4().makeScale(1 / r, 1 / r, 1 / r)); mesh.castShadow = mesh.receiveShadow = true; all.add(mesh); });
    return all;
  }, [scene]);
  // What is seen for the first time stops the picture for a moment: so it only shows itself when the graphics card knows its pictures and its programs.
  const gl = useThree((all) => all.gl), camera = useThree((all) => all.camera), world = useThree((all) => all.scene), [ready, setReady] = useState(false);
  useEffect(() => {
    let gone = false; const shows = () => { if (!gone) setReady(true); }, late = setTimeout(shows, 3000);
    gl.compileAsync(made, camera, world).then(() => sendsEarly(gl, picturesOf(made), () => gone)).then(shows, shows); return () => { gone = true; clearTimeout(late); };
  }, [gl, camera, world, made]);
  useLayoutEffect(() => { if (!ready) return; ref.current = made; return () => { if (ref.current === made) ref.current = null; }; }, [made, ref, ready]);
  return ready && <primitive object={made} dispose={null} />;
}
const turn = new THREE.Quaternion(), axis = V(0, 0, 0), UP = V(0, 1, 0);
/** How a ball turns: it rolls on the snow, spins on through the air, and lies still in somebody's arms, `held` = 0..1, turning with `heading`. `one` is what it remembers. */
export function rolls(one, b, low, dt, held, heading) {
  one.q ??= new THREE.Quaternion(0.2, 0.35, 0.1, 0.9).normalize(); one.w ??= V(0, 0, 0); const vx = (b.x - (one.x ?? b.x)) / max(dt, 1e-3), vz = (b.z - (one.z ?? b.z)) / max(dt, 1e-3), fast = hypot(vx, vz);
  if (held > 0.02) { one.w.multiplyScalar(exp(-dt * 14)); one.flies = false; const d = heading - (one.heading ?? heading); one.q.premultiply(turn.setFromAxisAngle(UP, Math.atan2(sin(d), cos(d)) * held)); }
  else if (b.y - low - b.r < 0.03) { if (fast < 30) one.w.set(vz / b.r, 0, -vx / b.r); one.flies = false; } else one.w.multiplyScalar(exp(-dt * (one.flies ? 0.2 : 1.5)));
  const spin = one.w.length(); if (spin > 0.01) one.q.premultiply(turn.setFromAxisAngle(axis.copy(one.w).divideScalar(spin), spin * dt)); one.x = b.x; one.z = b.z; one.heading = heading; return one;
}
