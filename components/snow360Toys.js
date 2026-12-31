/**
 * What there is to play with in the snow meadow: a swing, two slides, jellies to bounce on and a sledge to pull. Only numbers, a part
 * of snow360Explorer.js (which hands over its own tools as `x`). Where everything stands is in snow360Meadow.js.
 *
 *   swing    { x, z, turn, high, long, seats, period }  seats: places along the beam. It swings to its own +z.
 *   slide    points from top to bottom: [x, y, z]        whoever comes down on it slides from there
 *   spiral   a second one, { x, z, r, points, posts, pole }: it winds round its pole, so one of its turns lies above the other
 *   rapids   the water slide (snow360WaterSlide.js) is one of the slides too, `wet`: nobody stands on it
 *   jellies  { x, z, r, top, high, low }                 soft; the low ones are a part of the ground. From one it finds its way to the next
 *   sledge   a thing with `sledge: true`; it carries a friend, or two gifts (`on` = which sledge, `slot` = where)
 */
import { CARRY, HEAD_TOP, ROPE, SEAT_HIGH, TRAVEL } from "./snow360OpenMoves.js";
import { FLIGHT, createSky, flingUp, lowest, opens, powerOf, swings, winds } from "./snow360Sky.js";
import { bare, onTop } from "./snow360Meadow.js";
import { PIPE, gutter } from "./snow360WaterSlide.js";

const { PI, sin, cos, tan, abs, min, max, hypot, atan2, sqrt } = Math;
const FALLS = 7.2;                                                 // as in snow360Explorer.js: PULL
const clamp = (v, a, b) => min(b, max(a, v));
const smooth = (a, b, v) => { const u = clamp((v - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };
const turnTo = (from, to) => { const d = (to - from) % (2 * PI); return d > PI ? d - 2 * PI : d < -PI ? d + 2 * PI : d; };

/** A smooth way through points, every 0.1 m: { x, y, z, at, heading, down }, `down` = how steep it goes down there. */
export function wayThrough(points) {
  const ends = [points[0].map((v, i) => 2 * v - points[1][i]), ...points, points.at(-1).map((v, i) => 2 * v - points.at(-2)[i])], fine = [];
  for (let i = 1; i < ends.length - 2; i++) for (let k = 0; k < 40; k++) {
    const t = k / 40, [a, b, c, d] = ends.slice(i - 1, i + 3);
    fine.push(a.map((_, n) => 0.5 * (2 * b[n] + (c[n] - a[n]) * t + (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * t * t + (3 * b[n] - a[n] - 3 * c[n] + d[n]) * t ** 3)));
  }
  fine.push(points.at(-1));
  const way = []; let at = 0, next = 0;
  for (let i = 0; i < fine.length - 1; i++) {
    const [p, q] = [fine[i], fine[i + 1]], long = hypot(...q.map((v, n) => v - p[n]));
    while (next <= at + long) { const u = (next - at) / long; way.push({ x: p[0] + (q[0] - p[0]) * u, y: p[1] + (q[1] - p[1]) * u, z: p[2] + (q[2] - p[2]) * u, at: next }); next += 0.1; }
    at += long;
  }
  way.forEach((p, i) => { const [a, b] = [way[max(0, i - 2)], way[min(way.length - 1, i + 2)]], flat = hypot(b.x - a.x, b.z - a.z); p.heading = atan2(b.x - a.x, b.z - a.z); p.down = atan2(a.y - b.y, flat); });
  return way;
}
/** The slide across: half its width, how high its sides go up, how thick it is; `step` = as high as a friend steps on to it. */
export const BED = { half: 0.88, deep: 0.27, thick: 0.2, step: 0.24, clear: 1.6 };
export const bowl = (side) => BED.deep * (side / BED.half) ** 4;             // flat enough for wide skirts, with a soft rim
/** At both ends the rim goes down, so that one can walk over it: how much of it is left, so far from an end. */
export const endsLow = (off) => 0.3 + 0.7 * smooth(0, 0.8, off);
/** What holds the slide up: a stick every few metres where it is high, down to the `floor` below it. */
export function slidePosts(way, floor = bare, places = null) {
  if (places) return places.map((at) => { const p = way[Math.round(at * 10)]; return { x: p.x, y: p.y, z: p.z, floor: floor(p.x, p.z) }; });
  const posts = []; let next = 1.7;
  for (const p of way) if (p.at >= next) { next += 2.1; const under = floor(p.x, p.z); if (p.y - under > 0.42 && p.at < way.at(-1).at - 0.3) posts.push({ x: p.x, y: p.y, z: p.z, floor: under }); }
  return posts;
}
/** How far a seat of the swing is from hanging straight down: forwards and up from its rest. `back`: a place that far behind the middle of the seat. */
export const seatAt = (swing, seat, angle = seat.angle, back = 0) => {
  const c = cos(swing.turn), s = sin(swing.turn), out = swing.long * sin(angle) - back * cos(angle);
  return { x: swing.x + c * seat.along + s * out, z: swing.z - s * seat.along + c * out, y: swing.y + swing.high - swing.long * cos(angle) - back * sin(angle), angle };
};
/**
 * A seat, seen from the middle of the beam above it (x to the side, y down, z to the front). The ropes hang farther apart than any
 * head, ear or hat is wide, and a friend sits a little behind them, as one does: so they go up beside its face, and its paws hold them.
 *   half, front, back   the biscuit        top, knot   where a rope is tied on: to the beam, and to the two short ends that hold the biscuit
 *   sits                how far behind the middle a friend sits        wide   how far its ropes go apart while somebody gets on or off
 */
export const SEAT = { half: 0.7, front: 0.21, back: 0.25, top: [0.92, 0.05, 0.07], knot: [0.635, 1.56, 0.11], sits: 0.05, wide: [0.98, 0.72, 0.1] };
/** The jelly somebody at height y stands on there, if any. */
export const onJelly = (jellies, x, z, y) => jellies?.find((jelly) => hypot(x - jelly.x, z - jelly.z) < jelly.r - 0.05 && abs(jelly.top - y) < 0.35) ?? null;

export function createToys(world, x) {
  const { s, things, floor, ground } = x, { jellies = [] } = world, swing = world.swing && { ...world.swing, y: ground(world.swing.x, world.swing.z) };
  const slides = [world.slide && { points: world.slide }, world.spiral, x.water?.way && { wet: true, way: x.water.way, half: PIPE.half, posts: world.rapids.posts }].filter(Boolean).map((one) => ({ half: BED.half, ...one, way: one.way ?? wayThrough(one.points) })), dry = slides.filter(({ wet }) => !wet), sledges = things.filter(({ sledge }) => sledge), wobbles = jellies.map(() => ({ push: 0, speed: 0 }));
  const seats = swing?.seats.map((along, i) => ({ along, much: 0.05, phase: i * 2, angle: 0.05 * sin(i * 2), spin: null, by: false })) ?? [], sky = createSky(world, s);
  let sat = null, slid = null, led = 0, asked = null, there = 0, bounce = null, away = 0, flight = null;
  const star = { on: jellies.find(({ star }) => star) ?? null, away: 0 };    // hangs over the highest jelly; whoever gets there has it for a while
  const cargo = (sledge) => things.filter(({ on }) => on === sledge.id);

  // ---------------------------------------------------------------- the sledge
  for (const sledge of sledges) Object.assign(sledge, {
    fast: 0, passenger: null, perch: {
    seat: () => ({ x: sledge.x - sin(sledge.turn) * 0.06, y: sledge.y + SEAT_HIGH.sledge, z: sledge.z - cos(sledge.turn) * 0.06, turn: sledge.turn, fast: sledge.fast }),
    beside: () => {                                                      // a place next to it with room for a friend, and never in the water
      for (const by of [0.95, 1.35]) for (const off of [PI / 2, -PI / 2, 2.2, -2.2, PI, 0.6, -0.6, 0]) {
        const to = { x: sledge.x + sin(sledge.turn + off) * by, z: sledge.z + cos(sledge.turn + off) * by }; if ([0, 0.3].some((more) => world.water - ground(sledge.x + sin(sledge.turn + off) * (by + more), sledge.z + cos(sledge.turn + off) * (by + more)) > -0.02)) continue;
        const free = x.solid(to.x, to.z, 0.34, sledge.y, sledge); if (hypot(free.x - to.x, free.z - to.z) < 0.03) return { ...to, y: floor(to.x, to.z, sledge.y), heading: sledge.turn };
      }
      return { x: sledge.x, z: sledge.z, y: sledge.y, ...x.shore(sledge.x, sledge.z), heading: sledge.turn };
    },
    sat: () => { sledge.dip = 1; }, },
  });
  const slotOf = (sledge, slot) => { const at = (slot ? -1 : 1) * 0.23; return { x: sledge.x + sin(sledge.turn) * at, y: sledge.y + SEAT_HIGH.sledge, z: sledge.z + cos(sledge.turn) * at, turn: sledge.turn }; };
  const handle = (sledge) => ({ x: sledge.x + sin(sledge.turn) * 0.85, z: sledge.z + cos(sledge.turn) * 0.85 });
  // ---------------------------------------------------------------- the slide as a way to walk on
  for (const one of slides) {
    one.box = one.way.reduce((b, p) => [min(b[0], p.x), max(b[1], p.x), min(b[2], p.z), max(b[3], p.z)], [99, -99, 99, -99]);
    for (const p of one.way) p.coil = Boolean(one.winds) && abs(hypot(p.x - one.x, p.z - one.z) - one.r) < 0.12; // round the pole: high walls hold who is in it
  }
  /**
   * Where a place is on a slide, or up to `near` beside it: { on, p, i, side, past, low, y }, `on` = which slide, `low` = its middle there, `y` = its
   * surface, `past` = how far off its ends, `at` = how far from its top. Several, where one turn lies above the other.
   */
  function levels(px, pz, near = 0) {
    const found = [];
    for (const on of slides) {
      const { way, box, half } = on, more = half + near + 0.1; if (px < box[0] - more || px > box[1] + more || pz < box[2] - more || pz > box[3] + more) continue;
      const off = (k) => (k < 0 || k >= way.length ? 99 : hypot(way[k].x - px, way[k].z - pz)); let before = 99, here = off(0);
      for (let k = 0; k < way.length + 3; k += 4) {
        const next = off(k + 4), d = here, least = d <= before && d < next; before = here; here = next;
        if (!least || d > more + 0.3) continue;
        let i = min(k, way.length - 1), far = off(i); for (let n = max(0, k - 3), to = min(way.length - 1, k + 3); n <= to; n++) if (off(n) < far) { far = off(n); i = n; }
        const p = way[i], dx = px - p.x, dz = pz - p.z, along = dx * sin(p.heading) + dz * cos(p.heading), side = dx * cos(p.heading) - dz * sin(p.heading), past = i === 0 ? min(0, along) : i === way.length - 1 ? max(0, along) : 0;
        if (hypot(max(0, abs(side) - half), past) > near) continue;
        const low = p.y - (along - past) * tan(p.down); found.push({ on, p, i, ends: way.length - 1, side, past, low, at: p.at + along - past, y: low + (on.wet ? gutter(side) : bowl(min(half, abs(side))) * endsLow(min(p.at, way.at(-1).at - p.at))) });
      }
    }
    return found;
  }
  /** The one of them that somebody at height y stands on or would come down on; if all are higher, the lowest. */
  function bed(px, pz, near = 0, y = s.place.y) {
    let best = null; for (const b of levels(px, pz, near)) { const under = b.low <= y + BED.step, was = best && best.low <= y + BED.step; if (!best || (under && (!was || b.low > best.low)) || (!under && !was && b.low < best.low)) best = b; }
    return best;
  }
  /** From such a place on along the same slide, `by` metres farther down (or up, below 0) and as far from its middle as before; null past its ends. */
  function along(b, by) {
    const { way } = b.on, at = b.at + by, k = at * 10; if (k < 0 || k > way.length - 1) return null;
    const i = Math.round(k), p = way[Math.floor(k)], q = way[Math.ceil(k)], u = k % 1, mid = (n) => p[n] + (q[n] - p[n]) * u, heading = p.heading + turnTo(p.heading, q.heading) * u;
    return { ...b, p: way[i], i, at, past: 0, low: mid("y"), x: mid("x") + b.side * cos(heading), z: mid("z") - b.side * sin(heading), heading, down: mid("down"), y: mid("y") + bowl(min(BED.half, abs(b.side))) * endsLow(min(at, way.at(-1).at - at)) };
  }
  /** Whether that is in the way of somebody at height y: too high to step on it, too low to go under it. */
  const bars = (b, y) => b.low > y + BED.step && b.low - BED.thick < y + BED.clear;
  const walls = (px, pz, near, y) => levels(px, pz, near).some((b) => bars(b, y));
  /** The room above a floor at height y, under a slide. Where the one somebody walks on goes on uphill, it is no roof; there the room above it counts. */
  function roof(px, pz, y, own) {
    const all = levels(px, pz, 0.12), goes = own && all.find((b) => b.on === own.on && abs(b.i - own.i) < 30), from = goes ? goes.low : y;
    return all.reduce((least, b) => (b !== goes && (!own || b.on.winds || b.on !== own.on) && b.low - BED.thick > y + 0.3 ? min(least, b.low - BED.thick - from) : least), 99);
  }
  /** Pushes a circle out of the slide and of empty seats. A friend on its feet (`walks`) steps on to the slide; low things roll under the seats. */
  function solid(px, pz, r, y, walks) {
    let touched = false; const flies = walks && y === s.place.y && ["air", "glide", "fling"].includes(s.mode);                  // it has to come over the rim
    for (const b of levels(px, pz, r + 0.06)) if (flies && b.p.coil && b.low > 0.9 && y > b.low - 0.1 && y < b.low + 1.3 && abs(b.side) < BED.half) {
      const back = b.side - clamp(b.side, -0.46, 0.46); if (back) { px -= back * cos(b.p.heading); pz += back * sin(b.p.heading); touched = true; } // a jump inside the winding slide stays in it
    } else if (flies ? b.y > y + 0.06 && b.low - BED.thick < y + (b.on.winds ? 1.4 : BED.clear) : walks ? bars(b, y) || (b.y > y + BED.step + 0.03 && b.low < y + BED.clear && abs(b.side) > 0.9 * BED.half) : b.low - BED.thick < y + BED.clear && b.low > y - 0.5) {
      const c = cos(b.p.heading), n = sin(b.p.heading), { half } = b.on, over = b.side - clamp(b.side, -half, half), far = hypot(over, b.past);
      const [a, e, out] = far > 1e-6 ? [over / far, b.past / far, r + 0.06 - far] : [b.side < 0 ? -1 : 1, 0, half - abs(b.side) + r + 0.06];
      if (out > 0) { px += (a * c + e * n) * out; pz += (-a * n + e * c) * out; touched = true; }
    }
    if (walks) for (const seat of seats) if (!seat.by && seat.free > 1.2) {
      const at = seatAt(swing, seat), c = cos(swing.turn), n = sin(swing.turn), dx = px - at.x, dz = pz - at.z, along = clamp(c * dx - n * dz, -SEAT.half, SEAT.half), qx = dx - c * along, qz = dz + n * along, far = hypot(qx, qz) || 1e-6, reach = r + 0.17;
      if (far < reach && at.y > y - 0.05 && at.y < y + 1.3) { px += (qx / far) * (reach - far); pz += (qz / far) * (reach - far); touched = true; }
    }
    return touched ? { x: px, z: pz } : null;
  }
  /** Whether the sledge can stand there. */
  const glides = (sledge, px, pz) => world.water - ground(px, pz) < 0.03 && abs(floor(px, pz, sledge.y) - sledge.y) < 0.16 && x.roof(px, pz, sledge.y) > (sledge.passenger ? 1.36 : cargo(sledge).length ? 0.7 : 0.4);
  /** After the friend, on a rope. Tells how much of the rope it could not follow. */
  function follow(sledge, dt) {
    const dx = s.place.x - sledge.x, dz = s.place.z - sledge.z, far = hypot(dx, dz) || 1, by = far - ROPE;
    if (by <= 0) { sledge.fast *= max(0, 1 - 6 * dt); return 0; }
    const step = min(by, dt * 6), want = [sledge.x + (dx / far) * step, sledge.z + (dz / far) * step], to = x.solid(want[0], want[1], 0.36, sledge.y, sledge, sledge.passenger ? 1.36 : 0.6), from = { x: sledge.x, z: sledge.z };
    if (glides(sledge, to.x, to.z)) { sledge.x = to.x; sledge.z = to.z; }
    sledge.turn += turnTo(sledge.turn, atan2(dx, dz)) * min(1, step * 2.6);
    sledge.fast += (hypot(sledge.x - from.x, sledge.z - from.z) / dt - sledge.fast) * min(1, dt * 8);
    return hypot(s.place.x - sledge.x, s.place.z - sledge.z) - ROPE;
  }

  // ---------------------------------------------------------------- the action button
  const heads = (tx, tz, most) => { const d = hypot(tx - s.place.x, tz - s.place.z); return d < 0.3 || (d < most && cos(turnTo(s.heading, atan2(tx - s.place.x, tz - s.place.z))) > 0.2); };
  function offers(kinds) {
    if (s.mode === "swing") return [[0, { kind: "swingOff", label: "Hop off" }]];
    if (s.mode === "pull") {
      const f = passenger(s.pulls); return [[0, f ? { kind: "along", label: "Hop on!", friend: f } : { kind: "unhand", label: "Let go" }]];
    }
    if (s.mode !== "ground") return kinds;
    for (const seat of seats) if (!seat.by && seat.spin === null) { const at = seatAt(swing, seat, 0), far = hypot(at.x - s.place.x, at.z - s.place.z); if (far < 1.3 && abs(s.place.y - swing.y) < 0.3) kinds.push([far, { kind: "swing", label: "Swing", seat }]); }
    const b = bed(s.place.x, s.place.z), stands = b && !b.on.wet && abs(b.y - s.place.y) < 0.1 && b.i < b.ends - 13, top = dry.find(({ way }) => abs(s.place.y - way[0].y) < 0.4 && hypot(way[4].x - s.place.x, way[4].z - s.place.z) < 1.5);
    if (stands || top) kinds.push([0.2, { kind: "slide", label: "Slide down", way: (stands ? b.on : top).way, from: stands ? max(5, b.i + 2) : 5 }]);
    for (const sledge of sledges) if (abs(sledge.y - s.place.y) < 0.2) {
      const h = handle(sledge), far = hypot(h.x - s.place.x, h.z - s.place.z), load = cargo(sledge);
      if (!s.carries && (far < 0.75 || (!load.length && heads(sledge.x, sledge.z, 1.3)))) kinds.push([far * 0.6, { kind: "pull", label: "Pull the sledge", sledge }]);
      if (s.carries?.size && !sledge.passenger && load.length < 2 && heads(sledge.x, sledge.z, 1.45)) kinds.push([0.1, { kind: "load", label: "Put it on the sledge", sledge, slot: load.some(({ slot }) => slot === 0) ? 1 : 0 }]);
    }
    return kinds;
  }
  /** A friend close by who would like to come along. */
  const passenger = (sledge) => (sledge.passenger || cargo(sledge).length || s.speed > 0.6 ? null : s.others?.friends.find((f) => f.mode === "idle" && abs(f.y - sledge.y) < 0.3 && hypot(f.x - sledge.x, f.z - sledge.z) < 2.3));
  function act({ kind, seat, sledge, slot, friend, way, from = 5 }) {
    if (kind === "swing") {
      const c = cos(swing.turn), n = sin(swing.turn), rest = seatAt(swing, seat, 0), side = n * (s.place.x - rest.x) + c * (s.place.z - rest.z) > -0.15 ? 1 : -1, before = { x: rest.x + n * side * 0.64, z: rest.z + c * side * 0.64 };
      const up = () => {
        x.errand([]); seat.by = true; seat.free = 0;
        x.hop(() => { const at = seatAt(swing, seat, undefined, SEAT.sits); return { ...at, y: at.y + SEAT_HIGH.swing, heading: swing.turn }; }, 0.3, () => { sat = seat; seat.much = max(seat.much, 0.16); x.enter("swing"); x.tell("creak"); x.play(s.carries ? "Ring_Carry" : "Swing", { fade: 0.25, startAt: (seat.phase / (2 * PI)) % 1 }); });
      };
      let time = 0; x.errand([(dt) => {                                     // between the ropes first, its back to the seat; from behind it hops over it
        const dx = before.x - s.place.x, dz = before.z - s.place.z, far = hypot(dx, dz); time += dt;
        if (far > 0.09 && time < 1.5) { x.face(atan2(dx, dz), dt * 9); const by = min(far, dt * 1.5); x.go((dx / far) * by, (dz / far) * by, x.held()); x.feet(by / dt, s.carries ? "Carry_Walk" : "Trot", s.carries ? "Carry_Idle" : "Idle_Breathe"); return false; }
        x.feet(0, s.carries ? "Carry_Walk" : "Walk", s.carries ? "Carry_Idle" : "Idle_Breathe"); if (x.face(swing.turn, dt * 8) > 0.12 && time < 3) return false;
        up(); return false;
      }]);
    }
    if (kind === "swingOff") hopsOff(1.5);
    if (kind === "hyper") { winds(sat); x.tell("winds"); }
    if (kind === "calm") sat.slows = true;
    if (kind === "slide") x.hop(() => ({ ...way[from], heading: way[from].heading }), 0.22, () => slideFrom(way, from / 10, 0.8));
    if (kind === "pull") {
      let time = 0; x.errand([(dt) => {                                     // steps to its front and takes the rope
        const h = handle(sledge), dx = h.x + sin(sledge.turn) * (ROPE - 0.87) - s.place.x, dz = h.z + cos(sledge.turn) * (ROPE - 0.87) - s.place.z, far = hypot(dx, dz), there = far < 0.08 || (time += dt) > 2;
        if (!there) { x.face(atan2(dx, dz), dt * 8); const by = min(far, dt * 1.5); x.go((dx / far) * by, (dz / far) * by); x.feet(by / dt, "Trot"); return false; }
        if (x.face(sledge.turn, dt * 7) > 0.05) { x.play("Idle_Breathe"); return false; }
        x.errand([]); s.pulls = sledge; s.speed = s.going = 0; x.enter("pull"); x.play("Pull_Idle", { fade: 0.3 }); x.tell("rope"); return false;
      }]);
    }
    if (kind === "unhand") letGo();
    if (kind === "along") { friend.greeted = true; s.pulls.passenger = friend; s.others.board(friend, s.pulls.perch); x.tell("rope"); }
    if (kind === "load") {
      let time = 0; s.ghost = sledge; x.errand([(dt) => {                    // comes near enough to reach over
        const at = slotOf(sledge, slot), dx = at.x - s.place.x, dz = at.z - s.place.z, off = hypot(dx, dz) - CARRY.ahead, left = x.face(atan2(dx, dz), dt * 6), by = left > 0.5 ? 0 : clamp(off, -dt * 0.6, dt * 0.8);
        x.go(sin(s.heading) * by, cos(s.heading) * by); x.feet(abs(by) / dt, "Carry_Walk", "Carry_Idle");
        if ((time += dt) > 2.5) { s.ghost = null; x.errand([]); return false; }
        if (abs(off) > 0.03 || left > 0.03) return false;
        x.errand([]); x.put({ ...at }, () => Object.assign(s.thing, { on: sledge.id, slot })); return false;
      }]);
    }
  }
  /** The ice under a sledge melts: who sits on it swims, and who pulls it lets go. */
  function empties(sledge) { const f = sledge.passenger; if (f) { sledge.passenger = null; s.others.leave(f, { x: f.x, y: world.water, z: f.z, heading: f.heading }); } if (s.pulls === sledge) letGo(); }
  function letGo() { s.pulls = null; away = 0; s.going = s.speed; x.enter("ground"); }

  // ---------------------------------------------------------------- swing, slide, jelly
  /** At hyper speed whoever hops off is flung into the sky: as soon as the seat comes up in front. */
  function hopsOff(up) { if (sat.spin !== null && (lowest(sat) > 3.2 || abs(sat.angle) > 0.95)) { if (!sat.flies) sat.power = powerOf(sat); sat.flies = true; } else swingOff(up); }
  function fling() {
    const { angle, power } = sat, at = seatAt(swing, sat, undefined, SEAT.sits), { middle, fast } = FLIGHT, off = -middle * sin(angle); // the belly stays where it is
    s.place.x = at.x + sin(swing.turn) * off; s.place.z = at.z + cos(swing.turn) * off; s.place.y = at.y + SEAT_HIGH.swing + middle * (cos(angle) - 1);
    s.heading = swing.turn; s.rise = flingUp(power, s.place.y, 7.2); s.speed = s.going = fast[0] + (fast[1] - fast[0]) * power; s.tip = -angle;
    s.soars = { power, from: s.tip, long: clamp((s.rise - 1.2) / 7.2, 0.5, 1.1) }; Object.assign(sat, { by: false, free: 0, flies: false, slows: true, spin: min(sat.spin, 5) }); // the seat stays behind sat = null; sky.starts();
    x.enter("fling"); x.tell("fly"); x.play(s.carries ? "Carry_Jump_Air" : "Bounce_Air", { fade: 0.18 });
  }
  function swingOff(up) {
    if (sat.spin !== null) { sat.much = min(0.95, hypot(sat.angle, sat.spin / PI)); sat.spin = null; }
    const w = (2 * PI) / swing.period, angle = sat.much * sin(sat.phase), turns = sat.much * w * cos(sat.phase), out = swing.long * turns;
    s.speed = max(0.9, out * cos(angle)); s.rise = max(up, out * sin(angle) + up); sat.by = false; sat.free = 0; sat = null; s.tip = 0; x.enter("air"); x.tell("jump"); x.play(x.jumps("Air"), { fade: 0.2 });
  }
  function slideFrom(way, at, speed) { slid = { way, at, speed }; s.rise = 0; x.enter("slide"); x.tell("slide"); x.play(s.carries ? "Ring_Carry" : "Slide_Down", { fade: 0.2 }); }
  // ---------------------------------------------------------------- from jelly to jelly
  /** Where the next leap goes to: a jelly, or a place on the hill, in the direction somebody steers. */
  function aims(heading) {
    let best = null, least = 9;
    for (const to of [...jellies, ...(world.landings ?? [])]) {
      const dx = to.x - s.place.x, dz = to.z - s.place.z, far = hypot(dx, dz), up = to.top - s.place.y, off = abs(turnTo(heading, atan2(dx, dz)));
      if (far > 0.9 && far < 3.9 && up < 1.45 && up > -2.6 && off < 0.65 && far + 2 * off < least) { least = far + 2 * off; best = to; }
    }
    return best;
  }
  const reaches = (to) => max(3.6, sqrt(2 * FALLS * (max(0, to.top - s.place.y) + 0.5)));
  const modes = {
    swing(dt, want) {
      if (want.extra) act({ kind: sat.spin === null || sat.slows ? "hyper" : "calm" });
      if (want.jump || want.press) { hopsOff(want.jump ? 1.9 : 1.2); if (!sat) return; }
      if (sat.flies && opens(sat)) { fling(); return; }
      if (sat.spin === null) sat.much = clamp(sat.much + dt * (want.amount ? 0.2 * (1.05 - sat.much) : -0.05 * sat.much), 0.05, 0.95); // any direction gives it a push
      const at = seatAt(swing, sat, undefined, SEAT.sits), k = min(1, s.since * 5); s.place.x = at.x; s.place.z = at.z; s.place.y = at.y + SEAT_HIGH.swing;
      s.heading += turnTo(s.heading, swing.turn) * min(1, dt * 12); s.tip = -at.angle * k; s.speed = sat.spin === null ? abs(swing.long * sat.much * cos(sat.phase) * 3) : swing.long * abs(sat.spin); s.going = 0;
      // The legs go with the swing, also where it is slower high up or much faster all the way round.
      const legs = ((sat.phase - (sat.legs ?? sat.phase)) / (2 * PI)) % 1; sat.legs = sat.phase; if (sat.spin !== null) s.move.speed = clamp(((legs < -0.5 ? legs + 1 : legs > 0.5 ? legs - 1 : legs) * swing.period) / dt, -1, 4); else s.move.speed = 1;
    },
    slide(dt) {
      const { way } = slid, i = min(way.length - 1, slid.at * 10), a = way[Math.floor(i)], b = way[Math.ceil(i)], u = i % 1, k = min(1, s.since * 9);
      slid.speed = clamp(slid.speed + (9 * sin(a.down) - 0.32 * slid.speed - 0.5) * dt, 0.9, a.coil ? 4.4 : 6); slid.at += slid.speed * dt;
      const before = s.heading; for (const n of ["x", "y", "z"]) { const to = a[n] + (b[n] - a[n]) * u; s.place[n] += (to - s.place[n]) * (n === "y" ? 1 : k); }
      s.heading += turnTo(s.heading, a.heading) * min(1, dt * 14); s.tip += (a.down - s.tip) * min(1, dt * 12); s.bank = clamp(-(turnTo(before, s.heading) / dt) * slid.speed * 0.05, -0.4, 0.4); s.speed = slid.speed; s.going = 0;
      if (slid.at * 10 < way.length - 1) return;                            // off its end in a little hop, on to both feet
      s.speed = min(4.2, slid.speed); s.rise = 1.7; slid = null; s.tip = 0; x.enter("air"); x.tell("jump"); x.play(x.jumps("Air"), { fade: 0.18 });
    },
    boing(dt, want, input) {
      const u = min(1, s.since / 0.2), deep = 0.17 * min(1, bounce.fall / 5) * sin(PI * u), wobble = wobbles[bounce.on.i]; s.place.y = (onTop(bounce.on, s.place.x, s.place.z) ?? bounce.on.top - bounce.on.high) - deep; wobble.push = max(wobble.push, deep); wobble.speed = 0;
      x.go(sin(s.heading) * s.speed * dt, cos(s.heading) * s.speed * dt, x.held());
      if (u < 1) return;
      flight = input.jump && want.amount > 0.3 ? aims(want.heading) : null;
      const up = flight ? reaches(flight) : input.jump ? clamp(bounce.fall + 1, 4.3, 6.2) : bounce.fall * 0.76;    // whoever holds the jump button flies higher every time
      s.place.y = onTop(bounce.on, s.place.x, s.place.z) ?? s.place.y;
      if (up < 1.8) { x.tell("land"); x.enter("land"); x.play(x.jumps("Land"), { speed: 1.5, fade: 0.08, again: true }); return; }
      s.rise = up; s.bounced = true; x.enter("air"); x.tell("boing");
      const turns = !s.carries && up > 5.9 && (bounce.count = (bounce.count ?? 0) + 1) % 2 === 0; s.flip = null;
      if (!turns || !x.flips("Roll_Over", false)) x.play(s.carries ? "Carry_Jump_Air" : up > 3.4 ? "Bounce_Air" : "Jump_Air", { fade: 0.12 });
    },
    pull(dt, want, input) {
      const sledge = s.pulls, low = x.room() < HEAD_TOP.Walk + 0.05;
      if (want.press && s.offer) { act(s.offer); return; }
      if (want.jump) { letGo(); if (!low) x.jump(); return; }
      if (want.trick && !low) { letGo(); return; }                                       // puts the rope down to show something
      if (low === s.stoops) s.small = 0; else if ((s.small = (s.small ?? 0) + dt) > (low ? 0 : 0.12)) { s.stoops = low; s.small = 0; }
      const heavy = sledge.passenger ? 0.8 : cargo(sledge).length ? 0.9 : 1, goal = (s.stoops ? 0.8 : input.run ? 3.7 * heavy : 1.6 * heavy) * want.amount * max(0, cos(turnTo(s.heading, want.heading)));
      if (want.amount) x.face(want.heading, dt * (s.speed > 2 ? 3.6 : 5));
      s.speed += clamp(goal - s.speed, -dt * 7, dt * 4.5 * heavy);
      const { went } = x.go(sin(s.heading) * s.speed * dt, cos(s.heading) * s.speed * dt); let real = min(went / dt, s.speed);
      const tight = follow(sledge, dt);
      if (tight > 0.02) {                                                  // it is stuck somewhere: the rope holds the friend back
        const dx = sledge.x - s.place.x, dz = sledge.z - s.place.z, far = hypot(dx, dz) || 1, by = min(tight, dt * 5); s.place.x += (dx / far) * by; s.place.z += (dz / far) * by;
        if (real > 0.3) { s.speed *= max(0, 1 - 9 * dt); real = max(0, real - by / dt); }
      }
      if (x.depth() > 0.5) { letGo(); return; }
      const under = floor(s.place.x, s.place.z, s.place.y); if (under < s.place.y - 0.2) { letGo(); return; }
      s.place.y = max(under - 0.02, s.place.y + (under - s.place.y) * min(1, dt * 40));
      x.feet(real, s.stoops ? "Pull_Low" : real > (s.move.name === "Pull_Run" ? 1.9 : 2.2) ? "Pull_Run" : "Pull_Walk", s.stoops ? "Pull_Low" : "Pull_Idle");
    },
  };

  return {
    modes, offers, act, seats, swing, slides: dry, water: x.water, wobbles, star, sky, cargo,
    /** What else there is to do on the swing. */
    extra() { return s.mode !== "swing" || !sat ? null : sat.spin === null || sat.slows ? { kind: "hyper", label: "Hyper speed" } : { kind: "calm", label: "Slow down" }; },
    /** How high it would fly from there, from 0 to 1: the rainbow wheel shows it. */
    power: (seat = sat) => (seat ? powerOf(seat) : 0),
    /** Things that are in the way: [x, z, how wide]. */
    round: [
      ...(swing ? [-1, 1].flatMap((side) => [-1, 1].map((leg) => { const c = cos(swing.turn), n = sin(swing.turn), a = side * swing.wide, b = leg * swing.legs; return { x: swing.x + c * a + n * b, z: swing.z - n * a + c * b, r: 0.1, top: swing.y + swing.high + 0.12 }; })) : []),
      ...slides.flatMap((one) => slidePosts(one.way, bare, one.posts)).map(({ x: px, y, z: pz }) => ({ x: px, z: pz, r: 0.09, top: y - BED.thick })), ...slides.filter(({ winds }) => winds).map((one) => ({ x: one.x, z: one.z, r: 0.42, top: one.pole })),
      ...jellies.filter(({ low }) => !low).map((jelly) => ({ x: jelly.x, z: jelly.z, r: jelly.r - 0.06, top: jelly.top - 0.06 })),
    ],
    /** Comes down on the slide from above: whoever goes its way slides on from there, everybody else stands on it. */
    catches(before) {
      if (s.rise > 0) return false;
      const b = levels(s.place.x, s.place.z).find((one) => abs(one.side) < (one.on.wet ? 1 : 0.7) && before >= one.y - 0.06 && s.place.y <= one.y + 0.03), { on, p } = b ?? {}; // anywhere across it
      if (b?.on.wet) return x.water.takes(b);
      const goes = b && cos(turnTo(s.heading, p.heading)); // a leap that aims at it comes down softly, and slides on too
      if (!b || p.at > on.way.at(-1).at - 0.8 || (s.speed * goes < 0.7 && !(flight && hypot(flight.x - s.place.x, flight.z - s.place.z) < 0.8 && goes > 0.5))) return false;
      slideFrom(on.way, p.at, max(0.8, s.speed * max(0, cos(turnTo(s.heading, p.heading))))); return true;
    },
    /** Comes down on the jelly: that is no landing yet. */
    bounces(fall) {
      const on = fall < 1.3 ? null : onJelly(jellies, s.place.x, s.place.z, s.place.y); flight = null;
      if (!on) return false;
      bounce = { fall, on, count: s.bounced ? bounce?.count : 0 }; 
      wobbles.forEach((one, i) => { const far = hypot(jellies[i].x - on.x, jellies[i].z - on.z); if (i !== on.i && far < 3.2) one.speed += 0.25; }); // the others quiver a little
      s.flip = null; s.rise = 0; x.enter("boing"); x.play(x.jumps("Land"), { speed: 1.6, fade: 0.05, again: true }); return true;
    },
    /** Before the friend moves: the seats swing. */
    begin(dt) { for (const seat of seats) { seat.free = min(9, (seat.free ?? 9) + dt); swings(seat, dt, seat === sat); if (seat.spin !== null) continue; if (!seat.by) seat.much += (0.045 - seat.much) * dt * 0.7; else if (seat !== sat) seat.much += max(0, 0.16 - seat.much) * min(1, dt * 7); } },
    step(dt) {
      sky.step(dt, seats.some(({ spin, by }) => spin !== null && by));
      const on = onJelly(jellies, s.place.x, s.place.z, s.place.y), walks = s.mode === "ground" && s.speed > 0.4;
      if (star.away) star.away = max(0, star.away - dt); else if (on && on === star.on) star.away = 24;
      wobbles.forEach((wobble, i) => {
        wobble.speed += (-wobble.push * 260 - wobble.speed * 5) * dt; if (s.mode !== "boing" || bounce.on.i !== i) wobble.push += wobble.speed * dt;
        if (walks && on?.i === i) wobble.speed += sin(s.since * 14) * dt * 2.2;
      });
      for (const sledge of sledges) {
        if (sledge !== s.pulls) sledge.fast = 0;
        sledge.y += (floor(sledge.x, sledge.z, sledge.y) - sledge.y) * min(1, dt * 20); sledge.dip = max(0, (sledge.dip ?? 0) - dt * 2.5);
        for (const thing of cargo(sledge)) if (thing !== s.thing || s.mode !== "pick") Object.assign(thing, slotOf(sledge, thing.slot));
        const f = sledge.passenger;
        if (f && f.mode === "ride" && sledge !== s.pulls) { away = s.shows ? 0 : away + dt; if (away > (s.partner === f ? 0.15 : 1.6)) { sledge.passenger = null; const to = sledge.perch.beside(); s.others.leave(f, to); } } // it hops off when nobody pulls any more
      }
    },
    leave() { if (sat) sat.by = false; },
    solid, bed, walls, roof, along, empties,
    /** Its surface at another place near by, where somebody is who stands or rolls on it at `own`; null beside it. */
    under: (px, pz, own) => levels(px, pz, 0.1).find((b) => b.on === own.on && abs(b.i - own.i) < 25)?.y ?? null,
    /**
     * On the winding slide it runs along it by itself, up or down, whichever is nearer to where somebody steers: nobody can steer in circles that small.
     * It keeps to that for as long as they hold it, wherever the camera turns meanwhile; only a quick change of what they hold decides anew.
     */
    leads(heading, dt) {
      if (heading === null) { led = there = 0; asked = null; return null; }
      const jumps = asked === null || abs(turnTo(asked, heading)) > 0.8; asked = jumps ? heading : asked + turnTo(asked, heading) * min(1, dt * 8);
      const b = bed(s.place.x, s.place.z); const top = jellies.find(({ star }) => star);
      // Up on the last jelly it goes to its middle and stops there for a moment, so that nobody runs off it on the other side.
      if (led === -1 && !jumps && top && (!b || b.i < 7) && abs(s.place.y - top.top) < 0.3 && hypot(top.x - s.place.x, top.z - s.place.z) < top.r + 0.9) {
        if (hypot(top.x - s.place.x, top.z - s.place.z) > 0.3 && !there) return atan2(top.x - s.place.x, top.z - s.place.z);
        there += dt; if (there < 1.5) return "stay";
      }
      if (s.mode !== "ground") return heading;                              // a hop on the way changes nothing
      there = 0; if (!b?.on.winds || abs(b.y - s.place.y) > 0.12 || (b.i < 7 && (jumps || led !== -1)) || b.i > b.ends - 6) { led = 0; return heading; }
      const down = cos(turnTo(heading, b.p.heading)); if (!led || jumps) led = down < 0 ? -1 : 1;
      const to = b.on.way[clamp(b.i + 6 * led, 0, b.ends)]; return atan2(to.x - s.place.x, to.z - s.place.z);
    },
    /** A jump begins, in the direction the friend looks: from a jelly or from the hill it goes to the next jelly. Tells how fast up. */
    leaps(want) { flight = want.amount > 0.3 && (s.place.y > 1.2 || onJelly(jellies, s.place.x, s.place.z, s.place.y)) ? aims(want.heading) : null; return flight ? reaches(flight) : 0; },
    /** On such a leap: where to and how fast, so that it comes down in the middle. Steering elsewhere ends it. */
    guides(want) {
      if (!flight || s.mode !== "air") return null;
      const dx = flight.x - s.place.x, dz = flight.z - s.place.z, far = hypot(dx, dz), heading = atan2(dx, dz), high = s.rise ** 2 + 2 * FALLS * (s.place.y - flight.top);
      if ((far > 0.6 && (want.amount < 0.1 || cos(turnTo(want.heading, heading)) < 0.2)) || high < 0) { flight = null; return null; }
      return { heading, speed: min(4.4, far / max(0.05, (s.rise + sqrt(high)) / FALLS)), near: far < 0.3 };
    },
    /** How high the rim of the slide is above the feet of who jumps towards it: up to there it jumps a little higher. */
    rim() {
      for (let far = 0.3; far < 1.8; far += 0.15) {
        const b = bed(s.place.x + sin(s.heading) * far, s.place.z + cos(s.heading) * far);
        if (b?.on.wet) return 0; if (b) return b.low - s.place.y > BED.step && b.low + BED.deep - s.place.y < 1.15 ? b.low + BED.deep - s.place.y : 0;
      }
      return 0;
    },
  };
}
export const swingSpeed = (swing, seat) => abs(seat.much * cos(seat.phase)) * sqrt(swing.long);
export const PULLS = { Pull_Walk: TRAVEL.Pull_Walk, Pull_Run: TRAVEL.Pull_Run };
