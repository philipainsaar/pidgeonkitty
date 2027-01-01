/**
 * Lean shapes: things far away are drawn with fewer triangles, so few that nobody can see it, and near by with nearly all of them.
 * That is what makes the game quick on a phone: a friend across the pond is as high as a thumbnail, but had as many triangles as close up.
 *
 *   lean(geometry)              for a shape that never changes any more. Points that are there several times become one, and thinner
 *                               versions follow from the background (snow360LeanWorker.js); until then it is drawn whole
 *   leanList(geometry, piece, list, still)   the same for shapes that get new lists of triangles, like a dressed friend (snow360Dressing.js)
 *   leanFriend(friend, camera, high)         draws a friend and its clothes with as many as can be seen
 *   leanDraws(mesh)             a mesh with such a shape: returns { px }, how many pixels one unit of it is long; set that before each picture
 *   leanRange(geometry, claps), leanShade(mesh, shadowCamera, claps)   put the version for a friend, or for its shadow, into the draw range
 *
 * All versions share the points and lie one behind the other in the same index: which one is drawn is only the draw range, set right
 * before the mesh is drawn. Shadows are coarser than the picture and get a version of their own.
 * What lies flat on something else needs geometry.userData.snow360Fine = 5 or so, five times as exact, or it would sink into it here and there.
 * Not for shapes that a shader bends (flags, water, weeds): a flat sheet would become two triangles, and those cannot wave.
 */
import { BufferAttribute, Matrix4, Vector3 } from "three";
import { settle } from "./snow360StillShapes.js";

let worker = null, last = 0;
const waiting = new Map();
/** In the background only: here it would stop the page for seconds. Without workers, or when that breaks down, shapes just stay whole. */
function thins(job) {
  if (worker === null) {
    try {
      worker = new Worker(new URL("./snow360LeanWorker.js", import.meta.url), { type: "module" });
      worker.onmessage = ({ data: { id, result } }) => { const done = waiting.get(id); waiting.delete(id); if (result) done?.(result); };
      worker.onerror = () => { worker = false; waiting.clear(); };
    } catch { worker = false; }
  }
  return new Promise((done) => { if (!worker) return; const id = ++last; waiting.set(id, done); worker.postMessage({ id, job }); });
}

/** An attribute as it can be sent: its numbers as they are, and how to read them. */
const plain = (one) => ({ array: one.isInterleavedBufferAttribute ? one.data.array : one.array, size: one.itemSize, stride: one.isInterleavedBufferAttribute ? one.data.stride : one.itemSize, from: one.offset ?? 0, normalized: one.normalized });
const COUNTS = ["position", "normal", "color", "uv", "plushPressed", "_wool", "_puff"];

const FEW = 600; // so few triangles are drawn in no time

/** The whole list and its thinner versions, one behind the other. */
function together(index, steps, points) {
  const starts = [0], counts = [index.length]; let total = index.length;
  for (const step of steps) { starts.push(total); counts.push(step.index.length); total += step.index.length; }
  const all = new (points < 65536 ? Uint16Array : Uint32Array)(total); all.set(index); steps.forEach((step, i) => all.set(step.index, starts[i + 1]));
  return { list: new BufferAttribute(all, 1), offs: steps.map(({ off }) => off), starts, counts };
}
const put = (geometry, { list, offs, starts, counts }) => { geometry.setIndex(list); geometry.userData.snow360Lean = { offs, starts, counts, now: 0, unit: 1 }; leanRange(geometry); };

/** For a shape that stays as it is. It must have no groups. */
export function lean(geometry) {
  if (geometry.userData.snow360Lean !== undefined || geometry.groups.length || typeof window === "undefined") return geometry;
  geometry.userData.snow360Lean = null;
  const names = Object.keys(geometry.attributes), morphs = geometry.morphAttributes.position?.length;
  thins({ attributes: Object.fromEntries(names.map((name) => [name, plain(geometry.attributes[name])])), index: geometry.index?.array, counts: COUNTS, joins: !morphs }).then(({ index, steps, attributes }) => {
    geometry.dispose(); // the graphics card forgets the old points; the shape itself goes on
    if (attributes) for (const [name, { array, size, normalized }] of Object.entries(attributes)) geometry.setAttribute(name, new BufferAttribute(array, size, normalized));
    put(geometry, together(index, steps, geometry.attributes.position.count));
  });
  return geometry;
}

const found = new WeakMap(); // piece -> its versions: an outfit that is put on again has them at once
/** Thinner versions of `list`, the triangles of this `piece` of an outfit. `still()`: whether it is still worn when they are ready. */
export function leanList(geometry, piece, list, still) {
  geometry.userData.snow360Lean = null; if (typeof window === "undefined" || !list || list.length < 3 * FEW) return;
  if (found.has(piece)) { put(geometry, found.get(piece)); return; }
  const { attributes, morphAttributes } = geometry, used = COUNTS.filter((name) => attributes[name]), points = attributes.position.count;
  thins({ attributes: Object.fromEntries(used.map((name) => [name, plain(attributes[name])])), index: list, counts: COUNTS, moves: (morphAttributes.position ?? []).map(plain) }).then(({ steps }) => {
    if (!steps.length) return; found.set(piece, together(list, steps, points)); if (still()) put(geometry, found.get(piece));
  });
}

const worn = new WeakMap(), one = new Matrix4(), size = new Vector3(), LOOKS = 20; // pictures until it looks again what a friend wears
/** One unit of a mesh on bones, in units of its friend: clothes and bodies are stored in numbers of their own. */
function unitOf(mesh, friend) {
  const { bones: [bone], boneInverses: [inverse] } = mesh.skeleton; if (!bone) return 1;
  const tall = size.setFromMatrixScale(friend.matrixWorld).x || 1; return size.setFromMatrixScale(one.multiplyMatrices(bone.matrixWorld, inverse).multiply(mesh.bindMatrix)).x / tall;
}
const TINY = 70; // a friend blinks with whole eyes and lids, or the eyes come through the lids, which lie so close on them. Not when it is hardly so many pixels high
const blinks = (lids) => Boolean(lids) && Object.entries(lids.morphTargetDictionary ?? {}).some(([name, i]) => name.startsWith("Blink_") && lids.morphTargetInfluences[i] > 0.02);
/** Draws a friend and all it wears with as many triangles as can be seen. Call it after its moves; `high`: the height of the picture in pixels. */
export function leanFriend(friend, camera, high) {
  let own = worn.get(friend); if (!own) worn.set(friend, own = { count: 0, meshes: [] });
  if (own.count++ % LOOKS === 0) { own.meshes = []; own.shaped = []; friend.traverse((mesh) => { if (!mesh.isSkinnedMesh) return; if (mesh.morphTargetInfluences?.length) own.shaped.push(mesh); if (mesh.userData.furShell) return; const { glass, plush } = mesh.material.userData, eye = Boolean(glass || plush?.short); if (plush?.short) own.lids = mesh; if (mesh.geometry.userData.snow360Lean) own.meshes.push([mesh.geometry, unitOf(mesh, friend), eye]); }); }
  for (const mesh of own.shaped) settle(mesh);
  const { elements: at } = friend.matrixWorld, { elements: eye } = camera.matrixWorld, tall = Math.hypot(at[4], at[5], at[6]);
  const away = Math.max(0.3, Math.hypot(at[12] - eye[12], at[13] + tall - eye[13], at[14] - eye[14]) - 0.7 * tall), metre = tall * 0.5 * high * camera.projectionMatrix.elements[5] / (camera.isOrthographicCamera ? 1 : away);
  const whole = metre > TINY && blinks(own.lids);
  for (const [geometry, unit, eye] of own.meshes) { const lean = geometry.userData.snow360Lean; if (lean) { lean.now = leanStep(lean.offs, eye && whole ? Infinity : metre * unit); lean.unit = tall * unit; } }
}

/** So many pixels may something be off: less than anybody sees. */
export const UNSEEN = 0.55;
/** The thinnest version that still looks the same: 0 = the whole shape. */
export function leanStep(offs, px, unseen = UNSEEN) { let step = 0; for (let i = 0; i < offs.length; i++) if (offs[i] * px <= unseen) step = i + 1; return step; }

const takes = (drawRange, { starts, counts }, step) => { drawRange.start = starts[step]; drawRange.count = counts[step]; return drawRange; };
/** `claps`: a clap leaves out a part of the whole shape, so then it is drawn whole. */
export function leanRange({ userData: { snow360Lean: own, snow360Clap: parts }, drawRange }, claps = false) {
  if (own && own.now && !claps) takes(drawRange, own, own.now); else if (own || parts) { drawRange.start = 0; drawRange.count = parts ? (claps ? parts.clapping : parts.always) : own.counts[0]; }
}

const FINEST = 2048; // dots along the side of a shadow picture
const shadeStep = (offs, unit, shadowCamera) => leanStep(offs, 0.5 * FINEST * shadowCamera.projectionMatrix.elements[5] * unit, 0.8);
/** The version for the shadow of a friend, right before it is drawn. */
export function leanShade({ geometry }, shadowCamera, claps = false) {
  const own = geometry.userData.snow360Lean; if (own && !claps) takes(geometry.drawRange, own, shadeStep(own.offs, own.unit, shadowCamera)); else leanRange(geometry, claps);
}
/** The part of its index that a mesh which stands still is drawn with for its shadow: { start, count }. */
export function shadeRange({ geometry, matrixWorld }, shadowCamera) {
  const lean = geometry.userData.snow360Lean; if (lean) return takes({}, lean, shadeStep(lean.offs, matrixWorld.getMaxScaleOnAxis(), shadowCamera));
  const { start, count } = geometry.drawRange; return { start, count: Math.min(count, (geometry.index ?? geometry.attributes.position).count - start) };
}
/** Draws a mesh that stands still with as many triangles as can be seen. */
export function leanDraws(mesh) {
  const own = { px: Infinity }, { onBeforeRender, onBeforeShadow } = mesh;
  mesh.onBeforeRender = function (...all) { onBeforeRender.apply(this, all); const { geometry } = mesh, lean = geometry.userData.snow360Lean; if (lean) takes(geometry.drawRange, lean, leanStep(lean.offs, own.px * (geometry.userData.snow360Fine ?? 1))); };
  mesh.onBeforeShadow = function (...all) { onBeforeShadow.apply(this, all); const { geometry } = mesh, lean = geometry.userData.snow360Lean; if (lean) takes(geometry.drawRange, lean, shadeStep(lean.offs, own.unit ?? mesh.matrixWorld.getMaxScaleOnAxis(), all[3])); };
  return own;
}
