/**
 * Trick stars in the snow meadow: flips, waving high up, long hangs, bounces, big splashes, goals and baskets earn stars. Several in a row earn more and
 * more, and the friends cheer. Only numbers, a part of snow360Explorer.js; it watches, and never changes what the friend does.
 *
 *   friend.tricks   { total, combo, left, last, sprees }: all stars of this visit, how many tricks in a row, how long that still counts on the ground,
 *                   the last trick { id, kind, name, icon, stars, combo, row }, icons are names from snow360Pictures.js, `row` = those of all tricks of this row before it, and how often ten more stars were full
 */
const AIRY = new Set(["air", "glide", "fling", "boing"]), { floor, min, max } = Math;
/** So many stars make a star shower; how long the next trick may take on the ground; the most stars for one trick. */
export const SPREE = 10, WAITS = 2.5, MOST = 5;
/** So long in the air is a long hang; after the last one, once more every so many seconds. */
export const HANGS = [2.4, 5.5, 10], HANGS_ON = 6;
export const TRICKS_OF_THE_AIR = {
  Roll_Over: ["Flip", "flip"], Headstand: ["Sky headstand", "headstand"], Wave_Hello: ["Sky wave", "wave"], Clap_Hands: ["Sky clap", "clap"], hang: ["Long hang", "hang"], boing: ["Boing, boing, boing", "boing"], plunge: ["Big splash", "plunge"], pirouette: ["Pirouette", "pirouette"], dolphin: ["Dolphin dive", "dolphin"], goal: ["Goal", "goal"], hoop: ["Through the hoop", "hoop"], rally: ["Tennis", "tennis"],
};
const TIMES = ["", "", "Double ", "Triple ", "Super "];

export function createTrickStars(world, { s }) {
  const me = { total: world.tricks?.total ?? 0, combo: 0, left: 0, last: null, sprees: 0, state: () => ({ total: me.total }) };
  let row = [], up = 0, down = 0, hung = 0, boings = 0, same = 0, turns = null, event = s.event?.at ?? 0; const seen = new WeakMap();

  /** `more` stars on top: a ball from far away. */
  function earns(kind, more = 0) {
    const known = TRICKS_OF_THE_AIR[kind]; if (!known) return;
    me.combo = me.left > 0 ? me.combo + 1 : 1; me.left = WAITS; same = me.combo > 1 && me.last?.kind === kind ? same + 1 : 1;
    row = me.combo > 1 ? [...row, me.last.icon].slice(1 - MOST) : []; const stars = min(me.combo + more, MOST), before = floor(me.total / SPREE), [name, icon] = known; me.total += stars;
    me.last = { id: (me.last?.id ?? 0) + 1, kind, icon, stars, combo: me.combo, row, name: same > 1 && !["boing", "plunge", "hang"].includes(kind) ? TIMES[min(same, 4)] + name.toLowerCase() : name };
    if (floor(me.total / SPREE) > before) { me.sprees++; s.others?.cheers(s.place, 16); } else if (me.combo === 3 || me.combo === MOST) s.others?.cheers(s.place, 10);
  }

  return Object.assign(me, {
    step(dt) {
      const airy = AIRY.has(s.mode); if (airy) { up += dt; down = 0; } else { down += dt; up = hung = 0; if (down > 0.5) boings = 0; if (!s.sports?.busy && s.mode !== "tennis") me.left = max(0, me.left - dt); if (me.left === 0) me.combo = 0; } // in the air a row of tricks goes on
      // A flip counts when it has come all the way round.
      if (s.flip) turns = { trick: s.flip.trick, share: s.flip.share }; else if (turns) { if (turns.share > 0.9) earns(turns.trick); turns = null; }
      for (const one of s.arms) { const was = seen.get(one) ?? { high: airy, done: false }; seen.set(one, was); if (was.high && !was.done && airy && !one.over && one.share > 0.62) { was.done = true; earns(one.name); } }
      if (up > (HANGS[hung] ?? HANGS.at(-1) + HANGS_ON * (hung - HANGS.length + 1))) { hung++; earns("hang"); }
      if (s.event && s.event.at !== event) { event = s.event.at; if (s.event.kind === "boing" && ++boings % 3 === 0) earns("boing"); if (s.event.kind === "plunge" || s.event.kind === "pirouette" || s.event.kind === "dolphin") earns(s.event.kind); if (s.event.kind === "goal" || s.event.kind === "hoop") earns(s.event.kind, s.sports.more); if (s.event.kind === "rally") earns("rally", s.tennis.more); }
    },
  });
}
