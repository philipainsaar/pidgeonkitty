// A match of tennis with the cloud: whoever runs to the ball hits it, one can aim, both can win and lose, and one can stop at any moment.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createExplorer } from "../components/snow360Explorer.js";
import { BLOCKS, EDGE, LAMPS, MEADOW, SNOWMAN, SPORTS, START, TREES, createThings, fromMid, ground, homesFor } from "../components/snow360Meadow.js";
import { CLOUD, COURT, MATCH, MOUTH, PEARLS, RALLY, RUNNER, STROKE, TENNIS_BALL, canes } from "../components/snow360Tennis.js";
import { NEEDS_PAWS, PLAY_ONCE } from "../components/snow360OpenMoves.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), { PI, hypot, sin, cos, abs, atan2, max } = Math, spot = SPORTS.tennis;
const lengths = Object.fromEntries(JSON.parse(fs.readFileSync(path.join(root, "art/character/control_rig/aliens_motion.json"))).clips.map(({ name, duration }) => [name, duration]));
const at = (ahead, side = 0) => ({ x: spot.x + sin(spot.turn) * ahead + cos(spot.turn) * side, z: spot.z + cos(spot.turn) * ahead - sin(spot.turn) * side });
const seen = (p) => { const dx = p.x - spot.x, dz = p.z - spot.z; return { ahead: dx * sin(spot.turn) + dz * cos(spot.turn), side: dx * cos(spot.turn) - dz * sin(spot.turn) }; };

/** Somebody on the court, with a stick and a button. `late` = so many seconds before the ball is there it presses; `aims(tennis)` = where it steers while the racket swings; `hits` = so many balls it hits, then no more; `runs` = whether it runs to the star. */
function player(ahead, side = 0, { hits = 999, late = 0.7, aims = () => 0, runs = true, slow = 0.15 } = {}) {
  const p = at(ahead, side), friend = createExplorer({ ...MEADOW, homes: homesFor("alien-cat"), start: { ...p, heading: atan2(spot.x - p.x, spot.z - p.z) } }, lengths), { tennis } = friend, wrong = new Set(), calls = [], heard = [], strokes = [], rows = []; let event = friend.event, was = null, time = 0, waits = 0, last = "", fastest = 0;
  const go = (seconds, more = {}, until) => {
    for (let k = 0; k < seconds * 60; k++) {
      const { game, goal } = tennis, input = { ...more }, here = seen(friend.place); if (game && game.phase !== last) { last = game.phase; if (last === "spat") waits = slow; if (last === "serve") waits = 0.3; } waits -= 1 / 60;
      if (game && !("x" in more)) { // right is right and forward is over the net, as the camera looks
        const da = goal ? goal.ahead - here.ahead : 0, ds = goal ? goal.side - here.side : 0, far = hypot(da, ds), there = far < RUNNER.helps; if (goal && runs && waits < 0 && !(game.hit && there)) { if (far > 0.3) Object.assign(input, { x: (sin(spot.turn) * da + cos(spot.turn) * ds) / far, z: (cos(spot.turn) * da - sin(spot.turn) * ds) / far, run: true }); }
        if (game.hit && there) { const to = aims(tennis); if (to) Object.assign(input, { x: cos(spot.turn) * to, z: -sin(spot.turn) * to }); }
        if (game.open && waits < 0 && tennis.count < hits && (game.phase === "serve" || game.left <= late)) input.action = true;
      }
      friend.step(1 / 60, input); time += 1 / 60; if (friend.event !== event) { event = friend.event; heard.push(event.kind); }
      const b = tennis.ball, now = tennis.calls.splice(0).map((c) => c.kind); calls.push(...now); if (!lengths[friend.move.name]) wrong.add(`no move ${friend.move.name}`);
      if (now.some((kind) => ["point", "theirs", "party"].includes(kind))) rows.push([tennis.score.own, tennis.score.cloud]);
      if (![b.x, b.y, b.z, tennis.racket.grip, tennis.wall.push, tennis.cloud.side, tennis.cloud.turn].every(Number.isFinite)) wrong.add("no number"); if (b.y < ground(b.x, b.z) + b.r - 0.03) wrong.add("in the snow"); if (was && hypot(b.x - was.x, b.y - was.y, b.z - was.z) > 0.36) wrong.add(`jumps ${hypot(b.x - was.x, b.y - was.y, b.z - was.z).toFixed(2)} m, ${last}`); if (b.y < COURT.net + b.r && was && seen(b).ahead * seen(was).ahead < 0 && abs(seen(b).side) < COURT.wide) wrong.add("through the net");
      if (abs(tennis.cloud.side) > CLOUD.far + 0.01) wrong.add("the cloud leaves the court"); if (game && friend.mode === "tennis" && was) fastest = max(fastest, hypot(friend.place.x - was.fx, friend.place.z - was.fz) * 60);
      was = { x: b.x, y: b.y, z: b.z, fx: friend.place.x, fz: friend.place.z }; if (now.includes("pock")) { const dx = b.x - friend.place.x, dz = b.z - friend.place.z, h = spot.turn + PI; strokes.push({ share: tennis.share, move: friend.move.name, ahead: dx * sin(h) + dz * cos(h), right: -dx * cos(h) + dz * sin(h), up: b.y - friend.place.y, looks: cos(friend.heading - h), ...{ side: seen(friend.place).side }, to: tennis.game.side, time }); }
      if (until?.(friend)) return true;
    }
    return false;
  };
  return { friend, tennis, go, calls, heard, strokes, rows, get fastest() { return fastest; }, press: () => go(1 / 60, { action: true }), fine: (where = "") => assert.deepEqual([...wrong], [], where) };
}
const away = ({ cloud }) => (cloud.side > 0 ? -1 : 1), over = (p) => p.friend.mode === "ground" && !p.tennis.game && p.tennis.count > 0;
const inPlace = ({ tennis: { ball, racket, mouth, goal } }, where) => { assert.deepEqual([ball.thing.x, ball.thing.z, ball.out, racket.grip, goal], [ball.home.x, ball.home.z, false, 0, null], where); assert.deepEqual([mouth.open, mouth.pulls, mouth.full], [0, 0, 0], where); };

test("the court is flat and free, away from the first view, and its ball belongs to the meadow", () => {
  const [wide, back, front] = COURT.size; for (let a = front; a <= back; a += 0.35) for (let w = -wide; w <= wide; w += 0.5) { const p = at(a, w); assert.ok(abs(ground(p.x, p.z)) < (a < -0.4 ? 0.2 : 0.02), `flat at ${a}, ${w}: ${ground(p.x, p.z)}`); }
  const clear = (p, r, what) => { const { ahead, side } = seen(p); assert.ok(!(ahead > front - r && ahead < back + r && abs(side) < wide + r), `${what} stands on the court`); };
  for (const t of [...TREES, ...LAMPS]) clear(t, t.r ?? 0.1, "a tree"); for (const b of BLOCKS) clear(b, 1, b.kind); clear(SNOWMAN, 1.2, "the snowman"); for (const t of createThings()) if (t.play !== "tennis" && !(t.y > 0)) clear(t, t.r ?? 0.4, t.id); assert.ok(fromMid(at(front).x, at(front).z) < EDGE - 1);
  assert.ok(cos(atan2(spot.x - START.x, spot.z - START.z) - START.heading) < 0, "behind whoever starts"); for (const other of [SPORTS.goal, SPORTS.hoop, SNOWMAN]) assert.ok(hypot(other.x - spot.x, other.z - spot.z) > 5);
  for (const place of [COURT.stand, COURT.ball]) assert.ok(place[1] > wide + 0.3, "racket and ball wait beside the court"); const friend = createExplorer(MEADOW, lengths); assert.equal(canes(friend.tennis.court).length, 6);
  const ball = createThings().find(({ play }) => play === "tennis"); assert.equal(ball.r, TENNIS_BALL); assert.ok(!ball.size, "not a gift"); assert.ok(PLAY_ONCE.has("Tennis_Swing") && !PLAY_ONCE.has("Tennis_Ready") && NEEDS_PAWS.has("Tennis_Swing") && NEEDS_PAWS.has("Tennis_Ready")); assert.equal(PEARLS, 2 * MATCH.to, "the net can show every point");
});

test("whoever runs to the star and aims past the cloud wins, and every stroke meets the ball where the racket is", () => {
  for (const [ahead, side] of [[1, 0], [2.3, -1.8], [4.4, 1.5], [4.2, -2.2]]) for (const late of [1, 0.6, 0.3]) {
    const where = `${ahead}, ${side}, ${late}`, p = player(ahead, side, { late, aims: away }); p.go(0.1); assert.equal(p.friend.offer?.kind, "tennis", where); p.press(); assert.ok(p.go(150, {}, () => over(p)), where);
    assert.equal(p.tennis.score.own, MATCH.to, where); assert.ok(p.tennis.score.cloud < MATCH.to); assert.equal(p.calls.filter((c) => c === "party").length, 1); assert.equal(p.calls.filter((c) => c === "point").length, MATCH.to - 1); assert.ok(p.heard.filter((k) => k === "rally").length >= MATCH.to, "a star for every point");
    for (const s of p.strokes) { assert.equal(s.move, "Tennis_Swing"); assert.ok(s.looks > 0.97, `${where}: it looks over the net`); assert.ok(abs(s.share - STROKE.meets) < 0.09, `${where}: ${s.share.toFixed(2)} of the stroke`); assert.ok(abs(s.ahead - STROKE.ahead) < 0.05 && abs(s.right - STROKE.right) < 0.05 && abs(s.up - STROKE.up) < 0.07, `${where}: ${s.right.toFixed(2)} right, ${s.up.toFixed(2)} up, ${s.ahead.toFixed(2)} ahead`); }
    assert.ok(new Set(p.strokes.map(({ side: a }) => a.toFixed(1))).size > 6, "it runs to and fro"); assert.ok(p.fastest > 2 && p.fastest < RUNNER.fast + 0.1, `${p.fastest}`); p.go(5); inPlace(p, where); p.fine(where);
  }
});

test("one can aim: left is left and right is right, and the cloud has to hop there", () => {
  for (const to of [-1, 0, 1]) { const p = player(3, 0, { aims: () => to }); p.go(0.1); p.press(); p.go(25); const all = p.strokes.slice(0, 6).map((s) => s.to), mean = all.reduce((a, b) => a + b, 0) / all.length; assert.ok(to ? mean * to > 1.2 : abs(mean) < 0.9, `${to}: ${mean.toFixed(2)}`); assert.ok(all.every((v) => abs(v) <= CLOUD.aims + 1e-9)); p.fine(); }
});

test("whoever stands still or never presses loses to the cloud, without any trouble, and may try again", () => {
  for (const how of [{ hits: 1 }, { runs: false }, { hits: 3, late: 0.4 }]) { const p = player(2.3, 0, how); p.go(0.1); p.press(); let most = 0; assert.ok(p.go(400, {}, () => { most = max(most, p.tennis.score.cloud); if (p.tennis.count >= (how.hits ?? 1e9) && p.tennis.game?.phase === "serve") p.go(1 / 60, { x: 0, action: true }); return over(p); }), JSON.stringify(how));
    if (how.hits) { assert.equal(most, MATCH.to, JSON.stringify(how)); assert.ok(p.calls.includes("theirs") && !p.calls.includes("party")); } p.go(5); inPlace(p); p.fine(JSON.stringify(how)); p.go(0.1, { x: 0 }); assert.equal(p.friend.offer?.kind, "tennis"); p.press(); assert.ok(p.go(6, {}, () => p.friend.mode === "tennis"), "and once more"); assert.deepEqual([p.tennis.score.own, p.tennis.score.cloud], [0, 0], "from the beginning"); }
});

test("who only presses and never runs loses: the cloud spits the ball beside the friend", () => {
  for (const side of [-1, 0, 1]) { const p = player(3.2, side, { runs: false }); p.go(0.1); p.press(); let most = [0, 0]; assert.ok(p.go(120, {}, () => { most = [p.tennis.score.own, p.tennis.score.cloud]; return over(p); })); assert.deepEqual(most, [0, MATCH.to], `${side}`); assert.ok(p.calls.includes("theirs")); p.go(5); inPlace(p); p.fine(); }
});

test("one can press generously early, and near is near enough", () => {
  const p = player(3, 0, { late: RALLY.early }); p.go(0.1); p.press(); assert.ok(p.go(30, {}, () => p.tennis.count > 6)); assert.ok(p.strokes.length > 6); p.fine(); assert.ok(RALLY.early > 1 && RUNNER.reach > 0.6 && RUNNER.helps > RUNNER.reach);
});

test("one can go away at any moment: with the button, or off the court", () => {
  for (const when of [0.3, 1.6, 2.4, 3, 3.6, 4.2, 5, 6.2]) for (const input of [{ x: 0, extra: true }, { x: 1, z: 1, run: true }, { x: 0, z: 1, run: true }, { x: -1, z: 0, run: true }]) { const where = `${when} ${JSON.stringify(input)}`, p = player(2.6, 0.4); p.go(0.1); p.press(); p.go(when); p.go(3.2, input); if (input.extra) p.go(0.5, { x: 0, extra: true }); p.go(5, { x: 0 }); assert.equal(p.friend.mode, "ground", where); assert.ok(!p.tennis.game, where); assert.ok(p.friend.place.y < 0.2); inPlace(p, where); p.fine(where); }
});

test("at the edge of the court one stops, and does not leave by mistake", () => {
  const p = player(3.2, 0); p.go(0.1); p.press(); assert.ok(p.go(6, {}, () => p.tennis.game?.phase === "serve")); p.go(0.5); assert.ok(p.go(3, {}, () => p.tennis.game?.phase === "out")); p.go(0.95, { x: cos(spot.turn), z: -sin(spot.turn), run: true }); assert.equal(p.friend.mode, "tennis", "still there"); assert.ok(seen(p.friend.place).side < COURT.size[0] + COURT.out + 0.15);
  p.go(0.1, { x: 0 }); p.go(0.6, { x: cos(spot.turn), z: -sin(spot.turn), run: true }); assert.equal(p.friend.mode, "tennis"); p.go(0.5, { x: cos(spot.turn), z: -sin(spot.turn), run: true }); assert.equal(p.friend.mode, "ground", "whoever goes on leaves"); p.fine();
});

test("the button that jumps hits the ball too, so that one thumb is enough", () => {
  const p = player(2.6); p.go(0.1); p.press(); assert.ok(p.go(6, {}, () => p.tennis.game?.phase === "serve")); p.go(0.4, { x: 0 }); p.go(1 / 60, { x: 0, jump: true }); assert.equal(p.tennis.game.phase, "toss"); assert.equal(p.friend.mode, "tennis"); assert.ok(p.go(2, {}, () => p.tennis.count === 1)); p.fine();
});

test("the ball rolls away when somebody runs into it, and comes back for the next game", () => {
  const { x, z } = at(...COURT.ball), friend = createExplorer({ ...MEADOW, homes: homesFor("alien-cat"), start: { x: x + 1.2, z, heading: -PI / 2 } }, lengths); for (let k = 0; k < 90; k++) friend.step(1 / 60, { x: -1, z: 0 }); const { thing } = friend.tennis.ball; assert.ok(hypot(thing.x - x, thing.z - z) > 0.6); assert.notEqual(friend.offer?.kind, "pick", "too small for both arms");
  for (let k = 0; k < 60; k++) friend.step(1 / 60); Object.assign(friend.place, at(2.8)); friend.heading = spot.turn + PI; friend.step(1 / 60); friend.step(1 / 60, { action: true }); for (let k = 0; k < 400 && !friend.tennis.count; k++) friend.step(1 / 60, { action: friend.tennis.game?.phase === "serve" && k % 30 === 0 }); assert.equal(friend.tennis.count, 1);
});

test("nobody walks through the net or the cloud, wherever it is", () => {
  for (const [from, to] of [[at(1.2, 0.3), at(-1.2, 0.3)], [at(-1.1, 0), at(-3.5, 0)], [at(-1.9, 2.4), at(-3.5, -2.4)]]) { const friend = createExplorer({ ...MEADOW, homes: homesFor("alien-cat"), start: { ...from, heading: 0 } }, lengths); for (let k = 0; k < 240; k++) { const before = seen(friend.place); friend.step(1 / 60, { x: to.x - friend.place.x, z: to.z - friend.place.z }); const now = seen(friend.place); assert.ok(!(before.ahead * now.ahead < 0 && abs(now.side) < COURT.wide - 0.1), "through the net"); assert.ok(hypot(now.side / 1.3, (now.ahead - COURT.wall) / 0.45) > 0.9, "in the cloud"); } }
  const p = player(3, 0, { aims: away }), body = p.friend.tennis.posts.filter(({ top }) => top === COURT.high); assert.equal(body.length, 5); p.go(0.1); p.press(); let widest = 0; p.go(20, {}, () => { const mid = seen(body[2]).side; widest = max(widest, abs(mid)); assert.ok(abs(mid - p.tennis.cloud.side) < 1e-6, "what stands in the way goes with it"); return false; }); assert.ok(widest > 0.8, "it hops far");
});

test("another friend who goes on in the middle of a game finds the balls on the snow", () => {
  for (const when of [1.2, 2, 3, 3.6, 4.4]) {
    const p = player(2.3); p.go(0.1); p.press(); p.go(when); const left = p.friend.leave(), next = createExplorer({ ...MEADOW, homes: homesFor("alien-bear"), start: left.start, things: left.things }, lengths), { ball } = next.tennis; for (let k = 0; k < 30; k++) next.step(1 / 60);
    assert.ok(!ball.out && !next.tennis.game && abs(ball.y - ball.r - ground(ball.x, ball.z)) < 0.02, `${when}: ${ball.y.toFixed(2)}`); assert.equal(next.things.filter(({ play }) => play).length, 3);
  }
});

test("on the court one may look anywhere, and the ball may lie anywhere; beside the court one looks to the net", () => {
  for (const [ahead, side] of [[1, 0], [2.6, -1.5], [3.2, 1.6], [0.9, 1.7]]) for (const heading of [0, 1.5, 3, -1.5]) {
    const p = player(ahead, side); p.friend.heading = heading; Object.assign(p.tennis.ball.thing, at(5.5, -3)); p.go(0.1); assert.equal(p.friend.offer?.kind, "tennis", `${ahead}, ${side}, looking ${heading}`);
    p.press(); assert.ok(p.go(16, {}, () => p.strokes.length > 1), `${ahead}, ${side}, looking ${heading}: it plays`); p.fine(`${ahead}, ${side}, looking ${heading}`);
  }
  const p = player(5.6, 0); p.friend.heading = spot.turn; p.go(0.1); assert.notEqual(p.friend.offer?.kind, "tennis");
});

test("the cloud breathes every ball in, has it in its cheeks and spits it out between its lips", () => {
  const p = player(2.6, 0.3), { tennis } = p, order = [], heard = []; p.go(0.1); p.press(); let full = 0, last = "", strokes = 0;
  const maw = (b) => { const { cloud } = tennis, { ahead, side } = seen(b), da = ahead - COURT.wall, ds = side - cloud.side; return { far: da * cos(cloud.turn) + ds * sin(cloud.turn), aside: hypot(ds * cos(cloud.turn) - da * sin(cloud.turn), b.y - ground(spot.x, spot.z) - MOUTH.up) }; };
  p.go(24, {}, () => {
    const { game, ball, mouth } = tennis; if (!game) return strokes > 0; if (game.phase !== last) { order.push(last = game.phase); if (last === "out") { strokes++; if (strokes > 1) assert.ok(full > 0.95, "both cheeks were full"); full = 0; } }
    for (const part of [mouth.open, mouth.pulls, mouth.full]) assert.ok(part >= 0 && part <= 1); full = max(full, mouth.full); const { far, aside } = maw(ball);
    if (["sucks", "spat"].includes(game.phase) && abs(far - MOUTH.lips) < TENNIS_BALL) assert.ok(aside + TENNIS_BALL < MOUTH.wide * mouth.open + 0.04, `${game.phase}: the ball goes through the mouth, ${(aside + TENNIS_BALL).toFixed(2)} of ${(MOUTH.wide * mouth.open).toFixed(2)}`);
    if (game.phase === "in") assert.ok(far < MOUTH.lips - TENNIS_BALL && far > 0, "it is inside"); return false;
  });
  assert.ok(strokes > 4); assert.match(order.join(" "), /^(takes|serve|toss| )+(out sucks in spat back up ?)+/); heard.push(...p.calls.filter((kind) => ["vacuum", "gulp", "spit", "pock"].includes(kind))); assert.match(heard.join(" "), /^(pock vacuum gulp spit ?){4}/); p.fine();
});

test("a ball that the cloud did not reach it breathes in from behind, and begins the next point with it", () => {
  const p = player(3, 0, { aims: away }), { tennis } = p, order = []; p.go(0.1); p.press(); let turned = 0; assert.ok(p.go(60, {}, () => { const { game } = tennis; if (game && game.phase !== order.at(-1)) order.push(game.phase); turned = max(turned, abs(tennis.cloud.turn)); return tennis.score.own > 0 && game?.phase === "up"; })); assert.ok(turned > 1.5, "it turns round"); assert.match(order.join(" "), /up over turns sucks in spat back up$/); assert.ok(abs(tennis.cloud.turn) < 0.05, "and looks over the net again"); p.fine();
});

test("whoever goes away while the cloud has the ball gets it back, and the mouth shuts", () => {
  for (const phase of ["out", "sucks", "in", "spat", "turns"]) for (const into of [0.1, 0.6, 0.95]) {
    const p = player(2.3, 0, { aims: phase === "turns" ? away : () => 0 }), { tennis, friend } = p; p.go(0.1); p.press(); assert.ok(p.go(60, {}, () => tennis.game?.phase === phase && tennis.game.t / tennis.game.time >= into), phase); const { ahead, side } = seen(tennis.ball), inside = phase !== "out" && phase !== "turns" && ahead < COURT.wall + MOUTH.lips && abs(side - tennis.cloud.side) < 0.3, before = p.calls.length;
    p.go(1 / 60, { x: 0, extra: true }); p.go(0.5, { x: 0 }); assert.equal(friend.mode === "tennis", false); if (inside) assert.ok(p.calls.slice(before).includes("spit"), `${phase} ${into}: it comes out`); p.go(6, { x: 0 }); inPlace(p, `${phase} ${into}: back in its place`); p.fine(`${phase} ${into}`);
  }
});

test("the page shows the score as pictures, and steering means what the camera sees", () => {
  const read = (file) => fs.readFileSync(path.join(root, "components", file), "utf8"), page = read("Snow360Meadow.jsx"), friend = read("Snow360MeadowFriend.jsx"); assert.match(page, /s360-m-score/); assert.match(page, /onScore: setScore/); assert.match(friend, /rally \? aims\.turn \+ Math\.PI : to/); assert.match(friend, /tennis: "Hit"/); for (const name of ["cloudy", "point"]) assert.match(read("snow360Pictures.js"), new RegExp(`${name}: "`));
});

test("a button that changes does not go through the whole 3D world again", () => {
  const page = fs.readFileSync(path.join(root, "components/Snow360Meadow.jsx"), "utf8"), world = page.slice(page.indexOf("const World = memo("), page.indexOf("export default function Snow360Meadow()"));
  assert.ok(world.includes("<Canvas") && !page.replace(world, "").includes("<Canvas")); const given = /<World ([^>]*)\/>/.exec(page)[1]; assert.ok(!/=>|=\{\{|=\{\[/.test(given), "nothing that is new every time"); for (const own of ["offer", "trick", "stars", "score", "extra", "water"]) assert.ok(!given.includes(`{${own}}`), own);
});
