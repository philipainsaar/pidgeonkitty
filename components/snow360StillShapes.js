/**
 * Shape keys that never change, worked into the shape itself.
 *
 * Every friend has eight shape keys at its shoulders, and many clothes have some, too. They are always on, always equally strong: they
 * belong to how a friend stands. But the graphics card added them up again for each point in each picture, and a small phone (vivo, Adreno 613)
 * spent half of its time with that. So here they are added up once, and then the shape has no shape keys any more.
 *
 *   settle(mesh)   call it when a friend is dressed, and before each picture. If a shape key does change after all, the shape is made
 *                  anew; if it changes again and again, it gets its shape keys back
 *
 * Not for eyelids and the lines of closed eyes: those move.
 */
import { BufferAttribute } from "three";

const MOVES = /^(Blink|LidFix|Eye_?Closed|Crease)/i, OFTEN = 4, CALM = 60; // changes; looks without one until the count starts again
const known = new WeakMap(); // shape -> { morphs, base, position, normal, now, changes, calm }, or null: has none, or they move

// While one movement goes over into another, the same value comes out as 0.9640001 or 0.9639999. That is no change: nobody could see it.
const SAME = 0.0005, same = (a, b) => { for (let i = 0; i < b.length; i++) if (Math.abs(a[i] - b[i]) > SAME) return false; return a.length === b.length; };

/** `base` plus as much of each of `morphs` as `shares` says, for every point: a plain list, three numbers each. */
export function summed(base, morphs, shares) {
  const { count } = base, list = new Float32Array(3 * count);
  for (let i = 0; i < count; i++) { list[3 * i] = base.getX(i); list[3 * i + 1] = base.getY(i); list[3 * i + 2] = base.getZ(i); }
  morphs.forEach((morph, k) => {
    const share = shares[k]; if (!share) return;
    for (let i = 0; i < count; i++) { list[3 * i] += share * morph.getX(i); list[3 * i + 1] += share * morph.getY(i); list[3 * i + 2] += share * morph.getZ(i); }
  });
  return list;
}

/** Directions of length one, as short numbers: the graphics card reads them quicker. */
function directions(list, count) {
  const short = new Int16Array(4 * count);
  for (let i = 0; i < count; i++) { const k = 32767 / (Math.hypot(list[3 * i], list[3 * i + 1], list[3 * i + 2]) || 1); for (let c = 0; c < 3; c++) short[4 * i + c] = Math.round(k * list[3 * i + c]); }
  return new BufferAttribute(short, 4, true);
}

function knows(mesh) {
  const { geometry, morphTargetDictionary: names = {} } = mesh, { morphAttributes: morphs } = geometry;
  const moves = !morphs.position?.length || !geometry.morphTargetsRelative || morphs.color || Object.keys(names).some((name) => MOVES.test(name)) || /^BlinkCrease/.test(mesh.name);
  const own = moves ? null : { morphs, base: null, position: null, normal: null, now: [], changes: 0, calm: 0 };
  known.set(geometry, own); return own;
}

export function settle(mesh) {
  const { geometry, morphTargetInfluences: shares } = mesh; if (!shares?.length) return;
  const own = known.has(geometry) ? known.get(geometry) : knows(mesh); if (!own) return;
  const { attributes } = geometry, fresh = attributes.position !== own.position; // it was dressed anew (ownGeometry in snow360Dressing.js)
  if (!fresh && same(own.now, shares)) { if (++own.calm > CALM) own.changes = 0; return; }
  if (fresh) own.base = { position: attributes.position, normal: attributes.normal }; else own.changes++;
  own.calm = 0; own.now = Array.from(shares);
  if (own.changes > OFTEN) { // they move after all
    geometry.setAttribute("position", own.base.position); if (own.base.normal) geometry.setAttribute("normal", own.base.normal);
    geometry.morphAttributes = own.morphs; known.set(geometry, null); return;
  }
  const position = summed(own.base.position, own.morphs.position, own.now);
  if (own.position?.array.length === position.length) { own.position.array.set(position); own.position.needsUpdate = true; } else own.position = new BufferAttribute(position, 3);
  geometry.setAttribute("position", own.position);
  if (own.base.normal && own.morphs.normal) {
    const normal = directions(summed(own.base.normal, own.morphs.normal, own.now), own.base.normal.count);
    if (own.normal?.array.length === normal.array.length) { own.normal.array.set(normal.array); own.normal.needsUpdate = true; } else own.normal = normal;
    geometry.setAttribute("normal", own.normal);
  }
  geometry.morphAttributes = {};
}
