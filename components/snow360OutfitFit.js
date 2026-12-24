/**
 * Fits one whole outfit to one character: plain arrays in, plain arrays out, so it can run in a worker.
 *
 *   job    { bones: [name], body: { key, parts: [part] }, garments: [{ key, slot, fit, nodes: [[part]] }], plain: [part] }
 *   part   { position, index, solid, names: [bone name], skinIndex, skinWeight, toLocal: 9 numbers }
 *          `position` is at rest (metres, shape keys applied); `toLocal` turns a rest-space shift into the mesh's own space
 *   result the same nesting with { skinIndex, skinWeight, shift, index }; `shift` / `index` are null when nothing changes.
 *          skinIndex counts job.bones first, then the part's own extra bones (Sway_...) in the order of part.names
 *
 * The fit itself (clothes_fit.json -> `fit`) is worked out by tools/character/control_rig/fit.mjs.
 */
import {
  TUCK, antennaFreedom, beneath, beneathCloth, bvhOf, clothReach, coverage, fitWeights, holdAntennae,
  makeSkin, normalsOf, nudge, readFit, slipGrid, wearOptions, weld,
} from "./snow360ClothesFit.js";
import { reweight } from "./snow360LegField.js";

const skins = new Map();
const cloths = new Map();

/** Keeps only the most recently used `size` entries. */
function remember(cache, key, size, make) {
  const value = cache.get(key) ?? make();
  cache.delete(key);
  cache.set(key, value);
  while (cache.size > size) cache.delete(cache.keys().next().value);
  return value;
}

/** The pieces of one node, seen as a single surface. */
function surface(parts) {
  const position = new Float32Array(parts.reduce((sum, part) => sum + part.position.length, 0));
  const index = [];
  const solid = [];
  const lists = [];
  const first = [];
  let base = 0;
  for (const part of parts) {
    first.push(base);
    position.set(part.position, 3 * base);
    for (const i of part.index) index.push(i + base);
    if (part.solid) for (const i of part.index) solid.push(i + base);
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
  return { position, index, solid, lists, first };
}

/** Several surfaces as one, welded. */
function joined(surfaces) {
  const position = new Float32Array(surfaces.reduce((sum, s) => sum + s.position.length, 0));
  const index = [];
  const solid = [];
  let base = 0;
  for (const s of surfaces) {
    position.set(s.position, 3 * base);
    for (const i of s.index) index.push(i + base);
    for (const i of s.solid) solid.push(i + base);
    base += s.position.length / 3;
  }
  return { ...weld(position, index), solid };
}

/** The leg rule alone, for anything the fit knows nothing about. */
const ruled = (s) => s.lists.map((list, i) => reweight(s.position[3 * i], s.position[3 * i + 1], list, s.position[3 * i + 2]));

function prepareSkin(body) {
  const s = surface(body.parts);
  const lists = ruled(s);
  return { ...s, lists, skin: makeSkin(s.position, s.index, lists) };
}

function prepareCloth({ slot, fit, nodes }, skin) {
  const { v, spots, slips, calm } = readFit(fit);
  const was = nodes.map(surface);
  const whole = joined(was);
  const reach = clothReach(whole.p, whole.tri);
  let first = 0;
  const now = was.map((s) => {
    const start = first;
    first += s.position.length / 3;
    return {
      ...s, start, rest: s.position,
      lists: fitWeights(s.position, s.index, s.lists, skin, wearOptions(slot, v)),
      position: nudge(s.position, spots, { reach }),
    };
  });
  const w = joined(now);
  const solid = new Uint32Array(w.solid.map((i) => w.of[i]));
  return {
    now, calm,
    under: { ...w, n: normalsOf(w.p, w.tri) },
    all: bvhOf(w.p, w.tri),
    solid: solid.length ? { ...bvhOf(w.p, solid), slips: slipGrid(slips) } : null,
  };
}

/** Weights and shifts of one surface, per part. `to` = where its points end up, `hidden` = which need not be drawn. */
function results(bones, parts, s, lists, to, hidden) {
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
      const list = lists[first + i];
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
    let index = null;
    if (hidden) {
      const keep = [];
      for (let t = 0; t < part.index.length; t += 3) {
        const [a, b, c] = [part.index[t], part.index[t + 1], part.index[t + 2]];
        if (!(hidden(first + a) && hidden(first + b) && hidden(first + c))) keep.push(a, b, c);
      }
      if (keep.length < part.index.length) index = new Uint32Array(keep);
    }
    return { skinIndex, skinWeight, shift: moved ? shift : null, index };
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

export function fitOutfit({ bones, body, garments, plain = [] }) {
  const B = skinOf(body);
  const { skin } = B;
  const layers = garments.map((g) => remember(cloths, `${body.key} ${g.key}`, 32, () => prepareCloth(g, skin)));

  // Hats and bows hold the antennae they enclose.
  const over = coverage(skin, layers.map((layer) => layer.all));
  const free = antennaFreedom(skin, over).map((f) => Math.min(f, ...layers.map((layer) => layer.calm)));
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

  const solids = layers.filter((layer) => layer.solid).map((layer) => layer.solid);
  const under = solids.length ? beneath(skin, solids, TUCK.skin) : null;
  const bodyResult = results(bones, body.parts, B, holdAntennae(B.lists, free),
    under && spread(0, skin.of, under.p, B.position), under && ((i) => under.hide[skin.of[i]]));

  const garmentResults = layers.map((layer, g) => {
    // Which of two garments is the inner one: the one that is covered more by the other.
    const outer = layers.filter((other) => other !== layer && other.solid
      && share(coverage(layer.under, [other.all])) > share(coverage(other.under, [layer.all])));
    const u = outer.length ? beneathCloth(skin, layer.under, outer.map((other) => other.solid), TUCK.cloth) : null;
    return layer.now.map((s, n) => results(bones, garments[g].nodes[n], s, holdAntennae(s.lists, free),
      u ? spread(s.start, layer.under.of, u.p, s.position) : s.position,
      u && ((i) => u.hide[layer.under.of[s.start + i]])));
  });

  return { body: bodyResult, garments: garmentResults, plain: plain.map((part) => ruledPart(bones, part)) };
}

function ruledPart(bones, part) {
  const s = surface([part]);
  return results(bones, [part], s, ruled(s), null, null)[0];
}

/** The same result with the leg rule alone: a simple way out when an outfit cannot be fitted. */
export function plainOutfit({ bones, body, garments, plain = [] }) {
  const parts = (list) => list.map((part) => ruledPart(bones, part));
  return { body: parts(body.parts), garments: garments.map(({ nodes }) => nodes.map(parts)), plain: parts(plain) };
}

/** Every buffer of a job or a result, for postMessage's transfer list. */
export function buffersOf(value, list = []) {
  if (ArrayBuffer.isView(value)) list.push(value.buffer);
  else if (value && typeof value === "object") for (const v of Object.values(value)) buffersOf(v, list);
  return list;
}
