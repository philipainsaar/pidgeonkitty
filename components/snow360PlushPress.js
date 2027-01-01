/**
 * How flat clothes press the fur of the body, for every point of `skin` ({ p, tri or g }): 0 = it stands freely, 1 = quite flat.
 * `length` = metres that its longest hairs stand off the skin, or a list with one number for each point: thick wool (a lamb) is not the same everywhere.
 * `distance` = how far above each point the nearest cloth lies, Infinity without any (coverage() in snow360ClothesFit.js).
 */
import { TUFTS } from "./snow360PlushFurs.js";

const EDGE = 3; // rounds over the mesh: beside an opening the fur rises again within about two centimetres
const STEP = 0.6; // how much of the pressure reaches the next point
const WOOL = { edge: 7, step: 0.8 }; // thick wool rises more slowly, or it would swell out through an opening

export function pressedFur(skin, distance, length = TUFTS.length) {
  const n = distance.length, wool = typeof length !== "number", tall = wool ? (i) => length[i] : () => length, [edge, step] = wool ? [WOOL.edge, WOOL.step] : [EDGE, STEP], pressed = new Float32Array(n), index = skin.tri ?? skin.g.index.array;
  for (let i = 0; i < n; i++) if (distance[i] < Infinity) pressed[i] = Math.min(1, Math.max(wool ? 0 : 0.35, 1.15 - distance[i] / tall(i)));
  for (let round = 0; round < edge; round++) {
    const from = pressed.slice();
    for (let t = 0; t < index.length; t += 3) {
      const [a, b, c] = [index[t], index[t + 1], index[t + 2]], most = step * Math.max(from[a], from[b], from[c]);
      for (const i of [a, b, c]) if (most > pressed[i]) pressed[i] = most;
    }
  }
  return pressed;
}
