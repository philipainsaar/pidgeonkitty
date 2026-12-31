// The football goal and the basketball hoop in the meadow: the ball goes from the arms (or the snow) to the foot or between both paws, always in, and back again, without a jump. And the balls are things one can roll along, pick up and put down.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createExplorer } from "../components/snow360Explorer.js";
import { BLOCKS, LAMPS, MEADOW, POND, SNOWMAN, SPORTS, START, TREES, createThings, fromMid, ground, homesFor, EDGE } from "../components/snow360Meadow.js";
import { BALL, GOAL, HOOP, KICK, REACH, THROW, hands } from "../components/snow360BallGames.js";
import { ARMS_OF, HUGS, NEEDS_PAWS, PLAY_ONCE } from "../components/snow360OpenMoves.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), { PI, hypot, sin, cos, abs, atan2, max, min } = Math;
const lengths = Object.fromEntries(JSON.parse(fs.readFileSync(path.join(root, "art/character/control_rig/aliens_motion.json"))).clips.map(({ name, duration }) => [name, duration]));
const at = ({ x, z, turn }, ahead, side = 0) => ({ x: x + sin(turn) * ahead + cos(turn) * side, z: z + cos(turn) * ahead - sin(turn) * side });
const seen = ({ x, z, turn }, p) => { const dx = p.x - x, dz = p.z - z; return { ahead: dx * sin(turn) + dz * cos(turn), side: dx * cos(turn) - dz * sin(turn) }; };

/** The ball in both arms. */
const gives = (friend, kind) => { const { thing } = friend.sports.balls[kind]; friend.carries = thing; thing.hold = 1; friend.hugs = 1; return thing; };
/** Somebody who stands there, looking at the goal or the hoop. */
function player(spot, ahead, side = 0, held = null, off = 0) {
  const p = at(spot, ahead, side), friend = createExplorer({ ...MEADOW, homes: homesFor("alien-cat"), start: { ...p, heading: atan2(spot.x - p.x, spot.z - p.z) + off } }, lengths), { sports } = friend, wrong = new Set(), heard = [], calls = [], trail = []; if (held) gives(friend, held);
  const last = {}; let event = friend.event, time = 0;
  const go = (seconds, input = {}, until) => {
    for (let k = 0; k < seconds * 60; k++) {
      friend.step(1 / 60, input); time += 1 / 60; if (friend.event !== event) { event = friend.event; heard.push(event.kind); } calls.push(...sports.calls.splice(0).map((c) => c.kind)); if (!lengths[friend.move.name]) wrong.add(`no move ${friend.move.name}`);
      for (const [name, b] of Object.entries(sports.balls)) {
        if (![b.x, b.y, b.z, b.grip].every(Number.isFinite)) wrong.add(`no number: ${name}`); if (b.y < ground(b.x, b.z) + b.r - 0.03) wrong.add(`${name} is in the snow, ${(b.y - ground(b.x, b.z) - b.r).toFixed(2)}`);
        const was = last[name], went = was && hypot(b.x - was.x, b.y - was.y, b.z - was.z); if (was && was.out && b.out && went > 0.32) wrong.add(`${name} jumps ${went.toFixed(2)} m, ${friend.move.name}`); last[name] = { x: b.x, y: b.y, z: b.z, out: b.out }; if (b.out) trail.push({ time, name, x: b.x, y: b.y, z: b.z, move: friend.move.name, share: (friend.since * friend.move.speed) / lengths[friend.move.name], me: { ...friend.place, heading: friend.heading }, grip: b.grip });
      }
      if (until?.(friend)) return true;
    }
    return false;
  };
  return { friend, sports, go, heard, calls, trail, press: () => go(1 / 60, { action: true }), fine: () => assert.deepEqual([...wrong], []), clock: () => time };
}

test("they stand free, on flat snow, and out of the first view", () => {
  for (const [spot, from, to, wide] of [[SPORTS.goal, -1.4, 7, 2], [SPORTS.hoop, -1.3, 6, 1.6]]) {
    for (let a = from; a <= to; a += 0.5) for (let w = -wide; w <= wide; w += 0.5) { const p = at(spot, a, w); assert.ok(abs(ground(p.x, p.z)) < 0.012, `flat at ${a}, ${w}`); }
    for (const t of [...TREES, ...LAMPS]) { const { ahead, side } = seen(spot, t); assert.ok(!(ahead > from - 0.6 && ahead < to && abs(side) < wide + t.r), "nothing stands in the way"); }
    for (const b of BLOCKS) { const { ahead, side } = seen(spot, b); assert.ok(!(ahead > from && ahead < to && abs(side) < wide + 1), b.kind); }
    assert.ok(fromMid(spot.x, spot.z) < EDGE - 3); const dx = spot.x - START.x, dz = spot.z - START.z; assert.ok(cos(atan2(dx, dz) - START.heading) < 0, "behind whoever starts");
  }
  for (const thing of createThings().filter(({ play }) => !play)) { const p = at(SPORTS.hoop, 0), q = at(SPORTS.goal, 0); assert.ok(hypot(thing.x - p.x, thing.z - p.z) > 3 && hypot(thing.x - q.x, thing.z - q.z) > 3); }
  assert.ok(hypot(SNOWMAN.x - SPORTS.hoop.x, SNOWMAN.z - SPORTS.hoop.z) > 6); assert.ok(HOOP.r > BALL.basket + 0.1 && GOAL.high > 4 * BALL.foot, "the balls fit in");
});

for (const [kind, spot, held, field] of [["kick", SPORTS.goal, "foot", "foot"], ["throw", SPORTS.hoop, "basket", "basket"]]) for (const own of [true, false]) test(`${kind}: from everywhere it goes in and comes back, ${own ? "with the ball out of its arms" : "with the ball that lies there"}`, () => {
  const styles = new Set(), extra = new Set();
  for (const ahead of [1.3, 2.2, 3.4, 4.6, 5.8, 7]) for (const side of kind === "kick" ? [-0.98 * REACH.beside(ahead), -1.6, 0, 1.6, 0.98 * REACH.beside(ahead)] : [-1.6, 0, 1.6]) for (const nth of [0, 1, 2]) {
    if (kind === "throw" && abs(side) > 0.8 * ahead + 0.6) continue;
    const p = player(spot, ahead, side, own ? held : null), { sports, friend } = p, name = field, where = `${ahead}, ${side}, ${nth}`; sports.count[kind] = nth; p.go(0.2); if (!own && kind === "throw" && friend.offer?.kind === "pick") continue; /* right beside it one takes it first */ assert.equal(friend.offer?.kind, kind, where); p.press();
    assert.ok(p.go(8, {}, () => sports.balls[name].out), `${where}: the ball comes`); assert.ok(p.go(9, {}, () => !sports.busy), `${where}: and is back`); assert.ok(p.clock() < 11, `${where}: ${p.clock().toFixed(1)} s`);
    assert.deepEqual(p.heard.filter((k) => ["kick", "throw", "goal", "hoop"].includes(k)), [kind, kind === "kick" ? "goal" : "hoop"], where);
    // Where the foot meets it, and between both paws.
    const now = p.trail.filter((b) => b.name === name && b.move === (kind === "kick" ? "Kick_Ball" : "Throw_Ball")), before = now.filter((b) => b.share < (kind === "kick" ? KICK.meets : THROW.leaves)).at(-1), h = before.me.heading, dx = before.x - before.me.x, dz = before.z - before.me.z, far = dx * sin(h) + dz * cos(h), right = -dx * cos(h) + dz * sin(h);
    if (kind === "kick") { assert.ok(abs(far - KICK.ahead) < 0.05 && abs(right - KICK.right) < 0.04, `${where}: the foot meets it, ${far.toFixed(2)} ahead, ${right.toFixed(2)} to the right`); } else { const to = hands(before.share); assert.ok(abs(far - to.ahead) < 0.05 && abs(right) < 0.02 && abs(before.y - before.me.y - to.up) < 0.06, `${where}: between both paws`); }
    // Through it, and not through its posts.
    const flight = p.trail.filter((b) => b.name === name && b.time > before.time + 0.02), r = BALL[held];
    if (kind === "kick") { const line = flight.find((b) => seen(spot, b).ahead < 0), { side: w } = seen(spot, line); assert.ok(abs(w) + r <= GOAL.wide / 2 - GOAL.post + 0.03 && line.y + r <= GOAL.high - GOAL.post + 0.04, `${where}: between the posts, ${w.toFixed(2)}, ${line.y.toFixed(2)}`); assert.ok(flight.every((b) => seen(spot, b).ahead > -GOAL.deep - 0.1)); }
    else { const i = flight.findIndex((b, k) => k && b.y < HOOP.high && flight[k - 1].y >= HOOP.high), { ahead: a, side: w } = seen(spot, flight[i]); assert.ok(hypot(a, w) + r < HOOP.r + 0.02, `${where}: through the ring, ${hypot(a, w).toFixed(2)} from its middle`); assert.ok(flight.slice(0, i).every((b) => b.y > HOOP.high || seen(spot, b).ahead > HOOP.r + r || hypot(b.x - spot.x, b.z - spot.z) > HOOP.r + r - 0.08), `${where}: from above`); assert.ok(flight.every((b) => b.y < HOOP.high || seen(spot, b).ahead - r > -HOOP.board - 0.03), `${where}: not through the heart`); }
    for (const c of p.calls) if (["ping", "bonk", "rim"].includes(c)) styles.add(c); extra.add(sports.more);
    const { home, thing } = sports.balls[name]; assert.deepEqual([sports.balls[name].x, sports.balls[name].z, thing.x, thing.z], [home.x, home.z, home.x, home.z]); assert.ok(!friend.carries && !thing.by);
    p.go(4); assert.equal(friend.mode, "ground", where); p.fine();
  }
  assert.deepEqual([...extra].sort(), [0, 1, 2], "farther away it is worth more"); assert.deepEqual([...styles].sort(), kind === "kick" ? ["ping"] : ["bonk", "ping", "rim"]);
});

test("the ball in its arms says what is played where both can be reached; without one it is what the friend looks at", () => {
  const p = { x: -11.6, z: -20.4 }, stands = (held, to) => { const friend = createExplorer({ ...MEADOW, homes: homesFor("alien-cat"), start: { ...p, heading: atan2(to.x - p.x, to.z - p.z) } }, lengths); if (held) gives(friend, held); for (let k = 0; k < 9; k++) friend.step(1 / 60); return friend.offer?.kind; };
  const between = { x: -16, z: -24 }; assert.equal(stands("foot", between), "kick"); assert.equal(stands("basket", between), "throw"); assert.equal(stands(null, SPORTS.goal), "kick"); assert.equal(stands(null, SPORTS.hoop), "throw"); assert.equal(stands("foot", { x: 0, z: -10 }), "put");
  assert.ok(PLAY_ONCE.has("Kick_Ball") && PLAY_ONCE.has("Throw_Ball") && NEEDS_PAWS.has("Throw_Ball") && !NEEDS_PAWS.has("Kick_Ball")); assert.deepEqual([HUGS.name, HUGS.share, ARMS_OF[HUGS.name]], ["Throw_Ball", THROW.takes, [0, 1]]);
});

test("a ball is picked up anywhere, carried in both arms and put down again", () => {
  for (const [kind, x, z] of [["foot", 1.5, -10.5], ["basket", 1.5, -10.5], ["foot", -9, -20], ["basket", -13, -21]]) for (const from of [0, 2, 4]) {
    const friend = createExplorer({ ...MEADOW, homes: homesFor("alien-cat"), start: { x: x - 0.8 * sin(from), z: z - 0.8 * cos(from), heading: from } }, lengths), { thing } = friend.sports.balls[kind], step = (n, input = {}) => { for (let k = 0; k < n; k++) friend.step(1 / 60, input); };
    Object.assign(thing, { x, z, y: ground(x, z) }); step(3); assert.equal(friend.offer.kind, "pick", `${kind} ${from}`); step(1, { action: true }); let least = 1; for (let k = 0; k < 200 && !(friend.mode === "ground" && friend.carries); k++) step(1);
    assert.equal(friend.carries, thing); step(30); assert.equal(friend.hugs, 1); assert.ok(!["kick", "throw"].includes(friend.offer?.kind) || (kind === "foot" ? friend.offer.kind === "kick" : friend.offer.kind === "throw"));
    for (let k = 0; k < 90; k++) { step(1, { x: 0.4, z: 1 }); least = min(least, friend.hugs); } assert.equal(least, 1, "never lets go on the way"); assert.match(friend.move.name, /^Carry_/); step(20);
    if (friend.offer?.kind !== "put") continue; // before the goal or the hoop
    step(1, { action: true }); step(200); assert.ok(!friend.carries && friend.hugs === 0 && thing.hold === 0); const b = friend.sports.balls[kind]; assert.ok(hypot(thing.x - friend.place.x, thing.z - friend.place.z) < 1 && abs(b.y - b.r - ground(b.x, b.z)) < 0.03, "it lies in front of the friend");
  }
});

test("a ball beside the friend, or a step away, is picked up too", () => {
  for (const kind of ["foot", "basket"]) for (const [ahead, side] of [[0.2, 0.95], [0.2, -0.95], [0.6, 1.1], [1.55, 0], [-0.6, 0.2]]) {
    const me = { x: 1.5, z: -10.5 }, turn = 2, friend = createExplorer({ ...MEADOW, homes: homesFor("alien-cat"), start: { ...me, heading: turn } }, lengths), { thing } = friend.sports.balls[kind], where = `${kind} ${ahead} ${side}`, x = me.x + sin(turn) * ahead + cos(turn) * side, z = me.z + cos(turn) * ahead - sin(turn) * side;
    Object.assign(thing, { x, z, y: ground(x, z) }); for (let k = 0; k < 3; k++) friend.step(1 / 60, {}); assert.equal(friend.offer.kind, "pick", where); friend.step(1 / 60, { action: true }); let k = 0; while (k++ < 300 && !(friend.mode === "ground" && friend.carries)) friend.step(1 / 60, {}); assert.equal(friend.carries, thing, where); assert.ok(k < 240, `${where}: ${(k / 60).toFixed(1)} s`);
  }
});

test("a ball rolls along before whoever runs into it, never gets under its feet and lies still again; into the goal is a goal", () => {
  for (const run of [false, true]) for (const off of [0, 0.25]) {
    const friend = createExplorer({ ...MEADOW, homes: homesFor("alien-cat"), start: { x: -14.5, z: -24.5 + off, heading: PI / 2 } }, lengths), b = friend.sports.balls.foot, { thing } = b; Object.assign(thing, { x: -13, z: -24.5, y: ground(-13, -24.5) }); let nearest = 9, high = 0;
    for (let k = 0; k < 100; k++) { friend.step(1 / 60, { x: 1, z: 0, run }); nearest = min(nearest, hypot(thing.x - friend.place.x, thing.z - friend.place.z)); high = max(high, b.hop); }
    assert.ok(thing.x > friend.place.x - 0.3 || off, "it rolls on ahead"); assert.ok(nearest > 0.38, `${nearest.toFixed(2)} m from its middle`); assert.ok(friend.place.x > -14.5 + 1.8, "nobody is held up"); assert.ok(high < 0.5 && (!run || high > 0.03), `it hops ${high.toFixed(2)}`); assert.ok(friend.sports.calls.some((c) => c.kind === "dribble"));
    for (let k = 0; k < 240; k++) friend.step(1 / 60); assert.ok(!thing.roll && b.hop === 0, "and lies still");
  }
  const g = SPORTS.goal, p = at(g, 4.2), friend = createExplorer({ ...MEADOW, homes: homesFor("alien-cat"), start: { ...p, heading: g.turn + PI } }, lengths), b = friend.sports.balls.foot, q = at(g, 3); Object.assign(b.thing, { x: q.x, z: q.z, y: ground(q.x, q.z) }); let goals = 0, last = friend.event;
  for (let k = 0; k < 420; k++) { const ahead = seen(g, friend.place).ahead; friend.step(1 / 60, ahead > 1 ? { x: -sin(g.turn), z: -cos(g.turn), run: true } : {}); if (friend.event !== last) { last = friend.event; if (last.kind === "goal") goals++; } assert.ok(seen(g, b.thing).ahead > -GOAL.deep - 0.45, "not through the net"); }
  assert.equal(goals, 1); assert.deepEqual([b.thing.x, b.thing.z], [b.home.x, b.home.z], "and it hops out again");
});

test("a ball far away, in the water or somewhere high is there again for the next shot", () => {
  for (const [x, z, y] of [[8, 12], [0, 0], [SPORTS.goal.x + 3, SPORTS.goal.z, 2]]) {
    const p = player(SPORTS.goal, 4), { foot } = p.sports.balls; Object.assign(foot.thing, { x, z, y: y ?? ground(x, z), drift: x === 0 ? { x: 0, z: 0, y: 0, turn: 0 } : null }); p.friend.step(1 / 60); p.press(); assert.ok(p.go(8, {}, () => foot.out)); assert.ok(p.go(9, {}, () => !p.sports.busy)); assert.ok(p.heard.includes("goal")); assert.ok(!foot.thing.drift);
  }
});

test("whoever walks away leaves the ball to hop home, wherever it is by then; and nothing hangs when somebody jumps", () => {
  for (const [kind, spot, held] of [["kick", SPORTS.goal, "foot"], ["throw", SPORTS.hoop, "basket"]]) for (const when of [0.1, 0.5, 0.9, 1.4, 1.9, 2.4, 3]) for (const input of [{ x: 1, z: 0.4 }, { x: 1, z: 1, run: true }, { jump: true }]) {
    const p = player(spot, 5, 0.4, held); p.go(0.2); p.press(); p.go(when); p.go(1.5, input); p.go(2, { x: input.x ?? 0, z: input.z ?? 0 }); assert.ok(p.go(8, {}, () => !p.sports.busy && p.friend.mode === "ground"), `${kind} ${when}`); const { thing, home } = p.sports.balls[held]; assert.ok(p.friend.carries === thing || hypot(thing.x - home.x, thing.z - home.z) < 9); assert.ok(!thing.by && !p.sports.game); p.fine();
  }
  const full = player(SPORTS.hoop, 3), gift = full.friend.things.find(({ size, tea }) => size && !tea); full.friend.carries = gift; gift.hold = 1; full.go(0.2); assert.ok(!["kick", "throw"].includes(full.friend.offer?.kind), "with full paws nobody throws");
});

test("nobody walks through the net, the posts or the pole, and the goal can be walked into", () => {
  for (const [start, to] of [[at(SPORTS.goal, -3, 0.3), at(SPORTS.goal, 2)], [at(SPORTS.goal, -0.6, 3.4), at(SPORTS.goal, -0.6, -3)]]) { const friend = createExplorer({ ...MEADOW, homes: homesFor("alien-cat"), start: { ...start, heading: 0 } }, lengths); for (let k = 0; k < 200; k++) { friend.step(1 / 60, { x: to.x - friend.place.x, z: to.z - friend.place.z }); const { ahead, side } = seen(SPORTS.goal, friend.place); assert.ok(!(ahead < -0.1 && ahead > -GOAL.deep && abs(side) < GOAL.wide / 2 - 0.1), "through the net"); } }
  const friend = createExplorer({ ...MEADOW, homes: homesFor("alien-cat"), start: { ...at(SPORTS.goal, 2), heading: 0 } }, lengths), to = at(SPORTS.goal, -0.6); for (let k = 0; k < 200; k++) friend.step(1 / 60, { x: to.x - friend.place.x, z: to.z - friend.place.z }); assert.ok(seen(SPORTS.goal, friend.place).ahead < -0.3);
  assert.ok(max(...friend.sports.posts.map(({ r }) => r)) < 0.3 && min(...friend.sports.posts.map(({ top }) => top)) > 1.2);
});

test("into the pond a ball floats, and a friend in the water takes it along", () => {
  for (const kind of ["foot", "basket"]) {
    const friend = createExplorer({ ...MEADOW, homes: homesFor("alien-cat"), start: { x: POND.x + POND.r + 1.6, z: POND.z, heading: -PI / 2 } }, lengths), { thing } = friend.sports.balls[kind], step = (n, input = {}, until) => { for (let k = 0; k < n; k++) { friend.step(1 / 60, input); if (until?.()) return true; } return false; };
    Object.assign(thing, { x: POND.x + POND.r + 0.6, z: POND.z, y: ground(POND.x + POND.r + 0.6, POND.z) }); step(200, { x: -1, z: 0, run: true }, () => thing.drift); assert.ok(thing.drift, `${kind}: it is in the water`); step(120); assert.ok(abs(thing.y - (POND.level - 0.1)) < 0.05, "and floats");
    for (let k = 0; k < 900 && friend.offer?.kind !== "take"; k++) friend.step(1 / 60, { x: thing.x - friend.place.x, z: thing.z - friend.place.z }); assert.equal(friend.offer?.kind, "take"); step(1, { action: true }); step(200); assert.equal(friend.carries, thing); assert.equal(friend.hugs, 1); step(300, { x: 1, z: 0 }); assert.equal(friend.carries, thing, "and out of the water");
  }
});
