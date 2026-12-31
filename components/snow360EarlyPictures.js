/**
 * Pictures go to the graphics card when they are seen for the first time, and on a phone the game stops for that: up to 150 milliseconds
 * for a big one. So they are sent beforehand, behind a loading or a start screen, a few at a time so that this screen goes on moving.
 *
 *   picturesOf(...things)                 all textures of what is in these scenes, groups, meshes or materials
 *   sendsEarly(card, textures, stops)     `card`: the renderer. It gives up when stops() says so. `pause`: milliseconds of rest after each few
 */
const AT_ONCE = 12; // milliseconds

export function picturesOf(...things) {
  const all = new Set(), looks = (material) => { for (const one of [material ?? []].flat()) for (const texture of Object.values(one)) if (texture?.isTexture && !texture.isRenderTargetTexture && texture.image) all.add(texture); };
  for (const thing of things) { if (thing?.isMaterial) looks(thing); else thing?.traverse?.(({ material }) => looks(material)); }
  return all;
}

export async function sendsEarly(card, textures, stops = () => false, pause = 0) {
  let since = performance.now();
  for (const texture of textures) {
    try { await texture.image?.decode?.(); } catch { /* then the card has to do it */ }
    if (stops()) return; card.initTexture(texture);
    if (pause || performance.now() - since > AT_ONCE) { await new Promise((done) => setTimeout(done, pause)); since = performance.now(); }
  }
}
