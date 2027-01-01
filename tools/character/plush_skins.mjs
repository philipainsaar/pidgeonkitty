// Paints the fur of the seven friends: node tools/character/plush_skins.mjs
//
// The patterns follow the user's six drawings (soft plush animals with puffy stars). Every dot of the fur picture is painted
// for its place on the body in 3D, not for its place in the picture. So a stripe, a ring or a star never breaks where two
// pieces of the picture meet, which is what made the tiger's tail look mashed up.
//
// Cat, bear and tiger have the colours of the drawings; kangaroo, koala and penguin keep the colours they have in the game.
//
// In the picture's alpha: 1 = fur, a little less = shorter fur (around the eyes), down to 0.5 = the top of something smooth that stands out (stars, noses, mouths).
// On velvet (painted after the user's pictures from the front of 2026-12-28) there is also 0.375 = the dark edge of the eyes and 0.15 = a shiny nose.
// The hairs themselves are not in the picture: the game grows them (components/snow360PlushCoat.js), so the pictures of
// bumps (normal maps) are gone. `extras.plush` of a fur material: metres in one unit of its points, `short` for eyelids, `velvet` for the short even
// fur, and `lid`: the colour that the dark edge of the eyes turns into while they close.
//
// Changes only the body and the eyelids in public/models/alien-<friend>-wardrobe.glb. Running it twice gives the same files.
// Before it, for the cat: node tools/character/face_shapes.mjs
// Afterwards: node tools/character/split_friends.mjs
//
//   <friend> ...     only these friends, such as: koala tiger
//   --out <folder>   write somewhere else, to compare first
//   --from <folder>  read the friends from somewhere else
//   --picture        also write the pictures as <friend>.png, to look at
import fs from "node:fs";
import path from "node:path";
import * as THREE from "three";
import { MeshBVH } from "three-mesh-bvh"; // comes with @react-three/drei
import sharp from "sharp"; // comes with Next.js
import { CHARACTERS, REPO, openCharacter } from "./control_rig/glb.mjs";
import { hairRoot } from "../../components/snow360PlushFurs.js";
import { fibreRoot } from "./velvet_fibres.mjs";
import { partsOf } from "./body_parts.mjs";
import { drawingOf, eyesOf } from "./drawing.mjs";
import { BELLY, WOOL_STARS, clearStars, earPlace, heightAt, starEdge } from "./lamb_wool.mjs";

const SIZE = 2048; // pixels
const EDGE = 0.0016; // metres over which one colour turns into the next
const PAD = 10; // pixels that every piece of the picture is made wider, so no edge shows from far away

// ---- small maths ---------------------------------------------------------------------------------------------------

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const step = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const lerp = (a, b, k) => a + (b - a) * k;
const mix = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
const hex = (text) => [1, 3, 5].map((i) => parseInt(text.slice(i, i + 2), 16) / 255);
const toLinear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const toScreen = (c) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);
const V = (x, y, z) => new THREE.Vector3(x, y, z);
/** The larger (smaller) of two distances, with the corner rounded over `k` metres. */
const both = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.max(a, b) + h * h * k / 4; };
const either = (a, b, k) => -both(-a, -b, k);

const hash = (x, y, z) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1440662683); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
/** Soft noise from -1 to 1; `size` metres from one hill to the next. */
function noise(p, size, seed = 0) {
  const x = p.x / size + 100 + seed * 17.3, y = p.y / size + 100, z = p.z / size + 100;
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  const u = step(0, 1, x - ix), v = step(0, 1, y - iy), w = step(0, 1, z - iz);
  const at = (a, b, c) => hash(ix + a, iy + b, iz + c);
  return 2 * lerp(
    lerp(lerp(at(0, 0, 0), at(1, 0, 0), u), lerp(at(0, 1, 0), at(1, 1, 0), u), v),
    lerp(lerp(at(0, 0, 1), at(1, 0, 1), u), lerp(at(0, 1, 1), at(1, 1, 1), u), v), w) - 1;
}

/** Where a colour stands in the drawing -> the colour of the fur that looks like it in the game's lights (three.js ACES). */
const INTO = [[0.59719, 0.35458, 0.04823], [0.076, 0.90834, 0.01566], [0.0284, 0.13383, 0.83777]];
const OUT_OF = [[1.60475, -0.53108, -0.07367], [-0.10208, 1.10813, -0.00605], [-0.00327, -0.07276, 1.07602]];
const times = (m, c) => m.map((row) => row[0] * c[0] + row[1] * c[1] + row[2] * c[2]);
const film = (light) => times(OUT_OF, times(INTO, light.map((c) => c / 0.6)).map((c) => (c * (c + 0.0245786) - 0.000090537) / (c * (0.983729 * c + 0.432951) + 0.238081))).map((c) => toScreen(clamp(c)));
const LIGHT = 1.5; // how much light a white wall gets in the game, seen from the front
let velvet = false, strong = false; // the fur of the friend that is being painted (paint() sets it); strong: its colours stay free of white shine
const plain = (c) => film(c.map((v) => v * LIGHT));
const smooth = (c) => film(c.map((v) => v * (LIGHT + (velvet ? 0.24 : 0))));
/** The same for fur (components/snow360PlushFurs.js): darker between the hairs, lighter at their tips, and some light wanders through. */
const furry = (c) => {
  const white = Math.min(...c);
  if (velvet) {
    const between = c.map((v, i) => 0.95 * v * lerp(1, v, 0.22) * lerp(1, [1, 0.95, 0.9][i], white)), tips = c.map((v, i) => 1.1 * lerp(v, [1, 0.98, 0.86][i], strong ? 0.03 + 0.06 * step(0, 0.16, white) : 0.09));
    return film(c.map((_, i) => (LIGHT + 0.24) * lerp(between[i], tips[i], 0.34)));
  }
  const between = c.map((v, i) => 0.8 * v * lerp(1, v, 0.5) * lerp(1, [1, 0.94, 0.87][i], white)), tips = c.map((v) => (1.14 + 0.1 * white) * lerp(v, 1, 0.03));
  return film(c.map((_, i) => (LIGHT + 0.22) * (between[i] + tips[i]) / 2));
};
const solved = new Map();
/** The colour to paint so that `look` shows `wish` (0 to 1, as seen on the screen). */
function paintFor(wish, look) {
  const key = `${look.name} ${wish}`;
  if (!solved.has(key)) {
    // Some colours of the drawings are brighter than anything the lights can show: then the nearest one it can.
    // The kind of colour counts more than how bright it is.
    const miss = (c) => { const [r, g, b] = look(c).map((v, i) => v - wish[i]); return r * r + g * g + b * b + 3 * (r - g) ** 2 + 3 * (g - b) ** 2; };
    let best = wish.map(toLinear), least = miss(best);
    for (let size = 0.3; size > 0.0004; size *= 0.8) for (let i = 0; i < 3; i++) for (const way of [-1, 1]) {
      const now = best.slice(); now[i] = clamp(now[i] + way * size * Math.max(now[i], 0.05), 0.004, 0.97);
      const far = miss(now); if (far < least) { best = now; least = far; }
    }
    solved.set(key, best.map(toScreen));
  }
  return solved.get(key);
}

// ---- the body ------------------------------------------------------------------------------------------------------

/** The body as triangles in metres (feet on the ground, face to +Z), its parts, and how to find places on it. */
function readBody(file) {
  const { g, acc, dequant, bodyNode } = file;
  const part = g.meshes[bodyNode.mesh].primitives[0];
  const material = g.materials[part.material];
  const toRest = dequant(g, acc, g.skins[bodyNode.skin]);
  const set = material.pbrMetallicRoughness.baseColorTexture.texCoord || 0;
  const local = acc(part.attributes.POSITION), localNormal = acc(part.attributes.NORMAL), uv = acc(part.attributes[`TEXCOORD_${set}`]);
  const index = Uint32Array.from(acc(part.indices)), count = local.length / 3;
  const points = Array.from({ length: count }, (_, i) => V().fromArray(local, 3 * i).applyMatrix4(toRest));
  const normals = points.map((_, i) => V().fromArray(localNormal, 3 * i).transformDirection(toRest));

  const { parts, partOf, place, places, body: largest } = partsOf(points, index);

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(Float32Array.from(points.flatMap((p) => p.toArray())), 3));
  geometry.setIndex(new THREE.BufferAttribute(index.slice(), 1));
  const all = new MeshBVH(geometry, { indirect: true });
  // Without ears, tail and antennas: for places on the head and the back.
  const bare = geometry.clone(), own = [];
  for (let t = 0; t < index.length; t += 3) if (partOf[index[t]] === largest) own.push(index[t], index[t + 1], index[t + 2]);
  bare.setIndex(own);
  const skin = new MeshBVH(bare, { indirect: true });
  const ray = new THREE.Ray();
  const from = (tree, origin, direction) => { ray.origin.copy(origin); ray.direction.copy(direction); return tree.raycastFirst(ray, THREE.DoubleSide)?.point; };
  return {
    part, material, points, normals, uv, index, partOf, parts, place, places, toRest, turn: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().extractRotation(toRest)), geometry, all,
    front: (x, y) => from(skin, V(x, y, 3), V(0, 0, -1)),
    back: (x, y) => from(skin, V(x, y, -3), V(0, 0, 1)),
    side: (s, z, y) => from(skin, V(3 * s, y, z), V(-s, 0, 0)),
    near: (p, tree = skin) => tree.closestPointToPoint(p, {}).point.clone(),
  };
}

/** How far a place on the face is from the drawn outline of the nearest eye (metres, below 0 inside). */
const eyeEdge = (eyes) => (p) => Math.min(...["L", "R"].map((side) => {
  const { x, y, r } = eyes[side], t = (Math.atan2(p.y - y, p.x - x) / (2 * Math.PI) + 1) * r.length, k = Math.floor(t);
  return Math.hypot(p.x - x, p.y - y) - lerp(r[k % r.length], r[(k + 1) % r.length], t - k);
}));

/** How far a place on the face is from the rim of the nearest eye, seen from the front (metres, below 0 behind the eye). */
function aroundEyes({ g, acc, dequant }) {
  const node = g.nodes.find((one) => one.name === "Eyelids"), at = acc(g.meshes[node.mesh].primitives[0].attributes.POSITION), toRest = dequant(g, acc, g.skins[node.skin]);
  const points = Array.from({ length: at.length / 3 }, (_, i) => V().fromArray(at, 3 * i).applyMatrix4(toRest)), WAYS = 48;
  const eyes = [-1, 1].map((s) => {
    const box = new THREE.Box3().setFromPoints(points.filter((p) => Math.sign(p.x) === s)), middle = box.getCenter(V()), far = new Float64Array(WAYS);
    for (const p of points) if (Math.sign(p.x) === s) { const k = Math.round((Math.atan2(p.y - middle.y, p.x - middle.x) / (2 * Math.PI) + 1) * WAYS) % WAYS; far[k] = Math.max(far[k], Math.hypot(p.x - middle.x, p.y - middle.y)); }
    for (let k = 0; k < WAYS; k++) if (!far[k]) { let a = 1, b = 1; while (!far[(k - a + WAYS) % WAYS]) a++; while (!far[(k + b) % WAYS]) b++; far[k] = Math.max(far[(k - a + WAYS) % WAYS], far[(k + b) % WAYS]); }
    return { middle, far };
  });
  return (p) => Math.min(...eyes.map(({ middle, far }) => {
    const turn = (Math.atan2(p.y - middle.y, p.x - middle.x) / (2 * Math.PI) + 1) * WAYS, k = Math.floor(turn);
    return Math.hypot(p.x - middle.x, p.y - middle.y) - lerp(far[k % WAYS], far[(k + 1) % WAYS], turn - k);
  }));
}

/** How open the sky is above every point (0 to 1), for soft shade in the folds. Only what is close counts: arms and legs move. */
function shade({ points, normals, all, place, places }) {
  const RAYS = 48, FAR = 0.16;
  const open = new Float64Array(places).fill(-1), ray = new THREE.Ray(), t = V(), b = V();
  points.forEach((p, i) => {
    if (open[place[i]] >= 0) return;
    const n = normals[i];
    t.set(Math.abs(n.y) < 0.9 ? 0 : 1, Math.abs(n.y) < 0.9 ? 1 : 0, 0).cross(n).normalize(); b.crossVectors(n, t);
    let sum = 0;
    for (let k = 0; k < RAYS; k++) {
      const r = Math.sqrt((k + 0.5) / RAYS), a = k * 2.399963;
      ray.direction.set(0, 0, 0).addScaledVector(t, r * Math.cos(a)).addScaledVector(b, r * Math.sin(a)).addScaledVector(n, Math.sqrt(1 - r * r)).normalize();
      ray.origin.copy(p).addScaledVector(n, 0.003);
      const hit = all.raycastFirst(ray, THREE.DoubleSide, 0, FAR);
      sum += hit ? (hit.distance / FAR) ** 1.5 : 1;
    }
    open[place[i]] = sum / RAYS;
  });
  // Around the eyes there is no shade: closing lids and the fur beside them have one colour.
  return points.map((p, i) => lerp(1, open[place[i]], p.z > 0.2 ? step(0.13, 0.19, Math.hypot(Math.abs(p.x) - 0.235, p.y - 1.01)) : 1));
}

/** The middle line of the tail from the body to its tip: at(p) = metres along it. */
function tailLine({ partOf, parts, points, index, place, places }) {
  const tail = parts.find((one) => one.name === "tail");
  if (!tail) return null;
  const next = Array.from({ length: places }, () => new Map()), at = [];
  for (const i of tail.list) at[place[i]] = points[i];
  for (let t = 0; t < index.length; t += 3) if (partOf[index[t]] === tail) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) { const [m, n] = [place[index[t + a]], place[index[t + b]]], d = at[m].distanceTo(at[n]); next[m].set(n, d); next[n].set(m, d); }
  // How far each point is from the root of the tail, walking over its skin.
  const members = [...new Set(tail.list.map((i) => place[i]))], far = new Float64Array(places).fill(Infinity);
  const first = Math.max(...members.map((m) => at[m].z));
  let edge = members.filter((m) => at[m].z > first - 0.03);
  for (const m of edge) far[m] = first - at[m].z;
  while (edge.length) { const later = new Set(); for (const m of edge) for (const [n, d] of next[m]) if (far[m] + d < far[n] - 1e-9) { far[n] = far[m] + d; later.add(n); } edge = [...later]; }
  const most = Math.max(...members.map((m) => far[m])), RINGS = 24;
  let line = Array.from({ length: RINGS }, (_, k) => { const ring = members.filter((m) => Math.abs(far[m] - (k + 0.5) / RINGS * most) < most / RINGS); return ring.reduce((sum, m) => sum.add(at[m]), V(0, 0, 0)).divideScalar(ring.length); });
  for (let k = 0; k < 3; k++) line = line.map((p, i) => (i && i < line.length - 1 ? p.clone().multiplyScalar(2).add(line[i - 1]).add(line[i + 1]).divideScalar(4) : p));
  const reach = (a, b) => b.clone().add(b.clone().sub(a).normalize().multiplyScalar(0.12));
  line = [reach(line[1], line[0]), ...line, reach(line.at(-2), line.at(-1))];
  const along = [0]; for (let k = 1; k < line.length; k++) along.push(along[k - 1] + line[k].distanceTo(line[k - 1]));
  const place3 = (p) => {
    let best = Infinity, s = 0; const d = V(), e = V();
    for (let k = 1; k < line.length; k++) { d.subVectors(line[k], line[k - 1]); const f = clamp(e.subVectors(p, line[k - 1]).dot(d) / d.lengthSq()); const away = e.addScaledVector(d, -f).lengthSq(); if (away < best) { best = away; s = lerp(along[k - 1], along[k], f); } }
    return s;
  };
  const s = []; for (const m of members) s[m] = place3(at[m]);
  for (let k = 0; k < 12; k++) for (const m of members) { let sum = s[m]; for (const n of next[m].keys()) sum += s[n]; s[m] = sum / (next[m].size + 1); }
  return { place: place3, at: (i) => s[place[i]] ?? 0, tip: Math.max(...members.map((m) => s[m])) };
}

// ---- brushes: each gives a distance in metres, below 0 inside ------------------------------------------------------

const cover = (d, soft = EDGE) => 1 - step(-soft, soft, d);
/** Fur has no knife-sharp edges: this makes a line a little uneven, by whole tufts. */
const tufts = (p, much = 1) => much * (velvet ? 0.0009 * noise(p, 0.004, 1) + 0.0007 * noise(p, 0.013, 2) : 0.0011 * noise(p, 0.005, 1) + 0.0016 * noise(p, 0.013, 2));
const oval = (x, y, cx, cy, rx, ry, turn = 0) => {
  let a = x - cx, b = y - cy;
  if (turn) { const c = Math.cos(turn), s = Math.sin(turn); [a, b] = [a * c + b * s, b * c - a * s]; }
  const k = Math.hypot(a / rx, b / ry), slope = Math.hypot(a / rx ** 2, b / ry ** 2);
  return slope < 1e-6 ? -Math.min(rx, ry) : k * (k - 1) / slope;
};
function insidePolygon(x, y, corners) {
  let d = Infinity, inside = false;
  corners.forEach(([ax, ay], i) => {
    const [bx, by] = corners[(i + 1) % corners.length], ex = bx - ax, ey = by - ay, f = clamp(((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey));
    d = Math.min(d, Math.hypot(x - ax - f * ex, y - ay - f * ey));
    if ((ay > y) !== (by > y) && x < ex * (y - ay) / ey + ax) inside = !inside;
  });
  return inside ? -d : d;
}
/** A puffy star outline, `r` metres from its middle to a tip. */
function star(spot, normal, r, turn = 0) {
  const n = normal.clone().normalize(), up = V(0, 1, 0).addScaledVector(n, -n.y).normalize(), right = V().crossVectors(up, n);
  const round = (velvet ? 0.11 : 0.2) * r, half = velvet ? 0.004 + 0.062 * r : Math.max(0.0072, 0.115 * r); // on velvet: as slim as in the pictures from the front
  const corners = Array.from({ length: 10 }, (_, k) => { const a = Math.PI * (0.5 + k / 5) + turn, far = k % 2 ? (velvet ? 0.42 * r : 0.5 * r - round * 0.4) : r - round - half; return [far * Math.cos(a), far * Math.sin(a)]; });
  const d = V();
  return { spot, reach: r * 1.3, half, away: (p, q) => { d.subVectors(p, spot); if (d.lengthSq() > (1.3 * r) ** 2 || q.dot(n) < 0.15) return Infinity; return Math.abs(insidePolygon(d.dot(right), d.dot(up), corners) - round) - half; } };
}
/** A stripe over the skin through `spots`, as wide as `widths` says at each of them (half widths, metres). */
function stripe(near, spots, widths) {
  const curve = new THREE.CatmullRomCurve3(spots, false, "centripetal"), N = 22;
  const line = Array.from({ length: N + 1 }, (_, k) => near(curve.getPoint(k / N)));
  const wide = line.map((_, k) => { const f = k / N * (widths.length - 1), i = Math.min(widths.length - 2, Math.floor(f)); return lerp(widths[i], widths[i + 1], step(0, 1, f - i)); });
  const ball = new THREE.Sphere().setFromPoints(line); ball.radius += Math.max(...widths) + 0.02;
  const d = V(), e = V();
  return (p) => {
    if (!ball.containsPoint(p)) return Infinity;
    let best = Infinity;
    for (let k = 0; k < N; k++) { d.subVectors(line[k + 1], line[k]); const f = clamp(e.subVectors(p, line[k]).dot(d) / (d.lengthSq() || 1)); best = Math.min(best, e.addScaledVector(d, -f).length() - lerp(wide[k], wide[k + 1], f)); }
    return best;
  };
}
/** Shorter fur right beside a star, a nose or a mouth, so that no hair lies over it. */
const SHORT = 0.16;
const alongHair = () => (velvet ? 0.45 : 0.75); // how far patterns run out along the hairs
const short = (d, clear = 0.003) => SHORT * (1 - step(clear, clear + 0.011, d));
/** The smile: a short line under the nose and two round corners. In the picture of the face from the front. On a round snout the fur stays short further out (clear, metres), or hairs hide its corners from the side. */
function smile({ top, fork, low, end, x: [middle, wide], half }) {
  const line = [[0, top], [0, fork]]; // heights, or in a drawing how far down
  for (let k = 1; k <= 14; k++) { const x = wide * k / 14; line.push([x, x < middle ? low + (fork - low) * ((middle - x) / middle) ** 2.4 : low + (end - low) * ((x - middle) / (wide - middle)) ** 2]); }
  return (x, y) => {
    let best = Infinity;
    for (let k = 1; k < line.length; k++) { const [ax, ay] = line[k - 1], ex = line[k][0] - ax, ey = line[k][1] - ay, f = clamp(((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey)); best = Math.min(best, Math.hypot(x - ax - f * ex, y - ay - f * ey)); }
    return best - half;
  };
}

// ---- the seven friends ---------------------------------------------------------------------------------------------

/** Stars of the friends whose ears and tails are parts of their own: [x, y, size, turn] from the front and from the back. */
const STARS = {
  front: [[0, 1.21, 0.09], [-0.2, 0.6, 0.057, 0.1], [0.2, 0.6, 0.057, -0.1], [-0.252, 0.445, 0.04], [0.252, 0.445, 0.04], [-0.27, 0.255, 0.054, 0.05], [0.27, 0.255, 0.054, -0.05], [-0.225, 0.122, 0.047, -0.05], [0.225, 0.122, 0.047, 0.05]],
  back: [],
};
const SKY_STARS = { // kangaroo, koala, penguin
  front: [[0, 1.262, 0.09], ...STARS.front.slice(1)],
  back: [[-0.12, 1.112, 0.055, 0.1], [0.165, 0.56, 0.043, -0.1], [-0.185, 0.42, 0.045, -0.1], [0.21, 0.2, 0.04, 0.12]],
};
const HONEY_STARS = { // cat, bear
  front: [[0, 1.185, 0.085], [-0.205, 0.635, 0.05, 0.1], [0.205, 0.635, 0.05, -0.1], [-0.272, 0.415, 0.036], [0.272, 0.415, 0.036], [-0.305, 0.228, 0.05, 0.04], [0.305, 0.228, 0.05, -0.04], [-0.187, 0.232, 0.04], [0.187, 0.232, 0.04], [-0.235, 0.098, 0.047], [0.235, 0.098, 0.047]],
  back: [[0, 1.13, 0.058], [-0.115, 0.455, 0.045], [0.115, 0.455, 0.045], [-0.15, 0.205, 0.034], [0.15, 0.205, 0.034]],
};

const DRAWN_STARS = { // cat: every star where it is in the pictures from the front
  front: [[0.004, 1.204, 0.1], [0.262, 0.645, 0.0565, 0.09], [-0.26, 0.642, 0.0565, -0.05], [0.26, 0.461, 0.04, 0.02], [-0.25, 0.46, 0.041, -0.01], [-0.3, 0.285, 0.0585, -0.08], [0.202, 0.289, 0.0467, 0.02], [-0.182, 0.281, 0.0436, 0], [0.306, 0.252, 0.0559, 0.06], [-0.23, 0.139, 0.0502, 0.15], [0.244, 0.137, 0.0481, -0.11]],
  back: [...HONEY_STARS.back.slice(0, 3), [-0.19, 0.135, 0.036, 0.1], [0.19, 0.135, 0.036, -0.1]],
};
const PAW = [0.527, 0.478, 0.217, 0.062]; // middle and size of the paw pads, a round print on the front of the paws

// face: from the drawing (drawing.mjs). star: how far down, and its size; blush and muzzle: across, down, size; smile: how far
// down its line starts, forks, is lowest and ends, how far across it is lowest and ends, half its width. The cat's was measured on the model.
// rim: the dark edge of the eyes
const FRIENDS = {
  bear: {
    velvet: true, fur: ["#dd9040", "#e69b4b"], white: "#fddfb6", hand: "#fedcaa", star: "#ffdf9c", blush: "#fba29a", nose: "#f694a2", mouth: "#5d2a14", pad: PAW, rim: "#2e140b",
    stars: HONEY_STARS, belly: [0.485, 0.168, 0.233],
    face: { star: [-0.455, 0.2], blush: [0.67, 0.27, 0.125], muzzle: [0.225, 0.305, 0.23], smile: { top: 0.16, fork: 0.215, low: 0.268, end: 0.23, x: [0.075, 0.137], half: 0.0115 } },
  },
  cat: { // middle: of the smile
    velvet: true, fur: ["#d0d07c", "#dbdc90"], white: "#f3dfc4", ear: "#f0debf", hand: "#fbe6b0", star: "#ffe6a2", blush: "#f2a29a", nose: "#f4a2b4", mouth: "#5d2a14", pad: [0.527, 0.478, 0.217, 0.058],
    stars: DRAWN_STARS, belly: [0.45, 0.16, 0.217], blushAt: [0.3, 0.888, 0.066], rim: "#472216", middle: 0.004,
    smile: { top: 0.91, fork: 0.897, low: 0.8726, end: 0.887, x: [0.04, 0.069], half: 0.0047 },
  },
  tiger: {
    velvet: true, fur: ["#fdbd4e", "#fed26c"], dark: "#ea6b20", deep: "#fcaa40", white: "#fcecd9", hand: "#fcecd9", star: "#fff3a6", blush: "#fd9ccd", nose: "#f090b8", mouth: "#5a1c10", pink: "#fcacc0", pad: PAW, rim: "#2e140b",
    stars: STARS, belly: [0.46, 0.188, 0.222],
    face: { star: [-0.515, 0.18], blush: [0.655, 0.325, 0.13], smile: { top: 0.19, fork: 0.262, low: 0.315, end: 0.258, x: [0.092, 0.166], half: 0.0125 } },
  },
  kangaroo: { // the fur, belly, star and nose colours are those of the picture it had
    velvet: true, own: true, fur: ["#ffe28a", "#fedb90", "#fdedb0"], white: "#fffaf0", hand: "#fffaf0", star: "#f2ae5c", blush: "#f896bd", nose: "#5f4368", mouth: "#5a2d1c", pink: "#f499c0", pad: PAW, rim: "#2e140b",
    stars: SKY_STARS, belly: [0.4, 0.174, 0.234],
    face: { star: [-0.5, 0.19], blush: [0.69, 0.28, 0.145], smile: { top: 0.22, fork: 0.285, low: 0.325, end: 0.276, x: [0.09, 0.172], half: 0.0115 } },
    tailStars: [[1, 0.36, 0.045, 0.2], [1, 0.62, 0.05, -0.2], [-1, 0.36, 0.045, -0.2], [-1, 0.62, 0.05, 0.2]],
  },
  koala: {
    velvet: true, own: true, fur: ["#eeebfa", "#e6f2fe", "#f6ebf6"], white: "#fffaf3", hand: "#fff2e0", star: "#e8c878", blush: "#fbaacb", nose: "#38333a", mouth: "#5a2d2c", pink: "#f6b9d0", pad: PAW, rim: "#2e140b",
    stars: SKY_STARS, belly: [0.4, 0.174, 0.234],
    face: { star: [-0.555, 0.18], blush: [0.69, 0.29, 0.145], smile: { top: 0.25, fork: 0.302, low: 0.347, end: 0.285, x: [0.095, 0.18], half: 0.0125 } },
  },
  penguin: {
    velvet: true, own: true, fur: ["#96c9ef", "#9fcff2"], white: "#fbedd0", hand: "#fbedd0", star: "#f8d860", blush: "#f8a6a4", beak: "#f8d04e", foot: "#f9d75c", mouth: "#b9812a", rim: "#2e140b",
    stars: { ...SKY_STARS, front: [...SKY_STARS.front.slice(0, 5), [-0.284, 0.305, 0.052, 0.05], [0.284, 0.305, 0.052, -0.05], [-0.222, 0.185, 0.045, -0.05], [0.222, 0.185, 0.045, 0.05]] }, belly: [0.395, 0.196, 0.23],
    face: { star: [-0.7, 0.22], blush: [0.69, 0.29, 0.13] },
  },
};

const LAMB_LOOKS = {
  milk: { fur: ["#fff0dc", "#fff5e6"], wool: "#fff6ec", fold: "#fbeee0", short: "#fff3e6", white: "#fff5e8", hand: "#fff5e8", pink: "#fbb9c6", blush: "#f99ab0", nose: "#ee7f9c", mouth: "#7c3a38", star: "#ffd978" },
  vanilla: { fur: ["#fde6cc", "#feedd8"], wool: "#fff6ec", fold: "#fbecdc", short: "#fff1e2", white: "#fff6ea", hand: "#fff6ea", pink: "#fbb9c6", blush: "#f9979f", nose: "#ee7f9c", mouth: "#7c3a38", star: "#ffd772" },
  strawberry: { fur: ["#fff0e2", "#fff4e9"], wool: "#fcc6d2", fold: "#f59db4", short: "#fbc0cd", white: "#fff6ee", hand: "#fff6ee", pink: "#fbb9c6", blush: "#f99ab0", nose: "#ee7f9c", mouth: "#7c3a38", star: "#ffe08f" },
  lavender: { fur: ["#fdeee6", "#fff3ec"], wool: "#dccdf6", fold: "#bfa6e6", short: "#d8c8f4", white: "#fff6ee", hand: "#fff6ee", pink: "#f9bcd2", blush: "#f9a3bd", nose: "#e68ab0", mouth: "#6b3a52", star: "#ffe08f" },
  cocoa: { fur: ["#b98468", "#c59075"], wool: "#fff2e0", fold: "#f3d8bd", short: "#fff0dc", white: "#fbe3cb", hand: "#fbe3cb", pink: "#f4aeb0", blush: "#f08f92", nose: "#f2a3ae", mouth: "#4a2418", star: "#ffe08f" },
  cream: { fur: ["#fbd3cb", "#fcdcd4"], wool: "#fff4ea", fold: "#fbe9de", short: "#fff0e6", white: "#ffeee7", hand: "#ffeee7", pink: "#fbb9c6", blush: "#f98fa6", nose: "#ee7f9c", mouth: "#7c3a38", star: "#ffe08f" },
};
FRIENDS.lamb = {
  velvet: true, pad: PAW, rim: "#2e140b", ...LAMB_LOOKS[process.env.LOOK ?? "milk"],
  stars: { front: [[0, 1.19, 0.08], [-0.235, 0.1, 0.045, -0.05], [0.235, 0.1, 0.045, 0.05], ...WOOL_STARS.front], back: WOOL_STARS.back }, belly: [BELLY[1], BELLY[2], BELLY[3]],
  face: { star: [-0.43, 0.165], blush: [0.66, 0.28, 0.125], smile: { top: 0.16, fork: 0.215, low: 0.268, end: 0.23, x: [0.075, 0.137], half: 0.0115 } },
};

/** Everything on one friend: look(place, direction, part) = { colour, bump }. */
function painter(friend, body) {
  const set = FRIENDS[friend];
  // Colours of the drawings are what one should see; "own" colours are those of the old picture, seen in the game's lights.
  const colour = (text, look) => text && paintFor(set.own ? plain(hex(text).map(toLinear)) : hex(text), look);
  const tint = Object.fromEntries(["white", "ear", "hand", "blush", "pink", "dark", "deep", "foot", "wool", "fold", "short"].map((name) => [name, colour(set[name], furry)]));
  for (const name of ["star", "nose", "mouth", "beak", "rim", ...(friend === "cat" ? ["hand"] : [])]) tint[name] = colour(set[name], smooth);
  const fur = set.fur.map((text) => colour(text, furry));
  const { front, back, side, near, points, normals, partOf } = body;
  const direction = (spot) => { let best = Infinity, n = null; points.forEach((p, i) => { const d = p.distanceToSquared(spot); if (d < best) { best = d; n = i; } }); return normals[n]; };

  const stars = [];
  const { drawing } = body, metres = drawing.unit; // of one eye distance
  for (const [x, y, r, turn] of set.face ? set.stars.front.slice(1) : set.stars.front) { const spot = front(x, y); stars.push({ on: "body", ...star(spot, V(0, 0, velvet ? 0.6 : 0.9).add(direction(spot)), r, turn) }); } // turned a little to the front, so they look round from there
  for (const [x, y, r, turn] of set.stars.back) { const spot = back(x, y); stars.push({ on: "body", ...star(spot, direction(spot), r, turn) }); }
  const tail = tailLine(body);
  for (const [way, share, r, turn] of set.tailStars || []) {
    const goal = share * tail.tip; let best = -Infinity, at = 0;
    points.forEach((_, i) => { if (partOf[i].name !== "tail" || Math.abs(tail.at(i) - goal) > 0.02) return; const facing = way * normals[i].x + 0.35 * normals[i].y; if (facing > best) { best = facing; at = i; } });
    stars.push({ on: "tail", ...star(points[at], normals[at], r, turn) });
  }
  const spots = points.filter((_, i) => partOf[i].name === "nose"), nose = spots.length ? { spots, box: new THREE.Box3().setFromPoints(spots) } : null;
  const cheeks = set.face ? [] : [-1, 1].map((s) => front(s * set.blushAt[0], set.blushAt[1]));
  const lips = set.smile && smile(set.smile), drawnLips = set.face?.smile && smile(set.face.smile);
  const brow = set.face && star(V(0, 0, 0), V(0, 0, 1), set.face.star[1] * metres), browAt = V(0, 0, 0);

  // The fur itself: soft clouds of its own two or three colours.
  const coat = (p) => {
    const cloud = noise(p, 0.34, 5) + 0.4 * noise(p, 0.15, 6), base = mix(fur[0], fur[1], step(-0.35, 0.55, cloud));
    if (velvet) { const nap = 0.6 * noise(p, 0.022, 11) + 0.5 * noise(p, 0.05, 12) + 0.35 * noise(p, 0.011, 13); return base.map((v) => v * (1 + 0.05 * nap)); } // the pile lies a little differently from place to place
    if (!fur[2]) return base;
    const calm = p.z > 0.1 ? 0.35 + 0.65 * step(0.03, 0.14, body.eyes(p)) : 1; // even around the eyes, so closing lids are too
    return mix(base, fur[2], calm * step(0.05, 0.7, noise(p, 0.4, 9) + 0.3 * noise(p, 0.17, 10)));
  };

  const stripes = [];
  if (friend === "tiger") {
    const add = (spots, widths) => stripes.push(stripe((p) => near(p), spots, widths.map((w) => (w > 0.012 ? 1.25 * w : w))));
    add([back(0, 1.36), front(0, 1.39), front(0, 1.318)], [0.01, 0.0401, 0.0075]);
    for (const s of [-1, 1]) {
      const F = (x, y) => front(s * x, y), K = (x, y) => back(s * x, y), S = (z, y) => side(s, z, y), P = (x, y, z) => near(V(s * x, y, z));
      add([F(0.2, 1.34), F(0.145, 1.322), F(0.092, 1.285)], [0.01, 0.0224, 0.0075]);
      add([F(0.3, 1.27), F(0.225, 1.262), F(0.135, 1.225)], [0.01, 0.0224, 0.0075]);
      add([F(0.34, 1.14), F(0.283, 1.183), F(0.2, 1.172)], [0.0075, 0.0207, 0.0075]);
      add([S(-0.1, 1.09), S(0.07, 1.075), S(0.29, 1.052)], [0.0075, 0.0271, 0.0075]);
      add([S(-0.1, 0.985), S(0.07, 0.985), S(0.285, 0.985)], [0.0075, 0.0271, 0.0075]);
      add([S(-0.07, 0.868), S(0.09, 0.882), S(0.265, 0.92)], [0.0075, 0.0271, 0.0075]);
      add([K(0.3, 1.215), K(0.19, 1.2), K(0.07, 1.165)], [0.0075, 0.0271, 0.0075]);
      add([K(0.33, 1.06), K(0.2, 1.05), K(0.07, 1.02)], [0.0075, 0.0295, 0.0075]);
      add([K(0.31, 0.915), K(0.19, 0.9), K(0.07, 0.875)], [0.0075, 0.0271, 0.0075]);
      add([K(0.25, 0.625), K(0.16, 0.615), K(0.05, 0.595)], [0.0075, 0.0236, 0.0075]);
      add([K(0.3, 0.51), K(0.18, 0.5), K(0.05, 0.485)], [0.0075, 0.0248, 0.0075]);
      add([P(0.33, 0.4, 0.17), P(0.36, 0.395, 0.03), P(0.27, 0.385, -0.13), P(0.14, 0.375, -0.24)], [0.0075, 0.0236, 0.026, 0.0075]);
      add([P(0.27, 0.318, 0.27), P(0.35, 0.312, 0.15), P(0.37, 0.3, 0.0), P(0.26, 0.285, -0.15), P(0.13, 0.275, -0.24)], [0.0075, 0.0236, 0.0271, 0.0236, 0.0075]);
      add([P(0.27, 0.212, 0.26), P(0.35, 0.212, 0.14), P(0.36, 0.205, 0.0), P(0.24, 0.195, -0.14), P(0.1, 0.19, -0.2)], [0.0075, 0.0236, 0.0271, 0.0236, 0.0075]);
      add([P(0.26, 0.112, 0.24), P(0.33, 0.115, 0.13), P(0.32, 0.112, 0.0), P(0.2, 0.108, -0.1), P(0.08, 0.105, -0.06)], [0.0075, 0.0224, 0.026, 0.0212, 0.0075]);
      const from = V(s * 0.35, 0.605, 0.085), to = V(s * 0.52, 0.49, 0.135), axis = to.clone().sub(from).normalize(), top = V(0, 1, 0).addScaledVector(axis, -axis.y).normalize(), fore = V().crossVectors(axis, top).multiplyScalar(-s);
      for (const [t, w] of [[0.1, 0.024], [0.6, 0.02]]) add([-1.75, -0.9, 0, 0.9, 1.75].map((a) => near(from.clone().lerp(to, t).addScaledVector(top, 0.16 * Math.cos(a)).addScaledVector(fore, 0.16 * Math.sin(a)))), [0.006, w, w * 1.15, w, 0.006]);
    }
  }

  /** Tail of the tiger: a white tip, then even rings. */
  const rings = (s) => {
    const WHITE = 0.21, DARK = 0.082, LIGHT_RING = 0.074, down = tail.tip - s - WHITE;
    if (down < 0) return { white: down, dark: Infinity };
    const at = down % (DARK + LIGHT_RING), number = Math.floor(down / (DARK + LIGHT_RING));
    return { white: down, dark: number > 4 ? Infinity : Math.max(-at, at - DARK) };
  };

  // Every hair has the colour of the place it grows from.
  const toOwn = body.toRest.clone().invert(), unit = V().setFromMatrixScale(body.toRest).x, own = V(), way = V();
  const rooted = (p, n) => {
    own.copy(p).applyMatrix4(toOwn).multiplyScalar(unit); way.copy(n).transformDirection(toOwn);
    return V(...(velvet ? fibreRoot : hairRoot)(...own.toArray(), ...way.toArray())).applyQuaternion(body.turn).multiplyScalar(alongHair()).add(p);
  };

  const look = (spot, n, part, along) => {
    const p = part.name === "nose" || part.name === "foot" ? spot : rooted(spot, n), x = Math.abs(p.x), rag = tufts(p);
    let c = coat(p), bump = 0;
    const lay = (paint, k) => { if (k > 0) c = mix(c, paint, k); };

    const wool = tint.wool && part.name === "body" ? heightAt(body.puffs, p, n) : null;
    if (part.name === "ear" && friend === "lamb") {
      const [s, t] = earPlace(p), inner = (Math.hypot(t / 0.66, (s - 0.46) / 0.4) - 1) * 0.06;
      lay(tint.pink, step(-0.05, 0.25, n.z) * cover(inner + 1.4 * rag, 0.006));
      return { colour: c, bump };
    }
    if (part.name === "ear") {
      const u = (x - Math.abs(part.middle.x)), v = p.y - part.middle.y, ahead = step(-0.1, 0.12, n.z), long = 3 * rag;
      if (friend === "bear") lay(tint.white, ahead * cover(oval(x, p.y, 0.323, 1.3, 0.095, 0.102) + rag, 0.003));
      if (friend === "tiger") {
        const turn = Math.atan2(v, u), wide = Math.hypot(u / part.size.x, v / part.size.y) * 2;
        c = mix(tint.deep, c, 0.35);
        lay(tint.dark, cover((Math.abs(turn - 1.08) - 1.42) * 0.17 + 1.4 * rag, 0.004) * (n.z > 0 ? 1 : cover(0.17 * (0.8 - wide) + 1.4 * rag, 0.004)));
        const inner = oval(x, p.y, 0.342, 1.36, 0.128, 0.142) + 1.3 * rag;
        lay(tint.white, ahead * cover(inner, 0.003));
        lay(tint.pink, ahead * cover(oval(x, p.y, 0.322, 1.337, 0.08, 0.09) + 1.3 * rag, 0.006));
      }
      if (friend === "kangaroo") {
        lay(tint.white, ahead * cover(oval(x, p.y, 0.418, 1.545, 0.128, 0.283, -0.33) + long, 0.006));
        lay(tint.pink, ahead * cover(oval(x, p.y, 0.438, 1.552, 0.083, 0.232, -0.33) + long, 0.009));
      }
      if (friend === "koala") {
        const around = Math.atan2(v, u), locks = 0.012 * Math.abs(Math.sin(around * 13 + 2 * noise(p, 0.12, 3))) + long;
        lay(tint.pink, ahead * cover(oval(x, p.y, 0.505, 1.27, 0.2, 0.225) + locks, 0.01));
        lay(tint.white, ahead * cover(oval(x, p.y, 0.445, 1.255, 0.142, 0.158) + locks, 0.01));
      }
      return { colour: c, bump };
    }
    if (part.name === "nose") {
      if (friend === "cat") return { colour: mix(tint.nose, [1, 0.93, 0.93], 0.3 * step(0.948, 0.928, p.y)), bump: 1.7 }; // a little light from the fur below it, and shiny
      const [tx, ty] = drawing.at(p), wide = Math.abs(tx), dark = (c, k) => c.map((v) => v * (1 - k));
      if (friend === "penguin") {
        const line = Math.abs(ty - lerp(0.2, 0.172, Math.min(1, (tx / 0.18) ** 2))) - 0.004;
        return { colour: mix(mix(tint.beak, tint.mouth, 0.1 * step(0.2, 0.27, ty)), tint.mouth, 0.8 * cover(line, 0.005)), bump: 0.76 };
      }
      const hole = { tiger: [0.062, 0.168, 0.021, 0.011], kangaroo: [0.076, 0.178, 0.025, 0.013], koala: [0.094, 0.214, 0.029, 0.015] }[friend]; // nostrils
      let c = mix(tint.nose, [1, 0.95, 0.96], (friend === "bear" || friend === "tiger" ? 0.16 : 0.07) * (friend === "koala" ? step(0.2, -0.12, ty + 0.2 * wide) : step(0.13, 0.07, ty + 0.4 * wide)));
      if (hole) c = dark(c, (friend === "tiger" ? 0.32 : 0.55) * cover(oval(wide, ty, ...hole, -0.45), 0.008));
      return { colour: c, bump: friend === "koala" ? 0.76 : 1.7 };
    }
    if (part.name === "foot") return { colour: tint.foot, bump: SHORT };
    if (part.name === "antenna") return { colour: tint.deep ? mix(tint.deep, c, 0.3) : c, bump };
    if (part.name === "tail" && friend === "tiger") {
      const { white, dark } = rings(along + tail.place(p) - tail.place(spot) + 1.5 * rag);
      lay(tint.dark, cover(dark, 0.0025));
      lay(tint.white, cover(white, 0.003));
      return { colour: c, bump };
    }

    if (part.name === "body") {
      if (spot.z > 0.15) bump = SHORT * (1 - step(0.002, 0.017, body.eyes(spot)));
      if (nose && nose.box.distanceToPoint(spot) < 0.03) { const d = Math.sqrt(Math.min(...nose.spots.map((one) => one.distanceToSquared(spot)))) - 0.006; bump = Math.max(bump, short(d + 0.001)); }
      const ahead = n.z > 0.05;
      if (friend === "tiger" && p.y > 0.7) {
        // Warmer in the middle of the face, and the white of the muzzle around it.
        const away = Math.atan2(x, p.z + 0.02) * 0.43;
        lay(tint.deep, 0.45 * step(0.2, 0.0, away) * step(0.9, 1.02, p.y));
        const line = [[0, 0.984], [0.05, 0.976], [0.12, 0.95], [0.2, 0.938], [0.3, 0.944], [0.42, 0.955], [0.55, 0.955], [1.5, 0.955]];
        const k = line.findIndex(([at]) => at > away), top = lerp(line[k - 1][1], line[k][1], step(0, 1, (away - line[k - 1][0]) / (line[k][0] - line[k - 1][0])));
        lay(tint.white, cover(both(both(p.y - top, away - 0.565, 0.13), 0.742 - p.y, 0.02) + 1.6 * rag, 0.0035));
      }
      const seen = set.face && ahead && p.y > 0.7 ? drawing.at(p) : null, far = (d) => d * metres; // its place in the drawing
      if (friend === "penguin" && seen) {
        const [tx, ty] = [Math.abs(seen[0]), seen[1]], round = 1.02 * Math.asin(Math.min(1, tx / 1.02)); // measured along the round cheeks, so it is a soft curve from the side too
        const heart = either(oval(round, ty, 0.49, 0.06, 0.66, 0.55), oval(round, ty, 0, 0.205, 1.15, 0.415), 0.09);
        lay(tint.white, cover(both(far(heart), 0.742 - p.y, 0.01) + rag, 0.003)); // down to the chin, not on the neck
      }
      const [low, wide, high] = set.belly;
      if (ahead && p.z > 0 && p.y < 0.74) lay(tint.white, cover(oval(p.x, p.y, 0, low, wide, high) + rag, 0.003)); // the round tails also face forwards, behind the body
      if (set.pad && x > 0.36 && p.y < 0.72) { // the paw pad: a round print on the front of each paw, the fur goes all around it
        const d = Math.hypot(x - set.pad[0], spot.y - set.pad[1], spot.z - set.pad[2]) - set.pad[3];
        lay(tint.hand, cover(d));
        if (friend === "cat") bump = Math.max(bump, short(d), d < 0 ? 1.5 * Math.sqrt(clamp(-d / set.pad[3] * 1.6)) : 0); // on the others it is fur
      } else if (x > 0.36 && p.y > 0.38 && p.y < 0.72) {
        lay(tint.hand, cover(both((p.y - 0.585) + 0.36 * (x - 0.33) - 0.35 * (p.z - 0.1), 0.385 - x, 0.05) + rag, 0.003) * step(-0.25, 0.05, n.z + 0.5 * Math.max(0, -n.y)));
      }
      if (friend === "cat" && p.y > 1.15) { // the inner ears: a soft edge, a little shade towards it, and more where they go down behind the head
        const d = insidePolygon(x, p.y, [[0.351, 1.38], [0.366, 1.205], [0.228, 1.303]]) - 0.015 + 1.7 * rag, behind = 0.69 * (x - 0.26) + 0.73 * (p.y - 1.3);
        const nap = 0.6 * noise(p, 0.02, 14) + 0.4 * noise(p, 0.009, 15), shade = (1 + 0.035 * nap) * (1 - 0.05 * step(-0.03, 0.004, d)) * (1 - 0.07 * (1 - step(-0.004, 0.06, behind)));
        lay(tint.ear.map((v) => v * shade), step(0.1, 0.3, n.z) * cover(d, 0.008) * cover(spot.z - 0.152, 0.004));
      }
      let mark = Infinity;
      for (const one of stripes) mark = Math.min(mark, one(p));
      lay(tint.dark, cover(mark + 1.4 * rag, 0.0028));
      if (seen) {
        const [tx, ty] = seen, wide = Math.abs(tx), { muzzle, blush: [bx, by, size] } = set.face;
        if (muzzle) lay(tint.white, cover(far(oval(tx, ty, 0, ...muzzle)) + rag, 0.003));
        lay(tint.blush, 0.8 * step(0.05, 0.35, n.z) * (1 - step(size - 0.09, size + 0.075, Math.hypot(wide - bx, ty - by) + 2 * rag / metres)));
      } else if (!set.face) {
        const cheek = Math.min(...cheeks.map((one) => Math.hypot(p.x - one.x, p.y - one.y, 0.5 * (p.z - one.z)))), r = set.blushAt[2];
        lay(tint.blush, 0.8 * (1 - step(r - 0.045, r + 0.034, cheek + 2 * rag)));
      }
      if (lips && ahead && spot.y > 0.75) {
        const d = lips(Math.abs(spot.x - (set.middle ?? 0)), spot.y), { half } = set.smile;
        lay(tint.mouth, cover(d));
        bump = Math.max(bump, short(d), d < 0 ? 0.4 + 0.2 * Math.sqrt(clamp(-d / half)) : 0);
      }
      if (set.face && ahead && spot.y > 0.7) {
        const [tx, ty] = drawing.at(spot);
        if (drawnLips && ty > 0) {
          const d = far(drawnLips(Math.abs(tx), ty));
          lay(tint.mouth, cover(d));
          bump = Math.max(bump, short(d), d < 0 ? 0.4 + 0.2 * Math.sqrt(clamp(-d / far(set.face.smile.half))) : 0);
        } else if (ty < -0.1) {
          const d = brow.away(browAt.set(far(tx), far(set.face.star[0] - ty), 0), V(0, 0, 1));
          if (d < 0.02) { lay(tint.star, cover(d)); bump = Math.max(bump, short(d), Math.sqrt(clamp(1 - ((d + brow.half) / brow.half) ** 2)) * cover(d)); }
        }
      }
    }
    if (part.name === "body" && spot.z > 0.15) { // the eyes sit deep in the fur: a soft shade around them, and one smooth dark edge
      const d = Math.max(body.eyeEdge(spot), body.eyes(spot) - 0.002); // hardly wider than the lids, so they cover it when they close
      if (d < 0.03) { c = c.map((v, k) => v * (1 - [0.13, 0.16, 0.17][k] * (1 - step(0, 0.013, d)))); lay(tint.rim, cover(d, 0.0012)); bump = Math.max(bump, short(d, 0.001), 1.25 * cover(d - (strong ? 0.003 : 0), 0.0015)); } // a little wider than its colour, so all of the line turns to fur when they close
    }
    if (wool) {
      lay(tint.short, cover(starEdge(p) - 0.03)); // short fur around the stars, in the colour of the wool
      lay(mix(tint.fold, tint.wool, wool.deep), step(0.46, 0.56, wool.mask));
    }
    for (const one of stars) {
      if (one.on !== part.name) continue;
      const d = one.away(spot, n);
      if (d > 0.02) continue;
      lay(tint.star, cover(d));
      bump = Math.max(bump, short(d), Math.sqrt(clamp(1 - ((d + one.half) / one.half) ** 2)) * cover(d));
    }
    return { colour: c, bump };
  };
  return { look, along: (i) => (tail ? tail.at(i) : 0) };
}

// ---- the picture ---------------------------------------------------------------------------------------------------

/** In the folds and below, the fur looks deeper, not dirty. */
const shaded = (c, open, down) => c.map((v) => clamp(v) ** (1 + 0.9 * (1 - open) + 0.25 * down) * lerp(0.76, 1, open) * (1 - 0.07 * down));

function paintPicture(body, { look, along }, open) {
  const { index, uv, points, normals, partOf } = body;
  const data = Buffer.alloc(SIZE * SIZE * 4), done = new Uint8Array(SIZE * SIZE), p = V(), n = V();
  for (let t = 0; t < index.length; t += 3) {
    const [a, b, c] = [index[t], index[t + 1], index[t + 2]];
    const [ax, ay, bx, by, cx, cy] = [a, b, c].flatMap((i) => [uv[2 * i] * SIZE - 0.5, uv[2 * i + 1] * SIZE - 0.5]);
    const area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
    if (Math.abs(area) < 1e-9) continue;
    const slack = 0.75 * Math.max(Math.hypot(bx - ax, by - ay), Math.hypot(cx - bx, cy - by), Math.hypot(ax - cx, ay - cy)) / Math.abs(area);
    const x0 = Math.max(0, Math.floor(Math.min(ax, bx, cx) - 1)), x1 = Math.min(SIZE - 1, Math.ceil(Math.max(ax, bx, cx) + 1));
    const y0 = Math.max(0, Math.floor(Math.min(ay, by, cy) - 1)), y1 = Math.min(SIZE - 1, Math.ceil(Math.max(ay, by, cy) + 1));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const v = ((x - ax) * (cy - ay) - (cx - ax) * (y - ay)) / area, w = ((bx - ax) * (y - ay) - (x - ax) * (by - ay)) / area, u = 1 - v - w;
      const least = Math.min(u, v, w), at = y * SIZE + x;
      if (least < -slack || done[at] === 2 || (least < 0 && done[at])) continue;
      const sum = clamp(u) + clamp(v) + clamp(w), [ku, kv, kw] = [clamp(u) / sum, clamp(v) / sum, clamp(w) / sum];
      p.set(0, 0, 0).addScaledVector(points[a], ku).addScaledVector(points[b], kv).addScaledVector(points[c], kw);
      n.set(0, 0, 0).addScaledVector(normals[a], ku).addScaledVector(normals[b], kv).addScaledVector(normals[c], kw).normalize();
      const { colour, bump } = look(p, n, partOf[a], partOf[a].name === "tail" ? along(a) * ku + along(b) * kv + along(c) * kw : 0);
      shaded(colour, open[a] * ku + open[b] * kv + open[c] * kw, step(-0.15, -1, n.y)).forEach((value, k) => { data[4 * at + k] = Math.round(255 * value); });
      data[4 * at + 3] = Math.round(255 * (1 - 0.5 * Math.min(1.7, Math.max(0, bump))));
      done[at] = least >= 0 ? 2 : 1;
    }
  }
  // Wider pieces, then the rest in the usual colour of the fur.
  let edge = []; for (let i = 0; i < done.length; i++) if (done[i]) edge.push(i);
  for (let k = 0; k < PAD; k++) {
    const later = [];
    for (const i of edge) for (const j of [i - 1, i + 1, i - SIZE, i + SIZE]) if (j >= 0 && j < done.length && !done[j]) { done[j] = 1; data.copy(data, 4 * j, 4 * i, 4 * i + 4); later.push(j); }
    edge = later;
  }
  const usual = [0, 0, 0]; let many = 0;
  for (let i = 0; i < done.length; i += 97) if (done[i]) { many++; for (let k = 0; k < 3; k++) usual[k] += data[4 * i + k]; }
  for (let i = 0; i < done.length; i++) if (!done[i]) { for (let k = 0; k < 3; k++) data[4 * i + k] = usual[k] / many; data[4 * i + 3] = 255; }
  return data;
}

/** Open eyes show the folded lids as a hair-thin line around the eye: it gets the colour of the face beside it. */
function paintLids({ g, acc, add, dequant }, body, look) {
  const node = g.nodes.find((one) => one.name === "Eyelids"), mesh = g.meshes[node.mesh], [part] = mesh.primitives;
  const toRest = dequant(g, acc, g.skins[node.skin]), at = acc(part.attributes.POSITION), material = g.materials[part.material];
  const face = body.parts.find((one) => one.name === "body");
  const colours = Array.from({ length: at.length / 3 }, (_, i) => {
    const p = V().fromArray(at, 3 * i).applyMatrix4(toRest), s = Math.sign(p.x);
    const away = V(p.x - s * 0.235, p.y - 1.01, 0).normalize();
    const spot = body.front(p.x + 0.022 * away.x, p.y + 0.022 * away.y) ?? body.near(p);
    return look(spot, V(0, 0, 1), face).colour.map((c) => toLinear(clamp(c)));
  });
  // One colour for the whole lid: the usual one above the eye. So also where a closing lid meets a white muzzle, all of it is one clean shape.
  // (Three friends had lids with a colour of its own for every point, and the tiger's had an extra edge, for eyes that stood out too far.)
  const { withoutEdge } = part.extras ?? {}, cut = (id, count) => {
    const { type, normalized, count: all, min, max } = g.accessors[id], values = acc(id), size = values.length / all;
    if (all <= count) return id;
    const [Type, whole] = { 5120: [Int8Array, 127], 5121: [Uint8Array, 255], 5122: [Int16Array, 32767], 5123: [Uint16Array, 65535], 5126: [Float32Array, 1] }[g.accessors[id].componentType];
    const wide = type === "SCALAR" ? 1 : Math.ceil(size * Type.BYTES_PER_ELEMENT / 4) * 4 / Type.BYTES_PER_ELEMENT, list = new Type(wide * count);
    for (let i = 0; i < count; i++) for (let k = 0; k < size; k++) list[wide * i + k] = Type === Float32Array ? values[size * i + k] : Math.round((normalized ? whole : 1) * values[size * i + k]);
    const now = add(list, type, type === "SCALAR" ? { target: 34963 } : { target: 34962, normalized, stride: wide * Type.BYTES_PER_ELEMENT });
    if (min) Object.assign(g.accessors[now], { min, max });
    return now;
  };
  for (const set of [part.attributes, ...(part.targets || [])]) { delete set.COLOR_0; if (withoutEdge) for (const name of Object.keys(set)) set[name] = cut(set[name], withoutEdge.points); }
  if (withoutEdge) { part.indices = cut(part.indices, withoutEdge.corners); delete part.extras; }
  delete material.pbrMetallicRoughness.baseColorTexture;
  // What closes over the dark edge of the eyes: the usual colour above them.
  const above = colours.filter((_, i) => at[3 * i + 1] > 0), usual = [0, 1, 2].map((k) => above.map((c) => c[k]).sort((a, b) => a - b)[above.length >> 1]);
  const colour = usual.map((v) => +v.toFixed(4));
  material.pbrMetallicRoughness.baseColorFactor = [...colour, 1];
  return { material, unit: V().setFromMatrixScale(toRest).x, colour };
}

async function paint(friend, { from, out, picture }) {
  velvet = !!FRIENDS[friend].velvet; strong = velvet && friend !== "cat"; // the cat keeps the pale shine the user chose
  solved.clear();
  const start = Date.now(), file = openCharacter(`alien-${friend}`, from && path.resolve(from)), { g } = file;
  const body = Object.assign(readBody(file), { eyes: aroundEyes(file) }), eyes = eyesOf(file);
  Object.assign(body, { eyeEdge: eyeEdge(eyes), drawing: drawingOf(friend, eyes, body.front) });
  if (friend === "lamb") clearStars(body.front, body.back);
  body.puffs = g.meshes[file.bodyNode.mesh].extras?.woolPuffs?.map(([x, y, z, a, b, c, r]) => ({ at: V(x, y, z), n: V(a, b, c), r }));
  const brush = painter(friend, body), open = shade(body);
  const nose = body.parts.find((one) => one.name === "nose").box;
  body.points.forEach((p, i) => { if (nose.distanceToPoint(p) < 0.012) open[i] = 1; }); // no dirty edge around the nose
  const data = paintPicture(body, brush, open), raw = { raw: { width: SIZE, height: SIZE, channels: 4 } };
  if (picture) await sharp(data, raw).png().toFile(path.join(out, `${friend}.png`));
  const texture = g.textures[body.material.pbrMetallicRoughness.baseColorTexture.index], image = (texture.extensions?.EXT_texture_webp ?? texture).source;
  file.swapPicture(image, await sharp(data, raw).webp({ quality: 92, alphaQuality: 90, smartSubsample: true, effort: 6 }).toBuffer());
  Object.assign(g.images[image], { name: `${friend}_plush`, mimeType: "image/webp" });

  const lids = paintLids(file, body, brush.look);
  const unit = V().setFromMatrixScale(body.toRest).x;
  for (const [material, size] of [[body.material, unit], [lids.material, lids.unit]]) {
    delete material.normalTexture;
    material.pbrMetallicRoughness.roughnessFactor = 1;
    delete material.extensions; // the old whitish shine
    material.extras = { ...material.extras, plush: { ...(material.extras?.plush?.wool && { wool: true }), unit: +size.toFixed(5), ...(velvet && { velvet }), ...(strong && { strong }), ...(material === lids.material ? { short: true } : velvet && { lid: lids.colour }) } };
  }
  file.pack(path.join(out, `alien-${friend}-wardrobe.glb`));
  console.log(`${friend}: ${((Date.now() - start) / 1000).toFixed(1)} s, parts: ${body.parts.map((one) => one.name).join(", ")}`);
}

const args = process.argv.slice(2), take = (name, values) => { const at = args.indexOf(name); return at < 0 ? null : args.splice(at, 1 + values); };
const folder = take("--out", 1)?.[1], from = take("--from", 1)?.[1], picture = !!take("--picture", 0);
for (const friend of args) if (!FRIENDS[friend]) throw new Error(`Unknown friend "${friend}". Known: ${CHARACTERS.join(", ")}`);
for (const friend of args.length ? args : CHARACTERS) await paint(friend, { from, out: folder ? path.resolve(folder) : path.join(REPO, "public/models"), picture });
