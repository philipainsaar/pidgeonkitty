// Measures how far every top, bottom, skirt and suit stands off the body at the waist, over the hips and round the forearms,
// and how far it comes through the Golden Maiden Cape, and writes components/snow360WardrobeRoom.js. The Golden Heart Belt,
// the Golden Maiden Arm Guards, the cape and the Bubblegum Tied Hoodie use it to lie close on whatever is worn under them. Run in the repo root after adding or changing such clothes:
//
//   node tools/wardrobe/measure_room.mjs            measures and writes the file (about 15 seconds)
//   node tools/wardrobe/measure_room.mjs --check    only measures, and says whether the file is still right
//
// Sizes are in the units of soft_shapes.mjs. All six friends have the same body under their clothes, so the cat stands for all.
import "../character/control_rig/quiet.mjs";
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { MeshBVH } from "three-mesh-bvh";
import { REPO, fromRepo, openCharacter, openGlb } from "../character/control_rig/glb.mjs";
import { SCALE, SHIFT, THREE, V, bodyOf } from "./soft_shapes.mjs";
import { ARM_PARTS, BELT_PARTS, CAPE_PARTS, HOODIE_PARTS, armFrame, armShares, beltShares, beltWay, capeShares, capeWay } from "./room_shapes.mjs";

const OUT = path.join(REPO, "components/snow360WardrobeRoom.js"), TAU = Math.PI * 2, C = 0.2, PARTS = 4;
const Cat = await fromRepo("components/snow360WardrobeCatalog.js"), body = bodyOf("cat"), ARM = /Bone_01[123678]/;

// ---- the clothes, alone and together with another layer (a skirt is wider over a tee, a top over shorts)
const outfits = {}, liesDown = (item) => { const url = Cat.wardrobeWearFor(item, "alien-cat")?.url; return !!url && openGlb(path.join(REPO, "public", url)).g.meshes.some((m) => m.extras?.targetNames?.includes("CapeOn_Fit")); };
for (const category of Cat.WARDROBE_CATEGORIES) for (const item of category.items) {
  const slot = Cat.wardrobeItemSlot(category, item), other = { top: ["bottom", "base-shorts"], bottom: ["top", "base-tee"], skirt: ["top", "base-tee"], suit: null }[slot];
  if (!item.wear || other === undefined) continue;
  outfits[`${slot}:${item.id}`] = { [slot]: item.id };
  if (liesDown(item)) outfits[`${slot}:${item.id}^`] = { [slot]: item.id, scarf: "golden-maiden-cape" }; // its spikes lie down under a cape
  outfits[`${slot}:${item.id}~`] = { [slot]: item.id, belt: "bubblegum-jacket" };
  if (other) outfits[`${slot}:${item.id}+`] = { [slot]: item.id, [other[0]]: other[1] };
}
const temp = fs.mkdtempSync(path.join(os.tmpdir(), "snow360-room-"));
process.on("exit", () => fs.rmSync(temp, { recursive: true, force: true }));
const dumps = await Promise.all(Array.from({ length: PARTS }, (_, k) => new Promise((ok, no) => {
  const dir = path.join(temp, `${k}`), spec = path.join(temp, `${k}.json`);
  fs.writeFileSync(spec, JSON.stringify({ clips: false, only: [], outfits: Object.fromEntries(Object.entries(outfits).filter((_, i) => i % PARTS === k)) }));
  const p = spawn(process.execPath, [path.join(REPO, "tools/character/control_rig/dump_rig_data.mjs"), dir, "alien-cat", spec], { cwd: REPO, windowsHide: true });
  let words = ""; p.stderr.on("data", (d) => (words += d)); p.stdout.resume();
  p.on("close", (code) => (code ? no(new Error(words)) : ok({ dir, rig: JSON.parse(fs.readFileSync(path.join(dir, "rig.json"))) })));
})));

/** How long the fluff of each material of a garment is (snow360GarmentFur.js grows it in the game). */
function fluffOf(slot, id) {
  const { url } = Cat.wardrobeWearFor(Cat.findWardrobeItem(slot, id), "alien-cat") || {};
  return url ? Object.fromEntries((openGlb(path.join(REPO, "public", url)).g.materials || []).map((m) => [m.name, (m.extras?.fur?.length || 0) * SCALE])) : {};
}
/** Rays from outside towards the middle, against only the sleeves (what follows the arms by more than `sleeves`) or only the rest of a garment. */
function cloth({ dir, rig }, meshes, sleeves, fluff) {
  const pos = [], index = [], fur = [], arm = rig.bones.map((b) => ARM.test(b)); let base = 0;
  for (const e of meshes) {
    const b = fs.readFileSync(path.join(dir, e.file)), n = e.verts, f = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + 76 * n)), ix = new Uint32Array(b.buffer.slice(b.byteOffset + 76 * n, b.byteOffset + 76 * n + 4 * e.indices)), s = new Float32Array(n);
    for (let i = 0; i < n; i++) { pos.push(f[3 * i + 2] * SCALE + SHIFT, f[3 * i + 1] * SCALE, -f[3 * i] * SCALE); for (let c = 0; c < 4; c++) if (arm[f[3 * n + 8 * i + 2 * c]]) s[i] += f[3 * n + 8 * i + 2 * c + 1]; }
    const long = new Float32Array(n); for (const q of e.prims) if (fluff[q.material]) for (let k = q.start; k < q.start + q.count; k++) long[ix[k]] = fluff[q.material];
    for (const x of long) fur.push(x);
    for (let t = 0; t < ix.length; t += 3) if ((s[ix[t]] + s[ix[t + 1]] + s[ix[t + 2]]) / 3 > (sleeves || 0.5) === !!sleeves || sleeves < 0) index.push(ix[t] + base, ix[t + 1] + base, ix[t + 2] + base);
    base += n;
  }
  if (!index.length) return null;
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(index);
  const bvh = new MeshBVH(g), ray = new THREE.Ray();
  return (c, d, far, deep = 0) => { ray.origin.copy(c).addScaledVector(d, far); ray.direction.copy(d).negate(); const h = bvh.raycastFirst(ray, THREE.DoubleSide, 0, far + deep); return h ? far - h.distance + fur[h.face.a] : null; };
}
/** The numbers x (0 or more) for which the shares lie on the cloth: seldom under it, and as close as they can. */
function fit(rows, n, { share = 0.88, push = 14 } = {}) {
  if (!rows.length) return Array(n).fill(0);
  const sorted = rows.filter((r) => r.on).map((r) => r.need).sort((a, b) => a - b), most = (sorted[Math.floor(sorted.length * share)] ?? 0) + 0.012; // a bow or a badge may stick out
  let x = Array(n).fill(0);
  for (let round = 0; round < 40; round++) {
    const A = Array.from({ length: n }, (_, i) => Array.from({ length: n + 1 }, (_, j) => (i === j ? 0.02 : 0)));
    for (const { s, need, on, clear } of rows) { const q = clear ? need : Math.min(need, most), k = (clear ? 5 : 1) * (s.reduce((a, v, i) => a + v * x[i], 0) < q ? push : 1) * (on ? 1 : 0.12); for (let i = 0; i < n; i++) if (s[i]) { for (let j = 0; j < n; j++) A[i][j] += k * s[i] * s[j]; A[i][n] += k * s[i] * q; } }
    for (let i = 0; i < n; i++) for (let r = 0; r < n; r++) if (r !== i) { const f = A[r][i] / A[i][i]; for (let c = i; c <= n; c++) A[r][c] -= f * A[i][c]; }
    x = x.map((_, i) => Math.max(0, A[i][n] / A[i][i]));
  }
  return x;
}
// Studs, bows and pockets that must not show through: here the guards or the belt go over everything, however small it is.
const OVER_ALL = { arms: ["top:biker-jacket", "top:cherry-cardigan"], belt: ["top:rainbow-jacket", "suit:pearl-tide-dress"] };
const STUDS = { "top:biker-jacket": 0.03 }; // these sit on the upper arm and slide over the guards when the elbow bends: more room there
/** Raises the numbers x just enough that no row lies under the cloth any more (`most`: things that stick out further may do so). */
function clearAll(rows, x, most) {
  x = [...x]; const on = rows.filter((r) => r.on);
  for (let round = 0; round < 400; round++) { let worst = 0.003, at = null; for (const r of on) { const lack = Math.min(r.need, most) - r.s.reduce((a, v, i) => a + v * x[i], 0); if (lack > worst) { worst = lack; at = r; } } if (!at) break; const all = at.s.reduce((a, v) => a + v * v, 0); at.s.forEach((v, i) => { x[i] += (worst * v) / all; }); }
  return x;
}
// ---- the cape itself, as it lies over each garment with the shapes it already had (ShirtOn_Fit, the room of the belt ...)
const pointsOf = (file, shares, wayOf) => {
  const f = openGlb(path.join(REPO, "public/models", file)), cat = openCharacter("alien-cat"), points = [];
  for (const node of f.g.nodes.filter((n) => n.mesh != null)) {
    const mesh = f.g.meshes[node.mesh], D = cat.dequant(f.g, f.acc, f.g.skins[node.skin]), seen = new Set();
    for (const q of mesh.primitives) {
      const p = f.acc(q.attributes.POSITION), shapes = q.targets.map((t) => f.acc(t.POSITION)), at = (l, i, w) => { const v = new THREE.Vector3(l[3 * i], l[3 * i + 1], l[3 * i + 2]); w ? v.applyMatrix4(D) : v.transformDirection(D).multiplyScalar(Math.hypot(l[3 * i], l[3 * i + 1], l[3 * i + 2]) * D.getMaxScaleOnAxis()); return V(v.z * SCALE + (w ? SHIFT : 0), v.y * SCALE, -v.x * SCALE); };
      for (let i = 0; i < p.length / 3; i++) { const rest = at(p, i, true), key = [rest.x, rest.y, rest.z].map((v) => Math.round(v / 0.016)).join(); if (seen.has(key)) continue; seen.add(key); const moves = Object.fromEntries(mesh.extras.targetNames.map((name, k) => [name, at(shapes[k], i, false)])); points.push({ rest, s: shares(rest, moves), way: wayOf(rest, moves), moves }); }
    }
  }
  return points;
}, CAPE = pointsOf("golden-maiden-cape.glb", capeShares, capeWay);
const HOODIE = pointsOf("bubblegum-jacket.glb", (p, moves) => HOODIE_PARTS.map((name) => moves[name].length() * 10), (p) => beltWay(p));
/** The same for the hoodie. Only what lies under it counts, not the belly of a wide skirt far below: big bows that reach further than this may lie over it. */
const HOODIE_REACH = [0.14, 0.17, 0.2, 0.32, 0.32, 0.42];
function underHoodie(trunk) {
  const rows = HOODIE.map(({ rest, s, way }) => { const part = s.indexOf(Math.max(...s)), need = trunk ? trunk(rest, way, 0.45, GAP) : null, on = need !== null && need < HOODIE_REACH[part]; return { on, clear: on, need: on ? Math.max(0, need + GAP) : 0, s, part }; });
  for (let part = 0; part < HOODIE_PARTS.length; part++) { const l = rows.filter((r) => r.on && r.part === part), sorted = l.map((r) => r.need).sort((a, b) => a - b), most = sorted[Math.floor(sorted.length * (part === 5 ? 0.995 : 0.97))] ?? 0; for (const r of l) r.need = Math.min(r.need, most); } // a button may stick out
  return rows;
}
// These wear their own hood or fur collar over the cape, and so does every hood that is up: that looks right as it is.
const OVER_THE_CAPE = ["top:cloud-hoodie", "suit:bunny-aviator-suit", "suit:cherry-chalet-suit"], hoodUp = (slot, id) => Cat.findWardrobeItem(slot, id).morphs?.NoHood_Fit === 0, REACH = 0.17, reachOf = { "suit:lily-pond-dress": 0.075, "top:pink-midnight-tee": 0.03 }; // what sticks out further than this may do so: big shoulder spikes, the leaves on the lily dress, the high neck of the tee
const GAP = 0.014; // the room that stays between the cape and the cloth
/** How far each point of the cape has to move out to lie over the cloth. */
function underCape(key, belt, cloth) {
  const [slot, id] = key.split(":"), { morphs } = Cat.resolveWardrobe({ [slot]: id, scarf: "golden-maiden-cape" }, "alien-cat"), now = { ...morphs, ...Object.fromEntries(BELT_PARTS.map((name, i) => [name, belt?.[i] || 0])), ...Object.fromEntries(CAPE_PARTS.map((name) => [name, 0])) };
  return CAPE.map(({ rest, s, way, moves }) => { const p = rest.clone(); for (const [name, d] of Object.entries(moves)) if (now[name]) p.addScaledVector(d, now[name]); const need = cloth(p, way, 0.35, GAP); const on = need !== null && need < (reachOf[key] || REACH); return { on, clear: on, need: on ? Math.max(0, need + GAP) : 0, s }; }).filter((r) => r.s.reduce((a, v) => a + v, 0) > 0.35);
}
const arms = [1, -1].map((side) => armFrame(body, side)), rooms = {}, words = [], caped = new Set(Object.keys(outfits).filter((k) => k.endsWith("^")).map((k) => k.slice(0, -1))); for (const d of dumps) d.caped = caped;
const last = (name) => "^~+".indexOf(name.at(-1)); // each one by itself first, then under a cape, then with another layer
for (const { dump, name, items } of dumps.flatMap((dump) => dump.rig.outfits.map((o) => ({ dump, ...o }))).sort((a, b) => last(a.name) - last(b.name))) {
  const key = name.replace(/[+^~]/, ""), item = items.find(({ slot, item: id }) => `${slot}:${id}` === key), slot = key.split(":")[0];
  if (!item) continue;
  if (name.endsWith("~")) { const fluff = fluffOf(slot, item.item), rows = underHoodie(cloth(dump, item.meshes, 0, fluff)); if (rows.some((r) => r.need > GAP * 1.5)) (rooms[key] ??= {}).hoodie = clearAll(rows, fit(rows, HOODIE_PARTS.length, { push: 60 }), 0.4).map((v) => +(v * 10).toFixed(2)); if (rooms[key]?.hoodie) words.push(`${name.padEnd(38)} hoodie ${rooms[key].hoodie.join(" ")}`); continue; }
  const caped = name.endsWith("^"), fine = (part) => OVER_ALL[part].includes(key), fluff = fluffOf(slot, item.item), round = [], sleeve = [], trunk = cloth(dump, item.meshes, 0, fluff), sleeves = (slot === "top" || slot === "suit") && !name.endsWith("+") && cloth(dump, item.meshes, 0.5, fluff), outer = sleeves && cloth(dump, item.meshes, OVER_ALL.arms.includes(key) ? -1 : 0.05, fluff); // outer: studs near the shoulder count as well
  const RAYS = fine("belt") ? 240 : 72, TURNS = fine("arms") ? 160 : 48;
  if (trunk) for (const y of fine("belt") ? Array.from({ length: 21 }, (_, i) => 0.53 + 0.008 * i) : [0.53, 0.55, 0.57, 0.6, 0.62, 0.645, 0.67, 0.69]) for (let k = 0; k < RAYS; k++) { const t = (k / RAYS) * TAU, d = V(Math.cos(t), 0, Math.sin(t)), c = V(C, y, 0), skin = body.torso(c, d)?.d; if (!skin) continue; const h = trunk(c, d, 0.75); round.push({ clear: h !== null && y >= 0.6 && Math.cos(t) > 0.97, on: h !== null, need: h === null ? 0 : Math.max(0, h - skin), s: beltShares(c.addScaledVector(d, skin)) }); }
  if (sleeves) for (const m of arms) for (let t = 0.056; t < 0.235; t += fine("arms") ? 0.005 : 0.016) for (let k = 0; k < TURNS; k++) { const u = (k / TURNS) * TAU, c = m.a.clone().addScaledVector(m.d, t), d = m.x.clone().multiplyScalar(Math.cos(u)).addScaledVector(m.z, Math.sin(u)), skin = body.hit(c, d)?.d; if (!skin || skin > 0.25 || t < 0.1 - 0.045 * Math.max(0, d.dot(m.out)) ** 3) continue; const h = (d.dot(m.out) > 0.25 ? outer : sleeves)(c, d, 0.42); sleeve.push({ on: h !== null, need: h === null ? 0 : Math.max(0, h - skin - armFrame.spare(t)) + (STUDS[key] && d.dot(m.out) > 0.25 ? STUDS[key] : 0), s: armShares(m, c.addScaledVector(d, skin)) }); }
  const near = (rows) => rows.filter((r) => r.on).length > rows.length * 0.06, tidy = (l) => l.map((v) => +(v * 10).toFixed(2)), row = {};
  const over = (part, rows, x, most) => (fine(part) ? clearAll(rows, x, most) : x);
  if (near(round) && !caped) row.belt = tidy(over("belt", round, fit(round, BELT_PARTS.length), 0.2));
  if (near(sleeve) && !caped) row.arms = tidy(over("arms", sleeve, fit(sleeve, ARM_PARTS.length, { share: 0.985, push: 40 }), 0.2));
  const all = (slot === "top" || slot === "suit") && !OVER_THE_CAPE.includes(key) && !hoodUp(slot, item.item) && !name.endsWith("+") && (caped || !dump.caped.has(key)) && cloth(dump, item.meshes, -1, fluff), cover = all ? underCape(key, row.belt || rooms[key]?.belt, all) : [];
  // One thread at the neck is no reason to lift the whole collar.
  for (const part of [5, 6]) { const here = cover.filter((r) => r.s[part] > 0.5), few = here.filter((r) => r.need > GAP); if (few.length < here.length * 0.09) for (const r of few) { r.need = 0; r.on = false; } }
  if (cover.some((r) => r.need > GAP / 2)) row.cape = tidy(clearAll(cover, fit(cover, CAPE_PARTS.length, { push: 60 }), REACH));
  const left = (rows, x) => { const d = rows.filter((r) => r.on).map((r) => r.s.reduce((a, v, i) => a + v * x[i] / 10, 0) - r.need); return `under ${(100 * d.filter((v) => v < -0.006).length / d.length).toFixed(0)}%, gap ${(1000 * d.reduce((a, v) => a + Math.max(0, v), 0) / d.length).toFixed(0)}`; };
  if (row.cape) words.push(`${name.padEnd(38)} cape ${row.cape.join(" ").padEnd(42)} ${left(cover, row.cape)}`); if (row.belt) words.push(`${name.padEnd(38)} belt ${row.belt.join(" ").padEnd(32)} ${left(round, row.belt)}`); if (row.arms) words.push(`${name.padEnd(38)} arms ${row.arms.join(" ").padEnd(42)} ${left(sleeve, row.arms)}`);
  const r = (rooms[key] ??= {}); if (caped) { if (row.cape) r.cape = row.cape; } else if (name.endsWith("+")) { if (row.belt?.some((v, i) => Math.abs(v - (r.belt?.[i] || 0)) > 0.04)) r.over = row.belt; } else Object.assign(r, row);
}
if (process.argv.includes("--words")) console.log(words.sort().join("\n"));
const list = Object.entries(rooms).sort(([a], [b]) => (a < b ? -1 : 1));
const text = `/**
 * How far clothes stand off the body (1 = 0.1 game units), measured by tools/wardrobe/measure_room.mjs. Do not edit by hand:
 * run it again after adding or changing a top, bottom, skirt or suit. The Golden Heart Belt and the Golden Maiden Arm
 * Guards, the Golden Maiden Cape and the Bubblegum Tied Hoodie take these as morph values, so they lie close on whatever is worn under them.
 *   belt  waist front, side, back, then the same over the hips     over  the same, worn with another layer
 *   arms  upper forearm: outside, front, inside, back, then the same at the wrist
 *   cape  the short cape: front, corner, side, back corner, back; its collar: side, back; the top of the long cape
 *   hoodie  round the waist: knot, sides, back; the ends of its sleeves; its hem behind; over the tail (a big bow)
 */
export const WARDROBE_BELT_MORPHS = Object.freeze(${JSON.stringify(BELT_PARTS)});
export const WARDROBE_ARM_MORPHS = Object.freeze(${JSON.stringify(ARM_PARTS)});
export const WARDROBE_CAPE_MORPHS = Object.freeze(${JSON.stringify(CAPE_PARTS)});
export const WARDROBE_HOODIE_MORPHS = Object.freeze(${JSON.stringify(HOODIE_PARTS)});
export const WARDROBE_ROOM = Object.freeze({
${list.map(([k, r]) => `  "${k}": {${Object.entries(r).map(([n, l]) => ` ${n}: [${l.join(", ")}]`).join(",")} },`).join("\n")}
});
`;
if (!process.argv.includes("--check")) { fs.writeFileSync(OUT, text); console.log(`${list.length} clothes measured, ${path.relative(REPO, OUT)} written (${(text.length / 1000).toFixed(1)} KB)`); }
else { const { WARDROBE_ROOM: old } = await fromRepo("components/snow360WardrobeRoom.js"), off = list.filter(([k, r]) => Object.entries(r).some(([n, l]) => l.some((v, i) => Math.abs(v - (old[k]?.[n]?.[i] ?? 0)) > 0.08))).map(([k]) => k); console.log(off.length ? `Changed since the last measurement: ${off.join(", ")}. Run it without --check.` : "All clothes are as measured."); if (off.length) process.exitCode = 1; }
