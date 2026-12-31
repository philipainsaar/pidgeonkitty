/**
 * Dark clothes with painted light (black satin with violet light, silver tendrils, gems, pearls, lace): makes the painted light real.
 * Part of raise_prints.mjs, which calls it for cloths that say `night`. THE COLOURS STAY as painted.
 *
 *   silver   what is painted pale and not violet becomes metal that mirrors a sky (snow360MetalShine.js), round and raised
 *   gems     bright colour inside a silver frame: smooth as glass, and a small lamp
 *   lace     pale violet: raised and matt
 *   satin    everything else: smooth cloth with fine threads and soft folds
 *   light    everything bright and colourful gives light in its own pure colour (part "print" of snow360Neon.js), most of all along painted edges
 *
 * All pictures are 2048 x 2048; heights are in pixels of them.
 */
import { clamp, softened } from "./outfit_kit.mjs";
import { smooth } from "./soft_shapes.mjs";

const S = 2048, N = S * S, soft = (a, r) => softened(a, S, S, r, true);
const plain = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4), shown = (v) => (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);

/**
 * high: how far painted light and shade stand up. round: how far silver, gems and lace are lifted. thread: how clear the threads of the satin are.
 * silver: how much metal there is (0: none). matt: how matt the satin is. gloss: for black hair: how matt it is between the crown (which would mirror the sun as a white patch) and the painted tips. fill: light of the coloured areas. line: light along painted edges. gem: light of the gems.
 * star: light of small bright dots. gleam: how bright the painted highlights of silver and pearls stay. halo: light on the cloth round it. deep: how much of that light falls on black (0: black stays black). hot: how white the brightest painted light is, like the inside of a neon tube. thin: long painted lines (rings of a horn, the border of a bow) as one even thin line of light. lace: how much of the pale violet is lace (0: it is the shine of satin and gives light). from: from this brightness (0 to 1) on the paint gives light. pure: how much white is left out of the light.
 */
export const NIGHT = { high: 1, round: 1.6, thread: 0.3, silver: 1, matt: 0.62, fill: 0.95, line: 1.5, gem: 1.3, star: 0.9, gleam: 0.9, halo: 1.2, deep: 0.12, hot: 0.85, thin: 0, lace: 1, from: [0.3, 0.95], pure: 0.8 };

/** What is where: 0 to 1 for every pixel. */
export function partsOf(rgb, wish) {
  const light = new Float32Array(N), pale = new Float32Array(N), white = new Float32Array(N), full = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const r = rgb[3 * i], g = rgb[3 * i + 1], b = rgb[3 * i + 2], m = Math.max(r, g, b), s = (m - Math.min(r, g, b)) / (m || 1), warm = (r - b) / (m || 1);
    light[i] = 0.35 * m + 0.65 * (0.3 * r + 0.6 * g + 0.1 * b);
    pale[i] = smooth(-0.11, -0.03, warm) * (1 - smooth(0.34, 0.5, s)) * smooth(0.3, 0.5, m); // silver and rose gold
    white[i] = (1 - smooth(-0.11, -0.03, warm)) * (1 - smooth(0.34, 0.48, s)) * smooth(0.42, 0.62, m); // lace
    full[i] = smooth(0.42, 0.62, s) * smooth(0.25, 0.5, m); // full colour
  }
  const near = soft(pale, 1.6), wide = soft(pale, 7), metal = near.map((v, i) => clamp(wish.silver * smooth(0.3, 0.6, v) * smooth(0.02, 0.09, wide[i]))), frame = soft(metal, 9);
  const gem = soft(full.map((v, i) => v * smooth(0.13, 0.26, frame[i]) * (1 - metal[i])), 1.5).map((v) => smooth(0.3, 0.7, v)), lace = soft(white, 1).map((v, i) => wish.lace * smooth(0.2, 0.6, v) * (1 - metal[i]) * (1 - gem[i]));
  return { light, metal, gem, lace, full, silk: soft(white, 1).map((v, i) => smooth(0.2, 0.6, v) * (1 - metal[i]) * (1 - gem[i]) - lace[i]) };
}

/** Bumps, shadow, shine and metal. `hairs`: single hairs instead of threads, `fall`: how they fall (fallOf). */
export function nightOf(rgb, wish, hairs, fall) {
  const parts = partsOf(rgb, wish), { light, metal, gem, lace } = parts, high = new Float32Array(N), rough = new Float32Array(N), open = new Float32Array(N), tame = (v, most) => most * Math.tanh(v / most);
  const steps = [0, 1, 2, 5, 11, 24].map((r) => (r ? soft(light, r) : light)); // painted light is no height: only its small and middle sizes count, and strong contrast counts less
  [[1.4, 0.08], [3, 0.1], [6, 0.1], [10, 0.1], [11, 0.09]].forEach(([w, most], q) => { if (hairs && !q) return; for (let i = 0; i < N; i++) high[i] += wish.high * w * tame(steps[q][i] - steps[q + 1][i], most); });
  if (wish.round) {
    const rings = [metal, gem, lace].map((a) => [2, 4.5].map((r) => soft(a, r)));
    for (let i = 0; i < N; i++) high[i] += wish.round * (1.7 * rings[0][0][i] + 2.6 * rings[0][1][i] + 1.2 * rings[1][0][i] + 3 * rings[1][1][i] + 0.9 * rings[2][0][i] + 1.1 * rings[2][1][i]);
  }
  if (hairs) for (let i = 0; i < N; i++) high[i] += wish.strands * 0.4 * hairs[i];
  else if (wish.thread) for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { // satin: long floating threads that lie side by side, each row a little further
    const i = y * S + x, k = (1 - metal[i]) * (1 - gem[i]) * (1 - 0.7 * lace[i]); if (k < 0.02) continue;
    const row = Math.floor(y / 3), a = ((y % 3) + 0.5) / 3, b = (((x + row * 7) % 19) + 0.5) / 19; high[i] += wish.thread * k * (Math.sin(Math.PI * a) ** 0.7 * (0.55 + 0.45 * Math.sin(Math.PI * b) ** 0.5) - 0.5);
  }
  for (const r of [2, 5, 12]) { const s = soft(high, r); for (let i = 0; i < N; i++) open[i] += Math.max(0, s[i] - high[i]) / (1.6 * r); }
  for (let i = 0; i < N; i++) {
    open[i] = clamp(Math.max(0.6, Math.exp(-0.6 * open[i])) + 0.06);
    const down = fall && wish.gloss ? smooth(0.1, 0.2, fall.down[i]) * (1 - smooth(0.36, 0.5, fall.down[i])) : 0, cloth = hairs ? clamp(wish.matt * (1 - down) + (wish.gloss || 0) * down - 0.07 * hairs[i], 0.3, 0.95) : wish.matt + 0.3 * lace[i]; rough[i] = cloth * (1 - metal[i]) * (1 - gem[i]) + 0.27 * metal[i] + 0.2 * gem[i] * (1 - metal[i]);
  }
  return { ...parts, high, open, rough };
}

/** Long painted lines, 0 to 1: a line counts when the paint is brighter along at least 40 pixels in one way than beside it. Where the paint grows weak the line goes on. */
function linesOf(light) {
  const H = S / 2, half = new Float32Array(H * H), ridge = new Float32Array(H * H), a = soft(light, 1.6), b = soft(light, 7), long = new Float32Array(H * H), out = new Float32Array(N), reach = 14, ways = 16;
  for (let y = 0; y < H; y++) for (let x = 0; x < H; x++) { const i = 2 * y * S + 2 * x; half[y * H + x] = a[i] - b[i]; }
  for (let i = 0; i < H * H; i++) ridge[i] = smooth(0.004, 0.03, half[i]) - 0.6 * smooth(0.004, 0.03, -half[i]);
  for (let w = 0; w < ways; w++) { const t = (Math.PI * w) / ways, step = Array.from({ length: 2 * reach + 1 }, (_, k) => [Math.round(1.5 * (k - reach) * Math.cos(t)), Math.round(1.5 * (k - reach) * Math.sin(t))]); for (let y = 0; y < H; y++) for (let x = 0; x < H; x++) { if (half[y * H + x] <= 0) continue; let v = 0; for (const [q, r] of step) v += ridge[((y + r + H) % H) * H + ((x + q + H) % H)]; v /= step.length; if (v > long[y * H + x]) long[y * H + x] = v; } }
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) out[y * S + x] = smooth(0.55, 0.85, long[(y >> 1) * H + (x >> 1)]) * smooth(0.002, 0.014, a[y * S + x] - b[y * S + x]);
  return soft(out, 0.8);
}

/** The light the cloth gives, 0 to 1, as painted (sRGB). */
export function lampsOf(rgb, { light, metal, gem, lace, full, silk }, wish) {
  const own = [0, 1, 2].map(() => new Float32Array(N)), near = soft(light, 1), wide = soft(light, 6), far = soft(light, 3), out = new Float32Array(3 * N), pale = new Float32Array(N), colour = soft(full, 9), long = wish.thin ? linesOf(light) : null;
  for (let i = 0; i < N; i++) {
    const c = [0, 1, 2].map((q) => plain(rgb[3 * i + q])), hot = smooth(0.5, 0.85, light[i]) * smooth(0.12, 0.4, colour[i]) * (1 - lace[i]), low = wish.pure * (1 - wish.hot * hot) * Math.min(...c), top = Math.max(...c.map((v) => v - low), 0.002), m = Math.max(rgb[3 * i], rgb[3 * i + 1], rgb[3 * i + 2]), s = 1 - Math.min(...c) / Math.max(...c, 0.002);
    const bright = smooth(...wish.from, m) * Math.max(hot, smooth(0.25, 0.6, s)) * (1 - metal[i]) * (1 - 0.75 * lace[i]), rim = smooth(0.015, 0.09, near[i] - wide[i]) * (1 - metal[i]) * (1 - 0.6 * lace[i]) * smooth(0.3, 0.6, m), dot = wish.star * smooth(0.1, 0.3, light[i] - far[i]) * (1 - metal[i]) * (1 - lace[i]);
    const k = wish.fill * bright ** 2 + wish.line * rim * (0.35 + 0.65 * bright) + wish.gem * gem[i] * (0.25 + 0.75 * bright), white = 0.35 * wish.line * rim * smooth(0.75, 1, m) + dot + 0.35 * wish.gem * gem[i] * smooth(0.8, 1, m);
    c.forEach((v, q) => { own[q][i] = (k * (v - low)) / top + 0.8 * white * [0.9, 0.75, 1][q]; }); if (long) { const v = wish.thin * long[i] * (1 - metal[i]); own[0][i] += 0.62 * v; own[1][i] += 0.2 * v; own[2][i] += v; } pale[i] = wish.gleam * Math.max(metal[i], 0.8 * silk[i]) * smooth(0.5, 0.9, m);
  }
  const close = own.map((a) => soft(a, 7)), round = own.map((a) => soft(a, 26));
  for (let i = 0; i < N; i++) for (let q = 0; q < 3; q++) out[3 * i + q] = shown(clamp((1 - 0.6 * metal[i]) * (own[q][i] + wish.halo * (wish.deep + (1 - wish.deep) * clamp(1.6 * light[i])) * (0.22 * close[q][i] + 0.4 * round[q][i])) + pale[i] * plain(rgb[3 * i + q])));
  return out;
}

/** Which way hair falls over the shape: from the crown outwards and down. For every pixel of the picture the doubled angle (cos, sin) of that way, 0 where nothing is; down: how far below the crown (0 to 1); fine: 1 where the picture is sharp enough for single hairs. */
export function fallOf(f, material) {
  const cos = new Float32Array(N), sin = new Float32Array(N), down = new Float32Array(N).fill(-1), fine = new Float32Array(N), scale = [];
  for (const mesh of f.g.meshes) for (const q of mesh.primitives) {
    if (q.material !== material) continue;
    const a = f.g.accessors[q.attributes.POSITION], raw = f.acc(q.attributes.POSITION), wide = raw.length / a.count, uv = f.acc(q.attributes.TEXCOORD_0), at = f.acc(q.indices); let top = -9, low = 9; for (let i = 0; i < a.count; i++) { top = Math.max(top, raw[wide * i + 1]); low = Math.min(low, raw[wide * i + 1]); }
    let cx = 0, cz = 0, n = 0; for (let i = 0; i < a.count; i++) if (raw[wide * i + 1] > top - 0.06 * (top - low)) { cx += raw[wide * i]; cz += raw[wide * i + 2]; n++; } const crown = [cx / n, top + 0.02 * (top - low), cz / n];
    for (let t = 0; t < at.length; t += 3) {
      const p = [0, 1, 2].map((k) => [0, 1, 2].map((c) => raw[wide * at[t + k] + c])), u = [0, 1, 2].map((k) => [uv[2 * at[t + k]] * S, uv[2 * at[t + k] + 1] * S]), sub = (x, y) => x.map((v, k) => v - y[k]), dot = (x, y) => x.reduce((v, w, k) => v + w * y[k], 0);
      const e1 = sub(p[1], p[0]), e2 = sub(p[2], p[0]), d = sub(p[0], crown), g11 = dot(e1, e1), g12 = dot(e1, e2), g22 = dot(e2, e2), det = g11 * g22 - g12 * g12; if (det < 1e-14) continue;
      const x = (g22 * dot(d, e1) - g12 * dot(d, e2)) / det, y = (g11 * dot(d, e2) - g12 * dot(d, e1)) / det, du = x * (u[1][0] - u[0][0]) + y * (u[2][0] - u[0][0]), dv = x * (u[1][1] - u[0][1]) + y * (u[2][1] - u[0][1]), way = 2 * Math.atan2(dv, du), area = (u[1][0] - u[0][0]) * (u[2][1] - u[0][1]) - (u[1][1] - u[0][1]) * (u[2][0] - u[0][0]); if (!area) continue; const sharp = Math.sqrt(Math.abs(area)) / det ** 0.25; scale.push([sharp, Math.sqrt(det)]);
      const x0 = Math.floor(Math.min(...u.map((v) => v[0]))), x1 = Math.ceil(Math.max(...u.map((v) => v[0]))), y0 = Math.floor(Math.min(...u.map((v) => v[1]))), y1 = Math.ceil(Math.max(...u.map((v) => v[1]))); if (x1 - x0 > S || y1 - y0 > S) continue;
      for (let py = y0; py <= y1; py++) for (let px = x0; px <= x1; px++) {
        const k = [0, 1, 2].map((e) => { const s = u[(e + 1) % 3], z = u[(e + 2) % 3]; return ((z[0] - s[0]) * (py + 0.5 - s[1]) - (z[1] - s[1]) * (px + 0.5 - s[0])) / area; }); if (Math.min(...k) < -0.02 - 1.2 / Math.sqrt(Math.abs(area))) continue;
        const i = (((py % S) + S) % S) * S + (((px % S) + S) % S); cos[i] = Math.cos(way); sin[i] = Math.sin(way); fine[i] = sharp; down[i] = clamp((top - k.reduce((v, w, e) => v + w * p[e][1], 0)) / (top - low));
      }
    }
  }
  // Where the picture is stretched wide over the shape a single hair would be as wide as a lock: there is none.
  scale.sort((a, b) => a[0] - b[0]); let half = scale.reduce((v, [, a]) => v + a, 0) / 2, usual = 1; for (const [v, a] of scale) if ((half -= a) <= 0) { usual = v; break; }
  return { cos, sin, down, fine: soft(fine.map((v) => smooth(0.6, 1, v / usual)), 2) };
}
