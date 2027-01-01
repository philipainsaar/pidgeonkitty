/**
 * The round head of a friend, after the user's pictures: a soft reshaping of the space around the head, in rest space (metres,
 * feet at the origin, +z is the face). Everything in that space moves together, so a hat, glasses or hair that fits the head as
 * it was modelled fits the round head too, and nothing that was outside the head gets inside.
 *
 *   The friend itself   is reshaped once, when its small file is made (tools/character/split_friends.mjs).
 *   What it wears       is reshaped while it is fitted (snow360OutfitFit.js).
 *
 * The files in public/models/alien-<friend>-wardrobe.glb and all clothes keep the shape they were made with: tools and new
 * clothes work with that one.
 *
 * Of each head, as lists over the height y (`from`, then every `step`):
 *   edge, deep   half its width and half its depth as modelled, round the line `middle` (x and z)
 *   left, right  how much further out its sides go (left is x < 0), and front, back the same for the face and the back of the head
 *   drop         how far everything moves down, eyes and nose the most
 *   lean         how far a high arm leans out, to pass beside the wider cheeks (radians, snow360PoseLayers.js)
 */
const HEAD = { // the same for all: they were modelled with one head
  middle: [0.0025, 0.07], from: 0.56, step: 0.06,
  //      .56    .62    .68     .74     .80     .86    .92    .98    1.04   1.10   1.16   1.22   1.28   1.34   1.40   1.46   1.52   1.58   1.64
  edge:  [0.450, 0.440, 0.390,  0.325,  0.341,  0.381, 0.418, 0.432, 0.435, 0.428, 0.423, 0.421, 0.420, 0.416, 0.406, 0.400, 0.400, 0.400, 0.400],
  deep:  [0.300, 0.260, 0.260,  0.306,  0.335,  0.355, 0.362, 0.370, 0.367, 0.355, 0.335, 0.300, 0.270, 0.250, 0.250, 0.250, 0.250, 0.250, 0.250],
  front: [0,     0,     0.006,  0.014,  0.014,  0.012, 0.008, 0.004, 0.003, 0.004, 0.006, 0.007, 0.006, 0.004, 0.001, 0,     0,     0,     0],
  back:  [0,     0,     -0.005, -0.014, -0.002, 0.005, 0.013, 0.018, 0.020, 0.018, 0.012, 0.004, 0,     0,     0,     0,     0,     0,     0],
};
const HEADS = {
  "alien-cat": {
    ...HEAD, lean: 0.42,
    left:  [0, 0.008, 0.032, 0.057, 0.059, 0.05, 0.041, 0.041, 0.044, 0.045, 0.045, 0.044, 0.044, 0.043, 0.042, 0.04, 0.028, 0.012, 0],
    right: [0, 0.012, 0.04, 0.072, 0.077, 0.067, 0.054, 0.053, 0.056, 0.057, 0.057, 0.056, 0.056, 0.055, 0.053, 0.05, 0.035, 0.015, 0],
    drop:  [0, 0, 0, 0.002, 0.013, 0.028, 0.036, 0.037, 0.036, 0.032, 0.026, 0.018, 0.008, -0.004, -0.014, -0.019, -0.02, -0.02, -0.02],
  },
  "alien-bear": {
    ...HEAD, lean: 0.5,
    left:  [0, 0.008, 0.032, 0.056, 0.063, 0.063, 0.058, 0.052, 0.048, 0.047, 0.047, 0.046, 0.045, 0.044, 0.042, 0.037, 0.025, 0.01, 0],
    right: [0, 0.012, 0.045, 0.08, 0.085, 0.082, 0.075, 0.067, 0.062, 0.061, 0.061, 0.06, 0.059, 0.057, 0.054, 0.048, 0.032, 0.013, 0],
    drop:  [0, 0, 0, 0, 0.002, 0.006, 0.008, 0.007, 0.004, 0, -0.005, -0.011, -0.017, -0.023, -0.027, -0.026, -0.022, -0.02, -0.02],
  },
  "alien-lamb": {
    ...HEAD, lean: 0.5,
    left:  [0, 0.008, 0.032, 0.056, 0.063, 0.063, 0.058, 0.052, 0.048, 0.047, 0.047, 0.046, 0.045, 0.044, 0.042, 0.037, 0.025, 0.01, 0],
    right: [0, 0.012, 0.045, 0.08, 0.085, 0.082, 0.075, 0.067, 0.062, 0.061, 0.061, 0.06, 0.059, 0.057, 0.054, 0.048, 0.032, 0.013, 0],
    drop:  [0, 0, 0, 0, 0.002, 0.006, 0.008, 0.007, 0.004, 0, -0.005, -0.011, -0.017, -0.023, -0.027, -0.026, -0.022, -0.02, -0.02],
  },
  "alien-tiger": { // the widest cheeks
    ...HEAD, lean: 0.58,
    left:  [0, 0.011, 0.044, 0.08, 0.099, 0.106, 0.104, 0.098, 0.094, 0.092, 0.091, 0.09, 0.088, 0.086, 0.083, 0.072, 0.048, 0.02, 0],
    right: [0, 0.011, 0.044, 0.08, 0.099, 0.106, 0.104, 0.098, 0.094, 0.092, 0.091, 0.09, 0.088, 0.086, 0.083, 0.072, 0.048, 0.02, 0],
    drop:  [0, 0, 0, -0.002, -0.006, -0.011, -0.015, -0.019, -0.023, -0.031, -0.042, -0.055, -0.068, -0.079, -0.087, -0.086, -0.08, -0.074, -0.07],
  },
  "alien-kangaroo": {
    ...HEAD, lean: 0.3,
    left:  [0, 0.003, 0.012, 0.022, 0.03, 0.033, 0.029, 0.021, 0.015, 0.012, 0.012, 0.012, 0.012, 0.012, 0.012, 0.01, 0.007, 0.003, 0],
    right: [0, 0.006, 0.023, 0.042, 0.048, 0.049, 0.044, 0.035, 0.028, 0.025, 0.025, 0.025, 0.025, 0.025, 0.024, 0.021, 0.014, 0.006, 0],
    drop:  [0, 0, 0, -0.002, -0.005, -0.009, -0.012, -0.013, -0.013, -0.012, -0.01, -0.007, -0.004, -0.001, 0, 0, 0, 0, 0],
  },
  "alien-koala": {
    ...HEAD, lean: 0.38,
    left:  [0, 0.005, 0.018, 0.032, 0.042, 0.047, 0.047, 0.045, 0.043, 0.042, 0.042, 0.042, 0.042, 0.041, 0.04, 0.034, 0.022, 0.01, 0],
    right: [0, 0.008, 0.029, 0.052, 0.06, 0.064, 0.063, 0.06, 0.058, 0.057, 0.057, 0.057, 0.057, 0.056, 0.054, 0.047, 0.031, 0.013, 0],
    drop:  [0, 0, 0, -0.002, -0.006, -0.011, -0.016, -0.019, -0.021, -0.023, -0.025, -0.028, -0.031, -0.034, -0.036, -0.037, -0.037, -0.037, -0.037],
  },
  "alien-penguin": { // a high crown
    ...HEAD, lean: 0.58,
    edge:  [...HEAD.edge.slice(0, 9), 0.425, 0.405, 0.375, 0.335, 0.3, 0.29, 0.29, 0.29, 0.29, 0.29], // no ears beside its crown
    left:  [0, 0.013, 0.05, 0.09, 0.099, 0.095, 0.085, 0.077, 0.073, 0.073, 0.074, 0.075, 0.074, 0.07, 0.062, 0.05, 0.034, 0.014, 0],
    right: [0, 0.015, 0.056, 0.1, 0.112, 0.108, 0.097, 0.089, 0.085, 0.085, 0.086, 0.086, 0.085, 0.08, 0.07, 0.056, 0.038, 0.016, 0],
    drop:  [0, 0, 0, 0, 0, 0, 0, 0, -0.005, -0.017, -0.034, -0.055, -0.076, -0.094, -0.107, -0.11, -0.11, -0.11, -0.11],
  },
};

/** A smooth curve through evenly spaced values (Catmull-Rom); it stays level before the first and after the last. */
function along(list, at) {
  const i = Math.floor(at), t = at - i, v = (k) => list[Math.min(list.length - 1, Math.max(0, k))];
  const [a, b, c, d] = [v(i - 1), v(i), v(i + 1), v(i + 2)];
  return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
}

/** How much a place takes part: hardly anything in the middle of the head, all of it at the edge, and less and less beyond it, so a wide collar or helmet keeps its own shape. */
const FADE = 0.3;
const share = (s) => (s < 1 ? s ** 3 : (1 + (3 + 1 / FADE) * (s - 1)) * Math.exp((1 - s) / FADE));

function move(head, x, y, z, out) {
  const at = (y - head.from) / head.step, side = x - head.middle[0], depth = z - head.middle[1];
  out[0] = x + Math.sign(side) * along(side < 0 ? head.left : head.right, at) * share(Math.abs(side) / along(head.edge, at));
  out[1] = y - along(head.drop, at);
  out[2] = z + Math.sign(depth) * along(depth < 0 ? head.back : head.front, at) * share(Math.abs(depth) / along(head.deep, at));
  return out;
}

export const hasHeadShape = (friend) => friend in HEADS;
export const armLean = (friend) => HEADS[friend]?.lean || 0;

/** The places `position` (x, y, z, x, ...) on the round head of `friend`: a new list, or the same one when its head stays as it is. */
export function onHeadShape(friend, position) {
  const head = HEADS[friend];
  if (!head) return position;
  const now = Float32Array.from(position), spot = [0, 0, 0];
  for (let i = 0; i < now.length; i += 3) {
    if (position[i + 1] <= head.from) continue;
    now.set(move(head, position[i], position[i + 1], position[i + 2], spot), i);
  }
  return now;
}

/** The directions `normal` of the surface at `position` (as modelled) after the reshaping; the same list when nothing of it is near the head. */
export function turnHeadShape(friend, position, normal) {
  const head = HEADS[friend], H = 1e-4;
  if (!head) return normal;
  let now = normal;
  const a = [0, 0, 0], b = [0, 0, 0], at = [0, 0, 0], ways = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  for (let i = 0; i < normal.length; i += 3) {
    if (position[i + 1] <= head.from) continue;
    if (now === normal) now = Float32Array.from(normal);
    for (let c = 0; c < 3; c++) { // where a small step along x, y and z leads
      for (let k = 0; k < 3; k++) at[k] = position[i + k];
      at[c] += H; move(head, at[0], at[1], at[2], a);
      at[c] -= 2 * H; move(head, at[0], at[1], at[2], b);
      for (let k = 0; k < 3; k++) ways[c][k] = (a[k] - b[k]) / (2 * H);
    }
    for (let k = 0; k < 3; k++) {
      const p = (k + 1) % 3, q = (k + 2) % 3;
      let sum = 0;
      for (let c = 0; c < 3; c++) {
        const u = ways[(c + 1) % 3], v = ways[(c + 2) % 3];
        sum += normal[i + c] * (u[p] * v[q] - u[q] * v[p]);
      }
      b[k] = sum;
    }
    const long = Math.hypot(b[0], b[1], b[2]) || 1;
    for (let k = 0; k < 3; k++) now[i + k] = b[k] / long;
  }
  return now;
}
