// Knitted and felt tops sewn anew (tools/wardrobe/soft_tops.mjs): the cloth lies where it always lay, and what is embroidered on it stays in place and in shape.
import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import * as THREE from "three";
import { MeshBVH } from "three-mesh-bvh";
import { openGlb } from "../tools/character/control_rig/glb.mjs";
import { SETTLED, takeApart } from "../tools/wardrobe/cut_cloth.mjs";

const OLD = "art/character/control_rig/originals/new-cloth", TOPS = ["mushroom-cardigan", "daisy-buttercup-cardigan", "cherry-bow-bolero", "cherry-cardigan", "claw-star-shirt", "pink-checkered-vest"];
// Mended: both halves of the mushroom cardigan are the same now, and the shoulders of the cardigans have more room.
const MENDED = { "mushroom-cardigan": [0.02, 0.06], "cherry-cardigan": [0.006, 0.03] };
const tree = (points, tris) => new MeshBVH(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(Float32Array.from(points.flatMap((q) => q.p.toArray())), 3)).setIndex(tris.flatMap((t) => t.c)), { indirect: true });
const material = (file) => { const { g } = openGlb(file); return new Map(g.materials.map((m) => [m.name, m])); }, bones = (file) => { const { g } = openGlb(file); return g.skins[0].joints.map((i) => g.nodes[i].name).sort(); };

test("knitted and felt tops lie where the older ones lay, with the same bones", async () => {
  for (const id of TOPS) {
    const [was, now] = [`${OLD}/${id}.glb`, `public/models/${id}.glb`], old = await takeApart(was, () => "cloth", { many: true, settled: true }), cloth = await takeApart(now, () => "cloth", { many: true }), body = old.pieces.reduce((a, b) => (b.tris.length > a.tris.length ? b : a)), used = [...new Set(body.tris.flatMap((t) => t.c))], lies = tree(cloth.points, cloth.tris);
    const far = used.map((i) => lies.closestPointToPoint(old.points[i].p).distance).sort((a, b) => a - b), usual = far[Math.floor(0.9 * far.length)]; const [most, all] = MENDED[id] || [0.004, 0.03]; assert.ok(usual < most && far.at(-1) < all, `${id}: ${usual.toFixed(4)}, at most ${far.at(-1).toFixed(4)} m away`);
    assert.deepEqual(bones(now), bones(was), id);
    const shapes = (file) => openGlb(file).g.meshes[0].extras?.targetNames || []; assert.deepEqual(shapes(now), shapes(was).filter((name) => !SETTLED(name)), `${id}: the shoulders are sewn in, other shapes stay`);
  }
});

test("every motif on a top lies just above its cloth", async () => {
  let all = 0;
  for (const id of TOPS) {
    const file = `public/models/${id}.glb`, looks = material(file), cloth = await takeApart(file, () => "cloth", { many: true }), flat = new Set([...looks.values()].filter((m) => m.extras?.patch && m.name.endsWith("_Motifs")).map((m) => m.name)), sewn = /_(Yarn|Cord|Fluff|Ribbon|Buttons)$/; if (!flat.size) continue;
    const { g, acc } = openGlb(file), node = g.nodes.find((q) => q.mesh !== undefined), knit = [], corner = [], patch = [];
    for (const q of g.meshes[node.mesh].primitives) { const p = acc(q.attributes.POSITION), wide = p.length / g.accessors[q.attributes.POSITION].count, v = Array.from({ length: p.length / wide }, (_, i) => new THREE.Vector3(p[wide * i], p[wide * i + 1], p[wide * i + 2]).applyMatrix4(cloth.at)); if (flat.has(g.materials[q.material].name)) patch.push(...v); else if (!sewn.test(g.materials[q.material].name)) { const base = knit.length; knit.push(...v); for (const i of acc(q.indices)) corner.push(base + i); } }
    const below = new MeshBVH(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(Float32Array.from(knit.flatMap((p) => p.toArray())), 3)).setIndex(corner)), off = patch.map((p) => below.closestPointToPoint(p).distance).sort((a, b) => a - b); all += patch.length;
    assert.ok(off[0] > 0.0002 && off[Math.floor(0.99 * off.length)] < 0.0045 && off.at(-1) < 0.009, `${id}: motifs lie ${(1000 * off[0]).toFixed(1)} to ${(1000 * off.at(-1)).toFixed(1)} mm above the cloth`);
  }
  assert.ok(all > 2000, "there is embroidery");
});

test("sleeves of knitted and felt tops have a second pattern for arms that reach out, and so has the embroidery on them", () => {
  for (const id of TOPS.filter((name) => name !== "pink-checkered-vest")) {
    const { g } = openGlb(`public/models/${id}.glb`), mesh = g.meshes[0], second = mesh.primitives.filter((p) => p.attributes.TEXCOORD_1 !== undefined).map((p) => g.materials[p.material]);
    assert.ok(second.length, `${id} has one`); if (["mushroom-cardigan", "cherry-bow-bolero"].includes(id)) assert.ok(second.some((m) => m.extras?.patch), `${id}: also for its embroidery`);
  }
});

test("the three shapes of the checked vest are the same file", () => { const [a, ...rest] = ["", "-cat", "-bear", "-penguin"].map((who) => fs.readFileSync(`public/models/pink-checkered-vest${who}.glb`)); for (const b of rest) assert.ok(a.equals(b)); });
