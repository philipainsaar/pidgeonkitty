/**
 * What the snowboard game says while riding ("AIR COMBO ×2  360  +1 QUEUED", "ROCK COLLISION!  −300 PTS"), told in pictures.
 * Only words in, names from snow360Pictures.js out; the game itself knows nothing of this. Shown by Snow360TrickOverlay.jsx.
 */
export const TRICK_PICTURES = {
  "CORK 720": "cork", "INDY GRAB": "indy", "TAIL GRAB": "tail", "NOSE GRAB": "nose", FRONTFLIP: "frontflip", BACKFLIP: "backflip", METHOD: "method",
  1080: "turn1080", 720: "turn720", 360: "turn360", 180: "turn180", OLLIE: "ollie",
};
/** The most stars under a trick: the game multiplies by at most five too. So many tricks before it still show. */
export const MOST_STARS = 5, MOST_BEFORE = 4;
const LIVES = 3, NAMES = new RegExp(`\\b(?:${Object.keys(TRICK_PICTURES).sort((a, b) => b.length - a.length).join("|")})\\b`);
const trickIn = (text) => TRICK_PICTURES[NAMES.exec(text)?.[0]]; // the first one named: "720 READY • … TAP OLLIE" is about the 720

/** First what fits counts. `icon` is the big picture, `row` the small ones above it. */
const SAYS = [
  [/STAR STREAK|POWER AHEAD/, () => ({ row: ["look"], icon: ["icecream"] })],
  [/ICE-CREAM SHIELD/, () => ({ row: ["icecream"], icon: ["shield"] })],
  [/SKY STAR SURF/, () => ({ row: ["star", "star", "star"], icon: ["cloud"] })],
  [/ICE-CREAM SKY SURF/, () => ({ row: ["cloud", "cloud"], icon: ["icecream"] })],
  [/ICE-CREAM MAGNET/, () => ({ row: ["icecream"], icon: ["magnet"] })],
  [/ICE-CREAM POWER/, () => ({ row: ["sparkle", "rainbow", "sparkle"], icon: ["icecream"] })],
  [/ICE-CREAM (.+)!/, (text) => ({ row: ["icecream"], icon: [trickIn(text) ?? "sparkle"] })],
  [/SHATTER/, () => ({ row: ["rock"], icon: ["crash"] })],
  [/MISSED STAR/, () => ({ row: ["star"], icon: ["missed"] })],
  [/MAGNET \+/, () => ({ row: ["magnet"], icon: ["star"] })],
  [/TOKEN \+/, () => ({ row: [], icon: ["star"] })],
  [/ROCK COLLISION/, () => ({ row: ["rock", "crash"], icon: ["dizzy"] })],
  [/COLLISION|WIPEOUT/, () => ({ row: ["crash"], icon: ["dizzy"] })],
  [/SKETCHY/, () => ({ row: [], icon: ["wobble"] })],
  [/RUN FOR YOUR BOARD|RUNNING BACK/, () => ({ row: [], icon: ["steps", "steps", "board"] })],
  [/GETTING UP|RIDER DOWN/, () => ({ row: [], icon: ["up"] })],
  [/HOP ON|REMOUNTING/, () => ({ row: [], icon: ["board"] })],
  [/SUPER AIR/, () => ({ row: ["rainbow", "sparkle"], icon: ["rocket"] })],
  [/RAMP BIG AIR/, () => ({ row: [], icon: ["rocket"] })],
  [/RAMP TAKEOFF/, () => ({ row: [], icon: ["ramp"] })],
  [/LOOK AHEAD/, () => ({ row: [], icon: ["look"] })],
  [/CHARGED OLLIE/, () => ({ row: ["sparkle"], icon: ["ollie"] })],
  [/READY|QUEUED/, (text) => ({ row: ["soon"], icon: [trickIn(text) ?? "sparkle"] })],
];
const AIR = /^AIR COMBO ×(\d+)\s+(.+?)(?:\s+\+(\d+) QUEUED)?$/;

/** `track` remembers the tricks of one jump: pass the same object each time, {} at the start. */
export function slopePictures({ trick = "", power = 0, shield = 0, peak = null, combo = 0 }, track) {
  track.names ??= []; track.count ??= 0; let shown = null, stars = combo > 1 ? combo : 0, waiting = 0, lives = null;
  const air = AIR.exec(trick);
  if (air) {
    const count = Number(air[1]), now = TRICK_PICTURES[air[2].trim()]; waiting = Math.min(3, Number(air[3] ?? 0));
    if (count < track.count || track.landed) { track.names = []; track.count = 0; } track.landed = false;
    if (now && (count > track.count || !track.names.length)) track.names.push(now); track.count = count; // "READY": the last one stays
    shown = track.names.length ? { row: track.names.slice(0, -1).slice(-MOST_BEFORE), icon: [track.names.at(-1)] } : { row: [], icon: [now ?? "cloud"] };
  } else if (/^CLEAN \d/.test(trick)) { shown = { row: track.names.slice(-MOST_BEFORE), icon: ["landed"] }; stars = Math.max(1, stars); track.landed = true; }
  else {
    track.names = []; track.count = 0;
    if (trick) { shown = (SAYS.find(([words]) => words.test(trick)) ?? [null, (text) => ({ row: [], icon: [trickIn(text) ?? "sparkle"] })])[1](trick);
      const times = /POINTS ×(\d+)/.exec(trick), left = /(\d+) LIVES LEFT/.exec(trick); if (times) stars = Number(times[1]); if (left) lives = Array.from({ length: LIVES }, (_, i) => (i < Number(left[1]) ? "heart" : "heartGone")); }
  }
  // Ice cream and its shield run out: a line that gets shorter.
  const left = power || shield, kind = power ? "icecream" : shield ? "shield" : null; if (kind !== track.kind) { track.kind = kind; track.most = 0; } track.most = Math.max(track.most ?? 0, left);
  return { bar: kind && { name: kind, share: Math.ceil((20 * left) / track.most) / 20 }, row: shown?.row ?? [], icon: shown?.icon ?? [], waiting, lives,
    stars: Math.min(MOST_STARS, stars), more: stars > MOST_STARS, clouds: peak === null ? 0 : Math.min(5, 1 + Math.floor(peak / 2)) };
}

/** Reads the lines of the game: the notices under each other, each with its own words. */
export function readNotices(lines) {
  const all = { trick: "" };
  for (const { text, trick } of lines) {
    if (trick) { all.trick = text.trim(); continue; }
    const power = /ICE-CREAM POWER ([\d.]+)s/.exec(text), shield = /ICE-CREAM SHIELD ([\d.]+)s/.exec(text), peak = /PEAK ([\d.]+)m/.exec(text), combo = /^COMBO ×(\d+)/.exec(text.trim());
    if (power) all.power = Number(power[1]); if (shield) all.shield = Number(shield[1]); if (peak) all.peak = Number(peak[1]); if (combo) all.combo = Number(combo[1]);
  }
  return all;
}
