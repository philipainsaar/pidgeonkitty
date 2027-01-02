/**
 * How far the moves for getting about carry a friend, so that paws and feet stay where they are put down.
 * All moves play in place, except Ledge_Up. Metres, for a friend of scale 1 whose front is +z; the friend's place is the snow
 * between its feet. Written by hand from tools/character/control_rig/moves.py; tests/snow360OpenMoves.test.mjs compares them.
 *
 *   on the ground   Walk (slow), Trot (a brisk walk), Scamper (a run), Walk_Back (steps backwards), Crouch_Idle, Crouch_Walk, Crawl
 *                   Roll_Forward out of a walk or a run and Roll_Backward out of steps backwards, once: the game moves the friend on (ROLLS)
 *   a jump          Jump_Start once, Jump_Air for as long as the friend is in the air, Jump_Land once. The game moves it up and down
 *                   and takes off when Jump_Start ends. In between once Flip_Forward, Flip_Backward or Headstand_Air (IN_THE_AIR).
 *   a wall          stand WALL in front of it, play Climb_Wall (slow) or Climb_Fast (a run up the wall) and move the friend up. With the edge LEDGE above the friend's
 *                   place: Ledge_Hold, then Ledge_Up once. After it the friend stands LEDGE higher and LEDGE_FORWARD further on:
 *                   move its place there and play the next move without a fade.
 *   sitting         Sit_Down once, Sit_Idle, Stand_Up once. On a bench: the friend's place is the top of the bench, near its front.
 *   carrying        the thing stands CARRY.ahead in front of the friend. Pick_Up once, Carry_Idle, Carry_Walk and Carry_Run, Put_Down once.
 *                   Carry_Low: the walk under something low. Carry_Jump_Start, Carry_Jump_Air, Carry_Jump_Land: a jump with it.
 *                   From CARRY.taken of Pick_Up to CARRY.left of Put_Down its middle is at carriedPlace(); in the first and the last
 *                   CARRY.ease seconds of that it goes over from its place on the snow, and back to one.
 *   pushing         Push, with the thing PUSH in front of the friend. It is no higher than the friend's chin (0.6 m), or round: a
 *                   snowball 1 m high begins at PUSH_ROUND. Push_Low: the same under something low. Push_Trot and Push_Run: a light
 *                   one, faster. Push_Heavy: a big heavy one, 1.4 to 1.5 m high, that begins at PUSH_HEAVY.
 *   in the water    Swim, Swim_Fast, Float_Idle: the friend's place is WATER[move] below the surface. Swim at about 0.45 m a second.
 *                   Water_Pop, once: comes up, a big breath, and shakes itself.
 *   under water     Dive_Down (once), Dive_Swim, Dive_Dash, Dive_Idle: they lie flat, the game tips them round the tummy (snow360Dive.js).
 *                   Carry_Swim, Carry_Float: the same with something floating between its paws.
 *                   Ring_Climb once: over the edge of a ring (RING), then Ring_Sit, Ring_Paddle, Ring_Carry: in it, 0.55 m from its
 *                   middle to its rim. The friend's place is the middle of the ring, SITS above its lowest point.
 *   from paw to paw Give_Gift and Get_Gift begin together, GIVE.apart from each other; in between (GIVE.over) the thing changes hands. Then
 *                   Hug_Gift once, Put_Down.
 *   playing         Sledge_Sit: sits on something flat, feet to the front. Slide_Down: the same, paws in the air. Swing: one swing there and back, its middle at 0 going forwards. Both begin with the
 *                   friend's place on what it sits on. Bounce_Air: high in the air. Pull_Idle, Pull_Walk, Pull_Run, Pull_Low: a rope in both paws.
 *   treats          Drink_Tea: a draught from what it carries, twice in a row looks natural. Sit_Drink: the same, sitting. Sit_Eat: three bites of
 *                   something between its paws. When it drinks and bites: SIPS and BITES in snow360Treats.js.
 *   together        Sit_Wave, Sit_Clap, Sit_Dance: the wave, clap and dance of somebody who sits, in the same time as the standing ones.
 *   ball games      Kick_Ball and Throw_Ball, once: when the foot meets the ball and when both paws have it: KICK, THROW and hands() in
 *                   snow360BallGames.js. Whoever carries a big ball keeps the arms of Throw_Ball round it (HUGS) over every other move.
 *                   Tennis_Ready between two strokes, Tennis_Swing once: STROKE in snow360Tennis.js.
 *   in the air      Glide, for as long as it sails; then Jump_Land. With something in its arms Carry_Glide, then Carry_Jump_Land.
 */
import { Vector3 } from "three";

/** Metres per second at normal speed. Play a move faster by the same factor when the friend goes faster. */
export const TRAVEL = { Walk: 0.4, Walk_Back: 0.76, Trot: 1.38, Scamper: 3.24, Crouch_Walk: 0.26, Crawl: 0.22, Climb_Wall: 0.19, Climb_Fast: 1.87, Carry_Walk: 0.57, Carry_Run: 3.00, Carry_Low: 0.33, Push: 0.29, Push_Low: 0.29, Push_Trot: 1.01, Push_Run: 2.93, Push_Heavy: 0.26, Pull_Walk: 1.38, Pull_Run: 3.24, Pull_Low: 0.33 };
/** How many seconds a roll on the way takes, by how fast the friend goes; at a run it is over sooner and gets farther, and out of a run it whizzes along. */
export const ROLLS = (speed) => Math.min(1, Math.max(0.64, 1.1 - 0.08 * speed));
/**
 * What a trick is in the air: the move (forwards, and backwards out of a jump backwards), and how many seconds it takes, at least and at
 * most. `edge`: with that much of the move, at both ends, it goes over and back in `over` seconds; the middle lasts as long as there is time.
 */
export const IN_THE_AIR = {
  Roll_Over: { moves: ["Flip_Forward", "Flip_Backward"], least: 0.5, most: 0.8 },
  Headstand: { moves: ["Headstand_Air"], least: 0.6, most: 1.7, edge: 0.3, over: 0.25 },
};
/** How far Roll_Over goes there and back, and how much of that (0..1) it has gone when `share` of the move is played. The game lays that way over hills and slides. */
export const ROLLED = 1.05;
export const rolledFar = (share) => {
  const back = share > 0.48, clamp = (v) => Math.min(1, Math.max(0, v)), soft = (u) => u * u * (3 - 2 * u);
  return back ? 1 - 0.5 * soft(clamp((share - 0.6) / 0.26)) - 0.5 * clamp((share - 0.6) / 0.27) : 0.5 * soft(clamp((share - 0.09) / 0.26)) + 0.5 * clamp((share - 0.08) / 0.27);
};
/** From a friend's place to the wall in front of it. */
export const WALL = 0.42;
/** From a friend's place up to the edge it holds on to. */
export const LEDGE = 0.64;
export const LEDGE_FORWARD = 0.75;
/** From a friend's place to what it pushes. */
export const PUSH = 0.44;
/** Something round is that much nearer: from a friend's place to its nearest side. Push_Heavy leans in with a longer reach. */
export const PUSH_ROUND = 0.36, PUSH_HEAVY = 0.385;
/** What a friend carries is up to `wide` m wide. taken / left: how far through Pick_Up it has it, and through Put_Down it lets go. */
export const CARRY = { ahead: 0.54, wide: 0.46, taken: 0.42, left: 0.58, ease: 0.4 };
/** How far apart two friends stand when one gives the other something, and from when to when (0..1 of the move) it changes paws. */
export const GIVE = { apart: 1.3, over: [0.42, 0.58] };
/**
 * Moves for two: both play the same one at the same moment, face to face, so far apart. In the move itself they leap to each other and back.
 * When it happens (0..1 of the move): the paws meet, the arms close, and from where they let go again.
 */
export const PAIRS = { Hug_Friend: { apart: 1.3, meets: 0.27, parts: 0.79 }, High_Five: { apart: 1.3, meets: 17 / 44, parts: null } };
/** A hard helmet needs that much more room (m) in a hug, or it goes into the cheek of the other one. A new helmet needs its line here. */
export const HELMET_ROOM = { "space-helmet": 0.15, "aqua-velocity-helmet": 0.1, "cherry-helmet": 0.07, "titan-helmet": 0.07, "surf-wave-helmet": 0.1, "surf-jelly-helmet": 0.1, "surf-sunset-helmet": 0.1 };
/** From a friend to the middle of the sledge it pulls; and how high the place of somebody who sits lies above the middle of a swing's seat and of a sledge's feet. */
export const ROPE = 1.55, SEAT_HIGH = { swing: 0.035, sledge: 0.2 };
/** From the lowest point of a ring up to the friend's place in it. */
export const SITS = 0.13;
/**
 * Ring_Climb begins with the friend `back` before the middle of the ring, looking at it, and `up` below its lowest point, and ends in the
 * seat. Meanwhile the game turns the friend round the middle of the ring (from `turns[0]` to `turns[1]` of the move) and tips the ring.
 */
export const RING = { back: 1,  up: 0.54, turns: [0.62, 0.86] };
const eased = (a, b, t) => { const u = Math.min(1, Math.max(0, (t - a) / (b - a))); return u * u * (3 - 2 * u); };
export const ringTilt = (share) => 0.17 * eased(0.1, 0.2, share) * (1 - eased(0.56, 0.72, share));
/** From a friend's place up to the surface of the water. */
export const WATER = { Swim: 0.49, Swim_Fast: 0.47, Float_Idle: 0.66, Water_Pop: 0.62, Carry_Swim: 0.42, Carry_Float: 0.52 };
/** These play once and keep their last pose. */
export const PLAY_ONCE = new Set(["Roll_Forward", "Roll_Backward", "Flip_Forward", "Flip_Backward", "Headstand_Air", "Jump_Start", "Jump_Land", "Carry_Jump_Start", "Carry_Jump_Land", "Ledge_Up", "Ring_Climb", "Sit_Down", "Stand_Up", "Pick_Up", "Put_Down", "Give_Gift", "Get_Gift", "Hug_Friend", "High_Five", "Skate_Spin", "Dive_Down", "Water_Pop", "Kick_Ball", "Throw_Ball", "Tennis_Swing"]);
/** Moves of somebody who sits, and the standing move each is made after: clothes and held things keep out of the way in the same manner. */
export const SAME_ARMS = { Sit_Wave: "Wave_Hello", Sit_Clap: "Clap_Hands", Sit_Dance: "Dance_Happy" };
/** What a friend also shows while it walks or runs on, and with which arms: 0 = the one that holds things, 1 = the other (snow360ArmLayer.js). */
export const ON_THE_GO = { Wave_Hello: [1], Clap_Hands: [0, 1] };
/** Both arms round a big ball: they stay as they are at this moment (0..1) of the move, whatever the rest of the friend does. */
export const HUGS = { name: "Throw_Ball", share: 0.16 };
/** So far ahead of the paws is then the middle of the ball. */
export const BIG_BALL = 0.3;
/** All moves whose arms can lie over another move. */
export const ARMS_OF = { ...ON_THE_GO, [HUGS.name]: [0, 1] };
/** Both paws are busy: a friend puts away what it holds. */
export const NEEDS_PAWS = new Set(["Throw_Ball", "Tennis_Ready", "Tennis_Swing", "Roll_Forward", "Roll_Backward", "Flip_Forward", "Flip_Backward", "Headstand_Air", "Sit_Clap", "Crawl", "Climb_Wall", "Climb_Fast", "Ledge_Hold", "Ledge_Up", "Pick_Up", "Carry_Idle", "Carry_Walk", "Carry_Run", "Carry_Low", "Carry_Jump_Start", "Carry_Jump_Air", "Carry_Jump_Land", "Carry_Glide", "Put_Down", "Push", "Push_Low", "Push_Trot", "Push_Run", "Push_Heavy", "Swim", "Swim_Fast", "Float_Idle", "Dive_Down", "Dive_Swim", "Dive_Dash", "Dive_Idle", "Water_Pop", "Carry_Swim", "Carry_Float", "Ring_Climb", "Ring_Sit", "Ring_Paddle", "Ring_Carry", "Give_Gift", "Get_Gift", "Hug_Gift", "Swing", "Pull_Idle", "Pull_Walk", "Pull_Run", "Pull_Low", "Drink_Tea", "Sit_Drink", "Sit_Eat", "Hug_Friend", "High_Five"]);
/** The top of a friend's head without ears and antennae, for low places: standing, crouching, crawling, pushing. Folded over they need 0.08 more. */
export const HEAD_TOP = { Walk: 1.51, Crouch_Walk: 1.34, Crawl: 1.15, Push: 1.5, Push_Low: 1.37, Carry_Low: 1.37 };

const paws = new WeakMap(), other = new Vector3();
/** The middle of the thing a friend carries, in the world: between its paws and a little in front of them (`ahead`; a big ball is farther out, BIG_BALL). */
export function carriedPlace(character, out = new Vector3(), ahead = 0.16) {
  if (!paws.has(character)) paws.set(character, ["Bone_011", "Bone_016"].map((name) => character.getObjectByName(name)));
  const [left, right] = paws.get(character);
  left.getWorldPosition(out).add(right.getWorldPosition(other)).multiplyScalar(0.5);
  return out.add(other.set(0, -0.01, 0.16).transformDirection(character.matrixWorld).multiplyScalar(ahead * character.getWorldScale(size).y));
}
const size = new Vector3();
