/**
 * How clothes sit on the plush body. The game, the control-rig preview and its checks all use this file.
 *
 *  fitWeights  a garment follows the skin right under it (neck, shoulders, arms), not whatever it was rigged with;
 *              small separate parts (buttons, buckles, beads) stay rigid
 *  coveredBy   which points of a surface are safely covered by opaque clothing, so they need not be drawn, and how
 *              far covered skin steps back; nothing changes near an opening or under see-through fabric
 *  antennaFreedom / holdAntennae   a hat or bow around an antenna holds it, so it swings less
 *
 * Everything is in rest space: SmartRigArmature, glTF axes, metres.
 */
import { BufferAttribute, BufferGeometry, DoubleSide, Matrix4, Quaternion, Ray, Triangle, Vector3 } from "three";
import { MeshBVH } from "three-mesh-bvh";
import { reweight } from "./snow360LegField.js";
import { ARM_CHAINS } from "./snow360ArmChains.js";

const ss = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const ARM = ["Bone_013", "Bone_012", "Bone_011", "Bone_018", "Bone_017", "Bone_016"], HEAD = "Bone_015", HEADS = new Set([HEAD, "Bone_014"]);
const CH = ARM.length + 1;                                   // six arm bones + the head

const spot = (x, y, z) => ((Math.round(x * 2e4) + 32768) * 65536 + Math.round(y * 2e4) + 8192) * 65536 + Math.round(z * 2e4) + 32768;      // 0.05 mm grid
/** Weld by position, so seams in the texture do not split the surface. */
export function weld(position, index) {
  const n = position.length / 3, ids = new Map(), of = new Uint32Array(n), first = [];
  for (let i = 0; i < n; i++) { const k = spot(position[3 * i], position[3 * i + 1], position[3 * i + 2]); let j = ids.get(k); if (j === undefined) { ids.set(k, j = first.length); first.push(i); } of[i] = j; }
  const p = new Float32Array(first.length * 3); first.forEach((i, j) => { p[3 * j] = position[3 * i]; p[3 * j + 1] = position[3 * i + 1]; p[3 * j + 2] = position[3 * i + 2]; });
  const tri = []; for (let t = 0; t < index.length; t += 3) { const a = of[index[t]], b = of[index[t + 1]], c = of[index[t + 2]]; if (a !== b && b !== c && a !== c) tri.push(a, b, c); }
  return { p, tri: new Uint32Array(tri), of, first };
}
export function normalsOf(p, tri) {
  const n = new Float32Array(p.length);
  for (let t = 0; t < tri.length; t += 3) { const a = 3 * tri[t], b = 3 * tri[t + 1], c = 3 * tri[t + 2], ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    for (const i of [a, b, c]) { n[i] += x; n[i + 1] += y; n[i + 2] += z; } }
  for (let i = 0; i < n.length; i += 3) { const l = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1; n[i] /= l; n[i + 1] /= l; n[i + 2] /= l; }
  return n;
}
export function bvhOf(p, tri) { const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(p, 3)); g.setIndex(new BufferAttribute(tri.slice(), 1)); const bvh = new MeshBVH(g, { maxLeafTris: 8 }); return { g, bvh }; }

/** The body: `lists[i]` = its NEW [[bone, weight]...] per vertex. */
export function makeSkin(position, index, lists) {
  const w = weld(position, index), share = new Float32Array(w.first.length * CH);
  w.first.forEach((i, j) => { for (const [b, x] of lists[i]) { const k = ARM.indexOf(b); if (k >= 0) share[j * CH + k] += x; else if (HEADS.has(b) || b.startsWith("ACATX_Antenna")) share[j * CH + CH - 1] += x; } });
  const feeler = new Float32Array(w.first.length); w.first.forEach((i, j) => { for (const [b, x] of lists[i]) if (antenna(b)) feeler[j] += x; });
  const arm = new Float32Array(w.first.length); for (let j = 0; j < arm.length; j++) for (let c = 0; c < ARM.length; c++) arm[j] += share[j * CH + c];
  const tree = bvhOf(w.p, w.tri); return { ...w, n: normalsOf(w.p, w.tri), share, arm, feeler, ...tree, faces: facesOf(w.p, tree.g.index.array) };
}
const P = new Vector3(), N = new Vector3(), Q = new Vector3(), M = new Vector3(), T = new Triangle();
const loadT = (p, ix, ti) => { T.a.fromArray(p, 3 * ix[3 * ti]); T.b.fromArray(p, 3 * ix[3 * ti + 1]); T.c.fromArray(p, 3 * ix[3 * ti + 2]); return T; };
/** The normal of every triangle. The distance to a triangle's plane is a quick lower limit for the distance to the triangle itself. */
const facesOf = (p, ix) => { const f = new Float64Array(ix.length); for (let t = 0; t < ix.length; t += 3) loadT(p, ix, t / 3).getNormal(M).toArray(f, t); return f; };
const offPlane = (p, ix, f, ti) => { const a = 3 * ix[3 * ti], t = 3 * ti; return Math.abs((P.x - p[a]) * f[t] + (P.y - p[a + 1]) * f[t + 1] + (P.z - p[a + 2]) * f[t + 2]) - 1e-7; };
/** Skin under a garment point: the closest spot that faces the same way, or the closest of all if that one is much nearer. */
function skinUnder(skin, x, y, z, nx, ny, nz, reach, out) {
  P.set(x, y, z); N.set(nx, ny, nz); let same = reach, any = reach, st = -1, at = -1; const s = [0, 0, 0], a = [0, 0, 0], { p, faces: f } = skin, ix = skin.g.index.array;
  skin.bvh.shapecast({ boundsTraverseOrder: box => box.distanceToPoint(P), intersectsBounds: (box, leaf, score) => score < Math.max(Math.min(same, any + .03), any), intersectsRange: (first, count) => { for (let ti = first; ti < first + count; ti++) {
    const off = offPlane(p, ix, f, ti), facing = f[3 * ti] * nx + f[3 * ti + 1] * ny + f[3 * ti + 2] * nz > .2; if (off >= any && !(facing && off < same)) continue;
    loadT(p, ix, ti).closestPointToPoint(P, Q); const d = Q.distanceTo(P); if (d < any) { any = d; at = ti; a[0] = Q.x; a[1] = Q.y; a[2] = Q.z; } if (facing && d < same) { same = d; st = ti; s[0] = Q.x; s[1] = Q.y; s[2] = Q.z; } } return false; } });
  const use = st >= 0 && same < any + .03, ti = use ? st : at; if (ti < 0) return Infinity;
  const i = ix[3 * ti], j = ix[3 * ti + 1], k = ix[3 * ti + 2], q = use ? s : a, d = v => 1 / (1e-5 + Math.hypot(p[3 * v] - q[0], p[3 * v + 1] - q[1], p[3 * v + 2] - q[2])), wi = d(i), wj = d(j), wk = d(k), t = wi + wj + wk;
  for (let c = 0; c < CH; c++) out[c] = (skin.share[i * CH + c] * wi + skin.share[j * CH + c] * wj + skin.share[k * CH + c] * wk) / t;
  return use ? same : any;
}

/** Only these are worn on the arms; a skirt or a hem that merely hangs beside a paw must not lift with it. */
const ON_ARMS = new Set(["top", "gloves", "suit", "scarf"]), HANGS = new Set(["scarf", "wings"]);
/** Cloth that spans both legs is draped; trouser legs, socks and boots follow their own leg. "auto" looks at the cut. */
const DRAPES = { top: true, skirt: true, scarf: true, wings: true, belt: true, bag: true, necklace: true, suit: "auto", bottom: "auto" };
/** Lies on the shoulders without being rigged to the arms: may lift with them ("wrap"). */
const WRAPS = new Set(["scarf", "necklace", "bag", "top", "suit"]);
/** Ways a garment can follow the skin; clothes_fit.json keeps the best one per item (`v`). `stiff` = ignores the antennae. */
const PLAIN = [{}, { near: .06, far: .15 }, { near: .012, far: .035 }, { follow: false }].flatMap(o => [o, { ...o, stiff: true }]);
export const FOLLOW = [...PLAIN, { wrap: true }, { wrap: true, near: .06, far: .15 }, { wrap: true, near: .012, far: .035 }, { wrap: true, near: .14, far: .3 }];
export const wearOptions = (slot, v = 0) => { const o = FOLLOW[v] || FOLLOW[0]; return { ...o, arms: ON_ARMS.has(slot) || !!o.wrap, hang: HANGS.has(slot) ? 1 : 0, drape: DRAPES[slot] || false }; };
/** The settings worth trying for one item. */
export const choices = (slot, feelers) => [...(feelers ? [1] : []), 2, 4, 6, ...(WRAPS.has(slot) ? [8, 9, 10, 11] : [])];
const antenna = b => b.startsWith("ACATX_Antenna");
/** Typical edge length, so nudges reach the corners of coarse cloth too. */
export function clothReach(p, tri) { const l = []; for (let t = 0, s = Math.max(3, 3 * Math.floor(tri.length / 6000)); t < tri.length; t += s) { const a = 3 * tri[t], b = 3 * tri[t + 1]; l.push(Math.hypot(p[a] - p[b], p[a + 1] - p[b + 1], p[a + 2] - p[b + 2])); } l.sort((a, b) => a - b); return Math.min(.075, Math.max(.032, 1.3 * (l[Math.floor(l.length * .75)] || 0))); }

/** Distance to the skin of the trunk and legs (arms do not count). */
function offBody(skin, x, y, z, reach = .22) { P.set(x, y, z); let best = reach; const { p, faces: f } = skin, ix = skin.g.index.array; skin.bvh.shapecast({ boundsTraverseOrder: box => box.distanceToPoint(P), intersectsBounds: (box, leaf, score) => score < best,
  intersectsRange: (first, count) => { for (let ti = first; ti < first + count; ti++) { if (skin.arm[ix[3 * ti]] > .5 || offPlane(p, ix, f, ti) >= best) continue; const d = loadT(p, ix, ti).closestPointToPoint(P, Q).distanceTo(P); if (d < best) best = d; } return false; } }); return best; }

/** New weight lists for a garment. old[i] = [[bone, weight]...]; returns the same shape, at most four bones each. */
export function fitWeights(position, index, old, skin, { near = .03, far = .09, rigid = .085, follow = true, stiff = false, arms = true, wrap = false, hang = 0, drape = false } = {}) {
  if (stiff) old = old.map(l => l.some(([b]) => antenna(b)) ? l.map(([b, x]) => [antenna(b) ? HEAD : b, x]) : l);
  let head = 0; for (const l of old) for (const [b, x] of l) if (HEADS.has(b)) head += x; if (head > .97 * old.length) return old.map(() => [[HEAD, 1]]);      // helmets and stiff hats
  const w = weld(position, index), n = w.first.length, nn = normalsOf(w.p, w.tri), deg = new Uint16Array(n); for (let t = 0; t < w.tri.length; t++) deg[w.tri[t]] += 2;
  const spread = (cur, ch, passes, keep) => { for (let pass = 0; pass < passes; pass++) { const sum = new Float32Array(n * ch); for (let t = 0; t < w.tri.length; t += 3) for (let e = 0; e < 3; e++) { const a = w.tri[t + e] * ch, b = w.tri[t + (e + 1) % 3] * ch; for (let c = 0; c < ch; c++) { sum[a + c] += cur[b + c]; sum[b + c] += cur[a + c]; } }
    const nx = new Float32Array(n * ch); for (let j = 0; j < n; j++) for (let c = 0; c < ch; c++) nx[j * ch + c] = deg[j] ? keep * cur[j * ch + c] + (1 - keep) * sum[j * ch + c] / deg[j] : cur[j * ch + c]; cur = nx; } return cur; };
  if (drape === "auto") { let c = 0; for (let t = 0; t < w.tri.length; t += 3) { const [a, b, d] = [3 * w.tri[t], 3 * w.tri[t + 1], 3 * w.tri[t + 2]]; if (Math.max(w.p[a + 1], w.p[b + 1], w.p[d + 1]) < .13 && Math.min(w.p[a], w.p[b], w.p[d]) < 0 && Math.max(w.p[a], w.p[b], w.p[d]) > 0) c++; } drape = c >= 6; }
  let loose = new Float32Array(n); if (drape) for (let j = 0; j < n; j++) if (w.p[3 * j + 1] < .45) loose[j] = offBody(skin, w.p[3 * j], w.p[3 * j + 1], w.p[3 * j + 2]); loose = spread(loose, 1, 4, .35);
  let sleeve = new Float32Array(n); if (arms) { w.first.forEach((i, j) => { for (const [b, x] of old[i]) if (ARM.includes(b)) sleeve[j] += x; }); sleeve = spread(sleeve, 1, 4, .35); }
  const lists = w.first.map((i, j) => reweight(w.p[3 * j], w.p[3 * j + 1], old[i], w.p[3 * j + 2], loose[j], hang));
  const own = new Float32Array(n * CH), delta = new Float32Array(n * CH), other = new Float32Array(n), S = new Float64Array(CH);
  for (let j = 0; j < n; j++) {
    for (const [b, x] of lists[j]) { const k = ARM.indexOf(b); if (k >= 0) own[j * CH + k] += x; else if (HEADS.has(b)) own[j * CH + CH - 1] += x; else if (/^(ACATX|Sway)/i.test(b)) other[j] += x; }
    const d = skinUnder(skin, w.p[3 * j], w.p[3 * j + 1], w.p[3 * j + 2], nn[3 * j], nn[3 * j + 1], nn[3 * j + 2], far, S), a = follow && d < far ? 1 - ss(near, far, d) : 0;
    const g = wrap ? 1 : arms ? ss(.02, .15, sleeve[j]) : 0; if (a > 0) for (let c = 0; c < CH; c++) delta[j * CH + c] = a * (S[c] * (c < ARM.length ? g : 1) * (1 - other[j]) - own[j * CH + c]);
  }
  // Smooth the change over the cloth, so two neighbours never pick opposite sides of an armpit.
  const cur = spread(delta, CH, 5, .35);
  const res = lists.map((list, j) => {
    const m = new Map(); let body = 0, torso = 0;
    for (const [b, x] of list) if (/^(ACATX|Sway)/i.test(b)) m.set(b, (m.get(b) || 0) + x);
    for (let c = 0; c < CH; c++) { const x = Math.max(0, own[j * CH + c] + cur[j * CH + c]); if (x > .002) { m.set(c < ARM.length ? ARM[c] : HEAD, x); body += x; } }
    const room = Math.max(0, 1 - other[j] - body), pure = reweight(w.p[3 * j], w.p[3 * j + 1], [["Bone_010", 1]], w.p[3 * j + 2], loose[j], hang); for (const [, x] of pure) torso += x;
    if (room > 0) for (const [b, x] of pure) m.set(b, (m.get(b) || 0) + x / torso * room);
    return m; });
  // Small separate parts move as one piece.
  const up = Int32Array.from({ length: n }, (_, i) => i), find = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
  for (let t = 0; t < w.tri.length; t += 3) { const a = find(w.tri[t]); up[find(w.tri[t + 1])] = a; up[find(w.tri[t + 2])] = a; }
  const parts = new Map(); for (let j = 0; j < n; j++) { const r = find(j); (parts.get(r) || parts.set(r, []).get(r)).push(j); }
  if (parts.size > 1) for (const list of parts.values()) { const lo = [9, 9, 9], hi = [-9, -9, -9]; for (const j of list) for (let c = 0; c < 3; c++) { lo[c] = Math.min(lo[c], w.p[3 * j + c]); hi[c] = Math.max(hi[c], w.p[3 * j + c]); }
    if (Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) > rigid) continue; const m = new Map(); for (const j of list) for (const [b, x] of res[j]) m.set(b, (m.get(b) || 0) + x / list.length); for (const j of list) res[j] = m; }
  const top = new Map(), done = res.map(m => { if (top.has(m)) return top.get(m); const t = [...m].sort((a, b) => b[1] - a[1]).slice(0, 4), s = t.reduce((a, b) => a + b[1], 0) || 1, l = t.map(([b, x]) => [b, x / s]); top.set(m, l); return l; });
  return Array.from(w.of, j => done[j]);
}

const ray = new Ray(), KEY = (a, b, c) => (a + 64) * 65536 + (b + 64) * 256 + (c + 64);
/** Spots (x, y, z ...) where a garment slides off the skin in some move: its cover does not count there. */
const NEAR = .02;
export function slipGrid(spots) { if (!spots?.length) return null; const grid = new Map(); for (let s = 0; s < spots.length; s += 3) { const k = KEY(Math.floor(spots[s] / NEAR), Math.floor(spots[s + 1] / NEAR), Math.floor(spots[s + 2] / NEAR)); (grid.get(k) || grid.set(k, []).get(k)).push(spots[s], spots[s + 1], spots[s + 2]); }
  return (x, y, z) => { const a = Math.floor(x / NEAR), b = Math.floor(y / NEAR), c = Math.floor(z / NEAR); for (let u = a - 1; u <= a + 1; u++) for (let v = b - 1; v <= b + 1; v++) for (let q = c - 1; q <= c + 1; q++) { const l = grid.get(KEY(u, v, q)); if (l) for (let i = 0; i < l.length; i += 3) if ((l[i] - x) ** 2 + (l[i + 1] - y) ** 2 + (l[i + 2] - z) ** 2 < NEAR * NEAR) return true; } return false; }; }
/** Distance from each welded point of `under` out to the covers ({ bvh, g, slips? }), Infinity when nothing covers it. `sure` leaves out the slips. */
export function coverage(under, covers, { sure = false, reach = .06, inside = .006 } = {}) {
  const n = under.p.length / 3, d = new Float32Array(n).fill(Infinity);
  for (const { bvh, g, slips } of covers) { const box = g.boundingBox || (g.computeBoundingBox(), g.boundingBox);
    for (let i = 0; i < n; i++) { const x = under.p[3 * i], y = under.p[3 * i + 1], z = under.p[3 * i + 2]; if (x < box.min.x - reach || x > box.max.x + reach || y < box.min.y - reach || y > box.max.y + reach || z < box.min.z - reach || z > box.max.z + reach) continue;
      const nx = under.n[3 * i], ny = under.n[3 * i + 1], nz = under.n[3 * i + 2]; ray.origin.set(x + nx * 1e-4, y + ny * 1e-4, z + nz * 1e-4); ray.direction.set(nx, ny, nz); let h = bvh.raycastFirst(ray, DoubleSide, 0, reach), q = h ? h.distance : Infinity;
      if (q === Infinity) { ray.direction.set(-nx, -ny, -nz); h = bvh.raycastFirst(ray, DoubleSide, 0, inside); if (h) q = 0; } if (q < d[i] && !(sure && slips?.(x, y, z))) d[i] = q; } }
  return d;
}
/** Distance from each covered point to the nearest point that is not covered (an opening), looked up as far as `far(i)`. */
function gapToOpening(under, d, far) {
  const n = d.length, cell = .03, grid = new Map(), key = KEY, gap = new Float32Array(n), p = under.p;
  for (let i = 0; i < n; i++) if (d[i] === Infinity) { const k = key(Math.floor(p[3 * i] / cell), Math.floor(p[3 * i + 1] / cell), Math.floor(p[3 * i + 2] / cell)); (grid.get(k) || grid.set(k, []).get(k)).push(i); }
  for (let i = 0; i < n; i++) { if (d[i] === Infinity) continue; const r = far(i), x = p[3 * i], y = p[3 * i + 1], z = p[3 * i + 2], a = Math.floor((x - r) / cell), A = Math.floor((x + r) / cell), b = Math.floor((y - r) / cell), B = Math.floor((y + r) / cell), c = Math.floor((z - r) / cell), C = Math.floor((z + r) / cell); let best = r * r;
    for (let u = a; u <= A; u++) for (let v = b; v <= B; v++) for (let q = c; q <= C; q++) { const l = grid.get(key(u, v, q)); if (l) for (const j of l) { const e = (p[3 * j] - x) ** 2 + (p[3 * j + 1] - y) ** 2 + (p[3 * j + 2] - z) ** 2; if (e < best) best = e; } }
    gap[i] = Math.sqrt(best); }
  return gap;
}
export const TUCK = { skin: .008, cloth: .004 };
/**
 * What solid cloth does to the surface below it (`d` from coverage()):
 *   hide  1 = safely covered, need not be drawn. A rim stays along every opening, wider where the cloth hangs looser.
 *         `sure` = coverage() without the spots where cloth slides off in some move; those are always drawn.
 *   p     the surface with its covered part stepped back by up to `tuck` metres, fading to nothing at every opening.
 */
export function coveredBy(under, d, { rim = .018, loose = 2, tuck = 0, fade = .04, sure = d } = {}) {
  const n = d.length, need = i => rim + loose * sure[i], gap = gapToOpening(under, sure, need), open = tuck ? gapToOpening(under, d, () => fade) : null, hide = new Uint8Array(n), p = Float32Array.from(under.p);
  for (let i = 0; i < n; i++) { if (sure[i] < Infinity && gap[i] >= need(i) - 1e-6) hide[i] = 1; const t = open && d[i] < Infinity ? tuck * ss(.004, fade, open[i]) : 0; if (t > 0) for (let c = 0; c < 3; c++) p[3 * i + c] -= under.n[3 * i + c] * t; }
  return { hide, p };
}
/** coveredBy() for a set of covers. */
export const beneath = (under, covers, tuck) => coveredBy(under, coverage(under, covers), { tuck, ...(covers.some(c => c.slips) ? { sure: coverage(under, covers, { sure: true }) } : {}) });
/** The same for an inner garment `cloth` under other clothes. It is only left out where the skin under it is safely covered too: a sleeve beside a skirt must not vanish. */
export function beneathCloth(skin, cloth, covers, tuck) {
  const res = beneath(cloth, covers, tuck), safe = beneath(skin, covers, 0).hide, ix = skin.g.index.array, hit = {};
  for (let i = 0; i < res.hide.length; i++) { if (!res.hide[i]) continue; P.set(cloth.p[3 * i], cloth.p[3 * i + 1], cloth.p[3 * i + 2]); const h = skin.bvh.closestPointToPoint(P, hit, 0, .08), f = h && 3 * h.faceIndex; if (!h || !(safe[ix[f]] && safe[ix[f + 1]] && safe[ix[f + 2]])) res.hide[i] = 0; }
  return res;
}
/** How freely each antenna (left x < 0, right) may still swing under hats and bows: 1 = free, down to .1 when its stalk is wrapped. `d` = coverage by any cloth. */
export function antennaFreedom(skin, d) {
  const seen = [0, 0], held = [0, 0];
  for (let i = 0; i < d.length; i++) { const y = skin.p[3 * i + 1]; if (y < 1.38 || y > 1.56 || skin.feeler[i] < .1) continue; const s = skin.p[3 * i] < 0 ? 0 : 1; seen[s]++; if (d[i] < Infinity) held[s]++; }
  return seen.map((n, s) => n ? 1 - .9 * ss(.08, .45, held[s] / n) : 1);
}
export const holdAntennae = (lists, free) => free[0] === 1 && free[1] === 1 ? lists : lists.map(l => { if (!l.some(([b]) => antenna(b))) return l; const m = new Map(); for (const [b, x] of l) { const f = antenna(b) ? free[/_L_/.test(b) ? 0 : 1] : 1; m.set(b, (m.get(b) || 0) + x * f); if (f < 1) m.set(HEAD, (m.get(HEAD) || 0) + x * (1 - f)); } return [...m]; });

/**
 * Nudges: cloth moved outward where skin still peeked through in some move. A soft spatial field, so trims, buttons
 * and linings move along with the cloth they sit on. `spots` = [x, y, z, dx, dy, dz] in rest space (metres).
 */
export function nudge(position, spots, { inner = .008, reach = .032 } = {}) {
  const out = Float32Array.from(position); if (!spots?.length) return out;
  const cell = reach, grid = new Map(), key = KEY;
  for (let s = 0; s < spots.length; s += 6) { const k = key(Math.floor(spots[s] / cell), Math.floor(spots[s + 1] / cell), Math.floor(spots[s + 2] / cell)); (grid.get(k) || grid.set(k, []).get(k)).push(s); }
  for (let i = 0; i < position.length; i += 3) { const x = position[i], y = position[i + 1], z = position[i + 2], a = Math.floor(x / cell), b = Math.floor(y / cell), c = Math.floor(z / cell); let best = 0, sx = 0, sy = 0, sz = 0, sw = 0;
    for (let u = a - 1; u <= a + 1; u++) for (let v = b - 1; v <= b + 1; v++) for (let q = c - 1; q <= c + 1; q++) { const l = grid.get(key(u, v, q)); if (l) for (const s of l) { const d = Math.hypot(spots[s] - x, spots[s + 1] - y, spots[s + 2] - z); if (d >= reach) continue;
      const f = 1 - ss(inner, reach, d), m = Math.hypot(spots[s + 3], spots[s + 4], spots[s + 5]) * f; if (m > best) best = m; sx += spots[s + 3] * f; sy += spots[s + 4] * f; sz += spots[s + 5] * f; sw += f; } }
    if (best > 0 && sw > 0) { const l = Math.hypot(sx, sy, sz) || 1; out[i] += sx / l * best; out[i + 1] += sy / l * best; out[i + 2] += sz / l * best; } }
  return out;
}
export const packSpots = spots => Int16Array.from(spots, v => Math.round(v * 1e4)), unpackSpots = ints => Float32Array.from(ints, v => v / 1e4);
/** One entry of clothes_fit.json, unpacked: v = follow setting, s = nudges, o = spots where the cloth slides off the skin,
 *  a = how freely antennae may swing at most while it is worn, b = its faces point inwards: draw both sides, h = held items: see check_held.mjs. */
const ints = t => { const b = typeof Buffer === "undefined" ? Uint8Array.from(atob(t), c => c.charCodeAt(0)) : Uint8Array.from(Buffer.from(t, "base64")); return unpackSpots(new Int16Array(b.buffer)); };
export const readFit = f => ({ v: f?.v || 0, calm: f?.a ?? 1, spots: f?.s ? ints(f.s) : null, slips: f?.o ? ints(f.o) : null, arms: f?.m || null });
/** Stiff or roomy clothes hold the arms back a little: `m` = { move: 0..1 }, how far both arms stay in their relaxed idle pose. In an outfit the strictest item counts. Board grabs are left alone. */
export const armsOf = fits => { const m = {}; for (const f of fits) for (const [k, v] of Object.entries(f?.arms || f?.m || {})) m[k] = Math.max(m[k] || 0, v); return m; };
export { ARM_CHAINS };
export const GRABS = /Indy|Method|grab/i;
/** The same easing for baked poses: `m` holds one 4 x 4 matrix (posed * inverse bind) per bone, in the order of `bones`. Returns a new array. */
export function calmArms(m, k, { bones, bind, parent, idle }) { const o = Float32Array.from(m), at = b => 16 * bones.indexOf(b), W = (a, b) => new Matrix4().fromArray(a, at(b)).multiply(new Matrix4().fromArray(bind[b])), p = new Vector3(), q = new Quaternion(), s = new Vector3(), p0 = new Vector3(), q0 = new Quaternion(), s0 = new Vector3();
  for (const chain of ARM_CHAINS) for (const b of chain) { const up = parent[b]; W(m, up).invert().multiply(W(m, b)).decompose(p, q, s); W(idle, up).invert().multiply(W(idle, b)).decompose(p0, q0, s0); const L = new Matrix4().compose(p.lerp(p0, k), q.slerp(q0, k), s); W(o, up).multiply(L).multiply(new Matrix4().fromArray(bind[b]).invert()).toArray(o, at(b)); } return o; }
