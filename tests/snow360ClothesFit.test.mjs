import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { Matrix3, Vector3 } from "three";
import { openCharacter, openGlb, CHARACTERS } from "../tools/character/control_rig/glb.mjs";
import { fitOutfit, plainOutfit } from "../components/snow360OutfitFit.js";
import { SNOW360_GAME_CLIPS } from "../components/snow360RiderConfig.js";
import * as catalog from "../components/snow360WardrobeCatalog.js";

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
      position, names, toLocal, solid: true,
      index: Uint32Array.from(source.acc(primitive.indices)),
      skinIndex: Uint16Array.from(source.acc(primitive.attributes.JOINTS_0)),
      skinWeight: Float32Array.from(source.acc(primitive.attributes.WEIGHTS_0)),
    };
  });
}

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
