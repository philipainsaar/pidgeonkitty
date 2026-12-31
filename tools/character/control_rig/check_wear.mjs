// Works out how clothes fit, and checks whether skin (or the layer below) shows through them. fit.mjs runs this for you.
//   node check_wear.mjs <job.json> <shard>       job: { dir, motion, fit, out, shards, per, offset, mode, only?, today?, twin? }
//   mode "fit"     finds the best follow setting and the small outward nudges per item, on these frames
//   mode "sleeves" only finds the spots of the arms that push through a sleeve in a clap (`k`); all other settings stay as they are
//   mode "check"   every item alone, on other frames     mode "outfits"  layered sets, skin and layer over layer
//   per / offset   frames per move, and where in each step they sit (0..1); today: also measure the game's own weights and moves
//   twin           dump of the cat: an item that is identical there is fitted once, on the cat
// A point counts when, at rest, cloth covers it (ray within 6 cm). It shows through in a pose when that ray no longer meets
// the cloth and the cloth lies just behind it. Points that are not drawn cannot show.
import fs from "node:fs"; import path from "node:path"; import { BackSide, DoubleSide, Ray } from "three";
import { GRABS, TUCK, antennaFreedom, armsOf, calmArms, beneath, beneathCloth, bvhOf, choices, clothReach, coverage, fitWeights, holdAntennae, holdBands, makeSkin, normalsOf, nudge, packSpots, readFit, sewn, slipGrid, sunkGrid, unpackArms, wearOptions, weld } from "./wear.mjs"; import { pressedFur } from "../../../components/snow360PlushPress.js"; import { TUFTS } from "../../../components/snow360PlushFurs.js"; import { CLAP_TIME } from "../../../components/snow360SnowFold.js";
const job = JSON.parse(fs.readFileSync(process.argv[2])), shard = +process.argv[3], t0 = Date.now(), { dir, shards, per, offset, mode } = job;
const rig = JSON.parse(fs.readFileSync(path.join(dir, "rig.json"))), motion = JSON.parse(fs.readFileSync(job.motion)), B = rig.bones, nb = B.length, BI = new Map(B.map((b, i) => [b, i])), who = rig.character;
function load(e) { const b = fs.readFileSync(path.join(dir, e.file)), n = e.verts, f = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + 76 * n)), lists = o => Array.from({ length: n }, (_, i) => { const l = []; for (let c = 0; c < 4; c++) if (f[o + 8 * i + 2 * c + 1] > 0) l.push([B[f[o + 8 * i + 2 * c]], f[o + 8 * i + 2 * c + 1]]); return l; });
  return { p: f.slice(0, 3 * n), old: lists(3 * n), rule: lists(11 * n), index: new Uint32Array(b.buffer.slice(b.byteOffset + 76 * n, b.byteOffset + 76 * n + 4 * e.indices)), prims: e.prims }; }
const pack = (w, lists) => { const n = w.first.length, j = new Uint8Array(4 * n), x = new Float32Array(4 * n); w.first.forEach((i, k) => lists[i].slice(0, 4).forEach(([b, v], c) => { j[4 * k + c] = BI.get(b); x[4 * k + c] = v; })); return { j, x }; };
const bodyOf = e => { const body = load(e), skin = makeSkin(body.p, body.index, body.rule), tail = new Uint8Array(skin.first.length), root = new Uint8Array(skin.first.length); skin.first.forEach((i, k) => { const share = body.old[i].reduce((s, [b, v]) => s + (/Tail/.test(b) ? v : 0), 0); if (share > .3) tail[k] = 1; else if (share > .01) root[k] = 1; }); return { body, skin, tail, root, bw: { old: job.today && pack(skin, body.old), new: pack(skin, body.rule) } }; };
/** The body under the clothes; boots tuck the penguin's feet in, so items that do that are worn on the tucked body. */
let body, skin, tail, root, bw; const bodies = [bodyOf(rig.body), rig.bodyTucked && bodyOf(rig.bodyTucked)], wearOn = tuck => ({ body, skin, tail, root, bw } = (tuck && bodies[1]) || bodies[0]); wearOn(false);

// ---- poses: [move, frame, matrices]
const at = (n, i) => Math.min(n - 1, Math.floor((i + offset) / per * n)), flat = l => { const m = new Float32Array(16 * nb); l.forEach((x, i) => m.set(x, 16 * i)); return m; }, ID = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], poses = { old: [], new: [] };
if (job.today) for (const [k, c] of Object.entries(rig.clips)) for (let i = 0; i < per; i++) { const f = at(c.frames.length, i); poses.old.push([k, f, flat(c.frames[f])]); }
const order = B.map(b => motion.bones.indexOf(b)), poseOf = (c, f) => flat(order.map(q => q < 0 ? ID : c.deltas[f][q])), easy = { bones: B, bind: motion.bind, parent: motion.parent, idle: poseOf(motion.clips.find(c => c.name === "Idle_Breathe"), 0) };
for (const c of motion.clips) for (let i = 0; i < per; i++) { const f = at(c.deltas.length, i); poses.new.push([c.name, f, poseOf(c, f)]); }
/** The poses with the arms held back by the clothes, where they do that. */
const held = m => m && Object.keys(m).length ? poses.new.map(r => m[r[0]] ? [r[0], r[1], calmArms(r[2], m[r[0]], easy)] : r) : poses.new;
/** Moves points into a pose; `some` limits it to a few of them. */
function pose(p, { j, x }, m, o = new Float32Array(p.length), some = null) { const N = some ? some.length : p.length / 3; for (let s = 0; s < N; s++) { const i = some ? some[s] : s, X = p[3 * i], Y = p[3 * i + 1], Z = p[3 * i + 2]; let a = 0, b = 0, c = 0; for (let k = 4 * i; k < 4 * i + 4; k++) { const v = x[k]; if (!v) continue; const q = 16 * j[k]; a += v * (m[q] * X + m[q + 4] * Y + m[q + 8] * Z + m[q + 12]); b += v * (m[q + 1] * X + m[q + 5] * Y + m[q + 9] * Z + m[q + 13]); c += v * (m[q + 2] * X + m[q + 6] * Y + m[q + 10] * Z + m[q + 14]); } o[3 * i] = a; o[3 * i + 1] = b; o[3 * i + 2] = c; } return o; }

// ---- garments
const fitData = job.fit && fs.existsSync(job.fit) ? JSON.parse(fs.readFileSync(job.fit)).items : {};
const fitOf = id => readFit(fitData[`${who}/${id}`] ?? fitData[id]);
function wearable({ meshes, slot }, { v: follow, spots, slips, sunk = null, calm = 1, arms = null } = {}) {                               // one garment, welded, with today's and the fitted weights
  const parts = meshes.map(m => load(m)), P = [], I = [], solid = [], clear = [], twoSided = [], O = []; let base = 0;
  for (const g of parts) { for (const x of g.p) P.push(x); for (const q of g.prims) for (let k = q.start; k < q.start + q.count; k++) { I.push(g.index[k] + base); if (q.opaque) solid.push(g.index[k] + base); if (q.clear) clear.push(g.index[k] + base); if (q.both) twoSided.push(g.index[k] + base); } for (const x of g.old) O.push(x); base += g.p.length / 3; }
  const w = weld(Float32Array.from(P), I), so = new Uint32Array(solid.map(i => w.of[i])), cl = new Uint32Array(clear.map(i => w.of[i])), refit = v => sewn(parts.map(g => ({ position: g.p, index: g.index, lists: holdBands(g.p, g.index, fitWeights(g.p, g.index, g.old, skin, wearOptions(slot, v)), g.prims.filter(q => q.band).map(q => ({ tri: Array.from(g.index.subarray(q.start, q.start + q.count)), way: q.band }))), flat: g.prims.filter(q => q.flat).flatMap(q => Array.from(g.index.slice(q.start, q.start + q.count))) }))).flat();
  const slip = slipGrid(slips), g = { ...w, slot, slip, calm, arms, n: normalsOf(w.p, w.tri), all: bvhOf(w.p, w.tri), solidTri: so, clearTri: cl, solid: so.length ? { ...bvhOf(w.p, so), slips: slip, sunk: cl.length ? null : sunkGrid(sunk), clear: cl.length ? bvhOf(w.p, cl) : null } : null, old: job.today && pack(w, O), lists: refit(follow || 0), refit, twoSided: twoSided.map(i => w.of[i]), reach: clothReach(w.p, w.tri), feelers: O.some(l => l.some(([b, x]) => /Antenna/.test(b) && x > .05)) };
  return { ...g, fitted: nudged(g, spots) };
}
/** the same garment with its cloth nudged outward */
const nudged = (g, spots) => { if (!spots?.length) return g; const p = nudge(g.p, spots, { reach: g.reach }); return { ...g, p, n: normalsOf(p, g.tri), all: bvhOf(p, g.tri), solid: g.solid && { ...bvhOf(p, g.solidTri), slips: g.slip, sunk: g.solid.sunk, clear: g.clearTri.length ? bvhOf(p, g.clearTri) : null } }; };
/** cloth that covers a skin point but belongs to another part (a sleeve beside the flank, a hem above the arm) does not count */
const ARMS = new Set(["Bone_013", "Bone_012", "Bone_011", "Bone_018", "Bone_017", "Bone_016"].map(b => BI.get(b))), ray = new Ray(), armOf = (w, i) => { let s = 0; for (let c = 0; c < 4; c++) if (ARMS.has(w.j[4 * i + c])) s += w.x[4 * i + c]; return s; };
function owned(under, uw, g, gw, d) { const ix = g.all.g.index.array; for (let i = 0; i < d.length; i++) { if (d[i] === Infinity) continue; const a = armOf(uw, i); ray.origin.set(under.p[3 * i] + under.n[3 * i] * 1e-4, under.p[3 * i + 1] + under.n[3 * i + 1] * 1e-4, under.p[3 * i + 2] + under.n[3 * i + 2] * 1e-4); ray.direction.set(under.n[3 * i], under.n[3 * i + 1], under.n[3 * i + 2]); const h = g.all.bvh.raycastFirst(ray, DoubleSide, 0, .06); if (!h) continue; const f = 3 * h.faceIndex, b = (armOf(gw, ix[f]) + armOf(gw, ix[f + 1]) + armOf(gw, ix[f + 2])) / 3; if (Math.abs(a - b) > .45) d[i] = Infinity; } return d; }
const sample = (n, ok, max) => { const a = []; for (let i = 0; i < n; i++) if (ok(i)) a.push(i); if (a.length <= max) return a; const s = a.length / max; return Array.from({ length: max }, (_, i) => a[Math.floor(i * s)]); };
/** Share of the covered skin over which the cloth cannot be seen from outside, because its faces point inwards. */
function insideOut(g) { const t = Array.from(g.tri), o = g.twoSided; for (let k = 0; k < o.length; k += 3) t.push(o[k], o[k + 2], o[k + 1]); const { bvh } = bvhOf(g.p, Uint32Array.from(t)); let all = 0, bad = 0;
  for (let i = 0; i < skin.n.length; i += 9) { ray.origin.set(skin.p[i], skin.p[i + 1], skin.p[i + 2]); ray.direction.set(skin.n[i], skin.n[i + 1], skin.n[i + 2]); if (!bvh.raycastFirst(ray, DoubleSide, 0, .06)) continue; all++; if (!bvh.raycastFirst(ray, BackSide, 0, .25)) bad++; } return all > 30 ? bad / all : 0; }
/** The body as it is drawn under this garment: held antennae, covered skin stepped back or left out. */
function wearing(g, lists = g.lists) {
  const seen = coverage(skin, [g.all]), free = antennaFreedom(skin, seen).map(v => Math.min(v, g.calm ?? 1)), still = free[0] === 1 && free[1] === 1, sw = still ? bw.new : pack(skin, holdAntennae(body.rule, free)), gw = pack(g, still ? lists : holdAntennae(lists, free)), covers = g.covers || (g.solid ? [g.solid] : []), { hide, p, sunk } = covers.length ? beneath(skin, covers, TUCK.skin) : { hide: new Uint8Array(seen.length), p: skin.p };
  if (sunk) hide.clap = hide.map((h, i) => h | sunk[i]); // what is not drawn in a clap
  return { d: owned(skin, sw, g, gw, seen), sw, gw, hide, p, free };
}
/** The triangles around a few points, so their true surface direction can be worked out in every pose. */
function around(some, tri, n) { const want = new Uint8Array(n), T = [], need = new Uint8Array(n); for (const i of some) want[i] = 1; for (let t = 0; t < tri.length; t += 3) if (want[tri[t]] || want[tri[t + 1]] || want[tri[t + 2]]) for (let e = 0; e < 3; e++) { T.push(tri[t + e]); need[tri[t + e]] = 1; } const V = []; for (let i = 0; i < n; i++) if (need[i]) V.push(i); return { T: Uint32Array.from(T), V }; }
/**
 * How the covered points `pick` of the surface (p, tri, uw) fare under `over`, per move (worst frame), as shares of them:
 *   by / max    show through: no cloth above any more and the cloth lies just behind
 *   bare        slid out from under the cloth: no cloth above and none just behind (an arm lifted out of a cape)
 *   hole        would leave a hole: not drawn, yet no cloth above or just behind
 */
function shows(pick, p, tri, uw, over, gw, list, drawn, each) {
  const res = {}, bvh = bvhOf(over.p.slice(), over.tri), pos = bvh.g.attributes.position, U = new Float32Array(p.length), near = around(pick, tri, p.length / 3), N = pick.length || 1; let worst = [0], bare = 0, bareMax = 0, hole = [0]; const lost = new Set();
  for (const [name, frame, m] of list) { let bad = 0, out = 0, gone = 0; const hide = name === "Clap_Hands" && drawn?.clap || drawn, REACH = hide === drawn ? .04 : .14; const c = [0, 0, 0];
    if (pick.length) { pose(over.p, gw, m, pos.array); bvh.bvh.refit(); pose(p, uw, m, U, near.V); } const V = normalsOf(U, near.T);
    for (const i of pick) { const x = U[3 * i], y = U[3 * i + 1], z = U[3 * i + 2], a = V[3 * i], b = V[3 * i + 1], d = V[3 * i + 2]; ray.origin.set(x + a * 1e-4, y + b * 1e-4, z + d * 1e-4); ray.direction.set(a, b, d); if (bvh.bvh.raycastFirst(ray, DoubleSide, 0, .1)) continue; ray.direction.set(-a, -b, -d); const h = bvh.bvh.raycastFirst(ray, DoubleSide, 0, hide?.[i] ? REACH : .04); if (!h) { if (hide?.[i]) { gone++; lost.add(i); } else out++; continue; } if (hide?.[i]) continue; each?.(i, h.distance); if (h.distance > .002) { bad++; for (let q = 0; q < 3; q++) c[q] += p[3 * i + q]; } }
    const s = bad / N; res[name] = Math.max(res[name] || 0, s); if (s > worst[0]) worst = [s, name, frame, c.map(v => +(v / bad).toFixed(2))]; bare += out / N / list.length; bareMax = Math.max(bareMax, out / N); if (gone / N > hole[0]) hole = [gone / N, name, frame]; }
  return { by: res, max: worst[0], worst, bare, bareMax, hole, lost };
}
/** How much more a looser setting pulls the cloth out of shape than the plain one: the 2% of its edges that suffer most, each in its hardest pose (0.1 = about 10%). A brooch should stay round. */
function stretch(g, plain) {
  const E = [], seen = new Set(), rest = []; for (let t = 0; t < g.tri.length; t += 3) for (let e = 0; e < 3; e++) { const a = g.tri[t + e], b = g.tri[t + (e + 1) % 3], k = a < b ? a * 1e6 + b : b * 1e6 + a; if (seen.has(k)) continue; seen.add(k); const d = Math.hypot(g.p[3 * a] - g.p[3 * b], g.p[3 * a + 1] - g.p[3 * b + 1], g.p[3 * a + 2] - g.p[3 * b + 2]); if (d > .003) { E.push([a, b]); rest.push(d); } }
  const use = sample(E.length, () => true, 5000), V = [...new Set(use.flatMap(i => E[i]))], pulled = lists => { const w = pack(g, lists), P = new Float32Array(g.p.length); return poses.new.map(([, , m]) => { pose(g.p, w, m, P, V); return use.map(i => { const [a, b] = E[i]; return Math.abs(Math.log(Math.max(1e-4, Math.hypot(P[3 * a] - P[3 * b], P[3 * a + 1] - P[3 * b + 1], P[3 * a + 2] - P[3 * b + 2])) / rest[i])); }); }); }, was = pulled(plain);
  return lists => { const top = new Float32Array(use.length); pulled(lists).forEach((r, k) => r.forEach((x, i) => { const d = x - was[k][i]; if (d > top[i]) top[i] = d; })); top.sort(); const n = Math.max(1, Math.round(top.length / 50)); return top.slice(-n).reduce((x, y) => x + y, 0) / n; };
}
const mean = r => { const l = Object.values(r.by); return l.reduce((a, b) => a + b, 0) / l.length; }, items = (rig.items || []).filter(i => !job.only || job.only.includes(i.id));
/** nudge spots sit on the skin point they protect, and push along the skin */
/** Beside the tail cloth only moves outward, never up: a waist stays one straight line there. */
const listSpots = m => { const a = []; for (const [i, v] of m) a.push(skin.p[3 * i], skin.p[3 * i + 1], skin.p[3 * i + 2], skin.n[3 * i] * v, root[i] ? Math.min(0, skin.n[3 * i + 1] * v) : skin.n[3 * i + 1] * v, skin.n[3 * i + 2] * v); return Float32Array.from(a); };
const b64 = a => Buffer.from(packSpots(a).buffer).toString("base64"), thin = l => { const m = new Map(); for (let i = 0; i < l.length; i += 3) m.set([l[i], l[i + 1], l[i + 2]].map(v => Math.round(v / .008)).join(), [l[i], l[i + 1], l[i + 2]]); return Float32Array.from([...m.values()].flat()); };
/**
 * Points of the arms that push through the back of a sleeve in the clap: coarse cloth cuts straight across a round arm that swings to the
 * front. The fur counts too, where the clothes do not press it flat. These points are not drawn while the friend claps, but only where cloth lies behind them all the time
 * (the first and last moment, when the arms are still quick, do not count): that is what one sees then.
 */
const armNumbers = () => { const p = unpackArms(), on = [], out = []; for (let i = 0; i < skin.first.length; i++) if (skin.arm[i] > .25) on.push(i);
  for (let j = 0; j < p.length / 3; j++) { let best = 9, at = -1; for (const i of on) { const e = (skin.p[3 * i] - p[3 * j]) ** 2 + (skin.p[3 * i + 1] - p[3 * j + 1]) ** 2 + (skin.p[3 * i + 2] - p[3 * j + 2]) ** 2; if (e < best) { best = e; at = i; } } out.push([at, j]); } return out; };
function sunkSpots(g, arms) {
  const clap = motion.clips.find(c => c.name === "Clap_Hands"); if (!g.solid || !clap) return null;
  const on = wearing(g), at = i => [skin.p[3 * i], skin.p[3 * i + 1], skin.p[3 * i + 2]], along = i => { const [x, y, z] = at(i); return (Math.abs(x) - .35) * .791 - (y - .564) * .561 + (z - .1) * .246; };
  // Points that are never drawn here count as well: the game's lighter body may draw a triangle beside them.
  // How far each sleeve reaches down its arm. Bare skin well above its end is no opening, only a place where the arm rests against the side.
  const on2 = [-1, 1].map(side => { const l = []; for (let i = 0; i < on.d.length; i++) if (skin.arm[i] > .3 && skin.p[3 * i] * side > 0 && on.d[i] < Infinity) l.push(along(i)); return l.sort((a, b) => a - b); }), end = i => (on2[skin.p[3 * i] < 0 ? 0 : 1].at(-1 - Math.floor(.03 * on2[skin.p[3 * i] < 0 ? 0 : 1].length)) ?? -1) - .05;
  const arm = []; for (let i = 0; i < on.d.length; i++) if (skin.arm[i] > .3) arm.push(i); const mouth = arm.filter(i => on.d[i] === Infinity && along(i) > end(i)).map(at), pick = arm.filter(i => (on.d[i] < Infinity || along(i) <= end(i)) && !mouth.some(q => Math.hypot(q[0] - skin.p[3 * i], q[1] - skin.p[3 * i + 1], q[2] - skin.p[3 * i + 2]) < .007)); if (pick.length < 25) return null;
  const bvh = bvhOf(g.p.slice(), g.solidTri), pos = bvh.g.attributes.position, near = around(pick, skin.tri, skin.first.length), U = new Float32Array(skin.p.length), deep = new Float32Array(skin.first.length), bare = new Set(), hairs = pressedFur(skin, coverage(skin, [g.all])).map(flat => TUFTS.length * (1 - flat));
  for (let f = Math.ceil((CLAP_TIME[0] + .05) * motion.fps); f <= (CLAP_TIME[1] - .1) * motion.fps; f += 3) { const m = arms?.Clap_Hands ? calmArms(poseOf(clap, f), arms.Clap_Hands, easy) : poseOf(clap, f); pose(g.p, on.gw, m, pos.array); bvh.bvh.refit(); pose(on.p, on.sw, m, U, near.V); const V = normalsOf(U, near.T);
    for (const i of pick) { const a = V[3 * i], b = V[3 * i + 1], d = V[3 * i + 2]; ray.origin.set(U[3 * i] + a * 1e-4, U[3 * i + 1] + b * 1e-4, U[3 * i + 2] + d * 1e-4); ray.direction.set(a, b, d); const over = bvh.bvh.raycastFirst(ray, DoubleSide, 0, .1); if (over) { deep[i] = Math.max(deep[i], hairs[i] - over.distance); continue; } ray.direction.set(-a, -b, -d); const h = bvh.bvh.raycastFirst(ray, DoubleSide, 0, .14); if (!h) bare.add(i); else if (h.distance > deep[i]) deep[i] = h.distance; } }
  const may = new Set(pick.filter(i => !bare.has(i))), set = new Set([...may].filter(i => deep[i] > .001)); if ([...set].filter(i => deep[i] > .004).length < 8) return null;
  // Two rows of neighbours as well: a triangle is only left out when all its corners are.
  for (let row = 0; row < 2; row++) { const add = []; for (let t = 0; t < skin.tri.length; t += 3) { const c = [skin.tri[t], skin.tri[t + 1], skin.tri[t + 2]]; if (c.some(i => set.has(i))) add.push(...c.filter(i => may.has(i))); } for (const i of add) set.add(i); }
  const marks = Buffer.alloc(Math.ceil(unpackArms().length / 24)); // each measured point goes with the skin point next to it
  for (const [i, j] of armNumbers()) if (set.has(i)) marks[j >> 3] |= 1 << (j & 7);
  return marks.toString("base64");
}
const share = (() => { const load = Array(shards).fill(0), of = []; items.map((it, i) => [i, 9000 + it.meshes.reduce((s, m) => s + m.verts, 0)]).sort((a, b) => b[1] - a[1]).forEach(([i, w]) => { const k = load.indexOf(Math.min(...load)); load[k] += w; of[i] = k; }); return of; })(), res = [];

if (mode === "arms") { const p = []; for (let i = 0; i < skin.first.length; i++) if (skin.arm[i] > .3) p.push(skin.p[3 * i], skin.p[3 * i + 1], skin.p[3 * i + 2]); res.push(b64(Float32Array.from(p))); }      // for components/snow360ArmPoints.js
else if (mode === "fit") { const same = job.twin && JSON.parse(fs.readFileSync(path.join(job.twin, "rig.json"))), bytes = (d, e) => fs.readFileSync(path.join(d, e.file)).subarray(0, 12 * e.verts);
  for (let q = 0; q < items.length; q++) { if (share[q] !== shard) continue; const it = items[q], twin = same?.items.find(i => i.id === it.id); if (twin && it.slot !== "hat" && twin.meshes.length === it.meshes.length && twin.meshes.every((m, i) => m.verts === it.meshes[i].verts && bytes(job.twin, m).equals(bytes(dir, it.meshes[i])))) continue;
    wearOn(it.tuck); const base = wearable(it); let v = 0;
    { const score = lists => { const on = wearing(base, lists), pk = sample(on.d.length, i => on.d[i] < Infinity && !tail[i], 450); if (pk.length < 25) return 0; const r = shows(pk, on.p, skin.tri, on.sw, base, on.gw, poses.new, on.hide); if (job.debug) console.log(it.id, 'through', mean(r).toFixed(4), r.max.toFixed(4), r.worst[1], 'bare', r.bare.toFixed(4), r.bareMax.toFixed(4)); return mean(r) + .3 * r.max + .3 * r.bare + .1 * r.bareMax; };
      let best = score(base.lists) * .9 - .0005; const more = best > 0 && stretch(base, base.lists); if (best > 0) for (const c of choices(it.slot, base.feelers)) { const o = c === 1 || c >= 8 ? c : c + v % 2, l = base.refit(o), pull = o === 1 ? 0 : more(l), s = score(l) + .02 * pull; if (job.debug) console.log(it.id, 'v' + o, s.toFixed(4), 'best', best.toFixed(4), 'stretch', pull.toFixed(3)); if (s < best) { best = s; v = o; base.lists = l; } } }
    // A hat or bow around the antennae holds them: as little as is needed.
    { const on = wearing(base), pk = sample(on.d.length, i => on.d[i] < Infinity && skin.feeler[i] > .02, 500); if (pk.length > 20) { const score = calm => { const o = wearing({ ...base, calm }), r = shows(pk, o.p, skin.tri, o.sw, base, o.gw, poses.new, null); return mean(r) + .3 * r.max; }; let best = score(1); for (const c of [.75, .6, .45, .3, .15, 0]) { if (best <= .007) break; const s = score(c); if (s < best * .92) { best = s; base.calm = c; } } } }
    const slipped = []; let g = base;
    if (base.solid) for (let round = 0; round < 3; round++) { const on = wearing(g), pick = sample(on.d.length, i => on.hide[i] && !tail[i], 6000), { lost } = shows(pick, on.p, skin.tri, on.sw, g, on.gw, poses.new, on.hide); if (!lost.size) break;
      for (const i of lost) slipped.push(skin.p[3 * i], skin.p[3 * i + 1], skin.p[3 * i + 2]); base.solid.slips = base.slip = slipGrid(thin(slipped)); }
    const spots = new Map();
    for (let round = 0; round < 3; round++) { const on = wearing(g), pick = sample(on.d.length, i => on.d[i] < Infinity && !tail[i] && !on.hide[i], 4500), add = new Map(); if (pick.length < 10) break;
      shows(pick, on.p, skin.tri, on.sw, g, on.gw, poses.new, null, (i, h) => { if (h > .0008 && h < .03) add.set(i, Math.max(add.get(i) || 0, h + .0015)); });
      if (!add.size) break; for (const [i, h] of add) spots.set(i, Math.min(.014, (spots.get(i) || 0) + h)); g = nudged(base, listSpots(spots)); }
    // Where an arm move still pulls the cloth through the skin, both arms join in a little less, as little as is needed; a small flaw may only cost a little of the move.
    const arms = {}; { const on = wearing(g), pick = sample(on.d.length, i => on.d[i] < Infinity && !tail[i], 700); if (pick.length >= 25) { const first = shows(pick, on.p, skin.tri, on.sw, g, on.gw, poses.new, on.hide).by;
      for (const c of motion.clips) { if (GRABS.test(c.name) || first[c.name] < .009) continue; const N = 10, list = Array.from({ length: N }, (_, i) => Math.min(c.deltas.length - 1, Math.floor((i + .35) / N * c.deltas.length))).map(f => [c.name, f, poseOf(c, f)]), look = k => shows(pick, on.p, skin.tri, on.sw, g, on.gw, k ? list.map(r => [r[0], r[1], calmArms(r[2], k, easy)]) : list, on.hide).max, was = look(0); let best = was; if (was <= .018) continue;
        for (const k of was > .1 ? [.15, .3, .45, .6] : was > .04 ? [.12, .22, .32, .42] : [.12, .22]) { const w = look(k); if (w < best * .85) { best = w; arms[c.name] = k; } if (best <= .012) break; } if (best > was * .75) delete arms[c.name]; if (job.debug) console.log(it.id, c.name, "arms", arms[c.name] || 0, was.toFixed(4), "->", best.toFixed(4)); } } }
    const both = insideOut(base) > .05, sunk = sunkSpots(g, arms);
    res.push({ id: it.id, ...(both ? { b: 1 } : {}), shared: who === "alien-cat" && it.slot !== "hat", ...(v ? { v } : {}), ...(base.calm < 1 ? { a: base.calm } : {}), ...(Object.keys(arms).length ? { m: arms } : {}), ...(spots.size ? { s: b64(listSpots(spots)) } : {}), ...(slipped.length ? { o: b64(thin(slipped)) } : {}), ...(sunk ? { k: sunk } : {}) }); } }
else if (mode === "sleeves") { const same = job.twin && JSON.parse(fs.readFileSync(path.join(job.twin, "rig.json"))), bytes = (d, e) => fs.readFileSync(path.join(d, e.file)).subarray(0, 12 * e.verts);
  for (let q = 0; q < items.length; q++) { if (share[q] !== shard) continue; const it = items[q], twin = same?.items.find(i => i.id === it.id); if (twin && it.slot !== "hat" && twin.meshes.length === it.meshes.length && twin.meshes.every((m, i) => m.verts === it.meshes[i].verts && bytes(job.twin, m).equals(bytes(dir, it.meshes[i])))) continue;
    wearOn(it.tuck); const fit = fitOf(it.id), sunk = sunkSpots(wearable(it, { ...fit, sunk: null }).fitted, fit.arms); res.push({ id: it.id, shared: who === "alien-cat" && it.slot !== "hat", ...(sunk ? { k: sunk } : {}) }); } }
else if (mode === "check") for (let q = 0; q < items.length; q++) { if (share[q] !== shard) continue; const it = items[q]; wearOn(it.tuck); const fit = fitOf(it.id), g = wearable(it, fit), z = g.fitted, on = wearing(z), before = job.today && fit.spots ? wearing(g).d : on.d, pick = sample(on.d.length, i => on.d[i] < Infinity && before[i] < Infinity && !tail[i], 700), row = { id: it.id, label: it.label, slot: it.slot, covered: pick.length, v: fit.v, free: on.free, inside: insideOut(g) };
  if (pick.length >= 25) { row.hidden = pick.filter(i => on.hide[i]).length / pick.length; if (job.today) row.old = shows(pick, skin.p, skin.tri, bw.old, g, g.old, poses.old); row.done = shows(pick, on.p, skin.tri, on.sw, z, on.gw, held(fit.arms), on.hide); }
  res.push(row); }
else for (const [q, { name, items: set, tuck }] of rig.outfits.entries()) { if (q % shards !== shard || !set.length) continue; wearOn(tuck);      // layered sets: a dump made with "outfits"
  const raw = set.map(i => wearable(i, fitOf(i.id))), gs = raw.map(g => g.fitted);
  const join = (list, key) => { const p = [], tri = [], solid = [], lists = [], j = [], x = []; let base = 0; for (const g of list) { for (const v of g.p) p.push(v); for (const v of g.tri) tri.push(v + base); for (const v of g.solidTri) solid.push(v + base); g.first.forEach(i => lists.push(g.lists[i])); if (key) { for (const v of g[key].j) j.push(v); for (const v of g[key].x) x.push(v); } base += g.p.length / 3; } const P = Float32Array.from(p), T = Uint32Array.from(tri); return { p: P, tri: T, first: lists.map((_, i) => i), lists, all: bvhOf(P, T), solid: solid.length ? bvhOf(P, Uint32Array.from(solid)) : null, old: key && { j: Uint8Array.from(j), x: Float32Array.from(x) } }; };
  const F = { ...join(gs), covers: gs.map(g => g.solid).filter(Boolean), calm: Math.min(...gs.map(g => g.calm)) }, on = wearing(F), pick = sample(on.d.length, i => on.d[i] < Infinity && !tail[i], 1500), moved = held(armsOf(raw)), row = { id: `${name}: skin`, skin: true, covered: pick.length };
  if (job.today) { const O = join(raw, "old"); row.old = shows(pick, skin.p, skin.tri, bw.old, O, O.old, poses.old); } row.done = shows(pick, on.p, skin.tri, on.sw, F, on.gw, moved, on.hide); res.push(row);
  const gw = gs.map(g => pack(g, holdAntennae(g.lists, on.free))), cov = gs.map((A, a) => gs.map((C, b) => a === b ? null : owned(A, gw[a], C, gw[b], coverage(A, [C.all])))), part = d => { let c = 0; for (const v of d) if (v < Infinity) c++; return c / d.length; };
  for (let a = 0; a < gs.length; a++) for (let b = 0; b < gs.length; b++) { if (a === b) continue; const A = gs[a], C = gs[b], d = cov[a][b], mine = part(d), back = part(cov[b][a]); if (mine < .02 || back > mine || back === mine && a > b) continue; const pick = sample(d.length, i => d[i] < Infinity && d[i] > .0005, 700); if (pick.length < 60) continue;      // items that already cross at rest are not a motion problem
    const { hide, p } = C.solid ? beneathCloth(skin, A, [C.solid], TUCK.cloth) : { p: A.p }, row = { id: `${name}: ${set[a].item} under ${set[b].item}`, covered: pick.length }; if (job.today) row.old = shows(pick, raw[a].p, raw[a].tri, raw[a].old, raw[b], raw[b].old, poses.old); row.done = shows(pick, p, A.tri, gw[a], C, gw[b], moved, hide); res.push(row); } }
fs.writeFileSync(`${job.out}_${shard}.json`, JSON.stringify(res)); console.log("SHARD", shard, res.length, ((Date.now() - t0) / 1000).toFixed(1) + "s");
