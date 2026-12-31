/**
 * Hyper speed on the swing, and the flight among the stars that comes after it. Numbers only, so that it can be tested without a picture.
 *
 *   A seat with `spin` (radians a second) is at hyper speed: a real pendulum that gets a push for as long as it wants more. It swings
 *   higher and higher, over the top, and then round and round. Without `spin` (null) it is the gentle swing that it always was.
 *   How fast it goes at the bottom says how high whoever hops off will fly: `power`, from 0 to 1.
 */
const { PI, sin, cos, sqrt, min, max, abs, hypot, atan2, exp } = Math;
const clamp = (v, a, b) => min(b, max(a, v)), near = (from, to, most) => from + clamp(to - from, -most, most);
const turnTo = (from, to) => atan2(sin(to - from), cos(to - from));
const PULL = PI * PI;                                            // to and fro in two seconds, as the gentle swing does
export const HYPER = {
  push: 3.4, back: 2.45,                                         // how strong the push is; how far up behind it may swing before the great push forwards
  round: 2 * PI, full: 11.2,                                     // at the bottom: just fast enough for a whole circle, and as fast as it gets
  opens: [0.5, 1.2], fling: 26,                                  // the piece of the circle in front where it lets go, with the seat still under the friend; how it hurries there
  tired: 0.62, empty: 0.95,                                      // how soon it calms down with somebody on it, and without
};
/** How fast the seat is, or will be, where it is lowest. */
export const lowest = (seat) => sqrt(seat.spin ** 2 + 2 * PULL * (1 - cos(seat.angle)));
export const goesRound = (seat) => seat.spin !== null && lowest(seat) > HYPER.round;
export const powerOf = (seat) => (seat.spin === null ? 0 : clamp((lowest(seat) - 3) / (0.96 * HYPER.full - 3), 0, 1));

/** From the gentle swing to hyper speed: it goes on from where it is. */
export function winds(seat) { seat.spin ??= seat.much * PI * cos(seat.phase); seat.slows = false; seat.flies = false; }
/** Moves a seat on. `by`: somebody sits on it. */
export function swings(seat, dt, by) {
  if (seat.spin === null) { seat.phase = (seat.phase + PI * dt) % (2 * PI); seat.angle = seat.much * sin(seat.phase); return; }
  const fast = lowest(seat), round = fast > HYPER.round, up = by && !seat.slows, before = seat.angle;
  let push = 0;
  if (seat.flies) push = seat.spin < 9 && !(seat.spin < 0 && seat.angle > HYPER.opens[0]) ? HYPER.fling : 0; // wants to fly: quickly to the front
  else if (up && round) push = seat.spin > 0 ? clamp((HYPER.full - fast) * 1.6, 0, 3.6) : HYPER.push;
  else if (up) push = seat.spin >= 0 ? HYPER.push : 1 - fast * fast / (2 * PULL) > cos(HYPER.back) ? -HYPER.push : 0; // over the top always forwards
  seat.spin += (push - PULL * sin(seat.angle)) * dt;
  if (!up && !seat.flies) seat.spin *= exp(-dt * (by ? HYPER.tired : HYPER.empty));
  seat.angle += seat.spin * dt;
  if (round && before < 0 && seat.angle >= 0) seat.rounds = (seat.rounds ?? 0) + 1;                                   // through the lowest place once more
  if (seat.angle > PI) seat.angle -= 2 * PI; else if (seat.angle < -PI) seat.angle += 2 * PI;
  const phase = round ? seat.angle : atan2(seat.angle * PI, seat.spin); seat.phase = phase < 0 ? phase + 2 * PI : phase; // what the legs do goes with it
  if (!up && !seat.flies && fast < 2.75) { seat.much = min(0.95, hypot(seat.angle, seat.spin / PI)); seat.spin = null; seat.slows = false; } // calm again
}
/** Whether this is the moment to let go. */
export const opens = (seat) => seat.angle > HYPER.opens[0] && seat.angle < HYPER.opens[1];

/** The flight: how high it goes, how it sails, how near a star has to be, and from how near (to the side, up or down) it comes by itself. */
export const FLIGHT = { low: 5, high: 10.2, middle: 0.55, fast: [3, 5], sail: 4.3, dash: 5.4, sink: 0.55, lift: [0.3, 2.6], reach: 0.62, calls: [2.3, 3.2], turns: 4.5 };
/** Up where it gets slow, `middle` above the feet is where the belly is: around that it turns head over heels. */
export const flingUp = (power, y, pull) => sqrt(2 * pull * max(1, FLIGHT.low + (FLIGHT.high - FLIGHT.low) * power - y));
/** Near the edge of the meadow the wind turns the friend round, softly and to the side that is nearer. */
export function windsHome({ x, z }, heading, edge) {
  const far = hypot(x, z), out = atan2(x, z), off = turnTo(out, heading), close = clamp((far - (edge - FLIGHT.turns)) / (FLIGHT.turns - 0.8), 0, 1);
  if (!close || abs(off) > PI / 2 + 0.6 * close) return null;
  return { heading: out + (off < 0 ? -1 : 1) * (PI / 2 + 0.9 * close), strong: close };
}

/** The stars over the meadow. They are there while somebody is at hyper speed or flies, and all of them are new for every flight. */
export function createSky(world, s) {
  const stars = (world.stars ?? []).map(([x, y, z], i) => ({ i, home: { x, y, z }, x, y, z, caught: 0, shown: 0 }));
  const sky = {
    stars, caught: 0, open: 0, rainbow: 0, way: 0, flights: 0,
    starts() { sky.caught = 0; sky.flights++; for (const star of stars) Object.assign(star, { ...star.home, caught: 0, pull: 0 }); },
    /** `busy`: somebody is at hyper speed. A star that is near comes to the friend by itself and lifts it a little. */
    step(dt, busy) {
      const flies = s.soars && ["fling", "glide", "air"].includes(s.mode); sky.open = busy || flies ? 3 : max(0, sky.open - dt); sky.rainbow = max(0, sky.rainbow - dt);
      for (const star of stars) {
        star.shown = near(star.shown, sky.open && !star.caught ? 1 : 0, dt * 2.5);
        if (star.caught || !flies || s.mode === "fling") continue;
        const dx = s.place.x - star.x, dy = s.place.y + FLIGHT.middle - star.y, dz = s.place.z - star.z, far = hypot(dx, dy, dz);
        if (!star.pull && (hypot(dx, dz) > FLIGHT.calls[0] || abs(dy) > FLIGHT.calls[1])) continue;
        star.pull = min(13, (star.pull || 2) + dt * 16); const by = min(1, (star.pull * dt) / (far || 1)); star.x += dx * by; star.y += dy * by; star.z += dz * by;
        if (far > FLIGHT.reach) continue;
        star.caught = ++sky.caught; s.rise = max(s.rise, clamp(0.8 + 1.1 * (star.home.y - s.place.y), ...FLIGHT.lift)); // up to its own height, more or less
        if (sky.caught === stars.length) { sky.rainbow = 60; sky.way = s.heading; s.others?.party(); }
      }
    },
  };
  return sky;
}
