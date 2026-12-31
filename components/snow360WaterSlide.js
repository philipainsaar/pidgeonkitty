/**
 * The wavy water slide: down from its tower through bends and over humps into the heart pool, on a ring or without one, and up again
 * in a bubble. Only numbers, a part of snow360Explorer.js like snow360Toys.js; Snow360MeadowPool.jsx draws it.
 *
 *   courseOf(rapids)   its way, every 0.1 m: { x, y, z, at, heading, down, bend, lean }. `bend` = how much it turns with every metre (to its left
 *                      above 0), `lean` = how far up the outer wall the water runs in a bend (radians)
 *   friend.rapids      while it slides: { at, speed, lean, up, ring, … }; `lean` = how far up the wall it swings, `up` = how high it flies over a hump
 *   friend.lift        while a bubble carries it: { x, y, z, share }
 *
 * The slide is a gutter, a piece of a pipe: `round` = its radius, `half` = half as wide as its opening. A ring touches it with both sides.
 */
import { SITS } from "./snow360OpenMoves.js";

const { PI, sin, cos, tan, abs, min, max, hypot, atan2, sqrt, exp, sign, floor: whole } = Math;
const clamp = (v, a, b) => min(b, max(a, v)), mix = (a, b, k) => a + (b - a) * k;
const smooth = (a, b, v) => { const u = clamp((v - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };
const turnTo = (from, to) => atan2(sin(to - from), cos(to - from));

export const PIPE = { half: 1.19, round: 1.26, thick: 0.1, water: 0.1 };
/** How high the gutter is, so far to the side of its middle. */
export const gutter = (side) => PIPE.round - sqrt(PIPE.round ** 2 - min(abs(side), PIPE.half) ** 2);
const PULL = 9, DRAG = 0.075, RUBS = 0.2, FLOATS = 6.6, FAST = [2.4, 9.6], RING = 0.55, SWINGS = sqrt(PIPE.round ** 2 - RING ** 2); // FLOATS: over a hump it falls more softly, so that one sees it fly
/** How long a bubble takes, how wide it is, and how near one has to be to its shell. */
export const BUBBLE = { fast: 4.4, wide: 0.98, near: 1.25, middle: 0.62 };

export function courseOf({ x, z, heading, top, low, laps, waves }) {
  const STEP = 0.1, turns = [];
  for (const [long, by] of laps) for (let i = 0; i < Math.round(long / STEP); i++) turns.push(by / Math.round(long / STEP) / STEP);
  // No bend begins at once: the way is softened over a good metre.
  const soft = (list, wide) => list.map((_, i) => { let sum = 0, n = 0; for (let k = -wide; k <= wide; k++) { const w = 1 - abs(k) / (wide + 1); sum += w * (list[clamp(i + k, 0, list.length - 1)] ?? 0); n += w; } return sum / n; });
  const bends = soft(turns, 11), long = bends.length * STEP, way = [], total = turns.reduce((a, b) => a + b, 0), now = bends.reduce((a, b) => a + b, 0), fix = (total - now) / bends.length;
  let h = heading; for (let i = 0; i <= bends.length; i++) { const bend = (bends[i] ?? bends.at(-1)) + fix; way.push({ x, z, at: i * STEP, heading: h, bend }); h += bend * STEP; x += sin(h) * STEP; z += cos(h) * STEP; }
  // Down it goes: level on the tower, a steep beginning, then steadily, and at its end a little upwards, for the leap.
  const steep = (at) => smooth(1.2, 3.6, at) * (1 + 1.5 * smooth(8.5, 4.5, at)) * smooth(long - 0.4, long - 4.4, at), down = [0]; for (let i = 1; i < way.length; i++) down.push(down[i - 1] + steep(i * STEP));
  const humps = (at) => waves.reduce((sum, [where, wide, high]) => sum + high * exp(-(((at - where) / wide) ** 2) * 2.2), 0), kick = (at) => 0.2 * smooth(long - 1.9, long, at) ** 2;
  way.forEach((p, i) => { p.y = top - (top - low) * (down[i] / down.at(-1)) + humps(p.at) + kick(p.at); });
  way.forEach((p, i) => { const [a, b] = [way[max(0, i - 2)], way[min(way.length - 1, i + 2)]]; p.down = atan2(a.y - b.y, b.at - a.at); });
  // How fast the water runs there, and so how far up it climbs in the bends.
  let fast = 2.4; for (const p of way) { fast = clamp(fast + ((PULL * sin(p.down) - DRAG * fast - RUBS) / fast) * STEP, ...FAST); p.fast = fast; }
  soft(way.map((p) => -atan2(p.fast ** 2 * p.bend, PULL)), 9).forEach((lean, i) => { way[i].lean = clamp(lean, -0.95, 0.95); });
  return way;
}
/** A place in the gutter: `lean` up its wall and `up` out of it, at `at` metres from its top; `arm` = how far it is from the middle of the pipe. */
export function inPipe(way, at, lean = 0, up = 0, out = {}, arm = SWINGS) {
  const k = clamp(at * 10, 0, way.length - 1), i = min(way.length - 2, whole(k)), a = way[i], b = way[i + 1], u = k - i, heading = a.heading + turnTo(a.heading, b.heading) * u, side = arm * sin(lean), high = PIPE.round - arm * cos(lean) + up;
  out.heading = heading; out.down = mix(a.down, b.down, u); out.bend = mix(a.bend, b.bend, u); out.level = mix(a.y, b.y, u);
  out.x = mix(a.x, b.x, u) + side * cos(heading); out.z = mix(a.z, b.z, u) - side * sin(heading); out.y = out.level + high; return out;
}

export function createWaterSlide(world, x) {
  const { s, things, ground, floor } = x, rapids = world.rapids; if (!rapids) return { modes: {}, offers: () => [], act() {}, step() {}, way: null, lifts: [] };
  const way = courseOf(rapids), long = way.at(-1).at, rings = things.filter(({ slides }) => slides), at = {}, FROM = 1.05;
  const lifts = rapids.lifts.map((lift, i) => ({ ...lift, i, y: ground(lift.x, lift.z), away: 0 }));
  const start = inPipe(way, FROM), here = (ring) => ring === s.rides || ring === s.rapids?.ring || ring === s.climbs?.ring || ring === s.thing;
  const loose = (ring) => ring.y > -20 && !ring.ready;
  /** One ring always waits at the top; who swims about the longest without anybody goes back on the stick. */
  function serves() {
    if (rings.some(({ ready }) => ready)) return;
    const ring = rings.find((one) => one.y < -20) ?? rings.filter((one) => !here(one)).sort((a, b) => (b.alone ?? 0) - (a.alone ?? 0))[0];
    if (ring) Object.assign(ring, { x: start.x, y: start.y, z: start.z, turn: start.heading, tilt: null, drift: null, afloat: false, ready: true, shown: 0, alone: 0 });
  }
  for (const ring of rings) if (ring.y > -20 && hypot(ring.x - start.x, ring.z - start.z) < 0.5 && abs(ring.y - start.y) < 0.5) ring.ready = true; else if (ring.y > floor(ring.x, ring.z, ring.y) + 0.3 && ring.y > world.water + 0.3) ring.y = -40; // left in the middle of the slide
  serves(); for (const ring of rings) ring.shown = 1;

  /** Down it goes. Without a ring it sits in the water itself. */
  function begins(ring, from, speed, lean = 0) {
    if (ring) ring.ready = false;
    s.rapids = { at: from, speed: max(FAST[0], speed), lean, swings: 0, up: 0, rise: 0, ring, turn: 0, turning: 0, whirls: 0, out: false, wet: 0, y: 0, high: 0, joy: 0, stream: 0 };
    s.rise = 0; s.thing = null; x.enter("rapids"); x.tell("rapids"); poses(true);
  }
  function poses(first = false) {
    const r = s.rapids, glad = r.joy > 0 && !s.carries;
    x.play(r.ring ? (s.carries ? "Ring_Carry" : glad ? "Ring_Whee" : "Ring_Sit") : s.carries ? "Ring_Carry" : "Slide_Down", { fade: first ? 0.2 : 0.22 });
  }
  function places() {
    const r = s.rapids, { ring } = r, p = at, whirl = r.turn, c = cos(whirl), n = sin(whirl), roll = r.out ? 0 : r.lean, tip = r.out ? r.tip : p.down;
    // Turned round on its ring it leans the other way, but the gutter stays as it is.
    s.heading = p.heading + whirl; s.tip = tip * c - roll * n; s.bank = roll * c + tip * n; r.heading = p.heading;
    const sits = ring ? SITS : 0.02, a = sin(s.bank), b = cos(s.bank) * sin(s.tip); // it sits upright on what lies askew
    s.place.x = p.x + sits * (b * sin(s.heading) - a * cos(s.heading)); s.place.z = p.z + sits * (b * cos(s.heading) + a * sin(s.heading)); s.place.y = p.y + sits * cos(s.bank) * cos(s.tip);
    if (ring) Object.assign(ring, { x: p.x, y: p.y, z: p.z, turn: s.heading, lies: [s.tip, s.bank], drift: null, tilt: null });
  }
  /** Down in the pool: a ring drifts on with its friend, who has none swims. */
  function lands() {
    const { ring, speed, heading } = { ...s.rapids, heading: at.heading }; s.tip = s.bank = 0; s.rapids = null; x.tell("plunge");
    if (!ring) { s.speed = min(1.5, speed); s.rise = -2.2; s.place.y = min(s.place.y, world.water - 0.55); x.splashIn(true); return; }
    ring.lies = null; ring.drift = { x: sin(heading) * speed * 0.5, z: cos(heading) * speed * 0.5, y: -1.6, turn: 0.9 }; ring.alone = 0; s.rides = ring; x.enter("ride"); x.play(s.carries ? "Ring_Carry" : "Ring_Sit", { fade: 0.4 });
  }

  const modes = {
    rapids(dt, want) {
      const r = s.rapids, arm = r.ring ? SWINGS : PIPE.round, p = inPipe(way, r.at, r.lean, 0, at, arm), side = want.amount * sin(turnTo(p.heading, want.heading)), on = want.amount * cos(turnTo(p.heading, want.heading));
      if (want.press && !r.whirls && r.ring) { r.whirls = 1; x.tell("whee"); }
      r.joy = max(0, r.joy - dt);
      if (r.whirls) { r.whirls = max(0, r.whirls - dt / 1.05); r.turn = 2 * PI * smooth(0, 1, 1 - r.whirls); if (!r.whirls) r.turn = r.turning = 0; }
      else { r.turning += (-r.swings * 0.16 - r.turn * 14 - r.turning * 4) * dt; r.turn += r.turning * dt; }
      if (r.out) {                                                         // off its end, through the air into the pool
        r.speed -= 1.6 * r.speed * dt; r.rise -= FLOATS * dt; r.y += r.rise * dt; p.x = r.x += sin(p.heading) * r.speed * dt; p.z = r.z += cos(p.heading) * r.speed * dt; p.y = r.y; r.tip += (atan2(-r.rise, r.speed) * 0.7 - r.tip) * min(1, dt * 7);
        places(); poses(); if (r.y <= world.water - 0.04) lands(); return;
      }
      const flies = r.up > 0.015;
      r.speed = clamp(r.speed + (flies ? 0 : PULL * sin(p.down) - DRAG * (r.ring ? 1 : 1.25) * r.speed - RUBS + 1.3 * on) * dt, ...FAST);
      // From side to side: the bend pushes it up the outer wall, its weight brings it back.
      const push = flies ? -r.swings * 0.4 : (-PULL * cos(p.down) * sin(r.lean) - r.speed ** 2 * p.bend * cos(r.lean)) / SWINGS - 1.5 * r.swings + 5.2 * side;
      r.swings += push * dt; r.lean += r.swings * dt; if (abs(r.lean) > 0.92) { if (r.swings * r.lean > 0) r.swings *= -0.2; r.lean -= sign(r.lean) * min(3 * dt, abs(r.lean) - 0.92); }
      // Over a hump it takes off, if it is fast enough, and comes down with a splash. With the jump button it does so anywhere.
      const before = p.level; r.at += r.speed * cos(p.down) ** 0.5 * dt; inPipe(way, r.at, r.lean, 0, at, arm); const falls = (at.level - before) / dt;
      if (want.jump && !flies) { r.rise = max(0, falls) + 2.3; r.up = 0.02; x.tell("jump"); }
      if (r.up > 0) { r.rise -= FLOATS * dt; r.up += (r.rise - falls) * dt; r.high = max(r.high, r.up); if (r.up <= 0) { if (r.high > 0.07) x.tell("slosh"); r.up = r.high = 0; } }
      else if (falls < r.rise - FLOATS * dt - 0.02 && r.rise > falls) { r.up = 1e-3; r.high = 0; }
      if (r.up <= 0) r.rise = falls;
      if ((r.up > 0.05 || p.down > 0.33) && !r.whirls) { if (!r.joy && r.told !== whole(r.at / 9)) { r.told = whole(r.at / 9); x.tell("whee"); } r.joy = 0.55; }
      s.speed = r.speed; s.going = 0; at.y += r.up;
      if (r.at >= long - 0.05) Object.assign(r, { out: true, x: at.x, z: at.z, y: at.y, rise: max(1.2, r.speed * sin(-at.down) + 0.9), tip: at.down, joy: 1.2 });
      places(); poses();
    },
    /** In a bubble, up over everything and on to the tower. */
    lift(dt) {
      const l = s.lift, u = min(1, (l.time += dt) / l.long), k = smooth(0, 1, u) * 0.55 + u * 0.45, to = rapids.lands, high = max(to.y + 1.7, l.from.y + 2), a = (1 - k) ** 3, b = 3 * (1 - k) ** 2 * k, c = 3 * (1 - k) * k * k, d = k ** 3, bob = 0.05 * sin(l.time * 2.6) * min(1, 4 * u, 5 * (1 - u));
      const on = (n) => mix(l.from[n], to[n], 0.62);
      s.place.x = a * l.from.x + b * l.from.x + c * on("x") + d * to.x; s.place.z = a * l.from.z + b * l.from.z + c * on("z") + d * to.z; s.place.y = a * (l.from.y + 0.12) + b * high + c * (high + 0.7) + d * (to.y + 0.12) + bob; l.share = u;
      s.heading += turnTo(s.heading, u < 0.8 ? atan2(to.x - l.from.x, to.z - l.from.z) : rapids.heading) * min(1, dt * 2); s.speed = s.going = 0; x.play(s.carries ? "Carry_Float" : "Float_Idle", { fade: 0.35 });
      if (u < 1) return;
      s.lift = null; s.rise = 0; x.tell("pop"); x.enter("air"); x.play(x.jumps("Air"), { fade: 0.15 });
    },
  };
  return {
    modes, way, lifts, rings, long,
    offers() {
      if (s.mode === "rapids") return s.rapids.ring && !s.rapids.out ? [[0, { kind: "whirl", label: "Spin" }]] : [];
      if (s.mode !== "ground") return [];
      const kinds = [], ring = rings.find(({ ready }) => ready), near = (one) => hypot(one.x - s.place.x, one.z - s.place.z);
      if (ring && abs(s.place.y - start.y) < 0.6 && near(ring) < 2.4) kinds.push([0.05, { kind: "rapids", label: "Slide down!", ring }]);
      for (const lift of lifts) if (!lift.away && abs(s.place.y - lift.y) < 0.5 && near(lift) < BUBBLE.near) kinds.push([0.1, { kind: "lift", label: "Bubble up", lift }]);
      return kinds;
    },
    act({ kind, ring, lift }) {
      if (kind === "rapids") x.hop(() => ({ x: ring.x, y: ring.y + SITS, z: ring.z, heading: start.heading }), 0.45, () => begins(ring, FROM, 1));
      if (kind === "lift") { const far = hypot(rapids.lands.x - lift.x, rapids.lands.z - lift.z, rapids.lands.y - lift.y) + 2.5; lift.away = 2.5; s.rise = 0; s.lift = { from: { x: s.place.x, y: s.place.y, z: s.place.z }, time: 0, long: far / BUBBLE.fast, share: 0, lift }; x.enter("lift"); x.tell("bubble"); }
    },
    /** Whoever walks into the slide, or falls on it, is carried down by the water. */
    takes(bed) { if (!bed || !bed.on.wet || s.rapids) return false; begins(null, clamp(bed.at, 0, long - 0.06), max(s.speed * cos(turnTo(s.heading, bed.p.heading)), 1), Math.asin(clamp(bed.side, -PIPE.half, PIPE.half) / PIPE.round)); return true; },
    step(dt) {
      for (const lift of lifts) if (lift.away) lift.away = max(0, lift.away - dt);
      for (const ring of rings) {
        if (ring.ready) { ring.shown = min(1, (ring.shown ?? 1) + dt * 2.2); ring.y = start.y + 0.012 * sin(s.clock * 2.1); ring.lies = [start.down, 0]; ring.turn = start.heading; continue; }
        if (!loose(ring)) { ring.shown = 1; continue; }
        if (!s.rapids || s.rapids.ring !== ring) ring.lies = null;
        ring.alone = here(ring) ? 0 : (ring.alone ?? 0) + dt;
        // Two may swim about; and what lies on the snow far from everybody goes back sooner.
        if (ring.alone > (world.water - ground(ring.x, ring.z) > 0.2 ? 90 : 25) && hypot(ring.x - s.place.x, ring.z - s.place.z) > 5) { ring.shown = (ring.shown ?? 1) - dt * 2.5; if (ring.shown <= 0) Object.assign(ring, { y: -40, drift: null, tilt: null, shown: 1 }); } else ring.shown = 1;
      }
      if (s.mode !== "hop") serves();
    },
    /** How many rings are still on the stick. */
    stacked: () => rings.filter((ring) => ring.y < -20).length,
  };
}
