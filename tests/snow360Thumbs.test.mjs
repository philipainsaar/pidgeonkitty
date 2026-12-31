import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { HINT, REACH, STAYS, createAwake, handheld, push, walks, zooms } from "../components/snow360Thumbs.js";

test("a thumb at the left below walks, everywhere else it turns the camera", () => {
  for (const [name, wide, high] of [["phone", 393, 805], ["lying phone", 805, 393], ["tablet", 820, 1180], ["lying tablet", 1180, 820]]) {
    assert.ok(walks(80, high - 90, wide, high), name); assert.ok(!walks(wide - 80, high - 90, wide, high), `${name}: jump is there`); assert.ok(!walks(80, 40, wide, high), `${name}: the sky`); assert.ok(!walks(70, high * 0.36, wide, high), `${name}: a hand that swipes to look round`); assert.ok(!walks(wide / 2, high - 60, wide, high), `${name}: what one can do here is offered there`);
  }
});

test("a phone is a phone, even if its fingerprint sensor says that it is a mouse", () => {
  const asks = (...yes) => (query) => yes.some((one) => query === `(${one})`); assert.ok(handheld(asks("pointer: coarse"))); assert.ok(handheld(asks("pointer: coarse", "any-pointer: fine")), "vivo Y200");
  assert.ok(!handheld(asks("any-pointer: fine", "any-hover: hover")), "laptop"); assert.ok(!handheld(asks("pointer: coarse", "any-pointer: fine", "any-hover: hover")), "tablet with a mouse"); assert.ok(!handheld(asks()));
});

test("the stick goes where the thumb goes, and runs when it is pushed all the way", () => {
  assert.deepEqual(push([100, 700], [100, 700]), { x: 0, z: -0, run: false, dx: 0, dy: 0 });
  const some = push([100, 700], [100, 700 - REACH / 2]); assert.equal(some.z, 0.5); assert.equal(some.run, false);
  const far = push([100, 700], [100 + 300, 700]); assert.equal(far.x, 1); assert.equal(far.dx, REACH); assert.equal(far.run, true);
  const slant = push([0, 0], [200, 200]); assert.ok(Math.abs(Math.hypot(slant.x, slant.z) - 1) < 1e-9 && slant.z < 0, "never faster than straight on, and down is backwards");
});

test("two fingers zoom, two thumbs walk and turn", () => {
  const thumb = { at: 1000, x: 120, y: 520 }; assert.ok(zooms(thumb, { at: 1060, y: 250 }, 805)); assert.ok(!zooms(thumb, { at: 1060, y: 640 }, 805), "the other thumb is below, too"); assert.ok(!zooms(thumb, { at: 2500, y: 250 }, 805), "somebody who walks looks round");
});

/** A clock to turn by hand. */
function clock() { let now = 0, jobs = []; return { later: (does, after) => { const job = { does, at: now + after }; jobs.push(job); return job; }, never: (job) => { jobs = jobs.filter((one) => one !== job); }, goes(ms) { now += ms; const due = jobs.filter(({ at }) => at <= now); jobs = jobs.filter(({ at }) => at > now); due.forEach(({ does }) => does()); } }; }

test("the buttons are there while a finger is on the glass, and a little longer", () => {
  const time = clock(), said = [], own = createAwake((yes) => said.push(yes), time); own.down(1); assert.equal(own.awake, true); time.goes(60000); assert.equal(own.awake, true, "somebody walks for a minute");
  own.down(2); own.up(1); time.goes(STAYS * 2); assert.equal(own.awake, true, "the other finger is still there"); own.up(2); time.goes(STAYS - 1); assert.equal(own.awake, true); own.down(3); own.up(3); time.goes(STAYS - 1); assert.equal(own.awake, true, "touched again"); time.goes(1); assert.equal(own.awake, false);
  assert.deepEqual(said, [true, false], "it only tells what changes"); own.up(9); time.goes(STAYS); assert.equal(own.awake, false); own.down(4); own.gone(); time.goes(STAYS); assert.equal(own.awake, false, "the page was left");
});

test("at the beginning they show themselves once", () => {
  const time = clock(), own = createAwake(() => {}, time); own.hint(); assert.equal(own.awake, true); time.goes(HINT); assert.equal(own.awake, false);
  own.down(1); own.hint(); time.goes(HINT * 2); assert.equal(own.awake, true, "a finger that is there counts more"); own.end();
});

test("the meadow passes every touch on to the stick", () => {
  const meadow = readFileSync(new URL("../components/Snow360Meadow.jsx", import.meta.url), "utf8"); for (const what of ["takes", "gives", "moves", "ends"]) assert.ok(meadow.includes(`stick.current?.${what}(event)`), what);
});
