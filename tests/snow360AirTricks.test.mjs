// In a jump: a flip (4), a moment upside down (5), a wave and a clap. And with the run button a roll whizzes along.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Matrix4, Vector3 } from "three";
import { createExplorer, SPEED } from "../components/snow360Explorer.js";
import { homesFor, MEADOW, fromMid } from "../components/snow360Meadow.js";
import { createMeadowSounds } from "../components/snow360MeadowSounds.js";
import { IN_THE_AIR, NEEDS_PAWS, ON_THE_GO, PLAY_ONCE, ROLLS } from "../components/snow360OpenMoves.js";
import { SNOW_MOVES } from "../components/snow360SnowFold.js";

const motion = JSON.parse(fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "../art/character/control_rig/aliens_motion.json")));
const lengths = Object.fromEntries(motion.clips.map(({ name, duration }) => [name, duration])), { abs, hypot, max, min } = Math;
const FLIPS = Object.values(IN_THE_AIR).flatMap(({ moves }) => moves), WAYS = { standing: {}, walking: { z: 1 }, running: { z: 1, run: true }, backwards: { z: -1, back: true } };

function visit(x, z, heading = 0) {
  const friend = createExplorer({ ...MEADOW, homes: homesFor("alien-cat"), start: { x, z, heading } }, lengths); for (const f of friend.others.friends) f.greeted = true;
  const go = (seconds, input = {}, see) => { for (let k = 0; k < Math.round(seconds * 60); k++) { friend.step(1 / 60, typeof input === "function" ? input(friend) : input); if (see?.(friend)) return true; } return false; };
  /** Jumps, and asks for the trick `late` seconds after it has left the ground. */
  const jump = (input, trick, late, see) => {
    go(0.7, input); let air = 0, asked = false, was = null, flew = 0; const told = [];
    go(3, () => { const now = friend.mode === "air" && air >= late && !asked; asked ||= now; if (friend.mode === "air") air += 1 / 60; return { ...input, jump: air === 0 && friend.mode === "ground" && !flew, trick: now ? trick : null }; }, () => {
      if (friend.mode === "air") flew++; if (friend.event?.at !== was) { was = friend.event?.at; told.push(friend.event?.kind); } see?.(friend); return flew && friend.mode === "ground" && friend.since > 0.1;
    });
    return { air: flew / 60, told };
  };
  return { friend, go, jump };
}
const startOf = (how) => visit(-18.7, how === "backwards" ? 9 : -4);

test("the moves are there: they begin and end upright, in the middle their head is down", () => {
  for (const name of FLIPS) {
    assert.ok(lengths[name] && PLAY_ONCE.has(name) && NEEDS_PAWS.has(name) && !SNOW_MOVES.has(name), name);
    const { deltas } = motion.clips.find((clip) => clip.name === name), head = motion.bones.indexOf("Bone_004") < 0 ? 0 : motion.bones.indexOf("Bone_004"), up = deltas.map((all) => new Vector3(0, 1, 0).transformDirection(new Matrix4().fromArray(all[head])).y);
    assert.ok(up[0] > 0.95 && up.at(-1) > 0.95, name); assert.ok(min(...up) < -0.95, name);
    // It turns round its belly: that stays where it is.
    const belly = deltas.map((all) => new Vector3(0, 0.62, 0.063).applyMatrix4(new Matrix4().fromArray(all[0]))); for (const { y, z } of belly) assert.ok(abs(y - 0.62) < 0.1 && abs(z - 0.063) < 0.12, `${name}: ${y.toFixed(2)} ${z.toFixed(2)}`);
  }
  assert.doesNotThrow(() => createMeadowSounds().play("flip", { who: "alien-cat" })); assert.ok(createMeadowSounds().kinds.includes("flip"));
});

test("4 and 5 in a jump, early or late: it turns over once and is back on its feet before it lands", () => {
  for (const [how, input] of Object.entries(WAYS)) for (const trick of Object.keys(IN_THE_AIR)) for (const late of [0, 0.15, 0.3, 0.45, 0.6]) {
    const { friend, jump } = startOf(how), what = `${trick}, ${how}, ${late} s after leaving the ground`; let share = 0, landed = null, most = 0; const moves = new Set();
    const { air, told } = jump(input, trick, late, ({ flip, mode, move, speed }) => { if (flip) { assert.equal(mode, "air", what); assert.ok(flip.share >= share, what); share = flip.share; moves.add(move.name); most = max(most, move.speed / lengths[move.name]); } else if (moves.size && landed === null) landed = mode; if (mode === "air" && input.z) assert.ok(abs(speed) > 0.7 * (input.run ? SPEED.run : input.back ? SPEED.back : SPEED.walk), `${what}: goes on`); });
    assert.deepEqual([...moves], [IN_THE_AIR[trick].moves[how === "backwards" ? 1 : 0] ?? IN_THE_AIR[trick].moves[0]], what); assert.ok(share > 0.95 && landed === "air", `${what}: ${share.toFixed(2)} of it, then ${landed}`);
    assert.ok(most < 3, `${what}: not in a hurry, ${most.toFixed(1)}`); assert.ok(air < 1.35, `${what}: ${air.toFixed(2)} s in the air`); assert.equal(told.filter((kind) => kind === "flip").length, 1, what); assert.equal(friend.flip, null);
  }
});

test("right above the snow it waits, and does it there", () => {
  for (const [input, trick, move] of [[{}, "Roll_Over", "Roll_Over"], [{}, "Headstand", "Headstand"], [{ z: 1 }, "Roll_Over", "Roll_Forward"]]) {
    const { friend, go, jump } = startOf("walking"); let seen = false; jump(input, trick, 0.74, ({ flip }) => { assert.equal(flip, null); seen ||= friend.move.name === move; }); go(1, input, () => (seen ||= friend.move.name === move)); assert.ok(seen, `${trick} on the snow`);
  }
});

test("only one little lift in a jump, however often somebody asks", () => {
  const { friend, go } = startOf("standing"); let flips = 0, id = 0, air = 0;
  go(0.3, { jump: true }); go(4, () => ({ trick: Math.round(friend.since * 60) % 2 && friend.mode === "air" ? "Roll_Over" : null }), ({ flip, move, mode }) => { if (mode === "air") air += 1 / 60; if (flip && move.id !== id) { id = move.id; flips++; } return mode === "ground"; });
  assert.ok(flips >= 1 && flips <= 2, `${flips} flips`); assert.ok(air < 1.5, `${air.toFixed(2)} s in the air`);
});

test("high up it hangs upside down for longer, and after a flip there is time for another", () => {
  const high = (trick, again) => { const { friend, go } = visit(1.3, -13); go(0.3, { jump: true }, ({ mode }) => mode === "air"); friend.rise = 6; let down = 0, ids = new Set(); go(0.1); friend.step(1 / 60, { trick }); go(3, () => ({ trick: again && !friend.flip && friend.since > 0.3 && Math.round(friend.since * 60) % 2 ? trick : null }), ({ flip, mode, move }) => { if (flip) { ids.add(move.id); if (flip.share > 0.29 && flip.share < 0.71) down += 1 / 60; } return mode === "ground"; }); return { down, times: ids.size }; };
  assert.ok(high("Headstand").down > 0.85, `${high("Headstand").down.toFixed(2)} s`); assert.ok(high("Roll_Over", true).times >= 2);
});

test("gliding it flips too, hops up for it when it is low, and glides on when there is room", () => {
  const { friend, go } = visit(-18.7, -4), input = { z: 1 }; go(0.7, input); go(0.3, { ...input, jump: true }, ({ mode }) => mode === "air"); friend.rise = 5; go(0.2, input); go(0.1, { ...input, jump: true }); go(1, input, ({ mode }) => mode === "glide"); assert.equal(friend.mode, "glide");
  friend.step(1 / 60, { ...input, trick: "Roll_Over" }); assert.ok(friend.flip); assert.equal(friend.mode, "glide"); go(0.95, input); assert.equal(friend.flip, null); assert.equal(friend.move.name, "Glide");
  go(3, input, ({ place }) => place.y - friend.floor(place.x, place.z, place.y) < 0.25); const from = friend.place.y; friend.step(1 / 60, { ...input, trick: "Roll_Over" }); assert.ok(friend.flip, "low over the snow"); let top = 0, share = 0; go(1, input, ({ place, flip }) => { top = max(top, place.y); share = max(share, flip?.share ?? 0); return !flip; }); assert.ok(top > from + 0.15 && share > 0.95);
});

test("a wall in front of it: it flips backwards off the wall; between two walls it does not", () => {
  const wall = (z) => ({ x: 0, z, w: 6, d: 0.4, top: 3, bottom: -1, turn: 0 }), world = (blocks) => ({ ...MEADOW, homes: [], things: () => [], blocks: [...MEADOW.blocks, ...blocks.map((b) => ({ ...wall(b), x: -18.7 }))], start: { x: -18.7, z: -4, heading: 0 } });
  for (const [blocks, move] of [[[-3.2], "Flip_Backward"], [[-3.2, -4.8], null]]) {
    const friend = createExplorer(world(blocks), lengths); let seen = null, asked = false; for (let k = 0; k < 90; k++) { const now = friend.mode === "air" && !asked; asked ||= now; friend.step(1 / 60, { jump: k < 8, trick: now ? "Roll_Over" : null }); if (friend.flip) seen = friend.move.name; if (friend.mode === "land") break; }
    assert.equal(seen, move);
  }
});

test("with a gift in its arms it only jumps", () => {
  const { friend, go } = startOf("walking"); friend.carries = friend.things.find(({ size }) => size); go(0.3, { jump: true }, ({ mode }) => mode === "air"); friend.step(1 / 60, { trick: "Roll_Over" }); go(0.4, {}, ({ flip }) => { assert.equal(flip, null); });
});

test("a wave or a clap begins in the air at once, and goes on after landing", () => {
  for (const name of Object.keys(ON_THE_GO)) { const { friend, jump } = startOf("walking"); let up = 0; const { air } = jump({ z: 1 }, name, 0.1, ({ arms, mode }) => { if (mode === "air" && arms.at(-1)?.name === name) up = max(up, arms.at(-1).weight); }); assert.ok(up > 0.95, `${name}: ${up.toFixed(2)}`); assert.ok(air < 0.9); assert.equal(friend.arms.at(-1)?.name, name); }
});

test("friends near by do it along on the snow", () => {
  const { friend, go } = visit(-18.7, -4), mate = friend.others.friends[0]; Object.assign(friend.place, { x: mate.x + 1.6, z: mate.z, y: mate.y }); go(0.3, { jump: true }, ({ mode }) => mode === "air"); friend.step(1 / 60, { trick: "Roll_Over" });
  assert.equal(friend.shows?.trick, "Roll_Over"); let along = false; go(4, {}, () => (along ||= mate.move?.name === "Roll_Over")); assert.ok(along, "it rolls too");
});

test("with the run button a roll is faster than running, then it eases into the run; without it stays at walking pace", () => {
  for (const run of [true, false]) {
    const { friend, go } = visit(-18.7, -4), input = { z: 1, run }; go(1, input); friend.step(1 / 60, { ...input, trick: "Roll_Over" }); assert.equal(friend.mode, "tumble"); let top = 0, last = friend.speed, least = 9;
    go(1.6, input, ({ speed }) => { top = max(top, speed); least = min(least, speed); assert.ok(speed - last < 0.2 && last - speed < 0.12, "softly"); last = speed; });
    if (run) assert.ok(top > 1.4 * SPEED.run && abs(friend.speed - SPEED.run) < 0.05, `${top.toFixed(1)} m a second`); else assert.ok(top < 1.05 * SPEED.walk); assert.ok(least > 0.97 * (run ? SPEED.run : SPEED.walk));
  }
  assert.ok(ROLLS(SPEED.roll) < ROLLS(SPEED.run));
  // Where there is less room it is slower, and it never rolls into anything.
  const { friend, go } = visit(-18.7, -4); for (let k = 0; k < 8; k++) go(1.2, (f) => ({ x: Math.sin(k), z: Math.cos(k), run: true, trick: f.mode === "ground" && f.speed > 3 ? "Roll_Over" : null })); assert.ok(fromMid(friend.place.x, friend.place.z) < MEADOW.edge);
});
