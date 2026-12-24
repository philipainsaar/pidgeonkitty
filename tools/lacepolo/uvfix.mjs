// Level the lace stripes at the side seams: tiny lace UV islands there use a slanted mapping, so the
// stripe band shows up as green squares/triangles inside the lace. Re-map them with the torso's
// planar mapping (v = -3.27*y + c for the stripe row they sit in).
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { MeshoptDecoder, MeshoptEncoder } from "meshoptimizer";
const [src, dst, mode = "small"] = process.argv.slice(2);
await MeshoptDecoder.ready; await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.decoder": MeshoptDecoder, "meshopt.encoder": MeshoptEncoder });
const doc = await io.read(src);
const prim = doc.getRoot().listMeshes()[0].listPrimitives().find(p => p.getMaterial()?.getName() === "LP_Lace");
const pos = prim.getAttribute("POSITION"), uvA = prim.getAttribute("TEXCOORD_0"), idx = prim.getIndices().getArray();
const n = pos.getCount(), P = [], UV = [];
for (let i = 0; i < n; i++) { P.push(pos.getElement(i, [])); UV.push(uvA.getElement(i, [])); }
const par = [...Array(n).keys()]; const f = x => { while (par[x] !== x) { par[x] = par[par[x]]; x = par[x]; } return x; };
for (let t = 0; t < idx.length; t += 3) { par[f(idx[t])] = f(idx[t + 1]); par[f(idx[t])] = f(idx[t + 2]); }
const islands = new Map(); for (let i = 0; i < n; i++) { const r = f(i); if (!islands.has(r)) islands.set(r, []); islands.get(r).push(i); }
const K = -3.27, ROWS = [[-0.17, 0.105, 0.42], [0.105, 0.36, 1.25], [0.36, 0.59, 2.08]];
const rowC = y => (ROWS.find(([a, b]) => y >= a && y < b) || ROWS[ROWS.length - 1])[2];
let fixed = 0;
for (const verts of islands.values()) {
  const ys = verts.map(i => P[i][1]); const cy = ys.reduce((a, b) => a + b) / ys.length;
  const c = rowC(cy); const err = Math.max(...verts.map(i => Math.abs(K * P[i][1] + c - UV[i][1])));
  if (err < 0.01) continue;                     // already on the torso mapping
  if (verts.length > 40) { console.log(`skip big island n=${verts.length} (sleeve) err=${err.toFixed(2)}`); continue; }
  for (const i of verts) { UV[i][1] = K * P[i][1] + c; uvA.setElement(i, UV[i]); }
  fixed++; console.log(`fixed island n=${verts.length} cy=${cy.toFixed(3)} x=${P[verts[0]][0].toFixed(2)} maxErr was ${err.toFixed(3)}`);
}
await io.write(dst, doc); console.log("islands fixed:", fixed);
