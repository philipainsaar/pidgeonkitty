"use client";
/** Draws the changing tent of snow360Tent.js: striped cloth with a scalloped edge, curtains that close, and inside a rug, a mirror and a rail with clothes. */
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { drawn } from "./Snow360MeadowScenery";
import { tint } from "./Snow360MeadowJellies";
import { TENT, ground } from "./snow360Meadow";
import { DOOR } from "./snow360Tent";
import { NIGHT_NOW } from "./snow360MeadowDay";
import { FRIEND_IN_VIEW, lookThrough as looks } from "./snow360LookThrough";

const { PI, sin, cos, abs, max, min, floor } = Math, smooth = THREE.MathUtils.smoothstep, lerp = THREE.MathUtils.lerp, P = (x, y, z = 0) => new THREE.Vector3(x, y, z);
/** The tent is looked through like a tree, but never while somebody changes clothes in it. */
const SEEN = { value: new THREE.Vector4(0, 0, -5, 99) }, lookThrough = (material) => looks(material, SEEN);
const WALL = 1.98, EDGE = TENT.r + 0.3, STRIPES = 16, PINK = "#ffa9cd", CREAM = "#fff6f2", LILAC = "#cdb9fb", MINT = "#a4e6d2", SUN = "#ffdf9b", SKY = "#a9d6ff";
const pop = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : 1 + 2.7 * (u - 1) ** 3 + 1.7 * (u - 1) ** 2);

/** A sheet of cloth from numbers: at(u, v) gives a place; (0, 0) is its lower left corner seen from outside. */
function sheet(across, up, at, colour) {
  const places = [], uvs = [], colours = [], index = [], c = new THREE.Color();
  for (let j = 0; j <= up; j++) for (let i = 0; i <= across; i++) { const u = i / across, v = j / up, [x, y, z, tu = u, tv = v] = at(u, v); places.push(x, y, z); uvs.push(tu, tv); c.set(colour ? colour(u, v) : "#ffffff"); colours.push(c.r, c.g, c.b); }
  for (let j = 0; j < up; j++) for (let i = 0; i < across; i++) { const a = j * (across + 1) + i, b = a + across + 1; index.push(a, a + 1, b, a + 1, b + 1, b); }
  const shape = new THREE.BufferGeometry(); shape.setAttribute("position", new THREE.Float32BufferAttribute(places, 3)); shape.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2)); shape.setAttribute("color", new THREE.Float32BufferAttribute(colours, 3)); shape.setIndex(index); shape.computeVertexNormals(); return shape;
}
/** Around the tent: `a` = 0 in the middle of the door. Where the seams are, the cloth lies a little deeper. */
const seam = (a) => { const u = ((a / (2 * PI)) * STRIPES + 100.5) % 1; return -0.03 * (1 - smooth(min(u, 1 - u), 0, 0.22)); };
const wallR = (y, a) => TENT.r + 0.07 * sin((y / WALL) * PI) + seam(a) + 0.012 * sin(a * 48) * smooth(y, 0.9, 0);
/** From the edge up to the tip, hanging a little between them. */
const roofR = (v) => (EDGE - 0.02) * (1 - v) ** 1.28 + 0.045 * v, roofY = (v) => WALL + 0.02 + (TENT.high - WALL - 0.12) * v;

/** Soft woven cotton, the lines of it standing out. */
const weave = (relief) => drawn(128, 128, (c, size) => {
  c.fillStyle = relief ? "#808080" : "#ffffff"; c.fillRect(0, 0, size, size);
  for (let i = 0; i < size; i += 4) for (let j = 0; j < size; j += 4) { const over = ((i + j) / 4) % 2; c.fillStyle = relief ? (over ? "#a6a6a6" : "#5c5c5c") : over ? "rgba(150,90,140,.035)" : "rgba(255,255,255,.4)"; c.fillRect(i, j, over ? 4 : 3, over ? 3 : 4); }
});
/** Little hearts and stars on the curtains. */
const print = () => drawn(256, 256, (c, size) => {
  c.fillStyle = "#e6dbff"; c.fillRect(0, 0, size, size);
  const heart = (x, y, r, fill) => { c.fillStyle = fill; c.beginPath(); c.moveTo(x, y + r); c.bezierCurveTo(x - 1.7 * r, y - 0.1 * r, x - 0.9 * r, y - 1.2 * r, x, y - 0.35 * r); c.bezierCurveTo(x + 0.9 * r, y - 1.2 * r, x + 1.7 * r, y - 0.1 * r, x, y + r); c.fill(); };
  const star = (x, y, r, fill) => { c.fillStyle = fill; c.strokeStyle = fill; c.lineJoin = "round"; c.lineWidth = r * 0.35; c.beginPath(); for (let i = 0; i < 10; i++) { const a = (i / 10) * 2 * PI, k = i % 2 ? 0.48 * r : r; c[i ? "lineTo" : "moveTo"](x + k * sin(a), y - k * cos(a)); } c.closePath(); c.fill(); c.stroke(); };
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const x = (i + 0.5 + (j % 2) * 0.5) * 64, y = (j + 0.5) * 64; for (const dx of [0, -size]) if ((i + j) % 2) heart(x + dx, y, 13, "#ff9cc6"); else star(x + dx, y, 13, "#fff3c4"); }
});
/** A mirror shows a soft bright room. */
const shimmer = () => drawn(128, 256, (c, w, h = 256) => { const g = c.createLinearGradient(0, 0, w, h); for (const [at, colour] of [[0, "#e9f6ff"], [0.34, "#cfe4ff"], [0.4, "#ffffff"], [0.47, "#d9e6ff"], [0.72, "#f3dcff"], [1, "#ffe6f2"]]) g.addColorStop(at, colour); c.fillStyle = g; c.fillRect(0, 0, w, h); });
const fluff = () => drawn(256, 256, (c, size) => { c.fillStyle = "#808080"; c.fillRect(0, 0, size, size); for (let i = 0; i < 5200; i++) { const x = Math.random() * size, y = Math.random() * size, a = Math.random() * 6.3, k = 5 + 5 * Math.random(); c.strokeStyle = Math.random() < 0.5 ? "rgba(255,255,255,.3)" : "rgba(30,30,30,.25)"; c.lineWidth = 1.3; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + k * cos(a), y + k * sin(a), x + k * cos(a + 0.8), y + k * sin(a + 0.8)); c.stroke(); } });

const plain = (part) => { const flat = part.index ? part.toNonIndexed() : part; for (const name of Object.keys(flat.attributes)) if (!["position", "normal", "color"].includes(name)) flat.deleteAttribute(name); return flat; };
const tube = (points, r, colour, n = 30, closed = false) => tint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => P(...p)), closed), n, r, 10, closed), colour);
const flat = (points, deep, soft, colour) => tint(new THREE.ExtrudeGeometry(new THREE.Shape(points), { depth: deep, bevelEnabled: true, bevelSize: soft, bevelThickness: soft, bevelSegments: 4, curveSegments: 20 }), colour);
const starShape = (r) => Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * 2 * PI, k = i % 2 ? 0.55 * r : r; return new THREE.Vector2(k * sin(a), k * cos(a)); });
const heartShape = (r) => { const all = []; for (let i = 0; i < 40; i++) { const t = (i / 40) * 2 * PI; all.push(new THREE.Vector2((r / 16) * 16 * sin(t) ** 3, (r / 16) * (13 * cos(t) - 5 * cos(2 * t) - 2 * cos(3 * t) - cos(4 * t)))); } return all.reverse(); };

/** A big soft bow: two loops, two ends, a knot. */
function bow(size, colour, dark) {
  const parts = [];
  for (const side of [-1, 1]) {
    const loop = new THREE.SphereGeometry(1, 26, 18), { position } = loop.attributes;
    for (let i = 0; i < position.count; i++) { const x = position.getX(i), y = position.getY(i), z = position.getZ(i), u = (x + 1) / 2, open = 0.24 + 0.86 * u ** 0.8; position.setXYZ(i, side * size * (0.06 + 0.98 * u), size * y * open * 0.62, size * z * 0.24 * (0.5 + 0.5 * open) + size * 0.05 * sin(y * 7) * u); }
    if (side < 0) { const { index } = loop; for (let i = 0; i < index.count; i += 3) { const a = index.getX(i); index.setX(i, index.getX(i + 1)); index.setX(i + 1, a); } }
    loop.computeVertexNormals(); parts.push(tint(loop, colour));
    parts.push(tint(new THREE.BoxGeometry(0.34 * size, 0.95 * size, 0.07 * size, 3, 10, 1).translate(0, -0.48 * size, -0.03 * size).rotateZ(side * 0.5), dark));
  }
  parts.push(tint(new THREE.SphereGeometry(0.24 * size, 20, 14).scale(1, 1.1, 0.95), dark)); return mergeGeometries(parts.map(plain));
}
/** Little clothes on hangers: a coat, a dress, a jumper. */
function hanging(kind, colour, trim) {
  const parts = [tube([[0, 0.14, 0], [0.028, 0.165, 0], [0.012, 0.2, 0], [-0.022, 0.185, 0]], 0.006, "#ffd98a", 14), tube([[-0.17, 0.035, 0], [0, 0.13, 0], [0.17, 0.035, 0]], 0.011, "#ffd98a", 16)];
  const half = { dress: [[0.05, 0.1], [0.12, 0.06], [0.15, -0.02], [0.095, -0.05], [0.1, -0.2], [0.21, -0.52]], coat: [[0.05, 0.1], [0.15, 0.06], [0.27, -0.24], [0.2, -0.29], [0.145, -0.1], [0.16, -0.44]], jumper: [[0.06, 0.1], [0.15, 0.06], [0.27, -0.2], [0.2, -0.25], [0.15, -0.09], [0.15, -0.32]] }[kind];
  const v = (x, y) => new THREE.Vector2(x, y), all = [...half.map(([x, y]) => v(x, y)).reverse(), ...half.map(([x, y]) => v(-x, y))]; parts.push(flat(all, 0.05, 0.022, colour).translate(0, 0, -0.025));
  const [bx, by] = half.at(-1); parts.push(tube([[-bx, by, 0.05], [0, by - 0.012, 0.055], [bx, by, 0.05]], 0.02, trim, 16), tube([[-0.055, 0.105, 0.03], [0, 0.07, 0.06], [0.055, 0.105, 0.03]], 0.018, trim, 14));
  if (kind === "coat") for (const y of [-0.04, -0.15, -0.26]) parts.push(tint(new THREE.SphereGeometry(0.016, 12, 8).translate(0.012, y, 0.052), SUN)); else parts.push(flat(heartShape(0.05), 0.008, 0.006, trim).translate(0, kind === "dress" ? -0.12 : -0.1, 0.045));
  return mergeGeometries(parts.map(plain));
}

export default function Snow360MeadowTent({ friend, day, draws }) {
  const all = useRef(null), curtains = useRef([]), hung = useRef([]), flag = useRef(null), y = useMemo(() => ground(TENT.x, TENT.z), []);
  const made = useMemo(() => {
    const cloth = { map: weave(false), bumpMap: weave(true), bumpScale: 0.7, roughness: 0.92, vertexColors: true }; for (const map of [cloth.map, cloth.bumpMap]) map.repeat.set(1, 1);
    // Cloth lets a little light through, and at night it glows from the lights inside.
    const lit = (material, colour, strong) => { const own = lookThrough(material), before = own.onBeforeCompile; own.onBeforeCompile = (shader, gl) => { before(shader, gl); shader.uniforms.uNight = NIGHT_NOW; shader.uniforms.uLit = { value: new THREE.Color(colour).multiplyScalar(strong) }; shader.fragmentShader = shader.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uNight; uniform vec3 uLit;").replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * uLit * (0.2 + uNight * (gl_FrontFacing ? 0.34 : 0.42));"); }; own.customProgramCacheKey = () => `snow360-tent-${strong}`; return own; };
    const striped = (u) => (floor(((u * (2 * PI)) / (2 * PI)) * STRIPES + 100.5) % 2 ? PINK : CREAM), round = (from, to) => (u) => from + (to - from) * u;
    const a = round(DOOR, 2 * PI - DOOR), whole = round(0, 2 * PI), stripeAt = (angle) => striped(angle / (2 * PI));
    const wall = sheet(230, 14, (u, v) => { const at = a(u), h = v * WALL, r = wallR(h, at); return [r * sin(at), h - 0.03, r * cos(at), at * 2.6, h * 1.5]; }, (u) => stripeAt(a(u) + 1e-4));
    const roof = sheet(256, 22, (u, v) => { const at = whole(u), r = roofR(v) * (1 + seam(at) * 1.6 * (1 - v)); return [r * sin(at), roofY(v) - 0.05 * (1 - v) * (0.5 + 0.5 * cos(at * STRIPES)) , r * cos(at), at * 2.6, v * 3]; }, (u) => stripeAt(whole(u) + 1e-4));
    // The edge hangs down in soft round tongues, one to a stripe.
    const edge = sheet(384, 6, (u, v) => { const at = whole(u), k = ((at / (2 * PI)) * STRIPES + 100.5) % 1, long = 0.1 + 0.2 * Math.sqrt(max(0, 1 - (2 * k - 1) ** 2)), r = EDGE - 0.01 + 0.035 * (1 - v) + 0.02 * sin(k * PI) * (1 - v); return [r * sin(at), WALL + 0.03 - long * (1 - v), r * cos(at), at * 2.6, v * 0.3]; }, (u) => stripeAt(whole(u) + 1e-4));
    const hems = Array.from({ length: STRIPES }, (_, i) => { const mid = (i / STRIPES) * 2 * PI, points = Array.from({ length: 13 }, (_, k) => { const t = k / 12, at = mid + ((t - 0.5) * 2 * PI) / STRIPES, long = 0.1 + 0.2 * Math.sqrt(max(0, 1 - (2 * t - 1) ** 2)), r = EDGE + 0.03; return [r * sin(at), WALL + 0.03 - long, r * cos(at)]; }); return tube(points, 0.017, i % 2 ? LILAC : "#ffffff", 20); });
    const frame = [-1, 1].map((side) => tube([[TENT.r * sin(side * DOOR), -0.05, TENT.r * cos(DOOR)], [(TENT.r + 0.05) * sin(side * DOOR), 1, (TENT.r + 0.05) * cos(DOOR)], [TENT.r * sin(side * DOOR), WALL, TENT.r * cos(DOOR)]], 0.045, SUN, 20));
    const ring = Array.from({ length: 60 }, (_, i) => { const at = DOOR + ((2 * PI - 2 * DOOR) * i) / 59; return [(TENT.r + 0.02) * sin(at), 0.03, (TENT.r + 0.02) * cos(at)]; }), snowy = tube(ring, 0.075, "#ffffff", 120);
    const tip = [tint(new THREE.SphereGeometry(0.1, 24, 18).translate(0, TENT.high - 0.06, 0), SUN), tube([[0, TENT.high, 0], [0, TENT.high + 0.42, 0]], 0.016, SUN, 6), flat(starShape(0.09), 0.03, 0.02, SUN).translate(0, TENT.high + 0.5, -0.015)];
    const pennant = sheet(12, 6, (u, v) => [u * 0.44, (v - 0.5) * 0.26 * (1 - 0.92 * u), 0], (u) => (u < 0.5 ? LILAC : PINK));
    // Over the door: a big bow. Beside it: a little golden hanger on a soft round sign.
    const sign = bow(0.36, PINK, "#ff86b6"), hanger = mergeGeometries([tube([[0, 0.05, 0], [0, 0.1, 0], [0.045, 0.13, 0], [0.04, 0.19, 0], [-0.01, 0.2, 0], [-0.045, 0.165, 0]], 0.014, SUN, 24), tube([[-0.24, -0.09, 0], [-0.21, -0.055, 0], [0, 0.055, 0], [0.21, -0.055, 0], [0.24, -0.09, 0], [0.2, -0.11, 0], [0, -0.11, 0], [-0.2, -0.11, 0]], 0.017, SUN, 60, true), flat(heartShape(0.045), 0.012, 0.01, "#ff86b6").translate(0, -0.05, 0.005)].map(plain));
    // Inside: a round rug, a mirror with a heart, a rail with clothes, a soft pouf.
    const rug = new THREE.CircleGeometry(1.12, 64, 0, 2 * PI), pile = rug.attributes.position; for (let i = 0; i < pile.count; i++) { const px = pile.getX(i), pz = pile.getY(i), r = Math.hypot(px, pz), k = 1 + (r > 1 ? 0.035 * sin(Math.atan2(px, pz) * 22) : 0); pile.setXYZ(i, px * k, pz * k, 0); } rug.rotateX(-PI / 2).translate(0, 0.022, 0);
    const rugMap = drawn(512, 512, (c, size) => { const m = size / 2; for (const [r, colour] of [[256, "#ffffff"], [226, "#ffc2dc"], [186, "#fff4f8"], [146, "#dccbff"], [106, "#fff8ea"]]) { c.fillStyle = colour; c.beginPath(); c.arc(m, m, r, 0, 2 * PI); c.fill(); } c.fillStyle = "#ffa3c8"; c.beginPath(); heartShape(62).forEach(({ x, y: h }, i) => c[i ? "lineTo" : "moveTo"](m + x, m - h)); c.fill(); });
    const oval = (r, tall, n = 48) => Array.from({ length: n }, (_, i) => { const t = (i / n) * 2 * PI; return [r * sin(t) * (1 - 0.12 * cos(t)), 0.98 + tall * cos(t), 0]; });
    const mirror = mergeGeometries([tube(oval(0.37, 0.63), 0.048, SUN, 90, true), tube([[-0.4, 0, -0.02], [-0.42, 0.5, 0], [-0.4, 0.98, 0]], 0.026, SUN, 16), tube([[0.4, 0, -0.02], [0.42, 0.5, 0], [0.4, 0.98, 0]], 0.026, SUN, 16), tube([[-0.4, 0.02, 0.2], [-0.4, 0.03, 0], [-0.4, 0.02, -0.2]], 0.032, SUN, 10), tube([[0.4, 0.02, 0.2], [0.4, 0.03, 0], [0.4, 0.02, -0.2]], 0.032, SUN, 10), flat(heartShape(0.1), 0.03, 0.02, "#ff86b6").translate(0, 1.66, -0.01), ...[-1, 1].map((side) => tint(new THREE.SphereGeometry(0.036, 14, 10).translate(side * 0.16, 1.61, 0.02), "#ffffff"))].map(plain));
    const glass = new THREE.ShapeGeometry(new THREE.Shape(oval(0.36, 0.62).map(([px, py]) => new THREE.Vector2(px, py))), 24), { uv, position: gp } = glass.attributes; for (let i = 0; i < uv.count; i++) uv.setXY(i, gp.getX(i) / 0.76 + 0.5, (gp.getY(i) - 0.36) / 1.24);
    const rail = mergeGeometries([tube([[-0.52, 0, 0], [-0.52, 1.36, 0], [-0.47, 1.45, 0], [-0.38, 1.47, 0], [0.38, 1.47, 0], [0.47, 1.45, 0], [0.52, 1.36, 0], [0.52, 0, 0]], 0.026, "#ffffff", 80), ...[-1, 1].map((side) => tube([[side * 0.52, 0.03, 0.2], [side * 0.52, 0.04, 0], [side * 0.52, 0.03, -0.2]], 0.03, PINK, 10)), ...[-1, 1].map((side) => tint(new THREE.SphereGeometry(0.05, 16, 12).translate(side * 0.52, 1.42, 0), SUN))].map(plain));
    const cushion = new THREE.SphereGeometry(0.3, 40, 24), cp = cushion.attributes.position; for (let i = 0; i < cp.count; i++) { const px = cp.getX(i), py = cp.getY(i), pz = cp.getZ(i), folds = 1 + 0.045 * cos(Math.atan2(px, pz) * 12); cp.setXYZ(i, px * folds, py * 0.62 + 0.17 - (py > 0 ? 0.06 * smooth(1 - Math.hypot(px, pz) / 0.16, 0, 1) : 0), pz * folds); } cushion.computeVertexNormals();
    const pouf = mergeGeometries([plain(tint(cushion, MINT)), plain(tint(new THREE.SphereGeometry(0.04, 14, 10).translate(0, 0.3, 0), "#ffffff"))]);
    // A string of little lights under the edge, and one across the inside.
    const lights = []; for (let i = 0; i < 32; i++) { const at = ((i + 0.5) / 32) * 2 * PI, r = EDGE + 0.055; lights.push([r * sin(at), WALL - 0.06 + (i % 2 ? 0.02 : -0.02), r * cos(at), i]); } for (let i = 0; i < 13; i++) { const u = i / 12, at = PI - 1.9 + 3.8 * u, r = TENT.r - 0.12; lights.push([r * sin(at), WALL - 0.24 - 0.1 * abs(sin(u * PI * 3)), r * cos(at), i]); }
    const std = (more) => lookThrough(new THREE.MeshStandardMaterial(more)), pattern = print(), gold = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.34, clearcoat: 0.5, clearcoatRoughness: 0.25 });
    return {
      walls: wall, roof, top: mergeGeometries([roof, edge]), trim: mergeGeometries([...hems, ...frame, ...tip, snowy].map(plain)), pennant, sign, hanger, plaque: mergeGeometries([flat(Array.from({ length: 72 }, (_, i) => { const t = (i / 72) * 2 * PI, r = 0.33 + 0.022 * cos(t * 12); return new THREE.Vector2(r * sin(t), r * cos(t)); }).reverse(), 0.02, 0.014, LILAC), flat(Array.from({ length: 48 }, (_, i) => new THREE.Vector2(0.285 * sin((-i / 48) * 2 * PI), 0.285 * cos((i / 48) * 2 * PI))), 0.03, 0.01, "#fff8f0")].map(plain)), rug, mirror, glass, rail, pouf, lights, bulb: new THREE.SphereGeometry(0.032, 12, 10),
      clothes: [hanging("dress", "#ffb6d5", "#fff6fb"), hanging("coat", "#bfe0ff", "#ffffff"), hanging("jumper", "#d8c6ff", SUN), hanging("dress", "#ffe3a3", "#ff9cc6")],
      cloth: lit(new THREE.MeshStandardMaterial({ ...cloth, side: THREE.DoubleSide }), "#ffd9b0", 0.8), silk: lit(new THREE.MeshStandardMaterial({ map: pattern, bumpMap: cloth.bumpMap, bumpScale: 0.4, roughness: 0.7, side: THREE.DoubleSide }), "#ffe2c4", 0.81), candy: lookThrough(gold), soft: std({ vertexColors: true, roughness: 0.85 }),
      wool: new THREE.MeshStandardMaterial({ map: rugMap, bumpMap: fluff(), bumpScale: 3, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2 }), shine: std({ map: shimmer(), roughness: 0.12, metalness: 0.1, emissive: "#dfe8ff", emissiveIntensity: 0.25 }), light: new THREE.MeshBasicMaterial({ toneMapped: false }), flagged: std({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide }),
      halo: new THREE.SpriteMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, opacity: 0, fog: false, color: "#ffc98f", map: drawn(64, 64, (c, s) => { const g = c.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); for (let i = 0; i <= 10; i++) g.addColorStop(i / 10, `rgba(255,255,255,${(1 - i / 10) ** 2.2})`); c.fillStyle = g; c.fillRect(0, 0, s, s); }) }),
    };
  }, []);
  useEffect(() => () => { const done = (one) => { if (Array.isArray(one)) one.forEach(done); else if (one?.dispose) { one.map?.dispose(); one.bumpMap?.dispose(); one.dispose(); } }; Object.values(made).forEach(done); }, [made]);
  // The curtains: folded together at the side of the door, held by a ribbon, or drawn before it.
  const silks = useMemo(() => [-1, 1].map(() => sheet(40, 26, (u, v) => [u, v, 0, u * 1.7, v * 2.4])), []); for (const { attributes } of silks) attributes.position.setUsage(THREE.DynamicDrawUsage); // they move
  useEffect(() => () => { for (const one of silks) one.dispose(); }, [silks]);
  const bulbs = useRef(null);
  useEffect(() => {
    const at = new THREE.Object3D(), colour = new THREE.Color(); made.lights.forEach(([px, py, pz, i], n) => { at.position.set(px, py, pz); at.updateMatrix(); bulbs.current.setMatrixAt(n, at.matrix); bulbs.current.setColorAt(n, colour.set(["#ff9cc6", "#ffe19a", "#9fe3cb", "#a9d3ff", "#c9b2fb"][i % 5])); });
    bulbs.current.instanceMatrix.needsUpdate = bulbs.current.instanceColor.needsUpdate = true; bulbs.current.computeBoundingSphere();
  }, [made]);
  useEffect(() => {
    const now = { time: 0, shut: -1, sway: 0, fast: 0, swing: 0, was: null };
    const folds = (shut, wind) => silks.forEach((shape, n) => {
      const side = n ? 1 : -1, { position } = shape.attributes, wide = DOOR * TENT.r;
      for (let i = 0; i < position.count; i++) {
        const u = shape.attributes.uv.getX(i) / 1.7, v = shape.attributes.uv.getY(i) / 2.4, tied = 1 - abs(v - 0.46) / 0.54, gather = (1 - shut) * (0.66 + 0.16 * smooth(tied, 0.55, 1)), room = lerp(1.02, 0.3, gather / 0.82), waist = 1 - (1 - shut) * 0.42 * smooth(tied, 0.45, 1);
        const along = 1 - room * u * waist, at = side * DOOR * along, deep = (0.028 + 0.03 * (1 - shut)) * cos(u * PI * (shut > 0.5 ? 9 : 9)) * (0.6 + 0.4 * (1 - v)), blow = wind * (1 - v) * 0.09 * sin(u * 5 + n * 2) * shut;
        const r = (TENT.r - 0.05) * cos(DOOR) / cos(at) * (1 - 0.2 * (1 - abs(at) / DOOR) * 0) + deep + blow; position.setXYZ(i, r * sin(at), 0.02 + v * (WALL - 0.02), r * cos(at));
      }
      position.needsUpdate = true; shape.computeVertexNormals(); void wide;
    });
    const draw = (dt) => {
      const { tent } = friend; now.time += dt; const t = now.time, { glow } = day;
      if (tent.open || friend.mode === "tada") SEEN.value.set(0, 0, -5, 99); else SEEN.value.copy(FRIEND_IN_VIEW.value);
      const wind = tent.shakes ? 1 : 0; now.sway += (wind - now.sway) * min(1, dt * 9);
      if (abs(tent.shut - now.shut) > 1e-4 || now.sway > 0.01) { now.shut = tent.shut; folds(tent.shut, now.sway * sin(t * 21)); }
      // Somebody is busy in there: the whole tent wobbles.
      all.current.rotation.z = now.sway * 0.022 * sin(t * 19); all.current.rotation.x = now.sway * 0.016 * sin(t * 23 + 1); all.current.scale.y = 1 + now.sway * 0.018 * sin(t * 17 + 2) - 0.09 * tent.boings ** 2 * cos((1 - tent.boings) * 22);
      if (now.was !== tent.open) { now.was = tent.open; now.fast += 1.6; } now.fast += (-now.swing * 34 - now.fast * 1.3) * dt; now.swing += now.fast * dt;
      hung.current.forEach((one, i) => { if (one) one.rotation.x = 0.03 * sin(t * 1.3 + i) + now.swing * 0.5 * (i % 2 ? 1 : -1) + now.sway * 0.25 * sin(t * 13 + i); });
      flag.current.rotation.y = -0.5 + 0.35 * sin(t * 0.9); flag.current.scale.x = 1 - 0.08 * abs(sin(t * 3.1)); flag.current.rotation.z = 0.08 * sin(t * 2.3);
      made.light.color.setScalar(0.78 + 0.62 * glow * (1 + 0.08 * sin(t * 2.2))); made.halo.opacity = 0.2 * glow; made.halo.visible = glow > 0.01;
    };
    draws.current.add(draw); return () => { draws.current.delete(draw); };
  }, [day, draws, friend, made, silks]);

  const shade = { castShadow: true, receiveShadow: true }, inside = (angle, r) => ({ position: [r * sin(angle), 0.02, r * cos(angle)], rotation: [0, angle + PI, 0] });
  return <group position={[TENT.x, y, TENT.z]} rotation={[0, TENT.turn, 0]}>
    <group ref={all}>
      <mesh geometry={made.walls} material={made.cloth} {...shade} /><mesh geometry={made.top} material={made.cloth} {...shade} /><mesh geometry={made.trim} material={made.candy} {...shade} />
      {silks.map((shape, i) => <mesh key={i} ref={(mesh) => { curtains.current[i] = mesh; }} geometry={shape} material={made.silk} frustumCulled={false} {...shade} />)}
      {[-1, 1].map((side) => <mesh key={side} geometry={made.sign} material={made.soft} position={[side * (TENT.r + 0.03) * sin(DOOR - 0.06), 0.93, (TENT.r + 0.03) * cos(DOOR - 0.06) + 0.05]} rotation={[0, side * DOOR, 0]} scale={0.36} castShadow />)}
      <mesh geometry={made.sign} material={made.soft} position={[0, WALL + 0.24, EDGE - 0.06]} rotation={[-0.62, 0, 0]} castShadow />
      <group position={[(TENT.r + 0.09) * sin(DOOR + 0.37), 1.22, (TENT.r + 0.09) * cos(DOOR + 0.37)]} rotation={[0, DOOR + 0.37, 0]}><mesh geometry={made.plaque} material={made.soft} castShadow /><mesh geometry={made.hanger} material={made.candy} position={[0, -0.02, 0.05]} /></group>
      <group ref={flag} position={[0, TENT.high + 0.26, 0]}><mesh geometry={made.pennant} material={made.flagged} castShadow /></group>
      <instancedMesh ref={bulbs} args={[made.bulb, made.light, made.lights.length]} />
    </group>
    <mesh geometry={made.rug} material={made.wool} receiveShadow />
    <group {...inside(PI - 0.62, 1.3)}><group rotation={[-0.07, 0, 0]}><mesh geometry={made.mirror} material={made.candy} {...shade} /><mesh geometry={made.glass} material={made.shine} /></group></group>
    <group {...inside(PI + 0.62, 1.28)}><mesh geometry={made.rail} material={made.candy} {...shade} />{made.clothes.map((shape, i) => <group key={i} ref={(one) => { hung.current[i] = one; }} position={[-0.33 + 0.22 * i, 1.29, 0]}><mesh geometry={shape} material={made.soft} rotation={[0, 0.55, 0]} {...shade} /></group>)}</group>
    <mesh geometry={made.pouf} material={made.soft} {...inside(PI, 1.32)} {...shade} />
    <sprite material={made.halo} position={[0, 1.3, 1.7]} scale={[4.4, 3.4, 1]} renderOrder={5} />
  </group>;
}
