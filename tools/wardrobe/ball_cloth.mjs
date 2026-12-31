// Balls for playing: a comic basketball, a football with golden stars and a fluffy tennis ball. Colour, seams and bumps are worked out for every spot of the ball
// itself, so nothing is stretched at its poles. Used by pop_girl.mjs.
import sharp from "sharp"; // comes with Next.js
import { TAU, clamp, lerp } from "./outfit_kit.mjs";
import { luck } from "./prism_shapes.mjs";
import { THREE, V, heartOutline, ink, mix, smooth, starOutline } from "./soft_shapes.mjs";

const encode = (x) => { const v = clamp(x); return Math.round(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055)); };
/** The spot of a ball that lies at (u, v) of its picture, v from the top. */
const spot = (u, v) => V(-Math.cos(u * TAU) * Math.sin(v * Math.PI), Math.cos(v * Math.PI), Math.sin(u * TAU) * Math.sin(v * Math.PI));
/** How far a point lies outside (or, below 0, inside) of a closed line. */
function beyond(line, x, y) {
  let near = Infinity, inside = false;
  for (let i = 0, j = line.length - 1; i < line.length; j = i++) {
    const [ax, ay] = line[i], [bx, by] = line[j], ex = bx - ax, ey = by - ay, t = clamp(((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey || 1)); near = Math.min(near, Math.hypot(x - ax - t * ex, y - ay - t * ey));
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
  }
  return inside ? -near : near;
}
/** Small round bumps, spread evenly in no order: how far it is to the next one, in shares of their distance. */
function grain(p, n) {
  const X = p.x * n, Y = p.y * n, Z = p.z * n, x0 = Math.floor(X), y0 = Math.floor(Y), z0 = Math.floor(Z); let best = 9, who = 0;
  for (let x = x0 - 1; x <= x0 + 1; x++) for (let y = y0 - 1; y <= y0 + 1; y++) for (let z = z0 - 1; z <= z0 + 1; z++) { const id = (x + 512) * 1048576 + (y + 512) * 1024 + z + 512, d = Math.hypot(x + 0.2 + 0.6 * luck(id, 1) - X, y + 0.2 + 0.6 * luck(id, 2) - Y, z + 0.2 + 0.6 * luck(id, 3) - Z); if (d < best) { best = d; who = id; } }
  return [best, who];
}
/** Points spread evenly over a ball. */
const spread = (n) => Array.from({ length: n }, (_, i) => { const y = 1 - (2 * i + 1) / n, r = Math.sqrt(1 - y * y), a = i * Math.PI * (3 - Math.sqrt(5)); return V(r * Math.cos(a), y, r * Math.sin(a)); });
const closed = (f, n) => Array.from({ length: n }, (_, i) => f(i / n));

/** The white line that winds round a tennis ball, and how far a spot of the ball is from it. */
const WINDS = Array.from({ length: 360 }, (_, i) => { const t = (i / 360) * TAU; return V(0.75 * Math.cos(t) + 0.25 * Math.cos(3 * t), 0.75 * Math.sin(t) - 0.25 * Math.sin(3 * t), 0.866 * Math.sin(2 * t)).normalize(); });
const tennisFar = (p) => { let far = 9; for (const q of WINDS) { const e = (q.x - p.x) ** 2 + (q.y - p.y) ** 2 + (q.z - p.z) ** 2; if (e < far) far = e; } return Math.sqrt(far); };
/** What each ball is like at the spot p (its front is +z): { c colour, h height on a ball with the radius 0.097, rough, metal }. leather, gold, felt: drawn close-ups from rounds(), heart: a drawn heart from emblem() (small_cloth.mjs) */
export const SPORTS = {
  /** Orange leather with ink-black seams, comic dots and a glossy heart on both sides. */
  basket({ leather, heart: badge } = {}) {
    const line = closed(heartOutline(0.36), 90), dots = spread(560), ORANGE = ink("#ff6400"), DARK = ink("#1c0a14"), DOT = ink("#ec0a50"), RED = ink("#e8001e"), LIGHT = ink("#ff9a14");
    return (p) => {
      const oval = Math.hypot(p.x / 0.76, p.y / 0.9) - 1, d = Math.min(Math.abs(p.x), Math.abs(p.y), 0.78 * Math.abs(oval)), side = Math.abs(p.z), a = Math.acos(clamp(side)), l = Math.hypot(p.x, p.y) || 1, X = (Math.sign(p.z) * p.x * a) / l, Y = (p.y * a) / l;
      const heart = side > 0.6 ? beyond(line, X, Y + 0.03) : 1, seam = heart > 0.08 ? smooth(0.036, 0.02, d) : 0, near = smooth(0.09, 0.03, d);
      let far = 9; for (const q of dots) { const e = (q.x - p.x) ** 2 + (q.y - p.y) ** 2 + (q.z - p.z) ** 2; if (e < far) far = e; } far = Math.sqrt(far);
      const big = lerp(-0.02, 0.076, smooth(0.45, -0.85, p.y + 0.25 * p.x)), dot = smooth(big + 0.008, big - 0.008, far), up = smooth(0.2, 0.95, p.y - 0.3 * p.x), [g] = grain(p, 36);
      let skin = leather ? leather(p, 2.2).light : 1, c = mix(mix(ORANGE, LIGHT, 0.55 * up), DOT, 0.92 * dot * (1 - near)).map((v) => v * skin ** 1.7), h = 0.0007 * (skin - 1) + 0.00085 * smooth(0.62, 0.15, g) - 0.0032 * smooth(0.075, 0.012, d) * (heart > 0.08 ? 1 : 0), rough = lerp(0.5, 0.42, dot);
      c = mix(c, DARK, seam);
      const edge = smooth(0.05, 0.036, heart), full = smooth(0.006, -0.008, heart); if (edge) { c = mix(c, DARK, edge); h = lerp(h, 0.001, edge); rough = lerp(rough, 0.3, edge); }
      if (full) { const shine = smooth(0.026, 0.012, beyond([[-0.2, 0.17], [-0.13, 0.2], [-0.1, 0.17], [-0.17, 0.1], [-0.2, 0.03], [-0.235, 0.08]], X, Y + 0.03)), low = smooth(-0.05, -0.3, Y - 0.5 * X); c = mix(c, badge ? badge(X, Y + 0.03) : mix(mix(RED, ink("#a00020"), 0.6 * low), [1, 1, 1], shine), full); h = 0.001 + 0.0045 * Math.sqrt(clamp(-heart / 0.14)) * full; rough = lerp(rough, 0.16, full); }
      return { c, h, rough, metal: 0 };
    };
  },
  /** A white pearly ball with twelve golden stars, tip to tip, like the ball of a big final. */
  stars({ leather, gold: leaf } = {}) {
    const G = (1 + Math.sqrt(5)) / 2, turn = new THREE.Quaternion().setFromUnitVectors(V(0, 1, G).normalize(), V(0, 0, 1)), tops = [[0, 1, G], [0, 1, -G], [0, -1, G], [0, -1, -G]].flatMap(([x, y, z]) => [V(x, y, z), V(y, z, x), V(z, x, y)]).map((p) => p.normalize().applyQuaternion(turn));
    const next = tops.find((p) => p.z > 0.4 && p.z < 0.5), level = new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), Math.PI / 2 - Math.atan2(next.y, next.x)); for (const p of tops) p.applyQuaternion(level); // one tip up
    const near = tops.map((p) => tops.filter((q) => q !== p && q.dot(p) > 0.4)), frames = tops.map((p, i) => { const y = near[i][0].clone().addScaledVector(p, -near[i][0].dot(p)).normalize(); return [y.clone().cross(p), y]; }); frames[tops.findIndex((p) => p.z > 0.99)] = [V(1, 0, 0), V(0, 1, 0)];
    const star = closed(starOutline(0.47, 0.54, 0.1), 160), GOLD = ink("#f6a400"), PALE = ink("#ffe27a"), DEEP = ink("#c87200"), PEARL = ink("#f7f0ff"), PINK = ink("#ff9fd8"), BLUE = ink("#a9c4ff"), LINE = ink("#b0107c");
    return (p) => {
      let i = 0; for (let k = 1; k < 12; k++) if (tops[k].dot(p) > tops[i].dot(p)) i = k;
      const t = tops[i], a = Math.acos(clamp(t.dot(p), -1, 1)), [fx, fy] = frames[i], x0 = p.dot(fx), y0 = p.dot(fy), l = Math.hypot(x0, y0) || 1, s = beyond(star, (x0 * a) / l, (y0 * a) / l);
      let seam = 1; for (const q of near[i]) { const n = t.clone().cross(q).normalize(); seam = Math.min(seam, Math.abs(n.dot(p)) + (q.dot(p) < 0.4 ? 1 : 0)); } // from tip to tip
      const free = s > 0.02 ? seam : 1, d = Math.min(Math.abs(s - 0.012), free), [g, who] = grain(p, 48), k = luck(who, 5), sweep = 0.5 + 0.5 * Math.sin(3.1 * p.x + 2.3 * p.y + 1.2 * p.z);
      const skin = leather?.(p, 1.8).rgb; let c = mix(PEARL, mix(PINK, BLUE, sweep), 0.34).map((v, q) => v * (skin ? skin[q] ** 0.62 : 1)), h = -0.003 * smooth(0.06, 0.008, d) + 0.0022 * smooth(0.02, 0.2, Math.min(s, seam)), rough = 0.2, metal = 0.05;
      const gold = smooth(0.004, -0.008, s); if (gold) { const cut = leaf ? leaf(p, 2).light : 1; c = mix(c, mix(mix(DEEP, GOLD, smooth(0, 0.4, k)), PALE, smooth(0.72, 1, k)).map((v) => v * lerp(0.86, 1.1, luck(who, 6)) * cut ** 1.2), gold); h = lerp(h, -0.003 * smooth(0.06, 0.008, -s + 0.012) + 0.0035 * Math.sqrt(clamp(-s / 0.2)) + 0.0006 * smooth(0.6, 0.2, g), gold); rough = lerp(rough, 0.3, gold); metal = lerp(metal, 0.5, gold); }
      c = mix(c, LINE, 0.9 * Math.max(smooth(0.024, 0.012, Math.abs(s - 0.012)), smooth(0.017, 0.008, free)));
      return { c, h, rough, metal };
    };
  },
  /** Lime felt with the white line that winds round it. */
  tennis({ felt } = {}) {
    const LIME = ink("#a6dc00"), DEEP = ink("#7cb400"), PALE = ink("#d6f23c");
    return (p) => {
      const far = tennisFar(p), [g, who] = grain(p, 44), k = luck(who, 5), white = smooth(0.085, 0.06, far), hairs = felt ? felt(p, 2).light ** 1.8 : 1;
      return { c: mix(mix(mix(DEEP, LIME, smooth(0, 0.5, k)), PALE, 0.7 * smooth(0.6, 1, k)).map((v) => v * hairs), ink("#fffdf2"), white), h: 0.0012 * smooth(0.7, 0.1, g) * (1 - white) - 0.002 * smooth(0.12, 0.07, far), rough: lerp(0.95, 0.7, white), metal: 0 };
    };
  },
};
/** Short curly hairs all over the tennis ball, each a thin blade, dense enough to make its edge soft; none on the white line. */
export function fuzz(r, at, turn, { count = 5200, long = 0.062, wide = 0.012 } = {}) {
  const pos = [], nor = [], uv = [], index = []; let i = 0;
  for (const p of spread(count)) {
    if (tennisFar(p) < 0.1) continue;
    const n = p.clone().applyQuaternion(turn), side = V(luck(i, 11) - 0.5, luck(i, 12) - 0.5, luck(i, 13) - 0.5).cross(n).normalize(), lean = n.clone().cross(side), L = long * (0.55 + 0.6 * luck(i, 14)), from = pos.length / 3, u = (((Math.atan2(n.z, -n.x) / TAU) % 1) + 1) % 1, v = Math.acos(clamp(n.y, -1, 1)) / Math.PI;
    const spots = [[-0.5, 0, 0], [0.5, 0, 0], [0.1, 0.72, 0.9]].map(([x, up, along]) => n.clone().multiplyScalar(1 - 0.004 + 0.72 * L * up).addScaledVector(side, x * wide).addScaledVector(lean, L * along * 0.9));
    for (const q of spots) { pos.push(...q.multiplyScalar(r).add(at).toArray()); nor.push(n.x, n.y, n.z); uv.push(u, v); }
    index.push(from, from + 1, from + 2); i++;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(index);
  return { g, uv: Float32Array.from(uv), pat: Float32Array.from(uv) };
}

/** The pictures of a ball, turned by `turn`. */
export async function ballArt(sport, turn, { size = 768, more, quality = 82 } = {}) {
  const r = 0.097, W = size, H = size / 2, n = W * H, back = turn.clone().invert(), at = SPORTS[sport](more), h = new Float32Array(n), colour = Buffer.alloc(3 * n), bumps = Buffer.alloc(3 * n), orm = Buffer.alloc(3 * n);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const o = y * W + x, world = spot((x + 0.5) / W, (y + 0.5) / H), q = at(world.applyQuaternion(back)); h[o] = q.h; for (let k = 0; k < 3; k++) colour[3 * o + k] = encode(q.c[k]); orm[3 * o] = Math.round(255 * clamp(1 + 90 * Math.min(0, q.h))); orm[3 * o + 1] = Math.round(255 * q.rough); orm[3 * o + 2] = Math.round(255 * q.metal); }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const o = y * W + x, wide = (TAU * r * Math.max(0.06, Math.sin(((y + 0.5) / H) * Math.PI))) / W, tall = (Math.PI * r) / H, a = -(h[y * W + ((x + 1) % W)] - h[y * W + ((x + W - 1) % W)]) / (2 * wide), b = (h[Math.min(H - 1, y + 1) * W + x] - h[Math.max(0, y - 1) * W + x]) / (2 * tall), l = Math.hypot(a, b, 1);
    [a, b, 1].forEach((v, k) => { bumps[3 * o + k] = Math.round(127.5 * (v / l + 1)); });
  }
  const webp = (d, q, to) => sharp(d, { raw: { width: W, height: H, channels: 3 } }).resize(to, to / 2, { kernel: "lanczos3" }).webp({ effort: 6, quality: q, smartSubsample: true }).toBuffer();
  const [map, normal, o] = await Promise.all([webp(colour, quality, W), webp(bumps, 80, W), webp(orm, 74, W / 2)]);
  return { map, normal, orm: o, unit: 1, size: W };
}
/** The ball itself. */
export function ball(r, at, detail = 56) {
  const q = new THREE.SphereGeometry(r, detail, detail / 2), g = new THREE.BufferGeometry(), n = q.attributes.position.count, uv = new Float32Array(2 * n), U = q.attributes.uv; q.translate(at.x, at.y, at.z);
  g.setAttribute("position", q.attributes.position); g.setAttribute("normal", q.attributes.normal); g.setIndex(q.index); for (let i = 0; i < n; i++) uv.set([U.getX(i), 1 - U.getY(i)], 2 * i);
  return { g, uv, pat: Float32Array.from(uv) };
}
