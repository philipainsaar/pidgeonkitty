/**
 * Sews the rest of the Rainbow set from the cloths of the jacket (rainbow_fabric.mjs): hood and pants on their own shapes.
 *
 *   node tools/wardrobe/rainbow_set.mjs --out <folder>     writes the six alien-<friend>-wardrobe.glb there, to look at first
 *   --from <folder>   where the friends' files are (public/models)      --only cat,bear   some friends only
 *
 * Hood: three quilted panels with a cream cord along both seams, a fluffy edge round the face, a soft lining and fluffy pompoms. Pants: quilted,
 * with knitted bands at waist and legs. Shape, fit and movement stay as they are. The rainbow goes on from the jacket: peach at the neck up to
 * blue on the head, mint at the waist down to lilac at the feet. Boots and mittens are in rainbow_boots.mjs.
 * Afterwards: tools/character/split_friends.mjs.
 */
import "../character/control_rig/quiet.mjs";
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp"; // comes with Next.js
import * as THREE from "three";
import { CHARACTERS, REPO, openCharacter } from "../character/control_rig/glb.mjs";
import { clamp } from "./outfit_kit.mjs";
import { CLOTH, LIGHT, V, along, cloth, colour, cordsOn, cutAlong, oldColours, open, quilting, sewn, shaded, skyShade, solidOf, table, twisted, weld } from "./rainbow_cloth.mjs";

const args = process.argv.slice(2), option = (name, otherwise) => { const i = args.indexOf(`--${name}`); return i < 0 ? otherwise : args[i + 1]; };
const OUT = option("out"), FROM = path.resolve(option("from", path.join(REPO, "public/models"))), UP = V(0, 1, 0), SIDE = V(1, 0, 0);
if (!OUT) throw new Error("Say where to write with --out <folder>.");

// ---- the look. Sizes in metres of the rest pose.
const HOOD = [[0.68, "#FFCAA0"], [0.80, "#FFB4B4"], [0.93, "#FFA9D2"], [1.10, "#E3A8F4"], [1.28, "#BEACFB"], [1.46, "#A6BEFF"]].map(([y, c]) => [y, colour(c)]);
const PANTS = [[0.08, "#D9A8F6"], [0.17, "#BEACFB"], [0.28, "#9CC6FF"], [0.38, "#98E8E4"], [0.45, "#92F0D8"]].map(([y, c]) => [y, colour(c)]);
const MITTENS = [[0, "#9CC6FF"], [0.045, "#BEACFB"], [0.085, "#E8A8F0"], [0.12, "#FFA9CF"]].map(([y, c]) => [y, colour(c)]); // from the wrist to the tip
const CUFF = 0.022, PANEL = 0.2, WAIST = 0.036, HEM = 0.026; // half of the hood's middle panel; how high the knitted bands are
const WHITE = [1.32, 1.28, 1.24], CREAMY = colour("#FFF1DC").map((c) => 1.12 * c), LILAC = colour("#CDB8FA").map((c, k) => c / colour("#FFF3E2")[k]);

const fleece = await cloth("durian-candy/fleece.webp", { size: 512, wide: 0.12, dye: CREAMY, high: 0.008, rough: 0.92, dark: 0.5, own: 0.9 });
const rib = await cloth("floating-bubblegum/rib.webp", { size: 384, wide: 0.07, dye: colour("#FFF3E2"), high: 0.004, rough: 0.9, dark: 0.7, own: 0.9 });
const CLOTHS = {
  Quilt: { ...(await quilting()), relief: { light: 1, shine: 0.8 } },
  Lining: { ...fleece, relief: { light: 1, shine: 0.3 } },
  Fluff: { ...fleece, relief: { light: 1, shine: 0.3 } }, // its hairs come with the size of each mesh, see below
  Rib: { ...rib, relief: { light: 1, shine: 0.3 } },
  Cord: { ...(await twisted()), relief: { light: 0.8, shine: 0.6 } },
};
const HAIR = { shells: 12, length: 0.0125, hair: 0.0068, droop: 0.1, curl: 0.3, root: 0.9, vary: 0.05, full: 0.62 };
fs.mkdirSync(OUT, { recursive: true });

const across = (g, n) => g.addScaledVector(n, -g.dot(n)).normalize(), size = (a, b, c) => b.clone().sub(a).cross(c.clone().sub(a)).length();
/** Triangles with their places, and the loose pieces they belong to. */
function piecesOf({ points, index }) {
  const of = weld(points), places = []; points.forEach((q, i) => { places[of[i]] ??= q.p; });
  const tris = []; for (let t = 0; t < index.length; t += 3) { const c = index.slice(t, t + 3), w = c.map((i) => of[i]); if (new Set(w).size === 3) tris.push({ c, w, m: V(0, 0, 0).add(places[w[0]]).add(places[w[1]]).add(places[w[2]]).divideScalar(3) }); }
  for (const t of tris) { const [a, b, c] = t.w.map((i) => places[i]); t.n = b.clone().sub(a).cross(c.clone().sub(a)).normalize(); }
  const up = places.map((_, i) => i), root = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }; for (const { w } of tris) { up[root(w[0])] = root(w[1]); up[root(w[1])] = root(w[2]); }
  const pieces = new Map(); for (const t of tris) { const k = root(t.w[0]); (pieces.get(k) || pieces.set(k, []).get(k)).push(t); }
  return { of, places, tris, pieces: [...pieces.values()].sort((a, b) => b.length - a.length) };
}
/** Lays the pattern on each chart: u and v follow the two ways along the cloth. split(t, i): true where a place counts twice, for the two sides of a seam. */
function lay(list, places, uWay, vWay, { split = () => false, tell } = {}) {
  const twice = [...places, ...places], ways = list.map((t) => t.w.map((i) => (split(t, i) ? i + places.length : i))), byTri = new Map(ways.map((w, k) => [w, list[k]]));
  const u = along(ways, twice, (w, n) => uWay(byTri.get(w), n)), v = along(ways, twice, (w, n) => vWay(byTri.get(w), n));
  list.forEach((t, k) => { t.uv = ways[k].map((i) => [u(i), v(i)]); });
  if (tell) { const sizes = list.map((t) => { const [p, q] = [1, 2].map((k) => [t.uv[k][0] - t.uv[0][0], t.uv[k][1] - t.uv[0][1]]), area = size(...t.w.map((i) => places[i])); return [Math.sqrt(Math.abs(p[0] * q[1] - p[1] * q[0]) / (area || 1)), area]; }).sort((a, b) => a[0] - b[0]), all = sizes.reduce((s, x) => s + x[1], 0); console.log(tell, "pattern size", [0.05, 0.25, 0.5, 0.75, 0.95].map((f) => { let s = 0; for (const [x, a] of sizes) if ((s += a) >= f * all) return x.toFixed(2); }).join(" ")); }
}
/** The pictures any material shows. */
const inUse = (g) => new Set(g.materials.flatMap((m) => [m.pbrMetallicRoughness?.baseColorTexture, m.pbrMetallicRoughness?.metallicRoughnessTexture, m.normalTexture, m.occlusionTexture, m.emissiveTexture].filter(Boolean).map((x) => g.textures[x.index].extensions?.EXT_texture_webp?.source ?? g.textures[x.index].source)));
/** A line over the cloth, even: a few rounds of rounding its corners. */
const evened = (path, times, closed) => { for (let k = 0; k < times; k++) path = path.map((p, i) => (!closed && (!i || i === path.length - 1) ? p : p.clone().multiplyScalar(2).add(path[(i + path.length - 1) % path.length]).add(path[(i + 1) % path.length]).multiplyScalar(0.25))); return path; };
const flat = (n) => (Math.abs(n.y) > 0.999 ? V(1, 0, 0) : UP.clone().cross(n).normalize()); // level, along the cloth

/** What the cord of a hood is: a round string along a line, and a ball at its end. */
function stringAndBall(list, places, before, points) {
  const grey = (t) => { const [r, g, b] = before(...[0, 1].map((k) => (points[t.c[0]].uv[k] + points[t.c[1]].uv[k] + points[t.c[2]].uv[k]) / 3)); return Math.max(r, g, b) - Math.min(r, g, b) < 24; };
  const ball = list.filter(grey), string = list.filter((t) => !grey(t)), own = [...new Set(ball.flatMap((t) => t.w))].map((i) => places[i]), low = V(9, 9, 9), high = V(-9, -9, -9); for (const p of own) { low.min(p); high.max(p); } const c = low.add(high).multiplyScalar(0.5), r = own.reduce((s, p) => s + p.distanceTo(c), 0) / own.length;
  for (const t of ball) { t.kind = "Fluff"; t.uv = t.w.map((i) => { const d = places[i].clone().sub(c).normalize(), a = Math.acos(clamp(d.z, -1, 1)), l = Math.hypot(d.x, d.y) || 1; return [(d.x / l) * a * r, (d.y / l) * a * r]; }); }
  const all = [...new Set(string.flatMap((t) => t.w))].map((i) => places[i]), middle = (y) => { const s = V(0, 0, 0); let w = 0; for (const p of all) { const k = Math.exp(-(((p.y - y) / 0.012) ** 2)); s.addScaledVector(p, k); w += k; } return s.divideScalar(w); };
  for (const t of string) { t.kind = "Cord"; t.cord = true; const a = t.w.map((i) => { const p = places[i], m = middle(p.y); return Math.atan2(p.x - m.x, p.z - m.z) / (2 * Math.PI); }); for (const k of [1, 2]) a[k] -= Math.round(a[k] - a[0]); t.uv = t.w.map((i, k) => [0.028 * a[k], places[i].y]); }
}

for (const friend of (option("only")?.split(",") || CHARACTERS)) {
  const file = openCharacter(`alien-${friend}`, FROM), { g, acc } = file, tell = friend === CHARACTERS[0];
  const body = [[], []]; { const { bodyNode } = file, m = file.dequant(g, acc, g.skins[bodyNode.skin]); for (const q of g.meshes[bodyNode.mesh].primitives) { const raw = acc(q.attributes.POSITION), first = body[0].length; for (let i = 0; i < raw.length; i += 3) body[0].push(V(raw[i], raw[i + 1], raw[i + 2]).applyMatrix4(m)); for (const i of acc(q.indices)) body[1].push(i + first); } }
  const were = inUse(g);
  for (const what of ["Hood", "Pants", "Gloves"]) {
    const node = g.nodes.find(({ name }) => name === `Rainbow_${what}`), at = file.dequant(g, acc, g.skins[node.skin]), mesh = g.meshes[node.mesh], [primitive] = mesh.primitives;
    if (mesh.primitives.length > 1) throw new Error("This piece has its new cloth already.");
    let before = await oldColours(file, primitive); const was = open(file, primitive, at), back = at.clone().invert(), scale = V(0, 0, 0).setFromMatrixScale(at).x; was.points.forEach((q) => { q.arm = 0; });
    const plainIn = (points, colours) => (t) => [[1, 1, 1], [4, 1, 1], [1, 4, 1], [1, 1, 4]].filter((m) => { const s = m[0] + m[1] + m[2], [r, gr, b] = colours(...[0, 1].map((k) => (m[0] * points[t.c[0]].uv[k] + m[1] * points[t.c[1]].uv[k] + m[2] * points[t.c[2]].uv[k]) / s)); return Math.max(r, gr, b) - Math.min(r, gr, b) < 34; }).length > 1;
    const plain = (t) => plainIn(was.points, before)(t);
    let parts, made, tones, seams = () => {};

    if (what === "Hood") {
      // Tiger, kangaroo, koala and penguin: part of the hood was not tied to the head, and its strings had shrunk to a lump behind the back.
      const joints = g.skins[node.skin].joints, head = joints.findIndex((j) => g.nodes[j].name === "Bone_014"), kept = [];
      for (const q of was.points) q.bones = [[head, 1]];
      for (let t = 0; t < was.index.length; t += 3) { const c = was.index.slice(t, t + 3); if (friend === "cat" || friend === "bear" || c.every((i) => was.points[i].p.y > 0.6)) kept.push(...c); }
      if (kept.length < was.index.length) {
        const from = openCharacter("alien-cat", FROM), like = from.g.nodes.find(({ name }) => name === "Rainbow_Hood"), [theirs] = from.g.meshes[like.mesh].primitives, good = open(from, theirs, from.dequant(from.g, from.acc, from.g.skins[like.skin])), still = was.points[0].morphs.map((m) => Object.fromEntries(Object.entries(m).map(([k, v]) => [k, v.map(() => 0)])));
        const lent = await oldColours(from, theirs), own = before; before = (u, v) => (u > 5 ? lent(u - 10, v) : own(u, v)); let more = 0; // their places in the cat's picture: 10 further on
        for (const list of piecesOf(good).pieces.slice(1)) { if (Math.min(...list.map((t) => t.m.y)) > 0.62) continue; const ids = new Map(); for (const t of list) for (const i of t.c) { if (!ids.has(i)) { const q = good.points[i]; ids.set(i, was.points.length); was.points.push({ ...q, arm: 0, uv: [q.uv[0] + 10, q.uv[1]], raw: q.p.clone().applyMatrix4(back).toArray(), bones: [[head, 1]], morphs: still }); } kept.push(ids.get(i)); more++; } }
        console.log(friend, "lump of", (was.index.length - (kept.length - more)) / 3, "triangles away,", more / 3, "triangles of strings added");
      }
      was.index = kept;
      const front = (p) => p.z > 0.05 && p.y < 0.98; // under the chin: part of the two sides
      cutAlong(was, was.points.map((q) => (front(q.p) ? 9 : clamp(12 * (Math.abs(q.p.x) - PANEL), -1, 1))), 0.95);
      // The fluffy edge ends on an even line: how far it reaches in every direction round the face, evened out.
      const O = V(0, 0.98, 0), turn = (p) => ((Math.atan2(p.y - O.y, p.x) / (2 * Math.PI) + 1) * 96) % 96, reachOf = (p) => Math.hypot(p.x, p.y - O.y); let rim;
      let edgeOf = was, plainOf = plain; if (friend === "bear") { const like = openCharacter("alien-cat", FROM), hood = like.g.nodes.find(({ name }) => name === "Rainbow_Hood"), [part] = like.g.meshes[hood.mesh].primitives; edgeOf = open(like, part, like.dequant(like.g, like.acc, like.g.skins[hood.skin])); plainOf = plainIn(edgeOf.points, await oldColours(like, part)); } // the same hood as the cat's, but its roll is a strip of its own there
      { const first = piecesOf(edgeOf), { places } = first, edge = new Map(), key = (a, b) => (a < b ? `${a}_${b}` : `${b}_${a}`), bins = Array.from({ length: 96 }, () => []); for (const t of first.pieces[0]) { const roll = plainOf(t); for (let k = 0; k < 3; k++) { const [a, b] = [t.w[k], t.w[(k + 1) % 3]], e = key(a, b), q = edge.get(e); if (!q) edge.set(e, roll); else if (q !== roll) for (const i of [a, b]) if (places[i].z > 0.14) bins[Math.floor(turn(places[i]))].push(places[i]); } }
        const marks = bins.flat().map((p) => [turn(p), reachOf(p)]).filter(([k, far]) => !(k > 9 && k < 39 && far > 0.36)); // not the openings for the ears
        const even = bins.map((_, k) => { let [s, w] = [0, 0]; for (const [at_, far] of marks) { const d = Math.abs(at_ - k - 0.5), g_ = Math.exp(-((Math.min(d, 96 - d) / 2.2) ** 2)); s += g_ * far; w += g_; } return s / w; });
        rim = (p) => { const x = turn(p) - 0.5 + 96, i = Math.floor(x), t = x - i; return even[i % 96] * (1 - t) + even[(i + 1) % 96] * t; }; console.log(friend, "the edge moves by", Math.max(...marks.filter(([k]) => k < 52 || k > 88).map(([k, far]) => Math.abs(far - (even[Math.floor(k)] + even[(Math.floor(k + 0.5) + 95) % 96]) / 2))).toFixed(3)); }
      const facing = (p) => p.z > 0.14 && Math.atan2(p.y - O.y, Math.abs(p.x)) > -0.75, outer = (p, n) => V(...n).dot(p.clone().sub(V(0, 1.07, 0)).normalize()) > 0.1; cutAlong(was, was.points.map((q) => (facing(q.p) && outer(q.p, q.n) ? clamp(30 * (reachOf(q.p) - rim(q.p)), -1, 1) : 1)), 0.98);
      made = piecesOf(was); const { places, pieces: [shell, ...strings] } = made, middle = V(0, 1.07, 0.0);
      for (const t of shell) {
        t.kind = plain(t) ? "Lining" : "Quilt"; const seenFromOutside = t.n.dot(t.m.clone().sub(middle).normalize()) > 0.1;
        if (facing(t.m) && seenFromOutside) { const over = reachOf(t.m) - rim(t.m); if (t.kind === "Quilt" && over < 0) { t.kind = "Fluff"; continue; } if (t.kind === "Lining" && over > 0) { t.kind = "Quilt"; } }
        if (t.kind === "Quilt") t.chart = Math.abs(t.m.x) < PANEL && !front(t.m) ? "middle" : `side${Math.sign(t.m.x) || 1}`;
        else if (t.m.z > 0.12 && (t.n.z > 0.15 || t.n.dot(t.m.clone().sub(middle).normalize()) > 0.35)) t.kind = "Fluff"; // the roll round the face
      }
      const tangent = (m) => V(m.z, 0, -m.x).normalize();
      for (const name of ["middle", "side1", "side-1"]) lay(shell.filter((t) => t.chart === name), places, (t, n) => (name === "middle" ? across(SIDE.clone(), n) : across(tangent(t.m), n)), (t, n) => (name === "middle" ? n.clone().cross(SIDE).normalize() : n.clone().cross(tangent(t.m)).normalize()), { tell: tell && name });
      { const roll = shell.filter((t) => t.kind === "Fluff"), ring = (t) => V(0, 0, 1).cross(t.m.clone().sub(V(0, 0.98, 0)).setZ(0)).normalize(); lay(roll, places, (t, n) => across(ring(t), n), (t, n) => n.clone().cross(ring(t)).normalize(), { tell: tell && "edge" }); }
      lay(shell.filter((t) => t.kind === "Lining"), places, (t, n) => across(tangent(t.m), n), (t, n) => n.clone().cross(tangent(t.m)).normalize());
      for (const list of strings) stringAndBall(list, places, before, was.points);
      tones = (t, q) => (t.kind === "Quilt" ? table(HOOD, q.p.y).map((c) => (LIGHT * c) / CLOTH) : t.cord ? LILAC : t.kind === "Fluff" ? WHITE : [1, 1, 1]);
      seams = (cord, cloth) => { // from the edge at the forehead over the head down to the neck
        const ray = new THREE.Ray();
        for (const s of [1, -1]) { const path = [], out = []; for (let a = 2; a <= 262; a += 2.5) { const d = V(0, Math.sin((a * Math.PI) / 180), Math.cos((a * Math.PI) / 180)); ray.origin.set(s * PANEL, 1.0, 0).addScaledVector(d, 1); ray.direction.copy(d).negate(); const hit = cloth.raycastFirst(ray, THREE.DoubleSide, 0, 0.95); if (!hit || made.tris[hit.faceIndex].kind !== "Quilt") { if (path.length > 8) break; path.length = out.length = 0; continue; } path.push(hit.point.clone()); out.push(hit.face.normal.dot(d) < 0 ? hit.face.normal.clone().negate() : hit.face.normal.clone()); }
          const soft = evened(out, 3).map((n) => n.normalize()); cord(evened(path, 2).map((p, i) => p.addScaledVector(soft[i], 0.0015)), soft, false); if (tell) console.log("cord on the hood", path.length, path[0].toArray().map((x) => x.toFixed(2)).join(" "), "to", path[path.length - 1].toArray().map((x) => x.toFixed(2)).join(" ")); }
      };
      parts = ["Quilt", "Fluff", "Lining", "Cord"];
    } else if (what === "Gloves") { // two panels each, back of the hand and palm, with a cord along the seam
      const rough = piecesOf(was), hands = {}; for (const list of rough.pieces) {
        const s = Math.sign(list[0].m.x), cuff = list.filter((t) => !plain(t) && t.m.y > 0.47), sum = (l) => { const c = V(0, 0, 0); let w = 0; for (const t of l) { const a = size(...t.w.map((i) => rough.places[i])); c.addScaledVector(t.m, a); w += a; } return c.divideScalar(w); }, a = sum(cuff.length ? cuff : list), d = sum(list).sub(a).normalize(), out = V(s, 0, 0).addScaledVector(d, -s * d.x).normalize();
        hands[s] = { a, d, out, far: (p) => p.clone().sub(a).dot(d), side: (p) => p.clone().sub(a).dot(out) }; if (tell) console.log("mitten", s, "cuff", cuff.length, "at", a.toArray().map((x) => x.toFixed(2)).join(" "), "points to", d.toArray().map((x) => x.toFixed(2)).join(" "), "reaches", Math.min(...list.map((t) => hands[s].far(t.m))).toFixed(3), Math.max(...list.map((t) => hands[s].far(t.m))).toFixed(3));
      }
      const handOf = (p) => hands[Math.sign(p.x)]; cutAlong(was, was.points.map((q) => clamp(40 * (handOf(q.p).far(q.p) - CUFF), -1, 1))); cutAlong(was, was.points.map((q) => clamp(40 * handOf(q.p).side(q.p), -1, 1)));
      made = piecesOf(was); const { places, tris } = made;
      for (const t of tris) { const H = handOf(t.m); t.hand = Math.sign(t.m.x); t.kind = H.far(t.m) < CUFF ? "Fluff" : "Quilt"; t.back = H.side(t.m) > 0; }
      for (const s of [1, -1]) { const H = hands[s], ring = (t) => H.d.clone().cross(t.m.clone().sub(H.a)).normalize(), wide = H.d.clone().cross(H.out).normalize(); lay(tris.filter((t) => t.hand === s && t.kind === "Fluff"), places, (t, n) => across(ring(t), n), (t, n) => n.clone().cross(across(ring(t), n)));
        for (const b of [true, false]) { const F = H.out.clone().multiplyScalar(b ? 1 : -1), turned = (g, n) => g.clone().applyQuaternion(new THREE.Quaternion().setFromUnitVectors(F, n)), up = H.d.clone().negate(), u = up.clone().cross(F); lay(tris.filter((t) => t.hand === s && t.kind === "Quilt" && t.back === b), places, (t, n) => turned(u, n), (t, n) => turned(up, n), { tell: tell && `mitten ${b ? "back" : "palm"}` }); } }
      for (const t of tris) if (t.kind === "Quilt") t.uv = t.uv.map((q) => q.map((x) => x / 0.62)); // small diamonds for small hands
      tones = (t, q) => (t.kind === "Quilt" ? table(MITTENS, handOf(q.p).far(q.p) - CUFF).map((c) => (LIGHT * c) / CLOTH) : t.kind === "Fluff" ? WHITE : [1, 1, 1]);
      seams = (cord, cloth) => { const ray = new THREE.Ray(); for (const s of [1, -1]) { const H = hands[s], wide = H.d.clone().cross(H.out).normalize(), c = H.a.clone().addScaledVector(H.d, CUFF + 0.05), path = [], out = []; for (let a = -148; a <= 148; a += 6) { const r = H.d.clone().multiplyScalar(Math.cos((a * Math.PI) / 180)).addScaledVector(wide, Math.sin((a * Math.PI) / 180)); ray.origin.copy(c).addScaledVector(r, 0.3); ray.direction.copy(r).negate(); const hit = cloth.raycastFirst(ray, THREE.DoubleSide, 0, 0.3); if (!hit || H.far(hit.point) < CUFF + 0.004) continue; path.push(hit.point.clone().addScaledVector(r, 0.001)); out.push(r); } cord(evened(path, 1), out, false); } };
      parts = ["Quilt", "Fluff", "Cord"];
    } else {
      const rims = () => { const of = weld(was.points), count = new Map(), key = (a, b) => (a < b ? `${a}_${b}` : `${b}_${a}`), open = []; for (let t = 0; t < was.index.length; t += 3) for (let k = 0; k < 3; k++) { const [a, b] = [was.index[t + k], was.index[t + ((k + 1) % 3)]], e = key(of[a], of[b]); if (of[a] === of[b]) continue; const x = count.get(e); if (x) x.n++; else count.set(e, { n: 1, a, b }); } for (const { n, a, b } of count.values()) if (n === 1) open.push([was.points[a].p, was.points[b].p]); return open; };
      const edges = rims(), top = edges.filter(([a]) => a.y > 0.25), low = edges.filter(([a]) => a.y <= 0.25), line = new THREE.Line3(), near = V(0, 0, 0), far = (list, p) => { let d = 9; for (const [a, b] of list) { line.set(a, b).closestPointToPoint(p, true, near); d = Math.min(d, near.distanceTo(p)); } return d; };
      if (tell) console.log("open edges: waist", top.length, "legs", low.length, "crotch", Math.min(...was.points.filter((q) => Math.abs(q.p.x) < 0.01).map((q) => q.p.y)).toFixed(3));
      cutAlong(was, was.points.map((q) => 25 * (far(top, q.p) - WAIST))); cutAlong(was, was.points.map((q) => 30 * (far(low, q.p) - HEM)));
      cutAlong(was, was.points.map((q) => 12 * q.p.x)); // the seam in the middle
      const LEG = 0.2, inner = (p) => Math.abs(p.x) < LEG && p.y < 0.19, z0 = 0.02; cutAlong(was, was.points.map((q) => (inner(q.p) ? clamp(12 * (q.p.z - z0), -1, 1) : 1)), 0.98);
      made = piecesOf(was); const { places, tris } = made;
      const reach = places.map((p) => Math.min(far(top, p) - WAIST, far(low, p) - HEM));
      for (const t of tris) { t.kind = t.w.reduce((s, i) => s + reach[i], 0) < 0 ? "Rib" : "Quilt"; t.half = Math.sign(t.m.x) || 1; t.top = t.m.y > 0.2; }
      const split = (t, i) => { const p = places[i]; return inner(p) && Math.abs(p.z - z0) < 0.002 && t.m.z < z0; };
      for (const s of [1, -1]) lay(tris.filter((t) => t.kind === "Quilt" && t.half === s), places, (t, n) => flat(n), (t, n) => n.clone().cross(flat(n)).normalize(), { split, tell: tell && `leg ${s}` });
      for (const s of [1, -1]) for (const b of [true, false]) lay(tris.filter((t) => t.kind === "Rib" && t.half === s && t.top === b), places, (t, n) => flat(n), (t, n) => n.clone().cross(flat(n)).normalize(), { split });
      tones = (t, q) => (t.kind === "Quilt" ? table(PANTS, q.p.y).map((c) => (LIGHT * c) / CLOTH) : [1.2, 1.2, 1.2]);
      parts = ["Quilt", "Rib"];
    }

    const { of, places, tris } = made, all = solidOf(places, tris, body), seen = skyShade(places, tris, all), { cord } = cordsOn({ points: was.points, tris, of, back, all }); seams(cord, solidOf(places, tris));
    const CLOTHS_ = { ...CLOTHS, Fluff: { ...CLOTHS.Fluff, fur: { ...HAIR, hair: undefined, length: +(HAIR.length / scale).toFixed(4), density: Math.round(fleece.wide / HAIR.hair) } } };
    mesh.primitives = sewn(file, primitive, { points: was.points, tris, kinds: parts, cloths: CLOTHS_, tone: (t, q, i) => shaded({ Lining: 0.35 + 0.5 * seen[of[i]], Fluff: 0.45 + 0.55 * seen[of[i]], Rib: 0.4 + 0.6 * seen[of[i]] }[t.kind] ?? seen[of[i]], tones(t, q)), name: `Rainbow${what}`, tell }); mesh.name = `Rainbow_${what}`;
  }
  // pictures nobody uses any more become one pixel
  const now = inUse(g), dot = await sharp({ create: { width: 1, height: 1, channels: 3, background: "#fff" } }).webp().toBuffer();
  for (const i of were) if (!now.has(i)) { if (tell) console.log("no longer used:", g.images[i].name); file.swapPicture(i, dot); }
  file.pack(path.join(OUT, `alien-${friend}-wardrobe.glb`)); console.log(friend, "done", (fs.statSync(path.join(OUT, `alien-${friend}-wardrobe.glb`)).size / 1e6).toFixed(2), "MB");
}
