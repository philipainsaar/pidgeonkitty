/**
 * Goggles are worn up, on the forehead, the hood or the hat (that is how they were made), or over the eyes.
 *
 * An outfit remembers this as `goggles`: "eyes", or null for up. It stays when the goggles are taken off, and counts for all of them.
 * placeGoggles() puts them there. Over the eyes the frame comes down in one stiff piece, tilted upright, with the strap along the head below
 * the ears. On a hat, and with the strap round a hood, they go as far out as that needs.
 * It works in rest space (metres, feet at the origin, +z is the face) on the head all six friends were modelled with; the round head
 * (snow360HeadShape.js) comes afterwards.
 */
export const GOGGLES = Object.freeze(["rainbow-goggles", "panda-goggles", "cherry-chalet-goggles", "bubblegum-goggles", "sugar-punk-goggles", "popgirl-art-glasses", "popgirl-stage-glasses", "popgirl-tuft-glasses", "surfpop-soda-glasses", "surfpop-club-glasses", "surfpop-shark-glasses", "axolotl-diving-mask", "axolotl-sleep-mask"]);
const FOR_CAPS = new Set(["bubblegum-goggles", "sugar-punk-goggles", "popgirl-art-glasses", "popgirl-stage-glasses", "popgirl-tuft-glasses", "surfpop-soda-glasses", "surfpop-club-glasses", "surfpop-shark-glasses", "axolotl-diving-mask", "axolotl-sleep-mask"]); // made to sit on a cap or on hair, with a shape of its own for the eyes; the others were made for the thick hoods

export const isGoggles = (id) => GOGGLES.includes(id);
export const cleanGoggles = (value) => (value === "eyes" ? "eyes" : null);
/** Does a friend look through goggles in this outfit? */
export const overEyes = (outfit) => cleanGoggles(outfit?.goggles) === "eyes" && isGoggles(outfit?.accessory);

/**
 * Where the goggles of an outfit go: null without goggles, else { eyes, round, bare }: over the eyes or up; whether they make room for what is
 * on the head; and whether they start from the shape for the bare head (NoHood_Fit). hat: the item on the head; hooded: is there a hood?
 */
export function gogglesFit(outfit, hat, hooded) {
  if (!isGoggles(outfit?.accessory)) return null;
  if (hat?.aboveGoggles) hat = null; // a hat they are worn under
  const cap = !!hat?.overGoggles; // goggles over the eyes go under its edge
  if (overEyes(outfit)) return { eyes: true, round: hooded && !cap, bare: !FOR_CAPS.has(outfit.accessory) && (!hooded || cap) };
  if (FOR_CAPS.has(outfit.accessory)) return { eyes: false, round: (hooded || !!hat) && !cap, bare: !hooded && !hat };
  const round = !!hat && (!hooded || cap);
  return { eyes: false, round, bare: !hooded || round };
}

const HEAD = { x: 0, y: 0.9926, z: 0.0662, r: [0.4338, 0.3824, 0.3787] }; // its middle and how far it reaches
const EYES = 3; // degrees above the middle of the head
const LEAN = 0.05; // how far the frame leans back in front of the eyes (radians)
const BEHIND = 6; // where the strap runs at the back, in degrees above the middle
const STIFF = Object.fromEntries([...FOR_CAPS].map((id) => [id, [80, 108]])), USUAL = [66, 100]; // up to here (degrees from the front) all is stiff, from there on it lies along the head
const DEG = 180 / Math.PI;

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const reach = (dx, dy, dz) => 1 / Math.hypot(dx / HEAD.r[0], dy / HEAD.r[1], dz / HEAD.r[2]);
/** Seen from the middle of the head: how far to the side, how high (degrees), how far off its surface. */
function onHead(x, y, z) {
  const [a, b, c] = [x - HEAD.x, y - HEAD.y, z - HEAD.z];
  const far = Math.hypot(a, b, c) || 1;
  return { side: Math.atan2(a / HEAD.r[0], c / HEAD.r[2]) * DEG, high: Math.atan2(b / HEAD.r[1], Math.hypot(a / HEAD.r[0], c / HEAD.r[2])) * DEG, off: far - reach(a / far, b / far, c / far) };
}
function atHead(side, high, off) {
  const a = side / DEG, b = high / DEG;
  const d = [Math.cos(b) * Math.sin(a) * HEAD.r[0], Math.sin(b) * HEAD.r[1], Math.cos(b) * Math.cos(a) * HEAD.r[2]];
  const long = Math.hypot(...d);
  return [HEAD.x + d[0] + (d[0] / long) * off, HEAD.y + d[1] + (d[1] / long) * off, HEAD.z + d[2] + (d[2] / long) * off];
}

// How far something stands off the head, all around it: one number for every CELL degrees to the side and up.
const CELL = 5, AROUND = 360 / CELL, UPWARD = 24, LOWEST = -60;
const cellOf = (side, high) => [((side + 180) / CELL + AROUND) % AROUND, Math.min(UPWARD - 1, Math.max(0, (high - LOWEST) / CELL))];
function widened(map, how) {
  return map.map((_, i) => {
    const a = i % AROUND, h = (i - a) / AROUND, near = [];
    for (let da = -1; da <= 1; da++) for (let dh = -1; dh <= 1; dh++) near.push(map[Math.min(UPWARD - 1, Math.max(0, h + dh)) * AROUND + ((a + da + AROUND) % AROUND)]);
    return how(near);
  });
}
const most = (list) => Math.max(...list), mean = (list) => list.reduce((sum, x) => sum + x, 0) / list.length;
function read(map, side, high) {
  const [a, h] = cellOf(side, high), a0 = Math.floor(a), h0 = Math.floor(h), u = a - a0, v = h - h0;
  const at = (x, y) => map[Math.min(UPWARD - 1, y) * AROUND + (x % AROUND)];
  return (at(a0, h0) * (1 - u) + at(a0 + 1, h0) * u) * (1 - v) + (at(a0, h0 + 1) * (1 - u) + at(a0 + 1, h0 + 1) * u) * v;
}
/**
 * What the goggles go round: { wall, brim, inside }. wall: how far it stands off the head everywhere, without the brim. brim(side): how high (y)
 * a brim is there, or -Infinity. inside: it is a wide helmet, the goggles are worn in it. on: [{ position, index }]
 */
function around(on, eyes) {
  const points = [], ROW = 0.01, ROWS = 40, LOW = 0.9;
  const add = (x, y, z) => { const p = onHead(x, y, z); if (p.high > LOWEST && p.off < 0.5) points.push([p, y, Math.hypot(x - HEAD.x, z - HEAD.z)]); };
  for (const { position: p, index } of on) {
    for (let i = 0; i < p.length; i += 3) add(p[i], p[i + 1], p[i + 2]);
    for (let i = 0; i < index.length; i += 3) { // the middle of every triangle, for large ones
      const [a, b, c] = [3 * index[i], 3 * index[i + 1], 3 * index[i + 2]];
      add((p[a] + p[b] + p[c]) / 3, (p[a + 1] + p[b + 1] + p[c + 1]) / 3, (p[a + 2] + p[b + 2] + p[c + 2]) / 3);
    }
  }
  const front = points.filter(([{ side, high }]) => Math.abs(side) < 30 && high > 35 && high < 55);
  const inside = !eyes && front.length > 0 && front.every(([{ off }]) => off > 0.1);
  // A brim: going down, what is on the head suddenly reaches much further out.
  const sectors = 18, brims = new Array(sectors + 1).fill(-Infinity), of = (side) => Math.round(Math.abs(side) / (180 / sectors));
  if (!eyes && !inside) {
    const wide = brims.map(() => new Array(ROWS).fill(0));
    for (const [{ side }, y, r] of points) { const row = Math.floor((y - LOW) / ROW); if (row >= 0 && row < ROWS) wide[of(side)][row] = Math.max(wide[of(side)][row], r); }
    wide.forEach((rows, k) => {
      for (let row = Math.round((1.25 - LOW) / ROW); row >= 0; row--) {
        const above = Math.max(rows[row + 3], rows[row + 4], rows[row + 5]);
        if (above && rows[row] > above + 0.06) { brims[k] = LOW + (row + 1) * ROW; break; }
      }
    });
  }
  const brim = (side) => brims[of(side)];
  const map = new Array(AROUND * UPWARD).fill(-0.15);
  for (const [{ side, high, off }, y] of points) {
    if (y < brim(side) + 0.005 || off > 0.3) continue;
    const [a, h] = cellOf(side, high).map(Math.round), k = h * AROUND + (a % AROUND);
    if (off > map[k]) map[k] = off;
  }
  return { wall: widened(map, most), brim, inside };
}

/** Where the goggles whose points are `position` go: a function (x, y, z) -> [x, y, z]. */
function wayOf(position, on, { id, eyes, round }) {
  const count = position.length / 3, [FRAME, STRAP] = STIFF[id] || USUAL;
  // The frame in front: its middle, and how it leans (the longest direction of its points, seen from the side).
  let n = 0, my = 0, mz = 0, yy = 0, yz = 0, zz = 0;
  const seen = Array.from({ length: count }, (_, i) => onHead(position[3 * i], position[3 * i + 1], position[3 * i + 2]));
  const front = (i) => Math.abs(seen[i].side) < 40;
  for (let i = 0; i < count; i++) if (front(i)) { n++; my += position[3 * i + 1]; mz += position[3 * i + 2]; }
  my /= n; mz /= n;
  for (let i = 0; i < count; i++) if (front(i)) { const y = position[3 * i + 1] - my, z = position[3 * i + 2] - mz; yy += y * y; yz += y * z; zz += z * z; }
  const lean = -0.5 * Math.atan2(2 * yz, yy - zz);
  const { off } = onHead(0, my, mz);
  const [, ty, tz] = atHead(0, EYES, off);
  const turn = lean - LEAN, cos = Math.cos(turn), sin = Math.sin(turn);
  const stiff = (x, y, z) => { const a = y - my, b = z - mz; return [x, ty + a * cos - b * sin, tz + a * sin + b * cos]; };

  // The strap: the middle of its height as it was, all the way round, and where it goes.
  const STEP = 6, low = new Array(32).fill(Infinity), top = new Array(32).fill(-Infinity);
  let edge = 0, edges = 0;
  for (let i = 0; i < count; i++) {
    const side = Math.abs(seen[i].side), k = Math.round(side / STEP);
    if (side > FRAME - 8 && side < FRAME + 8) { edge += onHead(...stiff(position[3 * i], position[3 * i + 1], position[3 * i + 2])).high; edges++; }
    low[k] = Math.min(low[k], seen[i].high); top[k] = Math.max(top[k], seen[i].high);
  }
  edge = edges ? edge / edges : EYES;
  let last = 0;
  const middle = low.map((a, k) => { if (a < Infinity) last = (a + top[k]) / 2; return last; });
  for (let soft = 0; soft < 2; soft++) for (let k = 1; k < 30; k++) middle[k] = (middle[k - 1] + 2 * middle[k] + middle[k + 1]) / 4;
  const was = (side) => { const k = Math.min(30.999, side / STEP), i = Math.floor(k); return middle[i] + (middle[i + 1] - middle[i]) * (k - i); };
  const lying = (x, y, z) => {
    const p = onHead(x, y, z), side = Math.abs(p.side);
    return atHead(p.side, edge + (BEHIND - edge) * smooth(FRAME - 10, 172, side) + p.high - was(side), p.off);
  };
  const lowered = (x, y, z) => {
    const k = smooth(FRAME, STRAP, Math.abs(onHead(x, y, z).side));
    if (k === 0) return stiff(x, y, z);
    if (k === 1) return lying(x, y, z);
    const a = stiff(x, y, z), b = lying(x, y, z);
    return a.map((v, c) => v + (b[c] - v) * k);
  };
  const asMade = eyes && !FOR_CAPS.has(id) ? lowered : (x, y, z) => [x, y, z];
  if (!round || !on.length) return asMade;
  const { wall, brim, inside } = around(on, eyes);
  if (inside) return asMade;

  // A brim carries them: the frame slides up until it stands on it, not leaning back more than UPRIGHT; the strap rises along.
  const UPRIGHT = 0.4, turnedBy = (angle, y, z, cy, cz) => { const b = y - cy, c = z - cz, cos = Math.cos(angle), sin = Math.sin(angle); return [cy + b * cos + c * sin, cz + c * cos - b * sin]; };
  const spun = (angle, y, z) => {
    if (!angle) return [y, z];
    const a = angle / DEG, mid = turnedBy(a, my, mz, HEAD.y, HEAD.z), back = Math.min(a, Math.max(0, lean + a - UPRIGHT));
    return turnedBy(-back, ...turnedBy(a, y, z, HEAD.y, HEAD.z), ...mid);
  };
  let slide = 0;
  const bins = 36, bin = (side) => Math.min(bins - 1, Math.floor(Math.abs(side) / 5)), rise = new Array(bins).fill(0);
  if (!eyes) {
    const low = new Array(bins).fill(Infinity), heel = [];
    for (let i = 0; i < count; i++) {
      const { side } = seen[i], y = position[3 * i + 1];
      low[bin(side)] = Math.min(low[bin(side)], y);
      if (Math.abs(side) < 45 && brim(side) > -Infinity) heel.push([y, position[3 * i + 2], brim(side) - 0.02]); // its lowest edge may sink into the brim
    }
    while (slide < 18 && heel.some(([y, z, at]) => spun(slide, y, z)[0] < at)) slide++;
    const edgeRise = HEAD.r[2] * Math.cos(FRAME / DEG) * Math.sin(slide / DEG);
    for (let k = 0; k < bins; k++) { const side = 5 * k + 2.5; rise[k] = Math.max(edgeRise * (1 - smooth(FRAME, 180, side)), low[k] < Infinity ? Math.min(0.1, brim(side) + 0.004 - low[k]) : 0); }
    for (let soft = 0; soft < 4; soft++) for (let k = 1; k < bins; k++) rise[k] = (rise[k - 1] + rise[k] + rise[Math.min(bins - 1, k + 1)]) / 3;
  }
  const rises = (side) => { const a = Math.min(bins - 1.001, Math.max(0, Math.abs(side) / 5 - 0.5)), i = Math.floor(a); return rise[i] + (rise[i + 1] - rise[i]) * (a - i); };
  const start = eyes ? asMade : (x, y, z) => {
    const { side } = onHead(x, y, z), k = smooth(FRAME - 4, STRAP, Math.abs(side)), [b, c] = spun(slide, y, z);
    return [x, b + (y + rises(side) - b) * k, c + (z - c) * k];
  };

  // Out, as far as what they go round needs. The inner side of the strap and of the frame must clear it.
  const points = [], inner = new Array(bins).fill(Infinity), MARGIN = 0.011;
  for (let i = 0; i < count; i++) {
    const p = onHead(...start(position[3 * i], position[3 * i + 1], position[3 * i + 2]));
    points.push(p);
    inner[bin(p.side)] = Math.min(inner[bin(p.side)], p.off);
  }
  for (let k = 1; k < bins; k++) if (inner[k] === Infinity) inner[k] = inner[k - 1];
  const least = !eyes && (slide > 0 || FOR_CAPS.has(id)) ? -0.06 : 0; // on a hat they also come closer
  const need = widened(widened(widened(wall.map((off, i) => Math.max(least, off + MARGIN - inner[bin((i % AROUND) * CELL - 180)])), most), mean), mean);
  // It goes under single bumps, such as hair buns.
  const along = points.filter(({ side }) => Math.abs(side) > STRAP - 15).map(({ side, high }) => read(need, side, high)).sort((a, b) => a - b), highest = (along[along.length >> 1] || 0) + 0.035;
  // The frame stays in one piece and moves straight out; in front of the eyes its sides also give way.
  const [, fy, fz] = start(0, my, mz), ahead = eyes ? [0, 0, 1] : [0, fy - HEAD.y, fz - HEAD.z], far = Math.hypot(...ahead), gives = (side) => Math.min(1, Math.max(0, Math.abs(side) - 15) / (FRAME - 15));
  // Its soft back may sink in, its front (the frame and the glass) must stay out.
  let outer = new Array(AROUND * UPWARD).fill(-Infinity);
  const cell = (side, high) => { const [a, h] = cellOf(side, high).map(Math.round); return h * AROUND + (a % AROUND); };
  for (const { side, high, off } of points) { const k = cell(side, high); outer[k] = Math.max(outer[k], off); }
  outer = widened(outer, most);
  const gaps = [];
  for (const { side, high, off } of points) {
    const k = cell(side, high);
    if (Math.abs(side) < FRAME - 6 && off > outer[k] - 0.035) gaps.push([side, wall[k] + 0.004 - off]);
  }
  const straight = (side) => Math.max(0.6, Math.cos(side / DEG));
  let out = least, flare = 0;
  for (const [side, gap] of gaps) if (!eyes || Math.abs(side) < 35) out = Math.max(out, gap / straight(side));
  out = Math.min(out, eyes ? 0.09 : 0.2);
  if (eyes) for (const [side, gap] of gaps) if (Math.abs(side) >= 35) flare = Math.max(flare, (gap - out * Math.cos(side / DEG)) / gives(side));
  flare = Math.min(flare, 0.12);
  return (x, y, z) => {
    const p = start(x, y, z), { side, high } = onHead(...p), k = smooth(FRAME - 4, STRAP, Math.abs(side));
    const from = [p[0] - HEAD.x, p[1] - HEAD.y, p[2] - HEAD.z], long = Math.hypot(...from) || 1;
    const round = Math.min(highest, read(need, side, high)) * k + flare * gives(side) * (1 - k), frame = out * (1 - k);
    return p.map((v, c) => v + (from[c] / long) * round + (ahead[c] / far) * frame);
  };
}

/**
 * Puts goggles where they are worn. parts: [{ position, normal }] in rest space, all pieces of one pair; on: [{ position, index }], what is
 * on the head; way: { id, eyes, round } (gogglesFit). Returns the parts again with new positions, and new directions where there were any.
 */
export function placeGoggles(parts, on, way) {
  const all = new Float32Array(parts.reduce((sum, { position }) => sum + position.length, 0));
  let at = 0;
  for (const { position } of parts) { all.set(position, at); at += position.length; }
  const to = wayOf(all, on, way), H = 1e-4;
  return parts.map(({ position, normal }) => {
    const now = new Float32Array(position.length), turned = normal && new Float32Array(normal.length);
    for (let i = 0; i < position.length; i += 3) {
      const p = [position[i], position[i + 1], position[i + 2]];
      now.set(to(...p), i);
      if (!turned) continue;
      const steps = [0, 1, 2].map((c) => { // where a small step along x, y and z leads
        const a = p.slice(), b = p.slice(); a[c] += H; b[c] -= H;
        const u = to(...a), v = to(...b);
        return u.map((x, k) => (x - v[k]) / (2 * H));
      });
      const across = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
      const sides = [across(steps[1], steps[2]), across(steps[2], steps[0]), across(steps[0], steps[1])];
      const n = [0, 1, 2].map((k) => normal[i] * sides[0][k] + normal[i + 1] * sides[1][k] + normal[i + 2] * sides[2][k]), long = Math.hypot(...n) || 1;
      turned.set(n.map((x) => x / long), i);
    }
    return { position: now, normal: turned };
  });
}
