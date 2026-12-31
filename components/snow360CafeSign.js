/**
 * What the sign of the bubble tea café shows: pictures made of characters (ASCII art) with kaomoji and tapioca pearls, one small story after the
 * other. No words, so everybody can read it. The characters are drawn as lines like the faces on the glasses (snow360CupFaces.js), never typed,
 * so they look the same on every phone. Only lines and numbers: Node can test it, and Snow360MeadowTreats.jsx puts it on the sign.
 *
 * Every character, face and pearl is painted once, all on one sheet (signSheet), and the graphics chip gets that sheet once. A picture of the sign is
 * then only a list of which piece goes where (laySign). Before, each picture was painted anew and handed over: 11 ms for every picture of the game on a
 * vivo while the café was in view, and that was not the painting but the handing over.
 *
 * The sign is WIDE x HIGH characters. A scene is { id, sec, draw(p, { t, beat }) }: `t` seconds since it began (below 0 while it slides in),
 * `beat` 0 or 1 in turns. `p` can: text(lines, column, row, colour), face(what, column, row, size), pearl(column, row, look), wash(colour, corners).
 */
import { EYES, FACES, GOLD, INK, MOUTHS, PINK, WHITE, cheeks, disc, face as named, heart, line, pens, round as brackets, star } from "./snow360CupFaces.js";

const { PI, min, max, sin, cos, floor, round } = Math;
const clamp = (v, a = 0, b = 1) => min(b, max(a, v)), soft = (u) => u * u * (3 - 2 * u);

export const WIDE = 41, HIGH = 5, W = 22, H = 36;
/** The picture in dots, and where its first character is. */
export const SIGN_DOTS = [1024, 268], FROM = [(1024 - WIDE * W) / 2, (268 - HIGH * H) / 2 - 2];
/** New pictures a second: characters hop, they do not glide. */
export const TICKS = 8;
const SLIDE = 0.9, PEARL = "#6b4148", CREAM = "#fffaf6", SKY = "#5f86e0", MILK = "#ffd3e2";

/** The characters, each in a box of 22 x 36, with some air around it: one should see that they are characters. */
const LINES = {
  "/": [[18, 4], [4, 32]], "\\": [[4, 4], [18, 32]], "|": [[11, 5], [11, 31]], _: [[5, 33], [17, 33]], "-": [[5, 18], [17, 18]], "'": [[11, 4], [10, 12]], "<": [[17, 8], [5, 18], [17, 28]], ">": [[5, 8], [17, 18], [5, 28]],
  "^": [[4, 17], [11, 8], [18, 17]], v: [[4, 14], [11, 27], [18, 14]], "[": [[16, 4], [8, 4], [8, 32], [16, 32]], "]": [[6, 4], [14, 4], [14, 32], [6, 32]], z: [[5, 14], [17, 14], [5, 28], [17, 28]],
};
const SHAPES = {
  "=": (c) => { line([5, 6], [17, 6])(c); line([5, 30], [17, 30])(c); }, "~": (c) => { c.moveTo(1, 21); c.bezierCurveTo(6, 10, 10, 12, 12, 18); c.bezierCurveTo(14, 25, 18, 26, 21, 15); },
  "(": (c) => { c.moveTo(16, 2); c.quadraticCurveTo(3, 18, 16, 34); }, ")": (c) => { c.moveTo(6, 2); c.quadraticCurveTo(19, 18, 6, 34); }, o: disc(11, 23, 7), O: disc(11, 18, 11), "+": (c) => { line([3, 18], [19, 18])(c); line([11, 9], [11, 27])(c); },
  "*": (c) => { for (const a of [0, 1, 2]) line([11 - 8 * cos((a * PI) / 3 + PI / 2), 18 - 8 * sin((a * PI) / 3 + PI / 2)], [11 + 8 * cos((a * PI) / 3 + PI / 2), 18 + 8 * sin((a * PI) / 3 + PI / 2)])(c); },
};
const FILLS = { ".": disc(11, 31, 3.2), ":": (c) => { disc(11, 12, 2.9)(c); disc(11, 27, 2.9)(c); }, "♡": heart(11, 18, 10), "★": star(11, 18, 13), "☾": (c) => { c.moveTo(24, -10); c.bezierCurveTo(-14, -14, -16, 44, 25, 41); c.bezierCurveTo(4, 32, 4, 1, 24, -10); c.closePath(); } };
const COLOURS = { "♡": PINK, "★": GOLD, "☾": GOLD, "*": "#ff9d1f", "+": "#ff9d1f", "~": SKY, z: "#7f78d8" };
export const CHARACTERS = new Set([" ", ...Object.keys(LINES), ...Object.keys(SHAPES), ...Object.keys(FILLS)]);

/** A face only the sign has: lips around a straw. */
const SIP = (p) => { brackets(p, 53); EYES.calm(p, -21, -5); EYES.calm(p, 21, -5); MOUTHS.kiss(p, 12); cheeks(p, 36); };
const MORE = { sip: SIP };

const AIR = [19, 17], BOX = [60, 68]; // around a character: its edge, and the moon is larger than the others
/** Every piece there is: { key, wide, high, draw(c) }, drawn from its upper left corner. They come in while the stories are looked through once. */
const pieces = new Map();
function piece(key, wide, high, draw) { let one = pieces.get(key); if (!one) pieces.set(key, one = { key, wide, high, draw }); return one; }

/** Says where the pieces of a scene go. `put(piece, x, y, colour)`; without a piece it is a plain field, `put(null, x, y, colour, wide, high)`. `first`: the white edges, which lie below everything else. */
function writer(put, first, beat, by) {
  const at = (column, row) => [round(FROM[0] + column * W) + by, round(FROM[1] + row * H)], own = (c) => pens(c)[first ? 0 : 1];
  return {
    text(lines, column, row, colour) {
      (Array.isArray(lines) ? lines : [lines]).forEach((all, k) => [...all].forEach((one, i) => { if (one === " ") return; const [x, y] = at(column + i, row + k);
        put(piece(`${one} ${first}`, ...BOX, (c) => { c.translate(...AIR); const path = FILLS[one] ?? SHAPES[one] ?? line(...LINES[one]); if (FILLS[one]) own(c).fill(WHITE, path); else own(c).line(WHITE, 4.6, path); }), x - AIR[0], y - AIR[1], first ? WHITE : colour ?? COLOURS[one] ?? INK); }));
    },
    /** `what`: one of the faces on the glasses, or of MORE. Its middle is at (column, row). */
    face(what, column, row, size = 1, turn = beat) { const [x, y] = at(column, row), w = Math.ceil(96 * size), h = Math.ceil(52 * size);
      put(piece(`${what} ${size} ${turn} ${first}`, 2 * w, 2 * h, (c) => { c.translate(w, h); c.scale(size, size); (MORE[what] ?? FACES[named(what)].draw)(own(c), turn); }), x - w, y - h, WHITE); },
    /** Half of the pearls have a face of their own. `look`: "smile", "sleep" or nothing; `big`: how much larger than usual. */
    pearl(column, row, look, big = 1) { const [x, y] = at(column, row); put(piece(`pearl ${look} ${big} ${first}`, 36, 36, (c) => { c.translate(18, 18);
      const pen = own(c), r = 10.4 * big; pen.fill(PEARL, disc(0, 0, r)); if (first) return;
      pen.fill("rgba(255,255,255,.75)", disc(-r * 0.4, -r * 0.46, r * 0.17)); if (!look) return;
      for (const side of [-1, 1]) { if (look === "sleep") pen.line(CREAM, 1.3, line([side * r * 0.2, r * 0.08], [side * r * 0.56, r * 0.08])); else pen.fill(CREAM, disc(side * r * 0.38, r * 0.02, r * 0.15)); pen.fill("rgba(255,150,190,.95)", disc(side * r * 0.62, r * 0.36, r * 0.15)); }
      pen.line(CREAM, 1.3, (k) => { k.moveTo(-r * 0.18, r * 0.32); k.quadraticCurveTo(0, r * 0.52, r * 0.18, r * 0.32); });
    }), x - 18, y - 18, WHITE); },
    /** A soft colour below everything. Corners in characters. */
    wash(colour, corners) { if (!first) return;
      const spots = corners.map(([x, y]) => [FROM[0] + x * W, FROM[1] + y * H]), xs = spots.map(([x]) => x), ys = spots.map(([, y]) => y), left = floor(min(...xs)), top = floor(min(...ys)), right = Math.ceil(max(...xs)), low = Math.ceil(max(...ys));
      if (spots.length === 4 && spots.every(([x, y], i) => { const [a, b] = spots[(i + 1) % 4]; return x === a || y === b; })) { put(null, left + by, top, colour, right - left, low - top); return; }
      const path = spots.map(([x, y]) => [Math.round((x - left) * 4) / 4, Math.round((y - top) * 4) / 4]);
      put(piece(`wash ${path.join(" ")}`, right - left, low - top, (c) => { c.fillStyle = WHITE; c.beginPath(); path.forEach(([x, y], i) => c[i ? "lineTo" : "moveTo"](x, y)); c.closePath(); c.fill(); }), left + by, top, colour); },
  };
}

const row = (n, from, to, y) => Array.from({ length: n }, (_, i) => [from + ((to - from) * i) / max(1, n - 1), y]);
const smiles = (i) => (i % 3 === 1 ? "smile" : null);
/** Small lights that go on and off. */
const twinkle = (p, spots, t) => spots.forEach(([x, y, one], i) => { const on = floor(t * 1.6 + i * 1.37) % 3; if (on) p.text(on === 1 ? one : ".", x, y, on === 1 && one !== "." ? undefined : WHITE); });

const LID = ".-----------.", BOWL = ["|           |", " \\         / ", "  \\_______/  "];
const HEAP = [...row(7, 17.2, 23.8, 4.5), ...row(8, 16.7, 24.3, 3.88), ...row(9, 16, 25, 3.26)], EVERY = 0.17, FALL = 0.5;
const CUP = [".-----   -----.", " \\           / ", "  \\_________/  "];
const GULP = 0.62, SIPS = [...row(3, 24, 26.1, 3.5), ...row(3, 30.9, 33, 3.5)], REST = row(8, 24.4, 32.6, 4.45);
const ENGINE = ["  .-------._ ", " |         | ", "<|_________|-"], WAGON = ["\\       /", "-\\_____/-"];
const HOUSE = ["   _______   ", "  /^^^^^^^\\  ", " /_________\\ ", "  |  | |  |  ", "  |__|_|__|  "];

export const SCENES = [
  { id: "rain", sec: 7.6, draw(p, { t, beat }) { // pearls rain into a big cup, and two friends cheer; then the lid pops on
    const landed = HEAP.map((_, i) => (t - 0.3 - i * EVERY) / FALL), full = t > 0.7 + HEAP.length * EVERY + FALL, glad = landed.some((u) => u > 1 && u < 1.25), hop = (on) => (glad || full ? 0.2 * on : 0);
    p.wash(MILK, [[14.8, 2.4], [26.2, 2.4], [26, 3.1], [24, 4.9], [17, 4.9], [15, 3.1]]);
    HEAP.forEach(([x, y], i) => { const u = landed[i]; if (u > 0) p.pearl(x, u < 1 ? round((-0.8 + (y + 0.8) * u * u) * 4) / 4 : y - (u < 1.35 ? 0.14 : 0), smiles(i)); });
    p.text("~".repeat(9), 16 + 0.3 * beat, 1.95, "#f2467f"); p.text(BOWL, 14, 2); if (full) { const drop = t < 4.75 + 0.25 ? 0.4 : 0; p.text(LID, 14, 1.2 - drop); p.text(["//", "/"], 21, -0.35 - drop, SKY); } else p.text(".           .", 14, 1.05);
    p.face(full ? "love" : "cheer", 5.6, 2.75 - hop(beat), 1.24); p.face(full ? "wings" : "laugh", 35.4, 2.75 - hop(1 - beat), 1.24);
    if (full) for (const [x, k] of [[11.4, 0], [28.6, 0.5], [12.4, 0.8]]) { const up = (t * 0.7 + k) % 1; p.text("♡", x, 1.6 - round(up * 8) / 4); }
    else twinkle(p, [[11.4, 0, "*"], [28.6, 0, "+"], [12, 3.6, "+"], [28, 3.4, "*"]], t);
  } },
  { id: "sip", sec: 7, draw(p, { t, beat }) { // one after the other through the straw
    const gone = clamp(floor((t - 0.5) / GULP), 0, SIPS.length), done = t > 0.5 + (SIPS.length + 1.9) * GULP, level = 2.95 + 0.6 * (gone / SIPS.length), edge = (level - 2.6) * 0.72;
    p.wash("#ffe1a6", [[22.7 + edge, level], [34.3 - edge, level], [32.6, 4.9], [24.4, 4.9]]);
    REST.forEach(([x, y], i) => p.pearl(x, y, smiles(i))); SIPS.slice(gone).forEach(([x, y], i) => p.pearl(x, y, smiles(i + gone + 1)));
    p.text(CUP, 21, 2.1); p.text("=".repeat(18), 10, 1.22, "#f2467f"); p.text("_", 28, 0.47, "#f2467f"); p.text(["  |", "| |", "| |"], 27, 1.3, "#f2467f");
    let gulps = false; SIPS.forEach((_, i) => { const u = (t - 0.5 - i * GULP) / (GULP * 2.4); if (u > 0 && u < 1) { const way = u * 19.6, x = way < 2.2 ? 28.5 : 28.5 - (way - 2.2); p.pearl(round(x * 2) / 2, way < 2.2 ? 3.9 - way : 1.72, "smile", 0.84); } if (u > 0.94 && u < 1.2) gulps = true; });
    p.face(done ? "love" : gulps ? "giggle" : "sip", 5.6, 1.72 + (gulps ? 0.12 : 0), 1.28);
    SIPS.forEach((_, i) => { const u = (t - 0.5 - (i + 2.4) * GULP) / 1.3; if (u > 0 && u < 1 && !done) p.text("♡", 1 + ((i * 5) % 11), 3.9 - round(u * 4) / 4); });
    if (done) [[13, 0], [16, 1], [19, 0], [0.4, 1]].forEach(([x, k]) => p.text("♡", x, 3 + (beat === k ? 0.3 : -0.1))); twinkle(p, [[37.6, 0.3, "*"], [38, 3, "+"], [17, 3.4, "."], [33, 0.6, "+"]], t);
  } },
  { id: "train", sec: 10, draw(p, { t, beat }) { // the pearl express: choo choo
    const x = round((36 - 8.6 * max(0, t)) * 2) / 2, puff = floor(max(0, t) * 4), wheel = (at) => p.text(beat ? "O" : "o", at, 3.98 - (beat ? 0 : 0.1));
    p.text("_".repeat(WIDE + 6), -3, 4.1, "#7a62dc"); twinkle(p, [[2, 0.2, "*"], [12, 1.1, "+"], [22, 0, "★"], [31, 1, "*"], [39, 0.2, "+"]], t);
    for (let j = 0; j < 3; j++) { const age = (puff % 2) / 2 + j; p.text(j ? "( )" : "()", x + 4.4 + age * 3.4, -0.1 - 0.12 * age, "#7a62dc"); }
    p.wash("#c9f0e0", [[x + 1.5, 1.7], [x + 11.5, 1.7], [x + 11.5, 3.9], [x + 1.5, 3.9]]); p.text("\\_/", x + 2.4, 0.42); p.text(ENGINE, x, 1.02); p.face("laugh", x + 6.5, 2.72, 0.92); for (const at of [2, 6, 10]) wheel(x + at);
    for (let i = 0; i < 3; i++) { const from = x + 13 + i * 10, rides = i === 2, bump = (puff + i) % 3 ? 0 : 0.12; if (rides) p.face(t > 6 ? "cheer" : "glad", from + 4.5, 1.5 - 0.12 * beat, 1);
      p.wash("#ffe6ef", [[from + 0.8, 2.5], [from + 8.2, 2.5], [from + 6.8, 3.95], [from + 2.2, 3.95]]);
      [...(rides ? [] : [...row(4, from + 3, from + 6, 1.98 - bump), ...row(5, from + 2.5, from + 6.5, 2.56 - bump / 2)]), ...row(4, from + 3, from + 6, 3.14)].forEach(([a, b], k) => p.pearl(a, b, smiles(k + i), 0.98));
      p.text(WAGON, from, 2.02); wheel(from + 1.6); wheel(from + 6.4); }
  } },
  { id: "night", sec: 7, draw(p, { t }) { // everybody is asleep, on a bed of pearls
    p.wash("rgba(92,76,190,.62)", [[-3, -1.2], [WIDE + 3, -1.2], [WIDE + 3, HIGH + 1.4], [-3, HIGH + 1.4]]);
    p.text("☾", 1.6, 0.6); twinkle(p, [[6, 0, "*"], [5.4, 2.6, "+"], [25, 0.1, "★"], [23.6, 1.8, "."], [26.6, 3, "*"], [40, 0.2, "*"], [2, 3.4, "."], [39.6, 2.2, "+"]], t);
    const breath = round(sin(t * 2) * 2) / 40; [...row(13, 8, 22.4, 4.5), ...row(12, 8.6, 21.8, 3.9)].forEach(([x, y], i) => p.pearl(x, y - (i > 12 ? breath : 0), i % 2 ? "sleep" : null, 1.1));
    p.face("sleepy", 14.8, 2.1 - breath * 2, 1.24); p.wash("#ffe9b8", [[30.4, 3.1], [37.6, 3.1], [37.6, 4.9], [30.4, 4.9]]); p.text(HOUSE, 27.6, 0); const up = (t * 0.5) % 1; p.text("♡", 32 + 2.4 * up, -0.1 - 0.7 * up);
  } },
];
export const ROUND = SCENES.reduce((all, { sec }) => all + sec, 0);

/** What there is to see at a time: one scene, or two while the next one slides in from the right. */
export function onSign(time) {
  let t = ((time % ROUND) + ROUND) % ROUND, i = 0; while (t >= SCENES[i].sec) t -= SCENES[i++].sec;
  const left = SCENES[i].sec - t, by = left < SLIDE ? soft(1 - left / SLIDE) : 0, now = [{ scene: SCENES[i], t, by: -by }];
  if (by) now.push({ scene: SCENES[(i + 1) % SCENES.length], t: -left, by: 1 - by }); return now;
}
/** Which picture it is: a new number, a new picture. While one scene slides to the next there are more of them, so that it glides. */
export const pictureAt = (time) => (onSign(time).length > 1 ? floor(time * 24) + 0.5 : floor(time * TICKS));
/** The pieces of a picture, those below first: see writer for `put`. */
export function laySign(time, put) {
  const hop = (s) => floor(s * TICKS + 1e-6) / TICKS, beat = floor(hop(time) * 2.6) % 2;
  for (const { scene, t, by } of onSign(time)) for (const first of [true, false]) scene.draw(writer(put, first, beat, round(by * SIGN_DOTS[0])), { t: hop(t), beat });
}

const SHEET = 1024, GAP = 2;
let sheet = null;
/** Where everything is on the sheet: { wide, high, spots: Map(piece -> [x, y]), most }. `most`: pieces in the fullest picture. The first few dots are plain white. */
export function signSheet() {
  if (sheet) return sheet; let most = 0; // looks through all the stories, in both beats, as they come later in another one
  for (const scene of SCENES) for (let k = -Math.ceil(SLIDE * TICKS); k <= scene.sec * TICKS; k++) for (const beat of [0, 1]) { let n = 0; for (const first of [true, false]) scene.draw(writer(() => { n++; }, first, beat, 0), { t: k / TICKS, beat }); most = max(most, n); }
  const spots = new Map(); let x = 4 + GAP, y = 0, high = 4;
  for (const one of [...pieces.values()].sort((a, b) => b.high - a.high)) { if (x + one.wide > SHEET) { x = 0; y += high + GAP; high = 0; } spots.set(one, [x, y]); x += one.wide + GAP; high = max(high, one.high); }
  return (sheet = { wide: SHEET, high: 4 * Math.ceil((y + high) / 4), spots, most: most * 2 }); // two scenes while one slides to the next
}
export function paintSheet(c) {
  c.fillStyle = WHITE; c.fillRect(0, 0, 4, 4);
  for (const [{ wide, high, draw }, [x, y]] of signSheet().spots) { c.save(); c.beginPath(); c.rect(x, y, wide, high); c.clip(); c.translate(x, y); draw(c); c.restore(); }
}
