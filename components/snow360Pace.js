/**
 * How much of the laptop's picture a phone or a tablet can draw while everything still moves smoothly.
 * It starts with a guess, looks at how long the pictures take, and goes one step down when that is too long, or up when there is room.
 * All steps show the same world: only how sharp it is, how often shadows follow and how dense fur is close up changes. A laptop has no steps.
 * When less work does not make it any faster (a battery that is saved holds every page at 30 pictures a second), it goes back to the nicer look.
 *
 *   createPace(start)      { look, sees(now) }: call `sees` with the time of each picture (in ms); it says when `look` has changed
 *   paceOf(card)           where to start with this graphics card, by its name
 */
export const LOOKS = [
  { sharp: 1.6, shade: 1, hairs: 0 }, // as on the laptop. sharp: dots for one unit of the page; shade: shadows are drawn anew every so many pictures; hairs: layers of fur left out
  { sharp: 1.6, shade: 2, hairs: 2 },
  { sharp: 1.4, shade: 2, hairs: 3 },
  { sharp: 1.25, shade: 3, hairs: 5 },
  { sharp: 1.1, shade: 4, hairs: 5 },
  { sharp: 1, shade: 5, hairs: 5 },
];
const MANY = 40, LONG = 27, VERY_LONG = 45, SHORT = 19, OFTEN = 4, REST = 12, STOPPED = 400, SAME = 0.93; // pictures, ms, ms, ms, times in a row, pictures, ms, part

export function createPace(start = 0) {
  let step = Math.min(LOOKS.length - 1, Math.max(0, Math.round(start) || 0)), last = null, rest = REST, good = 0, from = null; const times = [], waits = LOOKS.map(() => OFTEN); // waits: how often it has to go well before a step is tried; from: { step, middle } where it began to go down
  let stays = false; // nothing helped: then it is not the drawing
  const goes = (to) => { step = to; times.length = 0; good = 0; rest = REST; return true; };
  return {
    get step() { return step; }, get look() { return LOOKS[step]; },
    sees(now) {
      const took = last === null ? null : now - last; last = now; if (took === null || took > STOPPED) return false; // the page was away, or something was loading
      if (rest > 0) { rest--; return false; }
      times.push(took); if (times.length < MANY) return false;
      const middle = times.sort((a, b) => a - b)[MANY >> 1]; times.length = 0;
      if (middle <= LONG) from = null; else if (from && step === LOOKS.length - 1 && middle > SAME * from.middle) { const back = from.step; from = null; stays = true; return goes(back); }
      if (stays) { if (middle > LONG) return false; stays = false; }
      if (middle > LONG && step < LOOKS.length - 1) { from ??= { step, middle }; waits[step] *= 4; return goes(Math.min(LOOKS.length - 1, step + (middle > VERY_LONG ? 2 : 1))); } // what was too much once is tried again much later
      good = middle < SHORT ? good + 1 : 0;
      return step > 0 && good >= waits[step - 1] ? goes(step - 1) : false;
    },
  };
}

export function paceOf(card = "") {
  const adreno = /Adreno[^\d]*(\d)(\d\d)/i.exec(card), mali = /(Immortalis|Mali)-([A-Z])(\d+)/i.exec(card);
  if (adreno) { const [, line, model] = adreno.map(Number); return line >= 8 || (line === 7 && model >= 30) ? 0 : line === 7 || (line === 6 && model >= 40) ? 1 : 3; }
  if (mali) { const model = Number(mali[3]); return /immortalis/i.test(mali[1]) || model >= 710 ? 0 : model >= 610 || (model >= 76 && model < 100) ? 1 : 3; }
  return /Apple/i.test(card) ? 0 : /PowerVR|IMG/i.test(card) ? 3 : 1;
}
