// The wool of the lamb: where it grows, and the soft round puffs it stands in. Used by make_lamb.mjs (shape) and plush_skins.mjs (colour).
//
// All places in metres, feet on the ground, face to +Z, as the friends are modelled. The same on both sides.
//   edgeOf(p, part)   how far inside the wool a place is (below 0: smooth fur: face, belly, paws, feet, antennas, ears)
//   puffsOn(...)      the puffs: rows of even ones along every edge, like the rim of a cloud, and the rest packed between them
//   heightAt(p, n)    how high the wool stands there, and `deep`: 1 on top of a puff, 0 in the folds between them
import * as THREE from "three";

const V = (...a) => new THREE.Vector3(...a);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), step = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, lerp = (a, b, k) => a + (b - a) * k;
const oval = (x, y, cx, cy, rx, ry) => { const a = x - cx, b = y - cy, k = Math.hypot(a / rx, b / ry), slope = Math.hypot(a / rx ** 2, b / ry ** 2); return slope < 1e-6 ? -Math.min(rx, ry) : k * (k - 1) / slope; };

export const FACE = [0.002, 1.0, 0.385, 0.285], BELLY = [0, 0.43, 0.155, 0.205];
const ANTENNA = { x: 0.088, y: 1.43, z: 0.062, lean: 0.2 };

const faceEdge = (p) => Math.max(oval(p.x, p.y, ...FACE), 0.17 - p.z), bellyEdge = (p) => Math.max(oval(p.x, p.y, ...BELLY), 0.06 - p.z);
const cuffEdge = (p) => Math.max(0.115 - ((Math.abs(p.x) - 0.35) * 0.83 + (0.605 - p.y) * 0.56), 0.39 - Math.abs(p.x), 0.36 - p.y), legEdge = (p) => p.y - 0.17;
const stalkEdge = (p) => (p.y > 1.47 ? -0.05 : p.y > 1.3 ? Math.hypot(Math.abs(p.x) - ANTENNA.x - ANTENNA.lean * (p.y - ANTENNA.y), p.z - ANTENNA.z) - 0.058 - 0.6 * Math.max(0, p.y - 1.4) : 1);
/** Stars in the wool: [x, y, size, turn] from the front and from the back. Around each of them the wool is as short as velvet. */
export const WOOL_STARS = { front: [[-0.215, 0.6, 0.046, 0.1], [0.215, 0.6, 0.046, -0.1], [-0.262, 0.3, 0.05, -0.08], [0.262, 0.3, 0.05, 0.08]], back: [[0, 1.1, 0.058, 0], [-0.15, 0.52, 0.045, 0.1], [0.15, 0.52, 0.045, -0.1]] };
const clearings = [];
/** Where those stars are on the skin: front(x, y) and back(x, y) find a place. Call it before anything else. */
export function clearStars(front, back) {
  clearings.length = 0;
  for (const [list, find] of [[WOOL_STARS.front, front], [WOOL_STARS.back, back]]) for (const [x, y, r] of list) clearings.push({ at: find(x, y), r: 1.12 * r });
}
export const starEdge = (p) => clearings.reduce((least, { at, r }) => Math.min(least, at.distanceTo(p) - r), 1);
const EDGES = [faceEdge, bellyEdge, cuffEdge, legEdge, stalkEdge, starEdge];
export const edgeOf = (p, part = "body") => (part !== "body" ? -0.1 : Math.min(...EDGES.map((edge) => edge(p))));

const isTail = (p) => p.z < -0.24 && p.y < 0.45 && Math.abs(p.x) < 0.14;
/** How much higher the wool stands than elsewhere: a tuft on the forehead, in front of the antennas, and a full round tail. */
const tall = (p) => 1 + 0.75 * (1 - step(0.05, 0.17, Math.hypot(0.75 * p.x, p.y - 1.34, p.z - 0.2))) + (isTail(p) ? 0.35 : 0);
/** How large a puff is there. */
const wide = (p) => (p.y > 0.76 ? lerp(0.064, 0.08, step(0.9, 1.3, p.y)) : isTail(p) ? 0.058 : Math.abs(p.x) > 0.37 && p.y > 0.4 ? 0.052 : 0.06);

/** points, normals: the skin; own: which of its points belong to the body alone. */
export function puffsOn(points, normals, own) {
  const puffs = [], SPACE = 1.22;
  let seed = 11; const random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return (seed >>> 4) / 268435456; };
  const right = []; for (const i of own) { const p = points[i], d = edgeOf(p); if (p.x > -0.004 && d > 0) right.push({ p, n: normals[i], d, r: wide(p) }); }
  const free = (c, much) => puffs.every((one) => one.at.distanceTo(c.p) > much * 0.5 * (one.r + c.r) || one.n.dot(c.n) < -0.2);
  const put = (c, size = 0.93 + 0.14 * random()) => {
    const middle = c.p.x < 0.42 * c.r, at = c.p.clone(); if (middle) at.x = 0;
    puffs.push({ at, n: c.n.clone(), r: c.r * size });
    if (!middle) puffs.push({ at: V(-at.x, at.y, at.z), n: V(-c.n.x, c.n.y, c.n.z), r: c.r * size });
  };
  // The rims: one puff after the other along each edge, beginning in the middle.
  const rims = [[faceEdge, (p) => Math.atan2(p.x, p.y - FACE[1])], [bellyEdge, (p) => Math.atan2(p.x, p.y - BELLY[1])], [cuffEdge, (p) => Math.atan2(p.z - 0.1, p.y - 0.54)], [legEdge, (p) => Math.atan2(p.x - 0.18, p.z - 0.08)]];
  for (const [edge, turn] of rims) {
    const row = right.filter((c) => Math.abs(edge(c.p) - 0.42 * c.r) < 0.011 && c.d > 0.25 * c.r).sort((a, b) => turn(a.p) - turn(b.p));
    if (edge === bellyEdge) for (const up of [1, -1]) { // one puff right in the middle above and below the belly, so its ends are round
      const [c] = right.filter((c) => c.p.x < 0.4 * c.r && (c.p.y - BELLY[1]) * up > 0 && c.p.z > 0.06 && Math.abs(edge(c.p) - 0.36 * c.r) < 0.03).sort((a, b) => Math.abs(edge(a.p) - 0.36 * a.r) - Math.abs(edge(b.p) - 0.36 * b.r)); if (c && free(c, 0.6)) put(c, 1.1);
    }
    for (const c of row) if (free(c, c.p.x < 0.01 ? 0.72 : 1.12)) put(c, 1); // never a gap in the middle
  }
  for (const { at, r: reach } of clearings) { // around a star
    const row = right.filter((c) => Math.abs(starEdge(c.p) - 0.42 * c.r) < 0.011 && at.distanceTo(c.p) < reach + c.r && c.d > 0.25 * c.r).sort((a, b) => Math.atan2(a.p.x - at.x, a.p.y - at.y) - Math.atan2(b.p.x - at.x, b.p.y - at.y));
    for (const c of row) if (free(c, 1.12)) put(c, 1);
  }
  // Between them: always the place closest to the puffs that are there, so they lie like berries.
  const near = right.filter((c) => c.d > 0.3 * c.r);
  for (;;) {
    let best = null, least = Infinity;
    for (const c of near) {
      if (c.gone) continue;
      if (!free(c, SPACE)) { c.gone = true; continue; }
      const away = Math.min(...puffs.map((one) => one.at.distanceTo(c.p))) + 0.012 * random(); if (away < least) { least = away; best = c; }
    }
    if (!best) break;
    put(best);
  }
  return puffs;
}

const grids = new WeakMap(), CELL = 0.13; // no puff reaches further than this
/** The puffs that can matter at a place. */
function around(puffs, p) {
  if (!grids.has(puffs)) grids.set(puffs, new Map());
  const grid = grids.get(puffs), at = [p.x, p.y, p.z].map((v) => Math.floor(v / CELL)), key = at.join();
  if (!grid.has(key)) grid.set(key, puffs.filter((one) => [one.at.x, one.at.y, one.at.z].every((v, c) => v > (at[c] - 1) * CELL && v < (at[c] + 2) * CELL)));
  return grid.get(key);
}

/** high: metres that the wool stands off the skin, mask: 0.5 at its edge, deep: 1 on top of a puff. */
export function heightAt(puffs, p, n, part = "body", { full = 0.56, base = 0.008 } = {}) {
  const edge = edgeOf(p, part); if (edge < -0.06 && starEdge(p) > 0) return { high: 0, mask: 0, deep: 1 };
  let top = 0, second = 0, inside = -Infinity;
  for (const one of around(puffs, p)) {
    const d = one.at.distanceTo(p) / one.r; if (d > 1.6 || one.n.dot(n) < -0.2) continue;
    inside = Math.max(inside, (1 - d) * one.r);
    if (d < 1) { const cap = (one.full ??= full * one.r * tall(one.at)) * (1 - d * d) ** 0.62; if (cap > top) { second = top; top = cap; } else second = Math.max(second, cap); }
  }
  const soft = Math.max(0, 0.006 - (top - second)) ** 2 / 0.024; // the folds are a little round
  const rim = Math.min(stalkEdge(p) + 0.02, Math.max(edge - 0.013, inside)), mask = clamp(0.5 + rim / 0.04), grown = step(-0.002, 0.014, rim);
  // A star lies on a cushion of short fur, as high as the wool around it, so it can be seen from the side too.
  let cushion = 0; for (const { at, r } of clearings) { const d = at.distanceTo(p) / r; if (d < 1.5) cushion = Math.max(cushion, 0.034 * (1 - step(0.85, 1.5, d)) + 0.005 * Math.max(0, 1 - d * d)); }
  return { high: Math.max(cushion, grown * (base + top + soft)), mask, deep: step(0.3, 0.92, (top + soft) / (full * wide(p) * tall(p))), rim };
}

// ---- ears: long soft leaves that stand out to the sides and hang down -----------------------------------------------

export const EAR = { root: [0.39, 1.165, 0.05], long: 0.44, turn: [-0.04, -1.2], ahead: 0.06, wide: 0.1, thick: 0.019, cup: 0.04 }, EAR_STEPS = 28;
/** The middle line of the right ear (x > 0), from its root to its tip. */
export const earLine = (() => {
  const line = []; let [x, y] = EAR.root;
  for (let k = 0; k <= EAR_STEPS; k++) {
    const s = k / EAR_STEPS, a = lerp(EAR.turn[0], EAR.turn[1], s ** 0.9);
    line.push({ at: V(x, y, EAR.root[2] + EAR.ahead * s * s), way: V(Math.cos(a), Math.sin(a), 0) });
    x += Math.cos(a) * EAR.long / EAR_STEPS; y += Math.sin(a) * EAR.long / EAR_STEPS;
  }
  return line;
})();
/** Half as wide as the ear is at `s` (0 = root, 1 = tip). */
export const earWide = (s) => (s >= 1 ? 0 : EAR.wide * Math.sin(Math.PI * (0.14 + 0.86 * s ** 0.95)) ** 0.58);
/** Where on an ear a place is: [s, t], t = -1 and 1 at its edges. */
export function earPlace(p) {
  let least = Infinity, best = 0; const x = Math.abs(p.x);
  earLine.forEach(({ at }, k) => { const d = (at.x - x) ** 2 + (at.y - p.y) ** 2; if (d < least) { least = d; best = k; } });
  const { at, way } = earLine[best], along = (x - at.x) * way.x + (p.y - at.y) * way.y, s = clamp(best / EAR_STEPS + along / EAR.long);
  return [s, ((x - at.x) * -way.y + (p.y - at.y) * way.x) / Math.max(0.012, earWide(s))];
}
