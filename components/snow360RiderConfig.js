// One contract for the welcome scene, game and character inspection page.

export const SNOW360_GAME_CLIPS = Object.freeze([
  "SnowboardIdle", "SnowboardCruise", "SnowboardTuck",
  "SnowboardCarveLeft", "SnowboardCarveRight", "SnowboardOllie",
  "SnowboardLanding", "SnowboardIndy", "SnowboardMethod",
  "SnowboardTailgrab", "SnowboardNosegrab", "SnowboardFrontflip",
  "SnowboardWipeout", "SnowboardRemount", "Run",
]);

const riders = Object.freeze({
  "alien-cat": Object.freeze({
    id: "alien-cat", name: "Alien Cat",
    // SNOW360 wardrobe GLB: body + every fitted outfit piece (meshopt).
    // drei's useGLTF decodes meshopt itself; one file serves both paths.
    desktop: "/models/alien-cat-wardrobe.glb",
    mobile: "/models/alien-cat-wardrobe.glb",
    scale: 1.36, bindingHeight: .169, offsetX: .16,
    wave: "Wave_Hello", plush: true, wardrobe: true,
  }),
  "alien-bear": Object.freeze({
    id: "alien-bear", name: "Alien Bear",
    // Same skeleton, clips and body as Alien Cat; only the head differs.
    desktop: "/models/alien-bear-wardrobe.glb",
    mobile: "/models/alien-bear-wardrobe.glb",
    scale: 1.36, bindingHeight: .169, offsetX: .16,
    wave: "Wave_Hello", plush: true, wardrobe: true,
  }),
  pidgeonkitty: Object.freeze({
    id: "pidgeonkitty", name: "PidgeonKitty",
    desktop: "/models/pidgeonkitty-snowboard-v2.glb",
    mobile: "/models/pidgeonkitty-snowboard-v2-mobile.glb",
    scale: .86, bindingHeight: .33, offsetX: 0,
    wave: "Wave", plush: false,
  }),
});

// All modes load the exact same base game model. Outfits are now separate
// skinned garments attached to that character's existing skeleton.
export function getSnow360Rider(id) {
  return riders[id] || riders["alien-cat"];
}

/**
 * The visible rider: the secret PidgeonKitty stays as is; otherwise the
 * Style Studio character (Alien Cat or Alien Bear) chosen with the outfit.
 */
export function resolveSnow360Rider(riderId, character) {
  if (riderId === "pidgeonkitty") return riders.pidgeonkitty;
  return riders[character] || riders["alien-cat"];
}

export function assertSnow360Clips(animations) {
  const names = new Set(animations.map(clip => clip.name));
  const missing = SNOW360_GAME_CLIPS.filter(name => !names.has(name));
  if (missing.length) throw new Error(`Rider is missing animations: ${missing.join(', ')}`);
}

/** Hysteresis keeps small steering corrections from restarting the carve. */
export function snow360CarvePose(steer, previous = "SnowboardCruise") {
  if (steer < -.18 || (previous === "SnowboardCarveLeft" && steer < -.09)) return "SnowboardCarveLeft";
  if (steer > .18 || (previous === "SnowboardCarveRight" && steer > .09)) return "SnowboardCarveRight";
  return "SnowboardCruise";
}
