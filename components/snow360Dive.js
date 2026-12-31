/**
 * Diving in the snow meadow: head first under water, swimming there like a frog or, with the run button, like a mermaid, and up again.
 * Only numbers, a part of snow360Explorer.js; Snow360MeadowDeep.jsx draws the world down there.
 *
 *   friend.dives     while it is under water, or leaps out of it: { x, y, z = the middle of its tummy, up (metres a second), tip, leaps }
 *   friend.dips      what the duck button does in or over water now: "Dive", "Down", or null
 *
 * The moves lie flat; this tips the friend round its tummy, the way it goes. With the duck button it goes down, with the jump button up, and
 * without both it stays about as deep as it is. Fast enough, it leaps out of the water like a dolphin and dives in again.
 */
import { PLANTS } from "./snow360Deep.js";

const { PI, sin, cos, abs, min, max, hypot, atan2, sqrt } = Math;
const clamp = (v, a, b) => min(b, max(a, v)), near = (v, to, by) => v + clamp(to - v, -by, by);
const smooth = (a, b, v) => { const u = clamp((v - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };
const turnTo = (from, to) => atan2(sin(to - from), cos(to - from));

/**
 * Metres and seconds. `needs` = how deep the water must be to dive, `tummy` = from a friend's place to the middle of its tummy, `clear` = how far that
 * stays above the ground, `skin` = so near below the surface it comes up; how fast it swims (`run`: with the run button), sinks and rises. `rests`: so deep it hangs at least.
 */
export const DIVES = { needs: 1.3, tummy: 0.5, clear: 0.42, skin: 0.34, swim: 1.5, run: 3.2, down: 1.35, up: 1.5, hurry: 2.4, first: 0.8, leaps: 4.1, rests: 1.12 };
const PULL = 7.2, H = DIVES.tummy;                              // falls as softly as in a jump

export function createDiving(world, x) {
  const { s, water, ground, floor, go, play, played, enter, tell, drop } = x, { place } = s;
  const posts = world.plants === false ? [] : PLANTS.filter(({ r }) => r);
  const deep = (px, pz) => water - ground(px, pz);               // free water: where it is frozen there is none
  const bed = (px, pz) => world.ground(px, pz);

  /** Its place, from where its tummy is and how it is tipped. */
  function stands() {
    const d = s.dives, back = sin(d.tip) * H; s.tip = d.tip; s.bank = 0;
    place.x = d.x - back * sin(s.heading); place.z = d.z - back * cos(s.heading); place.y = d.y - H * cos(d.tip);
  }
  /** Moves its tummy on, round everything solid. */
  function moves(dt, front) {
    const d = s.dives; place.x = d.x; place.z = d.z; place.y = d.y - H;
    const { touch } = go(sin(s.heading) * s.speed * dt, cos(s.heading) * s.speed * dt, front); d.x = place.x; d.z = place.z; if (touch) { s.speed *= 1 - min(1, dt * 5); if (s.mode === "dive" && !d.down) d.up = min(1.3, d.up + dt * 9); } // up and over it
  }
  function begins(up, tip, more = {}) { s.dives = { x: place.x, y: place.y + H, z: place.z, up, tip, first: 0, down: false, time: 0, leaps: false, ...more }; s.rise = 0; s.pops = false; }

  /** From the surface: a breath, and head first down. */
  function starts() {
    if (s.mode !== "swim" || deep(place.x, place.z) < DIVES.needs) return false;
    drop(); begins(0.35, 0, { first: DIVES.first, down: true }); s.speed = max(s.speed, 0.8); enter("dive"); tell("dive"); play("Dive_Down", { fade: 0.12, again: true, once: true }); return true;
  }
  /** Whether it would come down in deep water, the way it flies now. */
  function lands(up = max(s.rise, 0.9)) {
    const high = place.y + H - water, time = (up + sqrt(max(0, up * up + 2 * PULL * high))) / PULL, far = max(s.speed, 1.1) * time;
    return high > -0.2 && [far - 0.4, far + 0.5].every((by) => deep(place.x + sin(s.heading) * by, place.z + cos(s.heading) * by) > DIVES.needs);
  }
  /** In a jump, or sailing: turns over and goes in head first. */
  function plunges() {
    if (s.carries || s.flip || s.soars || !lands()) return false;
    begins(max(s.rise, 0.9), 0, { leaps: true }); s.speed = max(s.speed, 1.1); enter("leap"); tell("swoop"); play("Dive_Dash", { speed: 0.6, fade: 0.16, again: true }); return true;
  }
  /** Swimming fast it can leap like a dolphin from where it is. */
  function skips() {
    if (s.mode !== "swim" || s.carries || s.speed < 1.7 || ![1.4, 2.8].every((by) => deep(place.x + sin(s.heading) * by, place.z + cos(s.heading) * by) > DIVES.needs)) return false;
    begins(0.86 * DIVES.leaps, -0.5, { leaps: true }); enter("leap"); tell("leap"); play("Dive_Dash", { speed: 0.6, fade: 0.14, again: true }); return true;
  }
  function surfaces() {
    const d = s.dives; s.dives = null; place.x = d.x; place.z = d.z; place.y = d.y - H; s.tip *= 0.4; s.rise = clamp(d.up, 0.5, 1.7); s.pops = true; enter("swim"); tell("surface");
  }

  return {
    starts, plunges, skips, posts, // corals and clams: round them, not through them
    modes: {
      dive(dt, want, input) {
        const d = s.dives, { run } = input, fresh = d.first > 0; d.first = max(0, d.first - dt); d.time += dt; if (!input.crouch) d.down = false; if (want.duck) d.down = true;
        const down = fresh || d.down, up = !down && input.jump, here = bed(d.x, d.z), left = want.amount ? turnTo(s.heading, want.heading) : 0;
        s.heading += clamp(left, -dt * (run ? 3.8 : 3.2), dt * (run ? 3.8 : 3.2));
        s.speed = near(s.speed, (run ? DIVES.run : DIVES.swim) * want.amount * max(0.3, cos(left)), dt * (want.amount ? (run ? 5 : 3.4) : 1.4));
        const goes = down ? -(run ? DIVES.hurry : DIVES.down) : up ? (run ? DIVES.hurry : DIVES.up) : want.amount ? 0 : water - here < DIVES.rests + 0.5 ? 0.7 : clamp((water - d.y - DIVES.rests) * 1.2, -0.5, 0); // whoever only rests hangs there with its head under water; where it is too shallow for that it comes up
        d.up += (goes - d.up) * min(1, dt * (d.time < 0.16 ? 1.5 : 4)); moves(dt, { ahead: 0.42, r: 0.26 }); d.y += d.up * dt;
        // Over the ground it glides along, up with it towards the shore.
        const low = max(here, bed(d.x + 0.5 * sin(s.heading), d.z + 0.5 * cos(s.heading)) - 0.06, bed(d.x - 0.35 * sin(s.heading), d.z - 0.35 * cos(s.heading)) - 0.06, ...posts.filter((one) => d.y > one.top + 0.2 && hypot(one.x - d.x, one.z - d.z) < one.r + 0.36).map((one) => one.top + 0.02)) + DIVES.clear; // from above it glides over corals too
        const feet = want.amount || down ? 0 : 0.18; // it rests upright, its feet a little lower
        if (d.y < low + feet) { d.y = max(min(here + 0.28, d.y + 0.12), d.y + min(dt * 5, (low + feet - d.y) * min(1, dt * (d.y < low ? 12 : 5)))); d.up = max(d.up, 0); }
        const under = water - d.y;
        if (!fresh && (under < DIVES.skin || low > water - DIVES.skin)) {
          if (up && run && d.up > 1.5 && s.speed > 1.4 && deep(d.x + 2 * sin(s.heading), d.z + 2 * cos(s.heading)) > DIVES.needs) { d.up = DIVES.leaps; d.leaps = true; enter("leap"); tell("leap"); play("Dive_Dash", { speed: 0.6, fade: 0.2 }); return; }
          if (!down || low > water - DIVES.skin) { surfaces(); return; }
        }
        // It looks where it goes. Close under the surface it lies flat again, and where it rests it hangs upright in the water.
        const flat = max(s.speed, 0.4), swims = want.amount > 0.12 || abs(d.up) > 0.35 || s.speed > 0.7, tip = fresh && d.time < 0.8 ? 1.05 * smooth(0.02, 0.3, d.time) : swims ? clamp(atan2(-d.up, flat), -0.95, 1.15) : 0;
        d.tip += ((tip < 0 && !run ? tip * smooth(DIVES.skin, DIVES.skin + 0.6, under) : tip) - d.tip) * min(1, dt * (fresh ? 9 : 5)); stands(); s.going = s.speed;
        if (s.move.name === "Dive_Down" && played() < 0.95 && s.move.once) return;
        const fast = hypot(s.speed, d.up);
        if (!swims) play("Dive_Idle", { fade: 0.45 }); else if (run && fast > 1.9) play("Dive_Dash", { speed: clamp(fast / 2.8, 0.8, 1.35), fade: 0.28 }); else play("Dive_Swim", { speed: clamp(0.5 + 0.42 * fast, 0.7, 1.4), fade: 0.3 });
      },
      /** In a bow through the air, head first, and in again. */
      leap(dt, want, input) {
        const d = s.dives, was = d.y; d.up -= PULL * dt; if (want.amount) s.heading += clamp(turnTo(s.heading, want.heading), -dt * 1.6, dt * 1.6);
        moves(dt, null); d.y += d.up * dt; d.tip += (clamp(atan2(-d.up, max(s.speed, 0.8)), -1.05, 1.3) - d.tip) * min(1, dt * 9); stands();
        const free = deep(d.x, d.z), under = floor(d.x, d.z, max(was, d.y) - 0.2);
        if (free > 0.9 && under < water && d.y < water - 0.12 && d.up < 0) { d.leaps = false; d.first = 0.3; d.down = Boolean(input?.crouch); d.time = 1; d.up = max(d.up, -3.4); enter("dive"); tell("dolphin"); return; }
        if ((free <= 0.9 || under > water) && d.y - 0.42 <= under) { s.dives = null; place.x = d.x; place.z = d.z; place.y = under; s.tip *= 0.3; s.rise = 0; s.speed *= 0.6; tell("land"); enter("land"); play("Jump_Land", { speed: 1.15, fade: 0.1, again: true }); return; }
        play("Dive_Dash", { speed: 0.6 });
      },
    },
    /** What the duck button does here. */
    offers: () => (s.mode === "dive" ? "Down" : s.mode === "swim" ? (deep(place.x, place.z) >= DIVES.needs ? "Dive" : null) : ["air", "glide"].includes(s.mode) && !s.carries && !s.flip && !s.soars && lands() ? "Dive" : null),
  };
}
