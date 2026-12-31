import assert from "node:assert/strict";
import { test } from "node:test";
import { CHARACTERS, HIGH, ROUND, SCENES, SIGN_DOTS, TICKS, WIDE, onSign, paintSign, pictureAt } from "../components/snow360CafeSign.js";

/** Notes down what a scene shows. */
const watch = (scene, t, beat = 0) => { const seen = { text: [], faces: [], pearls: [], wash: 0 };
  scene.draw({ text: (lines, x, y) => (Array.isArray(lines) ? lines : [lines]).forEach((all, k) => [...all].forEach((one, i) => one !== " " && seen.text.push([one, x + i, y + k]))), face: (what, x, y, size = 1) => seen.faces.push([what, x, y, size]), pearl: (x, y, look) => seen.pearls.push([x, y, look]), wash: () => seen.wash++ }, { t, beat }); return seen; };
const moments = (scene) => Array.from({ length: Math.floor(scene.sec * TICKS) }, (_, i) => i / TICKS);

test("every scene has kaomoji, characters and tapioca pearls, and no words", () => {
  assert.deepEqual(SCENES.map(({ id }) => id), ["rain", "sip", "train", "night"]);
  for (const scene of SCENES) { let faces = 0, pearls = 0;
    for (const t of moments(scene)) for (const beat of [0, 1]) { const seen = watch(scene, t, beat); faces = Math.max(faces, seen.faces.length); pearls = Math.max(pearls, seen.pearls.length);
      for (const [one] of seen.text) assert.ok(CHARACTERS.has(one), `${scene.id}: ${one}`); for (const [, x, y] of [...seen.faces, ...seen.pearls.map(([x, y]) => [0, x, y])]) assert.ok(Number.isFinite(x) && Number.isFinite(y)); }
    assert.ok(faces >= 1 && pearls >= 12, `${scene.id}: ${faces} faces, ${pearls} pearls`); }
});

test("faces and pearls stay inside the sign, apart from the train and the pearls that fall in", () => {
  for (const scene of SCENES) { if (scene.id === "train") continue;
    for (const t of moments(scene)) { const { faces, pearls } = watch(scene, t);
      for (const [what, x, y, size] of faces) assert.ok(x - 3.4 * size > 0 && x + 3.4 * size < WIDE && y > 1 && y < HIGH - 1, `${scene.id} ${what} ${x} ${y}`);
      for (const [x, y] of pearls) assert.ok(x > 0 && x < WIDE && y < HIGH - 0.3, `${scene.id} ${x} ${y}`); } }
});

test("the pearls do what the story says", () => {
  const [rain, sip, train, night] = SCENES, count = (scene, t) => watch(scene, t).pearls.length;
  assert.equal(count(rain, 0), 0); assert.ok(count(rain, 2) < count(rain, 4)); assert.equal(count(rain, 6), 24);
  assert.equal(count(sip, 0), 14); assert.equal(count(sip, sip.sec - 0.2), 8); assert.equal(watch(sip, sip.sec - 0.2).faces[0][0], "love");
  const at = (t) => watch(train, t).faces[0][1]; assert.ok(at(1) > at(3) && at(train.sec - 0.1) < -10); assert.ok(watch(night, 2).faces.every(([what]) => what === "sleepy"));
});

test("one story follows the other without a jump", () => {
  assert.equal(onSign(0)[0].scene.id, "rain"); assert.equal(onSign(ROUND + 1)[0].scene.id, "rain"); let before = null;
  for (let t = 0; t < ROUND * 2; t += 0.01) { const now = onSign(t), [first, second] = now; assert.ok(first.by <= 0 && first.by >= -1); if (second) assert.ok(Math.abs(second.by - first.by - 1) < 1e-9);
    if (before && before.scene !== first.scene) assert.ok(first.by === 0 && before.next < 0.01, "the next one is all there before the last one goes"); before = { scene: first.scene, next: second?.by ?? 1 }; }
});

test("it can be painted, with lines only", () => {
  const all = new Set(); for (let t = 0; t < ROUND; t += 1 / 60) all.add(pictureAt(t)); assert.ok(all.size > ROUND * TICKS && all.size < ROUND * TICKS * 1.4, `${all.size} pictures a round`);
  let strokes = 0; const c = new Proxy({}, { get: (own, key) => own[key] ?? (key === "fillText" || key === "strokeText" ? assert.fail("nothing is typed") : (...all) => { if (key === "stroke" || key === "fill") strokes++; for (const one of all) if (typeof one === "number") assert.ok(Number.isFinite(one), String(key)); }), set: (own, key, value) => { own[key] = value; return true; } });
  for (let t = 0; t < ROUND; t += 0.37) paintSign(c, t); assert.ok(strokes > 1000); assert.ok(SIGN_DOTS[0] <= 1024);
});
