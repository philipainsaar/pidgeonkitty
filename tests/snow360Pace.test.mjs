import assert from "node:assert/strict";
import { test } from "node:test";
import { createPace, LOOKS, paceOf } from "../components/snow360Pace.js";

/** Plays `count` pictures; `takes(step)` = how long one takes. */
function plays(pace, takes, count, from = 0) { let now = from; const steps = []; for (let i = 0; i < count; i++) { now += takes(pace.step); if (pace.sees(now)) steps.push(pace.step); } return { now, steps }; }

test("every step is lighter than the one before, and the first is the laptop's look", () => {
  assert.deepEqual(LOOKS[0], { sharp: 1.6, shade: 1, hairs: 0 });
  LOOKS.slice(1).forEach((look, i) => { assert.ok(look.sharp <= LOOKS[i].sharp && look.shade >= LOOKS[i].shade && look.hairs >= LOOKS[i].hairs); assert.notDeepEqual(look, LOOKS[i]); });
});
test("a fast tablet keeps the whole look, a slow phone finds the step it can draw", () => {
  const fast = createPace(0); assert.deepEqual(plays(fast, () => 16.7, 2000).steps, []); assert.equal(fast.step, 0);
  const slow = createPace(0); plays(slow, (step) => [70, 60, 44, 32, 24, 20][step], 1500); assert.equal(slow.step, 4);
});
test("with room to spare it gets nicer, and a step that was too much is not tried again and again", () => {
  const pace = createPace(3), { steps } = plays(pace, (step) => (step >= 2 ? 16.7 : 40), 9000);
  assert.ok(steps.includes(2) && pace.step <= 2); const tries = steps.filter((step) => step === 1).length; assert.ok(tries >= 1 && tries <= 3, `tried ${tries} times`);
});
test("when less work does not help, it goes back to where it began and stays there", () => {
  const pace = createPace(1), { steps } = plays(pace, () => 33.3, 4000); assert.equal(pace.step, 1); assert.equal(steps.at(-1), 1); assert.ok(steps.length <= LOOKS.length + 1, steps.join());
});
test("loading and a page in the background do not count", () => {
  const pace = createPace(1); let now = 0; for (let i = 0; i < 300; i++) { now += i % 9 ? 16.7 : 900; pace.sees(now); } assert.ok(pace.step <= 1);
});
test("it knows weak and strong graphics cards by name", () => {
  assert.equal(paceOf("ANGLE (Qualcomm, Adreno (TM) 619, OpenGL ES 3.2)"), 3); assert.equal(paceOf("Adreno (TM) 740"), 0); assert.equal(paceOf("Apple GPU"), 0); assert.equal(paceOf("Mali-G57 MC2"), 3); assert.equal(paceOf(""), 1);
});
