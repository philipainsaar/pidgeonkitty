"use client";
/** Draws the tennis court of snow360Tennis.js: the plump cloud with its face, that hops to the ball, breathes it in and spits it out again, the net with ten pearls that are the score, the candy canes and snow pearls around the court, the star where to run to, the heart-shaped racket in its stand or in the paw, and the ball. */
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { tint } from "./Snow360MeadowJellies";
import { Ball, HEART, PAPER, STAR, WHOLE, ball, candy, candyLook, cushion, faceParts, heartLine, puffs, rainbow, rise, rolls, rope, starLine, striped, together } from "./Snow360MeadowCandy";
import { NIGHT_NOW } from "./snow360MeadowDay";
import { MOVES, STANDS } from "./snow360Spares";
import { createSpots } from "./snow360Spots";
import { COURT, MOUTH, PEARLS, RALLY, STROKE, canes } from "./snow360Tennis";
import { SPORTS, ground } from "./snow360Meadow";

const { PI, sin, cos, min, max, abs, hypot, random, exp } = Math, V = (x, y, z) => new THREE.Vector3(x, y, z), at = SPORTS.tennis;
/** What the face is made of (faceParts); so near the ball is loaded. */
const FACE = ["cheeks", "calm", "joy", "press", "smile", "laugh"], NEAR = 10, OWN = new THREE.Color("#ff5fa6"), THEIRS = new THREE.Color("#5fb4ff"), PALE = new THREE.Color("#fff3f8"), SWEETS = ["#ffc4dc", "#fff4e2", "#c9f2e0", "#cfe4ff", "#e2d2ff", "#ffe2b8"].map((c) => new THREE.Color(c));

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

/** How all of the cloud gives way, in GLSL. uPoke: pressed in at [x, y], so deep. uFull: how full its two cheeks are, and how far its lips come forward. uMouth: half as wide, half as high as the hole is. */
const BENDS = `uniform vec4 uPoke; uniform vec3 uFull; uniform vec2 uMouth;
  const vec2 MAW = vec2(0.0, ${MOUTH.up.toFixed(3)});
  float cap(vec2 p, vec4 puff) { vec2 q = p - puff.xy; return puff.z + ${FLAT} * sqrt(max(puff.w * puff.w - dot(q, q), 0.0)); }
  float front(vec2 p) { float a = cap(p, vec4(${PUFFS[0].map((v) => v.toFixed(3)).join(", ")})), b = cap(p, vec4(${PUFFS[9].map((v) => v.toFixed(3)).join(", ")})), h = clamp(0.5 + 0.5 * (a - b) / 0.06, 0.0, 1.0); return mix(b, a, h) + 0.06 * h * (1.0 - h); }
  vec2 cheek(vec2 p, float side) { return p - vec2(side * 0.4, 0.76); }
  vec3 bends(vec3 p) {
    float there = smoothstep(-0.05, 0.2, p.z); vec2 far = p.xy - uPoke.xy; vec3 q = p; float press = exp(-dot(far, far) / 0.09);
    q.z -= uPoke.z * there * press; q.xy += normalize(far + 1e-4) * uPoke.z * 0.3 * exp(-dot(far, far) / 0.4) * there;
    for (int i = 0; i < 2; i++) { vec2 c = cheek(p.xy, i == 0 ? -1.0 : 1.0); float g = exp(-dot(c, c) / 0.05) * there * (i == 0 ? uFull.x : uFull.y); q.z += 0.27 * g; q.xy += (c * 0.3 + vec2(i == 0 ? -0.06 : 0.06, -0.02)) * g; }
    vec2 m = p.xy - MAW; q.z += uFull.z * exp(-dot(m, m) / 0.05) * there; return q;
  }
  float blush(vec3 p) { vec2 a = cheek(p.xy, -1.0), b = cheek(p.xy, 1.0); return smoothstep(-0.05, 0.2, p.z) * (uFull.x * exp(-dot(a, a) / 0.035) + uFull.y * exp(-dot(b, b) / 0.035)); }
  vec3 looks(vec3 p, vec3 n) {
    float there = smoothstep(-0.05, 0.2, p.z); vec2 tilt = vec2(0.0);
    for (int i = 0; i < 2; i++) { vec2 c = cheek(p.xy, i == 0 ? -1.0 : 1.0); tilt += c * (0.54 / 0.05) * exp(-dot(c, c) / 0.05) * (i == 0 ? uFull.x : uFull.y); }
    vec2 m = p.xy - MAW; tilt += m * (2.0 / 0.05) * uFull.z * exp(-dot(m, m) / 0.05); return normalize(n + vec3(tilt * there, 0.0));
  }`;
/** The hole in the front of the cloud, and its cheeks blush while they are full. */
const HOLE = { cutHead: "varying vec3 vOwn; varying float vBlush; uniform vec2 uMouth;", cut: `{ diffuseColor.rgb *= mix(vec3(1.0), vec3(1.3, 0.66, 0.84), min(1.0, vBlush) * 0.62); vec2 m = (vOwn.xy - vec2(0.0, ${MOUTH.up.toFixed(3)})) / max(uMouth, vec2(1e-4)); if (vOwn.z > 0.0 && dot(m, m) < 1.0) discard; }` };
/** Lips and throat: [cos, sin] of the place around the mouth, and how far round the lip, or how deep down the throat. The shader lays them round the hole, however wide it is. */
function mouthShapes() {
  const sheet = (round, deep, to, closed) => { const points = [], index = [], n = (round + 1) * (deep + 1); for (let j = 0; j <= deep; j++) for (let i = 0; i <= round; i++) { const a = (i / round) * 2 * PI; points.push(cos(a), sin(a), (j / deep) * to); } for (let j = 0; j < deep; j++) for (let i = 0; i < round; i++) { const a = j * (round + 1) + i, b = a + round + 1; index.push(a, a + 1, b, a + 1, b + 1, b); }
    const shape = new THREE.BufferGeometry(); shape.setAttribute("position", new THREE.Float32BufferAttribute(points, 3)); shape.setAttribute("normal", new THREE.Float32BufferAttribute(new Float32Array(n * 3).fill(closed), 3)); shape.setIndex(index); shape.boundingSphere = new THREE.Sphere(V(0, MOUTH.up, 0.3), 0.6); return shape; };
  const lips = sheet(44, 12, 2 * PI, 0.5), throat = sheet(44, 12, 1, 0.5), c = new THREE.Color(), rim = new THREE.Color("#e0568f"), deep = new THREE.Color("#54183f"), { position } = throat.attributes, all = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) { const u = position.getZ(i); c.copy(rim).lerp(deep, min(1, u * 1.5)).toArray(all, i * 3); } throat.setAttribute("color", new THREE.BufferAttribute(all, 3));
  return { lips, throat, tongue: new THREE.SphereGeometry(1, 26, 16) };
}
const LIPS = { normals: "vec3 rim; { vec2 at = MAW + position.xy * uMouth; rim = vec3(at, front(at)); objectNormal = normalize(vec3(position.xy * cos(position.z), sin(position.z) + 1e-3)); }", lines: "{ float thick = 0.022 + 0.08 * uMouth.x; transformed = bends(rim) + thick * vec3(position.xy * cos(position.z), 0.75 * sin(position.z)); }" };
const THROAT = { normals: "vec3 rim; { vec2 at = MAW + position.xy * uMouth; rim = vec3(at, front(at)); objectNormal = normalize(vec3(-position.xy, 0.25 + 2.0 * position.z)); }", lines: "{ float d = position.z, wide = sqrt(max(0.0, 1.0 - d * d)); vec3 edge = bends(rim); transformed = vec3(mix(MAW, edge.xy, wide * (1.0 + 0.18 * d)), mix(edge.z, front(MAW) - 0.4, d)); }" };
/** The air that the cloud breathes in: a funnel of soft stripes that turn and run into its mouth. */
function windLook(uniforms) {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, uniforms,
    vertexShader: "varying vec2 vAt; void main() { vAt = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float uTime; uniform float uStrong; uniform float uNight; varying vec2 vAt;
      void main() {
        float far = vAt.y, run = fract(vAt.x * 4.0 + far * 1.7 + uTime * 1.9), thin = fract(vAt.x * 7.0 + far * 2.6 + uTime * 2.7 + 0.3);
        float line = smoothstep(0.0, 0.3, run) * smoothstep(0.62, 0.3, run) + 0.55 * smoothstep(0.0, 0.12, thin) * smoothstep(0.3, 0.12, thin);
        float strong = line * smoothstep(0.0, 0.14, far) * smoothstep(1.0, 0.45, far) * uStrong; if (strong < 0.004) discard;
        vec3 tone = mix(vec3(1.0, 0.99, 1.0), mix(vec3(1.0, 0.72, 0.88), vec3(0.6, 0.86, 1.0), 0.5 + 0.5 * sin(vAt.x * 12.566)), 0.55) * mix(1.0, 0.8, uNight);
        gl_FragColor = vec4(tone, strong * 0.72);
        #include <colorspace_fragment>
      }` });
}
/** From the mouth outwards, wider and wider. */
function windShape() {
  const shape = new THREE.PlaneGeometry(1, 1, 56, 14), { position, uv } = shape.attributes;
  for (let i = 0; i < position.count; i++) { const a = uv.getX(i) * 2 * PI, far = uv.getY(i), r = 0.2 + 0.5 * far ** 1.25; position.setXYZ(i, cos(a) * r, MOUTH.up + sin(a) * r * 0.92 + 0.1 * far * far, MOUTH.lips - 0.06 + 1.15 * far); }
  shape.computeBoundingSphere(); return shape;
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
/** Around the court, instead of lines on the snow: candy canes at the corners and half way, each in a little heap, and a row of snow pearls in between. */
function edgeShapes(court) {
  const [wide, back, front] = COURT.size, places = canes(court).map((p) => court.of(p)), sticks = places.map(({ ahead, side }) => { const d = side < 0 ? 1 : -1, y = ground(court.at(ahead, side).x, court.at(ahead, side).z) - ground(at.x, at.z); return striped([V(side, y - 0.1, ahead), V(side, y + 0.2, ahead), V(side, y + 0.44, ahead), V(side + d * 0.045, y + 0.57, ahead), V(side + d * 0.13, y + 0.6, ahead), V(side + d * 0.2, y + 0.54, ahead), V(side + d * 0.21, y + 0.46, ahead)], 0.042, 0.17, 54); });
  const heaps = places.map(({ ahead, side }) => new THREE.SphereGeometry(0.14, 22, 10, 0, 2 * PI, 0, PI / 2).scale(1, 0.42, 1).translate(side, ground(court.at(ahead, side).x, court.at(ahead, side).z) - ground(at.x, at.z) - 0.015, ahead)), row = [], along = (a, b) => { const far = hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(far / 0.36); for (let i = 1; i < n; i++) row.push([a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n]); };
  for (const side of [-wide, wide]) { along([side, back], [side, back / 2]); along([side, back / 2], [side, 0]); along([side, 0], [side, front]); } along([-wide, back], [wide, back]); along([-wide, front], [wide, front]);
  const pearls = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 18, 12), undefined, row.length), m = new THREE.Matrix4(); row.forEach(([side, ahead], i) => { const p = court.at(ahead, side), r = 0.05 + 0.014 * abs(sin(i * 2.4)); pearls.setMatrixAt(i, m.makeScale(r, r, r).setPosition(side, ground(p.x, p.z) - ground(at.x, at.z) + 0.55 * r, ahead)); pearls.setColorAt(i, SWEETS[i % SWEETS.length]); });
  pearls.castShadow = pearls.receiveShadow = true; Object.assign(pearls.userData, STANDS); return { sticks: together(sticks), mounds: together(heaps), row: pearls };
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
  const { tennis } = friend, [near, setNear] = useState(false), ballRef = useRef(null), refs = useRef({ face: {} });
  const made = useMemo(() => {
    const poke = { value: new THREE.Vector4(0, 1, 0, 0) }, own = [], mat = (more, bend, view) => { const m = candyLook(more, bend, view); own.push(m); return m; }, pink = candy(["#ff5c9d", "#fff7fb", "#ffd05c", "#fff7fb"]), grip = candy(["#7a6cf0", "#fbf9ff", "#7fd8f2", "#fbf9ff"]);
    const full = { value: V(0, 0, 0) }, hole = { value: new THREE.Vector2(0, 0) }, uniforms = { uPoke: poke, uFull: full, uMouth: hole }, air = { uTime: { value: 0 }, uStrong: { value: 0 }, uNight: NIGHT_NOW };
    const gives = { uniforms, head: BENDS, normals: "objectNormal = looks(position, objectNormal);", lines: "transformed = bends(position);" }, holed = { ...gives, name: "cloud", head: `${BENDS}\nvarying vec3 vOwn; varying float vBlush;`, lines: `${gives.lines} vOwn = position; vBlush = blush(position);`, ...HOLE };
    const parts = faceParts(), face = Object.fromEntries(Object.entries(parts).map(([name, list]) => [name, onto(together(list), 1.62, 1.02, 0.006)]));
    const pearls = new THREE.InstancedMesh(new THREE.BufferGeometry(), mat({ roughness: 0.42, clearcoat: 0 }), PEARLS), net = netShapes(); pearls.geometry = net.pearl; net.places.forEach((p, i) => { pearls.setMatrixAt(i, new THREE.Matrix4().setPosition(p)); pearls.setColorAt(i, PALE); }); pearls.castShadow = true; pearls.frustumCulled = false; Object.assign(pearls.userData, MOVES); const edge = edgeShapes(tennis.court); edge.row.material = mat({ roughness: 0.42, clearcoat: 0, emissive: "#cdbfff" });
    return { poke, full, hole, air, own, maps: [pink, grip], pearls, cloud: cloudShape(), face, mouth: mouthShapes(), wind: windShape(), blows: windLook(air), net, edge, racket: racketShapes(), star: cushion(starLine(0.2), 0.075, 0.9, 6), gold: mat({ color: "#ffd24a", roughness: 0.2, clearcoat: 0.9, emissive: "#ffb52e", transparent: true }), snow: new THREE.MeshStandardMaterial({ color: new THREE.Color(1.2, 1.2, 1.24), roughness: 0.95 }),
      soft: mat({ vertexColors: true, roughness: 0.38, clearcoat: 0.45 }, holed), eyes: mat({ vertexColors: true, roughness: 0.24, clearcoat: 0.8 }, { ...gives, lines: `${gives.lines} transformed.z += 0.035 * max(uFull.x, uFull.y);`, name: "cloudface" }), lips: mat({ color: "#f0b2e6", roughness: 0.34, clearcoat: 0.6 }, { uniforms, head: BENDS, name: "cloudlips", ...LIPS }), throat: mat({ vertexColors: true, roughness: 0.5, clearcoat: 0.3, side: THREE.DoubleSide }, { uniforms, head: BENDS, name: "cloudthroat", ...THROAT }), tongue: mat({ color: "#ff86ad", roughness: 0.3, clearcoat: 0.7 }), posts: mat({ map: pink }), grip: mat({ map: grip }, null, WHOLE), plain: mat({ vertexColors: true, roughness: 0.4 }), strings: mat({ vertexColors: true, roughness: 0.4 }, null, WHOLE), shiny: mat({ vertexColors: true, roughness: 0.2, clearcoat: 0.9 }, null, WHOLE), hearts: mat({ color: "#ff5b9f", roughness: 0.2, clearcoat: 0.9 }) };
  }, [tennis]);
  const spots = useMemo(() => ({
    shade: createSpots(3, { colour: "#5d6fa8", shape: "pow(1.0 - d, 1.5) * 0.7", renderOrder: 1 }), puffs: createSpots(40, { flat: false, shape: "1.0 - smoothstep(0.1, 1.0, d)", renderOrder: 5 }), glow: createSpots(2, { flat: false, colour: "#fff3a0", shape: "pow(1.0 - d, 2.0)", renderOrder: 5 }), ring: createSpots(2, { flat: false, colour: "#ff4f97", shape: "smoothstep(0.76, 0.84, d) * (1.0 - smoothstep(0.92, 1.0, d))", renderOrder: 7 }),
    stars: createSpots(90, { flat: false, colour: "#ffd35c", shape: STAR, renderOrder: 6 }), hearts: createSpots(40, { flat: false, colour: "#ff6fa5", shape: HEART, renderOrder: 6 }), paper: PAPER.map((colour) => createSpots(24, { flat: false, colour, shape: "1.0", renderOrder: 6 })),
  }), []);
  useEffect(() => () => {
    const { net, racket } = made; for (const shape of [made.cloud, ...Object.values(made.face), ...Object.values(made.mouth), made.wind, made.star, made.edge.sticks, made.edge.mounds, made.edge.row.geometry, net.posts, net.lines, net.cord, net.knobs, net.heaps, net.pearl, ...Object.values(racket)]) shape.dispose();
    for (const m of [...made.own, ...made.maps, made.snow, made.pearls, made.edge.row, made.blows]) m.dispose(); for (const mesh of Object.values(spots).flat()) mesh.userData.dispose();
  }, [made, spots]);

  useEffect(() => {
    const one = {}, stand = tennis.court.at(...COURT.stand), rest = V(stand.x, ground(stand.x, stand.z) + 0.24, stand.z), leans = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.12, at.turn - 0.25, 0.14)), q = new THREE.Quaternion(), held = new THREE.Quaternion(), paw = V(0, 0, 0), c = new THREE.Color(), m4 = new THREE.Matrix4(), tools = { d: V(0, 0, 0), n: V(0, 0, 0), r: V(0, 0, 0), m: new THREE.Matrix4() }, glows = new Float32Array(PEARLS);
    const lips = V(0, 0, 0), ahead = { x: 0, z: 1 }; let star = 0, twinkled = false, glad = 0, wide = false, time = 0, bone = null, bounce = 0, seen = false, chews = 0, gusts = 0;
    /** Something small that the cloud breathes in: round and round into its mouth, and smaller and smaller. */
    const breathed = (mesh, size) => { const a = random() * 6.3, far = 0.7 + 0.75 * random(), r = 0.16 + 0.5 * far * (0.5 + 0.6 * random()), turns = 3 + 3 * random(), w = size * (0.6 + 0.8 * random()); mesh.userData.add({ x: lips.x, y: lips.y, z: lips.z, wide: w, life: 0.34 + 0.24 * random(), strong: (u) => min(1, u * 5) * min(1, (1 - u) * 6), change: (p, u) => { const k = 1 - u * u, b = a + turns * u * u, s = cos(b) * r * k; p.x = lips.x + ahead.x * far * k + ahead.z * s; p.z = lips.z + ahead.z * far * k - ahead.x * s; p.y = max(lips.y + sin(b) * r * k * 0.9 + 0.1 * k, lips.y - MOUTH.up + 0.05); p.wide = w * (0.35 + 0.65 * k); p.turn = b; } }); };
    const draw = (dt, camera, place) => {
      time += dt; const { ball: b, racket, wall, game } = tennis, close = hypot(place.x - at.x, place.z - at.z) < NEAR; if (!wide && (close || hypot(b.x - place.x, b.z - place.z) < NEAR)) { wide = true; setNear(true); }
      const night = NIGHT_NOW.value, { cloud: own, goal, score } = tennis; for (const m of made.own) m.emissiveIntensity = m === made.gold ? 0.45 + 0.4 * night : m === made.edge.row.material ? 0.42 * night : (m === made.soft ? 0.16 : 0.06) + 0.26 * night;
      Object.assign(ahead, { x: sin(at.turn + own.turn), z: cos(at.turn + own.turn) }); { const p = tennis.court.at(COURT.wall, own.side); lips.set(p.x + ahead.x * MOUTH.lips, ground(at.x, at.z) + MOUTH.up, p.z + ahead.z * MOUTH.lips); } // where its mouth is now, and where it looks
      const many = mobile ? 0.6 : 1;
      for (const { kind, x, y, z, strong } of tennis.calls.splice(0)) {
        sounds.play({ bounce: "tick", dribble: "tick", theirs: "bonk" }[kind] ?? kind, { strong: strong / (1 + max(0, hypot(x - place.x, z - place.z) - 6) * 0.08), count: game?.count ?? 0 }); const low = ground(x, z);
        if (kind === "bounce") for (let k = 0; k < 6 * strong; k++) puffs(spots.puffs, x, low, z, 0.06, 0.7);
        if (kind === "pock") { for (let k = 0; k < 10 * many; k++) rise(spots.stars, x, y, z, { size: 0.07, up: 1, out: 1.8, life: 0.6 }); one.w?.set(cos(friend.heading) * -14, 0, sin(friend.heading) * 14); one.flies = true; }
        if (kind === "gulp") chews = 1;
        if (kind === "spit") { glad = max(glad, 0.75); chews = 0; for (let k = 0; k < 7 * many; k++) rise(spots.hearts, x, y, z, { size: 0.07, up: 0.9, out: 1.3, life: 0.8 }); for (let k = 0; k < 9 * many; k++) { const a = random() * 6.3, fast = 0.5 + 0.9 * random(), w = 0.05 + 0.05 * random(); spots.puffs.userData.add({ x, y, z, wide: w, life: 0.3 + 0.2 * random(), strong: (u) => 0.85 * (1 - u) ** 1.3, change: (p, u, step) => { const s = cos(a) * fast * step, slow = 1 - u; p.x += (ahead.x * 2.4 * slow * step) + ahead.z * s; p.z += (ahead.z * 2.4 * slow * step) - ahead.x * s; p.y += sin(a) * fast * step; p.wide += 0.22 * step; } }); } one.w?.set(ahead.z * 12, 0, -ahead.x * 12); one.flies = true; }
        if (kind === "theirs") { glad = 2.6; bounce = 1; for (let k = 0; k < 9 * many; k++) rise(spots.hearts, x, y, z, { size: 0.1, up: 1.5, out: 1.6, life: 1.1, falls: 0.9 }); }
        if (kind === "point") for (let k = 0; k < 22 * many; k++) rise(k % 3 ? spots.stars : spots.hearts, x, y - 0.3, z, { size: 0.1, up: 2, out: 2.6, life: 1.2, falls: 1.6 });
        if (kind === "row" || kind === "party") { if (kind === "row") { glad = 2.4; bounce = 1; } const n = kind === "party" ? 1.8 : 1; for (let k = 0; k < 26 * many * n; k++) rise(spots.stars, x, y, z, { size: 0.11, up: 2.4, out: 3 }); for (let k = 0; k < 12 * many * n; k++) rise(spots.hearts, x, y, z, { size: 0.12, up: 2, out: 2.4, falls: 1.2 }); for (const mesh of spots.paper) for (let k = 0; k < 7 * many * n; k++) rise(mesh, x, y + 0.2, z, { size: 0.045, up: 3, out: 3, life: 2.2, falls: 2.4 }); }
      }
      // The cloud: it breathes the ball in, has it in its cheeks, now in one, now in the other, and spits it out again; glad for a moment, and always breathing a little.
      glad = max(0, glad - dt); bounce *= exp(-dt * 2.2); const { cloud, face, wind, lips: lip, throat, tongue, racket: thing } = refs.current, { open, pulls, full } = tennis.mouth, sways = chews * sin(time * 27) * 0.28, hole = open * (1 + 0.05 * pulls * sin(time * 38)); made.poke.value.set(wall.side, wall.up, wall.push * 0.5, 0);
      made.full.value.set(full * (1 + sways), full * (1 - sways), 0.1 * max(0, open - pulls) + 0.03 * full); made.hole.value.set(0.05 + (MOUTH.wide - 0.05) * hole, 0.04 + (MOUTH.wide * 0.96 - 0.04) * hole); const speaks = open > 0.02 || full > 0.25; if (!speaks) made.hole.value.set(0, 0);
      if (lip) { lip.visible = throat.visible = speaks || !seen; tongue.visible = open > 0.3 || !seen; tongue.scale.set(MOUTH.wide * 0.58 * hole, MOUTH.wide * 0.3 * hole, 0.11).multiplyScalar(seen ? 1 : 1e-3); tongue.position.set(0, MOUTH.up - MOUTH.wide * 0.6 * hole, MOUTH.lips - 0.17); }
      if (wind) { made.air.uTime.value = time % 1000; made.air.uStrong.value = pulls; wind.visible = pulls > 0.01 || !seen; }
      if (pulls > 0.25) for (gusts += dt * 62 * many; gusts > 1; gusts--) { const k = random(); breathed(k < 0.62 ? spots.puffs : k < 0.86 ? spots.stars : spots.hearts, k < 0.62 ? 0.05 : 0.055); }
      if (cloud) { const wobble = bounce * sin(time * 15) * 0.07 + 0.012 * sin(time * 1.7); cloud.scale.set(1 - wobble * 0.6 + abs(wall.push) * 0.18 + 0.055 * full - 0.03 * pulls, 1 + wobble - abs(wall.push) * 0.12 + 0.03 * full + 0.035 * pulls, 1 + 0.04 * full); const fast = min(1, abs(own.v) / 1.4), leap = own.hop ? abs(sin(own.hop * 9)) : 0; cloud.position.set(own.side, max(0, bounce * abs(sin(time * 7.5)) * 0.16) + 0.17 * fast * leap, 0); cloud.scale.y *= 1 + 0.07 * fast * (leap - 0.5); cloud.rotation.order = "YXZ"; cloud.rotation.y = own.turn; cloud.rotation.z += (-0.055 * own.v - cloud.rotation.z) * min(1, dt * 10); cloud.rotation.x = -wall.push * 0.5 + 0.07 * pulls - 0.05 * full; }
      const eyes = full > 0.3 ? "press" : glad > 0 && pulls < 0.2 ? "joy" : "calm", says = speaks ? null : glad > 0 ? "laugh" : "smile"; for (const name of FACE) if (face[name]) face[name].visible = name === "cheeks" || name === eyes || name === says; seen = true;
      // The pearls on the net are the score: from the left those of the friend, from the right those of the cloud.
      let moves = false; const plays = game ? 1 : 0; for (let i = 0; i < PEARLS; i++) { const to = plays && (i < PEARLS / 2 ? i < score.own : PEARLS - 1 - i < score.cloud) ? 1 : 0; if (abs(glows[i] - to) < 0.004) { glows[i] = to; continue; } glows[i] += (to - glows[i]) * (1 - exp(-dt * 7)); moves = true; }
      if (moves) { for (let i = 0; i < PEARLS; i++) { const g = glows[i]; c.copy(i < PEARLS / 2 ? OWN : THEIRS).multiplyScalar(1.3).lerp(PALE, 1 - g); made.pearls.setColorAt(i, c); m4.makeScale(...Array(3).fill(1 + 0.42 * g + 0.5 * g * (1 - g))).setPosition(made.net.places[i]); made.pearls.setMatrixAt(i, m4); } made.pearls.instanceColor.needsUpdate = made.pearls.instanceMatrix.needsUpdate = true; }
      // The star: where to run to for the next ball. Whoever is there has it, and it twinkles away.
      const { star: sign } = refs.current; if (sign) { const here = goal && !tennis.there; if (goal) { const p = tennis.court.at(goal.ahead, goal.side); if (star < 0.02) sign.position.set(p.x, 0, p.z); sign.userData.low = ground(p.x, p.z); } if (goal && tennis.there && !twinkled) { twinkled = true; if (star > 0.3) for (let k = 0; k < 9 * many; k++) rise(spots.stars, sign.position.x, sign.position.y, sign.position.z, { size: 0.07, up: 1.3, out: 1.5, life: 0.6 }); } if (here || !goal) twinkled = false;
        star += ((here ? 1 : 0) - star) * (1 - exp(-dt * (here ? 11 : 20))); sign.visible = star > 0.01 || !seen; sign.scale.setScalar(max(1e-3, star * (1 + 0.1 * sin(time * 7)))); sign.position.y = (sign.userData.low ?? 0) + 0.42 + 0.07 * sin(time * 4.2); sign.rotation.y = at.turn + 0.55 * sin(time * 3.1); made.gold.opacity = 0.9; }
      // The racket: in its stand, in the paw, or on the way.
      if (!bone?.parent) bone = character.getObjectByName("Bone_011");
      if (thing) {
        const { grip } = racket, u = grip * grip * (3 - 2 * grip); thing.position.copy(rest); thing.quaternion.copy(leans);
        if (u > 0 && bone) { holds(tennis.share ?? 0, friend.heading, q, tools); if (u < 0.05) held.copy(q); else held.slerp(q, 1 - exp(-dt * 34)); bone.getWorldPosition(paw); thing.position.lerp(paw, u); thing.position.y += 0.5 * sin(PI * u); thing.quaternion.slerp(held, u); }
      }
      const mesh = ballRef.current;
      if (mesh) {
        const low = b.out ? ground(b.x, b.z) : b.thing.y; rolls(one, b, low, dt, 0, friend.heading); mesh.position.set(b.x, b.y, b.z); mesh.quaternion.copy(one.q); mesh.scale.setScalar(max(1e-3, b.r * b.shown)); mesh.visible = game?.phase !== "in" || tennis.mouth.open > 0.3; const high = max(0, b.y - low - b.r);
        spots.shade.userData.add({ x: b.x, y: low + 0.016, z: b.z, wide: b.r * (1.3 + 0.5 * high), life: 1e-4, age: -dt - 1e-3, strong: () => (b.thing.drift ? 0 : b.shown) / (1 + 0.7 * high) });
        if (b.out && game && game.phase !== "ends") {
          if (game.phase !== "in") spots.glow.userData.add({ x: b.x, y: b.y, z: b.z, wide: b.r * 2.6, life: 1e-4, age: -dt - 1e-3, strong: () => 0.42 }); if ((game.phase === "out" && tennis.mouth.pulls < 0.3 || game.phase === "back" || game.phase === "up" || game.phase === "over" && game.t < game.time * 0.9) && random() < dt * 60) rise(spots.stars, b.x, b.y, b.z, { size: 0.05, up: 0.15, out: 0.25, life: 0.5, falls: 0.3 });
          if (game.open && game.phase !== "serve") spots.ring.userData.add({ x: b.x, y: b.y, z: b.z, wide: b.r * 1.35 + 0.34 * min(1, game.left / RALLY.early), life: 1e-4, age: -dt - 1e-3, strong: () => 0.95 }); // closes round the ball: now!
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
      <mesh geometry={made.edge.sticks} material={made.posts} {...solid} /><mesh geometry={made.edge.mounds} material={made.snow} receiveShadow /><primitive object={made.edge.row} dispose={null} />
      <primitive object={made.pearls} dispose={null} />
      <group position={[0, 0, away0]}><group ref={(o) => { refs.current.cloud = o; }}>
        <mesh geometry={made.cloud} material={made.soft} {...solid} />{FACE.map((name) => <mesh key={name} ref={(mesh) => { refs.current.face[name] = mesh; }} geometry={made.face[name]} material={made.eyes} />)}
        {["lips", "throat"].map((name) => <mesh key={name} ref={(mesh) => { refs.current[name] = mesh; }} geometry={made.mouth[name]} material={made[name]} receiveShadow />)}<mesh ref={(mesh) => { refs.current.tongue = mesh; }} geometry={made.mouth.tongue} material={made.tongue} />
        <mesh ref={(mesh) => { refs.current.wind = mesh; }} geometry={made.wind} material={made.blows} renderOrder={5} />
      </group></group>
      <mesh position={[stand.side, -0.02, stand.ahead]} material={made.snow} receiveShadow><sphereGeometry args={[0.24, 30, 14, 0, 2 * PI, 0, PI / 2]} /></mesh>
    </group>
    <group ref={(o) => { refs.current.racket = o; }}>
      <mesh geometry={racket.frame} material={made.shiny} castShadow /><mesh geometry={racket.strings} material={made.strings} castShadow /><mesh geometry={racket.handle} material={made.grip} castShadow /><mesh geometry={racket.gold} material={made.shiny} castShadow />
    </group>
    <mesh ref={(mesh) => { refs.current.star = mesh; }} geometry={made.star} material={made.gold} renderOrder={4} />
    {near && <Suspense fallback={null}><Ball kind="tennis" ref={ballRef} /></Suspense>}
    {Object.values(spots).flat().map((mesh) => <primitive key={mesh.uuid} object={mesh} dispose={null} />)}
  </>;
}
