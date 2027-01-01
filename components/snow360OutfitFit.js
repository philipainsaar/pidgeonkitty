/**
 * Fits one whole outfit to one character: plain arrays in, plain arrays out, so it can run in a worker.
 *
 *   job    { bones: [name], body: { key, parts: [part] }, garments: [{ key, slot, fit, nodes: [[part]] }], plain: [part], head, lies }
 *          a garment's `key` begins with "slot__item"; `head` = the friend whose head has a shape of its own (snow360HeadShape.js): its garments get that shape too;
 *          `ears` = the friend whose ears have bones of their own (snow360Ears.js), last in `bones`;
 *          `lies` = what the top lies over or is tucked into (topLies() in snow360WearOrder.js);
 *          a garment with `goggles` is a pair of goggles and says where they go (gogglesFit() in snow360Goggles.js)
 *   part   { position, index, solid, clear (see-through vinyl: it hides nothing, but presses what is under it), band (a strap round a sleeve: see holdBands), flat (embroidery that lies on the cloth: see sewn), fur (metres that its longest hairs stand off), wool (the same for each point, where that is not one number), names: [bone name], skinIndex, skinWeight, toLocal: 9 numbers, normal: in the mesh's own space, only with `head` }
 *          `position` is at rest (metres, shape keys applied); `toLocal` turns a rest-space shift into the mesh's own space
 *   result the same nesting with { skinIndex, skinWeight, shift, index, normal }; `shift` / `index` / `normal` are null when nothing changes.
 *          The body also gets `pressed`: how flat clothes press its fur, 0 to 1 (snow360PlushCoat.js), or null without clothes;
 *          a tucked top gets it too, for its fluff (snow360GarmentFur.js)
 *          skinIndex counts job.bones first, then the part's own extra bones (Sway_...) in the order of part.names
 *
 * The fit itself (clothes_fit.json -> `fit`) is worked out by tools/character/control_rig/fit.mjs.
 */
import { Matrix3 } from "three";
import {
  TUCK, antennaFreedom, beneath, beneathCloth, bvhOf, clothReach, coverage, fitWeights, holdBands, onTop,
  makeSkin, normalsOf, nudge, readFit, sewn, slipGrid, sunkGrid, wearOptions, weld,
} from "./snow360ClothesFit.js";
import { bellyOf, evenBack, insideOf, withRoom } from "./snow360LayerRoom.js";
import { pressUnder, underPiece } from "./snow360OverLayer.js";
import { legRoom, underLegwear } from "./snow360LegLayers.js";
import { reweight } from "./snow360LegField.js";
import { pressedFur } from "./snow360PlushPress.js";
import { TUFTS } from "./snow360PlushFurs.js";
import { stalksOut, withAntennae } from "./snow360Antennae.js";
import { earPieces, withEars } from "./snow360Ears.js";
import { onHeadShape, turnHeadShape } from "./snow360HeadShape.js";
import { placeGoggles } from "./snow360Goggles.js";
import { intoTrousers } from "./snow360Boots.js";

const skins = new Map();
const cloths = new Map();
const rooms = new Map();
const placed = new Map();
const ON_THE_HEAD = new Set(["hat", "top", "suit"]); // hats, hair and hoods: goggles go round them

/** Keeps only the most recently used `size` entries. */
function remember(cache, key, size, make) {
  const value = cache.get(key) ?? make();
  cache.delete(key);
  cache.set(key, value);
  while (cache.size > size) cache.delete(cache.keys().next().value);
  return value;
}

/** Where a part is worn: goggles are not always where they were made. */
const placeOf = (part) => part.placed || part;

const isLifted = ({ goggles }) => !!goggles?.eyes;
/** Goggles over the eyes stand off the face: only where they touch the fur do they press it, not behind the glass. */
function belowGlass(skin, over, others, longest = TUFTS.length) {
  const rest = coverage(skin, others.map((layer) => layer.all));
  return over.map((far, i) => (far < (longest[i] ?? longest) ? far : rest[i]));
}

/** Goggles over the eyes or on a hat get their new place; all others stay as they are. */
const withGoggles = (garments) => garments.map((g) => (!g.goggles ? g : remember(placed, g.key, 4, () => {
  const now = placeGoggles(g.nodes.flat(), garments.filter(({ slot }) => ON_THE_HEAD.has(slot)).flatMap(({ nodes }) => nodes.flat()).filter(({ spiky }) => !spiky), g.goggles);
  let k = 0;
  return { ...g, nodes: g.nodes.map((parts) => parts.map((part) => ({ ...part, placed: now[k++] }))) };
})));

/** The pieces of one node, seen as a single surface. */
function surface(parts) {
  const position = new Float32Array(parts.reduce((sum, part) => sum + part.position.length, 0));
  const index = [];
  const solid = [];
  const clear = [];
  const bands = [];
  const flat = [];
  const lists = [];
  const first = [];
  let base = 0;
  for (const part of parts) {
    first.push(base);
    position.set(placeOf(part).position, 3 * base);
    for (const i of part.index) index.push(i + base);
    if (part.solid) for (const i of part.index) solid.push(i + base);
    if (part.clear) for (const i of part.index) clear.push(i + base);
    if (part.flat) for (const i of part.index) flat.push(i + base);
    if (part.band) bands.push({ tri: Array.from(part.index, (i) => i + base), way: part.band });
    const count = part.position.length / 3;
    for (let i = 0; i < count; i++) {
      const list = [];
      for (let c = 0; c < 4; c++) {
        const weight = part.skinWeight[4 * i + c];
        if (weight > 0) list.push([part.names[part.skinIndex[4 * i + c]], weight]);
      }
      lists.push(list);
    }
    base += count;
  }
  return { position, index, solid, clear, bands, flat, lists, first };
}

/** Several surfaces as one, welded. */
function joined(surfaces) {
  const position = new Float32Array(surfaces.reduce((sum, s) => sum + s.position.length, 0));
  const index = [];
  const solid = [];
  const clear = [];
  let base = 0;
  for (const s of surfaces) {
    position.set(s.position, 3 * base);
    for (const i of s.index) index.push(i + base);
    for (const i of s.solid) solid.push(i + base);
    for (const i of s.clear ?? []) clear.push(i + base);
    base += s.position.length / 3;
  }
  return { ...weld(position, index), solid, clear };
}

/** The leg rule alone, for anything the fit knows nothing about. */
const ruled = (s) => s.lists.map((list, i) => reweight(s.position[3 * i], s.position[3 * i + 1], list, s.position[3 * i + 2]));

function prepareSkin(body) {
  const s = surface(body.parts);
  const lists = ruled(s);
  return { ...s, lists, skin: makeSkin(s.position, s.index, lists) };
}

function prepareCloth({ slot, fit, nodes, goggles }, skin, head) {
  const { v, spots, slips, sunk, calm } = readFit(fit);
  const was = nodes.map(surface);
  const whole = joined(was);
  const reach = clothReach(whole.p, whole.tri);
  let first = 0;
  const now = was.map((s) => {
    const start = first;
    first += s.position.length / 3;
    return {
      ...s, start, rest: s.position,
      lists: holdBands(s.position, s.index, fitWeights(onHeadShape(head, s.position), s.index, s.lists, skin, wearOptions(slot, v)), s.bands),
      position: onHeadShape(head, goggles ? s.position : nudge(s.position, spots, { reach })), // the nudges belong to the clothes as they were made
    };
  });
  onTop(now.map(({ rest, index, flat }) => ({ position: rest, index, flat })), now.map((s) => s.position));
  sewn(now.map(({ rest, index, lists, flat }) => ({ position: rest, index, lists, flat }))).forEach((lists, i) => { now[i].lists = lists; });
  if (slot === "skirt") { const even = evenBack(now); now.forEach((s, i) => { s.lists = even[i]; }); }
  const slipped = slips && onHeadShape(head, slips);
  return { calm, slips: slipped, sunk, ...asLayer(now, slipped, sunk) };
}

/** What the other layers need to know about a garment whose surfaces are `now`. */
function asLayer(now, slips, sunk) {
  const w = joined(now);
  const solid = new Uint32Array(w.solid.map((i) => w.of[i]));
  const clear = new Uint32Array(w.clear.map((i) => w.of[i]));
  return {
    now,
    under: { ...w, n: normalsOf(w.p, w.tri) },
    all: bvhOf(w.p, w.tri),
    solid: solid.length ? { ...bvhOf(w.p, solid), slips: slipGrid(slips), sunk: clear.length ? null : sunkGrid(sunk), clear: clear.length ? bvhOf(w.p, clear) : null } : null,
    closed: clear.length ? bvhOf(w.p, Uint32Array.from([...solid, ...clear])) : null,
  };
}

/** The directions of a part's surface on the shaped head, in the mesh's own space; null when the part is not near the head. */
function turned(head, part) {
  const { toLocal } = part, { position, normal } = placeOf(part);
  if (!head || !normal) return null;
  const across = (m, list) => {
    const out = new Float32Array(list.length);
    for (let i = 0; i < list.length; i += 3) {
      const to = [0, 3, 6].map((c) => m[c] * list[i] + m[c + 1] * list[i + 1] + m[c + 2] * list[i + 2]), long = Math.hypot(...to) || 1;
      for (let c = 0; c < 3; c++) out[i + c] = to[c] / long;
    }
    return out;
  };
  const rest = across(toLocal, normal); // by the transposed matrix, as directions of a surface go the other way
  const now = turnHeadShape(head, position, rest);
  return now === rest ? null : across(new Matrix3().fromArray(toLocal).invert().elements, now);
}

/**
 * Weights and shifts of one surface, per part. `to` = where its points end up, `hidden` = which need not be drawn. `sunk` = which need not be
 * drawn while the friend claps: their triangles are the last ones of `index`, and `clap` tells how much of it is drawn then. `onEar` = which
 * points belong to ears that are pieces of their own: only they follow them (without it, all near an ear do). `feel` =
 * whose antennae have bones of their own (snow360Antennae.js).
 */
function results(bones, parts, s, lists, to, hidden, head, ears, sunk = null, onEar = null, feel = null) {
  const place = new Map(bones.map((name, i) => [name, i]));
  return parts.map((part, k) => {
    const first = s.first[k];
    const count = part.position.length / 3;
    const own = new Map(place);
    for (const name of part.names) if (!own.has(name)) own.set(name, own.size);
    const skinIndex = new Uint16Array(4 * count);
    const skinWeight = new Float32Array(4 * count);
    const shift = new Float32Array(3 * count);
    const m = part.toLocal;
    let moved = false;
    for (let i = 0; i < count; i++) {
      const rest = to || s.position, spot = 3 * (first + i);
      const above = feel ? withAntennae(feel, lists[first + i], rest[spot], rest[spot + 1], rest[spot + 2]) : lists[first + i];
      const list = ears && (!onEar || onEar(first + i)) ? withEars(ears, above, rest[spot], rest[spot + 1], rest[spot + 2], Boolean(onEar)) : above;
      for (let c = 0; c < list.length && c < 4; c++) {
        skinIndex[4 * i + c] = own.get(list[c][0]);
        skinWeight[4 * i + c] = list[c][1];
      }
      if (!to) continue;
      const at = 3 * (first + i);
      const x = to[at] - part.position[3 * i];
      const y = to[at + 1] - part.position[3 * i + 1];
      const z = to[at + 2] - part.position[3 * i + 2];
      if (x || y || z) moved = true;
      shift[3 * i] = m[0] * x + m[3] * y + m[6] * z;
      shift[3 * i + 1] = m[1] * x + m[4] * y + m[7] * z;
      shift[3 * i + 2] = m[2] * x + m[5] * y + m[8] * z;
    }
    let index = null, clap = 0;
    if (hidden) {
      const keep = [], last = [];
      for (let t = 0; t < part.index.length; t += 3) {
        const [a, b, c] = [part.index[t], part.index[t + 1], part.index[t + 2]];
        if (hidden(first + a) && hidden(first + b) && hidden(first + c)) continue;
        const away = sunk && [a, b, c].every((i) => sunk(first + i) || hidden(first + i));
        (away ? last : keep).push(a, b, c);
      }
      clap = last.length && keep.length;
      for (const i of last) keep.push(i);
      if (clap || keep.length < part.index.length) index = new Uint32Array(keep);
    }
    return { skinIndex, skinWeight, shift: moved ? shift : null, index, clap, normal: turned(head, part) };
  });
}

let pace = 0.014; // ms per garment point; measured again on every device while preparing a body

const skinOf = (body) => remember(skins, body.key, 3, () => {
  const start = performance.now();
  const skin = prepareSkin(body);
  pace = 0.014 * Math.max(0.5, (performance.now() - start) / 140);
  return skin;
});

/** Roughly how long fitOutfit(job) will take. */
export function fitSeconds({ body, garments }) {
  skinOf(body);
  const points = (part) => part.position.length / 3;
  let work = 0;
  for (const g of garments) {
    if (!cloths.has(`${body.key} ${g.key}`)) for (const part of g.nodes.flat()) work += points(part);
  }
  return (work * pace) / 1000;
}

export function fitOutfit({ bones, body, garments: given, plain = [], head = null, ears = null, lies = {} }) {
  const garments = withGoggles(given);
  const B = skinOf(body);
  const { skin } = B;
  const alone = garments.map((g) => remember(cloths, `${body.key} ${g.key}`, 32, () => prepareCloth(g, skin, head)));
  const ids = garments.map(({ key }) => key.split(" ")[0]);
  const remake = (layer, now) => ({ ...layer, ...asLayer(now, layer.slips, layer.sunk) });
  const layers = remember(rooms, [body, ...garments].map(({ key }) => key).join(" ") + JSON.stringify(lies), 4,
    () => legRoom(ids, pressUnder(ids, withRoom(ids, alone, () => (B.belly ??= bellyOf(B)), remake, lies), skin, remake), skin, remake));

  // Hats and bows hold the antennae they enclose.
  const over = coverage(skin, layers.map((layer) => layer.all));
  const free = antennaFreedom(skin, over).map((f) => Math.min(f, ...layers.map((layer) => layer.calm)));
  const outs = head && stalksOut(head, skin, over);
  const share = (distances) => {
    let covered = 0;
    for (const d of distances) if (d < Infinity) covered++;
    return covered / distances.length;
  };
  /** Points of a surface after its welded copy moved to `p`. */
  const spread = (start, of, p, rest) => {
    const to = rest.slice();
    for (let i = 0; i < to.length / 3; i++) for (let c = 0; c < 3; c++) to[3 * i + c] = p[3 * of[start + i] + c];
    return to;
  };

  const solids = layers.filter((layer, g) => layer.solid && !isLifted(garments[g])).map((layer) => layer.solid); // the face stays whole behind goggles
  const under = solids.length ? beneath(skin, solids, TUCK.skin) : null;
  const pieces = ears && (B.pieces ??= earPieces(ears, skin));
  const bodyResult = results(bones, body.parts, B, B.lists,
    under && spread(0, skin.of, under.p, B.position), under && ((i) => under.hide[skin.of[i]]), null, ears, under?.sunk && ((i) => under.sunk[skin.of[i]]), pieces && ((i) => pieces[skin.of[i]]), head);
  let longest = body.parts.find((part) => part.fur)?.fur;
  if (body.parts.some((part) => part.wool)) { // it stands off the skin by another height at every point
    longest = new Float32Array(over.length).fill(longest);
    body.parts.forEach(({ wool }, k) => wool?.forEach((high, i) => { const at = skin.of[B.first[k] + i]; longest[at] = Math.max(longest[at], high); }));
  }
  const near = typeof longest === "object" ? coverage(skin, layers.map((layer) => layer.all), { reach: 0.12 }) : over; // wool reaches a helmet that is far off the skin
  const pressed = layers.length ? pressedFur(skin, garments.some(isLifted) ? belowGlass(skin, near, layers.filter((_, g) => !isLifted(garments[g])), longest) : near, longest) : null;
  bodyResult.forEach((one, k) => { one.pressed = pressed && one.skinIndex.length ? Float32Array.from({ length: one.skinIndex.length / 4 }, (_, i) => pressed[skin.of[B.first[k] + i]]) : null; });

  const known = insideOf(ids, lies);
  const inside = (a, b) => underLegwear(ids, a, b) ?? underPiece(ids, a, b) ?? known(a, b);
  const wide = garments.findIndex((garment) => garment.overBoots);
  const garmentResults = layers.map((layer, g) => {
    const boots = wide >= 0 && garments[g].slot === "shoes";
    // Which of two garments is the inner one: as they were put on, or else the one that is covered more by the other.
    const outer = layers.filter((other, o) => other !== layer && other.solid
      && (inside(g, o) ?? share(coverage(layer.under, [other.all])) > share(coverage(other.under, [layer.all]))));
    const u = outer.length ? beneathCloth(skin, layer.under, outer.map((other) => other.solid), TUCK.cloth) : null;
    const leg = boots ? intoTrousers(u ? u.p : layer.under.p, layers[wide].all, garments[wide].overBoots) : null, p = leg?.p ?? u?.p;
    return layer.now.map((s, n) => {
      const fitted = results(bones, garments[g].nodes[n], s, s.lists,
        p ? spread(s.start, layer.under.of, p, s.position) : s.position,
        (u || s.gone || leg) && ((i) => s.gone?.[i] || u?.hide[layer.under.of[s.start + i]] || leg?.gone[layer.under.of[s.start + i]]), head, ears, null, null, head);
      if (s.pressed) fitted.forEach((one, k) => { one.pressed = s.pressed.slice(s.first[k], s.first[k] + one.skinIndex.length / 4); });
      return fitted;
    });
  });

  // `antennae`: how freely each may swing under what is worn, and where it comes out. The rider animator moves their bones by it.
  return { body: bodyResult, garments: garmentResults, plain: plain.map((part) => ruledPart(bones, part, null, ears, head)), antennae: { free, outs } };
}

function ruledPart(bones, part, head = null, ears = null, feel = null) {
  const s = surface([part]);
  return results(bones, [part], s, ruled(s), head && onHeadShape(head, s.position), null, head, ears, null, null, feel)[0];
}

/** The same result with the leg rule alone: a simple way out when an outfit cannot be fitted. */
export function plainOutfit({ bones, body, garments, plain = [], head = null, ears = null }) {
  const parts = (list, shape) => list.map((part) => ruledPart(bones, part, shape, ears, head));
  return { body: parts(body.parts), garments: withGoggles(garments).map(({ nodes }) => nodes.map((list) => parts(list, head))), plain: parts(plain) };
}

/** Every buffer of a job or a result, for postMessage's transfer list. */
export function buffersOf(value, list = []) {
  if (ArrayBuffer.isView(value)) list.push(value.buffer);
  else if (value && typeof value === "object") for (const v of Object.values(value)) buffersOf(v, list);
  return list;
}
