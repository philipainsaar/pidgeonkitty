// The Rose Ribbon outfit with raised prints (tools/wardrobe/raise_prints.mjs): bumps, shadow, shine and the neon light of the roses are new; shape and fit are those of the older outfit. Since 2026-12-31 skirt, bodice and sleeves are painted anew after a Codex picture (tools/wardrobe/rose_cloth.mjs), and the bows and small flowers of the skirt are new shapes.
import assert from "node:assert/strict";
import test from "node:test";
import sharp from "sharp";
import * as THREE from "three";
import { MeshBVH } from "three-mesh-bvh";
import { openGlb } from "../tools/character/control_rig/glb.mjs";
import { placedOf } from "../tools/wardrobe/rose_cloth.mjs";

const OLD = "art/character/control_rig/originals/new-cloth", IDS = ["top", "skirt", "sleeves", "leggings", "shoes", "hair-cat", "hair-bear", "hair-tiger", "hair-kangaroo", "hair-koala", "hair-penguin"].map((x) => `rose-ribbon-${x}`);
const both = (id) => [`${OLD}/${id}.glb`, `public/models/${id}.glb`].map(openGlb), pieces = ({ g }) => g.meshes.flatMap((m) => m.primitives);
const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
const picture = async ({ g, bin }, material) => { const t = g.textures[g.materials[material].pbrMetallicRoughness.baseColorTexture.index], v = g.bufferViews[g.images[t.extensions?.EXT_texture_webp?.source ?? t.source].bufferView], o = v.byteOffset || 0; return (await sharp(Buffer.from(bin.subarray(o, o + v.byteLength))).removeAlpha().resize(1024, 1024, { fit: "fill" }).raw().toBuffer({ resolveWithObject: true })).data; };

test("raised prints keep every point of the older clothes, their bones and their folds; only the bows and small flowers of the skirt are made anew", () => {
  for (const id of IDS) {
    const [was, now] = both(id), a = pieces(was), b = pieces(now); assert.equal(a.length, b.length, id); assert.deepEqual(now.g.nodes, was.g.nodes, id);
    a.forEach((p, k) => {
      const q = b[k], name = `${id} ${was.g.materials[p.material].name}`; assert.equal(now.g.materials[q.material].name, was.g.materials[p.material].name); if (/SkirtBows|SkirtRoses/.test(name)) return; // see below
      for (const what of ["NORMAL", "TEXCOORD_0", "JOINTS_0", "WEIGHTS_0"]) assert.ok(same(was.acc(p.attributes[what]), now.acc(q.attributes[what])), `${name}: ${what}`); assert.ok(same(was.acc(p.indices), now.acc(q.indices)), name);
      const at = [was, now].map((f, i) => { const j = [p, q][i].attributes.POSITION, list = f.acc(j), wide = list.length / f.g.accessors[j].count; return Array.from({ length: f.g.accessors[j].count }, (_, n) => list.slice(wide * n, wide * n + 3)); }), moved = at[0].filter((v, n) => Math.hypot(...v.map((x, c) => x - at[1][n][c])) > 1e-4).length;
      assert.ok(name.endsWith("Petticoat") ? moved > 0 && moved < 0.02 * at[0].length : moved === 0, `${name}: ${moved} points moved`); // only the band that came through its lace
    });
  }
});

const ANEW = /_(Top|TopBow|TopFrills|Sleeves|SleeveFrills|Skirt|Petticoat|SkirtBows|SkirtRoses)$/; // painted anew

test("leggings, shoes and hair keep the colours of the older clothes", async () => {
  for (const id of IDS.filter((x) => !/hair-(?!cat)/.test(x))) {
    const [was, now] = both(id);
    for (const p of pieces(was)) {
      const [a, b] = await Promise.all([picture(was, p.material), picture(now, p.material)]), uv = was.acc(p.attributes.TEXCOORD_0), at = was.acc(p.indices), mean = [0, 0, 0], name = was.g.materials[p.material].name; let far = 0, n = 0; if (ANEW.test(name)) continue;
      for (let t = 0; t < at.length; t += 3) { const [x, y] = [0, 1].map((c) => Math.min(1023, Math.floor(((uv[2 * at[t] + c] + uv[2 * at[t + 1] + c] + uv[2 * at[t + 2] + c]) / 3) * 1024))), i = 3 * (y * 1024 + x); let d = 0; for (let c = 0; c < 3; c++) { mean[c] += b[i + c] - a[i + c]; d += Math.abs(b[i + c] - a[i + c]) / 3; } n++; far += d; }
      assert.ok(far / n < 14, `${name}: ${(far / n).toFixed(1)} of 255 away from the older colour`); for (const m of mean) assert.ok(Math.abs(m / n) < 8, `${name}: ${(m / n).toFixed(1)} of 255 lighter or darker`);
    }
  }
});

test("the roses and ribbons glow like neon signs, the ground between them does not, and the hair only a little", async () => {
  for (const id of IDS.filter((x) => !/hair-(?!cat)/.test(x))) {
    const now = both(id)[1], hair = id.includes("hair");
    for (const p of pieces(now)) {
      const m = now.g.materials[p.material]; assert.ok(m.emissiveTexture, m.name); if (hair) { assert.ok(!m.extras.neon && Math.max(...m.emissiveFactor) < 0.7, m.name); continue; }
      assert.equal(m.extras.neon.part, "print", m.name); assert.deepEqual(m.emissiveFactor, [1, 1, 1], m.name);
      const t = now.g.textures[m.emissiveTexture.index], v = now.g.bufferViews[now.g.images[t.extensions?.EXT_texture_webp?.source ?? t.source].bufferView], lamp = (await sharp(Buffer.from(now.bin.subarray(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength))).removeAlpha().resize(1024, 1024, { fit: "fill" }).raw().toBuffer()), print = await picture(now, p.material), light = { rose: [], rest: [] }, anew = ANEW.test(m.name), cloth = (r, g, b) => (anew ? b > r && r > g && b - g > 40 : Math.abs(r - b) < 20 && r - g < 25); // the ground: violet cloth where it is painted anew, whose white lace has a soft light of its own
      const uv = now.acc(p.attributes.TEXCOORD_0), at = now.acc(p.indices);
      for (let k = 0; k < at.length; k += 3) { const [x, y] = [0, 1].map((c) => Math.min(1023, Math.floor(((uv[2 * at[k] + c] + uv[2 * at[k + 1] + c] + uv[2 * at[k + 2] + c]) / 3) * 1024))), i = 3 * (y * 1024 + x), [r, g, b] = [0, 1, 2].map((c) => print[i + c]); (r - b > 45 && r - g > 60 ? light.rose : cloth(r, g, b) ? light.rest : []).push(lamp[i]); }
      const mean = (a) => a.reduce((s, x) => s + x, 0) / (a.length || 1); if (light.rose.length > 40) assert.ok(mean(light.rose) > 130, `${m.name}: roses ${mean(light.rose) | 0}`); if (light.rest.length > 40 && light.rose.length > 40) assert.ok(mean(light.rest) < 0.75 * mean(light.rose), `${m.name}: ground ${mean(light.rest) | 0}, roses ${mean(light.rose) | 0}`);
    }
  }
});

test("the band of the petticoat stays behind its lace", () => {
  const now = openGlb("public/models/rose-ribbon-skirt.glb"), q = pieces(now).find((p) => now.g.materials[p.material].name === "RoseRibbon_Petticoat"), list = now.acc(q.attributes.POSITION), wide = list.length / now.g.accessors[q.attributes.POSITION].count, uv = now.acc(q.attributes.TEXCOORD_0), at = now.acc(q.indices);
  const p = Array.from({ length: list.length / wide }, (_, i) => new THREE.Vector3(...list.slice(wide * i, wide * i + 3))), lace = [], band = []; for (let t = 0; t < at.length; t += 3) { const v = uv[2 * at[t] + 1]; if (v > 0.818) lace.push(at[t], at[t + 1], at[t + 2]); else if (v > 0.706) band.push([at[t], at[t + 1], at[t + 2]]); }
  assert.ok(lace.length > 6000 && band.length > 2000); const tree = new MeshBVH(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(Float32Array.from(p.flatMap((v) => v.toArray())), 3)).setIndex(lace)), ray = new THREE.Ray(), high = Math.max(...lace.map((i) => p[i].y)) - 0.004, low = Math.min(...lace.map((i) => p[i].y)); let out = 0;
  for (const t of band) for (const v of [...t.map((i) => p[i]), p[t[0]].clone().add(p[t[1]]).add(p[t[2]]).divideScalar(3)]) { if (v.y > high || v.y < low) continue; ray.origin.copy(v); ray.direction.set(v.x, 0, v.z).normalize(); const front = tree.raycastFirst(ray, THREE.DoubleSide); if (front && front.distance < 0.15) continue; ray.direction.negate(); const back = tree.raycastFirst(ray, THREE.DoubleSide); if (back && back.distance < 0.06) out++; }
  assert.equal(out, 0, `${out} places come through the lace`);
});

test("the bows of the skirt are violet satin: dark folds at the knot, thin lines of light along their edges", async () => {
  const now = both("rose-ribbon-skirt")[1], p = pieces(now).find((q) => now.g.materials[q.material].name === "RoseRibbon_SkirtBows"), m = now.g.materials[p.material], paint = await picture(now, p.material), t = now.g.textures[m.emissiveTexture.index], v = now.g.bufferViews[now.g.images[t.extensions?.EXT_texture_webp?.source ?? t.source].bufferView];
  const lamp = await sharp(Buffer.from(now.bin.subarray(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength))).removeAlpha().resize(1024, 1024, { fit: "fill" }).raw().toBuffer(), uv = now.acc(p.attributes.TEXCOORD_0), at = now.acc(p.indices), tone = [], glow = [], violet = [];
  for (let k = 0; k < at.length; k += 3) for (let a = 0.1; a < 1; a += 0.2) for (let b = 0.1; a + b < 1; b += 0.2) { const [x, y] = [0, 1].map((c) => Math.min(1023, Math.floor((uv[2 * at[k] + c] * a + uv[2 * at[k + 1] + c] * b + uv[2 * at[k + 2] + c] * (1 - a - b)) * 1024))), i = 3 * (y * 1024 + x); violet.push(paint[i + 2] > paint[i] && paint[i] >= paint[i + 1] - 4); if (!violet.at(-1) && process.env.SHOW) console.log("SPOT", k / 3, x, y, ...paint.subarray(i, i + 3)); tone.push(paint[i + 2]); glow.push(lamp[i + 2]); }
  assert.ok(violet.filter((v) => !v).length < 0.004 * violet.length, `${violet.filter((v) => !v).length} of ${violet.length} places are not violet`); tone.sort((a, b) => a - b); const part = (f) => glow.filter(f).length / glow.length; assert.ok(tone[Math.floor(0.95 * tone.length)] - tone[Math.floor(0.05 * tone.length)] > 60, "folds are flat"); assert.ok(part((g) => g > 200) > 0.02 && part((g) => g > 200) < 0.35, `${part((g) => g > 200)} of the ribbon is bright`);
});

test("the new bows sit where the older ones sat, move with the same bones, and one looks into both big loops from the front", () => {
  const [was, now] = both("rose-ribbon-skirt").map((f) => { const q = pieces(f).find((o) => f.g.materials[o.material].name === "RoseRibbon_SkirtBows"), n = f.g.accessors[q.attributes.POSITION].count, raw = f.acc(q.attributes.POSITION), wide = raw.length / n; return { q, n, names: f.g.skins[0].joints.map((b) => f.g.nodes[b].name), uv: f.acc(q.attributes.TEXCOORD_0), at: f.acc(q.indices), j: f.acc(q.attributes.JOINTS_0), w: f.acc(q.attributes.WEIGHTS_0), p: Array.from({ length: n }, (_, i) => new THREE.Vector3(raw[wide * i], raw[wide * i + 1], raw[wide * i + 2])) }; }); // x: to the side, y: up, z: to the front
  const boxes = [was, now].map(({ p }) => new THREE.Box3().setFromPoints(p)); for (const e of ["min", "max"]) assert.ok(boxes[0][e].distanceTo(boxes[1][e]) < 0.16, `${e}: ${boxes[0][e].distanceTo(boxes[1][e])}`);
  const bones = ({ j, w, names }) => new Set([...j].filter((_, i) => w[i] > 0).map((b) => names[b])), old = bones(was).add("Bone_008").add("Bone_015"); /* these two: the chest, which the upper edge of the big loops goes with, as the bodice behind it does */ for (const b of bones(now)) assert.ok(old.has(b), `${b} is new`); for (let i = 0; i < now.n; i++) assert.ok(Math.abs([0, 1, 2, 3].reduce((a, k) => a + now.w[4 * i + k], 0) - 1) < 0.01);
  const tree = new MeshBVH(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(Float32Array.from([...now.at].flatMap((i) => now.p[i].toArray())), 3)), { indirect: true }), ray = new THREE.Ray(), seen = { "-1": { inside: 0, outside: 0 }, 1: { inside: 0, outside: 0 } }; // the inside of the big loops has its own place in the picture: 492 to 772 of 2048
  for (let x = -0.3; x <= 0.3; x += 0.01) for (let y = 0.1; y <= 0.36; y += 0.008) { ray.origin.set(x, y, 2); ray.direction.set(0, 0, -1); const hit = tree.raycastFirst(ray, THREE.DoubleSide); if (!hit || hit.point.z < 0) continue; const v = now.uv[2 * now.at[3 * hit.faceIndex] + 1] * 2048; if (Math.abs(x) > 0.05 && v < 780) seen[Math.sign(x)][v > 480 ? "inside" : "outside"]++; }
  for (const side of Object.values(seen)) assert.ok(side.inside > 0.12 * side.outside && side.outside > 100, JSON.stringify(seen));
});

test("skirt, bodice and sleeves: violet cloth with pink roses, green leaves and white lace", async () => {
  const shares = {}; for (const id of ["rose-ribbon-top", "rose-ribbon-skirt", "rose-ribbon-sleeves"]) {
    const now = both(id)[1]; for (const p of pieces(now)) {
      const name = now.g.materials[p.material].name.slice(11), paint = await picture(now, p.material), uv = now.acc(p.attributes.TEXCOORD_0), at = now.acc(p.indices), s = (shares[name] = { violet: 0, pink: 0, green: 0, white: 0 }); let all = 0;
      for (let k = 0; k < at.length; k += 3) { const [a, b, c] = [0, 1, 2].map((o) => [uv[2 * at[k + o]], uv[2 * at[k + o] + 1]]), size = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])); for (const [u, v] of [[0.34, 0.33], [0.7, 0.15], [0.15, 0.7], [0.15, 0.15]]) { const [x, y] = [0, 1].map((q) => Math.min(1023, Math.floor(1024 * (a[q] + u * (b[q] - a[q]) + v * (c[q] - a[q]))))), i = 3 * (y * 1024 + x), [r, g, l] = paint.subarray(i, i + 3); all += size; if (Math.min(r, g, l) > 200) s.white += size; else if (r - l > 30 && r - g > 50) s.pink += size; else if (g > r && g > l) s.green += size; else if (l > r && r > g) s.violet += size; } }
      for (const k in s) s[k] /= all;
    }
  }
  if (process.env.SHOW) console.log(shares); const more = (name, wish) => { for (const [k, v] of Object.entries(wish)) assert.ok(shares[name][k] > v, `${name}: ${k} only ${shares[name][k].toFixed(3)}`); };
  for (const name of ["Skirt", "Petticoat", "Top"]) more(name, { violet: 0.4, pink: 0.06, green: 0.01, white: 0.02 }); more("Sleeves", { violet: 0.4, pink: 0.06, green: 0.01 }); more("TopFrills", { white: 0.2, pink: 0.04 }); more("SleeveFrills", { white: 0.2 }); more("TopBow", { violet: 0.8 }); more("SkirtRoses", { pink: 0.7 });
});

test("the small flowers: one is the clasp of the bow, the others lie on the skirt between the painted roses, and none of them bends", async () => {
  const load = (f, end) => { const node = f.g.nodes.find((o) => o.mesh != null && f.g.meshes[o.mesh].primitives.some((k) => f.g.materials[k.material].name.endsWith(end))), q = f.g.meshes[node.mesh].primitives.find((o) => f.g.materials[o.material].name.endsWith(end)), place = placedOf(f, f.g.skins[node.skin]), n = f.g.accessors[q.attributes.POSITION].count, raw = f.acc(q.attributes.POSITION), wide = raw.length / n; return { q, n, uv: f.acc(q.attributes.TEXCOORD_0), j: f.acc(q.attributes.JOINTS_0), w: f.acc(q.attributes.WEIGHTS_0), at: f.acc(q.indices), p: Array.from({ length: n }, (_, i) => new THREE.Vector3(raw[wide * i], raw[wide * i + 1], raw[wide * i + 2]).applyMatrix4(place)) }; }; // every piece has a scale of its own in the file: placedOf brings them together, in metres
  const groups = ({ p }) => { const list = []; for (const v of p) { const g = list.find((o) => o.at.distanceTo(v) < 0.165); if (g) g.box.expandByPoint(v); else list.push({ at: v.clone(), box: new THREE.Box3(v.clone(), v.clone()) }); } return list.map((o) => o.box.getCenter(new THREE.Vector3())); }; // a flower is 0.12 wide
  const [was, now] = both("rose-ribbon-skirt"), flowers = load(now, "SkirtRoses"), centres = groups(flowers), clasp = (l) => l.reduce((a, b) => (b.y > a.y ? b : a)); assert.equal(centres.length, 6); assert.ok(flowers.at.length / 3 < 9000); assert.ok(clasp(centres).distanceTo(clasp(groups(load(was, "SkirtRoses")))) < 0.03, "the clasp has moved");
  const kinds = centres.map(() => new Set()); flowers.p.forEach((v, i) => kinds[centres.map((c) => c.distanceTo(v)).reduce((k, d, j, l) => (d < l[k] ? j : k), 0)].add([0, 1, 2, 3].map((k) => `${flowers.j[4 * i + k]}:${flowers.w[4 * i + k].toFixed(3)}`).join(" "))); assert.ok(kinds.every((k) => k.size === 1), "a flower must not bend");
  const skirt = load(now, "_Skirt"), paint = await picture(now, skirt.q.material), cloth = new MeshBVH(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(Float32Array.from([...skirt.at].flatMap((i) => skirt.p[i].toArray())), 3))); for (const c of centres) { if (c === clasp(centres)) continue; const own = flowers.p.filter((v) => v.distanceTo(c) < 0.09).map((v) => cloth.closestPointToPoint(v).distance), near = Math.min(...own), far = Math.max(...own); let all = 0, pink = 0;
    for (let k = 0; k < skirt.at.length; k += 3) for (const [a, b] of [[0.34, 0.33], [0.7, 0.15], [0.15, 0.7]]) { const [i, m, o] = [0, 1, 2].map((d) => skirt.at[k + d]), v = skirt.p[i].clone().multiplyScalar(a).addScaledVector(skirt.p[m], b).addScaledVector(skirt.p[o], 1 - a - b); if (v.distanceTo(c) > 0.066) continue; const [x, y] = [0, 1].map((d) => Math.min(1023, Math.floor(1024 * (skirt.uv[2 * i + d] * a + skirt.uv[2 * m + d] * b + skirt.uv[2 * o + d] * (1 - a - b))))), t = 3 * (y * 1024 + x); all++; if (paint[t] - paint[t + 2] > 30 && paint[t] - paint[t + 1] > 50) pink++; }
    const where = c.toArray().map((v) => v.toFixed(2)); assert.ok(near < 0.012 && far < 0.06, `the flower at ${where} floats: ${near.toFixed(3)} to ${far.toFixed(3)}`); assert.ok(all > 20 && pink < 0.15 * all, `the flower at ${where} lies on a rose: ${pink} of ${all}`); }
});
