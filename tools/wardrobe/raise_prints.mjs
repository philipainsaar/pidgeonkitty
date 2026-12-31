/**
 * Raises the prints of an older outfit: roses, bows, lace, pearls and strands of hair stand up and shine as they would on real cloth
 * (components/snow360ClothRelief.js). THE LOOK STAYS: shape, fit, movement and the colour pictures are those of the older file. In the colours
 * only what was broken is mended (black dashes and bars in the lace), and hair gets fine single strands along its painted locks.
 *
 *   node tools/wardrobe/raise_prints.mjs <ids or all> --out <folder> [--from <folder>]
 *
 * --from: the older files (kept in art/character/control_rig/originals/new-cloth). Reads and writes <id>.glb. For clothes that already have bumps use full_fabrics.mjs.
 * All heights are in pixels of a picture of 2048 x 2048. One thing is mended in the shape: where a band pokes through the lace in front of it, its points go behind the lace (tuck).
 */
import "../character/control_rig/quiet.mjs";
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp"; // comes with Next.js
import * as THREE from "three";
import { MeshBVH } from "three-mesh-bvh";
import { REPO, openGlb } from "../character/control_rig/glb.mjs";
import { clamp, softened } from "./outfit_kit.mjs";
import { smooth } from "./soft_shapes.mjs";
import { NIGHT, fallOf, lampsOf, nightOf } from "./raise_night.mjs"; // dark clothes with painted light
import { SATIN as RIBBON, satinOf, tieBows } from "./raise_satin.mjs"; // bows of smooth satin with open loops
import { ROSES, blossoms, paintBlossoms, paintRoses } from "./rose_cloth.mjs"; // the skirt with stitched roses, lace and pearls after a Codex picture

/**
 * high: how far painted light and shade stand up, from single threads to whole petals. puffy: how far roses, leaves and lace are lifted off the ground.
 * strands: how strong the single hairs are (0: no hair). bumps, shade, size: how large the pictures are. rough: how matt the ground is. light, shine: for the lamp of snow360ClothRelief.js.
 * thread: how clear the fine threads of the ground are. cast: how dark the shadow beside raised roses, bows and lace is.
 * petals: how much calmer the wide folds inside roses and leaves are. silk: how much more matt roses and leaves are than the ground.
 * glow: how bright roses, pearls and lace shine by themselves (0: not at all). halo: how strong their light lies on the cloth round them. pure: how much white is left out of that light (1: all), so roses glow in a full pink and never turn pale.
 * deep: how much deeper the ground between roses and lace is, so that they stand out from further away. dim: how much of the lamp's white light the roses give up for their own.
 * depth: how much darker the gaps between petals, lace and cloth are painted, ground: how much darker the plain cloth between them. satin: the bows are tied anew with open loops, of plain satin; settings in raise_satin.mjs.
 * neon: neon light (part "print" of snow360Neon.js) in the print: lines of light on petals, roses and bows, pearls as tiny lamps, lace: a soft light of white lace. { strong, line, fill, halo, bows, leaves, pearls, lace }
 * foil: satin whose shine moves with the friend (snow360Foil.js). glitter: tiny sparkles (snow360Glitter.js).
 * twin: { of, to }, a band of two halves: the second gets the mirrored pattern of the first.
 * night: a dark cloth with painted light, its settings are in raise_night.mjs. fall: how much single hairs follow the shape where the paint is plain; thin: how fine they are, reach: how long (in pixels, to both sides), even: how calmly they follow the shape, calm: over how many pixels their shine fades out at edges and folds, tint: the colour of their shine, sharp: from which hairs on they shine.
 * tuck: [band, lace], the pieces of this cloth by size (0: the largest): the band stays behind the lace.
 */
const PRINT = { high: 1.2, puffy: 2.2, depth: 0, ground: 0, strands: 0, thread: 0, cast: 0.2, petals: 0.45, silk: 0.34, size: 2048, bumps: 2048, shade: 1024, rough: 0.48, light: 1.25, shine: 1.2, glow: 0, halo: 1, pure: 0.85, deep: 0, dim: 0, lamp: 1024, quality: 84, bumpQuality: 66 };
const NEON = { strong: 1 }, PALE = { ...NEON, violet: [0.21, 0.31] }, FINE = { ...PALE, fill: 0.12, line: 1.3, halo: 1.3, weave: 0.7 }, SEWN = { ...PALE, fill: 0.065, line: 1.65, halo: 1.1, weave: 0, bows: 0, leaves: 0.05, pearls: 0.6, lace: 0.17 }, // FINE: thin clear lines, less light on the whole area
   SATIN = { shift: 0.12, shine: 0.35 }; // PALE: for bows in a light violet
const DARK = { light: 1.1, shine: 0.1, shade: 512, bumps: 1536, quality: 80, bumpQuality: 62 }; // black stays black: no white lamp on it
const CLOTHS = {
  RoseRibbon_Hair: { high: 0.3, puffy: 0, strands: 0.5, cast: 0, rough: 0.68, shine: 0.08, light: 0.8, glow: 0.55, halo: 0, deep: 0.12, lamp: 512, quality: 86, bumps: 1536 },
  RoseRibbon_Top: { roses: {}, neon: SEWN, depth: 0.2, high: 1, puffy: 1.4, light: 1.05, shine: 0.5, rough: 0.56, bumps: 1536, quality: 75, bumpQuality: 60, shade: 512 }, RoseRibbon_TopBow: { roses: {}, neon: SEWN, foil: SATIN, bumps: 1024, quality: 80, shade: 512 }, RoseRibbon_TopFrills: { roses: {}, neon: SEWN, depth: 0.2, shine: 0.6, rough: 0.55, bumps: 1280, quality: 74, bumpQuality: 57, shade: 512 },
  RoseRibbon_Petticoat: { roses: {}, neon: SEWN, depth: 0.2, shine: 0.45, rough: 0.58, bumps: 1024, shade: 512, quality: 70, tuck: [1, 2] }, RoseRibbon_Skirt: { roses: {}, neon: SEWN, depth: 0.2, shine: 0.45, rough: 0.58, bumps: 1536, quality: 74, shade: 512 }, RoseRibbon_SkirtBows: { neon: PALE, satin: { colour: [0.58, 0.33, 0.85], sheen: 0.75, glow: 0.42, fill: 0.3 }, shine: 0.35, light: 0.85, foil: { shift: 0.08, shine: 0.25 }, bumps: 1280, quality: 82, bumpQuality: 68, shade: 512 }, RoseRibbon_SkirtRoses: { blossoms: {}, neon: PALE, depth: 0, size: 1024, bumps: 1024, shade: 512, lamp: 512, puffy: 0, high: 0.7, shine: 0.5 },
  RoseRibbon_SleeveFrills: { roses: {}, neon: SEWN, depth: 0.2, bumps: 1536 }, RoseRibbon_Sleeves: { roses: {}, neon: SEWN, depth: 0.2, shine: 0.45, rough: 0.58, bumps: 1536 }, RoseRibbon_Leggings: { neon: { ...NEON, weave: 0 }, foil: SATIN }, RoseRibbon_Shoes: { neon: PALE, foil: SATIN, rough: 0.34, high: 1 },
  DemonettePrincess_Hair: { night: { silver: 0, round: 0, matt: 0.86, gloss: 0.46, high: 0.5, fill: 0.5, line: 0.6, gem: 0, star: 0, halo: 0.15, from: [0.5, 1.02] }, strands: 0.6, fall: 0.72, thin: 0.35, reach: 180, even: 16, calm: 22, tint: [0.34, 0.21, 0.45], sharp: -0.15, light: 1, shine: 0.05, bumps: 2048, quality: 84, lamp: 1024, shade: 512 }, DemonettePrincess_HairBows: { night: { matt: 0.7, from: [0.22, 0.85], thin: 0.7 } },
  DemonettePrincess_Horns: { night: { silver: 0, matt: 0.24, thread: 0, high: 1.6, thin: 1 }, foil: { shift: 0.12, shine: 0.4 } }, DemonettePrincess_Wings: { night: { silver: 0, matt: 0.36, thread: 0, high: 1.6 }, foil: { shift: 0.4, shine: 0.35 } },
  DemonettePrincess_Bow: { night: {}, bumps: 1280, quality: 76 }, DemonettePrincess_Top: { bumps: 2048, bumpQuality: 72, quality: 84, night: { matt: 0.74, from: [0.18, 0.75], gem: 1.4 } }, DemonettePrincess_TopFrills: { night: {}, foil: { shift: 0.15, shine: 0.35 } }, DemonettePrincess_Petticoat: { night: { halo: 0.7, matt: 0.74, from: [0.4, 1] }, bumps: 1280, quality: 74 }, DemonettePrincess_Skirt: { bumps: 2048, bumpQuality: 76, quality: 85, night: { lace: 0.1 }, twin: { of: [0.735, 0.806], to: [0.808, 0.88] } },
  DemonettePrincess_SleeveBows: { night: {} }, DemonettePrincess_Sleeves: { night: { silver: 0, matt: 0.3 }, foil: { shift: 0.3, shine: 0.4 } },
};
const all6 = (part) => ["cat", "bear", "tiger", "kangaroo", "koala", "penguin"].map((who) => `${part}-${who}`), ITEMS = [...["top", "skirt", "sleeves", "leggings", "shoes", ...all6("hair")].map((x) => `rose-ribbon-${x}`), ...["top", "skirt", "wristbands", "wings", ...all6("hair"), ...all6("horns")].map((x) => `demonette-princess-${x}`)];
const S = 2048, N = S * S, soft = (a, r) => softened(a, S, S, r, true);

/** 1 where the cloth uses the picture (its triangles, and `more` pixels round them), else 0. own: the triangles alone; inside: without the last pixels at their edges. */
function usedBy(f, material, more = 6) {
  const used = new Uint8Array(N);
  for (const mesh of f.g.meshes) for (const q of mesh.primitives) {
    if (q.material !== material) continue;
    const uv = f.acc(q.attributes.TEXCOORD_0), at = f.acc(q.indices);
    for (let t = 0; t < at.length; t += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => [uv[2 * at[t + k]] * S, uv[2 * at[t + k] + 1] * S]), area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
      const x0 = Math.floor(Math.min(a[0], b[0], c[0])), x1 = Math.ceil(Math.max(a[0], b[0], c[0])), y0 = Math.floor(Math.min(a[1], b[1], c[1])), y1 = Math.ceil(Math.max(a[1], b[1], c[1])); if (x1 - x0 > S || y1 - y0 > S) continue;
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const side = (p, r) => ((r[0] - p[0]) * (y + 0.5 - p[1]) - (r[1] - p[1]) * (x + 0.5 - p[0])) * Math.sign(area || 1), out = -0.75 * Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
        if (side(a, b) >= out && side(b, c) >= out && side(c, a) >= out) used[((y % S + S) % S) * S + ((x % S + S) % S)] = 1;
      }
    }
  }
  const wide = soft(Float32Array.from(used), more / 2), tight = soft(Float32Array.from(used), 4); return Object.assign(Uint8Array.from(wide, (v) => +(v > 0.004)), { own: used, inside: Uint8Array.from(tight, (v) => +(v > 0.98)) });
}

/** Pictures without what nobody sees: the rest is filled with soft colour from near by, which costs hardly any room in the file. */
function filled(rgb, used) {
  const levels = [{ w: S, c: rgb.map((v, i) => v * used[(i / 3) | 0]), k: Float32Array.from(used) }];
  while (levels.at(-1).w > 1) {
    const { w, c, k } = levels.at(-1), h = w / 2, C = new Float32Array(3 * h * h), K = new Float32Array(h * h);
    for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) { const i = y * w + x, o = (y >> 1) * h + (x >> 1); K[o] += k[i] / 4; for (let q = 0; q < 3; q++) C[3 * o + q] += c[3 * i + q] / 4; }
    levels.push({ w: h, c: C, k: K });
  }
  for (let l = levels.length - 2; l >= 0; l--) {
    const { w, c, k } = levels[l], up = levels[l + 1];
    for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) { const i = y * w + x, o = (y >> 1) * up.w + (x >> 1); if (k[i] >= 1) continue; for (let q = 0; q < 3; q++) c[3 * i + q] += (1 - k[i]) * (up.c[3 * o + q] / Math.max(up.k[o], 1e-6)); k[i] = 1; }
  }
  return levels[0].c;
}

/** Lace was painted on black, and the black shows at its edges as hard dashes and bars. Bars are closed with the pattern beside them, small gaps become a soft violet shadow. */
function mended(rgb, used, report) {
  const dark = (i) => { const r = rgb[3 * i], g = rgb[3 * i + 1], b = rgb[3 * i + 2], m = Math.max(r, g, b); return used[i] && m < 0.44 && m - Math.min(r, g, b) < 0.13; };
  const seen = new Uint8Array(N), dash = new Float32Array(N), stack = []; let bars = 0, gaps = 0;
  for (let s = 0; s < N; s++) {
    if (seen[s] || !dark(s)) continue;
    const spot = []; let x0 = S, x1 = 0, y0 = S, y1 = 0; stack.push(s); seen[s] = 1;
    while (stack.length) { const i = stack.pop(), x = i % S, y = (i / S) | 0; spot.push(i); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); for (const [a, b] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) { const j = b * S + a; if (a >= 0 && b >= 0 && a < S && b < S && !seen[j] && dark(j)) { seen[j] = 1; stack.push(j); } } }
    const w = x1 - x0 + 1, h = y1 - y0 + 1; if (spot.length > 130 || h > 22) for (const i of spot) dash[i] = 1;
    if (h > 90 && w > 12 && w < 60 && spot.length > 0.55 * w * h) { // a bar through the whole strip
      bars++; const a = x0 - 3, b = x1 + 3, is = rgb.slice();
      for (let y = y0; y <= y1; y++) for (let x = a; x <= b; x++) { const k = smooth(0.25, 0.75, (x - a) / (b - a)), l = y * S + 2 * a - x - 1, r = y * S + 2 * b - x + 1; for (let q = 0; q < 3; q++) rgb[3 * (y * S + x) + q] = is[3 * l + q] * (1 - k) + is[3 * r + q] * k; }
    }
  }
  // Dashes at the edge of a strip get the colour of the lace in soft shadow, the small eyelets inside stay darker.
  const pale = new Float32Array(N), near = [0, 1, 2].map(() => new Float32Array(N)); for (let i = 0; i < N; i++) if (used[i] && Math.max(rgb[3 * i], rgb[3 * i + 1], rgb[3 * i + 2]) > 0.66) { pale[i] = 1; for (let q = 0; q < 3; q++) near[q][i] = rgb[3 * i + q]; }
  const all = soft(pale, 30), wide = near.map((v) => soft(v, 30)), long = soft(dash, 2), inner = soft(Float32Array.from(used), 13);
  for (let i = 0; i < N; i++) {
    if (!used[i] || all[i] < 0.004) continue; const r = rgb[3 * i], g = rgb[3 * i + 1], b = rgb[3 * i + 2], m = Math.max(r, g, b), grey = 1 - smooth(0.12, 0.22, m - Math.min(r, g, b)), k = grey * (1 - smooth(0.42, 0.7, m)); if (k <= 0) continue; gaps++;
    const edge = Math.max(smooth(0.02, 0.3, long[i]), smooth(0.02, 0.12, 1 - inner[i])), deep = 0.52 + 0.32 * edge; [0.95, 0.86, 1].forEach((tint, q) => { rgb[3 * i + q] += k * (0.55 + 0.4 * edge) * Math.max(0, (deep * tint * wide[q][i]) / all[i] - rgb[3 * i + q]); });
  }
  report.push(`${bars} bars closed, ${((100 * gaps) / N).toFixed(2)} % softened`);
}

/** The painted locks end in dark ticks at their seams: there each strand runs on from further inside; what is not too dark stays as painted. Changes rgb; returns what is filled now. */
function grown(rgb, { inside, own }, steps = 20) {
  const was = rgb.slice(), lightOf = (a, i) => 0.3 * a[3 * i] + 0.6 * a[3 * i + 1] + 0.1 * a[3 * i + 2];
  let full = Uint8Array.from(inside), rim = []; const around = [1, -1, S, -S, S + 1, S - 1, 1 - S, -S - 1]; for (let i = S + 1; i < N - S - 1; i++) if (!full[i] && around.some((d) => full[i + d])) rim.push(i);
  for (let step = 0; step < steps; step++) {
    const now = [], next = new Set();
    for (const i of rim) { let r = 0, g = 0, b = 0, k = 0; around.forEach((d, q) => { const j = i + d; if (full[j]) { const w = q < 4 ? 1 : 0.5; r += w * rgb[3 * j]; g += w * rgb[3 * j + 1]; b += w * rgb[3 * j + 2]; k += w; } }); if (k) now.push([i, r / k, g / k, b / k]); }
    for (const [i, r, g, b] of now) { rgb[3 * i] = r; rgb[3 * i + 1] = g; rgb[3 * i + 2] = b; full[i] = 1; } for (const [i] of now) for (const d of around) { const j = i + d; if (j > S && j < N - S - 1 && !full[j]) next.add(j); } rim = [...next];
  }
  for (let i = 0; i < N; i++) if (own[i] && !inside[i]) { const k = 1 - smooth(0.03, 0.09, lightOf(rgb, i) - lightOf(was, i)); for (let q = 0; q < 3; q++) rgb[3 * i + q] += k * (was[3 * i + q] - rgb[3 * i + q]); }
  return full;
}

/** Single hairs that follow the painted locks: noise smeared along the direction of the paint. Returns -1 to 1 for every pixel. */
function strandsOf(light, fall, thin = 0.15, reach = 34, even = 3) {
  const xx = new Float32Array(N), xy = new Float32Array(N), all2 = new Float32Array(N), near = soft(light, 1);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = y * S + x, a = near[y * S + ((x + 1) % S)] - near[y * S + ((x + S - 1) % S)], b = near[((y + 1) % S) * S + x] - near[((y + S - 1) % S) * S + x]; xx[i] = a * a - b * b; xy[i] = 2 * a * b; all2[i] = a * a + b * b; }
  let A = new Float32Array(N), B = new Float32Array(N); // small and wide together: where the paint is plain, the locks around it lead
  for (const [r, k] of [[3, 1], [9, 0.35], [26, 0.08]]) { const a = soft(xx, r), b = soft(xy, r); for (let i = 0; i < N; i++) { A[i] += k * a[i]; B[i] += k * b[i]; } }
  const c0 = soft(xx, 9), c1 = soft(xy, 9), c2 = soft(all2, 9), sure = Float32Array.from({ length: N }, (_, i) => smooth(0.25, 0.7, Math.hypot(c0[i], c1[i]) / (c2[i] + 2e-5))); // where the paint has no clear direction there are no single hairs
  if (fall) { const c = soft(fall.cos, even), s = soft(fall.sin, even), wide = soft(light, 9); for (let i = 0; i < N; i++) { const l = Math.hypot(c[i], s[i]), paint = Math.hypot(A[i], B[i]), k = Math.max(sure[i] * smooth(4e-5, 4e-4, paint), smooth(0.03, 0.08, wide[i])); if (l < 0.05) continue; A[i] = (k * A[i]) / (paint || 1) - ((1 - k) * c[i]) / l; B[i] = (k * B[i]) / (paint || 1) - ((1 - k) * s[i]) / l; sure[i] = Math.max(sure[i], 1 - k); } } // plain paint: hair falls over the shape
  const vx = new Float32Array(N), vy = new Float32Array(N); for (let i = 0; i < N; i++) { const t = Math.atan2(B[i], A[i]) / 2 + Math.PI / 2; vx[i] = Math.cos(t); vy[i] = Math.sin(t); }
  let seed = 7; const dice = () => (seed = (seed * 16807) % 2147483647) / 2147483647, noise = Float32Array.from({ length: N }, () => dice()), broad = soft(Float32Array.from({ length: N }, () => dice()), 1), out = new Float32Array(N);
  let mean = 0, wild = 0;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    let sum = 0, all = 0;
    for (const way of [1, -1]) { let px = x + 0.5, py = y + 0.5, lx = 0, ly = 0; for (let s = 0; s < reach; s++) { const j = ((py | 0) & (S - 1)) * S + ((px | 0) & (S - 1)); let a = vx[j], b = vy[j]; if (s ? a * lx + b * ly < 0 : way < 0) { a = -a; b = -b; } const w = 1 - s / (reach + 1); sum += w * ((fall ? thin : 1) * (noise[j] - 0.5) + 2.2 * (broad[j] - 0.5)); all += w; px += a; py += b; lx = a; ly = b; } }
    const v = sum / all; out[y * S + x] = v; mean += v / N; wild += (v * v) / N;
  }
  const one = 1.8 * Math.sqrt(wild - mean * mean); return out.map((v, i) => sure[i] * clamp((v - mean) / one, -1, 1));
}

/** Black hair: a soft violet shine on its single hairs, most in a ring below the crown. The black between them stays. */
function sheen(rgb, hairs, { down, fine, cos, sin }, much, tint = [0.27, 0.1, 0.42], sharp = -0.3, calm = 0) {
  // calm: the shine fades out at the edge of each piece of the picture and where the shape folds, so that no strand ends in a hard line or runs zigzag
  const c = calm && soft(cos, calm), z = calm && soft(sin, calm), whole = calm && soft(Float32Array.from(down, (v) => (v < 0 ? 0 : 1)), calm), quiet = (i) => (calm ? smooth(0.55, 0.95, whole[i]) * smooth(0.72, 0.95, Math.hypot(c[i], z[i]) / (whole[i] || 1)) : 1);
  for (let i = 0; i < N; i++) { const m = Math.max(rgb[3 * i], rgb[3 * i + 1], rgb[3 * i + 2]), k = much * quiet(i) * fine[i] * (1 - smooth(0.12, 0.4, m)) * smooth(sharp, 1, hairs[i]) * (0.35 + 0.9 * Math.exp(-(((down[i] - 0.2) / 0.09) ** 2))); if (k > 0) for (let q = 0; q < 3; q++) rgb[3 * i + q] = clamp(rgb[3 * i + q] + k * tint[q]); }
}

/** Bumps, shadow and shine of a picture (rgb: 0 to 1 as painted). */
function lightOf(rgb, wish, hairs) {
  const light = new Float32Array(N), cream = new Float32Array(N), motif = new Float32Array(N), satin = new Float32Array(N), high = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const r = rgb[3 * i], g = rgb[3 * i + 1], b = rgb[3 * i + 2], m = Math.max(r, g, b), d = m - Math.min(r, g, b), s = d / (m || 1); light[i] = 0.35 * m + 0.65 * (0.3 * r + 0.6 * g + 0.1 * b);
    cream[i] = smooth(0.62, 0.8, m) * (1 - smooth(0.1, 0.2, s)) * smooth(-0.02, 0.03, r - b + 0.02); // lace and pearls
    const pink = smooth(0.06, 0.16, r - b) * smooth(0.16, 0.3, s), green = smooth(0.02, 0.07, g - b) * smooth(0.1, 0.22, s); motif[i] = Math.max(pink, green);
    satin[i] = smooth(0.24, 0.42, s) * smooth(0.02, 0.1, b - g) * (1 - pink);
  }
  // A rose is one cushion: pale and dark petals belong together, so gaps in what was recognised by its colour are closed and the outline is smooth.
  const closed = (a, r, from, to) => soft(soft(a, r).map((v) => smooth(from, to, v)), 2.5), both = Float32Array.from(motif, (v, i) => Math.max(v, cream[i])), whole = wish.puffy ? closed(both, 8, 0.22, 0.62) : both, petal = wish.puffy ? closed(motif, 7, 0.3, 0.55) : motif;
  // Light and shade of every size: each thread, petal and fold is as high as it is wide. Hard painted contrast counts less than soft.
  const steps = [0, 1, 2, 5, 11, 24].map((r) => (r ? soft(light, r) : light)), tame = (v, most) => most * Math.tanh(v / most);
  [[1.6, 0.1], [3.4, 0.12], [7, 0.12], [11, 0.12], [15, 0.12]].forEach(([w, most], s) => { if (hairs && s === 0) return; for (let i = 0; i < N; i++) high[i] += wish.high * w * (1 - (s < 3 ? 0.7 : wish.petals) * petal[i]) * tame(steps[s][i] - steps[s + 1][i], most); }); // petals are smooth: their finest light and shade is only paint
  if (wish.puffy) { // roses and leaves are soft cushions, lace lies on the cloth
    const dome = [3, 6, 13].map((r) => soft(whole, r)); for (let i = 0; i < N; i++) high[i] += wish.puffy * (0.7 * dome[0][i] + 3.6 * dome[1][i] + 5 * dome[2][i]) * (0.35 + 0.65 * smooth(0.2, 0.8, dome[0][i]));
  }
  if (hairs) for (let i = 0; i < N; i++) high[i] += wish.strands * 0.36 * hairs[i];
  // Pearls: round bright spots, as wide as they are tall.
  const pearl = new Float32Array(N);
  if (wish.puffy) for (const r of [3, 5]) { const a = soft(light, r - 1), h = r + 1; for (let y = h; y < S - h; y++) for (let x = h; x < S - h; x++) { const i = y * S + x, dx = 2 * a[i] - a[i - h] - a[i + h], dy = 2 * a[i] - a[i - h * S] - a[i + h * S], low = Math.min(dx, dy), top = Math.max(dx, dy); if (low > 0.05 && low > 0.45 * top) pearl[i] = Math.max(pearl[i], cream[i] * smooth(0.05, 0.12, low)); } }
  const round = soft(pearl, 2); for (let i = 0; i < N; i++) round[i] = clamp(2.2 * round[i]);
  if (wish.thread) for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = y * S + x, k = (1 - motif[i]) * (1 - cream[i]); if (k > 0.02) high[i] += wish.thread * k * (0.5 * Math.sin((x + y) * 1.05) + 0.3 * Math.sin((x - y) * 0.42)); }
  const slow = soft(high, 40), open = new Float32Array(N).fill(0), rough = new Float32Array(N); let mean = 0;
  for (const r of [2, 5, 12]) { const s = soft(high, r); for (let i = 0; i < N; i++) open[i] += Math.max(0, s[i] - high[i]) / (1.6 * r); }
  const plain = soft(satin, 2), beside = new Float32Array(N);
  if (wish.cast) { const wide = soft(whole, 11); for (let i = 0; i < N; i++) beside[i] = (1 - smooth(0.1, 0.7, whole[i])) * smooth(0.02, 0.5, wide[i]); }
  for (let i = 0; i < N; i++) { open[i] = Math.exp(-0.75 * open[i] - wish.cast * beside[i]); mean += open[i] / N; const up = clamp((high[i] - slow[i]) / 4, -1, 1); rough[i] = clamp(wish.rough + (hairs ? -0.06 * hairs[i] : 0.2 * cream[i] + wish.silk * petal[i] - 0.17 * plain[i]) * (1 - round[i]) - 0.32 * round[i] - 0.05 * up, 0.24, 0.95); }
  for (let i = 0; i < N; i++) open[i] = clamp(Math.max(0.58, open[i]) + 0.8 * (1 - mean)) * (1 - wish.deep * (1 - whole[i]) - wish.dim * petal[i]); // painted shadow is there already: the cloth as a whole does not get darker
  return { high, open, rough, petal, cream, round, whole };
}

/** Light of its own: roses, pearls and lace shine softly in their own colour, and their light lies on the cloth round them. 0 to 1, as painted (sRGB). */
function glowOf(rgb, { petal, cream, round, whole }, wish, hairs) {
  const plain = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4), shown = (v) => (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055), out = new Float32Array(3 * N);
  const rose = new Float32Array(N), lit = [0, 1, 2].map(() => new Float32Array(N));
  for (let i = 0; i < N; i++) {
    const c = [0, 1, 2].map((q) => plain(rgb[3 * i + q])), m = Math.max(...c, 0.001), pink = smooth(0.02, 0.12, rgb[3 * i] - rgb[3 * i + 1]) * smooth(-0.04, 0.06, rgb[3 * i] - rgb[3 * i + 2] + 0.04);
    rose[i] = petal[i] * (0.25 + 0.75 * pink); // leaves shine less than roses
    const k = hairs ? smooth(0.02, 0.5, m) : rose[i], less = wish.pure * Math.min(...c), full = Math.max(...c.map((v) => v - less), 0.004), bright = (0.3 * c[0] + 0.6 * c[1] + 0.1 * c[2]) ** 1.2; // pale petals shine, the deep pink between them stays deep
    c.forEach((v, q) => { const own = (bright * (v - less)) / full; out[3 * i + q] = k * own + (hairs ? 0 : 0.3 * round[i] * v); lit[q][i] = rose[i] * pink * own; });
  }
  if (wish.halo) for (const [r, k] of [[14, 0.5], [44, 0.75]]) { const wide = lit.map((v) => soft(v, r)); for (let i = 0; i < N; i++) for (let q = 0; q < 3; q++) out[3 * i + q] += wish.halo * k * (1 - 0.8 * whole[i]) * wide[q][i]; }
  return out.map((v) => shown(clamp(v)));
}

/** Moves the points of a band that comes through the lace in front of it to just behind the lace (straight towards the middle). Everything else stays where it is. */
function tucked(f, q, [band, lace], report) {
  const { g, acc } = f, raw = acc(q.attributes.POSITION), at = acc(q.indices), wide = raw.length / g.accessors[q.attributes.POSITION].count, n = raw.length / wide, p = Array.from({ length: n }, (_, i) => new THREE.Vector3(raw[wide * i], raw[wide * i + 1], raw[wide * i + 2]));
  const first = new Map(), same = p.map((v, i) => { const k = v.toArray().map((x) => Math.round(x * 16383)).join(); if (!first.has(k)) first.set(k, i); return first.get(k); }), up = p.map((_, i) => i), root = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
  for (let t = 0; t < at.length; t += 3) { up[root(same[at[t]])] = root(same[at[t + 1]]); up[root(same[at[t + 1]])] = root(same[at[t + 2]]); }
  const parts = new Map(); for (let t = 0; t < at.length; t += 3) { const r = root(same[at[t]]); if (!parts.has(r)) parts.set(r, []); parts.get(r).push([at[t], at[t + 1], at[t + 2]]); }
  const bySize = [...parts.values()].sort((a, b) => b.length - a.length), tree = new MeshBVH(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(Float32Array.from(p.flatMap((v) => v.toArray())), 3)).setIndex(bySize[lace].flat())), ray = new THREE.Ray(), v = new THREE.Vector3(), room = 0.004;
  let y0 = 9, y1 = -9; for (const i of bySize[lace].flat()) { y0 = Math.min(y0, p[i].y); y1 = Math.max(y1, p[i].y); }
  const start = p.map((x) => x.clone()), corners = [[1, 0, 0], [0, 1, 0], [0, 0, 1], [0.5, 0.5, 0], [0, 0.5, 0.5], [0.5, 0, 0.5], [1 / 3, 1 / 3, 1 / 3]];
  for (let round = 0; round < 12; round++) {
    const back = new Map();
    for (const t of bySize[band]) for (const c of corners) {
      v.set(0, 0, 0); c.forEach((k, e) => v.addScaledVector(p[t[e]], k)); if (v.y > y1 - 0.004 || v.y < y0) continue; ray.origin.copy(v); ray.direction.set(v.x, 0, v.z).normalize(); const out = tree.raycastFirst(ray, THREE.DoubleSide); if (out && out.distance < 0.15) continue;
      ray.direction.negate(); const inside = tree.raycast(ray, THREE.DoubleSide).filter((h) => h.distance < 0.06).sort((a, b) => b.distance - a.distance)[0]; if (inside) c.forEach((k, e) => { if (k) back.set(same[t[e]], Math.max(back.get(same[t[e]]) || 0, inside.distance + room)); });
    }
    if (!back.size) break; for (let i = 0; i < n; i++) { const d = back.get(same[i]); if (d) { const l = Math.hypot(p[i].x, p[i].z), k = Math.max(0, 1 - d / l); p[i].x *= k; p[i].z *= k; } }
  }
  let moved = 0, most = 0; const a = g.accessors[q.attributes.POSITION], out = new Int16Array(4 * n); if (a.componentType !== 5122 || !a.normalized) throw new Error("points are stored in another way than expected");
  p.forEach((x, i) => { const d = x.distanceTo(start[i]); if (d) { moved++; most = Math.max(most, d); } x.toArray().forEach((c, k) => { out[4 * i + k] = Math.round(32767 * c); }); });
  q.attributes.POSITION = f.add(out, "VEC3", { target: 34962, normalized: true, stride: 8 }); const b = g.accessors[q.attributes.POSITION], of = (k) => p.map((_, i) => out[4 * i + k]); b.min = [0, 1, 2].map((k) => Math.min(...of(k))); b.max = [0, 1, 2].map((k) => Math.max(...of(k))); report.push(`${moved} of ${n} points tucked behind the lace, by ${(100 * most).toFixed(2)} % at most`);
}

/** A band sewn from two halves with different patterns: the half whose pattern lies in the strip `to` of the picture (from, to: 0 to 1 from the top) gets the mirrored pattern of the half in the strip `of`, so both meet without a seam. */
function twinned(f, q, { of, to }, report) {
  const { g, acc } = f, raw = acc(q.attributes.POSITION), at = acc(q.indices), uv = acc(q.attributes.TEXCOORD_0), n = g.accessors[q.attributes.POSITION].count, wide = raw.length / n, p = (i, side = 1) => new THREE.Vector3(side * raw[wide * i], raw[wide * i + 1], raw[wide * i + 2]);
  const inside = (i, [a, b]) => uv[2 * i + 1] >= a && uv[2 * i + 1] <= b, tris = []; for (let t = 0; t < at.length; t += 3) if ([0, 1, 2].every((k) => inside(at[t + k], of))) tris.push(at[t], at[t + 1], at[t + 2]);
  const shape = new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(Float32Array.from(tris.flatMap((i) => p(i).toArray())), 3)), tree = new MeshBVH(shape, { indirect: true }), out = Uint16Array.from(uv, (v) => Math.round(65535 * v)), hit = {}, bary = new THREE.Vector3(); let moved = 0, far = 0;
  for (let i = 0; i < n; i++) {
    if (!inside(i, to)) continue; const v = p(i, -1); tree.closestPointToPoint(v, hit); const t = 3 * hit.faceIndex, [a, b, c] = [0, 1, 2].map((k) => tris[t + k]); THREE.Triangle.getBarycoord(hit.point, p(a), p(b), p(c), bary);
    for (const k of [0, 1]) out[2 * i + k] = Math.round(65535 * clamp(bary.x * uv[2 * a + k] + bary.y * uv[2 * b + k] + bary.z * uv[2 * c + k])); moved++; far = Math.max(far, hit.distance);
  }
  q.attributes.TEXCOORD_0 = f.add(out, "VEC2", { target: 34962, normalized: true }); report.push(`${moved} points of the band mirrored (${(100 * far).toFixed(1)} % away at most)`);
}

/** Fills small holes (up to `most` pixels) in a mask of 0 to 1. */
function plugged(mask, most) {
  const seen = new Uint8Array(N), stack = [];
  for (let s = 0; s < N; s++) {
    if (seen[s] || mask[s] >= 0.5) continue; const spot = []; stack.push(s); seen[s] = 1;
    while (stack.length) { const i = stack.pop(), x = i % S, y = (i / S) | 0; spot.push(i); for (const j of [x < S - 1 && i + 1, x > 0 && i - 1, y < S - 1 && i + S, y > 0 && i - S]) if (j !== false && !seen[j] && mask[j] < 0.5) { seen[j] = 1; stack.push(j); } }
    if (spot.length < most) for (const i of spot) mask[i] = 1;
  }
  return mask;
}

/** Neon light for the pattern: every rose is a neon sign with pink lines round it and along its petals, bows are violet, pearls tiny lamps; the light lies soft round it. 0 to 1, as painted (sRGB). */
function neonOf(rgb, { round }, wish) {
  const kind = { line: 1.1, fill: 0.19, halo: 1.7, bows: 0, leaves: 0.3, pearls: 0.8, weave: 0.9, lace: 0, all: 0, violet: [0.34, 0.48], ...wish.neon }, shown = (v) => (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055), out = new Float32Array(3 * N);
  const rose = new Float32Array(N), bow = new Float32Array(N), leaf = new Float32Array(N), light = new Float32Array(N), lace = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const r = rgb[3 * i], g = rgb[3 * i + 1], b = rgb[3 * i + 2], m = Math.max(r, g, b), s = (m - Math.min(r, g, b)) / (m || 1); light[i] = 0.3 * r + 0.6 * g + 0.1 * b;
    rose[i] = smooth(0.05, 0.14, r - b) * smooth(0.12, 0.24, s) * smooth(0.02, 0.1, r - g); leaf[i] = smooth(0.02, 0.07, g - b) * smooth(0.1, 0.22, s) * (1 - rose[i]); bow[i] = smooth(...kind.violet, s) * smooth(0.06, 0.16, b - g) * smooth(-0.04, 0, b - r) * (1 - rose[i]); lace[i] = smooth(0.45, 0.8, light[i]) * (1 - smooth(0.1, 0.24, s));
  }
  if (kind.all) rose.fill(1); // a cloth that is nothing but petals
  // the shapes the lines run round: without specks and without small holes
  const even = (a, r, from, to) => soft(plugged(plugged(soft(a, r).map((v) => 1 - smooth(from, to, v)), 320).map((v) => 1 - v), 5000), 1.4), edge = (a) => a.map((v) => clamp(4 * v * (1 - v)) ** 1.5), satin = soft(plugged(soft(bow, 11).map((v) => smooth(0.16, 0.4, v)), 5000), 4), // a whole bow with its pale shine
     large = even(rose, 8, 0.3, 0.58), small = even(rose, 2.5, 0.36, 0.64), whole = [large.map((v, i) => Math.max(v, small[i])), even(bow, 5, 0.42, 0.66), even(leaf, 4, 0.35, 0.6)], edges = whole.map(edge), near = soft(light, 1), wide = soft(light, 6);
  const tints = [[1, 0.07, 0.36], [0.42, 0.1, 1], [0.12, 1, 0.48]], share = [1, kind.bows, kind.leaves], much = tints.map(() => new Float32Array(N)), core = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const rim = smooth(0.012, 0.06, near[i] - wide[i]); // pale edges of petals and ribbons
    whole.forEach((w, k) => { const line = Math.max(edges[k][i], (k < 2 ? 0.75 : 0) * w[i] * rim); much[k][i] = share[k] * (kind.line * line + kind.fill * w[i] * smooth(0.3, 0.8, light[i])) + (k === 1 ? kind.weave * satin[i] * (rim + 0.32 * smooth(0.1, 0.6, light[i])) : 0); core[i] = Math.max(core[i], share[k] * line); });
  }
  const spread = much.map((a) => { const s = soft(a, 9), w = soft(a, 30); return s.map((v, i) => kind.halo * (0.45 * v + 0.6 * w[i])); }), lamp = soft(round, 5);
  for (let i = 0; i < N; i++) for (let q = 0; q < 3; q++) {
    let v = 0; tints.forEach((t, k) => { v += t[q] * (0.85 * much[k][i] + spread[k][i]); }); v += kind.line * 0.5 * core[i] ** 2 * [0.2, 1, 0.75][q]; // white hot in the middle of a line
    out[3 * i + q] = shown(clamp(v + kind.pearls * (round[i] * [1, 0.8, 0.9][q] + 0.4 * lamp[i] * [1, 0.35, 0.8][q]) + kind.lace * lace[i] * light[i] * [1, 0.8, 0.95][q]));
  }
  return out;
}

const shownOf = (light) => { const out = new Float32Array(3 * N); for (let i = 0; i < N; i++) for (let q = 0; q < 3; q++) { const v = clamp(light[q][i]); out[3 * i + q] = v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055; } return out; };

async function raise(f, report) {
  const { g } = f, sourceOf = (t) => { const x = g.textures[t.index]; return x.extensions?.EXT_texture_webp || x; };
  const add = (data, like) => { g.images.push({ mimeType: "image/webp", bufferView: 0 }); f.swapPicture(g.images.length - 1, data); const t = structuredClone(g.textures[like.index]); (t.extensions?.EXT_texture_webp || t).source = g.images.length - 1; g.textures.push(t); return { index: g.textures.length - 1 }; };
  for (const [index, m] of g.materials.entries()) {
    if (ONLY && !ONLY.split(",").includes(m.name.split("_")[1])) continue;
    if (!CLOTHS[m.name]) throw new Error(`${m.name}: say in CLOTHS how it should be raised.`); if (m.normalTexture && !ONLY) throw new Error(`${m.name} has bumps already: use the older file.`);
    const wish = { ...PRINT, ...(CLOTHS[m.name].night ? DARK : {}), ...CLOTHS[m.name] }, p = m.pbrMetallicRoughness, map = p.baseColorTexture, image = sourceOf(map).source, v = g.bufferViews[g.images[image].bufferView], says = [];
    const { data } = await sharp(Buffer.from(f.bin.subarray(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength))).removeAlpha().toColourspace("srgb").resize(S, S, { fit: "fill" }).raw().toBuffer({ resolveWithObject: true });
    if (wish.twin) for (const mesh of g.meshes) for (const q of mesh.primitives) if (q.material === index) twinned(f, q, wish.twin, says);
    if (wish.tuck) for (const mesh of g.meshes) for (const q of mesh.primitives) if (q.material === index) tucked(f, q, wish.tuck, says);
    if (wish.satin) tieBows(f, index, says); if (wish.blossoms) await blossoms(f, index, says);
    const used = usedBy(f, index); let rgb = Float32Array.from(data, (x) => x / 255); const anew = wish.roses ? await paintRoses(rgb, f, index, { ...ROSES, ...wish.roses }, says) : wish.blossoms ? await paintBlossoms(rgb) : null; if (anew) rgb = filled(rgb, anew.done); else if (!wish.strands && !wish.night) mended(rgb, used, says); rgb = filled(rgb, wish.strands ? grown(rgb, used) : used);
    const ribbon = wish.satin && satinOf(rgb, { ...RIBBON, ...wish.satin }); if (ribbon) rgb = filled(rgb, ribbon.done);
    let hairs = null, fall = null; if (wish.strands) { const light = Float32Array.from({ length: N }, (_, i) => 0.3 * rgb[3 * i] + 0.6 * rgb[3 * i + 1] + 0.1 * rgb[3 * i + 2]); fall = wish.fall && fallOf(f, index); hairs = strandsOf(light, fall, wish.thin, wish.reach, wish.even); if (wish.thin) hairs = soft(hairs, 0.9).map((v) => clamp(1.35 * v, -1, 1)); if (fall) sheen(rgb, hairs, fall, wish.fall, wish.tint, wish.sharp, wish.calm); for (let i = 0; i < N; i++) { const k = 1 + 0.17 * wish.strands * hairs[i]; for (let q = 0; q < 3; q++) rgb[3 * i + q] = clamp(rgb[3 * i + q] * k); } }
    const night = wish.night && { ...NIGHT, ...wish.night, strands: wish.strands }, seen = night ? nightOf(rgb, night, hairs, fall) : lightOf(rgb, wish, hairs), silver = night && night.silver > 0, { high, open, rough } = seen, aside = silver && soft(Float32Array.from(used), 14), bumps = Buffer.alloc(3 * N), shade = Buffer.alloc(3 * N), at = (x, y) => high[((y + S) % S) * S + ((x + S) % S)];
    const paint = wish.depth || wish.ground ? rgb.slice() : rgb; // the light follows the paint as it was
    const middle = (wish.depth || wish.ground) && soft(Float32Array.from(used.inside), 5); if (middle) for (let i = 0; i < N; i++) { const gap = wish.depth * (0.15 + 0.85 * smooth(0.5, 1, middle[i])) * smooth(0.02, 0.85, 1.03 - open[i]) * (1 - 0.5 * seen.round[i]), low = wish.ground * (1 - seen.whole[i]) * (1 - seen.cream[i]), dim = Math.cbrt(gap ** 3 + low ** 3); [0.82, 1.1, 0.36].forEach((k, q) => { rgb[3 * i + q] *= 1 - clamp(k * dim, 0, 0.6); }); } // what lies deep is a darker violet
    if (ribbon) for (let i = 0; i < N; i++) { high[i] += ribbon.high[i]; rough[i] = clamp(wish.rough - 0.08, 0.24, 0.95); }
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const i = y * S + x, k = used[i], a = (-k * (at(x + 1, y) - at(x - 1, y))) / 2, b = (k * (at(x, y + 1) - at(x, y - 1))) / 2, l = Math.hypot(a, b, 1);
      [a, b, 1].forEach((n, q) => { bumps[3 * i + q] = Math.round(127.5 * (n / l + 1)); }); shade[3 * i] = Math.round(255 * (k ? open[i] : 1)); shade[3 * i + 1] = Math.round(255 * (k ? rough[i] : wish.rough)); if (silver) shade[3 * i + 2] = Math.round(255 * (k ? seen.metal[i] : +(aside[i] < 0.002))); // where nobody looks all is metal: that tells the game that there is some
    }
    const webp = (raw, size, quality) => { const s = sharp(raw, { raw: { width: S, height: S, channels: 3 } }); return (size < S ? s.resize(size, size) : s).webp({ effort: QUICK ? 1 : 6, quality, smartSubsample: true }).toBuffer(); };
    const [colour, normal, orm] = await Promise.all([webp(Buffer.from(rgb.map((x) => Math.round(255 * clamp(x)))), wish.size, wish.quality), webp(bumps, wish.bumps, wish.bumpQuality), webp(shade, wish.shade, 60)]);
    f.swapPicture(image, colour); const N1 = add(normal, map), O = add(orm, map), place = map.texCoord ? { texCoord: map.texCoord } : {};
    m.normalTexture = { ...N1, ...place }; m.occlusionTexture = { ...O, ...place, strength: 1 }; Object.assign(p, { metallicRoughnessTexture: { ...O, ...place }, roughnessFactor: 1, ...(silver ? { metallicFactor: 1 } : {}) }); m.extras = { ...m.extras, relief: { light: wish.light, shine: wish.shine } };
    let own = null; if (wish.glow || wish.neon || night) { own = await webp(Buffer.from((ribbon || anew?.light ? shownOf((ribbon || anew).light) : night ? lampsOf(rgb, seen, night) : wish.neon ? neonOf(paint, seen, wish) : glowOf(rgb, seen, wish, hairs)).map((x, i) => (used[(i / 3) | 0] ? Math.round(255 * x) : 0))), wish.lamp, 62); m.emissiveTexture = { ...add(own, map), ...place }; m.emissiveFactor = [1, 1, 1].map(() => (wish.neon || night ? 1 : wish.glow)); if (wish.neon || night) m.extras.neon = { part: "print", strong: (night || wish.neon).strong ?? 1 }; }
    for (const k of ["foil", "glitter"]) if (wish[k]) m.extras[k] = wish[k];
    let of = 0; for (const u of used) of += u / N; report.push(`  ${m.name}: ${(100 * of) | 0} % of the picture in use; ${says.concat([`colours ${(colour.length / 1000) | 0} kB (${(v.byteLength / 1000) | 0} before)`, `bumps ${(normal.length / 1000) | 0}`, `shadow and shine ${(orm.length / 1000) | 0}`, ...(own ? [`glow ${(own.length / 1000) | 0}`] : [])]).join(", ")}`);
  }
}

const argv = process.argv.slice(2), QUICK = argv.includes("--quick") && argv.splice(argv.indexOf("--quick"), 1).length > 0, // --quick: a fast trial, a little larger
   option = (name, otherwise) => { const i = argv.indexOf(`--${name}`); return i < 0 ? otherwise : argv.splice(i, 2)[1]; }, OUT = option("out"), ONLY = option("only"), // --only SkirtBows: a trial of single cloths, --from a folder of finished pieces
    FROM = path.resolve(option("from", path.join(REPO, "art/character/control_rig/originals/new-cloth")));
for (const [k, v] of JSON.parse(option("try", "[]"))) for (const c of Object.keys(CLOTHS).filter((n) => (k === "*" ? !n.endsWith("Hair") : n.endsWith(`_${k}`)))) CLOTHS[c] = { ...CLOTHS[c], ...v, ...(v.night ? { night: { ...CLOTHS[c].night, ...v.night } } : {}) }; // --try '[["*",{"puffy":2}]]': other settings for a trial
if (!OUT || !argv.length) { console.log("node tools/wardrobe/raise_prints.mjs <ids or all> --out <folder> [--from <folder>]"); process.exit(1); }
fs.mkdirSync(OUT, { recursive: true });
for (const id of argv[0] === "all" ? ITEMS : argv) { const file = path.join(FROM, `${id}.glb`), f = openGlb(file), report = [], to = path.join(OUT, `${id}.glb`); await raise(f, report); f.pack(to); console.log(`${id}: ${(f.bytes / 1000) | 0} kB before, ${(fs.statSync(to).size / 1000) | 0} kB now\n${report.join("\n")}`); }
