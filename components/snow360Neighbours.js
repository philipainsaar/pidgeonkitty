/**
 * The other friends in the snow meadow. They stand about, wave when somebody comes, copy tricks, wish for a gift each and are
 * happy about it, and like to be pulled on a sledge. Like snow360Explorer.js this is only numbers: Node can test it, and
 * Snow360MeadowNeighbour.jsx draws it.
 *
 *   homes   six places: { x, z, heading, who }. `who` lives there. When somebody else is steered, those two change places.
 *           With `sits` it sits there on a cushion, eats a piece of cake now and then, and gets up when somebody brings it something.
 *   friend  { id, x, y, z, heading, move, mode, got, thing }: `got` = has its gift, `thing` = what it holds just now
 *
 * Together: what the steered friend shows (player.shows = { trick, id, share }) everybody near by does along. They turn to it first,
 * keep the same beat when they clap or dance, roll beside it, and stay on their cushion for what they can do sitting.
 * A hug and a high five are for two: the steered friend comes, both begin at the same moment, and who else is near claps for them.
 * At night the one who `skates` walks to the ice on the pond, goes round and whirls, and comes home in the morning (`trip`: where it is on its way).
 * Nobody stays in the water: whoever gets into it swims to the shore, hops out and shakes itself (`paddle`).
 *
 * A gift goes from paws to paws: `held` is how much of it the friend's paws carry (0..1), as `hold` is for the friend that is steered.
 */
import { CARRY, GIVE, PAIRS, PLAY_ONCE, SAME_ARMS, WATER } from "./snow360OpenMoves.js";
import { likesMove } from "./snow360FriendMoments.js";
import { drunk, eaten } from "./snow360Treats.js";

const { PI, sin, cos, abs, min, max, hypot, atan2 } = Math;
const clamp = (v, a, b) => min(b, max(a, v));
const smooth = (a, b, v) => { const u = clamp((v - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };
const turnTo = (from, to) => { const d = (to - from) % (2 * PI); return d > PI ? d - 2 * PI : d < -PI ? d + 2 * PI : d; };

/** What each of them does in between, and how it shows that it is happy. */
export const NATURE = {
  "alien-cat": { little: ["Antenna_Wiggle", "Look_Around", "HeadTilt_Curious"], joy: ["Happy_Twirl", "Happy_Jump"] },
  "alien-bear": { little: ["Sleepy_Yawn", "Look_Around", "Tail_Swish"], joy: ["Giggle", "Happy_Jump"] },
  "alien-penguin": { little: ["Tail_Swish", "Hop_Soft", "Antenna_Wiggle"], joy: ["Dance_Happy"] },
  "alien-koala": { little: ["Shy_Wiggle", "HeadTilt_Curious", "Antenna_Wiggle"], joy: ["Shy_Wiggle", "Clap_Hands"] },
  "alien-kangaroo": { little: ["Hop_Soft", "Look_Around", "Tail_Swish"], joy: ["Happy_Jump", "Happy_Jump", "Clap_Hands"] },
  "alien-tiger": { little: ["Look_Around", "Tail_Swish", "HeadTilt_Curious"], joy: ["Victory_Cheer", "Happy_Jump"] },
  "alien-lamb": { little: ["Hop_Soft", "HeadTilt_Curious", "Tail_Swish"], joy: ["Happy_Jump", "Happy_Twirl"] },
};
/** What is in the gift for each of them. They put it on at once. */
export const PRESENTS = {
  "alien-cat": { scarf: "marshmallow-puff-scarf" }, "alien-bear": { held: "held-cocoa-mug" }, "alien-penguin": { scarf: "marshmallow-twist-scarf" },
  "alien-koala": { scarf: "marshmallow-berry-scarf" }, "alien-kangaroo": { hat: "candy-bead-hat" }, "alien-tiger": { hat: "bubblegum-cap" },
  "alien-lamb": { hat: "flower-hairpin" },
};
/** What they also know sitting. */
export const SEATED = Object.fromEntries(Object.entries(SAME_ARMS).map(([seated, standing]) => [standing, seated]));
export const TOGETHER = 4;                    // so near they do along what somebody shows
const IN_TIME = new Set(["Clap_Hands", "Dance_Happy"]);
export const UPSIDE_DOWN = new Set(["Roll_Over", "Headstand"]);
/** The ways to look for a roll: along with the other one first, then the other ways round. */
const waysOf = (heading) => [heading, heading + PI, heading + PI / 2, heading - PI / 2];
const SEES = 4.6, LEAVES = 7;                 // so near it waves; so far away it forgets that it did
export const BODY = 0.34;                     // how wide a friend stands there

/** `rolls(x, z, y, heading, friend)` tells whether there is room for a roll that way, `shore(x, z)` where the nearest dry place is; `water` = how high the water stands. */
export function createNeighbours({ homes, floor, rolls = () => true, ice = null, water = -99, shore = () => null }, lengths = {}) {
  const long = (move) => lengths[move] ?? 1;
  const friends = homes.map(({ who, x, z, heading, got = false, sits = false, skates = false }, i) => ({
    skates, base: { x, z }, trip: null, worn: 0, ice,
    id: who, x, y: floor(x, z, 9), z, heading, home: heading, got, mode: "idle", since: 0, wait: 2 + i * 1.3, little: i, greeted: false, thing: null, joys: 0, hop: null, on: null, sledge: null, sits, seated: sits, cake: null, seen: null, along: null, showing: null, frees: false, cheers: 0, faces: 0,
    move: { name: sits ? "Sit_Idle" : "Idle_Breathe", id: 0, once: false, speed: 1, fade: 0 },
  }));
  const events = [];                          // { kind: "hello" | "open" | "love" | "hop" | "slurp" | "bite" | "yum" | "along" | "glad" | "splash" | "ripple", friend, thing, trick }: for sparkles and sounds

  function play(f, name, { speed = 1, fade = 0.25, again = false, startAt = 0, once = PLAY_ONCE.has(name) } = {}) {
    if (f.move.name !== name || again) f.move = { name, id: f.move.id + 1, once, speed, fade, startAt }; else f.move.speed = speed;
  }
  const enter = (f, mode) => { f.mode = mode; f.since = 0; };
  const played = (f) => (f.since * f.move.speed) / long(f.move.name);
  const once = (f, mode, name, options) => { enter(f, mode); play(f, name, { again: true, once: true, ...options }); };
  const rests = (f) => { if (f.sits && !f.seated) { enter(f, "settle"); f.turning = true; return; } enter(f, "idle"); if (f.seated) { play(f, "Sit_Idle"); f.wait = 6 + (f.little++ * 3.7) % 9; return; } play(f, "Idle_Breathe", { fade: 0.35 }); f.wait = 3 + (f.little * 1.7) % 4; };
  /** Turns on the spot, with small steps. Tells whether it looks there. */
  function look(f, heading, dt, fast = 3.2) {
    const d = turnTo(f.heading, heading), by = clamp(d, -dt * fast, dt * fast);
    f.heading += by; f.turning = abs(d) > (f.turning ? 0.03 : 0.3);
    if (f.turning) play(f, "Walk", { speed: 0.9 * (fast / 3.2), fade: 0.2 });
    return !f.turning;
  }
  const show = (f, trick, move, options) => { f.showing = trick; once(f, "along", move, { fade: 0.28, ...options }); };
  /** Does along what somebody shows: turns there, and begins. Tells whether it is busy with that. */
  function joins(f, dt, { player, towards }) {
    const { trick, id } = f.along;
    if (UPSIDE_DOWN.has(f.move.name) && f.move.once && played(f) < 1) return true;     // first it has to stand on its feet again
    if (f.along.wait > 0) return false;
    let does = trick === "Skate_Spin" && f.seated ? "Clap_Hands" : trick;
    if (f.seated && !SEATED[does]) { rise(f); return true; }
    if (!f.seated) {
      if (trick === "Skate_Spin" && !ice?.holds(f.x, f.z)) does = "Happy_Twirl";
      if (trick === "Roll_Over" && f.along.way === undefined) f.along.way = waysOf(player.heading).find((way) => rolls(f.x, f.z, f.y, way, f)) ?? null;
      if (f.along.way === null) does = "Clap_Hands";                                     // no room here: it claps for the other one
      if (!look(f, does === "Roll_Over" ? f.along.way : towards, dt, 6)) return true;
    }
    const move = f.seated ? SEATED[does] : does, share = player.shows?.id === id ? player.shows.share : 1, startAt = IN_TIME.has(trick) && player.shows?.trick === trick && share < 0.7 ? share : 0;
    f.frees = f.got && !likesMove(does, PRESENTS[f.id]); f.along = null; f.greeted = true; f.turning = false;
    show(f, does, move, { startAt }); f.since = startAt * long(move);
    events.push({ kind: "along", friend: f, trick: does });
    return true;
  }

  const modes = {
    idle(f, dt, with_) {
      const { player, away, towards } = with_;
      if (soaks(f)) return;
      if (f.along && joins(f, dt, with_)) return;
      const near = away < SEES && player.mode !== "over", heading = near ? towards : f.home;
      if (away > LEAVES) f.greeted = false;
      if (sets(f, with_)) return;
      if (f.seated) {
        if (near && !f.greeted) { f.greeted = true; events.push({ kind: "hello", friend: f }); show(f, null, "Sit_Wave"); return; }
        if (near && !f.got && player.carries?.size && !player.carries.tea && away < 2.6) { rise(f); return; }
        if ((f.wait -= dt) > 0) return;
        f.cake = api.serve?.(f); if (f.cake) { f.little++; once(f, "munch", "Sit_Eat"); } else rests(f);
        return;
      }
      if (!["Idle_Breathe", "Walk", "Hop_Soft"].includes(f.move.name)) { if (played(f) >= 1) rests(f); else return; }
      // It only turns when that is worth a step or two.
      if (f.turning || abs(turnTo(f.heading, heading)) > 0.5) { if (look(f, heading, dt)) play(f, "Idle_Breathe", { fade: 0.25 }); return; }
      if (near && !f.greeted) { f.greeted = true; once(f, "idle", "Wave_Hello"); events.push({ kind: "hello", friend: f }); return; }
      if (near && !f.got && player.carries?.size && !player.carries.tea && away < 3.2) { play(f, "Hop_Soft"); return; }           // can hardly wait
      if (f.move.name === "Hop_Soft" && !f.move.once) { play(f, "Idle_Breathe", { fade: 0.3 }); f.since = 0; }
      if ((f.wait -= dt) > 0) return;
      if (f.sits) { rests(f); return; }
      const { little } = NATURE[f.id] ?? NATURE["alien-cat"];
      once(f, "idle", little[f.little++ % little.length]);
    },
    /** To the ice, or home again: along its way, one place after the other. Lets others pass. */
    goes(f, dt, { player, away }) {
      const { trip } = f, way = [[f.base.x, f.base.z], ...ice.way], last = way.length - 1;
      if (f.along || calls(f, player, away)) { enter(f, "idle"); play(f, "Idle_Breathe"); return; }
      if (dark() !== !trip.back && !(ice.holds(f.x, f.z) && !dark())) { trip.back = !dark(); trip.to = clamp(trip.to + (trip.back ? -1 : 1), 0, last); }
      const [x, z] = way[trip.to], dx = x - f.x, dz = z - f.z, far = hypot(dx, dz), to = atan2(dx, dz), blocked = away < 0.85 && cos(turnTo(to, atan2(player.place.x - f.x, player.place.z - f.z))) > 0.3;
      if (far < 0.2) { if (trip.back ? trip.to === 0 : trip.to === last) { if (trip.back) { f.trip = null; rests(f); } else if (ice.holds(f.x, f.z)) { trip.v = { x: sin(f.heading), z: cos(f.heading) }; trip.time = 0; enter(f, "skates"); } else play(f, "Idle_Breathe"); return; } trip.to += trip.back ? -1 : 1; return; }
      f.heading += clamp(turnTo(f.heading, to), -dt * 4, dt * 4); const wants = blocked ? 0 : 1.25 * max(0, cos(turnTo(f.heading, to))) * min(1, 0.35 + far); trip.fast = (trip.fast ?? 0) + (wants - (trip.fast ?? 0)) * min(1, dt * 5);
      f.x += sin(f.heading) * trip.fast * dt; f.z += cos(f.heading) * trip.fast * dt; f.y += (floor(f.x, f.z, f.y + 0.1) - f.y) * min(1, dt * 16);
      if (trip.fast < 0.12) play(f, "Idle_Breathe", { fade: 0.25 }); else play(f, "Trot", { speed: max(0.35, trip.fast / 1.38) });
    },
    /** Round and round on the ice, a little farther out and in, out of the way of whoever comes; now and then it whirls. */
    skates(f, dt, { player, away, towards }) {
      const { trip } = f; trip.time += dt; if (!ice.holds(f.x, f.z)) { enter(f, "idle"); return; }
      const wish = f.along?.wait <= 0 ? f.along.trick : null, stops = calls(f, player, away) || (wish && wish !== "Skate_Spin"), ox = f.x - ice.x, oz = f.z - ice.z, far = hypot(ox, oz) || 1, { v } = trip;
      if (wish === "Skate_Spin" || (!f.along && trip.time > 12 && !stops && dark())) { if (wish) { f.along = null; events.push({ kind: "along", friend: f, trick: "Skate_Spin" }); } trip.time = 0; once(f, "twirls", "Skate_Spin", { fade: 0.14 }); return; }
      const goal = 1.95 + 0.6 * sin(f.since * 0.31), out = clamp((goal - far) * 0.9, -1, 1), fast = stops ? 0 : 1.75; let x = (oz / far) * 1 + (ox / far) * out, z = (-ox / far) * 1 + (oz / far) * out;
      if (!dark()) { const [hx, hz] = ice.way.at(-1), h = hypot(hx - f.x, hz - f.z) || 1; x = (hx - f.x) / h; z = (hz - f.z) / h; if (h < 0.5) { trip.back = true; trip.to = ice.way.length - 1; trip.fast = hypot(v.x, v.z); enter(f, "goes"); return; } }
      if (away < 1.7) { const much = 1.5 * (1.7 - away); x -= sin(towards) * much; z -= cos(towards) * much; }
      const long_ = hypot(x, z) || 1, k = min(1, dt * (stops ? 2.6 : 1.5)); v.x += ((x / long_) * fast - v.x) * k; v.z += ((z / long_) * fast - v.z) * k; const speed = hypot(v.x, v.z);
      if (speed > 0.15) f.heading += clamp(turnTo(f.heading, atan2(v.x, v.z)), -dt * 3, dt * 3); slides(f, dt);
      if (stops && speed < 0.3) { v.x = v.z = 0; enter(f, "idle"); play(f, "Idle_Breathe", { fade: 0.3 }); return; }
      if (stops || f.since % 7 > 4) play(f, "Skate_Glide", { fade: 0.35 }); else play(f, "Skate", { speed: 0.95, fade: 0.3 });
    },
    twirls(f, dt) { const { v } = f.trip; v.x *= Math.exp(-dt); v.z *= Math.exp(-dt); slides(f, dt); if (played(f) < 1) return; events.push({ kind: "glad", friend: f, trick: "Skate_Spin" }); if (ice.holds(f.x, f.z)) enter(f, "skates"); else enter(f, "idle"); },
    /** Together with whoever shows it. When something else is shown it changes over, unless it is upside down just now. */
    along(f, dt, with_) {
      if (f.along && f.along.wait <= 0 && !UPSIDE_DOWN.has(f.showing)) { enter(f, "idle"); joins(f, dt, with_); return; }
      if (!f.seated && f.showing !== "Roll_Over") f.heading += clamp(turnTo(f.heading, with_.towards), -dt * 1.5, dt * 1.5) * (with_.away < LEAVES ? 1 : 0);
      if (played(f) < 1) return;
      done(f);
    },
    /** Hugs the steered friend, or paw against paw. */
    pair(f, dt) { f.heading += clamp(turnTo(f.heading, f.faces), -dt * 4, dt * 4); if (played(f) >= 1) done(f); },
    /** Somebody comes to give it something: looks there and holds still. */
    meet(f, dt, { towards }) { if (look(f, towards, dt)) play(f, "Idle_Breathe"); if (f.since > 4) rests(f); },
    take(f) {
      if (played(f) < 1) return;
      if (f.thing.tea) { f.thing.held = 1; f.full = f.thing.fill; once(f, "sip", "Drink_Tea"); events.push({ kind: "slurp", friend: f }); return; }
      Object.assign(f.thing, { held: 1 }); once(f, "hug", "Hug_Gift", { fade: 0.2 }); events.push({ kind: "love", friend: f });
    },
    hug(f) {
      if (played(f) < 1) return;
      const x = f.x + sin(f.heading) * CARRY.ahead, z = f.z + cos(f.heading) * CARRY.ahead;
      Object.assign(f.thing, { x, z, y: floor(x, z, f.y), turn: f.heading }); once(f, "down", "Put_Down", { speed: 1.1, fade: 0.2 });
    },
    /** Drinks up. */
    sip(f) {
      const { thing } = f; thing.fill = drunk(f.full, played(f));
      if (played(f) < 1) return;
      if (thing.fill > 0.02) { f.full = thing.fill; once(f, "sip", "Drink_Tea"); events.push({ kind: "slurp", friend: f }); return; }
      Object.assign(thing, { x: f.x + sin(f.heading) * CARRY.ahead, z: f.z + cos(f.heading) * CARRY.ahead, y: f.y + 0.34, turn: f.heading, fill: 0, by: null, held: 0, gone: 1e-6 });
      f.thing = null; f.joys = (NATURE[f.id] ?? NATURE["alien-cat"]).joy.length - 1; events.push({ kind: "yum", friend: f }); enter(f, "joy");
    },
    /** Eats a piece of cake, sitting. */
    munch(f) {
      const { cake } = f, left = eaten(played(f)); cake.hold = smooth(0, 0.3, f.since); if (left < cake.left) { cake.left = left; events.push({ kind: "bite", friend: f }); }
      if (played(f) < 1) return;
      Object.assign(cake, { away: 40, by: null, hold: 0 }); f.cake = null; rests(f);
    },
    rise(f) { if (played(f) >= 1) { f.seated = false; enter(f, "idle"); play(f, "Idle_Breathe", { fade: 0.2 }); f.wait = 5; } },
    settle(f, dt) {
      if (f.move.name !== "Sit_Down") { if (look(f, f.home, dt)) once(f, "settle", "Sit_Down", { speed: 1.1 }); return; }
      if (played(f) >= 1) { f.seated = true; rests(f); }
    },
    down(f) {
      const time = f.since * f.move.speed, till = CARRY.left * long("Put_Down");
      f.thing.held = 1 - smooth(till - CARRY.ease, till, time);
      if (played(f) < 1) return;
      const { thing } = f; f.thing = null; thing.by = null; thing.held = 0; thing.opens = 0; f.got = true; f.joys = 0; events.push({ kind: "open", friend: f, thing }); enter(f, "joy");
    },
    joy(f) {
      const { joy } = NATURE[f.id] ?? NATURE["alien-cat"];
      if (f.joys && played(f) < 1) return;
      if (f.joys >= joy.length) { rests(f); return; }
      once(f, "joy", joy[f.joys++], { fade: 0.25 });
    },
    /** On to the sledge and off it, in one hop. */
    hop(f) {
      const { from, to, then } = f.hop, u = min(1, f.since / 0.55), at = to();
      f.heading += clamp(turnTo(f.heading, at.heading), -0.12, 0.12);
      f.x = from.x + (at.x - from.x) * u; f.z = from.z + (at.z - from.z) * u; f.y = from.y + (at.y - from.y) * u + 1.5 * u * (1 - u);
      if (u === 1) { f.hop = null; then(); }
    },
    ride(f, dt) {
      const { x, y, z, turn, fast = 0 } = f.on.seat(); Object.assign(f, { x, y, z, heading: turn });
      if (f.along?.wait <= 0) { events.push({ kind: "along", friend: f, trick: f.along.trick }); f.along = null; f.cheers = 2.4; }
      const cheers = f.cheers > 0; f.cheers -= dt; if (cheers && f.cheers <= 0) events.push({ kind: "glad", friend: f, trick: null });
      play(f, cheers || fast > (f.move.name === "Slide_Down" ? 1.6 : 2.2) ? "Slide_Down" : "Sledge_Sit", { fade: 0.35 }); // hurray
    },
    /** Out of the water: swims, or wades where it is shallow, and hops on to the shore. */
    paddle(f, dt) {
      const { swims } = f, { to } = swims, far = hypot(to.x - f.x, to.z - f.z), way = turnTo(f.heading, atan2(to.x - f.x, to.z - f.z)), low = floor(f.x, f.z, f.y), deep = water - low > 0.5;
      f.heading += clamp(way, -dt * 4.5, dt * 4.5); swims.fast += (1.15 * max(0, cos(way)) - swims.fast) * min(1, dt * 2.5); f.y += clamp(((deep ? water - WATER.Swim : low) - f.y) * min(1, dt * 6), -dt * 2.4, dt * 2.4);
      if ((far < 1.2 && abs(way) < 0.6) || f.since > 14) { events.push({ kind: "splash", friend: f }); f.swims = null; hop(f, () => ({ ...to, heading: f.heading }), () => { f.y = floor(f.x, f.z, f.y + 0.3); once(f, "land", "Jump_Land", { speed: 1.4, fade: 0.08 }); f.wet = true; }); return; }
      f.x += sin(f.heading) * swims.fast * dt; f.z += cos(f.heading) * swims.fast * dt; play(f, deep ? "Swim" : "Trot", { speed: deep ? clamp(swims.fast / 0.45, 0.7, 2.4) : max(0.35, swims.fast / 1.38), fade: 0.3 });
    },
    land(f) { if (played(f) < 1) return; if (f.wet) { f.wet = false; f.home = f.heading; events.push({ kind: "ripple", friend: f }); once(f, "idle", "Shy_Wiggle", { speed: 1.5 }); f.wait = 3; return; } f.home = f.heading; rests(f); },
  };
  const dark = () => ice.night > 0.86;
  /** Somebody comes with something for it. */
  const calls = (f, player, away) => !f.got && away < 3.2 && player.carries?.size && !player.carries.tea;
  function slides(f, dt) { const { v } = f.trip; f.x += v.x * dt; f.z += v.z * dt; const x = f.x - ice.x, z = f.z - ice.z, far = hypot(x, z), most = ice.r - 0.45; if (far > most && dark()) { f.x = ice.x + (x / far) * most; f.z = ice.z + (z / far) * most; } f.y += (floor(f.x, f.z, f.y + 0.1) - f.y) * min(1, dt * 16); }
  /** Whether it sets out for the ice or for home now, or goes on with what it did there. */
  function sets(f, { player, away }) {
    if (!f.skates || !ice?.way || f.seated || f.on || f.thing || f.along || f.move.once && played(f) < 1 || calls(f, player, away)) return false;
    const { trip } = f, wet = ice.level - floor(f.x, f.z, f.y) > 0.25;
    if (trip && wet) { const [x, z] = ice.way.at(-2); trip.back = true; trip.to = ice.way.length - 1; trip.fast = 0; hop(f, () => ({ x, y: floor(x, z, 1), z, heading: f.heading }), () => { f.y = floor(x, z, 1); enter(f, "goes"); }); return true; }
    if (trip ? f.since < 1 : !dark() || ice.r < ice.full * 0.98 || f.since < 1.5 || away < 1.6 || hypot(f.x - f.base.x, f.z - f.base.z) > 0.3) return false;
    if (!trip) f.trip = { to: 1, back: false, fast: 0, v: { x: 0, z: 0 }, time: 0 };
    if (trip && ice.holds(f.x, f.z) && (!trip.back || hypot(f.x - ice.x, f.z - ice.z) < ice.r - 0.8)) { trip.v.x = trip.v.z = 0; enter(f, "skates"); } else { f.trip.fast = 0; enter(f, "goes"); }
    return true;
  }
  /** That was nice. */
  function done(f) {
    if (f.showing) events.push({ kind: "glad", friend: f, trick: f.showing });
    f.showing = null; f.frees = false;
    if (!f.sits || f.seated) { rests(f); return; }
    enter(f, "idle"); play(f, "Idle_Breathe", { fade: 0.3 }); f.wait = 3.5;              // perhaps there is more to do together before it sits down again
  }
  /** Whether it is in the water; then it swims to the shore. */
  function soaks(f) {
    if (f.seated || f.on || f.trip || water - floor(f.x, f.z, f.y) < 0.1) return false;
    const to = shore(f.x, f.z); if (!to) return false;
    f.swims = { to, fast: 0 }; f.along = null; f.greeted = true; enter(f, "paddle"); events.push({ kind: "splash", friend: f }); return true;
  }
  const rise = (f) => once(f, "rise", "Stand_Up", { speed: 1.2, fade: 0.15 });
  const hop = (f, to, then) => { f.hop = { from: { x: f.x, y: f.y, z: f.z }, to, then }; enter(f, "hop"); play(f, "Jump_Air", { fade: 0.12 }); events.push({ kind: "hop", friend: f }); };

  const api = {
    friends, events, serve: null,
    step(dt, player) {
      const { shows } = player; let turn = 0;
      for (const f of friends) {
        f.since += dt; if (ice?.way) f.worn = clamp(f.worn + (ice.holds(f.x, f.z) && f.mode !== "hop" ? dt / 0.22 : -dt / 0.16), 0, 1);
        const dx = player.place.x - f.x, dz = player.place.z - f.z, away = hypot(dx, dz) + abs(player.place.y - f.y);
        if (shows && shows.id !== f.seen && away < TOGETHER && !["hop", "meet", "pair", "take", "hug", "down", "sip", "twirls", "paddle"].includes(f.mode)) { f.seen = shows.id; f.along = { trick: PAIRS[shows.trick] ? "Clap_Hands" : shows.trick, id: shows.id, wait: (PAIRS[shows.trick] ? 0.9 : 0.2) + 0.13 * turn++, left: 5 }; }
        if (f.along) { f.along.wait -= dt; if ((f.along.left -= dt) < 0) f.along = null; }
        modes[f.mode](f, dt, { player, away, towards: atan2(dx, dz) });
      }
    },
    /** Who is so near that they do things together: the nearest one. */
    company(place) {
      let best = null, far = TOGETHER;
      for (const f of friends) { const away = hypot(f.x - place.x, f.z - place.z) + abs(f.y - place.y); if (f.mode !== "hop" && f.mode !== "paddle" && away < far) { far = away; best = f; } }
      return best;
    },
    /** Who is near and has its paws free for a hug: the nearest one. It may have to get up first, or off its sledge. */
    partner(place) {
      let best = null, far = TOGETHER;
      for (const f of friends) { const away = hypot(f.x - place.x, f.z - place.z) + abs(f.y - place.y); if (!f.thing && f.mode !== "hop" && f.mode !== "paddle" && away < far) { far = away; best = f; } }
      return best;
    },
    /** Somebody comes for a hug. It leaves off what it does, turns there and holds still. Tells whether it is ready. */
    comes(f) {
      if (f.mode === "skates" || f.mode === "goes") enter(f, "idle");
      if (f.mode === "joy" || (f.mode === "settle" && f.move.name !== "Sit_Down") || (f.mode === "along" && !(UPSIDE_DOWN.has(f.showing) && played(f) < 1)) || (f.mode === "idle" && !f.seated)) { f.along = f.showing = null; f.frees = false; f.greeted = true; if (f.seated) { rise(f); return false; } enter(f, "meet"); f.turning = true; play(f, "Idle_Breathe", { fade: 0.25 }); return false; }
      return api.waits(f);
    },
    /** Both begin now, or go on from `startAt`. */
    pair(f, trick, heading, startAt = 0) { f.showing = trick; f.faces = heading; once(f, "pair", trick, { fade: startAt ? 0.25 : 0.2, startAt }); f.since = startAt * long(trick); },
    /** Who would be happy about a gift right here. */
    wishes: (f) => !f.got && ["idle", "meet"].includes(f.mode),
    /** Who would like a cup of tea right now. */
    thirsty: (f) => !f.thing && ["idle", "meet"].includes(f.mode),
    waits(f) { if (f.seated) { if (f.mode === "idle") rise(f); return false; } if (f.mode === "idle") { enter(f, "meet"); f.turning = true; } else if (f.mode === "meet") f.since = 0; return f.mode === "meet" && !f.turning; },
    forget(f) { if (f.mode === "meet") rests(f); },
    /** Holds out its paws, at the same moment as the one that gives. */
    take(f, thing) { f.thing = thing; thing.by = f.id; thing.held = 0; once(f, "take", "Get_Gift", { fade: 0.2 }); },
    /** On to something with `seat()`, a place that moves, and off it again to a place on the snow, which is its home from then on. */
    board(f, on) { f.sits = f.seated = false; hop(f, () => { const at = on.seat(); return { ...at, heading: at.turn }; }, () => { f.on = on; enter(f, "ride"); play(f, "Sledge_Sit", { fade: 0.2 }); on.sat?.(); }); f.on = on; },
    leave(f, to) { f.on = null; hop(f, () => to, () => { if (soaks(f)) return; f.y = floor(f.x, f.z, f.y + 0.3); once(f, "land", "Jump_Land", { speed: 1.4, fade: 0.08 }); }); },
    /** Everybody has one now: they all dance. */
    /** Everybody within `far` of a place looks at the steered friend and cheers, one after the other. */
    cheers(at, far = 12) { let n = 0; for (const f of friends) if (f.mode === "idle" && !f.along && !f.on && !f.thing && hypot(f.x - at.x, f.z - at.z) < far) { f.along = { trick: f.seated ? "Clap_Hands" : ["Victory_Cheer", "Happy_Jump", "Clap_Hands"][(n + f.little) % 3], wait: 0.12 + 0.16 * n++, left: 4, id: null }; } return n; },
    party() { for (const f of friends) if (["idle", "meet"].includes(f.mode) && !f.seated) { enter(f, "joy"); f.joys = 0; } },
    /** New gifts for everybody. */
    again() { for (const f of friends) f.got = false; },
    /** Who lives where now; `was` is steered no longer and moves in where `now` lived. */
    homes: () => friends.map((f) => ({ who: f.id, skates: f.skates, x: f.trip ? f.base.x : f.on ? f.on.beside().x : f.x, z: f.trip ? f.base.z : f.on ? f.on.beside().z : f.z, heading: f.on ? f.heading : f.home, got: f.got || Boolean(f.thing && !f.thing.tea), sits: f.sits })),
  };
  return api;
}
/** Six homes for the six who are not steered. */
export const settle = (homes, steered, before) => homes.map((home) => (home.who === steered ? { ...home, who: before } : home));
/** How far a gift is on its way from one to the other, by how much of Give_Gift is played. */
export const handed = (share) => smooth(...GIVE.over, share);
