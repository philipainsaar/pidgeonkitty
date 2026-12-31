/**
 * The faces printed on the bubble tea glasses: kaomoji such as ⸜(｡˃ ᵕ ˂ )⸝♡ and ⋆｡‧(ʚ•⩊•ɞ)‧｡⋆ that change all the time. They are drawn line by
 * line, never typed: many phones have no letters for these signs. Every face has two pictures that take turns, like a moving sticker.
 * Only numbers and lines: Node can test it, and Snow360MeadowTreats.jsx puts it on the glass.
 */
const { PI, min, max, sin, floor } = Math;

export const INK = "#4a3350", PINK = "#ff5f93", GOLD = "#ffb52e", WHITE = "#ffffff";
const BLUSH = "rgba(255,120,165,.62)";

/** What faces are made of. `p` is a pen: line(colour, width, path) and fill(colour, path). x to the right, y down, a face is about 172 x 86, and close together: what is far out would slip round the glass. */
export const heart = (x, y, k, lean = 0) => (c) => { const at = (a, b) => [x + k * (a * Math.cos(lean) - b * sin(lean)), y + k * (a * sin(lean) + b * Math.cos(lean))]; c.moveTo(...at(0, 0.95)); c.bezierCurveTo(...at(-1.5, -0.05), ...at(-0.95, -1.15), ...at(0, -0.42)); c.bezierCurveTo(...at(0.95, -1.15), ...at(1.5, -0.05), ...at(0, 0.95)); c.closePath(); };
export const star = (x, y, r) => (c) => { for (let i = 0; i <= 4; i++) { const a = (i * PI) / 2, b = a - PI / 4; if (!i) c.moveTo(x, y - r); else c.quadraticCurveTo(x + 0.13 * r * sin(b) * 1.4, y - 0.13 * r * Math.cos(b) * 1.4, x + r * sin(a), y - r * Math.cos(a)); } c.closePath(); };
export const disc = (x, y, r, flat = 1) => (c) => { c.moveTo(x + r, y); c.ellipse(x, y, r, r * flat, 0, 0, 2 * PI); };
export const bow = (x, y, w, h) => (c) => { c.moveTo(x - w, y); c.bezierCurveTo(x - w * 0.8, y + h * 1.33, x + w * 0.8, y + h * 1.33, x + w, y); };
export const line = (...points) => (c) => points.forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p)));

export const EYES = {
  dot: (p, x, y) => { p.fill(INK, disc(x, y, 7.4, 1.16)); p.fill(WHITE, disc(x - 2.3, y - 3.2, 2.5), false); },
  squeezed: (p, x, y, side) => p.line(INK, 5.4, line([x + side * 8, y - 8.5], [x - side * 7.5, y], [x + side * 8, y + 8.5])),
  glad: (p, x, y) => p.line(INK, 5.4, bow(x, y + 5, 9.5, -11)),
  calm: (p, x, y) => p.line(INK, 5.4, bow(x, y - 2, 9.5, 8)),
  flat: (p, x, y) => p.line(INK, 5.4, line([x - 8.5, y], [x + 8.5, y])),
  love: (p, x, y, side, beat) => p.fill(PINK, heart(x, y, beat ? 11.4 : 9.4)),
  round: (p, x, y) => { p.fill(WHITE, disc(x, y, 7.4)); p.line(INK, 4.6, disc(x, y, 7.4)); },
};
export const MOUTHS = {
  smile: (p, y) => p.line(INK, 5, bow(0, y, 7.5, 7)),
  cat: (p, y) => { p.line(INK, 4.8, (c) => { c.moveTo(-12, y); c.bezierCurveTo(-11, y + 9.5, -1, y + 9.5, 0, y); c.bezierCurveTo(1, y + 9.5, 11, y + 9.5, 12, y); }); p.line(INK, 4.8, line([0, y], [0, y - 2.5])); },
  laugh: (p, y, beat) => { const deep = beat ? 17 : 12, open = (c) => { c.moveTo(-12.5, y - 3); c.bezierCurveTo(-11, y - 3 + deep * 1.3, 11, y - 3 + deep * 1.3, 12.5, y - 3); c.closePath(); }; p.fill("#a93a63", open); p.fill("#ff8fb0", disc(0, y - 3 + deep * 0.74, 5.6, 0.5), false); p.line(INK, 4.6, open); },
  oh: (p, y, beat) => p.line(INK, 4.8, disc(0, y + 2, beat ? 6.4 : 4.8, 1.12)),
  kiss: (p, y) => p.line(INK, 3.8, (c) => { c.moveTo(-3, y - 8); c.bezierCurveTo(7, y - 9, 7, y - 1, -1, y - 0.5); c.bezierCurveTo(8, y - 0.5, 8, y + 8.5, -3, y + 7.5); }),
  tiny: (p, y, beat) => p.line(INK, 3.4, disc(0, y + 1, beat ? 4.8 : 3.4, 1)),
};
/** Things around the face, once for each side where that makes sense. */
export const cheeks = (p, x = 37, y = 13) => { for (const side of [-1, 1]) { p.fill(BLUSH, disc(side * x, y, 7.4, 0.66), false); for (const k of [-1, 1]) p.line(PINK, 2.5, line([side * x + k * 3.2 + 1.6, y - 3.4], [side * x + k * 3.2 - 1.6, y + 3.4]), false); } };
export const round = (p, x = 53, h = 34) => { for (const side of [-1, 1]) p.line(INK, 5, (c) => { c.moveTo(side * (x - 9), -h); c.quadraticCurveTo(side * (x + 11), 0, side * (x - 9), h); }); };
const EARS = (p, beat) => { for (const side of [-1, 1]) { const lift = beat ? 3 : 0; p.line(INK, 5, (c) => { c.moveTo(side * 45, -29 - lift); c.bezierCurveTo(side * 80, -41 - lift * 2, side * 78, -4, side * 55, -5); c.bezierCurveTo(side * 71, 2, side * 67, 34, side * 44, 31); }); } };
const ARMS = (p, beat) => { for (const side of [-1, 1]) { const up = beat ? 1 : 0; p.line(INK, 5, (c) => { c.moveTo(side * 62, 10 - 9 * up); c.quadraticCurveTo(side * (71 - 4 * up), 6 - 13 * up, side * (76 - 8 * up), -9 - 13 * up); }); } };
const WINGS = (p, beat) => { for (const side of [-1, 1]) { const k = beat ? 0.7 : 1, x = (v) => side * (34 + v * k), wing = (c) => { c.moveTo(x(-3), 1); c.bezierCurveTo(x(-1), -17, x(18), -18, x(15), -5); c.bezierCurveTo(x(14), 0, x(10), 1, x(8), 1); c.bezierCurveTo(x(13), 2, x(15), 13, x(5), 14); c.bezierCurveTo(x(-1), 14, x(-3), 7, x(-3), 1); c.closePath(); }; p.fill("#fff1f7", wing); p.line(PINK, 3.6, wing); } };

/** `calls`: how it is written. `draw` gets the pen and whose turn it is (0 or 1). */
export const FACES = [
  { id: "cheer", calls: "⸜(｡˃ ᵕ ˂ )⸝♡", draw(p, beat) { round(p, 52); EYES.squeezed(p, -21, -5, -1); EYES.squeezed(p, 21, -5, 1); MOUTHS.smile(p, 9); cheeks(p, 35); ARMS(p, beat); p.fill(PINK, heart(beat ? 75 : 73, beat ? -33 : -28, beat ? 7.2 : 6, 0.22)); } },
  { id: "wings", calls: "⋆｡‧(ʚ•⩊•ɞ)‧｡⋆", draw(p, beat) { round(p, 57); EYES.dot(p, -17, -5); EYES.dot(p, 17, -5); MOUTHS.cat(p, 6); WINGS(p, beat); for (const side of [-1, 1]) { const swap = beat === (side > 0 ? 1 : 0); p.fill(GOLD, star(side * 73, -19, swap ? 10 : 6)); p.line(WHITE, 2.6, disc(side * 73, 3, 2.8)); p.fill(PINK, disc(side * 70, 19, swap ? 2.2 : 3.2)); } } },
  { id: "glad", calls: "(˶ᵔ ᵕ ᵔ˶)", draw(p, beat) { round(p, 55, 36); EYES.glad(p, -22, -5 - 2 * beat); EYES.glad(p, 22, -5 - 2 * beat); MOUTHS.smile(p, 8 - beat); cheeks(p); } },
  { id: "laugh", calls: "(˶˃ᗜ˂˶)", draw(p, beat) { round(p, 56, 36); EYES.squeezed(p, -24, -8, -1); EYES.squeezed(p, 24, -8, 1); MOUTHS.laugh(p, 6, beat); cheeks(p, 38, 12); } },
  { id: "kiss", calls: "( ˶˘ ³˘)♡", draw(p, beat) { round(p, 53); EYES.calm(p, -21, -5); EYES.calm(p, 21, -5); MOUTHS.kiss(p, 12); cheeks(p, 36); p.fill(PINK, heart(beat ? 74 : 68, beat ? -25 : -7, beat ? 9.4 : 6.8, beat ? 0.25 : -0.12)); } },
  { id: "bear", calls: "૮₍ ˶ᵔ ᵕ ᵔ˶ ₎ა", draw(p, beat) { EARS(p, beat); EYES.glad(p, -20, -5); EYES.glad(p, 20, -5); MOUTHS.smile(p, 8); cheeks(p, 34); } },
  { id: "love", calls: "(˶♡ ᗜ ♡˶)", draw(p, beat) { round(p, 56, 36); EYES.love(p, -23, -7, -1, beat); EYES.love(p, 23, -7, 1, beat); MOUTHS.laugh(p, 9, 0); cheeks(p, 38, 14); } },
  { id: "wink", calls: "( •̀ ᴗ - )✧", draw(p, beat) { round(p, 53); EYES.dot(p, -21, -2); p.line(INK, 4, line([-30, -20 - 2 * beat], [-15, -15 - 2 * beat])); EYES.flat(p, 21, -3); MOUTHS.smile(p, 9); cheeks(p, 36, 14); p.fill(GOLD, star(70, -17, beat ? 12 : 8.5)); p.fill(GOLD, star(75, 7, beat ? 4.5 : 7)); } },
  { id: "sleepy", calls: "(ᴗ˳ᴗ) zZ", draw(p, beat) { round(p, 52); EYES.calm(p, -21, -2); EYES.calm(p, 21, -2); MOUTHS.tiny(p, 11, beat); cheeks(p, 35, 14); const z = (x, y, k) => p.line("#7f78d8", 3.6, line([x - k, y - k], [x + k, y - k], [x - k, y + k], [x + k, y + k])); z(64, beat ? -7 : -2, 4.2); z(74, beat ? -30 : -23, 6); } },
  { id: "wow", calls: "(˶°o°˶)!!", draw(p, beat) { round(p, 52); EYES.round(p, -21, -7); EYES.round(p, 21, -7); MOUTHS.oh(p, 10, beat); cheeks(p, 36, 12); for (const k of [0, 1]) { const up = beat ? 3 * (k ? 1 : -1) : 0; p.line(PINK, 5, line([66 + 10 * k, -24 - up], [65 + 10 * k, -6 - up])); p.fill(PINK, disc(64.5 + 10 * k, 5 - up, 3)); } } },
  { id: "giggle", calls: "(˶>⩊<˶)", draw(p, beat) { round(p, 55, 36); const by = beat ? 1.5 : -1.5; EYES.squeezed(p, -23 + by, -7, -1); EYES.squeezed(p, 23 + by, -7, 1); MOUTHS.cat(p, 6 + (beat ? 1.5 : 0)); cheeks(p, 38); } },
  { id: "bunny", calls: "꒰ᐢ. .ᐢ꒱", draw(p, beat) { for (const side of [-1, 1]) { p.line(INK, 5, (c) => { c.moveTo(side * 49, -11); c.bezierCurveTo(side * 63, -8, side * 49, 2, side * 60, 8); c.bezierCurveTo(side * 49, 14, side * 63, 25, side * 48, 33); }); const lean = beat ? 4 : 0; p.line(INK, 5, (c) => { c.moveTo(side * 12, -15); c.bezierCurveTo(side * (9 + lean), -47, side * (33 + lean), -47, side * 32, -15); }); p.line(PINK, 3.4, line([side * (21 + lean * 0.6), -31], [side * 22, -20])); EYES.dot(p, side * 18, 4); } MOUTHS.cat(p, 14); cheeks(p, 36, 17); } },
];
export const face = (id) => FACES.findIndex((one) => one.id === id);

/** How a glass comes to its next face. EVERY: seconds for each one; two pictures take turns every BEAT. */
export const EVERY = 3.4, BEAT = 0.46;
const CLOSE = 0.1, OPEN = 0.34, SPREAD = 0.62;
/**
 * The face on one glass. `turn`: which glass it is, so that those side by side never show the same. It changes by itself, and it notices what
 * happens to its cup (`thing`): glad when somebody takes it along, in love when it is a present, ticklish while somebody drinks.
 */
export function createCupFace(turn = 0) {
  let time = 0, pop = CLOSE + OPEN, shown = -1, mood = null, left = 0, held = false, given = false, fill = null;
  const own = () => (floor((time + SPREAD * turn) / EVERY) + 2 * turn) % FACES.length;
  const out = { face: own(), beat: 0, tall: 1, wide: 1, tilt: 0 };
  return (dt, thing) => {
    time += dt; left -= dt;
    if (thing) {
      const gift = Boolean(thing.by), now = gift || (thing.hold > 0 && !thing.on);
      if (fill !== null && thing.fill < fill - 1e-5) { mood = "giggle"; left = 0.6; }
      else if (gift && !given) { mood = "love"; left = 3.2; }                // from paw to paw
      else if (now && !held) { mood = "cheer"; left = 2.8; }
      held = now; given = gift; fill = thing.fill;
    }
    const next = left > 0 ? face(mood) : own();
    if (shown < 0) shown = next;
    if (next !== shown && pop >= CLOSE + OPEN) pop = 0;                    // blinks, and opens its eyes as somebody else
    pop = min(CLOSE + OPEN, pop + dt); if (pop >= CLOSE && next !== shown && pop - dt < CLOSE) shown = next;
    const u = pop < CLOSE ? 1 - pop / CLOSE : (pop - CLOSE) / OPEN; // a little too tall at first, then right
    out.tall = max(0.05, pop < CLOSE ? u : u < 1 ? 1 - Math.exp(-6 * u) * Math.cos(8.5 * u) : 1); out.wide = 1 + 0.12 * (1 - out.tall);
    out.face = shown; out.beat = floor((time + 0.13 * turn) / (shown === face("giggle") ? BEAT / 2.4 : BEAT)) % 2; out.tilt = 0.045 * sin(time * 2.1 + turn * 1.7);
    return out;
  };
}

/** All faces on one picture: a row of six, below it the same six again on their second beat, and so on. One face fills CELL. */
export const CELL = [384, 192], GRID = [6, 2 * Math.ceil(FACES.length / 6)];
export const cellOf = (i, beat) => [i % GRID[0], 2 * floor(i / GRID[0]) + beat];
/** Lines this much bolder than they are written down: from the usual distance of the camera a glass is only a thumbnail high. */
const BOLD = 1.3, EDGE = 4;
/** Two pens for one drawing: the first lays a thin white edge under everything, as on a sticker, the second draws. */
export function pens(c) {
  const stroke = (colour, width, path, more = 0) => { c.strokeStyle = colour; c.lineWidth = width * BOLD + more; c.beginPath(); path(c); c.stroke(); };
  c.lineCap = c.lineJoin = "round";
  return [{ line: (colour, width, path, edge = true) => edge && stroke(WHITE, width, path, EDGE), fill: (colour, path, edge = true) => edge && stroke(WHITE, 0, path, EDGE) },
    { line: (colour, width, path) => stroke(colour, width, path), fill: (colour, path) => { c.fillStyle = colour; c.beginPath(); path(c); c.fill(); } }];
}
export function paintFaces(c) {
  c.fillStyle = "rgba(255,255,255,.012)"; c.fillRect(0, 0, GRID[0] * CELL[0], GRID[1] * CELL[1]); // clear but white, so that no dark rim shows from afar
  const both = pens(c);
  FACES.forEach(({ draw }, i) => { for (const beat of [0, 1]) {
    const [column, row] = cellOf(i, beat); c.save(); c.beginPath(); c.rect(column * CELL[0], row * CELL[1], ...CELL); c.clip(); c.translate((column + 0.5) * CELL[0], (row + 0.5) * CELL[1]); c.scale(CELL[0] / 172, CELL[0] / 172);
    for (const pen of both) draw(pen, beat);
    c.restore();
  } });
}
