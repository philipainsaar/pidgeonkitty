/**
 * The sounds of the snow meadow, all made here (Web Audio), nothing to load: paw steps, splashes, toys, small voices, wind, and a music box.
 *
 *   const sounds = createMeadowSounds();      silent until the first wake(), which has to come from a tap or a key
 *   sounds.play("step", { on: "snow" })       one sound; see PLAYS
 *   sounds.follow(dt, { glide, slide, roll, sledge, water, ice, night })    what goes on: each from 0 to 1. At night the music box plays softer and lower
 *   sounds.on = false                         everything off (and it stops working for it)
 *
 * Phones and tablets make the same sounds with half the work, and a little ahead: a vivo (Snapdragon 4 Gen 2) needed 30 of 100 parts of a
 * processor only for the sounds, and the browser kept 4 milliseconds in reserve, so while it was drawing there were 60 gaps a second: crackling.
 */
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), any = (a, b) => a + Math.random() * (b - a);
const hertz = (note) => 440 * 2 ** ((note - 69) / 12);
const VOLUME = 1, MUSIC = 0.5;
/** How loud each sound is beside the others; measured, not guessed: steps lie near the music, a splash or a boing well above it. */
const LEVELS = { step: 5.4, grip: 5, heave: 4, tumble: 2.6, splash: 4.4, jump: 4, flip: 1.7, creak: 5, rope: 5, slide: 5, skate: 3.4, pirouette: 1.6, freeze: 1.6, pick: 4, put: 3.6, land: 2.8, boing: 2.6, plop: 2.7, ripple: 4, hop: 3, hello: 2, love: 1.8, give: 1.3, open: 1.4, party: 1.2, bell: 1.3, slurp: 3.6, bite: 3.4, yum: 1.9, star: 1.4, clap: 6.4, dance: 1.1, along: 1.8, glad: 1.7, five: 4.6, hug: 1.2, winds: 1.5, whirl: 1.5, fly: 2, catch: 1.5, rapids: 3, whee: 1.9, slosh: 4, plunge: 5, bubble: 2.2, pop: 2.6, pat: 3, stack: 2.6, deco: 1.9, awake: 1.4, coo: 2, puff: 3, curtain: 3.4, tada: 1.5, wears: 1.8, trick: 1.7, dive: 4.2, surface: 3.6, leap: 3, dolphin: 4.6, swoop: 2.4, blub: 2.6, pearl: 1.5, kick: 3.4, throw: 1.9, toss: 3, bounce: 3, ping: 1.7, bonk: 3, rim: 1.6, net: 3.2, swish: 3.4, goal: 1.6, hoop: 1.6, caught: 3, dribble: 3, pock: 2.8, takes: 3, tick: 3, vacuum: 2, gulp: 2, spit: 2.4, rally: 1.5 };

/** A lullaby in three-four time, a bar a line: chord (lowest note first), then the melody [beat, note, how long]. */
const C = [48, 55, 64], Em = [52, 59, 67], F = [53, 60, 69], G = [55, 62, 71], Am = [57, 64, 72], Dm = [50, 57, 65];
export const SONG = [
  [C, [[0, 76, 1], [1, 79, 1], [2, 84, 1]]], [Em, [[0, 83, 2], [2, 79, 1]]], [F, [[0, 81, 1], [1, 84, 1], [2, 88, 1]]], [G, [[0, 86, 3]]],
  [F, [[0, 84, 1], [1, 81, 1], [2, 77, 1]]], [C, [[0, 79, 2], [2, 76, 1]]], [Dm, [[0, 77, 1], [1, 81, 1], [2, 79, 1]]], [G, [[0, 74, 3]]],
  [C, [[0, 76, 1], [1, 79, 1], [2, 84, 1]]], [G, [[0, 86, 2], [2, 83, 1]]], [Am, [[0, 84, 1], [1, 88, 1], [2, 93, 1]]], [Em, [[0, 91, 2], [2, 88, 1]]],
  [F, [[0, 89, 1], [1, 88, 1], [2, 84, 1]]], [G, [[0, 86, 2], [2, 79, 1]]], [F, [[0, 81, 1.5], [1.5, 83, 1.5]]], [C, [[0, 84, 3]]],
  [Am, []], [F, [[1, 81, 1], [2, 84, 1]]], [C, []], [G, [[1, 79, 1], [2, 83, 1]]],
];
const BEAT = 60 / 88;
/** What they dance to: ten beats in five seconds, like the dance itself. [beat, note] low, then the melody [beat, note, how long]. */
export const DANCE = { beats: 10, long: 5, low: [[0, 48], [1, 55], [2, 53], [3, 60], [4, 55], [5, 59], [6, 57], [7, 52], [8, 55], [9, 48]],
  tune: [[0, 79, 0.5], [0.5, 76, 0.5], [1, 79, 1], [2, 81, 0.5], [2.5, 77, 0.5], [3, 81, 1], [4, 83, 0.5], [4.5, 86, 0.5], [5, 91, 1], [6, 88, 0.5], [6.5, 84, 0.5], [7, 88, 0.5], [7.5, 84, 0.5], [8, 86, 0.5], [8.5, 83, 0.5], [9, 84, 1]] };
/** How high the small voices are. */
export const VOICES = { "alien-cat": 1.12, "alien-bear": 0.82, "alien-penguin": 1.2, "alien-koala": 1, "alien-kangaroo": 1.06, "alien-tiger": 0.9, "alien-lamb": 1.25 };
/** Whose voice quivers, like a little "baa". */
const BLEATS = new Set(["alien-lamb"]);
/**
 * A paw that climbs reaches on in the way the friend goes (`way`: 1 up, -1 down), takes hold, and is left behind. True once each time it takes hold.
 * `up`: how high it is above the friend's feet; `paw` is kept from picture to picture.
 */
export function takesHold(paw, up, way) {
  const on = (up - (paw.was ?? up)) * way; paw.was = up;
  if (on > 0) { paw.reach = (paw.reach ?? 0) + on; paw.back = 0; } else paw.back = (paw.back ?? 0) - on;
  if (paw.back < 0.012 || !(paw.reach > 0.05)) return false;
  paw.reach = 0; return true;
}
/** The same tune, quickly going up and down a little; its last note stays a moment. */
export function quivers(tune, much = 0.075, beat = 0.052) {
  const [from] = tune[0], to = tune.at(-1)[0] + 0.16, points = [];
  for (let k = 0, when = from; when < to; when = from + ++k * beat) {
    const next = tune.findIndex(([at]) => at > when), [a, high] = tune[(next < 0 ? tune.length : next) - 1], [b, higher] = next < 0 ? [a + 1, high] : tune[next];
    points.push([when, (high + ((higher - high) * (when - a)) / (b - a)) * (k ? 1 + (k % 2 ? much : -much) : 1)]);
  }
  return points;
}

/** For phones and tablets. ahead: seconds of sound in reserve (more would come too late after a tap); rate: samples a second; echo: seconds of the room, for one side; late: a sound starts so many seconds later, as several are made in one go, and one that starts in the past clicks */
const LIGHT = { ahead: 0.03, rate: 32000, echo: 1, late: 0.02 }, touches = () => typeof window !== "undefined" && Boolean(window.matchMedia?.("(pointer: coarse)").matches);
const STILL = 0.002, RESTS = 0.4, LOOKS = 0.05; // a wind so faint for so many seconds is not made at all; seconds from one look at the winds to the next

export function createMeadowSounds(context = null, light = touches()) {
  let ctx = context, on = true, main, plain, loud = 1, room, music, noise, winds = null, wool = null, wet = false, looked = 0, buses = {}, next = 0, bar = 0, last = {}, dark = 0;

  function build() {
    const Context = typeof window !== "undefined" && (window.AudioContext || window.webkitAudioContext);
    if (!ctx && !Context) return false;
    if (!ctx) try { ctx = light ? new Context({ latencyHint: LIGHT.ahead, sampleRate: LIGHT.rate }) : new Context(); } catch { ctx = new Context(); } // some know no other rate than their own
    const rate = ctx.sampleRate, same = light ? 48000 / rate : 1, limit = ctx.createDynamicsCompressor(); limit.threshold.value = -14; limit.ratio.value = 5; limit.attack.value = 0.004; limit.release.value = 0.2;
    main = ctx.createGain(); main.gain.value = VOLUME; wool = ctx.createBiquadFilter(); wool.type = "lowpass"; wool.frequency.value = 19000; wool.Q.value = 0.3; main.connect(wool).connect(limit).connect(ctx.destination); // under water everything is heard as through wool
    buses = Object.fromEntries(Object.entries(LEVELS).map(([kind, level]) => { const bus = ctx.createGain(); bus.gain.value = level; bus.connect(main); return [kind, bus]; }));
    noise = ctx.createBuffer(1, rate * 2, rate); const data = noise.getChannelData(0); for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) / Math.sqrt(same); // as loud at every pitch, whatever the rate
    // A soft room, like snow around: short, without bright echoes.
    const long = Math.floor(rate * 1.6), echo = ctx.createBuffer(light ? 1 : 2, light ? Math.floor(rate * LIGHT.echo) : long, rate);
    for (let side = 0; side < echo.numberOfChannels; side++) { const wave = echo.getChannelData(side); let low = 0; for (let i = 0; i < wave.length; i++) { const u = i / long, follows = 0.5 - 0.36 * u; low += (Math.random() * 2 - 1 - low) * (light ? 1 - (1 - follows) ** same : follows); wave[i] = low * (1 - u) ** 3.2; } }
    const hall = ctx.createConvolver(); hall.buffer = echo; room = ctx.createGain(); room.gain.value = 0.55; room.connect(hall).connect(main);
    music = ctx.createGain(); music.gain.value = MUSIC; music.connect(main); const far = ctx.createGain(); far.gain.value = 0.8; music.connect(far).connect(room);
    winds = Object.fromEntries([["air", 420, 0.5, 0.012], ["glide", 620, 0.9, 0.20], ["slide", 1500, 0.8, 0.12], ["roll", 330, 1.1, 0.36], ["sledge", 2300, 0.9, 0.07], ["water", 520, 1.4, 0.16], ["ice", 3400, 0.8, 0.05], ["rapids", 980, 0.55, 0.3], ["falls", 1500, 0.6, 0.075], ["deep", 210, 0.8, 0.5]].map(([name, pitch, width, much]) => {
      const source = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), gain = ctx.createGain(); source.buffer = noise; source.loop = true; source.playbackRate.value = 0.8 + 0.07 * name.length;
      filter.type = "bandpass"; filter.frequency.value = pitch; filter.Q.value = width; gain.gain.value = 0; source.connect(filter).connect(gain); source.start(); return [name, { filter, gain, pitch, much, now: 0, time: name.length, blows: false, faint: 0 }]; // it is only made while it blows
    }));
    next = ctx.currentTime + 1.2; bar = 0;
    return true;
  }

  // ---------------------------------------------------------------- what sounds are made of
  const shaped = (to, at, up, strong, down) => { const gain = ctx.createGain(); gain.gain.setValueAtTime(0.0001, at); gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, strong), at + up); gain.gain.exponentialRampToValueAtTime(0.0001, at + up + down); gain.connect(to); return gain; };
  /** A tone that glides through `pitches` [seconds, hertz]. */
  function tone(at, pitches, { type = "sine", strong = 0.1, up = 0.008, down = 0.2, wet = 0.25, to = plain } = {}) {
    const source = ctx.createOscillator(), end = at + up + down + 0.03; source.type = type; source.frequency.setValueAtTime(pitches[0][1], at); for (const [when, pitch] of pitches.slice(1)) source.frequency.exponentialRampToValueAtTime(pitch, at + when);
    const gain = shaped(to, at, up, strong, down); if (wet) { const send = ctx.createGain(); send.gain.value = wet * loud; gain.connect(send).connect(room); }
    source.connect(gain); source.start(at); source.stop(end); return source;
  }
  /** A breath of noise around one pitch. */
  function breath(at, pitch, { to = null, width = 1, strong = 0.1, up = 0.006, down = 0.1, wet = 0.12, type = "bandpass" } = {}) {
    const source = ctx.createBufferSource(), filter = ctx.createBiquadFilter(); source.buffer = noise; filter.type = type; filter.Q.value = width; filter.frequency.setValueAtTime(pitch, at); if (to) filter.frequency.exponentialRampToValueAtTime(to, at + up + down);
    const gain = shaped(plain, at, up, strong, down); if (wet) { const send = ctx.createGain(); send.gain.value = wet * loud; gain.connect(send).connect(room); }
    source.connect(filter).connect(gain); source.start(at, any(0, 1.5)); source.stop(at + up + down + 0.03);
  }
  /** One tooth of the music box: a bright start, a round end. */
  function bell(at, note, { strong = 0.06, down = 1.6, wet = 0.5, to = plain } = {}) {
    const f = hertz(note); tone(at, [[0, f]], { strong, up: 0.004, down, wet, to }); tone(at, [[0, f * 3.01]], { strong: strong * 0.2, up: 0.003, down: down * 0.3, wet: 0, to }); tone(at, [[0, f * 5.4]], { strong: strong * 0.07, up: 0.002, down: down * 0.1, wet: 0, to });
  }
  /** A small voice: `tune` = [seconds, how high]. */
  function voice(at, who, tune, { strong = 0.075, long = 0.2 } = {}) {
    const k = VOICES[who] ?? 1, base = 560 * k; if (BLEATS.has(who)) tune = quivers(tune); tone(at, tune.map(([when, high]) => [when, base * high]), { type: "triangle", strong, up: 0.03, down: long, wet: 0.4 }); tone(at, tune.map(([when, high]) => [when, base * high * 2]), { strong: strong * 0.35, up: 0.03, down: long * 0.8, wet: 0.2 });
  }

  const PLAYS = {
    step(t, { on: under = "snow", strong = 1 }) {
      if (under === "water") { breath(t, any(500, 800), { to: 1300, strong: 0.15 * strong, up: 0.02, down: 0.13, width: 1.6 }); return; }
      if (under === "biscuit") { tone(t, [[0, any(210, 250)], [0.05, 130]], { strong: 0.05 * strong, down: 0.07 }); breath(t, 2400, { strong: 0.02 * strong, down: 0.03 }); return; }
      if (under === "jelly") { tone(t, [[0, any(150, 180)], [0.09, any(260, 310)]], { strong: 0.06 * strong, up: 0.015, down: 0.12 }); return; }
      if (under === "cloth") { tone(t, [[0, any(120, 145)], [0.06, 74]], { strong: 0.05 * strong, down: 0.07, wet: 0 }); breath(t, 700, { strong: 0.02 * strong, down: 0.05 }); return; }
      tone(t, [[0, any(120, 145)], [0.06, 70]], { strong: 0.055 * strong, down: 0.07, wet: 0 });                                                   // the soft paw
      for (let k = 0; k < 4; k++) breath(t + k * any(0.011, 0.02), any(1500, 3300), { strong: any(0.02, 0.045) * strong, up: 0.004, down: any(0.02, 0.045), width: 1.5, wet: 0.06 }); // and the snow that gives way
    },
    /** A soft paw takes hold of a wall: the higher up (0 to 1), the higher it sounds. Fast, it swishes on to the next hold. */
    grip(t, { on: under = "wood", strong = 1, high = 0, fast = false }) {
      const f = any(235, 262) * (1 + 0.7 * clamp(high)), rough = under === "biscuit" ? 2500 : under === "snow" ? 2000 : 1350;
      tone(t, [[0, f * 1.4], [0.045, f]], { strong: 0.05 * strong, up: 0.004, down: fast ? 0.07 : 0.1, wet: 0.2 }); breath(t + 0.006, rough * any(0.9, 1.15), { to: rough * 0.6, strong: 0.034 * strong, up: 0.01, down: 0.05, width: 1.2, wet: 0.08 });
      if (fast) breath(t + 0.06, 650, { to: 1700, strong: 0.016 * strong, up: 0.05, down: 0.06, width: 0.9 });
    },
    /** Up over the edge: a small "hup!", and plush that rubs on it. */
    heave(t, { who }) { voice(t, who, [[0, 0.92], [0.08, 1.4]], { long: 0.11, strong: 0.05 }); breath(t + 0.05, 1000, { to: 520, strong: 0.03, up: 0.08, down: 0.22, width: 0.9 }); },
    jump(t) { breath(t, 500, { to: 1500, strong: 0.045, up: 0.05, down: 0.16 }); tone(t, [[0, 230], [0.14, 420]], { strong: 0.035, up: 0.02, down: 0.14 }); },
    land(t, { strong = 1 }) { tone(t, [[0, 130], [0.1, 58]], { strong: 0.13 * strong, down: 0.13, wet: 0.1 }); breath(t, 1500, { to: 600, strong: 0.08 * strong, down: 0.17 }); },
    tumble(t, { who }) { // over it goes: a soft bump, snow, another bump, and a little hoop!
      breath(t, 600, { to: 1500, strong: 0.05, up: 0.09, down: 0.3, width: 0.8 }); for (const [late, f] of [[0.2, 120], [0.46, 96]]) { tone(t + late, [[0, f], [0.09, f * 0.55]], { strong: 0.1, up: 0.01, down: 0.13, wet: 0.08 }); breath(t + late, 1300, { to: 600, strong: 0.05, down: 0.14 }); }
      voice(t + 0.06, who, [[0, 0.95], [0.16, 1.45], [0.34, 1.2]], { long: 0.26, strong: 0.05 });
    },
    splash(t, { strong = 1 }) { breath(t, 2600, { to: 700, strong: 0.16 * strong, up: 0.012, down: 0.42, width: 0.7, wet: 0.3 }); for (let k = 0; k < 6; k++) { const f = any(420, 1100), at = t + 0.05 + any(0, 0.36); tone(at, [[0, f], [0.06, f * any(1.4, 1.9)]], { strong: any(0.02, 0.045) * strong, down: 0.08 }); } },
    ripple(t) { const f = any(480, 620); tone(t, [[0, f], [0.08, f * 1.6]], { strong: 0.045, down: 0.1 }); breath(t, 900, { to: 1500, strong: 0.03, up: 0.05, down: 0.2 }); },
    plop(t) { tone(t, [[0, 250], [0.05, 190], [0.13, 520]], { strong: 0.13, up: 0.012, down: 0.17, wet: 0.3 }); breath(t, 700, { strong: 0.03, down: 0.08 }); },
    dive(t) { breath(t, 1900, { to: 380, strong: 0.13, up: 0.012, down: 0.45, width: 0.7, wet: 0.3 }); tone(t + 0.05, [[0, 210], [0.2, 92]], { strong: 0.08, down: 0.26 }); for (let k = 0; k < 9; k++) { const f = any(260, 620); tone(t + 0.14 + k * any(0.05, 0.08), [[0, f], [0.06, f * any(1.4, 1.9)]], { strong: any(0.025, 0.05), up: 0.008, down: 0.08, wet: 0.35 }); } },
    surface(t, { who }) { breath(t, 900, { to: 2600, strong: 0.12, up: 0.02, down: 0.36, width: 0.7, wet: 0.25 }); for (let k = 0; k < 8; k++) { const f = any(600, 1500); tone(t + 0.1 + any(0, 0.5), [[0, f], [0.04, f * 1.5]], { strong: any(0.014, 0.03), down: 0.06 }); } voice(t + 0.12, who, [[0, 1.05], [0.12, 1.5], [0.32, 1.3]], { long: 0.3, strong: 0.05 }); },
    leap(t, { who }) { breath(t, 800, { to: 3000, strong: 0.13, up: 0.03, down: 0.5, width: 0.7, wet: 0.3 }); voice(t + 0.08, who, [[0, 1.1], [0.2, 1.75], [0.55, 1.5]], { long: 0.5, strong: 0.055 }); [76, 79, 84, 88].forEach((note, k) => bell(t + 0.05 + k * 0.07, note, { strong: 0.026, down: 0.7 })); },
    dolphin(t) { breath(t, 2800, { to: 480, strong: 0.18, up: 0.01, down: 0.6, width: 0.6, wet: 0.35 }); tone(t, [[0, 170], [0.16, 60]], { strong: 0.12, down: 0.22, wet: 0.2 }); for (let k = 0; k < 12; k++) { const f = any(300, 900); tone(t + 0.1 + any(0, 0.7), [[0, f], [0.06, f * any(1.4, 1.9)]], { strong: any(0.018, 0.04), down: 0.09 }); } },
    swoop(t, { who }) { breath(t, 520, { to: 1700, strong: 0.06, up: 0.06, down: 0.26 }); voice(t + 0.03, who, [[0, 1.1], [0.14, 1.6]], { long: 0.18, strong: 0.05 }); },
    blub(t, { strong = 1 }) { for (let k = 0; k < 5; k++) { const f = any(240, 380) + 40 * k; tone(t + k * any(0.06, 0.1), [[0, f], [0.07, f * any(1.5, 1.9)]], { strong: any(0.03, 0.055) * strong, up: 0.01, down: 0.09, wet: 0.3 }); } },
    pearl(t) { [84, 88, 91, 95, 100].forEach((note, k) => bell(t + k * 0.09, note, { strong: 0.045, down: 1.6 })); },
    // Playing ball
    kick(t) { tone(t, [[0, 190], [0.07, 74]], { strong: 0.2, up: 0.002, down: 0.13, wet: 0.12 }); breath(t, 1500, { to: 420, strong: 0.1, up: 0.002, down: 0.08, width: 0.8 }); breath(t + 0.03, 700, { to: 1900, strong: 0.04, up: 0.05, down: 0.26 }); },
    throw(t, { who }) { voice(t, who, [[0, 1], [0.12, 1.5]], { long: 0.16, strong: 0.05 }); },
    toss(t) { breath(t, 480, { to: 1700, strong: 0.06, up: 0.07, down: 0.32, width: 0.8, wet: 0.2 }); },
    bounce(t, { strong = 1 }) { tone(t, [[0, 165], [0.07, 82]], { strong: 0.13 * strong, up: 0.003, down: 0.12, wet: 0.1 }); breath(t, 1300, { to: 600, strong: 0.045 * strong, up: 0.004, down: 0.08 }); },
    ping(t) { for (const [k, f] of [[1, 640], [0.5, 1710], [0.28, 3050]]) tone(t, [[0, f]], { strong: 0.1 * k, up: 0.002, down: 0.5 * k + 0.12, wet: 0.45 }); tone(t, [[0, 240], [0.05, 130]], { strong: 0.08, up: 0.002, down: 0.07 }); }, // off the post
    bonk(t) { tone(t, [[0, 230], [0.09, 330], [0.2, 250]], { type: "triangle", strong: 0.12, up: 0.004, down: 0.2, wet: 0.2 }); bell(t + 0.02, 81, { strong: 0.02, down: 0.4 }); },                                // off the soft heart
    rim(t, { strong = 1 }) { tone(t, [[0, any(560, 620)]], { strong: 0.06 * strong, up: 0.003, down: 0.16, wet: 0.3 }); tone(t, [[0, 180], [0.04, 120]], { strong: 0.05 * strong, up: 0.003, down: 0.06 }); },
    net(t) { breath(t, 2600, { to: 900, strong: 0.12, up: 0.012, down: 0.26, width: 0.7, wet: 0.2 }); for (let k = 0; k < 4; k++) breath(t + 0.05 + k * 0.05, any(2500, 4200), { strong: 0.03, up: 0.01, down: 0.06 }); },
    swish(t) { breath(t, 1800, { to: 5200, strong: 0.12, up: 0.05, down: 0.22, width: 0.8, wet: 0.25 }); breath(t + 0.16, 4200, { to: 1700, strong: 0.06, up: 0.02, down: 0.16, width: 0.9 }); },
    goal(t, { who }) { [72, 76, 79, 84, 88, 91].forEach((note, k) => bell(t + 0.04 + k * 0.075, note, { strong: 0.05, down: 1.1 })); [60, 64, 67].forEach((note) => tone(t + 0.42, [[0, hertz(note)]], { type: "triangle", strong: 0.04, up: 0.02, down: 0.6, wet: 0.4 })); voice(t + 0.12, who, [[0, 1.1], [0.14, 1.7], [0.45, 1.85], [0.7, 1.4]], { long: 0.7, strong: 0.06 }); },
    hoop(t, { who }) { [76, 79, 84, 88, 91, 96].forEach((note, k) => bell(t + 0.04 + k * 0.07, note, { strong: 0.045, down: 1.1 })); [60, 65, 69].forEach((note) => tone(t + 0.4, [[0, hertz(note)]], { type: "triangle", strong: 0.04, up: 0.02, down: 0.6, wet: 0.4 })); voice(t + 0.12, who, [[0, 1.2], [0.16, 1.6], [0.32, 1.3], [0.5, 1.8]], { long: 0.6, strong: 0.06 }); },
    dribble(t, { strong = 1 }) { tone(t, [[0, 150], [0.06, 88]], { strong: 0.12 * strong, up: 0.003, down: 0.1, wet: 0.1 }); breath(t, 900, { to: 380, strong: 0.05 * strong, up: 0.004, down: 0.08 }); },
    // Playing tennis: every stroke in a row sounds a little higher
    pock(t, { count = 1 }) { const up = 2 ** (Math.min(10, Math.max(0, count - 1)) / 12); tone(t, [[0, 520 * up], [0.03, 390 * up]], { type: "triangle", strong: 0.15, up: 0.002, down: 0.09, wet: 0.2 }); breath(t, 2600, { to: 1200, strong: 0.07, up: 0.002, down: 0.05 }); breath(t + 0.02, 700, { to: 2200, strong: 0.03, up: 0.04, down: 0.2 }); bell(t + 0.01, 76 + Math.min(10, Math.max(0, count - 1)), { strong: 0.022, down: 0.5 }); },
    // The cloud breathes the ball in, swallows it, and spits it out again
    vacuum(t) { breath(t, 420, { to: 2300, strong: 0.11, up: 0.3, down: 0.32, width: 1.5, wet: 0.2 }); breath(t + 0.05, 900, { to: 3600, strong: 0.035, up: 0.34, down: 0.2, width: 2.5 }); tone(t, [[0, 190], [0.34, 330], [0.58, 560]], { strong: 0.03, up: 0.2, down: 0.36, wet: 0.2 }); },
    gulp(t) { tone(t, [[0, 360], [0.07, 150], [0.15, 105]], { strong: 0.14, up: 0.006, down: 0.17, wet: 0.15 }); tone(t + 0.15, [[0, 170], [0.08, 300]], { strong: 0.05, up: 0.01, down: 0.1 }); },
    spit(t) { tone(t, [[0, 150], [0.045, 620], [0.16, 330]], { type: "triangle", strong: 0.13, up: 0.003, down: 0.17, wet: 0.2 }); breath(t, 2600, { to: 620, strong: 0.1, up: 0.003, down: 0.16, width: 0.8, wet: 0.2 }); },
    tick(t, { strong = 1 }) { tone(t, [[0, 420], [0.03, 250]], { strong: 0.09 * strong, up: 0.002, down: 0.06, wet: 0.1 }); breath(t, 1700, { strong: 0.03 * strong, up: 0.003, down: 0.05 }); },
    takes(t) { breath(t, 700, { to: 2000, strong: 0.04, up: 0.06, down: 0.2 }); [79, 84].forEach((note, k) => bell(t + 0.12 + k * 0.08, note, { strong: 0.03, down: 0.6 })); },
    rally(t, { who }) { [72, 76, 79, 84, 88].forEach((note, k) => bell(t + 0.05 + k * 0.07, note, { strong: 0.045, down: 1 })); voice(t + 0.1, who, [[0, 1.2], [0.14, 1.75], [0.32, 1.5]], { long: 0.4, strong: 0.05 }); },
    caught(t) { tone(t, [[0, 190], [0.05, 130]], { strong: 0.07, up: 0.004, down: 0.07, wet: 0.05 }); breath(t, 900, { strong: 0.03, down: 0.05 }); },
    boing(t, { strong = 1 }) { const up = 0.7 + 0.5 * strong; tone(t, [[0, 120], [0.07, 105], [0.3, 330 * up]], { type: "triangle", strong: 0.14, up: 0.012, down: 0.36, wet: 0.2 }); [0.10, 0.18, 0.26].forEach((at, k) => tone(t + at, [[0, (240 + 70 * k) * up], [0.05, (300 + 70 * k) * up]], { strong: 0.035, down: 0.07 })); },
    creak(t, { strong = 1 }) { const f = any(300, 330); for (let k = 0; k < 5; k++) tone(t + k * 0.032, [[0, f + k * 14], [0.02, f + k * 14 + 25]], { type: "triangle", strong: 0.013 * strong, up: 0.006, down: 0.026, wet: 0.3 }); },
    rope(t) { breath(t, 900, { to: 1400, strong: 0.035, up: 0.03, down: 0.1 }); tone(t, [[0, 180], [0.06, 240]], { strong: 0.03, down: 0.07 }); },
    slide(t) { breath(t, 700, { to: 2200, strong: 0.06, up: 0.1, down: 0.4 }); },
    pick(t) { tone(t, [[0, 300], [0.08, 470]], { strong: 0.05, up: 0.01, down: 0.1 }); breath(t, 1800, { strong: 0.02, down: 0.05 }); },
    put(t) { tone(t, [[0, 210], [0.07, 120]], { strong: 0.07, down: 0.09 }); breath(t, 1700, { strong: 0.035, down: 0.08 }); },
    give(t) { bell(t, 79); bell(t + 0.11, 84); },
    bell(t) { bell(t, 91, { strong: 0.05, down: 1.2 }); bell(t + 0.13, 96, { strong: 0.05, down: 1.6 }); },                             // over the door of a shop
    slurp(t, { strong = 1 }) { // through a thick straw, and now and then a pearl
      breath(t + 0.35, 420, { to: 760, strong: 0.05 * strong, up: 0.25, down: 1.15, width: 3.2, wet: 0.1 });
      for (let k = 0; k < 9; k++) { const at = t + 0.42 + k * 0.145 + any(0, 0.05), f = any(300, 460); tone(at, [[0, f], [0.045, f * any(1.5, 2)]], { strong: any(0.018, 0.034) * strong, up: 0.006, down: 0.055, wet: 0.1 }); }
    },
    bite(t, { strong = 1 }) { for (const [late, f] of [[0, 900], [0.16, 620], [0.3, 560]]) { breath(t + late, f, { to: f * 0.6, strong: (late ? 0.03 : 0.055) * strong, up: 0.008, down: 0.07, width: 1.2, wet: 0.08 }); tone(t + late, [[0, 190], [0.05, 130]], { strong: 0.022 * strong, down: 0.05, wet: 0 }); } },
    yum(t, { who = "alien-cat", strong = 1 }) { voice(t, who, [[0, 0.9], [0.14, 1.12], [0.34, 1.3]], { long: 0.34, strong: 0.06 * strong }); bell(t + 0.3, 88, { strong: 0.026 * strong }); },
    clap(t, { strong = 1 }) { breath(t, any(950, 1250), { to: 620, strong: 0.075 * strong, up: 0.003, down: 0.06, width: 0.9, wet: 0.3 }); tone(t, [[0, any(200, 230)], [0.05, 120]], { strong: 0.045 * strong, up: 0.003, down: 0.05, wet: 0.1 }); }, // soft paws
    dance(t, { from = 0, strong = 1 }) { // the lullaby waits meanwhile
      const beat = DANCE.long / DANCE.beats, first = from * DANCE.beats, at = (n) => t + (n - first) * beat, rest = (1 - from) * DANCE.long;
      music.gain.cancelScheduledValues(t); music.gain.setTargetAtTime(MUSIC * 0.12, t, 0.12); music.gain.setTargetAtTime(MUSIC, t + rest, 0.6);
      for (const [n, note] of DANCE.low) if (n >= first - 0.05) { tone(at(n), [[0, hertz(note)]], { type: "triangle", strong: 0.075 * strong, up: 0.006, down: 0.26, wet: 0.15 }); tone(at(n + 0.5), [[0, hertz(note + 12)]], { type: "triangle", strong: 0.03 * strong, up: 0.006, down: 0.13, wet: 0.15 }); }
      for (const [n, note, long] of DANCE.tune) if (n >= first - 0.05) bell(at(n), note, { strong: 0.055 * strong, down: 0.35 + 0.5 * long, wet: 0.4 });
      for (let n = Math.ceil(first * 2) / 2; n < DANCE.beats; n += 0.5) breath(at(n), n % 1 ? 5200 : 3600, { strong: (n % 1 ? 0.012 : 0.02) * strong, up: 0.003, down: 0.035, wet: 0.1 });
    },
    along(t, { who, strong = 1 }) { voice(t, who, [[0, 1.1], [0.08, 1.5]], { long: 0.14, strong: 0.06 * strong }); voice(t + 0.2, who, [[0, 1.3], [0.1, 1.6]], { long: 0.16, strong: 0.06 * strong }); },       // me too!
    glad(t, { who, strong = 1 }) { voice(t, who, [[0, 1.15], [0.1, 1.4], [0.26, 1.2]], { long: 0.26, strong: 0.05 * strong }); bell(t + 0.12, 88, { strong: 0.026 * strong }); bell(t + 0.24, 93, { strong: 0.026 * strong }); },
    five(t) { // paw against paw, and a little shower of stars
      breath(t, 1500, { to: 700, strong: 0.1, up: 0.002, down: 0.07, width: 0.8, wet: 0.35 }); tone(t, [[0, 260], [0.05, 140]], { strong: 0.07, up: 0.002, down: 0.06, wet: 0.15 });
      [84, 91, 96].forEach((note, k) => bell(t + 0.05 + k * 0.055, note, { strong: 0.013, down: 0.8 }));
    },
    hug(t, { who, other }) { // fur against fur, both hum, and a warm chord
      breath(t, 620, { to: 420, strong: 0.05, up: 0.12, down: 0.4, wet: 0.15 }); [60, 64, 67, 72].forEach((note, k) => bell(t + 0.12 + k * 0.09, note, { strong: 0.045, down: 1.9, wet: 0.45 }));
      voice(t + 0.3, who, [[0, 0.62], [0.3, 0.74], [0.75, 0.6]], { long: 0.8, strong: 0.05 }); voice(t + 0.55, other, [[0, 0.7], [0.3, 0.82], [0.7, 0.68]], { long: 0.75, strong: 0.035 });
    },
    winds(t) { [72, 76, 79, 84].forEach((note, k) => bell(t + k * 0.06, note, { strong: 0.04, down: 0.7 })); breath(t, 500, { to: 1800, strong: 0.04, up: 0.25, down: 0.35 }); },
    whirl(t, { strong = 1, round = 0 }) { // once around: a whoosh, and one step up the scale each time
      const step = Math.min(round, 12), note = 67 + [0, 2, 4, 7, 9][step % 5] + 12 * Math.floor(step / 5); breath(t, 480, { to: 1500 + 500 * strong, strong: 0.05 + 0.035 * strong, up: 0.1, down: 0.24, width: 0.9, wet: 0.2 }); bell(t + 0.03, note, { strong: 0.034, down: 0.5 });
    },
    flip(t, { who }) { // up, round and down again
      breath(t, 520, { to: 2300, strong: 0.075, up: 0.12, down: 0.3, width: 0.9, wet: 0.2 }); voice(t + 0.04, who, [[0, 1.05], [0.16, 1.6], [0.34, 1.35]], { long: 0.34, strong: 0.045 });
      [79, 84, 88, 91].forEach((note, k) => bell(t + 0.06 + k * 0.075, note, { strong: 0.03, down: 0.6 }));
    },
    fly(t, { who }) { // wheee!
      breath(t, 420, { to: 3400, strong: 0.09, up: 0.22, down: 0.85, width: 0.8, wet: 0.3 }); voice(t + 0.05, who, [[0, 0.95], [0.35, 1.7], [0.8, 1.95]], { long: 0.8, strong: 0.05 });
      for (let k = 0; k < 14; k++) bell(t + k * 0.052, 72 + [0, 2, 4, 7, 9][k % 5] + 12 * Math.floor(k / 5), { strong: 0.026, down: 0.7 });
    },
    catch(t, { round = 1 }) { const note = 79 + [0, 2, 4, 5, 7, 9, 11, 12, 14, 16][(round - 1) % 10]; bell(t, note, { strong: 0.06, down: 1.1 }); bell(t + 0.06, note + 7, { strong: 0.03, down: 1 }); breath(t, 3000, { to: 6500, strong: 0.018, up: 0.03, down: 0.2 }); },
    rapids(t, { who }) { breath(t, 500, { to: 2200, strong: 0.09, up: 0.12, down: 0.5, width: 0.7, wet: 0.25 }); voice(t + 0.08, who, [[0, 1], [0.2, 1.5], [0.5, 1.7]], { long: 0.5, strong: 0.05 }); [72, 76, 79, 84, 88].forEach((note, k) => bell(t + k * 0.07, note, { strong: 0.03, down: 0.7 })); },
    whee(t, { who }) { const high = any(0.94, 1.08); voice(t, who, [[0, 1.05 * high], [0.18, 1.62 * high], [0.5, 1.78 * high], [0.85, 1.3 * high]], { long: 0.85, strong: 0.06 }); },
    slosh(t) { breath(t, 1900, { to: 650, strong: 0.12, up: 0.01, down: 0.3, width: 0.7, wet: 0.25 }); for (let k = 0; k < 4; k++) { const f = any(380, 900); tone(t + any(0.02, 0.2), [[0, f], [0.05, f * 1.6]], { strong: 0.03, down: 0.07 }); } },
    plunge(t, { who }) { // the big one
      breath(t, 3200, { to: 420, strong: 0.2, up: 0.01, down: 0.75, width: 0.6, wet: 0.4 }); breath(t + 0.1, 900, { to: 300, strong: 0.1, up: 0.05, down: 0.9, width: 0.9, wet: 0.3 }); tone(t, [[0, 150], [0.16, 52]], { strong: 0.14, down: 0.24, wet: 0.2 });
      for (let k = 0; k < 13; k++) { const f = any(360, 1200), at = t + 0.12 + any(0, 0.8); tone(at, [[0, f], [0.06, f * any(1.4, 1.9)]], { strong: any(0.018, 0.04), down: 0.09 }); } voice(t + 0.75, who, [[0, 1.2], [0.1, 1.6], [0.26, 1.35]], { long: 0.3, strong: 0.05 });
    },
    bubble(t) { for (let k = 0; k < 7; k++) { const f = 300 + 70 * k; tone(t + k * 0.075, [[0, f], [0.07, f * 1.5]], { strong: 0.05, up: 0.01, down: 0.09, wet: 0.35 }); } [76, 79, 83, 88].forEach((note, k) => bell(t + 0.4 + k * 0.12, note, { strong: 0.026, down: 1.2 })); },
    // the snowman: a ball in its place, one on top of it, something put on, good morning, hello, and back to powder
    pat(t) { tone(t, [[0, 150], [0.09, 74]], { strong: 0.12, down: 0.12, wet: 0.15 }); breath(t, 900, { to: 400, strong: 0.11, down: 0.2, type: "lowpass" }); breath(t + 0.05, 2400, { to: 1500, strong: 0.05, down: 0.13 }); },
    stack(t) { PLAYS.pat(t); tone(t + 0.02, [[0, 190], [0.09, 330], [0.2, 250]], { type: "triangle", strong: 0.08, down: 0.22, wet: 0.3 }); bell(t + 0.12, 84, { strong: 0.03, down: 0.9 }); },
    deco(t) { tone(t, [[0, 520], [0.05, 1040]], { strong: 0.08, up: 0.004, down: 0.07, wet: 0.3 }); [81, 85, 88].forEach((note, k) => bell(t + 0.05 + k * 0.06, note, { strong: 0.036, down: 0.9 })); },
    awake(t) { [72, 76, 79, 84, 83, 86, 91].forEach((note, k) => bell(t + k * 0.115, note, { strong: 0.055, down: 1.3 })); [[60, 67, 76], [65, 69, 77], [67, 71, 79], [72, 76, 84]].forEach((chord, k) => chord.forEach((note) => tone(t + 0.1 + k * 0.3, [[0, hertz(note)]], { type: "triangle", strong: 0.022, up: 0.03, down: 0.4, wet: 0.5 }))); },
    coo(t) { for (const [at, k] of [[0, 1], [0.19, 1.19]]) { tone(t + at, [[0, 520 * k], [0.06, 720 * k], [0.15, 600 * k]], { strong: 0.07, up: 0.02, down: 0.14, wet: 0.35 }); tone(t + at, [[0, 1040 * k], [0.06, 1440 * k], [0.15, 1200 * k]], { strong: 0.016, up: 0.02, down: 0.12, wet: 0.3 }); } },
    puff(t) { breath(t, 1800, { to: 500, strong: 0.13, up: 0.03, down: 0.42, type: "lowpass" }); [88, 84, 79].forEach((note, k) => bell(t + 0.1 + k * 0.08, note, { strong: 0.024, down: 0.8 })); },
    // a trick star: higher with every trick in a row
    trick(t, { round = 1 }) { const up = [0, 2, 4, 7, 9][Math.min(round, 5) - 1]; [79, 83, 86, 91].slice(0, 2 + Math.min(round, 2)).forEach((note, k) => bell(t + k * 0.055, note + up, { strong: 0.045, down: 0.9 })); breath(t, 3000, { to: 6400, strong: 0.025, up: 0.03, down: 0.22 }); },
    // the changing tent: curtains and rustling, ta-da, and something new to wear
    skate(t, { strong = 1 }) { breath(t, any(2300, 2900), { to: any(5200, 6400), strong: 0.075 * strong, up: 0.05, down: 0.2, width: 1.1, wet: 0.15 }); breath(t + 0.03, 900, { to: 1500, strong: 0.025 * strong, up: 0.04, down: 0.14 }); },
    pirouette(t) { [79, 83, 86, 91, 95, 98].forEach((note, k) => bell(t + k * 0.07, note, { strong: 0.035, down: 0.8 })); },
    freeze(t) { for (let k = 0; k < 16; k++) bell(t + k * 0.13 + any(0, 0.08), [84, 88, 91, 93, 96, 100, 103][Math.floor(any(0, 7))], { strong: any(0.008, 0.022), down: any(0.4, 1.2) }); for (let k = 0; k < 7; k++) breath(t + k * 0.3 + any(0, 0.2), any(3000, 5200), { to: any(1400, 2400), strong: any(0.012, 0.03), up: 0.004, down: any(0.03, 0.09), width: 3 }); },
    curtain(t) { breath(t, 2600, { to: 900, strong: 0.12, up: 0.05, down: 0.32 }); for (let k = 0; k < 7; k++) bell(t + k * 0.035, 98 + (k % 3), { strong: 0.012, down: 0.2 }); for (let k = 0; k < 6; k++) breath(t + 0.42 + k * 0.15 + any(0, 0.05), any(1100, 2400), { to: any(700, 1500), strong: any(0.05, 0.09), up: 0.03, down: 0.12 }); },
    tada(t) { breath(t, 1200, { to: 3800, strong: 0.09, up: 0.02, down: 0.35 }); [[67, 72, 76], [72, 76, 79, 84]].forEach((chord, k) => chord.forEach((note) => { bell(t + 0.04 + k * 0.17, note + 12, { strong: 0.05, down: k ? 1.9 : 0.4 }); tone(t + 0.04 + k * 0.17, [[0, hertz(note)]], { type: "triangle", strong: 0.03, up: 0.01, down: k ? 0.9 : 0.14, wet: 0.35 }); })); [91, 96, 100, 103].forEach((note, k) => bell(t + 0.4 + k * 0.08, note, { strong: 0.03, down: 1.4 })); },
    wears(t) { breath(t, 1500, { to: 3000, strong: 0.06, up: 0.03, down: 0.16 }); [84, 91].forEach((note, k) => bell(t + 0.06 + k * 0.07, note, { strong: 0.036, down: 0.8 })); },
    pop(t) { tone(t, [[0, 420], [0.03, 1250]], { strong: 0.13, up: 0.003, down: 0.05, wet: 0.3 }); breath(t, 3400, { to: 6000, strong: 0.05, up: 0.003, down: 0.07 }); bell(t + 0.05, 96, { strong: 0.03, down: 0.8 }); },
    star(t) { [79, 84, 88, 91, 96, 100, 103].forEach((note, k) => bell(t + k * 0.07, note, { strong: 0.05, down: 1.6 })); breath(t, 2600, { to: 7000, strong: 0.03, up: 0.2, down: 0.7 }); },
    love(t, { who }) { voice(t, who, [[0, 1], [0.12, 1.35], [0.34, 1.12]], { long: 0.36 }); bell(t + 0.25, 88, { strong: 0.03 }); bell(t + 0.4, 91, { strong: 0.03 }); },
    open(t) { breath(t, 1200, { to: 5200, strong: 0.05, up: 0.06, down: 0.3 }); [84, 88, 91, 96, 100].forEach((note, k) => bell(t + 0.05 + k * 0.065, note, { strong: 0.045, down: 1.1 })); },
    hello(t, { who, strong = 1 }) { voice(t, who, [[0, 0.95], [0.09, 1.3]], { long: 0.13, strong: 0.06 * strong }); voice(t + 0.19, who, [[0, 1.45], [0.16, 1.18]], { long: 0.2, strong: 0.07 * strong }); },
    hop(t, { who }) { tone(t, [[0, 220], [0.12, 430]], { strong: 0.05, up: 0.015, down: 0.13 }); voice(t + 0.03, who, [[0, 1.1], [0.12, 1.6]], { long: 0.12, strong: 0.05 }); },
    party(t) { [72, 76, 79, 84, 88, 91, 96].forEach((note, k) => bell(t + k * 0.09, note, { strong: 0.06, down: 1.4 })); [[84, 88, 91], [86, 89, 93], [84, 88, 96]].forEach((chord, k) => chord.forEach((note) => bell(t + 0.75 + k * 0.32, note, { strong: 0.045, down: 1.5 }))); for (let k = 0; k < 7; k++) { const at = t + any(0.1, 1.9); breath(at, any(900, 2200), { strong: 0.06, up: 0.003, down: 0.06, wet: 0.3 }); } },
  };
  /** Not the same sound twice in a moment. */
  const REST = { clap: 0.05, dance: 4, along: 0.12, glad: 0.12, step: 0.05, ripple: 0.12, splash: 0.15, hello: 0.4 };

  /** Writes the next bars into the air a little ahead of time. */
  function plays() {
    loud = 1;
    while (next < ctx.currentTime + 0.6) {
      const round = Math.floor(bar / SONG.length), [chord, tune] = SONG[bar % SONG.length], late = round % 2 === 1 || dark > 0.5, soft = { to: music, wet: 0 };
      chord.forEach((note, k) => { if (k === 0 || !late) bell(next + k * BEAT, note + 12, { ...soft, strong: k ? 0.035 : 0.055, down: 2.1 }); });
      tone(next, [[0, hertz(chord[0])]], { ...soft, strong: 0.05, up: 0.5, down: BEAT * 3 }); tone(next, [[0, hertz(chord[2])]], { ...soft, strong: 0.022, up: 0.8, down: BEAT * 2.8 });
      for (const [beat, note, long] of tune) if (!late || (bar + beat) % 2 < 1) bell(next + beat * BEAT + any(0, 0.012), note - (late ? 12 : 0), { ...soft, strong: any(0.075, 0.09), down: 0.9 + long * 0.6 });
      next += 3 * BEAT; bar++;
    }
  }

  return {
    get on() { return on; },
    set on(yes) { on = yes; if (!ctx) return; if (yes) ctx.resume?.(); main.gain.cancelScheduledValues(ctx.currentTime); main.gain.setTargetAtTime(yes ? VOLUME : 0, ctx.currentTime, 0.08); if (!yes) setTimeout(() => { if (!on) ctx?.suspend?.(); }, 500); },
    /** From a tap or a key: only then a page may make sounds. */
    wake() { if (!on) return; if (!main && !build()) return; if (ctx.state === "suspended") ctx.resume(); },
    sleep() { if (ctx?.state === "running") ctx.suspend(); },
    play(kind, options = {}) {
      if (!on || !main || !PLAYS[kind] || ctx.state === "suspended") return;
      const t = ctx.currentTime + (light ? LIGHT.late : 0.005) + (options.late ?? 0); if (t - (last[kind] ?? -9) < (REST[kind] ?? 0.03)) return; last[kind] = t; plain = buses[kind]; loud = LEVELS[kind]; PLAYS[kind](t, options);
    },
    follow(dt, goes) {
      if (!on || !main || ctx.state === "suspended") return;
      dark = goes.night ?? 0; if (Boolean(goes.under) !== wet) { wet = !wet; wool.frequency.setTargetAtTime(wet ? 760 : 19000, ctx.currentTime, wet ? 0.05 : 0.09); }
      if (next < ctx.currentTime - 1) next = ctx.currentTime + 0.3;
      const looks = (looked += dt) >= LOOKS; if (looks) looked = 0;
      for (const [name, wind] of Object.entries(winds)) {
        const goal = name === "air" ? 1 : name === "deep" ? (goes.under ? 1 : 0) : clamp(goes[name] ?? 0); wind.time += dt; wind.now += (goal - wind.now) * Math.min(1, dt * (goal > wind.now ? 5 : 4));
        wind.faint = Math.max(goal, wind.now) < STILL ? wind.faint + dt : 0; const makes = wind.faint < RESTS; if (makes !== wind.blows) { wind.blows = makes; if (makes) wind.gain.connect(main); else wind.gain.disconnect(); }
        if (!makes || !looks) continue;
        const blows = 0.8 + 0.2 * Math.sin(wind.time * 1.3) + 0.12 * Math.sin(wind.time * 3.1);
        wind.gain.gain.setTargetAtTime(wind.now * wind.much * blows, ctx.currentTime, 0.05); wind.filter.frequency.setTargetAtTime(wind.pitch * (0.8 + 0.45 * wind.now + 0.12 * Math.sin(wind.time * 0.9)), ctx.currentTime, 0.08);
      }
      plays();
    },
    /** Lets go of everything; the next wake() begins anew. */
    dispose() { const old = ctx; ctx = main = winds = wool = null; wet = false; looked = 0; last = {}; if (old?.state !== "closed") old?.close?.(); },
    kinds: Object.keys(PLAYS), context: () => ctx,
  };
}
