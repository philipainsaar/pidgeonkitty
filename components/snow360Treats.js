/**
 * What there is to eat and drink in the snow meadow: the bubble tea café, its table, and the picnic. Like snow360Toys.js this is only
 * numbers: Node can test it, and Snow360MeadowTreats.jsx draws it.
 *
 *   a cup    one of the world's `things`: { tea: "strawberry", size, fill: 1..0, on: "cafe" | "table" | null, spot }. `spot` is its place on the
 *            counter. It is carried like a gift, drunk in two draughts, and handed to a friend, who drinks it up. An empty one goes, and a
 *            full one stands on the counter again.
 *   a place  to sit: { x, z, y, heading, cup: [x, y, z], picnic }: at the picnic, or a macaron at the café's table (`block`)
 *   a cake   { kind: "strawberry" | "cherry", x, y, z, left: 1..0, away, hold, by }: `hold` is how much of it is in paws, `away` seconds until there is a new one
 */
import { CARRY } from "./snow360OpenMoves.js";

const { PI, sin, cos, abs, min, max, hypot, atan2 } = Math;
const clamp = (v, a, b) => min(b, max(a, v));
const smooth = (a, b, v) => { const u = clamp((v - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };
const turnTo = (from, to) => { const d = (to - from) % (2 * PI); return d > PI ? d - 2 * PI : d < -PI ? d + 2 * PI : d; };

/** How much of a move goes by until it drinks (from, to), and the three bites. The same as in tools/character/control_rig/moves.py. */
export const SIPS = [0.13, 0.55], BITES = [0.115, 0.405, 0.695];
/** What is left of a cup after `share` of a draught that began with `full`, `much` of it at once. */
export const drunk = (full, share, much = 0.5) => max(0, full - much * smooth(...SIPS, share));
export const eaten = (share) => 1 - BITES.filter((at) => share > at).length / 3;
const REACH = 0.3, NEW_CAKE = 40, ALONE = 75;

export function createTreats(world, x) {
  const { s, things, floor, ground } = x, { places = [], cakes: menu = [], names = {} } = world.treats ?? {};
  const teas = things.filter(({ tea }) => tea), cakes = menu.map((cake, i) => ({ ...cake, i, left: 1, away: 0, hold: 0, by: null }));
  let from = 1, last = null, ends = 0;
  const label = (tea) => names[tea.tea] ?? "tea";
  const home = (tea) => Object.assign(tea, { ...tea.spot, on: "cafe", fill: 1, hold: 0, held: 0, by: null, drift: null, tilt: null, idle: 0, shown: 1, gone: 0 });
  for (const tea of teas) if (tea.fill < 0.02) home(tea);
  /** Empty: it is gone in a moment, and a new one stands on the counter. */
  const vanish = (tea) => { tea.gone = 1e-6; };
  const others = () => s.others?.friends ?? [];
  const taken = (place) => others().some((f) => !f.on && hypot(f.x - place.x, f.z - place.z) < 0.55 && abs(f.y - place.y) < 0.6);
  const baked = (kind) => cakes.filter((cake) => (!kind || cake.kind === kind) && !cake.away && !cake.by && cake.left === 1);
  const nearest = (list, at) => list.reduce((best, one) => (best && hypot(best.x - at.x, best.z - at.z) <= hypot(one.x - at.x, one.z - at.z) ? best : one), null);
  /** A cup within reach of somebody who sits. */
  const own = () => teas.find((tea) => !tea.on === !s.at?.block && !tea.by && !tea.gone && s.at && hypot(tea.x - s.at.cup[0], tea.z - s.at.cup[2]) < 0.1);

  const modes = {
    /** Drinks, standing or sitting. Whoever steers away stops after the draught. */
    sip(dt, want) {
      const tea = s.sips, sits = Boolean(s.at); s.speed = 0; s.going = 0;
      if (!ends) {
        const share = x.played(); if (sits) tea.hold = smooth(0, REACH, s.since);
        tea.fill = drunk(from, share); if (tea.fill < 0.02) tea.fill = 0;
        if (share < 1 && !(share > 0.6 && !sits && (want.amount > 0.3 || want.jump))) return;
        if (sits) x.play("Sit_Idle", { fade: 0.3 });
      }
      ends += dt;
      if (sits && ends < REACH) { tea.hold = 1 - smooth(0, REACH, ends); return; }       // back to its place
      s.sips = null; tea.hold = sits ? 0 : 1;
      if (!tea.fill) { if (!sits) s.carries = null; vanish(tea); x.tell("yum"); }
      if (sits) { x.enter("sit"); return; }
      x.enter("ground"); x.play(s.carries ? "Carry_Idle" : "Idle_Breathe", { fade: 0.25 });
    },
    eat() {
      const cake = s.eats, share = x.played();
      cake.hold = smooth(0, REACH, s.since); const left = eaten(share); if (left < cake.left) { cake.left = left; x.tell("bite"); }
      if (share < 1) return;
      Object.assign(cake, { away: NEW_CAKE, by: null, hold: 0 }); s.eats = null; x.tell("yum"); x.enter("sit"); x.play("Sit_Idle", { fade: 0.25 });
    },
  };

  /** Walks to a spot, looks along `heading`, in small steps. For errands: true when it is there. */
  const walkTo = (at, heading, near = 0.03) => { let time = 0; return (dt) => {
    const dx = at.x - s.place.x, dz = at.z - s.place.z, far = hypot(dx, dz), arms = s.carries ? "Carry_Walk" : "Walk", stands = s.carries ? "Carry_Idle" : "Idle_Breathe";
    if ((time += dt) > 3) { x.errand([]); s.at = null; return false; }
    if (far > near) { const left = x.face(atan2(dx, dz), dt * 7), by = left > 0.6 ? 0 : min(far, dt * 1.1); x.go(sin(s.heading) * by, cos(s.heading) * by); x.feet(by / dt, arms, stands); return false; }
    x.feet(0.25, arms, stands); return x.face(heading, dt * 5) < 0.01;
  }; };

  return {
    modes, cakes, places, teas, home, vanish,
    /** What the action button could do here: a list of [how far, what]. Only one of them fits. */
    offers() {
      const { place, carries } = s;
      if (s.mode === "sit" || s.mode === "gesture") {
        if (!s.at) return [];
        const kinds = [], tea = own(); if (tea) kinds.push({ kind: "sip", label: "Drink", tea });
        if (s.at.picnic) for (const [kind, name] of [["strawberry", "Eat strawberry cake"], ["cherry", "Eat cherry cake"]]) { const cake = nearest(baked(kind), place); if (cake) kinds.push({ kind: "eat", label: name, cake }); }
        const other = kinds.filter(({ label: name }) => name !== last); return other.length || kinds.length ? [[0, other[0] ?? kinds[0]]] : [];
      }
      const kinds = [], ahead = { x: place.x + sin(s.heading) * 0.4, z: place.z + cos(s.heading) * 0.4 };
      const free = !carries || carries.tea ? places.filter((one) => abs(one.y - place.y) < 0.5 && hypot(one.x - ahead.x, one.z - ahead.z) < (one.block ? (carries ? 1 : 0.75) : 0.62) && !taken(one)) : [], seat = nearest(free, ahead);
      if (carries?.tea) {
        const glad = others().find((f) => s.others.thirsty(f) && abs(f.y - place.y) < 0.3 && hypot(f.x - place.x, f.z - place.z) < 2 && cos(turnTo(s.heading, atan2(f.x - place.x, f.z - place.z))) > 0.2);
        if (glad && carries.fill === 1) kinds.push([0, { kind: "give", label: "Give the tea", friend: glad }]);
        else if (seat) kinds.push([0.1, { kind: "place", label: "Sit down", at: seat }]);
        else kinds.push([0.2, { kind: "sip", label: "Drink", tea: carries }]);
        return kinds;
      }
      if (carries) return [];
      const cup = nearest(teas.filter((tea) => tea.on && !tea.by && !tea.gone && tea.y - place.y > 0 && tea.y - place.y < 0.8 && hypot(tea.x - ahead.x, tea.z - ahead.z) < 0.62), ahead);
      if (cup) kinds.push([0, { kind: "cup", label: `Take ${label(cup)}`, tea: cup }]);
      else if (seat) kinds.push([0.1, { kind: "place", label: "Sit down", at: seat }]);
      return kinds;
    },
    act({ kind, tea, cake, at }) {
      if (kind === "cup") {                                             // off the counter into its paws
        let time = 0; s.thing = tea;
        x.errand([(dt) => {
          const dx = tea.x - s.place.x, dz = tea.z - s.place.z, off = hypot(dx, dz) - CARRY.ahead, left = x.face(atan2(dx, dz), dt * 6), by = left > 0.7 ? 0 : clamp(off, -dt * 0.5, dt * 0.9);
          const { went } = x.go(sin(s.heading) * by, cos(s.heading) * by); x.feet((went / dt) * Math.sign(by), "Walk");
          if ((time += dt) > 1.6 && off > 0.25) { x.errand([]); s.thing = null; return false; }
          if ((abs(off) > 0.03 && time < 1.6) || left > 0.03) return false;
          s.carries = tea; time = 0; if (tea.on === "cafe") x.tell("bell"); tea.on = null; return true;
        }, (dt) => { tea.hold = smooth(0, CARRY.ease, (time += dt)); x.play("Carry_Idle", { fade: 0.3 }); if (tea.hold < 1) return false; s.thing = null; time = 0; return true; },
        (dt) => { x.go(-sin(s.heading) * dt * 0.75, -cos(s.heading) * dt * 0.75); x.feet(-0.75, "Carry_Walk", "Carry_Idle"); if ((time += dt) < 0.6) return false; s.going = 0; return true; }]); // a step back, so that there is room for it
      }
      if (kind === "sip") { from = tea.fill; ends = 0; s.sips = tea; last = "Drink"; tea.idle = 0; x.enter("sip"); x.tell("slurp"); x.play(s.at ? "Sit_Drink" : "Drink_Tea", { fade: 0.25, again: true, once: true }); }
      if (kind === "eat") { Object.assign(cake, { by: "me", hold: 0 }); s.eats = cake; last = cake.kind === "cherry" ? "Eat cherry cake" : "Eat strawberry cake"; x.enter("eat"); x.play("Sit_Eat", { fade: 0.25, again: true, once: true }); }
      if (kind === "place") {
        let time = 0; const cup = s.carries, list = []; last = null;
        if (cup) list.push((dt) => {                                     // first its cup has a place: beside it, or on the table
          if (!time) { const [cx, cy, cz] = at.cup; s.thing = cup; Object.assign(cup, { x: cx, y: cy, z: cz, turn: at.heading + PI, on: at.block ? "table" : null, idle: 0 }); }
          x.face(atan2(at.cup[0] - s.place.x, at.cup[2] - s.place.z), dt * 6); x.play("Carry_Idle", { fade: 0.2 }); cup.hold = 1 - smooth(0.1, 0.5, (time += dt));
          if (time < 0.5) return false;
          cup.hold = 0; s.carries = s.thing = null; return true;
        });
        if (at.block) list.push(() => { s.at = at; x.act({ kind: "bench", block: at.block }); return false; });
        else list.push(() => { s.at = at; return true; }, walkTo(at, at.heading), () => { x.act({ kind: "sit" }); return true; });
        x.errand(list);
      }
    },
    /** A piece of cake for a friend who lives at the picnic. */
    serve(f) { const cake = nearest(baked(f.little % 2 ? "cherry" : "strawberry"), f); if (cake) Object.assign(cake, { by: f.id, hold: 0 }); return cake; },
    done(cake) { Object.assign(cake, { away: NEW_CAKE, by: null, hold: 0, left: 0 }); },
    step(dt) {
      if (s.at && ["ground", "air", "swim"].includes(s.mode) && !x.busy()) s.at = null;
      for (const cake of cakes) if (cake.away) { cake.away = max(0, cake.away - dt); if (!cake.away) cake.left = 1; }
      for (const tea of teas) {
        if (tea.gone) { tea.gone += dt / 0.35; tea.shown = tea.gone < 1 ? 1 - tea.gone : min(1, tea.gone - 1); if (tea.gone >= 1 && tea.on !== "cafe") { const { gone } = tea; home(tea); tea.gone = gone; tea.shown = 0; } if (tea.gone >= 2) { tea.gone = 0; tea.shown = 1; } continue; }
        tea.idle = tea === s.carries || tea === s.sips || tea.by || tea.on === "cafe" || (s.at && tea === own()) ? 0 : (tea.idle ?? 0) + dt;
        if (tea.idle > ALONE && hypot(tea.x - s.place.x, tea.z - s.place.z) > 3) vanish(tea);  // forgotten somewhere: back to the café
      }
    },
  };
}
