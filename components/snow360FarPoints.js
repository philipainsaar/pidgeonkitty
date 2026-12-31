/**
 * How far a friend reaches: where its lowest point is while it lies in the snow, and how wide it is.
 *
 * To know that, the snowboard game moved every point of the friend and its clothes along with the bones, in every picture after a fall:
 * a hundred thousand of them, 12 to 25 milliseconds on a phone. But only a few can ever be the outermost ones: for each bone those that
 * stick out furthest to one of 26 sides. They are looked for once, and then only they are moved.
 *
 *   farPoints(geometry)    their numbers, a few hundred
 *   farPointsKnown(geometry)   whether they have been looked for
 *   reach(mesh, box)       widens `box` (in the world) by the mesh as it is posed now. Its bones and matrixWorld have to be up to date
 */
import { Box3, Vector3 } from "three";

const SIDES = []; for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) for (const z of [-1, 0, 1]) if (x || y || z) SIDES.push([x, y, z]);
const known = new WeakMap(); // the points of a shape -> their numbers
const at = new Vector3(), own = new Box3();

export const farPointsKnown = ({ attributes }) => known.has(attributes.position);

export function farPoints({ attributes: { position, skinIndex, skinWeight } }) {
  let list = known.get(position); if (list) return list;
  const bones = new Map(); // bone -> for each side the furthest point so far
  const step = position.count > 12000 ? 3 : 1; // where points lie so close together, every third is enough
  for (let i = 0; i < position.count; i += step) {
    let bone = 0, most = -1; if (skinIndex) for (let k = 0; k < 4; k++) { const share = skinWeight.getComponent(i, k); if (share > most) { most = share; bone = skinIndex.getComponent(i, k); } }
    let far = bones.get(bone); if (!far) bones.set(bone, far = SIDES.map(() => ({ is: -Infinity, point: i })));
    const x = position.getX(i), y = position.getY(i), z = position.getZ(i);
    for (let k = 0; k < SIDES.length; k++) { const s = SIDES[k], is = s[0] * x + s[1] * y + s[2] * z; if (is > far[k].is) { far[k].is = is; far[k].point = i; } }
  }
  list = Uint32Array.from(new Set([...bones.values()].flat().map(({ point }) => point))); known.set(position, list); return list;
}

export function reach(mesh, box) {
  own.makeEmpty(); for (const i of farPoints(mesh.geometry)) own.expandByPoint(mesh.getVertexPosition(i, at));
  return own.isEmpty() ? box : box.union(own.applyMatrix4(mesh.matrixWorld));
}
