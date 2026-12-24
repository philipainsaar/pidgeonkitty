// Remove LP_Fabric triangles that sit under the white lace strip (stair-step "teeth" of the decimated
// stripe edges poking into the lace). The lace mesh's band then gives the stripes their clean edge.
import { NodeIO } from "@gltf-transform/core"; import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { MeshoptDecoder, MeshoptEncoder } from "meshoptimizer"; import sharp from "sharp";
const [src, dst, maxDistArg = "0.03", dryArg, modeArg = "all"] = process.argv.slice(2); const MAXD = +maxDistArg;
await MeshoptDecoder.ready; await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.decoder": MeshoptDecoder, "meshopt.encoder": MeshoptEncoder });
const doc = await io.read(src);
const prims = doc.getRoot().listMeshes()[0].listPrimitives(); const byMat = n => prims.find(p => p.getMaterial()?.getName() === n);
const lace = byMat("LP_Lace"), fab = byMat("LP_Fabric");
const img = lace.getMaterial().getBaseColorTexture();
const { data, info } = await sharp(Buffer.from(img.getImage())).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const W = info.width, H = info.height;
const laceZone = (u, v) => { const x = ((Math.floor((u - Math.floor(u)) * W)) % W + W) % W, y = ((Math.floor((v - Math.floor(v)) * H)) % H + H) % H;
  const k = (y * W + x) * 4; const lum = (data[k] + data[k + 1] + data[k + 2]) / 3; return !(lum < 80 && data[k + 3] > 128); };
const read = (p, name) => { const a = p.getAttribute(name), out = []; for (let i = 0; i < a.getCount(); i++) out.push(a.getElement(i, [])); return out; };
const LP = read(lace, "POSITION"), LUV = read(lace, "TEXCOORD_0"), LI = lace.getIndices().getArray();
const FP = read(fab, "POSITION"), FI = fab.getIndices();
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
// closest point on triangle (Ericson) -> barycentrics
function closest(p, a, b, c) {
  const ab = sub(b, a), ac = sub(c, a), ap = sub(p, a); const d1 = dot(ab, ap), d2 = dot(ac, ap);
  if (d1 <= 0 && d2 <= 0) return [1, 0, 0];
  const bp = sub(p, b), d3 = dot(ab, bp), d4 = dot(ac, bp); if (d3 >= 0 && d4 <= d3) return [0, 1, 0];
  const vc = d1 * d4 - d3 * d2; if (vc <= 0 && d1 >= 0 && d3 <= 0) { const v = d1 / (d1 - d3); return [1 - v, v, 0]; }
  const cp = sub(p, c), d5 = dot(ab, cp), d6 = dot(ac, cp); if (d6 >= 0 && d5 <= d6) return [0, 0, 1];
  const vb = d5 * d2 - d1 * d6; if (vb <= 0 && d2 >= 0 && d6 <= 0) { const w = d2 / (d2 - d6); return [1 - w, 0, w]; }
  const va = d3 * d6 - d5 * d4; if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { const w = (d4 - d3) / ((d4 - d3) + (d5 - d6)); return [0, 1 - w, w]; }
  const den = 1 / (va + vb + vc); const v = vb * den, w = vc * den; return [1 - v - w, v, w];
}
// grid over lace triangles
const G = 0.05, grid = new Map(), key = (x, y, z) => `${x},${y},${z}`;
for (let t = 0; t < LI.length; t += 3) { const ps = [LP[LI[t]], LP[LI[t + 1]], LP[LI[t + 2]]];
  const lo = [0, 1, 2].map(k => Math.floor((Math.min(...ps.map(p => p[k])) - MAXD) / G)), hi = [0, 1, 2].map(k => Math.floor((Math.max(...ps.map(p => p[k])) + MAXD) / G));
  for (let x = lo[0]; x <= hi[0]; x++) for (let y = lo[1]; y <= hi[1]; y++) for (let z = lo[2]; z <= hi[2]; z++) { const kk = key(x, y, z); if (!grid.has(kk)) grid.set(kk, []); grid.get(kk).push(t); } }
function laceAt(p) { // -> {d, zone} of nearest lace surface point
  const cell = grid.get(key(...p.map(c => Math.floor(c / G)))) || []; let best = null;
  for (const t of cell) { const ids = [LI[t], LI[t + 1], LI[t + 2]]; const bc = closest(p, LP[ids[0]], LP[ids[1]], LP[ids[2]]);
    const q = [0, 1, 2].map(k => bc[0] * LP[ids[0]][k] + bc[1] * LP[ids[1]][k] + bc[2] * LP[ids[2]][k]); const d = Math.hypot(...sub(p, q));
    if (!best || d < best.d) best = { d, uv: [0, 1].map(k => bc[0] * LUV[ids[0]][k] + bc[1] * LUV[ids[1]][k] + bc[2] * LUV[ids[2]][k]) }; }
  return best && best.d <= MAXD ? { d: best.d, zone: laceZone(...best.uv) } : null;
}
const idx = FI.getArray(); const keep = []; let removed = 0, near = 0; const dists = [];
for (let t = 0; t < idx.length; t += 3) {
  const ps = [FP[idx[t]], FP[idx[t + 1]], FP[idx[t + 2]]]; const cen = [0, 1, 2].map(k => (ps[0][k] + ps[1][k] + ps[2][k]) / 3);
  const samples = [cen, ...ps.map(p => p.map((c, k) => c * 0.6 + cen[k] * 0.4))].map(laceAt);
  if (samples[0]) { near++; dists.push(samples[0].d); }
  const inLace = samples.filter(s => s && s.zone).length;
  // "all": wherever the lace layer covers it, the lace (white strip + plush band) is the visible surface
  const covered = modeArg === "all" ? samples.filter(Boolean).length >= 3 : samples[0]?.zone && inLace >= 3;
  const placket = Math.abs(cen[0]) < 0.035 && cen[2] > 0.35 && cen[1] > 0.42;   // button strip under the collar stays
  if (samples[0] && covered && !placket) { removed++; continue; }
  keep.push(idx[t], idx[t + 1], idx[t + 2]);
}
dists.sort((a, b) => a - b);
console.log(`fabric tris ${idx.length / 3}, near lace ${near}, removed ${removed}; fabric-lace dist p50 ${dists[dists.length >> 1]?.toFixed(4)} p95 ${dists[Math.floor(dists.length * .95)]?.toFixed(4)}`);
if (dryArg !== "dry") { FI.setArray(new idx.constructor(keep)); await io.write(dst, doc); }
