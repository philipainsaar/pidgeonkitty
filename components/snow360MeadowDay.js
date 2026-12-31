/**
 * Day and night in the snow meadow. Only numbers: `night` goes from 0 to 1 and back, `glow` is how bright the strawberry lamps are, `warm` how
 * low the sun stands. Snow360Meadow.jsx makes light of it. `turn()` = now, please: a few seconds later it is night, or day again.
 */
const smooth = (a, b, v) => { const u = Math.min(1, Math.max(0, (v - a) / (b - a))); return u * u * (3 - 2 * u); };
/** The other way round: how far along it is when that much of it is done. */
const along = (much) => 0.5 - Math.sin(Math.asin(1 - 2 * Math.min(1, Math.max(0, much))) / 3);
/** How long each part of a day is, in seconds. */
export const PARTS = { day: 210, dusk: 45, night: 150, dawn: 45 };
const DUSK = PARTS.day, NIGHT = DUSK + PARTS.dusk, DAWN = NIGHT + PARTS.night, WHOLE = DAWN + PARTS.dawn, RUSH = 10;
/** The same number for every material that does not get darker by itself. */
export const NIGHT_NOW = { value: 0 };

export function createDay(time = 0) {
  const day = { time, night: 0, glow: 0, warm: 0, rush: false,
    step(dt) {
      const to = day.time + dt * (day.rush ? RUSH : 1);
      if (day.rush && ((day.time < NIGHT && to >= NIGHT) || to >= WHOLE)) day.rush = false;
      day.time = to % WHOLE; day.night = smooth(DUSK, NIGHT, day.time) * (1 - smooth(DAWN, WHOLE, day.time));
      day.glow = smooth(0.3, 0.8, day.night); day.warm = 4 * day.night * (1 - day.night); NIGHT_NOW.value = day.night;
      return day;
    },
    /** Whether it is night, or on the way there. */
    get dark() { return day.time >= DUSK && day.time < DAWN; },
    turn() { day.time = day.dark ? DAWN + PARTS.dawn * along(1 - day.night) : DUSK + PARTS.dusk * along(day.night); day.rush = true; },
  };
  return day.step(0);
}
