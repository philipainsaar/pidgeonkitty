// Smooth hard plates for cute little armours: a plate with a round edge on any surface, knobs, and round surfaces for helmets and shoulders.
// Used by neon_surf_guardian.mjs. All sizes in the units of the kit (outfit_kit.mjs).
import { DEG, HEAD, TAU, clamp, lerp, outside } from "./outfit_kit.mjs";
import { lathe } from "./foil_shapes.mjs";
import { V, moved, rounded, sheet, standing, tube } from "./soft_shapes.mjs";

/**
 * A round surface: on(x, y, off) -> { p, n }, x to the right and y up as seen from outside, measured along it from the direction `pole`.
 * radius(way): how far it is from the middle c in a direction. flat(way): where a direction lies on it.
 */
export function onBall(c, pole, radius, { up = V(0, 1, 0), size } = {}) {
  const P = pole.clone().normalize(), U = up.clone().addScaledVector(P, -up.dot(P)).normalize(), R = U.clone().cross(P), S = size || radius(P);
  const way = (x, y) => { const l = Math.hypot(x, y), a = l / S; return l < 1e-9 ? P.clone() : P.clone().multiplyScalar(Math.cos(a)).addScaledVector(R, (Math.sin(a) * x) / l).addScaledVector(U, (Math.sin(a) * y) / l); }, at = (x, y) => { const d = way(x, y); return c.clone().addScaledVector(d, radius(d)); }, e = 0.004;
  const on = (x, y, off = 0) => { const n = at(x + e, y).sub(at(x - e, y)).cross(at(x, y + e).sub(at(x, y - e))).normalize(), p = at(x, y); return { p: p.addScaledVector(n, off), n }; };
  return Object.assign(on, { flat: (d) => { const q = d.clone().normalize(), a = Math.acos(clamp(q.dot(P), -1, 1)), w = Math.atan2(q.dot(U), q.dot(R)); return [S * a * Math.cos(w), S * a * Math.sin(w)]; }, way });
}
/** A direction from the middle of the head: side (0 = nose, positive = right) and high, in degrees. */
export const headWay = (side, high) => { const a = side / DEG, b = high / DEG; return V(Math.cos(b) * Math.cos(a), Math.sin(b), Math.cos(b) * Math.sin(a)); };
/** The same over the crown: l degrees to the side, f from the nose (0) over the top (90) to the back (180). */
export const crownWay = (l, f) => { const a = l / DEG, b = f / DEG; return V(Math.cos(a) * Math.cos(b), Math.cos(a) * Math.sin(b), Math.sin(a)); };
/** The round head all six friends share, `lift` further out, seen from side, high. */
export const onHeadAt = (side, high, lift, more = {}) => onBall(V(HEAD.x, HEAD.y, 0), headWay(side, high), (d) => 1 / Math.hypot(d.x / HEAD.r[0], d.y / HEAD.r[1], d.z / HEAD.r[2]) + lift, { size: 0.55 + lift, ...more });

/** A closed line through places, evenly spread: t (0..1) -> [x, y]. soft: how round its corners are (0.05 to 0.4). */
export const outline = (corners, soft = 0.2) => rounded(corners, soft);
/** The same for a line that is round already. */
export function traced(points) { const far = [0], n = points.length; for (let i = 1; i <= n; i++) far.push(far[i - 1] + Math.hypot(points[i % n][0] - points[i - 1][0], points[i % n][1] - points[i - 1][1])); return (t) => { const d = (((t % 1) + 1) % 1) * far[n]; let i = 1; while (i < n && far[i] < d) i++; const k = (d - far[i - 1]) / (far[i] - far[i - 1] || 1), a = points[i - 1], b = points[i % n]; return [lerp(a[0], b[0], k), lerp(a[1], b[1], k)]; }; }

const measured = (loop, n, centre) => { const L = Array.from({ length: n }, (_, i) => loop(i / n)), C = centre || L.reduce((a, [x, y]) => [a[0] + x / n, a[1] + y / n], [0, 0]); return { L, C, cos: L.map(([x, y], i) => { const [ax, ay] = L[(i + n - 1) % n], [bx, by] = L[(i + 1) % n], tx = bx - ax, ty = by - ay, l = Math.hypot(tx, ty) || 1, dx = C[0] - x, dy = C[1] - y, d = Math.hypot(dx, dy) || 1; return Math.max(0.35, Math.abs((tx * dy - ty * dx) / (l * d))); }) }; };
/** A place `far` inside the edge of a loop, on the way to its middle. */
const inside = ({ L, C, cos }, i, far) => { const [x, y] = L[i], dx = C[0] - x, dy = C[1] - y, d = Math.hypot(dx, dy) || 1, k = Math.min(0.94, far / cos[i] / d); return [x + dx * k, y + dy * k]; };
/**
 * A plate on a surface on(x, y, off): it stands `thick` above it with a round edge, `edge` wide; crown: how much higher its middle is; sink: how deep its edge goes into the surface; calm: its flat part takes the light like the surface itself (for a plate with a big picture); ridge: half the length of the line its flat part runs to, for a long plate (a point makes long thin triangles; both halves overlap a little there, so that no crack opens); spine(x): the height of that line, for a bent plate.
 * Its pattern lies flat on it in units (x to the right, y up); its numbers for tint are across and up, both 0 to 1.
 */
export function plate(on, loop, { centre, thick = 0.014, edge = 0.014, base = 0, sink = 0.008, crown = 0, n = 72, inner = 5, calm = false, ridge = 0, spine } = {}) {
  const m = measured(loop, n, centre), EDGE = [[0, -sink], [0, base], [0.03, 0], [0.14, 0], [0.36, 0], [0.66, 0], [1, 0]].map(([e, h], i) => [e * edge, i < 2 ? h : base + thick * Math.sqrt(1 - (1 - e) ** 2)]), rows = EDGE.length + inner, last = EDGE.at(-1), spots = [];
  const s = sheet((u, v) => { const i = Math.round(u * n) % n, j = Math.round(v * (rows - 1)); let q, h; if (j < EDGE.length) { q = inside(m, i, EDGE[j][0]); h = EDGE[j][1]; } else { const a = inside(m, i, last[0]), k = (j - EDGE.length + 1) / inner; q = [lerp(a[0], ridge ? clamp(a[0], m.C[0] - ridge, m.C[0] + ridge) : m.C[0], k), lerp(a[1], (spine ? spine(clamp(a[0], m.C[0] - ridge, m.C[0] + ridge)) : m.C[1]) - (ridge && !spine ? Math.sign(a[1] - m.C[1]) * 0.006 * clamp((ridge - Math.abs(a[0] - m.C[0])) / 0.04) : 0), k)]; h = last[1] + crown * (1 - (1 - k) ** 2); } spots.push(q); return on(q[0], q[1], h).p; }, n, rows - 1, { seam: true });
  const xs = m.L.map((p) => p[0]), ys = m.L.map((p) => p[1]), [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  spots.forEach(([x, y], i) => { s.uv[2 * i] = x; s.uv[2 * i + 1] = y; s.pat[2 * i] = (x - x0) / (x1 - x0); s.pat[2 * i + 1] = (y - y0) / (y1 - y0); });
  const mid = on(m.C[0], m.C[1], -0.2).p; outside(s, () => mid);
  if (calm) { const N = s.g.attributes.normal; spots.forEach(([x, y], i) => { if (i % rows < EDGE.length - 1) return; const v = on(x, y, 0).n; if (v.x * N.getX(i) + v.y * N.getY(i) + v.z * N.getZ(i) > 0) N.setXYZ(i, v.x, v.y, v.z); }); } // the narrow triangles round its middle would show as fine lines
  return closedUp(s);
}
/** Points that lie on top of each other become one, so that lightening cannot open a fine crack where a sheet meets itself. */
export function closedUp(s) {
  const P = s.g.attributes.position, first = new Map(), to = Array.from({ length: P.count }, (_, i) => { const id = [P.getX(i), P.getY(i), P.getZ(i), s.uv[2 * i], s.uv[2 * i + 1]].map((x) => Math.round(x * 2e4)).join(); if (!first.has(id)) first.set(id, i); return first.get(id); }), T = s.g.index.array, out = [];
  for (let i = 0; i < T.length; i += 3) { const [a, b, c] = [to[T[i]], to[T[i + 1]], to[T[i + 2]]]; if (a !== b && b !== c && a !== c) out.push(a, b, c); } s.g.setIndex(out); return s;
}
/** A line along the edge of a plate: `far` inside its edge, `off` above the surface; a: half its height, b: half its width. */
export function rim(on, loop, { centre, far = 0, off = 0.01, a = 0.004, b = a, n = 80, round = 8, flat = 2 } = {}) {
  const m = measured(loop, n, centre), pts = m.L.map((_, i) => on(...inside(m, i, far), off)), mid = on(m.C[0], m.C[1], -0.25).p; return tube(pts.map((q) => q.p), { closed: true, a, b, mid, seg: Math.round(n * 1.5), round, flat });
}
/** The inner side of a hard shell: from a line on it straight down to the cloth. ways: which way is down there. */
export function wall(line, down, deep, { closed = true } = {}) { const n = line.length, s = sheet((u, v) => { const i = Math.round(u * (closed ? n : n - 1)) % n; return line[i].clone().addScaledVector(down(line[i]), deep * v); }, closed ? n : n - 1, 1, { seam: closed }); return s; }
/** A round knob: { foot: a stepped ring, dome: what sits in it }. q: { p, n }, r: its size, h: how far it stands out. */
export function knob(q, r, h, { up = V(0, 1, 0), sides = 40 } = {}) {
  const at = standing(q.p, q.n, { up: up.toArray() });
  return { foot: moved(lathe([[r * 1.0, -0.02], [r, h * 0.3], [r * 0.985, h * 0.42], [r * 0.94, h * 0.5], [r * 0.86, h * 0.54], [r * 0.8, h * 0.6], [r * 0.77, h * 0.72], [r * 0.72, h * 0.78], [r * 0.66, h * 0.76], [r * 0.63, h * 0.62]], sides), at), dome: moved(lathe([[r * 0.65, h * 0.6], [r * 0.63, h * 0.7], [r * 0.56, h * 0.84], [r * 0.42, h * 0.97], [r * 0.22, h * 1.05], [0.0002, h * 1.08]], sides), at), at };
}
export { TAU };
