// The raised noses and the glass eyes of the six friends: node tools/character/face_shapes.mjs
//
// After the user's pictures from the front (2026-12-27 and -28): each nose has the shape of its drawing and stands out from the
// fur, and the eyes are deep, clear glass.
//   Nose   the surface of the face, raised inside an outline: a small triangle (cat, bear), wider with nostrils (tiger, kangaroo),
//          tall and round (koala), a beak with a mouth line (penguin). It follows the bones of the face below it and has a
//          round place of its own in the fur picture, where nothing else is; plush_skins.mjs paints it there. The round noses that four friends were modelled with
//          are used up: their points are the first ones of the new nose, so every other point of the body keeps its number.
//   Eyes   smooth curves, and the pictures in art/character/cat_face/ (brown, their alpha says how deep the glass is there).
//          The white spots are not in the picture: the game draws them on the glass (components/snow360GlassEyes.js), at
//          `lights` in art/character/cat_face/eyes.json: [u, v, half width, half height].
//   Seats  the tiger's large eyes stood up to 3 cm in front of its face, and a little skin lay over the inner corners of the
//          koala's. So eyes and lids lean against the face, and the ragged edge of the glass goes down into the fur: what one
//          sees is the smooth line that plush_skins.mjs paints around it. (Not on the cat, whose eyes were right.)
//   Ears   the edges of the kangaroo's ears are smooth, as in its drawing.
//
// Changes only the body, the eyes and their lids in public/models/alien-<friend>-wardrobe.glb. Running it twice gives the same shapes.
// Afterwards: node tools/character/plush_skins.mjs, and what comes after that
//
//   <friend> ...     only these friends, such as: koala tiger
//   --from <folder>  read the friends from somewhere else
//   --out <folder>   write somewhere else, to compare first
import path from "node:path";
import * as THREE from "three";
import { MeshBVH } from "three-mesh-bvh"; // comes with @react-three/drei
import sharp from "sharp"; // comes with Next.js
import { CHARACTERS, REPO, openCharacter } from "./control_rig/glb.mjs";
import { partsOf } from "./body_parts.mjs";
import { drawingOf, eyesOf } from "./drawing.mjs";

const ART = path.join(REPO, "art/character/cat_face");
const SEATS = ["bear", "tiger", "kangaroo", "koala", "penguin"], CALM_EARS = ["kangaroo"];
const V = (...a) => new THREE.Vector3(...a), lerp = (a, b, k) => a + (b - a) * k, step = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, clamp = (v, a = -1, b = 1) => Math.min(b, Math.max(a, v));

// Of each nose:
//   round    circles [across, down, radius], also on the other side; the outline is a band around them. As in the drawing
//            (drawing.mjs); for the cat, whose pictures were measured on the model itself, in metres from [x, y].
//   middle   how far down its middle is
//   high     metres that it stands out, and `full`: how round (small: like a button, large: pointed)
//   dents    [across, down, radius, metres deep]: nostrils, also on the other side
//   line     how far down the mouth line of a beak is, in the middle and at its corners, and metres deep
const NOSES = {
  cat: { on: [0.004, 0.9453], round: [[0.0136, -0.0003, 0.0132], [0, 0.0161, 0.0072]], middle: 0, high: 0.0165, full: 0.6 },
  bear: { round: [[0.036, 0.114, 0.032], [0, 0.152, 0.018]], middle: 0.115, high: 0.018, full: 0.6 },
  tiger: { round: [[0.064, 0.12, 0.036], [0, 0.182, 0.024]], middle: 0.125, high: 0.022, full: 0.55, dents: [[0.062, 0.166, 0.018, 0.006]], fine: true },
  kangaroo: { round: [[0.078, 0.128, 0.054], [0, 0.198, 0.038]], middle: 0.135, high: 0.024, full: 0.5, dents: [[0.074, 0.176, 0.022, 0.008]], fine: true },
  koala: { round: [[0, 0.025, 0.133], [0.045, 0.108, 0.125], [0, 0.166, 0.099]], middle: 0.085, high: 0.05, full: 0.5, dents: [[0.092, 0.212, 0.026, 0.009]], fine: true },
  penguin: { round: [[0.15, 0.163, 0.034], [0, 0.152, 0.117], [0, 0.198, 0.117]], middle: 0.17, high: 0.05, full: 0.72, line: [0.2, 0.172, 0.006], fine: true },
};
const SOFT = 3; // rounds that round off the corners of an outline
const SUNK = 0.004; // the edge of a nose lies this deep in the skin, so there is no gap

/** Solves a small system of equations. */
function solve(rows, values) {
  const n = values.length, m = rows.map((row, i) => [...row, values[i]]);
  for (let i = 0; i < n; i++) {
    const best = m.slice(i).reduce((top, row, k) => (Math.abs(row[i]) > Math.abs(m[top][i]) ? i + k : top), i); [m[i], m[best]] = [m[best], m[i]];
    for (let k = 0; k < n; k++) if (k !== i) { const f = m[k][i] / m[i][i]; for (let c = i; c <= n; c++) m[k][c] -= f * m[i][c]; }
  }
  return m.map((row, i) => row[n] / row[i]);
}
/** The numbers with which the sum of `terms` comes closest to `values`. */
const closest = (terms, values) => { const all = terms[0].map((_, i) => i); return solve(all.map((i) => all.map((k) => terms.reduce((sum, t) => sum + t[i] * t[k], 0))), all.map((i) => terms.reduce((sum, t, j) => sum + t[i] * values[j], 0))); };

/** The points of a mesh in metres, how to write them back, and how far to the front its surface is at a place. */
function open3({ g, acc, add, dequant }, node) {
  const [part] = g.meshes[node.mesh].primitives, toRest = dequant(g, acc, g.skins[node.skin]), toOwn = toRest.clone().invert(), at = acc(part.attributes.POSITION);
  const points = Array.from({ length: at.length / 3 }, (_, i) => V().fromArray(at, 3 * i).applyMatrix4(toRest)), index = acc(part.indices);
  const write = (values, old, Type, whole) => {
    const list = new Type(4 * values.length / 3);
    values.forEach((v, i) => { if (Math.abs(v) > 1.0001) throw new Error(`${node.name} lies outside the box of its points`); list[4 * Math.floor(i / 3) + i % 3] = Math.round(whole * clamp(v)); });
    const now = add(list, "VEC3", { target: 34962, normalized: true, stride: 4 * Type.BYTES_PER_ELEMENT });
    if (g.accessors[old].min) Object.assign(g.accessors[now], Object.fromEntries(["min", "max"].map((name) => [name, [0, 1, 2].map((c) => { let best = list[c]; for (let i = c; i < list.length; i += 4) best = Math[name](best, list[i]); return best; })])));
    return now;
  };
  const surface = () => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(Float32Array.from(points.flatMap((p) => p.toArray())), 3)); geometry.setIndex(new THREE.BufferAttribute(Uint32Array.from(index), 1));
    const tree = new MeshBVH(geometry, { indirect: true }), ray = new THREE.Ray();
    return (x, y) => { ray.origin.set(x, y, 3); ray.direction.set(0, 0, -1); return tree.raycastFirst(ray, THREE.DoubleSide)?.point.z; };
  };
  const facing = () => { const all = points.map(() => V()); for (let t = 0; t < index.length; t += 3) { const [a, b, c] = [index[t], index[t + 1], index[t + 2]], n = V().crossVectors(V().subVectors(points[b], points[a]), V().subVectors(points[c], points[a])); for (const i of [a, b, c]) all[i].add(n); } return all; };
  return { part, points, index, toRest, toOwn, write, surface, facing };
}

/** Writes the points of the body after `change(points)` moved some of them; their light turns with the skin. */
function moveSkin(file, change) {
  const { acc, bodyNode } = file, { part, points, index, toRest, toOwn, write, facing } = open3(file, bodyNode), { place, places } = partsOf(points, Array.from(index)), joined = () => { const sum = Array.from({ length: places }, () => V()); facing().forEach((n, i) => sum[place[i]].add(n)); return sum.map((n) => n.normalize()); };
  const was = points.map((p) => p.clone()), before = joined();
  change(points, index);
  const after = joined(), normal = acc(part.attributes.NORMAL), turn = new THREE.Matrix3().getNormalMatrix(toOwn), own = [], light = [];
  points.forEach((p, i) => {
    own.push(...p.clone().applyMatrix4(toOwn).toArray());
    const n = V().fromArray(normal, 3 * i), change = after[place[i]].clone().sub(before[place[i]]);
    light.push(...(change.lengthSq() < 1e-10 ? n : n.transformDirection(toRest).add(change).applyMatrix3(turn).normalize()).toArray());
  });
  part.attributes.POSITION = write(own, part.attributes.POSITION, Int16Array, 32767); part.attributes.NORMAL = write(light, part.attributes.NORMAL, Int8Array, 127);
  return Math.max(...points.map((p, i) => p.distanceTo(was[i])));
}

/** Eyes and lids lean against the face, and the skin around them meets the edge of the glass. */
function seatEyes(file, eyes) {
  const { g, acc, bodyNode } = file, find = (name) => g.nodes.find((node) => node.name === name), WAYS = 48, notes = [];
  const extras = (g.meshes[bodyNode.mesh].extras ??= {});
  if (extras.seatedEyes) return notes;
  extras.seatedEyes = true;
  const share = ({ x, y, r }, p) => { const a = (Math.atan2(p.y - y, p.x - x) / (2 * Math.PI) + 1) % 1 * r.length; return Math.hypot(p.x - x, p.y - y) / lerp(r[Math.floor(a) % r.length], r[(Math.floor(a) + 1) % r.length], a % 1); }; // 1 on the drawn outline
  const around = ({ x, y, r }, k, share) => { const a = 2 * Math.PI * k / WAYS, far = share * r[Math.round(k * r.length / WAYS) % r.length]; return [x + far * Math.cos(a), y + far * Math.sin(a)]; };
  const leans = {}, face = open3(file, bodyNode).surface();
  for (const side of ["L", "R"]) {
    const glass = open3(file, find(`Eye_${side}`)).surface(), eye = eyes[side], terms = [], values = [];
    for (let k = 0; k < WAYS; k++) { const [x, y] = around(eye, k, 0.97), gap = face(x, y) - glass(x, y); if (Number.isFinite(gap)) { terms.push([1, x - eye.x, y - eye.y]); values.push(gap); } }
    const lean = closest(terms, values);
    if (Math.abs(lean[0]) > 0.002 || Math.hypot(lean[1], lean[2]) * 0.1 > 0.003) leans[side] = lean;
  }
  if (Object.keys(leans).length) for (const name of ["Eye_L", "Eye_R", "BlinkCrease_L", "BlinkCrease_R", "Eyelids"]) {
    const { part, points, toRest, toOwn, write } = open3(file, find(name));
    const sheared = points.map((p) => { const lean = leans[p.x < 0 ? "L" : "R"]; return lean && toOwn.clone().multiply(new THREE.Matrix4().set(1, 0, 0, 0, 0, 1, 0, 0, lean[1], lean[2], 1, lean[0] - lean[1] * eyes[p.x < 0 ? "L" : "R"].x - lean[2] * eyes[p.x < 0 ? "L" : "R"].y, 0, 0, 0, 1)).multiply(toRest); });
    for (const [set, moved] of [[part.attributes, false], ...(part.targets || []).map((target) => [target, true])]) for (const key of ["POSITION", "NORMAL"]) if (set[key] !== undefined) {
      const list = acc(set[key]), v = V(), turn = new THREE.Matrix3(), now = [];
      sheared.forEach((m, i) => {
        v.fromArray(list, 3 * i);
        if (m && key === "NORMAL") { v.applyMatrix3(turn.getNormalMatrix(m)); if (!moved) v.normalize(); }
        else if (m && moved) v.applyMatrix3(turn.setFromMatrix4(m)); else if (m) v.applyMatrix4(m);
        now.push(...v.toArray().map((one) => (key === "NORMAL" ? clamp(one) : one)));
      });
      set[key] = write(now, set[key], ...(key === "NORMAL" ? [Int8Array, 127] : [Int16Array, 32767]));
    }
  }
  if (Object.keys(leans).length) notes.push(`eyes ${Object.values(leans).map((lean) => (1000 * -lean[0]).toFixed(0)).join(" and ")} mm further back`);
  const KEEP = 0.0015, far = moveSkin(file, (points) => {
    const { partOf } = partsOf(points, Array.from(acc(g.meshes[bodyNode.mesh].primitives[0].indices)));
    for (const side of ["L", "R"]) {
      const glass = open3(file, find(`Eye_${side}`)).surface(), eye = eyes[side], { x, y } = eye;
      const gaps = Array.from({ length: WAYS }, (_, k) => { const [a, b] = around(eye, k, 0.97), gap = glass(a, b) - face(a, b); return Number.isFinite(gap) ? Math.sign(gap) * Math.max(0, Math.abs(gap) - KEEP) : 0; });
      points.forEach((p, i) => {
        if (partOf[i].name !== "body" || p.z < 0.15) return;
        const b = (Math.atan2(p.y - y, p.x - x) / (2 * Math.PI) + 1) % 1 * WAYS, k = share(eye, p);
        if (k > 1.7) return;
        p.z += lerp(gaps[Math.floor(b) % WAYS], gaps[(Math.floor(b) + 1) % WAYS], b % 1) * (1 - step(1, 1.7, k)) * step(0, 0.5, k);
        const top = k < 0.93 ? glass(p.x, p.y) - lerp(0.0055, 0.002, step(0.6, 0.93, k)) : NaN; // behind the glass
        if (p.z > top) p.z = top;
        const low = k > 0.96 ? glass(p.x, p.y) + 0.002 : NaN; // and over its edge, so the smooth line painted on the fur is what one sees
        if (p.z < low) p.z = low;
      });
    }
  });
  for (const side of ["L", "R"]) { // the edge of the glass goes down into the fur, so nothing of it looks out beside the line
    const { part, points, toOwn, write } = open3(file, find(`Eye_${side}`));
    part.attributes.POSITION = write(points.flatMap((p) => {
      const deep = 0.014 * step(0.97, 1.08, share(eyes[side], p)), to = (much) => V(p.x, p.y, p.z - much * deep).applyMatrix4(toOwn).toArray();
      let much = 1; while (much > 0 && Math.max(...to(much).map(Math.abs)) > 1) much = Math.max(0, much - 0.05); // as far as the numbers of the file reach
      return to(much);
    }), part.attributes.POSITION, Int16Array, 32767);
  }
  if (far > 0.0005) notes.push(`skin around them moved up to ${(1000 * far).toFixed(0)} mm`);
  return notes;
}

/** Takes the small waves out of the edges of the ears, without making them smaller. */
function calmEars(file) {
  const extras = (file.g.meshes[file.bodyNode.mesh].extras ??= {});
  if (extras.calmEars) return [];
  extras.calmEars = true;
  const far = moveSkin(file, (points, index) => {
    const { partOf, place, places } = partsOf(points, Array.from(index)), spot = [], beside = Array.from({ length: places }, () => new Set());
    points.forEach((p, i) => { if (partOf[i].name === "ear") spot[place[i]] ??= p.clone(); });
    for (let t = 0; t < index.length; t += 3) if (partOf[index[t]].name === "ear") for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) { beside[place[index[t + a]]].add(place[index[t + b]]); beside[place[index[t + b]]].add(place[index[t + a]]); }
    for (let round = 0; round < 60; round++) { const share = round % 2 ? -0.52 : 0.5, was = spot.map((p) => p.clone()); spot.forEach((p, i) => { const mean = V(); for (const k of beside[i]) mean.addScaledVector(was[k], 1 / beside[i].size); p.addScaledVector(mean.sub(was[i]), share); }); }
    points.forEach((p, i) => { if (partOf[i].name === "ear") p.copy(spot[place[i]]); });
  });
  return [`ears calmer by up to ${(1000 * far).toFixed(0)} mm`];
}

/** The largest round place of a picture that no triangle uses: [u, v, radius]. */
function freePlace(uv, index) {
  const SIZE = 512, far = new Float32Array(SIZE * SIZE).fill(SIZE);
  for (let t = 0; t < index.length; t += 3) {
    const [ax, ay, bx, by, cx, cy] = [0, 1, 2].flatMap((k) => [uv[2 * index[t + k]] * SIZE, uv[2 * index[t + k] + 1] * SIZE]), area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
    if (Math.abs(area) < 1e-9) continue;
    for (let y = Math.max(0, Math.floor(Math.min(ay, by, cy))); y <= Math.min(SIZE - 1, Math.max(ay, by, cy)); y++) for (let x = Math.max(0, Math.floor(Math.min(ax, bx, cx))); x <= Math.min(SIZE - 1, Math.max(ax, bx, cx)); x++) {
      const v = ((x - ax) * (cy - ay) - (cx - ax) * (y - ay)) / area, w = ((bx - ax) * (y - ay) - (x - ax) * (by - ay)) / area;
      if (Math.min(v, w, 1 - v - w) > -0.6) far[y * SIZE + x] = 0;
    }
  }
  const from = (x, y, dx, dy) => { const a = x + dx, b = y + dy; return a < 0 || b < 0 || a >= SIZE || b >= SIZE ? 0 : far[b * SIZE + a] + Math.hypot(dx, dy); }; // outside the picture is no room either
  const pass = (way) => { for (let i = 0; i < SIZE * SIZE; i++) { const k = way > 0 ? i : SIZE * SIZE - 1 - i, x = k % SIZE, y = (k - x) / SIZE; far[k] = Math.min(far[k], from(x, y, -way, 0), from(x, y, 0, -way), from(x, y, -way, -way), from(x, y, way, -way)); } };
  pass(1); pass(-1);
  let best = 0; far.forEach((v, i) => { if (v > far[best]) best = i; });
  return [(best % SIZE) / SIZE, Math.floor(best / SIZE) / SIZE, far[best] / SIZE];
}

function makeNose({ g, acc, add, dequant, bodyNode }, friend, eyes) {
  const set = NOSES[friend], AROUND = set.fine ? 48 : 40, RINGS = set.fine ? 20 : 14; // points around it, and from its middle to its edge
  const mesh = g.meshes[bodyNode.mesh], [part] = mesh.primitives, T = part.attributes;
  const toRest = dequant(g, acc, g.skins[bodyNode.skin]), toOwn = toRest.clone().invert();
  const total = g.accessors[T.POSITION].count, at = acc(T.POSITION);
  const spots = Array.from({ length: total }, (_, i) => V().fromArray(at, 3 * i).applyMatrix4(toRest)), all = Array.from(acc(part.indices));
  const old = new Set(partsOf(spots, all).parts.filter((one) => one.name === "nose").flatMap((one) => one.list));
  const index = all.filter((_, i) => !old.has(all[i - i % 3]));

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(Float32Array.from(spots.flatMap((p) => p.toArray())), 3));
  geometry.setIndex(new THREE.BufferAttribute(Uint32Array.from(index), 1));
  const tree = new MeshBVH(geometry, { indirect: true }), ray = new THREE.Ray();
  /** The skin at a place seen from the front. */
  const hit = (x, y) => { ray.origin.set(x, y, 3); ray.direction.set(0, 0, -1); return tree.raycastFirst(ray, THREE.DoubleSide); };
  const drawing = set.on ? null : drawingOf(friend, eyes, (x, y) => hit(x, y)?.point), unit = drawing?.unit ?? 1;
  const skin = (across, down) => { if (!drawing) return hit(set.on[0] + across, set.on[1] - down); const p = drawing.find(across, down); return hit(p.x, p.y); };

  const circles = set.round.flatMap(([x, y, r]) => (x ? [[-x, y, r], [x, y, r]] : [[x, y, r]]));
  /** Inside the band around the circles? */
  const inside = (x, y) => circles.some(([ax, ay, a]) => circles.some(([bx, by, b]) => {
    const ex = bx - ax, ey = by - ay, long = ex * ex + ey * ey, f = long ? clamp(((x - ax) * ex + (y - ay) * ey) / long, 0, 1) : 0;
    return Math.hypot(x - ax - f * ex, y - ay - f * ey) < a + f * (b - a);
  })) || circles.some(([ax, ay], i) => circles.some(([bx, by], j) => j > i && circles.some(([cx, cy], k) => {
    if (k <= j) return false;
    const s = [[ax, ay, bx, by], [bx, by, cx, cy], [cx, cy, ax, ay]].map(([px, py, qx, qy]) => Math.sign((qx - px) * (y - py) - (qy - py) * (x - px)));
    return s.every((v) => v >= 0) || s.every((v) => v <= 0);
  })));
  const edge = Array.from({ length: AROUND }, (_, k) => { const t = 2 * Math.PI * k / AROUND, step = 0.0001 / unit; let r = 0; while (inside(r * Math.cos(t), set.middle - r * Math.sin(t))) r += step; return r; });
  for (let round = 0; round < SOFT; round++) { const was = edge.slice(); was.forEach((r, k) => { edge[k] = (was.at(k - 1) + 2 * r + was[(k + 1) % AROUND]) / 4; }); }

  const picture = `TEXCOORD_${g.materials[part.material].pbrMetallicRoughness.baseColorTexture.texCoord || 0}`;
  const [u, v, free] = freePlace(acc(T[picture]), index), room = free - 14 / 2048; // some pixels stay free around it
  if (room < 20 / 2048) throw new Error("No room for the nose in the fur picture");
  // The nose is smooth, also where the face below it is not: below its middle, a simple curve takes the place of the skin.
  const under = []; for (let i = 1; i <= 8; i++) for (let k = 0; k < AROUND; k += 2) { const t = 2 * Math.PI * k / AROUND, r = edge[k] * i / 8; under.push(skin(r * Math.cos(t), set.middle - r * Math.sin(t)).point); }
  const curve = ({ x, y }) => { const a = 20 * (x - under[0].x), b = 20 * (y - under[0].y); return [1, a, b, a * a, a * b, b * b]; }, bend = closest(under.map(curve), under.map((p) => p.z));
  const nose = [], triangles = [];
  function put(r, k) {
    const t = 2 * Math.PI * k / AROUND, across = r * edge[k] * Math.cos(t), down = set.middle - r * edge[k] * Math.sin(t);
    const below = skin(across, down), here = below.point;
    let up = -SUNK + (set.high + SUNK) * Math.max(0, 1 - r ** 2.1) ** set.full;
    for (const [x, y, wide, deep] of set.dents || []) up -= deep * Math.exp(-(((Math.abs(across) - x) ** 2 + (down - y) ** 2) / (0.5 * wide * wide)));
    if (set.line) { const [middle, corner, deep] = set.line, y = middle + (corner - middle) * Math.min(1, (across / 0.18) ** 2); up -= deep * Math.exp(-(((down - y) / 0.011) ** 2)) * (1 - r ** 6) + 0.1 * (down > y ? up : 0) * (1 - Math.exp(-(((down - y) / 0.03) ** 2))); }
    nose.push({ spot: V(here.x, here.y, (set.fine ? lerp(curve(here).reduce((sum, v, i) => sum + v * bend[i], 0), here.z, r ** 5) : here.z) + up), face: below.faceIndex, below: here.clone(), uv: [u + room * r * Math.cos(t), v + room * r * Math.sin(t)] });
  }
  put(0, 0);
  for (let ring = 1; ring <= RINGS; ring++) for (let k = 0; k < AROUND; k++) put(Math.sin(Math.PI / 2 * ring / RINGS), k);
  for (let k = 0; k < AROUND; k++) {
    const next = (k + 1) % AROUND;
    triangles.push(0, 1 + k, 1 + next);
    for (let ring = 0; ring < RINGS - 1; ring++) { const i = 1 + ring * AROUND; triangles.push(i + k, i + AROUND + k, i + AROUND + next, i + k, i + AROUND + next, i + next); }
  }
  const normals = nose.map(() => V());
  for (let t = 0; t < triangles.length; t += 3) {
    const corners = triangles.slice(t, t + 3), [a, b, c] = corners.map((i) => nose[i].spot), facing = V().crossVectors(b.clone().sub(a), c.clone().sub(a));
    for (const i of corners) normals[i].add(facing);
  }
  if (normals[0].z < 0) throw new Error("The nose is inside out");
  const turn = new THREE.Matrix3().getNormalMatrix(toOwn);
  nose.forEach((point, i) => {
    const corners = [0, 1, 2].map((k) => index[3 * point.face + k]);
    const shares = THREE.Triangle.getBarycoord(point.below, ...corners.map((k) => spots[k]), V()).toArray();
    const own = point.spot.clone().applyMatrix4(toOwn);
    if (Math.max(...own.toArray().map(Math.abs)) > 1) throw new Error("The nose lies outside the box of the body's points");
    Object.assign(point, { corners, shares, bone: corners[shares.indexOf(Math.max(...shares))], own, normal: normals[i].normalize().applyMatrix3(turn).normalize() });
  });

  // The numbers of its points: first those of the nose before it, then new ones behind all others.
  const slots = [...old].sort((a, b) => a - b), count = total + Math.max(0, nose.length - slots.length), numbers = nose.map((_, i) => slots[i] ?? total + i - slots.length);
  if (slots.length > nose.length) throw new Error(`The nose needs at least ${slots.length} points`);
  const which = new Int32Array(count).fill(-1); numbers.forEach((number, i) => { which[number] = i; });
  const LISTS = { 5120: [Int8Array, 127], 5121: [Uint8Array, 255], 5122: [Int16Array, 32767], 5123: [Uint16Array, 65535] };
  /** An accessor of the body with the points of the nose. `fresh`: their values, otherwise those of the nearest point of the skin. */
  function longer(id, fresh) {
    const { type, componentType, normalized, min, max } = g.accessors[id], [Type, whole] = LISTS[componentType], values = acc(id), size = values.length / total;
    const wide = Math.ceil(size * Type.BYTES_PER_ELEMENT / 4) * 4 / Type.BYTES_PER_ELEMENT, list = new Type(wide * count);
    for (let i = 0; i < count; i++) for (let c = 0; c < size; c++) {
      const point = nose[which[i]];
      list[wide * i + c] = Math.round((normalized ? whole : 1) * (!point ? values[size * i + c] : fresh ? clamp(fresh(point, c, values, size)) : values[size * point.bone + c]));
    }
    const now = add(list, type, { target: 34962, normalized, stride: wide * Type.BYTES_PER_ELEMENT });
    if (min) Object.assign(g.accessors[now], { min, max });
    return now;
  }
  const blend = (point, c, values, size) => point.corners.reduce((sum, corner, k) => sum + point.shares[k] * values[size * corner + c], 0);
  const HOW = { POSITION: (point, c) => point.own.getComponent(c), NORMAL: (point, c) => point.normal.getComponent(c), [picture]: (point, c) => point.uv[c], JOINTS_0: undefined, WEIGHTS_0: undefined };
  for (const name of Object.keys(T)) T[name] = longer(T[name], name in HOW ? HOW[name] : blend);
  const { min, max } = g.accessors[T.POSITION];
  Object.assign(g.accessors[T.POSITION], { min: min.map((v, k) => Math.min(v, ...nose.map(({ own }) => Math.round(32767 * own.getComponent(k))))), max: max.map((v, k) => Math.max(v, ...nose.map(({ own }) => Math.round(32767 * own.getComponent(k))))) });
  for (const target of part.targets || []) for (const name of Object.keys(target)) target[name] = longer(target[name]);
  part.indices = add(new Uint16Array([...index, ...triangles.map((i) => numbers[i])]), "SCALAR", { target: 34963 });
  if (mesh.extras) delete mesh.extras.nosePoints;
  return `nose with ${nose.length} points and ${triangles.length / 3} triangles`;
}

const CALM = 24; // rounds: the light glides over the eye without a trace of its triangles
async function makeGlass(file, eyes) {
  const { g, acc, add } = file;
  for (const side of ["L", "R"]) {
    const [eye] = g.meshes[g.nodes.find((node) => node.name === `Eye_${side}`).mesh].primitives, spots = acc(eye.attributes.POSITION), old = acc(eye.attributes.NORMAL), tri = acc(eye.indices), count = spots.length / 3;
    const places = new Map();
    const place = Array.from({ length: count }, (_, i) => { const key = [0, 1, 2].map((c) => spots[3 * i + c].toFixed(4)).join(); if (!places.has(key)) places.set(key, places.size); return places.get(key); });
    const spot = [], beside = Array.from({ length: places.size }, () => new Set());
    place.forEach((p, i) => { spot[p] = V().fromArray(spots, 3 * i); });
    let smooth = spot.map(() => V());
    for (let t = 0; t < tri.length; t += 3) {
      const corners = [0, 1, 2].map((k) => place[tri[t + k]]), [a, b, c] = corners.map((p) => spot[p]), facing = V().crossVectors(b.clone().sub(a), c.clone().sub(a));
      corners.forEach((p, k) => { smooth[p].add(facing); beside[p].add(corners[(k + 1) % 3]).add(corners[(k + 2) % 3]); });
    }
    smooth.forEach((v) => v.normalize());
    for (let round = 0; round < CALM; round++) smooth = smooth.map((v, p) => { const sum = v.clone(); for (const other of beside[p]) sum.addScaledVector(smooth[other], 1 / beside[p].size); return sum.normalize(); });
    const way = Math.sign(place.reduce((sum, p, i) => sum + Math.sign(smooth[p].dot(V().fromArray(old, 3 * i))), 0));
    const list = new Int8Array(4 * count);
    place.forEach((p, i) => smooth[p].toArray().forEach((v, c) => { list[4 * i + c] = Math.round(127 * way * v); }));
    eye.attributes.NORMAL = add(list, "VEC3", { target: 34962, normalized: true, stride: 4 });

    const material = g.materials[eye.material], texture = g.textures[material.pbrMetallicRoughness.baseColorTexture.index], image = (texture.extensions?.EXT_texture_webp ?? texture).source;
    file.swapPicture(image, await sharp(path.join(ART, `glass_${side}.png`)).resize(512).webp({ quality: 90, alphaQuality: 90, smartSubsample: true, effort: 6 }).toBuffer());
    Object.assign(g.images[image], { name: `glass_${side}`, mimeType: "image/webp" });
    material.extras = { ...material.extras, glass: { lights: eyes[side].lights } };
  }
}

const args = process.argv.slice(2), take = (name) => { const at = args.indexOf(name); return at < 0 ? undefined : path.resolve(args.splice(at, 2)[1]); };
const from = take("--from"), out = take("--out") ?? path.join(REPO, "public/models");
for (const friend of args) if (!NOSES[friend]) throw new Error(`Unknown friend "${friend}". Known: ${CHARACTERS.join(", ")}`);
for (const friend of args.length ? args : CHARACTERS.filter((one) => NOSES[one])) { // the lamb has the face of the bear (make_lamb.mjs)
  const file = openCharacter(`alien-${friend}`, from), eyes = eyesOf(file), notes = [...(SEATS.includes(friend) ? seatEyes(file, eyes) : []), ...(CALM_EARS.includes(friend) ? calmEars(file) : [])], nose = makeNose(file, friend, eyes);
  await makeGlass(file, eyes);
  file.pack(path.join(out, `alien-${friend}-wardrobe.glb`));
  console.log(`${friend}: ${[nose, "eyes of glass", ...notes].join(", ")}`);
}
