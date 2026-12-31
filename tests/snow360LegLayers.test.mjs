// Leggings, socks, leg warmers and shorts worn together (components/snow360LegLayers.js): the lower one never comes through the one above it.
import assert from "node:assert/strict";
import test from "node:test";
import { bvhOf, makeSkin, normalsOf, weld } from "../components/snow360ClothesFit.js";
import { legRoom, underLegwear } from "../components/snow360LegLayers.js";

const LEG = 0.145, FUR = 0.1; // the middle of the left leg, and how thick it is here
/** A tube round the left leg: radius, from and to = heights. */
function tube(radius, from, to, turns = 64, rows = 40) {
  const position = [], index = [];
  for (let v = 0; v <= rows; v++) for (let u = 0; u < turns; u++) {
    const t = (u / turns) * 2 * Math.PI, y = from + ((to - from) * v) / rows, r = typeof radius === "function" ? radius(y) : radius;
    position.push(LEG + r * Math.sin(t), y, r * Math.cos(t));
    if (v < rows) { const [a, b] = [v * turns + u, v * turns + ((u + 1) % turns)]; index.push(a, b, b + turns, a, b + turns, a + turns); }
  }
  return { position: Float32Array.from(position), index, lists: position.slice(0, position.length / 3).map(() => [["Bone_010", 1]]), start: 0 };
}
const layer = (now) => { const w = weld(now[0].position, now[0].index); return { now, under: { ...w, n: normalsOf(w.p, w.tri) }, all: bvhOf(w.p, w.tri), solid: bvhOf(w.p, w.tri) }; };
const body = tube(FUR, 0, 0.5), skin = makeSkin(body.position, body.index, body.lists), remake = (_, now) => layer(now);
/** How far out a layer is at this height: [least, most]. */
const out = ({ now: [{ position: p }] }, height) => { const l = []; for (let i = 0; i < p.length; i += 3) if (Math.abs(p[i + 1] - height) < 0.006) l.push(Math.hypot(p[i] - LEG, p[i + 2]) - FUR); assert.ok(l.length, `cloth at ${height}`); return [Math.min(...l), Math.max(...l)]; };

test("leggings lie under socks, and both under leg warmers, whatever is put on first", () => {
  const ids = ["legwarmers__leg-warmers", "legs__pastel-leggings", "top__base-tee", "socks__knit-socks"];
  assert.equal(underLegwear(ids, 1, 3), true); assert.equal(underLegwear(ids, 3, 0), true); assert.equal(underLegwear(ids, 1, 0), true);
  assert.equal(underLegwear(ids, 0, 1), false); assert.equal(underLegwear(ids, 0, 3), false);
  assert.equal(underLegwear(ids, 2, 1), undefined, "a top is no matter of this rule"); assert.equal(underLegwear(ids, 1, 1), undefined);
});

test("thick leggings stay under a thin sock, and are as thick as ever further up", () => {
  const leggings = layer([tube(FUR + 0.009, 0.01, 0.45)]), socks = layer([tube(FUR + 0.004, 0.01, 0.13)]), [low, top] = legRoom(["legs__a", "socks__b"], [leggings, socks], skin, remake);
  for (const y of [0.04, 0.08, 0.12]) { const [, most] = out(low, y), [least] = out(top, y); assert.ok(most < least - 0.0015, `at ${y} the sock lies ${(1000 * (least - most)).toFixed(1)} mm above the leggings`); assert.ok(out(low, y)[0] > 0.001, "the leggings stay above the fur"); }
  assert.ok(Math.abs(out(low, 0.3)[0] - 0.009) < 2e-4, "nothing changes far above the sock");
  let last = 0; for (let y = 0.14; y < 0.2; y += 0.012) { const [, most] = out(low, y); assert.ok(most >= last - 2e-4 && most - last < 0.0085, `the leggings rise softly beyond the edge (${y})`); last = most; }
});

test("three layers keep their order", () => {
  const ids = ["legwarmers__c", "socks__b", "legs__a"], made = [layer([tube((y) => FUR + 0.007 + 0.004 * Math.sin(200 * y), 0.03, 0.15)]), layer([tube(FUR + 0.006, 0.01, 0.13)]), layer([tube(FUR + 0.01, 0.01, 0.45)])], [c, b, a] = legRoom(ids, made, skin, remake);
  for (const y of [0.05, 0.08, 0.11]) assert.ok(out(a, y)[1] < out(c, y)[1] && out(b, y)[1] < out(c, y)[1] && out(a, y)[1] <= out(b, y)[1], `at ${y}`);
});

test("leggings lie under shorts, and the shorts stay as they are", () => {
  const ids = ["bottom__base-shorts", "legs__a"], shorts = layer([tube(FUR + 0.006, 0.2, 0.45)]), leggings = layer([tube(FUR + 0.012, 0.01, 0.45)]), [top, low] = legRoom(ids, [shorts, leggings], skin, remake);
  assert.equal(underLegwear(ids, 1, 0), true); assert.equal(underLegwear(ids, 0, 1), false); assert.equal(top, shorts);
  for (const y of [0.22, 0.3, 0.4]) assert.ok(out(low, y)[1] < 0.0035 && out(low, y)[0] > 0.001, `at ${y}`); assert.ok(Math.abs(out(low, 0.1)[0] - 0.012) < 2e-4, "below the shorts they are as thick as ever");
});

test("a sock's thick cuff is pressed under leg guards too, and stays above its sock", () => {
  const sock = tube(FUR + 0.004, 0.01, 0.13), cuff = tube(FUR + 0.011, 0.1, 0.12, 64, 4), n = sock.position.length / 3, both = { position: Float32Array.from([...sock.position, ...cuff.position]), index: [...sock.index, ...cuff.index.map((i) => i + n)], lists: [...sock.lists, ...cuff.lists], start: 0, flat: cuff.index.map((i) => i + n) };
  const [low, top] = legRoom(["socks__a", "legwarmers__b"], [layer([both]), layer([tube(FUR + 0.006, 0.02, 0.16)])], skin, remake), p = low.now[0].position, far = (from, to) => { const l = []; for (let i = from; i < to; i++) if (Math.abs(p[3 * i + 1] - 0.11) < 0.006) l.push(Math.hypot(p[3 * i] - LEG, p[3 * i + 2]) - FUR); return l; };
  assert.ok(Math.max(...far(n, p.length / 3)) < out(top, 0.11)[0] - 0.001, "under the guard"); assert.ok(Math.min(...far(n, p.length / 3)) > Math.max(...far(0, n)) + 0.0005, "above the sock");
});

test("one piece of legwear alone, and clothes for elsewhere, are left as they are", () => {
  const layers = [layer([tube(FUR + 0.009, 0.01, 0.45)]), layer([tube(FUR + 0.02, 0.2, 0.45)])];
  assert.equal(legRoom(["legs__a", "skirt__tulle"], layers, skin, () => assert.fail()), layers); assert.equal(legRoom(["socks__a", "bottom__shorts"], layers, skin, () => assert.fail()), layers);
  const apart = [layer([tube(FUR + 0.009, 0.3, 0.45)]), layer([tube(FUR + 0.006, 0.01, 0.1)])], [up, down] = legRoom(["legs__a", "socks__b"], apart, skin, remake);
  assert.ok(up === apart[0] && down === apart[1], "pieces that do not meet change nothing");
});
