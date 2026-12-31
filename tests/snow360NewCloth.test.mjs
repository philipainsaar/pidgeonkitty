// Older clothes sewn anew from real fabrics (tools/wardrobe/new_cloth.mjs): every cloth has all its pictures, and shape, bones and movement stayed, apart from small repairs.
import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import * as THREE from "three";
import { MeshBVH } from "three-mesh-bvh";
import { openGlb } from "../tools/character/control_rig/glb.mjs";
import { V, friend } from "../tools/wardrobe/cut_cloth.mjs";
import { skinOf } from "../tools/wardrobe/mend_cloth.mjs";

const OLD = "art/character/control_rig/originals/new-cloth/", files = fs.readdirSync(OLD).filter((name) => name.endsWith(".glb"));
const places = (file) => { const { g, acc } = openGlb(file), node = g.nodes.find((n) => n.mesh !== undefined), at = friend().dequant(g, acc, g.skins[node.skin]), all = []; for (const p of g.meshes[node.mesh].primitives) { const list = acc(p.attributes.POSITION), wide = list.length / g.accessors[p.attributes.POSITION].count; for (let i = 0; i < list.length; i += wide) { const q = V(list[i], list[i + 1], list[i + 2]); all.push(at ? q.applyMatrix4(at) : q); } } return all; };
const bones = (file) => { const { g } = openGlb(file); return g.skins[0].joints.map((i) => g.nodes[i].name).sort(); };

test("clothes with new cloth have all pictures of a real fabric", () => {
  assert.ok(files.length >= 9);
  for (const name of files) {
    const { g } = openGlb(`public/models/${name}`), used = new Set(g.meshes.flatMap((mesh) => mesh.primitives.map((p) => p.material))), cloths = g.materials.filter((m, i) => used.has(i) && m.pbrMetallicRoughness.baseColorTexture && m.extras?.neon?.part !== "pool"); // a pool is only light
    assert.ok(cloths.length, name);
    for (const m of cloths) assert.ok(m.normalTexture && m.occlusionTexture && m.pbrMetallicRoughness.metallicRoughnessTexture && m.extras?.relief?.light > 0, `${name}: ${m.name}`);
    assert.ok(fs.statSync(`public/models/${name}`).size < 2.2e6, `${name} is small enough for phones`);
  }
});

// Where a piece was repaired (room for ears, round buttons, smooth ends of a sash): at most this share of the old places moved, and none further than this (metres).
const MENDED = { "puffbeard-coat.glb": [0.1, 0.08], "puffbeard-shirt.glb": [0.12, 0.04], "puffbeard-hat-cat.glb": [0.11, 0.06], "puffbeard-hat-bear.glb": [0.11, 0.08], "rose-ribbon-skirt.glb": [0.01, 0.04] };
const LEGWEAR = /leggings|tights|socks|warmers|ankle-cuffs/; // knitted anew (tools/wardrobe/soft_legs.mjs): see the next test
const RAISED = /^(rose-ribbon|demonette-princess)/; // only the prints were raised (tools/wardrobe/raise_prints.mjs): see also snow360RaisedPrints.test.mjs and snow360PaintedLight.test.mjs
const CRUSADER = /^crusader/; // sewn anew with new shapes (tools/wardrobe/crusader.mjs): see snow360Crusader.test.mjs
const TOPS = /cardigan|bolero|claw-star-shirt|checkered-vest/; // sewn anew (tools/wardrobe/soft_tops.mjs): see snow360SoftTops.test.mjs
test("new cloth keeps the shape and the bones of the older clothes", () => {
  for (const name of files.filter((n) => RAISED.test(n) || (!LEGWEAR.test(n) && !TOPS.test(n) && !CRUSADER.test(n)))) {
    const [was, now] = [OLD + name, `public/models/${name}`].map(places), step = 0.004, cell = (v) => Math.round(v / step), all = new Set(), [share, far] = MENDED[name] || [0, 0];
    for (const p of now) for (let x = -1; x < 2; x++) for (let y = -1; y < 2; y++) for (let z = -1; z < 2; z++) all.add(`${cell(p.x) + x},${cell(p.y) + y},${cell(p.z) + z}`);
    const lost = was.filter((p) => !all.has(`${cell(p.x)},${cell(p.y)},${cell(p.z)}`)); assert.ok(lost.length <= share * was.length, `${name}: ${lost.length} of ${was.length} places moved`);
    for (const p of lost) assert.ok(now.some((q) => q.distanceTo(p) < far), `${name}: a place moved further than ${far} m`);
    assert.deepEqual(bones(`public/models/${name}`), bones(OLD + name), name);
  }
});

const solid = (file) => { const { g, acc } = openGlb(file), node = g.nodes.find((n) => n.mesh !== undefined), p = places(file), index = []; let first = 0; for (const q of g.meshes[node.mesh].primitives) { for (const i of acc(q.indices)) index.push(first + i); first += g.accessors[q.attributes.POSITION].count; } return new MeshBVH(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(Float32Array.from(p.flatMap((v) => v.toArray())), 3)).setIndex(index), { indirect: true }); };
test("leggings, socks and leg warmers knitted anew lie where the older ones lay, with the same bones and fitting shapes", () => {
  const targets = (file) => openGlb(file).g.meshes[0].extras?.targetNames || [], legwear = files.filter((n) => LEGWEAR.test(n) && !RAISED.test(n)); assert.equal(legwear.length, 36, "twelve items, three shapes of each");
  for (const name of legwear) {
    const file = `public/models/${name}`, now = solid(file), soft = /warmers|cuffs/.test(name), crease = ({ x, y, z }) => /leggings|tights/.test(name) && Math.abs(x) < 0.27 && y > 0.16 && y < 0.35 && z < -0.05, old = places(OLD + name);
    // Soft tubes have new folds, fluff and bows; leggings have about a centimetre more room in the crease below the tail, where the koala's fur came out.
    for (const [where, list, most, all] of [["", old.filter((p) => !crease(p)), ...(soft ? [0.03, 0.065] : [0.005, 0.022])], [" below the tail", old.filter(crease), 0.018, 0.022]]) { if (!list.length) continue; const far = list.map((p) => now.closestPointToPoint(p).distance).sort((a, b) => a - b), usual = far[Math.floor(0.9 * far.length)]; assert.ok(usual < most && far.at(-1) < all, `${name}${where}: ${usual.toFixed(4)}, at most ${far.at(-1).toFixed(4)} m away`); }
    assert.deepEqual(bones(file), bones(OLD + name), name); assert.deepEqual(targets(file), targets(OLD + name), name);
  }
});

test("no ear comes through the pirate hat", () => {
  for (const who of ["cat", "bear"]) {
    const hat = solid(`public/models/puffbeard-hat-${who}.glb`), skin = skinOf(who), from = V(0, 1.05, 0), ray = new THREE.Ray(from); let ears = 0;
    for (let i = 0; i < skin.bones.length; i++) {
      const p = V(...skin.p.subarray(3 * i, 3 * i + 3)); if (p.y < 1.1 || skin.bones[i].some(([bone, w]) => /Antenna/.test(bone) && w > 0.05)) continue;
      const far = p.distanceTo(from); ray.direction.copy(p).sub(from).divideScalar(far); assert.ok(!hat.raycastFirst(ray, THREE.DoubleSide, 0, far), `${who}: skin outside the hat at ${p.toArray().map((x) => x.toFixed(2))}`); ears++;
    }
    assert.ok(ears > 100);
  }
});

test("the pirate trousers reach into the boots all around both legs", () => {
  const trousers = places("public/models/puffbeard-pants.glb"), skin = skinOf(), ray = new THREE.Ray();
  for (const who of ["cat", "bear", "penguin"]) { const boots = solid(`public/models/puffbeard-boots-${who}.glb`); for (const side of [1, -1]) for (let k = 0; k < 16; k++) {
    const a = (k / 16) * 2 * Math.PI, way = V(Math.sin(a), 0, Math.cos(a)); let rim = 0;
    for (let y = 0.27; y > 0.1 && !rim; y -= 0.004) { ray.origin.set(side * 0.19, y, 0.05); ray.direction.copy(way); const leg = skin.tree.raycastFirst(ray, THREE.DoubleSide)?.distance ?? 0.2; ray.origin.addScaledVector(way, Math.max(0, leg - 0.03)); if (boots.raycastFirst(ray, THREE.DoubleSide, 0, 0.12)) rim = y; }
    const hem = Math.min(...trousers.filter((p) => { const x = p.x - side * 0.19, z = p.z - 0.05; return p.x * side > 0 && (x * way.x + z * way.z) / Math.hypot(x, z) > 0.94; }).map((p) => p.y)); assert.ok(hem < rim - 0.005, `${who}, leg ${side}, ${Math.round((a * 180) / Math.PI)} degrees: hem ${hem.toFixed(3)}, boot ${rim.toFixed(3)}`);
  } }
});
