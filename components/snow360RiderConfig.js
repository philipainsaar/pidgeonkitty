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
    // `wardrobe`: wears Style Studio outfits and plays the remade moves (snow360-moves.glb), not the GLB's own clips.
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
  "alien-penguin": Object.freeze({
    id: "alien-penguin", name: "Alien Penguin",
    // Same SmartRigArmature, clips and wardrobe node names as Alien Cat (no hoods).
    desktop: "/models/alien-penguin-wardrobe.glb",
    mobile: "/models/alien-penguin-wardrobe.glb",
    scale: 1.36, bindingHeight: .169, offsetX: .16,
    wave: "Wave_Hello", plush: true, wardrobe: true,
  }),
  "alien-koala": Object.freeze({
    id: "alien-koala", name: "Alien Koala",
    // Built from the penguin wardrobe GLB: same rig, clips and node names; own ears and nose.
    desktop: "/models/alien-koala-wardrobe.glb",
    mobile: "/models/alien-koala-wardrobe.glb",
    scale: 1.36, bindingHeight: .169, offsetX: .16,
    wave: "Wave_Hello", plush: true, wardrobe: true,
  }),
  "alien-kangaroo": Object.freeze({
    id: "alien-kangaroo", name: "Alien Kangaroo",
    // Built from the penguin wardrobe GLB: same rig, clips and node names; own ears, nose and tail.
    desktop: "/models/alien-kangaroo-wardrobe.glb",
    mobile: "/models/alien-kangaroo-wardrobe.glb",
    scale: 1.36, bindingHeight: .169, offsetX: .16,
    wave: "Wave_Hello", plush: true, wardrobe: true,
  }),
  "alien-tiger": Object.freeze({
    id: "alien-tiger", name: "Alien Tiger",
    // Built from the penguin wardrobe GLB: same rig, clips and node names; own ears, nose and striped tail.
    desktop: "/models/alien-tiger-wardrobe.glb",
    mobile: "/models/alien-tiger-wardrobe.glb",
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
 * Style Studio character (Alien Cat, Bear, Penguin, Koala, Kangaroo or Tiger) chosen with the outfit.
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
