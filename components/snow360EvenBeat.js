/**
 * An even beat for the pictures on phones and tablets.
 *
 * When the graphics card is what everything waits for, the browser lets a game start several pictures at once and then none for a while:
 * 16, 66, 15, 84 milliseconds. So many pictures a second are enough, but they come in jerks. Here a new one is only started when no more than
 * one is still being drawn. On a vivo with an Adreno 613 there are just as many pictures then, and they come twice as evenly.
 *
 *   createBeat(card, draws)      `card`: the WebGL 2 context. `draws(seconds since the start)` is called for each picture. Returns what stops it
 */
export const AHEAD = 2;      // pictures under way at the same time, the new one among them
const PATIENCE = 250;        // milliseconds: then it draws anyway, should the card never say that it is ready

export function createBeat(card, draws, { ask = (tick) => requestAnimationFrame(tick), stop = (id) => cancelAnimationFrame(id) } = {}) {
  let open = [], start = null, last = -Infinity, next = 0;
  const ready = () => {
    if (card.isContextLost()) open = []; // they are gone with it
    while (open.length && card.getSyncParameter(open[0], card.SYNC_STATUS) === card.SIGNALED) card.deleteSync(open.shift());
    return open.length < AHEAD;
  };
  const tick = (now) => {
    next = ask(tick); if (!ready() && now - last < PATIENCE) return;
    start ??= now; last = now; draws((now - start) / 1000);
    const done = card.fenceSync(card.SYNC_GPU_COMMANDS_COMPLETE, 0); if (done) { open.push(done); card.flush(); }
  };
  next = ask(tick);
  return () => { stop(next); for (const one of open) card.deleteSync(one); open = []; };
}
