/**
 * The map of the snow meadow, the first small world to walk around in. Metres, for friends of scale 1; the friend starts looking
 * to +z. Only numbers: Snow360Meadow.jsx draws it, snow360Explorer.js walks in it.
 *
 *   blocks   boxes standing in the world, turned by `turn`. `top` can be stood on. A block that is at least 0.8 m high can be
 *            climbed on all four sides. One with a `bottom` hangs over the way: friends duck or crawl under it by themselves.
 *   round    trees: nobody walks through the trunk
 *   things   to carry: with a `size` (across, up to 0.46). To push: round, with an `r` and a `weight` (1 = a snowball of one metre;
 *            0.15 rolls along at a run, from about 4 on it is hard work). From r 0.45 to 0.58, or 0.7 to 0.75 for something heavy:
 *            there the paws lie on it. With a `look` (its colours) it is a striped ball, without one it is snow. To sit on: with a
 *            `seat`, `wide` from the middle to the rim; it floats, and with a friend on it it hovers over the snow. Gifts and light balls float too
 *   homes    where the other friends live, and who
 *   jellies  soft puddings to bounce on, like stairs behind the hill: `top` = where one stands. The low ones are a part of the ground,
 *            the others stand on a tower of macarons
 *   swing, slide, spiral, a thing with `sledge`: snow360Toys.js
 *   rapids   the wavy water slide from its tower down to the heart pool, its rings (things with `slides`) and the bubbles that carry friends
 *            up: snow360WaterSlide.js
 *   spots    where gifts can lie
 *   board    the snowboard that leads to the slope, on its little hill: snow360Board.js
 */
import { SMALL } from "./snow360Snowman.js";
import { BALL, HOMES as BALL_HOMES, spotIn } from "./snow360BallGames.js";
import { COURT, TENNIS_BALL } from "./snow360Tennis.js";

const smooth = (a, b, v) => { const u = Math.min(1, Math.max(0, (v - a) / (b - a))); return u * u * (3 - 2 * u); };
const mix = (a, b, k) => a + (b - a) * k;

/** The meadow is a circle, EDGE wide around MID. */
export const EDGE = 31, MID = { x: -9.5, z: 0 };
export const fromMid = (x, z) => Math.hypot(x - MID.x, z - MID.z);
export const POND = { x: -8.2, z: 6.5, r: 5.4, level: -0.22, deep: 1.35, pit: 1.9 }; // `pit`: so much deeper it is in the middle, for diving
/** The swimming pool, a heart: its tip at (x, z), and from there `size` to the back, turned by `turn`. The water is as high as in the pond. */
export const POOL = { x: -29, z: -0.5, turn: Math.PI, size: 10, soft: 0.8, deep: 1.25, pit: 2.2, rim: 0.13 };
/** How far a place is outside the heart, in metres; inside it is below 0. (After Inigo Quilez.) */
export function pooled(x, z) {
  const c = Math.cos(POOL.turn), s = Math.sin(POOL.turn), dx = x - POOL.x, dz = z - POOL.z, a = Math.abs(c * dx - s * dz) / POOL.size, b = (s * dx + c * dz) / POOL.size - 0.08;
  if (a + b > 1) return (Math.hypot(a - 0.25, b - 0.75) - Math.SQRT2 / 4) * POOL.size - POOL.soft;
  const m = 0.5 * Math.max(a + b, 0); return Math.sqrt(Math.min(a * a + (b - 1) ** 2, (a - m) ** 2 + (b - m) ** 2)) * Math.sign(a - b) * POOL.size - POOL.soft;
}
/** The heart seen from its own middle: [x, z] so far outside it, in the direction `a`. */
export const POOL_MID = { x: POOL.x + Math.sin(POOL.turn) * 6.4, z: POOL.z + Math.cos(POOL.turn) * 6.4 };
export function round(a, off) { let near = 0, far = 14; for (let i = 0; i < 30; i++) { const m = (near + far) / 2; if (pooled(POOL_MID.x + Math.sin(a) * m, POOL_MID.z + Math.cos(a) * m) < off) near = m; else far = m; } return [POOL_MID.x + Math.sin(a) * near, POOL_MID.z + Math.cos(a) * near]; }

/** How far the shore is, 1 = at the shore, 0 = in the middle. Not quite round. */
export function shore(x, z) {
  const dx = x - POND.x, dz = z - POND.z, a = Math.atan2(dx, dz);
  return Math.hypot(dx, dz) / (POND.r * (1 + 0.07 * Math.sin(2 * a + 0.6) + 0.04 * Math.sin(3 * a)));
}

export const BLOCKS = [
  // the waffle hill: three steps, each one a wall to climb
  { id: "hill-low", kind: "waffle", x: 4.6, z: 5.4, w: 6.2, d: 4.4, top: 1.5 },
  { id: "hill-middle", kind: "waffle", x: 5.6, z: 9.0, w: 4.6, d: 3.8, top: 3.0, turn: 0.12 },
  { id: "hill-high", kind: "waffle", x: 8.4, z: 12.0, w: 3.4, d: 3.4, top: 4.5, turn: -0.2 },
  // a gate to duck under, a tunnel to crawl through
  { id: "gate", kind: "cane", x: 5.0, z: -4.6, w: 2.6, d: 0.26, bottom: 1.44, top: 1.7, turn: 0.35 },
  { id: "tunnel", kind: "snow", x: -5.6, z: -3.6, w: 2.7, d: 2.3, bottom: 1.24, top: 1.66, turn: -0.5 },
  { id: "tunnel-left", kind: "snow", x: 0.98, z: 0, w: 0.74, d: 2.3, top: 1.66, on: "tunnel" },
  { id: "tunnel-right", kind: "snow", x: -0.98, z: 0, w: 0.74, d: 2.3, top: 1.66, on: "tunnel" },
  // a biscuit to sit on, looking at the water
  { id: "bench", kind: "bench", x: -2.6, z: 3.2, w: 1.5, d: 0.62, top: 0.3, turn: -1.1, seat: true },
  // the bubble tea café: a house with a flat roof, and its counter, where nobody climbs; two macarons to sit on at its table
  { id: "cafe", kind: "cafe", x: -5.5, z: -8.7, w: 3.4, d: 1.9, top: 2.5, turn: 2.2 },
  { id: "cafe-counter", kind: "cafe", x: 0, z: 1.17, w: 3.0, d: 0.44, top: 1.9, on: "cafe", sheer: true },
  { id: "stool-left", kind: "stool", x: 1.75, z: 3.05, w: 0.86, d: 0.8, top: 0.32, on: "cafe", faces: 1.57, seat: true },
  // the tower of the water slide; climbing up is a long way, a bubble is quicker
  { id: "tower", kind: "tower", x: -19.6, z: 19.5, w: 3.6, d: 3.6, top: 7.2 },
  { id: "stool-right", kind: "stool", x: 3.65, z: 3.05, w: 0.86, d: 0.8, top: 0.32, on: "cafe", faces: -1.57, seat: true },
];
for (const block of BLOCKS) {
  block.turn ??= 0; block.bottom ??= -2;
  if (!block.on) continue;
  const { x, z, turn } = BLOCKS.find(({ id }) => id === block.on), c = Math.cos(turn), s = Math.sin(turn);
  [block.x, block.z, block.turn] = [x + c * block.x + s * block.z, z - s * block.x + c * block.z, turn + (block.faces ?? 0)];
}
/** The two feet of the gate. */
const GATE = BLOCKS.find(({ id }) => id === "gate");
export const POSTS = [-1, 1].map((side) => ({ x: GATE.x + side * 1.17 * Math.cos(GATE.turn), z: GATE.z - side * 1.17 * Math.sin(GATE.turn), r: 0.13 }));

/** A place in a block's own directions: x across, z to its front. */
export function inBlock(block, x, z) {
  const dx = x - block.x, dz = z - block.z, c = Math.cos(block.turn), s = Math.sin(block.turn);
  return [c * dx - s * dz, s * dx + c * dz];
}
/** The other way round: a place in the world from one in the block's own directions. */
export function fromBlock(block, x, z) { const c = Math.cos(block.turn), s = Math.sin(block.turn); return [block.x + c * x + s * z, block.z - s * x + c * z]; }
const away = (block, x, z) => { const [lx, lz] = inBlock(block, x, z); return Math.hypot(Math.max(0, Math.abs(lx) - block.w / 2), Math.max(0, Math.abs(lz) - block.d / 2)); };

/** Behind the hill, from level to level: from the snow up to the top of the hill, and one that is higher still. `look`: jelly, sauce, and the fruit inside. */
export const JELLIES = [
  { x: 0.2, z: 13.4, r: 1.15, top: 0.2, look: ["#ff8fb8", "#fff3e2"] },       // strawberry
  { x: -2.6, z: 15.5, r: 0.95, top: 0.2, look: ["#ffc27d", "#fff3e2"] },      // apricot
  { x: 2.3, z: 14.9, r: 1.05, top: 0.95, look: ["#ffa07f", "#fff0dc", "#ff6f6f", "#ffd27a"] },      // peach
  { x: 4.0, z: 12.9, r: 0.95, top: 1.7, look: ["#ffd458", "#fff6df", "#ff8a5c", "#8fd06a"] },       // lemon: from here on to the middle of the hill
  { x: 4.5, z: 16.4, r: 1.05, top: 1.7, look: ["#7fdcb2", "#f3fff6", "#ff7f9f", "#4fb07c"] },       // mint
  { x: 7.0, z: 17.4, r: 1.05, top: 2.45, look: ["#7accf6", "#f2fbff", "#6f7fe0", "#ffffff"] },      // blue soda
  { x: 9.7, z: 17.2, r: 1.05, top: 3.2, look: ["#ad95f2", "#f8f2ff", "#7a4fc0", "#ff9fcf"] },       // grape
  { x: 11.3, z: 15.1, r: 1.0, top: 3.95, look: ["#f08adb", "#fff0fb", "#c33c9a", "#ffe08a"] },      // dragon fruit: from here on to the top of the hill
  { x: 7.2, z: 14.9, r: 0.95, top: 5.7, look: ["#ffc53f", "#fff9e3", "#ff7a4f", "#ff5f7f"], star: true }, // honey: from the top of the hill, higher than everything
].map((jelly, i) => ({ high: 0.2, ...jelly, i, low: jelly.top <= 0.25 }));
/**
 * The rainbow slide: from the last jelly over a short bridge to its pole at (x, z), and round it down to the snow. `r`: from the pole to
 * its middle. One turn lies above the other with room for a friend in between.
 */
export const SPIRAL = (() => {
  const x = 0.3, z = 18.2, r = 1.6, turns = 2.07, from = [6.34, 14.99], top = 5.62, low = 0.12, flat = [];
  for (let i = 0; i < 24; i++) { const t = i / 24, h = [2 * t ** 3 - 3 * t * t + 1, t ** 3 - 2 * t * t + t, 3 * t * t - 2 * t ** 3, t ** 3 - t * t]; flat.push([h[0] * from[0] - 5.6 * h[1] + h[2] * x - 6 * h[3], h[0] * from[1] + 0.9 * h[1] + h[2] * (z - r)]); }
  const steps = 96; let a = 0; for (let i = 0; i <= steps; i++) { a = (i / steps) * turns * 2 * Math.PI; flat.push([x - r * Math.sin(a), z - r * Math.cos(a)]); }
  for (let i = 1; i <= 5; i++) flat.push([x - r * Math.sin(a) - 0.2 * i * Math.cos(a), z - r * Math.cos(a) + 0.2 * i * Math.sin(a)]);
  // How steep: gently off the jelly, a little steeper round the pole, level at its end.
  const at = [0]; for (let i = 1; i < flat.length; i++) at.push(at[i - 1] + Math.hypot(flat[i][0] - flat[i - 1][0], flat[i][1] - flat[i - 1][1]));
  const long = at.at(-1), bridge = at[24], down = [0]; for (let i = 1; i < flat.length; i++) { const m = (at[i] + at[i - 1]) / 2; down.push(down[i - 1] + (at[i] - at[i - 1]) * smooth(-0.5, 0.8, m) * mix(0.15, 0.21, smooth(bridge - 1.5, bridge + 0.5, m)) * smooth(long + 0.1, long - 2, m)); }
  const points = flat.map(([px, pz], i) => [px, top - (down[i] / down.at(-1)) * (top - low), pz]).filter((_, i, all) => i % 3 === 0 || i === all.length - 1);
  return { x, z, r, points, winds: true, posts: [0.85, 3.3], pole: top + 0.45 };
})();
/** Where a leap from a jelly may come down: on the hill, or on the rainbow slide. */
export const LANDINGS = [{ x: 5.3, z: 10.1, top: 3 }, { x: 8.9, z: 12.9, top: 4.5 }, ((p) => ({ x: p[0], z: p[2], top: p[1] }))(SPIRAL.points[2])];
/** The surface of a jelly at a place, or null beside it: round at its edge. */
export function onTop(jelly, x, z) {
  const far = Math.hypot(x - jelly.x, z - jelly.z);
  return far < jelly.r ? jelly.top - jelly.high * (1 - smooth(jelly.r, jelly.r - 0.32, far)) : null;
}
const puddings = JELLIES.filter(({ low }) => low), pudding = (x, z) => puddings.reduce((most, jelly) => Math.max(most, onTop(jelly, x, z) ?? 0), 0);
/** The café: what stands on its counter, from left to right; `milk` is the tea, `cream` lies on top. Its table, and the big cup on the roof. */
const CAFE = BLOCKS.find(({ id }) => id === "cafe");
export const TEAS = [
  { tea: "strawberry", name: "strawberry tea", milk: "#ffb0c8", cream: "#fff4f7", dots: "#ff5f86" }, { tea: "matcha", name: "matcha tea", milk: "#b5dc97", cream: "#f8fff0", dots: "#6fae58" },
  { tea: "taro", name: "taro tea", milk: "#c7b0f0", cream: "#f9f4ff", dots: "#8f6fd6" }, { tea: "mango", name: "mango tea", milk: "#ffcf6b", cream: "#fffaea", dots: "#ff9f3f" }, { tea: "cocoa", name: "cocoa tea", milk: "#d9a883", cream: "#fff3e6", dots: "#8a5a3c" },
].map((tea, i) => { const [x, z] = fromBlock(CAFE, -1.04 + 0.52 * i, 1.22); return { ...tea, spot: { x, z, y: 0.35, turn: CAFE.turn } }; });
const at = (lx, lz) => { const [x, z] = fromBlock(CAFE, lx, lz); return { x, z }; };
export const TABLE = { ...at(2.7, 3.05), r: 0.42, top: 0.56 }, BIG_CUP = { ...at(0, -0.1), r: 0.52, bottom: 2.5, top: 4.37 };
/** The picnic: a cloth, four cushions around a stand of cakes, two plates and heart cups. */
export const PICNIC = { x: -0.5, z: 7.35, w: 3.1, d: 2.7, turn: 0.12, stand: 0.27, cushion: 0.37 };
const cushions = [[1.08, 0], [0, 0.97], [-1.08, 0], [0, -0.97]], clothed = (lx, lz) => { const [x, z] = fromBlock(PICNIC, lx, lz); return { x, z }; };
/** Places to sit, with one for a cup beside each. */
export const PLACES = [
  ...cushions.map(([x, z]) => { const far = Math.hypot(x, z), [ax, az] = [x / far, z / far], cup = clothed(x + az * 0.57 + ax * 0.02, z - ax * 0.57 + az * 0.02); return { ...clothed(x, z), y: 0.05, heading: PICNIC.turn + Math.atan2(-x, -z), cup: [cup.x, 0.015, cup.z], picnic: true }; }),
  ...BLOCKS.filter(({ kind }) => kind === "stool").map((block) => { const dx = block.x - TABLE.x, dz = block.z - TABLE.z, far = Math.hypot(dx, dz); return { x: block.x, z: block.z, y: 0, heading: block.turn, block, cup: [TABLE.x + (dx / far) * 0.22, TABLE.top, TABLE.z + (dz / far) * 0.22] }; }),
];
/** Little strawberry cakes on the stand, slices of cherry cake on two plates. */
export const CAKES = [
  ...Array.from({ length: 5 }, (_, i) => { const a = (i / 5) * Math.PI * 2 + 0.3; return { kind: "strawberry", ...clothed(0.185 * Math.sin(a), 0.185 * Math.cos(a)), y: 0.135, turn: a }; }),
  ...Array.from({ length: 3 }, (_, i) => { const a = (i / 3) * Math.PI * 2 + 0.9; return { kind: "strawberry", ...clothed(0.085 * Math.sin(a), 0.085 * Math.cos(a)), y: 0.335, turn: a }; }),
  ...[[0.56, 0.5], [-0.56, -0.5]].flatMap(([x, z], i) => [-1, 1].map((side) => ({ kind: "cherry", ...clothed(x + side * 0.085, z + side * 0.05), y: 0.045, turn: i * Math.PI + side * 0.5 + 1.2 }))),
];
/** Strawberries on curly green stems, `turn` is where they hang to: along the ways, at the picnic, the café, the water, the jellies and the swing. */
export const LAMPS = [[-2.45, 8.95, 2.2], [1.4, 9.3, -2.3], [-2.35, -9.75, -2.4], [-7.0, -11.3, 1.2], [2.35, -7.1, -1.2], [7.4, -5.2, 2.4], [-3.3, 0.6, 0.8], [-1.35, 14.6, 1.6], [5.5, 18.0, 2.6], [5.0, -10.3, 2.2], [15.6, 1.9, -1.6], [-7.9, -1.0, 1.2],
  [-20.6, -9.2, -1.4], [-22.8, 3.9, 2.6], [-36.6, -2.6, 2.4], [-15.2, 15.2, -2.2], [-12.0, -14.4, 0.7],
  [-7.6, 13.0, 3.5], [-11.9, 11.95, 2.5], [-14.55, 8.6, 1.75]] // the last three: around the ice
  .map(([x, z, turn]) => ({ x, z, turn, r: 0.11, high: 2.35, berry: 1.86, out: 0.44 }));
const treats = { places: PLACES, cakes: CAKES, names: Object.fromEntries(TEAS.map(({ tea, name }) => [tea, name])) };
/** The cloth and its cushions lie on the snow. */
function cloth(x, z) {
  const [lx, lz] = inBlock(PICNIC, x, z); if (Math.abs(lx) > PICNIC.w / 2 || Math.abs(lz) > PICNIC.d / 2) return 0;
  return 0.012 + 0.04 * Math.max(...cushions.map(([cx, cz]) => smooth(PICNIC.cushion, PICNIC.cushion - 0.12, Math.hypot(lx - cx, lz - cz))));
}
export const SWING = { x: 8.4, z: -12, turn: -0.62, wide: 2.06, legs: 0.62, high: 2.3, long: 1.78, seats: [-1.02, 1.02], period: 2, side: 0.98 };
/** High over the meadow, for whoever is flung off the swing: once around, lower and lower, and back to the swing. [x, y, z] */
export const STARS = [[2.6, 10, -4], [-0.6, 9.6, 0.6], [-3.6, 9.2, 5.2], [-4.4, 8.8, 10.6], [-1.6, 8.4, 15.2], [3.6, 8, 16.4], [9, 7.4, 13.8], [13.4, 6.6, 9.4], [15, 5.7, 3.8], [12.6, 4.8, -1.8]];
/** From the top of the hill down to the snow, in one wide curve: [x, y, z], where one sits. */
export const SLIDE = [[9.5, 4.6, 12.1], [10.3, 4.57, 12.28], [11.15, 4.46, 12.36], [12.75, 3.86, 12], [14.2, 3.12, 10.6], [14.7, 2.4, 8.3], [13.9, 1.72, 6.1], [13.1, 1.02, 3.9], [13.5, 0.36, 1.8], [14.3, 0.06, 0.1]];

/** The height of the snow, under the water too. Soft little waves, flat around everything that is built. */
export const ground = (x, z) => bare(x, z) + pudding(x, z) + cloth(x, z);
const KEEPS = 1024, known = new Float64Array(3 * KEEPS).fill(NaN);
/** The snow alone, without the jellies and the picnic on it. Everybody asks for it all the time, mostly where they stood before: those places are remembered. */
export function bare(x, z) {
  const at = 3 * ((Math.imul(Math.round(x * 4096), 73856093) ^ Math.imul(Math.round(z * 4096), 19349663)) & (KEEPS - 1));
  if (known[at] === x && known[at + 1] === z) return known[at + 2];
  const high = snowAt(x, z); known[at] = x; known[at + 1] = z; known[at + 2] = high; return high;
}
function snowAt(x, z) {
  let calm = 1;
  for (const block of BLOCKS) calm = Math.min(calm, smooth(0.5, 2.6, away(block, x, z)));
  const far = fromMid(x, z), near = shore(x, z), heart = Math.abs(x - POOL_MID.x) < 11 && Math.abs(z - POOL_MID.z) < 11 ? pooled(x, z) : 9;
  calm = Math.min(calm, smooth(0.6, 3, heart), smooth(2, 4, Math.hypot(x - TENT.x, z - TENT.z)), ...RAPIDS.lifts.map((lift) => smooth(1, 2.6, Math.hypot(x - lift.x, z - lift.z))));
  const waves = 0.13 * Math.sin(x * 0.36 + 0.9) * Math.cos(z * 0.31 - 0.4) + 0.07 * Math.sin(x * 0.72 - z * 0.55);
  for (const jelly of JELLIES) calm = Math.min(calm, smooth(jelly.r, jelly.r + 1.6, Math.hypot(x - jelly.x, z - jelly.z)));
  calm = Math.min(calm, smooth(2.1, 4, Math.hypot(x - SWING.x, z - SWING.z)), smooth(2.1, 3.6, Math.hypot(x - PICNIC.x, z - PICNIC.z)), smooth(1.4, 3, Math.hypot(x - TABLE.x, z - TABLE.z)));
  calm = Math.min(calm, smooth(2.7, 4.4, Math.hypot(x - SPIRAL.x, z - SPIRAL.z)), smooth(2.6, 4.4, Math.hypot(x - BOARD.x - 0.9 * Math.sin(BOARD.turn), z - BOARD.z - 0.9 * Math.cos(BOARD.turn))));
  for (const field of FIELDS) calm = Math.min(calm, smooth(0, 2.6, Math.hypot(Math.max(0, field.x0 - x, x - field.x1), Math.max(0, field.z0 - z, z - field.z1)))); // where they play ball
  const snow = calm * waves * smooth(1, 1.35, near) + takeOff(x, z) + 1.15 * smooth(EDGE - 3.5, EDGE + 5, far) + 0.016 * Math.min(15, Math.max(0, far - EDGE)) ** 2;
  if (heart < 0.6) return -POOL.pit * smooth(-0.95, -2.9, heart) + mix(-POOL.deep, snow + POOL.rim * smooth(-0.12, 0.16, heart) * smooth(0.6, 0.32, heart), smooth(-1.15, 0.02, heart)); // a soft rim around it
  return mix(-POND.deep, snow, smooth(0.3, 1.04, near)) - POND.pit * smooth(0.7, 0.12, near);
}

/**
 * The water slide: from the tower in waves down to the pool. `laps` = [how long, how far it turns to its left on the way] each, `waves` = [where,
 * how wide, how high] each: humps and dips. It flies out over the pool, `low` above the snow. `lifts`: where the bubbles wait, `lands`: where they pop.
 */
export const RAPIDS = {
  x: -21.2, z: 19.5, heading: -Math.PI / 2, top: 7.16, low: 0.62,
  laps: [[3, 0], [2.6, 0.5], [2.6, -0.5], [0.4, 0], [10.4, -Math.PI], [1, 0], [2.6, 0.42], [2.6, -0.42], [1, 0], [10.2, Math.PI], [2.3, 0], [6.6, -Math.PI / 2], [6.2, 0]],
  waves: [[8, 2.6, 0.34], [22.4, 3, 0.66], [27.6, 2.4, -0.2], [40.2, 2.8, 0.55]],
  lifts: [{ x: -16.4, z: 17.4, turn: 2.2 }, { x: -18.9, z: -3.4, turn: 1.25 }], lands: { x: -20, z: 19.5, y: 7.2 },
  posts: [3.4, 7.4, 11.6, 15.8, 20, 24.2, 28.4, 32.6, 36.8, 41, 44.4],
};
/** The snowboard, behind the back of whoever starts, so that the first view is the meadow alone: `turn` = which way it goes, out between two trees. It stands on a small hill of snow, `high` metres up at its end, to take off from. */
export const BOARD = { x: 4.0, z: -20.6, turn: 2.79, high: 0.5 };
function takeOff(x, z) {
  const dx = x - BOARD.x, dz = z - BOARD.z, s = Math.sin(BOARD.turn), c = Math.cos(BOARD.turn), ahead = dx * s + dz * c, side = Math.abs(dx * c - dz * s);
  return ahead < -1.5 || ahead > 4 || side > 1.8 ? 0 : BOARD.high * smooth(-1.5, 1.95, ahead) * smooth(4, 2.05, ahead) * smooth(1.8, 0.7, side);
}
/** Where one starts who comes back from the slope: beside the board. */
export const BACK = { x: BOARD.x - 0.6 * Math.sin(BOARD.turn) - 0.95 * Math.cos(BOARD.turn), z: BOARD.z - 0.6 * Math.cos(BOARD.turn) + 0.95 * Math.sin(BOARD.turn), heading: BOARD.turn };
/** Where the tent is to change clothes in, and the clearing where a snowman wants to be built. */
/** The goal and the hoop (snow360BallGames.js), to the left behind whoever starts, and the flat snow before both. */
export const SPORTS = { goal: { x: -18.4, z: -19.8, turn: Math.PI / 2 }, hoop: { x: -8.4, z: -25.4, turn: 0 }, tennis: { x: -1.6, z: -24.2, turn: 0 } };
const FIELDS = [{ x0: -19.8, x1: -5.6, z0: -26.6, z1: -17 }, { x0: -4.5, x1: 1.5, z0: -28, z1: -19.2 }];
export const TENT = { x: -13.6, z: -10.4, r: 1.75, turn: 1.2, high: 3.5 };

/** Trees: close around the meadow, a few inside it. */
function plant() {
  let seed = 7;
  const any = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const trees = [[-1.5, 11.5, 4.6], [10.6, 1.2, 4.2], [-11.5, -6.5, 4.8], [-9.3, -13.6, 4.6], [12.5, -8.5, 5], [-13.8, 0.6, 4.3]].map(([x, z, high], i) => ({ x, z, high, kind: i % 4, turn: any() * 6 }));
  for (let ring = 0; ring < 3; ring++) {
    const count = 35 + ring * 8;
    for (let i = 0; i < count; i++) {
      const a = ((i + 0.5 * (ring % 2) + 0.45 * (any() - 0.5)) / count) * Math.PI * 2, far = EDGE + 2.1 + ring * 3.6 + any() * 1.6;
      trees.push({ x: MID.x + far * Math.sin(a), z: MID.z + far * Math.cos(a), high: 3.4 + ring * 0.5 + any() * 1.3, kind: Math.floor(any() * 4), turn: any() * 6 });
    }
  }
  return trees.map((tree) => ({ ...tree, r: 0.085 * tree.high }));
}
export const TREES = plant();

/** Whipped cream all around, where the meadow ends (EDGE); on every third one a sugar pearl. */
export const CREAM = Array.from({ length: 228 }, (_, i) => {
  const a = (i / 228) * Math.PI * 2, any = (n) => { const v = Math.sin(i * 12.9898 + n * 78.233) * 43758.5453; return v - Math.floor(v); }, far = EDGE + 0.95 + 0.14 * any(1);
  return { x: MID.x + far * Math.sin(a), z: MID.z + far * Math.cos(a), wide: 0.8 + 0.18 * any(2), high: 0.5 + 0.2 * any(3), turn: any(4) * 6, pearl: i % 3 ? null : ["#ff9cc4", "#9fe3cb", "#bfa9f2", "#ffd98a"][(i / 3) % 4] };
});

/** Scoops of ice cream far away, behind the trees. */
export const HILLS = [[8, 58, 15, "#ffd3e4"], [47, 47, 12, "#d9ccff"], [62, 4, 17, "#ffe3cf"], [44, -46, 11, "#c9f0e4"], [-4, -60, 14, "#ffd3e4"], [-46, -42, 16, "#d9ccff"], [-63, 6, 12, "#c9f0e4"], [-42, 50, 18, "#ffe3cf"], [-20, 62, 11, "#ffd3e4"]]
  .map(([x, z, r, colour]) => ({ x: MID.x + 1.17 * x, z: MID.z + 1.17 * z, r: 1.1 * r, colour }));

const spotOf = (spot) => spotIn(ground)(spot);
export const createThings = () => [
  { id: "gift-pink", kind: "gift", x: 1.7, z: -5.2, size: 0.4, turn: 0.4, look: ["#ff9cc4", "#fff3c4"] },
  { id: "gift-mint", kind: "gift", x: -8.6, z: -5.4, size: 0.36, turn: -0.3, look: ["#9fe3cb", "#ff9cc4"] },
  { id: "gift-lilac", kind: "gift", x: 8.2, z: -3.2, size: 0.42, turn: 1.1, look: ["#bfa9f2", "#fffaf0"] },
  { id: "gift-peach", kind: "gift", x: 3.4, y: 1.5, z: 5, size: 0.38, turn: 0.7, look: ["#ffc39a", "#fff3d6"] },
  { id: "gift-sky", kind: "gift", x: -13.8, z: 10.6, size: 0.4, turn: 2, look: ["#9fd0f7", "#ffd3e4"] },
  { id: "gift-lemon", kind: "gift", x: 12.2, z: -12.6, size: 0.38, turn: -0.8, look: ["#ffe394", "#ffb3d1"] },
  { id: "sledge", kind: "sledge", x: 2.4, z: -9.6, sledge: true, wide: 0.42, turn: -0.5, look: ["#ff9cc4", "#fff6e3"] },
  { id: "ball", kind: "ball", x: -1.4, z: -2.4, r: 0.5, weight: 1 },
  { id: "ball-light", kind: "ball", x: -0.1, z: -6.6, r: 0.5, weight: 0.15, look: ["#ffa9cb", "#fff6e3", "#a9e4d2", "#fff6e3", "#c6b4f5", "#fff6e3"] },
  { id: "ball-heavy", kind: "ball", x: 2.3, z: -0.4, r: 0.75, weight: 6 },
  // two small snowballs for the snowman: they grow while somebody rolls them
  ...[[1.5, -17.2], [-7.8, -19.1]].map(([x, z], i) => ({ id: `snow-${i}`, kind: "ball", snow: true, x, z, home: { x, z }, r: SMALL, full: 0.54, weight: 0.55 })),
  // the three balls to play with: snow360BallGames.js, snow360Tennis.js
  { id: "football", kind: "play", play: "foot", ...BALL_HOMES.foot(spotOf(SPORTS.goal)), r: BALL.foot, weight: 0.12 }, { id: "basketball", kind: "play", play: "basket", ...BALL_HOMES.basket(spotOf(SPORTS.hoop)), r: BALL.basket, weight: 0.12 },
  { id: "tennis-ball", kind: "play", play: "tennis", ...spotOf(SPORTS.tennis).at(...COURT.ball), r: TENNIS_BALL, weight: 0.05 },
  { id: "ring", kind: "ring", x: -5.9, z: 4.4, seat: true, wide: 0.55, turn: 0.6, look: ["#ffb3d1", "#f4cf9b"] },
  // the rings of the water slide: one waits up there, the others are on the stick beside it
  ...[["#ffb3d1", "#f4cf9b"], ["#a9e4d2", "#f4cf9b"], ["#c6b4f5", "#f6d9a8"]].map((look, i) => ({ id: `slide-ring-${i}`, kind: "ring", x: -22.2, z: 19.5, y: -40, seat: true, slides: true, wide: 0.55, turn: 0, look })),
  ...TEAS.map(({ tea, spot }) => ({ id: `tea-${tea}`, kind: "tea", tea, size: 0.34, fill: 1, on: "cafe", spot, ...spot })),
];

/** Places for new gifts: [x, z], or [x, z, y] on top of something. */
export const SPOTS = [[1.7, -5.2], [-8.6, -5.4], [8.2, -3.2], [3.4, 5, 1.5], [-13.8, 10.6], [12.2, -12.6], [-4.6, 13], [5.4, 9.4, 3], [-14.2, -3], [0.6, -15.4], [17.2, 6.4], [-5.4, 16.8], [-1.9, -15.9]];
/** Six homes for the six friends who are not steered; the cat takes the place of whoever is. */
const HOMES = [
  { who: "alien-tiger", x: 6.6, z: -7.2, heading: -1.75 }, { who: "alien-koala", ...PLACES[1], y: undefined, sits: true }, { who: "alien-bear", x: -9.4, z: -2, heading: 2.2, skates: true },
  { who: "alien-penguin", x: 5.4, z: -13.6, heading: -0.8 }, { who: "alien-kangaroo", x: 17, z: -1.4, heading: -1.7 }, { who: "alien-lamb", x: -2.5, z: -6.1, heading: 2.5 },
];
export const homesFor = (steered) => HOMES.map((home) => ({ ...home, who: home.who === steered ? "alien-cat" : home.who }));

/** Where the snowman is built: `heading` = where it looks. */
export const SNOWMAN = { x: -5.3, z: -16.3, heading: 0.25 };
export const START = { x: 1.3, z: -13.4, heading: -0.3 };
/** Where the pond freezes at night: from its shore over more than half of it. The rest stays water. */
export const ICE = { x: -9.3, z: 7.9, r: 3.9, level: POND.level + 0.035, way: [[-11.6, 0.2], [-14.3, 2.6], [-15.0, 5.6], [-13.4, 7.2], [-11.8, 7.6]] }; // `way`: how the friend by the pond gets there
export const MEADOW = { edge: EDGE, board: BOARD, sports: SPORTS, ice: ICE, mid: MID, rapids: RAPIDS, snowman: SNOWMAN, tent: TENT, ground, water: POND.level, blocks: BLOCKS, round: [...POSTS.map((post) => ({ ...post, top: GATE.top })), ...TREES.map((tree) => ({ ...tree, top: tree.high })), ...LAMPS.map((lamp) => ({ ...lamp, top: lamp.high })), { ...TABLE, top: TABLE.top }, BIG_CUP, { x: PICNIC.x, z: PICNIC.z, r: PICNIC.stand, top: 0.6 }], treats, start: START, things: createThings, jellies: JELLIES, landings: LANDINGS, swing: SWING, stars: STARS, slide: SLIDE, spiral: SPIRAL, spots: SPOTS };
