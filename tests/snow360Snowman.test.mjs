// The snowman: two snowballs that grow, a face, a scarf, antennas, and then it wakes up.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createExplorer, draughtOf } from "../components/snow360Explorer.js";
import { BLOCKS, LAMPS, MEADOW, POND, SNOWMAN, SPOTS, TREES, ground, homesFor, pooled } from "../components/snow360Meadow.js";
import { BODY, HEAD, LOOKS, SMALL, headAt, pawsIn } from "../components/snow360Snowman.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), { hypot, atan2, sin, cos, abs, PI } = Math;
const lengths = Object.fromEntries(JSON.parse(fs.readFileSync(path.join(root, "art/character/control_rig/aliens_motion.json"))).clips.map(({ name, duration, frames, fps }) => [name, duration ?? (frames?.length ?? 24) / (fps ?? 24)]));

function visit(start = { x: 1.3, z: -14 }, more = {}) {
  const friend = createExplorer({ ...MEADOW, homes: homesFor("alien-cat"), start: { heading: PI, ...start }, ...more }, lengths), heard = [], wrong = new Set(); let last = { ...friend.place }, event = friend.event;
  const go = (seconds, input = {}, until) => {
    for (let k = 0; k < seconds * 60; k++) {
      friend.step(1 / 60, typeof input === "function" ? input(friend) : input); const { place } = friend, went = hypot(place.x - last.x, place.z - last.z);
      if (friend.event !== event) { event = friend.event; heard.push(event.kind); }
      if (![place.x, place.y, place.z, friend.heading, ...friend.things.flatMap((t) => [t.x, t.y, t.z, t.r ?? 0])].every(Number.isFinite)) wrong.add(`no number in ${friend.mode}`);
      if (went > 0.12) wrong.add(`jumps ${went.toFixed(2)} m in ${friend.mode}`); if (!lengths[friend.move.name]) wrong.add(`no move ${friend.move.name}`);
      if (friend.snowman.stage > 1 && friend.snowman.head.share === 1 && !friend.snowman.gone && hypot(place.x - SNOWMAN.x, place.z - SNOWMAN.z) < BODY + 0.2) wrong.add("in the snowman");
      last = { ...place }; if (until?.(friend)) return true;
    }
    return false;
  };
  const to = (x, z, more2 = {}) => ({ place }) => { const far = hypot(x - place.x, z - place.z) || 1; return { x: (x - place.x) / far, z: (z - place.z) / far, ...more2 }; };
  /** Walks round a ball until it is between the friend and the place, and pushes it there. */
  const rolls = (ball, run = false) => {
    const a = atan2(ball.x - SNOWMAN.x, ball.z - SNOWMAN.z), stage = friend.snowman.stage; friend.place.x = ball.x + sin(a) * 1.2; friend.place.z = ball.z + cos(a) * 1.2; last = { ...friend.place }; friend.heading = a + PI; friend.speed = 0;
    return go(12, (f) => { const h = atan2(SNOWMAN.x - ball.x, SNOWMAN.z - ball.z), px = f.place.x - ball.x, pz = f.place.z - ball.z, off = px * cos(h) - pz * sin(h), way = h - Math.max(-0.7, Math.min(0.7, off * 1.6)); return { x: sin(f.mode === "push" ? h : way), z: cos(f.mode === "push" ? h : way), run }; }, () => friend.snowman.stage > stage);
  };
  const press = () => { const { kind, part } = friend.offer ?? {}; go(0.1, { action: true }); return part ?? kind; };
  return { friend, go, to, rolls, press, heard, fine: () => assert.deepEqual([...wrong], []) };
}

test("its place is free, and the snowballs lie near it", () => {
  const free = (x, z, r, what) => { for (const { x: tx, z: tz, r: tr } of [...TREES, ...LAMPS]) assert.ok(hypot(tx - x, tz - z) > r + tr + 0.4, what); for (const b of BLOCKS) assert.ok(hypot(b.x - x, b.z - z) > r + hypot(b.w, b.d) / 2, what); assert.ok(POND.level < ground(x, z) && pooled(x, z) > r + 1, what); };
  free(SNOWMAN.x, SNOWMAN.z, 1.6, "the snowman"); const balls = MEADOW.things().filter(({ snow }) => snow); assert.equal(balls.length, 2);
  for (const { x, z, r } of balls) { free(x, z, r + 0.4, "a snowball"); const far = hypot(x - SNOWMAN.x, z - SNOWMAN.z); assert.ok(far > 3.5 && far < 7); for (const [sx, sz] of SPOTS) assert.ok(hypot(sx - x, sz - z) > 1, "a gift's place"); }
  assert.ok(pawsIn(SMALL) > 0.25 && pawsIn(SMALL) < SMALL && abs(pawsIn(0.5) - 0.5) < 1e-9); for (const ball of balls) assert.equal(draughtOf(ball), null, "snow stays on the shore");
});

test("rolled, the balls grow; the first one stays, the second one hops on top; then it is dressed and wakes up", () => {
  const all = visit(), { friend, go, rolls, press, heard, fine } = all, { snowman, others } = friend, [one, two] = snowman.balls;
  assert.ok(rolls(one, true), "the first one arrives"); assert.ok(one.y < -20 && snowman.base.r > 0.45, `it has grown: ${snowman.base.r.toFixed(2)}`); assert.equal(friend.mode, "ground"); go(1); assert.ok(abs(snowman.base.r - BODY) < 1e-6 && hypot(snowman.base.x - SNOWMAN.x, snowman.base.z - SNOWMAN.z) < 1e-6);
  assert.ok(rolls(two), "the second one too"); assert.equal(snowman.stage, 2); go(1, { z: 1 }); assert.ok(snowman.head.share === 1 && abs(snowman.head.r - HEAD) < 1e-6 && heard.includes("stack")); assert.ok(snowman.posts[0].top > headAt());
  for (const part of ["face", "scarf", "antennas"]) {
    for (const f of others.friends) Object.assign(f, { greeted: true }); assert.ok(go(12, all.to(SNOWMAN.x + 0.3, SNOWMAN.z), ({ offer }) => offer?.kind === "dress"), `${part} is offered`); assert.equal(press(), part);
    assert.ok(go(8, {}, () => snowman[part] === 1), `${part} is on: ${friend.mode} ${friend.move.name}`); assert.ok(go(3, {}, ({ mode }) => mode === "ground")); const a = atan2(friend.place.x - SNOWMAN.x, friend.place.z - SNOWMAN.z); assert.ok(cos(a - SNOWMAN.heading) > 0.55, "from the front");
  }
  assert.equal(snowman.stage, 5); assert.ok(heard.includes("awake")); go(3); assert.ok(snowman.waves === 0 || snowman.waves > 0); fine();
  // It looks after whoever walks by, waves, and dances along.
  go(5, all.to(SNOWMAN.x + 1.6, SNOWMAN.z + 1.2)); assert.ok(snowman.turn > 0.3); go(6, all.to(SNOWMAN.x + 5.5, SNOWMAN.z + 2.5)); heard.length = 0; assert.ok(go(6, all.to(SNOWMAN.x, SNOWMAN.z + 1.5), () => snowman.waves > 0), "says hello"); assert.ok(heard.includes("coo"));
  go(2.5); go(0.1, { trick: "Dance_Happy" }); go(0.6); assert.ok(snowman.dance > 2, "dances along"); go(5); fine();
  // And a new one, another day.
  assert.ok(go(6, all.to(SNOWMAN.x, SNOWMAN.z), ({ offer }) => offer?.kind === "anew")); const look = snowman.look; press(); go(1.5); assert.equal(snowman.stage, 0); assert.notEqual(snowman.look, look); assert.ok(snowman.look < LOOKS); for (const ball of snowman.balls) assert.ok(ball.r === SMALL && abs(ball.y - ground(ball.x, ball.z)) < 1e-6 && ball.shown === 1); fine();
  assert.ok(rolls(two)); go(1); assert.ok(rolls(one)); assert.equal(snowman.stage, 2, "in the other order too"); fine();
});

test("friends who are near cheer when it wakes up", () => {
  const { friend, go } = visit(); friend.others.friends.forEach((f, i) => { if (!f.seated) Object.assign(f, { x: SNOWMAN.x + 3 * sin(i), z: SNOWMAN.z + 3 * cos(i), greeted: true }); }); go(0.2);
  assert.ok(friend.others.cheers(SNOWMAN, 9) >= 3); const seen = new Set(); go(3.5, {}, () => { for (const f of friend.others.friends) seen.add(f.move.name); return false; }); assert.ok(["Victory_Cheer", "Happy_Jump", "Clap_Hands"].filter((name) => seen.has(name)).length >= 2, [...seen].join(" "));
});

test("another friend finds it as it was left", () => {
  const { friend, go, rolls } = visit(), [one, two] = friend.snowman.balls; rolls(one); go(1); let next = createExplorer({ ...MEADOW, ...friend.leave(), homes: homesFor("alien-bear") }, lengths); assert.equal(next.snowman.stage, 1); assert.equal(next.snowman.base.r, BODY); assert.equal(next.snowman.balls.filter(({ y }) => y < -20).length, 1);
  rolls(two); go(1); next = createExplorer({ ...MEADOW, ...friend.leave(), homes: homesFor("alien-bear") }, lengths); assert.equal(next.snowman.stage, 2); assert.ok(next.snowman.posts[0].top > 1); for (let k = 0; k < 60; k++) next.step(1 / 60, {});
});
