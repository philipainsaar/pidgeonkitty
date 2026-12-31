// Tennis with the cloud: from everywhere on the court it begins, every stroke meets the ball, misses are no trouble, and one can stop at any moment.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createExplorer } from "../components/snow360Explorer.js";
import { BLOCKS, EDGE, LAMPS, MEADOW, SNOWMAN, SPORTS, START, TREES, createThings, fromMid, ground, homesFor } from "../components/snow360Meadow.js";
import { COURT, PEARLS, RALLY, STROKE, TENNIS_BALL } from "../components/snow360Tennis.js";
import { NEEDS_PAWS, PLAY_ONCE } from "../components/snow360OpenMoves.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), { PI, hypot, sin, cos, abs, atan2 } = Math, spot = SPORTS.tennis;
const lengths = Object.fromEntries(JSON.parse(fs.readFileSync(path.join(root, "art/character/control_rig/aliens_motion.json"))).clips.map(({ name, duration }) => [name, duration]));
const at = (ahead, side = 0) => ({ x: spot.x + sin(spot.turn) * ahead + cos(spot.turn) * side, z: spot.z + cos(spot.turn) * ahead - sin(spot.turn) * side });
const seen = (p) => { const dx = p.x - spot.x, dz = p.z - spot.z; return { ahead: dx * sin(spot.turn) + dz * cos(spot.turn), side: dx * cos(spot.turn) - dz * sin(spot.turn) }; };

/** Somebody on the court. `hits` = how many balls it hits, `late` = how many seconds before the ball is there it presses. */
function player(ahead, side = 0, { hits = 99, late = 0.7 } = {}) {
  const p = at(ahead, side), friend = createExplorer({ ...MEADOW, homes: homesFor("alien-cat"), start: { ...p, heading: atan2(spot.x - p.x, spot.z - p.z) } }, lengths), { tennis } = friend, wrong = new Set(), calls = [], heard = [], strokes = []; let event = friend.event, was = null, time = 0;
  const go = (seconds, input = {}, until) => {
    for (let k = 0; k < seconds * 60; k++) {
      const { game } = tennis, press = game?.open && game.count <= hits && game.left <= late && !game.pressed; friend.step(1 / 60, press ? { ...input, action: true } : input); time += 1 / 60; if (friend.event !== event) { event = friend.event; heard.push(event.kind); }
      const b = tennis.ball, now = tennis.calls.splice(0).map((c) => c.kind); calls.push(...now); if (!lengths[friend.move.name]) wrong.add(`no move ${friend.move.name}`);
      if (![b.x, b.y, b.z, tennis.racket.grip, tennis.wall.push].every(Number.isFinite)) wrong.add("no number"); if (b.y < ground(b.x, b.z) + b.r - 0.03) wrong.add("in the snow"); if (was && hypot(b.x - was.x, b.y - was.y, b.z - was.z) > 0.3) wrong.add(`jumps ${hypot(b.x - was.x, b.y - was.y, b.z - was.z).toFixed(2)} m`); if (b.y < COURT.net + b.r && was && seen(b).ahead * seen(was).ahead < 0 && abs(seen(b).side) < COURT.wide) wrong.add("through the net");
      was = { x: b.x, y: b.y, z: b.z }; if (now.includes("pock")) { const h = friend.heading, dx = b.x - friend.place.x, dz = b.z - friend.place.z; strokes.push({ share: tennis.share, move: friend.move.name, ahead: dx * sin(h) + dz * cos(h), right: -dx * cos(h) + dz * sin(h), up: b.y - friend.place.y, side: seen(friend.place).side, time }); }
      if (until?.(friend)) return true;
    }
    return false;
  };
  return { friend, tennis, go, calls, heard, strokes, press: () => go(1 / 60, { action: true }), fine: (where = "") => assert.deepEqual([...wrong], [], where) };
}

test("the court is flat and free, away from the first view, and its ball belongs to the meadow", () => {
  for (let a = -3; a <= 3.5; a += 0.5) for (let w = -2; w <= 2; w += 0.5) { const p = at(a, w); assert.ok(abs(ground(p.x, p.z)) < (a < -0.4 ? 0.3 : 0.012), `flat at ${a}, ${w}`); }
  for (const t of [...TREES, ...LAMPS]) { const { ahead, side } = seen(t); assert.ok(!(ahead > -3 && ahead < 4 && abs(side) < 2 + t.r), "nothing stands in the way"); } for (const b of BLOCKS) { const { ahead, side } = seen(b); assert.ok(!(ahead > -3 && ahead < 4 && abs(side) < 3), b.kind); }
  assert.ok(fromMid(at(-2.8).x, at(-2.8).z) < EDGE - 1); assert.ok(cos(atan2(spot.x - START.x, spot.z - START.z) - START.heading) < 0, "behind whoever starts"); for (const other of [SPORTS.goal, SPORTS.hoop, SNOWMAN]) assert.ok(hypot(other.x - spot.x, other.z - spot.z) > 5);
  const ball = createThings().find(({ play }) => play === "tennis"); assert.equal(ball.r, TENNIS_BALL); assert.ok(!ball.size, "not a gift"); assert.ok(PLAY_ONCE.has("Tennis_Swing") && !PLAY_ONCE.has("Tennis_Ready") && NEEDS_PAWS.has("Tennis_Swing") && NEEDS_PAWS.has("Tennis_Ready"));
});

test("from everywhere on the court it begins, and every stroke meets the ball where the racket is", () => {
  for (const [ahead, side] of [[1, 0], [2.3, -1.8], [3.4, 1.5], [4.6, 0], [4.2, -2.2]]) for (const late of [0.95, 0.6, 0.25, 0.1]) {
    const where = `${ahead}, ${side}, ${late}`, p = player(ahead, side, { late, hits: 11 }); p.go(0.1); assert.equal(p.friend.offer?.kind, "tennis", where); p.press(); assert.ok(p.go(40, {}, () => p.friend.mode === "ground" && p.strokes.length > 0), where);
    assert.equal(p.tennis.best, 12, `${where}: twelve in a row`); assert.equal(p.calls.filter((c) => c === "row").length, 1); assert.equal(p.calls.filter((c) => c === "party").length, 1); assert.equal(p.heard.filter((k) => k === "rally").length, 2);
    for (const s of p.strokes) { assert.equal(s.move, "Tennis_Swing"); assert.ok(abs(s.share - STROKE.meets) < 0.09, `${where}: ${s.share.toFixed(2)} of the stroke`); assert.ok(abs(s.ahead - STROKE.ahead) < 0.04 && abs(s.right - STROKE.right) < 0.04 && abs(s.up - STROKE.up) < 0.06, `${where}: ${s.right.toFixed(2)} right, ${s.up.toFixed(2)} up, ${s.ahead.toFixed(2)} ahead`); assert.ok(abs(s.side) < COURT.reach + 0.4); }
    assert.ok(new Set(p.strokes.map(({ side: a }) => a.toFixed(1))).size > 4, "it runs to and fro"); const gaps = p.strokes.slice(1).map(({ time }, i) => time - p.strokes[i].time); assert.ok(gaps[0] > gaps.at(-1) + 0.2 && gaps.at(-1) > 1.2, "a little quicker with time, never hectic");
    p.go(4); const { ball } = p.tennis; assert.deepEqual([ball.thing.x, ball.thing.z, ball.out, p.tennis.racket.grip, p.tennis.lit], [ball.home.x, ball.home.z, false, 0, 0], "everything is back in its place"); p.fine(where);
  }
});

test("a missed ball is no trouble, and one can go away at any moment", () => {
  for (const hits of [0, 1, 4]) { const p = player(2.3, 0, { hits }); p.go(0.1); p.press(); assert.ok(p.go(30, {}, () => p.strokes.length && p.friend.mode === "ground")); assert.equal(p.tennis.best, hits + 1); p.go(3); assert.equal(p.friend.offer?.kind, "tennis"); p.fine(); p.press(); assert.ok(p.go(6, {}, () => p.friend.mode === "tennis"), "and once more"); }
  for (const when of [0.3, 0.9, 1.6, 2.2, 2.9, 3.4, 4, 4.6]) for (const input of [{ x: 1, z: 1 }, { x: 0.5, z: 1, run: true }, { jump: true }]) { const p = player(2.6, 0.4); p.go(0.1); p.press(); p.go(when); p.go(1.6, input); if (p.friend.mode === "tennis") p.go(1, { x: 1, z: 1 }); /* a jump on the way there is not one yet */ p.go(3); assert.ok(["ground"].includes(p.friend.mode), `${when}: ${p.friend.mode}`); assert.ok(!p.tennis.game && !p.tennis.ball.out && p.tennis.racket.grip === 0); assert.ok(p.friend.place.y < 0.2); p.fine(`${when} ${JSON.stringify(input)}`); }
  assert.ok(PEARLS === 10 && RALLY.early > 0.8);
});

test("the ball rolls away when somebody runs into it, and comes back for the next game", () => {
  const { x, z } = at(...COURT.ball), friend = createExplorer({ ...MEADOW, homes: homesFor("alien-cat"), start: { x: x + 1.2, z, heading: -PI / 2 } }, lengths); for (let k = 0; k < 90; k++) friend.step(1 / 60, { x: -1, z: 0 }); const { thing } = friend.tennis.ball; assert.ok(hypot(thing.x - x, thing.z - z) > 0.6); assert.notEqual(friend.offer?.kind, "pick", "too small for both arms");
  for (let k = 0; k < 60; k++) friend.step(1 / 60); Object.assign(friend.place, at(2.8)); friend.heading = spot.turn + PI; friend.step(1 / 60); friend.step(1 / 60, { action: true }); for (let k = 0; k < 400 && !friend.tennis.count; k++) friend.step(1 / 60); assert.equal(friend.tennis.count, 1);
});

test("nobody walks through the net or the cloud", () => {
  for (const [from, to] of [[at(1.2, 0.3), at(-1.2, 0.3)], [at(-1.1, 0), at(-3.6, 0)], [at(-2.35, 2.4), at(-2.35, -2.4)]]) { const friend = createExplorer({ ...MEADOW, homes: homesFor("alien-cat"), start: { ...from, heading: 0 } }, lengths); for (let k = 0; k < 240; k++) { const before = seen(friend.place); friend.step(1 / 60, { x: to.x - friend.place.x, z: to.z - friend.place.z }); const now = seen(friend.place); assert.ok(!(before.ahead * now.ahead < 0 && abs(now.side) < COURT.wide - 0.1), "through the net"); assert.ok(hypot(now.side / 1.3, (now.ahead - COURT.wall) / 0.45) > 0.9, "in the cloud"); } }
});

test("another friend who goes on in the middle of a game finds the balls on the snow", () => {
  for (const when of [1.2, 2, 2.6, 3.1]) {
    const p = player(2.3); p.go(0.1); p.press(); p.go(when); const left = p.friend.leave(), next = createExplorer({ ...MEADOW, homes: homesFor("alien-bear"), start: left.start, things: left.things }, lengths), { ball } = next.tennis; for (let k = 0; k < 30; k++) next.step(1 / 60);
    assert.ok(!ball.out && !next.tennis.game && abs(ball.y - ball.r - ground(ball.x, ball.z)) < 0.02, `${when}: ${ball.y.toFixed(2)}`); assert.equal(next.things.filter(({ play }) => play).length, 3);
  }
});

test("on the court one may look anywhere, and the ball may lie anywhere; beside the court one looks to the net", () => {
  for (const [ahead, side] of [[1, 0], [2.6, -1.5], [3.2, 1.6], [0.9, 1.7]]) for (const heading of [0, 1.5, 3, -1.5]) {
    const p = player(ahead, side); p.friend.heading = heading; Object.assign(p.tennis.ball.thing, at(5.5, -3)); p.go(0.1); assert.equal(p.friend.offer?.kind, "tennis", `${ahead}, ${side}, looking ${heading}`);
    p.press(); assert.ok(p.go(12, {}, () => p.strokes.length > 1), `${ahead}, ${side}, looking ${heading}: it plays`); p.fine(`${ahead}, ${side}, looking ${heading}`);
  }
  const p = player(4.6, 0); p.friend.heading = spot.turn; p.go(0.1); assert.notEqual(p.friend.offer?.kind, "tennis");
});
