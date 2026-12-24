/**
 * The game-over picture: the friend stands on the board next to the results (app/snow360-finish.css leaves that part of
 * the screen clear). Everything here is worked out once, when the run ends.
 */
import { Vector3 } from "three";

const FRIEND_HEIGHT = 2.75; // with antennae and room to jump
const _aim = new Vector3();
const _right = new Vector3();
const _up = new Vector3();

/** Where the friend goes: centre (0..1 from the left / top) and share of the screen's height. Null: no room for it. */
export function finishFrame(width, height) {
  if (width / height >= 1.25) return { x: 0.25, y: 0.5, fill: Math.min(0.7, (0.42 * width) / height), fov: 34 };
  if (height >= 700) return { x: 0.5, y: 0.17, fill: 0.285, fov: 46 };
  return null;
}

/** Distance from a point to the line between two others, seen from above. */
function besides(p, a, b) {
  const dx = b.x - a.x; const dz = b.z - a.z;
  const t = Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(a.x + dx * t - p.x, a.z + dz * t - p.z);
}

/**
 * The friend faces away from the closer snow bank (`side` 1 = +x). Of a few directions the camera takes the one
 * with the clearest view of it. `things` = [{ x, z, size }] standing around.
 */
export function planFinish(rider, frame, things, maxX) {
  const side = rider.x > 0 ? -1 : 1;
  const distance = FRIEND_HEIGHT / (2 * frame.fill * Math.tan((frame.fov * Math.PI) / 360));
  let best = null;
  for (const angle of [-0.3, 0.3, -0.65, 0.65, 0]) {
    const spot = { x: rider.x + side * Math.cos(angle) * distance, z: rider.z + Math.sin(angle) * distance };
    spot.x = Math.min(maxX, Math.max(-maxX, spot.x));
    const clear = Math.min(2, ...things.map((thing) => besides(thing, rider, spot) - thing.size));
    const score = clear - Math.abs(Math.abs(angle) - 0.3);
    if (!best || score > best.score) best = { score, x: spot.x, z: spot.z };
  }
  return { side, frame, x: best.x, z: best.z };
}

/** Puts the camera there. `feet` = where the friend stands (world). */
export function placeFinishCamera(camera, { frame, x, z }, feet, groundY) {
  _aim.copy(feet).y += FRIEND_HEIGHT / 2;
  camera.fov = frame.fov;
  camera.position.set(x, Math.max(feet.y + 1.6, groundY(x, z) + 1), z);
  camera.lookAt(_aim);
  // Aim beside the friend, so that it ends up in its part of the screen.
  const half = camera.position.distanceTo(_aim) * Math.tan((frame.fov * Math.PI) / 360);
  _right.setFromMatrixColumn(camera.matrix.compose(camera.position, camera.quaternion, camera.scale), 0);
  _up.setFromMatrixColumn(camera.matrix, 1);
  _aim.addScaledVector(_right, (1 - 2 * frame.x) * half * camera.aspect).addScaledVector(_up, (2 * frame.y - 1) * half);
  camera.lookAt(_aim);
  camera.updateProjectionMatrix();
}
