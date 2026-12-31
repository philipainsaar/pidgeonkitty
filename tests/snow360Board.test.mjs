// The snowboard in the meadow: taken from any side it is ridden up its little hill, through the rainbow and into the sky, where the slope begins.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createExplorer } from "../components/snow360Explorer.js";
import { BACK, BLOCKS, BOARD, LAMPS, MEADOW, START, TREES, createThings, ground, homesFor } from "../components/snow360Meadow.js";
import { BOARD_SIZE, BOW, RIDE } from "../components/snow360Board.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), { hypot, sin, cos, abs, atan2, PI } = Math;
const lengths = Object.fromEntries(JSON.parse(fs.readFileSync(path.join(root, "art/character/control_rig/aliens_motion.json"))).clips.map(({ name, duration }) => [name, duration]));
const f = { x: sin(BOARD.turn), z: cos(BOARD.turn) }, at = (ahead, side = 0) => ({ x: BOARD.x + f.x * ahead + f.z * side, z: BOARD.z + f.z * ahead - f.x * side });
const inside = ({ x, z }) => { const dx = x - BOARD.x, dz = z - BOARD.z; return { ahead: dx * f.x + dz * f.z, side: dx * f.z - dz * f.x }; };

function visit(start, more = {}) {
  const friend = createExplorer({ ...MEADOW, homes: homesFor("alien-cat"), start: { heading: 0, ...start }, ...more }, lengths), heard = [], modes = [], wrong = new Set(); let last = { ...friend.place }, event = friend.event;
  const go = (seconds, input = {}, until) => {
    for (let k = 0; k < seconds * 60; k++) {
      friend.step(1 / 60, typeof input === "function" ? input(friend) : input); const { place, board, move, mode } = friend, went = hypot(place.x - last.x, place.y - last.y, place.z - last.z);
      if (friend.event !== event) { event = friend.event; heard.push(event.kind); } if (modes.at(-1) !== mode) modes.push(mode);
      if (![place.x, place.y, place.z, friend.heading, friend.bank, board.x, board.y, board.z, board.tilt].every(Number.isFinite)) wrong.add(`no number in ${mode}`);
      if (went > 0.17) wrong.add(`jumps ${went.toFixed(2)} m in ${mode}`); if (!lengths[move.name]) wrong.add(`no move ${move.name}`);
      last = { ...place }; if (until?.(friend)) return true;
    }
    return false;
  };
  const to = (p) => ({ place }) => { const far = hypot(p.x - place.x, p.z - place.z) || 1; return { x: (p.x - place.x) / far, z: (p.z - place.z) / far }; };
  return { friend, go, to, heard, modes, wrong, press: () => go(1 / 60, { action: true }), fine: () => assert.deepEqual([...wrong], []) };
}

test("it is not in the first view of the meadow, but right behind whoever starts, and nothing stands in its way", () => {
  const dx = BOARD.x - START.x, dz = BOARD.z - START.z, h = START.heading, ahead = dx * sin(h) + dz * cos(h), right = dz * sin(h) - dx * cos(h);
  assert.ok(ahead < -6.8 && ahead > -9, `${ahead.toFixed(1)} m ahead: behind the camera, also behind the farther one of a phone`); assert.ok(abs(right) < 1.5, `${right.toFixed(1)} m to the side`);
  const { friend, go, to, press, fine } = visit(START); assert.ok(!friend.offer); assert.ok(go(6, to(BOARD), ({ offer }) => offer?.kind === "shred"), "turned round and straight on it is found"); fine();
  for (const t of [...TREES.map((t) => ({ ...t, top: t.high })), ...LAMPS.map((l) => ({ ...l, top: l.high }))]) { const { ahead: a, side } = inside(t); if (a > -0.8 && a < 12) assert.ok(abs(side) > t.r + 0.7 || BOARD.high + RIDE.up * (a - 2) / RIDE.most > t.top, `something high ${a.toFixed(1)} m ahead`); if (hypot(a - BOW.ahead, abs(side) - BOW.side) < t.r + BOW.foot + 0.1) assert.fail("something in the rainbow's foot"); }
  for (const b of BLOCKS) { const { ahead: a, side } = inside(b); if (a > -1 && a < 6) assert.ok(abs(side) > b.w / 2 + 0.7 && abs(side) > BOW.side + BOW.foot, b.kind); }
  for (const t of createThings()) assert.ok(hypot(t.x - BOARD.x, t.z - BOARD.z) > (t.r ?? 0.4) + 0.9, `${t.id} is too near`);
  assert.ok(abs(friend.board.y - BOARD_SIZE.long / 2 + BOARD_SIZE.stuck - ground(BOARD.x, BOARD.z)) < 1e-9 && friend.board.tilt === PI / 2, "it is stuck in the snow, upright");
});

test("from every side it hops on, and away it goes", () => {
  for (let a = 0; a < 6.2; a += 0.52) {
    const { friend, go, to, press, heard, modes, fine } = visit({ x: BOARD.x + 2.1 * sin(a), z: BOARD.z + 2.1 * cos(a) }); assert.ok(go(4, to(BOARD), ({ offer }) => offer?.kind === "shred"), `from ${a.toFixed(1)}`);
    assert.equal(friend.offer.label, "Ride the snowboard"); go(0.2); press(); assert.ok(go(4, {}, ({ mode }) => mode === "mounts"), "goes to it"); assert.equal(friend.move.name, "SnowboardRemount");
    assert.ok(go(2, {}, ({ mode }) => mode === "shreds")); assert.ok(abs(friend.board.tilt) < 0.3 && friend.board.on === 1); const { x, y, z } = friend.board; assert.ok(hypot(friend.place.x - x, friend.place.z - z) < BOARD_SIZE.back + 0.04 && abs(friend.place.y - y - BOARD_SIZE.soles) < 0.02, "its feet are on the board");
    let high = 0, middle = 9; assert.ok(go(3, {}, ({ board, place }) => { const p = inside(place); if (abs(p.ahead - BOW.ahead) < 0.2) middle = Math.min(middle, abs(p.side - BOARD_SIZE.back)); high = place.y; assert.ok(abs(p.side - BOARD_SIZE.back) < 0.03, "straight on"); return board.gone; })); assert.ok(middle < 0.08, "through the rainbow"); assert.ok(friend.board.flies && high > BOARD.high + 1.4, `${high.toFixed(1)} m high`);
    assert.ok(abs(atan2(sin(friend.heading - BOARD.turn + PI / 2), cos(friend.heading - BOARD.turn + PI / 2))) < 0.01, "sideways, as one stands on a board");
    for (const kind of ["jump", "land", "fly"]) assert.ok(heard.includes(kind), kind); assert.deepEqual(modes.slice(-2), ["mounts", "shreds"]); go(6); assert.ok(Number.isFinite(friend.place.y) && friend.place.y < 14); fine();
  }
});

test("it is quick, quicker with one more press; with full paws or from far away there is nothing to take", () => {
  const { friend, go, press } = visit(at(-1)); go(0.2); press(); let time = 0; go(9, {}, ({ board }) => { time += 1 / 60; return board.gone; }); assert.ok(time > 2 && time < 4.5, `${time.toFixed(1)} s`); assert.equal(friend.mode, "shreds");
  const soon = visit(at(-1)); soon.go(0.2); soon.press(); soon.go(4, {}, ({ mode }) => mode === "shreds"); assert.ok(!soon.friend.board.gone); soon.press(); assert.ok(soon.friend.board.gone);
  const full = visit(at(-1)), gift = full.friend.things.find(({ size, tea }) => size && !tea); full.friend.carries = gift; gift.hold = 1; full.go(0.2); assert.notEqual(full.friend.offer?.kind, "shred");
  const moved = visit(at(-1)); moved.go(0.2); moved.press(); moved.go(0.1); Object.assign(moved.friend.place, { x: 8.4, z: 12 }); moved.wrong.clear(); moved.go(3); assert.equal(moved.friend.mode, "ground", "whoever is far away by now does not fly there");
  const far = visit(at(-3)); far.go(0.2); assert.notEqual(far.friend.offer?.kind, "shred");
});

test("who comes back stands beside it, and it can be taken again; on foot nobody walks through it", () => {
  const { friend, go, press, fine } = visit(BACK); go(0.5); assert.equal(friend.mode, "ground"); assert.ok(hypot(friend.place.x - BACK.x, friend.place.z - BACK.z) < 0.02 && Math.abs(friend.heading - BACK.heading) < 0.02);
  assert.equal(friend.offer?.kind, "shred"); press(); assert.ok(go(9, {}, ({ board }) => board.gone), "once more"); fine();
  const walk = visit(at(-1.6)); let near = 9; walk.go(5, { x: f.x, z: f.z, run: true }, ({ place }) => { near = Math.min(near, hypot(place.x - BOARD.x, place.z - BOARD.z)); }); assert.ok(near > 0.3, `${near.toFixed(2)} m`); walk.fine();
  const foot = at(BOW.ahead, BOW.side), other = visit(at(BOW.ahead - 1.6, BOW.side + 0.05)); let least = 9; other.go(3, { x: f.x, z: f.z }, ({ place }) => { least = Math.min(least, hypot(place.x - foot.x, place.z - foot.z)); }); assert.ok(least > BOW.foot + 0.1, "around the foot of the rainbow");
});

test("things that lie before it are pushed aside", () => {
  const { friend, go, press } = visit(at(-1)), ball = friend.things.find(({ id }) => id === "ball-light"), p = at(1.3, 0.15); Object.assign(ball, { x: p.x, z: p.z, y: ground(p.x, p.z) }); go(0.2); press(); go(9, {}, ({ board }) => board.gone); go(1);
  assert.ok(hypot(ball.x - p.x, ball.z - p.z) > 0.5, "the ball rolls away");
});
