// The wavy water slide, its rings, the heart pool below it and the bubbles that carry friends up again.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createExplorer } from "../components/snow360Explorer.js";
import { BLOCKS, EDGE, JELLIES, LAMPS, MEADOW, POND, POOL_MID, RAPIDS, SPOTS, TENT, TREES, fromMid, ground, homesFor, inBlock, pooled, round } from "../components/snow360Meadow.js";
import { SITS, WATER } from "../components/snow360OpenMoves.js";
import { PIPE, courseOf, gutter, inPipe } from "../components/snow360WaterSlide.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), { hypot, sin, cos, abs, PI, min, max } = Math;
const lengths = Object.fromEntries(JSON.parse(fs.readFileSync(path.join(root, "art/character/control_rig/aliens_motion.json"))).clips.map(({ name, fps, frames, duration }) => [name, duration ?? (frames?.length ?? 24) / (fps ?? 24)]));
const WAY = courseOf(RAPIDS), LONG = WAY.at(-1).at, TOWER = BLOCKS.find(({ id }) => id === "tower");

function visit(start) {
  const friend = createExplorer({ ...MEADOW, homes: homesFor("alien-cat"), start: { heading: 0, ...start } }, lengths), heard = [], wrong = new Set(); let last = { ...friend.place }, event = friend.event;
  const go = (seconds, input = {}, until) => {
    for (let k = 0; k < seconds * 60; k++) {
      const { mode } = friend; friend.step(1 / 60, typeof input === "function" ? input(friend) : input); const { place, things, rapids: r } = friend;
      if (friend.event !== event) { event = friend.event; heard.push(event.kind); }
      if (![place.x, place.y, place.z, friend.heading, friend.tip, friend.bank, ...things.flatMap((t) => [t.x, t.y, t.z, t.turn ?? 0])].every(Number.isFinite)) wrong.add(`no number in ${friend.mode}`);
      if (!lengths[friend.move.name]) wrong.add(`no move ${friend.move.name}`);
      if (["rapids", "lift", "ride", "swim"].includes(friend.mode) && friend.mode === mode) { const went = hypot(place.x - last.x, place.y - last.y, place.z - last.z); if (went > 0.24) wrong.add(`jumps ${went.toFixed(2)} m in ${mode}`); }
      if (r && !r.out) { if (abs(r.lean) > 1.21) wrong.add("over the wall"); if (r.up > 1.2) wrong.add("flies away"); if (r.speed > 9.7) wrong.add("too fast"); }
      if (r?.ring && hypot(r.ring.x - place.x, r.ring.y - place.y, r.ring.z - place.z) > SITS + 0.01) wrong.add("beside its ring");
      if (friend.water.rings.filter(({ ready }) => ready).length > 1) wrong.add("two rings wait"); last = { ...place }; if (until?.(friend)) return true;
    }
    return false;
  };
  const fine = () => assert.deepEqual([...wrong], []), press = () => { const kind = friend.offer?.kind; go(0.1, { action: true }); return kind; };
  return { friend, go, heard, fine, press };
}
const TOP = { x: RAPIDS.lands.x, z: RAPIDS.lands.z, y: TOWER.top };
const up = () => { const all = visit(TOP); all.friend.place.y = TOWER.top; all.go(0.2); assert.ok(abs(all.friend.place.y - TOWER.top) < 0.02, `stands on the tower, ${all.friend.place.y}`); return all; };

test("the slide winds down without a corner, high enough to walk under or low enough to see, and nothing stands in it", () => {
  assert.ok(LONG > 45 && LONG < 65, `${LONG} m`); assert.ok(abs(WAY[0].y + 0.04 - TOWER.top) < 0.02, "begins level with the tower");
  WAY.forEach((p, i) => {
    if (!i) return; const q = WAY[i - 1]; assert.ok(hypot(p.x - q.x, p.z - q.z) < 0.101 && abs(p.y - q.y) < 0.07 && abs(p.bend - q.bend) < 0.06 && abs(p.lean - q.lean) < 0.09, `a corner at ${p.at.toFixed(1)}`);
    assert.ok(p.y - PIPE.thick > ground(p.x, p.z) + 0.2 || p.at > LONG - 8, `on the snow at ${p.at.toFixed(1)}`); assert.ok(fromMid(p.x, p.z) < EDGE - 1, "in the meadow");
    for (const { x, z, r, high = 9 } of [...TREES, ...LAMPS]) assert.ok(hypot(x - p.x, z - p.z) > PIPE.half + r + 0.35 || high < p.y - 0.4, `a tree or a lamp in it at ${p.at.toFixed(1)}: ${x.toFixed(1)}, ${z.toFixed(1)}`);
    for (const b of BLOCKS) { const [lx, lz] = inBlock(b, p.x, p.z); assert.ok(abs(lx) > b.w / 2 + PIPE.half || abs(lz) > b.d / 2 + PIPE.half || p.y > b.top - 0.1 || p.at < 1.6, `${b.id} in it`); }
    for (const other of WAY) if (abs(other.at - p.at) > 6) assert.ok(hypot(other.x - p.x, other.z - p.z) > 2 * PIPE.half + 0.25, `two lanes meet at ${p.at.toFixed(1)}`);
  });
  for (const at of RAPIDS.posts) { const p = WAY[Math.round(at * 10)]; assert.ok(at < LONG && pooled(p.x, p.z) > 0.8, "posts stand on the snow"); }
  assert.ok(gutter(0) === 0 && gutter(PIPE.half) > 0.7); const p = inPipe(WAY, 20, 0.5, 0, {}, PIPE.round), q = inPipe(WAY, 20); assert.ok(p.y > q.y - 0.05 && hypot(p.x - q.x, p.z - q.z) > 0.4);
});

test("the pool is a heart with room around it, deep enough to swim in, and one can walk in and out everywhere", () => {
  assert.ok(POND.level - ground(POOL_MID.x, POOL_MID.z) > WATER.Float_Idle + 0.2);
  for (const { x, z, r = 0 } of [...TREES, ...LAMPS, ...JELLIES, ...SPOTS.map(([x, z]) => ({ x, z })), ...homesFor("alien-cat"), TENT, ...RAPIDS.lifts]) assert.ok(pooled(x, z) > r + 0.3, `${x.toFixed(1)}, ${z.toFixed(1)} at the pool`);
  for (const b of BLOCKS) assert.ok(pooled(b.x, b.z) > hypot(b.w, b.d) / 2 + 0.5, b.id);
  for (let k = 0; k < 20; k++) {
    const a = (k / 20) * 2 * PI, [x, z] = round(a, 1.6), [ex, ez] = round(a, 0), all = visit({ x, z }), { friend, go, fine } = all; if (hypot(ex - WAY.at(-1).x, ez - WAY.at(-1).z) < 4.6) continue; // there the slide is over it
    assert.ok(fromMid(x, z) < EDGE - 0.5, "a way around it"); const to = (tx, tz) => ({ place }) => { const far = hypot(tx - place.x, tz - place.z) || 1; return { x: (tx - place.x) / far, z: (tz - place.z) / far }; };
    assert.ok(go(8, to(POOL_MID.x, POOL_MID.z), ({ mode }) => mode === "swim"), `into it from ${k}: ${friend.mode} ${friend.place.x.toFixed(1)}, ${friend.place.z.toFixed(1)}`); assert.ok(go(12, to(x, z), ({ place, mode }) => mode === "ground" && pooled(place.x, place.z) > 1), `out of it at ${k}: ${friend.mode} ${friend.place.x.toFixed(1)}, ${friend.place.z.toFixed(1)}`); fine();
  }
});

test("a bubble carries whoever steps to a shell up to the tower, and there a ring waits", () => {
  for (const { x, z } of RAPIDS.lifts) {
    const { friend, go, press, fine, heard } = visit({ x: x + 0.4, z: z + 0.3 }); go(0.1); assert.equal(press(), "lift"); assert.equal(friend.mode, "lift"); let high = 0;
    assert.ok(go(9, {}, ({ mode, place }) => { high = max(high, place.y); for (const b of BLOCKS) { const [lx, lz] = inBlock(b, place.x, place.z); assert.ok(abs(lx) > b.w / 2 + 0.3 || abs(lz) > b.d / 2 + 0.3 || place.y > b.top - 0.01, `through ${b.id}`); } return mode === "ground"; }), "arrives");
    assert.ok(abs(friend.place.y - TOWER.top) < 0.02 && high < TOWER.top + 2.5 && heard.includes("pop")); assert.equal(friend.offer?.kind, "rapids"); fine();
  }
});

test("down on a ring: up the walls in the bends, over the humps, and with a leap into the pool, however one steers", () => {
  const times = []; let highest = 0, leans = [0, 0];
  for (const [name, input] of Object.entries({ calm: {}, left: { x: 1 }, right: { x: -1 }, fast: ({ rapids: r }) => ({ x: sin(r?.heading ?? 0), z: cos(r?.heading ?? 0) }), slow: ({ rapids: r }) => ({ x: -sin(r?.heading ?? 0), z: -cos(r?.heading ?? 0) }), jumps: ({ rapids: r }) => ({ jump: r && Math.floor(r.at) % 5 === 0 }), whirls: ({ rapids: r }) => ({ action: r && Math.floor(r.at) % 7 === 3 }), wild: ({ rapids: r }) => ({ x: sin((r?.at ?? 0) * 1.7), z: cos((r?.at ?? 0) * 1.1), jump: r && Math.floor(r.at) % 4 === 0, action: r && Math.floor(r.at) % 6 === 1 }) })) {
    const { friend, go, press, heard, fine } = up(); assert.equal(press(), "rapids", name); let time = 0; assert.ok(go(1, {}, ({ mode }) => mode === "rapids")); const { ring } = friend.rapids;
    assert.ok(go(22, input, ({ mode, rapids: r }) => { time += 1 / 60; if (r && !r.out) { highest = max(highest, name === "calm" ? r.up : 0); leans = [min(leans[0], r.lean), max(leans[1], r.lean)]; } return mode !== "rapids"; }), `${name}: arrives`);
    assert.equal(friend.mode, "ride", name); assert.equal(friend.rides, ring); assert.ok(pooled(friend.place.x, friend.place.z) < -1, `${name}: in the pool`); assert.ok(["rapids", "whee", "plunge"].every((kind) => heard.includes(kind)), heard.join(" ")); times.push([name, time]);
    go(3); assert.ok(pooled(friend.place.x, friend.place.z) < 0 && ring.drift && !ring.lies && abs(friend.tip) < 0.01 && abs(friend.bank) < 0.01, `${name}: floats on`); assert.equal(press(), "off"); fine();
  }
  for (const [name, time] of times) assert.ok(time > 7 && time < 21.5, `${name}: ${time.toFixed(1)} s`); const of = Object.fromEntries(times); assert.ok(of.fast < of.calm && of.calm < of.slow); assert.ok(highest > 0.05, "takes off over a hump"); assert.ok(leans[0] < -0.7 && leans[1] > 0.7, "high up both walls");
});

test("without a ring too: it walks in, or falls on it from anywhere, and the water takes it along", () => {
  const { friend, go, fine } = up(); assert.ok(go(4, { x: -1 }, ({ mode }) => mode === "rapids"), "walks in"); assert.equal(friend.rapids.ring, null); assert.equal(friend.move.name, "Slide_Down"); assert.ok(go(22, {}, ({ mode }) => mode === "swim"), "swims"); assert.ok(pooled(friend.place.x, friend.place.z) < -0.5); fine();
  for (let n = 0; n < 90; n++) {
    const p = WAY[16 + Math.floor((n / 90) * (WAY.length - 17))], side = (((n * 37) % 100) / 50 - 1) * 1.1, all = visit({ x: p.x + side * cos(p.heading), z: p.z - side * sin(p.heading) }); Object.assign(all.friend.place, { y: p.y + 1.6 }); all.friend.mode = "air"; all.friend.rise = 0;
    assert.ok(all.go(1.5, {}, ({ mode }) => mode === "rapids"), `falls on it at ${p.at.toFixed(1)}: ${all.friend.mode}`); all.go(0.6); all.fine();
  }
});

test("a gift comes along on its lap, and the rings never run out", () => {
  const { friend, go, press, fine } = up(), gift = friend.things.find(({ id }) => id === "gift-pink"); Object.assign(gift, { x: friend.place.x - 0.6, y: TOWER.top, z: friend.place.z }); friend.carries = gift; gift.hold = 1; friend.posture = "carry"; go(0.3); press();
  assert.ok(go(1, {}, ({ mode }) => mode === "rapids")); assert.equal(friend.move.name, "Ring_Carry"); assert.ok(go(20, {}, ({ mode }) => mode === "ride")); assert.equal(friend.carries, gift); fine();
  const all = up(); for (let k = 0; k < 5; k++) {
    Object.assign(all.friend.place, TOP); all.friend.mode = "ground"; all.friend.rides = null; all.friend.speed = 0; all.go(0.5); assert.equal(all.press(), "rapids", `ride ${k + 1}`); assert.ok(all.go(22, {}, ({ mode }) => mode === "ride")); all.press(); all.go(0.5);
    const { rings } = all.friend.water; assert.equal(rings.filter(({ ready }) => ready).length, 1); assert.ok(rings.every(({ x, z, y, ready }) => ready || y < -20 || pooled(x, z) < 0.5), "the others are in the pool or on the stick");
  }
});

test("another friend may come in the middle of it", () => {
  const { friend, go, press } = up(); press(); go(1, {}, ({ mode }) => mode === "rapids"); go(4); const left = friend.leave(), next = createExplorer({ ...MEADOW, ...left, homes: homesFor("alien-bear") }, lengths);
  assert.equal(next.water.rings.filter(({ ready }) => ready).length, 1); for (let k = 0; k < 60 * 25; k++) { next.step(1 / 60, {}); assert.ok([next.place.x, next.place.y, next.place.z].every(Number.isFinite)); } assert.ok(["ground", "swim", "ride"].includes(next.mode), next.mode);
});
