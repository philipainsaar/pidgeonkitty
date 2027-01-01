import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { loadQuietly } from "../components/snow360QuietLoads.js";

const moment = (ms = 5) => new Promise((done) => setTimeout(done, ms));

/** A pretended game and internet: `wants(url)` is what three.js reports, `lands(url)` lets a file arrive. */
function world(files) {
  const calls = new Set(), open = new Map(), log = [], left = new Set(files), ready = [];
  let now = null;
  const get = (url, { signal, priority }) => new Promise((answer, fail) => {
    assert.equal(priority, "low"); assert.ok(!open.size, "never two at a time");
    log.push(url); open.set(url, answer);
    signal.addEventListener("abort", () => { open.delete(url); log.push(`dropped ${url}`); fail(new Error("dropped")); });
  });
  return {
    left, log, ready, calls,
    wants(url) { now = url; for (const call of calls) call(); },
    async lands(url, ok = true) { const answer = open.get(url); open.delete(url); answer({ ok, arrayBuffer: async () => new ArrayBuffer(8) }); await moment(); },
    options: { wanted: () => now, watch: (call) => { calls.add(call); return () => calls.delete(call); }, ready: (url) => ready.push(url), get, pause: 1 },
  };
}

test("files come one after the other and only while the game waits for nothing", async () => {
  const w = world(["bear", "lamb"]); w.wants("hat");
  loadQuietly(w.left, w.options); await moment();
  assert.deepEqual(w.log, [], "the hat goes first");
  w.wants(null); await moment(); assert.deepEqual(w.log, ["bear"]);
  await w.lands("bear"); assert.deepEqual(w.ready, ["bear"]); assert.deepEqual(w.log, ["bear", "lamb"]);
  await w.lands("lamb"); assert.deepEqual(w.ready, ["bear", "lamb"]); assert.equal(w.left.size, 0);
  w.wants("hat"); w.wants(null); await moment(); assert.equal(w.log.length, 2, "nothing is fetched twice");
});

test("a friend that is tapped goes first, and the dropped one comes afterwards", async () => {
  const w = world(["bear", "lamb", "tiger"]);
  loadQuietly(w.left, w.options); await moment();
  w.wants("tiger"); await moment(); assert.deepEqual(w.log, ["bear", "dropped bear"]);
  assert.ok(!w.left.has("tiger"), "the game fetches that one itself");
  w.wants(null); await moment(); assert.deepEqual(w.log.slice(2), ["bear"]);
  await w.lands("bear"); await w.lands("lamb"); assert.deepEqual(w.ready, ["bear", "lamb"]);
});

test("a friend that is tapped while it is coming is not started again", async () => {
  const w = world(["bear", "lamb"]);
  loadQuietly(w.left, w.options); await moment();
  w.wants("bear"); await moment(); assert.deepEqual(w.log, ["bear"]);
  await w.lands("bear"); w.wants(null); await moment(); assert.deepEqual(w.log, ["bear", "lamb"]);
});

test("closing ends it, opening again goes on, and a broken file holds nothing up", async () => {
  const w = world(["bear", "lamb", "tiger"]), close = loadQuietly(w.left, w.options); await moment();
  await w.lands("bear"); close(); await moment();
  assert.deepEqual(w.log, ["bear", "lamb", "dropped lamb"]); assert.equal(w.calls.size, 0);
  w.wants(null); await moment(); assert.equal(w.log.length, 3);
  loadQuietly(w.left, w.options); await moment(); await w.lands("lamb", false); await w.lands("tiger");
  assert.deepEqual(w.log.slice(3), ["lamb", "tiger"]); assert.deepEqual(w.ready, ["bear", "tiger"]); assert.equal(w.left.size, 0);
});

test("the Style Studio asks for its other friends this way, never for all at once", () => {
  const text = fs.readFileSync(new URL("../components/Snow64Welcome.jsx", import.meta.url), "utf8");
  assert.ok(text.includes("loadQuietly(otherFriends.current,LOADS)")); assert.ok(!/for\s*\(.*WARDROBE_CHARACTERS.*preload/.test(text));
});
