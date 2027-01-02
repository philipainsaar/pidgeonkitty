/**
 * Steers a friend through a world like snow360Meadow.js: where it is and which move it plays. No picture and no three.js in
 * here, so Node can test it (tests/snow360Explorer.test.mjs); Snow360Meadow.jsx draws what comes out.
 *
 *   const friend = createExplorer(world, lengths);        lengths: how long each move is, in seconds
 *   friend.step(dt, { x, z, run, jump, crouch, action, trick, back });
 *       x, z    where to, in the world, at most 1 long        jump, action   true for as long as the button is down
 *       trick   the name of a move to show off                crouch         true: stays small
 *       back    true: where it is steered lies behind it on the screen, so it walks backwards there instead of turning round
 *   friend.ice (snow360Ice.js: the pond at night; `night` in the input says how dark it is), friend.tricks (snow360TrickStars.js), friend.tent (snow360Tent.js), friend.snowman (snow360Snowman.js), friend.board (snow360Board.js: the way to the slope), friend.sports (snow360BallGames.js: the goal, the hoop and their balls), friend.tennis (snow360Tennis.js)
 *   friend.hugs: how much both arms are round a big ball (HUGS in snow360OpenMoves.js)
 *   friend.arms, friend.looks: what its arms do meanwhile (it waves or claps on the way), and how far its head turns to somebody
 *   friend.place, friend.heading, friend.move, friend.things, friend.offer (what the action button would do now)
 *   friend.water (snow360WaterSlide.js), friend.others (snow360Neighbours.js: the friends that live there), friend.toys (snow360Toys.js), friend.treats (snow360Treats.js), friend.gifts { given, of }
 *
 * Paws and feet stay where they are put down: a move is played as fast as the friend really gets on (TRAVEL).
 */
import { CARRY, GIVE, HEAD_TOP, IN_THE_AIR, LEDGE, LEDGE_FORWARD, ON_THE_GO, PAIRS, PLAY_ONCE, PUSH_HEAVY, PUSH_ROUND, RING, ROLLED, ROLLS, SITS, TRAVEL, WALL, WATER, ringTilt, rolledFar } from "./snow360OpenMoves.js";
import { inBlock, onTop } from "./snow360Meadow.js";
import { BODY, SEATED, UPSIDE_DOWN, createNeighbours, handed } from "./snow360Neighbours.js";
import { BED, createToys, onJelly } from "./snow360Toys.js";
import { FLIGHT, windsHome } from "./snow360Sky.js";
import { createSnowman, pawsIn } from "./snow360Snowman.js";
import { createTent } from "./snow360Tent.js";
import { createBoard } from "./snow360Board.js";
import { BALL, createBallGames } from "./snow360BallGames.js";
import { createTennis } from "./snow360Tennis.js";
import { createTrickStars } from "./snow360TrickStars.js";
import { createIce, createSkating } from "./snow360Ice.js";
import { createTreats } from "./snow360Treats.js";
import { createWaterSlide } from "./snow360WaterSlide.js";
import { createDiving } from "./snow360Dive.js";

/** Metres a second. */
export const SPEED = { walk: 1.7, run: 4, roll: 6, back: 1.1, crouch: 0.75, hurry: 1, crawl: 0.65, carry: 1.3, rush: 3.4, stoop: 0.75, push: 0.85, climb: 0.55, scurry: 3.8, swim: 1.2, dart: 2.9, tow: 1, haul: 1.8, paddle: 1.2, hover: 4.8, dash: 6.6, glide: 3, sail: 4 };
const AMBLES = 0.8, RUNS = 2.4;                                  // slower than that it walks, faster it runs, in between it trots
const ROUND = 0.36, STEP = 0.14, HIGH = 1.45;                    // how wide a friend is, what it just steps up, how high it is for walls
const PULL = 7.2, JUMP = 2.95, SINK = 0.62;                      // falls softly; a jump is 0.6 m high; sails down slowly
const SWIMS = 0.53, STANDS = 0.46;                               // depth of water where it begins to swim and where it stands again
const HOVER = 0.24, ONTO = 0.25, GRIP = 1.1;                                 // how high a ring with a friend on it floats over the snow; how soon the paws are on its edge; how well it holds its way there
const AIRY = new Set(["air", "glide", "fling", "leap"]);
const IDLES = ["Look_Around", "Tail_Swish", "HeadTilt_Curious", "Antenna_Wiggle"];
/**
 * Anything round (`r`) in a world can be pushed. How hard that is says its `weight`: 1 = a snowball one metre high; without it,
 * it is as heavy as snow of that size. Light things roll along at a run, heavy ones want slow, hard steps, even with the run button.
 */
export const weightOf = ({ weight, r }) => weight ?? (r / 0.5) ** 3;
export const pushSpeed = (weight, run) => (run ? 3.8 / (1 + 0.8 * weight ** 1.2) : 1.5 / (1 + 0.5 * weight));
/** So heavy, or so high, that it leans in with all it has. */
export const isHeavy = (thing) => thing.r > 0.58 || pushSpeed(weightOf(thing)) < 0.6;
const reachOf = (thing) => (thing.snow ? pawsIn(thing.r) : thing.r) + (isHeavy(thing) ? PUSH_HEAVY : PUSH_ROUND);
/** How deep a thing lies in the water. What is carried floats, a light ball, and everything with a `seat`; snow stays on the shore (null). */
export const draughtOf = (thing) => (thing.seat ? 0.12 : thing.size ? 0.33 * thing.size : weightOf(thing) < 0.5 ? 0.1 : null);
const wideOf = (thing) => thing.r ?? thing.wide ?? thing.size * 0.5;
/** What can be picked up: gifts, glasses of tea, and the two big balls. Those are carried farther in front. */
const taken = (thing) => Boolean(thing.size || BALL[thing.play]), aheadOf = (thing) => (thing?.play ? 0.74 : CARRY.ahead);
/** Moves to show off. Upside down it has to finish first. */
export const TRICKS = { Wave_Hello: true, Clap_Hands: true, Dance_Happy: true, Roll_Over: false, Headstand: false };

const { PI, sin, cos, abs, min, max, hypot, atan2, sqrt } = Math;
const clamp = (v, a, b) => min(b, max(a, v));
const smooth = (a, b, v) => { const u = clamp((v - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };
const turnTo = (from, to) => { const d = (to - from) % (2 * PI); return d > PI ? d - 2 * PI : d < -PI ? d + 2 * PI : d; };
const near = (from, to, most) => from + clamp(to - from, -most, most);

export function createExplorer(world, lengths = {}) {
  const ice = createIce(world), { ground } = ice, { blocks, round, water, edge, mid = { x: 0, z: 0 }, jellies = [] } = world, fromMid = (x, z) => hypot(x - mid.x, z - mid.z);
  const long = (move) => lengths[move] ?? 1;
  const things = world.things().map((thing) => { const sinks = draughtOf(thing); return { y: max(ground(thing.x, thing.z), sinks === null ? -9 : water - sinks), ...thing, hold: 0 }; });
  const place = { y: ground(world.start.x, world.start.z), ...world.start }; delete place.heading; delete place.rides;
  const s = {
    helmet: 0,                                                            // the room a hard helmet needs in a hug (HELMET_ROOM)
    place, things, heading: world.start.heading, mode: "ground", since: 0, going: 0, speed: 0, rise: 0, carries: null, wall: null, thing: null,
    move: { name: "Idle_Breathe", id: 0, once: false, speed: 1, fade: 0 }, offer: null, lean: 0, focus: { ...place }, event: null, rides: null, hop: null, climbs: null,
    backs: false, tumbles: null, rolls: null, arms: [], looks: 0, others: null, partner: null, shows: null, showing: null, toys: null, water: null, rapids: null, lift: null, clock: 0, soars: null, extra: null, pulls: null, ghost: null, tip: 0, bank: 0, flip: null, dives: null, dips: null, pops: false, bounced: false, gifts: { given: 0, of: 0 }, giving: null, puts: null, at: null, sips: null, eats: null,
  };
  let clock = 0, parting = false, shown = 0;
  let was = {}, still = 0, idle = 0, wantsJump = 9, offGround = 9, running = false, gait = "Walk", slow = 0, pressing = 0, stuck = 0, small = 0, posture = "stand", errands = [], loose = true;
  let lifted = false;                                                                // a trick asked for late in a jump has got its little lift
  let sails = false;                                                                 // jump pressed again: glides as soon as it comes down
  let wish = { trick: null, left: 0 };                                               // a trick asked for too early waits a little

  // ---------------------------------------------------------------- the world
  /** What a friend at height y stands on. */
  function floor(x, z, y) {
    let top = ground(x, z);
    for (const block of blocks) if (block.top <= y + STEP && block.top > top) {
      const [lx, lz] = inBlock(block, x, z);
      if (abs(lx) < block.w / 2 && abs(lz) < block.d / 2) top = block.top;
    }
    if (y > 0.4) for (const jelly of jellies) if (!jelly.low) { const on = onTop(jelly, x, z); if (on !== null && on <= y + 0.17 && on > top) top = on; }
    const bed = s.toys?.bed(x, z, 0, y);
    return bed && bed.low <= y + BED.step && bed.y > top ? bed.y : top;
  }
  if (world.homes) s.others = createNeighbours({ homes: world.homes, floor, rolls: tumbles, ice: world.ice && ice, water, shore }, lengths);
  const standing = () => s.others?.friends.filter(({ mode }) => mode !== "hop" && mode !== "ride") ?? [];
  /** The room above a floor. */
  function roof(x, z, y) {
    let low = 99;
    for (const block of blocks) if (block.bottom > y + 0.3) {
      const [lx, lz] = inBlock(block, x, z);
      if (abs(lx) < block.w / 2 + 0.12 && abs(lz) < block.d / 2 + 0.12) low = min(low, block.bottom - y);
    }
    return min(low, s.toys?.roof(x, z, y, y === place.y ? walksOn() : null) ?? 99);
  }
  /** Whether a wall stands there: the way does not go on. */
  const walled = (x, z, y) => blocks.some((block) => {
    if (block.top <= y + STEP || block.bottom > y + 0.3) return false;
    const [lx, lz] = inBlock(block, x, z);
    return abs(lx) < block.w / 2 + 0.13 && abs(lz) < block.d / 2 + 0.13;
  }) || Boolean(s.toys?.walls(x, z, 0.13, y));
  /** 1, or -1 while it walks backwards: then the way lies behind it. */
  const side = () => (s.backs ? -1 : 1);
  /** Room over the way, from behind the friend's back to in front of its nose, and farther ahead when it comes along fast. */
  function room(most = 9) {
    let low = 99;
    for (const ahead of [-0.5, -0.2, 0.1, 0.4, 0.7, 0.9, 0.9 + 0.12 * s.speed, 0.9 + 0.24 * s.speed]) {
      if (ahead > most) break;
      const x = place.x + sin(s.heading) * ahead * side(), z = place.z + cos(s.heading) * ahead * side();
      if (!walled(x, z, place.y)) low = min(low, roof(x, z, place.y)); else if (ahead > 0) break;
    }
    return low;
  }
  /** Whether there is room to roll over that way and back again (about a metre), for `who` or the friend that is steered. */
  function tumbles(x, z, y, heading, who = null) { return open(x, z, y, heading, 1.4, who ? null : place, who); }
  /** Whether the way is free and level so far. `me` = the friend that is steered, when it is the one that goes there. */
  function open(x, z, y, heading, most, me, who) {
    for (let d = 0.3; d < most; d += 0.15) {
      const px = x + sin(heading) * d, pz = z + cos(heading) * d, near = (one, r) => hypot(one.x - px, one.z - pz) < r;
      if (abs(floor(px, pz, y) - y) > 0.1 || water > floor(px, pz, y) || fromMid(px, pz) > edge || walled(px, pz, y) || roof(px, pz, y) < HEAD_TOP.Walk) return false;
      if ([...round, ...s.toys.round].some((post) => post.top >= y + 0.1 && near(post, post.r + 0.32)) || (!me && near(place, 0.75)) || s.others.friends.some((f) => f !== who && near(f, 0.75))) return false;
      if (things.some((thing) => !thing.by && !thing.on && thing !== s.carries && abs(thing.y - y) < 0.6 && near(thing, wideOf(thing) + 0.35)) || world.treats?.cakes.some((cake) => abs(cake.y - y) < 0.6 && near(cake, 0.4))) return false;
    }
    return true;
  }
  /**
   * The way of a roll over hills and slides: from { x, y, z, heading, bed } so many metres on, straight over the snow or along the slide `bed` it is
   * on. `tip` = how much the ground goes down there, `shut` = a slide lies across the way.
   */
  function onward({ x, y, z, heading, bed = null }, by) {
    const dir = bed && cos(turnTo(heading, bed.p.heading)) < 0 ? -1 : 1, on = bed && s.toys.along(bed, by * dir);
    if (on) return { x: on.x, y: on.y, z: on.z, heading: on.heading + (dir < 0 ? PI : 0), bed: on, tip: on.down * dir };
    const high = (far) => floor(x + sin(heading) * far, z + cos(heading) * far, y), to = { x: x + sin(heading) * by, z: z + cos(heading) * by, y: high(by), heading }, rises = high(by + 0.25) - high(by - 0.25);
    const next = s.toys.bed(to.x, to.z, 0, y), onto = next && abs(next.y - to.y) < 0.4, goes = onto && !next.on.wet && abs(next.y - to.y) < 0.02 && abs(cos(turnTo(heading, next.p.heading))) > 0.85;
    return { ...to, bed: goes ? next : null, shut: onto && !goes, tip: abs(rises) < 0.3 ? -atan2(rises, 0.5) : 0 };
  }
  /** Whether it can roll on from one place of that way to the next: up and down, but not into water, trees or friends. A light ball may be in the way, it rolls off. */
  function free(from, { x, y, z, shut }) {
    const near = (one, r) => hypot(one.x - x, one.z - z) < r;
    if (shut || abs(y - from.y) > (from.bed ? 0.14 : 0.11) || water > y + 0.02 || fromMid(x, z) > edge || walled(x, z, y) || roof(x, z, y) < HEAD_TOP.Walk) return false;
    if ([...round, ...s.toys.round].some((post) => post.top >= y + 0.1 && near(post, post.r + 0.32)) || standing().some((f) => abs(f.y - y) < 1 && near(f, 0.72)) || world.treats?.cakes.some((cake) => abs(cake.y - y) < 0.6 && near(cake, 0.4))) return false;
    return !things.some((thing) => !thing.by && !thing.on && thing !== s.carries && !(thing.r && weightOf(thing) < 0.5) && abs(thing.y - y) < 0.6 && near(thing, wideOf(thing) + 0.33));
  }
  /** How far that way is free, at most `most`. Backwards nobody rolls on to a slide. */
  function clear(heading, most, backwards = false) {
    let at = { ...place, heading, bed: walksOn() }, far = 0;
    for (; far < most; far += 0.15) { const to = onward(at, 0.15); if (!free(at, to) || (backwards && to.bed)) break; at = to; }
    return far;
  }
  /** Rolls on without stopping, the way it goes, with the run button faster than it runs, and as far as there is room; where there is none it goes on and tries again. */
  function tumble(want, input) {
    const way = s.speed < -0.2 || (s.backs && s.speed < 0.5) ? -1 : 1, heading = way < 0 ? s.heading + PI : s.heading;
    if (depth() > 0.02) return;
    for (let fast = way < 0 ? SPEED.back : max(want.amount * (input.run ? SPEED.roll : SPEED.walk), min(s.speed, SPEED.roll), 1.2); fast > 1.05; fast -= 0.35) {
      const time = ROLLS(fast);
      if (clear(heading, fast * time + 0.4, way < 0) < fast * time + 0.4) continue;
      const move = way < 0 ? "Roll_Backward" : "Roll_Forward";
      wish.left = 0; running = false; s.tumbles = { way, fast }; enter("tumble"); tell("tumble"); play(move, { speed: long(move) / time, fade: 0.12, again: true });
      return;
    }
  }
  /** Its arms wave or clap while its feet go on. When it began to do that standing, it goes on with it: `since`, `fade` and `id` are those. */
  function gesture(name, { id = --shown, since = 0.04 * long(name), fade = 0 } = {}) {
    const last = s.arms.at(-1);
    if (last && !last.over && last.name === name && last.share < 0.6) return;
    for (const one of s.arms) one.over = true;
    s.arms.push({ name, id, since, fade, over: false, share: since / long(name), weight: fade, wide: 1 - fade });
  }
  /** In how many seconds it comes down, the way it goes now. */
  function falls() {
    const sinks = s.mode === "glide", rests = (x, z) => things.reduce((top, { seat, drift, wide, ...ring }) => (seat && drift && hypot(ring.x - x, ring.z - z) < 0.7 * wide ? max(top, ring.y + SITS) : top), max(floor(x, z, place.y), water - ground(x, z) > SWIMS ? water - WATER.Swim : -9));
    for (let t = 0.04; t < 2.4; t += 0.04) if (place.y + s.rise * t - (sinks ? 0 : (PULL * t * t) / 2) <= rests(place.x + sin(s.heading) * s.speed * t, place.z + cos(s.heading) * s.speed * t)) return t;
    return 2.4;
  }
  /** Whether there is room for its head and feet when it turns over in the air: `way` = to the front (0), back (PI) or side. */
  function airy(way, far) {
    for (let d = 0.3; d < far; d += 0.15) {
      const x = place.x + sin(s.heading + way) * d, z = place.z + cos(s.heading + way) * d;
      if (walled(x, z, place.y) || [...round, ...s.toys.round].some((post) => post.top >= place.y + 0.1 && hypot(post.x - x, post.z - z) < post.r + 0.15) || standing().some((f) => abs(f.y - place.y) < 0.9 && hypot(f.x - x, f.z - z) < 0.4)) return false;
    }
    return true;
  }
  /** A roll or a headstand in the air. If it is asked for late, it gets a little lift, once a jump; right above the ground it waits for that. */
  function flips(trick, asked = true) {
    const { moves, least, most, edge = 0, over = 0 } = IN_THE_AIR[trick], ahead = 0.8 + 0.3 * abs(s.speed); let left = falls() - 0.04, back = s.backs || s.speed < -0.2;
    if (s.carries || left < 0.12) return false;
    if (edge ? !airy(PI / 2, 0.8) || !airy(-PI / 2, 0.8) : !airy(back ? PI : 0, ahead)) { if (edge || back || !airy(PI, 0.8)) return false; back = true; } // a wall in front of it: then backwards, off the wall
    if (left < least) {
      if (lifted || roof(place.x, place.z, place.y) < HIGH + 0.4) return false;
      if (s.mode === "glide") { enter("air"); sails = true; }                             // out of a glide it hops up, and sails on after it
      const time = least + 0.04; s.rise = max(s.rise, (PULL * time) / 2 - (place.y - floor(place.x, place.z, place.y)) / time); lifted = true; left = least;
    }
    const long = min(most, left); s.flip = { trick, asked, time: 0, share: 0, long, edge, over: min(over, edge * long) };
    for (const one of s.arms) one.over = true;
    wish.left = 0; play(moves[back ? 1 : 0] ?? moves[0], { speed: 1, fade: 0.08, again: true }); if (asked) tell("flip"); return true;
  }
  /** Goes on with it, so fast that it has its feet down again just before it lands. */
  function turnsOver(dt) {
    const { flip } = s, { edge, over } = flip;
    if (s.mode !== "air" && s.mode !== "glide") { s.flip = null; return; }
    const left = max(0.03, min(flip.long - flip.time, falls() - 0.04)), share = flip.share;
    const rate = share < edge ? (edge / over) * max(1, ((1 - share / edge) * over + over) / left) : share < 1 - edge && left > over + 0.01 ? (1 - edge - share) / (left - over) : (1 - share) / left;
    flip.time += dt; flip.share = min(1, share + min(rate, 5) * dt); s.move.speed = min(rate, 5) * long(s.move.name);
    if (flip.share > 0.995 || flip.time >= flip.long) { s.flip = null; if (s.mode === "glide") play("Glide", { fade: 0.25 }); else play(s.rise > 0 || place.y - floor(place.x, place.z, place.y) > 1.2 ? "Bounce_Air" : "Jump_Air", { fade: 0.16 }); }
  }
  /** That goes on in a hop too, but not with something in the arms, in low places, in the water or upside down. At its end the arms go back to walking. */
  function gestures(dt) {
    const goes = ["ground", "spring", "air", "glide", "land", "skate"].includes(s.mode) && !s.flip && !s.carries && posture === "stand" && !errands.length;
    for (const one of s.arms) {
      one.since += dt; one.share = one.since / long(one.name); if (!goes || one.share >= 1) one.over = true;
      one.fade = clamp(one.fade + dt * (one.over ? -5.5 : 4.5), 0, 1); one.wide = min(1, one.wide + dt * 3); one.weight = smooth(0, 1, one.fade) * (1 - smooth(0.8, 0.93, one.share));
    }
    s.arms = s.arms.filter(({ over, weight }) => !over || weight > 0);
    const shows = s.arms.at(-1), to = shows && !shows.over && s.others?.company(place), off = to ? turnTo(s.heading, atan2(to.x - place.x, to.z - place.z)) : 0;
    s.looks += ((abs(off) < 2.3 ? clamp(off, -0.62, 0.62) : 0) - s.looks) * min(1, dt * 7);
  }
  /** Both arms close round a big ball when it is picked up, and open again when it is put down or on its way. */
  function hugs(dt) {
    const has = s.mode === "put" ? s.thing?.play && played() < 0.66 : s.mode === "pick" ? s.thing?.play && played() > 0.08 : s.carries?.play || s.thing?.play && s.thing.hold > 0; s.hugs = clamp((s.hugs ?? 0) + (has ? 5 : -6) * dt, 0, 1);
  }
  /** Before it shows something it turns to the friend beside it; for a roll it turns so that both roll side by side. On a slide it rolls along it, and stands on its head across it: long ears lie along the slide then, not through its rim. Tells whether it still turns. */
  function squares(dt) {
    const friend = s.others?.company(place), bed = UPSIDE_DOWN.has(wish.trick) && walksOn();
    if (bed && wish.way === undefined) { const way = bed.p.heading + (wish.trick === "Roll_Over" ? 0 : PI / 2); wish.way = cos(turnTo(s.heading, way)) < 0 ? way + PI : way; }
    else if (!friend && !bed) return false;
    if (wish.way === undefined) {
      const to = atan2(friend.x - place.x, friend.z - place.z), off = turnTo(to, s.heading), side = off < 0 ? -1 : 1;
      wish.way = wish.trick !== "Roll_Over" ? to : abs(off) > 1 && tumbles(place.x, place.z, place.y, s.heading) ? s.heading : [to + (side * PI) / 2, to - (side * PI) / 2, to + PI].find((way) => tumbles(place.x, place.z, place.y, way)) ?? s.heading;
    }
    if (face(wish.way, dt * 8) < 0.02) return false;
    s.speed = s.going = 0; wish.left = max(wish.left, 0.5); play("Walk", { speed: 1.5, fade: 0.12 });
    return true;
  }
  /** The nearest side of a friend with room for two: from there on it stays where it is, and the one that is steered goes there. */
  function beside(friend) {
    const from = atan2(place.x - friend.x, place.z - friend.z);
    for (let k = 0; k < 16; k++) { const way = from + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (PI / 8); if (open(friend.x, friend.z, friend.y, way, 1.7, place, friend)) return way; }
    return null;
  }
  /** For a hug or a high five it runs to the friend, waits until both look at each other, and then they begin at the same moment. */
  function meets(trick) {
    const friend = s.others?.partner(place), apart = PAIRS[trick].apart + (trick === "Hug_Friend" ? s.helmet : 0);
    if (!friend) return;
    let time = 0, way;
    s.partner = friend; s.speed = 0; running = loose = false;             // who still steers when it begins, lets go first
    errands = [(dt) => {
      const ready = !["ride", "hop", "land"].includes(friend.mode) && s.others.comes(friend);
      if (way === undefined && !["ride", "hop", "land"].includes(friend.mode)) way = beside(friend);
      if ((time += dt) > 7 || way === null || abs(friend.y - place.y) > 1) { errands = []; return false; }
      const dx = place.x - friend.x, dz = place.z - friend.z, r = hypot(dx, dz), at = atan2(dx, dz), round = way === undefined ? 0 : turnTo(at, way);
      // Not through the friend, but round it.
      const next = at + clamp(round, -0.5, 0.5), out = apart + (abs(round) > 0.5 ? 0.12 : 0), tx = friend.x + sin(next) * out - place.x, tz = friend.z + cos(next) * out - place.z, far = way === undefined ? 0 : hypot(tx, tz);
      if (far > 0.02) {
        const left = face(far > 0.25 ? atan2(tx, tz) : atan2(-dx, -dz), dt * 8), fast = left > 0.9 ? 0 : clamp(far * 3.2 + abs(round), 0.5, SPEED.walk), by = min(far, fast * dt);
        go((tx / far) * by, (tz / far) * by); feet(by / dt, fast > AMBLES ? "Trot" : "Walk");
        return false;
      }
      const left = face(atan2(-dx, -dz), dt * 8);
      feet(left > 0.3 ? 0.4 : 0, "Walk");
      if (!ready || left > 0.02 || r > apart + 0.05) return false;
      errands = []; s.speed = s.going = 0; enter("pair"); play(trick, { fade: 0.2, again: true }); s.others.pair(friend, trick, s.heading + PI);
      return false;
    }];
  }
  /** The nearest dry place with room to stand, for whoever is in the water at (px, pz). */
  function shore(px, pz) {
    const dry = (x, z) => ground(x, z) - water > 0.02;
    for (let far = 0.3; far < 8; far += 0.3) for (let i = 0; i < 24; i++) {
      const a = (i / 24) * 2 * PI, at = (by) => [px + by * sin(a), pz + by * cos(a)]; if (!dry(...at(far)) || !dry(...at(far + 0.3)) || !dry(...at(far + 0.6))) continue;
      const [x, z] = at(far + 0.45), y = floor(x, z, ground(x, z) + 0.1), free = solid(x, z, BODY, y); if (hypot(free.x - x, free.z - z) < 0.03) return { x, y, z };
    }
    return null;
  }
  const depth = (x = place.x, z = place.z) => (floor(x, z, place.y) > ground(x, z) + 0.01 ? 0 : water - ground(x, z));

  /** Pushes a circle out of everything solid. Tells what it touches: { block, face, along } or { thing }. It goes under what hangs higher than `tall`. */
  function solid(x, z, r, y, but, tall = 0.3) {
    let touch = null;
    for (const block of blocks) {
      if (block.top <= y + STEP || block.bottom > y + tall) continue;       // steps on it, or goes under it
      const [lx, lz] = inBlock(block, x, z), hw = block.w / 2, hd = block.d / 2, px = clamp(lx, -hw, hw), pz = clamp(lz, -hd, hd);
      let nx = lx - px, nz = lz - pz, far = hypot(nx, nz);
      if (far >= r) continue;
      let out = r - far;
      if (far < 1e-6) {                                                    // inside: out through the nearest side
        const sides = [[hw - lx, 1, 0], [hw + lx, -1, 0], [hd - lz, 0, 1], [hd + lz, 0, -1]].sort((a, b) => a[0] - b[0])[0];
        [, nx, nz] = sides; out = sides[0] + r; far = 1;
      } else { nx /= far; nz /= far; }
      const c = cos(block.turn), n = sin(block.turn), wx = c * nx + n * nz, wz = -n * nx + c * nz;
      x += wx * out; z += wz * out;
      if (max(abs(nx), abs(nz)) > 0.9) touch = { block, x: wx, z: wz };
    }
    for (const post of toys ? [...round, ...toys.round] : round) {
      if (post.top < y + 0.1) continue;                                    // holds up what the friend stands on
      const dx = x - post.x, dz = z - post.z, far = hypot(dx, dz) || 1e-6, reach = r + post.r;
      if (far < reach) { x = post.x + (dx / far) * reach; z = post.z + (dz / far) * reach; touch ??= {}; }
    }
    const past = s.toys?.solid(x, z, r, y, !but || (r === ROUND && !but.sledge));
    if (past) { ({ x, z } = past); touch ??= {}; }
    for (const f of standing()) {
      const dx = x - f.x, dz = z - f.z, far = hypot(dx, dz) || 1e-6, reach = r + BODY;
      if (far < reach && abs(f.y - y) < 1.2) { x = f.x + (dx / far) * reach; z = f.z + (dz / far) * reach; touch ??= {}; }
    }
    for (const thing of things) {
      if (thing === but || thing === s.carries || thing === s.ghost || thing.by || thing.on || thing.ready || thing.opens !== undefined || (parting && (thing.afloat || thing.play)) || thing.y - y > 0.5 || y - thing.y > (thing.r ? 1.7 * thing.r : 0.5)) continue;
      const dx = x - thing.x, dz = z - thing.z, far = hypot(dx, dz) || 1e-6, reach = !thing.r ? r + wideOf(thing) : r === ROUND ? (thing.r > 0.58 ? thing.r + 0.56 : reachOf(thing)) : r + thing.r; // upright, its nose needs room in front of something high
      if (far < reach) { x = thing.x + (dx / far) * reach; z = thing.z + (dz / far) * reach; touch = { thing }; }
    }
    const far = fromMid(x, z);
    if (far > edge) { x = mid.x + ((x - mid.x) * edge) / far; z = mid.z + ((z - mid.z) * edge) / far; }
    return { x, z, touch };
  }

  /** The slide under its feet, while it stands or walks on it. */
  const walksOn = ({ x, z } = place) => { if (!["ground", "land", "spring", "trick", "tumble"].includes(s.mode)) return null; const bed = s.toys?.bed(x, z); return bed && abs(bed.y - place.y) < 0.12 ? bed : null; };
  /** Moves the friend over the snow; what it holds or stretches out in front must fit too. */
  function go(dx, dz, front = null, but = null) {
    const from = { x: place.x, z: place.z }; parting = true;               // what floats makes room by itself
    let { x, z, touch } = solid(place.x + dx, place.z + dz, ROUND, place.y, but, AIRY.has(s.mode) ? HIGH : 0.3); // in the air it cannot duck
    if (front) {
      const ax = sin(s.heading) * front.ahead, az = cos(s.heading) * front.ahead, ahead = solid(x + ax, z + az, front.r, walksOn(from) ? s.toys.bed(x + ax, z + az)?.y ?? place.y : place.y);
      x = ahead.x - ax; z = ahead.z - az; touch ??= ahead.touch;
    }
    parting = false;
    // Out of things softly: who falls past an edge slides away from it.
    const ox = x - from.x - dx, oz = z - from.z - dz, out = hypot(ox, oz), most = (touch?.thing?.r > 0.58 ? 0.01 : 0.045) + hypot(dx, dz), k = out > most ? most / out : 1;
    x = from.x + dx + ox * k; z = from.z + dz + oz * k;
    if (AIRY.has(s.mode)) { const by = hypot(x - from.x, z - from.z), top = max(hypot(dx, dz), 0.05) + 0.012; if (by > top) { x = from.x + ((x - from.x) * top) / by; z = from.z + ((z - from.z) * top) / by; } }
    const bed = walksOn(from), next = bed && bed.i > 7 && bed.i < bed.ends - 6 ? s.toys.bed(x, z) : null, most0 = next && max(0.12, 0.92 * abs(bed.side));
    if (next && abs(next.side) > most0) {                                  // in the middle of the slide, so that its sides keep clear of paws and skirts
      const back = next.side - Math.sign(next.side) * most0; x -= back * cos(next.p.heading); z += back * sin(next.p.heading);
    }
    place.x = x; place.z = z;
    return { touch, went: hypot(x - from.x, z - from.z) };
  }

  // ---------------------------------------------------------------- what it does
  function play(name, { speed = 1, fade = 0.16, again = false, startAt = 0, once = PLAY_ONCE.has(name) || name in TRICKS || IDLES.includes(name) } = {}) {
    if (s.move.name !== name || again) s.move = { name, id: s.move.id + 1, once, speed, fade, startAt };
    else s.move.speed = speed;
  }
  function enter(mode) { s.mode = mode; s.since = 0; if (mode !== "air") sails = false; }
  const tell = (event) => { s.event = { kind: event, at: (s.event?.at || 0) + 1 }; };
  const played = () => (s.since * s.move.speed) / long(s.move.name);

  function face(heading, most) { const d = turnTo(s.heading, heading); s.heading += clamp(d, -most, most); return abs(d) - min(abs(d), most); }
  /** With something in its arms it jumps with that. */
  const jumps = (part) => (s.carries ? `Carry_Jump_${part}` : `Jump_${part}`), held = () => (s.carries ? { ahead: aheadOf(s.carries), r: s.carries.play ? 0.33 : 0.25 } : null);
  const pace = (run) => (s.carries ? (run ? SPEED.rush : SPEED.carry) : run ? SPEED.run : SPEED.walk);
  function leave() { offGround = 0; s.rise = 0; enter("air"); play(jumps("Air"), { fade: 0.22 }); }
  function jump() { wantsJump = 9; enter("spring"); play(jumps("Start"), { speed: 1.9, fade: 0.07, again: true }); }
  /** What is asked for in the air: a flip, a moment upside down, a wave or a clap. Everything else waits for the ground. */
  function showsOff() {
    if (wish.left <= 0 || s.flip || s.carries) return false;
    if (IN_THE_AIR[wish.trick]) return flips(wish.trick);
    if (ON_THE_GO[wish.trick]) { gesture(wish.trick, { since: 0.3 * long(wish.trick) }); wish.left = 0; } // a jump is short: the arms go up at once
    return false;
  }
  /** In the water it lets go of what it carries: that falls beside it and floats. */
  function drop() {
    const thing = s.carries;
    if (!thing) return;
    const [x, z] = [sin(s.heading), cos(s.heading)], up = s.mode === "swim" ? 0.4 : 0.47;
    Object.assign(thing, { x: place.x + x * aheadOf(thing), z: place.z + z * aheadOf(thing), y: place.y + up - (thing.play ? 0.9 * thing.r : 0.41 * thing.size), turn: s.heading, drift: { x: x * s.speed * 0.5, z: z * s.speed * 0.5, y: min(0, s.rise) * 0.6, turn: 0.35 } });
    s.carries = null;
  }
  const still0 = () => ({ x: 0, z: 0, y: 0, turn: 0 });
  /** Out of the way it goes in one hop, on to the ring and off it. `to()` says where, as that may drift. */
  function hop(to, high, then) { s.hop = { from: { ...place }, to, high, then }; s.rise = 0; s.speed = 0; enter("hop"); play(jumps("Air"), { fade: 0.12 }); }
  function board(ring) {
    const from = atan2(ring.x - place.x, ring.z - place.z);
    hop(() => ({ x: ring.x, y: ring.y + SITS, z: ring.z, heading: from }), 0.42, () => sitOn(ring, 0.5));
  }
  /** On to it over the edge: paws on it, a pull, round and down. From the snow or low water it begins later in the same move, where its feet are as low. */
  function climbOn(ring) {
    const up = RING.up + place.y - ring.y, at = up < 0.2 ? 0 : min(0.38, 0.26 + (up - 0.2) / 3);
    ring.drift ??= still0(); s.climbs = { ring, from: { ...place }, heading: s.heading, time: 0, told: 0 }; s.rise = 0; s.speed = 0; s.going = 0;
    enter("hoist"); play("Ring_Climb", { fade: ONTO, again: true, startAt: at }); s.since = at * long("Ring_Climb");
  }
  function sitOn(ring, fast) {
    ring.drift ??= still0(); ring.drift.x += sin(s.heading) * fast; ring.drift.z += cos(s.heading) * fast; ring.drift.y -= 0.55; // it dips under the friend
    s.rides = ring; s.thing = null; s.rise = 0; enter("ride"); tell("splash"); play(s.carries ? "Ring_Carry" : "Ring_Sit", { fade: 0.22 });
  }
  /** Off the ring, to where it wants, or else to the nearest side with room. */
  function hopOff(want) {
    const ring = s.rides, far = ring.wide + 0.62;
    for (const off of [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.3, -2.3, PI]) {
      const heading = want.heading + off, x = place.x + sin(heading) * far, z = place.z + cos(heading) * far, to = solid(x, z, ROUND, place.y, ring);
      if (hypot(to.x - x, to.z - z) > 0.05) continue;
      const slows = min(1, 1.6 / (hypot(ring.drift.x, ring.drift.z) || 1)); ring.drift.x *= slows; ring.drift.z *= slows; // it does not run into whoever hops off
      ring.drift.x -= sin(heading) * 0.6; ring.drift.z -= cos(heading) * 0.6; ring.drift.y -= 0.5; s.rides = null;
      const deep = water - ground(x, z) > SWIMS && floor(x, z, place.y) < water;
      hop(() => ({ x, y: deep ? water - 0.4 : floor(x, z, place.y + 0.3), z, heading }), 0.36, () => {
        s.speed = 0.8; s.rise = -1;
        if (deep) splashIn(); else { s.rise = 0; tell("land"); enter("land"); play(jumps("Land"), { speed: 1.5, fade: 0.08, again: true }); }
      });
      return;
    }
  }
  function splashIn(quiet) { drop(); enter("swim"); running = false; if (!quiet) tell("splash"); play("Float_Idle", { fade: 0.25 }); }

  function hang(touch) {                                                 // on to the wall
    s.going = clamp(s.going, 0, SPEED.climb);                             // out of a run or a flight it does not whirr up it
    s.wall = touch; s.speed = 0; s.rise = 0; running = false;
    const up = touch.block.top - LEDGE;
    if (place.y >= up - 0.02) { place.y = up; enter("ledge"); play("Ledge_Hold", { fade: 0.2 }); } else { enter("climb"); play("Climb_Wall", { speed: 0, fade: 0.2 }); }
  }
  /** Over the edge it holds on to, if there is room to stand; with the run button in one go. */
  function heaves(along, fast) {
    if (along <= 0.3 || roof(place.x - s.wall.x * LEDGE_FORWARD, place.z - s.wall.z * LEDGE_FORWARD, s.wall.block.top) <= HIGH) return false;
    s.heading = atan2(-s.wall.x, -s.wall.z);
    const begins = fast ? 0.1 : 0, speed = fast ? 3 : 1.35;                // at a run it has swing enough, without the dip before the pull
    enter("over"); play("Ledge_Up", { speed, fade: fast ? 0.1 : 0.18, startAt: begins }); s.since = begins * long("Ledge_Up") / speed;
    return true;
  }
  const climbable = (touch) => touch?.block && !touch.block.sheer && touch.block.top - place.y > 0.75 && touch.block.bottom < place.y;
  /** Keeps it in front of the wall, not over its corner. */
  function atWall(dt) {
    const { block, x: nx, z: nz } = s.wall, [lx, lz] = inBlock(block, place.x, place.z), c = cos(block.turn), n = sin(block.turn);
    const across = abs(c * nx - n * nz) > 0.5, half = (across ? block.d : block.w) / 2, out = (across ? block.w : block.d) / 2 + WALL;
    const along = clamp(across ? lz : lx, 0.4 - half, half - 0.4), side = Math.sign(across ? lx : lz) || 1;
    const [tx, tz] = across ? [side * out, along] : [along, side * out], k = min(1, dt * 12);
    place.x += (block.x + c * tx + n * tz - place.x) * k; place.z += (block.z - n * tx + c * tz - place.z) * k;
    face(atan2(-nx, -nz), dt * 9);
    return block.top - LEDGE;
  }

  /** What the action button would do. */
  function offer() {
    if (s.mode === "sit" || s.mode === "gesture") return treats.offers()[0]?.[1] ?? { kind: "stand", label: "Stand up" };
    if (s.mode === "climb" || s.mode === "ledge") return { kind: "drop", label: "Let go" };
    if (s.mode === "ride") return { kind: "off", label: "Hop off" };
    if (s.mode === "skate") return skating.offer();
    if (s.mode === "tennis") return tennis.offer();
    if ((s.mode === "swing" || s.mode === "pull")) return toys.offers([])[0][1];
    if (s.mode === "rapids" || s.mode === "lift") return waters.offers()[0]?.[1] ?? null;
    const wet = s.mode === "swim" && !errands.length;
    if (wet || (s.mode === "ground" && !errands.length && (posture === "stand" || posture === "carry"))) {
      const kinds = [], [fx, fz] = [place.x + sin(s.heading) * 0.4, place.z + cos(s.heading) * 0.4];
      for (const thing of things) if (thing !== s.carries && !thing.by && !thing.ready && thing.opens === undefined && (thing.drift || thing.seat)) {
        const far = hypot(thing.x - fx, thing.z - fz);
        if (thing.seat && far < (thing.drift ? 1.3 : 1.15) && abs(thing.y - place.y) < 0.75) kinds.push([far - 0.3, { kind: "board", label: "Sit on it", thing }]);
        if (taken(thing) && !s.carries && far < 0.95 && (wet || abs(thing.y - place.y) > 0.12)) kinds.push([far, { kind: "take", label: "Take along", thing }]);
      }
      if (kinds.length) return kinds.sort((a, b) => a[0] - b[0])[0][1];
      if (wet) return s.carries ? { kind: "loose", label: "Let go" } : null;
    }
    if (s.mode !== "ground" || posture === "crawl" || errands.length || room(0.7) < HEAD_TOP.Walk + 0.05) return null; // no room to stand up
    const ahead = (d) => [place.x + sin(s.heading) * d, place.z + cos(s.heading) * d];
    const glad = s.carries?.size && !s.carries.tea && standing().find((f) => s.others.wishes(f) && abs(f.y - place.y) < 0.3 && hypot(f.x - place.x, f.z - place.z) < 2 && cos(turnTo(s.heading, atan2(f.x - place.x, f.z - place.z))) > 0.2);
    if (glad) return { kind: "give", label: "Give the gift", friend: glad };
    const play0 = [...(toys.offers([]) ?? []), ...waters.offers(), ...snowman.offers(), ...tent.offers(), ...board0.offers(), ...sports.offers(), ...tennis.offers()], sweet = treats.offers()[0]?.[1];
    if (sweet) return sweet;
    if (s.carries) {
      if (play0.length) return play0.sort((a, b) => a[0] - b[0])[0][1];
      const [x, z] = ahead(aheadOf(s.carries)), under = floor(x, z, place.y);
      const deep = water - ground(x, z);
      if (deep > 0.1 || (deep > 0.03 && water - place.y > 0.1)) return { kind: "loose", label: "Let go" };
      return abs(under - place.y) < 0.12 && !toys.bed?.(x, z, 0.3) ? { kind: "put", label: "Put down" } : null;
    }
    const [x, z] = ahead(0.45);
    let best = null, far = 0.85; const off = (thing) => hypot(thing.x - x, thing.z - z) * (thing.play ? 0.68 : 1); // a ball is big and rolls: one need not stand right before it
    for (const thing of things) if (taken(thing) && !thing.by && thing.opens === undefined && !(thing.tea && (thing.on || thing.gone)) && abs(thing.y - place.y) < (thing.on ? 0.35 : 0.2) && off(thing) < far) { best = thing; far = off(thing); }
    if (best?.play === "foot" && play0.some(([, { kind }]) => kind === "kick")) best = null; // before the goal it is kicked
    if (best && !(play0.length && best.on && play0[0][0] < 0.3)) return { kind: "pick", label: best.play ? "Pick up the ball" : "Pick up", thing: best };
    if (play0.length) return play0.sort((a, b) => a[0] - b[0])[0][1];
    for (const block of blocks) if (block.seat) {
      const [lx, lz] = inBlock(block, place.x, place.z);
      if (abs(lx) < block.w / 2 + 0.6 && abs(lz) < block.d / 2 + 0.9 && place.y < block.top) return { kind: "bench", label: "Sit down", block };
    }
    return depth() > 0.05 ? null : { kind: "sit", label: "Sit down" };
  }
  /** Puts down what it carries: on the snow in front of it, or on a `spot`; `then` when it has let go. */
  function put(spot = null, then = null) {
    s.thing = s.carries; s.puts = then; Object.assign(s.thing, spot ?? { x: place.x + sin(s.heading) * aheadOf(s.carries), z: place.z + cos(s.heading) * aheadOf(s.carries), turn: s.heading });
    if (!spot) s.thing.y = floor(s.thing.x, s.thing.z, place.y);
    enter("put"); play("Put_Down", { speed: 1.15, fade: 0.14 });
  }
  function act(what) {
    const { kind, thing, block, friend } = what;
    if (kind === "whirl") return;                                        // turns round on its ring, and slides on
    s.speed = 0; running = false; toys.act(what); treats.act(what); waters.act(what); snowman.act(what); tent.act(what); board0.act(what); sports.act(what); tennis.act(what);
    if (kind === "give") {                                               // both look at each other, then from paws to paws
      let time = 0;
      errands = [(dt) => {
        const dx = friend.x - place.x, dz = friend.z - place.z, off = hypot(dx, dz) - GIVE.apart, left = face(atan2(dx, dz), dt * 6), by = left > 0.6 ? 0 : clamp(off, -dt * 0.6, dt * 0.9), waits = s.others.waits(friend);
        go(sin(s.heading) * by, cos(s.heading) * by); feet(by / dt, "Carry_Walk", "Carry_Idle");
        if ((time += dt) > 3.5) { errands = []; s.others.forget(friend); return false; }
        if (!waits || abs(off) > 0.02 || left > 0.02) return false;
        errands = []; s.giving = friend; friend.heading = s.heading + PI; s.others.take(friend, s.carries); enter("give"); play("Give_Gift", { fade: 0.2, again: true }); return false;
      }];
    }
    if (kind === "drop") { s.rise = 0; enter("air"); play("Jump_Air", { fade: 0.2 }); s.speed = -0.5; }
    if (kind === "loose") { drop(); s.going = 0; if (s.mode === "ground") play("Idle_Breathe", { fade: 0.25 }); }
    if (kind === "off") hopOff({ heading: s.heading });
    if (kind === "board") {                                              // turns to it, comes near enough, hops on
      let time = 0; s.thing = thing;
      errands = [(dt) => {
        const dx = thing.x - place.x, dz = thing.z - place.z, off = hypot(dx, dz) - (s.carries ? 1.35 : s.mode === "swim" ? RING.back : 0.8), left = face(atan2(dx, dz), dt * 6), by = left > 0.8 ? 0 : clamp(off, -dt * 0.5, dt);
        if (off > 0 || !s.carries) go(sin(s.heading) * by, cos(s.heading) * by, null, thing);
        if (s.mode === "swim") buoy(dt, s.carries ? "Carry_Swim" : off > 0.6 ? "Swim" : "Float_Idle", 0.8); else feet(off > 0 ? 1 : 0, s.carries ? "Carry_Walk" : "Walk", s.carries ? "Carry_Idle" : "Idle_Breathe");
        if ((time += dt) > 2) { errands = []; s.thing = null; return false; }
        return left < 0.1 && (s.carries ? off <= 0 : abs(off) < 0.03);
      }, () => {
        if (!s.carries) { errands = []; climbOn(thing); return false; }                    // with its arms full it hops on
        if (s.mode === "swim") { errands = []; board(thing); return false; }
        play(jumps("Start"), { speed: 1.9, fade: 0.07, again: true }); time = 0; return true;
      }, (dt) => { if ((time += dt) < long(jumps("Start")) / 1.9) return false; tell("jump"); errands = []; board(thing); return false; }];
    }
    if (kind === "take") {                                               // swims or wades to it, paws on it
      let time = 0; s.thing = thing;
      errands = [(dt) => {
        const dx = thing.x - place.x, dz = thing.z - place.z, off = hypot(dx, dz) - aheadOf(thing), left = face(atan2(dx, dz), dt * 5), by = left > 0.8 ? 0 : clamp(off, -dt * 0.5, dt * clamp(off * 2.2, 0.35, 1));
        go(sin(s.heading) * by, cos(s.heading) * by, null, thing);
        if (s.mode === "swim") buoy(dt, off > 0.55 ? "Swim" : "Carry_Float", 0.8); else feet(by / dt, "Walk");
        if ((time += dt) > 2.5) { errands = []; s.thing = null; return false; }
        if (abs(off) > 0.05 || left > 0.05) return false;
        s.carries = thing; time = 0; return true;
      }, (dt) => {
        thing.hold = smooth(0, CARRY.ease, time += dt);
        if (s.mode === "swim") buoy(dt, "Carry_Float"); else play("Carry_Idle", { fade: 0.3 });
        if (thing.hold < 1) return false;
        s.thing = null; s.going = 0; return true;
      }];
    }
    if (kind === "stand") { enter("stand"); play("Stand_Up", { speed: 1.35, fade: 0.12 }); }
    if (kind === "sit") { enter("sitDown"); play("Sit_Down", { speed: 1.15, fade: 0.14 }); }
    if (kind === "put") put();
    if (kind === "pick") {                                               // steps up to it first
      let time = 0; s.ghost = things.find(({ id }) => id === thing.on) ?? null; if (thing.play) thing.roll = null;
      errands = [(dt) => {
        const dx = thing.x - place.x, dz = thing.z - place.z, far = hypot(dx, dz), off = far - aheadOf(thing), left = face(atan2(dx, dz), dt * 6);
        const by = left > 0.6 ? 0 : clamp(off, -dt * 0.3, dt * 0.7), { went } = go(sin(s.heading) * by, cos(s.heading) * by, null, thing);
        feet(went / dt * Math.sign(by), "Walk");
        if ((time += dt) > 2.5) { errands = []; s.ghost = null; return false; }
        return abs(off) < 0.025 && left < 0.02;
      }, () => { s.thing = thing; enter("pick"); play("Pick_Up", { speed: 1.15, fade: 0.14 }); return true; }];
    }
    if (kind === "bench") {                                              // hops up, turns round, sits down
      const c = cos(block.turn), n = sin(block.turn), [lx] = inBlock(block, place.x, place.z), along = clamp(lx, 0.45 - block.w / 2, block.w / 2 - 0.45);
      const spot = { x: block.x + c * along + n * 0.1, z: block.z - n * along + c * 0.1 };
      let from = null, time = 0;
      errands = [
        (dt) => { play("Idle_Breathe"); return face(atan2(spot.x - place.x, spot.z - place.z), dt * 7) < 0.05; },
        (dt) => {
          if (!from) { from = { ...place }; play("Jump_Start", { speed: 1.9, fade: 0.07, again: true }); }
          time += dt;
          const wait = long("Jump_Start") / 1.9, u = clamp((time - wait) / 0.5, 0, 1);
          if (time > wait) play("Jump_Air", { fade: 0.1 });
          place.x = from.x + (spot.x - from.x) * u; place.z = from.z + (spot.z - from.z) * u;
          place.y = from.y + (block.top - from.y) * u + 4 * 0.32 * u * (1 - u);
          if (u < 1) return false;
          tell("land"); play("Jump_Land", { speed: 1.3, fade: 0.08 }); time = 0; return true;
        },
        (dt) => (time += dt) > 0.3,
        (dt) => { play("Idle_Breathe"); feet(0.25, "Walk"); return face(block.turn, dt * 4.5) < 0.01; },
        () => { act({ kind: "sit" }); return true; },
      ];
    }
  }

  /** Pushes by how heavy the thing is and how fast it gets on; under low things it ducks. */
  function pushes(least, dt) {
    const low = room() < HEAD_TOP.Push + 0.05;
    small = low === (posture === "crouch") ? 0 : small + dt;
    if (low || small > 0.12) { posture = low ? "crouch" : "stand"; small = 0; }
    const now = s.move.name, v = s.speed, move = posture === "crouch" ? "Push_Low" : isHeavy(s.thing) ? "Push_Heavy"
      : v > (now === "Push_Run" ? 1.35 : 1.6) ? "Push_Run" : v > (now === "Push" ? 0.55 : 0.4) ? "Push_Trot" : "Push";
    play(move, { speed: max(least, v / TRAVEL[move]), fade: 0.2 });
  }
  /** Whether something round can roll there: not into the water, not up a wall, not under something lower than itself. */
  const rolls = (thing, x, z, high = 2 * thing.r) => (water - world.ground(x, z) < 0.03 || draughtOf(thing) !== null) && abs(ground(x, z) - thing.y) < 0.2 && roof(x, z, thing.y) > high;
  /** Something round bumps into something else round: a light one jumps away, a heavy one hardly notices. */
  function bump(thing, other, vx, vz) {
    const dx = other.x - thing.x, dz = other.z - thing.z, far = hypot(dx, dz) || 1, own = weightOf(thing), v = ((vx * dx + vz * dz) / far) * 1.5 * own / (own + weightOf(other));
    if (v > 0.1) other.roll = { x: (dx / far) * v, z: (dz / far) * v };
  }
  /** What is let go or bumped rolls on by itself: far when it is light, hardly at all when it is heavy. */
  function rollOn(dt) {
    for (const thing of things) {
      const { roll } = thing;
      if (!roll) continue;
      const fast = hypot(roll.x, roll.z), left = fast - dt * (1.5 + 2.2 * weightOf(thing));
      if (left < 0.03 || thing === s.thing) { thing.roll = null; continue; }
      const x = thing.x + roll.x * dt, z = thing.z + roll.z * dt, to = solid(x, z, thing.r * 0.94, thing.y, thing), nx = to.x - x, nz = to.z - z, out = hypot(nx, nz);
      if (out > 1e-6) {                                                  // bounces off a little
        if (to.touch?.thing?.r) bump(thing, to.touch.thing, roll.x, roll.z);
        const into = min(0, (roll.x * nx + roll.z * nz) / out) * 1.35; roll.x = 0.9 * (roll.x - (into * nx) / out); roll.z = 0.9 * (roll.z - (into * nz) / out);
      } else if (!rolls(thing, x, z)) thing.roll = null;
      else if (water - ground(x, z) > draughtOf(thing) + 0.02) { thing.roll = null; thing.drift = { x: roll.x * 0.6, z: roll.z * 0.6, y: 0, turn: 0 }; } // floats on
      else { Object.assign(thing, { x, z, y: ground(x, z) }); roll.x *= left / fast; roll.z *= left / fast; }
    }
  }
  /**
   * What floats: bobs, drifts on a little when it was pushed, comes to rest at the shore, and makes room for a friend who swims or wades
   * there. `drift` is how fast it goes (x, z, up and down, turning), `tilt` how it leans on the waves, `afloat` whether it can give way.
   */
  function floatOn(dt) {
    s.clock = clock += dt;
    things.forEach((thing, i) => {
      const sinks = draughtOf(thing);
      if (sinks === null || thing.ready || thing.y < -20 || thing === s.rapids?.ring || thing === s.carries || (thing === s.thing && ["pick", "put", "push"].includes(s.mode))) return;
      if (thing.hold && thing !== s.sips) thing.hold = max(0, thing.hold - dt / 0.22);
      const rides = thing === s.rides, boards = s.climbs?.ring === thing, share = boards ? played() : 0;
      if (!rides && !boards && water - ground(thing.x, thing.z) < 0.02 && !(thing.seat && thing.drift && (thing.y > floor(thing.x, thing.z, thing.y) + 0.004 || hypot(thing.drift.x, thing.drift.z) > 0.05))) { if (thing.drift) thing.y = thing.seat ? floor(thing.x, thing.z, thing.y) : ground(thing.x, thing.z); thing.drift = thing.tilt = null; thing.afloat = false; return; }
      const d = (thing.drift ??= still0()), lies = sinks + (rides || share > 0.3 ? 0.05 : 0), wide = wideOf(thing), base = max(thing.y - (rides ? HOVER : 0), ground(thing.x, thing.z));
      if (!rides && thing !== s.thing && place.y < water && ["ground", "swim", "land"].includes(s.mode)) for (const [ahead, r] of s.mode === "swim" ? [[0, 0.3], [0.35, 0.26]] : [[0, 0.3]]) {
        const dx = thing.x - place.x - sin(s.heading) * ahead, dz = thing.z - place.z - cos(s.heading) * ahead, far = hypot(dx, dz) || 1, over = wide + r - far;
        if (over <= 0) continue;
        const nx = dx / far, nz = dz / far, more = max(0, s.speed * (sin(s.heading) * nx + cos(s.heading) * nz)) * 1.08 + over * 3 - d.x * nx - d.z * nz;
        if (more > 0) { d.x += nx * more; d.z += nz * more; d.turn = clamp(d.turn + (nx * cos(s.heading) - nz * sin(s.heading)) * more * 0.4, -1.2, 1.2); }
      }
      const dry = thing.seat && water - lies < floor(thing.x, thing.z, base), air = rides ? hovers(thing) : 0, pace = hypot(d.x, d.z), calm = Math.exp(-dt * (boards ? 6 : rides ? 0.9 + GRIP * air + 0.3 * (1 - air) * max(0, pace - 2) : dry ? 5 : 0.75)); /* whoever comes flying on to the water is slowed down by it */ d.x *= calm; d.z *= calm; d.turn *= calm;
      const x = thing.x + d.x * dt, z = thing.z + d.z * dt, to = solid(x, z, wide * 0.96, base, thing, rides ? 1.65 : 0.3), // the friend on it needs room too
         nx = to.x - x, nz = to.z - z, out = hypot(nx, nz), deep = water - ground(to.x, to.z), was = water - ground(thing.x, thing.z);
      if (out > 1e-6) {
        const into = min(0, (d.x * nx + d.z * nz) / out), other = to.touch?.thing?.drift;
        if (other && to.touch.thing !== s.thing) { other.x += (into * nx / out) * 0.7; other.z += (into * nz / out) * 0.7; }
        d.x -= (1.3 * into * nx) / out; d.z -= (1.3 * into * nz) / out;
      }
      const goes = rides || dry || deep > lies - 0.03 || deep > was;                     // not farther up the shore than it floats
      if (goes) { const far = rides ? 0.13 : 0.09, mx = clamp(to.x - thing.x, -far, far), mz = clamp(to.z - thing.z, -far, far); thing.x += mx; thing.z += mz; if (rides) { place.x += mx; place.z += mz; } } else { d.x *= 0.5; d.z *= 0.5; }
      thing.afloat = goes; thing.turn = (thing.turn ?? 0) + (d.turn + 0.03 * sin(clock * 0.23 + i)) * dt;
      const low = floor(thing.x, thing.z, base), bob = sin(clock * 1.9 + i * 1.7), rest = water - lies + 0.011 * bob, up = max(low + (rides ? HOVER + 0.022 * bob : 0), rest), free = rest > low || rides ? 1 : 0;
      const rises = rides && dry && abs(up - d.up) < 0.06 ? max(-0.8, (up - d.up) / dt) : 0; d.up = up; // over a hill it rises with the snow, however fast it goes, and sails down behind it
      d.y += ((up - thing.y) * (dry ? 26 : 42) - (d.y - rises) * (dry ? 6.5 : 4.6)) * dt; thing.y += d.y * dt;
      if (rides && !dry && d.y < -0.8 && thing.y <= water - lies && thing.y - d.y * dt > water - lies) tell("splash"); // from the shore on to the water
      if (thing.y < low) { thing.y = low; d.y = 0; }
      const lean = (rides ? 0.02 : 0.05) * free, tips = 0.05 * free * min(1, 4 / (pace || 1)), leant = rides && thing.tilt; thing.tilt = [lean * sin(clock * 1.35 + i) + tips * d.z, lean * cos(clock * 1.13 + 2 * i) - tips * d.x];
      if (dry) { const [gx, gz] = slope(thing.x, thing.z); thing.tilt[0] -= gz; thing.tilt[1] += gx; } // over a slope it leans with the snow
      if (leant) thing.tilt = thing.tilt.map((to, k) => leant[k] + (to - leant[k]) * min(1, dt * 7));                       // softly, like a cushion
      if (boards) { const heel = ringTilt(share); thing.tilt[0] -= heel * cos(s.climbs.heading); thing.tilt[1] += heel * sin(s.climbs.heading); }
    });
  }
  /** How the snow leans under a ring. */
  const slope = (x, z) => [ground(x + 0.4, z) - ground(x - 0.4, z), ground(x, z + 0.4) - ground(x, z - 0.4)].map((by) => clamp(by / 0.8, -0.5, 0.5));
  /** From 0 on the water to 1 over the snow. */
  const hovers = (ring) => smooth(0.45, 0.1, water - ground(ring.x, ring.z));
  /** Up and down in the water, with the move that belongs to it. */
  function buoy(dt, name, speed = 1) {
    const low = ground(place.x, place.z), level = max(water - max(WATER[name], s.carries ? STANDS * smooth(0.85, STANDS, water - low) : 0), low);
    s.rise += ((level - place.y) * 26 - s.rise * 6.5) * dt; place.y += s.rise * dt;
    if (place.y < low) { place.y = low; s.rise = max(0, s.rise); }
    play(name, { speed, fade: /Float/.test(name) ? 0.45 : 0.35 });
  }
  /** Plays a move as fast as the friend gets on, or lets it stand. */
  function feet(speed, move, stands = "Idle_Breathe") {
    if (s.speed < 0 && (s.move.name === "Walk_Back") !== (move === "Walk_Back") && s.going * speed < 0) s.going = -s.going; // Walk_Back goes backwards by itself, the others are played backwards
    s.going += (speed - s.going) * 0.35;
    if (abs(s.going) < 0.05) play(stands, stands === move ? { speed: 0 } : { fade: 0.2 }); else play(move, { speed: s.going / TRAVEL[move] });
  }

  // ---------------------------------------------------------------- one moment
  /** On to the ground right under it, whether that goes up or down. */
  const settle = (dt) => { const under = floor(place.x, place.z, place.y); place.y = max(under - 0.02, place.y + (under - place.y) * min(1, dt * 26)); };
  const waters = s.water = createWaterSlide(world, { s, things, floor, ground, play, enter, tell, jumps, hop, splashIn });
  const diving = createDiving(world, { s, water, ground, floor, go, play, played, enter, tell, drop });
  const toys = s.toys = createToys(world, { water: waters, shore, s, things, floor, ground, roof, solid, room, depth, go, face, feet, play, enter, tell, jumps, held, jump, hop, put, flips, errand: (list) => { errands = list; } });
  toys.round.push(...diving.posts);
  const snowman = s.snowman = createSnowman(world, { s, things, ground, go, face, feet, play, played, enter, tell, errand: (list) => { errands = list; } }); toys.round.push(...snowman.posts);
  const tent = s.tent = createTent(world, { s, ground, go, face, feet, play, enter, tell, long, jumps, errand: (list) => { errands = list; } }); toys.round.push(...tent.posts); tent.begins?.();
  const board0 = s.board = createBoard(world, { s, things, ground, go, face, feet, play, enter, tell, long, errand: (list) => { errands = list; } }); toys.round.push(...board0.posts);
  const sports = s.sports = createBallGames(world, { s, things, ground, go, face, feet, play, played, enter, tell, long, errands: () => errands.length > 0, errand: (list) => { errands = list; } }); toys.round.push(...sports.posts);
  const tennis = s.tennis = createTennis(world, { s, things, ground, go, face, feet, play, played, enter, tell, long, errands: () => errands.length > 0, errand: (list) => { errands = list; } }); toys.round.push(...tennis.posts);
  const tricks = s.tricks = createTrickStars(world, { s });
  const skating = createSkating(world, { s, things, ice, water, own: world.ground, floor, go, play, played, enter, tell, long, hop, busy: () => errands.length > 0, sinks: (thing) => draughtOf(thing) === null || thing.sledge, empties: (thing) => toys.empties(thing),
    jumps: () => { if (wantsJump >= 0.14) return false; jump(); return true; },
    /** A trick asked for: waving goes on the way, for the others it stops first. */
    tricks() {
      if (wish.left <= 0) return null;
      if (ON_THE_GO[wish.trick]) { gesture(wish.trick); wish.left = 0; return null; } if (PAIRS[wish.trick]) { wish.left = 0; return null; }
      if (s.speed > 0.4) { wish.left = max(wish.left, 0.2); return "brakes"; }
      enter("trick"); play(wish.trick, { fade: 0.22, again: true }); if (wish.trick === "Roll_Over") s.rolls = { from: { ...place, heading: s.heading, bed: null }, far: clamp(clear(s.heading, 1.4) - 0.3, 0, ROLLED) }; wish.left = 0; s.speed = 0; return "trick";
    } }); s.ice = ice;
  const treats = s.treats = createTreats(world, { s, things, floor, ground, go, face, feet, play, played, enter, tell, act, busy: () => errands.length > 0, errand: (list) => { errands = list; } });
  if (s.others) s.others.serve = treats.serve;
  const modes = {
    ground(dt, want, input) {
      const { carries, backs } = s, to = backs ? want.heading + PI : want.heading;
      if (errands.length) {
        if (want.amount < 0.2) loose = true;
        if (s.partner ? (loose && want.amount > 0.5) || want.jump : want.amount > 0.5 && s.move.name === "Walk" && place.y < ground(place.x, place.z) + 0.1) errands = [];
        else { if (errands[0](dt)) errands.shift(); if (s.mode === "ground") settle(dt); return; }
      }
      if (depth() > SWIMS) { s.speed = clamp(s.speed, 0, 1.5); s.rise = 0; drop(); enter("swim"); running = false; tell("splash"); return; }
      if (!carries && !input.crouch && place.y < ice.level + 0.3 && ice.holds(place.x, place.z)) { posture = "stand"; running = false; s.backs = false; skating.starts(); return; }
      const free = room();
      let now = carries ? (free < HEAD_TOP.Walk + 0.05 ? "stoop" : "carry") : free < HEAD_TOP.Crouch_Walk + 0.05 ? "crawl" : input.crouch || free < HEAD_TOP.Walk + 0.05 ? "crouch" : "stand";
      const up = now === "stand" || now === "carry";
      small = up || now === posture ? small + dt : 0;
      if (up && posture !== now && !["stand", "carry"].includes(posture) && small < 0.12 && !!carries === (posture === "stoop")) now = posture;        // does not stand up in between
      posture = now;
      if (want.press && s.offer) { act(s.offer); return; }
      if (wish.left > 0 && now === "stand" && PAIRS[wish.trick]) { wish.left = 0; meets(wish.trick); if (errands.length) return; }
      if (wish.left > 0 && now === "stand" && wish.trick === "Roll_Over" && (abs(s.speed) > 0.5 || want.amount > 0.3)) { tumble(want, input); if (s.mode === "tumble") return; }
      else if (wish.left > 0 && now === "stand" && ON_THE_GO[wish.trick] && (abs(s.speed) > 0.5 || want.amount > 0.3)) { gesture(wish.trick); wish.left = 0; }
      else if (wish.left > 0 && now === "stand" && want.amount <= 0.3) { if (squares(dt)) return; enter("trick"); play(wish.trick, { fade: 0.22, again: true }); if (wish.trick === "Roll_Over") s.rolls = { from: { ...place, heading: s.heading, bed: walksOn() }, far: clamp(clear(s.heading, 1.4) - 0.3, 0, ROLLED) }; wish.left = 0; s.speed = 0; return; }
      if (wantsJump < 0.14 && now !== "crawl" && free > HEAD_TOP.Walk + 0.05) { jump(); return; }

      const goal = backs ? min(SPEED.back, SPEED[now] ?? 9) : now === "stand" ? (input.run ? SPEED.run : SPEED.walk) : input.run ? { carry: SPEED.rush, crouch: SPEED.hurry, stoop: SPEED.hurry }[now] ?? SPEED[now] : SPEED[now];
      let ahead = 1;
      if (want.amount) { ahead = max(0, cos(turnTo(s.heading, to))); face(to, dt * (s.speed > RUNS ? 6 : backs ? 4 : 9)); }
      if (carries && want.amount) {                                       // does not carry it where it has to crawl
        for (const far of [0.5, 0.5 + 0.18 * s.speed]) {
          const x = place.x + sin(s.heading) * far * side(), z = place.z + cos(s.heading) * far * side();
          if (roof(x, z, place.y) < HEAD_TOP.Carry_Low + 0.05) ahead = 0;
        }
      }
      const wade = clamp(1 - depth(), 0.55, 1), aim = goal * want.amount * ahead * wade * side();
      s.speed = near(s.speed, aim, dt * (aim * s.speed >= 0 && abs(aim) > abs(s.speed) ? 4 + 1.6 * goal : input.run && aim > 0 && s.speed > SPEED.run ? 5 : 6 + 2 * abs(s.speed)));       // out of a fast roll it eases into its run
      const front = carries ? held() : now === "crawl" ? { ahead: 0.38 * side(), r: 0.24 } : null;
      const { touch, went } = go(sin(s.heading) * s.speed * dt, cos(s.heading) * s.speed * dt, front);
      const fast = abs(s.speed), sign = s.speed < 0 ? -1 : 1, real = min(went / dt, fast); // being pushed aside is no walking
      if (real < fast * 0.4) s.speed = sign * max(real, fast * 0.8);

      if (touch && want.amount > 0.3 && !carries && now !== "crawl" && !backs) {
        if (touch.thing?.r && !stuck) {
          const to = atan2(touch.thing.x - place.x, touch.thing.z - place.z);
          if (cos(turnTo(want.heading, to)) > 0.75) { s.thing = touch.thing; s.speed /= 1 + 0.5 * weightOf(s.thing); running = false; enter("push"); return; }
        }
        pressing = climbable(touch) && -(touch.x * sin(want.heading) + touch.z * cos(want.heading)) > 0.7 ? pressing + dt : 0;
        if (pressing > 0.14) { pressing = 0; hang(touch); return; }
      } else pressing = 0;
      if (!want.amount) stuck = 0;

      const under = floor(place.x, place.z, place.y);
      if (under < place.y - 0.2) { leave(); return; }
      place.y += (under - place.y) * min(1, dt * 40);

      // The gait it wants, right from the first step. Where it does not get on, it walks.
      const wished = goal * want.amount * wade;
      slow = real < 0.5 ? slow + dt : 0;
      if (sign < 0 && now === "stand") gait = "Walk_Back"; else if (slow > 0.25 || now !== "stand") gait = "Walk"; else if (want.amount && !backs) gait = wished > RUNS ? "Scamper" : wished > AMBLES ? "Trot" : "Walk";
      running = gait === "Scamper" && real > 1;
      if (now === "carry") { const runs = real > (s.move.name === "Carry_Run" ? 1.6 : 2); feet(sign * real, runs ? "Carry_Run" : "Carry_Walk", "Carry_Idle"); }
      else if (now === "stoop") feet(sign * real, "Carry_Low", "Carry_Low");
      else if (now === "crawl") feet(sign * real, "Crawl", "Crawl");
      else if (now === "crouch") feet(sign * real, "Crouch_Walk", "Crouch_Idle");
      else if (real < 0.05 && want.amount < 0.1) {
        still += dt;
        if (IDLES.includes(s.move.name) && (idle += dt) < long(s.move.name)) return;
        if (still > 7) { still = 0; idle = 0; play(IDLES[s.move.id % IDLES.length], { fade: 0.4 }); s.going = 0; } else feet(0, "Walk");
        return;
      } else feet(real, gait);
      still = 0;
    },

    /** Head over heels and on it goes: steered a little, no farther than it can. A light ball it runs into rolls off. */
    tumble(dt, want) {
      const { way, fast } = s.tumbles, to = way < 0 ? want.heading + PI : want.heading;
      const bed = way > 0 && walksOn(), on = bed && bed.on.way[clamp(bed.i + (cos(turnTo(s.heading, bed.p.heading)) < 0 ? -6 : 6), 0, bed.ends)];
      if (on) face(hypot(on.x - place.x, on.z - place.z) > 0.35 ? atan2(on.x - place.x, on.z - place.z) : s.heading, dt * 9); // along the slide, round all its bends
      else if (want.amount && cos(turnTo(s.heading, to)) > 0.2) face(to, dt * 1.1);
      s.speed = near(s.speed, way * fast, dt * 9);
      const { touch } = go(sin(s.heading) * s.speed * dt, cos(s.heading) * s.speed * dt, { ahead: 0.24 * way, r: 0.32 }), ball = touch?.thing;
      if (ball?.r && !ball.roll) bump({ ...place, r: 0.5 }, ball, sin(s.heading) * s.speed, cos(s.heading) * s.speed);
      const under = floor(place.x, place.z, place.y);
      if (under < place.y - 0.25) { leave(); return; }
      place.y += (under - place.y) * min(1, dt * 40);
      if (played() < (way < 0 ? 0.93 : 0.9)) return;
      s.tumbles = null; s.going = abs(s.speed); enter("ground");
    },

    spring(dt, want) {
      if (want.jump) sails = true;
      go(sin(s.heading) * s.speed * dt, cos(s.heading) * s.speed * dt, held());
      const under = floor(place.x, place.z, place.y); if (under > place.y - 0.12) place.y = under; // past an edge it is already in the air
      if (played() >= 1) { const soft = Boolean(onJelly(jellies, place.x, place.z, place.y)), leap = toys.leaps(want); s.rise = leap || max((s.carries ? 0.94 * JUMP : JUMP) * (soft ? 1.35 : 1), sqrt(2 * PULL * (toys.rim() + 0.14))); s.bounced = soft; enter("air"); tell("jump"); play(jumps("Air"), { fade: 0.12 }); }
    },

    air(dt, want, input) {
      s.rise -= PULL * dt;
      const high = place.y - floor(place.x, place.z, place.y);
      if (want.jump) sails = true;
      if (want.duck && diving.plunges()) return;
      showsOff();
      if (!s.flip && s.rise < 0 && (sails ? high > 0.3 : input.jump && !s.bounced && s.since > 0.5 && high > 0.9)) { enter("glide"); play(s.carries ? "Carry_Glide" : "Glide", { fade: 0.25 }); return; }
      if (offGround < 0.12 && wantsJump < 0.05) { offGround = 9; jump(); return; }
      drift(dt, want, pace(input.run) * (input.run ? 0.95 : 1), 5, 3);
    },
    /** Flung off the swing: up it goes, once head over heels, and high up it opens its arms and sails. */
    fling(dt, want) {
      const { from, long: turns } = s.soars, u = min(1, s.since / turns); s.rise -= PULL * dt; s.tip = from + (-2 * PI - from) * u * (2 - u);
      if (u === 1 && s.rise < 1.2) { s.tip += 2 * PI; enter("glide"); play(s.carries ? "Carry_Glide" : "Glide", { fade: 0.4 }); return; }
      drift(dt, { ...want, amount: 1 }, s.speed, 2, 0.9); s.going = s.speed;
    },
    glide(dt, want, input) {                                                                // until it lands, or jump is pressed once more
      if (want.duck && diving.plunges()) return;
      const sky = s.soars;                                                                  // high up it sails farther, and faster
      s.rise = near(s.rise, (s.carries ? -1.25 : -1) * (sky ? FLIGHT.sink : SINK), dt * (s.rise > 0 ? 3 : 9));
      showsOff(); if (want.jump && !s.flip) { enter("air"); play(jumps("Air"), { fade: 0.25 }); return; }
      if (sky) {
        const home = windsHome({ x: place.x - mid.x, z: place.z - mid.z }, s.heading, edge), to = home ? { ...want, heading: home.heading } : want; if (home) s.heading += turnTo(s.heading, home.heading) * min(1, dt * 1.6 * home.strong);
        drift(dt, { ...to, amount: max(0.8, want.amount) }, (input.run ? FLIGHT.dash : FLIGHT.sail) * (s.carries ? 0.92 : 1), 2.6, 1.7); s.going = s.speed; return;
      }
      drift(dt, { ...want, amount: max(0.55, want.amount) }, (input.run ? SPEED.sail : SPEED.glide) * (s.carries ? 0.87 : 1), 2.6, 1.9);
    },
    land(dt, want, input) {
      s.speed = near(s.speed, want.amount * (s.backs ? -SPEED.back : pace(input.run)), dt * 8);
      go(sin(s.heading) * s.speed * dt, cos(s.heading) * s.speed * dt, held());
      const under = floor(place.x, place.z, place.y);
      if (under < place.y - 0.2) { leave(); return; }                                    // came down right at an edge
      place.y = max(ground(place.x, place.z) - 0.02, place.y + (under - place.y) * min(1, dt * 26));
      if (wantsJump < 0.14 && s.since > 0.1) jump();
      else if (played() >= 1 || (s.since > 0.2 && want.amount > 0.3)) { s.going = abs(s.speed); enter("ground"); }
    },

    climb(dt, want, input) {
      const up = atWall(dt), along = -(s.wall.x * sin(want.heading) + s.wall.z * cos(want.heading)) * want.amount;
      if (want.press || want.jump) { act({ kind: "drop" }); return; }
      const moves = abs(along) > 0.3, fast = moves && input.run, speed = moves ? (fast ? SPEED.scurry : SPEED.climb) * Math.sign(along) : 0, move = fast || (s.move.name === "Climb_Fast" && abs(s.going) > 0.9) ? "Climb_Fast" : "Climb_Wall"; // out of a fast climb it slows down first
      s.going += (speed - s.going) * min(1, dt * 14);
      place.y = min(up, place.y + s.going * dt);
      play(move, { speed: s.going / TRAVEL[move], fade: 0.14 });
      if (place.y >= up - 0.001 && !(fast && heaves(along, true))) { enter("ledge"); play("Ledge_Hold", { fade: 0.22 }); }
      const under = floor(place.x, place.z, place.y);
      if (place.y <= under + 0.001 && s.going < 0) { place.y = under; s.going = 0; enter("ground"); }
    },
    ledge(dt, want, input) {
      place.y = atWall(dt);
      const along = -(s.wall.x * sin(want.heading) + s.wall.z * cos(want.heading)) * want.amount;
      if (want.press) { act({ kind: "drop" }); return; }
      if (s.since > (input.run ? 0.12 : 0.35) && heaves(want.jump ? 1 : along, input.run)) return;
      if (s.since > 0.35 && along < -0.3) { s.going = 0; enter("climb"); play("Climb_Wall", { speed: 0, fade: 0.2 }); place.y -= 0.01; }
    },
    over() {
      if (played() < 1) return;
      place.x += sin(s.heading) * LEDGE_FORWARD; place.z += cos(s.heading) * LEDGE_FORWARD; place.y = s.wall.block.top;
      s.wall = null; s.going = 0; enter("ground"); play("Idle_Breathe", { fade: 0 });
    },

    sitDown() { if (played() >= 1) { enter("sit"); play("Sit_Idle", { fade: 0.2 }); } },
    sit(dt, want) { if (SEATED[want.trick]) { wish.left = 0; s.showing = want.trick; enter("gesture"); play(SEATED[want.trick], { fade: 0.25, again: true, once: true }); } else if (want.press && s.offer?.kind !== "stand") act(s.offer); else if (want.press || want.jump || (want.amount > 0.4 && s.since > 0.3) || want.trick) act({ kind: "stand" }); },
    /** Waves, claps or dances without getting up. */
    gesture(dt, want) {
      const other = want.trick && want.trick !== s.showing, more = want.press || want.jump || other;
      if (played() < 1 && !more && !(want.amount > 0.4)) return;
      enter("sit"); if (more) modes.sit(dt, want); if (s.mode === "sit") play("Sit_Idle", { fade: 0.25 });
    },
    stand() { if (played() >= 1) { s.going = 0; enter("ground"); play("Idle_Breathe", { fade: 0.15 }); } },
    trick(dt, want) {
      const name = s.move.name, free = TRICKS[name] || played() < 0.03 || played() > 0.95;
      if (ON_THE_GO[name] && (want.amount > 0.3 || want.jump) && !want.press && played() < 0.75) gesture(name, { id: s.move.id, since: s.since * s.move.speed, fade: 1 }); // walks on with it
      if (played() >= 1 || (free && (want.amount > 0.3 || want.jump || want.press))) { s.going = 0; enter("ground"); play("Idle_Breathe", { fade: 0.25 }); }
      else if (want.trick && want.trick !== name && free) { s.going = 0; enter("ground"); }                 // from there it begins the other one
    },

    /** Two together. Steered on in the middle of a hug, both let go of each other. */
    pair(dt, want) {
      const { name } = s.move, { meets: at, parts } = PAIRS[name], share = played();
      if (share >= at && share - dt / long(name) < at) tell(name === "High_Five" ? "five" : "hug");
      if (parts && (want.amount > 0.5 || want.jump) && share > at + 0.1 && share < parts) { play(name, { fade: 0.25, again: true, startAt: parts }); s.since = parts * long(name); s.others.pair(s.partner, name, s.partner.faces, parts); return; }
      if (share >= 1) { s.going = 0; enter("ground"); play("Idle_Breathe", { fade: 0.25 }); }
    },

    pick() {
      const time = s.since * s.move.speed, from = CARRY.taken * long("Pick_Up");
      if (time >= from) { s.carries = s.thing; s.thing.on = null; s.thing.hold = smooth(0, CARRY.ease, time - from); }
      if (played() >= 1) { s.thing.hold = 1; s.thing = s.ghost = null; s.going = 0; enter("ground"); play("Carry_Idle", { fade: 0.16 }); }
    },
    put() {
      const time = s.since * s.move.speed, till = CARRY.left * long("Put_Down");
      s.thing.hold = 1 - smooth(till - CARRY.ease, till, time);
      if (time >= till) s.carries = null;
      if (time >= till && s.puts) { s.puts(); s.puts = null; }
      if (played() >= 1) { s.thing = s.ghost = null; s.going = 0; enter("ground"); play("Idle_Breathe", { fade: 0.16 }); }
    },
    give() {
      const k = handed(played()), thing = s.carries ?? s.giving.thing;
      if (s.carries) { thing.held = k; if (k >= 1) { thing.hold = 0; s.carries = null; tell("give"); } }
      if (played() >= 1) { s.giving = null; s.going = 0; enter("ground"); play("Idle_Breathe", { fade: 0.25 }); }
    },
    ...(toys.modes ?? {}), ...treats.modes, ...waters.modes, ...snowman.modes, ...tent.modes, ...board0.modes, ...sports.modes, ...tennis.modes, ...skating.modes, ...diving.modes,

    push(dt, want, input) {
      const ball = s.thing, weight = weightOf(ball), reach = reachOf(ball), takes = s.since < 0.22; // paws on it first
      if (want.amount < 0.2 || cos(turnTo(s.heading, want.heading)) < 0.45 || want.press || want.jump || stuck > 0.7) {
        if (s.speed > 0.1) ball.roll = { x: sin(s.heading) * s.speed, z: cos(s.heading) * s.speed };
        s.thing = null; stuck = want.amount < 0.2 ? 0 : 1; s.going = s.speed; enter("ground");
        if (s.speed < 0.3) play(posture === "crouch" ? "Crouch_Idle" : "Idle_Breathe", { fade: 0.2 });
        return;
      }
      if (takes) face(atan2(ball.x - place.x, ball.z - place.z), dt * 9); else face(want.heading, dt * min(1.9, 2.6 / (1 + 0.9 * weight)));
      const goal = min(pushSpeed(weight, input.run), posture === "crouch" ? SPEED.push : 9) * want.amount, ax = sin(s.heading), az = cos(s.heading);
      s.speed = near(s.speed, goal, dt * (s.speed > goal ? 5 : 3.2 / (0.6 + weight)));
      if (draughtOf(ball) !== null && water - ground(ball.x + ax * 0.1, ball.z + az * 0.1) > draughtOf(ball) + 0.02) { // off it floats
        ball.drift = { x: ax * s.speed * 0.8, z: az * s.speed * 0.8, y: 0, turn: 0 }; s.thing = null; s.going = s.speed; enter("ground"); return;
      }
      const bx = place.x - ball.x + ax * reach, bz = place.z - ball.z + az * reach, late = takes ? 1 - min(1, dt * 12, (dt * 5) / (hypot(bx, bz) || 1)) : 0, ox = bx * late, oz = bz * late; // how far it still is from its place behind it
      const x = ball.x + ax * s.speed * dt, z = ball.z + az * s.speed * dt, to = solid(x, z, ball.r * 0.94, place.y, ball), px = x - ax * reach, pz = z - az * reach, me = solid(px, pz, 0.24, place.y, ball);
      const front = roof(x + ax * ball.r, z + az * ball.r, place.y), high = max(2 * ball.r, isHeavy(ball) ? HEAD_TOP.Push : HEAD_TOP.Push_Low) + 0.05; // not where a friend has to crawl after it
      if (hypot(to.x - x, to.z - z) > 1e-6 || hypot(me.x - px, me.z - pz) > 0.02 || !rolls(ball, x, z) || front < high) {
        if (to.touch?.thing?.r) bump(ball, to.touch.thing, ax * s.speed, az * s.speed);
        stuck += dt; s.speed = s.going = 0; pushes(0, dt); place.x += ox / (late || 1) * (late - 1); place.z += oz / (late || 1) * (late - 1); return;
      }
      stuck = 0; Object.assign(ball, { x, z, y: ground(x, z) });
      place.x = px + ox; place.z = pz + oz;
      place.y += (floor(place.x, place.z, place.y) - place.y) * min(1, dt * 26);
      s.going = s.speed; pushes(takes ? 0.5 : 0, dt);
    },

    /** On a ring: on the water it goes where the friend paddles, slowly, and drifts on; over the snow it flies, faster than anybody runs. */
    ride(dt, want, input) {
      const { drift: d } = s.rides, before = s.heading, air = hovers(s.rides), most = SPEED.paddle * (input.run ? 1.4 : 1) * (1 - air) + (input.run ? SPEED.dash : SPEED.hover) * (0.9 + GRIP) * air;
      if (want.jump || want.press) { hopOff(want); return; }
      if (want.amount) {
        face(want.heading, dt * (2.4 + 2 * air));
        const on = most * want.amount * max(0, cos(turnTo(s.heading, want.heading))); d.x += sin(s.heading) * on * dt; d.z += cos(s.heading) * on * dt;
      } else s.heading += 0.05 * dt;
      s.rides.turn += s.heading - before; s.speed = hypot(d.x, d.z); s.going = want.amount ? s.speed : 0;
      if (s.since > 0.25) play(s.carries ? "Ring_Carry" : want.amount && air < 0.5 ? "Ring_Paddle" : "Ring_Sit", { fade: 0.4 });
    },
    hoist(dt) {
      const c = s.climbs, { ring } = c, share = min(1, played()), k = min(1, (c.time += dt) / ONTO), turn = PI * smooth(...RING.turns, share), wet = water > ground(ring.x, ring.z) + 0.05;
      if (c.told < 1 && share > 0.16) { c.told = 1; ring.drift.y -= 0.35; if (wet) tell("ripple"); }
      if (c.told < 2 && share > 0.87) { c.told = 2; ring.drift.y -= 0.6; tell(wet ? "splash" : "land"); }
      const face0 = atan2(ring.x - c.from.x, ring.z - c.from.z), to = c.heading + turnTo(c.heading, face0) * k + turn, x = ring.x - sin(to) * RING.back, z = ring.z - cos(to) * RING.back, y = ring.y - RING.up;
      s.heading = to; place.x = c.from.x + (x - c.from.x) * k; place.z = c.from.z + (z - c.from.z) * k; place.y = c.from.y + (y - c.from.y) * k;
      if (share < 1) return;
      s.heading = atan2(sin(to), cos(to)); Object.assign(place, { x: ring.x, y: ring.y + SITS, z: ring.z });
      s.climbs = s.thing = null; s.rides = ring; enter("ride"); play("Ring_Sit", { fade: 0 });
    },
    hop(dt) {
      const { from, to, high, then } = s.hop, u = min(1, s.since / 0.55), at = to();
      face(at.heading, dt * 7);
      place.x = from.x + (at.x - from.x) * u; place.z = from.z + (at.z - from.z) * u; place.y = from.y + (at.y - from.y) * u + 4 * high * u * (1 - u);
      if (u === 1) { s.hop = null; then(); }
    },

    swim(dt, want, input) {
      const { carries } = s;
      if (errands.length) { if (want.jump) { errands = []; if (s.thing?.hold < 1 && carries) drop(); s.thing = null; } else { if (errands[0](dt)) errands.shift(); return; } }
      if ((want.press || (want.jump && s.offer?.kind === "board")) && s.offer) { act(s.offer); return; }
      if ((want.duck && diving.starts()) || (want.jump && diving.skips())) return;
      const deep = water - ground(place.x, place.z), swims = want.amount > 0.12, run = input.run && swims;
      if (want.amount) face(want.heading, dt * (run ? 4 : 3.4));
      s.speed = near(s.speed, (carries ? (run ? SPEED.haul : SPEED.tow) : run ? SPEED.dart : SPEED.swim) * want.amount * max(0.25, cos(turnTo(s.heading, want.heading ?? s.heading))), dt * (run ? 4.2 : swims ? 2.6 : 1.4));
      go(sin(s.heading) * s.speed * dt, cos(s.heading) * s.speed * dt, { ahead: carries ? 0.5 : 0.35, r: 0.26 });
      if (swims || carries || s.since > long("Water_Pop") * 0.97) s.pops = false; // just up from below it shakes itself, unless it swims on at once
      if (s.pops) buoy(dt, "Water_Pop"); else if (swims && !carries && s.speed > (s.move.name === "Swim_Fast" ? 1.45 : 1.75)) buoy(dt, "Swim_Fast", clamp(s.speed / 2.7, 0.75, 1.2));
      else if (swims) buoy(dt, carries ? "Carry_Swim" : "Swim", clamp(s.speed / 0.45, 0.6, 2.4)); else buoy(dt, carries ? "Carry_Float" : "Float_Idle");
      if (deep < STANDS) { s.going = s.speed; s.rise = 0; enter("ground"); }
    },
  };

  /** Through the air: steers a little, holds on to walls, comes down on snow or water. */
  function drift(dt, want, top, agile, turning) {
    const guide = toys.guides(want);
    if (s.backs && !guide) { face(want.heading + PI, dt * turning); s.speed = near(s.speed, -SPEED.back * want.amount, dt * agile); }
    else if (guide) { if (!guide.near) { face(guide.heading, dt * 9); s.speed = near(s.speed, guide.speed * max(0.3, cos(turnTo(s.heading, guide.heading))), dt * 16); } else s.speed = near(s.speed, 0, dt * 14); }
    else {
      if (want.amount) face(want.heading, dt * turning);
      s.speed = near(s.speed, top * want.amount * max(0, cos(turnTo(s.heading, want.heading ?? s.heading))), dt * agile);
    }
    const { touch } = go(sin(s.heading) * s.speed * dt, cos(s.heading) * s.speed * dt, held());
    if (want.amount > 0.3 && !s.carries && !s.backs && !s.flip && climbable(touch) && s.since > 0.12 && -(touch.x * sin(s.heading) + touch.z * cos(s.heading)) > 0.6) { hang(touch); return; }
    if (touch) s.speed *= 0.9;
    const before = place.y, over = s.rise > 0 ? roof(place.x, place.z, place.y) : 99;
    if (over < HIGH + 0.05) s.rise = 0;
    place.y += s.rise * dt;
    for (const ring of things) if (ring.seat && ring.drift && !ring.ready && s.rise < 0 && before >= ring.y + SITS && place.y < ring.y + 0.3 && hypot(ring.x - place.x, ring.z - place.z) < 0.7 * ring.wide) { sitOn(ring, 0.6 * s.speed); return; } // comes down right on it
    if (toys.catches(before)) return;
    const under = floor(place.x, place.z, before);
    if (place.y <= under && s.mode === "air" && toys.bounces(-s.rise)) return;
    if (water - under > SWIMS) {
      if (place.y < water - WATER.Swim) { s.rise = max(s.rise, -2.4); splashIn(); }
    } else if (place.y <= under) {
      const soft = s.rise > -1.3; place.y = under; s.rise = 0; s.speed *= 0.75;
      tell("land"); enter("land"); play(jumps("Land"), { speed: soft ? 1.7 : 1.15, fade: 0.08, again: true });
    }
  }

  function moment(dt, input, last = true) { // `last`: the last one before the next picture
    const { x = 0, z = 0 } = input, amount = min(1, hypot(x, z)), pressed = (key) => !!input[key] && !was[key];
    const want = { amount: amount < 0.1 ? 0 : amount, heading: amount ? atan2(x, z) : undefined, jump: pressed("jump"), press: pressed("action"), extra: pressed("extra"), duck: pressed("crouch"), trick: input.trick && input.trick !== was.trick && (!PAIRS[input.trick] || s.others?.partner(place)) ? input.trick : pressed("extra") && s.mode !== "swing" && s.mode !== "tennis" ? "Roll_Over" : null }; // a hug needs somebody; the key for hyper speed rolls everywhere else
    if (want.heading === undefined) want.heading = s.heading;
    if (want.amount && ["ground", "air", "land", "tumble"].includes(s.mode)) { const way = toys.leads(want.heading, dt); if (way === "stay") { want.amount = 0; want.heading = s.heading; } else want.heading = way; } else toys.leads(null);
    was = { jump: input.jump, action: input.action, extra: input.extra, crouch: input.crouch, trick: input.trick };
    if (want.trick) wish = { trick: want.trick, left: 2 }; else wish.left -= dt;
    wantsJump = want.jump ? 0 : wantsJump + dt; offGround += dt; s.since += dt;
    const before = s.heading;
    // Backwards it only walks. Whoever runs, or looks another way, turns round first; on a slide too.
    s.backs = Boolean(input.back && want.amount && !input.run && ["ground", "air", "land", "spring"].includes(s.mode) && !errands.length && cos(turnTo(s.heading, want.heading)) < (s.backs ? -0.15 : -0.6) && !walksOn());
    toys.begin(dt); modes[s.mode](dt, want, input); if (!AIRY.has(s.mode)) s.soars = null; if (s.mode === "ground") waters.takes?.(walksOn()); rollOn(dt); floatOn(dt); toys.step(dt); treats.step(dt); waters.step(dt); snowman.step(dt); tent.step(dt); sports.step(dt); tennis.step(dt); hugs(dt); skating.step(dt, input.night); gestures(dt);
    if (s.partner && !errands.length && s.mode !== "pair") { s.others.forget(s.partner); s.partner = null; }
    s.shows = s.mode === "pair" ? { trick: s.move.name, id: s.shows?.trick === s.move.name ? s.shows.id : s.move.id, share: played() } : s.mode === "trick" ? { trick: s.move.name, id: s.move.id, share: played() } : s.mode === "whirl" ? { trick: "Skate_Spin", id: s.move.id, share: played() } : s.mode === "tumble" ? { trick: "Roll_Over", id: s.move.id, share: played() } : s.mode === "gesture" ? { trick: s.showing, id: s.move.id, share: played() } : s.flip?.asked ? { trick: s.flip.trick, id: s.move.id, share: s.flip.share } : s.arms.length && !s.arms.at(-1).over ? { trick: s.arms.at(-1).name, id: s.arms.at(-1).id, share: s.arms.at(-1).share } : null;
    s.others?.step(dt, s);
    if (!["swing", "slide", "fling", "rapids", "dive", "leap", "mounts", "shreds"].includes(s.mode)) {                             // on the slide it leans a little with it
      const bed = walksOn(), lean = bed ? 0.6 * bed.p.down : 0, way = bed ? turnTo(s.heading, bed.p.heading) : 0;
      // Rolling it lies on the ground all round, so it tips with it all the way.
      const share = s.mode === "tumble" ? played() : 0, ball = smooth(0.02, 0.18, share) * (1 - smooth(0.8, 0.95, share)), rests = lean * cos(way), tips = ball && onward({ ...place, heading: s.heading, bed }, 0).tip;
      s.tip += (rests + (tips - rests) * ball - s.tip) * min(1, dt * (ball ? 22 : 9)); s.bank += (-lean * sin(way) - s.bank) * min(1, dt * 9);
      if (s.rolls && s.mode === "trick") {                                   // the roll there and back, laid over the ground: where it is on that way, and how far on the move itself has gone
        const { from, far } = s.rolls, t = played(), gone = rolledFar(t), over = smooth(0.05, 0.11, t) * (1 - smooth(0.33, 0.4, t)) + smooth(0.56, 0.62, t) * (1 - smooth(0.85, 0.92, t)), to = onward(from, gone * far);
        Object.assign(s.rolls, { x: to.x, y: s.rolls.gone === undefined ? to.y : s.rolls.y + (to.y - s.rolls.y) * min(1, dt * 26), z: to.z, heading: to.heading, bed: to.bed, tip: s.tip + (to.tip - s.tip) * over, gone: gone * ROLLED });
      } else s.rolls = null;
    }
    if (s.flip) turnsOver(dt); if (!AIRY.has(s.mode)) lifted = false; tricks.step(dt);
    if (s.mode === "ground" || s.mode === "glide") s.bounced = false;
    for (const thing of things) if (thing.opens < 1) thing.opens = min(1, thing.opens + dt / 0.9);
    if (s.others) { s.gifts.of = s.others.friends.length; const given = s.others.friends.filter(({ got }) => got).length; if (given === s.gifts.of && s.gifts.given === given - 1) { s.others.party(); tell("party"); } s.gifts.given = given; }
    renews(dt);
    if (s.rides) { const k = min(1, dt * 14); place.x += (s.rides.x - place.x) * k; place.z += (s.rides.z - place.z) * k; place.y = s.rides.y + SITS; }
    if (last) { s.offer = offer(); s.extra = tennis.extra() ?? toys.extra(); s.dips = diving.offers(); } // that is for the buttons
    s.lean += (clamp(turnTo(before, s.heading) / dt, -2, 2) * { glide: 0.2, ground: running ? 0.045 : 0, skate: 0.055 + 0.03 * s.speed, dive: 0.1 + 0.05 * s.speed, swim: 0.05 * max(0, s.speed - 1.2) }[s.mode] - s.lean || -s.lean) * min(1, dt * 6);
    s.posture = posture;
    const over = s.mode === "over" ? smooth(0.05, 0.95, played()) : 0;
    s.focus.x = place.x + sin(s.heading) * LEDGE_FORWARD * over; s.focus.z = place.z + cos(s.heading) * LEDGE_FORWARD * over; s.focus.y = place.y + LEDGE * over;
    if (s.dives) { s.focus.x = s.dives.x; s.focus.y = s.dives.y - 0.5; s.focus.z = s.dives.z; }
    if (s.climbs) { const { ring } = s.climbs, on = smooth(0.12, 0.8, played()); s.focus.x += (ring.x - place.x) * on; s.focus.z += (ring.z - place.z) * on; s.focus.y += (ring.y + SITS - place.y) * on; }
  }

  /** New gifts: the open ones go, and closed ones wait in other places. */
  let renewing = 0, turn = world.turn ?? 0;
  s.again = () => { if (!renewing && s.others && s.gifts.given === s.gifts.of) renewing = 1e-6; };
  function renews(dt) {
    if (!renewing) return;
    const before = renewing; renewing = min(2, renewing + dt / 0.6); const gifts = things.filter((thing) => thing.size && !thing.tea && thing !== s.carries);
    if (before < 1 && renewing >= 1) {
      turn++; s.others.again();
      gifts.forEach((thing, i) => { const [x, z, y] = world.spots[(turn * 5 + i) % world.spots.length]; Object.assign(thing, { x, z, y: y ?? max(ground(x, z), water - draughtOf(thing)), opens: undefined, on: null, drift: null, tilt: null, turn: x }); });
    }
    for (const thing of gifts) thing.shown = abs(1 - renewing);
    if (renewing >= 2) { renewing = 0; for (const thing of gifts) thing.shown = 1; }
  }

  s.step = (dt, input = {}) => {
    const parts = max(1, Math.ceil(min(dt, 0.1) * 60 - 0.01));
    for (let i = 0; i < parts; i++) moment(min(dt, 0.1) / parts, input, i === parts - 1);
    return s;
  };
  /** How it is here now, so that another friend can go on from here: a world's own `start` and `things`. */
  s.leave = () => {
    const { carries } = s;
    if (carries) { carries.x = place.x + sin(s.heading) * aheadOf(carries); carries.z = place.z + cos(s.heading) * aheadOf(carries); carries.turn = s.heading; carries.y = max(floor(carries.x, carries.z, place.y), water - draughtOf(carries)); }
    if (s.dives) Object.assign(place, { x: s.dives.x, y: s.dives.y - 0.5, z: s.dives.z });
    return { start: { ...place, heading: s.heading, rides: (s.rides ?? s.climbs?.ring)?.id }, homes: s.others?.homes(), turn, snowman: s.snowman.state(), tent: s.tent.state(), tricks: s.tricks.state(), ice: ice.state(),
      things: () => things.map(({ hold, held, by, roll, drift, tilt, lies, ready, alone, afloat, passenger, perch, fast, dip, shown, gone, idle, ...thing }) => {
        if (by === "game") return { ...thing, y: ground(thing.x, thing.z) };                       // in the middle of a game: then it lies there
        if (thing.tea && (by || gone)) return { ...thing, ...thing.spot, on: "cafe", fill: 1 };
        const f = by && s.others.friends.find(({ id }) => id === by); // still in somebody's paws: then it lies in front of them, open
        return f ? { ...thing, x: f.x + sin(f.heading) * CARRY.ahead, z: f.z + cos(f.heading) * CARRY.ahead, opens: 1 } : thing;
      }) };
  };
  /** Where the ground lies under a place: for the friend's shadow and the camera. */
  s.floor = floor;
  /** The ground around it, for all that lies down on it while it rolls or stands on its head. On a slide that is the slide, also where it is much higher or lower, and a
   * little above it: what lies there lies flat, and the slide is round. */
  s.under = (x, z) => { const { bed = walksOn(), y = place.y } = s.rolls ?? {}; const on = bed && toys.under(x, z, bed); return on ? on + 0.05 : floor(x, z, y); };
  const own = things.find(({ id, seat }) => seat && id === world.start.rides);
  if (own) { own.drift = { x: 0, z: 0, y: 0, turn: 0 }; s.rides = own; s.mode = "ride"; s.move.name = "Ring_Sit"; }
  return s;
}
