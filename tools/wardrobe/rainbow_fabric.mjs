/**
 * Sews the Rainbow jacket from real cloth: quilted satin with stitched seams, a ribbed strap, fluffy cuff edges and a gold zip.
 *
 *   node tools/wardrobe/rainbow_fabric.mjs --out <folder>        writes the six alien-<friend>-wardrobe.glb there, to look at first
 *   --from <folder>     where the friends' files are (public/models)
 *   --plain             without the little embroidered stars
 *
 * The photos are in art/wardrobe_prints/rainbow-puffer. Every cloth repeats, so it stays sharp close up, and has all pictures of a real
 * one: bumps, shadow in the hollows and shine on the threads (components/snow360ClothRelief.js). The rainbow is a colour per point, as is the
 * soft shade under the arms and the pockets, worked out from the shape itself. The straps are sewn anew as even bands round the sleeves; all else keeps its shape, and the fit stays.
 * Afterwards: tools/character/split_friends.mjs.
 */
import "../character/control_rig/quiet.mjs";
import fs from "node:fs";
import path from "node:path";
import * as THREE from "three";
import { CHARACTERS, REPO, openCharacter } from "../character/control_rig/glb.mjs";
import { clamp } from "./outfit_kit.mjs";
import { CLOTH, LIGHT, PRINTS, RAINBOW, STRAP, V, ZIP_TALL, ZIP_WIDE, along, cloth, colour, cordsOn, cutAlong, goldButton, goldRing, goldSlider, goldStar, goldTone, golden, mix, oldColours, open, quilting, sewn, shaded, skyShade, smooth, solidOf, table, twisted, weld, zipper } from "./rainbow_cloth.mjs";

const args = process.argv.slice(2), option = (name, otherwise) => { const i = args.indexOf(`--${name}`); return i < 0 ? otherwise : args[i + 1]; };
const OUT = option("out"), FROM = path.resolve(option("from", path.join(REPO, "public/models"))), STARS = !args.includes("--plain");
if (!OUT) throw new Error("Say where to write with --out <folder>.");
const MIDDLE = 0.02; // MIDDLE: the middle of the body, front to back

// ---- the look. Sizes in metres of the rest pose.
const ARM = [0.69, -0.63, 0.35]; // the way of the right arm: across its strap, which stays an even band (holdBands in components/snow360ClothesFit.js)
const BAND = { wide: 0.068, above: 0.047, thick: 0.0055, back: (94 * Math.PI) / 180, front: (84 * Math.PI) / 180, button: 0.0235 }; // the strap: how wide, how far above the edge of the cuff, how thick, how far it goes round from the top of the arm to the back and to the front, and half its button
const EDGE = 0.02; // the fluffy edge of the cuffs
const ZIP = [[0.15, 0.043], [0.30, 0.041], [0.50, 0.034], [0.62, 0.031], [0.76, 0.031]]; // how far the zip reaches to each side, by height

const quilt = await quilting({ stars: STARS }), CLOTHS = {
  Quilt: { ...quilt, relief: { light: 1, shine: 0.8 } },
  Strap: { ...(await cloth("neon-sugar-punk/webbing.webp", { size: 384, wide: 0.05, dye: STRAP, high: 0.0022, rough: 0.72 })), relief: { light: 1, shine: 0.8 }, band: ARM },
  Cuff: { ...(await cloth("durian-candy/fleece.webp", { size: 512, wide: 0.12, dye: colour("#FFF1DC").map((c) => 1.12 * c), high: 0.008, rough: 0.92, dark: 0.5, own: 0.9 })), relief: { light: 1, shine: 0.3 } },
  Zip: fs.existsSync(path.join(PRINTS, "rainbow-puffer/zip.webp")) ? { ...(await zipper()), relief: { light: 0.9, shine: 0.8 } } : null,
  Cord: { ...(await twisted()), relief: { light: 0.8, shine: 0.6 } },
  Gold: { ...(await golden()), relief: { light: 0.6, shine: 1 } },
};
fs.mkdirSync(OUT, { recursive: true });
for (const [name, c] of Object.entries(CLOTHS)) if (c) for (const k of ["map", "normal", "orm"]) fs.writeFileSync(path.join(OUT, `${name}_${k}.webp`), c[k]);

for (const friend of (option("only")?.split(",") || CHARACTERS)) {
  const file = openCharacter(`alien-${friend}`, FROM), { g, add } = file, node = g.nodes.find(({ name }) => name === "Rainbow_Jacket"), skin = g.skins[node.skin], at = file.dequant(g, file.acc, skin), mesh = g.meshes[node.mesh], [primitive] = mesh.primitives;
  if (mesh.primitives.length > 1) throw new Error("This jacket has its new cloth already.");
  const before = await oldColours(file, primitive), was = open(file, primitive, at), names = skin.joints.map((j) => g.nodes[j].name);
  const kindOf = (q) => { const [r, gr, b] = before(...q); return r > 190 && gr > 140 && b < 125 && r - b > 95 ? "gold" : Math.max(r, gr, b) - Math.min(r, gr, b) < 34 && r > 150 && r >= b ? "cream" : b - gr > 62 && r > 120 && r < 190 ? "purple" : ""; };

  // the armhole: where the sleeve's bones take over, on a smooth line
  const armOf = () => {
    const of = weld(was.points), n = Math.max(...of) + 1, near = Array.from({ length: n }, () => new Set()), field = new Float64Array(n);
    was.points.forEach((q, i) => { field[of[i]] = q.bones.reduce((s, [b, w]) => s + (/Bone_01[1236789]/.test(names[b]) ? w : 0), 0) - 0.5; });
    for (let t = 0; t < was.index.length; t += 3) for (let k = 0; k < 3; k++) { const [a, b] = [of[was.index[t + k]], of[was.index[t + ((k + 1) % 3)]]]; if (a !== b) { near[a].add(b); near[b].add(a); } }
    for (let round = 0; round < 4; round++) { const last = field.slice(); for (let i = 0; i < n; i++) if (near[i].size) { let s = 0; for (const j of near[i]) s += last[j]; field[i] = 0.5 * last[i] + (0.5 * s) / near[i].size; } }
    return was.points.map((_, i) => field[of[i]]);
  };
  was.points.forEach((q) => { q.arm = 0; }); { const field = armOf(); was.points.forEach((q, i) => { q.arm = Math.abs(field[i]) < 0.02 ? 0 : field[i]; }); cutAlong(was, field); }
  const mid = (l) => l.reduce((a, p) => a.add(p), V(0, 0, 0)).divideScalar(l.length), arms = Object.fromEntries([1, -1].map((s) => { // from the armhole to the cuff
    const hole = mid(was.points.filter((q) => q.arm === 0 && Math.sign(q.p.x) === s).map((q) => q.p)), cloth = []; for (let t = 0; t < was.index.length; t += 3) { const c = was.index.slice(t, t + 3).map((i) => was.points[i]); if (c.every((q) => q.arm > 0.3 && Math.sign(q.p.x) === s)) { const n = c[1].p.clone().sub(c[0].p).cross(c[2].p.clone().sub(c[0].p)); cloth.push({ m: mid(c.map((q) => q.p)), n, size: n.length() }); } }
    // the arm runs where no cloth faces: the direction least like all normals
    const d = mid(cloth.map((c) => c.m)).sub(hole).normalize(); for (let round = 0; round < 60; round++) { const pull = V(0, 0, 0); let all = 0; for (const { n, size } of cloth) if (size > 1e-9) { pull.addScaledVector(n, n.dot(d) / size); all += size; } d.addScaledVector(pull, -1 / all).normalize(); }
    const a = mid(cloth.map((c) => c.m)); { const x = V(0, 1, 0).cross(d).normalize(), y = d.clone().cross(x), wide = [x, y].map((e) => { const l = cloth.map((c) => c.m.dot(e)); return (Math.min(...l) + Math.max(...l)) / 2 - a.dot(e); }); a.addScaledVector(x, wide[0]).addScaledVector(y, wide[1]); a.addScaledVector(d, hole.clone().sub(a).dot(d)); }
    const up = V(0, 1, 0).addScaledVector(d, -d.y).normalize(), side = d.clone().cross(up);
    const A = { a, d, up, side, turn: (p) => { const r = p.clone().sub(a); return Math.atan2(r.dot(side), -r.dot(up)); }, ring: (p) => d.clone().cross(p.clone().sub(a)).normalize(), far: (p) => p.clone().sub(a).dot(d) }; // turn: 0 is under the arm
    const rim = new Array(72).fill(0), spread = []; for (let t = 0; t < was.index.length; t += 3) { const [x, y, z] = was.index.slice(t, t + 3).map((i) => was.points[i]); if (Math.min(x.arm, y.arm, z.arm) > 0 && Math.sign(x.p.x) === s) for (let i = 0; i <= 12; i++) for (let j = 0; j <= 12 - i; j++) spread.push(V(0, 0, 0).addScaledVector(x.p, i / 12).addScaledVector(y.p, j / 12).addScaledVector(z.p, 1 - (i + j) / 12)); }
    for (const p of spread) { const k = Math.floor(((A.turn(p) / Math.PI + 1) / 2) * 72) % 72; rim[k] = Math.max(rim[k], A.far(p)); }
    A.end = (p) => { const x = ((A.turn(p) / Math.PI + 1) / 2) * 72 - 0.5; let [s, w] = [0, 0]; for (let j = -4; j <= 4; j++) { const k = Math.exp(-((x - Math.round(x) - j) ** 2) / 3); s += k * rim[(Math.round(x) + j + 144) % 72]; w += k; } return s / w; };
    if (friend === CHARACTERS[0]) console.log("arm", d.toArray().map((x) => x.toFixed(2)).join(" "), "cuff ends at", rim.filter((_, k) => k % 6 === 0).map((x) => x.toFixed(3)).join(" "));
    return [s, A];
  })), armAt = (q) => arms[Math.sign(q.p.x) || 1];
  cutAlong(was, was.points.map((q) => (q.arm > -0.35 && Math.abs(q.p.x) > 0.2 ? armAt(q).turn(q.p) : 9)), 1.2); // the seam under the arm
  cutAlong(was, was.points.map((q) => (q.arm > 0 ? clamp(10 * (armAt(q).far(q.p) - armAt(q).end(q.p) + EDGE), -1, 1) : -1))); // the edge of the cuffs
  for (const s of [1, -1]) cutAlong(was, was.points.map((q) => (q.p.z > 0.2 ? clamp(12 * (s * q.p.x - table(ZIP, q.p.y)), -1, 1) : 1)), 0.9); // the edges of the zip
  const { points, index } = was, of = weld(points), places = []; points.forEach((q, i) => { places[of[i]] ??= q.p; });
  const tris = []; for (let t = 0; t < index.length; t += 3) { const c = index.slice(t, t + 3), w = c.map((i) => of[i]); if (new Set(w).size === 3) tris.push({ c, w }); }
  // loose pieces: the jacket itself, two pockets, two old straps
  const up = Array.from({ length: places.length }, (_, i) => i), root = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }; for (const { w } of tris) { up[root(w[0])] = root(w[1]); up[root(w[1])] = root(w[2]); }
  const pieces = new Map(); for (const t of tris) { const k = root(t.w[0]); (pieces.get(k) || pieces.set(k, []).get(k)).push(t); }
  const zipAt = (p) => table(ZIP, p.y), solid = (list, more) => solidOf(places, list, more), ray = new THREE.Ray();
  for (const list of pieces.values()) {
    const middle = list.reduce((s, { w }) => s.add(places[w[0]]), V(0, 0, 0)).divideScalar(list.length), what = list.length > 3000 ? "shell" : Math.abs(middle.x) > 0.4 ? "strap" : middle.z > 0.2 ? "pocket" : "patch";
    for (const t of list) {
      const q = t.c.map((i) => points[i]), spots = [[1, 1, 1], [4, 1, 1], [1, 4, 1], [1, 1, 4]].map((m) => { const s = m[0] + m[1] + m[2]; return kindOf([0, 1].map((k) => (m[0] * q[0].uv[k] + m[1] * q[1].uv[k] + m[2] * q[2].uv[k]) / s)); }), most = (kind) => spots.filter((x) => x === kind).length > 1;
      const [A, B, C] = t.w.map((i) => places[i]), m = A.clone().add(B).add(C).divideScalar(3); t.m = m; t.sleeve = 0;
      if (what === "shell") {
        if (Math.abs(m.x) < zipAt(m) && m.z > 0.2) t.kind = "Zip";
        else { if (Math.max(...t.c.map((i) => points[i].arm)) > 1e-6) { t.sleeve = Math.sign(m.x); const A = arms[t.sleeve]; t.side = Math.sign(A.turn(m)) || 1; t.kind = A.far(m) > A.end(m) - EDGE ? "Cuff" : "Quilt"; } else t.kind = "Quilt"; }
      } else t.kind = most("gold") ? "Gold" : what === "strap" ? "Strap" : "Quilt";
      t.chart = what === "shell" ? (t.kind === "Zip" ? "zip" : t.sleeve ? `sleeve${t.sleeve}` : "torso") : `${what}${Math.sign(middle.x)}`;
    }
  }

  // the straps: the old ones were wide patches aslant over the shoulder, a triangle as soon as an arm reached forward, and the sleeve came through
  // them. New ones run round the sleeve beside the cuff, equally wide everywhere, with a gold button on each rounded end.
  const inside = at.clone().invert(), ends = [];
  { // the sleeve had a sharp fold under the old straps: it becomes smooth
    const old = solid(tris.filter((t) => t.chart.startsWith("strap"))), beside = new Map(), share = new Map(), link = (a, b) => (beside.get(a) || beside.set(a, new Set()).get(a)).add(b), normals = new Map();
    const shell = tris.filter((t) => t.chart === "torso" || t.sleeve || t.kind === "Zip"); for (const { w } of shell) for (let k = 0; k < 3; k++) { link(w[k], w[(k + 1) % 3]); link(w[(k + 1) % 3], w[k]); }
    for (const t of tris) if (t.sleeve && t.kind === "Quilt") for (const i of t.w) if (!share.has(i)) { const hit = old.closestPointToPoint(places[i], {}, 0, 0.05), A = arms[t.sleeve]; share.set(i, (hit ? 1 - smooth(0.015, 0.05, hit.distance) : 0) * smooth(0.004, 0.03, A.far(places[i])) * smooth(EDGE, EDGE + 0.02, A.end(places[i]) - A.far(places[i]))); }
    const mine = [...share].filter(([, k]) => k > 0.001); let most = 0; const was = new Map(mine.map(([i]) => [i, places[i].clone()]));
    for (let round = 0; round < 24; round++) for (const step of [0.5, -0.52]) { // back and forth, so that the puffy sleeve keeps its size
      const next = mine.map(([i, k]) => { const here = places[i], m = V(0, 0, 0); let all = 0; for (const j of beside.get(i)) { const w = 1 / (0.002 + here.distanceTo(places[j])); m.addScaledVector(places[j], w); all += w; } return m.divideScalar(all).sub(here).multiplyScalar(step * k).add(here); }); mine.forEach(([i], q) => places[i].copy(next[q]));
    }
    for (const [i, p] of was) { places[i].sub(p).clampLength(0, 0.02).add(p); most = Math.max(most, p.distanceTo(places[i])); }
    for (const { w } of shell) { const [a, b, c] = w.map((i) => places[i]), m = b.clone().sub(a).cross(c.clone().sub(a)); for (const i of w) if (share.get(i) > 0.001) (normals.get(i) || normals.set(i, V(0, 0, 0)).get(i)).add(m); }
    points.forEach((q, i) => { const k = share.get(of[i]); if (!(k > 0.001)) return; q.p = places[of[i]].clone(); q.raw = q.p.clone().applyMatrix4(inside).toArray(); const n = normals.get(of[i]).clone().normalize(), o = V(...q.n).normalize(); if (n.dot(o) < 0) n.negate(); q.n = o.lerp(n, clamp(3 * k)).normalize().toArray(); });
    if (friend === CHARACTERS[0]) console.log("smooth sleeve", mine.length, "points, at most", most.toFixed(4));
  }
  for (let i = tris.length - 1; i >= 0; i--) if (tris[i].chart.startsWith("strap")) tris.splice(i, 1);
  for (const s of [1, -1]) {
    const A = arms[s], sleeve = tris.filter((t) => t.sleeve === s), cloth = solid(sleeve), middle = BAND.above + BAND.wide / 2, half = BAND.wide / 2, first = points.length;
    const spot = (turn, v) => { // on the sleeve: `turn` from the top of the arm, `v` metres above the edge of the cuff
      const r = A.up.clone().multiplyScalar(Math.cos(turn)).addScaledVector(A.side, s * Math.sin(turn)), foot = A.a.clone().addScaledVector(A.d, A.end(A.a.clone().add(r)) - v); ray.origin.copy(foot).addScaledVector(r, 0.35); ray.direction.copy(r).negate();
      const hit = cloth.raycastFirst(ray, THREE.DoubleSide, 0, 0.35); if (!hit) throw new Error("No sleeve under the strap."); return { r, foot, high: 0.35 - hit.distance, hit };
    };
    const line = [[0, -BAND.back]]; { let last = null; for (let k = 0; k <= 160; k++) { const turn = -BAND.back + ((BAND.back + BAND.front) * k) / 160, q = spot(turn, middle), p = q.foot.clone().addScaledVector(q.r, q.high); if (last) line.push([line[line.length - 1][0] + p.distanceTo(last), turn]); last = p; } }
    const long = line[line.length - 1][0], edge = [0, 0.0015, 0.005, 0.01, 0.017], inner = Math.round((long - 2 * 0.024) / 0.0075), lengths = [...edge, ...Array.from({ length: inner + 1 }, (_, i) => 0.024 + (i * (long - 0.048)) / inner), ...edge.map((x) => long - x).reverse()];
    const T = [-1, -0.97, -0.88, -0.66, -0.4, -0.13, 0.13, 0.4, 0.66, 0.88, 0.97, 1], width = (x) => { const f = clamp(1 - Math.min(x, long - x) / 0.02); return half * (0.5 + 0.5 * (1 - f ** 2.4) ** (1 / 2.4)); }, grid = lengths.map((x) => T.map((t) => spot(table(line, x), middle + t * width(x))));
    const calm = (H) => H.map((row, i) => row.map((h, j) => { let [sum, n] = [2 * h, 2]; for (const [a, b] of [[i - 1, j], [i + 1, j], [i, j - 1], [i, j + 1]]) if (H[a]?.[b] !== undefined) { sum += H[a][b]; n++; } return sum / n; }));
    const raw = grid.map((row) => row.map((q) => q.high)); let base = raw; for (let round = 0; round < 6; round++) base = calm(base); for (let round = 0; round < 3; round++) base = calm(base.map((row, i) => row.map((h, j) => Math.max(h, raw[i][j])))); // a smooth bed that no fold of the sleeve comes through
    const place = grid.map((row, i) => row.map((q, j) => { const t = Math.abs(T[j]), out = Math.min(lengths[i], long - lengths[i]), rim = Math.min((1 - t) * width(lengths[i]), out), h = rim < 1e-6 ? raw[i][j] - 0.002 : Math.max(base[i][j], raw[i][j]) + BAND.thick * Math.sqrt(1 - clamp(1 - rim / 0.004) ** 2); return q.foot.clone().addScaledVector(q.r, h); }));
    const n = place.map((row) => row.map(() => V(0, 0, 0))), quads = []; for (let i = 0; i < lengths.length - 1; i++) for (let j = 0; j < T.length - 1; j++) quads.push([[i, j], [i + 1, j], [i + 1, j + 1]], [[i, j], [i + 1, j + 1], [i, j + 1]]);
    for (const q of quads) { const [a, b, c] = q.map(([i, j]) => place[i][j]), m = b.clone().sub(a).cross(c.clone().sub(a)); if (m.dot(grid[q[0][0]][q[0][1]].r) < 0) { m.negate(); q.reverse(); } for (const [i, j] of q) n[i][j].add(m); }
    grid.forEach((row, i) => row.forEach(({ hit }, j) => {
      const t = sleeve[hit.faceIndex], [a, b, c] = t.c.map((k) => points[k]), k = THREE.Triangle.getBarycoord(hit.point, a.p, b.p, c.p, V(0, 0, 0)).toArray().map((x) => clamp(x)), p = place[i][j];
      points.push({ ...mix(mix(a, b, k[1] / (k[0] + k[1] || 1)), c, k[2] / (k[0] + k[1] + k[2])), p, raw: p.clone().applyMatrix4(inside).toArray(), n: n[i][j].normalize().toArray(), uv: [0, 0] }); of.push(places.length); places.push(p);
    }));
    for (const q of quads) { const c = q.map(([i, j]) => first + i * T.length + j); tris.push({ c, w: c.map((i) => of[i]), kind: "Strap", chart: "band", sleeve: 0, m: mid(c.map((i) => points[i].p)), uv: q.map(([i, j]) => [lengths[i], T[j] * width(lengths[i])]) }); }
    for (const x of [BAND.button + 0.007, long - BAND.button - 0.007]) { const i = lengths.reduce((best, l, k) => (Math.abs(l - x) < Math.abs(lengths[best] - x) ? k : best), 0), around = [i - 1, i, i + 1].flatMap((a) => [4, 5, 6, 7].map((b) => points[first + a * T.length + b])); ends.push({ around, c: mid([5, 6].map((b) => place[i][b])), n: mid(around.map((q) => V(...q.n))).normalize() }); }
    // the cloth right under it lies a little lower, so that it never comes through
    const top = solid(tris.slice(tris.length - quads.length).filter((_, k) => quads[k].every(([i, j]) => j > 1 && j < T.length - 2 && i > 1 && i < lengths.length - 2))), sunk = new Set(), deep = 0.0035;
    for (let round = 0; round < 6; round++) {
      const down = new Map(); for (const t of sleeve) { if (t.kind !== "Quilt") continue; const P = t.w.map((i) => places[i]); let need = 0; for (let i = 0; i <= 8; i++) for (let j = 0; j <= 8 - i; j++) { const p = V(0, 0, 0).addScaledVector(P[0], i / 8).addScaledVector(P[1], j / 8).addScaledVector(P[2], 1 - (i + j) / 8), r = p.clone().sub(A.a).addScaledVector(A.d, -A.far(p)).normalize(); ray.origin.copy(p).addScaledVector(r, 0.03); ray.direction.copy(r).negate(); const hit = top.raycastFirst(ray, THREE.DoubleSide, 0, 0.03 + deep); if (hit) need = Math.max(need, Math.min(0.012, deep - (0.03 - hit.distance))); } if (need > 1e-5) for (const i of t.w) down.set(i, Math.max(need, down.get(i) || 0)); }
      for (const [i, need] of down) { const p = places[i], r = p.clone().sub(A.a).addScaledVector(A.d, -A.far(p)).normalize(); p.addScaledVector(r, -need); sunk.add(i); }
      if (friend === CHARACTERS[0]) console.log("under the strap", down.size);
    }
    points.forEach((q, i) => { if (sunk.has(of[i])) { q.p = places[of[i]].clone(); q.raw = q.p.clone().applyMatrix4(inside).toArray(); } });
    if (friend === CHARACTERS[0]) console.log("strap", long.toFixed(3), "long,", quads.length, "triangles");
  }

  // ---- where the pattern lies: u around, v up along the cloth
  const chart = (name) => tris.filter((t) => t.chart === name), around = V(0, 0, 0);
  const tangent = (m) => around.set(m.z - MIDDLE, 0, -m.x).normalize().clone(), upwards = (n, ring) => n.clone().cross(ring).normalize();
  const set = (t, k, u, v) => { (t.uv ??= [])[k] = [u, v]; };
  const twice = [...places, ...places], onCloth = (g, n) => g.addScaledVector(n, -g.dot(n)).normalize();
  for (const name of new Set(tris.map((t) => t.chart))) if (name !== "band") {
    const list = chart(name), s = name.endsWith("-1") ? -1 : 1, ways = list.map((t) => (t.side < 0 ? t.w.map((i) => i + places.length) : t.w)), byTri = new Map(ways.map((w, k) => [w, list[k]])), A = arms[s]; let u, v; // the two sides of the seam under the arm are places of their own
    if (name.startsWith("sleeve")) { u = along(ways, twice, (w, n) => onCloth(A.ring(byTri.get(w).m).multiplyScalar(s), n)); v = along(ways, twice, (w, n) => onCloth(A.d.clone().negate(), n)); }
    else if (name.startsWith("pocket")) { // the pattern of the front runs on round the edges
      const F = V(0, 0, 0); for (const { w } of list) { const [a, b, c] = w.map((i) => places[i]), n = b.clone().sub(a).cross(c.clone().sub(a)); if (n.z > 0) F.add(n); } F.normalize();
      const T = V(0, 1, 0).cross(F).normalize(), U = F.clone().cross(T), turned = (g, n) => g.clone().applyQuaternion(new THREE.Quaternion().setFromUnitVectors(F, n)); u = along(ways, twice, (w, n) => turned(T, n)); v = along(ways, twice, (w, n) => turned(U, n));
    } else { v = along(ways, twice, (w, n) => upwards(n, tangent(byTri.get(w).m))); u = name === "zip" ? null : along(ways, twice, (w, n) => onCloth(tangent(byTri.get(w).m), n)); }
    if (name === "torso") { const behind = [...new Set(ways.flat())].filter((i) => twice[i].z < -0.1 && Math.abs(twice[i].x) < 0.03).map(u), middle = behind.reduce((a, b) => a + b, 0) / behind.length, was = u; u = (i) => was(i) - middle; } // the pattern is even on both sides of the back
    if (name === "zip") { // its length, measured down the front
      const front = solid(list), line = [[0, 0]]; let last = null; for (let y = 0.12; y <= 0.8; y += 0.01) { ray.origin.set(0.004, y, 1); ray.direction.set(0, 0, -1); const hit = front.raycastFirst(ray, THREE.DoubleSide), z = hit ? 1 - hit.distance : last?.[1]; if (z === undefined) continue; if (last) line.push([y, line[line.length - 1][1] + Math.hypot(y - last[0], clamp(z - last[1], -0.01, 0.01))]); else line[0] = [y, 0]; last = [y, z]; }
      v = (i) => table(line, twice[i].y);
    }
    const low = Math.min(...ways.flat().map(v)); list.forEach((t, k) => ways[k].forEach((i, j) => set(t, j, name === "zip" ? (0.5 + places[i].x / (2 * zipAt(places[i]))) * ZIP_WIDE : u(i), v(i) - low)));
    if (friend === CHARACTERS[0]) { // how evenly the pattern lies: 1 is its true size
      const sizes = []; for (const t of list) { if (t.kind !== "Quilt") continue; const [a, b, c] = t.w.map((i) => places[i]), [x, y] = [b.clone().sub(a), c.clone().sub(a)], area = x.clone().cross(y).length(), [p, q] = [1, 2].map((k) => [t.uv[k][0] - t.uv[0][0], t.uv[k][1] - t.uv[0][1]]); if (area > 1e-9) sizes.push([Math.sqrt(Math.abs(p[0] * q[1] - p[1] * q[0]) / area), area]); }
      sizes.sort((a, b) => a[0] - b[0]); const all = sizes.reduce((s, x) => s + x[1], 0), part = (f) => { let s = 0; for (const [v, a] of sizes) if ((s += a) >= f * all) return v.toFixed(2); }; if (sizes.length) console.log(name, "pattern size", [0.05, 0.25, 0.5, 0.75, 0.95].map(part).join(" "));
    }
  }

  // ---- soft shade, worked out from the shape: how much of the sky each place sees
  const body = [[], []]; { const { bodyNode, acc } = file, m = file.dequant(g, acc, g.skins[bodyNode.skin]); for (const q of g.meshes[bodyNode.mesh].primitives) { const raw = acc(q.attributes.POSITION), first = body[0].length; for (let i = 0; i < raw.length; i += 3) body[0].push(V(raw[i], raw[i + 1], raw[i + 2]).applyMatrix4(m)); for (const i of acc(q.indices)) body[1].push(i + first); } }
  const all = solid(tris, body), seen = skyShade(places, tris, all);
  const shade = (i, tone) => shaded(seen[i], tone); // darker, and a deeper colour instead of grey

  // ---- a cream cord along the armholes and the pocket flaps
  const back = at.clone().invert();
  const { cord, ground } = cordsOn({ points, tris, of, back, all });
  const jacket = solid(tris), hitAt = (from, way, far = 0.5) => { ray.origin.copy(from); ray.direction.copy(way); return jacket.raycastFirst(ray, THREE.DoubleSide, 0, far); };
  for (const s of [1, -1]) {
    const A = arms[s], bins = Array.from({ length: 64 }, () => null); // the armhole, seen along the arm: the outermost place of the seam in every direction
    for (const t of ground) if (t.sleeve === s) for (let k = 0; k < 3; k++) { const [a, b] = [points[t.c[k]], points[t.c[(k + 1) % 3]]]; if (a.arm > 1e-6 || b.arm > 1e-6) continue; for (let j = 0; j <= 4; j++) { const p = a.p.clone().lerp(b.p, j / 4), i = Math.floor(((A.turn(p) / Math.PI + 1) / 2) * 64) % 64, r = p.clone().sub(A.a).addScaledVector(A.d, -A.far(p)).length(); if (!bins[i] || r > bins[i].r) bins[i] = { p, r }; } }
    const full = bins.map((q, i) => { for (let j = 0; !q; j++) q = bins[(i + j) % 64] || bins[(i - j + 64) % 64]; return q.p; });
    let path = full; for (let round = 0; round < 3; round++) path = path.map((p, i) => p.clone().multiplyScalar(2).add(path[(i + 63) % 64]).add(path[(i + 1) % 64]).multiplyScalar(0.25));
    const out = path.map((p) => p.clone().sub(A.a).addScaledVector(A.d, -A.far(p)).normalize()); path = path.map((p, i) => { const hit = hitAt(p.clone().addScaledVector(out[i], 0.04), out[i].clone().negate(), 0.06), up = hit ? 0.04 - hit.distance : 0; return p.clone().addScaledVector(out[i], clamp(up, -0.004, 0.012) + 0.0015); }); // on the cloth, not in it
    for (let round = 0; round < 2; round++) path = path.map((p, i) => p.clone().multiplyScalar(2).add(path[(i + 63) % 64]).add(path[(i + 1) % 64]).multiplyScalar(0.25));
    cord(path, out, true);
    // the flap of the pocket: outwards from its button until the cloth drops
    const pocket = chart(`pocket${s}`), F = V(0, 0, 0); for (const { w } of pocket) { const [a, b, c] = w.map((i) => places[i]), n = b.clone().sub(a).cross(c.clone().sub(a)); if (n.z > 0) F.add(n); } F.normalize();
    const T = V(0, 1, 0).cross(F).normalize(), U = F.clone().cross(T), button = mid(pocket.filter((t) => t.kind === "Gold").map((t) => t.m)), only = solid(pocket), high = (x, y) => { ray.origin.copy(button).addScaledVector(T, x).addScaledVector(U, y).addScaledVector(F, 0.15); ray.direction.copy(F).negate(); const hit = only.raycastFirst(ray, THREE.DoubleSide); return hit ? 0.15 - hit.distance : -1; };
    let edge = []; for (let k = 0; k <= 44; k++) { const a = ((36 - 252 * (k / 44)) * Math.PI) / 180, [x, y] = [Math.cos(a), Math.sin(a)]; let r = 0.03, h = high(r * x, r * y); while (r < 0.2) { const next = high((r + 0.0015) * x, (r + 0.0015) * y); if (h - next > 0.007) break; h = next; r += 0.0015; } edge.push([r * x, r * y, h]); }
    for (let round = 0; round < 2; round++) edge = edge.map((e, i) => (i && i < edge.length - 1 ? e.map((v, k) => (2 * v + edge[i - 1][k] + edge[i + 1][k]) / 4) : e));
    cord(edge.map(([x, y, h]) => button.clone().addScaledVector(T, x).addScaledVector(U, y).addScaledVector(F, h - 0.001)), edge.map(() => F), false);
    // and the pocket below it: round its outer edge, from one end of the flap to the other
    const [low, right] = [U, T].map((e) => { const l = pocket.map((t) => t.m.clone().sub(button).dot(e)); return [Math.min(...l), Math.max(...l)]; }), cx = (right[0] + right[1]) / 2, cy = low[0] * 0.45; let round = [];
    for (let k = 0; k <= 40; k++) { const a = ((8 - 196 * (k / 40)) * Math.PI) / 180, [x, y] = [Math.cos(a), Math.sin(a)]; let r = 0.04; while (r < 0.25 && high(cx + (r + 0.001) * x, cy + (r + 0.001) * y) > -1) r += 0.001; r -= 0.002; round.push([cx + r * x, cy + r * y, high(cx + r * x, cy + r * y), x, y]); }
    for (let i = 0; i < 4; i++) round = round.map((e, i) => (i && i < round.length - 1 ? e.map((v, k) => (2 * v + round[i - 1][k] + round[i + 1][k]) / 4) : e));
    cord(round.map(([x, y, h]) => button.clone().addScaledVector(T, x).addScaledVector(U, y).addScaledVector(F, h)), round.map((e) => F.clone().addScaledVector(T, e[3]).addScaledVector(U, e[4]).normalize()), false);
  }

  // ---- gold: a new button over each old one, and a new star with its ring and slider at the zip
  /** Adds finished shapes, rigid: they all move like `like`, one point of the cloth. */
  const golds = (shapes, m, like, list, all_) => { for (const { g: shape, uv, pat } of shapes) { const P = shape.attributes.position, N = shape.attributes.normal, first = all_.length, turn = new THREE.Matrix3().getNormalMatrix(m); for (let i = 0; i < P.count; i++) { const q = V(0, 0, 0).fromBufferAttribute(P, i).applyMatrix4(m); all_.push({ ...like, arm: like.arm ?? 0, p: q, raw: q.clone().applyMatrix4(like.back).toArray(), n: V(0, 0, 0).fromBufferAttribute(N, i).applyMatrix3(turn).normalize().toArray(), gold: goldTone(pat[2 * i]) }); } const ix = shape.index.array; for (let t = 0; t < ix.length; t += 3) { const c = [ix[t], ix[t + 1], ix[t + 2]]; list.push({ c: c.map((i) => i + first), w: [], kind: "Gold", uv: c.map((i) => [uv[2 * i], uv[2 * i + 1]]) }); } } };
  const evenBones = (list) => { const bones = new Map(); for (const q of list) for (const [b, w] of q.bones) bones.set(b, (bones.get(b) || 0) + w / list.length); const best = [...bones].sort((x, y) => y[1] - x[1]).slice(0, 4), sum = best.reduce((s, [, w]) => s + w, 0), still = (rows) => rows[0].map((_, k) => rows.reduce((s, x) => s + x[k], 0) / rows.length); return { bones: best.map(([b, w]) => [b, w / sum]), morphs: list[0].morphs.map((m, k) => Object.fromEntries(Object.keys(m).map((name) => [name, still(list.map((q) => q.morphs[k][name]))]))) }; };
  {
    const loose = new Map(), own = tris.filter((t) => t.kind === "Gold"), top = new Map(), find = (i) => { while ((top.get(i) ?? i) !== i) i = top.get(i); return i; }; for (const { w } of own) for (const k of [1, 2]) { const [a, b] = [find(w[0]), find(w[k])]; if (a !== b) top.set(a, b); } for (const t of own) { const k = find(t.w[0]); (loose.get(k) || loose.set(k, []).get(k)).push(t); }
    for (const list of loose.values()) {
      const n = V(0, 0, 0), count = new Map(), key = (a, b) => (a < b ? `${a}_${b}` : `${b}_${a}`); for (const { w } of list) { const [a, b, c] = w.map((i) => places[i]); n.add(b.clone().sub(a).cross(c.clone().sub(a))); for (let k = 0; k < 3; k++) { const e = key(w[k], w[(k + 1) % 3]); count.set(e, (count.get(e) || 0) + 1); } } n.normalize();
      const rim = [...new Set([...count].filter(([, c]) => c === 1).flatMap(([e]) => e.split("_").map(Number)))].map((i) => places[i]), c = mid(rim), wide = rim.reduce((s, p) => s + p.distanceTo(c), 0) / rim.length, low = Math.min(...rim.map((p) => p.clone().sub(c).dot(n)));
      if (friend === CHARACTERS[0]) console.log("button", c.toArray().map((x) => x.toFixed(2)).join(" "), "wide", wide.toFixed(4), "sinks", low.toFixed(4));
      const size = Math.max(0.0225, wide * 1.08), z = n, x = V(0, 1, 0).cross(z).normalize(), m = new THREE.Matrix4().makeBasis(x, z.clone().cross(x), z).setPosition(c.clone().addScaledVector(n, 0.0005));
      golds(goldButton(size), m, { ...evenBones(list.flatMap((t) => t.c.map((i) => points[i]))), uv: [0, 0], back }, tris, points);
    }
    for (const { around, c, n } of ends) { const x = V(0, 1, 0).cross(n).normalize(); golds(goldButton(BAND.button), new THREE.Matrix4().makeBasis(x, n.clone().cross(x), n).setPosition(c), { ...evenBones(around), uv: [0, 0], back }, tris, points); }
    for (let i = tris.length - 1; i >= 0; i--) if (tris[i].kind === "Gold" && tris[i].w.length) tris[i].kind = "Below"; // the old ones
  }
  {
    const node_ = g.nodes.find(({ name }) => name === "Rainbow_ZipperTab"), skin_ = g.skins[node_.skin], at_ = file.dequant(g, file.acc, skin_), mesh_ = g.meshes[node_.mesh], [was_] = mesh_.primitives, old = open(file, was_, at_), like = { ...evenBones(old.points.filter((q) => q.p.y > 0.69)), uv: [0, 0], back: at_.clone().invert() }, all_ = [], list = [];
    const flat = (x, y, z, { tilt = 0, turn = 0, round = 0 } = {}) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(tilt, round, turn, "YXZ")).setPosition(x, y, z), top = solid(tris.filter((t) => t.kind === "Zip")), front = (y) => { ray.origin.set(0.003, y, 1); ray.direction.set(0, 0, -1); const hit = top.raycastFirst(ray, THREE.DoubleSide); return hit ? 1 - hit.distance : null; }, hold = front(0.672) ?? 0.36, below = front(0.6) ?? hold, lean = Math.atan2(below - hold, 0.072);
    golds(goldSlider(0.021, 0.025), flat(0, 0.678, hold + 0.0075, { tilt: -lean }), like, list, all_);
    golds([goldRing(0.0105, 0.0165, 0.0032)], flat(0, 0.6535, hold + 0.0245, { tilt: -lean * 0.6, round: 0.5 }), like, list, all_);
    golds(goldStar(0.056), flat(0, 0.592, Math.max(hold, below) + 0.019, { tilt: -lean * 0.8, turn: 0.05 }), like, list, all_);
    golds([goldRing(0.0062, 0.0062, 0.0028)], flat(0, 0.6455, Math.max(hold, below) + 0.0205, { tilt: -lean * 0.8 }), like, list, all_);
    mesh_.primitives = sewn(file, was_, { points: all_, tris: list, kinds: ["Gold"], cloths: CLOTHS, tone: (t, q) => q.gold, name: "RainbowZip", tell: friend === CHARACTERS[0] });
    if (friend === CHARACTERS[0]) console.log("zip star: front of the zip", hold.toFixed(3), below.toFixed(3), "was at", old.points.reduce((s, q) => Math.min(s, q.p.y), 9).toFixed(3));
  }

  // ---- everything back into the file, one part per cloth
  const kinds = ["Quilt", "Strap", "Cuff", "Zip", "Cord", "Gold"], tone = (t, q, i) => { if (q.gold) return q.gold; const A = armAt(q), past = t.sleeve ? Math.max(0, A.far(q.p)) : 0; return shade(of[i], t.kind === "Quilt" ? table(RAINBOW, q.p.y - 1.9 * past).map((c) => (LIGHT * c) / CLOTH) : [1, 1, 1]); };
  const parts = sewn(file, primitive, { points, tris, kinds, cloths: CLOTHS, tone, name: "RainbowJacket", tell: friend === CHARACTERS[0] });
  mesh.primitives = parts; mesh.name = "Rainbow_Jacket";
  file.pack(path.join(OUT, `alien-${friend}-wardrobe.glb`));
  console.log(friend, points.length, "points");
}
