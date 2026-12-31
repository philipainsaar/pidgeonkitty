// The Crusader outfit sewn anew (tools/wardrobe/crusader.mjs): real flounces, raised hearts, stars and fluffy wings, a cape that falls in soft folds; it lies where the older outfit lay and has the same bones.
import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import * as THREE from "three";
import { MeshBVH } from "three-mesh-bvh";
import { openGlb } from "../tools/character/control_rig/glb.mjs";
import { takeApart } from "../tools/wardrobe/cut_cloth.mjs";

const OLD = "art/character/control_rig/originals/new-cloth", NOW = process.env.CRUSADER || "public/models", ITEMS = ["skirt", "cape", "belt", "boots", "leg-guards", "arm-guards"].map((x) => `crusader-${x}`);
const load = (file) => takeApart(file, () => "cloth", { many: true, settled: true }), parts = Object.fromEntries(await Promise.all(ITEMS.map(async (id) => [id, await Promise.all([load(`${OLD}/${id}.glb`), load(`${NOW}/${id}.glb`)])])));
/** The points and triangles of the cloths with these names. */
const of = (id, names) => { const { g, acc } = openGlb(`${NOW}/${id}.glb`), all = parts[id][1], mesh = g.meshes[all.g.nodes[all.node]?.mesh ?? 0], p = [], tris = []; let first = 0; for (const q of mesh.primitives) { const n = g.accessors[q.attributes.POSITION].count; if (names.test(g.materials[q.material].name)) { const base = p.length; for (let i = 0; i < n; i++) p.push(all.points[first + i].p); for (const i of acc(q.indices)) tris.push(base + i); } first += n; } return { p, tris }; };
const tree = ({ p, tris }) => new MeshBVH(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(Float32Array.from(p.flatMap((v) => v.toArray())), 3)).setIndex(tris), { indirect: true });
const far = (points, cloth) => points.map((p) => cloth.closestPointToPoint(p).distance).sort((a, b) => a - b), at = (list, share) => list[Math.min(list.length - 1, Math.floor(share * list.length))];

test("small files, all pictures of a real fabric, and light where there are jewels", () => {
  for (const id of ITEMS) {
    const { g } = openGlb(`${NOW}/${id}.glb`), used = [...new Set(g.meshes.flatMap((m) => m.primitives.map((p) => p.material)))].map((i) => g.materials[i]); assert.ok(fs.statSync(`${NOW}/${id}.glb`).size < 2.2e6, id);
    for (const m of used.filter((x) => x.pbrMetallicRoughness.baseColorTexture && x.extras?.neon?.part !== "pool")) assert.ok(m.normalTexture && m.occlusionTexture && m.pbrMetallicRoughness.metallicRoughnessTexture && m.extras?.relief?.light > 0, m.name);
    if (!/arm|boots/.test(id)) assert.ok(used.some((m) => m.extras?.neon?.part === "print" && (m.emissiveTexture || Math.max(...m.emissiveFactor) > 0.2)), `${id} gives light`); assert.ok(/skirt|belt|arm/.test(id) || used.some((m) => m.extras?.neon?.part === "pool"), `${id} lights the cloth round its jewels`);
    if (/belt|cape|boots|leg/.test(id)) assert.ok(used.some((m) => m.pbrMetallicRoughness.metallicFactor > 0.8), `${id}: gold is metal`);
  }
});

test("it lies where the older outfit lay, with the same bones", () => {
  for (const id of ITEMS) {
    const [was, now] = parts[id], lies = tree({ p: was.points.map((q) => q.p), tris: was.tris.flatMap((t) => t.c) }), off = far(now.points.map((q) => q.p), lies), bones = ({ g }) => g.skins[0].joints.map((i) => g.nodes[i].name).sort();
    if (process.env.SAY) console.log(id, at(off, 0.5).toFixed(4), at(off, 0.9).toFixed(4), off.at(-1).toFixed(4));
    assert.ok(at(off, 0.9) < 0.038 && off.at(-1) < 0.075, `${id}: ${at(off, 0.9).toFixed(3)}, at most ${off.at(-1).toFixed(3)} m away`); assert.deepEqual(bones(now), bones(was), id);
  }
});

test("hearts, stars, wings and lace lie on their cloth, none floats and none is hidden in it", () => {
  for (const [id, jewels, cloth] of [["crusader-cape", /_(Star|Wing|Crystal)$/, /_Velvet$/], ["crusader-belt", /_(Pearls|Crystal)$/, /_(Strap|PouchFlap|PouchBag|Gold)$/], ["crusader-skirt", /_(Pearls|Lace)$/, /_(Flounce|Satin)$/], ["crusader-arm-guards", /_(Ornament|Band)$/, /_Plate$/], ["crusader-leg-guards", /_Crystal$/, /_Quilt$/], ["crusader-boots", /_Star$/, /_(Leather|Strap)$/]]) {
    const list = of(id, jewels), below = of(id, cloth); assert.ok(list.p.length > 200 && below.p.length > 200, `${id}: ${list.p.length} and ${below.p.length} points`); const off = far(list.p, tree(below)); if (process.env.SAY) console.log(id, "jewels", at(off, 0.5).toFixed(4), at(off, 0.9).toFixed(4), off.at(-1).toFixed(4));
    assert.ok(at(off, 0.5) < 0.012 && off.at(-1) < 0.056, `${id}: ${off.at(-1).toFixed(3)} m above the cloth`);
  }
});

test("both arm guards and both leg guards are alike", () => {
  for (const id of ["crusader-arm-guards", "crusader-leg-guards"]) { const p = parts[id][1].points.map((q) => q.p), left = p.filter((q) => q.x < 0).length, right = p.filter((q) => q.x > 0).length; assert.ok(Math.abs(left - right) / (left + right) < 0.06, `${id}: ${left} and ${right} points`); }
});

test("the lining of the cape never looks out through the velvet", () => {
  const all = of("crusader-cape", /_(Velvet|Inside)$/), many = of("crusader-cape", /_Velvet$/).tris.length / 3, { g } = openGlb(`${NOW}/crusader-cape.glb`), names = g.meshes.flatMap((m) => m.primitives.map((q) => g.materials[q.material])).filter((m) => /_(Velvet|Inside)$/.test(m.name));
  assert.equal(names.length, 2); const inside = names.find((m) => /_Inside$/.test(m.name)), first = /_Velvet$/.test(names[0].name); assert.ok(!inside.doubleSided, "its back is not drawn"); const { p, tris } = all, ray = new THREE.Ray(), whole = tree(all); let seen = 0, looks = 0;
  for (let a = 90; a < 270; a += 3) for (let y = 0.15; y < 0.8; y += 0.012) { const d = new THREE.Vector3(Math.sin((a * Math.PI) / 180), 0, Math.cos((a * Math.PI) / 180)); ray.origin.set(d.x, y, d.z); ray.direction.copy(d).negate(); const h = whole.raycastFirst(ray, THREE.DoubleSide); if (!h || h.point.dot(new THREE.Vector3(d.x, 0, d.z)) < 0.1) continue; looks++; const velvet = first ? h.faceIndex < many : h.faceIndex >= tris.length / 3 - many; if (!velvet) { const [A, B, C] = [0, 1, 2].map((k) => p[tris[3 * h.faceIndex + k]]); if (B.clone().sub(A).cross(C.clone().sub(A)).dot(d) > 0) seen++; } }
  assert.ok(looks > 1500 && seen / looks < 0.004, `${seen} of ${looks} places show the lining`);
});
