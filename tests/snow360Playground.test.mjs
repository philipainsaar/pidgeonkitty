// The other friends in the snow meadow, their gifts, and what there is to play with.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createExplorer } from "../components/snow360Explorer.js";
import { BLOCKS, EDGE, JELLIES, LAMPS, LANDINGS, MEADOW, fromMid, PLACES, POND, POOL_MID, POSTS, SPOTS, STARS, TREES, bare, ground, homesFor, inBlock } from "../components/snow360Meadow.js";
import { GIVE, HELMET_ROOM, PAIRS, ROPE, SEAT_HIGH } from "../components/snow360OpenMoves.js";
import { NATURE, PRESENTS, SEATED, TOGETHER, settle } from "../components/snow360Neighbours.js";
import { BED, SEAT, seatAt, slidePosts, wayThrough } from "../components/snow360Toys.js";
import { FLIGHT, powerOf } from "../components/snow360Sky.js";
import { DANCE, SONG, VOICES, createMeadowSounds } from "../components/snow360MeadowSounds.js";
import { WARDROBE_CATEGORIES, WARDROBE_CHARACTERS } from "../components/snow360WardrobeCatalog.js";

const file = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "../public/models/snow360-moves.glb"));
const g = JSON.parse(file.subarray(20, 20 + file.readUInt32LE(12)));
const lengths = Object.fromEntries(g.animations.map(({ name, samplers }) => [name, Math.max(...samplers.map(({ input }) => g.accessors[input].max[0]))]));
const IDS = WARDROBE_CHARACTERS.map(({ id }) => id), FREE = new Set(["hoist", "hop"]);

function visit(x, z, { heading = 0, y, homes = homesFor("alien-cat"), ...more } = {}) {
  const friend = createExplorer({ ...MEADOW, homes, start: { x, z, heading }, ...more }, lengths), seen = new Set(), wrong = [], heard = [];
  if (y !== undefined) friend.place.y = y;
  let last = { ...friend.place }, event = null, before = friend.mode, high = friend.place.y;
  const belly = ({ place: { x, y, z }, heading, tip, mode }) => (mode === "fling" ? [x, y + FLIGHT.middle, z] : [x - Math.sin(heading) * Math.sin(-tip) * FLIGHT.middle, y + FLIGHT.middle * Math.cos(tip), z - Math.cos(heading) * Math.sin(-tip) * FLIGHT.middle]); let middle = belly(friend);
  const go = (seconds, input = {}, until) => {
    for (let k = 0; k < seconds * 60; k++) {
      const climbed = ["hoist", "over"].includes(friend.mode); // then the move itself carries the friend, not its place
      friend.step(1 / 60, typeof input === "function" ? input(friend) : input);
      const { place } = friend, went = Math.hypot(place.x - last.x, place.z - last.z);
      seen.add(`${friend.mode}:${friend.move.name}`);
      if (friend.event !== event) { event = friend.event; heard.push(event.kind); }
      if (![place.x, place.y, place.z, friend.heading, friend.move.speed, friend.tip, friend.bank, ...friend.things.flatMap((t) => [t.x, t.y, t.z, t.turn ?? 0])].every(Number.isFinite)) wrong.push(`no number in ${friend.mode}`);
      high = ["air", "fling", "glide"].includes(friend.mode) ? Math.max(high, place.y) : place.y; // from high up it falls faster
      const flung = friend.mode === "fling" || friend.toys.seats.some(({ by, spin }) => by && spin !== null); // hyper speed is as fast as it says
      const lets = friend.mode === "fling" && before !== "fling", now = belly(friend); before = friend.mode; // letting go it turns around its belly from then on: that must not jump
      if (lets && Math.hypot(...now.map((v, k) => v - middle[k])) > 0.36) wrong.push("its belly jumps"); middle = now;
      if (went > (flung ? 0.36 : 0.12) && !lets && !climbed && !FREE.has(friend.mode)) wrong.push(`jumped ${went.toFixed(2)} m in ${friend.mode}`);
      if (Math.abs(place.y - last.y) > (flung ? 0.36 : friend.mode === "air" && high > 4 ? 0.26 : 0.17) && !lets && !climbed && !FREE.has(friend.mode)) wrong.push(`${(place.y - last.y).toFixed(2)} m up or down in ${friend.mode}`);
      if (place.y < ground(place.x, place.z) - 0.05 && !["hoist", "boing"].includes(friend.mode)) wrong.push(`in the ground, ${friend.mode}`);
      if (!lengths[friend.move.name]) wrong.push(`no move ${friend.move.name}`);
      for (const f of friend.others.friends) {
        if (![f.x, f.y, f.z, f.heading, f.move.speed].every(Number.isFinite)) wrong.push(`${f.id}: no number`);
        if (!lengths[f.move.name]) wrong.push(`${f.id}: no move ${f.move.name}`);
        if (f.mode === "idle" && ["ground", "push", "pull"].includes(friend.mode) && Math.hypot(f.x - place.x, f.z - place.z) < 0.5 && Math.abs(f.y - place.y) < 0.5) wrong.push(`in ${f.id}, ${friend.mode}`);
      }
      last = { ...place };
      if (until?.(friend)) return true;
    }
    return false;
  };
  const to = (tx, tz, more = {}) => ({ place }) => { const dx = tx - place.x, dz = tz - place.z, far = Math.hypot(dx, dz) || 1; return { x: dx / far, z: dz / far, ...more }; };
  const put = (x, z, y) => { Object.assign(friend.place, { x, z, y }); last = { ...friend.place }; };
  const press = () => { const { kind } = friend.offer ?? {}; go(0.1, { action: true }); return kind; };
  const thing = (id) => friend.things.find((one) => one.id === id), who = (id) => friend.others.friends.find((f) => f.id === `alien-${id}`);
  /** Walks there until the button offers `kind`, and presses it. */
  const does = (kind, tx, tz, more) => { assert.ok(go(12, to(tx, tz, more), ({ offer }) => offer?.kind === kind), `${kind} is never offered at ${tx.toFixed(1)}, ${tz.toFixed(1)} (${friend.mode}, ${friend.offer?.kind}, ${friend.place.x.toFixed(2)}, ${friend.place.z.toFixed(2)})`); press(); };
  return { put, friend, seen, wrong, heard, go, to, press, does, thing, who, fine: () => assert.deepEqual([...new Set(wrong)], []) };
}
/** Puts a gift into the paws of the one that is steered. */
const loaded = (all, id = "gift-pink") => { const gift = all.thing(id), { place } = all.friend; Object.assign(gift, { x: place.x + 0.54 * Math.sin(all.friend.heading), z: place.z + 0.54 * Math.cos(all.friend.heading), y: place.y, turn: all.friend.heading }); all.go(0.05); all.press(); assert.ok(all.go(3, {}, ({ mode, carries }) => mode === "ground" && carries === gift), `${id} in its paws`); return gift; };

test("the map: homes, gifts and toys have room of their own", () => {
  const free = (x, z, r, what) => {
    for (const one of BLOCKS) { const [lx, lz] = inBlock(one, x, z); if (one.bottom < 0 || one.id === "gate") assert.ok(Math.hypot(Math.max(0, Math.abs(lx) - one.w / 2), Math.max(0, Math.abs(lz) - one.d / 2)) > r, `${what} in ${one.id}`); }
    for (const post of [...TREES, ...POSTS]) assert.ok(Math.hypot(x - post.x, z - post.z) > post.r + r, `${what} in a tree or post`);
    assert.ok(POND.level < ground(x, z) + 0.03 && fromMid(x, z) < EDGE - 2, `${what} is on the snow`);
  };
  for (const id of IDS) { const homes = homesFor(id); assert.deepEqual([...homes.map(({ who }) => who), id].sort(), [...IDS].sort()); }
  const homes = homesFor("alien-cat"), way = wayThrough(MEADOW.slide), { swing } = MEADOW;
  for (const { x, z, who } of homes) {
    free(x, z, 0.6, who); assert.ok(JELLIES.every((jelly) => Math.hypot(x - jelly.x, z - jelly.z) > jelly.r + 0.5) && LAMPS.every((lamp) => Math.hypot(x - lamp.x, z - lamp.z) > 0.9) && Math.hypot(x - swing.x, z - swing.z) > 2.6, who);
    assert.ok(way.every((p) => Math.hypot(p.x - x, p.z - z) > 1.3), `${who} on the slide`);
  }
  for (const [x, z, y] of SPOTS) { if (y) assert.ok(BLOCKS.some((one) => { const [lx, lz] = inBlock(one, x, z); return one.top === y && Math.abs(lx) < one.w / 2 - 0.4 && Math.abs(lz) < one.d / 2 - 0.4; }), `${x}, ${z}`); else free(x, z, 0.4, `gift at ${x}, ${z}`); assert.ok(way.every((p) => y || p.y > 2 || Math.hypot(p.x - x, p.z - z) > 1), "gift under the slide"); assert.ok(homes.every((home) => Math.hypot(home.x - x, home.z - z) > 0.9), `gift at ${x}, ${z} in a friend`); }
  assert.ok(MEADOW.things().filter(({ size, tea }) => size && !tea).length >= homes.length, "a gift for everybody");
  for (const { x, z, low, high } of JELLIES) assert.ok(Math.abs(ground(x, z) - bare(x, z) - (low ? high : 0)) < 1e-6);
  for (const { x, z, turn, out } of LAMPS) { free(x, z, 0.3, "a lamp"); free(x + out * Math.sin(turn), z + out * Math.cos(turn), 0.2, "its strawberry"); assert.ok(way.every((p) => p.y > 3 || Math.hypot(p.x - x, p.z - z) > 1.2) && PLACES.every((p) => Math.hypot(p.x - x, p.z - z) > 0.9), "a lamp in the way"); }
  free(swing.x, swing.z, 1.8, "the swing");
});

test("the slide goes down all the way, in soft curves, over everything", () => {
  const way = wayThrough(MEADOW.slide), hill = BLOCKS.find(({ id }) => id === "hill-high");
  assert.ok(way[0].y > hill.top && way[0].y < hill.top + 0.12); const end = way.at(-1); assert.ok(end.y - ground(end.x, end.z) > 0.08 && end.y - ground(end.x, end.z) < BED.step, "low enough to step on to it");
  way.forEach((p, i) => {
    if (!i) return; const q = way[i - 1], bend = Math.abs(Math.atan2(Math.sin(p.heading - q.heading), Math.cos(p.heading - q.heading)));
    assert.ok(p.y < q.y + 1e-3, `uphill at ${p.at.toFixed(1)} m`); assert.ok(bend < 0.12, `a corner at ${p.at.toFixed(1)} m`); assert.ok(p.down < 0.62, `too steep at ${p.at.toFixed(1)} m`);
    for (const one of BLOCKS) { const [lx, lz] = inBlock(one, p.x, p.z); if (Math.abs(lx) < one.w / 2 + 0.6 && Math.abs(lz) < one.d / 2 + 0.6) assert.ok(p.y > one.top - 0.02, `in ${one.id}`); }
    for (const tree of TREES) assert.ok(Math.hypot(p.x - tree.x, p.z - tree.z) > tree.r + 0.9, "in a tree");
  });
  for (const post of slidePosts(way)) assert.ok(BLOCKS.every((one) => { const [lx, lz] = inBlock(one, post.x, post.z); return Math.abs(lx) > one.w / 2 || Math.abs(lz) > one.d / 2; }), "a post in the hill");
});

test("the others look, wave once when somebody comes, and copy tricks", () => {
  const all = visit(1, -9), koala = all.who("tiger"); let waves = 0, id = -1;
  const watch = () => { if (koala.move.name === "Wave_Hello" && koala.move.id !== id) { waves++; id = koala.move.id; } return false; };
  all.go(3, {}, watch); assert.equal(waves, 0, "too far away");
  all.go(4, ({ place }) => (Math.hypot(place.x - koala.x, place.z - koala.z) > 2.4 ? all.to(koala.x, koala.z)(all.friend) : {}), watch);
  all.go(5, {}, watch); assert.equal(waves, 1);
  const { place } = all.friend; assert.ok(Math.cos(koala.heading - Math.atan2(place.x - koala.x, place.z - koala.z)) > 0.85, "looks at whoever came");
  all.go(1 / 60, { trick: "Clap_Hands" }); assert.ok(all.go(3, {}, () => koala.move.name === "Clap_Hands"), "claps along");
  all.go(15, {}, watch); assert.equal(waves, 1); assert.equal(koala.mode, "idle"); all.fine();
});

test("what somebody shows beside a friend, the friend does along", () => {
  const TRICKS = ["Wave_Hello", "Clap_Hands", "Dance_Happy", "Roll_Over", "Headstand"], off = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))); let claps = 0;
  for (const got of [false, true]) for (const home of homesFor("alien-cat")) for (const trick of TRICKS) for (const side of [0.4, -1.3]) {
    const a = home.heading + side, x = home.x + 1.5 * Math.sin(a), z = home.z + 1.5 * Math.cos(a), all = visit(x, z, { heading: a + 1.2, homes: homesFor("alien-cat").map((one) => ({ ...one, got })) }), f = all.who(home.who.slice(6)), { friend } = all, what = `${home.who} ${trick} ${side}`;
    all.go(0.4); friend.others.events.length = 0; f.greeted = true;
    all.go(0.02, { trick }); assert.ok(all.go(1.2, {}, ({ mode }) => mode === "trick"), `${what}: it begins soon`);
    const { place } = friend, to = Math.atan2(f.x - place.x, f.z - place.z), shown = friend.move.id;
    if (trick !== "Roll_Over") assert.ok(off(friend.heading, to) < 0.05, `${what}: turns to the friend`);
    const sits = home.sits && SEATED[trick], move = sits || trick;
    assert.ok(all.go(4, {}, () => f.showing), `${what}: comes along`);
    if (f.showing === "Clap_Hands" && trick === "Roll_Over") { claps++; continue; }                                      // no room there
    assert.equal(f.move.name, move, what); assert.equal(friend.move.id, shown); assert.ok(friend.since < (home.sits && !sits ? 3 : 2), `${what}: soon enough (${friend.since.toFixed(1)} s)`);
    if (["Clap_Hands", "Dance_Happy"].includes(trick)) assert.ok(Math.abs(f.since - friend.since) < 0.03, `${what}: in time (${(f.since - friend.since).toFixed(2)} s)`);
    if (trick === "Roll_Over") for (const one of [f, { ...place, heading: friend.heading }]) for (let d = 0; d <= 1.05; d += 0.15) { // side by side, not through each other
      const px = (one.x ?? 0) + d * Math.sin(one.heading), pz = (one.z ?? 0) + d * Math.cos(one.heading), other = one === f ? place : f;
      assert.ok(Math.hypot(px - other.x, pz - other.z) > 0.7, `${what}: rolls into the other one`);
      for (const block of BLOCKS) { const [lx, lz] = inBlock(block, px, pz); if (block.top > 0.2 && !(block.bottom > 1)) assert.ok(Math.abs(lx) > block.w / 2 || Math.abs(lz) > block.d / 2, `${what}: into ${block.id}`); }
    }
    assert.equal(f.frees, Boolean(got && home.who === "alien-bear" && ["Clap_Hands", "Roll_Over", "Headstand"].includes(trick)), `${what}: puts away what it holds`);
    assert.ok(all.go(8, {}, () => friend.others.events.some(({ kind }) => kind === "glad")), `${what}: glad afterwards`);
    if (home.sits) assert.ok(all.go(12, {}, () => f.seated && f.mode !== "along"), `${what}: sits again`);
    all.fine();
  }
  assert.ok(claps <= 4, `nearly everywhere there is room for a roll (${claps} times not)`);
});

test("doing things together: only near by, one after the other, on the cushion and on the sledge too", () => {
  const far = visit(6.6 - TOGETHER - 0.6, -7.2), tiger = far.who("tiger"); far.go(0.05, { trick: "Dance_Happy" }); far.go(4, {}, () => assert.notEqual(tiger.mode, "along")); far.fine();
  // Something else in the middle of it: the friend changes over too.
  const all = visit(5, -7.6), f = all.who("tiger"); all.go(5); all.go(0.05, { trick: "Wave_Hello" }); assert.ok(all.go(2, {}, () => f.showing === "Wave_Hello")); all.go(0.5); all.go(0.05, { trick: "Dance_Happy" });
  assert.ok(all.go(2, {}, () => f.showing === "Dance_Happy")); assert.equal(all.friend.move.name, "Dance_Happy"); all.go(1); assert.ok(all.go(2, { z: -1 }, ({ mode }) => mode === "ground"), "walks off when it likes"); assert.equal(f.showing, "Dance_Happy");
  assert.ok(all.go(8, {}, () => f.mode === "idle" && f.move.name === "Idle_Breathe")); all.fine();
  // Both sit at the picnic.
  const place = PLACES[3], mat = visit(place.x - Math.sin(place.heading), place.z - Math.cos(place.heading), { heading: place.heading }), koala = mat.who("koala"); mat.does("place", place.x, place.z); assert.ok(mat.go(4, {}, ({ mode }) => mode === "sit")); mat.go(5);
  for (const [trick, move] of Object.entries(SEATED)) { mat.go(0.05, { trick }); assert.equal(mat.friend.move.name, move); assert.ok(mat.go(5, {}, () => koala.move.name === move), `koala ${move}`); assert.ok(mat.friend.offer, "the button stays"); assert.ok(mat.go(8, {}, () => mat.friend.mode === "sit" && koala.mode === "idle")); }
  mat.fine();
});

test("a hug and a high five: both meet, look at each other and begin at the same moment", () => {
  const off = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
  for (const home of homesFor("alien-cat")) for (const trick of Object.keys(PAIRS)) for (const [side, far] of [[0, 2.2], [0.8, 0.8], [-1.3, 3.4], [2.6, 1.5], [-2.2, 3]]) {
    const { apart } = PAIRS[trick], a = home.heading + side, x = home.x + far * Math.sin(a), z = home.z + far * Math.cos(a), all = visit(x, z, { heading: a + 1.2 }), f = all.who(home.who.slice(6)), { friend } = all, what = `${home.who} ${trick} ${side}`;
    if (BLOCKS.some((block) => { const [lx, lz] = inBlock(block, x, z); return Math.abs(lx) < block.w / 2 + 0.4 && Math.abs(lz) < block.d / 2 + 0.4 && block.top > 0.2; })) continue;
    all.go(0.4); friend.others.events.length = 0; if (friend.others.partner(friend.place) !== f) continue;
    all.go(0.05, { trick }); assert.ok(all.go(home.sits ? 3.2 : 2.9, {}, ({ mode }) => mode === "pair"), `${what}: they begin soon`); assert.ok(!f.seated);
    const { place } = friend, dx = f.x - place.x, dz = f.z - place.z; all.go(0.35);
    assert.ok(Math.abs(Math.hypot(dx, dz) - apart) < 0.05, `${what}: ${Math.hypot(dx, dz).toFixed(2)} m apart`); assert.ok(off(friend.heading, Math.atan2(dx, dz)) < 0.03, what); assert.ok(off(f.heading, Math.atan2(-dx, -dz)) < 0.03, `${what}: looks back`);
    assert.equal(friend.move.name, trick); assert.equal(f.move.name, trick); assert.ok(Math.abs(friend.since - f.since) < 0.03, `${what}: in time`); assert.equal(friend.partner, f); assert.equal(friend.shows.trick, trick);
    for (let d = 0; d <= apart; d += 0.13) { // where they leap there is nothing
      const px = place.x + (dx / apart) * d, pz = place.z + (dz / apart) * d;
      for (const block of BLOCKS) { const [lx, lz] = inBlock(block, px, pz); if (block.top > 0.2 && !(block.bottom > 1)) assert.ok(Math.abs(lx) > block.w / 2 || Math.abs(lz) > block.d / 2, `${what}: into ${block.id}`); }
      for (const cake of friend.treats.cakes) assert.ok(cake.y - place.y > 0.6 || Math.hypot(cake.x - px, cake.z - pz) > 0.35, `${what}: on the cake`);
    }
    assert.ok(all.go(2, {}, ({ event }) => event?.kind === (trick === "High_Five" ? "five" : "hug")), `${what}: heard`);
    assert.ok(all.go(6, {}, ({ mode }) => mode === "ground"), what); assert.equal(friend.move.name, "Idle_Breathe"); all.go(0.1); assert.equal(friend.partner, null); assert.ok(friend.others.events.some(({ kind, trick: did }) => kind === "glad" && did === trick), `${what}: glad afterwards`);
    if (home.sits) assert.ok(all.go(12, {}, () => f.seated), `${what}: sits again`);
    all.fine();
  }
});

test("a hug: others clap, who steers away lets go, and it works from the cushion, from the sledge and on the run", () => {
  // Pressed on the run, with the stick still held.
  const run = visit(3, -7.2, { heading: Math.PI / 2 }), tiger = run.who("tiger"); run.go(0.3, { x: 1, run: true }); run.go(0.1, { x: 1, run: true, trick: "Hug_Friend" }); assert.ok(run.go(4, { x: 1 }, ({ mode }) => mode === "pair"), "on the run"); run.go(0.6, { x: 1 }); run.go(0.7);
  assert.equal(run.friend.mode, "pair"); run.go(0.8); const { id } = run.friend.shows; assert.ok(run.go(1.4, { x: -1 }, ({ mode }) => mode === "ground"), "lets go when it wants to go on"); assert.ok(run.go(0.3, {}, () => tiger.mode !== "pair"), "both at once"); assert.ok(id); run.fine();
  // Goes away before they have met.
  const away = visit(6.6 - 3.6, -7.2), left = away.who("tiger"); away.go(0.05, { trick: "High_Five" }); away.go(0.3); assert.equal(away.friend.partner, left); const { x } = away.friend.place; away.go(1, { x: -1 }); assert.equal(away.friend.partner, null); assert.ok(away.friend.place.x < x - 0.5); assert.ok(away.go(3, {}, () => left.mode === "idle")); away.fine();
  // Nobody near: nothing happens.
  const alone = visit(6.6 - TOGETHER - 0.6, -7.2); alone.go(0.05, { trick: "Hug_Friend" }); alone.go(2, {}, ({ mode }) => assert.notEqual(mode, "pair")); alone.fine();
  // Two friends side by side: one is hugged, the other one claps.
  const homes = homesFor("alien-cat"), first = homes.find(({ who }) => who === "alien-tiger"), three = visit(first.x - 2, first.z, { homes: homes.map((one) => (one.who === "alien-penguin" ? { ...one, x: first.x + 0.4, z: first.z + 1.6, sits: false } : one)) }), penguin = three.who("penguin");
  three.go(0.05, { trick: "Hug_Friend" }); assert.ok(three.go(6, {}, ({ mode }) => mode === "pair")); assert.equal(three.friend.partner.id, "alien-tiger"); assert.ok(three.go(3, {}, () => penguin.move.name === "Clap_Hands"), "claps for them"); assert.ok(three.friend.mode === "pair" && penguin.since < 1.5, "from the beginning"); three.fine();
  // From the cushion at the picnic.
  const place = PLACES[3], mat = visit(place.x - Math.sin(place.heading), place.z - Math.cos(place.heading), { heading: place.heading }), koala = mat.who("koala"); mat.does("place", place.x, place.z); assert.ok(mat.go(4, {}, ({ mode }) => mode === "sit")); mat.go(1);
  mat.go(0.05, { trick: "Hug_Friend" }); assert.ok(mat.go(9, {}, ({ mode }) => mode === "pair"), "gets up for a hug"); assert.equal(koala.move.name, "Hug_Friend"); mat.go(0.5); assert.ok(!koala.seated); mat.fine();
  // The passenger gets off the sledge.
  const all = onOpen(1, -1.2, { homes: homes.map((home) => (home.who === "alien-bear" ? { ...home, x: OPEN.x - 1.2, z: OPEN.z + 0.8 } : home)) }), sledge = all.thing("sledge"), bear = all.who("bear");
  all.does("pull", sledge.x + 0.85 * Math.sin(sledge.turn), sledge.z + 0.85 * Math.cos(sledge.turn)); assert.ok(all.go(3, {}, ({ mode, offer }) => mode === "pull" && offer?.kind === "along")); all.press(); assert.ok(all.go(2, {}, () => bear.mode === "ride")); all.go(2, { x: 0.8, run: true });
  all.go(1); all.go(0.05, { trick: "High_Five" }); assert.ok(all.go(6, {}, ({ mode }) => mode === "pair"), `gets off for it (${all.friend.mode}, ${bear.mode})`); assert.equal(bear.move.name, "High_Five"); assert.equal(sledge.passenger, null); assert.equal(all.friend.pulls, null); all.fine();
});

test("nobody walks through a friend", () => {
  for (let k = 0; k < 8; k++) { const a = (k / 8) * 2 * Math.PI, all = visit(6.6 + 2 * Math.sin(a), -7.2 + 2 * Math.cos(a)); all.go(4, all.to(6.6, -7.2, { run: k % 2 === 1 })); all.fine(); }
});

test("a gift goes from paws to paws, is hugged and opened, and its friend is happy", () => {
  for (const id of ["tiger", "koala", "penguin", "bear", "kangaroo", "lamb"]) {
    const home = homesFor("alien-cat").find(({ who }) => who === `alien-${id}`), side = home.sits ? -1.9 : 1.9, all = visit(home.x + side * Math.sin(home.heading), home.z + side * Math.cos(home.heading), { heading: home.heading + (home.sits ? 0 : Math.PI) + 1.2 }), gift = loaded(all), f = all.who(id);
    all.does("give", f.x, f.z); const moves = [], held = [];
    const watch = () => { if (moves.at(-1) !== f.move.name) moves.push(f.move.name); held.push([gift.hold, gift.held ?? 0, all.friend.mode]); return f.got; };
    assert.ok(all.go(14, {}, watch), `${id} has it (${moves})`);
    assert.deepEqual(moves.filter((name) => ["Get_Gift", "Hug_Gift", "Put_Down"].includes(name)), ["Get_Gift", "Hug_Gift", "Put_Down"]);
    held.forEach(([, h], i) => { if (i) assert.ok(Math.abs(h - held[i - 1][1]) < 0.16, "never jumps"); });
    assert.ok(held.some(([, h, mode]) => mode === "give" && h > 0.4 && h < 0.6), "between both");
    assert.ok(Math.abs(Math.hypot(f.x - all.friend.place.x, f.z - all.friend.place.z) - GIVE.apart) < 0.05); assert.equal(all.friend.carries, null);
    all.go(1.2); assert.equal(gift.opens, 1); assert.ok(NATURE[f.id].joy.includes(f.move.name), f.move.name); assert.deepEqual(all.friend.gifts, { given: 1, of: 6 });
    assert.ok(all.go(16, {}, () => f.mode === "idle")); assert.ok(!all.go(2, {}, ({ offer }) => offer?.kind === "pick"), "an open gift is gone"); all.fine();
  }
});

test("what is in the gifts exists, one for each", () => {
  for (const id of IDS) for (const [slot, item] of Object.entries(PRESENTS[id])) assert.ok(WARDROBE_CATEGORIES.some((one) => one.slot === slot && (one.items ?? one.options).some((other) => other.id === item)), item);
  for (const id of IDS) for (const move of [...NATURE[id].little, ...NATURE[id].joy]) assert.ok(lengths[move], move);
});

test("when everybody has a gift they dance; then there are new ones in other places", () => {
  const homes = homesFor("alien-cat").map((home) => ({ ...home, got: home.who !== "alien-koala" })), all = visit(-1.5, -0.4, { homes });
  all.go(0.2); assert.deepEqual(all.friend.gifts, { given: 5, of: 6 }); all.friend.again(); all.go(2); assert.equal(all.friend.gifts.given, 5, "not before the last one has its gift");
  loaded(all); const koala = all.who("koala"); all.does("give", koala.x, koala.z); assert.ok(all.go(14, {}, ({ gifts }) => gifts.given === 6)); all.go(0.3);
  assert.ok(all.heard.includes("party")); assert.ok(all.friend.others.friends.filter(({ mode }) => mode === "joy").length >= 4);
  const before = all.friend.things.filter(({ size, tea }) => size && !tea).map(({ x, z }) => [x, z]); all.go(12); all.friend.again(); all.go(2);
  const gifts = all.friend.things.filter(({ size, tea }) => size && !tea); assert.equal(all.friend.gifts.given, 0); assert.ok(gifts.every(({ opens, shown }) => opens === undefined && shown === 1));
  assert.equal(new Set(gifts.map(({ x, z }) => `${x},${z}`)).size, 6, "each in a place of its own"); assert.ok(gifts.every(({ x, z }, i) => Math.hypot(x - before[i][0], z - before[i][1]) > 1)); all.fine();
  // The next friend finds all of it: the one that was steered lives where it lived.
  const left = all.friend.leave(), next = createExplorer({ ...MEADOW, ...left, homes: settle(left.homes, "alien-koala", "alien-cat") }, lengths);
  assert.deepEqual(next.others.friends.map(({ id }) => id).sort(), IDS.filter((id) => id !== "alien-koala").sort());
});

test("whoever leaves in the middle of giving loses nothing", () => {
  const all = visit(-1.5, -0.4), gift = loaded(all), koala = all.who("koala"); all.does("give", koala.x, koala.z); assert.ok(all.go(6, {}, () => koala.mode === "hug"));
  const left = all.friend.leave(), next = createExplorer({ ...MEADOW, ...left, homes: settle(left.homes, "alien-bear", "alien-cat") }, lengths);
  assert.equal(next.others.friends.find(({ id }) => id === "alien-koala").got, true); assert.equal(next.things.find(({ id }) => id === gift.id).opens, 1);
});

test("swings higher and higher, also with a gift, and hops off", () => {
  for (const carries of [false, true]) {
    const all = visit(8.6, -13.6, { heading: -0.6 }), { swing } = MEADOW; if (carries) loaded(all); const s = Math.sin(swing.turn), c = Math.cos(swing.turn);
    all.does("swing", swing.x + 1.02 * c, swing.z - 1.02 * s); assert.ok(all.go(4, {}, ({ mode }) => mode === "swing")); all.go(0.5);
    const seat = all.friend.toys.seats.find(({ by }) => by), first = seat.much; let high = -9; all.go(9, { z: 1 }, () => { const at = seatAt(all.friend.toys.swing, seat, undefined, SEAT.sits); high = Math.max(high, at.y); if (Math.hypot(at.x - all.friend.place.x, at.y + SEAT_HIGH.swing - all.friend.place.y, at.z - all.friend.place.z) > 0.01) all.wrong.push("beside the seat"); return false; });
    assert.ok(seat.much > first + 0.3 && seat.much < 0.96, `swings ${seat.much.toFixed(2)}`); assert.ok(high < all.friend.toys.swing.y + swing.high - 0.7, "not over the beam");
    assert.equal(all.friend.move.name, carries ? "Ring_Carry" : "Swing"); assert.equal(all.friend.offer.kind, "swingOff"); assert.equal(Boolean(all.friend.carries), carries);
    all.go(0.1, { jump: true }); assert.ok(all.go(4, {}, ({ mode }) => mode === "ground")); assert.ok(!seat.by); assert.equal(Boolean(all.friend.carries), carries); all.fine();
  }
});

/** On one of the two seats, and `seconds` at hyper speed. */
function whirls(i, seconds, carries) {
  const { swing } = MEADOW, s = Math.sin(swing.turn), c = Math.cos(swing.turn), all = visit(swing.x + swing.seats[i] * c + s, swing.z - swing.seats[i] * s + c, { heading: swing.turn }); if (carries) loaded(all);
  assert.ok(all.go(2, {}, ({ offer }) => offer?.kind === "swing")); all.press(); assert.ok(all.go(4, {}, ({ mode }) => mode === "swing")); assert.equal(all.friend.extra.kind, "hyper"); all.go(0.05, { extra: true }); assert.equal(all.friend.extra.kind, "calm");
  const seat = all.friend.toys.seats[i]; assert.ok(seat.by && seat.spin !== null); all.go(seconds); return { all, seat, other: all.friend.toys.seats[1 - i], swing };
}
/** Hops off and is flung up: [how long that took, how high it flew]. */
function flies(all) {
  let waits = 0, top = 0; all.go(0.02, { action: true }); assert.ok(all.go(1.2, {}, ({ mode }) => { waits += 1 / 60; return mode === "fling"; }), "lets go soon"); assert.equal(all.friend.extra, null);
  assert.ok(all.go(3, {}, ({ mode, place }) => { top = Math.max(top, place.y); return mode === "glide"; }), "then it sails"); return [waits, top];
}

test("at hyper speed the swing goes higher and higher, all the way round, and calms down again", () => {
  for (const [i, carries] of [[0, false], [1, true]]) {
    const { all, seat, other, swing } = whirls(i, 0, carries); let last = seat.angle, back = 0, before = 0, high = 0; const { y } = all.friend.toys.swing;
    assert.ok(!all.go(6.5, {}, () => {
      const at = seatAt(all.friend.toys.swing, seat, undefined, SEAT.sits), { place, tip } = all.friend, turned = Math.atan2(Math.sin(seat.angle - last), Math.cos(seat.angle - last)); last = seat.angle;
      if (Math.hypot(at.x - place.x, at.y + SEAT_HIGH.swing - place.y, at.z - place.z) > 0.01 || (seat.rounds && Math.abs(Math.sin(tip + seat.angle)) > 0.01)) all.wrong.push("beside the seat"); if (seat.rounds && turned < 0) back++; high = Math.max(high, at.y); before = Math.max(before, Math.abs(turned)); return false;
    }));
    assert.ok(seat.rounds >= 3 && back === 0, `${seat.rounds} times round, always forwards`); assert.ok(before < 0.2, "never faster than it can be seen"); assert.ok(high > y + swing.high + swing.long - 0.05, "over the top"); assert.ok(powerOf(seat) > 0.95); assert.ok(Math.abs(other.angle) < 0.2, "the other seat hangs still");
    assert.equal(all.friend.move.name, carries ? "Ring_Carry" : "Swing"); assert.equal(Boolean(all.friend.carries), carries);
    all.go(0.05, { extra: true }); assert.equal(all.friend.extra.kind, "hyper"); assert.ok(all.go(7, {}, () => seat.spin === null), "calm again"); assert.equal(all.friend.mode, "swing"); assert.ok(seat.much < 0.96); all.go(3, { z: 1 }); assert.ok(seat.much < 0.96);
    all.press(); assert.equal(all.friend.mode, "air"); assert.ok(!all.friend.soars, "a little hop, as always"); assert.ok(all.go(4, {}, ({ mode }) => mode === "ground")); assert.ok(all.friend.place.y < 0.3); all.fine();
  }
});

test("whoever hops off at hyper speed is flung into the sky, the faster the higher, sails, and lands well", () => {
  const tops = [];
  for (const [seconds, i, carries] of [[1.6, 0], [2.3, 1], [3.1, 0, true], [4.1, 1], [5.2, 0], [6, 1, true], [6.13, 0], [6.27, 1], [6.41, 0]]) {
    const { all, seat, swing } = whirls(i, seconds, carries), power = powerOf(seat), [waits, top] = flies(all), { friend } = all; tops.push([power, top]);
    assert.ok(waits < 0.9 && top < FLIGHT.high + 0.4, `${waits.toFixed(2)} s, ${top.toFixed(1)} m`); assert.ok(Math.abs(Math.sin(friend.tip / 2)) < 0.01, "upright again"); assert.equal(friend.move.name, carries ? "Carry_Glide" : "Glide"); assert.ok(all.heard.includes("fly"));
    let time = 0; const way = seconds * 9; assert.ok(all.go(45, { x: Math.sin(way), z: Math.cos(way) }, ({ mode, place }) => { time += 1 / 60; if (fromMid(place.x, place.z) > EDGE + 0.01) all.wrong.push("over the edge"); return ["ground", "swim"].includes(mode); }), "comes down"); assert.ok(time > 3, `${time.toFixed(1)} s in the air`);
    if (friend.mode === "ground") assert.equal(Boolean(friend.carries), Boolean(carries)); assert.equal(friend.soars, null); assert.ok(all.go(5, {}, () => seat.spin === null), "the empty seat comes to rest"); assert.ok(!seat.by && Math.hypot(friend.place.x - swing.x, friend.place.z - swing.z) > 1); all.fine();
  }
  tops.sort((a, b) => a[0] - b[0]); assert.ok(tops[0][1] < 7 && tops.at(-1)[1] > 9.5, tops.map(([, top]) => top.toFixed(1)).join(" ")); tops.forEach(([, top], k) => assert.ok(!k || top > tops[k - 1][1] - 0.15, "the faster the higher"));
  const { all } = whirls(1, 6); flies(all); all.go(0.05, { jump: true }); assert.equal(all.friend.mode, "air", "lets go"); assert.ok(all.go(3, {}, ({ mode }) => mode === "ground")); all.fine();
});

test("the stars in the sky: all of them in one flight, each lifts a little, and they are new for the next one", () => {
  const { all } = whirls(1, 6), { friend } = all, { sky } = friend.toys; flies(all); assert.equal(sky.stars.length, STARS.length); let last = 0, lifted = 0;
  const steers = ({ place }) => { const next = sky.stars.find(({ caught }) => !caught), a = next ? Math.atan2(next.x - place.x, next.z - place.z) : friend.heading; return { x: Math.sin(a), z: Math.cos(a) }; };
  assert.ok(all.go(30, steers, ({ mode, rise }) => { if (sky.caught > last) { last = sky.caught; if (rise > 0) lifted++; } return sky.caught === STARS.length || mode !== "glide"; })); assert.equal(sky.caught, STARS.length); assert.equal(lifted, STARS.length); assert.ok(sky.rainbow > 50, "a rainbow for all of them");
  assert.ok(all.go(30, {}, ({ mode }) => ["ground", "swim"].includes(mode))); all.go(6); assert.ok(sky.stars.every(({ shown }) => shown === 0), "they are gone afterwards"); all.fine();
  const idle = visit(0, -14); idle.go(1); assert.ok(idle.friend.toys.sky.stars.every(({ shown, caught }) => !shown && !caught), "nobody flies: no stars"); assert.equal(idle.friend.extra, null);
  sky.starts(); assert.ok(sky.caught === 0 && sky.stars.every(({ caught, x, y, z, i }) => !caught && x === STARS[i][0] && y === STARS[i][1] && z === STARS[i][2]));
  STARS.forEach(([x, y, z], i) => { // room to fly to it, never a sharp turn, and lower and lower
    assert.ok(fromMid(x, z) < EDGE - 4, `star ${i} far from the edge`); assert.ok(TREES.every((tree) => Math.hypot(x - tree.x, z - tree.z) > 2.5 || y > tree.high + 1), `star ${i} not in a tree`); if (!i) return;
    const [px, py, pz] = STARS[i - 1], far = Math.hypot(x - px, z - pz); assert.ok(far > 4 && far < 6.8 && y < py, `star ${i}: ${far.toFixed(1)} m on`);
  });
});

test("nothing stands in the big circle of the swing", () => {
  const { swing } = MEADOW, c = Math.cos(swing.turn), s = Math.sin(swing.turn), y = ground(swing.x, swing.z);
  for (const { x, z, out, turn, high, berry } of LAMPS) for (const [px, pz, low] of [[x, z, 0], [x + out * Math.sin(turn), z + out * Math.cos(turn), berry - 0.25]]) {
    const along = c * (px - swing.x) - s * (pz - swing.z), ahead = Math.abs(s * (px - swing.x) + c * (pz - swing.z)); assert.ok(Math.abs(along) > swing.wide + 0.3 || ahead > 2.35 || low > high, `a lamp in the way: ${along.toFixed(2)}, ${ahead.toFixed(2)}`);
  }
  for (const { x, z, high } of TREES) assert.ok(Math.hypot(x - swing.x, z - swing.z) > 2.2 + 0.5 * high, "a tree in the way");
  assert.ok(y + swing.high - swing.long > 0.45, "clear of the snow");
});

test("slides from the top to the snow, also with a gift, and by jumping on to it", () => {
  for (const carries of [false, true]) {
    const all = visit(8, 11.8, { y: 4.5, heading: 1.4 }); if (carries) loaded(all); let last = 9, fast = 0;
    all.does("slide", 9.6, 12.3); assert.ok(all.go(2, {}, ({ mode }) => mode === "slide")); last = all.friend.place.y;
    assert.ok(all.go(12, {}, ({ place, speed, mode }) => { if (mode === "slide" && place.y > last + 0.02) all.wrong.push("uphill"); last = place.y; fast = Math.max(fast, speed); return mode !== "slide"; })); assert.ok(fast > 3.4 && fast < 6.1, `${fast.toFixed(1)} m a second`);
    assert.ok(all.go(4, {}, ({ mode }) => mode === "ground")); assert.equal(Boolean(all.friend.carries), carries); assert.ok(all.friend.place.y < 0.3); all.fine();
  }
  const way = wayThrough(MEADOW.slide), p = way[50], all = visit(p.x, p.z, { y: p.y + 0.7, heading: p.heading }), down = { x: Math.sin(p.heading), z: Math.cos(p.heading) }; all.friend.mode = "air"; all.friend.speed = 1.5; assert.ok(all.go(2, down, ({ mode }) => mode === "slide"), "comes down on it on its way, and slides on"); assert.ok(all.go(9, {}, ({ mode }) => mode === "ground")); all.fine();
  const under = visit(16.4, 8.3); under.go(6, under.to(12.6, 8.3)); assert.equal(under.friend.mode, "ground"); assert.ok(under.friend.place.x < 13.4, "walks under it where it is high"); under.fine();
});

test("walks up the slide from its end to the top of the hill and down again, and slides from anywhere on it", () => {
  const way = wayThrough(MEADOW.slide), end = way.at(-1), along = (by) => ({ place }) => { let i = 0; way.forEach((p, k) => { if (Math.hypot(p.x - place.x, p.z - place.z) < Math.hypot(way[i].x - place.x, way[i].z - place.z)) i = k; }); const to = way[Math.max(0, Math.min(way.length - 1, i + by))], d = Math.hypot(to.x - place.x, to.z - place.z) || 1; return { x: (to.x - place.x) / d, z: (to.z - place.z) / d }; };
  for (const run of [false, true]) for (const carries of [false, true]) {
    const all = visit(end.x + 0.9 * Math.sin(end.heading), end.z + 0.9 * Math.cos(end.heading), { heading: end.heading + Math.PI }); if (carries) loaded(all); let side = 0;
    const up = all.go(run ? 9 : 22, (friend) => ({ ...along(-6)(friend), run }), ({ place, toys, mode }) => { const bed = toys.bed(place.x, place.z); if (bed && bed.i > 12 && bed.i < way.length - 12) { side = Math.max(side, Math.abs(bed.side)); if (Math.abs(bed.y - place.y) > 0.06) all.wrong.push(`${(place.y - bed.y).toFixed(2)} m over it in ${mode}`); } return place.y > way[0].y - 0.03; });
    assert.ok(up, `gets up to ${all.friend.place.y.toFixed(1)} m, ${run ? "running" : "walking"}${carries ? " with a gift" : ""}`); assert.ok(side < 0.24, `stays in the middle: ${side.toFixed(2)}`); assert.equal(all.friend.mode, "ground"); assert.equal(Boolean(all.friend.carries), carries); all.fine();
    assert.ok(all.go(run ? 9 : 22, (friend) => ({ ...along(6)(friend), run }), ({ place }) => Math.hypot(place.x - end.x, place.z - end.z) < 0.3), "and down again"); all.fine();
  }
  const p = way[90], all = visit(p.x, p.z, { y: p.y, heading: p.heading + 2.5 }); all.go(0.4); assert.equal(all.friend.mode, "ground", "stands on it"); assert.ok(Math.abs(all.friend.place.y - p.y) < 0.03); assert.equal(all.friend.offer.kind, "slide");
  all.go(0.1, { action: true }); assert.ok(all.go(2, {}, ({ mode }) => mode === "slide")); assert.ok(all.go(9, {}, ({ mode }) => mode === "ground")); assert.ok(all.friend.place.y < 0.3); all.fine();
});

test("jumps on to the low end of the slide from the side, and stands there", () => {
  const way = wayThrough(MEADOW.slide), p = way.at(-22), c = Math.cos(p.heading), s = Math.sin(p.heading), all = visit(p.x + 1.7 * c, p.z - 1.7 * s, { heading: p.heading - Math.PI / 2 }), to = { x: -c, z: s };
  all.go(1, to); const { bed } = all.friend.toys; assert.ok(!bed(all.friend.place.x, all.friend.place.z), "its side stops who walks against it");
  all.go(0.1, { ...to, jump: true }); assert.ok(all.go(2, to, ({ place, mode }) => mode === "ground" && Math.abs((bed(place.x, place.z)?.y ?? 9) - place.y) < 0.05), "on the slide"); all.go(0.5); assert.equal(all.friend.mode, "ground"); assert.ok(all.friend.place.y > p.y - 0.3); all.fine();
});

/** Which way to steer along a slide, from the place nearest to the friend on its own turn: what a camera behind it would make of "forwards". */
const winding = wayThrough(MEADOW.spiral.points), nearest = (way, { x, y, z }) => way.reduce((best, p, i) => { const far = Math.hypot(p.x - x, p.y - y, p.z - z); return far < best[0] ? [far, i] : best; }, [99, 0])[1];

test("the rainbow slide goes from the last jelly round its pole to the snow, with room for a friend between its turns", () => {
  const way = winding, { spiral } = MEADOW, last = JELLIES.at(-1), end = way.at(-1); assert.ok(last.star); assert.ok(last.top - way[0].y > 0.05 && last.top - way[0].y < BED.step && Math.abs(Math.hypot(way[0].x - last.x, way[0].z - last.z) - last.r) < 0.12, "begins at the last jelly");
  assert.ok(end.y - ground(end.x, end.z) > 0.08 && end.y - ground(end.x, end.z) < BED.step); let turned = 0;
  way.forEach((p, i) => {
    if (i) { const q = way[i - 1], bend = Math.atan2(Math.sin(p.heading - q.heading), Math.cos(p.heading - q.heading)); turned += bend; assert.ok(p.y < q.y + 2e-3 && Math.abs(bend) < 0.1 && p.down < 0.4, `at ${p.at.toFixed(1)} m`); }
    for (const q of way) if (q.y < p.y - 0.5 && Math.hypot(q.x - p.x, q.z - p.z) < 0.9) assert.ok(p.y - BED.thick - q.y > 1.62, `only ${(p.y - BED.thick - q.y).toFixed(2)} m over it at ${p.at.toFixed(1)} m`);
    for (const jelly of JELLIES) if (jelly !== last && Math.hypot(p.x - jelly.x, p.z - jelly.z) < jelly.r + 0.95) assert.ok(p.y - jelly.top > 3, `over jelly ${jelly.i}`);
    for (const one of [...TREES, ...LAMPS]) assert.ok(p.y > 3 || Math.hypot(p.x - one.x, p.z - one.z) > one.r + 1.2, "a tree or a lamp in it"); assert.ok(fromMid(p.x, p.z) < EDGE - 0.9);
  });
  assert.ok(Math.abs(turned) > 4 * Math.PI, "winds twice"); for (const post of slidePosts(way, bare, spiral.posts)) assert.ok(way.every((p) => p.y > post.y - 0.3 || Math.hypot(p.x - post.x, p.z - post.z) > BED.half + 0.3) && JELLIES.every((jelly) => Math.hypot(jelly.x - post.x, jelly.z - post.z) > jelly.r + 0.15), "a post in the way");
  for (const [x, z, y] of SPOTS) assert.ok(y || way.every((p) => p.y > 2 || Math.hypot(p.x - x, p.z - z) > 1.3) && Math.hypot(x - spiral.x, z - spiral.z) > 2.9, "a gift under it");
});

test("from the last jelly on to the rainbow slide, by a leap, with the button and on foot, and down it all the way, also with a gift", () => {
  const last = JELLIES.at(-1), first = winding[25], end = winding.at(-1);
  for (const how of ["leap", "button", "gift"]) {
    const all = visit(last.x, last.z, { y: last.top, heading: -1.4 }); if (how === "gift") loaded(all); all.go(0.3); let fast = 0, low = 9;
    if (how === "leap") { all.go(0.1, all.to(first.x, first.z, { jump: true })); assert.ok(all.go(4, all.to(first.x, first.z), ({ mode }) => mode === "slide"), "comes down on it and slides on"); }
    else { assert.equal(all.friend.offer.kind, "slide"); all.press(); assert.ok(all.go(2, {}, ({ mode }) => mode === "slide")); }
    if (how === "leap") for (const [dx, dz] of [[-0.5, 0.1], [-0.3, 0], [0, 0.3], [0.2, 0]]) for (const h of [-1.6, -1.45, -1.3]) for (const run of [false, true]) { // from anywhere on the jelly, turned a little to either side
      const one = visit(last.x + dx, last.z + dz, { y: last.top, heading: h }), go = { x: Math.sin(h), z: Math.cos(h), run }; one.go(0.3); one.go(0.1, { ...go, jump: true }); assert.ok(one.go(3, go, ({ mode }) => mode === "slide"), `a leap from ${dx} ${dz} towards ${h} does not slide`);
    }
    const down = all.go(14, {}, ({ place, speed, mode }) => { fast = Math.max(fast, speed); if (mode === "slide") { if (place.y > low + 0.02) all.wrong.push("uphill"); low = Math.min(low, place.y); const p = winding[nearest(winding, place)]; if (Math.hypot(p.x - place.x, p.y - place.y, p.z - place.z) > 0.35) all.wrong.push("off the slide"); } return mode !== "slide"; });
    assert.ok(down && low < 0.4, `${how}: ends at ${low.toFixed(1)} m`); assert.ok(fast > 3 && fast < 4.6, `${fast.toFixed(1)} m a second`); assert.ok(all.go(4, {}, ({ mode }) => mode === "ground")); assert.ok(all.friend.place.y < 0.3 && Math.hypot(all.friend.place.x - end.x, all.friend.place.z - end.z) < 3); assert.equal(Boolean(all.friend.carries), how === "gift"); all.fine();
  }
});

test("walks and runs up the rainbow slide to the last jelly and down again while forwards is held, whatever the camera does", () => {
  const last = JELLIES.at(-1), end = winding.at(-1);
  for (const run of [false, true]) for (const carries of [false, true]) {
    const all = visit(end.x + 0.9 * Math.sin(end.heading), end.z + 0.9 * Math.cos(end.heading), { heading: end.heading + Math.PI }); if (carries) loaded(all); let yaw = all.friend.heading, side = 0, ducks = 0, round = null;
    const forwards = (friend) => { const off = Math.atan2(Math.sin(friend.heading - yaw), Math.cos(friend.heading - yaw)); const b = friend.toys.bed(friend.place.x, friend.place.z), angle = b?.p.coil ? Math.atan2(friend.place.x - b.on.x, friend.place.z - b.on.z) : null; if (angle === null) yaw += Math.abs(off) < 2.3 ? off * 0.8 / 60 : 0; else if (round !== null) yaw += 0.5 * Math.atan2(Math.sin(angle - round), Math.cos(angle - round)); round = angle; return { x: Math.sin(yaw), z: Math.cos(yaw), run }; };
    const watch = ({ place, mode, posture, toys }) => { const b = toys.bed(place.x, place.z); if (b && b.i > 14 && b.i < b.ends - 14 && Math.abs(b.low - place.y) < 0.6) { side = Math.max(side, Math.abs(b.side)); if (mode !== "ground") all.wrong.push(`${mode} on the way`); if (Math.abs(b.y - place.y) > 0.07) all.wrong.push(`${(place.y - b.y).toFixed(2)} m over it`); if (!["stand", "carry"].includes(posture)) ducks++; } };
    const up = all.go(run ? 14 : 30, forwards, (friend) => { watch(friend); return friend.place.y > last.top - 0.08; }), what = `${run ? "running" : "walking"}${carries ? " with a gift" : ""}`;
    assert.ok(up, `${what}: gets up to ${all.friend.place.y.toFixed(1)} m`); assert.ok(side < 0.3, `${what}: ${side.toFixed(2)} m beside the middle`); assert.equal(ducks, 0, `${what}: ducks`); assert.equal(Boolean(all.friend.carries), carries); all.fine();
    all.go(1.2, forwards); assert.ok(all.friend.mode === "ground" && Math.hypot(all.friend.place.x - last.x, all.friend.place.z - last.z) < 0.6 && Math.abs(all.friend.place.y - last.top) < 0.1, `${what}: stops on the last jelly`); round = null;
    all.put(winding[8].x, winding[8].z, winding[8].y); all.friend.heading = yaw = winding[8].heading; all.friend.speed = 0; all.go(0.1);
    assert.ok(all.go(run ? 14 : 30, forwards, (friend) => { watch(friend); return friend.place.y < 0.2; }), `${what}: down again`); assert.equal(ducks, 0); assert.ok(side < 0.3); all.fine();
  }
});

test("on the rainbow slide it can turn round, stop, jump and slide on from anywhere, and never falls out of it", () => {
  for (const i of [90, 150, 210]) {
    const p = winding[i], all = visit(p.x, p.z, { y: p.y, heading: p.heading + 0.4 }), inside = ({ place, toys }) => { const b = toys.bed(place.x, place.z); return Boolean(b) && Math.abs(b.side) < 0.7 && place.y > b.y - 0.06; };
    all.go(0.5); assert.equal(all.friend.mode, "ground"); assert.ok(Math.abs(all.friend.place.y - p.y) < 0.05); assert.equal(all.friend.offer.kind, "slide");
    for (let k = 0; k < 8; k++) { const a = (k / 8) * 2 * Math.PI; all.go(0.1, { x: Math.sin(a), z: Math.cos(a), jump: true }); assert.ok(!all.go(1.3, { x: Math.sin(a), z: Math.cos(a), run: k % 2 > 0 }, (friend) => !inside(friend)), `jumping towards ${k} it leaves the slide, ${all.friend.mode}`); if (all.friend.mode === "slide") all.go(12, {}, ({ mode }) => mode === "ground"); all.put(p.x, p.z, p.y); all.friend.mode = "ground"; all.friend.speed = 0; all.go(0.3); }
    all.press(); assert.ok(all.go(2, {}, ({ mode }) => mode === "slide")); assert.ok(all.go(10, {}, ({ mode }) => mode === "ground")); assert.ok(all.friend.place.y < 0.3);
  }
  // On the snow around it: its lowest turn is in the way, and nobody gets into its pole.
  const { x, z } = MEADOW.spiral; for (let k = 0; k < 12; k++) { const a = (k / 12) * 2 * Math.PI, all = visit(x + 3.6 * Math.sin(a), z + 3.6 * Math.cos(a), { heading: a + Math.PI }); all.go(5, all.to(x, z)); assert.ok(Math.hypot(all.friend.place.x - x, all.friend.place.z - z) > 0.7, `in the pole from ${k}`); all.fine(); }
});

test("an empty seat is in the way; nobody walks through its ropes", () => {
  const { swing } = MEADOW, c = Math.cos(swing.turn), s = Math.sin(swing.turn), x = swing.x + 1.02 * c, z = swing.z - 1.02 * s, all = visit(x + 1.4 * s, z + 1.4 * c, { heading: swing.turn + Math.PI });
  let near = 9; all.go(3, { x: -s, z: -c }, ({ place }) => { near = Math.min(near, s * (place.x - x) + c * (place.z - z)); return false; }); assert.ok(near > 0.3, `${near.toFixed(2)} m from the seat`); all.fine();
});

test("bounces on a jelly: higher with the button, lower without", () => {
  const [{ x, z }] = JELLIES, all = visit(-1.6, 12.6), highs = [], on = ({ place }) => Math.hypot(place.x - x, place.z - z) < 0.2; let up = 0; const watch = ({ place, mode }) => { if (mode === "boing" && up > 0.4) { highs.push(up); up = 0; } up = Math.max(up, place.y); return false; };
  all.go(3, all.to(x, z), on); all.go(12, { jump: true }, watch);
  assert.ok(highs.length >= 5); assert.ok(highs[1] > highs[0] && highs[2] > highs[1], highs.map((h) => h.toFixed(2)).join(" ")); assert.ok(Math.max(...highs) > 2 && Math.max(...highs) < 3.4); assert.ok(all.seen.has("air:Flip_Forward") && all.heard.includes("boing"));
  const top = highs.length; all.go(9, {}, watch); assert.equal(all.friend.mode, "ground"); for (let i = top + 2; i < highs.length; i++) assert.ok(highs[i] < highs[i - 1]); all.fine();
  const gift = visit(-1.6, 12.6); loaded(gift); gift.go(3, gift.to(x, z), on); gift.go(6, { jump: true }); assert.ok(gift.friend.carries && gift.heard.includes("boing")); gift.fine();
});

const WAYS = { "to the top of the hill and the star": [0, 2, 4, 5, 6, 7, LANDINGS[1], 8], "to the middle of the hill": [0, 2, 3, LANDINGS[0]], "and back on the snow": [0, 1, 0] };
for (const [name, way] of Object.entries(WAYS)) test(`leaps from jelly to jelly, ${name}`, () => {
  for (const run of [false, true]) for (const gift of [false, true]) {
    const all = visit(-0.4, 11.9), { friend } = all; if (gift) loaded(all);
    for (const step of way) { const { x, z, top } = JELLIES[step] ?? step;
      assert.ok(all.go(4, (f) => all.to(x, z, { run, jump: f.mode !== "land" })(f), ({ place, mode, toys }) => (step === 8 && toys.star.away > 0) || Math.hypot(place.x - x, place.z - z) < 0.45 && Math.abs(place.y - top) < 0.25 && ["boing", "land", "ground"].includes(mode)), `${JELLIES.indexOf(JELLIES[step])}: ${friend.mode} at ${friend.place.x.toFixed(1)}, ${friend.place.y.toFixed(1)}, ${friend.place.z.toFixed(1)}${gift ? ", with a gift" : ""}`); }
    if (way.includes(8)) assert.ok(friend.toys.star.away > 0, "has the star"); if (gift) assert.ok(friend.carries); all.fine();
  }
});

test("between the jellies it walks against their towers and stands safely on top", () => {
  for (const jelly of JELLIES.filter(({ low }) => !low)) for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2, all = visit(jelly.x + 1.9 * Math.sin(a), jelly.z + 1.9 * Math.cos(a), { heading: a + Math.PI }); if (BLOCKS.some((one) => { const [lx, lz] = inBlock(one, all.friend.place.x, all.friend.place.z); return Math.abs(lx) < one.w / 2 + 0.4 && Math.abs(lz) < one.d / 2 + 0.4; })) continue;
    all.go(1.5, all.to(jelly.x, jelly.z)); assert.ok(all.friend.place.y < 0.6 && Math.hypot(all.friend.place.x - jelly.x, all.friend.place.z - jelly.z) > jelly.r + 0.2, "not through a tower");
    all.put(jelly.x + 0.3 * Math.sin(a), jelly.z + 0.3 * Math.cos(a), jelly.top); all.go(1); assert.ok(Math.abs(all.friend.place.y - jelly.top) < 0.03 && all.friend.mode === "ground", "stands on it"); all.go(0.3, { x: 0.4 }); all.fine();
  }
});

/** The sledge on a wide free piece of snow. */
const OPEN = { x: -7.6, z: -16.4, turn: 0.9 };
const onOpen = (dx, dz, more) => { const all = visit(OPEN.x + dx, OPEN.z + dz, more); Object.assign(all.thing("sledge"), OPEN, { y: ground(OPEN.x, OPEN.z) }); return all; };

test("pulls the sledge: walking, running, through the gate, and lets go", () => {
  const all = onOpen(1, -1.2), sledge = all.thing("sledge"); let most = 0, least = 9, fast = 0;
  const watch = ({ place, mode, speed }) => { if (mode === "pull") { const far = Math.hypot(place.x - sledge.x, place.z - sledge.z); most = Math.max(most, far); least = Math.min(least, far); fast = Math.max(fast, speed); if (Math.abs(sledge.y - ground(sledge.x, sledge.z)) > 0.06) all.wrong.push("sledge not on the snow"); } return false; };
  all.does("pull", sledge.x + 0.85 * Math.sin(sledge.turn), sledge.z + 0.85 * Math.cos(sledge.turn)); assert.ok(all.go(3, {}, ({ mode }) => mode === "pull")); all.go(2.4, { x: 1 }, watch); assert.ok(fast > 1.4 && fast < 1.8); all.go(1.7, { x: 1, run: true }, watch); assert.ok(fast > 3 && fast < 3.9, `${fast.toFixed(1)}`);
  assert.ok(most < ROPE + 0.12, `${most.toFixed(2)} m of rope`); assert.ok(Math.cos(sledge.turn - Math.PI / 2) > 0.95, "follows its rope"); assert.ok(all.seen.has("pull:Pull_Walk") && all.seen.has("pull:Pull_Run"));
  const gate = BLOCKS.find(({ id }) => id === "gate"), s = Math.sin(gate.turn), c = Math.cos(gate.turn); all.go(5, all.to(2.6, -11), ({ place }) => Math.hypot(place.x - 2.6, place.z + 11) < 0.4); all.go(12, all.to(gate.x - 3 * s, gate.z - 3 * c), ({ place }) => Math.hypot(place.x - gate.x + 3 * s, place.z - gate.z + 3 * c) < 0.3);
  assert.ok(all.go(9, all.to(gate.x + 3 * s, gate.z + 3 * c), ({ place }) => { watch(all.friend); return Math.hypot(place.x - gate.x - 3 * s, place.z - gate.z - 3 * c) < 0.4; }), "through the gate"); assert.ok(all.seen.has("pull:Pull_Low")); assert.equal(all.friend.mode, "pull");
  all.go(0.5); assert.equal(all.press(), "unhand"); assert.equal(all.friend.mode, "ground"); const { x, z } = sledge; all.go(3, { z: -1 }); assert.ok(Math.hypot(sledge.x - x, sledge.z - z) < 0.02, "stays where it is"); all.fine();
});

test("a friend comes along on the sledge and gets off where the ride ends", () => {
  const homes = homesFor("alien-cat").map((home) => (home.who === "alien-bear" ? { ...home, x: OPEN.x - 1.2, z: OPEN.z + 0.8 } : home)), all = onOpen(1, -1.2, { homes }), sledge = all.thing("sledge"), bear = all.who("bear");
  all.does("pull", sledge.x + 0.85 * Math.sin(sledge.turn), sledge.z + 0.85 * Math.cos(sledge.turn)); assert.ok(all.go(3, {}, ({ mode, offer }) => mode === "pull" && offer?.kind === "along")); all.press(); assert.ok(all.go(2, {}, () => bear.mode === "ride"));
  all.go(4.5, { x: 0.8, z: 0.05, run: true }, () => { if (Math.hypot(bear.x - sledge.x, bear.z - sledge.z) > 0.12 || Math.abs(bear.y - sledge.y - SEAT_HIGH.sledge) > 0.02) all.wrong.push("not on the sledge"); return false; }); assert.ok(bear.x > OPEN.x + 7);
  all.go(1.5); assert.equal(bear.move.name, "Sledge_Sit"); all.go(0.05, { trick: "Wave_Hello" }); assert.ok(all.go(2, {}, ({ move }) => move.name === "Wave_Hello"), "puts the rope down and waves"); assert.ok(all.go(2, {}, () => bear.move.name === "Slide_Down"), "cheers on the sledge");
  assert.ok(all.go(4, {}, () => all.friend.others.events.some(({ kind }) => kind === "glad"))); assert.equal(bear.mode, "ride", "stays on the sledge"); assert.ok(all.go(3, {}, ({ mode }) => mode === "ground")); all.does("pull", sledge.x + 0.85 * Math.sin(sledge.turn), sledge.z + 0.85 * Math.cos(sledge.turn)); assert.ok(all.go(3, {}, ({ mode }) => mode === "pull")); assert.equal(bear.mode, "ride");
  all.go(0.4); assert.equal(all.press(), "unhand"); assert.ok(all.go(5, {}, () => bear.mode === "idle"), bear.mode); assert.ok(Math.hypot(bear.x - sledge.x, bear.z - sledge.z) > 0.6 && Math.abs(bear.y - ground(bear.x, bear.z)) < 0.02); assert.equal(sledge.passenger, null); all.fine();
  assert.ok(Math.hypot(all.friend.leave().homes.find(({ who }) => who === "alien-bear").x - bear.x) < 0.01, "lives there now");
});

test("next to the water a friend gets off the sledge on the dry side", () => {
  const { sin, cos, PI } = Math, mids = [POOL_MID, POND]; let rides = 0;
  for (const mid of mids) for (let k = 0; k < 16; k += 1) for (const along of [1, -1]) {
    const a = (k * PI) / 8; let r = 9; while (r > 2 && MEADOW.water - bare(mid.x + (r - 0.9) * sin(a), mid.z + (r - 0.9) * cos(a)) < 0.02) r -= 0.1; r += 0.15;
    const x = mid.x + r * sin(a), z = mid.z + r * cos(a), turn = a + (along * PI) / 2, all = visit(x + 0.85 * sin(turn), z + 0.85 * cos(turn), { heading: turn, homes: homesFor("alien-cat").map((home) => (home.who === "alien-penguin" ? { ...home, x: x + 1.2 * sin(a), z: z + 1.2 * cos(a), sits: false } : home)) }), sledge = all.thing("sledge"), friend = all.who("penguin");
    Object.assign(sledge, { x, z, y: ground(x, z), turn }); if (!all.go(3, {}, ({ offer }) => offer?.kind === "pull")) continue; all.press(); if (!all.go(3, {}, ({ mode, offer }) => mode === "pull" && offer?.kind === "along")) continue; all.press(); if (!all.go(3, {}, () => friend.mode === "ride")) continue;
    rides++; all.go(0.8, { x: sin(turn), z: cos(turn) }); if (all.friend.mode === "pull") all.press(); all.go(5, {}, () => { assert.notEqual(friend.mode, "paddle", "not into the water first"); return friend.mode === "idle"; }); assert.ok(ground(friend.x, friend.z) > MEADOW.water, `${k} ${along}: stands in the water`);
  }
  assert.ok(rides > 40, `${rides} rides`);
});

test("whoever is in the water swims to the shore, hops out and shakes itself; so it is when the ice melts under a sledge", () => {
  for (const [mid, far] of [[POOL_MID, 5], [POND, 4.4]]) for (let k = 0; k < 10; k++) {
    const a = k * 2.4, r = far * Math.sqrt((k + 0.5) / 10), x = mid.x + r * Math.sin(a), z = mid.z + r * Math.cos(a), all = visit(0, -13, { homes: homesFor("alien-cat").map((home) => (home.who === "alien-bear" ? { ...home, x, z, sits: false } : home)) }), bear = all.who("bear"), did = new Set(); let last = null;
    if (MEADOW.water - bare(x, z) < 0.15) continue;
    assert.ok(all.go(14, {}, () => { did.add(bear.mode).add(bear.move.name); if (last && bear.mode === "paddle") assert.ok(Math.hypot(bear.x - last.x, bear.y - last.y, bear.z - last.z) < 0.06, "it swims, it does not jump"); last = { x: bear.x, y: bear.y, z: bear.z }; return bear.mode === "idle" && bear.move.name === "Idle_Breathe" && did.has("Shy_Wiggle"); }), `${k}: ${bear.mode}`);
    assert.ok(did.has("paddle") && did.has("hop")); assert.ok(ground(bear.x, bear.z) > MEADOW.water && Math.abs(bear.y - ground(bear.x, bear.z)) < 0.04); assert.ok(Math.hypot(all.friend.leave().homes.find(({ who }) => who === "alien-bear").x - bear.x) < 0.01);
  }
  const { ice } = MEADOW, all = visit(0, -13, { ice: { ...ice, night: 1 } }), bear = all.who("bear"), sledge = all.thing("sledge"); all.go(0.1, { night: 1 }); Object.assign(sledge, { x: ice.x, z: ice.z, y: ice.level }); all.friend.others.board(bear, sledge.perch); sledge.passenger = bear; assert.ok(all.go(2, { night: 1 }, () => bear.mode === "ride")); all.friend.pulls = null;
  for (let night = 1; night > 0; night -= 0.02) all.go(0.04, { night }); assert.ok(all.go(16, { night: 0 }, () => bear.mode === "idle" && ground(bear.x, bear.z) > MEADOW.water), `${bear.mode} ${bear.x} ${bear.z}`); assert.equal(sledge.passenger, null);
});

test("two gifts ride on the sledge, and can be taken off again", () => {
  const all = onOpen(1.4, 1.2, { heading: -2 }), sledge = all.thing("sledge");
  for (const [i, id] of ["gift-pink", "gift-mint"].entries()) { all.go(3, all.to(OPEN.x + 1.2, OPEN.z + 1), ({ place }) => Math.hypot(place.x - OPEN.x - 1.2, place.z - OPEN.z - 1) < 0.2); loaded(all, id); all.does("load", sledge.x, sledge.z); assert.ok(all.go(5, {}, ({ mode }) => mode === "ground" && all.thing(id).on === "sledge"), `${id} lies on it`); assert.equal(all.thing(id).slot, i); }
  all.does("pull", sledge.x + 0.85 * Math.sin(sledge.turn), sledge.z + 0.85 * Math.cos(sledge.turn)); assert.ok(all.go(4, {}, ({ mode }) => mode === "pull"), all.friend.offer?.kind); all.go(4, { x: 1, run: true });
  for (const id of ["gift-pink", "gift-mint"]) { const gift = all.thing(id); assert.ok(Math.hypot(gift.x - sledge.x, gift.z - sledge.z) < 0.26 && Math.abs(gift.y - sledge.y - SEAT_HIGH.sledge) < 0.02, id); }
  all.go(0.4); assert.equal(all.press(), "unhand"); all.go(3, { z: 1 }, ({ place }) => place.z > sledge.z + 1); all.go(3, all.to(sledge.x, sledge.z + 1.2), ({ place }) => Math.abs(place.x - sledge.x) < 0.2); all.does("pick", sledge.x, sledge.z); assert.ok(all.go(4, {}, ({ mode, carries }) => mode === "ground" && carries)); assert.equal(all.friend.carries.on, null); all.fine();
});

for (const part of [0, 1, 2, 3]) test(`playing about for a long time breaks nothing (${part + 1})`, () => {
  for (let seed = 1 + part; seed <= 12; seed += 4) {
    let n = seed * 7919; const any = () => { n = (n * 16807) % 2147483647; return n / 2147483647; };
    const all = visit(0, -8.5, { homes: homesFor(IDS[seed % IDS.length]) }), goals = [[8.4, -12], [9.4, 12.2, 4.5], ...JELLIES.map(({ x, z }) => [x, z]), ...PLACES.map(({ x, z }) => [x, z]), ...homesFor("alien-cat").map(({ x, z }) => [x, z]), ...all.friend.things.map(({ x, z }) => [x, z])]; let goal = goals[0], left = 0, input = {};
    all.go(100, ({ place, offer, mode }) => {
      if (--left < 0) { goal = goals[Math.floor(any() * goals.length)]; if (goal[2] && mode === "ground" && !all.friend.pulls && any() < 0.6) all.put(8.4, 12, 4.5); left = 60 + any() * 300; input = { run: any() < 0.5, crouch: any() < 0.08, wander: any() * 6.3, much: any() }; }
      const dx = goal[0] - place.x, dz = goal[1] - place.z, far = Math.hypot(dx, dz) || 1, k = far < 0.6 ? 0 : input.much < 0.15 ? 0 : 1;
      return { x: (dx / far) * k + 0.4 * Math.sin(input.wander), z: (dz / far) * k + 0.4 * Math.cos(input.wander), run: input.run, crouch: input.crouch, jump: any() < 0.012 || (JELLIES.some((jelly) => Math.hypot(place.x - jelly.x, place.z - jelly.z) < 1.2) && any() < 0.7), action: Boolean(offer) && any() < 0.05 && offer.kind !== "shred", trick: any() < 0.001 ? "Clap_Hands" : null }; // the snowboard would take it away to the slope: snow360Board.test.mjs
    });
    all.wrong = all.wrong.filter(Boolean); assert.deepEqual([...new Set(all.wrong)], [], `seed ${seed}`);
  }
});

test("everything that happens has a sound, and the tune keeps time", () => {
  const sounds = createMeadowSounds(); sounds.wake(); sounds.play("step", {}); sounds.follow(0.1, {}); sounds.on = false; sounds.dispose(); // without a browser it is silent
  const told = ["Explorer", "Toys", "Neighbours", "Treats"].flatMap((name) => [...fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), `../components/snow360${name}.js`), "utf8").matchAll(/(?:tell\((?:wet \? )?|events\.push\(\{ kind: )"(\w+)"(?: : "(\w+)")?/g)].flatMap(([, a, b]) => [a, b].filter(Boolean)));
  assert.ok(told.length > 15); for (const kind of [...told, "hug", "five"]) assert.ok(sounds.kinds.includes(kind), kind);
  for (const [chord, tune] of SONG) { assert.equal(chord.length, 3); let end = 0; for (const [beat, note, long] of tune) { assert.ok(beat >= end && beat + long <= 3 && note >= 72 && note <= 96); end = beat + long; } }
  assert.equal(DANCE.long, lengths.Dance_Happy); for (const [beat, note, long] of DANCE.tune) assert.ok(beat + long <= DANCE.beats && note >= 72 && note <= 96);
  for (const id of IDS) assert.ok(VOICES[id] > 0.7 && VOICES[id] < 1.3);
});

test("in a hard helmet a hug leaves a little more room, a high five does not", () => {
  const home = homesFor("alien-cat").find((h) => h.who === "alien-tiger");
  for (const [hat, room] of Object.entries(HELMET_ROOM)) for (const trick of Object.keys(PAIRS)) {
    const a = home.heading + 0.4, all = visit(home.x + 2 * Math.sin(a), home.z + 2 * Math.cos(a), { heading: a + Math.PI }), { friend } = all, f = all.who("tiger");
    friend.helmet = room; all.go(0.4); all.go(0.05, { trick }); assert.ok(all.go(3, {}, ({ mode }) => mode === "pair"), `${hat} ${trick}`);
    const far = Math.hypot(f.x - friend.place.x, f.z - friend.place.z), wanted = PAIRS[trick].apart + (trick === "Hug_Friend" ? room : 0); assert.ok(Math.abs(far - wanted) < 0.05, `${hat} ${trick}: ${far.toFixed(2)}`);
  }
});
