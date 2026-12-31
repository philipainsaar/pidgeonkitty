/**
 * Room between two layers of clothes: a top and the shorts or pants under it, a skirt and all that is tucked into it
 * (snow360OutfitFit.js).
 *
 * Every garment is made for the bare body, so belts, pockets and frills would come through whatever is worn over them.
 * Here the garment underneath is pressed flat where it is covered, and the one on top gives way as far as that is not
 * enough. Both changes fade out softly beyond the place where the two overlap.
 *
 * The belly is seen as a drum: a grid of directions round the body and heights, with the distance from the middle in
 * each cell. All sizes are metres at rest.
 */
const TURN = 160;       // cells round the body
const TALL = 68;        // cells upwards
const LOW = 0.08;       // height of the lowest row
const STEP = 0.01;      // height of a row
const MIDDLE = 0.07;    // the middle of the belly, forwards
const CELLS = TURN * TALL;
const GAP = 0.004;      // room that stays between the two
const THIN = 0.006;     // the lower garment keeps this much distance from the skin ...
const FLAT = 0.35;      // ... and this share of its thickness
const ROUNDS = 5;       // big pieces of cloth sag between their corners: looked at again this often
const FADE = [3, 5];    // cells over which a change fades out: round the body, upwards

const ARM = /^Bone_01[123678]$/;
const TAIL = /Tail/;
const HIPS = "Bone_001";

/** When nothing is known about the order: thin shirts are tucked into shorts that stand further off the body, all other tops hang over them. */
const TUCKED = new Set(["base-tee", "pink-midnight-tee", "pink-punk-tank", "white-tank", "puffbeard-shirt"]);

const SLEEVE = 0.6;     // cloth that follows an arm this much belongs to a sleeve

/** Unless the top was put on after the skirt, it is tucked in, so the skirt can swing. Only a corset with its own belt and the body armours that end in a point always lie over the skirts they were made with. */
const PRISM = ["crystal", "glass", "jewel", "aurora", "ruby", "royal"];
const OVER_SKIRT = new Set(["scarlet-rose-corset scarlet-rose-skirt", ...PRISM.flatMap((top) => PRISM.map((skirt) => `prism-${top}-top prism-${skirt}-skirt`))]);

const shareOf = (list, pattern) => list.reduce((sum, [bone, weight]) => (pattern.test(bone) ? sum + weight : sum), 0);
const around = (x, z) => ((Math.atan2(x, z - MIDDLE) / (2 * Math.PI)) * TURN + TURN) % TURN;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
/** How thick the upper garment stays when it gives way: thin cloth as it is, puffy cloth a good third. */
const kept = (thick) => Math.min(thick, 0.01 + 0.35 * Math.min(thick, 0.06));

/**
 * The ways in which a top and what is worn round the hips lie on each other:
 * tucked   true = the top goes in, false = it lies over, null = thin shirts go in if the shorts stand further out
 * flat     the share of its thickness that the inner garment keeps
 * arm      cloth that follows an arm more than this does not move with the lower garment
 * kept     how thick the outer garment stays when it gives way
 * ends     a tucked top ends this far (cells) below the waistband; without it, all of it is there
 * Nobody sees how flat a tucked top is pressed, and what it goes into keeps its frills and bows as they are. Many skirts
 * begin right below the sleeves, so there the hold of the arm fades out more slowly. Trousers fold with the legs, and a
 * long hem would come out below shorts: only its upper end stays. A skirt swings open, so there the whole top stays,
 * unless the skirt is see-through: then it would be seen inside.
 */
const LOOSE = { tucked: null, flat: FLAT, arm: 0.5, kept };
const OVER = { ...LOOSE, tucked: false };
const IN_SKIRT = { tucked: true, flat: 0.15, arm: 0, kept: (thick) => thick };
const IN_SHORTS = { ...IN_SKIRT, ends: 3 };
const IN_GLASS = { ...IN_SKIRT, ends: 3 };
const FREE = 0.6; // share of its height below the hem of a top after which a skirt swings freely
const BESIDE = 0.3; // cloth that follows an arm less than this goes into trousers completely
const BELTED = { ...IN_SKIRT, flat: FLAT }; // a belt gathers what it lies on
const smooth = (x) => { const t = clamp(x, 0, 1); return t * t * (3 - 2 * t); };

/** The nearest and the furthest cloth in every cell; `skip` = share of a point that does not belong to the drum. */
function drum(surfaces, skip) {
  const near = new Float32Array(CELLS).fill(Infinity);
  const far = new Float32Array(CELLS).fill(-Infinity);
  const put = (u, v, r) => {
    if (v < 0 || v >= TALL) return;
    const cell = v * TURN + (((u % TURN) + TURN) % TURN);
    if (r < near[cell]) near[cell] = r;
    if (r > far[cell]) far[cell] = r;
  };
  for (const { position, index, lists } of surfaces) {
    const count = position.length / 3;
    const U = new Float32Array(count);
    const V = new Float32Array(count);
    const R = new Float32Array(count);
    const out = new Uint8Array(count);
    for (let i = 0; i < count; i++) {
      const x = position[3 * i];
      const z = position[3 * i + 2];
      U[i] = around(x, z);
      V[i] = (position[3 * i + 1] - LOW) / STEP;
      R[i] = Math.hypot(x, z - MIDDLE);
      out[i] = shareOf(lists[i], skip) > SLEEVE ? 1 : 0;
    }
    for (let t = 0; t < index.length; t += 3) {
      const [a, b, c] = [index[t], index[t + 1], index[t + 2]];
      if (out[a] || out[b] || out[c]) continue;
      const ua = U[a];
      const turn = (u) => (u - ua > TURN / 2 ? u - TURN : u - ua < -TURN / 2 ? u + TURN : u);
      const ub = turn(U[b]);
      const uc = turn(U[c]);
      put(Math.round(ua), Math.round(V[a]), R[a]);
      put(Math.round(ub), Math.round(V[b]), R[b]);
      put(Math.round(uc), Math.round(V[c]), R[c]);
      const area = (ub - ua) * (V[c] - V[a]) - (uc - ua) * (V[b] - V[a]);
      if (Math.abs(area) < 1e-6) continue;
      for (let v = Math.max(0, Math.ceil(Math.min(V[a], V[b], V[c]))); v <= Math.min(TALL - 1, Math.max(V[a], V[b], V[c])); v++) {
        for (let u = Math.ceil(Math.min(ua, ub, uc)); u <= Math.max(ua, ub, uc); u++) {
          const q = ((u - ua) * (V[c] - V[a]) - (uc - ua) * (v - V[a])) / area;
          const p = ((ub - ua) * (v - V[a]) - (u - ua) * (V[b] - V[a])) / area;
          if (q < 0 || p < 0 || q + p > 1) continue;
          // Straight from corner to corner, not round the belly: large pieces of cloth lie lower in their middle.
          const across = (k) => position[3 * a + k] * (1 - q - p) + position[3 * b + k] * q + position[3 * c + k] * p;
          put(u, v, Math.hypot(across(0), across(2) - MIDDLE));
        }
      }
    }
  }
  return { near, far };
}

const beside = (cell, du, dv) => {
  const v = Math.floor(cell / TURN) + dv;
  return v < 0 || v >= TALL ? -1 : v * TURN + (((cell % TURN) + du + TURN) % TURN);
};

/** Empty cells take the mean of their neighbours, ring by ring; then everything is evened out a little. */
function filled(map, rounds = 14) {
  let now = Float32Array.from(map, (r) => (Number.isFinite(r) ? r : NaN));
  for (let round = 0; round < rounds; round++) {
    const next = now.slice();
    let empty = 0;
    for (let i = 0; i < CELLS; i++) {
      if (now[i] === now[i]) continue;
      let sum = 0;
      let n = 0;
      for (const [du, dv] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const k = beside(i, du, dv);
        if (k >= 0 && now[k] === now[k]) { sum += now[k]; n++; }
      }
      if (n) next[i] = sum / n; else empty++;
    }
    now = next;
    if (!empty) break;
  }
  return now;
}

/** Mean over the neighbouring cells. */
function even(map) {
  const pass = (from, step) => {
    const to = new Float32Array(CELLS);
    for (let i = 0; i < CELLS; i++) {
      let sum = 2 * from[i];
      let n = 2;
      for (const s of [-1, 1]) { const k = beside(i, step[0] * s, step[1] * s); if (k >= 0 && from[k] === from[k]) { sum += from[k]; n++; } }
      to[i] = sum / n;
    }
    return to;
  };
  return pass(pass(map, [1, 0]), [0, 1]);
}

/** Every cell takes the smallest or largest value around it, so single buttons and seams do not make the cloth uneven. */
const widest = (map, pick) => map.map((r, i) => {
  let best = r;
  for (const [du, dv] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = beside(i, du, dv); if (k >= 0 && map[k] === map[k]) best = best === best ? pick(best, map[k]) : map[k]; }
  return best;
});

/** The cells that share in a change: all of it within `core` cells, fading out over `fade` cells round the body and upwards. */
function reach(core, fade) {
  const list = [];
  for (let dv = -core - fade[1]; dv <= core + fade[1]; dv++) {
    for (let du = -core - fade[0]; du <= core + fade[0]; du++) {
      const far = Math.hypot(Math.max(0, Math.abs(du) - core) / fade[0], Math.max(0, Math.abs(dv) - core) / fade[1]);
      if (far < 1) list.push([du, dv, 1 - smooth(far)]);
    }
  }
  return list;
}
const SOFT = reach(1, FADE);
const WIDE = reach(3, FADE);

/** Fades a change out beyond the cells that need it, never less than they need. */
function spread(need, cells = SOFT) {
  const out = new Float32Array(CELLS);
  for (let i = 0; i < CELLS; i++) {
    if (!(need[i] > 0)) continue;
    for (const [du, dv, k] of cells) { const at = beside(i, du, dv); if (at >= 0 && need[i] * k > out[at]) out[at] = need[i] * k; }
  }
  return even(out);
}

/** A map between its cells. */
function read(map, u, v) {
  const y = clamp(v, 0, TALL - 1.001);
  const a = Math.floor(u);
  const b = Math.floor(y);
  const [s, t] = [u - a, y - b];
  const [c, d] = [a % TURN, (a + 1) % TURN];
  return (map[b * TURN + c] * (1 - s) + map[b * TURN + d] * s) * (1 - t) + (map[(b + 1) * TURN + c] * (1 - s) + map[(b + 1) * TURN + d] * s) * t;
}

/** Moves the points of a garment in or out: `by(u, v, r)` = how far. Sleeves stay where they are, and cloth that follows an arm more than `from` moves less. */
function moved(surfaces, by, from = 0) {
  return surfaces.map(({ position, lists }) => {
    const to = position.slice();
    for (let i = 0; i < to.length / 3; i++) {
      const v = (to[3 * i + 1] - LOW) / STEP;
      if (v < 0 || v > TALL - 1) continue;
      const x = to[3 * i];
      const z = to[3 * i + 2] - MIDDLE;
      const r = Math.hypot(x, z);
      if (r < 0.02) continue;
      const k = 1 + (by(around(x, z + MIDDLE), v, r) * (1 - smooth((shareOf(lists[i], ARM) - from) / (SLEEVE - from)))) / r;
      to[3 * i] = x * k;
      to[3 * i + 2] = z * k + MIDDLE;
    }
    return to;
  });
}

/** In every cell the mean hold of a garment on the bones: { names, share: [map per bone] }. */
function holds(surfaces) {
  const names = [];
  const share = [];
  const count = new Float32Array(CELLS);
  const place = new Map();
  for (const { position, lists } of surfaces) {
    for (let i = 0; i < lists.length; i++) {
      const v = Math.round((position[3 * i + 1] - LOW) / STEP);
      if (v < 0 || v >= TALL || shareOf(lists[i], ARM) > SLEEVE - 0.2) continue;
      const cell = v * TURN + (Math.round(around(position[3 * i], position[3 * i + 2])) % TURN);
      count[cell]++;
      for (const [name, weight] of lists[i]) {
        const bone = name.startsWith("Sway") ? HIPS : name; // what swings hangs from the hips
        if (!place.has(bone)) { place.set(bone, names.length); names.push(bone); share.push(new Float32Array(CELLS)); }
        share[place.get(bone)][cell] += weight;
      }
    }
  }
  return { names, share: share.map((map) => even(filled(map.map((sum, i) => (count[i] ? sum / count[i] : NaN))))) };
}

const sways = ([bone]) => bone.startsWith("Sway");
const swings = (surfaces) => surfaces.some(({ lists }) => lists.some((list) => list.some(sways)));

/** Cloth that lies on other cloth moves with it: the hold of `surfaces` goes over to `on` as far as `much(u, v)` says. Swinging parts stay free, unless `all`. */
function together(surfaces, on, much, free, all = false) {
  return surfaces.map(({ position, lists }) => lists.map((list, i) => {
    const v = (position[3 * i + 1] - LOW) / STEP;
    if (v < 0 || v > TALL - 1 || (!all && list.some(sways))) return list;
    const u = around(position[3 * i], position[3 * i + 2]);
    const k = (much(u, v) || 0) * (1 - smooth((shareOf(list, ARM) - free) / 0.4));
    if (!(k > 0.01)) return list;
    const mix = new Map(list.map(([bone, weight]) => [bone, weight * (1 - k)]));
    on.names.forEach((bone, b) => { const weight = k * read(on.share[b], u, v); if (weight > 0) mix.set(bone, (mix.get(bone) || 0) + weight); });
    const best = [...mix].sort((a, b) => b[1] - a[1]).slice(0, 4);
    const sum = best.reduce((all, [, weight]) => all + weight, 0);
    return sum > 0 ? best.map(([bone, weight]) => [bone, weight / sum]) : list;
  }));
}

const BACK = [8, 20]; // cells beside the middle of the back: up to here a skirt hangs like the cloth beside it, from there on by itself
const SOFTLY = 10; // how often its hold is evened out

/**
 * The skin nearest to a skirt right under the tail is the inside of the legs, so there the hem would follow the feet and
 * hang down in a crouch. It gets the hold of the cloth on both sides of it. Skirts that swing have their own bones for that.
 * Returns the new lists.
 */
export function evenBack(surfaces) {
  if (swings(surfaces)) return surfaces.map(({ lists }) => lists);
  const { names, share } = holds(surfaces);
  const middle = TURN / 2;
  const both = share.map((map) => {
    let rows = Array.from({ length: TALL }, (_, v) => (map[v * TURN + middle - BACK[1]] + map[v * TURN + middle + BACK[1]]) / 2 || 0);
    // A skirt and its petticoat would cross where the hold changes fast from one height to the next.
    for (let soft = 0; soft < SOFTLY; soft++) rows = rows.map((r, v) => (2 * r + (rows[v - 1] ?? r) + (rows[v + 1] ?? r)) / 4);
    return map.map((_, i) => rows[Math.floor(i / TURN)]);
  });
  const much = (u) => 1 - smooth((Math.abs(u - middle) - BACK[0]) / (BACK[1] - BACK[0]));
  // The points of a bead or a bow share one list, so that it moves as a whole: they are all seen in its middle.
  const seen = surfaces.map(({ position, lists }) => {
    const spots = new Map();
    lists.forEach((list, i) => {
      const spot = spots.get(list) ?? spots.set(list, { sum: [0, 0, 0], n: 0 }).get(list);
      for (let c = 0; c < 3; c++) spot.sum[c] += position[3 * i + c];
      spot.n++;
    });
    const at = new Float32Array(3 * spots.size);
    let k = 0;
    for (const spot of spots.values()) { at.set(spot.sum.map((sum) => sum / spot.n), 3 * k); spot.k = k++; }
    return { position: at, lists: [...spots.keys()], spots };
  });
  return together(seen, { names, share: both }, much, 0.5).map((lists, s) => surfaces[s].lists.map((list) => lists[seen[s].spots.get(list).k]));
}

/**
 * A skirt under a top (both as drum() sees them) swings from the hem of the top on, not from its own waistband: 1 = held,
 * 0 = as free as before. The swing grows slowly downwards, or the layers of the skirt would come through each other.
 */
function hangsFrom(top, skirt) {
  const hem = new Float32Array(TURN).fill(NaN);
  let [low, high] = [TALL, 0];
  for (let i = 0; i < CELLS; i++) {
    if (skirt[i] === -Infinity) continue;
    const v = Math.floor(i / TURN);
    [low, high] = [Math.min(low, v), Math.max(high, v)];
    if (top[i] !== -Infinity && !(hem[i % TURN] <= v)) hem[i % TURN] = v;
  }
  const near = hem.map((_, u) => {
    const some = Array.from({ length: 13 }, (__, d) => hem[(u + d - 6 + TURN) % TURN]).filter((v) => v === v);
    return some.length ? some.reduce((sum, v) => sum + v, 0) / some.length : high;
  });
  return (u, v) => {
    const a = Math.floor(u);
    const edge = near[a % TURN] * (1 - u + a) + near[(a + 1) % TURN] * (u - a);
    return 1 - clamp((edge - v) / (FREE * (high - low)), 0, 1);
  };
}

/** Tucked cloth without what lies more than `ends` cells below the waistband `far` (drum() of the trousers). `gone` = its points. */
function ended(surfaces, far, ends) {
  const from = new Float32Array(TURN).fill(-1); // the row where the cloth may end, in every direction
  for (let u = 0; u < TURN; u++) {
    for (let v = TALL - 1; v >= ends && from[u] < 0; v--) {
      let deep = true;
      for (let k = 0; k <= ends && deep; k++) deep = far[(v - k) * TURN + u] > 0;
      if (deep) from[u] = v - ends;
    }
  }
  const lowest = from.map((_, u) => Math.min(...[-2, -1, 0, 1, 2].map((d) => from[(u + d + TURN) % TURN])));
  return surfaces.map((s) => {
    const gone = Uint8Array.from(s.lists, (list, i) => {
      const u = around(s.position[3 * i], s.position[3 * i + 2]);
      const edge = Math.min(lowest[Math.floor(u) % TURN], lowest[Math.ceil(u) % TURN]);
      return (s.position[3 * i + 1] - LOW) / STEP < edge && shareOf(list, ARM) < BESIDE ? 1 : 0;
    });
    if (!gone.includes(1)) return s;
    const stays = (index) => {
      const keep = [];
      for (let t = 0; t < index.length; t += 3) if (!(gone[index[t]] && gone[index[t + 1]] && gone[index[t + 2]])) keep.push(index[t], index[t + 1], index[t + 2]);
      return keep;
    };
    return { ...s, gone, index: stays(s.index), ...(s.solid ? { solid: stays(s.solid) } : {}), ...(s.clear ? { clear: stays(s.clear) } : {}) };
  });
}

/** The bare belly, for makeRoom(). */
export const bellyOf = (surface) => even(filled(drum([surface], /Tail|^Bone_01[123678]$/).near));

/**
 * top, low   { now: [{ position, index, lists }] }, both on the body; top also has its `id` and free(i) = surface i keeps its own hold
 * belly      bellyOf(the body)
 * way        how they lie on each other: LOOSE, OVER, IN_SKIRT or IN_SHORTS
 * Returns the same surfaces with new positions and holds { top, low, outwards(surfaces) }, or null when nothing crosses.
 */
function makeRoom(whole, low, belly, way) {
  const { flat, arm, kept, ends } = way;
  const B = drum(low.now, ARM);
  const top = ends ? { ...whole, now: ended(whole.now, B.far, ends) } : whole;
  const T = drum(top.now, ARM);
  let above = 0; // cells where the top lies on the outside
  let below = 0;
  let close = 0; // cells where the two are too close
  for (let i = 0; i < CELLS; i++) {
    if (T.far[i] === -Infinity || B.far[i] === -Infinity) continue;
    if (T.far[i] > (way.tucked ? B.near[i] : B.far[i])) above++; else below++;
    if (Math.abs(T.far[i] - B.far[i]) < GAP / 2) close++;
  }
  const tucked = way.tucked ?? (TUCKED.has(top.id) && below > above);
  if (!close && !(tucked ? above : below) && !(ends && below)) return null;
  const [over, under] = tucked ? [B, T] : [T, B];

  const press = new Float32Array(CELLS);
  const least = new Float32Array(CELLS);
  for (let i = 0; i < CELLS; i++) {
    if (over.far[i] === -Infinity || under.far[i] === -Infinity) continue;
    const thick = under.far[i] - belly[i];
    least[i] = Math.min(under.far[i], belly[i] + Math.max(THIN, flat * thick));
    const want = over.far[i] - GAP - kept(over.far[i] - Math.max(over.near[i], belly[i] - 0.01));
    press[i] = under.far[i] - clamp(want, least[i], under.far[i]);
  }
  const pressed = spread(press);
  const inner = new Float32Array(CELLS);
  const outer = new Float32Array(CELLS);
  for (let i = 0; i < CELLS; i++) {
    if (over.far[i] === -Infinity || under.far[i] === -Infinity) continue;
    const edge = Math.max(least[i], under.far[i] - pressed[i]) + GAP;
    const near = Math.max(over.near[i], belly[i] - 0.01);
    inner[i] = Math.max(0, edge - near);
    outer[i] = Math.max(0, edge + kept(over.far[i] - near) - over.far[i]);
  }
  const [inward, outward] = [spread(inner), spread(outer)];
  const height = even(filled(under.far));
  const [near, far] = [Math.min, Math.max].map((pick, i) => even(widest(filled(i ? over.far : over.near), pick)));
  const down = (u, v, r) => {
    const skin = read(belly, u, v);
    const thick = read(height, u, v) - skin;
    if (!(r > skin) || !(thick > 0.001)) return 0;
    return -Math.min(read(pressed, u, v), (1 - flat) * thick) * ((r - skin) / thick);
  };
  const up = (u, v, r) => {
    const a = read(near, u, v);
    const b = read(far, u, v);
    const t = b - a > 0.0005 ? clamp((r - a) / (b - a), 0, 1) : 1;
    const from = read(inward, u, v);
    const to = Math.max(read(outward, u, v), from - Math.max(0, b - a - kept(b - a))); // its own layers keep their order
    return from * (1 - t) + to * t || 0;
  };
  const [overNow, underNow] = tucked ? [low.now, top.now] : [top.now, low.now];
  const results = [moved(overNow, up), moved(underNow, down, ends ? BESIDE : 0)];
  const put = (surfaces, to) => surfaces.map((s, i) => ({ ...s, position: to[i] }));
  const covered = drum(put(underNow, results[1]), ARM).far;
  for (let round = 1; round < ROUNDS; round++) {
    const cloth = drum(put(overNow, results[0]), ARM);
    const lack = covered.map((r, i) => {
      if (r === -Infinity || cloth.far[i] === -Infinity) return 0;
      // The pin of a buckle reaches into the belly. It stays there: what counts is the cloth outside.
      const near = Math.max(cloth.near[i], belly[i] - 0.01);
      return Math.max(0, r + GAP / 2 - Math.max(near, cloth.far[i] - kept(cloth.far[i] - near)));
    });
    if (!lack.some((x) => x > 0.0005)) break;
    const more = spread(lack, WIDE);
    results[0] = moved(put(overNow, results[0]), (u, v) => read(more, u, v) || 0);
    for (let i = 0; i < CELLS; i++) outward[i] += more[i];
  }
  const shared = spread(Float32Array.from(over.far, (r, i) => (r === -Infinity || under.far[i] === -Infinity ? 0 : 1)));
  // Fluff lies flat in a skirt or in trousers, as the friends' own fur does (snow360GarmentFur.js).
  const pressedFluff = ({ position, lists }) => Float32Array.from(lists, (list, i) => {
    const v = (position[3 * i + 1] - LOW) / STEP;
    if (v < 0 || v > TALL - 1) return 0;
    return clamp(read(shared, around(position[3 * i], position[3 * i + 2]), v) || 0, 0, 1) * (1 - smooth(shareOf(list, ARM) / SLEEVE));
  });
  const hold = together(top.now, holds(low.now), (u, v) => read(shared, u, v), arm);
  const inside = put(top.now, results[tucked ? 1 : 0]).map((s, i) => ({ ...s, lists: top.free?.(i) ? s.lists : hold[i], pressed: way.tucked ? pressedFluff(top.now[i]) : null }));
  const lower = put(low.now, results[tucked ? 0 : 1]);
  return {
    top: inside,
    low: tucked || !swings(low.now) ? lower : together(low.now, holds(low.now), hangsFrom(T.far, B.far), 0.5, true).map((lists, i) => ({ ...lower[i], lists })),
    outwards: (surfaces) => put(surfaces, moved(surfaces, (u, v) => read(outward, u, v) || 0)),
  };
}

const nameOf = (id) => id?.split("__")[1] || "";

/** Where the garments round the hips are in `ids`, and how the top lies on the shorts and on the skirt. */
function waysOf(ids, lies) {
  const [top, bottom, skirt, belt] = ["top", "bottom", "skirt", "belt"].map((slot) => ids.findIndex((id) => id.startsWith(`${slot}__`)));
  const outside = skirt >= 0 && (lies.skirt === "over" || OVER_SKIRT.has(`${nameOf(ids[top])} ${nameOf(ids[skirt])}`));
  const onBottom = outside || lies.bottom === "over" ? OVER : lies.bottom === "in" ? IN_SHORTS : LOOSE;
  return { top, bottom, skirt, belt, onBottom, onSkirt: outside ? OVER : IN_SKIRT };
}

/** See-through cloth: hardly anything of it hides what is behind. Fluff is drawn on solid cloth, and lace edges are small. */
const seeThrough = (surfaces) => {
  const [all, solid] = ["index", "solid"].map((kind) => surfaces.reduce((sum, s) => sum + (s[kind]?.length ?? s.index.length), 0));
  return solid < all / 2;
};

/** inside(a, b): does garment a of `ids` lie inside garment b? undefined = the order of the two is not known. */
export function insideOf(ids, lies = {}) {
  const { top, bottom, skirt, onBottom, onSkirt } = waysOf(ids, lies);
  const known = [[bottom, lies.bottom && onBottom], [skirt, lies.skirt && onSkirt]].filter(([low, way]) => top >= 0 && low >= 0 && way);
  return (a, b) => {
    for (const [low, { tucked }] of known) {
      if (a === top && b === low) return tucked;
      if (a === low && b === top) return !tucked;
    }
    return undefined;
  };
}

/**
 * ids      the garments of an outfit, "slot__item"
 * layers   the same garments: [{ now: [{ position, index, lists }] }]
 * belly    () => bellyOf(the body)
 * remake   (layer, now) => the same layer with other surfaces
 * lies     topLies(the outfit): over or in what the top was put on (snow360WearOrder.js)
 * Returns the layers, with room between a top, the shorts or pants and the skirt. Shorts always go under a skirt.
 * A belt moves along; if it is known how the top lies, the belt gathers them all. A tucked top also gets `pressed`: how flat its fluff lies, 0 to 1. In trousers it gets
 * `gone` too: the points of its lower end, which is not there.
 */
export function withRoom(ids, layers, belly, remake, lies = {}) {
  const { top, bottom, skirt, belt, onBottom, onSkirt } = waysOf(ids, lies);
  let now = layers;
  /** `inner` = the garments on one side, all changed alike so that they keep their order; `low` = the shorts or the skirt. */
  const make = (inner, low, way) => {
    if (!inner.length || low < 0) return;
    const owner = inner.flatMap((i) => now[i].now.map(() => i));
    const room = makeRoom({ id: nameOf(ids[top]), now: inner.flatMap((i) => now[i].now), free: (k) => owner[k] !== top }, now[low], belly(), way);
    if (!room) return;
    const to = { [low]: room.low, ...(belt < 0 || belt === low ? {} : { [belt]: room.outwards(now[belt].now) }) };
    for (const i of inner) to[i] = room.top.filter((_, k) => owner[k] === i);
    now = now.map((layer, i) => (to[i] ? remake(layer, to[i]) : layer));
  };
  if (top >= 0) make([top], bottom, onBottom);
  const glass = skirt >= 0 && onSkirt.tucked && top >= 0 && seeThrough(now[skirt].now);
  if (glass) { make([bottom].filter((i) => i >= 0), skirt, IN_SKIRT); make([top], skirt, IN_GLASS); }
  else make([bottom, onSkirt.tucked ? top : -1].filter((i) => i >= 0), skirt, IN_SKIRT);
  if (top >= 0 && !onSkirt.tucked) make([top], skirt, onSkirt);
  if (top >= 0 && (lies.skirt || lies.bottom)) make([top, bottom, skirt].filter((i) => i >= 0), belt, BELTED);
  return now;
}
