// Strawberry Leggings: the Pastel Leggings with neat edges and little strawberries. Run in the repo root:
//
//   node tools/wardrobe/strawberry_leggings.mjs [cat bear penguin] [--out <folder>]
//
// Reads public/models/pastel-leggings-<cat|bear|penguin>.glb (not changed) and writes strawberry-leggings-<...>.glb.
// Koala, kangaroo and tiger wear the cat's, like with the Pastel Leggings.
//   edges    the waist and the two hems are smoothed (the Pastel Leggings have small nicks there)
//   picture  every strawberry and flower is laid on the cloth by itself, so none is stretched between the legs
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp"; // comes with Next.js
import { REPO, openGlb } from "../character/control_rig/glb.mjs";

const MODELS = path.join(REPO, "public/models");
const argv = process.argv.slice(2), at = argv.indexOf("--out");
const OUT = at >= 0 ? path.resolve(argv.splice(at, 2)[1]) : MODELS;
const FRIENDS = argv.length ? argv : ["cat", "bear", "penguin"];
const SIZE = 1024; // pixels of the picture
const CREAM = [255, 241, 228], PINK = [245, 139, 166], LIGHT = [255, 208, 220];
const BAND = 0.02, LINE = 0.004; // metres: the pink edge and the light line beside it
const BERRY = 0.046, FLOWER = 0.021; // metres high
const BETWEEN = 0.066; // metres from strawberry to strawberry

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = (a) => Math.hypot(...a);
const unit = (a) => { const l = len(a) || 1; return a.map((x) => x / l); };
const mixed = (points, weights) => [0, 1, 2].map((k) => points.reduce((sum, p, i) => sum + p[k] * weights[i], 0));

const berrySvg = `<svg xmlns="http://www.w3.org/2000/svg" width="192" height="256" viewBox="-2.1 -2.7 4.2 5.6"><path d="M0 2.5C-1.1 2.1-2 .7-2-.5-2-1.5-1.2-1.9 0-1.7 1.2-1.9 2-1.5 2-.5 2 .7 1.1 2.1 0 2.5Z" fill="#f0607e"/><path d="M-1.45-.3C-1.4-1-1-1.3-.5-1.3" stroke="#ff9db0" stroke-width=".28" stroke-linecap="round" fill="none"/><g fill="#fff3c4">${[[-0.9, 0.1], [0, -0.35], [0.95, 0], [-0.45, 0.95], [0.5, 0.85], [0, 1.65]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx=".15" ry=".23"/>`).join("")}</g><path d="M0-1.25C-.5-.75-1-.95-1.45-1.2-.95-1.45-.75-1.75-.2-1.8L-.1-2.5.15-2.5.2-1.8C.75-1.75.95-1.45 1.45-1.2 1-.95.5-.75 0-1.25Z" fill="#7cc48a"/></svg>`;
const flowerSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="192" height="192" viewBox="-1.35 -1.35 2.7 2.7">${[0, 72, 144, 216, 288].map((turn) => `<ellipse cx="0" cy="-.66" rx=".48" ry=".6" fill="#ff9fba" transform="rotate(${turn})"/>`).join("")}<circle r=".36" fill="#ffd873"/></svg>`;
const stamp = async (svg, high) => {
  const { data, info } = await sharp(Buffer.from(svg)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data, w: info.width, h: info.height, high, wide: (high * info.width) / info.height };
};
const STAMPS = { berry: await stamp(berrySvg, BERRY), flower: await stamp(flowerSvg, FLOWER) };

/** Points on the same spot count as one: number of the first such point, per point. */
function spotsOf(points) {
  const first = new Map();
  return points.map((p, i) => { const id = p.map((x) => Math.round(x * 20000)).join(); if (!first.has(id)) first.set(id, i); return first.get(id); });
}

/** The open edges [from, to], walked with the cloth on the left. */
function openEdges(spot, triangles) {
  const edges = new Set(triangles.flatMap(([a, b, c]) => [[a, b], [b, c], [c, a]].map((edge) => edge.map((i) => spot[i]).join())));
  return [...edges].map((edge) => edge.split(",").map(Number)).filter(([a, b]) => a !== b && !edges.has(`${b},${a}`));
}

/** The open edges as rings of points. A ring that touches itself becomes two rings. */
function ringsOf(open) {
  const next = new Map();
  for (const [a, b] of open) next.set(a, [...(next.get(a) || []), b]);
  const rings = [];
  for (const start of next.keys()) {
    while (next.get(start).length) {
      const way = [start];
      while (next.get(way.at(-1))?.length) {
        const to = next.get(way.at(-1)).pop(), before = way.indexOf(to);
        if (before < 0) { way.push(to); continue; }
        rings.push(way.splice(before)); // back at a point of this walk: that part is a ring
        if (!way.length) break;
        way.push(to);
      }
    }
  }
  return rings;
}

/** Closes the tiny holes beside an edge and takes off crumbs that hang on by one point, so the edge is one clean line. */
function tidyEdges(points, normals, triangles) {
  const spot = spotsOf(points);
  let list = triangles;
  for (let round = 0; round < 4; round++) {
    const small = ringsOf(openEdges(spot, list)).filter((ring) => ring.length < 30);
    if (!small.length) break;
    for (const ring of small) {
      const around = ring.slice(1, -1).map((_, i) => cross(sub(points[ring[i + 1]], points[ring[0]]), sub(points[ring[i + 2]], points[ring[0]]))).reduce((a, b) => a.map((x, k) => x + b[k]), [0, 0, 0]);
      if (dot(around, normals[ring[0]]) > 0) { const crumb = new Set(ring); list = list.filter((t) => !t.every((i) => crumb.has(spot[i]))); }
      else list = [...list, ...ring.slice(1, -1).map((_, i) => [ring[0], ring[i + 2], ring[i + 1]])];
    }
  }
  return list;
}

/** Smooths the waist and the hems along their own line. The cloth next to an edge moves along a little, and nothing sinks towards the skin. */
function smoothEdges(points, normals, triangles) {
  const spot = spotsOf(points);
  const open = openEdges(spot, triangles);
  const beside = new Map(), near = new Map();
  const link = (map, a, b) => { if (!map.has(a)) map.set(a, new Set()); map.get(a).add(b); };
  for (const [a, b] of open) { link(beside, a, b); link(beside, b, a); }
  for (const t of triangles) for (let k = 0; k < 3; k++) { const a = spot[t[k]], b = spot[t[(k + 1) % 3]]; if (a !== b) { link(near, a, b); link(near, b, a); } }
  const at = new Map([...near.keys()].map((i) => [i, points[i].slice()]));
  const ring = new Set(); // the cloth up to three points from an edge
  let front = [...beside.keys()];
  for (let far = 0; far < 3; far++) front = front.flatMap((i) => [...near.get(i)]).filter((i) => !beside.has(i) && !ring.has(i) && ring.add(i));
  const step = (group, links, strength) => {
    const next = [...group].map((i) => {
      const others = [...links.get(i)].map((j) => at.get(j)), n = normals[i], p = at.get(i);
      const pull = sub(mixed(others, others.map(() => 1 / others.length)), p), out = dot(pull, n);
      return [i, p.map((x, k) => x + strength * (pull[k] - out * n[k]))]; // along the cloth only
    });
    for (const [i, p] of next) at.set(i, p);
  };
  const line = [...beside.keys()].filter((i) => beside.get(i).size === 2);
  for (let round = 0; round < 160; round++) {
    step(line, beside, 0.5);
    step(line, beside, -0.49); // and back, so the opening does not get smaller or larger
    if (round % 2 === 0) step(ring, near, 0.3);
  }
  return { points: points.map((p, i) => at.get(spot[i]) || p), spot, open, moved: Math.max(...line.map((i) => len(sub(at.get(i), points[i])))) };
}

/** Cuts the cloth into flat pieces that face one way each, and lays them side by side on the picture. */
function layOut(points, triangles, spot) {
  const facing = triangles.map(([a, b, c]) => unit(cross(sub(points[b], points[a]), sub(points[c], points[a]))));
  const byEdge = new Map();
  triangles.forEach((t, i) => { for (let k = 0; k < 3; k++) { const id = [spot[t[k]], spot[t[(k + 1) % 3]]].sort((a, b) => a - b).join(); byEdge.set(id, [...(byEdge.get(id) || []), i]); } });
  const next = triangles.map(() => []);
  for (const list of byEdge.values()) for (const a of list) for (const b of list) if (a !== b) next[a].push(b);
  const piece = new Int32Array(triangles.length).fill(-1), ways = [];
  const seeds = [[0, 0, 1], [0, 0, -1], [1, 0, 0], [-1, 0, 0], [0, -1, 0], [0, 1, 0]].map(unit);
  const best = facing.map((n) => seeds.reduce((top, way, k) => (dot(n, way) > dot(n, seeds[top]) ? k : top), 0));
  for (let start = 0; start < triangles.length; start++) {
    if (piece[start] >= 0) continue;
    const mine = ways.length, todo = [start];
    ways.push(best[start]);
    piece[start] = mine;
    while (todo.length) for (const i of next[todo.pop()]) if (piece[i] < 0 && best[i] === best[start]) { piece[i] = mine; todo.push(i); }
  }
  // Crumbs join a neighbour they still face, so there are few cuts.
  for (let round = 0; round < 6; round++) {
    const count = new Array(ways.length).fill(0);
    for (const p of piece) count[p]++;
    piece.forEach((p, i) => { if (count[p] < 40) for (const j of next[i]) if (piece[j] !== p && count[piece[j]] > count[p] && dot(facing[i], seeds[ways[piece[j]]]) > 0.25) { piece[i] = piece[j]; break; } });
  }
  const flat = (p, way) => { const n = seeds[way], up = Math.abs(n[1]) > 0.9 ? [0, 0, 1] : [0, 1, 0], right = unit(cross(up, n)), high = cross(n, right); return [dot(p, right), dot(p, high)]; };
  const boxes = new Map();
  triangles.forEach((t, i) => { const box = boxes.get(piece[i]) || boxes.set(piece[i], [9, 9, -9, -9]).get(piece[i]); for (const v of t) { const [x, y] = flat(points[v], ways[piece[i]]); box[0] = Math.min(box[0], x); box[1] = Math.min(box[1], y); box[2] = Math.max(box[2], x); box[3] = Math.max(box[3], y); } });
  const list = [...boxes].sort((a, b) => b[1][3] - b[1][1] - (a[1][3] - a[1][1])), GAP = 8 / SIZE;
  const fill = (scale) => { let x = GAP, y = GAP, row = 0; const place = new Map(); for (const [id, box] of list) { const w = (box[2] - box[0]) * scale, h = (box[3] - box[1]) * scale; if (x + w + GAP > 1) { x = GAP; y += row + GAP; row = 0; } if (x + w + GAP > 1 || y + h + GAP > 1) return null; place.set(id, [x, y]); x += w + GAP; row = Math.max(row, h); } return place; };
  let scale = 4;
  while (!fill(scale)) scale *= 0.985;
  const place = fill(scale);
  const uv = (v, i) => { const id = piece[i], box = boxes.get(id), [x, y] = flat(points[v], ways[id]), [left, top] = place.get(id); return [left + (x - box[0]) * scale, top + (box[3] - y) * scale]; };
  return { uv, piece, facing, pieces: list.length, scale };
}

/** Where the strawberries and flowers go: evenly spread, the same on both sides, away from the edges. */
function scatter(points, triangles, facing, edgeDistance) {
  let seed = 5;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const sizes = [];
  let sum = 0;
  triangles.forEach(([a, b, c]) => sizes.push((sum += len(cross(sub(points[b], points[a]), sub(points[c], points[a]))))));
  const spots = [];
  for (let i = 0; i < 9000; i++) {
    const x = random() * sum;
    let low = 0, high = sizes.length - 1;
    while (low < high) { const middle = (low + high) >> 1; if (sizes[middle] < x) low = middle + 1; else high = middle; }
    let r = random(), s = random();
    if (r + s > 1) { r = 1 - r; s = 1 - s; }
    const p = mixed(triangles[low].map((v) => points[v]), [1 - r - s, r, s]);
    if (p[0] > 0.012) spots.push({ p, n: facing[low], edge: edgeDistance(p) });
  }
  const put = [];
  const mirror = (one) => ({ ...one, p: [-one.p[0], one.p[1], one.p[2]], n: [-one.n[0], one.n[1], one.n[2]], turn: -one.turn });
  const room = (spot, kind) => Math.min(...put.map((o) => len(sub(o.p, spot.p)) / (kind === "berry" ? BETWEEN : 0.043)));
  for (const [kind, away] of [["berry", BAND + BERRY / 2 + 0.003], ["flower", BAND + FLOWER / 2 + 0.004]]) {
    const free = spots.filter((spot) => spot.edge > away && spot.p[0] > (kind === "berry" ? 0.026 : 0.014));
    for (;;) {
      // The tightest spot that still has room comes next, so they pack evenly.
      let next = null, least = Infinity;
      for (const spot of free) { const r = put.length ? room(spot, kind) : 1; if (r >= 1 && r < least) { least = r; next = spot; } }
      if (!next) break;
      const one = { ...next, kind, turn: (random() - 0.5) * 0.7 };
      put.push(one, mirror(one));
    }
  }
  return put.map((one) => {
    const up = Math.abs(one.n[1]) > 0.93 ? [0, 0, 1] : [0, 1, 0], right = unit(cross(up, one.n)), high = cross(one.n, right), c = Math.cos(one.turn), s = Math.sin(one.turn);
    return { ...one, right: right.map((x, k) => x * c + high[k] * s), down: high.map((x, k) => right[k] * s - x * c) };
  });
}

/** Paints the picture: for every pixel, where it is on the cloth and what lies there. */
function paint(points, triangles, { uv, facing }, put, edgeDistance) {
  const data = Buffer.alloc(3 * SIZE * SIZE), done = new Uint8Array(SIZE * SIZE), CELL = 0.05, cells = new Map();
  const cell = (p) => p.map((x) => Math.floor(x / CELL));
  for (const one of put) { const [x, y, z] = cell(one.p); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) { const id = `${x + i},${y + j},${z + k}`; cells.set(id, [...(cells.get(id) || []), one]); } }
  const blend = (a, b, t) => a.map((x, k) => x + (b[k] - x) * t), smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  triangles.forEach((t, i) => {
    const at = t.map((v) => uv(v, i).map((x) => x * SIZE - 0.5)), where = t.map((v) => points[v]);
    const area = (at[1][0] - at[0][0]) * (at[2][1] - at[0][1]) - (at[2][0] - at[0][0]) * (at[1][1] - at[0][1]);
    if (Math.abs(area) < 1e-9) return;
    const spread = 1.5;
    for (let y = Math.max(0, Math.floor(Math.min(...at.map((q) => q[1])) - spread)); y <= Math.min(SIZE - 1, Math.max(...at.map((q) => q[1])) + spread); y++) {
      for (let x = Math.max(0, Math.floor(Math.min(...at.map((q) => q[0])) - spread)); x <= Math.min(SIZE - 1, Math.max(...at.map((q) => q[0])) + spread); x++) {
        const b = ((x - at[0][0]) * (at[2][1] - at[0][1]) - (at[2][0] - at[0][0]) * (y - at[0][1])) / area, c = ((at[1][0] - at[0][0]) * (y - at[0][1]) - (x - at[0][0]) * (at[1][1] - at[0][1])) / area, a = 1 - b - c;
        const inside = a > -1e-4 && b > -1e-4 && c > -1e-4, k = y * SIZE + x;
        if (done[k] === 2 || (!inside && done[k])) continue;
        const w = [a, b, c].map((v) => Math.max(0, v)), all = w[0] + w[1] + w[2], p = mixed(where, w.map((v) => v / all));
        if (!inside && Math.hypot(...[0, 1].map((e) => at.reduce((sum, q, n) => sum + (q[e] * w[n]) / all, 0) - [x, y][e])) > spread) continue;
        done[k] = inside ? 2 : 1;
        const far = edgeDistance(p);
        let colour = blend(blend(PINK, LIGHT, smooth(BAND - 0.0007, BAND + 0.0007, far)), CREAM, smooth(BAND + LINE - 0.0007, BAND + LINE + 0.0007, far));
        for (const one of cells.get(cell(p).join()) || []) {
          const d = sub(p, one.p), s = STAMPS[one.kind];
          if (dot(facing[i], one.n) < 0.2 || Math.abs(dot(d, one.n)) > 0.03) continue;
          const u = (dot(d, one.right) / s.wide + 0.5) * s.w - 0.5, v = (dot(d, one.down) / s.high + 0.5) * s.h - 0.5;
          if (u < 0 || v < 0 || u >= s.w - 1 || v >= s.h - 1) continue;
          const size = Math.max(1, Math.round((s.h / s.high) * 0.0007)); // softens to about one pixel of the picture
          let solid = 0;
          const seen = [0, 0, 0];
          let n = 0;
          for (let e = -size; e <= size; e += size) for (let f = -size; f <= size; f += size) { const o = 4 * (Math.min(s.h - 1, Math.max(0, Math.round(v) + e)) * s.w + Math.min(s.w - 1, Math.max(0, Math.round(u) + f))); n++; solid += s.data[o + 3]; for (let q = 0; q < 3; q++) seen[q] += s.data[o + q] * s.data[o + 3]; }
          if (solid) colour = blend(colour, seen.map((x2) => x2 / solid), solid / n / 255);
        }
        for (let q = 0; q < 3; q++) data[3 * k + q] = Math.round(colour[q]);
      }
    }
  });
  for (let k = 0; k < done.length; k++) if (!done[k]) CREAM.forEach((x, q) => { data[3 * k + q] = x; });
  return data;
}

const WIDTH = { VEC2: 2, VEC3: 3, VEC4: 4 };
for (const friend of FRIENDS) {
  const f = openGlb(path.join(MODELS, `pastel-leggings-${friend}.glb`));
  const part = f.g.meshes[0].primitives[0];
  const read = (id) => { const all = f.acc(id), n = WIDTH[f.g.accessors[id].type]; return Array.from({ length: all.length / n }, (_, i) => [...all.subarray(n * i, n * i + n)]); };
  const index = [...f.acc(part.indices)];
  const was = read(part.attributes.POSITION), normals = read(part.attributes.NORMAL);
  const firstSpots = spotsOf(was);
  const triangles = tidyEdges(was, normals, Array.from({ length: index.length / 3 }, (_, t) => index.slice(3 * t, 3 * t + 3)).filter((t) => new Set(t.map((i) => firstSpots[i])).size === 3));
  const { points, spot, open, moved } = smoothEdges(was, normals, triangles);

  const lines = open.map(([a, b]) => [points[a], sub(points[b], points[a])]);
  const edgeDistance = (p) => { let best = Infinity; for (const [from, way] of lines) { const d = sub(p, from), t = Math.min(1, Math.max(0, dot(d, way) / (dot(way, way) || 1))); const x = d[0] - way[0] * t, y = d[1] - way[1] * t, z = d[2] - way[2] * t; best = Math.min(best, x * x + y * y + z * z); } return Math.sqrt(best); };
  const sheet = layOut(points, triangles, spot);
  const put = scatter(points, triangles, sheet.facing, edgeDistance);
  const data = paint(points, triangles, sheet, put, edgeDistance);

  // A point that is on two flat pieces is there twice, once for each.
  const made = new Map(), from = [], places = [], corners = [];
  triangles.forEach((t, i) => { for (const v of t) { const id = `${v} ${sheet.piece[i]}`; if (!made.has(id)) { made.set(id, from.length); from.push(v); places.push(sheet.uv(v, i)); } corners.push(made.get(id)); } });
  const write = (id, rows = read(id)) => { const { type, componentType, min } = f.g.accessors[id]; const Type = componentType === 5123 ? Uint16Array : Float32Array; return f.add(Type.from(from.flatMap((v) => rows[v])), type, { target: 34962, bounds: !!min }); };
  for (const [name, id] of Object.entries(part.attributes)) part.attributes[name] = name === "TEXCOORD_0" ? f.add(Float32Array.from(places.flat()), "VEC2", { target: 34962 }) : name === "POSITION" ? write(id, points) : write(id);
  for (const shape of part.targets || []) for (const [name, id] of Object.entries(shape)) shape[name] = write(id);
  part.indices = f.add(Uint16Array.from(corners), "SCALAR", { target: 34963 });

  const picture = await sharp(data, { raw: { width: SIZE, height: SIZE, channels: 3 } }).webp({ quality: 88, smartSubsample: true, effort: 6 }).toBuffer();
  f.swapPicture(0, picture);
  Object.assign(f.g.images[0], { name: "StrawberryLeggings_Color", mimeType: "image/webp" });
  for (const texture of f.g.textures) if (texture.source === 0) { texture.extensions = { EXT_texture_webp: { source: 0 } }; delete texture.source; }
  for (const key of ["extensionsUsed", "extensionsRequired"]) f.g[key] = [...new Set([...(f.g[key] || []), "EXT_texture_webp"])];
  f.g.materials[part.material].name = "Legwear_StrawberryLeggings_Mat";
  const file = path.join(OUT, `strawberry-leggings-${friend}.glb`);
  f.pack(file);
  console.log(`${friend}: edges ${ringsOf(open).map((ring) => ring.length).join(" + ")} points; ${put.filter((o) => o.kind === "berry").length} strawberries, ${put.filter((o) => o.kind === "flower").length} flowers; edges moved up to ${(moved * 100).toFixed(1)} cm; ${sheet.pieces} pieces, ${(1000 / (sheet.scale * SIZE)).toFixed(2)} mm per pixel; ${(fs.statSync(file).size / 1e3).toFixed()} kB (picture ${(picture.length / 1e3).toFixed()} kB)`);
}
