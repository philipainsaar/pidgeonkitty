/**
 * The work behind snow360Lean.js, on plain lists only, so that it can run in the background: joining points that are the same,
 * and thinner versions of a list of triangles, each with how far it is off.
 */
import { MeshoptSimplifier } from "three/addons/libs/meshopt_simplifier.module.js";

/** How far a thinner version may be off, as a share of the whole shape; each is made from the one before. */
const OFF = [0.00025, 0.0007, 0.002, 0.0055, 0.015, 0.04];
/** What a wrong slope, colour or place in the picture counts, next to a wrong place. */
const COUNT = { normal: 0.012, color: 0.03, uv: 1, plushPressed: 0.012, _wool: 0.05, _puff: 1 };
const FEWEST = 60, SAVES = 0.8, MOST = 32; // triangles; a version has to save a fifth; the tool looks at 32 numbers of each point

export const leanReady = MeshoptSimplifier.ready;
const LONGEST = new Map([[Int8Array, 127], [Uint8Array, 255], [Uint8ClampedArray, 255], [Int16Array, 32767], [Uint16Array, 65535]]);
/** The numbers of an attribute as they are meant, close together. */
function numbers({ array, size, stride, from, normalized }, count, most = size) {
  const wide = Math.min(size, most), k = normalized ? 1 / (LONGEST.get(array.constructor) ?? 1) : 1;
  if (k === 1 && wide === stride && !from && array instanceof Float32Array && array.length === count * wide) return array;
  const list = new Float32Array(count * wide); for (let i = 0; i < count; i++) for (let c = 0; c < wide; c++) list[i * wide + c] = array[i * stride + from + c] * k; return list;
}

/** Points that are the same in everything become one: the graphics card moves each of them only once. */
export function joined(attributes, index) {
  const names = Object.keys(attributes), { position } = attributes, count = position.array.length / position.stride, total = index ? index.length : count, lists = names.map((name) => numbers({ ...attributes[name], normalized: false }, count));
  const wide = names.reduce((sum, name) => sum + attributes[name].size, 0), all = new Float32Array(count * wide); let at = 0;
  names.forEach((name, n) => { const { size } = attributes[name]; for (let i = 0; i < count; i++) for (let c = 0; c < size; c++) all[i * wide + at + c] = lists[n][i * size + c] + 0; at += size; }); // + 0: there is a zero with a minus
  let size = 1; while (size < count * 2) size *= 2;
  const bits = new Uint32Array(all.buffer), table = new Int32Array(size).fill(-1), to = new Uint32Array(count), kept = [];
  for (let i = 0; i < count; i++) {
    let hash = 0; for (let c = 0; c < wide; c++) hash = Math.imul(hash ^ bits[i * wide + c], 0x9e3779b1) ^ (hash >>> 15); hash = (hash ^ (hash >>> 13)) & (size - 1);
    for (;;) {
      const other = table[hash]; if (other < 0) { table[hash] = i; to[i] = kept.length; kept.push(i); break; }
      let same = true; for (let c = 0; c < wide && same; c++) same = bits[i * wide + c] === bits[other * wide + c];
      if (same) { to[i] = to[other]; break; } hash = (hash + 1) & (size - 1);
    }
  }
  const list = new Uint32Array(total); for (let i = 0; i < total; i++) list[i] = to[index ? index[i] : i];
  const own = Object.fromEntries(names.map((name, n) => { const { size: s, normalized, array } = attributes[name], short = new array.constructor(kept.length * s); kept.forEach((from, i) => { for (let c = 0; c < s; c++) short[i * s + c] = lists[n][from * s + c]; }); return [name, { array: short, size: s, stride: s, from: 0, normalized }]; }));
  return { attributes: own, index: list };
}

/** Thinner versions of `index`: [{ index, off }], `off` in units of the shape. `moves`: its shape keys, so that eyelids can still close. */
export function leanSteps(attributes, index, counts, moves = []) {
  const { position } = attributes, count = position.array.length / position.stride, spot = numbers(position, count, 3), scale = MeshoptSimplifier.getScale(spot, 3), lists = [], weights = [];
  const adds = (list, size, weight) => { if (weights.length + size > MOST) return; lists.push([list, size]); for (let c = 0; c < size; c++) weights.push(weight); };
  for (const name of counts) if (name !== "position" && attributes[name]) {
    const list = numbers(attributes[name], count, 3), size = list.length / count; let weight = COUNT[name];
    if (name === "uv") { let low = Infinity, high = -Infinity; for (const value of list) { if (value < low) low = value; if (value > high) high = value; } weight /= Math.max(1e-6, high - low); }
    adds(list, size, weight);
  }
  for (const move of moves) { const list = numbers(move, count, 3); let far = 0; for (const value of list) far = Math.max(far, Math.abs(value)); if (far > 0.001 * scale) adds(list, 3, 1 / scale); }
  const wide = weights.length, all = new Float32Array(count * wide); let at = 0;
  for (const [list, size] of lists) { for (let i = 0; i < count; i++) for (let c = 0; c < size; c++) all[i * wide + at + c] = list[i * size + c]; at += size; }
  const steps = []; let now = index instanceof Uint32Array ? index : Uint32Array.from(index), off = 0;
  for (const much of OFF) {
    if (now.length <= 3 * FEWEST) break;
    // "Permissive": points at the seams of its picture may go, too. How far that shifts the picture counts as much as a wrong place.
    const [next, wrong] = MeshoptSimplifier.simplifyWithAttributes(now, spot, 3, all, wide, weights, null, 0, much, ["Permissive"]);
    if (!next.length) break; if (next.length > now.length * SAVES) continue;
    now = next; off += wrong * scale; steps.push({ index: next, off });
  }
  return steps;
}

export function leanJob({ attributes, index, counts, moves, joins }) {
  const count = attributes.position.array.length / attributes.position.stride, own = joins ? joined(attributes, index) : { attributes, index: index ?? Uint32Array.from({ length: count }, (_, i) => i) };
  return { index: own.index, attributes: joins ? own.attributes : null, steps: leanSteps(own.attributes, own.index, counts, moves) };
}
