// The small files of the friends (tools/character/split_friends.mjs) hold exactly what the big wardrobe files hold.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createHash } from "node:crypto";
import { CHARACTERS, REPO, openGlb } from "../tools/character/control_rig/glb.mjs";
import { hasHeadShape } from "../components/snow360HeadShape.js";
import { WRONG_SHADOWS } from "../tools/character/control_rig/shapes.mjs";
import { reshapeHead } from "../tools/character/head_shape.mjs";
import { friendFile, isPieceFile, pieceFile } from "../components/snow360FriendFiles.js";
import { WARDROBE_CATEGORIES, WARDROBE_NODE_NAMES, resolveWardrobe, wardrobeFitIds } from "../components/snow360WardrobeCatalog.js";
import { getSnow360Rider } from "../components/snow360RiderConfig.js";
import { cloneSnow360Character, fitSnow360Outfit, wearSnow360Outfit } from "../components/snow360Dressing.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";

const onDisk = (url) => path.join(REPO, "public", url);
const pieces = WARDROBE_CATEGORIES.flatMap(({ items }) => items).filter((item) => item.wear?.nodes);
const hash = (data) => createHash("sha256").update(data).digest("hex");
const fail = "run: node tools/character/split_friends.mjs";

/** The wardrobe file with the friend's own head shape: the friend itself wears it in the small file (tests/snow360HeadShape.test.mjs). */
function withHeadShape(file, id) {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), "snow360-head-"));
  try {
    const shaped = openGlb(file), out = path.join(folder, "shaped.glb");
    reshapeHead(shaped, id, (node) => !WARDROBE_NODE_NAMES.includes(node.name) && !node.extras?.wardrobeSlot);
    shaped.pack(out);
    return openGlb(out);
  } finally {
    fs.rmSync(folder, { recursive: true, force: true });
  }
}

/** Everything that makes up one mesh, with its material's pictures. */
function look({ g, acc, bin }, name) {
  const node = g.nodes.find((one) => one.name === name);
  const { primitives, weights, extras } = g.meshes[node.mesh];
  const skin = g.skins[node.skin];
  const picture = (index) => {
    const texture = g.textures[index];
    const image = g.images[(texture.extensions?.EXT_texture_webp ?? texture).source];
    if (image.uri) return fs.readFileSync(onDisk(`/models/friends/${image.uri}`));
    const { byteOffset = 0, byteLength } = g.bufferViews[image.bufferView];
    return bin.subarray(byteOffset, byteOffset + byteLength);
  };
  const parts = primitives.map((part) => {
    const maps = {};
    const material = JSON.parse(JSON.stringify(g.materials[part.material]), function (key, value) {
      if (!key.endsWith("Texture") || value?.index === undefined) return key === "extras" ? undefined : value;
      const { index, texCoord = 0, ...rest } = value;
      const sampler = g.samplers?.[g.textures[index].sampler];
      maps[key] = { picture: picture(index), at: acc(part.attributes[`TEXCOORD_${texCoord}`]) };
      return { ...rest, sampler };
    });
    const { POSITION, NORMAL, JOINTS_0, WEIGHTS_0, COLOR_0 } = part.attributes;
    return {
      material, maps, index: acc(part.indices),
      shape: [POSITION, NORMAL, JOINTS_0, WEIGHTS_0, COLOR_0].map((i) => i !== undefined && acc(i)),
      targets: (part.targets || []).map((target) => Object.entries(target).map(([kind, i]) => [kind, acc(i)])),
    };
  });
  return {
    parts, weights, names: extras?.targetNames,
    bones: skin.joints.map((i) => { const { name: bone, translation, rotation, scale } = g.nodes[i]; return { bone, translation, rotation, scale }; }),
    inverses: acc(skin.inverseBindMatrices),
  };
}

for (const friend of CHARACTERS) {
  const id = `alien-${friend}`;
  test(`${id}: the small files match the wardrobe file`, () => {
    const file = path.join(REPO, `public/models/${id}-wardrobe.glb`);
    const stamp = hash(fs.readFileSync(file)).slice(0, 16);
    const whole = openGlb(file);
    const shaped = hasHeadShape(id) ? withHeadShape(file, id) : whole;
    const own = openGlb(onDisk(friendFile(id)));
    assert.equal(own.g.asset.extras.snow360Source, stamp, fail);
    const names = own.g.nodes.filter((node) => node.mesh !== undefined).map((node) => node.name);
    assert.deepEqual(names.sort(), ["BlinkCrease_L", "BlinkCrease_R", "Eye_L", "Eye_R", "Eyelids", "QuadMesh"]);
    assert.ok(!names.some((name) => WARDROBE_NODE_NAMES.includes(name)));
    for (const name of names) {
      const before = look(shaped, name);
      const after = look(own, name);
      // The skin pictures of the cat and the bear are made smaller; everything else is the same.
      for (const list of [before.parts, after.parts]) for (const { maps } of list) for (const map of Object.values(maps)) if (name === "QuadMesh") delete map.picture;
      assert.deepEqual(after, before, name);
    }
    for (const item of pieces) {
      const piece = openGlb(onDisk(pieceFile(item.id, id)));
      assert.equal(piece.g.asset.extras.snow360Source, stamp, fail);
      const worn = piece.g.nodes.filter((node) => node.mesh !== undefined).map((node) => node.name);
      assert.deepEqual(worn.sort(), [...item.wear.nodes].sort());
      for (const name of worn) {
        const before = look(whole, name);
        // The snow pants and boots leave out baked shadows that do not match their shape (dark smudges on white fur).
        for (const { material, maps } of before.parts) if (WRONG_SHADOWS.test(material.name)) { delete material.occlusionTexture; delete maps.occlusionTexture; }
        assert.deepEqual(look(piece, name), before, `${item.id} ${name}`);
      }
    }
  });
}

test("the game loads a friend alone, and only the pieces it wears", () => {
  for (const friend of CHARACTERS) {
    const id = `alien-${friend}`;
    assert.equal(getSnow360Rider(id).desktop, friendFile(id));
    assert.ok(fs.statSync(onDisk(friendFile(id))).size < 2.5e6, `${id} stays small`);
    assert.deepEqual(resolveWardrobe({}, id).pieces, []);
    const outfit = { top: "rainbow-jacket", shoes: "panda-boots", scarf: "cosmic-scarf" };
    const { pieces: files, urls } = resolveWardrobe(outfit, id);
    assert.deepEqual([...files].sort(), ["rainbow-jacket", "panda-boots", "cosmic-scarf"].map((item) => pieceFile(item, id)).sort());
    assert.ok(files.every(isPieceFile) && !urls.some(isPieceFile));
    assert.equal(wardrobeFitIds(outfit, id).get(pieceFile("rainbow-jacket", id)), "top__rainbow-jacket");
  }
});

test("every picture in the friends folder is used", () => {
  const folder = onDisk("/models/friends");
  const used = new Set();
  for (const name of fs.readdirSync(folder)) if (name.endsWith(".glb")) for (const { uri } of openGlb(path.join(folder, name)).g.images || []) used.add(uri);
  assert.deepEqual(fs.readdirSync(folder).filter((name) => name.endsWith(".webp")).sort(), [...used].sort());
});

/** Loads a GLB like the game does, without its pictures (they need a browser). */
async function loadShapes(url) {
  const file = fs.readFileSync(onDisk(url));
  const length = file.readUInt32LE(12);
  const g = JSON.parse(file.subarray(20, 20 + length));
  g.materials = g.materials?.map(({ name }) => ({ name }));
  for (const list of ["textures", "images", "samplers"]) delete g[list];
  let json = Buffer.from(JSON.stringify(g));
  json = Buffer.concat([json, Buffer.alloc((4 - (json.length % 4)) % 4, 32)]);
  const whole = Buffer.concat([file.subarray(0, 20), json, file.subarray(20 + length)]);
  whole.writeUInt32LE(whole.length, 8);
  whole.writeUInt32LE(json.length, 12);
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  return loader.parseAsync(whole.buffer.slice(whole.byteOffset, whole.byteOffset + whole.length), "");
}

// The penguin and its relatives have one bone more than the cat and the bear.
for (const id of ["alien-cat", "alien-penguin"]) {
  test(`${id}: its own pieces are really put on`, async () => {
    const outfit = { top: "rainbow-jacket", shoes: "panda-boots" };
    const resolved = resolveWardrobe(outfit, id);
    const moves = await loadShapes("/models/snow360-moves.glb");
    const character = cloneSnow360Character(await loadShapes(friendFile(id)), moves);
    const garments = await Promise.all(resolved.pieces.map(async (url) => ({ url, scene: (await loadShapes(url)).scene })));
    const fit = JSON.parse(fs.readFileSync(onDisk("/models/snow360-clothes-fit.json")));
    const entry = fitSnow360Outfit(character, { characterId: id, outfit, resolved, garments, fit });
    const wearing = wearSnow360Outfit(character, entry, await entry.final, garments);
    const worn = [...new Set(character.userData.snow360Pieces.map((mesh) => mesh.name.replace(/_\d+$/, "")))].sort(); // a piece of several cloths has a numbered mesh for each
    assert.deepEqual(worn, ["Panda_Boots", "Rainbow_Jacket", "Rainbow_ZipperTab"]);
    wearing.takeOff();
    assert.equal(character.userData.snow360Pieces, null);
  });
}
