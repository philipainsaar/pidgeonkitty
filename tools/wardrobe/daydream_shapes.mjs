// Signs of bent glass tubes that glow, and gummy sweets with little faces. Used by neon_daydream.mjs. All sizes in the units of the kit (outfit_kit.mjs).
import fs from "node:fs";
import sharp from "sharp"; // comes with Next.js
import { TAU, clamp, lerp } from "./outfit_kit.mjs";
import { THREE, V, cushion, heartOutline, ink, mix, moved, rounded, sheet, smooth, standing, starOutline, tube } from "./soft_shapes.mjs";

// ---- light in glass tubes
const LIT = { pink: "#ff2a98", aqua: "#12dcee", lemon: "#ffcf1a", lilac: "#a565ff", peach: "#ff8552", mint: "#25eba8", white: "#ffe9fb" }, NAMES = Object.keys(LIT), RUN = ["pink", "peach", "lemon", "mint", "aqua", "lilac"];
const code = (x) => Math.round(255 * clamp(clamp(x) ** (1 / 2.2))), WIDE = 512, CELL = 32, TALL = 64;
/** The colour at a place across the picture: first one field for each colour, then a stretch where all of them run into each other. */
const across = (x) => { if (x < WIDE / 2) return ink(LIT[NAMES[Math.min(NAMES.length - 1, Math.floor(x / CELL))]]); const k = ((x - WIDE / 2) / (WIDE / 2)) * RUN.length, i = Math.floor(k) % RUN.length; return mix(ink(LIT[RUN[i]]), ink(LIT[RUN[(i + 1) % RUN.length]]), smooth(0.15, 0.85, k - Math.floor(k))); };
const drawn = async (f) => { const d = Buffer.alloc(4 * WIDE * TALL); for (let y = 0; y < TALL; y++) for (let x = 0; x < WIDE; x++) { const [r, g, b, a] = f(across(x), (y + 0.5) / TALL), o = 4 * (y * WIDE + x); d[o] = code(r); d[o + 1] = code(g); d[o + 2] = code(b); d[o + 3] = Math.round(255 * clamp(a)); } return { map: await sharp(d, { raw: { width: WIDE, height: TALL, channels: 4 } }).webp({ quality: 92, alphaQuality: 95, exact: true, smartSubsample: true }).toBuffer(), unit: 1, size: WIDE }; };
/** A lit tube: white hot in front, its colour at the sides. */
export const litGlass = () => drawn((c, v) => { const a = 2 * Math.min(v, 1 - v), k = smooth(0.05, 0.3, a); return [...mix(mix(c, [1, 1, 1], 0.42), c.map((x) => x * lerp(1, 0.8, smooth(0.5, 0.9, a))), k), 1]; });
/** The pure colours, for neon light (components/snow360Neon.js), which makes its white core itself. */
export const pureGlass = (a = 1) => drawn((c) => [...c, a]); // a: see-through for the light in the air, so that the fit keeps what lies behind it
/** White light, from none (below) to all of it (above): the picture of a pool of light, see poolOf. */
export const poolLight = async () => { const d = Buffer.alloc(4 * 8 * 128, 255); for (let y = 0; y < 128; y++) for (let x = 0; x < 8; x++) d[4 * (8 * y + x) + 3] = Math.round((255 * clamp(y - 1, 0, 124)) / 124); return { map: await sharp(d, { raw: { width: 8, height: 128, channels: 4 } }).webp({ lossless: true, exact: true }).toBuffer(), unit: 1, size: 128 }; };
/** The light it throws on what is behind it. */
export const haloLight = (strong = 0.8) => drawn((c, v) => [...c, strong * Math.max(0, Math.exp(-(((v - 0.5) / 0.2) ** 2)) - 0.045)]);
const field = (name) => (NAMES.indexOf(name) + 0.5) * (CELL / WIDE);
/** Gives a tube its place on that picture. name: a colour, or "all": every colour in turn along it, `turns` times. */
export function lit(s, name, { turns = 1, from = 0 } = {}) { for (let i = 0; i < s.uv.length; i += 2) { const k = s.pat[i] * turns + from; s.uv[i] = name === "all" ? 0.5 + 0.5 * clamp(k - Math.floor(k - 1e-6), 0.004, 0.996) : field(name); s.uv[i + 1] = s.pat[i + 1]; } return s; }

/** Even points along a line; soft: through its points in one swing, otherwise straight with round corners. */
function points(line, { closed = false, soft = true, step = 0.0065, size = 1 } = {}) {
  if (typeof line === "function") return Array.from({ length: 72 }, (_, i) => line(i / 72));
  const c = soft ? new THREE.CatmullRomCurve3(line.map(([x, y]) => V(x, y, 0)), closed, "centripetal") : null;
  if (c) { const n = Math.max(6, Math.round((c.getLength() * size) / step)); return Array.from({ length: closed ? n : n + 1 }, (_, i) => { const p = c.getPointAt(i / n); return [p.x, p.y]; }); }
  if (closed) { const f = rounded(line, 0.1); return Array.from({ length: 80 }, (_, i) => f(i / 80)); }
  return line.flatMap(([x, y], i) => (i === line.length - 1 ? [[x, y]] : [0, 0.12, 0.5, 0.88].map((k) => [lerp(x, line[i + 1][0], k), lerp(y, line[i + 1][1], k)])));
}
/**
 * A sign on a surface on(x, y, off): lines [{ c: colour, line, closed, soft, r }], drawn in a field 1 wide, y up.
 * Returns { tubes, halos, clips }: the glass, the light behind it, and the little metal holders at its ends.
 * shine: real neon light instead of the halos (over: how far its pool lies above the surface): { airs, pools }, a wide faint tube round each line and one pool of light behind the whole sign.
 */
export function sign(on, lines, size, { at = [0, 0], turn = 0, r = 0.0046, lift = 0.004, halo = 0.052, flip = false, shine = 0, over = 0.0035 } = {}) {
  const c = Math.cos(turn), s = Math.sin(turn), put = ([x0, y0]) => { const x = (flip ? -x0 : x0) * size, y = y0 * size; return [at[0] + c * x - s * y, at[1] + s * x + c * y]; }, mid = on(at[0], at[1], -0.3).p, tubes = [], halos = [], clips = [], airs = [], lamps = [];
  for (const { c: colour, line, closed = false, soft = true, r: own = 1, glow = 1 } of lines) {
    const P = points(line, { closed, soft, size }).map(put), R = r * own, n = P.length, spots = P.map(([x, y]) => on(x, y, R + lift).p);
    tubes.push(lit(tube(spots, { closed, a: R, b: R, mid, seg: Math.round(n * 1.15), round: 8 }), colour));
    // The halo is a soft ribbon on the plate, as wide as the light reaches.
    if (glow && shine && colour !== "white") { airs.push(airOf(spots, colour, { closed, r: R + shine * 0.42 * glow, mid, seg: Math.round(n * 0.6) })); lamps.push({ P, c: ink(LIT[colour]), glow }); }
    else if (glow && !shine) { const wide = halo * glow, at_ = (i) => P[closed ? (i + n) % n : clamp(i, 0, n - 1)], q = sheet((u, v) => { const x = u * (closed ? n : n - 1), i = Math.min(closed ? n - 1 : n - 2, Math.floor(x)), k = x - i, a = at_(i), b = at_(i + 1), p = at_(i - 1), d = at_(i + 2), tx = d[0] - p[0], ty = d[1] - p[1], l = Math.hypot(tx, ty) || 1, w = (v - 0.5) * wide * (closed ? 1 : Math.sqrt(smooth(0, 0.08, u) * smooth(1, 0.92, u))); return on(lerp(a[0], b[0], k) - (ty / l) * w, lerp(a[1], b[1], k) + (tx / l) * w, 0.0014).p; }, Math.max(8, Math.round(n * 0.7)), 4);
      for (let i = 0; i < q.uv.length; i += 2) { q.uv[i] = field(colour); q.uv[i + 1] = q.pat[i + 1]; } halos.push(outward(q, mid)); }
    if (!closed && own === 1) for (const [i, j] of [[0, 1], [n - 1, n - 2]]) { const a = spots[i], b = spots[j], d = b.clone().sub(a).normalize(); clips.push(tube([a.clone().addScaledVector(d, -R * 0.9), a.clone().addScaledVector(d, R * 0.6), a.clone().addScaledVector(d, R * 1.7)], { a: R * 1.45, b: R * 1.45, mid, seg: 3, round: 8 })); }
  }
  return { tubes, halos, clips, airs, pools: lamps.length ? [poolOf(on, lamps, shine, mid, over)] : [] };
}
/** The light in the air round a tube: a wide tube that is strong in its middle and gone at its sides (its material sees to that). Open ones end in a round tip. */
export function airOf(spots, colour, { closed = false, r = 0.02, mid, seg = 60 }) {
  let line = spots; const n = spots.length;
  if (!closed) { const a = spots[0], b = spots[n - 1], da = a.clone().sub(spots[1]).normalize(), db = b.clone().sub(spots[n - 2]).normalize(); line = [a.clone().addScaledVector(da, r * 0.8), ...spots, b.clone().addScaledVector(db, r * 0.8)]; }
  return lit(tube(line, { closed, a: r, b: r, mid, seg: Math.max(12, Math.min(seg, 110)), round: 8 }), colour);
}
/** The light of a whole sign on what is behind it: strong next to its lines, further away faint; where two colours meet they mix. */
export function poolOf(on, lamps, wide, mid, over = 0.0035) {
  const all = lamps.flatMap((l) => l.P), edge = wide * 2.1, [x0, x1] = [Math.min(...all.map((p) => p[0])) - edge, Math.max(...all.map((p) => p[0])) + edge], [y0, y1] = [Math.min(...all.map((p) => p[1])) - edge, Math.max(...all.map((p) => p[1])) + edge], cell = Math.max(0.0045, wide * 0.3), nx = Math.max(6, Math.ceil((x1 - x0) / cell)), ny = Math.max(6, Math.ceil((y1 - y0) / cell));
  const q = sheet((u, v) => on(lerp(x0, x1, u), lerp(y0, y1, v), over).p, nx, ny), tones = [];
  for (let i = 0; i < q.uv.length; i += 2) {
    const x = lerp(x0, x1, q.pat[i]), y = lerp(y0, y1, q.pat[i + 1]), c = [0, 0, 0]; let dark = 1, sum = 1e-6;
    for (const { P, c: tone, glow } of lamps) { let d = 9; for (const p of P) d = Math.min(d, Math.hypot(p[0] - x, p[1] - y)); const w = glow * (0.5 * Math.exp(-((d / (wide * 0.42)) ** 2)) + 0.42 * Math.exp(-((d / wide) ** 2))); dark *= 1 - Math.min(0.95, w); sum += w ** 1.5; for (let k = 0; k < 3; k++) c[k] += tone[k] * w ** 1.5; }
    const rim_ = smooth(0, 0.12, q.pat[i]) * smooth(1, 0.88, q.pat[i]) * smooth(0, 0.12, q.pat[i + 1]) * smooth(1, 0.88, q.pat[i + 1]);
    tones.push(c.map((k) => k / sum)); q.uv[i] = 0.5; q.uv[i + 1] = clamp((1 - dark) * rim_, 0.004, 0.99);
  }
  q.pat = Float32Array.from({ length: q.pat.length }, (_, i) => (i % 2 ? 0 : i / 2)); q.tint = (p, i) => tones[Math.round(i)]; return outward(q, mid);
}
function outward(s, mid) { const P = s.g.attributes.position, N = s.g.attributes.normal; let sum = 0; for (let i = 0; i < P.count; i++) sum += (P.getX(i) - mid.x) * N.getX(i) + (P.getY(i) - mid.y) * N.getY(i) + (P.getZ(i) - mid.z) * N.getZ(i); if (sum < 0) { const ix = s.g.index.array; for (let i = 0; i < ix.length; i += 3) [ix[i + 1], ix[i + 2]] = [ix[i + 2], ix[i + 1]]; for (let i = 0; i < N.array.length; i++) N.array[i] *= -1; } return s; }

const from = (list, x0, y0, k) => list.map(([x, y]) => [(x - x0) / k, (y0 - y) / k]);
/** Puffy cloud: round humps on a flat foot, as an outline round its middle, 1 wide. */
export const cloudOutline = (r) => { const balls = [[-0.6, -0.16, 0.36], [-0.24, 0.16, 0.44], [0.24, 0.2, 0.4], [0.62, -0.14, 0.38], [0, -0.14, 0.5]], foot = -0.46; return (t) => { const a = t * TAU, dx = Math.cos(a), dy = Math.sin(a); let far = 0.1; for (const [x, y, R] of balls) { const b = x * dx + y * dy, h = b * b - (x * x + y * y - R * R); if (h > 0) far = Math.max(far, b + Math.sqrt(h)); } if (dy < 0) far = Math.min(far, foot / dy); return [r * far * dx, r * far * dy]; }; };
const bolt = [[0.06, 0.5], [-0.24, -0.04], [-0.02, -0.04], [-0.12, -0.5], [0.26, 0.12], [0.03, 0.12], [0.22, 0.5]];
/** The signs, each in a field 1 wide. */
export const SIGNS = {
  heart: [{ c: "pink", line: heartOutline(0.5), closed: true }],
  star: [{ c: "lemon", line: starOutline(0.5, 0.5, 0.12), closed: true }],
  mintStar: [{ c: "aqua", line: starOutline(0.5, 0.5, 0.12), closed: true }],
  bolt: [{ c: "lemon", line: bolt, closed: true, soft: false }],
  cloud: [{ c: "aqua", line: [[-0.36, -0.2], [-0.49, -0.08], [-0.44, 0.08], [-0.31, 0.1], [-0.2, 0.25], [0, 0.3], [0.17, 0.2], [0.24, 0.09], [0.38, 0.1], [0.49, -0.02], [0.44, -0.16], [0.32, -0.2]], closed: true }],
  storm: [{ c: "aqua", line: [[-0.36, 0.02], [-0.49, 0.12], [-0.45, 0.27], [-0.31, 0.29], [-0.2, 0.42], [0, 0.47], [0.17, 0.38], [0.24, 0.28], [0.38, 0.29], [0.49, 0.18], [0.44, 0.05], [0.32, 0.02]], closed: true }, { c: "lemon", line: bolt.map(([x, y]) => [x * 0.62 + 0.02, y * 0.62 - 0.22]), closed: true, soft: false }],
  cone: [{ c: "pink", line: [[-0.2, 0.17], [-0.24, 0.27], [-0.12, 0.36], [-0.02, 0.45], [0.06, 0.5], [0.09, 0.42], [0.2, 0.33], [0.23, 0.22], [0.2, 0.17]] }, { c: "aqua", line: [[-0.27, 0.06], [-0.3, 0.13], [-0.17, 0.15], [0, 0.17], [0.17, 0.15], [0.3, 0.13], [0.27, 0.06], [0.15, 0.07], [0, 0.03], [-0.15, 0.07]], closed: true }, { c: "lemon", line: [[-0.2, 0.0], [0, -0.5], [0.2, 0.0]], soft: false }],
  // The wide cone of an ice cream with melting icing; its scoop is the heart on the knee above it.
  waffle: [{ c: "aqua", line: [[-0.52, 0.36], [-0.46, 0.2], [-0.33, 0.14], [-0.21, 0.27], [-0.13, 0.13], [0, 0.07], [0.13, 0.13], [0.21, 0.27], [0.33, 0.14], [0.46, 0.2], [0.52, 0.36]] }, { c: "lemon", line: [[-0.36, 0], [-0.06, -0.45], [0.06, -0.45], [0.36, 0]], soft: false }],
  // A heart with a ring round it, like a planet.
  planet: [{ c: "pink", line: heartOutline(0.36), closed: true }, { c: "aqua", line: Array.from({ length: 23 }, (_, i) => { const a = lerp(-0.86, 1.86, i / 22) * Math.PI, x = 0.58 * Math.cos(a), y = 0.15 * Math.sin(a), t = 0.42; return [x * Math.cos(t) - y * Math.sin(t), x * Math.sin(t) + y * Math.cos(t)]; }) }],
  // A sleeping unicorn, after the drawing of the idea; its places are those of that picture.
  unicorn: [
    { c: "pink", line: from([[370, 259], [351, 231], [379, 252]], 402, 271, 118), soft: false }, { c: "pink", line: from([[381.5, 253], [384, 246], [388, 242], [392, 247], [393.5, 254]], 402, 271, 118) },
    { c: "pink", line: from([[366, 258], [362, 265], [355, 273], [347, 279], [344.5, 287], [348, 294.5], [355, 297], [361, 295], [367, 291], [376, 291], [383, 289], [387, 283.5]], 402, 271, 118) }, { c: "pink", line: from([[384.5, 292], [383, 300], [379, 309]], 402, 271, 118) },
    { c: "lemon", line: from([[398, 246.5], [408, 244], [421, 246], [433, 254], [441, 266], [447, 276], [456, 282], [460.5, 291], [458.5, 301], [450, 307.5], [440, 306]], 402, 271, 118) }, { c: "aqua", line: from([[399, 252], [412, 253.5], [423, 260], [430, 271], [435, 283], [441, 292], [449, 295], [453, 289]], 402, 271, 118) },
    { c: "aqua", line: from([[400, 258.5], [411, 261], [419, 269], [424, 281], [430, 293], [439, 299.5], [447, 300.5]], 402, 271, 118) }, { c: "peach", line: from([[398.5, 265], [405, 271], [408, 281], [412, 291], [419, 299], [427, 302]], 402, 271, 118) },
    { c: "white", line: from([[366, 268], [370, 272.5], [376, 273], [381, 269]], 402, 271, 118), r: 0.62, glow: 0.6 }, ...[[[368, 271], [365.5, 274]], [[373, 273.5], [372.5, 277]], [[378.5, 271.5], [381, 274.5]]].map((l) => ({ c: "white", line: from(l, 402, 271, 118), r: 0.5, glow: 0 })),
  ],
  bow: ["pink", "lemon", "aqua"].map((c, i) => ({ c, line: Array.from({ length: 13 }, (_, k) => { const a = lerp(Math.PI * 0.93, Math.PI * 0.07, k / 12), r = 0.5 - 0.1 * i; return [r * Math.cos(a), 0.62 * r * Math.sin(a) - 0.14]; }), glow: 0.8 })), // a flat rainbow under the unicorn
  rainbow: ["pink", "peach", "lemon", "aqua"].map((c, i) => ({ c, line: Array.from({ length: 13 }, (_, k) => { const a = lerp(Math.PI * 0.95, Math.PI * 0.05, k / 12), r = 0.5 - 0.085 * i; return [r * Math.cos(a), r * Math.sin(a) - 0.2]; }), glow: 0.7 })),
};

// ---- gummy sweets
const SWEET = { heart: ["#d8005c", "#ff2f86"], pink: ["#f0308c", "#ff7dbb"], star: ["#f59a00", "#ffd021"], mint: ["#00b48c", "#3ff0c0"], lilac: ["#7a35ea", "#b27dff"], cloud: ["#e59be0", "#fff4fd"], wing: ["#d58cf0", "#fff6ff"], pearl: ["#e6cdf4", "#ffffff"] };
const PLUM = ink("#6b2f7a"), CHEEK = ink("#ff5c9e"), INKY = ink("#4a1f5c"), BLUSH = { heart: ink("#ffb9dc"), star: ink("#ff7f9f"), cloud: ink("#ff8fc0") };
/**
 * Little faces printed in real letters, as people type them: "joy" is > ᵕ < (squeezed with joy), "dots" is •⩊• (a mouth like a w).
 * The letters are cut into the front of the sweet like an inlay: letters and sweet share the points along their edges. The game moves loose
 * small pieces as stiff crumbs of their own (fitWeights in snow360ClothesFit.js), so letters that only lie on top would sink in when a friend bends.
 */
const LETTERS = JSON.parse(fs.readFileSync(new URL("../../art/wardrobe_prints/neon-daydream/emoji_letters.json", import.meta.url), "utf8"));
const FACES = { at: { heart: [0.4, 0.13], star: [0.31, 0.03], cloud: [0.43, 0.02] }, size: { heart: 1.1, star: 0.86, cloud: 1.16 } };
/** The outlines of a letter: its middle at x, y; big = its size. */
function letter(name, x, y, big) {
  const lines = LETTERS[name], all = lines.flat(), mid = [0, 1].map((k) => (Math.min(...all.map((p) => p[k])) + Math.max(...all.map((p) => p[k]))) / 2);
  return lines.map((line) => slim(line.map(([a, b]) => [x + (a - mid[0]) * big, y + (b - mid[1]) * big]), 0.00012));
}
/** A closed line without the points that it does not need. */
function slim(line, error) {
  const far = (p, a, b) => { const x = b[0] - a[0], y = b[1] - a[1], k = clamp(((p[0] - a[0]) * x + (p[1] - a[1]) * y) / (x * x + y * y || 1)); return Math.hypot(p[0] - a[0] - k * x, p[1] - a[1] - k * y); };
  const part = (l) => { let most = error, at = 0; for (let i = 1; i < l.length - 1; i++) { const d = far(l[i], l[0], l.at(-1)); if (d > most) { most = d; at = i; } } return at ? [...part(l.slice(0, at + 1)).slice(0, -1), ...part(l.slice(at))] : [l[0], l.at(-1)]; };
  const half = line.reduce((best, p, i) => (Math.hypot(p[0] - line[0][0], p[1] - line[0][1]) > Math.hypot(line[best][0] - line[0][0], line[best][1] - line[0][1]) ? i : best), 0);
  return [...part(line.slice(0, half + 1)).slice(0, -1), ...part([...line.slice(half), line[0]]).slice(0, -1)];
}
const within = (x, y, line) => { let is = false; for (let i = 0, j = line.length - 1; i < line.length; j = i++) { const [a, b] = line[i], [c, d] = line[j]; if (b > y !== d > y && x < ((c - a) * (y - b)) / (d - b) + a) is = !is; } return is; };
/** Triangles over points (Delaunay, one point after the other). */
function triangles(P) {
  const n = P.length, all = [...P, [-50, -50], [50, -50], [0, 50]], round = (a, b, c) => { const [ax, ay] = all[a], bx = all[b][0] - ax, by = all[b][1] - ay, cx = all[c][0] - ax, cy = all[c][1] - ay, d = 2 * (bx * cy - by * cx), B = bx * bx + by * by, D = cx * cx + cy * cy, x = (cy * B - by * D) / d, y = (bx * D - cx * B) / d; return { t: [a, b, c], x: x + ax, y: y + ay, r: x * x + y * y }; };
  let T = [round(n, n + 1, n + 2)];
  for (let i = 0; i < n; i++) { const [x, y] = all[i], edge = new Map(), stay = []; for (const c of T) { if ((x - c.x) ** 2 + (y - c.y) ** 2 >= c.r) { stay.push(c); continue; } const [p, q, s] = c.t; for (const [e, f] of [[p, q], [q, s], [s, p]]) { const back = `${f},${e}`; if (edge.has(back)) edge.delete(back); else edge.set(`${e},${f}`, [e, f]); } } for (const [e, f] of edge.values()) stay.push(round(e, f, i)); T = stay; }
  return T.map((c) => c.t).filter((c) => c.every((i) => i < n));
}
/** The sweet `s` (a cushion with this outline) with a face cut into its front: `s` loses the letters, they come back as shapes of their own. */
export function inlay(s, outline, kind, look, r, high, { up = 0, around, rings }) {
  const [w, own] = FACES.at[kind], k = FACES.size[kind], y0 = own + up, signs = [], put = (name, x, y, big, colour = INKY) => { for (const line of letter(name, x * r, y * r, big * k * r)) signs.push({ line, colour }); };
  if (look === "joy") { put(">", -w, y0, 0.74); put("<", w, y0, 0.74); put("ᵕ", 0, y0 - 0.05 * k, 1.25); }
  else { put("•", -w, y0, 0.78); put("•", w, y0, 0.78); put("⩊", 0, y0 - 0.06 * k, 0.82); }
  for (const m of [1, -1]) put("˶", m * (w + 0.2 * k), y0 - 0.17 * k, 0.8, BLUSH[kind]);
  // How high the sweet is at a place: like cushion(), with its rim measured finely.
  const rim = Array.from({ length: 1440 }, (_, i) => { const [x, y] = outline(i / 1440); return [Math.atan2(y, x), Math.hypot(x, y)]; }).sort((a, b) => a[0] - b[0]);
  const wide = (a) => { let lo = 0, hi = rim.length - 1; if (a <= rim[0][0] || a >= rim[hi][0]) return rim[0][1]; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (rim[m][0] <= a) lo = m; else hi = m; } return lerp(rim[lo][1], rim[hi][1], (a - rim[lo][0]) / (rim[hi][0] - rim[lo][0] || 1)); };
  const share = (x, y) => Math.hypot(x, y) / wide(Math.atan2(y, x)), z = (x, y) => high * Math.max(0, 1 - Math.min(1, share(x, y)) ** 2.3) ** (1 / 2.3);
  const outer = rings > 10 ? 3 : 2, P = s.g.attributes.position, N = s.g.attributes.normal, border = Array.from({ length: around }, (_, i) => { const q = 1 + i * rings + (rings - outer); return [P.getX(q), P.getY(q), P.getZ(q), q]; }); // the outer rings stay as they are
  const step = r > 0.07 ? 0.0088 : 0.0062, near = (x, y, line, d) => line.some(([a, b], i) => { const [c, e] = line[(i + 1) % line.length], u = c - a, v = e - b, q = clamp(((x - a) * u + (y - b) * v) / (u * u + v * v || 1)); return Math.hypot(x - a - q * u, y - b - q * v) < d; }), ring = border.map(([x, y]) => [x, y]);
  for (const { line } of signs) for (const [x, y] of line) if (!within(x, y, ring)) throw new Error(`A letter of the face (${kind}, ${look}) lies outside the sweet`);
  const pts = ring.slice(), lines = signs.map(({ line }) => line.map((q) => pts.push(q) - 1));
  const free = (x, y, edge) => within(x, y, ring) && !near(x, y, ring, step * edge) && !signs.some(({ line }) => near(x, y, line, step * 0.38));
  if (kind === "heart") for (let y = -1.2 * r; y < 1.2 * r; y += step * 0.55) if (free(0, y, 0.2)) pts.push([0, y]); // the fold down its middle
  const fold = kind === "heart" ? step * 0.5 : 0;
  for (let j = -40; j <= 40; j++) for (let i = -40; i <= 40; i++) { const x = (i + (j & 1 ? 0.5 : 0)) * step, y = j * step * 0.866; if (Math.abs(x) >= fold && free(x, y, 0.5)) pts.push([x, y]); }
  let T; for (let tries = 0; ; tries++) { // every edge of a letter has to be an edge of the triangles: one that is not gets a point in its middle
    T = triangles(pts); const has = new Set(T.flatMap(([a, b, c]) => [[a, b], [b, c], [c, a]].map(([e, f]) => (e < f ? `${e},${f}` : `${f},${e}`)))); let missing = 0;
    for (const l of lines) for (let i = l.length - 1; i >= 0; i--) { const e = l[i], f = l[(i + 1) % l.length]; if (has.has(e < f ? `${e},${f}` : `${f},${e}`)) continue; missing++; l.splice(i + 1, 0, pts.push([(pts[e][0] + pts[f][0]) / 2, (pts[e][1] + pts[f][1]) / 2]) - 1); }
    if (!missing) { for (let i = 0; i < around; i++) { const f = (i + 1) % around; if (!has.has(i < f ? `${i},${f}` : `${f},${i}`)) throw new Error("The middle of the sweet does not meet its edge"); } break; } if (tries > 12) throw new Error("The letters could not be cut out");
  }
  const loops = lines.map((l) => l.map((i) => pts[i])), slope = (x, y) => { const e = 0.0022; return V(-(z(x + e, y) - z(x - e, y)) / (2 * e), -(z(x, y + e) - z(x, y - e)) / (2 * e), 1).normalize(); };
  const make = (list, colour) => { const at = new Map(), pos = [], nor = [], index = []; for (const tri of list) for (const i of tri) { if (!at.has(i)) { at.set(i, at.size); const [x, y] = pts[i], b = i < around ? border[i] : null, n = b ? V(N.getX(b[3]), N.getY(b[3]), N.getZ(b[3])) : slope(x, y); pos.push(x, y, b ? b[2] : z(x, y)); nor.push(n.x, n.y, n.z); } index.push(at.get(i)); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(index); const flat = Float32Array.from({ length: (pos.length / 3) * 2 }, (_, i) => pos[3 * (i >> 1) + (i % 2)]); return { g, uv: flat, pat: flat.slice(), ...(colour && { tint: () => colour }) }; };
  const groups = signs.map(() => []), rest = []; for (const [a, b, c] of T) { const x = (pts[a][0] + pts[b][0] + pts[c][0]) / 3, y = (pts[a][1] + pts[b][1] + pts[c][1]) / 3; if (!within(x, y, ring)) continue; const k_ = loops.findIndex((l) => within(x, y, l)), u = (pts[b][0] - pts[a][0]) * (pts[c][1] - pts[a][1]) - (pts[c][0] - pts[a][0]) * (pts[b][1] - pts[a][1]); (k_ < 0 ? rest : groups[k_]).push(u > 0 ? [a, b, c] : [a, c, b]); }
  // The old front without its middle, and the new middle in its place.
  const inner = (q) => q === 0 || (q <= (around + 1) * rings && (q - 1) % rings <= rings - outer), old = s.g.index.array, keep = []; for (let i = 0; i < old.length; i += 3) if (![old[i], old[i + 1], old[i + 2]].every(inner)) keep.push(old[i], old[i + 1], old[i + 2]);
  const middle = make(rest), first = P.count, join = (a, b) => { const c = new Float32Array(a.length + b.length); c.set(a); c.set(b, a.length); return c; }, g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(join(P.array, middle.g.attributes.position.array), 3)); g.setAttribute("normal", new THREE.BufferAttribute(join(N.array, middle.g.attributes.normal.array), 3)); g.setIndex([...keep, ...[...middle.g.index.array].map((i) => i + first)]);
  s.g = g; s.uv = join(s.uv, middle.uv); s.pat = join(s.pat, middle.pat); return groups.map((l, i) => make(l, signs[i].colour)).filter((q) => q.g.index.count);
}
/** One sweet in a frame that looks out of the surface: kind heart, star or cloud; colour a name in SWEET; face: with a smile, or "joy" or "dots" for a face like a text emoji (up: how much higher it sits). */
export function gummy(kind, r, high, frame, { colour = kind, face = false, up = 0, around = !face ? 40 : r > 0.07 ? 90 : 56, rings = !face ? 4 : r > 0.07 ? 13 : 7 } = {}) {
  const outline = { heart: heartOutline, star: (x) => starOutline(x, 0.62, 0.24), cloud: cloudOutline, ball: (x) => (t) => [x * Math.cos(t * TAU), x * Math.sin(t * TAU)], arm: (x) => (t) => { const a = t * TAU, c = Math.cos(a), n = Math.sin(a); return [x * Math.sign(c) * Math.abs(c) ** 0.7, x * 0.42 * n * (1 + 0.22 * c)]; }, wing: (x) => (t) => { const a = t * TAU, c = Math.cos(a); return [x * (0.5 + 0.5 * c), x * 0.21 * Math.sin(a) * (1 + 0.35 * c)]; } }[kind](r), s = cushion(outline, high, { around, rings, back: 0.35 }), inv = frame.clone().invert(), [deep, pale] = SWEET[colour].map(ink), lift = s.z, cut = typeof face === "string" ? inlay(s, outline, kind, face, r, high, { up, around, rings }) : [], out = { sweet: moved(s, frame), face: cut.map((f) => moved(f, frame)) };
  s.tint = (p) => { const q = p.clone().applyMatrix4(inv); return mix(deep, pale, smooth(0.05, 0.98, q.z / high) * (0.72 + 0.28 * smooth(-0.6 * r, 0.7 * r, q.y))); };
  s.keep = Boolean(face); // the ground of a face keeps all its points
  if (face && !cut.length) { // closed, happy eyes, a smile and two cheeks
    const w = kind === "star" ? 0.24 : kind === "cloud" ? 0.36 : 0.3, y0 = kind === "cloud" ? 0.02 : kind === "star" ? 0.08 : 0.14, thin = r * 0.036, line = (list) => { const t = tube(list.map(([x, y]) => [x * r, y * r, lift(x * r, y * r) + thin * 0.5]), { a: thin, b: thin, seg: 10, round: 6 }); t.tint = () => PLUM; out.face.push(moved(t, frame)); };
    for (const m of [1, -1]) { line([[-0.1, 0], [-0.05, 0.075], [0.05, 0.075], [0.1, 0]].map(([x, y]) => [m * w + x, y0 + y])); const c = cushion((t) => [r * 0.085 * Math.cos(t * TAU), r * 0.06 * Math.sin(t * TAU)], r * 0.03, { around: 14, rings: 2, back: 0.2 }), x = m * (w + 0.16) * r, y = (y0 - 0.13) * r; c.tint = () => CHEEK; out.face.push(moved(c, frame.clone().multiply(new THREE.Matrix4().makeTranslation(x, y, lift(x, y))))); }
    line([[-0.1, 0], [-0.045, -0.07], [0.045, -0.07], [0.1, 0]].map(([x, y]) => [x, y0 - 0.12 + y]));
  }
  return out;
}
/** Lays a flat thing (x to the right, y up, z out) on a surface on(x, y, off), so that it bends with it. Its colours stay where they were. */
export function laidOn(on, s, { at = [0, 0], turn = 0, off = 0 } = {}) {
  const P = s.g.attributes.position, N = s.g.attributes.normal, c = Math.cos(turn), k = Math.sin(turn), e = 0.003, known = s.tint && Array.from({ length: P.count }, (_, i) => s.tint(V(P.getX(i), P.getY(i), P.getZ(i)), s.pat[2 * i], s.pat[2 * i + 1])), put = (x, y, z) => on(at[0] + c * x - k * y, at[1] + k * x + c * y, off + z);
  for (let i = 0; i < P.count; i++) { const [x, y, z] = [P.getX(i), P.getY(i), P.getZ(i)], q = put(x, y, z), a = put(x + e, y, z).p.sub(q.p).divideScalar(e), b = put(x, y + e, z).p.sub(q.p).divideScalar(e), n = a.multiplyScalar(N.getX(i)).addScaledVector(b, N.getY(i)).addScaledVector(q.n, N.getZ(i)).normalize(); P.setXYZ(i, q.p.x, q.p.y, q.p.z); N.setXYZ(i, n.x, n.y, n.z); }
  if (known) { s.pat = Float32Array.from({ length: 2 * P.count }, (_, i) => (i % 2 ? 0 : i / 2)); s.tint = (p, i) => known[Math.round(i)]; }
  return s;
}
/** One sweet that bends with the surface: { sweet, face }. */
export function sweetOn(on, kind, r, high, { at, turn, off, ...o } = {}) { const g = gummy(kind, r, high, new THREE.Matrix4(), o); return { sweet: laidOn(on, g.sweet, { at, turn, off }), face: g.face.map((f) => laidOn(on, f, { at, turn, off })) }; }
/** A field of light with an outline (places like those of a sign), for a sign that is filled. */
export function field_(on, line, colour, size, { at = [0, 0], off = 0.0018, strong = 0.5 } = {}) {
  const L = line.map(([x, y]) => [at[0] + x * size, at[1] + y * size]), n = L.length, C = L.reduce((a, [x, y]) => [a[0] + x / n, a[1] + y / n], [0, 0]), q = sheet((u, v) => { const [x, y] = L[Math.round(u * n) % n]; return on(lerp(C[0], x, v), lerp(C[1], y, v), off).p; }, n, 3);
  for (let i = 0; i < q.uv.length; i += 2) { q.uv[i] = field(colour); q.uv[i + 1] = strong; } return outward(q, on(C[0], C[1], -0.3).p);
}
/** The same as a pool of neon light in one colour: strong next to its edge, fainter in the middle. */
export function litField(on, line, colour, size, { at = [0, 0], strong = 0.6, faint = 0.4 } = {}) { const q = field_(on, line, colour, size, { at, off: 0.003, strong }), c = ink(LIT[colour]); for (let i = 0; i < q.uv.length; i += 2) { q.uv[i] = 0.5; q.uv[i + 1] = lerp(faint, strong, q.pat[i + 1]); } q.tint = () => c; return q; }
/** A frame on a surface for one of them: x to the right, y up, z out. */
export const frameOn = (on, x, y, off, turn = 0, up = [0, 1, 0]) => { const q = on(x, y, off); return standing(q.p, q.n, { turn, up }); };
