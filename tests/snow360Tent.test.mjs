// The changing tent: in through the door, new clothes, the curtains, and out again.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createExplorer } from "../components/snow360Explorer.js";
import { BLOCKS, LAMPS, MEADOW, POND, SPOTS, TENT, TREES, ground, homesFor, pooled } from "../components/snow360Meadow.js";
import { DOOR, SHOW, wallOf } from "../components/snow360Tent.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), { hypot, atan2, sin, cos, abs, PI } = Math;
const lengths = Object.fromEntries(JSON.parse(fs.readFileSync(path.join(root, "art/character/control_rig/aliens_motion.json"))).clips.map(({ name, duration, frames, fps }) => [name, duration ?? (frames?.length ?? 24) / (fps ?? 24)]));
const out = (far, side = 0) => ({ x: TENT.x + far * sin(TENT.turn) + side * cos(TENT.turn), z: TENT.z + far * cos(TENT.turn) - side * sin(TENT.turn) });
const from = ({ x, z }) => hypot(x - TENT.x, z - TENT.z);

function visit(start, more = {}) {
  const friend = createExplorer({ ...MEADOW, homes: homesFor("alien-cat"), start: { heading: PI, ...start }, ...more }, lengths), heard = [], wrong = new Set(); let last = { ...friend.place }, event = friend.event;
  const go = (seconds, input = {}, until) => {
    for (let k = 0; k < seconds * 60; k++) {
      friend.step(1 / 60, typeof input === "function" ? input(friend) : input); const { place } = friend, went = hypot(place.x - last.x, place.z - last.z);
      if (friend.event !== event) { event = friend.event; heard.push(event.kind); }
      if (![place.x, place.y, place.z, friend.heading, friend.tent.shut].every(Number.isFinite)) wrong.add(`no number in ${friend.mode}`);
      if (went > 0.12) wrong.add(`jumps ${went.toFixed(2)} m in ${friend.mode}`); if (!lengths[friend.move.name]) wrong.add(`no move ${friend.move.name}`);
      const { x, z } = place; if (place.y < 1.5) for (const post of wallOf(TENT)) if (hypot(x - post.x, z - post.z) < post.r + 0.1) wrong.add(`in the wall in ${friend.mode}`);
      last = { ...place }; if (until?.(friend)) return true;
    }
    return false;
  };
  const to = (x, z, more2 = {}) => ({ place }) => { const far = hypot(x - place.x, z - place.z) || 1; return { x: (x - place.x) / far, z: (z - place.z) / far, ...more2 }; };
  return { friend, go, to, heard, fine: () => assert.deepEqual([...wrong], []) };
}

test("it stands free, and there is room in front of its door for whoever looks", () => {
  for (const { x, z, r } of [...TREES, ...LAMPS]) assert.ok(hypot(x - TENT.x, z - TENT.z) > TENT.r + r + 1);
  for (const b of BLOCKS) assert.ok(hypot(b.x - TENT.x, b.z - TENT.z) > TENT.r + hypot(b.w, b.d) / 2 + 1); for (const [x, z] of SPOTS) assert.ok(hypot(x - TENT.x, z - TENT.z) > TENT.r + 1);
  assert.ok(POND.level < ground(TENT.x, TENT.z) && pooled(TENT.x, TENT.z) > TENT.r + 1);
  for (let far = 2; far < 5.6; far += 0.4) for (const side of [-0.8, 0, 0.8]) { const { x, z } = out(far, side); for (const t of [...TREES, ...LAMPS]) assert.ok(hypot(t.x - x, t.z - z) > t.r + 0.5, `${far} m in front`); for (const b of BLOCKS) assert.ok(hypot(b.x - x, b.z - z) > hypot(b.w, b.d) / 2); }
  let low = 9, high = -9; for (let a = 0; a < 6.3; a += 0.2) for (let r = 0; r <= TENT.r; r += 0.35) { const y = ground(TENT.x + r * sin(a), TENT.z + r * cos(a)); low = Math.min(low, y); high = Math.max(high, y); } assert.ok(high - low < 0.03, "its floor is flat");
});

test("one walks in only through the door", () => {
  for (const a of [1.2, 2, PI, 4, 5]) { const { x, z } = { x: TENT.x + 3 * sin(TENT.turn + a), z: TENT.z + 3 * cos(TENT.turn + a) }, { friend, go, to, fine } = visit({ x, z }); go(4, to(TENT.x, TENT.z, { run: a > 3 })); assert.ok(from(friend.place) > TENT.r - 0.1, `from ${a}: ${from(friend.place).toFixed(2)}`); fine(); }
  const { friend, go, to, fine } = visit(out(4)); go(4, to(TENT.x, TENT.z)); assert.ok(from(friend.place) < 0.4, "through the door"); fine();
});

for (const [name, start] of [["in front of it", out(2.4)], ["from beside the door", out(1.5, 1.05)], ["and already inside", out(-0.5, 0.4)]]) test(`new clothes: ${name}`, () => {
  const { friend, go, heard, fine } = visit(start), { tent } = friend; go(0.2); assert.equal(friend.offer?.kind, "clothes"); assert.equal(friend.offer.label, "Change clothes"); go(0.1, { action: true });
  assert.ok(go(8, {}, () => tent.open), `the wardrobe opens: ${friend.mode} ${JSON.stringify(friend.place)}`); assert.equal(friend.mode, "dressing"); assert.ok(cos(friend.heading - TENT.turn) > 0.98 && hypot(friend.place.x - tent.stands.x, friend.place.z - tent.stands.z) < 0.1);
  // It turns as one likes, shows a move, and does not walk away.
  tent.wish = { yaw: PI, clip: "Dance_Happy", speed: 0.5 }; go(1, { x: 1, run: true, jump: true }); assert.ok(cos(friend.heading - TENT.turn) < -0.98); assert.equal(friend.move.name, "Dance_Happy"); assert.equal(friend.move.speed, 0.5); assert.equal(friend.mode, "dressing");
  tent.wish = { yaw: 0.4, clip: "Idle_Breathe", speed: 1, ends: "save" }; go(0.1); assert.equal(friend.mode, "tada"); assert.equal(tent.open, false); let shut = 0; assert.ok(go(9, {}, ({ mode }) => { shut = Math.max(shut, tent.shut); return mode === "ground"; }));
  assert.ok(shut > 0.999, "the curtains close"); assert.equal(tent.shut, 0); for (const kind of ["curtain", "tada"]) assert.equal(heard.filter((k) => k === kind).length, 1, kind); assert.ok(friend.others.friends.some(({ greeted, moment, act, move }) => greeted || moment || act || move)); fine();
  go(4, { x: sin(TENT.turn), z: cos(TENT.turn) }); assert.ok(from(friend.place) > 3, "and out"); fine();
});

test("without new clothes it just goes on; and another friend goes on choosing", () => {
  const { friend, go, heard, fine } = visit(out(2.2)); go(0.2); go(0.1, { action: true }); go(8, {}, () => friend.tent.open); const left = friend.leave(); assert.equal(left.tent.open, true);
  friend.tent.wish = { ends: "back" }; go(0.1); assert.equal(friend.mode, "ground"); assert.ok(!heard.includes("tada")); fine();
  const next = visit(left.start, { ...left, homes: homesFor("alien-koala") }).friend; assert.equal(next.mode, "dressing"); assert.ok(next.tent.open && hypot(next.place.x - next.tent.stands.x, next.place.z - next.tent.stands.z) < 1e-6);
  next.step(1 / 60, {}); assert.equal(next.leave().tent.open, true); assert.ok(SHOW.rustles > 0.3 && DOOR < 1);
  // Nobody falls through the roof.
  const { friend: high, go: falls } = visit({ x: TENT.x + 0.2, z: TENT.z + 0.1 }); high.place.y = 6; high.mode = "air"; falls(4); assert.ok(from(high.place) > TENT.r, "slides off beside it");
});
