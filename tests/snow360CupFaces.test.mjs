// The kaomoji on the bubble tea glasses in the snow meadow.
import test from "node:test";
import assert from "node:assert/strict";
import { CELL, EVERY, FACES, GRID, cellOf, createCupFace, face, paintFaces } from "../components/snow360CupFaces.js";
import { TEAS } from "../components/snow360Meadow.js";

const DT = 1 / 60, run = (step, seconds, thing, each = () => {}) => { let out; for (let t = 0; t < seconds; t += DT) { out = step(DT, thing); each(out); } return out; };
const named = (out) => FACES[out.face].id;

/** A canvas that only remembers how far from the middle of its cell something was drawn. */
function paper() {
  const cells = new Map(); let at = null, k = 1, wide = 0, path = [];
  const point = (x, y) => path.push([x, y]), keep = (more) => { if (!at) return; for (const [x, y] of path) { assert.ok(Number.isFinite(x) && Number.isFinite(y)); at.x = Math.max(at.x, (Math.abs(x) + more) * k); at.y = Math.max(at.y, (Math.abs(y) + more) * k); } at.drawn += path.length; };
  return { cells, save() {}, restore() { at = null; }, clip() { path = []; }, rect() {}, fillRect() {}, closePath() {}, beginPath() { path = []; }, translate(x, y) { cells.set(`${x},${y}`, (at = { x: 0, y: 0, drawn: 0 })); }, scale(s) { k = s; },
    moveTo: point, lineTo: point, quadraticCurveTo(a, b, x, y) { point(x, y); }, bezierCurveTo(a, b, c, d, x, y) { point(x, y); }, ellipse(x, y, rx, ry) { point(x - rx, y - ry); point(x + rx, y + ry); }, set lineWidth(v) { wide = v; }, stroke() { keep(wide / 2); }, fill() { keep(0); } };
}

test("every face has two pictures of its own, whole and inside its place", () => {
  const c = paper(); paintFaces(c); assert.equal(c.cells.size, 2 * FACES.length); assert.equal(new Set(FACES.map(({ id }) => id)).size, FACES.length);
  for (const [where, { x, y, drawn }] of c.cells) { assert.ok(drawn > 20, where); assert.ok(x <= CELL[0] / 2 && y <= CELL[1] / 2, `${where}: ${x.toFixed(0)} x ${y.toFixed(0)}`); }
  const places = FACES.flatMap((_, i) => [0, 1].map((beat) => cellOf(i, beat))); assert.equal(new Set(places.map(String)).size, places.length); for (const [column, row] of places) assert.ok(column < GRID[0] && row < GRID[1]);
  for (const calls of ["⸜(｡˃ ᵕ ˂ )⸝♡", "⋆｡‧(ʚ•⩊•ɞ)‧｡⋆"]) assert.ok(FACES.some((one) => one.calls === calls), "the two the user asked for");
});

test("the glasses side by side and the big one on the roof change all the time and never look the same", () => {
  const all = Array.from({ length: TEAS.length + 1 }, (_, i) => createCupFace(i)), seen = all.map(() => new Set());
  for (let t = 0; t < EVERY * FACES.length + 1; t += DT) { const now = all.map((step) => step(DT)); assert.equal(new Set(now.map((one) => one.face)).size, all.length, `at ${t.toFixed(1)}`); now.forEach((one, i) => seen[i].add(one.face)); }
  for (const one of seen) assert.equal(one.size, FACES.length);
});

test("a face closes its eyes before it is another one, and the two pictures take turns", () => {
  const step = createCupFace(2); let last = null, tall = 1, changed = 0; const beats = new Set();
  run(step, 20, undefined, (out) => { if (last !== null && out.face !== last) { changed++; assert.ok(tall < 0.35, `changes while ${tall.toFixed(2)} tall`); } assert.ok(out.tall >= 0.05 && out.tall < 1.3 && Math.abs(out.tilt) < 0.1); last = out.face; tall = out.tall; beats.add(out.beat); });
  assert.ok(changed >= 5); assert.equal(beats.size, 2);
});

test("it is glad to be taken along, ticklish while somebody drinks, in love as a present, and goes on by itself", () => {
  const step = createCupFace(1), cup = { on: "cafe", hold: 0, fill: 1, by: null }; run(step, 1, cup);
  cup.hold = 0.2; assert.notEqual(named(run(step, 0.05, { ...cup })), "cheer"); cup.on = null; assert.equal(named(run(step, 0.6, cup)), "cheer");
  assert.ok(run(step, 5, cup)); assert.equal(run(step, 0.1, cup).tall, 1);
  let out; for (let t = 0; t < 1; t += DT) { cup.fill -= DT * 0.4; out = step(DT, cup); } assert.equal(named(out), "giggle");
  run(step, 2, cup); assert.equal(cup.hold, 0.2); cup.by = "alien-bear"; assert.equal(named(run(step, 0.6, cup)), "love", "handed over, straight from paw to paw");
  cup.by = null; Object.assign(cup, { on: "cafe", fill: 1 }); const later = new Set(); run(step, 16, cup, (one) => later.add(one.face)); assert.ok(later.size >= 4 && face("giggle") >= 0);
});
