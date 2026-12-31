/** Thins out shapes off the main thread, one after the other, so that the game never stutters. See snow360Lean.js. */
import { leanJob, leanReady } from "./snow360LeanSteps.js";

self.onmessage = async ({ data: { id, job } }) => {
  let result = null;
  try { await leanReady; result = leanJob(job); } catch { /* then it is drawn whole, as before */ }
  self.postMessage({ id, result });
};
