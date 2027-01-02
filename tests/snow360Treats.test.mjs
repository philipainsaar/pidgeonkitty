// The bubble tea café, the picnic, and day and night in the snow meadow.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createExplorer } from "../components/snow360Explorer.js";
import { BLOCKS, CAKES, MEADOW, PICNIC, PLACES, TABLE, TEAS, TREES, bare, fromBlock, ground, homesFor, inBlock } from "../components/snow360Meadow.js";
import { BITES, SIPS, drunk, eaten } from "../components/snow360Treats.js";
import { PARTS, createDay } from "../components/snow360MeadowDay.js";
import { GIVE, NEEDS_PAWS } from "../components/snow360OpenMoves.js";

const file = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "../public/models/snow360-moves.glb")), g = JSON.parse(file.subarray(20, 20 + file.readUInt32LE(12)));
const lengths = Object.fromEntries(g.animations.map(({ name, samplers }) => [name, Math.max(...samplers.map(({ input }) => g.accessors[input].max[0]))]));
const cafe = BLOCKS.find(({ id }) => id === "cafe"), FREE = new Set(["hop"]);

function visit(x, z, { heading = 0, steered = "alien-cat", ...more } = {}) {
  const friend = createExplorer({ ...MEADOW, homes: homesFor(steered), start: { x, z, heading }, ...more }, lengths), wrong = [], heard = [], seen = new Set(); let last = { ...friend.place }, event = null;
  const go = (seconds, input = {}, until) => { for (let k = 0; k < seconds * 60; k++) {
    const over = friend.mode === "over"; friend.step(1 / 60, typeof input === "function" ? input(friend) : input); const { place, things } = friend, went = Math.hypot(place.x - last.x, place.z - last.z); seen.add(friend.move.name);
    if (friend.event !== event) { event = friend.event; heard.push(event.kind); } for (const one of friend.others.events.splice(0)) heard.push(`${one.friend.id.slice(6)} ${one.kind}`);
    if (went > 0.12 && !over && !FREE.has(friend.mode)) wrong.push(`jumped ${went.toFixed(2)} m in ${friend.mode}`); if (!lengths[friend.move.name]) wrong.push(`no move ${friend.move.name}`);
    for (const one of things) if (![one.x, one.y, one.z, one.hold, one.fill ?? 0].every(Number.isFinite) || one.hold < 0 || one.hold > 1) wrong.push(`${one.id}: no place`);
    last = { ...place }; if (until?.(friend)) return true; } return false; };
  const to = (tx, tz) => ({ place }) => { const dx = tx - place.x, dz = tz - place.z, far = Math.hypot(dx, dz) || 1; return { x: dx / far, z: dz / far }; };
  const press = () => go(0.05, { action: true }) || go(0.02), at = (kind, x1, z1) => { assert.ok(go(14, to(x1, z1), ({ offer }) => offer?.kind === kind), `${kind} is never offered (${friend.mode}, ${friend.offer?.label}, ${friend.place.x.toFixed(1)}, ${friend.place.z.toFixed(1)})`); press(); };
  const put = (px, pz, heading) => { Object.assign(friend.place, { x: px, z: pz, y: ground(px, pz) }); friend.heading = heading; last = { ...friend.place }; };
  const tea = (name) => friend.things.find((one) => one.tea === name), calm = () => assert.ok(go(6, {}, ({ mode }) => mode === "ground" && !friend.treats.teas.some(({ hold }) => hold > 0 && hold < 1)), friend.mode);
  return { put, friend, go, to, press, at, tea, heard, seen, calm, who: (id) => friend.others.friends.find((f) => f.id === `alien-${id}`), fine: () => assert.deepEqual([...new Set(wrong)], []) };
}
/** Goes to the counter for a cup. */
const fetched = (all, i) => { const [x, z] = fromBlock(cafe, -1.04 + 0.52 * i, 1.6); all.at("cup", x, z); assert.ok(all.go(5, {}, ({ mode, carries, move }) => mode === "ground" && carries?.hold === 1 && move.name === "Carry_Idle")); all.go(0.8); return all.friend.carries; };

test("the café, its table and the picnic have room of their own", () => {
  assert.equal(TEAS.length, 5); for (const { spot } of TEAS) { const [lx, lz] = inBlock(cafe, spot.x, spot.z); assert.ok(Math.abs(lx) < 1.4 && lz > cafe.d / 2 && lz < cafe.d / 2 + 0.44); }
  for (const tree of TREES) assert.ok(Math.hypot(tree.x - TABLE.x, tree.z - TABLE.z) > 3 && Math.hypot(tree.x - PICNIC.x, tree.z - PICNIC.z) > 2.6 + tree.r);
  for (const [i, a] of PLACES.entries()) { assert.ok(PLACES.every((b, k) => k === i || Math.hypot(a.x - b.x, a.z - b.z) > 1.2)); if (a.picnic) { const [lx, lz] = inBlock(PICNIC, a.x, a.z), [cx, cz] = inBlock(PICNIC, a.cup[0], a.cup[2]); assert.ok(Math.abs(lx) < PICNIC.w / 2 && Math.abs(lz) < PICNIC.d / 2 && Math.abs(cx) < PICNIC.w / 2 && Math.abs(cz) < PICNIC.d / 2); assert.ok(Math.abs(ground(a.x, a.z) - 0.052) < 0.004 && Math.abs(bare(a.x, a.z)) < 1e-6); } }
  for (const [i, a] of CAKES.entries()) assert.ok(CAKES.every((b, k) => k === i || Math.abs(a.y - b.y) > 0.1 || Math.hypot(a.x - b.x, a.z - b.z) > 0.13), "cakes side by side");
  for (const block of BLOCKS) if (block !== cafe && block.on !== "cafe") { const [lx, lz] = inBlock(cafe, block.x, block.z); assert.ok(Math.hypot(Math.max(0, Math.abs(lx) - 1.7), Math.max(0, Math.abs(lz) - 1)) > 1.2, block.id); }
});

test("fetches a cup of every kind, drinks it up, and a new one stands there", () => {
  for (let i = 0; i < 5; i++) {
    const all = visit(-1.6, -11.2), cup = fetched(all, i); assert.equal(cup.tea, TEAS[i].tea); assert.equal(cup.on, null); assert.ok(all.heard.includes("bell"));
    assert.equal(all.friend.offer.label, "Drink"); all.press(); assert.equal(all.friend.move.name, "Drink_Tea"); let last = 1; all.go(4, {}, ({ mode }) => { assert.ok(cup.fill <= last + 1e-9 && last - cup.fill < 0.03); last = cup.fill; return mode === "ground"; }); assert.ok(Math.abs(cup.fill - 0.5) < 0.01);
    all.press(); all.calm(); assert.equal(all.friend.carries, null); all.go(1); assert.equal(cup.on, "cafe"); assert.equal(cup.fill, 1); assert.deepEqual([cup.x, cup.y, cup.z], [cup.spot.x, cup.spot.y, cup.spot.z]); assert.ok(all.heard.includes("yum")); all.fine();
  }
});

test("walks, runs and jumps with its tea, and can stop drinking to go on", () => {
  const all = visit(-1.6, -11.2), cup = fetched(all, 0); all.go(2, { x: 1, z: -0.4, run: true }); assert.equal(all.friend.move.name, "Carry_Run"); all.go(0.1, { x: 1, jump: true }); all.go(1.2, { x: 0.4 }); assert.ok(all.seen.has("Carry_Jump_Air")); assert.equal(all.friend.carries, cup); assert.equal(cup.fill, 1);
  all.go(0.5); all.press(); all.go(2.1); all.go(0.4, { x: -1 }); assert.equal(all.friend.mode, "ground"); assert.ok(all.friend.carries === cup && cup.fill < 0.6 && cup.fill > 0.4); all.fine();
});

test("gives a friend some tea: it drinks it up and is happy, and still wishes for its gift", () => {
  for (const id of ["tiger", "penguin", "bear", "kangaroo", "koala"]) {
    const home = homesFor("alien-cat").find(({ who }) => who === `alien-${id}`), side = home.sits ? -1 : 1, all = visit(home.x + side * 2.4 * Math.sin(home.heading), home.z + side * 2.4 * Math.cos(home.heading), { heading: home.heading + (side > 0 ? Math.PI : 0) }), cup = all.tea("taro"), f = all.who(id), { place } = all.friend;
    Object.assign(cup, { on: null, x: place.x + 0.54 * Math.sin(all.friend.heading), z: place.z + 0.54 * Math.cos(all.friend.heading), y: place.y }); all.go(0.05); assert.equal(all.friend.offer.kind, "pick"); all.press(); all.calm();
    all.at("give", home.x, home.z); assert.ok(all.go(5, {}, () => cup.by === f.id), `${id} takes it`); assert.ok(Math.abs(Math.hypot(f.x - place.x, f.z - place.z) - GIVE.apart) < 0.06);
    assert.ok(all.go(12, {}, () => f.mode === "sip" && cup.fill < 0.4), `${id} drinks`); assert.ok(all.go(12, {}, () => cup.on === "cafe" && !cup.gone), `${id}: ${cup.fill}`); assert.ok(all.heard.includes(`${id} yum`)); assert.equal(f.got, false); assert.equal(f.thing, null);
    assert.ok(all.go(14, { x: Math.sin(place.x), z: 0 }, () => f.mode === "idle" && (!f.sits || f.seated)), `${id} at peace again: ${f.mode}`); all.fine();
  }
});

test("sits down at the picnic, eats both kinds of cake, and gets up", () => {
  for (const place of PLACES.filter(({ picnic }) => picnic)) {
    const all = visit(place.x - 1.5 * Math.sin(place.heading), place.z - 1.5 * Math.cos(place.heading), { heading: place.heading }), { friend } = all; if (friend.others.friends.some((f) => Math.hypot(f.x - place.x, f.z - place.z) < 0.3)) continue;
    all.at("place", place.x, place.z); assert.ok(all.go(6, {}, ({ mode }) => mode === "sit"), friend.mode); assert.ok(Math.hypot(friend.place.x - place.x, friend.place.z - place.z) < 0.05 && Math.abs(Math.sin(friend.heading - place.heading)) < 0.05 && Math.cos(friend.heading - place.heading) > 0);
    const labels = []; for (let k = 0; k < 4; k++) { all.go(0.1); labels.push(friend.offer.label); const before = friend.treats.cakes.filter(({ away }) => away).length; all.press(); assert.equal(friend.move.name, "Sit_Eat"); const cake = friend.eats; assert.ok(all.go(5, {}, ({ mode }) => mode === "sit")); assert.ok(cake.away > 0 && cake.by === null && friend.treats.cakes.filter(({ away }) => away).length >= before); }
    assert.deepEqual(labels, ["Eat strawberry cake", "Eat cherry cake", "Eat strawberry cake", "Eat cherry cake"]); assert.equal(all.heard.filter((kind) => kind === "bite").length, 12);
    all.go(1.6, { x: -Math.sin(place.heading), z: -Math.cos(place.heading) }); assert.equal(friend.mode, "ground"); assert.equal(friend.at, null); all.go(45); assert.ok(friend.treats.cakes.filter(({ by, away }) => !by && !away).length > 7, "baked again"); all.fine();
  }
});

test("takes its tea along to the picnic and to the table, sets it down beside it, and drinks", () => {
  for (const place of [PLACES[3], PLACES[0], PLACES[4], PLACES[5]]) {
    const back = place.block ? 1.9 : 1.7, all = visit(-2, -4), { friend } = all, cup = all.tea("mango");
    Object.assign(cup, { on: null, x: friend.place.x, z: friend.place.z + 0.54, y: friend.place.y }); all.go(0.05); all.press(); all.calm(); assert.equal(friend.carries, cup); all.put(place.x - (back - 0.5) * Math.sin(place.heading), place.z - (back - 0.5) * Math.cos(place.heading), place.heading);
    all.at("place", place.x, place.z); assert.ok(all.go(8, {}, ({ mode }) => mode === "sit"), friend.mode); assert.equal(friend.carries, null); assert.deepEqual([cup.x, cup.y, cup.z], place.cup); assert.equal(cup.hold, 0);
    all.go(0.1); assert.equal(friend.offer.label, "Drink"); all.press(); assert.equal(friend.move.name, "Sit_Drink"); all.go(1.2); assert.equal(cup.hold, 1); assert.ok(all.go(5, {}, ({ mode }) => mode === "sit")); assert.ok(cup.hold === 0 && Math.abs(cup.fill - 0.5) < 0.01);
    if (place.picnic) { all.go(0.1); assert.equal(friend.offer.kind, "eat"); } else { all.press(); all.go(5, {}, ({ mode }) => mode === "sit"); all.go(1); assert.equal(cup.on, "cafe"); assert.equal(friend.offer.kind, "stand"); } all.fine();
  }
});

test("a cup that is left alone finds its way back to the counter, and one in the water floats", () => {
  const all = visit(8, -8), cup = all.tea("matcha"); Object.assign(cup, { on: null, x: -3, z: -3, y: ground(-3, -3) }); all.go(70); assert.equal(cup.on, null); all.go(8); assert.equal(cup.on, "cafe"); assert.equal(cup.shown, 1); all.fine();
  const wet = visit(-3.4, 6.5, { heading: -Math.PI / 2 }), tea = wet.tea("taro"); Object.assign(tea, { on: null, x: wet.friend.place.x - 0.54, z: 6.5, y: wet.friend.place.y }); wet.go(0.05); wet.press(); wet.go(3, {}, ({ mode, carries }) => mode === "ground" && carries); wet.go(4, { x: -1 }); assert.equal(wet.friend.mode, "swim"); assert.equal(wet.friend.carries, null); assert.ok(tea.drift && tea.y > ground(tea.x, tea.z)); wet.fine();
});

test("nobody gets into the café or on to its counter; its roof can be climbed from behind", () => {
  for (let k = 0; k < 12; k++) for (const jump of [false, true]) { const [x, z] = fromBlock(cafe, -1.65 + 0.3 * k, 3), all = visit(x, z, { heading: cafe.turn + Math.PI }); all.go(3, (f) => ({ ...all.to(...fromBlock(cafe, -1.65 + 0.3 * k, 0))(f), jump: jump && Math.floor(f.since * 3) % 2 === 0, run: true })); const [lx, lz] = inBlock(cafe, all.friend.place.x, all.friend.place.z); const roof = all.friend.place.y > 2.4; /* up its side wall, that is allowed */ assert.ok(roof || lz > 1.7 || Math.abs(lx) > 1.9, `${lx.toFixed(2)}, ${lz.toFixed(2)}`); assert.ok(roof || all.friend.place.y < 0.7 || Math.abs(lx) > 1.9); all.fine(); }
  const [x, z] = fromBlock(cafe, 0.9, -2.2), all = visit(x, z); assert.ok(all.go(12, all.to(...fromBlock(cafe, 0.9, -0.3)), ({ place, mode }) => mode === "ground" && place.y > 2.4), all.friend.mode); all.go(1, all.to(...fromBlock(cafe, 0, -0.1))); assert.ok(all.friend.place.y > 2.4); all.fine();
});

test("whoever is steered next finds cups and cakes in order", () => {
  const all = visit(-1.6, -11.2), cup = fetched(all, 2), left = all.friend.leave(), next = visit(3, 3, { ...left, start: { ...left.start } }); assert.equal(next.tea(cup.tea).on, null); assert.ok(Math.hypot(next.tea(cup.tea).x - all.friend.place.x, next.tea(cup.tea).z - all.friend.place.z) < 0.6);
  all.press(); all.calm(); all.press(); all.go(3.05); const gone = all.friend.leave().things().find(({ tea }) => tea === cup.tea); assert.ok(gone.on === "cafe" ? gone.fill === 1 : gone.fill > 0);
  assert.ok(left.homes.some(({ sits }) => sits), "the picnic guest stays one"); for (const move of ["Drink_Tea", "Sit_Drink", "Sit_Eat"]) assert.ok(NEEDS_PAWS.has(move) && lengths[move] > 2);
});

test("a draught and three bites, bit by bit", () => {
  assert.equal(drunk(1, 0), 1); assert.equal(drunk(1, 1), 0.5); assert.equal(drunk(0.5, 1), 0); assert.ok(SIPS[0] < SIPS[1]); assert.equal(eaten(0), 1); assert.ok(Math.abs(eaten(BITES[0] + 0.01) - 2 / 3) < 1e-9); assert.ok(eaten(1) < 1e-9);
});

test("day turns into night and back, softly; the button does it at once", () => {
  const whole = Object.values(PARTS).reduce((a, b) => a + b), day = createDay(); let last = 0, nights = 0; assert.equal(day.night, 0);
  for (let t = 0; t < 2 * whole; t += 0.1) { day.step(0.1); assert.ok(Math.abs(day.night - last) < 0.01 && day.night >= 0 && day.night <= 1 && day.glow <= 1); if (day.night === 1 && last < 1) nights++; last = day.night; if (day.night === 1) assert.equal(day.glow, 1); if (!day.night) assert.equal(day.glow, 0); } assert.equal(nights, 2);
  for (let from = 0; from < whole; from += 11) { const one = createDay(from), dark = one.dark; let before = one.night; one.turn(); assert.equal(one.dark, !dark, `at ${from}`); for (let k = 0; k < 60 * 6; k++) { one.step(1 / 60); assert.ok(Math.abs(one.night - before) < 0.02); before = one.night; } assert.equal(one.night, dark ? 0 : 1, `from ${from}`); assert.equal(one.rush, false); }
});
