// Makes the small files the game loads for the seven friends: node tools/character/split_friends.mjs
//
//   public/models/alien-<friend>-wardrobe.glb   the friend with every built-in piece inside (the source, about 20 MB, not loaded by the game)
//     -> public/models/friends/alien-<friend>.glb     the friend alone
//     -> public/models/friends/<item>-<friend>.glb    one built-in piece of the catalog, loaded when it is worn
//     -> public/models/friends/<picture>-<hash>.webp  pictures, shared by all files that use them
//
// Shapes, weights and pictures are copied byte for byte, except the head of a friend with a shape of its own
// (components/snow360HeadShape.js, the round heads): what it wears follows in the game. Only the skin pictures of a body are made smaller
// when they are larger than BODY_PICTURE. Left out: pieces and moves nobody uses, notes from Blender, and the
// baked shadows of the pieces in WRONG_SHADOWS, which do not match their shape and made dark smudges on white fur.
// Run it again after changing a wardrobe file; tests/snow360FriendFiles.test.mjs fails when they do not match.
//
//   --out <folder>   write somewhere else, to compare first
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import * as THREE from "three";
import sharp from "sharp"; // comes with Next.js
import { CHARACTERS, REPO, fromRepo, local, openGlb } from "./control_rig/glb.mjs";
import { reshapeHead } from "./head_shape.mjs";
import { WRONG_SHADOWS } from "./control_rig/shapes.mjs";

const { WARDROBE_CATEGORIES } = await fromRepo("components/snow360WardrobeCatalog.js");
const { friendFile, pieceFile } = await fromRepo("components/snow360FriendFiles.js");

const BODY_PICTURE = 2048; // pixels; the friend is never drawn larger than the screen
const QUALITY = 90;

const at = process.argv.indexOf("--out");
const OUT = at > 0 ? path.resolve(process.argv[at + 1]) : path.join(REPO, "public");
const target = (url) => path.join(OUT, url);

/** Catalog items whose meshes are inside the friend's own file. */
const PIECES = WARDROBE_CATEGORIES.flatMap(({ items }) => items).filter((item) => item.wear?.nodes);
const PIECE_NODES = new Set(PIECES.flatMap((item) => item.wear.nodes));

const hash = (data) => createHash("sha256").update(data).digest("hex");

/** Every { index } that points at a texture inside a material. */
function* texturesOf(value) {
  if (!value || typeof value !== "object") return;
  for (const [key, child] of Object.entries(value)) {
    if (key.endsWith("Texture") && child?.index !== undefined) yield child;
    else yield* texturesOf(child);
  }
}
const imageOf = (texture) => texture.extensions?.EXT_texture_webp ?? texture;

/** Keeps the nodes `wanted` accepts (and all bones); whatever only the others used goes too. */
function keepOnly(g, wanted) {
  /** Shortens g[name] to the entries in `used`; returns the new number of an old one. */
  const shorten = (name, used) => {
    const order = [...used].sort((a, b) => a - b);
    const to = new Map(order.map((old, now) => [old, now]));
    if (g[name]) g[name] = order.map((i) => g[name][i]);
    if (!g[name]?.length) delete g[name];
    return (i) => to.get(i);
  };
  const nodes = new Set();
  const visit = (i) => {
    const node = g.nodes[i];
    if (node.mesh !== undefined && !wanted(node)) return;
    nodes.add(i);
    node.children?.forEach(visit);
  };
  g.scenes[0].nodes.forEach(visit);

  const skins = shorten("skins", new Set([...nodes].map((i) => g.nodes[i].skin).filter((i) => i !== undefined)));
  const meshes = shorten("meshes", new Set([...nodes].map((i) => g.nodes[i].mesh).filter((i) => i !== undefined)));
  for (const i of nodes) {
    const node = g.nodes[i];
    if (node.skin !== undefined) node.skin = skins(node.skin);
    if (node.mesh !== undefined) node.mesh = meshes(node.mesh);
  }
  // Of the friend's own moves the game only uses the eyelids and resting shapes (snow360Moves.js has the rest).
  for (const clip of g.animations || []) {
    clip.channels = clip.channels.filter(({ target: { node, path: what } }) => what === "weights" && nodes.has(node));
    const samplers = [...new Set(clip.channels.map((channel) => channel.sampler))];
    clip.samplers = samplers.map((i) => clip.samplers[i]);
    for (const channel of clip.channels) channel.sampler = samplers.indexOf(channel.sampler);
  }
  g.animations = g.animations?.filter((clip) => clip.channels.length);
  if (!g.animations?.length) delete g.animations;

  const node = shorten("nodes", nodes);
  for (const one of g.nodes) if (one.children) one.children = one.children.map(node).filter((i) => i !== undefined);
  for (const scene of g.scenes) scene.nodes = scene.nodes.map(node);
  for (const skin of g.skins) {
    skin.joints = skin.joints.map(node);
    if (skin.skeleton !== undefined) skin.skeleton = node(skin.skeleton);
  }
  for (const clip of g.animations || []) for (const channel of clip.channels) channel.target.node = node(channel.target.node);

  const primitives = g.meshes.flatMap((mesh) => mesh.primitives);
  const material = shorten("materials", new Set(primitives.map((part) => part.material)));
  for (const part of primitives) part.material = material(part.material);
  const uses = g.materials.flatMap((one) => [...texturesOf(one)]);
  const texture = shorten("textures", new Set(uses.map((use) => use.index)));
  for (const use of uses) use.index = texture(use.index);
  const image = shorten("images", new Set((g.textures || []).map((one) => imageOf(one).source)));
  for (const one of g.textures || []) imageOf(one).source = image(imageOf(one).source);
}

/** Leaves out baked shadows that do not match the shape. */
function dropWrongShadows(g) {
  for (const material of g.materials) if (WRONG_SHADOWS.test(material.name)) delete material.occlusionTexture;
}

/** Drops what the game never reads: unused picture coordinates and colours, and notes from Blender. */
function tidy(g) {
  for (const mesh of g.meshes) {
    const maps = mesh.primitives.flatMap((part) => [...texturesOf(g.materials[part.material])]);
    const sets = [...new Set(maps.map((use) => use.texCoord || 0))];
    for (const { attributes } of mesh.primitives) {
      for (const name of Object.keys(attributes)) {
        const [, kind, number] = name.match(/^(TEXCOORD|COLOR)_(\d+)$/) || [];
        if (kind === "COLOR" && +number > 0) delete attributes[name];
        if (kind === "TEXCOORD" && !sets.includes(+number)) delete attributes[name];
      }
    }
    if (sets.length === 1 && sets[0] > 0) { // the only set left becomes the first
      for (const { attributes } of mesh.primitives) {
        attributes.TEXCOORD_0 = attributes[`TEXCOORD_${sets[0]}`];
        delete attributes[`TEXCOORD_${sets[0]}`];
      }
      for (const use of maps) delete use.texCoord;
    }
    mesh.extras = mesh.extras?.targetNames && { targetNames: mesh.extras.targetNames };
  }
  for (const node of g.nodes) node.extras = node.extras?.wardrobeSlot && { wardrobeSlot: node.extras.wardrobeSlot };
  for (const material of g.materials) {
    const { fur, plush, glass, relief, band } = material.extras || {};
    material.extras = fur || plush || glass || relief || band ? { fur, plush, glass, relief, band } : undefined; // read by the game: fluffy clothes, the friends' coat, glass eyes, the soft lamp on raised cloth, straps that stay even
  }
  for (const list of [g.scenes, g.skins, g.animations, g.textures, g.images]) for (const one of list || []) delete one.extras;
}

const pictures = new Map(); // file name -> bytes on disk
/** Moves the pictures out of the file, into shared ones next to it. */
async function takeOutPictures(f, largest) {
  for (const image of f.g.images || []) {
    const view = f.g.bufferViews[image.bufferView];
    let data = Buffer.from(f.bin.subarray(view.byteOffset || 0, (view.byteOffset || 0) + view.byteLength));
    const { width, height } = await sharp(data).metadata();
    if (Math.max(width, height) > largest) {
      data = await sharp(data).resize(largest, largest, { fit: "inside", kernel: "lanczos3" })
        .webp({ quality: QUALITY, smartSubsample: true, effort: 6 }).toBuffer();
    }
    const name = `${image.name.replace(/[^\w-]+/g, "_").toLowerCase()}-${hash(data).slice(0, 8)}.webp`;
    if (!pictures.has(name)) {
      pictures.set(name, data.length);
      fs.writeFileSync(target(`/models/friends/${name}`), data);
    }
    delete image.bufferView;
    image.uri = name;
  }
}

/** The box around the friend with every piece on, as three.js measures it: Style Studio frames the friend with it. */
function frameOf({ g, acc }) {
  const objects = g.nodes.map((node) => {
    const object = new THREE.Bone();
    local(node).decompose(object.position, object.quaternion, object.scale);
    return object;
  });
  g.nodes.forEach((node, i) => node.children?.forEach((child) => objects[i].add(objects[child])));
  const root = new THREE.Group();
  root.add(...g.scenes[0].nodes.map((i) => objects[i]));
  root.updateMatrixWorld(true);
  const box = new THREE.Box3();
  g.nodes.forEach((node, i) => {
    if (node.mesh === undefined) return;
    const skin = g.skins[node.skin];
    const inverses = acc(skin.inverseBindMatrices);
    const skeleton = new THREE.Skeleton(skin.joints.map((j) => objects[j]), skin.joints.map((_, k) => new THREE.Matrix4().fromArray(inverses, 16 * k)));
    const { primitives, weights } = g.meshes[node.mesh];
    for (const { attributes, targets } of primitives) {
      const geometry = new THREE.BufferGeometry();
      const set = (name, size, accessor) => geometry.setAttribute(name, new THREE.BufferAttribute(Float32Array.from(acc(accessor)), size));
      set("position", 3, attributes.POSITION);
      set("skinIndex", 4, attributes.JOINTS_0);
      set("skinWeight", 4, attributes.WEIGHTS_0);
      const shown = (weights || []).map((k, t) => [k, t]).filter(([k]) => k);
      if (targets && shown.length) {
        geometry.morphTargetsRelative = true;
        geometry.morphAttributes.position = shown.map(([, t]) => new THREE.BufferAttribute(Float32Array.from(acc(targets[t].POSITION)), 3));
      }
      const mesh = new THREE.SkinnedMesh(geometry);
      if (shown.length) mesh.morphTargetInfluences = shown.map(([k]) => k);
      objects[i].add(mesh);
      mesh.updateMatrixWorld(true);
      mesh.bind(skeleton, new THREE.Matrix4());
      mesh.computeBoundingBox();
      box.union(mesh.boundingBox.clone().applyMatrix4(mesh.matrixWorld));
      objects[i].remove(mesh);
    }
  });
  return { min: box.min.toArray(), max: box.max.toArray() };
}

fs.mkdirSync(target("/models/friends"), { recursive: true });
const table = [];
for (const friend of CHARACTERS) {
  const id = `alien-${friend}`;
  const source = path.join(REPO, `public/models/${id}-wardrobe.glb`);
  const stamp = hash(fs.readFileSync(source)).slice(0, 16);
  const open = () => openGlb(source);

  async function write(url, wanted, { largest = Infinity, extras, body = false } = {}) {
    const f = open();
    keepOnly(f.g, wanted);
    if (body) reshapeHead(f, id);
    dropWrongShadows(f.g);
    tidy(f.g);
    await takeOutPictures(f, largest);
    f.g.asset.extras = { snow360Source: stamp };
    if (extras) f.g.scenes[0].extras = extras;
    f.pack(target(url));
    const own = fs.statSync(target(url)).size;
    const shared = (f.g.images || []).reduce((sum, { uri }) => sum + pictures.get(uri), 0);
    return own + shared;
  }

  const body = await write(friendFile(id), (node) => !PIECE_NODES.has(node.name) && !node.extras?.wardrobeSlot,
    { largest: BODY_PICTURE, extras: { snow360Frame: frameOf(open()) }, body: true });
  const pieces = [];
  for (const item of PIECES) pieces.push(await write(pieceFile(item.id, id), (node) => item.wear.nodes.includes(node.name)));
  table.push({ friend: id, "before (MB)": fs.statSync(source).size / 1e6, "alone (MB)": body / 1e6, "a piece, on average": pieces.reduce((a, b) => a + b, 0) / pieces.length / 1e6, "largest piece": Math.max(...pieces) / 1e6 });
}
for (const row of table) for (const key in row) if (typeof row[key] === "number") row[key] = +row[key].toFixed(2);
console.table(table);
console.log(`${pictures.size} pictures, ${([...pictures.values()].reduce((a, b) => a + b, 0) / 1e6).toFixed(1)} MB`);
