import test from "node:test";
import assert from "node:assert/strict";
import { createExplorer, SPEED } from "../components/snow360Explorer.js";
import { DIVES } from "../components/snow360Dive.js";
import { ICE, MEADOW, POND, POOL_MID, bare, ground } from "../components/snow360Meadow.js";
import { LIES, PLANTS, bedAt, leans } from "../components/snow360Deep.js";
import { WATER } from "../components/snow360OpenMoves.js";
import motions from "../art/character/control_rig/aliens_motion.json" with { type: "json" };

const clips = Object.fromEntries(motions.clips.map(({ name, duration }) => [name, duration])), DT = 1 / 60;
function visit(place = {}, world = {}) {
  const friend = createExplorer({ ...MEADOW, ...world, start: { x: POOL_MID.x, z: POOL_MID.z, heading: 0, ...place } }, clips), seen = [], moves = new Set();
  let was = null;
  const go = (seconds, input = {}, until) => {
    for (let t = 0; t < seconds; t += DT) {
      friend.step(DT, { night: 0, ...(typeof input === "function" ? input(friend, t) : input) }); moves.add(friend.move.name); if (friend.event && seen.at(-1)?.at !== friend.event.at) seen.push({ ...friend.event });
      const { dives: d, place: p } = friend, all = [p.x, p.y, p.z, friend.heading, friend.speed, friend.tip, friend.focus.y]; assert.ok(all.every(Number.isFinite), `${friend.mode}: ${all}`);
      if (d && friend.mode === "dive") assert.ok(d.y > bare(d.x, d.z) + 0.25, `its tummy is in the ground: ${d.y} over ${bare(d.x, d.z)}`);
      const mid = d ? [d.x, d.y, d.z] : null; if (mid && was) assert.ok(Math.hypot(...mid.map((v, i) => v - was[i])) < (friend.mode === "leap" ? 0.16 : 0.14), `it jumps ${Math.hypot(...mid.map((v, i) => v - was[i]))}`); was = mid;
      if (until?.(friend)) return t;
    } return null;
  };
  return { friend, go, seen, moves, kinds: () => seen.map(({ kind }) => kind), under: () => (friend.dives ? MEADOW.water - friend.dives.y : null) };
}

test("pond and pool are deep in the middle, and their shores are as they were", () => {
  for (const at of [POND, POOL_MID]) assert.ok(MEADOW.water - ground(at.x, at.z) > 2.8);
  for (let a = 0; a < 6.28; a += 0.2) for (const mid of [POND, POOL_MID]) {
    let was = null, out = false; for (let r = 0; r < 9; r += 0.05) { const deep = MEADOW.water - ground(mid.x + r * Math.sin(a), mid.z + r * Math.cos(a)); if (was !== null) assert.ok(was - deep < 0.16, `too steep at ${a} ${r}: ${was - deep}`); was = deep; if (deep < 0) { out = true; break; } } assert.ok(out);
  }
});

test("with the run button it swims fast, and slows down without it", () => {
  const { friend, go } = visit(); go(1); assert.equal(friend.mode, "swim"); let a = 0; const round = (run) => () => { a += 0.012; return { x: Math.sin(a), z: Math.cos(a), run }; };
  go(2, round(false)); assert.equal(friend.move.name, "Swim"); const calm = friend.speed; assert.ok(calm > 1 && calm < 1.3, `${calm}`);
  go(2, round(true)); assert.equal(friend.move.name, "Swim_Fast"); assert.ok(friend.speed > 2.2 * calm, `${friend.speed}`); assert.ok(friend.speed <= SPEED.dart + 0.01); assert.ok(Math.abs(MEADOW.water - friend.place.y - WATER.Swim_Fast) < 0.06);
  go(1.5, round(false)); assert.equal(friend.move.name, "Swim"); go(3); assert.equal(friend.move.name, "Float_Idle");
});

test("the duck button dives: head first down to the ground, not through it; the jump button brings it up, and it shakes itself", () => {
  const { friend, go, kinds, under, moves } = visit(); go(1); assert.equal(friend.dips, "Dive");
  go(0.3, { crouch: true }); assert.equal(friend.mode, "dive"); assert.equal(friend.move.name, "Dive_Down"); assert.ok(friend.tip > 0.3, `${friend.tip}`); assert.equal(friend.dips, "Down");
  go(3, { crouch: true }); const deepest = under(); assert.ok(deepest > 2.2, `only ${deepest}`); assert.ok(friend.dives.y - ground(friend.dives.x, friend.dives.z) > 0.38);
  go(1.5); assert.equal(friend.move.name, "Dive_Idle"); assert.ok(Math.abs(friend.tip) < 0.05); assert.ok(under() > deepest - 0.25, "it stays about as deep");
  assert.notEqual(go(4, { jump: true }, ({ mode }) => mode === "swim"), null); assert.equal(friend.dives, null); go(0.3); assert.equal(friend.move.name, "Water_Pop"); go(2.5); assert.equal(friend.move.name, "Float_Idle"); assert.ok(Math.abs(friend.tip) < 0.03);
  assert.ok(Math.abs(MEADOW.water - friend.place.y - WATER.Float_Idle) < 0.03); assert.deepEqual(kinds().filter((kind) => ["dive", "surface"].includes(kind)), ["dive", "surface"]); for (const move of ["Dive_Swim"]) assert.ok(moves.has(move));
});

test("one short tap brings it well under water, and there it hangs, with its head under water too", () => {
  const { friend, go, under } = visit(); go(1); go(0.05, { crouch: true }); go(1.2); assert.equal(friend.mode, "dive"); assert.ok(under() > 0.7 && under() < 1.6, `${under()}`);
  go(8); assert.equal(friend.mode, "dive"); assert.equal(friend.move.name, "Dive_Idle"); assert.ok(Math.abs(under() - DIVES.rests) < 0.1, `${under()}`);
});

test("under water it swims about, faster with the run button, and looks where it goes", () => {
  const { friend, go, under } = visit(); go(1); go(1.6, { crouch: true }); let a = 0; const round = (more) => () => { a += more?.run ? 0.045 : 0.025; return { x: Math.sin(a), z: Math.cos(a), ...more }; };
  go(2, round()); assert.equal(friend.move.name, "Dive_Swim"); const calm = friend.speed, was = under(); assert.ok(calm > 1.1, `${calm}`); go(2, round({ run: true })); assert.equal(friend.move.name, "Dive_Dash"); assert.ok(friend.speed > 1.7 * calm, `${friend.speed}`); assert.ok(Math.abs(under() - was) < 0.4);
  go(0.5, round({ jump: true })); assert.ok(friend.tip < -0.1, `${friend.tip}`); go(0.6, round({ crouch: true })); assert.ok(friend.tip > 0.2, `${friend.tip}`);
});

test("fast up it leaps out of the water like a dolphin, and in again head first", () => {
  const { friend, go, kinds } = visit({ x: POOL_MID.x, z: POOL_MID.z - 3 }); go(1); go(1.5, { crouch: true }); const stars = friend.tricks.total; let high = -9;
  assert.notEqual(go(4, { z: 1, run: true, jump: true }, ({ mode }) => mode === "leap"), null, `it is ${friend.mode}`); go(2, { z: 1 }, ({ mode, dives }) => { high = Math.max(high, dives?.y ?? -9); return mode !== "leap"; });
  assert.equal(friend.mode, "dive"); assert.ok(high > MEADOW.water + 0.6, `only ${high}`); assert.ok(kinds().includes("leap") && kinds().includes("dolphin")); assert.ok(friend.tricks.total > stars); go(1.5); assert.ok(friend.dives);
});

test("swimming fast, the jump button makes it leap from the surface; slowly, near the shore or with something in its paws it does not", () => {
  const { friend, go, kinds } = visit({ x: POOL_MID.x, z: POOL_MID.z - 3 }); go(1); go(0.6, { z: 1 }); go(0.05, { z: 1, jump: true }); assert.equal(friend.mode, "swim");
  go(0.7, { z: 1, run: true }); go(0.05, { z: 1, run: true, jump: true }); assert.equal(friend.mode, "leap"); let high = -9; go(3, { z: 1 }, ({ mode, dives }) => { high = Math.max(high, dives?.y ?? -9); return mode === "dive"; }); assert.ok(high > MEADOW.water + 0.5 && high < MEADOW.water + 1.6, `${high}`); assert.ok(kinds().includes("dolphin"));
  const near = visit({ x: POOL_MID.x + 3.4, z: POOL_MID.z }); near.go(1); near.go(0.75, { x: 1, run: true }); near.go(0.05, { x: 1, run: true, jump: true }); assert.notEqual(near.friend.mode, "leap");
});

test("a jump from the edge becomes a dive, but only over deep water", () => {
  const { friend, go, kinds } = visit({ x: POOL_MID.x, z: POOL_MID.z, y: 3, heading: 0 }); friend.mode = "air"; go(0.1); assert.equal(friend.mode, "air"); assert.equal(friend.dips, "Dive"); go(0.05, { crouch: true }); assert.equal(friend.mode, "leap");
  go(3, {}, ({ mode }) => mode === "dive"); assert.equal(friend.mode, "dive"); assert.ok(friend.tip > 0.5, `${friend.tip}`); assert.ok(kinds().includes("dolphin"));
  const dry = visit({ x: 1.3, z: -13.4, y: 2 }); dry.friend.mode = "air"; dry.go(0.1); assert.equal(dry.friend.dips, null); dry.go(0.05, { crouch: true }); assert.equal(dry.friend.mode, "air");
});

test("what only lies on the ground lies where it is level, and the face on the tiles stays free", () => {
  const steep = (one) => Math.hypot(...leans(one.x, one.z, LIES[one.kind] ?? 0.1)), of = (kind, sand) => PLANTS.filter((one) => one.kind === kind && one.sand === sand);
  for (const kind of ["clam", "shell", "pebble"]) { assert.ok(of(kind, false).length); for (const one of of(kind, false)) assert.ok(steep(one) <= 0.1, `${kind} on tiles as steep as ${steep(one).toFixed(2)}`); }
  assert.ok(steep(of("clam", true)[0]) < 0.12); for (const one of of("shell", true)) assert.ok(steep(one) < 0.95); for (const kind of ["clam", "shell", "star", "pebble", "branch", "tubes", "weed"]) for (const sand of [true, false]) assert.ok(of(kind, sand).length > 0, `${kind} ${sand}`);
  for (const one of PLANTS) if (!one.sand) assert.ok(((one.x - POOL_MID.x) / 4) ** 2 + ((one.z - POOL_MID.z - 0.6) / 1.7) ** 2 >= 1, `${one.kind} on the face`);
  for (const one of PLANTS) { const over = bedAt(one.x, one.z) - bare(one.x, one.z); assert.ok(one.sand ? over > 0.01 && over < 0.03 : over === 0); }
});

test("in shallow water there is no diving, and towards the shore it comes up and walks out", () => {
  for (const [mid, way] of [[POOL_MID, { x: 1, z: 0.1 }], [POND, { x: 0.3, z: 1 }], [POND, { x: -1, z: -0.4 }]]) for (const run of [false, true]) {
    const { friend, go } = visit({ x: mid.x, z: mid.z }); go(1); go(1.8, { crouch: true }); assert.equal(friend.mode, "dive");
    assert.notEqual(go(9, { ...way, run }, ({ mode }) => mode === "swim"), null, `${mid.x} ${run}`); assert.notEqual(go(9, way, ({ mode }) => mode === "ground"), null); go(0.4, { ...way, crouch: true }); assert.ok(!friend.dives);
  }
  const { friend, go } = visit({ x: POOL_MID.x, z: POOL_MID.z }); go(1); go(0.1, { crouch: true }); go(9, { z: -1, crouch: true }); assert.ok(friend.dives === null || friend.dives.y > ground(friend.dives.x, friend.dives.z) + 0.25);
});

test("what it carries stays on the water, and on the way up it comes out beside it", () => {
  const { friend, go } = visit({ x: POOL_MID.x, z: POOL_MID.z }); go(1); const gift = friend.things.find(({ size, tea }) => size && !tea); Object.assign(gift, { hold: 1, on: null }); friend.carries = gift; go(0.5, { z: 1 }); assert.equal(friend.move.name, "Carry_Swim");
  const calm = friend.speed; go(0.8, { z: 1, run: true }); assert.ok(friend.speed > calm + 0.3); go(0.1, { crouch: true }); assert.equal(friend.carries, null); assert.equal(friend.mode, "dive"); go(1.4, { crouch: true }); assert.ok(gift.y > MEADOW.water - 0.4); go(5, { jump: true }, ({ mode }) => mode === "swim"); assert.equal(friend.mode, "swim"); go(2); assert.ok(Math.hypot(gift.x - friend.place.x, gift.z - friend.place.z) > 0.3);
});

test("when the pond is frozen it comes up on the ice, never under it for ever", () => {
  const { friend, go } = visit({ x: ICE.x, z: ICE.z }); go(1); go(1.5, { crouch: true }); assert.equal(friend.mode, "dive"); for (let night = 0; night < 1; night += 0.02) go(0.1, { night }); assert.equal(friend.mode, "dive");
  go(6, { night: 1, jump: true }, ({ mode }) => mode === "skate"); assert.equal(friend.mode, "skate"); assert.ok(Math.abs(friend.place.y - ICE.level) < 0.05);
  const other = visit({ x: POND.x + 2.6, z: POND.z - 2.2 }); for (let night = 0; night < 1; night += 0.05) other.go(0.05, { night }); other.go(0.05, { night: 1, crouch: true }); assert.ok(["dive", "swim", "skate", "hop", "ground"].includes(other.friend.mode));
});

test("ten minutes of splashing about: nothing breaks", () => {
  let seed = 11; const any = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (const mid of [POOL_MID, POND]) { const { friend, go } = visit({ x: mid.x, z: mid.z }); let input = {}, left = 0; go(300, () => { if ((left -= DT) < 0) { left = 0.1 + any() * 1.5; const back = Math.hypot(friend.place.x - mid.x, friend.place.z - mid.z) > 3.5, a = back ? Math.atan2(mid.x - friend.place.x, mid.z - friend.place.z) : any() * 6.3, far = any() < 0.8 ? 1 : 0; input = { x: Math.sin(a) * far, z: Math.cos(a) * far, run: any() < 0.5, crouch: any() < 0.35, jump: any() < 0.35 }; } return input; }); assert.ok(friend.place.y > -4 && friend.place.y < 6); }
});
