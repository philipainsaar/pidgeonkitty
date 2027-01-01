/**
 * Fetches files nobody has asked for yet, so that they are there at once later: one after the other, and only while the game waits for
 * nothing. As soon as something else is wanted (the friend that is tapped in the Style Studio, its clothes), a started file is dropped
 * and that one has the whole internet connection for itself; afterwards it goes on. Returns a function that ends it.
 *
 * left: a Set of addresses. What has come, or was fetched by the game itself, is taken out, so a later call goes on where this one ended.
 * wanted(): the file the game loads at the moment, or null. watch(call): calls it whenever that changes, returns how to stop that.
 * ready(url): a file has arrived in the browser's own store; now it can be made ready without waiting for the internet.
 */
export function loadQuietly(left, { wanted, watch, ready, get = (...all) => fetch(...all), pause = 250 }) {
  let trip = null, timer = 0, over = false;
  const next = () => {
    clearTimeout(timer);
    const now = wanted();
    if (now) left.delete(now); // the game fetches that one itself
    if (over) return;
    if (trip) { if (now && now !== trip.url) trip.stop.abort(); return; }
    if (!now && left.size) timer = setTimeout(go, pause);
  };
  const go = async () => {
    const [url] = left, own = trip = { url, stop: new AbortController() };
    let came = false;
    try {
      const answer = await get(url, { signal: own.stop.signal, priority: "low" });
      await answer.arrayBuffer();
      came = answer.ok;
    } catch { /* dropped for something more important, or the connection is gone */ }
    trip = null;
    if (over) return;
    if (came || !own.stop.signal.aborted) left.delete(url); // what is broken is tried again when somebody taps it
    if (came) ready(url);
    next();
  };
  const unwatch = watch(next);
  next();
  return () => { over = true; clearTimeout(timer); unwatch(); trip?.stop.abort(); };
}
