/**
 * The ice on the pond in the snow meadow. When it gets dark a round piece of the pond freezes, from the middle outwards; in the morning it melts
 * again. Whoever steps on it skates: pushes off, glides on and on, leans into the bends, and whirls round. Only numbers, a part of
 * snow360Explorer.js; Snow360MeadowIce.jsx draws it.
 *
 *   world.ice     { x, z, r, level }: its middle, how big it gets, and how high its top lies
 *   friend.ice    { x, z, level, r, v, strokes, whirls, holds(x, z) }: `r` = how far it reaches now, `v` = how the friend slides over it (m/s),
 *                 `strokes` and `whirls` count its pushes and its turns, `worn` = how much of the blades it has on (the picture sets it); `holds` = whether there is ice under a place
 */
const { sin, cos, abs, min, max, hypot, exp, sqrt, floor: whole } = Math;
const smooth = (a, b, v) => { const u = min(1, max(0, (v - a) / (b - a))); return u * u * (3 - 2 * u); };
const turnTo = (from, to) => Math.atan2(sin(to - from), cos(to - from));

/** Fast and faster, in m/s; how strongly it pushes; how soon it slows down by itself, going on or standing; and how well the blades hold sideways. */
export const SKATES = { go: 3.1, run: 4.7, push: 3.4, rush: 4.8, glides: 0.16, rests: 0.42, holds: 2.1, spins: 0.75 };

/** The ice alone: how far it reaches when it is so dark. */
export function createIce(world) {
  const spot = world.ice, own = world.ground;
  const ice = { ...(spot ?? { x: 0, z: 0, r: 0, level: -99 }), full: spot?.r ?? 0, r: 0, v: { x: 0, z: 0 }, strokes: 0, whirls: 0, worn: 0,
    /** Whether there is ice right there: only where water was. */
    holds: (x, z) => ice.r > 0 && hypot(x - ice.x, z - ice.z) < ice.r && own(x, z) < ice.level,
    /** The snow, or the ice on the water. */
    ground: (x, z) => { const low = own(x, z); return ice.r > 0 && low < ice.level && hypot(x - ice.x, z - ice.z) < ice.r ? ice.level : low; },
    freezes(night) { ice.night = night; ice.r = ice.full * sqrt(smooth(0.35, 0.9, night)); return ice; },
    state: () => ({ ...spot, night: ice.night }),
  };
  return ice.freezes(spot?.night ?? 0);
}

/** What the friend does on it. */
export function createSkating(world, x) {
  const { s, things, ice, own, water } = x, { v } = ice, { place } = s, first = new Map(things.map((thing) => [thing, { x: thing.x, z: thing.z }]));
  let stroke = 0, wasR = ice.r, turned = false;
  const fast = () => hypot(v.x, v.z);
  /** On to the ice, as fast as it comes. */
  function starts() { const go = s.mode === "skate" ? fast() : s.speed; v.x = sin(s.heading) * go; v.z = cos(s.heading) * go; stroke = 0; x.enter("skate"); }
  /** Slides on over the ice; at its edge towards the water it turns back, on to the snow it may go. */
  function slides(dt) {
    const from = { ...place }; x.go(v.x * dt, v.z * dt, { ahead: 0.05, r: 0.3 }); const went = hypot(place.x - from.x, place.z - from.z), wants = fast() * dt;
    if (wants > 1e-5 && went < wants * 0.7) { v.x = (place.x - from.x) / dt * 0.9; v.z = (place.z - from.z) / dt * 0.9; }
    const dx = place.x - ice.x, dz = place.z - ice.z, far = hypot(dx, dz) || 1, rim = ice.r - 0.3;
    if (far > rim && own(ice.x + (dx / far) * (ice.r + 0.35), ice.z + (dz / far) * (ice.r + 0.35)) < water - 0.12) {
      const nx = dx / far, nz = dz / far, out = v.x * nx + v.z * nz, back = min(far - rim, dt * (0.4 + fast())); place.x -= nx * back; place.z -= nz * back; if (out > 0) { v.x -= out * nx * 1.05; v.z -= out * nz * 1.05; }
    }
    s.speed = fast(); s.going = s.speed; place.y += (x.floor(place.x, place.z, place.y) - place.y) * min(1, dt * 40);
  }
  const calm = (dt, ahead, side = SKATES.holds) => { const hx = sin(s.heading), hz = cos(s.heading), on = (v.x * hx + v.z * hz) * exp(-dt * ahead), off = (v.x * hz - v.z * hx) * exp(-dt * side); v.x = on * hx + off * hz; v.z = on * hz - off * hx; };

  return {
    starts,
    offer: () => (s.mode === "skate" ? { kind: "whirl", label: "Spin" } : null),
    modes: {
      skate(dt, want, input) {
        if (!ice.holds(place.x, place.z)) { s.speed = max(0, v.x * sin(s.heading) + v.z * cos(s.heading)); x.enter("ground"); return; }
        if (want.press) { x.enter("whirl"); turned = false; x.play("Skate_Spin", { fade: 0.12, again: true, once: true }); x.tell("whirl"); return; }
        if (x.jumps(want)) { s.speed = max(0, v.x * sin(s.heading) + v.z * cos(s.heading)); return; }
        const trick = x.tricks(); if (trick === "brakes") { calm(dt, 3.6, 5); slides(dt); x.play("Skate_Glide", { fade: 0.25 }); return; } if (trick) { v.x = v.z = 0; return; }
        const most = (input.run ? SKATES.run : SKATES.go) * want.amount;
        if (want.amount) {
          const left = turnTo(s.heading, want.heading); s.heading += Math.sign(left) * min(abs(left), dt * (3.6 - 0.25 * min(6, s.speed)));
          const on = v.x * sin(s.heading) + v.z * cos(s.heading), more = max(0, cos(left)) * (input.run ? SKATES.rush : SKATES.push) * max(0, 1 - on / most) * dt * 1.5; v.x += sin(s.heading) * more; v.z += cos(s.heading) * more;
        } else if (fast() > 0.4) { const left = turnTo(s.heading, Math.atan2(v.x, v.z)); s.heading += left * min(1, dt * 1.2); }
        calm(dt, want.amount ? SKATES.glides : SKATES.rests); slides(dt);
        // Pushes with one foot and then the other while it gets faster, and glides when it is fast enough or nobody steers.
        const { speed } = s, glides = !want.amount ? speed > 0.25 : speed > most * 0.93 && s.move.name === "Skate_Glide" && speed > 1.2;
        if (!want.amount && speed <= 0.25) x.play(s.since > 9 && whole(s.since) % 9 === 0 ? "Look_Around" : "Idle_Breathe", { fade: 0.3 });
        else if (glides) x.play("Skate_Glide", { speed: 1, fade: 0.32 });
        else { const rate = min(1.6, max(0.75, 0.55 + speed / 3.4)); x.play("Skate", { speed: rate, fade: 0.25 }); stroke += (dt * rate) / x.long("Skate"); if (whole(stroke * 2) > whole((stroke - (dt * rate) / x.long("Skate")) * 2)) ice.strokes++; }
      },
      /** Round and round, three times, gliding on. */
      whirl(dt, want) {
        const share = min(1, x.played()); calm(dt, SKATES.spins, SKATES.spins); slides(dt); if (!ice.holds(place.x, place.z)) { x.enter("ground"); return; }
        if (!turned && share >= 0.72) { turned = true; ice.whirls++; x.tell("pirouette"); }
        if (share > 0.8 && want.press) { x.enter("whirl"); turned = false; x.play("Skate_Spin", { fade: 0.14, again: true, once: true }); x.tell("whirl"); return; }
        if (share >= 1 || (share > 0.86 && (want.amount > 0.3 || want.jump))) { x.enter("skate"); x.play("Skate_Glide", { fade: 0.3 }); }
      },
    },
    step(dt, night) {
      ice.freezes(night ?? ice.night ?? 0);
      if (s.mode !== "skate" && s.mode !== "whirl") { v.x = v.z = 0; }
      // Who swims against its edge, or where it freezes, hops on to it.
      if (s.mode === "swim" && !x.busy()) {
        const ahead = [0, 0.42].find((by) => ice.holds(place.x + sin(s.heading) * by, place.z + cos(s.heading) * by));
        if (ahead !== undefined) { const dx = ice.x - place.x, dz = ice.z - place.z, far = hypot(dx, dz) || 1, by = min(far, 0.85), to = { x: place.x + (dx / far) * by, z: place.z + (dz / far) * by }; if (ice.holds(to.x, to.z)) x.hop(() => ({ ...to, y: ice.level, heading: s.heading }), 0.3, () => { place.y = ice.level; s.speed = 0; x.tell("land"); x.enter("land"); x.play(s.carries ? "Carry_Jump_Land" : "Jump_Land", { speed: 1.5, fade: 0.08, again: true }); }); }
      }
      // What cannot float does not lie in the water in the morning: it is where it was first.
      if (ice.r < wasR) for (const thing of things) if (first.has(thing) && !ice.holds(thing.x, thing.z) && hypot(thing.x - ice.x, thing.z - ice.z) < wasR + 0.02 && own(thing.x, thing.z) < water - 0.06 && x.sinks(thing) && thing !== s.carries && thing !== s.thing && thing.y > -20) x.empties(thing), Object.assign(thing, { ...first.get(thing), roll: null }, { y: own(first.get(thing).x, first.get(thing).z) });
      wasR = ice.r;
    },
  };
}
