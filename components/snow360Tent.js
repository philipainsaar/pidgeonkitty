/**
 * The changing tent in the snow meadow. Whoever goes in stands on the rug, looks out of the door, and the wardrobe opens. With new clothes on,
 * the curtains close for a moment, and then: ta-da! Only numbers, a part of snow360Explorer.js; Snow360MeadowTent.jsx draws it.
 *
 *   world.tent     { x, z, r, turn, high }: `turn` = where its door looks
 *   friend.tent    { open, shut, shakes, boings, wish, state() }: `open` = somebody is choosing clothes; `shut` = 1 when the curtains are closed;
 *                  `boings` = 1 when somebody has just come down on its roof
 *   tent.wish      what the wardrobe asks for: { yaw, clip, speed, ends }: how far round it stands, what it shows, and "save" or "back" when it is over
 */
const { PI, sin, cos, abs, min, max, hypot, atan2 } = Math;
const smooth = (a, b, v) => { const u = min(1, max(0, (v - a) / (b - a))); return u * u * (3 - 2 * u); };
const turnTo = (from, to) => atan2(sin(to - from), cos(to - from));

/** Half of the door, as an angle; how far in front of the middle one stands; where one waits outside. */
export const DOOR = 0.62, STANDS_AT = 0.3, OUTSIDE = 2.45;
/** Closing the curtains, rustling behind them, and opening them again, in seconds. */
export const SHOW = { shuts: 0.34, rustles: 0.95, opens: 0.36 };

/** The wall: round posts all around, with the door between them. */
export const wallOf = ({ x, z, r, turn, high }) => Array.from({ length: 17 }, (_, i) => { const a = turn + DOOR + 0.1 + ((2 * PI - 2 * DOOR - 0.2) * i) / 16; return { x: x + (r - 0.1) * sin(a), z: z + (r - 0.1) * cos(a), r: 0.16, top: high }; });

export function createTent(world, x) {
  const { s, ground } = x, spot = world.tent;
  if (!spot) return { modes: {}, offers: () => [], act() {}, step() {}, posts: [], open: false, state: () => undefined };
  const f = { x: sin(spot.turn), z: cos(spot.turn) }, at = (far) => ({ x: spot.x + f.x * far, z: spot.z + f.z * far }), stands = at(STANDS_AT), roof = { x: spot.x, z: spot.z, r: 0, top: spot.high };
  const me = { ...spot, y: ground(spot.x, spot.z), stands, open: false, shut: 0, shakes: 0, boings: 0, wish: null, posts: [...wallOf(spot), roof] };
  /** Where somebody is, seen from the tent: so far out of the door, and so far to the side. */
  const seen = ({ x: px, z: pz }) => { const dx = px - spot.x, dz = pz - spot.z; return { out: dx * f.x + dz * f.z, side: dx * f.z - dz * f.x, far: hypot(dx, dz) }; };
  const stays = () => { s.speed = s.going = 0; s.place.y = ground(s.place.x, s.place.z); };
  function opens() { me.open = true; me.wish = null; x.enter("dressing"); x.play("Idle_Breathe", { fade: 0.25 }); }

  Object.assign(me, {
    modes: {
      /** Tries clothes on: it turns as one likes, and shows them. */
      dressing(dt) {
        stays(); const wish = me.wish ?? {}, left = turnTo(s.heading, spot.turn + (wish.yaw ?? 0)); s.heading += left * (1 - Math.exp(-dt * 12));
        const clip = wish.clip ?? "Idle_Breathe"; if (s.move.name !== clip) x.play(clip, { fade: 0.25, once: false }); s.move.speed = wish.speed ?? 1;
        if (wish.ends === "back") { me.open = false; x.enter("ground"); x.play("Idle_Breathe", { fade: 0.25 }); }
        if (wish.ends === "save") { me.open = false; x.enter("tada"); x.play("Idle_Breathe", { fade: 0.2 }); x.tell("curtain"); }
      },
      tada(dt) {
        stays(); const t = s.since, { shuts, rustles, opens: back } = SHOW, shows = shuts + rustles; s.heading += turnTo(s.heading, spot.turn) * (1 - Math.exp(-dt * 12));
        me.shut = t < shows ? smooth(0, shuts, t) : 1 - smooth(shows, shows + back, t); me.shakes = t > shuts * 0.8 && t < shows ? 1 : 0;
        if (t >= shows && s.move.name === "Idle_Breathe") { x.play("Victory_Cheer", { fade: 0.08, again: true, once: true }); x.tell("tada"); s.others?.cheers(spot, 16); me.from = t; }
        if (t > shows + 0.5 && (t - me.from) * s.move.speed >= x.long("Victory_Cheer")) { me.shut = 0; x.enter("ground"); x.play("Idle_Breathe", { fade: 0.25 }); }
      },
    },
    offers() {
      if (s.mode !== "ground" || s.carries || abs(s.place.y - me.y) > 0.5) return [];
      const { out, side, far } = seen(s.place), way = hypot(stands.x - s.place.x, stands.z - s.place.z);
      return (far < spot.r - 0.3 || (out > 0.6 && out < 2.7 && abs(side) < 1.1)) ? [[max(0.2, 0.4 * way), { kind: "clothes", label: "Change clothes" }]] : [];
    },
    act({ kind }) {
      if (kind !== "clothes") return;
      let time = 0; const goes = (to, dt) => { const dx = to.x - s.place.x, dz = to.z - s.place.z, far = hypot(dx, dz); if (far < 0.06) return true; const off = x.face(atan2(dx, dz), dt * 8), by = off > 0.9 ? 0 : min(far, dt * 1.7); x.go(sin(s.heading) * by, cos(s.heading) * by); x.feet(by / dt, "Walk"); return false; };
      const late = (dt) => { if ((time += dt) < 6) return false; x.errand([]); return true; }; // something was in the way
      const front = (dt) => { const { out, side, far } = seen(s.place); return far < spot.r - 0.3 || (out > 0 && abs(side) < 0.2) || goes(at(OUTSIDE - 0.5), dt); }; // straight through the door, not through its side
      x.errand([(dt) => !late(dt) && front(dt), (dt) => !late(dt) && goes(stands, dt), (dt) => { x.feet(0, "Walk"); return x.face(spot.turn, dt * 7) < 0.03; }, () => { x.errand([]); opens(); return false; }]);
    },
    step(dt) {
      const { place } = s, high = place.y - me.y; roof.r = high > 1.7 ? spot.r + 0.1 : 0; if (s.mode !== "tada") me.shut = me.shakes = 0; me.boings = max(0, me.boings - dt * 1.4);
      // From above nobody falls through the roof: it is tight, and throws one back up, off to the side.
      if ((s.mode === "air" || s.mode === "glide") && s.rise < 0 && high > 1.9) { const { far } = seen(place), top = 1.98 + (spot.high - 2.05) * max(0, 1 - far / (spot.r + 0.3)); if (far < spot.r + 0.25 && high < top) { place.y = me.y + top; s.rise = 4.2; me.boings = 1; x.enter("air"); x.play(x.jumps("Air"), { fade: 0.12 }); x.tell("boing"); } }
    },
    /** Another friend may come in and go on choosing. */
    state: () => ({ ...spot, open: me.open }),
    begins() { if (!spot.open) return; Object.assign(s.place, { x: stands.x, z: stands.z }); s.heading = spot.turn; stays(); opens(); },
  });
  return me;
}
