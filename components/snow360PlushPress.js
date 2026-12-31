/**
 * How flat clothes press the fur of the body, for every point of `skin` ({ p, tri or g }): 0 = it stands freely, 1 = quite flat.
 * `length` = metres that its longest hairs stand off the skin.
 * `distance` = how far above each point the nearest cloth lies, Infinity without any (coverage() in snow360ClothesFit.js).
 */
import { TUFTS } from "./snow360PlushFurs.js";

const EDGE = 3; // rounds over the mesh: beside an opening the fur rises again within about two centimetres
const STEP = 0.6; // how much of the pressure reaches the next point

export function pressedFur(skin, distance, length = TUFTS.length) {
  const n = distance.length, pressed = new Float32Array(n), index = skin.tri ?? skin.g.index.array;
  for (let i = 0; i < n; i++) if (distance[i] < Infinity) pressed[i] = Math.min(1, Math.max(0.35, 1.15 - distance[i] / length));
  for (let round = 0; round < EDGE; round++) {
    const from = pressed.slice();
    for (let t = 0; t < index.length; t += 3) {
      const [a, b, c] = [index[t], index[t + 1], index[t + 2]], most = STEP * Math.max(from[a], from[b], from[c]);
      for (const i of [a, b, c]) if (most > pressed[i]) pressed[i] = most;
    }
  }
  return pressed;
}
