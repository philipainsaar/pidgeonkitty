// The snow meadow: a friend walks, ducks, climbs, carries, pushes, sits, swims and sails where it is steered.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createExplorer, draughtOf, isHeavy, pushSpeed, SPEED, weightOf } from "../components/snow360Explorer.js";
import { BLOCKS, CREAM, EDGE, MEADOW, fromMid, POND, POSTS, TREES, ground, inBlock } from "../components/snow360Meadow.js";
import { pawsIn } from "../components/snow360Snowman.js";
import { CARRY, HEAD_TOP, LEDGE, PLAY_ONCE, PUSH_HEAVY, PUSH_ROUND, SITS, TRAVEL, WALL, WATER } from "../components/snow360OpenMoves.js";

/** How long each move is, from the file the game loads. */
const file = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "../public/models/snow360-moves.glb"));
const g = JSON.parse(file.subarray(20, 20 + file.readUInt32LE(12)));
const lengths = Object.fromEntries(g.animations.map(({ name, samplers }) => [name, Math.max(...samplers.map(({ input }) => g.accessors[input].max[0]))]));

const block = (id) => BLOCKS.find((one) => one.id === id);
/** Steers one friend; `go` ends when `until` says so and tells whether it did in time. */
function visit(x, z, heading = 0) {
  const friend = createExplorer({ ...MEADOW, start: { x, z, heading } }, lengths), seen = new Set(), wrong = [];
  let last = { ...friend.place };
  const go = (seconds, input, until) => {
    for (let k = 0; k < seconds * 60; k++) {
      const climbs = friend.mode === "hoist"; // then the move itself carries the friend, not its place
      friend.step(1 / 60, typeof input === "function" ? input(friend) : input);
      const { place } = friend, went = Math.hypot(place.x - last.x, place.z - last.z);
      seen.add(friend.move.name);
      if (![place.x, place.y, place.z, friend.heading, friend.move.speed].every(Number.isFinite)) wrong.push("no number");
      if (went > (friend.mode === "ride" ? 1.1 * SPEED.dash / 60 : 0.08) && friend.mode !== "ground" && !climbs) wrong.push(`jumped ${went.toFixed(2)} m in ${friend.mode}`);
      if (place.y < ground(place.x, place.z) - 0.05 && friend.mode !== "hoist") wrong.push(`${(ground(place.x, place.z) - place.y).toFixed(2)} m in the ground, ${friend.mode}`);
      last = { ...place };
      if (until?.(friend)) return true;
    }
    return false;
  };
  const to = (tx, tz, more = {}) => ({ place }) => { const dx = tx - place.x, dz = tz - place.z, far = Math.hypot(dx, dz) || 1; return { x: dx / far, z: dz / far, ...more }; };
  const at = (tx, tz, near = 0.3) => ({ place }) => Math.hypot(tx - place.x, tz - place.z) < near;
  const press = () => go(0.1, { action: true });
  return { friend, seen, wrong, go, to, at, press, walk: (tx, tz, more) => go(20, to(tx, tz, more), at(tx, tz)), fine: () => assert.deepEqual([...new Set(wrong)], []) };
}

test("the map: every move can be used somewhere, and nothing stands in something else", () => {
  for (const id of ["gate", "tunnel"]) assert.ok(block(id).bottom >= HEAD_TOP[id === "gate" ? "Crouch_Walk" : "Crawl"] + 0.08, id); // with ears folded over
  assert.ok(block("gate").bottom < HEAD_TOP.Walk && block("tunnel").bottom < HEAD_TOP.Crouch_Walk);
  for (const tree of TREES) assert.ok(BLOCKS.every((one) => { const [x, z] = inBlock(one, tree.x, tree.z); return Math.abs(x) > one.w / 2 + tree.r || Math.abs(z) > one.d / 2 + tree.r; }), `tree at ${tree.x}, ${tree.z}`);
  assert.ok(POND.level - ground(POND.x, POND.z) > WATER.Float_Idle + 0.2);
  for (const thing of MEADOW.things()) { assert.ok(fromMid(thing.x, thing.z) < EDGE - 2); if (thing.size) assert.ok(thing.size <= CARRY.wide); }
  for (const move of ["Scamper", ...Object.keys(TRAVEL), ...PLAY_ONCE]) assert.ok(lengths[move] > 0, move);
});

test("walks and runs as fast as its feet do, and stands still by itself", () => {
  const { friend, go, seen, fine } = visit(0, -12);
  go(1, { z: 0.3 }); assert.equal(friend.move.name, "Walk", "slowly with the stick held a little");
  assert.ok(Math.abs(friend.move.speed * TRAVEL.Walk - 0.3 * SPEED.walk) < 0.03);
  go(1, { z: 1 }); assert.equal(friend.move.name, "Trot");
  assert.ok(Math.abs(friend.move.speed * TRAVEL.Trot - SPEED.walk) < 0.03);
  const from = friend.place.z; go(1, { z: 1 });
  assert.ok(Math.abs(friend.place.z - from - SPEED.walk) < 0.05);
  go(1, { x: 1, run: true });
  assert.equal(friend.move.name, "Scamper");
  assert.ok(Math.abs(friend.move.speed * TRAVEL.Scamper - SPEED.run) < 0.06);
  assert.ok(friend.move.speed < 1.5, "in long leaps, not with whirring feet");
  assert.ok(Math.abs(friend.heading - Math.PI / 2) < 0.02);
  go(1, {}); assert.equal(friend.move.name, "Idle_Breathe");
  go(20, {}); assert.ok(seen.has("Look_Around") || seen.has("Tail_Swish") || seen.has("HeadTilt_Curious"), "looks about after a while");
  fine();
});

test("nobody walks through trees, walls or the edge of the world", () => {
  const solid = BLOCKS.filter(({ bottom }) => bottom < 0);
  for (let k = 0; k < 24; k++) {
    const angle = (k / 24) * Math.PI * 2, { friend, go, wrong } = visit(-2.4, -0.4);
    go(26, { x: Math.sin(angle), z: Math.cos(angle), run: true }, ({ place }) => {
      const inside = [...TREES, ...POSTS].some((post) => Math.hypot(place.x - post.x, place.z - post.z) < post.r + 0.3)
        || solid.some((one) => { const [x, z] = inBlock(one, place.x, place.z); return place.y < one.top - 0.2 && Math.hypot(Math.max(0, Math.abs(x) - one.w / 2), Math.max(0, Math.abs(z) - one.d / 2)) < 0.3; });
      if (inside) wrong.push(`inside something, ${friend.mode} at ${place.x.toFixed(1)}, ${place.z.toFixed(1)}`);
      return inside;
    });
    assert.deepEqual([...new Set(wrong)], [], `direction ${k}`);
    assert.ok(fromMid(friend.place.x, friend.place.z) <= EDGE + 0.01);
  }
});

test("jumps, and sails down slowly when the button is pressed again", () => {
  const { friend, go, fine } = visit(0, -16); let top = 0;
  go(0.1, { jump: true }); assert.equal(friend.move.name, "Jump_Start");
  go(3, {}, ({ place, mode }) => { top = Math.max(top, place.y - ground(place.x, place.z)); return mode === "ground"; });
  assert.ok(top > 0.45 && top < 0.75, `${top} m high`);
  Object.assign(friend.place, { x: 8.4, y: 4.5, z: 12 });
  assert.ok(go(4, { z: -1, run: true }, ({ mode }) => mode === "air")); go(0.2, { z: -1 });
  go(0.05, { z: -1, jump: true }); assert.ok(go(1, { z: -1 }, ({ mode }) => mode === "glide"), "a tap is enough");
  const from = { ...friend.place }; go(1, { z: -1 });
  assert.equal(friend.move.name, "Glide");
  assert.ok(from.y - friend.place.y < 0.8 && from.z - friend.place.z > 1.2, "far and slowly");
  go(0.05, { z: -1, jump: true }); assert.equal(friend.mode, "air", "and once more lets go");
  assert.ok(go(4, {}, ({ mode }) => mode === "ground"));
  // Tapped twice quickly it glides too, once it comes down; the next jump is a plain one.
  go(0.5, {}); go(0.05, { jump: true }); go(0.05, {}); go(0.05, { jump: true });
  assert.ok(go(2, {}, ({ mode }) => mode === "glide")); assert.ok(go(4, {}, ({ mode }) => mode === "ground"));
  go(0.5, {}); go(0.05, { jump: true }); assert.ok(!go(3, {}, ({ mode }) => mode === "glide"));
  fine();
});

test("ducks under the gate and crawls through the tunnel by itself, with room for the head", () => {
  for (const run of [false, true]) for (const [id, move] of [["gate", "Crouch_Walk"], ["tunnel", "Crawl"]]) for (const way of [1, -1]) {
    const one = block(id), s = Math.sin(one.turn) * way, c = Math.cos(one.turn) * way, { friend, seen, go, to, at, fine } = visit(one.x - s * 2.6, one.z - c * 2.6, one.turn);
    let lowest = 9;
    assert.ok(go(20, to(one.x + s * 2.6, one.z + c * 2.6, { run }), (now) => {
      const [x, z] = inBlock(one, now.place.x, now.place.z), head = { Walk: HEAD_TOP.Walk, Trot: HEAD_TOP.Walk, Scamper: HEAD_TOP.Walk, Idle_Breathe: HEAD_TOP.Walk, Crouch_Walk: HEAD_TOP.Crouch_Walk, Crouch_Idle: HEAD_TOP.Crouch_Walk, Crawl: HEAD_TOP.Crawl }[now.move.name];
      if (Math.abs(x) < one.w / 2 && Math.abs(z) < one.d / 2 + 0.6) lowest = Math.min(lowest, one.bottom - (now.place.y + head));
      return at(one.x + s * 2.6, one.z + c * 2.6)(now);
    }), id);
    assert.ok(seen.has(move) && lowest > 0.02, `${id}: ${move}, ${lowest.toFixed(2)} m of room`);
    go(0.5, {}); assert.equal(friend.posture, "stand");
    fine();
  }
});

test("running beside the tunnel or against its walls it does not go down on its paws", () => {
  const tunnel = block("tunnel"), c = Math.cos(tunnel.turn), s = Math.sin(tunnel.turn);
  for (const across of [1.8, 2, 2.4, -1.8, -2.2]) for (const aside of [-0.35, -0.2, 0, 0.2]) for (const run of [false, true]) {
    const { go, seen } = visit(tunnel.x + c * across - s * 4, tunnel.z - s * across - c * 4), way = [s - c * aside * Math.sign(across) * -1, c + s * aside * Math.sign(across) * -1];
    go(3, { x: way[0], z: way[1], run }); assert.ok(!seen.has("Crawl") && !seen.has("Crouch_Walk"), `${across} m beside it, ${aside}`);
  }
});

test("climbs the waffle hill step by step, pulls itself up, and comes down again", () => {
  const { friend, seen, go, to, fine } = visit(0.6, 5.2, Math.PI / 2);
  for (const [id, x, z] of [["hill-low", 4.6, 5.4], ["hill-middle", 5.2, 9], ["hill-high", 8.4, 12]]) {
    const wall = block(id);
    assert.ok(go(15, to(x, z), ({ mode }) => mode === "climb"), `${id}: takes hold`);
    go(0.6, to(x, z));
    const [lx, lz] = inBlock(wall, friend.place.x, friend.place.z), far = Math.max(Math.abs(lx) - wall.w / 2, Math.abs(lz) - wall.d / 2);
    assert.ok(Math.abs(far - WALL) < 0.02, `${id}: ${far.toFixed(2)} m in front of the wall`);
    assert.ok(go(8, to(x, z), ({ mode }) => mode === "ledge"));
    assert.ok(Math.abs(wall.top - friend.place.y - LEDGE) < 0.02);
    assert.ok(go(4, to(x, z), ({ mode }) => mode === "ground"));
    assert.ok(Math.abs(friend.place.y - wall.top) < 0.02, `${id}: stands on top`);
  }
  assert.ok(seen.has("Ledge_Hold") && seen.has("Ledge_Up"));
  // down the wall, paw over paw
  const low = visit(0.6, 5.2, Math.PI / 2);
  low.go(5, { x: 1 }, ({ mode, place }) => mode === "climb" && place.y > 0.5);
  assert.ok(low.go(5, { x: -1 }, ({ mode }) => mode === "ground")); low.fine();
  assert.ok(low.friend.place.y < 0.05);
  fine();
});

test("climbs slowly, or fast with the run button, up and down, and is over the edge sooner then", () => {
  const wall = block("tower"), top = ({ mode, place }) => mode === "ground" && place.y > wall.top - 0.05, climbs = ({ mode }) => mode === "climb", took = {};
  for (const run of [false, true]) {
    const { friend, go, seen, fine } = visit(wall.x + wall.w / 2 + 2, wall.z, -Math.PI / 2), up = { x: -1, run };
    assert.ok(go(4, up, climbs), "takes hold");
    const grabs = friend.place.y; go(0.4, up); const from = friend.place.y; go(1, up);
    assert.ok(Math.abs(friend.place.y - from - (run ? SPEED.scurry : SPEED.climb)) < 0.05, `${run ? "fast" : "slow"}: ${(friend.place.y - from).toFixed(2)} m in a second`);
    assert.equal(friend.move.name, run ? "Climb_Fast" : "Climb_Wall"); assert.ok(friend.move.speed < (run ? 2.1 : 3)); assert.ok(from - grabs < SPEED.run * 0.4);
    let time = 0; assert.ok(go(20, up, (now) => { time++; return top(now); }), "gets to the top"); took[run] = time / 60 + 1.4; // with the 1.4 s before
    assert.equal(seen.has("Climb_Fast"), run); assert.equal(seen.has("Ledge_Hold"), !run, "fast it goes over the edge in one go"); fine();
  }
  assert.ok(took.true < 2.55 && took.false > 10, `${took.true.toFixed(2)} s fast, ${took.false.toFixed(1)} s slowly`); // the tower in two and a half seconds
  assert.ok(SPEED.scurry < SPEED.run, "up a wall it is not faster than on the snow");
  // from fast to slow, stop, and down again
  const { friend, go, fine } = visit(wall.x + wall.w / 2 + 2, wall.z, -Math.PI / 2);
  go(4, { x: -1, run: true }, climbs); go(0.7, { x: -1, run: true }); assert.equal(friend.move.name, "Climb_Fast");
  let fastest = 0; go(0.6, { x: -1 }, ({ move }) => { fastest = Math.max(fastest, move.speed); return false; });
  assert.equal(friend.move.name, "Climb_Wall"); assert.ok(fastest < 5, "no whirring paws on the way");
  go(0.8, {}); const stays = friend.place.y; go(1, { run: true }); assert.ok(Math.abs(friend.place.y - stays) < 0.005); assert.equal(friend.move.name, "Climb_Wall", "holds on with a paw while it waits");
  go(0.6, { x: -1, run: true }); const high = friend.place.y; go(0.5, { x: 1, run: true });
  assert.ok(high - friend.place.y > 1, "down as fast"); assert.ok(friend.move.speed < 0 && friend.move.name === "Climb_Fast");
  assert.ok(go(5, { x: 1, run: true }, ({ mode }) => mode === "ground")); assert.ok(friend.place.y < 0.1); fine();
});

test("whoever comes to a wall at a run, in a jump or sailing does not whirr up it", () => {
  const wall = block("tower");
  for (const run of [true, false]) for (const [name, jumps] of [["on foot", 0], ["jumping", 1], ["sailing", 2]]) {
    const { friend, go, seen } = visit(wall.x + wall.w / 2 + (run ? 5 : 3.2), wall.z, -Math.PI / 2), on = { x: -1, run }; let most = 0;
    go(0.5, on); if (jumps) { go(0.1, { ...on, jump: true }); go(0.35, on); } if (jumps > 1) go(0.1, { ...on, jump: true });
    assert.ok(go(4, on, ({ mode }) => mode === "climb"), `${name}: takes hold`); if (jumps > 1) assert.ok(seen.has("Glide"));
    go(0.5, on, ({ move }) => { most = Math.max(most, Math.abs(move.speed)); return false; });
    assert.ok(most > 0.5 && most < 3.2, `${run ? "running" : "walking"}, ${name}: played ${most.toFixed(1)} times as fast`);
  }
});

test("picks a gift up, carries it and puts it down where it stands then", () => {
  const { friend, seen, go, to, press, fine } = visit(1.0, -7.4), gift = friend.things.find(({ id }) => id === "gift-pink");
  assert.ok(go(8, to(gift.x, gift.z), ({ offer }) => offer?.kind === "pick"));
  press();
  assert.ok(go(5, {}, ({ mode, carries }) => mode === "ground" && carries === gift));
  assert.equal(gift.hold, 1);
  go(3, { x: -1 }); assert.equal(friend.move.name, "Carry_Walk");
  assert.ok(Math.abs(friend.move.speed * TRAVEL.Carry_Walk - SPEED.carry) < 0.03);
  assert.equal(friend.offer.kind, "put"); press();
  assert.ok(go(4, {}, ({ mode }) => mode === "ground"));
  assert.ok(!go(0.5, {}, ({ move }) => move.name !== "Idle_Breathe"), "does not hug the air afterwards");
  assert.equal(friend.carries, null); assert.equal(gift.hold, 0);
  assert.ok(Math.abs(Math.hypot(gift.x - friend.place.x, gift.z - friend.place.z) - CARRY.ahead) < 0.03);
  assert.ok(Math.abs(gift.y - ground(gift.x, gift.z)) < 0.01);
  assert.ok(seen.has("Pick_Up") && seen.has("Put_Down"));
  fine();
});

test("every gift can be picked up, from every side", () => {
  for (const { id, x, z, y } of MEADOW.things().filter(({ size, tea }) => size && !tea)) for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2, { friend, go, to, press } = visit(x + 1.6 * Math.sin(a), z + 1.6 * Math.cos(a), a + Math.PI); if (y) friend.place.y = y; // one lies on the hill
    assert.ok(go(6, to(x, z), ({ offer }) => offer?.kind === "pick"), `${id}, side ${k}`); go(0.3, {}); press();
    assert.ok(go(6, {}, ({ mode, carries }) => mode === "ground" && carries?.id === id), `${id} from side ${k}`);
  }
});

test("with something in its arms it runs too, and goes under the gate", () => {
  const gate = block("gate"), s = Math.sin(gate.turn), c = Math.cos(gate.turn);
  for (const run of [false, true]) {
    const { friend, go, to, press, seen, wrong, fine } = visit(gate.x - s * 6, gate.z - c * 6, gate.turn), gift = friend.things.find(({ size }) => size === 0.42), on = to(gate.x + s * 9, gate.z + c * 9, { run });
    Object.assign(gift, { x: friend.place.x + s * 0.6, z: friend.place.z + c * 0.6, y: friend.place.y }); go(0.2, {}); press(); assert.ok(go(5, {}, ({ mode, carries }) => mode === "ground" && carries));
    go(0.9, on); assert.equal(friend.move.name, run ? "Carry_Run" : "Carry_Walk");
    assert.ok(Math.abs(friend.move.speed * TRAVEL[friend.move.name] - (run ? SPEED.rush : SPEED.carry)) < 0.06);
    assert.ok(go(12, on, ({ place, move, offer }) => {
      const [x, z] = inBlock(gate, place.x, place.z);
      if (Math.abs(x) < gate.w / 2 && Math.abs(z) < gate.d / 2 + 0.6) { if (move.name !== "Carry_Low") wrong.push(`${move.name} under the gate`); if (offer) wrong.push("puts it down where it cannot stand up"); }
      return z > 1.8;
    }), "through the gate");
    go(0.3, on); assert.equal(friend.move.name, run ? "Carry_Run" : "Carry_Walk"); assert.equal(friend.carries, gift); fine();
  }
  const hill = block("hill-low"), top = visit(hill.x, hill.z), gift = top.friend.things.find(({ size }) => size); top.friend.place.y = hill.top; Object.assign(gift, { x: hill.x, z: hill.z + 0.6, y: hill.top }); top.go(0.2, {}); top.press(); top.go(5, {}, ({ mode, carries }) => mode === "ground" && carries);
  // Down from an edge it goes with the gift in its arms.
  assert.ok(top.go(4, { z: -1, run: true }, ({ place, mode }) => place.y < 0.3 && mode === "ground")); assert.ok(top.friend.carries === gift && top.seen.has("Carry_Jump_Air") && top.seen.has("Carry_Jump_Land") && !top.seen.has("Jump_Air")); top.fine();
});

/** A friend that takes something up, a little in front of it. */
function laden(x, z, heading = 0, y) {
  const all = visit(x, z, heading), gift = all.friend.things.find(({ size }) => size === 0.42); if (y) all.friend.place.y = y;
  Object.assign(gift, { x: x + 0.6 * Math.sin(heading), z: z + 0.6 * Math.cos(heading), y: all.friend.place.y }); all.go(0.2, {}); all.press();
  assert.ok(all.go(5, {}, ({ mode, carries }) => mode === "ground" && carries === gift)); all.seen.clear();
  return { ...all, gift };
}

test("jumps with something in its arms and keeps it", () => {
  for (const run of [false, true]) {
    const { friend, go, seen, gift, fine } = laden(0, -14), high = [];
    go(1, { z: 1, run }); go(0.05, { z: 1, run, jump: true });
    go(1.6, { z: 1, run }, ({ place }) => { high.push(place.y - ground(place.x, place.z)); });
    assert.ok(Math.max(...high) > 0.45 && Math.max(...high) < 0.7, `${Math.max(...high)} m high`);
    assert.ok(["Carry_Jump_Start", "Carry_Jump_Air", "Carry_Jump_Land"].every((move) => seen.has(move)) && !["Jump_Start", "Jump_Air", "Jump_Land", "Glide"].some((move) => seen.has(move)), [...seen].join());
    assert.equal(friend.carries, gift); assert.equal(gift.hold, 1); assert.equal(friend.move.name, run ? "Carry_Run" : "Carry_Walk"); fine();
  }
  // It does not hold on to walls, however often jump is pressed.
  const hill = block("hill-low"), wall = laden(hill.x, hill.z - hill.d / 2 - 2);
  wall.go(6, ({ since }) => ({ z: 1, run: true, jump: since % 0.3 < 0.1 })); assert.ok(!["Climb_Wall", "Ledge_Hold"].some((move) => wall.seen.has(move))); assert.ok(wall.friend.carries && wall.friend.place.y < 0.8); wall.fine();
});

test("glides with something in its arms", () => {
  const twice = (all, dir) => { all.go(0.1, { ...dir, run: true, jump: true }); all.go(0.25, { ...dir, run: true }); all.go(0.1, { ...dir, run: true, jump: true }); };
  // Down from the hill, on and on, and it lands with it.
  const hill = block("hill-low"), { friend, go, seen, gift, wrong, fine } = laden(3.6, hill.z + 1.2, Math.PI, hill.top); go(0.4, { z: -1, run: true }); twice({ go }, { z: -1 });
  assert.ok(go(1, { z: -1, run: true }, ({ mode }) => mode === "glide")); const from = friend.place.z; let last = friend.place.y;
  assert.ok(go(6, { z: -1, run: true }, ({ mode, place, rise }) => { if (place.y > last + 0.001 || rise < -1.3) wrong.push("does not sink slowly"); last = place.y; return mode === "ground"; }));
  assert.ok(from - friend.place.z > 5, `${(from - friend.place.z).toFixed(1)} m far`); assert.ok(seen.has("Carry_Glide") && seen.has("Carry_Jump_Land") && !seen.has("Glide") && !seen.has("Jump_Land")); assert.equal(friend.carries, gift); assert.equal(gift.hold, 1); fine();
  // Pressed once more it lets itself fall, still with it.
  const drop = laden(3.6, hill.z + 1.2, Math.PI, hill.top); drop.go(0.4, { z: -1, run: true }); twice(drop, { z: -1 }); drop.go(0.4, { z: -1 }); assert.equal(drop.friend.mode, "glide"); drop.go(0.05, { z: -1, jump: true });
  assert.equal(drop.friend.mode, "air"); assert.equal(drop.friend.move.name, "Carry_Jump_Air"); assert.ok(drop.go(2, {}, ({ mode }) => mode === "ground")); assert.ok(drop.friend.carries); drop.fine();
});

test("how fast it pushes says the weight: light things at a run, heavy ones in slow, hard steps", () => {
  const speed = (weight, run) => pushSpeed(weight, run);
  for (const run of [false, true]) for (let weight = 0; weight < 12; weight += 0.1) assert.ok(speed(weight + 0.1, run) < speed(weight, run) && speed(weight, run) > 0.1);
  assert.ok(speed(0, true) < SPEED.run && speed(0, false) < SPEED.walk, "never faster than without");
  assert.equal(weightOf({ r: 0.5 }), 1); assert.ok(weightOf({ r: 0.75 }) > 3); assert.equal(weightOf({ r: 0.75, weight: 0.2 }), 0.2);
  const found = {};
  for (const { id, r, weight } of MEADOW.things().filter((thing) => thing.r && !thing.play)) for (const run of [false, true]) {
    const { friend, go, wrong, fine } = visit(9, -16.5, -Math.PI / 2), ball = friend.things.find((thing) => thing.id === id), reach = () => (ball.snow ? pawsIn(ball.r) : r) + (isHeavy(ball) ? PUSH_HEAVY : PUSH_ROUND);
    Object.assign(ball, { x: 7.4, z: -16.5, y: ground(7.4, -16.5) }); for (const other of friend.things) if (other !== ball) other.z += 40;
    assert.ok(go(4, { x: -1, run }, ({ mode }) => mode === "push"), id); go(2.2, { x: -1, run });
    go(1, { x: -1, run }, ({ place, mode, speed: v, move }) => {
      if (mode !== "push" || Math.abs(Math.hypot(ball.x - place.x, ball.z - place.z) - reach()) > 0.01) wrong.push(`${id} lets go of it`);
      if (Math.abs(move.speed * TRAVEL[move.name] - v) > 0.01) wrong.push(`${move.name}: feet slide`);
      const steps = (2 * move.speed) / lengths[move.name]; if (steps > 7) wrong.push(`${move.name}: ${steps.toFixed(1)} steps a second`);
    });
    assert.ok(Math.abs(friend.speed - pushSpeed(weight, run)) < 0.02, `${id} ${friend.speed}`); found[`${id}${run ? " run" : ""}`] = friend.move.name; fine();
  }
  assert.deepEqual(found, { ball: "Push_Trot", "ball run": "Push_Run", "ball-light": "Push_Trot", "ball-light run": "Push_Run", "ball-heavy": "Push_Heavy", "ball-heavy run": "Push_Heavy", ...Object.fromEntries(["snow-0", "snow-1"].flatMap((id) => [[id, "Push_Trot"], [`${id} run`, "Push_Run"]])) });
});

test("a light ball rolls on when it is let go, a heavy one stays, and they bump into each other", () => {
  const far = {};
  for (const id of ["ball", "ball-light", "ball-heavy"]) {
    const { friend, go, fine } = visit(9, -16.5, -Math.PI / 2), ball = friend.things.find((thing) => thing.id === id);
    Object.assign(ball, { x: 7.4, z: -16.5, y: ground(7.4, -16.5) }); for (const other of friend.things) if (other !== ball) other.z += 40;
    go(3, { x: -1, run: true }); const { x, z } = ball; go(4, {}); far[id] = Math.hypot(ball.x - x, ball.z - z);
    assert.ok(!ball.roll && friend.mode === "ground" && friend.move.name === "Idle_Breathe"); assert.ok(Math.abs(ball.y - ground(ball.x, ball.z)) < 0.01); fine();
  }
  assert.ok(far["ball-light"] > 2 && far["ball-light"] < 5 && far.ball > 0.2 && far.ball < 1 && far["ball-heavy"] < 0.05, JSON.stringify(far));
  // The light one, let go at a run, jumps off the heavy one; the snowball, pushed into the light one, sends it off.
  const hit = (id, into) => {
    const { friend, go, fine } = visit(9, -16.5, -Math.PI / 2), [ball, other] = [id, into].map((name) => friend.things.find((thing) => thing.id === name));
    for (const thing of friend.things) thing.z += 40;
    Object.assign(ball, { x: 7.4, z: -16.5, y: ground(7.4, -16.5) }); Object.assign(other, { x: 1, z: -16.5, y: ground(1, -16.5) });
    go(6, { x: -1, run: true }, () => Math.hypot(ball.x - other.x, ball.z - other.z) < ball.r + other.r + 0.3); go(3, {}); fine();
    assert.ok(Math.hypot(ball.x - other.x, ball.z - other.z) > (ball.r + other.r) * 0.96, "not in each other"); return 1 - other.x;
  };
  assert.ok(Math.abs(hit("ball-light", "ball-heavy")) < 0.1); assert.ok(hit("ball", "ball-light") > 1);
  // Not through walls, and in the water it floats.
  for (let k = 0; k < 12; k++) {
    const { friend, go } = visit(-2.5, 0), ball = friend.things.find(({ id }) => id === "ball-light"), a = (k / 12) * Math.PI * 2; Object.assign(ball, { x: -2.5, z: -0.6, y: ground(-2.5, -0.6), roll: { x: 5 * Math.sin(a), z: 5 * Math.cos(a) } });
    go(5, {}, () => { assert.ok(ball.y > POND.level - 0.3 && fromMid(ball.x, ball.z) < EDGE); for (const b of MEADOW.blocks) if (b.top > 0.4 && b.bottom < 0) { const [x, z] = inBlock(b, ball.x, ball.z); assert.ok(Math.hypot(Math.max(0, Math.abs(x) - b.w / 2), Math.max(0, Math.abs(z) - b.d / 2)) > ball.r * 0.8, b.id); } }); assert.ok(!ball.roll && (!ball.drift || Math.hypot(ball.drift.x, ball.drift.z) < 0.12));
  }
});

test("the big snowball does not fit under the gate", () => {
  const gate = block("gate"), s = Math.sin(gate.turn), c = Math.cos(gate.turn), { friend, go, to } = visit(gate.x - s * 4, gate.z - c * 4, gate.turn), ball = friend.things.find(({ id }) => id === "ball-heavy");
  Object.assign(ball, { x: gate.x - s * 1.6, z: gate.z - c * 1.6, y: 0 }); go(12, to(gate.x + s * 9, gate.z + c * 9), () => inBlock(gate, ball.x, ball.z)[1] > 0);
  assert.ok(inBlock(gate, ball.x, ball.z)[1] < -0.6 && inBlock(gate, ball.x, ball.z)[1] > -1.1);
});

test("pushes the snowball ahead of it, and not into things", () => {
  const { friend, seen, go, wrong, fine } = visit(-1.4, -5), ball = friend.things.find(({ kind }) => kind === "ball"), from = ball.z;
  assert.ok(go(6, { z: 1 }, ({ mode }) => mode === "push"));
  go(3, { z: 1 }, ({ since }) => { if (since > 0.4 && Math.abs(Math.hypot(ball.x - friend.place.x, ball.z - friend.place.z) - (PUSH_ROUND + ball.r)) > 0.01) wrong.push("lets go of it"); });
  assert.ok(ball.z - from > 2 && seen.has("Push_Trot"), `${ball.z - from} m, ${[...seen]}`);
  go(0.4, {}); assert.equal(friend.mode, "ground");
  // against a wall
  const wall = visit(-0.4, 5.2, Math.PI / 2), other = wall.friend.things.find(({ kind }) => kind === "ball"); Object.assign(other, { x: 0.6, z: 5.2, y: ground(0.6, 5.2) });
  wall.go(6, { x: 1 });
  assert.ok(other.x < block("hill-low").x - block("hill-low").w / 2 - other.r + 0.05, "stops at the wall");
  fine();
});

test("with the snowball it ducks under the gate too, and does not push it where it has to crawl", () => {
  const gate = block("gate"), s = Math.sin(gate.turn), c = Math.cos(gate.turn), v = visit(gate.x - s * 3.6, gate.z - c * 3.6, gate.turn), { friend, go, to, wrong } = v, ball = friend.things.find(({ kind }) => kind === "ball");
  Object.assign(ball, { x: gate.x - s * 2.5, z: gate.z - c * 2.5, y: 0 });
  let under = 0;
  assert.ok(go(20, to(gate.x + s * 9, gate.z + c * 9), ({ place, mode, move }) => {
    const [x, z] = inBlock(gate, place.x, place.z);
    if (Math.abs(x) < gate.w / 2 && Math.abs(z) < gate.d / 2 + 0.6) { under++; if (mode !== "push" || move.name !== "Push_Low") wrong.push(`${mode}, ${move.name} under the gate`); }
    return z > 1.6;
  }), "through the gate");
  assert.ok(under > 20); go(0.5, to(gate.x + s * 9, gate.z + c * 9)); assert.equal(friend.move.name, "Push_Trot", "stands up behind it"); v.fine();
  // Stops half way: stays small.
  Object.assign(friend.place, { x: gate.x - s * 1.6, z: gate.z - c * 1.6 }); Object.assign(ball, { x: gate.x - s * 0.7, z: gate.z - c * 0.7 }); friend.heading = gate.turn;
  go(6, to(gate.x + s * 9, gate.z + c * 9), ({ place }) => inBlock(gate, place.x, place.z)[1] > -0.1); go(0.5, {}); assert.equal(friend.move.name, "Crouch_Idle");
  const tunnel = block("tunnel"), ts = Math.sin(tunnel.turn), tc = Math.cos(tunnel.turn), other = visit(tunnel.x - ts * 4, tunnel.z - tc * 4, tunnel.turn), its = other.friend.things.find(({ kind }) => kind === "ball");
  Object.assign(its, { x: tunnel.x - ts * 3, z: tunnel.z - tc * 3, y: 0 });
  other.go(8, other.to(tunnel.x + ts * 3, tunnel.z + tc * 3)); assert.ok(inBlock(tunnel, its.x, its.z)[1] < -tunnel.d / 2 - 0.4, "the ball stays in front of the tunnel");
});

test("jumping, it does not go through the beam of the gate with its head", () => {
  const gate = block("gate"), s = Math.sin(gate.turn), c = Math.cos(gate.turn);
  for (let far = 1; far < 5; far += 0.25) {
    const { friend, go, to, fine } = visit(gate.x - s * 6, gate.z - c * 6, gate.turn), on = to(gate.x + s * 9, gate.z + c * 9, { run: true });
    go(5, on, ({ place }) => inBlock(gate, place.x, place.z)[1] > -far); go(0.1, (now) => ({ ...on(now), jump: true }));
    assert.ok(go(12, on, ({ place, mode }) => {
      const [x, z] = inBlock(gate, place.x, place.z);
      if (Math.abs(x) < gate.w / 2 && Math.abs(z) < gate.d / 2 + 0.2) assert.ok(!["air", "glide", "spring"].includes(mode), `${mode} under the beam, jumped ${far} m before it`);
      return z > 1.5;
    }), `jumped ${far} m before the gate`); fine();
  }
});

test("sits on the snow and on the bench, and gets up again", () => {
  const { friend, go, to, press, fine } = visit(0, -16);
  go(0.2, {}); press(); assert.ok(go(3, {}, ({ mode }) => mode === "sit")); assert.equal(friend.move.name, "Sit_Idle");
  assert.ok(go(3, { z: 1 }, ({ mode }) => mode === "ground")); fine();
  const bench = block("bench"), other = visit(-0.6, 2.4);
  assert.ok(other.go(8, other.to(bench.x, bench.z), ({ offer }) => offer?.kind === "bench")); other.press();
  assert.ok(other.go(6, {}, ({ mode }) => mode === "sit"));
  assert.ok(Math.abs(other.friend.place.y - bench.top) < 0.01 && Math.abs(Math.atan2(Math.sin(other.friend.heading - bench.turn), Math.cos(other.friend.heading - bench.turn))) < 0.02, "on the bench, looking to its front");
  other.fine();
});

test("swims where it is deep, floats when it rests, and walks out", () => {
  const { friend, seen, go, walk, fine } = visit(-2.4, 6.5);
  assert.ok(walk(POND.x, POND.z)); assert.equal(friend.mode, "swim"); assert.equal(friend.move.name, "Swim");
  assert.ok(Math.abs(POND.level - friend.place.y - WATER.Swim) < 0.03);
  go(3, {}); assert.equal(friend.move.name, "Float_Idle"); assert.ok(Math.abs(POND.level - friend.place.y - WATER.Float_Idle) < 0.03);
  assert.ok(go(25, { x: 1, z: 0.3 }, ({ mode, place }) => mode === "ground" && place.y > POND.level)); assert.ok(seen.has("Trot"));
  fine();
});

/** What lies in the water: as deep as it should, or on the ground where it is shallow. */
const wetBy = (thing) => POND.level - thing.y, floats = (thing) => assert.ok(thing.drift && thing.y > ground(thing.x, thing.z) - 0.001 && Math.abs(wetBy(thing) - Math.min(draughtOf(thing), POND.level - ground(thing.x, thing.z))) < 0.03, `${thing.id} lies ${wetBy(thing).toFixed(2)} m deep`);

test("takes a gift anywhere: in the pond it lets go of it, and the gift floats", () => {
  const twice = (all, on) => { all.go(0.1, (now) => ({ ...on(now), jump: true })); all.go(0.25, on); all.go(0.1, (now) => ({ ...on(now), jump: true })); };
  const lands = (all, name) => {
    assert.ok(all.go(12, all.on, ({ mode }) => mode === "swim"), `${name}: into the water`); assert.equal(all.friend.carries, null);
    const ahead = Math.hypot(all.gift.x - all.friend.place.x, all.gift.z - all.friend.place.z); assert.ok(ahead > 0.3 && ahead < 0.8, `${name}: ${ahead.toFixed(2)} m away`);
    all.go(3, {}); floats(all.gift); assert.equal(all.gift.hold, 0); all.fine();
  };
  for (const run of [false, true]) { const all = laden(-1, -1); all.on = all.to(POND.x, POND.z, { run }); lands(all, run ? "running" : "walking"); assert.ok(all.seen.has(run ? "Carry_Run" : "Carry_Walk")); }
  for (let wait = 0; wait < 2; wait += 0.2) { const all = laden(-1, -1), on = all.to(POND.x, POND.z, { run: true }); all.go(wait, on); all.on = (now) => ({ ...on(now), jump: now.since % 0.5 < 0.1 }); lands(all, `jumping after ${wait.toFixed(1)} s`); }
  let sails = 0;
  for (const [x, z, y] of [[8.4, 12, 4.5], [5.6, 9, 3], [2.6, 5, 1.5], [-3.4, -1, 0]]) for (const aside of [-2, 0, 2]) {
    const all = laden(0, -14); all.on = all.to(POND.x + aside, POND.z + aside, { run: true }); Object.assign(all.friend.place, { x, z, y: y || ground(x, z) }); all.go(0.1, {}); twice(all, all.on);
    let glides = false; all.go(9, all.on, ({ mode, place }) => { glides ||= mode === "glide"; if (mode === "glide" && POND.level - ground(place.x, place.z) > 0.6) sails++; return glides && mode !== "glide"; }); assert.ok(glides); lands(all, `sailing from ${x}, ${z}`);
  }
  assert.ok(sails > 60, "over the water with it");
});

test("in the water it takes the gift along, and walks out with it", () => {
  for (let k = 0; k < 6; k++) {
    const a = k * Math.PI / 3, { friend, gift, go, to, press, seen, wrong, fine } = laden(-1, -1);
    go(12, to(POND.x, POND.z), ({ mode }) => mode === "swim"); go(1.5, {}); Object.assign(gift, { x: POND.x, z: POND.z }); go(12, to(POND.x + 1.6 * Math.sin(a), POND.z + 1.6 * Math.cos(a)), ({ place }) => Math.hypot(place.x - POND.x, place.z - POND.z) > 1.4 && Math.hypot(place.x - gift.x, place.z - gift.z) > 1);
    go(0.8, {}); assert.ok(go(8, (now) => to(gift.x, gift.z)(now), ({ offer }) => offer?.kind === "take"), `side ${k}`); press();
    assert.ok(go(4, {}, () => friend.carries === gift && gift.hold === 1), `side ${k}: has it`); go(1.2, {}); assert.equal(friend.mode, "swim"); assert.equal(friend.move.name, "Carry_Float"); assert.equal(friend.offer.kind, "loose");
    go(1, { x: 1 }); assert.equal(friend.move.name, "Carry_Swim"); assert.ok(Math.abs(friend.speed - SPEED.tow) < 0.05); assert.ok(Math.abs(POND.level - friend.place.y - WATER.Carry_Swim) < 0.04);
    let last = friend.place.y; assert.ok(go(20, { x: 1, z: -0.2 }, ({ mode, place, carries }) => { if (Math.abs(place.y - last) > 0.05) wrong.push("jerks at the shore"); if (!carries) wrong.push("loses it"); last = place.y; return mode === "ground" && place.y > POND.level; }));
    go(0.4, { x: 1 }); assert.equal(friend.move.name, "Carry_Walk"); go(0.5, {}); assert.equal(friend.offer.kind, "put"); press(); assert.ok(go(4, {}, ({ mode, carries }) => mode === "ground" && !carries)); assert.ok(!gift.drift && Math.abs(gift.y - ground(gift.x, gift.z)) < 0.01); fine();
  }
  // Swimming with it, one press more lets it float again.
  const { friend, gift, go, to, press } = laden(-1, -1); go(12, to(POND.x, POND.z), ({ mode }) => mode === "swim"); go(1, {}); go(8, (now) => to(gift.x, gift.z)(now), ({ offer }) => offer?.kind === "take"); press(); go(4, {}, () => gift.hold === 1); go(0.3, {}); press(); go(2, {}); assert.equal(friend.carries, null); floats(gift);
});

test("what floats gives way, stays in the pond and never lies in something else", () => {
  const all = visit(-2.6, 6.5), { friend, go, wrong, fine } = all, afloat = friend.things.filter((thing) => draughtOf(thing) !== null && !thing.slides && !thing.play); // the rings of the water slide: snow360WaterSlide.test.mjs; the balls to play with: snow360BallGames.test.mjs
  assert.deepEqual(friend.things.filter((thing) => draughtOf(thing) === null).map(({ id }) => id).sort(), ["ball", "ball-heavy", "sledge", "snow-0", "snow-1"], "snow does not swim");
  afloat.forEach((thing, i) => { const a = i * 1.3; Object.assign(thing, { x: POND.x + 2 * Math.sin(a), z: POND.z + 2 * Math.cos(a), y: POND.level - 0.1 }); });
  let time = 0; const wide = (thing) => thing.r ?? thing.wide ?? thing.size / 2;
  go(90, () => { time += 1 / 60; const a = Math.sin(time * 0.31) * 9, r = 2.6 + 2.4 * Math.sin(time * 0.47), dx = POND.x + r * Math.sin(a) - friend.place.x, dz = POND.z + r * Math.cos(a) - friend.place.z, far = Math.hypot(dx, dz) || 1; return { x: dx / far, z: dz / far }; }, () => {
    for (const thing of afloat) {
      if (![thing.x, thing.y, thing.z, thing.turn].every(Number.isFinite)) wrong.push(`${thing.id}: no number`);
      if (Math.hypot(thing.x - POND.x, thing.z - POND.z) > POND.r + 0.3) wrong.push(`${thing.id} leaves the pond`);
      if (thing.y < ground(thing.x, thing.z) - 0.001) wrong.push(`${thing.id} in the ground`);
      if (time > 2) for (const other of afloat) if (other !== thing && Math.hypot(other.x - thing.x, other.z - thing.z) < 0.86 * (wide(thing) + wide(other))) wrong.push(`${thing.id} in ${other.id}`);
    }
  });
  go(25, { x: 1 }); fine(); for (const { id, drift } of afloat) assert.ok(!drift || Math.hypot(drift.x, drift.z) < 0.05, `${id} comes to rest`);
});

test("pushes a light ball into the pond, and it floats on", () => {
  const { friend, go, to, fine } = visit(-1.2, 6.5, -Math.PI / 2), ball = friend.things.find(({ id }) => id === "ball-light"); Object.assign(ball, { x: -2.4, z: 6.5, y: ground(-2.4, 6.5) });
  assert.ok(go(10, to(POND.x, POND.z), () => ball.drift)); go(3, {}); floats(ball); assert.equal(friend.thing, null); fine();
  const snow = visit(-1.2, 6.5, -Math.PI / 2), big = snow.friend.things.find(({ id }) => id === "ball"); Object.assign(big, { x: -2.4, z: 6.5, y: ground(-2.4, 6.5) });
  snow.go(8, snow.to(POND.x, POND.z)); assert.ok(POND.level - ground(big.x, big.z) < 0.05, "snow stays on the shore"); snow.fine();
});

const beside = (x, z, heading) => { const all = visit(x, z, heading), ring = all.friend.things.find(({ seat }) => seat); return { ...all, ring, near: (now) => all.to(ring.x, ring.z)(now) }; };
const sits = ({ friend, ring, go, wrong }) => { go(0.4, {}); go(1.5, {}, ({ place }) => { if (Math.hypot(place.x - ring.x, place.z - ring.z) > 0.06) wrong.push("beside the ring"); }); assert.equal(friend.mode, "ride"); assert.equal(friend.rides, ring); assert.ok(Math.abs(friend.place.y - ring.y - SITS) < 0.01); };

test("climbs on to the ring over its edge, from the shore, from the water and on the snow, and goes about with it", () => {
  for (const [name, x, z, at] of [["from the shore", -2.6, 6.5], ["from the shore behind", -13.4, 5], ["in the middle", -2.6, 6.5, [POND.x, POND.z]], ["on the snow", 2, -14, [2, -11]], ["on a slope", -9.6, -8, [-9.6, -10]]]) {
    const all = beside(x, z), { friend, ring, go, near, press, seen, wrong, fine } = all, wet = !name.startsWith("on"); if (at) Object.assign(ring, { x: at[0], z: at[1], y: wet ? ring.y : ground(...at) });
    assert.ok(go(20, near, ({ offer }) => offer?.kind === "board"), name); press(); assert.ok(go(4, {}, ({ mode }) => mode === "hoist"), `${name}: climbs`); let last = { ...friend.focus }, far = 0;
    assert.ok(go(4, {}, ({ mode, focus }) => { far = Math.max(far, Math.hypot(focus.x - last.x, focus.y - last.y, focus.z - last.z)); last = { ...focus }; return mode === "ride"; }), name); assert.ok(far < 0.06, `${name}: the view jumps ${far.toFixed(2)} m`);
    assert.ok(seen.has("Ring_Climb") && !seen.has("Jump_Air"), name); sits(all); assert.equal(friend.move.name, "Ring_Sit"); assert.equal(friend.offer.kind, "off"); if (wet) assert.ok(wetBy(ring) > draughtOf(ring) && wetBy(ring) < 0.25, `${name}: ${wetBy(ring)} m deep`); else assert.ok(ring.y - ground(ring.x, ring.z) > 0.18, `${name}: hovers`);
    fine();
  }
  const swim = beside(-2.4, 6.5); swim.ring.x = POND.x; swim.ring.z = POND.z; swim.go(20, swim.near, ({ mode }) => mode === "swim"); assert.ok(swim.go(12, swim.near, ({ offer, mode }) => mode === "swim" && offer?.kind === "board")); swim.go(0.05, { jump: true });
  assert.ok(swim.go(5, {}, ({ mode }) => mode === "ride"), "jump does it too"); sits(swim); const from = { ...swim.friend.place }; swim.go(1.6, { x: 1 }); assert.equal(swim.friend.move.name, "Ring_Paddle"); assert.ok(Math.hypot(swim.friend.place.x - from.x, swim.friend.place.z - from.z) > 0.3 && swim.friend.speed < 1.5);
  swim.go(0.05, { jump: true }); assert.ok(swim.go(3, {}, ({ mode }) => mode === "swim"), "back into the water"); swim.go(2, {}); assert.ok(Math.hypot(swim.friend.place.x - swim.ring.x, swim.friend.place.z - swim.ring.z) > 0.7); assert.equal(swim.friend.rides, null); swim.fine();
  const air = beside(POND.x, POND.z); Object.assign(air.ring, { x: POND.x, z: POND.z + 0.2 }); air.friend.place.y = 1.6; air.friend.mode = "air"; assert.ok(air.go(3, {}, ({ mode }) => mode === "ride"), "falling on it"); sits(air); assert.ok(!air.seen.has("Swim")); air.fine();
  // With a gift in its arms it hops on, and keeps it.
  const both = laden(-2.4, 6.5, -Math.PI / 2), ring = both.friend.things.find(({ seat }) => seat); both.go(12, (now) => both.to(ring.x, ring.z)(now), ({ offer }) => offer?.kind === "board"); assert.equal(both.friend.carries, both.gift); both.press(); assert.ok(both.go(4, {}, ({ mode }) => mode === "ride")); sits({ ...both, ring });
  assert.equal(both.friend.move.name, "Ring_Carry"); assert.equal(both.friend.carries, both.gift); ring.x = POND.x; ring.z = POND.z; both.go(0.5, {}); both.wrong.length = 0; both.press(); both.go(3, {}); assert.equal(both.friend.carries, null); floats(both.gift); both.fine();
});

test("out of the pond the ring hovers over the snow, and settles on the water again", () => {
  for (const run of [false, true]) {
    const { friend, ring, go, near, press, wrong, fine, to } = beside(-2.6, 6.5); go(20, near, ({ offer }) => offer?.kind === "board"); press(); go(4, {}, ({ mode }) => mode === "ride"); go(1, {}); let last = ring.y, low = 9; for (const other of friend.things) if (other !== ring) other.z += 40;
    const over = () => ring.y - ground(ring.x, ring.z), watch = () => { if (Math.abs(ring.y - last) > 0.05) wrong.push("jerks"); last = ring.y; low = Math.min(low, over()); return false; };
    assert.ok(!go(4, to(-1, -3, { run }), watch)); assert.ok(POND.level - ground(friend.place.x, friend.place.z) < 0 && friend.mode === "ride", "out of the pond"); assert.ok(low > 0.04, `${low.toFixed(2)} m over the snow`); assert.equal(friend.move.name, "Ring_Sit");
    go(2, to(0, -27, { run }), watch); assert.ok(friend.speed > 1.05 * SPEED.run && friend.speed < 1.05 * (run ? SPEED.dash : SPEED.hover), `${friend.speed.toFixed(1)} m a second`); assert.ok(over() > 0.17 && over() < 0.32);
    assert.ok(go(20, to(POND.x, POND.z, { run }), ({ place }) => { watch(); return Math.hypot(place.x - POND.x, place.z - POND.z) < 1.5; }), "back into the pond"); go(3, {}); assert.ok(wetBy(ring) > 0.1 && wetBy(ring) < 0.25); fine();
  }
  // Got off on the snow, it sinks down and waits there; then one can sit on it again.
  const { friend, ring, go, press, fine } = beside(2, -14); Object.assign(ring, { x: 2, z: -12.6, y: ground(2, -12.6) }); go(0.2, { z: 1 }); assert.equal(friend.offer.kind, "board"); press(); go(4, {}, ({ mode }) => mode === "ride"); go(1.5, { x: 1 }); go(1, {}); go(0.05, { jump: true }); assert.ok(go(3, {}, ({ mode }) => mode === "ground")); go(2.5, {}); assert.ok(!ring.drift && Math.abs(ring.y - ground(ring.x, ring.z)) < 0.01); fine();
});

test("over the snow the ring is faster than running, also where pictures come slowly, and the friend stays in its middle", () => {
  assert.ok(SPEED.hover > SPEED.run && SPEED.dash > 1.5 * SPEED.run);
  for (const [run, pictures] of [[false, 60], [true, 60], [false, 20], [true, 20]]) {
    const { friend, ring, go, press, wrong, fine } = beside(2, -19.4); for (const other of friend.things) if (other !== ring) other.z += 60; Object.assign(ring, { x: 2, z: -18, y: ground(2, -18) }); go(0.2, { z: 1 }); press(); go(4, {}, ({ mode }) => mode === "ride"); go(1, {}); wrong.length = 0;
    const what = `${run ? "fast" : "easy"}, ${pictures} pictures a second`; let low = 9, off = 0, before = { ...ring };
    for (let i = 0; i < 2.2 * pictures; i++) { friend.step(1 / pictures, { x: -1, run }); low = Math.min(low, ring.y - ground(ring.x, ring.z)); off = Math.max(off, Math.hypot(friend.place.x - ring.x, friend.place.z - ring.z)); if (i === Math.round(1.7 * pictures)) before = { ...ring }; }
    const speed = Math.hypot(ring.x - before.x, ring.z - before.z) / ((Math.ceil(2.2 * pictures) - 1 - Math.round(1.7 * pictures)) / pictures), most = run ? SPEED.dash : SPEED.hover;
    assert.ok(speed > 0.95 * most && speed < 1.03 * most, `${what}: ${speed.toFixed(2)} m a second`); assert.ok(low > 0.15, `${what}: ${low.toFixed(2)} m over the snow`); assert.ok(off < 0.05, `${what}: ${off.toFixed(2)} m off the middle`); assert.ok(Math.hypot(...ring.tilt) < 0.3, what);
    const from = { ...ring }; go(1 / 60, {}); wrong.length = 0; go(2, {}); assert.ok(friend.speed < 0.4 && Math.hypot(ring.x - from.x, ring.z - from.z) < 3.5, `${what}: comes to rest`); fine();
  }
  // Flying on to the pond it splashes, is slowed down by the water and stays there.
  const { friend, ring, go, press, to, fine } = beside(-1, -4.4); for (const other of friend.things) if (other !== ring) other.z += 60; Object.assign(ring, { x: -1, z: -3, y: ground(-1, -3) }); go(0.2, { z: 1 }); press(); go(4, {}, ({ mode }) => mode === "ride"); go(1, {});
  assert.ok(go(6, to(POND.x, POND.z, { run: true }), () => wetBy(ring) > 0 && POND.level - ground(ring.x, ring.z) > 0.4)); assert.ok(friend.speed > SPEED.run); let splashes = 0, heard = friend.event.at; go(3, {}, () => { if (friend.event.at !== heard) { heard = friend.event.at; if (friend.event.kind === "splash") splashes++; } return false; });
  assert.ok(splashes === 1 && friend.speed < 0.6 && friend.mode === "ride" && POND.level - ground(ring.x, ring.z) > 0.2, `${splashes} splashes, ${friend.speed.toFixed(1)} m a second`); fine();
});

test("hovering, it goes round trees, walls and the edge of the world, and never under low beams", () => {
  const { friend, ring, go, press, wrong, fine } = beside(2, -14); Object.assign(ring, { x: 2, z: -12.6, y: ground(2, -12.6) }); go(0.2, { z: 1 }); press(); go(4, {}, ({ mode }) => mode === "ride"); let time = 0;
  for (const start of [[2, -12], [-9, -3], [8, 2], [0, 8]]) {
    Object.assign(ring, { x: start[0], z: start[1], y: ground(...start) + 0.24 }); go(1, {}); wrong.length = 0;
    go(40, () => { time += 1 / 60; const a = 1.9 * Math.sin(time * 0.43) + time * 0.21; return { x: Math.sin(a), z: Math.cos(a), run: time % 9 < 5 }; }, () => {
      const { x, z } = ring; if (fromMid(x, z) > EDGE + 0.01) wrong.push("over the edge"); for (const post of [...TREES, ...POSTS]) if (Math.hypot(x - post.x, z - post.z) < post.r + ring.wide * 0.7) wrong.push(`in a tree at ${post.x}, ${post.z}`);
      for (const one of BLOCKS) { const [lx, lz] = inBlock(one, x, z); if (Math.abs(lx) < one.w / 2 && Math.abs(lz) < one.d / 2 && one.top > ring.y + 0.1 && one.bottom < ring.y + 1.5) wrong.push(`in ${one.id}`); }
    });
  }
  assert.equal(friend.mode, "ride"); fine();
});

test("another friend finds the ring and what floats as they were", () => {
  const { friend, go, to, press } = visit(-2.6, 6.5), ring = friend.things.find(({ seat }) => seat); go(20, (now) => to(ring.x, ring.z)(now), ({ offer }) => offer?.kind === "board"); press(); go(4, {}, ({ mode }) => mode === "ride"); go(2, { x: -1 });
  const next = createExplorer({ ...MEADOW, ...friend.leave() }, lengths); assert.equal(next.mode, "ride"); assert.equal(next.rides.id, "ring"); for (let i = 0; i < 60; i++) next.step(1 / 60, {}); assert.equal(next.mode, "ride"); assert.ok(Math.hypot(next.place.x - friend.place.x, next.place.z - friend.place.z) < 0.6); floats({ ...next.rides, y: next.rides.y + 0.05 });
});

test("shows its tricks, and finishes the ones upside down before it walks on", () => {
  const { friend, go } = visit(0, -16);
  go(0.1, { trick: "Wave_Hello" }); assert.equal(friend.move.name, "Wave_Hello");
  go(0.5, { z: 1 }); assert.equal(friend.move.name, "Trot");
  go(0.6, {}); go(0.4, { trick: "Headstand" }); go(1.5, { z: 1 }); assert.equal(friend.move.name, "Headstand");
  assert.ok(go(6, { z: 1 }, ({ move }) => move.name === "Trot"));
  // Sitting or ducking it gets up first; a gift stays in its paws.
  const other = visit(0, -16);
  other.go(0.2, {}); other.press(); assert.ok(other.go(3, {}, ({ mode }) => mode === "sit"));
  other.go(0.05, { trick: "Clap_Hands" }); assert.equal(other.friend.move.name, "Sit_Clap"); assert.ok(other.go(5, {}, ({ mode }) => mode === "sit"), "claps sitting and goes on sitting");
  other.go(0.05, { trick: "Wave_Hello" }); other.go(0.5, {}); assert.equal(other.friend.move.name, "Sit_Wave"); assert.ok(other.go(2, { z: 1 }, ({ mode }) => mode === "ground"), "gets up when it is steered away"); other.go(0.5, {}); other.press(); assert.ok(other.go(3, {}, ({ mode }) => mode === "sit"));
  other.go(0.05, { trick: "Headstand" }); assert.ok(other.go(3, {}, ({ move }) => move.name === "Headstand"), "after sitting");
  other.go(6, {}, ({ mode }) => mode === "ground"); other.go(0.8, { crouch: true }); assert.equal(other.friend.posture, "crouch");
  other.go(0.05, { crouch: true, trick: "Wave_Hello" }); assert.equal(other.friend.move.name, "Crouch_Idle");
  assert.ok(other.go(1.5, {}, ({ move }) => move.name === "Wave_Hello"), "after ducking");
});

test("another friend goes on where the last one stood, with everything as it was left", () => {
  const hill = block("hill-middle"), v = visit(0, 0), { friend } = v, gift = friend.things.find(({ kind }) => kind === "gift");
  Object.assign(friend.place, { x: hill.x, y: hill.top, z: hill.z }); Object.assign(gift, { x: hill.x, y: hill.top, z: hill.z + 0.6 });
  v.go(0.2, {}); assert.equal(friend.offer?.kind, "pick"); v.press(); assert.ok(v.go(6, {}, (f) => f.mode === "ground" && f.carries));
  const next = createExplorer({ ...MEADOW, ...friend.leave() }, lengths), its = next.things.find(({ id }) => id === gift.id);
  for (const key of ["x", "y", "z"]) assert.equal(next.place[key], friend.place[key]);
  assert.equal(next.heading, friend.heading); assert.equal(its.y, hill.top); assert.equal(its.hold, 0); assert.equal(next.things.length, friend.things.length);
  for (let i = 0; i < 60; i++) next.step(1 / 60, {});
  assert.equal(next.place.y, hill.top, "still on the hill"); assert.equal(next.offer?.kind, "pick", "the gift lies in front of it");
});

test("the hedge of whipped cream stands where the meadow ends", () => {
  for (const { x, z, wide } of CREAM) { const far = fromMid(x, z); assert.ok(far - 0.58 * wide > EDGE + 0.3 && far < EDGE + 1.3); }
  for (const tree of TREES) assert.ok(Math.abs(fromMid(tree.x, tree.z) - EDGE - 1) > 0.9, "no tree in the hedge");
});
