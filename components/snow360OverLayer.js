/**
 * Clothes that are worn over any top, like an open cardigan: hoodies, puffy jackets, ruffles and long gloves are pressed flat
 * where such a piece covers them, all the way down the sleeves, and puff out again at its hem, its collar and its cuffs
 * (snow360OutfitFit.js). The piece itself stays as it was made: it keeps enough room above the fur.
 *
 * All sizes are metres at rest.
 */
import { DoubleSide, Ray, Vector3 } from "three";
import { ARM_CHAINS, bvhOf } from "./snow360ClothesFit.js";

const OVER = new Set(["scarf__ribbon-doll-jacket", "scarf__surfpop-soda-hoodie", "scarf__surfpop-club-hoodie", "scarf__surfpop-shark-hoodie", "scarf__sugar-punk-jacket", "scarf__cyberdream-sleeves", "scarf__surf-wave-shoulders", "scarf__surf-jelly-shoulders", "scarf__surf-sunset-shoulders", "scarf__dream-cloud-shoulders", "scarf__dream-candy-shoulders", "scarf__dream-neon-shoulders", "scarf__prism-crystal-shoulders", "scarf__prism-aurora-shoulders", "scarf__prism-glass-shoulders", "scarf__prism-ruby-shoulders", "scarf__prism-jewel-shoulders", "scarf__prism-royal-shoulders", "gloves__surf-wave-gloves", "gloves__surf-jelly-gloves", "gloves__surf-sunset-gloves", "gloves__dream-cloud-gloves", "gloves__dream-candy-gloves", "gloves__dream-neon-gloves", "gloves__prism-crystal-gloves", "gloves__prism-aurora-gloves", "gloves__prism-glass-gloves", "gloves__prism-ruby-gloves", "gloves__prism-jewel-gloves", "gloves__prism-royal-gloves", "gloves__tide-wave-cuffs", "gloves__tide-bubble-cuffs", "gloves__tide-monster-cuffs"]);
const ARMS = new Set(ARM_CHAINS.flat(2));
const SLEEVES = new Set(["scarf__cyberdream-sleeves", "scarf__surf-wave-shoulders", "scarf__surf-jelly-shoulders", "scarf__surf-sunset-shoulders", "scarf__dream-cloud-shoulders", "scarf__dream-candy-shoulders", "scarf__dream-neon-shoulders", "scarf__prism-crystal-shoulders", "scarf__prism-aurora-shoulders", "scarf__prism-glass-shoulders", "scarf__prism-ruby-shoulders", "scarf__prism-jewel-shoulders", "scarf__prism-royal-shoulders", "gloves__surf-wave-gloves", "gloves__surf-jelly-gloves", "gloves__surf-sunset-gloves", "gloves__dream-cloud-gloves", "gloves__dream-candy-gloves", "gloves__dream-neon-gloves", "gloves__prism-crystal-gloves", "gloves__prism-aurora-gloves", "gloves__prism-glass-gloves", "gloves__prism-ruby-gloves", "gloves__prism-jewel-gloves", "gloves__prism-royal-gloves", "gloves__tide-wave-cuffs", "gloves__tide-bubble-cuffs", "gloves__tide-monster-cuffs"]); // sleeves alone: only what lies on the arms goes flat, not the shirt beside them
const PADS = new Set(["scarf__surf-wave-shoulders", "scarf__surf-jelly-shoulders", "scarf__surf-sunset-shoulders", "scarf__dream-cloud-shoulders", "scarf__dream-candy-shoulders", "scarf__dream-neon-shoulders", "scarf__prism-crystal-shoulders", "scarf__prism-aurora-shoulders", "scarf__prism-glass-shoulders", "scarf__prism-ruby-shoulders", "scarf__prism-jewel-shoulders", "scarf__prism-royal-shoulders"]); // shoulder pads end above the elbow: gloves stay as they are
const HANDS = new Set(["gloves__surf-wave-gloves", "gloves__surf-jelly-gloves", "gloves__surf-sunset-gloves", "gloves__dream-cloud-gloves", "gloves__dream-candy-gloves", "gloves__dream-neon-gloves", "gloves__prism-crystal-gloves", "gloves__prism-aurora-gloves", "gloves__prism-glass-gloves", "gloves__prism-ruby-gloves", "gloves__prism-jewel-gloves", "gloves__prism-royal-gloves", "gloves__tide-wave-cuffs", "gloves__tide-bubble-cuffs", "gloves__tide-monster-cuffs"]); // hard hand pads: every sleeve goes flat under them, also that of a jacket
const UNDER = new Set(["top", "suit", "gloves"]);
/** Whether garment `id` lies under such a piece. */
const goesUnder = (piece, id) => {
  if (HANDS.has(id)) return false;
  if (HANDS.has(piece)) return slotOf(id) === "top" || slotOf(id) === "suit" || (OVER.has(id) && !PADS.has(id));
  return UNDER.has(slotOf(id)) && !(PADS.has(piece) && slotOf(id) === "gloves");
};
const HIGH = 0.24;   // cloth further from the skin than this is left alone
const REACH = 0.12;  // the piece is looked for this far above the skin
const GAP = 0.006;   // room that stays under it
const THIN = 0.003;  // nothing is pressed closer to the skin than this
const CALM = 0.6;    // cloth below this share of the room stays where it is, so layers keep their order
const FLAT = 0.022;  // this far beyond its edges the cloth stays flat ...
const FADE = 0.05;   // ... and over this distance it gets its own thickness back
const AROUND = FLAT + FADE;
const NEAR_HANDS = [0.01, 0.035]; // the same two distances beside hand pads: short, so that the shoulder keeps its folds
const HOLD = 0.035;  // this far inside an opening the cloth moves with the piece completely
const FEW = 0.004;   // fewer points than this share in the way: nothing to do
const CELL = 0.011;
const HOOD_UP = 0.95; // a garment that reaches higher than this has its hood up: what is closer to the head stays there

const smooth = (x) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };
const slotOf = (id) => id.split("__")[0];

/** true / false = garment a lies inside / outside garment b because one of them is such a piece, undefined = neither is. */
export function underPiece(ids, a, b) {
  if (OVER.has(ids[b]) && goesUnder(ids[b], ids[a])) return true;
  if (OVER.has(ids[a]) && goesUnder(ids[a], ids[b])) return false;
  return undefined;
}

/** How far a height above the skin goes down when the room ends at `room`. */
export function flattened(high, room) {
  const calm = CALM * room;
  return high <= calm ? high : calm + (room - calm) * (1 - Math.exp((calm - high) / (room - calm)));
}

const trunks = new WeakMap();
/** The skin without the head: collars and folded hoods lie on the shoulders, even where the cheeks are closer. */
function trunkOf(skin) {
  if (trunks.has(skin)) return trunks.get(skin);
  const parts = skin.share.length / skin.arm.length; // the last one is the head
  const isHead = (i) => skin.share[i * parts + parts - 1] > 0.5;
  const index = [];
  for (let t = 0; t < skin.tri.length; t += 3) if (![0, 1, 2].every((c) => isHead(skin.tri[t + c]))) index.push(skin.tri[t], skin.tri[t + 1], skin.tri[t + 2]);
  const { bvh, g } = bvhOf(skin.p, new Uint32Array(index));
  const trunk = { bvh, index: g.index.array };
  trunks.set(skin, trunk);
  return trunk;
}

/** Points in a box of cells, each cell with the smallest value put into it. */
function cells(box) {
  const size = [0, 1, 2].map((c) => Math.ceil((box[1][c] - box[0][c]) / CELL) + 1);
  const least = new Float32Array(size[0] * size[1] * size[2]).fill(Infinity);
  const at = (p, i) => [0, 1, 2].map((c) => Math.round((p[3 * i + c] - box[0][c]) / CELL));
  return {
    put(p, i, value) {
      const [x, y, z] = at(p, i);
      if (x < 0 || y < 0 || z < 0 || x >= size[0] || y >= size[1] || z >= size[2]) return;
      const cell = (x * size[1] + y) * size[2] + z;
      if (value < least[cell]) least[cell] = value;
    },
    /** visit(value, distance) for every filled cell within `far` of point i. */
    near(p, i, far, visit) {
      const [x, y, z] = at(p, i);
      const r = Math.ceil(far / CELL);
      for (let a = Math.max(0, x - r); a <= Math.min(size[0] - 1, x + r); a++) {
        for (let b = Math.max(0, y - r); b <= Math.min(size[1] - 1, y + r); b++) {
          for (let c = Math.max(0, z - r); c <= Math.min(size[2] - 1, z + r); c++) {
            const value = least[(a * size[1] + b) * size[2] + c];
            if (value === Infinity) continue;
            const away = Math.hypot(a - x, b - y, c - z) * CELL;
            if (away < far) visit(value, away);
          }
        }
      }
    },
  };
}

const ray = new Ray();
const _p = new Vector3();
const _way = new Vector3();

/** Whether gloves lie free in a see-through sleeve: then they stay on the arm as they are, because they are seen in there. */
function liesFree(inner, piece, skin) {
  const clear = piece.solid.clear;
  if (!clear) return false;
  const { p } = inner.under;
  const trunk = trunkOf(skin);
  let covered = 0;
  let poking = 0;
  for (let i = 0; i < p.length; i += 9) {
    const spot = trunk.bvh.closestPointToPoint(_p.fromArray(p, i), {}, 0, HIGH);
    if (!spot || spot.distance < 1e-4) continue;
    ray.origin.copy(spot.point);
    ray.direction.subVectors(_p, spot.point).divideScalar(spot.distance);
    const above = clear.bvh.raycastFirst(ray, DoubleSide, 0, REACH);
    if (!above) continue;
    covered++;
    if (spot.distance > above.distance - THIN) poking++;
  }
  return poking < FEW * covered;
}

/** The bones of a layer's welded point. */
function listAt(layer, i) {
  const k = layer.under.first[i];
  const s = layer.now.findLast(({ start }) => start <= k);
  return s.lists[k - s.start];
}

/** The garment `inner` with everything under `piece` pressed flat, or null when nothing is in the way. Both as asLayer() makes them. arms: only on the arms; hands: the piece is a pair of hand pads. */
function flat(inner, piece, skin, slim, arms, hands = false) {
  const [even, fade] = hands ? NEAR_HANDS : [FLAT, FADE];
  const { p, of } = inner.under;
  const count = p.length / 3;
  const { bvh, g } = (!slim && piece.closed) || piece.solid; // see-through sleeves press as well
  const trunk = trunkOf(skin);
  const box = g.boundingBox || (g.computeBoundingBox(), g.boundingBox);
  const wide = [box.min.toArray().map((x) => x - AROUND), box.max.toArray().map((x) => x + AROUND)];
  const base = new Float32Array(3 * count);   // the skin below each point
  const high = new Float32Array(count).fill(-1);
  const room = new Float32Array(count).fill(Infinity);
  const under = new Int32Array(count).fill(-1); // the point of the piece above it
  const hit = {};
  const other = {};
  const cover = g.index.array;
  const free = new Float32Array(count).fill(1); // 0 = belongs to a hood on the head
  let hood = false;
  for (let i = 1; i < p.length && !hood; i += 3) hood = p[i] > HOOD_UP;
  let covered = 0;
  let poking = 0;
  for (let i = 0; i < count; i++) {
    _p.fromArray(p, 3 * i);
    if ([0, 1, 2].some((c) => p[3 * i + c] < wide[0][c] - HIGH || p[3 * i + c] > wide[1][c] + HIGH)) continue;
    const spot = trunk.bvh.closestPointToPoint(_p, hit, 0, HIGH);
    if (!spot) continue;
    const f = 3 * spot.faceIndex;
    _way.subVectors(_p, spot.point);
    const near = 3 * trunk.index[f];
    if (_way.x * skin.n[near] + _way.y * skin.n[near + 1] + _way.z * skin.n[near + 2] < 0) continue; // inside the body: nobody sees it
    if (spot.distance > 1e-4) _way.divideScalar(spot.distance); else _way.fromArray(skin.n, near);
    if (arms) {
      const share = [0, 1, 2].reduce((sum, c) => sum + skin.arm[trunk.index[f + c]], 0) / 3;
      const own = listAt(inner, i).reduce((sum, [bone, weight]) => sum + (ARMS.has(bone) ? weight : 0), 0); // a hem beside the arm stays with the tummy
      free[i] = smooth((Math.min(share, own) - 0.35) / 0.4);
      if (!(free[i] > 0)) continue;
    }
    spot.point.toArray(base, 3 * i);
    high[i] = spot.distance;
    if (hood && high[i] > 0.03) {
      const head = skin.bvh.closestPointToPoint(_p, other, 0, high[i]);
      if (head) free[i] *= 1 - smooth((high[i] - head.distance) / 0.03);
      if (!(free[i] > 0)) continue;
    }
    ray.origin.copy(spot.point).addScaledVector(_way, 1e-4);
    ray.direction.copy(_way);
    const above = bvh.raycastFirst(ray, DoubleSide, 0, REACH);
    if (!above) continue;
    covered++;
    room[i] = Math.max(THIN, above.distance - GAP);
    under[i] = cover[3 * above.faceIndex];
    if (high[i] > room[i]) poking += free[i];
  }
  if (!covered || poking < FEW * covered) return null;

  // How much of its height every covered point keeps; beyond the piece this fades out.
  const [keeps, open] = [cells(wide), cells(wide)];
  const keep = new Float32Array(count).fill(1);
  for (let i = 0; i < count; i++) {
    if (under[i] < 0) { open.put(p, i, 0); continue; }
    keep[i] = high[i] > 1e-4 ? 1 - (1 - flattened(high[i], room[i]) / high[i]) * free[i] : 1;
    keeps.put(p, i, keep[i]);
  }
  const hold = new Float32Array(count);
  const press = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    if (high[i] < 0) continue;
    if (under[i] >= 0) {
      let edge = HOLD;
      open.near(p, i, HOLD, (_, away) => { if (away < edge) edge = away; });
      hold[i] = hands ? smooth(edge / HOLD) * free[i] : arms ? 0 : smooth(edge / HOLD); // loose sleeves are wide enough: what lies in them keeps its own movement
      press[i] = arms ? free[i] : 1;
    } else {
      keeps.near(p, i, even + fade, (value, away) => {
        const k = 1 - smooth((away - even) / fade);
        keep[i] = Math.min(keep[i], 1 - (1 - value) * k * free[i]);
        press[i] = Math.max(press[i], k);
      });
    }
  }

  return inner.now.map((s) => {
    const position = s.position.slice();
    const pressed = s.pressed ? s.pressed.slice() : new Float32Array(position.length / 3);
    const lists = s.lists.map((list, k) => {
      const i = of[s.start + k];
      if (high[i] < 0) return list;
      for (let c = 0; c < 3; c++) position[3 * k + c] = base[3 * i + c] + (p[3 * i + c] - base[3 * i + c]) * keep[i];
      pressed[k] = Math.max(pressed[k], press[i]);
      if (!(hold[i] > 0.01)) return list;
      const mix = new Map(list.map(([bone, weight]) => [bone, weight * (1 - hold[i])]));
      const above = listAt(piece, under[i]);
      if (above.some(([bone]) => bone.startsWith("Sway"))) return list;
      for (const [bone, weight] of above) mix.set(bone, (mix.get(bone) || 0) + weight * hold[i]);
      const best = [...mix].sort((a, b) => b[1] - a[1]).slice(0, 4);
      const sum = best.reduce((all, [, weight]) => all + weight, 0);
      return best.map(([bone, weight]) => [bone, weight / sum]);
    });
    return { ...s, position, lists, pressed };
  });
}

/** ids, layers and remake as in withRoom() (snow360LayerRoom.js); skin = makeSkin() of the friend. */
export function pressUnder(ids, layers, skin, remake) {
  // One after the other, the hand pads last: they lie over the sleeves of a jacket too.
  const pieces = ids.map((_, i) => i).filter((i) => OVER.has(ids[i])).sort((a, b) => HANDS.has(ids[a]) - HANDS.has(ids[b]));
  return pieces.reduce((all, k) => {
    const piece = all[k];
    if (!piece.solid) return all;
    let changed = false;
    const next = all.map((layer, i) => {
      if (i === k || !goesUnder(ids[k], ids[i])) return layer;
      const now = flat(layer, piece, skin, slotOf(ids[i]) === "gloves" && liesFree(layer, piece, skin), SLEEVES.has(ids[k]), HANDS.has(ids[k]));
      if (!now) return layer;
      changed = true;
      return remake(layer, now);
    });
    return changed ? next : all;
  }, layers);
}
