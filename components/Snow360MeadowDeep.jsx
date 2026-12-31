"use client";

import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { POND, POOL_MID, shore } from "./snow360Meadow";
import { NIGHT_NOW } from "./snow360MeadowDay";
import { LIES, PLANTS, UNDER, bedAt, createShoal, deepAt, leans } from "./snow360Deep";
import { CAUSTICS, WATER_TIME, glows, pastel, scallop, turned, watery } from "./Snow360MeadowPool";
import { soap } from "./Snow360MeadowWaters";
import { FRIEND_IN_VIEW, GONE } from "./snow360LookThrough";
import { STANDS } from "./snow360Spares";

const { PI, sin, cos, abs, min, max, hypot, random } = Math, any = (a, b) => a + random() * (b - a);
const smooth = (a, b, v) => { const u = min(1, max(0, (v - a) / (b - a))); return u * u * (3 - 2 * u); };
/** How the air looks far away, and how the water does. */
const HAZE = { day: new THREE.Color("#d9e3f1"), night: new THREE.Color("#7a70b4") }, DEPTHS = { day: new THREE.Color("#74d3e6"), night: new THREE.Color("#4a63b8") };
export function paintHaze({ background, fog }, night) {
  const wet = UNDER.value > 0.5, haze = wet ? DEPTHS : HAZE;
  if (background?.isColor) background.lerpColors(haze.day, haze.night, night);
  if (fog) { fog.color.lerpColors(haze.day, haze.night, night); fog.near = wet ? 0.4 : 26; fog.far = wet ? 13.5 : 92; }
}
/** Where a friend is that pushes the seaweed aside. */
const PASSES = { value: new THREE.Vector4(0, -99, 0, 0) };

/** One colour all over a shape, or `to` at its top. */
function dyed(shape, tone, to = null, [low, high] = [0, 1]) {
  const { position } = shape.attributes, a = new THREE.Color(tone), b = new THREE.Color(to ?? tone), c = new THREE.Color(), colours = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) c.lerpColors(a, b, smooth(low, high, position.getY(i))).toArray(colours, i * 3);
  shape.setAttribute("color", new THREE.BufferAttribute(colours, 3)); for (const name of Object.keys(shape.attributes)) if (!["position", "normal", "color"].includes(name)) shape.deleteAttribute(name);
  return shape.index ? shape.toNonIndexed() : shape;
}
const bow = (points, thick, tone, to, range) => dyed(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), 6, thick, 7), tone, to, range);
const ball = (r, [x, y, z], [sx, sy, sz] = [1, 1, 1], tone = "#ffffff", to = null, range) => dyed(new THREE.SphereGeometry(r, r < 0.01 ? 8 : 16, r < 0.01 ? 6 : 12).scale(sx, sy, sz).translate(x, y, z), tone, to, range);

/** A soft coral with round tips, like a little tree of marshmallow. */
function branch() {
  const parts = [ball(0.12, [0, 0, 0], [1, 0.5, 1], "#e6dcf5")], arm = (from, to, thick) => { const mid = from.map((v, i) => (v + to[i]) / 2 + (i === 1 ? -0.02 : 0)); parts.push(bow([from, mid, to], thick, "#dcd3ee", "#ffffff", [0, 0.5]), ball(thick * 1.28, to, [1, 1, 1], "#ffffff")); };
  const forks = [[0, 0.5, 0.02], [0.17, 0.4, 0.05], [-0.18, 0.42, -0.02], [0.06, 0.34, -0.17], [-0.07, 0.32, 0.17]], waist = [0, 0.13, 0]; arm([0, 0, 0], waist, 0.052);
  forks.forEach(([x, y, z], i) => { const knee = [x * 0.6, 0.13 + (y - 0.13) * 0.5, z * 0.6]; arm(waist, knee, 0.042); arm(knee, [x, y, z], 0.034); arm(knee, [x * 0.6 + 0.1 * sin(i * 2.4), y * 0.86, z * 0.6 + 0.1 * cos(i * 2.4)], 0.028); });
  return mergeGeometries(parts);
}
/** Sponges: round tubes, open at the top. */
function tubes() {
  const parts = []; for (const [x, z, high, r, lean] of [[0, 0, 0.42, 0.075, 0.05], [0.13, 0.05, 0.3, 0.06, 0.2], [-0.11, 0.07, 0.34, 0.062, -0.18], [0.03, -0.13, 0.24, 0.055, 0.1], [-0.08, -0.08, 0.17, 0.05, -0.12]]) {
    const line = [[r * 0.75, 0], [r * 0.92, high * 0.3], [r * 0.9, high * 0.7], [r * 1.08, high * 0.93], [r * 1.04, high], [r * 0.8, high * 1.005], [r * 0.62, high * 0.94], [r * 0.55, high * 0.6]].map((p) => new THREE.Vector2(...p));
    const shape = dyed(new THREE.LatheGeometry(line, 18), "#e2d8f0", "#ffffff", [0, high]), { position, color } = shape.attributes; for (let i = 0; i < position.count; i++) if (hypot(position.getX(i), position.getZ(i)) < r * 0.7 && position.getY(i) > high * 0.5) color.setXYZ(i, 0.55, 0.42, 0.62);
    parts.push(shape.rotateZ(-lean).translate(x, 0, z));
  } return mergeGeometries(parts);
}
/** A tuft of seaweed, wavy ribbons; the shader lets them sway. */
function weed(mobile) {
  const parts = []; for (let k = 0; k < 6; k++) {
    const high = 0.55 + 0.45 * ((k * 0.618) % 1), shape = new THREE.PlaneGeometry(0.075, high, 2, mobile ? 14 : 24).translate(0, high / 2, 0), { position } = shape.attributes;
    for (let i = 0; i < position.count; i++) { const y = position.getY(i) / high, x = position.getX(i); position.setXYZ(i, x * (0.55 + 0.9 * sin(PI * min(1, y * 1.02 + 0.08)) * (0.88 + 0.12 * sin(y * 17))) * Math.sqrt(max(0.001, 1 - y ** 5)), y * high, 0.05 * sin(y * 7 + k) * y + 0.012 * (1 - (x / 0.0375) ** 2)); }
    shape.computeVertexNormals(); const a = k * 1.05; parts.push(dyed(shape.rotateY(a).translate(0.07 * sin(a * 1.7), 0, 0.07 * cos(a * 1.7)), "#b4dcd0", "#ffffff", [0, high * 0.8]));
  } return mergeGeometries(parts);
}
/** A sleepy starfish. */
function star() {
  const N = 50, R = 6, place = [], index = []; for (let i = 0; i <= N; i++) for (let k = 0; k <= R; k++) { const a = (i / N) * 2 * PI, u = k / R, far = 0.135 * (0.62 + 0.38 * (0.5 + 0.5 * cos(a * 5)) ** 0.8), up = 0.05 * Math.sqrt(max(0, 1 - u ** 2.6)) * (0.75 + 0.25 * (0.5 + 0.5 * cos(a * 5))); place.push(far * u * sin(a), up, far * u * cos(a)); if (i < N && k < R) { const n = i * (R + 1) + k; index.push(n, n + 1, n + R + 1, n + 1, n + R + 2, n + R + 1); } }
  const shape = new THREE.BufferGeometry(); shape.setAttribute("position", new THREE.Float32BufferAttribute(place, 3)); shape.setIndex(index); shape.computeVertexNormals();
  const parts = [dyed(shape, "#ffffff")]; for (const side of [-1, 1]) parts.push(ball(0.0085, [side * 0.026, 0.05, 0.022], [1, 0.8, 1.2], "#3c2f4d"), ball(0.0115, [side * 0.044, 0.046, 0.035], [1, 0.4, 0.8], "#ff8fb4"));
  parts.push(bow([[-0.01, 0.0495, 0.035], [0, 0.0495, 0.041], [0.01, 0.0495, 0.035]], 0.0024, "#3c2f4d"));
  for (let k = 0; k < 5; k++) for (const far of [0.066, 0.092]) { const a = (k * 2 * PI) / 5; if (k || far > 0.08) parts.push(ball(0.0062, [far * sin(a), 0.037 - 0.15 * (far - 0.066), far * cos(a)], [1, 0.6, 1], "#fff6fb")); }
  return mergeGeometries(parts);
}
/** A small scallop shell that lies on its edge: ribs fan out from its hinge, with two little ears there. */
function shell() {
  const A = 48, R = 9, r = 0.105, place = [], index = []; for (let i = 0; i <= A; i++) for (let k = 0; k <= R; k++) {
    const v = (i / A) * 2 - 1, a = v * PI * 0.4, u = k / R, rib = cos(v * PI * 8), far = r * u * (1 + 0.035 * rib * u) * (0.86 + 0.14 * cos(a * 1.4)), up = r * 0.42 * (1 - u ** 2.4) ** 0.55 * min(1, 0.5 + u * 2.2) * (1 - v ** 4) ** 0.5 + 0.0032 * (rib + 1) * smooth(0.05, 0.5, u) * smooth(1, 0.8, abs(v)) * smooth(1, 0.8, u);
    place.push(far * sin(a), up, far * cos(a) - r * 0.45); if (i < A && k < R) { const n = i * (R + 1) + k; index.push(n, n + 1, n + R + 1, n + 1, n + R + 2, n + R + 1); }
  }
  const fan = new THREE.BufferGeometry(); fan.setAttribute("position", new THREE.Float32BufferAttribute(place, 3)); fan.setIndex(index); fan.computeVertexNormals(); const parts = [dyed(fan, "#ffb0cf", "#fffaf4", [0.004, r * 0.46])];
  for (const side of [-1, 1]) parts.push(ball(0.016, [side * 0.017, 0.007, 0.006 - r * 0.45], [1, 0.5, 0.7], "#ffc4dc", "#fff4f4", [0, 0.014])); return mergeGeometries(parts);
}
const pebble = () => dyed(new THREE.SphereGeometry(0.055, 14, 10).scale(1, 0.62, 0.82), "#e6e0ee", "#ffffff", [-0.03, 0.03]);
/** A chubby gummy fish that looks along +z. */
function gummy() {
  const body = new THREE.SphereGeometry(1, 28, 20), { position } = body.attributes;
  for (let i = 0; i < position.count; i++) { const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)], thin = z < 0 ? 1 - 0.62 * smooth(0, 1, -z) : 1 - 0.1 * z * z; position.setXYZ(i, x * 0.056 * thin, y * 0.07 * thin, z * 0.105); }
  body.computeVertexNormals(); const parts = [dyed(body, "#ffffff", "#f0e4f2", [-0.05, 0.07])], fin = (sx, sy, sz, turn, at) => { parts.push(dyed(new THREE.SphereGeometry(1, 16, 12).scale(sx, sy, sz).rotateX(turn).translate(...at), "#fff4fa")); };
  fin(0.011, 0.024, 0.05, 0.62, [0, 0.03, -0.132]); fin(0.011, 0.024, 0.05, -0.62, [0, -0.03, -0.132]); fin(0.01, 0.03, 0.04, -0.5, [0, 0.07, -0.018]); fin(0.03, 0.009, 0.019, 0, [0.058, -0.02, 0.004]); fin(0.03, 0.009, 0.019, 0, [-0.058, -0.02, 0.004]);
  for (const side of [-1, 1]) parts.push(ball(0.0165, [side * 0.0375, 0.014, 0.057], [0.6, 1, 1], "#332842"), ball(0.0052, [side * 0.0455, 0.0195, 0.062], [0.5, 1, 1], "#ffffff"), ball(0.0115, [side * 0.0385, -0.0135, 0.058], [0.5, 0.6, 1], "#ff8fb4"));
  return mergeGeometries(parts);
}

/** Moves the points of an instanced shape: `code` changes `transformed`; it knows uTime, uPasses and `at`, where this one stands. */
const sways = (material, name, code) => {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uTime: WATER_TIME, uPasses: PASSES });
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nuniform float uTime; uniform vec4 uPasses;").replace("#include <begin_vertex>", `#include <begin_vertex>\n#ifdef USE_INSTANCING\nvec3 at = instanceMatrix[3].xyz;\n${code}\n#endif`);
  }; material.customProgramCacheKey = () => name; material.userData.bends = true; return material;
};

/** Right in front of the camera, and before the friend, it is looked through. */
const clears = (material) => { const own = material.onBeforeCompile, key = material.customProgramCacheKey?.bind(material); material.onBeforeCompile = (shader, renderer) => { own?.(shader, renderer); shader.uniforms.uFriend = FRIEND_IN_VIEW; shader.fragmentShader = shader.fragmentShader.replace("void main() {", `${GONE}\nvoid main() {`).replace("#include <clipping_planes_fragment>", "#include <clipping_planes_fragment>\nif (gone(-vViewPosition, 1.9)) discard;"); }; material.customProgramCacheKey = () => `${key?.() ?? ""}-clears`; return material; };

const UP = new THREE.Vector3(0, 1, 0);
/** The lowest points of a shape, each of them once. */
const feet = new WeakMap(), feetOf = (shape) => {
  if (!feet.has(shape)) { shape.computeBoundingBox(); const { position } = shape.attributes, { min: low, max: high } = shape.boundingBox, till = low.y + 0.45 * (high.y - low.y), all = new Map(); for (let i = 0; i < position.count; i++) if (position.getY(i) <= till) { const p = new THREE.Vector3().fromBufferAttribute(position, i); all.set(p.toArray().map((v) => Math.round(v * 400)).join(), p); } feet.set(shape, [...all.values()]); }
  return feet.get(shape);
};
const ahead = new THREE.Vector3(), about = new THREE.Quaternion();
/** Puts one of them on the ground: along its slope as much as `lies`, and either its root `sinks` deep, or (`rests`) so that its lowest point just touches. */
function puts(at, { kind, x, y, z, turn, size, sand }, { shape, lies = 0.6, sinks = 0.02, rests = false }) {
  const [dx, dz] = leans(x, z, (LIES[kind] ?? 0.08) * size); ahead.set(-dx * lies, 1, -dz * lies).normalize();
  at.position.set(x, y - sinks, z); at.quaternion.setFromUnitVectors(UP, ahead).multiply(about.setFromAxisAngle(UP, turn)); at.scale.setScalar(size); at.updateMatrix();
  if (rests) { let gap = 9; for (const foot of feetOf(shape)) { ahead.copy(foot).applyMatrix4(at.matrix); gap = min(gap, ahead.y - bedAt(ahead.x, ahead.z)); } at.position.y -= gap + (!sand ? 0 : kind === "clam" ? -0.007 : 0.007); at.updateMatrix(); } // small ones press themselves into the sand a little; in the open clam no sand may show
  return at;
}
/** Everything of one kind in one go. */
function Many({ kind, shape, material, lies, tones, sinks, rests, children }) {
  const mesh = useRef(null), list = useMemo(() => PLANTS.filter((one) => one.kind === kind), [kind]);
  useLayoutEffect(() => {
    const at = new THREE.Object3D(), tone = new THREE.Color();
    list.forEach((one, i) => {
      mesh.current.setMatrixAt(i, puts(at, one, { shape, lies, sinks, rests }).matrix); mesh.current.setColorAt(i, tones(one.tone, tone));
    }); mesh.current.instanceMatrix.needsUpdate = true; mesh.current.instanceColor.needsUpdate = true; mesh.current.computeBoundingSphere();
  }, [list, shape, lies, sinks, rests, tones]);
  return <instancedMesh ref={mesh} args={[shape, material, list.length]} userData={STANDS} castShadow={kind !== "pebble"} receiveShadow>{children}</instancedMesh>;
}
const candy = (u, to) => pastel(u, to), sea = (u, to) => to.set("#a9f0cf").lerp(new THREE.Color(u < 0.5 ? "#c3ccff" : "#a5e9f5"), (u * 2) % 1), pale = (u, to) => pastel(u, to).lerp(new THREE.Color("#fff6ee"), 0.55);

/** Sand on the ground of the pond, with light that dances over it. */
function Sand({ mobile }) {
  const [shape, material] = useMemo(() => {
    const shape = new THREE.RingGeometry(0.01, POND.r * 1.06, mobile ? 64 : 96, mobile ? 22 : 34).rotateX(-PI / 2).translate(POND.x, 0, POND.z), { position } = shape.attributes, colours = new Float32Array(position.count * 4), a = new THREE.Color("#ffe6cf"), b = new THREE.Color("#ffd3dd"), c = new THREE.Color();
    for (let i = 0; i < position.count; i++) { const x = position.getX(i), z = position.getZ(i); position.setY(i, bedAt(x, z)); c.lerpColors(a, b, 0.5 + 0.5 * sin(x * 0.9 + z * 1.3)); colours.set([c.r, c.g, c.b, 1 - smooth(0.62, 0.98, shore(x, z))], i * 4); }
    shape.setAttribute("color", new THREE.BufferAttribute(colours, 4)); shape.computeVertexNormals();
    const sand = new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, roughness: 0.9 });
    sand.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = WATER_TIME;
      shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vWorld;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvWorld = position;");
      shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>\nuniform float uTime; varying vec3 vWorld;\n${CAUSTICS}`).replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.rgb *= 0.92 + 0.75 * min(1.0, net(mod(vWorld.xz * 1.9, 6.2831853) - 250.0, uTime * 0.5 + 11.0)) + 0.07 * (fract(sin(dot(floor(vWorld.xz * 110.0), vec2(12.9898, 78.233))) * 43758.5453) - 0.5);");
    }; sand.customProgramCacheKey = () => "snow360-sand";
    return [shape, glows(sand, 0.3)];
  }, [mobile]);
  useEffect(() => () => { shape.dispose(); material.dispose(); }, [shape, material]);
  return <mesh geometry={shape} material={material} receiveShadow />;
}

/** Light that falls in from above, and tiny specks that hang in the water around the camera. */
function rays(count) {
  const shape = new THREE.InstancedBufferGeometry(), plane = new THREE.PlaneGeometry(1, 1, 1, 6); shape.index = plane.index; shape.setAttribute("position", plane.attributes.position); shape.setAttribute("uv", plane.attributes.uv);
  const own = []; for (let i = 0; i < count; i++) { const pool = i % 5 > 1, [mid, r] = pool ? [POOL_MID, 5.2] : [POND, 3.3], a = i * 2.4, far = r * Math.sqrt(((i * 0.618) % 1) * 0.95 + 0.03); own.push(mid.x + far * sin(a), mid.z + far * cos(a), 0.35 + 0.75 * ((i * 0.37) % 1), i * 1.7); }
  shape.setAttribute("own", new THREE.InstancedBufferAttribute(new Float32Array(own), 4)); shape.instanceCount = count;
  return [shape, watery({}, /* glsl */ `
    attribute vec4 own; varying vec2 vAt; varying float vOwn, vFar;
    void main() {
      vAt = uv; vOwn = own.w; float down = (1.0 - uv.y) * 3.1; vec3 at = vec3(own.x, ${POND.level.toFixed(2)}, own.y) + vec3(0.36, -1.0, 0.27) * down, eye = cameraPosition - at; vec3 aside = normalize(cross(vec3(0.36, -1.0, 0.27), eye));
      at += aside * position.x * own.z * 1.5 * (0.7 + 0.5 * (1.0 - uv.y)); vFar = length(eye); gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
    }`, /* glsl */ `
    varying vec2 vAt; varying float vOwn, vFar; uniform float uTime, uNight;
    void main() {
      float x = vAt.x * 2.0 - 1.0, soft = exp(-x * x * 3.6) * (1.0 - x * x), streaks = 0.6 + 0.4 * sin(x * 7.0 + vOwn + uTime * 0.6), breath = 0.55 + 0.45 * sin(uTime * 0.5 + vOwn * 2.0);
      float alpha = soft * streaks * breath * smoothstep(0.0, 0.75, vAt.y) * smoothstep(1.0, 0.97, vAt.y) * smoothstep(0.8, 3.2, vFar) * 0.115;
      gl_FragColor = vec4(mix(vec3(1.0, 0.99, 0.9), vec3(0.62, 0.66, 1.0), uNight) * alpha * mix(1.0, 0.7, uNight), 1.0);
    }`, { fog: false, blending: THREE.AdditiveBlending })];
}
function specks(count) {
  const shape = new THREE.BufferGeometry(); shape.setAttribute("position", new THREE.BufferAttribute(Float32Array.from({ length: count * 3 }, () => random()), 3)); shape.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
  return [shape, watery({}, /* glsl */ `
    uniform float uTime; varying float vSoft; varying vec3 vTone;
    void main() {
      vec3 box = vec3(7.0, 3.6, 7.0), at = position * box + vec3(0.12 * sin(uTime * 0.3 + position.x * 40.0), uTime * 0.035, 0.12 * cos(uTime * 0.27 + position.z * 40.0)); at = mod(at - cameraPosition, box) - box * 0.5 + cameraPosition;
      vec4 seen = viewMatrix * vec4(at, 1.0); gl_Position = projectionMatrix * seen; gl_PointSize = clamp((9.0 + 9.0 * fract(position.y * 17.0)) / -seen.z, 1.5, 14.0);
      vTone = 0.8 + 0.2 * cos(6.2831 * (position.x * 3.0 + vec3(0.0, 0.33, 0.67))); vSoft = smoothstep(4.2, 1.5, -seen.z) * smoothstep(0.25, 0.7, -seen.z) * step(at.y, ${(POND.level - 0.04).toFixed(2)}) * (0.5 + 0.5 * sin(uTime * 1.3 + position.x * 60.0));
    }`, /* glsl */ `
    varying float vSoft; varying vec3 vTone;
    void main() { float d = length(gl_PointCoord * 2.0 - 1.0); gl_FragColor = vec4(vTone, vSoft * 0.7 * (1.0 - smoothstep(0.1, 1.0, d))); if (gl_FragColor.a < 0.01) discard; }`, { fog: false })];
}

/** The world under water: what grows on the ground, gummy fish, light, and the bubbles of whoever dives. */
export default function Snow360MeadowDeep({ friend, draws, mobile, sounds }) {
  const BUBBLES = mobile ? 70 : 130, foam = useRef(null), shoal = useRef(null), lid = useRef([]), beams = useRef(null), dust = useRef(null), life = useRef(null);
  const swims = useMemo(() => createShoal(mobile ? 0.7 : 1), [mobile]);
  const made = useMemo(() => {
    const soft = (more = {}) => new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.45, clearcoat: mobile ? 0 : 0.12, clearcoatRoughness: 0.4, ...more });
    return {
      branch: branch(), tubes: tubes(), weed: weed(mobile), star: star(), shell: shell(), pebble: pebble(), gummy: gummy(), bubble: new THREE.SphereGeometry(1, 14, 10), pearl: new THREE.SphereGeometry(0.085, 28, 20), low: turned(scallop(0.36, 0).scale(1, -0.55, 1)).translate(0, 0.1, -0.26), high: scallop(0.36, 0),
      coral: clears(glows(soft(), 0.35)), soap: soap(), shine: glows(new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.34, clearcoat: 0.18, clearcoatRoughness: 0.2, iridescence: 0.4, side: THREE.DoubleSide }), 0.4), lustre: glows(new THREE.MeshPhysicalMaterial({ color: "#ffd9ea", roughness: 0.16, clearcoat: 0.3, iridescence: 1, iridescenceIOR: 1.35, sheen: 0.4, emissive: "#ff9ecb", emissiveIntensity: 0.18 }), 0.5),
      leaf: clears(glows(sways(soft({ side: THREE.DoubleSide, clearcoat: 0 }), "snow360-weed", `
        float high = position.y, own = at.x * 3.1 + at.z * 2.3; vec3 bends = vec3(sin(uTime * 1.1 + own - high * 2.6), 0.0, cos(uTime * 0.83 + own * 1.4 - high * 2.2)) * 0.15 * pow(high, 1.6);
        vec3 off = at + vec3(0.0, high * 0.6, 0.0) - uPasses.xyz; float near = smoothstep(1.0, 0.2, length(off)); bends += normalize(vec3(off.x, 0.0, off.z) + 1e-4) * near * high * 0.5; transformed += inverse(mat3(instanceMatrix)) * bends; transformed.y -= dot(bends, bends) * 0.7;`), 0.35)),
      gum: glows(sways(new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.2, clearcoat: 0.18, clearcoatRoughness: 0.1 }), "snow360-gummy", "transformed.x += sin(uTime * 9.0 + at.x * 2.0 + at.z * 3.0 + position.z * 15.0) * (0.12 - position.z) * 0.17;"), 0.55),
      rays: rays(mobile ? 14 : 24), dust: specks(mobile ? 90 : 170),
    };
  }, [mobile]);
  useEffect(() => () => { for (const one of Object.values(made).flat()) one.dispose(); }, [made]);
  const clams = useMemo(() => PLANTS.filter(({ kind }) => kind === "clam").map((one) => { const { position, quaternion } = puts(new THREE.Object3D(), one, { shape: made.low, lies: 1, rests: true }); return { ...one, position, quaternion, open: 0.12, was: false }; }), [made]);
  const bubbles = useMemo(() => Array.from({ length: BUBBLES }, () => ({ age: 9, life: 1, x: 0, y: -9, z: 0, vx: 0, vy: 0, vz: 0, size: 0, own: random() * 6 })), [BUBBLES]);

  useEffect(() => {
    const at = new THREE.Object3D(), tone = new THREE.Color(), now = { next: 0, breath: 0.4, trail: 0, vents: 0, event: friend.event?.at, blub: 0, shades: null }, shades = []; life.current.traverse((one) => { if (one.castShadow) shades.push(one); });
    const bubble = (x, y, z, size, vx = 0, vy = 0, vz = 0) => { const b = bubbles[now.next]; now.next = (now.next + 1) % bubbles.length; Object.assign(b, { x, y, z, vx, vy, vz, size, age: 0, life: any(1.6, 3.4) }); };
    swims.fish.forEach((f, i) => shoal.current.setColorAt(i, pastel(f.tone, tone))); shoal.current.instanceColor.needsUpdate = true; shoal.current.instanceMatrix.setUsage(THREE.DynamicDrawUsage); foam.current.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const draw = (dt, camera) => {
      const { dives: d, heading: h, tip } = friend, fs = sin(h), fc = cos(h), far = min(hypot(camera.position.x - POND.x, camera.position.z - POND.z), hypot(camera.position.x - POOL_MID.x, camera.position.z - POOL_MID.z)), close = far < 26, near = far < (mobile ? 13 : 17);
      if (d) PASSES.value.set(d.x, d.y, d.z, 1); else PASSES.value.set(friend.place.x, friend.place.y + 0.45, friend.place.z, 1);
      if (friend.event && friend.event.at !== now.event) { // a cloud of bubbles where it breaks through
        now.event = friend.event.at; const n = { dive: 16, dolphin: 34, plunge: 40, splash: 12 }[friend.event.kind] ?? 0, mid = d ?? { x: friend.place.x, y: friend.place.y + 0.5, z: friend.place.z };
        for (let i = 0; i < (mobile ? n / 2 : n); i++) { const a = random() * 2 * PI, r = 0.4 * Math.sqrt(random()); bubble(mid.x + r * sin(a), POND.level - any(0.1, 0.8), mid.z + r * cos(a), any(0.012, 0.045), 0.5 * sin(a), -any(0.2, 1.4), 0.5 * cos(a)); }
      }
      if (d && !d.leaps && d.y < POND.level - 0.2) {
        const rests = friend.move.name === "Dive_Idle", on = rests ? 0.26 : 0.66, up = rests ? 0.4 : 0.05, mx = d.x + fs * (on * cos(tip) + up * sin(tip)), my = d.y - on * sin(tip) + up * cos(tip), mz = d.z + fc * (on * cos(tip) + up * sin(tip));
        if ((now.breath -= dt) < 0) { now.breath = any(1.3, 2.4) * (rests ? 1.2 : 0.8); const n = 3 + Math.floor(random() * 4); for (let i = 0; i < n; i++) bubble(mx + any(-0.05, 0.05), my + 0.03 * i, mz + any(-0.05, 0.05), any(0.012, 0.034), fs * 0.25 + any(-0.1, 0.1), 0.25 + 0.12 * i, fc * 0.25 + any(-0.1, 0.1)); sounds.play("blub", { strong: 0.6 }); }
        now.trail += dt * (friend.speed > 1.9 ? 20 : friend.speed > 0.8 ? 4 : 0) * (mobile ? 0.5 : 1); while (now.trail > 1) { now.trail--; const back = any(0.35, 0.75), side = any(-0.2, 0.2); bubble(d.x - fs * back * cos(tip) + fc * side, d.y + back * sin(tip) + any(-0.1, 0.12), d.z - fc * back * cos(tip) - fs * side, any(0.007, 0.024), -fs * 0.3, 0.1, -fc * 0.3); }
      }
      if (close && (now.vents += dt * (UNDER.value ? 3 : 1.2)) > 1) { now.vents = 0; const one = PLANTS[Math.floor(random() * PLANTS.length)]; if (one.kind !== "pebble") bubble(one.x, one.y + 0.25, one.z, any(0.008, 0.022)); }
      bubbles.forEach((b, i) => {
        b.age += dt; const u = b.age / b.life, gone = u > 1 || b.y > POND.level - 0.01; if (gone) b.y = -99;
        else { const k = min(1, dt * 3); b.vx -= b.vx * k; b.vz -= b.vz * k; b.vy += (0.55 + 9 * b.size - b.vy) * k; b.x += (b.vx + 0.1 * sin(b.own + b.age * 5)) * dt; b.y += b.vy * dt; b.z += (b.vz + 0.1 * cos(b.own + b.age * 4.3)) * dt; }
        at.position.set(b.x, b.y, b.z); at.rotation.set(0, 0, 0); at.scale.setScalar(gone ? 1e-4 : b.size * min(1, b.age * 9)); at.updateMatrix(); foam.current.setMatrixAt(i, at.matrix);
      }); foam.current.instanceMatrix.needsUpdate = true;
      if (close) { swims.step(dt, friend); swims.fish.forEach((f, i) => { at.position.set(f.x, f.y, f.z); at.rotation.set(f.tip, f.turn, 0, "YXZ"); at.scale.setScalar(f.size * 1.15); at.updateMatrix(); shoal.current.setMatrixAt(i, at.matrix); }); shoal.current.instanceMatrix.needsUpdate = true; at.rotation.order = "XYZ"; }
      // The clams open for whoever comes to look, and show their pearl.
      clams.forEach((one, i) => { const to = d && hypot(d.x - one.x, d.y - one.y, d.z - one.z) < 2; if (to && !one.was) sounds.play("pearl"); one.was = to; one.open += ((to ? 1.05 : 0.12) - one.open) * (1 - Math.exp(-dt * (to ? 3 : 2))); const top = lid.current[i]; if (top) top.rotation.x = -one.open; });
      // From far away nobody sees what lives down there, and its shadows show only to those who are down there too.
      const under = UNDER.value > 0.5; beams.current.visible = dust.current.visible = under; life.current.visible = under || near; if (now.shades !== under) { now.shades = under; for (const one of shades) one.castShadow = under; }
    };
    draws.current.add(draw); return () => { draws.current.delete(draw); };
  }, [draws, friend, bubbles, swims, clams, mobile, sounds]);

  return <>
    <Sand mobile={mobile} />
    <group ref={life}>
    <Many kind="branch" shape={made.branch} material={made.coral} tones={candy} />
    <Many kind="tubes" shape={made.tubes} material={made.coral} tones={candy} />
    <Many kind="weed" shape={made.weed} material={made.leaf} tones={sea} lies={0.3} />
    <Many kind="star" shape={made.star} material={made.coral} tones={candy} lies={1} rests />
    <Many kind="shell" shape={made.shell} material={made.shine} tones={pale} lies={1} rests />
    <Many kind="pebble" shape={made.pebble} material={made.coral} tones={pale} lies={1} rests />
    {clams.map(({ position, quaternion, size }, i) => <group key={i} position={position} quaternion={quaternion} scale={size}>
      <mesh geometry={made.low} material={made.shine} castShadow receiveShadow />
      <group position={[0, 0, -0.26]}><mesh ref={(mesh) => { lid.current[i] = mesh; }} geometry={made.high} material={made.shine} position={[0, 0.1, 0]} castShadow />
        <mesh geometry={made.pearl} material={made.lustre} position={[0, 0.115, 0.25]} /></group>
    </group>)}
    <instancedMesh ref={shoal} args={[made.gummy, made.gum, swims.fish.length]} frustumCulled={false} />
    </group>
    <instancedMesh ref={foam} args={[made.bubble, made.soap, BUBBLES]} renderOrder={3} frustumCulled={false} />
    <mesh ref={beams} geometry={made.rays[0]} material={made.rays[1]} renderOrder={4} frustumCulled={false} visible={false} />
    <points ref={dust} geometry={made.dust[0]} material={made.dust[1]} renderOrder={5} frustumCulled={false} visible={false} />
  </>;
}
