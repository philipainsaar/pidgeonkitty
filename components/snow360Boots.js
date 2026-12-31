/**
 * High boots in wide, long trousers. The legs of the trousers are narrower than some snow boots, and when the knees bend the
 * tops of the boots would come through the cloth. So the boots are pressed in as far as the trousers are wide, and their tops,
 * which nobody sees, are not drawn. In the shop such trousers say from where on (`overBoots` in snow360WardrobeCatalog.js).
 *
 *   intoTrousers(p, trousers, top)   p = the points of the boots (x to the side, y up, z to the front, in metres),
 *                                    trousers = { bvh }, top = above this height the boots are not drawn
 *                                    → { p, gone }: the points in their new places, and 1 for each that is not drawn
 */
import { DoubleSide, Ray } from "three";

const GAP = 0.007; // between boot and cloth
const REACH = 0.25;
const SOFT = 0.02; // from the hem up the boots are pressed in little by little

export function intoTrousers(p, { bvh }, top) {
  const now = Float32Array.from(p), gone = new Uint8Array(p.length / 3), ray = new Ray();
  const middle = [[0, 0, 0], [0, 0, 0]], legOf = (i) => middle[p[i] < 0 ? 0 : 1];
  for (let i = 0; i < p.length; i += 3) if (p[i + 1] > top) legOf(i).forEach((_, k, m) => { m[k] += [p[i], p[i + 2], 1][k]; });
  for (const m of middle) { m[0] /= m[2] || 1; m[1] /= m[2] || 1; }
  const wall = (m, x, y, z) => { // how far the cloth is from the middle of the leg, this way
    ray.origin.set(m[0], y, m[1]);
    ray.direction.set(x, 0, z);
    return bvh.raycastFirst(ray, DoubleSide, 0, REACH)?.distance ?? Infinity;
  };
  for (let i = 0; i < p.length; i += 3) {
    const y = p[i + 1], m = legOf(i);
    if (!m[2]) continue; // low shoes
    const x = p[i] - m[0], z = p[i + 2] - m[1], far = Math.hypot(x, z);
    if (y > top) gone[i / 3] = 1; // also above the crotch, where there is no cloth between the legs
    if (far < 1e-5) continue;
    const cloth = wall(m, x / far, y, z / far);
    if (cloth === Infinity) continue;
    const room = Math.max(0.3 * far, cloth - GAP);
    if (far <= room) continue;
    const k = wall(m, x / far, y - SOFT, z / far) === Infinity ? 0.75 : 1, to = far + (room - far) * k;
    now[i] = m[0] + (x / far) * to;
    now[i + 2] = m[1] + (z / far) * to;
  }
  return { p: now, gone };
}
