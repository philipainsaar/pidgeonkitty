import test from "node:test";
import assert from "node:assert/strict";
import { createExplorer } from "../components/snow360Explorer.js";
import { MEADOW, ICE, POND, LAMPS, TREES, ground } from "../components/snow360Meadow.js";
import motions from "../art/character/control_rig/aliens_motion.json" with { type: "json" };

const clips = Object.fromEntries(motions.clips.map(({ name, duration }) => [name, duration]));
function visit(place = {}, night = 1, world = {}) {
  const friend = createExplorer({ ...MEADOW, ...world, ice: { ...ICE, night }, start: { x: ICE.x, z: ICE.z + ICE.r + 1.2, heading: Math.PI, ...place } }, clips), seen = [];
  const go = (seconds, input = {}, until) => { for (let t = 0; t < seconds; t += 1 / 60) { friend.step(1 / 60, { night, ...input }); if (friend.event && seen.at(-1)?.at !== friend.event.at) seen.push({ ...friend.event }); if (until?.(friend)) return t; } return null; };
  return { friend, go, seen, kinds: () => seen.map(({ kind }) => kind) };
}
const finite = (friend) => assert.ok([friend.place.x, friend.place.y, friend.place.z, friend.heading, friend.speed].every(Number.isFinite), JSON.stringify(friend.place));
const on = (friend) => Math.hypot(friend.place.x - ICE.x, friend.place.z - ICE.z);

test("the pond freezes when it gets dark and melts in the morning; by day there is only water", () => {
  const { friend, go } = visit();
  go(0.2, { night: 0 }); assert.equal(friend.ice.r, 0); assert.equal(friend.floor(ICE.x, ICE.z, 0), ground(ICE.x, ICE.z));
  let was = 0; for (let night = 0; night <= 1; night += 0.05) { go(0.03, { night }); assert.ok(friend.ice.r >= was); was = friend.ice.r; }
  assert.ok(friend.ice.r > ICE.r * 0.99); assert.equal(friend.floor(ICE.x, ICE.z, 0), ICE.level);
  go(0.1, { night: 0 }); assert.equal(friend.ice.r, 0);
  for (const { x, z, r } of [...LAMPS, ...TREES]) assert.ok(ground(x, z) > ICE.level || Math.hypot(x - ICE.x, z - ICE.z) > ICE.r + r, `${x} ${z} stands in the ice`);
  assert.ok(Math.hypot(POND.x - ICE.x, POND.z - ICE.z) < POND.r);
});

test("from the snow on to the ice: pushes off, gets faster than on foot, glides on and on, and off again", () => {
  const { friend, go } = visit(); go(0.3);
  assert.notEqual(go(4, { x: 0, z: -1 }, ({ mode }) => mode === "skate"), null, `it is ${friend.mode} at ${on(friend)}`);
  const top = { walk: 0, run: 0 }; go(1.4, { z: -1 }, ({ speed }) => { top.walk = Math.max(top.walk, speed); return friend.place.z < ICE.z + 1; }); assert.ok(top.walk > 1.2, `only ${top.walk}`); assert.ok(friend.ice.strokes > 0);
  assert.ok(Math.abs(friend.place.y - ICE.level) < 0.01, `at ${friend.place.y}`);
  const gone = { ...friend.place }; go(1); const far = Math.hypot(friend.place.x - gone.x, friend.place.z - gone.z); assert.ok(far > 0.6, `glides ${far}`); assert.equal(friend.move.name, "Skate_Glide");
  go(14); assert.ok(friend.speed < 0.3); assert.equal(friend.mode, "skate"); finite(friend);
  go(8, { z: 1 }, ({ mode }) => mode === "ground"); assert.equal(friend.mode, "ground"); go(1, { z: 1 }); assert.ok(friend.place.y > ICE.level); finite(friend);
});

test("in circles it stays on the ice, also when it runs, and never falls into the water beside it", () => {
  for (const run of [false, true]) {
    const { friend, go, kinds } = visit({ x: ICE.x, z: ICE.z }); go(0.4);
    let a = 0; for (let t = 0; t < 20; t += 1 / 60) { a += (run ? 1.7 : 1.5) / 60; go(0.016, { x: Math.sin(a), z: Math.cos(a), run }); }
    finite(friend); assert.equal(friend.mode, "skate", `run ${run}`); assert.ok(!kinds().includes("splash"), kinds().join()); assert.ok(on(friend) < ICE.r + 0.1);
    go(5, { x: 0.7, z: -0.7, run }); assert.ok(!kinds().includes("splash"), "slid into the water"); finite(friend);
  }
});

test("E whirls it round and it earns a star; jumping, waving and rolling work on the ice too", () => {
  const { friend, go, kinds } = visit({ x: ICE.x, z: ICE.z }); go(0.5); assert.equal(friend.mode, "skate"); assert.equal(friend.offer.label, "Spin");
  const stars = friend.tricks.total; go(0.05, { action: true }); assert.equal(friend.mode, "whirl"); assert.equal(friend.move.name, "Skate_Spin");
  go(4, {}, ({ mode }) => mode === "skate"); assert.equal(friend.mode, "skate"); assert.ok(kinds().includes("pirouette")); assert.ok(friend.tricks.total > stars); assert.equal(friend.tricks.last.name, "Pirouette"); assert.equal(friend.ice.whirls, 1);
  go(0.05, { jump: true }); go(2, {}, ({ mode }) => mode === "air"); assert.equal(friend.mode, "air"); go(3, {}, ({ mode }) => mode === "skate"); assert.equal(friend.mode, "skate");
  go(0.05, { trick: "Wave" }); assert.ok(friend.arms.length || friend.showing || friend.mode === "trick", friend.mode); go(3);
  go(0.05, { trick: "Roll_Over" }); go(2, {}, ({ mode }) => mode === "trick"); assert.equal(friend.mode, "trick"); go(6, {}, ({ mode }) => mode === "skate"); assert.equal(friend.mode, "skate"); finite(friend);
});

test("who swims when it freezes hops on to the ice, and in the morning it swims again", () => {
  const { friend, go, kinds } = visit({ x: ICE.x + 0.8, z: ICE.z - 0.6 }, 0); go(2, { night: 0 }); assert.equal(friend.mode, "swim");
  for (let night = 0; night < 1; night += 0.01) go(0.1, { night }); go(2, { night: 1 }); assert.equal(friend.mode, "skate"); assert.ok(Math.abs(friend.place.y - ICE.level) < 0.02);
  for (let night = 1; night > 0; night -= 0.01) go(0.1, { night }); go(2, { night: 0 }); assert.equal(friend.mode, "swim"); assert.ok(kinds().includes("splash"), kinds().join()); finite(friend);
});

test("from the water beside it, it comes up on to the ice", () => {
  const { friend, go } = visit({ x: -6.0, z: 4.1 }); go(1.5); assert.equal(friend.mode, "swim", `${friend.mode}`);
  const dx = ICE.x - friend.place.x, dz = ICE.z - friend.place.z, far = Math.hypot(dx, dz); assert.notEqual(go(10, { x: dx / far, z: dz / far }, ({ mode }) => mode === "skate"), null, `${friend.mode} ${on(friend)}`); finite(friend);
});

test("what lies on the ice is not lost in the morning, and what floats is lifted on to it", () => {
  const { friend, go } = visit({}, 0); go(1, { night: 0 });
  const ring = friend.things.find(({ seat, x, z }) => seat && ground(x, z) < POND.level - 0.2 && Math.hypot(x - POND.x, z - POND.z) < POND.r); assert.ok(ring, "a ring floats on the pond");
  Object.assign(ring, { x: ICE.x, z: ICE.z }); const sledge = friend.things.find((thing) => thing.sledge), first = { x: sledge.x, z: sledge.z };
  for (let night = 0; night < 1; night += 0.02) go(0.1, { night }); go(1.5, { night: 1 }); assert.ok(ring.y > ICE.level - 0.02 && ring.y < ICE.level + 0.3, `ring at ${ring.y}`);
  Object.assign(sledge, { x: ICE.x + 1, z: ICE.z, y: ICE.level }); go(0.5, { night: 1 }); assert.ok(sledge.y > POND.level - 0.05);
  for (let night = 1; night > 0; night -= 0.02) go(0.1, { night }); go(1, { night: 0 }); assert.ok(Math.hypot(sledge.x - first.x, sledge.z - first.z) < 0.3, "the sledge is back"); assert.ok(ring.y < POND.level + 0.2);
});

test("another friend goes on skating from there", () => {
  const { friend, go } = visit({ x: ICE.x, z: ICE.z }); go(1); const left = friend.leave(), next = createExplorer({ ...MEADOW, ...left }, clips);
  assert.ok(next.ice.r > ICE.r * 0.99); for (let i = 0; i < 30; i++) next.step(1 / 60, { night: 1 }); assert.equal(next.mode, "skate"); assert.ok(Math.abs(next.place.y - ICE.level) < 0.02);
});

test("at night the friend by the pond comes skating, whirls along, and is home again in the morning", () => {
  const homes = [{ who: "alien-bear", x: -9.4, z: -2, heading: 2.2, skates: true }], { friend, go } = visit({ x: 0, z: 12 }, 0, { homes }), [bear] = friend.others.friends, home = { ...bear.base };
  go(6, { night: 0 }); assert.equal(bear.trip, null); for (let night = 0; night < 1; night += 0.02) go(0.1, { night });
  assert.notEqual(go(25, { night: 1 }, () => bear.mode === "skates"), null, `the bear is ${bear.mode} at ${bear.x} ${bear.z}`);
  let far = 0, twirls = 0, was = null; for (let t = 0; t < 30; t += 1 / 60) { const { x, z } = bear; friend.step(1 / 60, { night: 1 }); far += Math.hypot(bear.x - x, bear.z - z); if (bear.mode === "twirls" && was !== "twirls") twirls++; was = bear.mode; assert.ok(Math.hypot(bear.x - ICE.x, bear.z - ICE.z) < ICE.r, "on the ice"); assert.ok(Math.abs(bear.y - ICE.level) < 0.05, `at ${bear.y}`); }
  assert.ok(far > 20 && twirls >= 1, `${far} m, ${twirls} times`);
  Object.assign(friend.place, { x: ICE.x, z: ICE.z, y: ICE.level }); friend.mode = "skate"; go(0.5, { night: 1 }); go(0.05, { night: 1, action: true }); assert.equal(friend.mode, "whirl"); assert.notEqual(go(3, { night: 1 }, () => bear.mode === "twirls"), null, "it whirls along"); assert.ok(Math.hypot(bear.x - friend.place.x, bear.z - friend.place.z) > 0.5);
  Object.assign(friend.place, { x: 0, z: 12, y: 0 }); friend.mode = "ground"; for (let night = 1; night > 0; night -= 0.004) go(0.1, { night }); go(20, { night: 0 }, () => !bear.trip);
  assert.equal(bear.trip, null, `the bear ${bear.mode} at ${bear.x} ${bear.z}`); assert.ok(Math.hypot(bear.x - home.x, bear.z - home.z) < 0.4); assert.ok(bear.y > POND.level);
});

test("when it melts all at once the friend hops ashore and walks home", () => {
  const homes = [{ who: "alien-bear", x: -9.4, z: -2, heading: 2.2, skates: true }], { friend, go } = visit({ x: 0, z: 12 }, 1, { homes }), [bear] = friend.others.friends;
  assert.notEqual(go(25, { night: 1 }, () => bear.mode === "skates"), null); go(6, { night: 1 }); assert.deepEqual(friend.leave().homes[0].x, bear.base.x);
  go(30, { night: 0 }, () => !bear.trip); assert.equal(bear.trip, null, `${bear.mode} ${bear.x} ${bear.z}`); assert.ok(Math.hypot(bear.x - bear.base.x, bear.z - bear.base.z) < 0.4);
});
