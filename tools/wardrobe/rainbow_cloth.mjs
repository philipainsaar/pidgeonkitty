/**
 * The cloths of the Rainbow set, made from photos (art/wardrobe_prints/rainbow-puffer and others), and what is needed to sew them onto a mesh.
 * Used by rainbow_fabric.mjs (the jacket) and rainbow_set.mjs (hood, pants, boots and mittens).
 */
import path from "node:path";
import sharp from "sharp"; // comes with Next.js
import * as THREE from "three";
import { MeshBVH } from "three-mesh-bvh";
import { REPO } from "../character/control_rig/glb.mjs";
import { LINEAR, clamp, hollows, softened } from "./outfit_kit.mjs";
import { cushion, rounded, starOutline, tube } from "./soft_shapes.mjs";

export const PRINTS = path.join(REPO, "art/wardrobe_prints"), V = (x, y, z) => new THREE.Vector3(x, y, z);
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const table = (list, x) => { let k = 1; while (k < list.length - 1 && list[k][0] < x) k++; const [[a, u], [b, v]] = [list[k - 1], list[k]], t = clamp((x - a) / (b - a)); return Array.isArray(u) ? u.map((c, i) => c + (v[i] - c) * t) : u + (v - u) * t; };
export const colour = (hex) => [1, 3, 5].map((i) => LINEAR[parseInt(hex.slice(i, i + 2), 16)]);

// ---- the look. Sizes in metres of the rest pose.
export const DIAMOND = 0.075; // one diamond of the quilting, wide and high
export const LIGHT = 1.15, CLOTH = 0.45; // how bright the cloth is in its picture: seams and stars are up to 1, so they stand out lighter than any colour of the rainbow
export const RAINBOW = [[0.15, "#92F0D8"], [0.22, "#98E8E4"], [0.31, "#9CC6FF"], [0.42, "#BEACFB"], [0.52, "#E8A8F0"], [0.60, "#FFA9CF"], [0.68, "#FFB9A2"], [0.75, "#FFCAA0"]].map(([y, c]) => [y, colour(c)]);
export const STRAP = colour("#B497F0"), CREAM = colour("#FFF3E2"), GOLD = colour("#F1C453"), GOLDEN = colour("#FFC445");

// ---- the pictures of a cloth
export const encode = (x) => { const c = clamp(x); return Math.round(255 * (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055)); };
export const photo = async (file, w, h = w) => { const { data } = await sharp(path.join(PRINTS, file)).ensureAlpha().resize(w, h, { fit: "fill" }).raw().toBuffer({ resolveWithObject: true }); return data; };
/** rgb (0 to 1, light as it is) and heights (metres) -> colour, bumps and shadow with shine. size: pixels, wide and tall: metres. */
export async function pictures(rgb, high, size, wide, tall, { quality = 84, rough = 0.7, shiny = () => 0, metal, ...full }) {
  const n = size * size, webp = (d, q, to = size) => { const image = sharp(d, { raw: { width: size, height: size, channels: 3 } }); return (to < size ? image.resize(to, to) : image).webp({ effort: 6, quality: q, smartSubsample: true }).toBuffer(); };
  const map = Buffer.alloc(3 * n), bumps = Buffer.alloc(3 * n), orm = Buffer.alloc(3 * n), at = (x, y) => high[((y + size) % size) * size + ((x + size) % size)], { open, rough: threads } = hollows(high, size, size, size / wide, full);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = y * size + x, a = -((at(x + 1, y) - at(x - 1, y)) / 2) * (size / wide), b = ((at(x, y + 1) - at(x, y - 1)) / 2) * (size / tall), l = Math.hypot(a, b, 1);
    for (let k = 0; k < 3; k++) map[3 * i + k] = encode(rgb[3 * i + k]);
    [a, b, 1].forEach((v, k) => { bumps[3 * i + k] = Math.round(127.5 * (v / l + 1)); });
    orm[3 * i] = Math.round(255 * open[i]); orm[3 * i + 1] = Math.round(255 * clamp(threads[i] - 0.75 + rough - shiny(i), 0.2, 1)); orm[3 * i + 2] = metal ? Math.round(255 * metal(i)) : 0;
  }
  return { map: await webp(map, quality), normal: await webp(bumps, 80), orm: await webp(orm, 70, Math.min(size, 512)), wide, tall };
}
/** The quilted satin: every diamond a plump pillow, puckers along the seams, stitches of light thread, and little stars. */
export async function quilting({ stars: STARS = true } = {}) {
  const size = 768, n = size * size, half = size / 2, data = await photo("rainbow-puffer/quilt.webp", size), light = Float32Array.from({ length: n }, (_, i) => LINEAR[data[4 * i]]);
  const soft = (r) => softened(light, size, size, r), [s1, s5, s9, s30] = [soft(1), soft(5), soft(9), soft(30)], rgb = new Float32Array(3 * n), high = new Float32Array(n), thread = new Float32Array(n), stars = new Float32Array(n);
  let mean = 0; for (const v of light) mean += v / n;
  const seams = (x, y) => { const [p, q] = [(x + y) / half, (x - y) / half].map((v) => Math.abs(v - Math.round(v))); return [p, q]; }; // how far from the seams of both ways, 0 to 0.5
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = y * size + x, [p, q] = seams(x, y), near = 1 - smooth(0.02, 0.055, Math.min(p, q));
    thread[i] = near * smooth(0.02, 0.1, (s1[i] - s9[i]) / mean);
    const pillow = ((1 - (1 - 2 * p) ** 2.6) * (1 - (1 - 2 * q) ** 2.6)) ** 0.55, folds = clamp((s5[i] - s30[i]) / mean, -0.3, 0.3) * smooth(0.5, 0.05, Math.min(p, q));
    high[i] = 0.0105 * pillow + 0.005 * folds + 0.0016 * clamp((light[i] - s5[i]) / mean, -0.3, 0.3);
    const shade = (light[i] / s30[i]) * (s30[i] / mean) ** 0.3; // the photo's own light from one side mostly goes, the game brings its own
    for (let k = 0; k < 3; k++) rgb[3 * i + k] = CLOTH * shade ** 0.9 * (0.9 + 0.1 * pillow);
  }
  const lines = softened(thread, size, size, 1);
  for (let i = 0; i < n; i++) { const t = clamp(1.3 * lines[i]); high[i] += 0.0022 * t; for (let k = 0; k < 3; k++) rgb[3 * i + k] += (0.96 * clamp(light[i] / s5[i], 0.8, 1.15) - rgb[3 * i + k]) * 0.85 * t; }
  if (STARS) {
    const wide = Math.round(half * 0.52), star = await photo("rainbow-puffer/star.webp", wide), cover = new Float32Array(n), sheen = new Float32Array(n).fill(1); let bright = 0, all = 0;
    for (let i = 0; i < wide * wide; i++) { bright += LINEAR[star[4 * i]] * star[4 * i + 3]; all += star[4 * i + 3]; }
    for (const [cx, cy] of [[0.5, 0], [1.5, 1]]) for (let y = 0; y < wide; y++) for (let x = 0; x < wide; x++) {
      const i = ((Math.round(cy * half + y - wide * 0.5) + size) % size) * size + ((Math.round(cx * half + x - wide * 0.5) + size) % size), o = 4 * (y * wide + x);
      cover[i] = star[o + 3] / 255; sheen[i] = LINEAR[star[o]] / (bright / all);
    }
    const dome = [3, 7, 14].map((r) => softened(cover, size, size, r));
    for (let i = 0; i < n; i++) { const c = cover[i]; stars[i] = c; high[i] += c * 0.0022 * (dome[0][i] + dome[1][i] + dome[2][i]) + 0.0014 * c * clamp(sheen[i] - 1, -0.5, 0.5); for (let k = 0; k < 3; k++) rgb[3 * i + k] += (clamp(0.92 * sheen[i] ** 0.8, 0.3, 1) - rgb[3 * i + k]) * c; }
  }
  return pictures(rgb, high, size, 2 * DIAMOND, 2 * DIAMOND, { rough: 0.6, shiny: (i) => 0.12 * stars[i] - 0.15 * lines[i], dark: 0.55, gloss: 0.8, quality: 86 });
}
/** A plain repeating cloth from its photo, dyed: brighter threads lie higher. */
export async function cloth(file, { size, wide, dye, high, rough, dark = 0.8, own = 1, turn = 0 }) {
  const n = size * size, meta = await sharp(path.join(PRINTS, file)).metadata(), data = await sharp(path.join(PRINTS, file)).rotate(turn).ensureAlpha().resize(size, size, { fit: "fill" }).raw().toBuffer(), light = Float32Array.from({ length: n }, (_, i) => 0.3 * LINEAR[data[4 * i]] + 0.6 * LINEAR[data[4 * i + 1]] + 0.1 * LINEAR[data[4 * i + 2]]);
  let mean = 0; for (const v of light) mean += v / n;
  const steps = [1, 3, 8, 24].map((r) => softened(light, size, size, (r * size) / 768)), heights = new Float32Array(n), rgb = new Float32Array(3 * n);
  for (let i = 0; i < n; i++) { heights[i] = high * (0.35 * clamp((steps[0][i] - steps[1][i]) / mean, -1, 1) + 0.6 * clamp((steps[1][i] - steps[2][i]) / mean, -1, 1) + clamp((steps[2][i] - steps[3][i]) / mean, -1, 1)); for (let k = 0; k < 3; k++) rgb[3 * i + k] = dye[k] * clamp((light[i] / mean) ** own, 0.2, 1.6); }
  return pictures(rgb, heights, size, wide, (wide * (turn % 180 ? meta.width / meta.height : meta.height / meta.width)), { rough, dark });
}
/** The cream cord along the seams: two strands twisted, of fine threads. */
export async function twisted() {
  const size = 128, n = size * size, high = new Float32Array(n), rgb = new Float32Array(3 * n), wave = (x) => Math.abs(Math.sin(Math.PI * x));
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = y * size + x, [u, v] = [x / size, y / size], strand = wave(2 * u + 2 * v) ** 0.6, fine = wave(9 * u - 5 * v); high[i] = 0.0016 * strand + 0.00025 * fine;
    for (let k = 0; k < 3; k++) rgb[3 * i + k] = CREAM[k] * (0.62 + 0.3 * strand + 0.06 * fine);
  }
  return pictures(rgb, high, size, 0.028, 0.028, { rough: 0.8, dark: 0.8 });
}
/** The zip: gold teeth between two tapes with a cord along each edge, exactly as wide as its strip. */
export const ZIP_WIDE = 0.078, ZIP_TALL = (ZIP_WIDE / 0.8) * (1115 / 1254); // the size of the photo on the jacket; a fifth of its plain tape is left out, so the teeth are larger
export async function zipper() {
  const size = 512, n = size * size, data = await photo("rainbow-puffer/zip.webp", 2 * size, size), rgb = new Float32Array(3 * n), light = new Float32Array(n), gold = new Float32Array(n);
  const side = (i) => { const h = 0.8 * Math.abs(((i % size) + 0.5) / size - 0.5); return h < 0.26 ? h : h + 0.1; }; // how far from the middle in the photo
  for (let i = 0; i < n; i++) {
    const x = clamp(Math.floor((0.5 + Math.sign((i % size) + 0.5 - size / 2) * side(i)) * 2 * size), 0, 2 * size - 2), at = 4 * (Math.floor(i / size) * 2 * size + x), c = [0, 1, 2].map((k) => (LINEAR[data[at + k]] + LINEAR[data[at + 4 + k]]) / 2); rgb.set(c, 3 * i); light[i] = c[0]; gold[i] = smooth(0.3, 0.5, (c[0] - c[2]) / (c[0] + 1e-3)) * (1 - smooth(0.135, 0.145, side(i)));
  }
  const near = softened(gold, size, size, 2).map((x) => smooth(0.3, 0.7, x)), dome = softened(near, size, size, 5), [a, b, c] = [2, 8, 24].map((r) => softened(light, size, size, r)), high = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const cord = Math.sqrt(clamp(1 - ((side(i) - 0.44) / 0.062) ** 2)); high[i] = 0.0032 * near[i] * dome[i] + 0.0034 * cord + (1 - near[i]) * (0.003 * (a[i] - b[i]) + 0.0025 * (b[i] - c[i]) + 0.0012 * (light[i] - a[i])) + 0.0006 * near[i] * (a[i] - b[i]);
    const cream = clamp(light[i] / 0.72) ** 0.8, shine = 0.35 + 0.75 * clamp(light[i] / 0.7) ** 0.7; for (let k = 0; k < 3; k++) rgb[3 * i + k] = near[i] * clamp([1.02, 0.66, 0.17][k] * shine) + (1 - near[i]) * CREAM[k] * cream;
  }
  return pictures(rgb, high, size, ZIP_WIDE, ZIP_TALL, { rough: 0.82, shiny: (i) => 0.5 * near[i], metal: (i) => 0.8 * near[i], dark: 0.7, quality: 88 });
}

// ---- the mesh
/** The points of a mesh with everything they carry. */
export function open({ g, acc }, primitive, at) {
  const count = g.accessors[primitive.attributes.POSITION].count, lists = Object.fromEntries(Object.entries(primitive.attributes).map(([name, i]) => [name, acc(i)]));
  const targets = (primitive.targets || []).map((t) => Object.fromEntries(Object.entries(t).map(([name, i]) => [name, acc(i)]))), row = (list, i) => Array.from(list.subarray((i * list.length) / count, ((i + 1) * list.length) / count));
  return {
    points: Array.from({ length: count }, (_, i) => ({
      raw: row(lists.POSITION, i), p: V(...row(lists.POSITION, i)).applyMatrix4(at), n: row(lists.NORMAL, i), uv: row(lists.TEXCOORD_0, i),
      bones: row(lists.JOINTS_0, i).map((b, k) => [b, lists.WEIGHTS_0[4 * i + k]]).filter(([, w]) => w > 0), morphs: targets.map((t) => Object.fromEntries(Object.entries(t).map(([name, l]) => [name, row(l, i)]))),
    })), index: Array.from(acc(primitive.indices)),
  };
}
export const mix = (a, b, t) => {
  const bones = new Map(); for (const [q, s] of [[a, 1 - t], [b, t]]) for (const [bone, w] of q.bones) bones.set(bone, (bones.get(bone) || 0) + s * w);
  const best = [...bones].sort((x, y) => y[1] - x[1]).slice(0, 4), sum = best.reduce((s, [, w]) => s + w, 0), blend = (x, y) => x.map((v, i) => v + (y[i] - v) * t);
  return { arm: a.arm + (b.arm - a.arm) * t, raw: blend(a.raw, b.raw), p: a.p.clone().lerp(b.p, t), n: blend(a.n, b.n), uv: blend(a.uv, b.uv), bones: best.map(([bone, w]) => [bone, w / sum]), morphs: a.morphs.map((m, k) => Object.fromEntries(Object.keys(m).map((name) => [name, blend(m[name], b.morphs[k][name])]))) };
};
export const weld = (points) => { const ids = new Map(); return points.map(({ p }) => { const key = p.toArray().map((x) => Math.round(x * 20000)).join(); if (!ids.has(key)) ids.set(key, ids.size); return ids.get(key); }); };
/** Cuts all triangles along the line where `field` (a number per point) is 0, so that a seam there is a clean line. Edges that reach further than `far` stay whole. */
export function cutAlong(mesh, field, far = Infinity) {
  const { points, index } = mesh, next = [], made = new Map(), side = (i) => (Math.abs(field[i]) < 0.02 ? 0 : Math.sign(field[i])), crossed = (a, b) => side(a) * side(b) < 0 && Math.abs(field[a]) < far && Math.abs(field[b]) < far;
  const between = (a, b) => { const key = a < b ? `${a}_${b}` : `${b}_${a}`; if (!made.has(key)) { const [x, y] = a < b ? [a, b] : [b, a]; made.set(key, points.length); points.push(mix(points[x], points[y], field[x] / (field[x] - field[y]))); field.push(0); } return made.get(key); };
  for (let t = 0; t < index.length; t += 3) {
    const c = index.slice(t, t + 3), cuts = [0, 1, 2].filter((k) => crossed(c[k], c[(k + 1) % 3]));
    if (!cuts.length) next.push(...c);
    else if (cuts.length === 1) { const [k] = cuts, [a, b, d] = [c[k], c[(k + 1) % 3], c[(k + 2) % 3]], m = between(a, b); next.push(a, m, d, m, b, d); }
    else { const k = [0, 1, 2].find((k) => cuts.includes(k) && cuts.includes((k + 2) % 3)), [a, b, d] = [c[k], c[(k + 1) % 3], c[(k + 2) % 3]], m = between(a, b), q = between(a, d); next.push(a, m, q, m, b, d, m, d, q); }
  }
  mesh.index = next;
}
/** Numbers per place whose slope is as close as possible to `slope(triangle)`: the way along the cloth. tris: lists of three places. */
export function along(tris, places, slope) {
  const ids = new Map(), id = (i) => ids.get(i) ?? (ids.set(i, ids.size), ids.size - 1), T = tris.map((t) => t.map(id)), at = [...ids.keys()].map((i) => places[i]), n = at.length, b = new Float64Array(n), links = Array.from({ length: n }, () => new Map());
  T.forEach((t, k) => {
    const [A, B, C] = t.map((i) => at[i]), normal = B.clone().sub(A).cross(C.clone().sub(A)), twice = normal.length(); if (twice < 1e-10) return;
    const e = [C.clone().sub(B), A.clone().sub(C), B.clone().sub(A)], unit = normal.divideScalar(twice), g = e.map((v) => unit.clone().cross(v).divideScalar(twice)), wish = slope(tris[k], unit);
    for (let i = 0; i < 3; i++) { b[t[i]] += (twice / 2) * g[i].dot(wish); for (let j = 0; j < 3; j++) links[t[i]].set(t[j], (links[t[i]].get(t[j]) || 0) + (twice / 2) * g[i].dot(g[j])); }
  });
  const rows = links.map((m) => [...m]), D = links.map((m, i) => m.get(i) || 1), times = (x) => { const y = new Float64Array(n); rows.forEach((r, i) => { for (const [j, w] of r) y[i] += w * x[j]; }); return y; };
  const x = new Float64Array(n), r = Float64Array.from(b), z = r.map((v, i) => v / D[i]), p = Float64Array.from(z), dot = (a, c) => { let s = 0; for (let i = 0; i < n; i++) s += a[i] * c[i]; return s; }; let rz = dot(r, z); const goal = 1e-16 * rz;
  for (let round = 0; round < 4000 && rz > goal; round++) { const q = times(p), a = rz / dot(p, q); for (let i = 0; i < n; i++) { x[i] += a * p[i]; r[i] -= a * q[i]; z[i] = r[i] / D[i]; } const now = dot(r, z), k = now / rz; rz = now; for (let i = 0; i < n; i++) p[i] = z[i] + k * p[i]; }
  return (i) => x[ids.get(i)];
}

export const old = {}; // the old colour picture says which part is gold, strap or cuff
export async function oldColours({ g, bin }, primitive) {
  const texture = g.textures[g.materials[primitive.material].pbrMetallicRoughness.baseColorTexture.index], view = g.bufferViews[g.images[texture.extensions?.EXT_texture_webp?.source ?? texture.source].bufferView], from = view.byteOffset || 0;
  const key = `${view.byteLength}`; if (!old[key]) { const { data, info } = await sharp(bin.subarray(from, from + view.byteLength)).removeAlpha().raw().toBuffer({ resolveWithObject: true }); old[key] = (u, v) => { const o = 3 * (clamp(Math.floor(v * info.height), 0, info.height - 1) * info.width + clamp(Math.floor(u * info.width), 0, info.width - 1)); return [data[o], data[o + 1], data[o + 2]]; }; }
  return old[key];
}

/** Something to send rays at. list: triangles whose w are places; more: other points and their triangles. */
export const solidOf = (places, list, more = []) => new MeshBVH(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(Float32Array.from([...places, ...more[0] || []].flatMap((p) => p.toArray())), 3)).setIndex([...list.flatMap((t) => t.w), ...(more[1] || []).map((i) => i + places.length)]), { indirect: true });
/** How much of the sky each place sees, 0 to 1: the soft shade under arms and flaps. all: the cloth and the body below, as solid() makes it. */
export function skyShade(places, tris, all) {
  const ray = new THREE.Ray();
  const facing = places.map(() => V(0, 0, 0)), RAYS = 96, sky = Array.from({ length: RAYS }, (_, i) => { const r = Math.sqrt((i + 0.5) / RAYS), a = i * 2.399963; return [r * Math.cos(a), r * Math.sin(a), Math.sqrt(1 - r * r)]; });
  for (const { w } of tris) { const [A, B, C] = w.map((i) => places[i]), n = B.clone().sub(A).cross(C.clone().sub(A)); for (const i of w) facing[i].add(n); }
  let seen = places.map((p, i) => {
    const n = facing[i].normalize(), x = Math.abs(n.y) < 0.9 ? V(0, 1, 0).cross(n).normalize() : V(1, 0, 0).cross(n).normalize(), y = n.clone().cross(x); let light = 0; ray.origin.copy(p).addScaledVector(n, 0.006);
    for (const [a, b, c] of sky) { ray.direction.set(0, 0, 0).addScaledVector(x, a).addScaledVector(y, b).addScaledVector(n, c); const hit = all.raycastFirst(ray, THREE.DoubleSide, 0, 0.22); light += hit ? smooth(0, 0.22, hit.distance) * 0.8 : 1; }
    return light / RAYS;
  });
  const beside = places.map(() => new Set()); for (const { w } of tris) for (let k = 0; k < 3; k++) { beside[w[k]].add(w[(k + 1) % 3]); beside[w[(k + 1) % 3]].add(w[k]); }
  for (let round = 0; round < 3; round++) seen = seen.map((v, i) => { let s = 0; for (const j of beside[i]) s += seen[j]; return beside[i].size ? 0.4 * v + (0.6 * s) / beside[i].size : v; });
  return seen;
}
export const shaded = (seen, tone) => { const k = clamp(0.32 + 0.78 * seen); return tone.map((c) => c * k ** (1.25 - 0.5 * Math.min(1, c))); };
/** Sews round cords onto a mesh. cord(path, out, closed): path: places in a row; out: the way away from the cloth there. The cord moves with the cloth below it. */
export function cordsOn({ points, tris, of, back, all, thick: CORD = 0.0045 }) {
  const nearest = (p) => all.closestPointToPoint(p);
  const ground = tris.slice(), underOf = (face, p) => { const t = ground[Math.min(face, ground.length - 1)], [a, b, c] = t.c.map((i) => points[i]), k = THREE.Triangle.getBarycoord(p, a.p, b.p, c.p, V(0, 0, 0)).toArray().map((x) => clamp(x)), s = k[0] + k[1] + k[2], ab = mix(a, b, k[1] / (k[0] + k[1] || 1)); return { ...mix(ab, c, k[2] / s), place: t.w[k.indexOf(Math.max(...k))] }; };
  const cord = (path, out, closed) => {
    const sides = 7, count = path.length, first = points.length; let long = 0; const lengths = path.map((p, i) => (long += i ? p.distanceTo(path[i - 1]) : 0)), whole = long + (closed ? path[0].distanceTo(path[count - 1]) : 0), stretch = closed ? Math.round(whole / 0.028) * 0.028 / whole : 1;
    let below = path.map((p) => underOf(nearest(p).faceIndex, p)); for (let round = 0; round < 4; round++) below = below.map((q, i) => { const [a, b] = [i - 1, i + 1].map((j) => below[closed ? (j + count) % count : clamp(j, 0, count - 1)]); return { ...mix(mix(a, b, 0.5), q, 0.5), place: q.place }; });
    path.forEach((p, i) => {
      const before = path[closed ? (i + count - 1) % count : Math.max(0, i - 1)], after = path[closed ? (i + 1) % count : Math.min(count - 1, i + 1)], t = after.clone().sub(before).normalize(), n = out[i].clone().addScaledVector(t, -out[i].dot(t)).normalize(), b = t.clone().cross(n), end = closed ? 1 : Math.sqrt(clamp((Math.min(i, count - 1 - i) + 0.15) / 2)), under = below[i];
      for (let k = 0; k < sides; k++) { const a = (2 * Math.PI * k) / sides, r = n.clone().multiplyScalar(Math.cos(a)).addScaledVector(b, Math.sin(a)), q = p.clone().addScaledVector(r, CORD * end); points.push({ ...under, p: q, raw: q.clone().applyMatrix4(back).toArray(), n: r.toArray() }); of.push(under.place); }
    });
    for (let i = 0; i < count - (closed ? 0 : 1); i++) for (let k = 0; k < sides; k++) {
      const j = (i + 1) % count, l = (k + 1) % sides, [a, b, c, d] = [[i, k], [j, k], [j, l], [i, l]].map(([x, y]) => first + x * sides + y), [v, w] = [lengths[i] * stretch, (j ? lengths[j] : whole) * stretch], [x, y] = [(0.028 * k) / sides, (0.028 * (k + 1)) / sides];
      tris.push({ c: [a, b, c], w: [], kind: "Cord", uv: [[x, v], [x, w], [y, w]] }, { c: [a, c, d], w: [], kind: "Cord", uv: [[x, v], [y, w], [y, v]] });
    }
  };
  return { cord, ground };
}
/**
 * Writes the mesh back into the friend's file, one part per cloth, and returns the parts. The new pictures take the places of the old ones.
 * tris: [{ c: three points, uv: metres along the cloth, kind }]; tone(t, point, i): the colour of a point; name: of the materials.
 */
export function sewn(file, primitive, { points, tris, kinds, cloths, tone, name, tell }) {
  const { g, add } = file;
  const sourceOf = (k) => g.textures[k].extensions?.EXT_texture_webp?.source ?? g.textures[k].source, picturesOf = (m) => [m.pbrMetallicRoughness?.baseColorTexture, m.pbrMetallicRoughness?.metallicRoughnessTexture, m.normalTexture, m.occlusionTexture, m.emissiveTexture].filter(Boolean).map((x) => sourceOf(x.index));
  const elsewhere = new Set(g.materials.filter((_, i) => i !== primitive.material).flatMap(picturesOf)), free = [...new Set(picturesOf(g.materials[primitive.material]))].filter((i) => !elsewhere.has(i)), freeMaterial = [primitive.material]; // the new pictures take the places of the old ones
  const material = {}, picture = (called, data) => {
    file.sewnPictures ??= new Map(); if (file.sewnPictures.has(data)) return { index: file.sewnPictures.get(data) };
    const twin = g.images.findIndex((x) => { const b = g.bufferViews[x.bufferView]; return /^Rainbow_/.test(x.name) && b?.new === undefined && b.byteLength === data.length && data.equals(file.bin.subarray(b.byteOffset || 0, (b.byteOffset || 0) + data.length)); }); // another piece of the set has the same cloth
    if (twin >= 0) { const known = g.textures.findIndex((x) => x.extensions?.EXT_texture_webp?.source === twin); file.sewnPictures.set(data, known); return { index: known }; }
    const i = free.shift() ?? g.images.push({ mimeType: "image/webp", bufferView: 0 }) - 1; g.images[i].name = `Rainbow_${called}`; file.swapPicture(i, data);
    g.textures.push({ sampler: repeat, extensions: { EXT_texture_webp: { source: i } } }); file.sewnPictures.set(data, g.textures.length - 1); return { index: g.textures.length - 1 };
  };
  const repeat = (g.samplers ??= []).push({ magFilter: 9729, minFilter: 9987, wrapS: 10497, wrapT: 10497 }) - 1, parts = [];
  for (const kind of kinds) {
    const list = tris.filter((t) => t.kind === kind), c = cloths[kind]; if (!list.length) continue;
    const own = new Map(), rows = [], order = [];
    for (const t of list) t.c.forEach((i, k) => {
      const [u, v] = t.uv[k], [x, y] = c ? [u / c.wide, -v / c.tall] : [0, 0], key = `${i}_${x.toFixed(3)}_${y.toFixed(3)}`;
      if (!own.has(key)) {
        own.set(key, rows.length); rows.push({ q: points[i], uv: [x, y], tone: tone(t, points[i], i) });
      }
      order.push(own.get(key));
    });
    const n = rows.length, position = new Int16Array(4 * n), normal = new Int8Array(4 * n), low = [9e9, 9e9, 9e9], high = low.map((x) => -x), bones = new Uint8Array(4 * n), weights = new Uint8Array(4 * n);
    rows.forEach(({ q }, i) => {
      q.raw.forEach((x, k) => { const w = Math.round(x * 32767); position[4 * i + k] = w; low[k] = Math.min(low[k], w); high[k] = Math.max(high[k], w); });
      V(...q.n).normalize().toArray().forEach((x, k) => { normal[4 * i + k] = Math.round(x * 127); });
      let left = 255; q.bones.forEach(([b, w], k) => { bones[4 * i + k] = b; weights[4 * i + k] = Math.round(255 * w); left -= weights[4 * i + k]; }); weights[4 * i] += left;
    });
    const put = (list2, type, more) => add(list2, type, { target: 34962, ...more }), part = { attributes: { POSITION: put(position, "VEC3", { normalized: true, stride: 8 }), NORMAL: put(normal, "VEC3", { normalized: true, stride: 4 }), TEXCOORD_0: put(Float32Array.from(rows.flatMap((r) => r.uv)), "VEC2"), COLOR_0: put(Float32Array.from(rows.flatMap((r) => r.tone)), "VEC3"), JOINTS_0: put(bones, "VEC4"), WEIGHTS_0: put(weights, "VEC4", { normalized: true }) } };
    Object.assign(g.accessors[part.attributes.POSITION], { min: low, max: high });
    part.targets = (primitive.targets || []).map((target, t) => Object.fromEntries(Object.keys(target).map((name) => {
      const a = g.accessors[target[name]], [Kind, whole, wide] = { 5120: [Int8Array, 127, 4], 5122: [Int16Array, 32767, 4], 5126: [Float32Array, 1, 3] }[a.componentType], numbers = new Kind(wide * n), [lo, hi] = [[9e9, 9e9, 9e9], [-9e9, -9e9, -9e9]];
      rows.forEach(({ q }, i) => q.morphs[t][name].forEach((x, k) => { const w = Kind === Float32Array ? x : Math.round(x * (a.normalized ? whole : 1)); numbers[wide * i + k] = w; lo[k] = Math.min(lo[k], w); hi[k] = Math.max(hi[k], w); }));
      const id = add(numbers, "VEC3", { target: 34962, normalized: !!a.normalized, stride: wide * Kind.BYTES_PER_ELEMENT }); if (name === "POSITION") Object.assign(g.accessors[id], { min: lo, max: hi }); return [name, id];
    })));
    part.indices = add(Uint16Array.from(order), "SCALAR", { target: 34963 });
    if (c) { const orm = picture(`${kind}_Light`, c.orm); material[kind] = { name: `${name}_${kind}`, doubleSided: true, pbrMetallicRoughness: { baseColorTexture: picture(`${kind}_Colour`, c.map), metallicRoughnessTexture: orm, metallicFactor: /Zip|Gold/.test(kind) ? 1 : 0, roughnessFactor: 1 }, normalTexture: picture(`${kind}_Bumps`, c.normal), occlusionTexture: { ...orm }, extras: { relief: c.relief, ...(c.fur ? { fur: c.fur } : {}), ...(c.band ? { band: c.band } : {}) } }; }
    else material[kind] = kind === "Gold" ? { name: `${name}_Gold`, doubleSided: true, pbrMetallicRoughness: { baseColorFactor: [...GOLD, 1], metallicFactor: 0.85, roughnessFactor: 0.32 } } : { name: `${name}_${kind}`, doubleSided: true, pbrMetallicRoughness: { baseColorFactor: [...CREAM, 1], metallicFactor: 0, roughnessFactor: 0.8 } };
    part.material = freeMaterial.shift() ?? g.materials.length; g.materials[part.material] = material[kind]; parts.push(part);
    if (tell) console.log(kind, list.length, "triangles", n, "points");
  }
  return parts;
}

// ---- gold: buttons, the star at the zip, its ring and slider. All lie in their own x/y plane and look along +z, in metres.
/** Polished gold with the finest hammer marks and hairlines, so that it glitters a little instead of looking like plastic. */
export async function golden() {
  const size = 256, n = size * size, high = new Float32Array(n), rgb = new Float32Array(3 * n), roll = ((x) => () => (x = (x * 16807) % 2147483647) / 2147483647)(11), marks = Array.from({ length: 90 }, () => [roll() * size, roll() * size, 9 + 11 * roll()]), wrap = (d) => d - size * Math.round(d / size);
  const lines = Array.from({ length: 70 }, () => { const a = (roll() - 0.5) * 0.9; return [roll() * size, roll() * size, Math.cos(a), Math.sin(a), 12 + 30 * roll()]; });
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let h = 0; for (const [a, b, r] of marks) { const d = Math.hypot(wrap(x - a), wrap(y - b)) / r; if (d < 1) h -= (1 - d * d) ** 2; }
    let l = 0; for (const [a, b, c, e, r] of lines) { const u = wrap(x - a), v = wrap(y - b), t = u * c + v * e, w = Math.abs(v * c - u * e); if (Math.abs(t) < r && w < 1) l = Math.max(l, (1 - w) * (1 - Math.abs(t) / r)); }
    const i = y * size + x; high[i] = 0.00006 * h - 0.00003 * l; for (let k = 0; k < 3; k++) rgb[3 * i + k] = GOLDEN[k] * (1 + 0.02 * h - 0.06 * l);
  }
  return pictures(rgb, high, size, 0.04, 0.04, { rough: 0.34, metal: () => 0.92, dark: 0.3, gloss: 0.4, quality: 88 });
}
/** Darker where the gold lies deep, so the raised parts stand out: marks every point of a shape with a number 0 (deep) to 1. */
const marked = (s, f) => { const P = s.g.attributes.position; for (let i = 0; i < P.count; i++) { s.pat[2 * i] = f(P.getX(i), P.getY(i), P.getZ(i)); s.pat[2 * i + 1] = 0; } return s; };
const bump = (x, w) => Math.exp(-((x / w) ** 2)), reach = (outline) => { const far = new Float32Array(720); for (let i = 0; i < 2880; i++) { const [x, y] = outline(i / 2880), k = Math.round((Math.atan2(y, x) / (2 * Math.PI) + 1) * 720) % 720; far[k] = Math.max(far[k], Math.hypot(x, y)); } for (let k = 0; k < 720; k++) if (!far[k]) far[k] = far[(k + 719) % 720]; return (x, y) => { const a = ((Math.atan2(y, x) / (2 * Math.PI) + 1) * 720) % 720, i = Math.floor(a), t = a - i; return Math.hypot(x, y) / (far[i % 720] * (1 - t) + far[(i + 1) % 720] * t); }; };
/** A round button: a raised rim, a bowl, and a star with clear points in it. r: half as wide. */
export function goldButton(r) {
  const outline = starOutline(0.6 * r, 0.54, 0.14), whole = reach(outline), bowl = (f) => smooth(0.93, 0.78, f), disc = cushion((t) => [r * Math.cos(2 * Math.PI * t), r * Math.sin(2 * Math.PI * t)], 0.36 * r, { around: 44, rings: 12, back: 0.22, p: 3.4, crease: (x, y) => -0.2 * r * bowl(Math.hypot(x, y) / r) });
  const star = cushion(outline, 0.13 * r, { around: 60, rings: 5, back: 0, p: 4, crease: (x, y) => 0.1 * r * (1 - Math.min(1, whole(x, y))) }); star.g.translate(0, 0, 0.13 * r);
  return [marked(disc, (x, y, z) => { const f = Math.hypot(x, y) / r; return z < 0 ? 0.6 : 1 - 0.62 * bowl(f) * smooth(1.5, 0.95, whole(x, y)) - 0.15 * bowl(f); }), marked(star, (x, y) => 1 - 0.3 * smooth(0.8, 1, whole(x, y)))];
}
/** The star at the zip: puffy, with a raised rim and a small star on it. r: from the middle to a tip. */
export function goldStar(r, high = 0.24 * r) {
  const outline = starOutline(r, 0.6, 0.24), whole = reach(outline), small = reach(starOutline(0.5 * r, 0.6, 0.24)), form = (x, y) => { const f = whole(x, y), s = small(x, y); return -0.42 * high * smooth(0.9, 0.74, f) + 0.5 * high * smooth(1.06, 0.45, s); };
  return [marked(cushion(outline, high, { around: 100, rings: 18, back: 0.7, p: 2.8, crease: form }), (x, y, z) => (z < 0 ? 0.7 : 1 - 0.6 * smooth(0.95, 0.78, whole(x, y)) * smooth(0.84, 1.1, small(x, y))))];
}
/** A ring of gold wire: wide and high from middle to middle, thick: half as thick as the wire. */
export const goldRing = (wide, high, thick, seg = 28) => marked(tube(Array.from({ length: 24 }, (_, i) => [wide * Math.cos((i / 24) * 2 * Math.PI), high * Math.sin((i / 24) * 2 * Math.PI), 0]), { closed: true, a: thick, b: thick, mid: [0, 0, 0], seg, round: 10 }), () => 1);
/** The slider of the zip: wide above, narrow below, with a bridge the ring hangs on. */
export function goldSlider(w, h) {
  const outline = rounded([[-0.78 * w, h], [0.78 * w, h], [w, 0.25 * h], [0.62 * w, -h], [-0.62 * w, -h], [-w, 0.25 * h]], 0.2), far = reach(outline);
  return [marked(cushion(outline, 0.34 * w, { around: 48, rings: 9, back: 0.5, p: 3.2, crease: (x, y) => -0.1 * w * smooth(0.88, 0.7, far(x, y)) }), (x, y, z) => (z < 0 ? 0.6 : 1 - 0.45 * smooth(0.95, 0.75, far(x, y)))), marked(tube([[0, 0.72 * h, 0.2 * w], [0, 0.5 * h, 0.72 * w], [0, -0.1 * h, 0.82 * w], [0, -0.62 * h, 0.66 * w], [0, -0.82 * h, 0.2 * w]], { a: 0.13 * w, b: 0.24 * w, mid: [0, 0, -w], seg: 20, round: 10, flat: 2.6 }), () => 1)];
}
export const goldTone = (deep) => { const k = 0.42 + 0.58 * deep; return [k, k ** 1.25, k ** 1.7]; }; // a deeper, redder gold in the hollows
