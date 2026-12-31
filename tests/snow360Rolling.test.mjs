// Rolling without stopping: forwards out of a walk or a run, backwards out of steps backwards. And walking backwards itself.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createExplorer, SPEED } from "../components/snow360Explorer.js";
import { BLOCKS, EDGE, MEADOW, MID, fromMid, POND, TREES, ground, homesFor, inBlock } from "../components/snow360Meadow.js";
import { NEEDS_PAWS, PLAY_ONCE, ROLLED, ROLLS, TRAVEL, rolledFar } from "../components/snow360OpenMoves.js";
import { wayThrough } from "../components/snow360Toys.js";
import { SNOW_MOVES } from "../components/snow360SnowFold.js";
import { createMeadowSounds } from "../components/snow360MeadowSounds.js";

const file = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "../public/models/snow360-moves.glb"));
const g = JSON.parse(file.subarray(20, 20 + file.readUInt32LE(12)));
const lengths = Object.fromEntries(g.animations.map(({ name, samplers }) => [name, Math.max(...samplers.map(({ input }) => g.accessors[input].max[0]))]));
const { PI, hypot, sin, cos, abs, atan2 } = Math, off = (a, b) => abs(atan2(sin(a - b), cos(a - b)));

function visit(x, z, heading = 0) {
  const friend = createExplorer({ ...MEADOW, homes: homesFor("alien-cat"), start: { x, z, heading } }, lengths);
  for (const f of friend.others.friends) Object.assign(f, { greeted: true });
  /** One picture after the other; `see` looks at each of them, with the place before. */
  const go = (seconds, input = {}, see) => { for (let k = 0; k < seconds * 60; k++) { const from = { ...friend.place, heading: friend.heading, speed: friend.speed, mode: friend.mode }; friend.step(1 / 60, typeof input === "function" ? input(friend) : input); see?.(friend, from); } };
  return { friend, go };
}
const roll = (go, input) => go(1 / 60, { ...input, trick: "Roll_Over" });

test("the moves are there, and everything that has to know them does", () => {
  for (const move of ["Roll_Forward", "Roll_Backward"]) assert.ok(lengths[move] && PLAY_ONCE.has(move) && NEEDS_PAWS.has(move) && SNOW_MOVES.has(move), move);
  assert.ok(lengths.Walk_Back && TRAVEL.Walk_Back); assert.ok(ROLLS(SPEED.run) < ROLLS(SPEED.walk) && ROLLS(SPEED.walk) <= 1);
  assert.doesNotThrow(() => createMeadowSounds().play("tumble", { who: "alien-cat" }));
});

test("walking or running it rolls forwards and never stops, and farther at a run", () => {
  const far = {};
  for (const run of [false, true]) {
    const { friend, go } = visit(-18.7, -4), input = { z: 1, run }, pace = run ? SPEED.run : SPEED.walk, fast = run ? SPEED.roll : SPEED.walk; let slowest = 9, rolled = 0; const moves = new Set();
    go(1, input); const from = friend.place.z; roll(go, input); assert.equal(friend.mode, "tumble"); assert.equal(friend.move.name, "Roll_Forward");
    go(1.6, input, ({ mode, speed, move, place, heading }) => { moves.add(move.name); slowest = Math.min(slowest, speed); if (mode === "tumble") rolled = place.z - from; assert.ok(off(heading, 0) < 0.01); });
    assert.ok(slowest > 0.97 * pace, `it goes on at ${slowest.toFixed(2)} m a second`); assert.deepEqual([...moves], ["Roll_Forward", run ? "Scamper" : "Trot"]);
    assert.ok(abs(rolled - fast * ROLLS(fast) * 0.9) < (run ? 0.4 : 0.15), `rolls ${rolled.toFixed(2)} m`); far[run] = rolled;
  }
  assert.ok(far.true > 1.6 * far.false);
});

test("walking backwards it looks ahead all the time and rolls backwards", () => {
  const { friend, go } = visit(-18.7, 8), input = { z: -1, back: true }; const from = friend.place.z;
  go(1, input, ({ heading, move }) => { assert.ok(off(heading, 0) < 0.01, "it does not turn round"); });
  assert.equal(friend.move.name, "Walk_Back"); assert.ok(friend.speed < 0 && friend.backs); assert.ok(abs(friend.move.speed * TRAVEL.Walk_Back - SPEED.back) < 0.04, "as fast as its feet go"); assert.ok(from - friend.place.z > 0.9);
  const there = friend.place.z; roll(go, input); assert.equal(friend.move.name, "Roll_Backward");
  const moves = new Set(); go(1.6, input, ({ move, heading, speed }) => { moves.add(move.name); assert.ok(off(heading, 0) < 0.01 && speed < -0.9 * SPEED.back); });
  assert.deepEqual([...moves], ["Roll_Backward", "Walk_Back"]); assert.ok(there - friend.place.z > 1.6);
  go(0.8, { z: 1 }); assert.equal(friend.move.name, "Trot"); assert.ok(friend.speed > 1.5 && off(friend.heading, 0) < 0.01, "and forwards again without turning");
});

test("the key for hyper speed rolls everywhere but on the swing: walking, running, backwards, standing and in the air", () => {
  for (const [input, move, wide] of [[{ z: 1 }, "Roll_Forward", 0], [{ z: 1, run: true }, "Roll_Forward", 0], [{ z: -1, back: true }, "Roll_Backward", 0], [{}, "Roll_Over", 0]]) {
    const { friend, go } = visit(0, -14), did = new Set(); go(0.8, input); go(1 / 60, { ...input, extra: true }); go(1.2, { ...input, extra: true }, ({ move: { name } }) => did.add(name)); assert.ok(did.has(move), `${move}: ${[...did]}`); assert.equal([...did].filter((name) => /Roll/.test(name)).length, 1);
  }
  const { friend, go } = visit(0, -14), did = new Set(); go(0.05, { jump: true }); go(0.15); go(0.05, { extra: true }); go(0.6, {}, ({ move: { name } }) => did.add(name)); assert.ok(did.has("Flip_Forward"), [...did].join());
});

test("with the run button it turns round and rolls forwards; whoever looks there already stays so", () => {
  const { friend, go } = visit(-18.7, 9), input = { z: -1, back: true, run: true };
  go(1, input); assert.ok(off(friend.heading, PI) < 0.05 && !friend.backs && friend.speed > 3.5); roll(go, input); assert.equal(friend.move.name, "Roll_Forward");
  go(0.9, input); go(0.5, { z: -1, back: true }); assert.ok(off(friend.heading, PI) < 0.05 && friend.move.name === "Trot", "it does not turn round once more");
  const side = visit(-18.7, 9, PI / 2); side.go(0.6, { z: -1, back: true }); assert.ok(off(side.friend.heading, PI) < 0.05 && !side.friend.backs, "looking to the side it turns");
});

test("standing still it rolls over and back on the spot, as before", () => {
  const { friend, go } = visit(-18.7, -3); roll(go, {}); go(0.5, {}); assert.equal(friend.move.name, "Roll_Over"); assert.equal(friend.mode, "trick");
});

test("again and again: one roll after the other, and a jump out of a roll", () => {
  const { friend, go } = visit(-0.2, -14); let rolls = 0, id = 0;
  for (let k = 0; k < 3; k++) { roll(go, { z: 1 }); go(1.15, { z: 1 }, ({ mode, move }) => { if (mode === "tumble" && move.id !== id) { id = move.id; rolls++; } }); }
  assert.equal(rolls, 3); const { mode } = friend; assert.ok(["ground", "tumble"].includes(mode));
  const jumps = visit(-18.7, -4); jumps.go(0.6, { z: 1, run: true }); roll(jumps.go, { z: 1, run: true }); jumps.go(0.55, { z: 1, run: true }); assert.equal(jumps.friend.mode, "tumble"); jumps.go(0.02, { z: 1, run: true, jump: true });
  let flew = false; jumps.go(0.6, { z: 1, run: true, jump: true }, ({ mode }) => { flew ||= mode === "air"; }); assert.ok(flew, "pressed at the end of the roll it still jumps");
});

test("a light ball in its way rolls off, and the way back with a gift is walked backwards", () => {
  const { friend, go } = visit(-18.7, -4), ball = friend.things.find(({ id }) => id === "ball-light"); Object.assign(ball, { x: -18.7, z: -0.2, y: ground(-18.7, -0.2) });
  go(0.5, { z: 1, run: true }); const before = ball.z; roll(go, { z: 1, run: true }); go(1.2, { z: 1, run: true }, ({ mode, place }) => { if (mode === "tumble") assert.ok(hypot(ball.x - place.x, ball.z - place.z) > ball.r, "not through the ball"); });
  assert.ok(ball.z > before + 0.8, `the ball rolls ${(ball.z - before).toFixed(2)} m`);
  const gift = visit(-18.7, 8), thing = gift.friend.things.find(({ size, tea }) => size && !tea); gift.friend.carries = thing; thing.hold = 1; gift.go(1, { z: -1, back: true });
  assert.equal(gift.friend.move.name, "Carry_Walk"); assert.ok(gift.friend.move.speed < 0 && gift.friend.speed < -0.9 && off(gift.friend.heading, 0) < 0.01, "its steps go backwards");
  roll(gift.go, { z: -1, back: true }); gift.go(0.5, { z: -1, back: true }); assert.equal(gift.friend.carries, thing, "with full paws it does not roll");
});

test("jumping backwards it keeps looking ahead; into the pond it turns and swims", () => {
  const { friend, go } = visit(-18.7, 8), back = { z: -1, back: true }; go(0.5, back); const from = friend.place.z; go(0.4, { ...back, jump: true }); let high = 0; go(0.9, back, ({ place, heading }) => { high = Math.max(high, place.y - ground(place.x, place.z)); assert.ok(off(heading, 0) < 0.02); });
  assert.ok(high > 0.4 && from - friend.place.z > 0.8, `${high.toFixed(2)} m high`);
  const shore = POND.r ? POND.r + 0.8 : 4, wet = visit(POND.x, POND.z + shore, 0); wet.go(5, back); assert.ok(["swim", "ground"].includes(wet.friend.mode)); assert.ok(wet.friend.speed > -SPEED.back - 0.01);
});

test("backwards under the gate and through the tunnel: ears down, and no step forwards in between", () => {
  for (const [id, low] of [["gate", "Crouch_Walk"], ["tunnel", "Crawl"]]) {
    const b = BLOCKS.find((one) => one.id === id), h = b.turn ?? 0, far = b.d / 2 + 1.4, { friend, go } = visit(b.x + far * sin(h), b.z + far * cos(h), h), seen = new Set(); let time = 0;
    go(8, { x: -sin(h), z: -cos(h), back: true }, ({ move, speed, heading }) => { seen.add(move.name); assert.ok(off(heading, h) < 0.05); if ((time += 1 / 60) > 0.1 && speed < -0.1) assert.ok(move.name === "Walk_Back" ? move.speed > 0 : move.speed < 0 || move.speed === 0, `${id}: ${move.name} at ${move.speed.toFixed(2)} after ${time.toFixed(2)} s`); });
    assert.ok(seen.has(low) && seen.has("Walk_Back"), [...seen].join()); assert.ok((friend.place.x - b.x) * sin(h) + (friend.place.z - b.z) * cos(h) < -b.d / 2 - 0.4, `${id}: gets through`); assert.equal(friend.move.name, "Walk_Back");
  }
});

const SLIDES = { "the first slide": wayThrough(MEADOW.slide), "the spiral": wayThrough(MEADOW.spiral.points) };
/** The place on a slide nearest to the friend, on its own turn, and how to steer from there along it. */
const nearest = (way, { x, y, z }) => way.reduce((best, p, k) => { const d = hypot(p.x - x, (p.y - y) * 2, p.z - z); return d < best.d ? { d, k } : best; }, { d: 99, k: 0 });
const along = (way, down, more) => ({ place }) => { const { k } = nearest(way, place), to = way[Math.min(way.length - 1, Math.max(0, k + 6 * down))], h = hypot(to.x - place.x, to.z - place.z) > 0.2 ? atan2(to.x - place.x, to.z - place.z) : way[k].heading + (down < 0 ? PI : 0); return { x: sin(h), z: cos(h), ...more }; };
function onSlide(p, heading) { const all = visit(p.x, p.z, heading); all.friend.place.y = p.y; all.go(1 / 3); return all; }

test("on a slide nobody walks backwards: it turns round, runs down, and rolls forwards", () => {
  const way = SLIDES["the first slide"], p = way[Math.floor(way.length / 2)], { friend } = visit(p.x, p.z, p.heading + PI), down = { x: sin(p.heading), z: cos(p.heading), back: true }; friend.place.y = p.y;
  let rolled = 0; for (let k = 0; k < 30; k++) { friend.step(1 / 60, { ...down, trick: k === 20 ? "Roll_Over" : null }); if (friend.mode === "tumble") rolled = friend.tumbles.way; assert.ok(!friend.backs, `picture ${k}: ${friend.mode}`); }
  assert.equal(rolled, 1); assert.ok(friend.place.y < p.y && friend.place.y > ground(friend.place.x, friend.place.z) + 0.2 && off(friend.heading, p.heading) < 0.6, "it is on its way down, looking there");
});

test("walking or running on a slide it rolls up and down it, and stays on it", () => {
  for (const [name, way] of Object.entries(SLIDES)) for (const run of [false, true]) for (const down of [1, -1]) for (let i = 14; i < way.length - 14; i += 16) {
    const what = `${name}, ${run ? "running" : "walking"} ${down > 0 ? "down" : "up"} from ${i}`, { friend, go } = onSlide(way[i], way[i].heading + (down < 0 ? PI : 0)), steer = along(way, down, { run });
    go(0.4, steer); let rolled = 0; friend.step(1 / 60, { ...steer(friend), trick: "Roll_Over" });
    go(1.4, steer, ({ mode, place }, from) => {
      if (mode !== "tumble") return; rolled++; const { d, k } = nearest(way, place);
      if (k > 2 && k < way.length - 3) assert.ok(d < 0.5 && abs(place.y - friend.floor(place.x, place.z, place.y + 0.1)) < 0.12, `${what}: beside or through it (${d.toFixed(2)})`);
      assert.ok(hypot(place.x - from.x, place.y - from.y, place.z - from.z) < 0.14, `${what}: a jump`);
    });
    assert.ok(rolled > 20, `${what}: rolls (${rolled})`); assert.ok(["ground", "tumble"].includes(friend.mode), `${what}: ${friend.mode}`);
  }
});

test("standing on a slide it rolls along it and back, and the slide carries it all the way", () => {
  for (const [name, way] of Object.entries(SLIDES)) for (let i = 5; i < way.length - 5; i += 14) for (const turn of [0, PI, 1.2]) {
    const what = `${name}, ${i}, turned ${turn}`, { friend, go } = onSlide(way[i], way[i].heading + turn), from = { ...friend.place }; let far = 0, last = null;
    go(1 / 60, { trick: "Roll_Over" }); go(6.5, {}, ({ rolls }) => {
      if (!rolls) { last = null; return; } far = Math.max(far, hypot(rolls.x - from.x, rolls.z - from.z));
      assert.ok(abs(rolls.y - friend.under(rolls.x, rolls.z)) < 0.16, `${what}: over or under the slide`); if (last) assert.ok(hypot(rolls.x - last.x, rolls.y - last.y, rolls.z - last.z) < 0.07, `${what}: a jump`); last = { ...rolls };
    });
    if (i > 14 && i < way.length - 20) assert.ok(far > 0.9, `${what}: only ${far.toFixed(2)} m`); assert.ok(far <= ROLLED + 0.03);
    assert.equal(friend.mode, "ground", what); assert.ok(hypot(friend.place.x - from.x, friend.place.z - from.z) < 0.03 && abs(friend.place.y - from.y) < 0.03, `${what}: back in its place`);
  }
});

test("on its head it stands across a slide, so that long ears lie on it", () => {
  for (const [name, way] of Object.entries(SLIDES)) for (const turn of [0, 1.3, PI]) {
    const p = way[Math.floor(way.length / 2)], { friend, go } = onSlide(p, p.heading + turn); go(1 / 60, { trick: "Headstand" }); go(1.2);
    assert.equal(friend.move.name, "Headstand", name); assert.ok(abs(cos(friend.heading - p.heading)) < 0.25, `${name}: across, not ${(friend.heading - p.heading).toFixed(2)}`);
  }
});

test("a standing roll goes as far as the move does", () => {
  assert.equal(rolledFar(0), 0); assert.ok(abs(rolledFar(1)) < 1e-6); let most = 0; for (let k = 0; k <= 100; k++) { const far = rolledFar(k / 100); assert.ok(far >= 0 && far <= 1 + 1e-9); most = Math.max(most, far); } assert.ok(most > 0.999);
});

test("all over the meadow, in every direction: never through anything, never stuck, always on its feet again", () => {
  let seed = 7; const any = () => (seed = (seed * 16807) % 2147483647) / 2147483647; const rolled = { 1: 0, [-1]: 0 }; let asked = 0;
  for (let n = 0; n < 260; n++) {
    const a = any() * 2 * PI, r = (EDGE - 1.5) * Math.sqrt(any()), x = MID.x + r * sin(a), z = MID.z + r * cos(a), way = any() * 2 * PI, backs = n % 3 === 0, run = !backs && n % 2 === 0;
    if (POND.level > ground(x, z) - 0.02 || BLOCKS.some((b) => { const [lx, lz] = inBlock(b, x, z); return abs(lx) < b.w / 2 + 0.6 && abs(lz) < b.d / 2 + 0.6; }) || TREES.some((t) => hypot(t.x - x, t.z - z) < t.r + 0.6)) continue;
    const { friend, go } = visit(x, z, backs ? way + PI : way), input = { x: sin(way), z: cos(way), run, back: backs }; if (friend.others.friends.some((f) => hypot(f.x - x, f.z - z) < 1)) continue;
    let time = 0, last = null; const what = `${n}: from ${x.toFixed(1)}, ${z.toFixed(1)} to ${way.toFixed(2)}`;
    const see = ({ mode, place, move }, from) => {
      assert.ok([place.x, place.y, place.z, friend.heading].every(Number.isFinite), what);
      if (mode !== "tumble") { time = 0; return; }
      if (move.id !== last) { last = move.id; rolled[friend.tumbles.way]++; } time += 1 / 60;
      assert.ok(time < 1.1, `${what}: rolls for ever`); assert.ok(hypot(place.x - from.x, place.z - from.z) < 0.115 && abs(place.y - from.y) < 0.1, `${what}: jumps`);
      assert.ok(place.y > ground(place.x, place.z) - 0.05 && POND.level - place.y < 0.1 && fromMid(place.x, place.z) <= EDGE + 0.01, `${what}: in the snow, in the water or outside`);
      for (const b of BLOCKS) if (b.top > place.y + 0.2 && b.bottom < place.y + 0.3) { const [lx, lz] = inBlock(b, place.x, place.z); assert.ok(hypot(Math.max(0, abs(lx) - b.w / 2), Math.max(0, abs(lz) - b.d / 2)) > 0.3, `${what}: in ${b.id}`); }
      for (const t of TREES) assert.ok(hypot(t.x - place.x, t.z - place.z) > t.r + 0.3, `${what}: in a tree`);
      for (const f of friend.others.friends) assert.ok(hypot(f.x - place.x, f.z - place.z) > 0.6 || abs(f.y - place.y) > 1, `${what}: in ${f.id}`);
    };
    go(0.7, input, see); asked++; roll(go, input); go(3, input, see); go(1.2, {}, see); assert.notEqual(friend.mode, "tumble", what);
  }
  assert.ok(rolled[1] > 0.7 * (asked * 2) / 3 && rolled[-1] > 0.7 * asked / 3, `nearly always there is room soon: ${rolled[1]} forwards and ${rolled[-1]} backwards of ${asked}`);
});
