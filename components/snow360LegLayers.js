/**
 * Leggings, socks and leg warmers worn together (snow360OutfitFit.js): leggings lie under socks, and both lie under leg warmers.
 * Leggings lie under shorts and trousers too.
 *
 * Every piece is made for the bare leg, so the lower one could come through the one above it. Where they overlap, the lower one is
 * pressed flat, and a thin upper one stands off a little (shorts and trousers stay as they are, a top may lie over them). Beyond the edge of the upper one the lower one gets its own thickness back softly.
 *
 * All sizes are metres at rest.
 */
import { DoubleSide, Ray, Vector3 } from "three";
import { onTop } from "./snow360ClothesFit.js";

const LAYERS = ["legs", "socks", "legwarmers"]; // from the inside to the outside
const GAP = 0.003;    // room between the two
const THIN = 0.0015;  // nothing is pressed closer to the skin than this
const NEED = THIN + GAP;
const REACH = 0.06;   // how far above the skin, and how far beyond its edge, the upper piece is looked for
const SLOPE = 0.4;    // beyond that edge the lower one may rise again this steeply
const THREAD = 0.001; // embroidery stays this much above its knit when both are pressed
const FADE = [0.018, 0.04]; // this far from the lower piece the upper one is as it was made

const slot = (id) => id.split("__")[0];
const rank = (id) => LAYERS.indexOf(slot(id));
const tucked = (a, b) => slot(a) === "legs" && slot(b) === "bottom";
const smooth = (x) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };

/** true / false = garment a lies inside / outside garment b, undefined = this rule says nothing about the two. */
export function underLegwear(ids, a, b) {
  if (tucked(ids[a], ids[b])) return true;
  if (tucked(ids[b], ids[a])) return false;
  const [x, y] = [rank(ids[a]), rank(ids[b])];
  return x < 0 || y < 0 || x === y ? undefined : x < y;
}

const [P, Q, A, B, C, U] = Array.from({ length: 6 }, () => new Vector3());
const ray = new Ray();
const near = {};

/** How a place stands off the skin: its foot there, the way from it, and how high. */
function standing(skin, place, foot, way) {
  const hit = skin.bvh.closestPointToPoint(place, near, 0, REACH);
  if (!hit) return NaN;
  foot.copy(hit.point);
  const [a, b, c] = [0, 1, 2].map((k) => 3 * skin.g.index.array[3 * hit.faceIndex + k]);
  U.crossVectors(B.fromArray(skin.p, b).sub(A.fromArray(skin.p, a)), C.fromArray(skin.p, c).sub(A)).normalize();
  way.copy(place).sub(foot);
  const far = way.length();
  const high = way.dot(U) < 0 ? -far : far;
  if (far > 0.0015) way.multiplyScalar(1 / high); else way.copy(U);
  return high;
}

/** The layer with its points moved by `to(place, foot, way, high)` = their new height, or null where they stay.
 * thick: what lies on the cloth (the cuff of a sock) may be thick, and is pressed as well. */
function moved(skin, layer, remake, box, to, thick = false) {
  const foot = new Vector3(), way = new Vector3();
  let any = false;
  const places = layer.now.map(({ position }) => {
    const out = position.slice();
    for (let i = 0; i < position.length; i += 3) {
      P.fromArray(position, i);
      if (!box.containsPoint(P)) continue;
      const high = standing(skin, P, foot, way);
      const now = Number.isNaN(high) ? null : to(P, foot, way, high);
      if (now === null || Math.abs(now - high) < 1e-5) continue;
      any = true;
      Q.copy(foot).addScaledVector(way, now).toArray(out, i);
    }
    return out;
  });
  if (!any) return layer;
  onTop(layer.now, places); // embroidery goes with the knit it lies on
  if (thick) layer.now.forEach(({ flat }, k) => {
    for (const i of new Set(flat)) {
      const high = standing(skin, P.fromArray(places[k], 3 * i), foot, way);
      const now = Number.isNaN(high) ? null : to(P, foot, way, high);
      if (now !== null && now + THREAD < high) Q.copy(foot).addScaledVector(way, now + THREAD).toArray(places[k], 3 * i);
    }
  });
  return remake(layer, layer.now.map((s, k) => ({ ...s, position: places[k] })));
}

/** ids, layers and remake as in withRoom() (snow360LayerRoom.js); skin = makeSkin() of the friend. */
export function legRoom(ids, layers, skin, remake) {
  const worn = LAYERS.map((_, k) => ids.findIndex((id) => rank(id) === k)).filter((i) => i >= 0);
  const legs = ids.findIndex((id) => slot(id) === "legs"), shorts = ids.findIndex((id) => slot(id) === "bottom");
  const pressed = worn.flatMap((upper, k) => worn.slice(0, k).map((lower) => [lower, upper]));
  if (legs >= 0 && shorts >= 0) pressed.push([legs, shorts]);
  if (!pressed.length) return layers;
  const out = layers.slice();
  const boxOf = (layer) => { layer.all.g.computeBoundingBox(); return layer.all.g.boundingBox.clone().expandByScalar(REACH); };
  for (const [lower, upper] of pressed) if (upper !== shorts) {
    const below = out[lower].all.bvh;
    out[upper] = moved(skin, out[upper], remake, boxOf(out[lower]), (place, foot, way, high) => {
      if (high >= NEED) return null;
      const hit = below.closestPointToPoint(place, near, 0, FADE[1]);
      return hit ? high + (0.8 * NEED + 0.2 * Math.max(0, high) - high) * (1 - smooth((hit.distance - FADE[0]) / (FADE[1] - FADE[0]))) : null;
    });
  }
  for (const [lower, upper] of pressed) {
    const above = out[upper].all.bvh, edge = new Vector3(), own = new Vector3(), up = new Vector3();
    out[lower] = moved(skin, out[lower], remake, boxOf(out[upper]), (place, foot, way, high) => {
      ray.origin.copy(foot).addScaledVector(way, -0.001);
      ray.direction.copy(way);
      let top = -1; // the outermost cloth above this spot, on the same leg
      for (const hit of above.raycast(ray, DoubleSide, 0, REACH)) if (hit.point.x * foot.x >= 0) top = Math.max(top, hit.distance - 0.001);
      let room;
      if (top >= 0) room = Math.max(THIN, top - GAP);
      else {
        const hit = above.closestPointToPoint(place, near, 0, REACH);
        if (!hit) return null;
        edge.copy(hit.point);
        const rim = standing(skin, edge, own, up);
        if (Number.isNaN(rim)) return null;
        room = Math.max(THIN, rim - GAP) + SLOPE * own.distanceTo(foot);
      }
      return high > room ? room : null;
    }, true);
  }
  return out;
}
