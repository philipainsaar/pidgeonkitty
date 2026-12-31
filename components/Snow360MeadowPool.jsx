"use client";

import { useEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { BLOCKS, POND, POOL_MID, RAPIDS, ground, pooled, round } from "./snow360Meadow";
import { NIGHT_NOW } from "./snow360MeadowDay";
import { BELOW, hides } from "./snow360Deep";
import { FRIEND_IN_VIEW, lookThrough } from "./snow360LookThrough";
import { slidePosts } from "./snow360Toys";
import { PIPE, courseOf } from "./snow360WaterSlide";
import { stick } from "./Snow360MeadowSlides";
import { drawn, icing, stripes, useSnowMaterial, wrap } from "./Snow360MeadowScenery";

const { PI, sin, cos, asin, abs, min, max, hypot, sqrt } = Math;
const smooth = (a, b, v) => { const u = min(1, max(0, (v - a) / (b - a))); return u * u * (3 - 2 * u); };
/** The way of the water slide, and the clock of all water here. */
export const WAY = courseOf(RAPIDS), WATER_TIME = { value: 0 };
/** Rings that run over the pool: [x, z, how old in seconds, how strong] each. Snow360MeadowWaters.jsx fills them. */
export const WAVES = { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, 0, 99, 0)) };
/** Where the stream falls into the pool. */
export const FALLS = (() => { const end = WAY.at(-1), fast = 2.6, t = sqrt((2 * (end.y + 0.1 - POND.level)) / 9), go = fast * t; return { x: end.x + sin(end.heading) * go, z: end.z + cos(end.heading) * go, y: POND.level, end, fast, t }; })();
const PASTELS = ["#ffb0cf", "#ffc9b0", "#ffe9a8", "#b9ecc6", "#a9e0f3", "#b7c4fb", "#dcb8f5"].map((tone) => new THREE.Color(tone));
export const pastel = (u, to = new THREE.Color()) => { const k = (((u % 1) + 1) % 1) * PASTELS.length, i = Math.floor(k); return to.copy(PASTELS[i % PASTELS.length]).lerp(PASTELS[(i + 1) % PASTELS.length], smooth(0.2, 0.8, k - i)); };

/** Scales like on a mermaid's tail; `tones(row, column)` gives the colour of each. */
const scales = (tones, n = 4) => drawn(512, 512, (c, size) => {
  const wide = size / n, high = wide / 2; c.fillStyle = tones(0, 0); c.fillRect(0, 0, size, size);
  for (let row = 2 * n + 2; row >= -3; row--) for (let k = -1; k <= n; k++) {
    const x = (k + (row & 1 ? 0.5 : 0) + 0.5) * wide, y = size - row * high, r = wide * 0.53, tone = tones(((row % (2 * n)) + 2 * n) % (2 * n), ((k % n) + n) % n);
    c.save(); c.beginPath(); c.arc(x, y, r, 0, 7); c.clip(); c.fillStyle = tone; c.fillRect(x - r, y - r, 2 * r, 2 * r);
    const g = c.createRadialGradient(x, y + r * 0.1, r * 0.2, x, y, r); g.addColorStop(0, "rgba(255,255,255,.34)"); g.addColorStop(0.72, "rgba(255,255,255,.06)"); g.addColorStop(0.9, "rgba(150,110,170,.1)"); g.addColorStop(1, "rgba(150,110,170,.3)"); c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); c.restore();
    c.strokeStyle = "rgba(255,255,255,.75)"; c.lineWidth = 3; c.beginPath(); c.arc(x, y, r - 3, 0.12 * PI, 0.88 * PI); c.stroke();
  }
});

/** A net over the heart: `n` rays from its middle, and rings that lie close together near its edge. `out` = how far over the edge it goes. */
function heart(n, rings, out) {
  const place = [], index = [], deep = [];
  for (let k = 0; k <= n; k++) {
    const a = (k / n) * 2 * PI, [ex, ez] = round(a, out), far = hypot(ex - POOL_MID.x, ez - POOL_MID.z);
    for (let i = 0; i <= rings; i++) { const u = 1 - (1 - i / rings) ** 1.7, x = POOL_MID.x + sin(a) * far * u, z = POOL_MID.z + cos(a) * far * u, y = ground(x, z); place.push(x, y, z); deep.push(POND.level - y); }
  }
  for (let k = 0; k < n; k++) for (let i = 0; i < rings; i++) { const a = k * (rings + 1) + i, b = a + rings + 1; if (i) index.push(a, a + 1, b); index.push(b, a + 1, b + 1); }
  const shape = new THREE.BufferGeometry(); shape.setAttribute("position", new THREE.Float32BufferAttribute(place, 3)); shape.setAttribute("deep", new THREE.Float32BufferAttribute(deep, 1)); shape.setIndex(index);
  return shape;
}

export const CAUSTICS = /* glsl */ `
  float net(vec2 p, float t) { // light that dances on the ground of a pool
    vec2 i = p; float c = 1.0;
    for (int n = 0; n < 3; n++) { float k = t * (1.0 - 3.2 / float(n + 1)); i = p + vec2(cos(k - i.x) + sin(k + i.y), sin(k - i.y) + cos(k + i.x)); c += 1.0 / length(vec2(p.x / (sin(i.x + k) / 0.006), p.y / (cos(i.y + k) / 0.006))); }
    return pow(abs(1.17 - pow(c / 3.0, 1.4)), 8.0);
  }`;

/** What lies on the ground of the pool: small tiles from pink to blue, and a big sleepy face that smiles through the water. */
const mosaic = (size) => drawn(size, size, (c) => {
  const WIDE = 15, n = 50, tile = size / n, seen = (i, j) => { const x = ((i + 0.5) / n - 0.5) * WIDE, z = ((j + 0.5) / n - 0.5) * WIDE; return pooled(POOL_MID.x + x, POOL_MID.z + z); }, tone = new THREE.Color(), pink = new THREE.Color("#ffb9d6"), lilac = new THREE.Color("#d5c4fb"), blue = new THREE.Color("#a5e3f2"), mint = new THREE.Color("#bdf0e0");
  c.fillStyle = "#f7f3ff"; c.fillRect(0, 0, size, size); let seed = 7; const any = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const off = seen(i, j) + (any() - 0.5) * 0.5, u = smooth(-3.4, 0.2, off); tone.copy(any() < 0.3 ? mint : blue).lerp(lilac, smooth(0.15, 0.6, u)).lerp(pink, smooth(0.55, 1, u)); tone.offsetHSL(0, 0, (any() - 0.5) * 0.05);
    c.fillStyle = `#${tone.getHexString()}`; c.beginPath(); c.roundRect(i * tile + tile * 0.05, j * tile + tile * 0.05, tile * 0.9, tile * 0.9, tile * 0.2); c.fill(); c.fillStyle = "rgba(255,255,255,.3)"; c.beginPath(); c.roundRect(i * tile + tile * 0.14, j * tile + tile * 0.12, tile * 0.5, tile * 0.2, tile * 0.1); c.fill();
  }
  // The face looks up at whoever comes down the slide.
  c.translate(size / 2, size / 2 + size * 0.035); c.scale(size / 1000, size / 1000); c.lineCap = "round"; c.strokeStyle = "#7d5fa6"; c.globalAlpha = 0.85; c.lineWidth = 15;
  for (const side of [-1, 1]) { c.beginPath(); c.arc(side * 122, -10, 42, PI * 0.12, PI * 0.88); c.stroke(); for (const k of [-1, 0, 1]) { const a = PI * (0.5 - side * 0.26 + k * 0.13); c.beginPath(); c.moveTo(side * 122 + 48 * cos(a), -10 + 48 * sin(a)); c.lineTo(side * 122 + 66 * cos(a), -10 + 66 * sin(a)); c.stroke(); } }
  c.beginPath(); c.arc(-20, 46, 20, 0.08 * PI, PI); c.stroke(); c.beginPath(); c.arc(20, 46, 20, 0, 0.92 * PI); c.stroke();
  c.fillStyle = "#ff8fbb"; c.globalAlpha = 0.6; for (const side of [-1, 1]) { c.beginPath(); c.ellipse(side * 208, 48, 44, 27, 0, 0, 7); c.fill(); }
});

function Basin({ mobile }) {
  const [geometry, material] = useMemo(() => {
    const shape = heart(mobile ? 84 : 140, mobile ? 26 : 44, 0.12), { position } = shape.attributes;
    shape.setAttribute("uv", new THREE.Float32BufferAttribute(Float32Array.from({ length: position.count * 2 }, (_, i) => (i % 2 ? 0.5 - (position.getZ(i >> 1) - POOL_MID.z) / 15 : 0.5 + (position.getX(i >> 1) - POOL_MID.x) / 15)), 2)); shape.computeVertexNormals();
    const tiles = new THREE.MeshStandardMaterial({ map: mosaic(mobile ? 1024 : 2048), roughness: 0.3 });
    tiles.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = WATER_TIME;
      shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vWorld;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvWorld = (modelMatrix * vec4(position, 1.0)).xyz;");
      shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>\nuniform float uTime; varying vec3 vWorld;\n${CAUSTICS}`).replace("#include <color_fragment>", `#include <color_fragment>\nfloat under = smoothstep(${POND.level.toFixed(2)}, ${(POND.level - 0.35).toFixed(2)}, vWorld.y); diffuseColor.rgb *= 1.0 + under * (0.9 * min(1.0, net(mod(vWorld.xz * 1.9, 6.2831853) - 250.0, uTime * 0.55 + 23.0)) - 0.12);`);
    };
    tiles.customProgramCacheKey = () => "snow360-pool-tiles";
    return [shape, glows(tiles, 0.5)];
  }, [mobile]);
  useEffect(() => () => { geometry.dispose(); material.map.dispose(); material.dispose(); }, [geometry, material]);
  return <mesh geometry={geometry} material={material} receiveShadow />;
}

/** The soft edge around the pool: marshmallows, side by side. */
function Rim() {
  const [geometry, material] = useMemo(() => {
    // Evenly spaced along the edge, and a whole number of them.
    const fine = Array.from({ length: 721 }, (_, i) => round((i / 720) * 2 * PI, 0.24)), far = [0]; for (let i = 1; i < fine.length; i++) far.push(far[i - 1] + hypot(fine[i][0] - fine[i - 1][0], fine[i][1] - fine[i - 1][1]));
    const long = far.at(-1), COUNT = Math.round(long / 0.8), each = 9, places = [], colours = [], index = [], ACROSS = 10, tone = new THREE.Color(), white = new THREE.Color("#ffffff"); let at = 0;
    for (let k = 0; k <= COUNT * each; k++) {
      const goal = (k / (COUNT * each)) * long; while (at < fine.length - 2 && far[at + 1] < goal) at++;
      const u = (goal - far[at]) / (far[at + 1] - far[at]), x = fine[at][0] + (fine[at + 1][0] - fine[at][0]) * u, z = fine[at][1] + (fine[at + 1][1] - fine[at][1]) * u, e = 0.05, nx = (pooled(x + e, z) - pooled(x - e, z)) / (2 * e), nz = (pooled(x, z + e) - pooled(x, z - e)) / (2 * e), n = hypot(nx, nz) || 1;
      const own = (k / each) % 1, puffy = sqrt(max(0, 1 - (2 * own - 1) ** 6)) * 0.14 + 0.86; pastel((Math.floor((k / each) % COUNT) % 7) / 7, tone).lerp(white, 0.3);
      for (let i = 0; i <= ACROSS; i++) { const v = (i / ACROSS) * 2 - 1, off = v * 0.37 * puffy, high = sqrt(max(0, 1 - abs(v) ** 3.2)); places.push(x + (nx / n) * off, ground(x, z) - 0.17 + (0.13 + 0.05 * puffy) * high * puffy + 0.012, z + (nz / n) * off); colours.push(tone.r, tone.g, tone.b); }
    }
    for (let k = 0; k < COUNT * each; k++) for (let i = 0; i < ACROSS; i++) { const a = k * (ACROSS + 1) + i, b = a + ACROSS + 1; index.push(a, a + 1, b, b, a + 1, b + 1); }
    const shape = new THREE.BufferGeometry(); shape.setAttribute("position", new THREE.Float32BufferAttribute(places, 3)); shape.setAttribute("color", new THREE.Float32BufferAttribute(colours, 3)); shape.setIndex(index); shape.computeVertexNormals();
    return [shape, glows(new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.55, clearcoat: 0.25, clearcoatRoughness: 0.5, side: THREE.DoubleSide }), 0.5)];
  }, []);
  useEffect(() => () => { geometry.dispose(); material.dispose(); }, [geometry, material]);
  return <mesh geometry={geometry} material={material} receiveShadow castShadow />;
}

/** At night it shines in its own colour, `much` as bright as it is. */
export const glows = (material, much) => { const own = material.onBeforeCompile, key = material.customProgramCacheKey?.bind(material); material.onBeforeCompile = (shader, renderer) => { own?.(shader, renderer); shader.uniforms.uDark = NIGHT_NOW; shader.fragmentShader = shader.fragmentShader.replace("void main() {", "uniform float uDark;\nvoid main() {").replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * uDark * ${much.toFixed(2)};`); }; material.customProgramCacheKey = () => `${key?.() ?? ""}-glows-${much}`; return material; };
const FOG_VERTEX = "\n#include <fog_pars_vertex>\n";
export const watery = (uniforms, vertexShader, fragmentShader, more = {}) => new THREE.ShaderMaterial({ vertexShader, fragmentShader, transparent: true, depthWrite: false, fog: true, toneMapped: false, side: THREE.DoubleSide,
  uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uTime: WATER_TIME, uNight: NIGHT_NOW, uFriend: FRIEND_IN_VIEW, ...uniforms }, ...more });
const NOISE = /* glsl */ `
  float hash(vec2 p) { p = mod(p, 251.0); vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y); }
  const vec3 NIGHTLY = vec3(0.42, 0.43, 0.74);`;

/** The water of the pool: clear, with little waves, rings that run out from whoever splashes, and foam where the stream comes in. */
function PoolWater({ mobile }) {
  const [geometry, material] = useMemo(() => {
    const shape = heart(mobile ? 72 : 120, mobile ? 24 : 44, 0.1), { position } = shape.attributes; for (let i = 0; i < position.count; i++) position.setY(i, POND.level);
    return [shape, watery({ uWaves: WAVES, uFalls: { value: new THREE.Vector2(FALLS.x, FALLS.z) } }, /* glsl */ `
      attribute float deep; varying float vDeep; varying vec3 vPlace; uniform float uTime; uniform vec4 uWaves[8]; uniform vec2 uFalls; ${FOG_VERTEX}
      void main() {
        vDeep = deep; vec3 at = position; float calm = smoothstep(0.0, 0.5, deep), high = 0.012 * sin(at.x * 2.3 + uTime * 1.5) * sin(at.z * 1.9 - uTime * 1.2) + 0.02 * exp(-dot(at.xz - uFalls, at.xz - uFalls) * 0.6) * sin(length(at.xz - uFalls) * 6.0 - uTime * 7.0);
        for (int i = 0; i < 8; i++) { vec4 w = uWaves[i]; float d = length(at.xz - w.xy), front = w.z * 2.5; high += w.w * 0.11 * sin((d - front) * 4.6) * exp(-abs(d - front) * 1.5) * exp(-w.z * 1.1) * smoothstep(0.0, 0.25, w.z); }
        at.y += high * calm; vPlace = at; vec4 mvPosition = viewMatrix * vec4(at, 1.0); gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`, /* glsl */ `
      uniform float uTime, uNight; uniform vec4 uWaves[8]; uniform vec2 uFalls; varying float vDeep; varying vec3 vPlace;
      #include <fog_pars_fragment>
      ${NOISE}
      ${BELOW}
      float waves(vec2 p) { return noise(p * 1.7 + vec2(uTime * 0.35, uTime * 0.22)) + 0.5 * noise(p * 3.9 - vec2(uTime * 0.5, -uTime * 0.31)); }
      void main() {
        vec2 p = vPlace.xz; float e = 0.06, h = waves(p); vec2 slope = vec2(waves(p + vec2(e, 0.0)) - h, waves(p + vec2(0.0, e)) - h) / e; float foam = 0.0;
        for (int i = 0; i < 8; i++) { vec4 w = uWaves[i]; if (w.w < 0.01) continue; vec2 to = p - w.xy; float d = max(0.05, length(to)), front = w.z * 2.5, near = exp(-abs(d - front) * 1.7) * exp(-w.z * 0.9); slope += to / d * cos((d - front) * 4.6) * near * w.w * 2.6; foam += w.w * exp(-w.z * 1.3) * smoothstep(1.5 + w.z, 0.2, d) * noise(p * 5.0 + uTime) * 1.2 + w.w * near * smoothstep(0.55, 0.95, cos((d - front) * 4.6)) * 0.22; }
        vec3 n = normalize(vec3(-slope.x * 0.09, 1.0, -slope.y * 0.09)), eye = normalize(cameraPosition - vPlace); float mirror = pow(1.0 - max(0.0, dot(n, eye)), 3.0);
        vec3 colour = mix(vec3(0.72, 0.95, 0.96), vec3(0.33, 0.77, 0.90), smoothstep(0.1, 1.2, vDeep));
        colour = mix(colour, mix(vec3(1.0, 0.88, 0.94), vec3(0.82, 0.90, 1.0), 0.5 + 0.5 * n.x * 4.0), 0.1 + 0.62 * mirror);
        float glint = pow(max(0.0, dot(reflect(-normalize(vec3(-0.45, 0.8, -0.35)), n), eye)), 120.0);
        float falls = length(vec2(max(0.0, abs(p.x - uFalls.x) - 0.55), p.y - uFalls.y)); foam += (1.0 - smoothstep(0.1, 1.15, falls + 0.55 * noise(p * 4.0 - uTime * 1.6))) * (0.95 + 0.7 * noise(p * 7.0 + vec2(0.0, uTime * 2.2)));
        float rim = smoothstep(0.1 + 0.04 * sin(uTime * 1.1 + p.x * 2.4 + p.y * 1.7), 0.0, vDeep); foam = clamp(foam + rim * 0.7, 0.0, 1.0);
        colour += glint * 0.7 + smoothstep(1.02, 1.32, h) * 0.12; colour = mix(colour, vec3(1.0), foam);
        colour *= mix(vec3(1.0), NIGHTLY, uNight); colour += uNight * vec3(0.05, 0.16, 0.22) * (1.0 - foam); // at night it glows a little from below
        gl_FragColor = vec4(colour, mix(mix(0.34, 0.56, smoothstep(0.0, 1.2, vDeep)) + 0.32 * mirror, 0.95, foam)); if (cameraPosition.y < vPlace.y) gl_FragColor = vec4(mix(below(vPlace, n, uNight), vec3(1.0), foam * 0.6), 0.97);
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`)];
  }, [mobile]);
  useEffect(() => () => { geometry.dispose(); material.dispose(); }, [geometry, material]);
  return <mesh geometry={geometry} material={material} renderOrder={2} onBeforeRender={hides} />;
}

// ---------------------------------------------------------------- the slide
const WALL = asin(PIPE.half / PIPE.round);
/** A band along the slide: `across(p)` gives [side, up] from the middle of the gutter, `n` + 1 of them; `look(p, k)` what it is painted with. */
function along(line, n, across, look, turned = false) {
  const place = [], colours = [], uv = [], index = [], tone = new THREE.Color(), centre = [];
  line.forEach((p, i) => {
    const c = cos(p.heading), s = sin(p.heading); for (let k = 0; k <= n; k++) { const [side, up, ahead = 0, u = k / n] = across(p, k / n, i); place.push(p.x + side * c + ahead * s, p.y + up, p.z - side * s + ahead * c); look?.(p, k / n, tone); colours.push(tone.r, tone.g, tone.b); uv.push(u, p.at); centre.push(p.fast, p.lean); }
    if (i) for (let k = 0; k < n; k++) { const b = i * (n + 1) + k, a = b - n - 1; index.push(...(turned ? [a, a + 1, b, b, a + 1, b + 1] : [a, b, a + 1, b, b + 1, a + 1])); }
  });
  const shape = new THREE.BufferGeometry(); shape.setAttribute("position", new THREE.Float32BufferAttribute(place, 3)); shape.setAttribute("color", new THREE.Float32BufferAttribute(colours, 3)); shape.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); shape.setAttribute("runs", new THREE.Float32BufferAttribute(centre, 2)); shape.setIndex(index); shape.computeVertexNormals();
  return shape;
}

function Slide({ sticks }) {
  const made = useMemo(() => {
    const line = WAY.filter((_, i) => i % 2 === 0 || i === WAY.length - 1), white = new THREE.Color("#fffafd"), last = WAY.at(-1).at;
    const tint = (p, _, tone) => pastel(p.at / 46, tone), bend = (r, u) => { const a = (u * 2 - 1) * WALL; return [r * sin(a), PIPE.round - r * cos(a)]; };
    const inner = along(line, 18, (p, u) => bend(PIPE.round, u), (p, u, tone) => tint(p, u, tone).lerp(white, 0.32)), outer = along(line, 18, (p, u) => bend(PIPE.round + PIPE.thick, u), tint, true);
    for (const [shape, r] of [[inner, PIPE.round], [outer, PIPE.round + PIPE.thick]]) { const { uv } = shape.attributes; for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * 2 * WALL * r) / 1.6, uv.getY(i) / 1.6); }
    // Its two rims, round like whipped cream, and one across each end.
    const [rx, ry] = bend(PIPE.round + PIPE.thick / 2, 1), rim = [-1, 1].map((side) => along(line, 10, (p, u) => [side * rx + 0.092 * cos(u * 2 * PI) * side, ry + 0.092 * sin(u * 2 * PI)], (p, u, tone) => tone.copy(white).lerp(pastel(p.at / 46 + 0.5, new THREE.Color()), 0.12), side > 0));
    const lips = [WAY[0], WAY.at(-1)].map((p) => { const points = Array.from({ length: 15 }, (_, k) => { const [side, up] = bend(PIPE.round + PIPE.thick / 2, k / 14); return new THREE.Vector3(p.x + side * cos(p.heading), p.y + up, p.z - side * sin(p.heading)); }), shape = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 40, 0.085, 10); shape.setAttribute("color", new THREE.Float32BufferAttribute(new Float32Array(shape.attributes.position.count * 3).fill(0.97), 3)); shape.setAttribute("runs", new THREE.Float32BufferAttribute(new Float32Array(shape.attributes.position.count * 2), 2)); return shape; });
    const water = along(WAY, 14, (p, u) => { const v = u * 2 - 1, open = smooth(-0.1, 0.8, p.at), mid = p.lean * 0.86, wide = 0.66 * (0.55 + 0.45 * open), low = max(-WALL + 0.05, mid - wide), high = min(WALL - 0.05, mid + wide), a = low + (high - low) * u, r = PIPE.round - 0.012 - PIPE.water * (1 - v * v) * open; return [r * sin(a), PIPE.round - r * cos(a), 0, u]; }, null);
    // Off its end it falls as a small waterfall.
    const { end, fast, t } = FALLS, curtain = Array.from({ length: 16 }, (_, i) => { const at = (i / 15) * t * 1.05; return { ...end, x: end.x + sin(end.heading) * fast * at, z: end.z + cos(end.heading) * fast * at, y: end.y - 4.5 * at * at, at: last + at * 4, wide: 1 - 0.18 * (i / 15) }; });
    const fall = along(curtain, 14, (p, u) => { const v = u * 2 - 1, a = v * 0.66, r = PIPE.round - PIPE.water * (1 - v * v); return [r * sin(a) * p.wide, (PIPE.round - r * cos(a)) * (1 - 0.5 * (1 - p.wide) / 0.18), 0, u]; }, null);
    const posts = slidePosts(WAY, undefined, RAPIDS.posts).map(({ x, y, z, floor }) => stick([x, max(floor, -9) - 0.35, z], [x, y - PIPE.thick - 0.02, z], 0.11));
    return { inner, outer, rims: mergeGeometries([...rim, ...lips].map((shape) => { const flat = shape.toNonIndexed(); for (const name of ["uv", "runs"]) flat.deleteAttribute(name); return flat; })), water, fall, posts: mergeGeometries(posts) };
  }, []);
  const [shell, cream, stream] = useMemo(() => {
    const map = scales((row, k) => ["#ffffff", "#f6f0ff", "#fff4f9", "#f2fbff"][(row + 2 * k) % 4], 4), look = glows(lookThrough(new THREE.MeshPhysicalMaterial({ map, vertexColors: true, roughness: 0.26, clearcoat: 0.7, clearcoatRoughness: 0.18, side: THREE.DoubleSide })), 0.3);
    return [look, lookThrough(new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.4, clearcoat: 0.4, side: THREE.DoubleSide })), watery({}, /* glsl */ `
      attribute vec2 runs; varying vec2 vAt; varying vec2 vRuns; varying vec3 vPlace; varying vec3 vSeen; uniform float uTime; ${FOG_VERTEX}
      void main() { vAt = uv; vRuns = runs; vec3 at = position; at.y += 0.012 * sin(uv.y * 5.0 - uTime * 9.0) * sin(uv.x * 9.0 + uTime * 2.0); vPlace = at; vec4 mvPosition = viewMatrix * vec4(at, 1.0); vSeen = mvPosition.xyz; gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`, /* glsl */ `
      varying vec2 vAt; varying vec2 vRuns; varying vec3 vPlace; varying vec3 vSeen; uniform float uTime, uNight; uniform vec4 uFriend;
      #include <fog_pars_fragment>
      ${NOISE}
      void main() {
        float side = abs(vAt.x * 2.0 - 1.0), goes = uTime * 5.2, a = vAt.y;
        float streaks = noise(vec2(vAt.x * 13.0, a * 0.9 - goes * 0.9)) * 0.6 + noise(vec2(vAt.x * 27.0 + 3.0, a * 2.1 - goes * 2.1)) * 0.4;
        float wild = smoothstep(0.25, 0.9, abs(vRuns.y)) * 0.35 + smoothstep(3.4, 6.5, vRuns.x) * 0.3;
        float foam = smoothstep(0.78, 1.0, side + 0.22 * (streaks - 0.4)) * 0.95 + smoothstep(0.66 - wild * 0.35, 0.9, streaks) * (0.4 + wild);
        vec3 eye = normalize(cameraPosition - vPlace), n = normalize(vec3((streaks - 0.5) * 0.5, 1.0, (noise(vec2(vAt.x * 9.0, a * 1.7 - goes * 1.7)) - 0.5) * 0.6)); float mirror = pow(1.0 - max(0.0, dot(n, eye)), 3.0), glint = pow(max(0.0, dot(reflect(-normalize(vec3(-0.45, 0.8, -0.35)), n), eye)), 60.0);
        vec3 colour = mix(vec3(0.55, 0.88, 0.97), vec3(0.76, 0.95, 1.0), streaks); colour = mix(colour, vec3(1.0, 0.94, 0.98), 0.45 * mirror) + glint * 0.6; colour = mix(colour, vec3(1.0), clamp(foam, 0.0, 1.0));
        colour *= mix(vec3(1.0), NIGHTLY, uNight);
        gl_FragColor = vec4(colour, clamp(0.5 + 0.25 * mirror + 0.5 * foam, 0.0, 0.96) * (1.0 - smoothstep(0.93, 1.0, side)));
        float far = length(uFriend.xyz), along = dot(vSeen, uFriend.xyz) / max(far, 0.01), aside = length(vSeen - uFriend.xyz * along / max(far, 0.01)); // as good as gone where it would hide the friend
        if (far > 0.1) gl_FragColor.a *= 1.0 - 0.9 * (1.0 - smoothstep(far - 1.1, far - 0.55, along)) * (1.0 - smoothstep(0.7, 1.7, aside));
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`)];
  }, []);
  useEffect(() => () => { for (const shape of Object.values(made)) shape.dispose(); }, [made]);
  useEffect(() => () => { shell.map.dispose(); for (const one of [shell, cream, stream]) one.dispose(); }, [shell, cream, stream]);
  return <>
    <mesh geometry={made.inner} material={shell} receiveShadow /><mesh geometry={made.outer} material={shell} castShadow receiveShadow /><mesh geometry={made.rims} material={cream} castShadow />
    <mesh geometry={made.posts} material={sticks} castShadow /><mesh geometry={made.water} material={stream} renderOrder={2} /><mesh geometry={made.fall} material={stream} renderOrder={3} />
  </>;
}

// ---------------------------------------------------------------- the tower, and the shells the bubbles come from
const TOWER = BLOCKS.find(({ id }) => id === "tower");
/** A friendly face for the side of the tower that looks at the meadow. */
const smile = () => drawn(512, 512, (c) => {
  c.clearRect(0, 0, 512, 512); c.fillStyle = "#6a4a7c"; for (const x of [150, 362]) { c.beginPath(); c.ellipse(x, 226, 34, 44, 0, 0, 7); c.fill(); } c.fillStyle = "#fff"; for (const x of [150, 362]) { c.beginPath(); c.arc(x - 11, 208, 14, 0, 7); c.arc(x + 12, 244, 7, 0, 7); c.fill(); }
  c.strokeStyle = "#6a4a7c"; c.lineWidth = 14; c.lineCap = "round"; c.beginPath(); c.arc(230, 264, 26, 0.05 * PI, PI); c.stroke(); c.beginPath(); c.arc(282, 264, 26, 0, 0.95 * PI); c.stroke();
  c.fillStyle = "rgba(255,120,165,.62)"; for (const x of [80, 432]) { c.beginPath(); c.ellipse(x, 290, 44, 27, 0, 0, 7); c.fill(); }
});
function Tower({ sticks }) {
  const snow = useSnowMaterial(1.6), topping = useMemo(() => { const own = lookThrough(snow); own.color.setRGB(1.36, 0.98, 1.14); return own; }, [snow]);
  const made = useMemo(() => {
    const { w, d, top } = TOWER, foot = [];
    for (const [long, out, turned] of [[w, d / 2, 0], [d, w / 2, 1]]) for (const side of [-1, 1]) for (let k = 0; k < 5; k++) { const puff = new THREE.SphereGeometry(0.46, 20, 14).scale(1, 0.74, 0.8).translate(((k + 0.5) / 5 - 0.5) * (long + 0.3), 0.08 + 0.05 * (k % 2), side * (out + 0.02)); if (turned) puff.rotateY(PI / 2); foot.push(puff); }
    // An arch over the beginning of the slide, with a big doughnut and a cherry on top.
    const x = -w / 2 - 0.35, pole = [-1, 1].map((side) => stick([x, top - 0.3, side * 1.44], [x, top + 1.75, side * 1.44], 0.1)), arch = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 17 }, (_, i) => { const a = (i / 16) * PI; return new THREE.Vector3(x, top + 1.72 + 0.92 * sin(a), -1.44 * cos(a)); })), 60, 0.1, 14), { uv } = arch.attributes; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i) * 2, uv.getX(i) * 8.4);
    const body = wrap(new RoundedBoxGeometry(w, top + 0.5, d, 5, 0.22).translate(0, (top - 0.5) / 2 - 0.02, 0), 1.8);
    return { body, cream: icing(w, d, 5).translate(0, top, 0), foot: mergeGeometries(foot), arch: mergeGeometries([...pole, arch].map((shape) => shape.toNonIndexed())), peg: stick([-1.36, top - 0.1, 1.36], [-1.36, top + 0.82, 1.36], 0.075), knob: new THREE.SphereGeometry(0.13, 20, 14).translate(-1.36, top + 0.88, 1.36), cherry: new THREE.SphereGeometry(0.2, 26, 18).translate(x, top + 2.86, 0), stalk: new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 0, 0], [0.02, 0.16, 0.04], [0.02, 0.3, 0.16]].map(([a, b, c]) => new THREE.Vector3(x + a, top + 3.02 + b, c))), 14, 0.018, 8), face: new THREE.PlaneGeometry(2.7, 2.7).rotateY(PI).translate(0, top * 0.56, -d / 2 - 0.012) };
  }, []);
  const looks = useMemo(() => {
    const tones = ["#ffc3da", "#ffd3e4", "#e3cdfb", "#c9d6fd", "#bfe9f4", "#c6f0dc", "#ffe6b8", "#ffd2c2"], map = scales((row) => tones[row % 8], 4);
    return { walls: glows(lookThrough(new THREE.MeshPhysicalMaterial({ map, roughness: 0.38, clearcoat: 0.5, clearcoatRoughness: 0.3 })), 0.28), puffs: lookThrough(new THREE.MeshStandardMaterial({ color: "#fff3f8", roughness: 0.85 })), red: new THREE.MeshPhysicalMaterial({ color: "#e8305a", roughness: 0.2, clearcoat: 0.8 }), green: new THREE.MeshStandardMaterial({ color: "#7fbf6a", roughness: 0.6 }), face: new THREE.MeshStandardMaterial({ map: smile(), transparent: true, roughness: 0.4, polygonOffset: true, polygonOffsetFactor: -2 }) };
  }, []);
  useEffect(() => () => { for (const shape of Object.values(made)) shape.dispose(); }, [made]);
  useEffect(() => () => { topping.dispose(); }, [topping]);
  useEffect(() => () => { for (const one of Object.values(looks)) { one.map?.dispose(); one.dispose(); } }, [looks]);
  return <group position={[TOWER.x, 0, TOWER.z]}>
    <mesh geometry={made.body} material={looks.walls} castShadow receiveShadow /><mesh geometry={made.cream} material={topping} castShadow receiveShadow /><mesh geometry={made.foot} material={looks.puffs} castShadow receiveShadow />
    <mesh geometry={made.arch} material={sticks} castShadow /><mesh geometry={made.peg} material={sticks} castShadow /><mesh geometry={made.knob} material={looks.red} castShadow /><mesh geometry={made.cherry} material={looks.red} castShadow /><mesh geometry={made.stalk} material={looks.green} /><mesh geometry={made.face} material={looks.face} />
  </group>;
}

/** Half a scallop shell: ribs from its hinge outwards, a wavy edge. It opens upwards by `open` (radians). */
export function scallop(r, open) {
  const A = 56, R = 18, place = [], colours = [], index = [], pink = new THREE.Color("#ff9ec6"), pale = new THREE.Color("#fff0f7"), tone = new THREE.Color();
  for (let i = 0; i <= A; i++) for (let k = 0; k <= R; k++) {
    const a = (i / A - 0.5) * PI * 1.12, u = k / R, rib = cos((i / A) * PI * 2 * 8), far = r * u * (1 + 0.045 * rib * u) * (0.78 + 0.22 * cos(a * 0.9)) * 1.5, up = r * 0.42 * sin(u * PI * 0.62) * cos(a * 0.8) + 0.035 * rib * u;
    place.push(far * sin(a), up, far * cos(a)); tone.copy(pale).lerp(pink, 0.25 + 0.5 * (0.5 + 0.5 * sin(u * 15)) * u + 0.15 * (1 - rib)); colours.push(tone.r, tone.g, tone.b);
    if (i < A && k < R) { const n = i * (R + 1) + k; index.push(n, n + 1, n + R + 1, n + 1, n + R + 2, n + R + 1); }
  }
  const shape = new THREE.BufferGeometry(); shape.setAttribute("position", new THREE.Float32BufferAttribute(place, 3)); shape.setAttribute("color", new THREE.Float32BufferAttribute(colours, 3)); shape.setIndex(index); shape.computeVertexNormals(); return shape.rotateX(-open);
}
/** Mirrored: then what was its front is its back, so each triangle goes the other way round. */
export const turned = (shape) => { const { index } = shape; for (let i = 0; i < index.count; i += 3) { const a = index.getX(i); index.setX(i, index.getX(i + 1)); index.setX(i + 1, a); } shape.computeVertexNormals(); return shape; };
function Shells() {
  const [shell, material] = useMemo(() => [mergeGeometries([scallop(0.86, 1.05), turned(scallop(0.86, 0).scale(1, -0.5, 1)).translate(0, 0.24, 0)]), new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.28, clearcoat: 0.8, clearcoatRoughness: 0.2, iridescence: 0.6, side: THREE.DoubleSide })], []);
  useEffect(() => () => { shell.dispose(); material.dispose(); }, [shell, material]);
  return RAPIDS.lifts.map(({ x, z, turn }, i) => <mesh key={i} geometry={shell} material={material} position={[x - sin(turn) * 0.95, ground(x, z) - 0.05, z - cos(turn) * 0.95]} rotation={[0, turn, 0]} castShadow receiveShadow />);
}

/** Thin jets that leap from the edge into the pool. */
function Jets() {
  const [geometry, material, spouts] = useMemo(() => {
    const arcs = [0.62, 1.25, 2.55, 3.72, 5.05].map((a, i) => { const [x, z] = round(a, 0.2), [tx, tz] = round(a, -2.6 - 0.35 * (i % 2)); return { from: new THREE.Vector3(x, ground(x, z) + 0.12, z), to: new THREE.Vector3(tx, POND.level, tz), high: 1.15 + 0.25 * (i % 3) }; });
    const tubes = arcs.map(({ from, to, high }, i) => {
      const points = Array.from({ length: 20 }, (_, k) => { const u = k / 19; return from.clone().lerp(to, u).setY(from.y + (to.y - from.y) * u + 4 * high * u * (1 - u)); }), shape = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 44, 0.05, 8), { position, uv, normal } = shape.attributes;
      for (let n = 0; n < position.count; n++) { const u = uv.getX(n), more = 0.05 * u * u; position.setXYZ(n, position.getX(n) + normal.getX(n) * more, position.getY(n) + normal.getY(n) * more, position.getZ(n) + normal.getZ(n) * more); uv.setX(n, u + i * 7); } return shape;
    });
    return [mergeGeometries(tubes), watery({}, /* glsl */ `
      varying vec2 vAt; varying vec3 vPlace, vOut; uniform float uTime; ${FOG_VERTEX}
      void main() { vAt = uv; float u = fract(uv.x); vec3 at = position + normal * 0.018 * sin(u * 26.0 - uTime * 11.0); vPlace = at; vOut = normal; vec4 mvPosition = viewMatrix * vec4(at, 1.0); gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`, /* glsl */ `
      varying vec2 vAt; varying vec3 vPlace, vOut; uniform float uTime, uNight;
      #include <fog_pars_fragment>
      ${NOISE}
      void main() {
        float drops = noise(vec2(vAt.y * 7.0, vAt.x * 13.0 - uTime * 11.0)), u = fract(vAt.x), edge = 1.0 - abs(dot(normalize(vOut), normalize(cameraPosition - vPlace)));
        vec3 colour = mix(vec3(0.66, 0.92, 1.0), vec3(1.0), smoothstep(0.45, 0.8, drops) * 0.8 + 0.35 * edge) * mix(vec3(1.0), NIGHTLY, uNight);
        gl_FragColor = vec4(colour, (0.42 + 0.4 * edge + 0.3 * drops) * (1.0 - smoothstep(0.75, 1.0, u + 0.35 * drops * u)) * smoothstep(0.7, 2.0, length(cameraPosition - vPlace))); // right in front of the camera there is nothing to see of it
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`), arcs.map(({ from }) => from)];
  }, []);
  const [spout, gold] = useMemo(() => [new THREE.LatheGeometry([[0, 0.17], [0.06, 0.17], [0.075, 0.13], [0.06, 0.08], [0.1, 0.03], [0.14, -0.06]].map(([r, y]) => new THREE.Vector2(r, y)), 24), new THREE.MeshPhysicalMaterial({ color: "#ffd98a", roughness: 0.25, clearcoat: 0.6 })], []);
  useEffect(() => () => { for (const one of [geometry, material, spout, gold]) one.dispose(); }, [geometry, material, spout, gold]);
  return <><mesh geometry={geometry} material={material} renderOrder={3} />{spouts.map((at, i) => <mesh key={i} geometry={spout} material={gold} position={[at.x, at.y - 0.12, at.z]} castShadow />)}</>;
}

/** The corner with the water: the heart pool, the wavy slide, its tower and the shells. It stays the same whoever is there. */
export default function Snow360MeadowPool({ mobile }) {
  const sticks = useMemo(() => lookThrough(new THREE.MeshStandardMaterial({ map: stripes(), roughness: 0.35 })), []);
  useEffect(() => () => { sticks.map.dispose(); sticks.dispose(); }, [sticks]);
  useFrame(({ clock }) => { WATER_TIME.value = clock.elapsedTime; });
  return <><Basin mobile={mobile} /><Rim /><PoolWater mobile={mobile} /><Jets /><Slide sticks={sticks} /><Tower sticks={sticks} /><Shells /></>;
}
