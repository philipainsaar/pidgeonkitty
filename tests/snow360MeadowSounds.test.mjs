import assert from "node:assert/strict";
import { test } from "node:test";
import { createMeadowSounds, quivers, takesHold } from "../components/snow360MeadowSounds.js";

/** An AudioContext that only notes down what is asked of it. */
function listening({ sampleRate = 48000 } = {}) {
  const log = { starts: [], sets: 0, rooms: [] };
  const param = (value = 0) => ({ value, ...Object.fromEntries(["setValueAtTime", "linearRampToValueAtTime", "exponentialRampToValueAtTime", "setTargetAtTime", "cancelScheduledValues"].map((name) => [name, () => { log.sets++; }])) });
  const node = (kind, more = {}) => ({ kind, to: new Set(), connect(other) { this.to.add(other); return other; }, disconnect() { this.to.clear(); }, start(t) { log.starts.push([kind, t]); }, stop() {}, ...more });
  const ctx = { sampleRate, currentTime: 1, state: "running", destination: node("out"), resume() { this.state = "running"; }, suspend() { this.state = "suspended"; }, close() {}, log, winds: [],
    createGain: () => node("gain", { gain: param(1) }), createOscillator: () => node("tone", { frequency: param(440), detune: param(), setPeriodicWave() {} }), createBiquadFilter: () => node("filter", { frequency: param(350), Q: param(1), gain: param() }),
    createDynamicsCompressor: () => node("limit", Object.fromEntries(["threshold", "knee", "ratio", "attack", "release"].map((name) => [name, param()]))), createStereoPanner: () => node("side", { pan: param() }), createDelay: () => node("delay", { delayTime: param() }),
    createConvolver: () => { const one = node("room", { buffer: null, normalize: true }); log.rooms.push(one); return one; },
    createBufferSource: () => { const one = node("noise", { buffer: null, loop: false, playbackRate: param(1) }); ctx.winds.push(one); return one; },
    createBuffer: (sides, length, rate) => { const waves = Array.from({ length: sides }, () => new Float32Array(length)); return { numberOfChannels: sides, length, sampleRate: rate, duration: length / rate, getChannelData: (side) => waves[side] }; } };
  return ctx;
}
/** The winds that are really made: a chain from the noise to the limiter. */
const blowing = (ctx) => ctx.winds.filter(({ loop, to }) => loop && [...to].some((filter) => [...filter.to].some((gain) => gain.to.size > 0))).length;

test("only the winds that blow are made, and one that comes is there at once", () => {
  for (const light of [false, true]) { const ctx = listening(), sounds = createMeadowSounds(ctx, light); sounds.wake(); for (let i = 0; i < 60; i++) sounds.follow(1 / 60, {});
    const calm = blowing(ctx); assert.ok(calm >= 1 && calm <= 3, `${calm} winds while nobody moves`); sounds.follow(1 / 60, { glide: 1 }); assert.equal(blowing(ctx), calm + 1);
    for (let i = 0; i < 300; i++) sounds.follow(1 / 60, {}); assert.equal(blowing(ctx), calm, "it rests again"); sounds.dispose(); }
});

test("the winds are not told anew at every picture", () => {
  const ctx = listening(), sounds = createMeadowSounds(ctx, true); sounds.wake(); for (let i = 0; i < 60; i++) sounds.follow(1 / 60, {}); ctx.currentTime = 0; // no new bar of music
  const from = ctx.log.sets; for (let i = 0; i < 60; i++) sounds.follow(1 / 60, {}); assert.ok(ctx.log.sets - from <= 21 * 2 * 3, `${ctx.log.sets - from} times in a second`);
});

test("a phone gets a room for one side, and sounds never start in the past", () => {
  const [laptop, phone] = [false, true].map((light) => { const ctx = listening({ sampleRate: light ? 32000 : 48000 }), sounds = createMeadowSounds(ctx, light); sounds.wake(); const from = ctx.log.starts.length; sounds.play("step", {}); sounds.play("jump", { who: "alien-cat" });
    return { room: ctx.log.rooms[0].buffer, first: Math.min(...ctx.log.starts.slice(from).map(([, t]) => t)) - ctx.currentTime }; });
  assert.equal(laptop.room.numberOfChannels, 2); assert.equal(phone.room.numberOfChannels, 1); assert.ok(phone.room.duration < laptop.room.duration); assert.ok(phone.room.getChannelData(0).at(-1) ** 2 < 0.05, "it fades out, it is not cut off");
  assert.ok(laptop.first > 0 && laptop.first < 0.01, String(laptop.first)); assert.ok(phone.first >= 0.02 && phone.first < 0.03, String(phone.first));
});

test("a phone asks for some sound in reserve, a laptop does not", () => {
  const asked = [], was = globalThis.window; class Fake { constructor(options) { asked.push(options); Object.assign(this, listening({ sampleRate: options?.sampleRate })); } }
  try { for (const coarse of [true, false]) { globalThis.window = { AudioContext: Fake, matchMedia: (query) => ({ matches: coarse && query.includes("coarse") }) }; const sounds = createMeadowSounds(); sounds.wake(); sounds.dispose(); } } finally { if (was === undefined) delete globalThis.window; else globalThis.window = was; }
  assert.equal(asked.length, 2); assert.ok(asked[0].latencyHint >= 0.03 && asked[0].latencyHint <= 0.06); assert.equal(asked[0].sampleRate, 32000); assert.equal(asked[1], undefined);
});

test("the voice of the lamb quivers, keeps its tune, and its last note stays a moment", () => {
  const tune = [[0, 1], [0.2, 1.4], [0.5, 1.1]], baa = quivers(tune);
  assert.ok(baa.length > tune.length); assert.equal(baa[0][0], 0); assert.ok(baa.at(-1)[0] >= 0.5 && baa.at(-1)[0] < 0.7);
  for (let i = 1; i < baa.length; i++) assert.ok(baa[i][0] > baa[i - 1][0], "never back in time");
  const at = (t) => { const k = tune.findIndex(([when]) => when >= t), [a, b] = [tune[Math.max(0, k - 1)], tune[k < 0 ? tune.length - 1 : k]]; return a === b || b[0] === a[0] ? b[1] : a[1] + ((b[1] - a[1]) * (t - a[0])) / (b[0] - a[0]); };
  for (const [t, high] of baa) assert.ok(Math.abs(high / at(Math.min(t, 0.5)) - 1) < 0.1, `${high} at ${t}`);
});

test("a paw on a wall is heard each time it takes hold, up and down, and never while it only holds on", () => {
  for (const way of [1, -1]) for (const rate of [60, 24]) { // it reaches on for most of a round, then the friend passes it
    const paw = {}; let heard = 0; for (let i = 0; i <= 5 * 0.4 * rate; i++) { const u = (i / rate / 0.4) % 1; if (takesHold(paw, 0.5 + way * 0.15 * (u < 0.7 ? u / 0.7 : (1 - u) / 0.3), way)) heard++; }
    assert.ok(heard === 5 || heard === 4, `${heard} times in five rounds, ${rate} pictures a second`);
  }
  const still = {}; for (let i = 0; i < 300; i++) assert.equal(takesHold(still, 0.5 + 0.004 * Math.sin(i / 3), 1), false, "breathing is no climbing");
});

test("higher up a wall the paws sound higher, and every wall can be heard", () => {
  const ctx = listening(), pitches = [], tone = ctx.createOscillator; ctx.createOscillator = () => { const one = tone(); one.frequency.setValueAtTime = (pitch) => pitches.push(pitch); return one; };
  const sounds = createMeadowSounds(ctx, false); sounds.wake(); pitches.length = 0;
  for (const high of [0, 1]) for (const on of [undefined, "biscuit", "snow"]) { ctx.currentTime += 1; sounds.play("grip", { on, high }); }
  assert.equal(pitches.length, 6); assert.ok(Math.min(...pitches.slice(3)) > 1.3 * Math.max(...pitches.slice(0, 3)), pitches.join(" "));
  const from = ctx.log.starts.length; ctx.currentTime += 1; sounds.play("heave", { who: "alien-lamb" }); assert.ok(ctx.log.starts.length > from);
});
