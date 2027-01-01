/**
 * The ring of clothes that lies on the snow around the friend in the Style Studio: its measures, where its circles
 * stand, and what the buttons of the panel and the 3D ring tell each other (Snow360StudioCircles.jsx draws it).
 */
/** All relative to the friend's height: how far the ring is from the middle, how wide its band is, and how big a circle. */
export const CIRCLE = 0.62, BAND = 0.05, ORB = 0.215;
/** How high the camera stands to see the ring around the feet, as an angle. */
export const RING_RISE = 0.44;
/** In the meadow's tent it stays lower, so that the canopy does not hide the friend's head. */
export const TENT_RISE = 0.17;
/** From so low the ring looks narrow: a little smaller, the circles still stand side by side. flat: the sine of the camera's angle. */
export const orbSize = (flat) => ORB * Math.min(1, 0.73 + 0.64 * flat);

/**
 * One panel is open at a time. open: the Style Studio is there; shown: and no lookbook covers the ring. items: the circles
 * ({ id, short, icon }). angle: which of them is wanted in front, may lie in between and go round and round; now: which one is.
 * at: the friend's feet and height, { x, y, z, tall, ready }; ready goes to 1 while the camera arrives.
 * buttons, floor: elements of the page that lie over the circles and over the snow in front, moved along by the 3D ring.
 * step: pixels from the front circle to the next one. hot: the circle under the mouse. held: a finger turns the ring.
 */
export const STUDIO_RING = { open: false, shown: false, items: [], angle: 0, now: 0, at: null, buttons: [], floor: null, step: 90, hot: -1, held: false };

/**
 * How long the way around the ring is up to each of 180 steps, as the camera sees it: a flat oval (`flat`: the sine of the
 * camera's angle) whose front comes closer (`near`: the ring's radius, from the camera's distance) and looks bigger.
 * Measured in circles of that size, so that neighbours keep the same gap everywhere. It starts at the front.
 */
export function wayAround(flat, near = 0) {
  const step = Math.PI / 90, seen = (a) => { const size = 1 / (1 - near * Math.sqrt(1 - flat * flat) * Math.cos(a)); return [Math.sin(a) * size, Math.cos(a) * flat * size, size]; };
  const way = [0]; let last = seen(0);
  for (let i = 1; i <= 180; i++) { const next = seen(i * step); way.push(way[i - 1] + Math.hypot(next[0] - last[0], next[1] - last[1]) * 2 / (next[2] + last[2])); last = next; }
  return way;
}
/** The angle after this part (0 to 1) of the way around: equal steps, so nothing hides behind its neighbour at the narrow ends. */
export function evenStep(part, way) {
  const goal = (part - Math.floor(part)) * way[180];
  let i = 0;
  while (i < 179 && way[i + 1] < goal) i++;
  return (i + (goal - way[i]) / (way[i + 1] - way[i] || 1)) * Math.PI / 90;
}

/** The turn that brings circle `index` to the front on the shorter way. */
export const shortWay = (angle, index, count) => index + count * Math.round((angle - index) / count);

/** The outermost points of a friend with its ring, [x to both sides, y, z], for the camera; `tall` in metres. */
export function ringOutline(tall) {
  const points = [[0.3 * tall, 1.03 * tall, 0]];
  for (let i = 0; i <= 12; i++) {
    const a = (i / 12) * Math.PI, far = CIRCLE * tall, x = Math.sin(a) * far, z = Math.cos(a) * far;
    points.push([x + ORB * tall * 0.5, ORB * tall * 0.5, z], [x, 0, z], [x, ORB * tall * 1.1, z]);
  }
  return points;
}
