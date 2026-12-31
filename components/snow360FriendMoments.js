/**
 * Which move a friend plays when nobody steers it: calm breathing, now and then a little move, a yawn when nobody has
 * touched anything for a while, and special moves at special moments (a new outfit, a great run).
 *
 *   durationOf  move name -> seconds (undefined: this friend can't do it, so it is skipped)
 *   opening     moves to start with
 *   little      small moves for in between, `every` so many seconds
 *   yawnAfter   seconds without wake() until the friend gets sleepy
 */
import { SNOW_MOVES } from "./snow360SnowFold.js";

const FADE = 0.3;
const HARD = new Set([ // headgear that would break rather than be squashed
  "space-helmet", "cherry-helmet", "aqua-velocity-helmet", "titan-helmet", "surf-wave-helmet", "surf-jelly-helmet", "surf-sunset-helmet", "festive-demon-horns", "demonette-princess-horns",
]);

/** Would a friend do this move by itself in these clothes? Clapping and tumbling need both paws, and nobody stands on a hard helmet. */
export function likesMove(move, outfit) {
  if (move === "Clap_Hands") return !outfit?.held;
  return !SNOW_MOVES.has(move) || !(outfit?.held || Object.values(outfit || {}).some((item) => HARD.has(item)));
}

export const WELCOME_MOMENTS = Object.freeze({
  opening: ["Wave_Hello", "Wave_Hello"],
  little: ["Clap_Hands", "Headstand", "Look_Around", "Roll_Over", "Wave_Hello", "Giggle", "HeadTilt_Curious", "Wave_Hello", "Shy_Wiggle", "Antenna_Wiggle"],
  every: 5, yawnAfter: 50,
});
export const STUDIO_MOMENTS = Object.freeze({ opening: [], little: [], every: 5, yawnAfter: 40 });
export const GREAT_RUN_MOMENTS = Object.freeze({
  opening: ["Victory_Cheer", "Clap_Hands", "Happy_Jump"],
  little: ["Victory_Cheer", "Clap_Hands", "Giggle", "Happy_Twirl", "Big_Hug"],
  every: 3, yawnAfter: 45,
});
export const RUN_OVER_MOMENTS = Object.freeze({
  opening: ["Shy_Wiggle"],
  little: ["Look_Around", "HeadTilt_Curious", "Wave_Hello", "Antenna_Wiggle"],
  every: 4, yawnAfter: 25,
});

export function createFriendMoments(durationOf, { opening = [], little = [], every = 6, yawnAfter = 40, rest = "Idle_Breathe" } = {}) {
  let queue = [...opening];
  let current = null;
  let left = 0;
  let gap = every;
  let quiet = 0; // seconds since somebody did something
  let turn = 0;
  let yawned = false;
  let id = 0;

  function begin(move) {
    const seconds = durationOf(move);
    if (!(seconds > 0)) return;
    current = move;
    left = Math.max(0, seconds - FADE);
    id++;
  }

  return {
    /** Do this move now. */
    play(move) { queue = [move]; current = null; quiet = 0; },
    /** Somebody is there: a sleepy friend waves. */
    wake() {
      if (yawned) { queue = ["Wave_Hello"]; current = null; yawned = false; }
      quiet = 0;
    },
    /** The move for this frame; a new `id` means it starts from the beginning. */
    update(dt) {
      quiet += dt;
      if (current && (left -= dt) <= 0) { current = null; gap = every; }
      while (!current && queue.length) begin(queue.shift());
      if (!current && (gap -= dt) <= 0) {
        gap = every;
        if (quiet >= yawnAfter && !yawned) { yawned = true; begin("Sleepy_Yawn"); }
        else {
          if (quiet >= yawnAfter) yawned = false; // the next one is a yawn again
          if (little.length) begin(little[turn++ % little.length]);
        }
      }
      return { move: current || rest, id: current ? id : 0, fade: FADE };
    },
  };
}

/** Was this a run to cheer about? A new personal best that really went somewhere, or simply a very good score. */
export function isGreatRun({ gameMode, peakScore, coins }, previousBest) {
  const record = peakScore > previousBest;
  if (gameMode === "token") return coins >= 40 || (record && coins >= 12);
  return peakScore >= 12000 || (record && peakScore >= 4200);
}
