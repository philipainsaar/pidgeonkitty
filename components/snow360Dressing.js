/**
 * Dresses a character that uses the remade moves (rider setting `wardrobe`).
 *
 *   cloneSnow360Character  a copy of the character that remembers where it came from
 *   fitSnow360Outfit       works out how one outfit sits on it (in a worker; kept, so two canvases share it)
 *   wearSnow360Outfit      puts the result on: new skin weights, nudges and covered skin, garments, swinging parts
 *
 * The cached GLBs are never changed: fitted meshes get their own geometry that shares everything untouched.
 */
import {
  BufferAttribute, BufferGeometry, DoubleSide, Group, Matrix3, Matrix4, Skeleton, Vector3,
} from "three";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";
import { rememberRestPose } from "./snow360HeldItem.js";
import { createFurShells, fluffStacks } from "./snow360GarmentFur.js";
import { createSway, createSwayBones, isSwayBone } from "./snow360HairSway.js";
import { paintItem } from "./snow360Colours.js";
import { withMetalShine } from "./snow360MetalShine.js";
import { withClothRelief } from "./snow360ClothRelief.js";
import { withFoil } from "./snow360Foil.js";
import { withGel } from "./snow360Gel.js";
import { knowArms, withReachingSleeves } from "./snow360ReachingSleeves.js";
import { withGlitter } from "./snow360Glitter.js";
import { withNeon } from "./snow360Neon.js";
import { closeAround, createPlushLayers, dyeFriend, seamOf, withPlushCoat } from "./snow360PlushCoat.js";
import { settle } from "./snow360StillShapes.js";
import { furOf } from "./snow360PlushFurs.js";
import { addStalkBones } from "./snow360Antennae.js";
import { addEarBones, earsOf } from "./snow360Ears.js";
import { readyForSnow, withSnowFold } from "./snow360SnowFold.js";
import { leanList } from "./snow360Lean.js";
import { createSharedBones, sharesBones } from "./snow360SharedBones.js";
import { armLean, hasHeadShape, onHeadShape } from "./snow360HeadShape.js";
import { createSnow360Moves, movesInfo } from "./snow360Moves.js";
import { readIdleArms, setArmEase } from "./snow360PoseLayers.js";
import { poseShape } from "./snow360PoseShapes.js";
import { isPieceFile } from "./snow360FriendFiles.js";
import { WARDROBE_MORPH_NAMES, wardrobeFitIds } from "./snow360WardrobeCatalog.js";
import { topLies } from "./snow360WearOrder.js";
import { isGoggles } from "./snow360Goggles.js";
import { outlineOf } from "./snow360StudioFrame.js";

const KEEP_OUTFITS = 6;
const KEEP_GARMENTS = 24;
const RIG = "SmartRigArmature";
const origins = new WeakMap(); // character copy -> { base, info, copies, bones, idle, own }
const outfits = new Map(); // key -> { first, final, done, users }
const described = new WeakMap(); // source mesh -> Map(shapes -> plain arrays)
const inside = new WeakMap(); // source material -> the same, drawn from both sides
const clear = new WeakMap(); // material of a lens -> the same, seen through

const isBody = (name) => name.startsWith("QuadMesh");
const solid = (material) => !material.transparent && !(material.alphaTest > 0);

/**
 * Sheer layers in one garment (e.g. the tutu's nylon petticoat under its tulle) share a
 * position, so three.js can't depth-sort them reliably: draw inner layers first.
 */
const SHEER_LAYER_ORDER = Object.freeze({
  Pastel_Tutu_Petticoat: 1,
  Pastel_Tutu_Waistband: 2,
  Pastel_Tutu_Tulle: 3,
});

function bothOrder(source, copy, visit) {
  visit(source, copy);
  source.children.forEach((child, i) => bothOrder(child, copy.children[i], visit));
}

/** A copy of a loaded character GLB. With `moves` (the loaded moves file) it can be dressed by this module; `friend` = its id, for soft ears. */
export function cloneSnow360Character(base, moves, friend) {
  const character = cloneSkinned(base.scene);
  rememberRestPose(character);
  if (!moves) return character;
  const copies = new Map();
  const bones = new Map();
  bothOrder(base.scene, character, (source, copy) => {
    if (source.isSkinnedMesh) {
      copies.set(source, copy);
      copy.frustumCulled = false; // three measures where it is once, but moves carry a friend away from there (its eyes went missing)
    }
    if (copy.isBone) bones.set(copy.name, copy);
  });
  const info = addEarBones(friend, bones, addStalkBones(friend, bones, movesInfo(moves)));
  character.userData.snow360Friend = friend;
  const idle = readIdleArms(createSnow360Moves(base, moves), bones, info.bind);
  origins.set(character, { base, info, copies, bones, idle, own: new Map() });
  return character;
}

// ---- how an outfit sits ------------------------------------------------------------------------------------------

let worker = null;
let lastJob = 0;
const waiting = new Map();

/** Runs a job in the worker; without workers (or when it breaks down) right here instead. `onPlain` gets a simple version when the real one takes long. */
function runFit(job, onPlain) {
  const here = () => import("./snow360OutfitFit.js").then(({ fitOutfit }) => fitOutfit(job));
  if (worker === null) {
    try {
      worker = new Worker(new URL("./snow360FitWorker.js", import.meta.url), { type: "module" });
      worker.onmessage = ({ data }) => {
        const task = waiting.get(data.id);
        if (data.plain) { task?.onPlain(data.plain); return; }
        waiting.delete(data.id);
        if (data.error) task?.reject(new Error(data.error));
        else task?.resolve(data.result);
      };
      worker.onerror = () => {
        worker = false;
        const tasks = [...waiting.values()];
        waiting.clear();
        for (const task of tasks) task.retry();
      };
    } catch { worker = false; }
  }
  if (!worker) return here();
  return new Promise((resolve, reject) => {
    const id = ++lastJob;
    waiting.set(id, { resolve, reject, onPlain, retry: () => here().then(resolve, reject) });
    worker.postMessage({ id, job });
  });
}

/** Shape keys of a mesh for this outfit. Garments made from the skin start with the body's resting shapes. */
function shapesOf(mesh, morphs, body) {
  const shapes = mesh.morphTargetInfluences?.slice() || [];
  for (const [name, i] of Object.entries(mesh.morphTargetDictionary || {})) {
    if (morphs[name] !== undefined) shapes[i] = morphs[name];
    else if (body && !WARDROBE_MORPH_NAMES.includes(name)) {
      const j = body.morphTargetDictionary?.[name];
      if (j !== undefined) shapes[i] = body.morphTargetInfluences[j];
    }
  }
  return shapes;
}

/** From a mesh's own (quantized) space to rest space: metres, feet at the origin. */
function toRestSpace({ skeleton }, bind) {
  const known = skeleton.bones.findIndex((bone) => bind[bone.name]);
  return new Matrix4().fromArray(bind[skeleton.bones[known].name]).multiply(skeleton.boneInverses[known]);
}

/** How high the wool of a lamb stands, for each point: the puff and its curls. */
const woolOf = ({ attributes: { _puff: puff } }, fur) => puff && fur?.wool && Float32Array.from({ length: puff.count }, (_, i) => puff.getX(i) + (puff.getX(i) > 0 ? fur.wool.length : fur.length));

/** One mesh, as plain arrays for snow360OutfitFit.js. The last two looks of a mesh are kept. `turning`: its surface may turn too. */
function describe(mesh, shapes, bind, turning) {
  const known = described.get(mesh) || described.set(mesh, new Map()).get(mesh);
  const key = `${turning} ${shapes.join()}`;
  const part = known.get(key) || readMesh(mesh, shapes, bind, turning);
  known.delete(key);
  known.set(key, part);
  if (known.size > 2) known.delete(known.keys().next().value);
  return part;
}

function readMesh(mesh, shapes, bind, turning) {
  const { geometry, skeleton } = mesh;
  const { position: at, normal: way, skinIndex: joints, skinWeight: weights } = geometry.attributes;
  const toRest = toRestSpace(mesh, bind);
  const position = new Float32Array(3 * at.count);
  const skinIndex = new Uint16Array(4 * at.count);
  const skinWeight = new Float32Array(4 * at.count);
  const active = (geometry.morphAttributes.position || []).map((morph, i) => [morph, shapes[i] || 0]).filter(([, k]) => Math.abs(k) > 1e-6);
  const v = new Vector3();
  const d = new Vector3();
  for (let i = 0; i < at.count; i++) {
    v.fromBufferAttribute(at, i);
    for (const [morph, k] of active) v.addScaledVector(d.fromBufferAttribute(morph, i), k);
    v.applyMatrix4(toRest).toArray(position, 3 * i);
    for (let c = 0; c < 4; c++) {
      skinIndex[4 * i + c] = joints.getComponent(i, c);
      skinWeight[4 * i + c] = weights.getComponent(i, c);
    }
  }
  return {
    position, skinIndex, skinWeight, solid: solid(mesh.material), clear: !!mesh.material.userData?.foil?.clear, band: mesh.material.userData?.band, flat: !!mesh.material.userData?.patch, fur: furOf(mesh.material)?.length, wool: woolOf(geometry, furOf(mesh.material)),
    index: geometry.index ? Uint32Array.from(geometry.index.array) : Uint32Array.from({ length: at.count }, (_, i) => i),
    names: skeleton.bones.map((bone) => bone.name),
    toLocal: new Matrix3().setFromMatrix4(toRest.invert()).elements,
    normal: turning && way ? Float32Array.from({ length: 3 * way.count }, (_, i) => way.getComponent(Math.floor(i / 3), i % 3)) : undefined,
  };
}

/** Meshes of one glTF node (one per material) belong together. */
function byNode(meshes) {
  const nodes = new Map();
  for (const mesh of meshes) {
    const { parent } = mesh;
    const node = parent?.isGroup && parent.parent && parent.name !== RIG ? parent : mesh;
    if (!nodes.has(node)) nodes.set(node, []);
    nodes.get(node).push(mesh);
  }
  return nodes;
}

const skinnedIn = (scene) => {
  const list = [];
  scene.traverse((object) => { if (object.isSkinnedMesh) list.push(object); });
  return list;
};

/** What is fitted: the visible meshes of the character and every garment file, each with its settings. */
function planOutfit({ base, info, bones }, { characterId, resolved, outfit, garments, fit }) {
  const ids = wardrobeFitIds(outfit, characterId);
  const settings = (id) => fit[`${characterId}/${id}`] ?? fit[id];
  const shown = (object) => {
    for (let o = object; o && o !== base.scene; o = o.parent) if (!o.visible) return false;
    return true;
  };
  const body = [];
  const plain = [];
  const clothes = new Map(); // id -> { id, nodes: [[mesh]], shapes: Map }
  const garment = (id) => clothes.get(id) || clothes.set(id, { id, nodes: [] }).get(id);
  const shapes = new Map();
  for (const [node, meshes] of byNode(skinnedIn(base.scene).filter(shown))) {
    for (const mesh of meshes) shapes.set(mesh, shapesOf(mesh, resolved.morphs));
    (isBody(node.name) ? body : plain).push(...meshes);
  }
  const main = body.find((mesh) => mesh.morphTargetDictionary);
  const skinShapes = main && { morphTargetDictionary: main.morphTargetDictionary, morphTargetInfluences: shapes.get(main) };
  for (const { url, scene } of garments) {
    const meshes = skinnedIn(scene);
    const strange = meshes.flatMap((mesh) => mesh.skeleton.bones.map((bone) => bone.name)).filter((name) => !info.bind[name] && !bones.has(name) && !isSwayBone(name));
    if (!meshes.length || strange.length) {
      console.error("SNOW360: this garment does not fit the character's skeleton:", url, [...new Set(strange)]);
      continue;
    }
    for (const mesh of meshes) shapes.set(mesh, shapesOf(mesh, resolved.garmentMorphs[url] || resolved.morphs, skinShapes));
    garment(ids.get(url)).nodes.push(...byNode(meshes).values());
  }
  return { body, plain, clothes: [...clothes.values()], shapes, settings, held: resolved.helds.map((url) => settings(ids.get(url))) };
}

/** Both arms in one outfit: the strictest garment counts. */
function strictest(settings) {
  const both = {};
  for (const one of settings) for (const [move, k] of Object.entries(one?.m || {})) both[move] = Math.max(both[move] || 0, k);
  return both;
}

async function computeOutfit(origin, request, onPlain) {
  const { info } = origin;
  const { body, plain, clothes, shapes, settings, held } = planOutfit(origin, request);
  const head = hasHeadShape(request.characterId) ? request.characterId : null;
  const goggles = request.resolved.goggles?.eyes || request.resolved.goggles?.round ? request.resolved.goggles : null;
  const part = (mesh) => describe(mesh, shapes.get(mesh), info.bind, false);
  const garmentPart = (mesh) => ({ ...describe(mesh, shapes.get(mesh), info.bind, !!head), spiky: /Spikes$/.test(mesh.material.name) }); // spikes of hair: goggles do not go round them
  const shapeKey = (meshes) => meshes.map((mesh) => shapes.get(mesh).join()).join(";");
  const beside = goggles?.round ? clothes.map(({ id, nodes }) => `${id} ${shapeKey(nodes.flat())}`).join(" ") : "";
  const job = {
    bones: info.bones,
    body: { key: `${request.characterId} ${shapeKey(body)}`, parts: body.map(part) },
    garments: clothes.map(({ id, nodes }) => ({
      ...(request.resolved.overBoots && id.startsWith("bottom__") && { overBoots: request.resolved.overBoots }),
      ...(goggles && isGoggles(id.split("__")[1]) ? { goggles: { ...goggles, id: id.split("__")[1] }, key: `${id} ${shapeKey(nodes.flat())} ${goggles.eyes} ${beside}` } : { key: `${id} ${shapeKey(nodes.flat())}` }), slot: id.split("__")[0], fit: settings(id), nodes: nodes.map((meshes) => meshes.map(garmentPart)),
    })),
    plain: plain.map(part),
    head,
    ears: info.bind.Ear_L ? request.characterId : null,
    lies: topLies(request.outfit),
  };
  const clothing = outlineOf(job.garments.map(({ nodes }) => nodes).flat(3).map((one) => one.position)).flat();
  const outline = outlineOf([...job.body.parts, ...job.plain].map((one) => one.position).concat([onHeadShape(head, clothing)]), request.resolved.lift || 0);
  const both = strictest(clothes.map(({ id }) => settings(id)));
  const holding = Object.assign({}, ...held.map((one) => one?.h || {}));
  const lean = armLean(request.characterId);
  const calm = Object.keys(both).length || Object.keys(holding).length || lean ? { both, holding, lean } : null;
  const dress = (result) => {
    const pieces = new Map(); // source mesh -> { skinIndex, skinWeight, shift, index, normal, shapes, inward }
    const add = (mesh, fitted, fit) => pieces.set(mesh, { ...fitted, shapes: shapes.get(mesh), inward: !!fit?.b });
    body.forEach((mesh, i) => add(mesh, result.body[i]));
    plain.forEach((mesh, i) => add(mesh, result.plain[i]));
    clothes.forEach(({ id, nodes }, g) => nodes.forEach((meshes, n) => meshes.forEach((mesh, i) => add(mesh, result.garments[g][n][i], settings(id)))));
    return { pieces, calm, outline, antennae: result.antennae || null, eyes: !!goggles?.eyes };
  };
  return dress(await runFit(job, (result) => onPlain(dress(result))).catch(async (error) => {
    console.error("SNOW360: this outfit could not be fitted, it is worn without the fit:", error);
    const { plainOutfit } = await import("./snow360OutfitFit.js");
    return plainOutfit(job);
  }));
}

/** Lets go of outfits nobody wears, but keeps the last few for quick changes. */
function sweep() {
  for (const [key, entry] of outfits) {
    if (outfits.size <= KEEP_OUTFITS) return;
    if (entry.users || !entry.done) continue;
    outfits.delete(key);
  }
}

/**
 * How `outfit` sits on `character`: { first, final }, two promises. `first` is what to put on as soon as possible;
 * for very detailed clothes that is a simple version, and `final` follows a little later. Kept per outfit.
 * request: { characterId, outfit, resolved, garments: [{ url, scene }], fit }
 */
export function fitSnow360Outfit(character, request) {
  const origin = origins.get(character);
  const { characterId, resolved } = request;
  const key = JSON.stringify([characterId, origin.base.scene.uuid, request.garments.map(({ scene }) => scene.uuid), resolved.helds, resolved.morphs, resolved.garmentMorphs, topLies(request.outfit), resolved.goggles, resolved.overBoots]);
  let entry = outfits.get(key);
  if (!entry) {
    entry = { users: 0, done: false, first: null, final: null };
    entry.first = new Promise((resolve, reject) => {
      entry.final = computeOutfit(origin, request, resolve);
      entry.final.then((dressed) => { entry.done = true; resolve(dressed); }, (error) => {
        reject(error);
        setTimeout(() => outfits.delete(key), 1000); // a later try starts afresh
      });
    });
  }
  outfits.delete(key);
  outfits.set(key, entry);
  return entry;
}

// ---- wearing it --------------------------------------------------------------------------------------------------

/**
 * The character's own geometry for one mesh. It shares everything the fit leaves alone with the loaded GLB and is
 * updated in place for the next outfit, so changing clothes does not build new buffers or shape-key textures.
 */
function ownGeometry(origin, source, piece) {
  const { attributes, morphAttributes, morphTargetsRelative, index } = source.geometry;
  let own = origin.own.get(source);
  if (!own) {
    const geometry = new BufferGeometry();
    geometry.name = source.geometry.name;
    for (const [name, attribute] of Object.entries(attributes)) geometry.setAttribute(name, attribute);
    geometry.morphAttributes = morphAttributes;
    geometry.morphTargetsRelative = morphTargetsRelative;
    const { count } = attributes.position;
    geometry.setAttribute("skinIndex", new BufferAttribute(new Uint16Array(4 * count), 4));
    geometry.setAttribute("skinWeight", new BufferAttribute(new Float32Array(4 * count), 4));
    own = { geometry, position: null, normal: null, pressed: null, index: null, piece: null };
  }
  origin.own.delete(source); // most recently used last
  origin.own.set(source, own);
  const { geometry } = own;
  if (own.piece === piece) return geometry;
  own.piece = piece;
  geometry.morphAttributes = morphAttributes; // settle() works them into the shape
  for (const name of ["skinIndex", "skinWeight"]) {
    geometry.attributes[name].array.set(piece[name]);
    geometry.attributes[name].needsUpdate = true;
  }
  if (piece.shift) {
    const { position } = attributes;
    own.position ??= new BufferAttribute(new Float32Array(3 * position.count), 3);
    const { array } = own.position;
    for (let i = 0; i < position.count; i++) {
      array[3 * i] = position.getX(i) + piece.shift[3 * i];
      array[3 * i + 1] = position.getY(i) + piece.shift[3 * i + 1];
      array[3 * i + 2] = position.getZ(i) + piece.shift[3 * i + 2];
    }
    own.position.needsUpdate = true;
  }
  geometry.setAttribute("position", piece.shift ? own.position : attributes.position);
  if (piece.normal) {
    own.normal ??= new BufferAttribute(new Float32Array(3 * attributes.position.count), 3);
    own.normal.array.set(piece.normal);
    own.normal.needsUpdate = true;
  }
  if (attributes.normal) geometry.setAttribute("normal", piece.normal ? own.normal : attributes.normal);
  if (piece.pressed || own.pressed) { // clothes press the fur flat (snow360PlushCoat.js)
    if (!own.pressed) geometry.setAttribute("plushPressed", own.pressed = new BufferAttribute(new Float32Array(attributes.position.count), 1));
    if (piece.pressed) own.pressed.array.set(piece.pressed);
    else own.pressed.array.fill(0);
    own.pressed.needsUpdate = true;
  }
  if (piece.index) {
    own.index ??= new BufferAttribute(new Uint32Array(index?.count ?? attributes.position.count), 1);
    own.index.array.set(piece.index);
    own.index.needsUpdate = true;
  }
  geometry.setIndex(piece.index ? own.index : index);
  geometry.setDrawRange(0, piece.index ? piece.index.length : Infinity);
  geometry.userData.snow360Clap = piece.clap ? { always: piece.index.length, clapping: piece.clap } : null; // see leanRange() in snow360Lean.js
  leanList(geometry, piece, piece.index ?? index?.array, () => own.piece === piece);
  return geometry;
}

/** Lets go of the buffers of garments that were taken off long ago. */
function tidyGarments({ own, copies }, pieces) {
  const garments = [...own.keys()].filter((source) => !copies.has(source));
  for (const source of garments.slice(0, Math.max(0, garments.length - KEEP_GARMENTS))) {
    if (pieces.has(source)) continue;
    own.get(source).geometry.dispose();
    own.delete(source);
  }
}

/** The character's whole skeleton for one mesh, plus the garment's own swinging bones. */
function wholeSkeleton(source, origin, swaying) {
  const { info, bones } = origin;
  const toRest = toRestSpace(source, info.bind);
  const list = info.bones.map((name) => bones.get(name));
  const rests = info.bones.map((name) => new Matrix4().fromArray(info.bind[name]).invert());
  const inverses = rests.map((rest) => rest.clone().multiply(toRest));
  const names = new Set(info.bones);
  source.skeleton.bones.forEach((bone, i) => {
    if (names.has(bone.name)) return;
    names.add(bone.name);
    list.push(swaying?.get(bone.name) || bones.get(info.bones[0]));
    inverses.push(source.skeleton.boneInverses[i].clone());
  });
  const skeleton = new Skeleton(list, inverses);
  if (list.length === rests.length) sharesBones(skeleton, origin.shared ??= createSharedBones(list, rests), toRest);
  return skeleton;
}

function facing(source, inward) {
  const material = withSnowFold(withPlushCoat(withReachingSleeves(withNeon(withGel(withFoil(withGlitter(withClothRelief(withMetalShine(source)))))))));
  if (!inward) return material;
  if (!inside.has(material)) {
    const copy = material.clone();
    copy.onBeforeCompile = material.onBeforeCompile; // clone() leaves these two out
    copy.customProgramCacheKey = material.customProgramCacheKey;
    copy.side = DoubleSide;
    inside.set(material, copy);
  }
  return inside.get(material);
}

/** The glass of goggles in front of the eyes: the eyes can be seen through it. */
function seenThrough(material) {
  if (!/_Lens$/.test(material.name)) return material;
  if (!clear.has(material)) {
    const copy = material.clone();
    copy.transparent = true;
    copy.opacity = 0.36;
    copy.depthWrite = false;
    clear.set(material, copy);
  }
  return clear.get(material);
}

/**
 * Puts a fitted outfit on. garments: [{ url, scene, item }]. Returns { sways, paint, takeOff };
 * paint({ itemId: hue }, friendId, look) shows each item in its chosen colour, the others as they always were, and so the friend itself.
 */
export function wearSnow360Outfit(character, entry, dressed, garments) {
  const origin = origins.get(character);
  let worn = true;
  entry.users++;
  entry.final.then((final) => {
    // The fine fit of what is already on: only the shape changes.
    if (worn && final !== dressed) for (const [source, piece] of final.pieces) ownGeometry(origin, source, piece);
  }, () => {});
  for (const [source, copy] of origin.copies) {
    const piece = dressed.pieces.get(source);
    if (!piece) continue;
    copy.geometry = ownGeometry(origin, source, piece);
    copy.material = facing(source.material, piece.inward);
    if (!copy.userData.wholeSkeleton) {
      copy.userData.wholeSkeleton = true;
      copy.bind(wholeSkeleton(source, origin), copy.bindMatrix);
      const hairs = createPlushLayers(copy);
      if (hairs.length) {
        copy.add(...hairs);
        (character.userData.snow360Plush ??= []).push(...hairs); // showPlushLayers draws as many as can be seen
      }
    }
    for (const hairs of copy.children) if (hairs.userData.furShell) hairs.geometry = copy.geometry;
  }
  const bare = [...origin.copies.values()], body = bare.find(({ material }) => material.userData?.plush?.lid);
  if (body) { closeAround(body, bare.filter(({ material }) => material.userData?.glass)); for (const line of bare) if (line.name.startsWith("BlinkCrease_")) line.material = seamOf(line, body); }

  const rig = character.getObjectByName(RIG) || character;
  const groups = [];
  const pieces = [];
  const skeletons = [];
  const sways = [];
  const items = new Map(); // item id -> its meshes, with their fluff
  for (const { url, scene, item } of garments) {
    const meshes = skinnedIn(scene).filter((mesh) => dressed.pieces.has(mesh));
    if (!meshes.length) continue;
    scene.updateMatrixWorld(true);
    const from = (scene.getObjectByName(RIG) || scene).matrixWorld.clone().invert();
    const swaying = createSwayBones(meshes.map((mesh) => mesh.skeleton), origin.bones);
    const group = new Group();
    group.name = `SNOW360_Garment_${url}`;
    items.set(item, group.children);
    for (const source of meshes) {
      const piece = dressed.pieces.get(source);
      const { shapes, inward } = piece;
      const skinned = source.clone(false);
      from.clone().multiply(source.matrixWorld).decompose(skinned.position, skinned.quaternion, skinned.scale);
      skinned.geometry = ownGeometry(origin, source, piece);
      skinned.material = facing(dressed.eyes && isGoggles(item) ? seenThrough(source.material) : source.material, inward);
      skinned.renderOrder = SHEER_LAYER_ORDER[source.material.name] ?? source.material.userData?.gel?.order ?? source.renderOrder;
      if (skinned.morphTargetInfluences) {
        // Like the body's own shapes in snow360Moves.js: those made for the old weights keep their standing share.
        skinned.morphTargetInfluences = shapes.slice();
        for (const [name, i] of Object.entries(source.morphTargetDictionary || {})) skinned.morphTargetInfluences[i] = poseShape(name, 0, 0, shapes[i]) ?? shapes[i];
      }
      const skeleton = wholeSkeleton(source, origin, swaying?.bones);
      skeletons.push(skeleton);
      knowArms(skeleton);
      skinned.bindMode = source.bindMode;
      skinned.bind(skeleton, source.bindMatrix.clone());
      skinned.frustumCulled = false;
      skinned.castShadow = false;
      skinned.receiveShadow = false;
      skinned.userData.snow360Worn = true; // long hair stays outside of what is worn on the back
      group.add(skinned);
      if (isPieceFile(url)) pieces.push(skinned);
      for (const shell of createFurShells(skinned, skeleton)) group.add(shell);
    }
    if (swaying) {
      const sway = createSway(character, swaying);
      sway.attach();
      sways.push(sway);
    }
    rig.add(group);
    groups.push(group);
  }
  readyForSnow(character);
  character.traverse((mesh) => { if (mesh.isSkinnedMesh) settle(mesh); });
  character.userData.snow360Pieces = pieces; // the game measures them when the friend lies in the snow
  const fluff = character.userData.snow360Fluff = groups.flatMap((group) => fluffStacks(group.children)); // showPlushLayers: phones draw fewer
  character.userData.snow360Antennae = dressed.antennae; // { free, outs }, each [left, right]: see createSnowPlay()
  character.userData.snow360Outline = dressed.outline; // the Style Studio camera fits it in
  tidyGarments(origin, dressed.pieces);
  setArmEase(character, dressed.calm && { ...dressed.calm, idle: origin.idle });

  return {
    sways,
    paint(colours, friendId, look) { for (const [item, meshes] of items) paintItem(meshes, item, colours?.[item]); dyeFriend(bare, friendId, look); },
    takeOff() {
      worn = false;
      if (character.userData.snow360Pieces === pieces) character.userData.snow360Pieces = null;
      if (character.userData.snow360Fluff === fluff) character.userData.snow360Fluff = null;
      for (const group of groups) group.removeFromParent();
      for (const sway of sways) sway.dispose();
      for (const skeleton of skeletons) skeleton.dispose();
      entry.users--;
      sweep();
    },
  };
}
