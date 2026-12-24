/**
 * SNOW 64 optional custom 3D models.
 * Ice-cream Power is the collectible power-up. It uses the optimized
 * model and maintains the existing boost gameplay behavior.
 */
export const SNOW64_MODEL_PATHS = Object.freeze({
  riderDesktop: "/models/alien-cat-snow360.glb",
  riderMobile: "/models/alien-cat-snow360-mobile.glb",
  tree: null,
  treeLavender: "/models/snow64-sundae-tree-lavender.glb",
  treeMint: "/models/snow64-sundae-tree-mint.glb",
  treePeach: "/models/snow64-sundae-tree-peach.glb",
  treePink: "/models/snow64-sundae-tree-pink.glb",
  rock: null, // no model yet: "/models/snow64-rock.glb"
  ramp: null,
  ramp2: null,
  superRamp: null,
  token: null,
  icecreamPower: "/models/IcecreamPower.glb",
  snowboard: "/models/snow64-snowboard.glb",
  courseMarker: null, // no model yet: "/models/snow64-course-marker.glb"
  mountain: "/models/snow64-mountain.glb",
  explosionShard: null, // no model yet: "/models/snow64-explosion-shard.glb"
  explosionBurst: null, // no model yet: "/models/snow64-explosion-burst.glb"
});
export const SNOW64_MODEL_SCALE = Object.freeze({
  tree: [1,1,1], rock: [1,1,1], ramp: [1,1,1], ramp2: [1,1,1], superRamp: [1,1,1],
  token: [1,1,1], icecreamPower: [1,1,1], snowboard: [1,1,1],
  courseMarker: [1,1,1], mountain: [1,1,1],
  explosionShard: [1,1,1], explosionBurst: [1,1,1],
});
export const SNOW64_SNOWBOARD_FOOT_TUNE = Object.freeze([0.22, 0, 0]);
