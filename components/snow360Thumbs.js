/**
 * Thumbs on the glass: where the walking stick comes, how far it is pushed, and how long the buttons stay. Only numbers, so that Node can test it;
 * Snow360MeadowThumbs.jsx shows it.
 */
const { min, max, hypot } = Math;
export const REACH = 46;                 // how far the stick goes, in dots of the page
const RUNS = 0.93, SOON = 200;           // pushed as far as this one runs; two fingers within so many milliseconds may want to zoom
export const STAYS = 2800, HINT = 6000;  // milliseconds the buttons stay after the last touch, and when the loading screen goes, so that one sees what there is

/** Whether somebody most likely holds this in their hands. `matches`: asks the browser. Some phones have a "mouse" that nobody can see (on a vivo it is the fingerprint sensor); a real one can hover. */
export const handheld = (matches) => matches("(pointer: coarse)") && !(matches("(any-pointer: fine)") && matches("(any-hover: hover)"));

/** A thumb that comes down here, at the left below, walks; everywhere else it turns the camera. As high as a thumb reaches, and no higher, or somebody who wants to look round would walk away. */
const below = (high) => high - max(min(0.36 * high, 420), min(0.62 * high, 290));
export const walks = (x, y, wide, high) => x < min(0.46 * wide, 420) && y > below(high);

/** The stick when a thumb went from one place to another. x: right, z: forward, dx and dy: where its knob is. */
export function push(from, to) {
  const x = to[0] - from[0], y = to[1] - from[1], far = hypot(x, y), k = far > REACH ? REACH / far : 1;
  return { x: (x * k) / REACH, z: (-y * k) / REACH, run: far > RUNS * REACH, dx: x * k, dy: y * k };
}

/** Whether a second finger makes two that zoom out of a thumb that walks: it comes at nearly the same moment, and higher up. Two thumbs both hold the phone below. */
export const zooms = (thumb, second, high) => second.at - thumb.at < SOON && second.y < below(high);

/** Knows whether the buttons are there: as long as a finger is on the glass, and a little longer. `tells(yes)` when it changes. */
export function createAwake(tells, { later = setTimeout, never = clearTimeout } = {}) {
  const fingers = new Set(); let awake = false, timer = null;
  const says = (yes) => { if (yes !== awake) { awake = yes; tells(yes); } }, rests = (time) => { never(timer); timer = later(() => says(false), time); };
  return {
    get awake() { return awake; },
    hint() { if (fingers.size) return; says(true); rests(HINT); },
    down(id) { fingers.add(id); never(timer); says(true); },
    up(id) { if (fingers.delete(id) && !fingers.size) rests(STAYS); },
    /** The page was left: no finger is there any more, even if nobody said so. */
    gone() { if (fingers.size) { fingers.clear(); rests(STAYS); } },
    end() { never(timer); },
  };
}
