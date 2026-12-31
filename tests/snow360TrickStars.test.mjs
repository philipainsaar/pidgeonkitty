// Trick stars: what earns them, tricks in a row, the star shower, and that nothing else counts.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createExplorer } from "../components/snow360Explorer.js";
import { MEADOW, homesFor } from "../components/snow360Meadow.js";
import { HANGS, MOST, SPREE, TRICKS_OF_THE_AIR, WAITS, createTrickStars } from "../components/snow360TrickStars.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const lengths = Object.fromEntries(JSON.parse(fs.readFileSync(path.join(root, "art/character/control_rig/aliens_motion.json"))).clips.map(({ name, duration, frames, fps }) => [name, duration ?? (frames?.length ?? 24) / (fps ?? 24)]));
function visit(start = { x: 1.3, z: -14 }, more = {}) {
  const friend = createExplorer({ ...MEADOW, homes: homesFor("alien-cat"), start: { heading: Math.PI, ...start }, ...more }, lengths), won = []; let id = friend.tricks.last?.id;
  const go = (seconds, input = {}, until) => { for (let k = 0; k < seconds * 60; k++) { friend.step(1 / 60, typeof input === "function" ? input(friend, k) : input); if (friend.tricks.last?.id !== id) { id = friend.tricks.last.id; won.push(friend.tricks.last); } if (until?.(friend)) return true; } return false; };
  /** Hops up, high enough. */
  const up = (high = 4) => { friend.place.y += high; friend.mode = "air"; friend.since = 0; friend.rise = 1; };
  return { friend, go, won, up };
}

test("a flip in a jump earns a star, and walking, rolling and waving on the snow earn none", () => {
  const { friend, go, won } = visit(); go(3, { z: 1 }); go(0.1, { trick: "Roll_Over" }); go(4); go(0.1, { z: -1, trick: "Wave_Hello" }); go(3, { z: -1 }); go(0.05, { jump: true }); go(2); assert.equal(won.length, 0); assert.equal(friend.tricks.total, 0);
  go(0.05, { jump: true }); go(1, {}, ({ mode }) => mode === "air"); go(0.05, { trick: "Roll_Over" }); go(2); assert.equal(won.length, 1); assert.deepEqual({ ...won[0] }, { id: 1, kind: "Roll_Over", icon: "flip", stars: 1, combo: 1, row: [], name: "Flip" }); assert.equal(friend.tricks.total, 1);
  go(WAITS + 0.2); assert.equal(friend.tricks.combo, 0, "the row is over");
});

test("in a row they earn more and more; a new row begins at one", () => {
  const { friend, go, won, up } = visit(); up(16);
  for (const trick of ["Roll_Over", "Roll_Over", "Headstand"]) { assert.ok(friend.mode === "air", `${trick}: still up`); go(0.05, { trick }); go(2, {}, ({ flip }) => !flip); }
  const flips = won.filter(({ kind }) => kind !== "hang"); assert.deepEqual(flips.map(({ name }) => name), ["Flip", "Double flip", "Sky headstand"]); if (won.every(({ kind }) => kind !== "hang")) assert.deepEqual(flips.map(({ row }) => row.length), [0, 1, 2]); won.forEach(({ row }, i) => assert.deepEqual(row, won.slice(0, i).map(({ icon }) => icon).slice(1 - MOST), "the pictures of the tricks before")); won.forEach(({ combo, stars }, i) => { assert.equal(combo, i + 1); assert.equal(stars, Math.min(i + 1, MOST)); });
  assert.equal(friend.tricks.total, won.reduce((all, { stars }) => all + stars, 0)); go(6); up(3); go(0.05, { trick: "Headstand" }); go(3); assert.equal(won.at(-1).combo, 1); assert.equal(won.at(-1).name, "Sky headstand");
});

test("gliding for long is a long hang; waving up there counts once; and friends near it cheer", () => {
  const { friend, go, won, up } = visit(); up(9); go(0.2); go(0.1, { jump: true }); go(2, { jump: true }, ({ mode }) => mode === "glide"); go(HANGS[1] + 0.5, (f, k) => ({ jump: k % 2 === 0 && f.mode !== "glide", trick: k === 60 ? "Wave_Hello" : null }), ({ mode }) => mode === "ground");
  const kinds = won.map(({ kind }) => kind); assert.ok(kinds.includes("hang"), kinds.join()); assert.ok(kinds.filter((kind) => kind === "Wave_Hello").length <= 1);
  for (const [name, icon] of Object.values(TRICKS_OF_THE_AIR)) assert.ok(name && icon);
  // The rules alone: ten stars make a shower, three bounces a trick, and a splash after the slide.
  const cheered = [], s = { mode: "air", arms: [], flip: null, event: null, place: { x: 0, y: 3, z: 0 }, others: { cheers: (at, far) => cheered.push(far) } }, tricks = createTrickStars({ tricks: { total: 4 } }, { s }), flips = () => { s.flip = { trick: "Roll_Over", share: 0.99 }; tricks.step(0.01); s.flip = null; tricks.step(0.01); };
  flips(); assert.equal(tricks.total, 5); flips(); assert.equal(tricks.total, 7); assert.equal(tricks.sprees, 0); flips(); assert.equal(tricks.total, SPREE); assert.equal(tricks.sprees, 1); assert.deepEqual(cheered, [16]); assert.equal(tricks.last.name, "Triple flip"); assert.equal(tricks.state().total, 10);
  s.flip = { trick: "Roll_Over", share: 0.4 }; tricks.step(0.01); s.flip = null; tricks.step(0.01); assert.equal(tricks.last.id, 3, "half a flip is none");
  s.mode = "ground"; tricks.step(3); for (let k = 1; k <= 3; k++) { s.mode = "air"; s.event = { kind: "boing", at: k }; tricks.step(0.1); } assert.equal(tricks.last.kind, "boing"); assert.equal(tricks.last.combo, 1); s.event = { kind: "plunge", at: 9 }; s.mode = "swim"; tricks.step(0.1); assert.equal(tricks.last.name, "Big splash"); assert.equal(tricks.last.combo, 2);
});

test("another friend goes on with the same stars", () => {
  const { friend, go, up } = visit(); up(4); go(0.05, { trick: "Roll_Over" }); go(3); const { total } = friend.tricks; assert.ok(total > 0); const next = visit(undefined, { ...friend.leave(), homes: homesFor("alien-bear") }); assert.equal(next.friend.tricks.total, total); next.go(1); assert.equal(next.won.length, 0);
});
