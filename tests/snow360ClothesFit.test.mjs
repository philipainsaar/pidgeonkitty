import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { BufferAttribute, BufferGeometry, DoubleSide, Matrix3, Matrix4, Ray, Vector3 } from "three";
import { MeshBVH } from "three-mesh-bvh";
import { openCharacter, openGlb, CHARACTERS } from "../tools/character/control_rig/glb.mjs";
import { fitWeights, armPoint, readFit, sewn, slipGrid, unpackArms } from "../components/snow360ClothesFit.js";
import { fitOutfit, plainOutfit } from "../components/snow360OutfitFit.js";
import { SNOW360_GAME_CLIPS } from "../components/snow360RiderConfig.js";
import * as catalog from "../components/snow360WardrobeCatalog.js";
import * as friendFiles from "../components/snow360FriendFiles.js";

const at = (path) => new URL(`../${path}`, import.meta.url);
const file = (path) => decodeURIComponent(at(path).pathname).replace(/^\/([A-Za-z]:)/, "$1");
const json = async (path) => JSON.parse(await readFile(at(path)));
const EXTRA_MOVES = ["Idle_Breathe", "Wave_Hello", "Happy_Jump", "Shy_Wiggle", "Sleepy_Yawn", "Happy_Twirl", "Victory_Cheer", "Look_Around", "Giggle", "Big_Hug"];

test("the moves file has every move of the game, for the bones every friend has", () => {
  const { g } = openGlb(file("public/models/snow360-moves.glb"));
  const names = new Set(g.animations.map((clip) => clip.name));
  for (const name of [...SNOW360_GAME_CLIPS, ...EXTRA_MOVES]) assert.ok(names.has(name), name);
  const moved = new Set(g.animations.flatMap((clip) => clip.channels.map((c) => g.nodes[c.target.node].name)));
  for (const friend of CHARACTERS) {
    const own = new Set(openGlb(file(`public/models/alien-${friend}-wardrobe.glb`)).g.nodes.map((node) => node.name));
    for (const bone of moved) assert.ok(own.has(bone), `${friend}: ${bone}`);
  }
});

test("the game uses the newest fit settings (otherwise run tools/character/control_rig/publish.mjs)", async () => {
  assert.deepEqual(await json("public/models/snow360-clothes-fit.json"), (await json("art/character/control_rig/clothes_fit.json")).items);
});

/** One skinned mesh as the fit wants it: plain arrays in rest space. */
function partsOf(source, node, character) {
  const skin = source.g.skins[node.skin];
  const names = skin.joints.map((joint) => source.g.nodes[joint].name);
  const toRest = character.dequant(source.g, source.acc, skin);
  const toLocal = new Matrix3().setFromMatrix4(toRest.clone().invert()).elements;
  const v = new Vector3();
  return source.g.meshes[node.mesh].primitives.map((primitive) => {
    const position = Float32Array.from(source.acc(primitive.attributes.POSITION));
    for (let i = 0; i < position.length; i += 3) v.fromArray(position, i).applyMatrix4(toRest).toArray(position, i);
    return {
      position, names, toLocal, solid: true, band: source.g.materials[primitive.material].extras?.band,
      index: Uint32Array.from(source.acc(primitive.indices)),
      skinIndex: Uint16Array.from(source.acc(primitive.attributes.JOINTS_0)),
      skinWeight: Float32Array.from(source.acc(primitive.attributes.WEIGHTS_0)),
    };
  });
}

test("in a clap only covered parts of the arms are left out, and nothing else is ever missing", async () => {
  const id = "alien-cat", key = "top__daisy-buttercup-cardigan";
  const character = openCharacter(id), points = unpackArms();
  const settings = await json("public/models/snow360-clothes-fit.json");
  for (let i = 0; i < points.length / 3; i += 97) assert.equal(armPoint(...points.subarray(3 * i, 3 * i + 3)), i);
  assert.equal(armPoint(0, 1.2, 0), -1, "the head is no arm");
  const marked = Object.values(settings).filter(({ k }) => k);
  assert.ok(marked.length > 50, "otherwise run fit.mjs --all --sleeves");
  for (const fit of marked) assert.equal(readFit(fit).sunk.length, Math.ceil(points.length / 24), "made for these arms, otherwise run fit.mjs --all --sleeves");

  const garment = openGlb(file(`public${catalog.wardrobeWearFor(catalog.findWardrobeItem("top", "daisy-buttercup-cardigan"), id).url}`));
  const body = partsOf(character, character.bodyNode, character);
  const wear = (fit, name) => fitOutfit({
    bones: Object.keys(character.bind), body: { key: id, parts: body },
    garments: [{ key: name, slot: "top", fit, nodes: garment.g.nodes.filter((node) => node.skin != null && node.mesh != null).map((node) => partsOf(garment, node, character)) }],
  }).body;
  const { k, ...plain } = settings[`${id}/${key}`] ?? settings[key];
  assert.ok(k);
  const now = wear({ ...plain, k }, "marked"), before = wear(plain, "plain");
  const triangles = (index) => Array.from({ length: index.length / 3 }, (_, t) => index.subarray(3 * t, 3 * t + 3).join()).sort();
  let away = 0;
  now.forEach((part, n) => {
    const index = part.index ?? body[n].index;
    assert.deepEqual(triangles(index), triangles(before[n].index ?? body[n].index), "in all other moves the same is drawn");
    assert.equal(before[n].clap, 0);
    if (!part.clap) return;
    assert.ok(part.clap % 3 === 0 && part.clap < index.length);
    away += (index.length - part.clap) / 3;
    for (const i of index.subarray(part.clap)) assert.ok(Math.abs(body[n].position[3 * i]) > 0.25 && body[n].position[3 * i + 1] < 0.8, "only arms");
  });
  assert.ok(away > 100, `${away} triangles`);
});

test("a fitted outfit keeps every point on up to four bones, and only tucks skin in a little", async () => {
  const id = "alien-cat";
  const character = openCharacter(id);
  const settings = await json("public/models/snow360-clothes-fit.json");
  const slot = "top";
  const item = catalog.findWardrobeItem(slot, "biker-jacket");
  const garment = openGlb(file(`public${catalog.wardrobeWearFor(item, id).url}`));
  const key = `${slot}__${item.id}`;
  const job = {
    bones: Object.keys(character.bind),
    body: { key: id, parts: partsOf(character, character.bodyNode, character) },
    garments: [{
      key, slot, fit: settings[`${id}/${key}`] ?? settings[key],
      nodes: garment.g.nodes.filter((node) => node.skin != null && node.mesh != null).map((node) => partsOf(garment, node, character)),
    }],
  };
  for (const fit of [fitOutfit, plainOutfit]) {
    const result = fit(job);
    const pairs = [...job.body.parts.map((part, i) => [part, result.body[i]]),
      ...job.garments[0].nodes.flatMap((parts, n) => parts.map((part, i) => [part, result.garments[0][n][i]]))];
    assert.ok(pairs.length > 1);
    for (const [part, now] of pairs) {
      const points = part.position.length / 3;
      assert.equal(now.skinIndex.length, 4 * points);
      let worst = 0;
      for (let i = 0; i < points; i++) {
        let sum = 0;
        for (let c = 0; c < 4; c++) sum += now.skinWeight[4 * i + c];
        worst = Math.max(worst, Math.abs(sum - 1));
      }
      assert.ok(worst < 1e-4, `${fit.name}: weights add up to one (${worst})`);
      assert.ok(!now.index || (now.index.length % 3 === 0 && now.index.length <= part.index.length));
    }
    if (fit === fitOutfit) assert.ok(result.body.some(({ shift, index }) => shift || index), "skin under the jacket makes room for it");
  }
});

test("points of a hood that were never tied to a bone go along with the head", () => {
  const place = Float32Array.from([0, 1.2, 0.3, 0.1, 1.2, 0.3, 0, 1.3, 0.3, 0.3, 1.3, 0]);
  const lists = [[["Bone_014", 1]], [["Bone_014", 1]], [["Bone_014", 1]], [["neutral_bone", 1]]];
  assert.deepEqual(fitWeights(place, [0, 1, 2, 1, 3, 2], lists, null), lists.map(() => [["Bone_015", 1]]));
});

/** A flat piece of cloth or fluff, 2 x 2 points, its middle at (x, y, z). `hold` = one list for each point, or one for all. */
const patch = (x, y, z, half, hold) => ({
  position: Float32Array.from([-1, 1, 1, -1].flatMap((side, i) => [x + side * half, y + (i < 2 ? -half : half), z])),
  index: [0, 1, 2, 0, 2, 3],
  lists: Array.isArray(hold[0][0]) ? hold : [0, 1, 2, 3].map(() => hold),
});
const BACK = "Bone_010", HEAD = "Bone_015";
const shareOf = (list, bone) => list.filter(([b]) => b === bone).reduce((sum, [, x]) => sum + x, 0);

test("small pieces ride on the cloth they are sewn on", () => {
  const cloth = patch(0, 0.6, -0.35, 0.2, [0, 1, 2, 3].map(() => [[BACK, 1]]));
  const tuft = patch(0, 0.62, -0.36, 0.015, [[HEAD, 1]]), far = patch(0, 0.62, -0.5, 0.015, [[HEAD, 1]]);
  const [same, near, away] = sewn([cloth, tuft, far]);
  assert.deepEqual(same, cloth.lists, "the cloth itself keeps its hold");
  assert.ok(shareOf(near[0], BACK) > 0.999, "a tuft goes with the collar below it, not with the head behind it");
  assert.ok(near.every((list) => list === near[0]), "a piece moves as a whole");
  assert.deepEqual(away, far.lists, "what hangs far from the cloth is left alone");
});

test("a tassel stays in one piece, a sprinkle goes with the cloth right under it", () => {
  const down = [[[BACK, 1]], [[BACK, 1]], [["Bone_001", 1]], [["Bone_001", 1]]]; // held by the hips at the top, by the back at the bottom
  const cloth = patch(0, 0.5, 0.35, 0.2, down);
  const [, knob, tail] = sewn([cloth, patch(0, 0.5, 0.36, 0.02, [[HEAD, 1]]), patch(0, 0.459, 0.362, 0.02, [[HEAD, 1]])]);
  assert.equal(knob[0], tail[0]);
  const [, high, low] = sewn([cloth, patch(0, 0.506, 0.351, 0.005, [[HEAD, 1]]), patch(0, 0.495, 0.351, 0.005, [[HEAD, 1]])]);
  assert.notDeepEqual(high[0], low[0]);
});

test("pieces with a swing of their own, and pieces at the feet, keep their hold", () => {
  const cloth = patch(0, 0.5, 0.35, 0.2, [0, 1, 2, 3].map(() => [[BACK, 1]])), bow = patch(0, 0.5, 0.36, 0.02, [["Sway_1", 0.5], ["Bone_001", 0.5]]);
  assert.deepEqual(sewn([cloth, bow])[1], bow.lists);
  const shoe = patch(0.2, 0.1, 0.2, 0.1, [0, 1, 2, 3].map(() => [["Bone_005", 1]])), button = patch(0.2, 0.1, 0.21, 0.01, [["Bone_006", 1]]);
  assert.deepEqual(sewn([shoe, button])[1], button.lists);
});

test("the collar of the Rainbow jacket ends just under the fur, all the way round, and the neck beside it is always drawn", async () => {
  const settings = await json("public/models/snow360-clothes-fit.json");
  for (const friend of CHARACTERS) {
    const character = openCharacter(`alien-${friend}`), { g, acc, dequant } = character;
    const shape = (name) => {
      const node = g.nodes.find((one) => one.name === name), at = dequant(g, acc, g.skins[node.skin]), places = [], index = [], v = new Vector3();
      for (const part of g.meshes[node.mesh].primitives) {
        const raw = acc(part.attributes.POSITION), first = places.length / 3;
        for (let i = 0; i < raw.length; i += 3) places.push(...v.fromArray(raw, i).applyMatrix4(at));
        for (const i of acc(part.indices)) index.push(i + first);
      }
      return new MeshBVH(new BufferGeometry().setAttribute("position", new BufferAttribute(Float32Array.from(places), 3)).setIndex(index));
    };
    const skin = shape("QuadMesh"), jacket = shape("Rainbow_Jacket"), ray = new Ray();
    const key = "top__rainbow-jacket", drawn = slipGrid(readFit(settings[`alien-${friend}/${key}`] ?? settings[key]).slips);
    for (let deg = 20; deg <= 340; deg += 10) {
      const way = new Vector3(Math.sin(deg * Math.PI / 180), 0, Math.cos(deg * Math.PI / 180));
      const far = (bvh, y) => { ray.origin.set(0, y, 0.02); ray.direction.copy(way); return bvh.raycastFirst(ray, DoubleSide, 0.05)?.distance ?? Infinity; };
      let [narrow, high] = [Infinity, 0];
      for (let y = 0.66; y <= 0.78; y += 0.0025) { const r = far(skin, y); if (r < narrow) [narrow, high] = [r, y]; }
      let most = -Infinity; // how deep the edge lies under the fur, by the shortest way
      for (let y = high - 0.05; y <= high; y += 0.001) {
        const r = far(jacket, y);
        if (r < far(skin, y)) most = Math.max(most, skin.closestPointToPoint(new Vector3(r * way.x, y, 0.02 + r * way.z)).distance);
      }
      assert.ok(most > 0 && most < 0.03, `${friend}, ${deg} degrees: the edge lies ${Math.round(1000 * most)} mm under the fur (tools/wardrobe/soft_collar.mjs)`);
      assert.ok(drawn(narrow * way.x, high, 0.02 + narrow * way.z), `${friend}, ${deg} degrees: run soft_collar.mjs --finish after fit.mjs, then publish.mjs`);
    }
  }
});

test("the Rainbow jacket is sewn from real cloth and has no dark patches, not even under the arms", async () => {
  for (const friend of CHARACTERS) {
    const { g, acc } = openGlb(file(`public/models/alien-${friend}-wardrobe.glb`)), again = `${friend}: run tools/wardrobe/rainbow_fabric.mjs, then tools/character/split_friends.mjs`;
    const parts = g.meshes[g.nodes.find(({ name }) => name === "Rainbow_Jacket").mesh].primitives, cloth = Object.fromEntries(parts.map((part) => [g.materials[part.material].name.replace("RainbowJacket_", ""), part]));
    assert.deepEqual(Object.keys(cloth).sort(), ["Cord", "Cuff", "Gold", "Quilt", "Strap", "Zip"], again);
    for (const kind of ["Cord", "Cuff", "Quilt", "Strap", "Zip"]) { // colour, bumps, shadow and shine, and the soft lamp on the bumps
      const { normalTexture, occlusionTexture, pbrMetallicRoughness: look, extras } = g.materials[cloth[kind].material];
      assert.ok(normalTexture && occlusionTexture && look.baseColorTexture && look.metallicRoughnessTexture && extras?.relief, `${again} (${kind})`);
    }
    const colour = acc(cloth.Quilt.attributes.COLOR_0), light = Array.from({ length: colour.length / 3 }, (_, i) => Math.max(...colour.subarray(3 * i, 3 * i + 3))).sort((a, b) => a - b);
    assert.ok(light[0] > 0.3 * light[light.length >> 1], `${again}: a place is only ${(light[0] / light[light.length >> 1]).toFixed(2)} as light as the rest`);
  }
});

test("the strap on the sleeves of the Rainbow jacket stays an even band when the arms reach out", async () => {
  const motion = await json("art/character/control_rig/aliens_motion.json"), settings = await json("public/models/snow360-clothes-fit.json"), key = "top__rainbow-jacket";
  for (const friend of ["cat", "penguin"]) {
    const id = `alien-${friend}`, character = openCharacter(id), { g } = character, node = g.nodes.find(({ name }) => name === "Rainbow_Jacket"), nodes = [partsOf(character, node, character)];
    const worn = openGlb(file(`public${friendFiles.pieceFile("rainbow-jacket", id)}`)).g.materials.find(({ name }) => name === "RainbowJacket_Strap");
    assert.ok(worn.extras.band, `${friend}: run tools/wardrobe/rainbow_fabric.mjs, rainbow_set.mjs, then tools/character/split_friends.mjs`);
    const bones = Object.keys(character.bind), { garments: [[now]] } = fitOutfit({ bones, body: { key: id, parts: partsOf(character, character.bodyNode, character) }, garments: [{ key, slot: "top", fit: settings[`${id}/${key}`] ?? settings[key], nodes }] });
    const strap = nodes[0].findIndex(({ band }) => band), { position, index } = nodes[0][strap], { skinIndex, skinWeight } = now[strap], edges = new Map(), at = (p, i) => new Vector3().fromArray(p, 3 * i);
    for (let t = 0; t < index.length; t += 3) for (let k = 0; k < 3; k++) { const [a, b] = [index[t + k], index[t + (k + 1) % 3]].sort((x, y) => x - y), long = at(position, a).distanceTo(at(position, b)); if (long > 0.006) edges.set(`${a}_${b}`, [a, b, long]); }
    assert.ok(edges.size > 300, `${friend}: two straps`);
    for (const name of ["Clap_Hands", "Sit_Clap", "Drink_Tea", "Sit_Eat", "Climb_Wall"]) {
      const { deltas } = motion.clips.find((clip) => clip.name === name); let worst = 1;
      for (let f = 0; f < deltas.length; f += Math.ceil(deltas.length / 8)) {
        const pose = bones.map((bone) => new Matrix4().fromArray(deltas[f][motion.bones.indexOf(bone)] ?? new Matrix4().elements)), moved = new Float32Array(position.length), sum = new Vector3(), one = new Vector3();
        for (let i = 0; i < position.length / 3; i++) { sum.set(0, 0, 0); for (let c = 0; c < 4; c++) if (skinWeight[4 * i + c] > 0) sum.addScaledVector(one.fromArray(position, 3 * i).applyMatrix4(pose[skinIndex[4 * i + c]]), skinWeight[4 * i + c]); sum.toArray(moved, 3 * i); }
        for (const [a, b, long] of edges.values()) { const pulled = at(moved, a).distanceTo(at(moved, b)) / long; worst = Math.max(worst, pulled, 1 / pulled); }
      }
      assert.ok(worst < 1.3, `${friend}, ${name}: the strap is pulled to ${worst.toFixed(2)} times its size (holdBands in components/snow360ClothesFit.js)`);
    }
  }
});

test("hood, pants, mittens and boots of the Rainbow set are sewn from the same cloth as the jacket", async () => {
  const quilt = ({ g, bin }, material) => { const { source } = g.textures[material.pbrMetallicRoughness.baseColorTexture.index].extensions.EXT_texture_webp, view = g.bufferViews[g.images[source].bufferView]; return Buffer.from(bin.subarray(view.byteOffset || 0, (view.byteOffset || 0) + view.byteLength)).toString("base64"); };
  const whole = (m, name) => assert.ok(m.normalTexture && m.occlusionTexture && m.pbrMetallicRoughness.baseColorTexture && m.pbrMetallicRoughness.metallicRoughnessTexture && (m.extras?.relief || m.extras?.fur), name);
  let same = null;
  for (const friend of CHARACTERS) {
    const f = openCharacter(`alien-${friend}`), { g } = f, again = `${friend}: run tools/wardrobe/rainbow_set.mjs, then tools/character/split_friends.mjs`;
    for (const [name, kinds] of [["Hood", ["Cord", "Fluff", "Lining", "Quilt"]], ["Pants", ["Quilt", "Rib"]], ["Gloves", ["Cord", "Fluff", "Quilt"]], ["Jacket", null]]) {
      const looks = g.meshes[g.nodes.find((node) => node.name === `Rainbow_${name}`).mesh].primitives.map((part) => g.materials[part.material]), kindOf = (m) => m.name.split("_").at(-1);
      if (kinds) { assert.deepEqual(looks.map(kindOf).sort(), kinds, again); for (const m of looks) whole(m, `${again} (${m.name})`); }
      const cloth = quilt(f, looks.find((m) => kindOf(m) === "Quilt")); assert.equal(cloth, same ??= cloth, `${again} (${name})`);
    }
    // Every hood is tied to the head as a whole and has its two strings; nothing of it hangs lower than their balls.
    const hood = g.nodes.find((node) => node.name === "Rainbow_Hood"), skin = g.skins[hood.skin], at = f.dequant(g, f.acc, skin), low = { left: 9, right: 9 }, held = new Set();
    for (const part of g.meshes[hood.mesh].primitives) { const p = f.acc(part.attributes.POSITION), joint = f.acc(part.attributes.JOINTS_0), weight = f.acc(part.attributes.WEIGHTS_0); for (let i = 0; i < p.length / 3; i++) { const q = new Vector3(p[3 * i], p[3 * i + 1], p[3 * i + 2]).applyMatrix4(at), side = q.x < 0 ? "left" : "right"; low[side] = Math.min(low[side], q.y); for (let k = 0; k < 4; k++) if (weight[4 * i + k] > 0) held.add(g.nodes[skin.joints[joint[4 * i + k]]].name); } }
    assert.deepEqual([...held], ["Bone_014"], `${friend}: the hood moves with the head`); for (const side of ["left", "right"]) assert.ok(low[side] > 0.5 && low[side] < 0.55, `${friend}: the ${side} string of the hood ends at ${low[side].toFixed(2)}`);
    // The fluffy edge is an even roll round the face and does not spread over the forehead.
    { const part = g.meshes[hood.mesh].primitives.find((one) => /_Fluff$/.test(g.materials[one.material].name)), p = f.acc(part.attributes.POSITION), index = f.acc(part.indices), at3 = (i) => new Vector3(p[3 * i], p[3 * i + 1], p[3 * i + 2]).applyMatrix4(at); let high = 0; for (let t = 0; t < index.length; t += 3) { const [a, b, c] = [0, 1, 2].map((k) => at3(index[t + k])); if (a.y + b.y + c.y > 3 * 1.19) high += b.sub(a).cross(c.sub(a)).length() / 2; } assert.ok(high < 0.012, `${friend}: ${high.toFixed(3)} of fluff above the edge`); }
    // The star at the zip and the buttons are gold with a picture of their own.
    for (const name of ["Rainbow_ZipperTab", "Rainbow_Jacket"]) { const gold = g.meshes[g.nodes.find((node) => node.name === name).mesh].primitives.map((part) => g.materials[part.material]).filter((m) => /_Gold$/.test(m.name)); assert.equal(gold.length, 1, `${friend} ${name}`); whole(gold[0], `${friend}: run tools/wardrobe/rainbow_fabric.mjs (${name})`); assert.equal(gold[0].pbrMetallicRoughness.metallicFactor, 1); }
  }
  const boots = openGlb(file("public/models/rainbow-boots.glb")), looks = boots.g.materials.filter((m) => !/_Fluff$/.test(m.name)); for (const m of looks) whole(m, m.name);
  assert.equal(quilt(boots, looks.find((m) => m.name === "RainbowBoots_Quilt")), same, "run tools/wardrobe/rainbow_boots.mjs");
  assert.ok(boots.g.materials.find((m) => m.name === "RainbowBoots_Fluff").extras.fur, "a fluffy collar");
});
