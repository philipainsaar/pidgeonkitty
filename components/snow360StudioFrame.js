/**
 * How the Style Studio camera frames the friend: from the free pixels of the screen to where the camera stands.
 */
const HATS = 1.12; // over the friend's stored height: hoods, hats and antenna bounce
const WIDTH = 0.74; // of a resting friend, relative to that height
const MOVES = 0.95; // of the free room: breathing, swinging antennae and small moves need the rest

/** What the header and the ring of categories leave free on computers, tablets and upright phones. */
function usualRoom(vw, vh) {
  const top = Math.min(vw <= 620 ? 108 : 140, vh * 0.2);
  const ring = vw <= 620 ? Math.min(190, Math.max(157, vh * 0.24))
    : vw <= 900 ? Math.min(234, Math.max(164, vh * 0.23))
      : Math.min(252, Math.max(180, vh * 0.24));
  return { left: vw * 0.05, right: vw * 0.95, top, bottom: Math.max(top + vh * 0.35, vh - ring - 14) };
}

// A ball of directions: the outermost point of an outfit in each of them is all the camera needs to know.
const DIRECTIONS = [];
for (const up of [-75, -45, -15, 15, 45, 75]) {
  for (const around of [0, 45, 90, 135, 180]) {
    const [a, b] = [(up * Math.PI) / 180, (around * Math.PI) / 180];
    DIRECTIONS.push([Math.cos(a) * Math.sin(b), Math.sin(a), Math.cos(a) * Math.cos(b)]);
  }
}

function outermost(p) {
  const far = new Float64Array(DIRECTIONS.length).fill(-Infinity);
  const at = new Uint32Array(DIRECTIONS.length);
  for (let i = 0; i < p.length; i += 3) {
    const x = Math.abs(p[i]), y = p[i + 1], z = p[i + 2];
    for (let k = 0; k < DIRECTIONS.length; k++) {
      const d = DIRECTIONS[k];
      const reach = x * d[0] + y * d[1] + z * d[2];
      if (reach > far[k]) { far[k] = reach; at[k] = i; }
    }
  }
  return [...new Set(at)].flatMap((i) => [Math.abs(p[i]), p[i + 1], p[i + 2]]);
}
const measured = new WeakMap(); // positions -> their outermost points: every piece is measured once

/** The outline of a dressed friend: its outermost points [x, y, z] (x to both sides). positions: one array of x, y, z per piece. */
export function outlineOf(positions, lift = 0) {
  const all = positions.filter((p) => p.length).flatMap((p) => measured.get(p) || measured.set(p, outermost(p)).get(p));
  const flat = all.length ? outermost(all) : [];
  return Array.from({ length: flat.length / 3 }, (_, i) => [flat[3 * i], flat[3 * i + 1] + lift, flat[3 * i + 2]]);
}

/**
 * room: the free pixels beside or above the panel, or null for the usual place between header and ring.
 * stored: the friend's stored height in metres. outline: of the outfit, in metres, once it is on; the friend looks to -z.
 * dir: { x, y, z } from the friend to the camera (length 1). tanV: tangent of half the camera's vertical angle.
 * Returns the height the camera looks at, its distance (both in metres), and where that point goes on the screen (-1 to 1).
 */
export function frameFriend({ vw, vh, room, stored, outline, dir, tanV }) {
  const free = room || usualRoom(vw, vh);
  const [high, broad] = [free.bottom - free.top, free.right - free.left];
  const lens = vh / (2 * tanV); // pixels for one metre, one metre away
  const place = (middle, distance, x, y) => ({ middle, distance, x: (2 * x) / vw - 1, y: 1 - (2 * y) / vh });
  if (!room || !outline) {
    const tall = stored * HATS;
    return place(tall / 2, lens / Math.min(high / tall, broad / (tall * WIDTH)), (free.left + free.right) / 2, (free.top + free.bottom) / 2);
  }

  const middle = Math.max(...outline.map((p) => p[1])) / 2;
  const flat = Math.hypot(dir.x, dir.z);
  const right = [dir.z / flat, 0, -dir.x / flat];
  const up = [-dir.x * dir.y / flat, flat, -dir.z * dir.y / flat];
  const dot = (a, x, y, z) => a[0] * x + a[1] * y + a[2] * z;
  const seen = (distance) => {
    const box = { left: 0, right: 0, top: 0, bottom: 0 }; // pixels around the middle
    for (const [side, y, z] of outline) {
      for (const x of [side, -side]) {
        const k = lens / Math.max(0.2, distance - dot([dir.x, dir.y, dir.z], x, y - middle, z));
        const [h, v] = [k * dot(right, x, y - middle, z), k * dot(up, x, y - middle, z)];
        box.left = Math.max(box.left, -h); box.right = Math.max(box.right, h);
        box.top = Math.max(box.top, v); box.bottom = Math.max(box.bottom, -v);
      }
    }
    return box;
  };
  let distance = (lens * middle * 2) / high;
  let box;
  for (let i = 0; i < 8; i++) {
    box = seen(distance);
    distance *= Math.max((box.top + box.bottom) / (high * MOVES), (box.left + box.right) / (broad * MOVES));
  }
  // In the middle of the screen; aside only as far as the clothes need it.
  const x = Math.max(free.left + box.left, Math.min(free.right - box.right, vw / 2));
  return place(middle, distance, x, (free.top + free.bottom + box.top - box.bottom) / 2);
}

/**
 * Slides the whole picture, so that what the camera looks at lands where `shot` says. (Turning the camera instead would
 * stretch a friend at the side of the screen.) blend: 0 is the usual picture, 1 the Style Studio's.
 */
export function slideView(camera, shot, vw, vh, blend = 1) {
  if (blend > 0) camera.setViewOffset(vw, vh, (-shot.x * vw * blend) / 2, (shot.y * vh * blend) / 2, vw, vh);
  else if (camera.view?.enabled) camera.clearViewOffset();
}
