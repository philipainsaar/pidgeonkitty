/**
 * The snowman in the snow meadow. Two small snowballs lie about; they grow while they are rolled. The first one that comes to the marked
 * place stays there, the second one hops on top of it. Then it gets a face, a scarf and little antennas, and wakes up. Only numbers, a
 * part of snow360Explorer.js like snow360Toys.js; Snow360MeadowSnowman.jsx draws it.
 *
 *   world.snowman     { x, z, heading, stage, look }: its place, where it looks, how far it is, and which of the LOOKS it gets
 *   thing.snow        a snowball that grows: `r` = how big it is now, `full` = how big it gets, `home` = where a new one lies
 *   friend.snowman    { stage, base, head, face, scarf, antennas, awake, turn, waves, dance, hops, gone, top }; the parts go from 0 to 1 when they are put on
 */
const { PI, sin, cos, abs, min, max, hypot, atan2, sqrt } = Math;
const clamp = (v, a, b) => min(b, max(a, v));
const smooth = (a, b, v) => { const u = clamp((v - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };
const turnTo = (from, to) => atan2(sin(to - from), cos(to - from));

/** How big it is: the big ball and the head, in metres from their middle; how far they sink into the snow and into each other. */
export const BODY = 0.66, HEAD = 0.56, SMALL = 0.33;
export const bodyAt = (r = BODY) => 0.9 * r, headAt = (body = BODY, head = HEAD) => 0.9 * body + 0.8 * body + 0.74 * head;
/** Paws hold a snowball so high: it is that much nearer to them where it is small. */
const PAWS = 0.47, GROWS = 0.062, HOPS = 0.66, PUTS = 0.45, NEAR = 0.85;
export const pawsIn = (r) => sqrt(max(0.02, r * r - max(0, PAWS - r) ** 2));
export const LOOKS = 3;
const PARTS = [["face", "Give it a face"], ["scarf", "Put on a scarf"], ["antennas", "Put on antennas"]];

export function createSnowman(world, x) {
  const { s, things, ground } = x, spot = world.snowman;
  if (!spot) return { modes: {}, offers: () => [], act() {}, step() {}, posts: [], state: () => ({}) };
  const at = { x: spot.x, z: spot.z, y: ground(spot.x, spot.z) }, balls = things.filter(({ snow }) => snow), post = { x: at.x, z: at.z, r: 0, top: -9 };
  const stage = spot.stage ?? 0, me = {
    ...at, heading: spot.heading, stage, look: spot.look ?? 0, base: stage > 0 ? { x: at.x, z: at.z, r: BODY, share: 1 } : null, head: stage > 1 ? { r: HEAD, share: 1, from: null } : null,
    face: stage > 2 ? 1 : 0, scarf: stage > 3 ? 1 : 0, antennas: stage > 4 ? 1 : 0, awake: stage > 4 ? 9 : 0, turn: 0, waves: 0, dance: 0, hops: 0, gone: 0, puts: null, near: false, seen: null,
  };
  const last = new Map();
  if (stage) Object.assign(post, { r: BODY, top: at.y + (stage > 1 ? headAt() + 0.6 * HEAD : 1.8 * BODY) });

  /** Takes a ball out of the paws and out of the world: from now on it is a part of the snowman. */
  function takes(ball) {
    if (s.thing === ball) { s.thing = null; s.speed = s.going = 0; x.enter("ground"); x.play("Idle_Breathe", { fade: 0.25 }); }
    const { x: bx, y, z, r } = ball; Object.assign(ball, { y: -40, roll: null }); return { x: bx, y, z, r };
  }
  function comes(ball) {
    const far = hypot(ball.x - at.x, ball.z - at.z);
    if (me.stage === 0 && far < NEAR) { me.base = { ...takes(ball), share: 0 }; me.stage = 1; x.tell("pat"); }
    else if (me.stage === 1 && me.base.share === 1 && far < BODY + ball.r + 0.3) { const { r, ...from } = takes(ball); me.head = { from: { ...from, r }, r, share: 0 }; me.stage = 2; x.tell("jump"); }
  }

  return Object.assign(me, {
    posts: [post], balls,
    modes: {
      /** Puts a part on: when the paws are out, or at the top of its jump. */
      dress() {
        s.speed = s.going = 0; const share = x.played();
        if (me.puts && share >= me.puts.at) { const { part } = me.puts; me[part] = 1e-3; me.stage++; me.puts = null; x.tell("deco"); if (me.stage === 5) { me.awake = 1e-3; me.hops = 1.3; x.tell("awake"); s.others?.cheers(at, 16); } }
        if (share >= 1) { x.enter("ground"); x.play("Idle_Breathe", { fade: 0.25 }); }
      },
    },
    offers() {
      if (s.mode !== "ground" || s.carries || me.stage < 2 || me.head.share < 1 || me.gone) return [];
      const dx = at.x - s.place.x, dz = at.z - s.place.z, far = hypot(dx, dz) - BODY;
      if (far > 0.95 || abs(s.place.y - at.y) > 0.4 || cos(turnTo(s.heading, atan2(dx, dz))) < 0.2) return [];
      if (me.stage === 5) return me.awake > 6 && far < 0.75 ? [[far + 0.2, { kind: "anew", label: "Build a new one" }]] : [];
      const [part, label] = PARTS[me.stage - 2]; return [[far, { kind: "dress", label, part }]];
    },
    act({ kind, part }) {
      if (kind === "anew") { me.gone = 1e-3; x.tell("puff"); return; }
      if (kind !== "dress") return;
      // Walks round to its front, a little to the side so that one sees its face, looks at it, and puts the part on.
      let time = 0; const side = me.heading + 0.72 * (turnTo(me.heading, atan2(s.place.x - at.x, s.place.z - at.z)) < 0 ? -1 : 1), front = { x: at.x + sin(side) * (BODY + 0.5), z: at.z + cos(side) * (BODY + 0.5) };
      x.errand([(dt) => {
        time += dt; const { place } = s, now = atan2(place.x - at.x, place.z - at.z), left = turnTo(now, side), far = hypot(place.x - at.x, place.z - at.z);
        if (far > 3 || time > 7) { x.errand([]); return false; }                            // something was in the way
        if (abs(left) < 0.12) { x.feet(0.2, "Walk", "Idle_Breathe"); return x.face(atan2(at.x - place.x, at.z - place.z), dt * 7) < 0.03; }
        const next = now + Math.sign(left) * min(abs(left), 0.5), goal = { x: at.x + sin(next) * (BODY + 0.52), z: at.z + cos(next) * (BODY + 0.52) }, to = abs(left) < 0.5 ? front : goal, dx = to.x - place.x, dz = to.z - place.z, way = hypot(dx, dz) || 1;
        const off = x.face(atan2(dx, dz), dt * 8), by = off > 0.9 ? 0 : min(way, dt * 1.7); x.go(sin(s.heading) * by, cos(s.heading) * by); x.feet(by / dt, "Walk", "Idle_Breathe"); return false;
      }, () => { x.errand([]); const high = part === "antennas"; me.puts = { part, at: high ? 0.42 : PUTS }; x.enter("dress"); x.play(high ? "Happy_Jump" : "Give_Gift", { fade: 0.2, again: true, once: true }); return false; }]);
    },
    step(dt) {
      for (const ball of balls) {
        if (ball.y < -20) continue;
        const from = last.get(ball) ?? ball, went = hypot(ball.x - from.x, ball.z - from.z); last.set(ball, { x: ball.x, z: ball.z });
        if (went > 0 && went < 0.5) ball.r = min(ball.full, ball.r + went * GROWS);        // the snow sticks to it
        if (ball.shown < 1) ball.shown = min(1, ball.shown + dt * 2);
        if (!me.gone) comes(ball);
      }
      const { base, head } = me;
      if (base && base.share < 1) {
        const before = base.share; base.share = min(1, base.share + dt / 0.5); const u = smooth(before, 1, base.share); // to the middle, and as big as it has to be
        base.x += (at.x - base.x) * u; base.z += (at.z - base.z) * u; base.r += (BODY - base.r) * u; post.r = max(post.r, BODY * base.share); post.top = max(post.top, at.y + 1.8 * BODY * base.share);
      }
      if (head && head.share < 1) { head.share = min(1, head.share + dt / HOPS); head.r = head.from.r + (HEAD - head.from.r) * head.share; if (head.share === 1) { post.top = at.y + headAt() + 0.6 * HEAD; x.tell("stack"); } }
      for (const [part] of PARTS) if (me[part] && me[part] < 1) me[part] = min(1, me[part] + dt / 0.45);
      if (me.awake) {
        me.awake += dt; const dx = s.place.x - at.x, dz = s.place.z - at.z, far = hypot(dx, dz), looks = far < 6 ? clamp(turnTo(me.heading, atan2(dx, dz)), -1.1, 1.1) : 0; me.turn += (looks - me.turn) * min(1, dt * 3);
        const near = far < 3.4; if (near && !me.near && me.awake > 2) { me.waves = 1.9; x.tell("coo"); } if (near || far > 5) me.near = near;
        // Who shows it something: it does that along, as well as a snowman can.
        const shows = s.shows, id = shows && near ? shows.id : null; if (id !== null && id !== me.seen) { me.seen = id; if (shows.trick === "Wave_Hello") me.waves = 1.9; else if (shows.trick === "Dance_Happy") me.dance = 3.2; else me.hops = 0.9; }
        for (const one of ["waves", "dance", "hops"]) me[one] = max(0, me[one] - dt);
      }
      if (me.gone) {                                                                       // falls into powder, and two small balls lie there again
        me.gone += dt / 0.55; post.r = 0; post.top = -9;
        if (me.gone >= 1) { Object.assign(me, { stage: 0, base: null, head: null, face: 0, scarf: 0, antennas: 0, awake: 0, turn: 0, waves: 0, dance: 0, hops: 0, gone: 0, near: false, look: (me.look + 1) % LOOKS }); for (const ball of balls) { Object.assign(ball, { ...ball.home, r: SMALL, shown: 0, roll: null }); ball.y = ground(ball.x, ball.z); last.delete(ball); } }
      }
    },
    /** How it is here now, for whoever comes next. */
    state: () => ({ ...spot, stage: me.gone ? 5 : me.stage, look: me.look }),
  });
}
