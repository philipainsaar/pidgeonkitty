/**
 * Fits outfits off the main thread, so dressing up never makes the game stutter. See snow360OutfitFit.js.
 * When a fit will take a while (very detailed clothes, a slow phone) a simple version is sent ahead: { id, plain }.
 * The newest outfit goes first.
 */
import { buffersOf, fitOutfit, fitSeconds, plainOutfit } from "./snow360OutfitFit.js";

const SOON = 0.5; // seconds
const jobs = [];

function next() {
  const { id, job } = jobs.pop();
  try {
    if (fitSeconds(job) > SOON) {
      const plain = plainOutfit(job);
      self.postMessage({ id, plain }, buffersOf(plain));
    }
    const result = fitOutfit(job);
    self.postMessage({ id, result }, buffersOf(result));
  } catch (error) {
    self.postMessage({ id, error: error?.message || String(error) });
  }
}

self.onmessage = ({ data }) => {
  jobs.push(data);
  setTimeout(next);
};
