/**
 * What lives under water in the snow meadow: where corals, seaweed, starfish and clams are, and how the gummy fish swim. Only numbers;
 * Snow360MeadowDeep.jsx draws it, snow360Dive.js swims round what is hard.
 *
 *   PLANTS                       { kind, x, y, z, turn, size, tone, sand, r?, top? }; with `r` it is something to bump into, up to the height `top`;
 *                                `sand`: it lies in the sand of the pond, else on the tiles of the pool
 *   bedAt(x, z), leans(x, z, r)  the ground that is drawn there, with the sand on it; how it slopes under something `r` wide: [along x, along z]
 *   createShoal()                { fish, step(dt, friend) }; every fish { x, y, z, turn, tip, size, tone, fast }
 */
import { POND, POOL_MID, bare } from "./snow360Meadow.js";

const { PI, sin, cos, abs, min, max, hypot, atan2 } = Math;
/** 1 while the camera is under water: haze, light and sounds go by it. */
export const UNDER = { value: 0 };
/** Seen from below, the surface hides what is above it: for `onBeforeRender` of the water. */
export const hides = (renderer, scene, camera, geometry, material) => { material.depthWrite = UNDER.value > 0.5; };
export const deepAt = (x, z) => POND.level - bare(x, z);
const seeded = (seed) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

/** The ground as it is drawn: in the pond there is wavy sand on it. */
export const bedAt = (x, z) => bare(x, z) + (hypot(x - POND.x, z - POND.z) < POND.r * 1.06 ? 0.022 + 0.007 * sin(x * 17 + 2.2 * sin(z * 3.1)) * sin(z * 5 + x * 2) : 0);
/** How the ground slopes there, on the whole, under something `r` wide. */
export function leans(x, z, r) { let dx = 0, dz = 0; for (let i = 0; i < 12; i++) { const a = (i / 6) * PI, h = bare(x + r * sin(a), z + r * cos(a)); dx += h * sin(a); dz += h * cos(a); } return [dx / (6 * r), dz / (6 * r)]; }
/** The sleepy face on the tiles stays free. */
const onFace = (x, z) => ((x - POOL_MID.x) / 4.1) ** 2 + ((z - POOL_MID.z - 0.6) / 1.8) ** 2 < 1;
/** So wide each of them lies there. */
export const LIES = { clam: 0.45, shell: 0.1, star: 0.12, pebble: 0.05 };

/** What grows in each: [kind, how many, how deep the water there is at least and at most, room around it, how big, how steep the ground may be]. What only lies there would roll down where it is steep; starfish hold on. */
const BEDS = [
  { x: POND.x, z: POND.z, r: 5, seed: 41, sand: true, grows: [["clam", 1, 2.9, 3.1, 0.7, [1, 1], 0.12], ["branch", 6, 1.5, 2.6, 0.7, [0.75, 1.15]], ["tubes", 4, 1.6, 2.8, 0.65, [0.7, 1.1]], ["weed", 17, 1.15, 3, 0.32, [0.55, 1.15]], ["star", 7, 1.1, 3, 0.35, [0.8, 1.2]], ["shell", 6, 2, 3.1, 0.3, [0.7, 1.2], 0.9], ["pebble", 26, 0.7, 3.1, 0.16, [0.5, 1.5]]] },
  { x: POOL_MID.x, z: POOL_MID.z, r: 7, seed: 77, grows: [["clam", 1, 3, 3.3, 1, [1.1, 1.1], 0.03], ["branch", 7, 1.6, 3.3, 0.8, [0.8, 1.2]], ["tubes", 5, 1.6, 3.3, 0.7, [0.75, 1.15]], ["weed", 18, 1.3, 3.3, 0.34, [0.6, 1.2]], ["star", 8, 1.3, 3.3, 0.4, [0.85, 1.25]], ["shell", 6, 3, 3.3, 0.34, [0.8, 1.2], 0.1], ["pebble", 14, 3, 3.3, 0.2, [0.6, 1.4], 0.1]] },
];
const HARD = { branch: [0.17, 0.5], tubes: [0.17, 0.4], clam: [0.3, 0.26] };
export const PLANTS = BEDS.flatMap((bed) => {
  const any = seeded(bed.seed), list = [];
  for (const [kind, count, least, most, room, [small, big], steep = 9] of bed.grows) {
    for (let n = 0, tries = 0; n < count && tries < 900; tries++) {
      const a = any() * 2 * PI, far = bed.r * any() ** 0.5, x = bed.x + far * sin(a), z = bed.z + far * cos(a), deep = deepAt(x, z), turn = any() * 2 * PI, tone = any(), size = small + (big - small) * any();
      if (deep < least || deep > most || (!bed.sand && onFace(x, z)) || hypot(...leans(x, z, LIES[kind] ?? 0.1)) > steep || list.some((one) => hypot(one.x - x, one.z - z) < max(room, one.room) + (one.kind === kind && HARD[kind] ? 0.55 : 0))) continue;
      const y = bare(x, z), hard = HARD[kind]; list.push({ kind, x, y, z, turn, size, tone, room, sand: Boolean(bed.sand), ...(hard && { r: hard[0] * size, top: y + hard[1] * size }) }); n++;
    }
  }
  return list;
});

/** How near a fish lets the friend come, and how it swims: metres and seconds. */
export const FISH = { shy: 1.05, calm: 0.45, dart: 2.6, bold: 2.6, round: 0.95 };
const HOMES = [{ x: POND.x, z: POND.z, r: 2.3, count: 11, seed: 5 }, { x: POOL_MID.x, z: POOL_MID.z, r: 4, count: 15, seed: 9 }];

/** Small groups that wander about. They flee from whoever comes fast, and come to look at whoever keeps still. */
export function createShoal(share = 1) {
  const fish = HOMES.flatMap((home, k) => { const any = seeded(home.seed); return Array.from({ length: Math.round(home.count * share) }, (_, i) => {
    const a = any() * 2 * PI, far = home.r * any(); return { home, k, i, group: i % 3, x: home.x + far * sin(a), z: home.z + far * cos(a), y: POND.level - 1.1 - 0.6 * any(), vx: 0, vy: 0, vz: 0, turn: a, tip: 0, size: 0.8 + 0.6 * any(), tone: (i % 3) / 3 + 0.12 * any(), own: any() * 6.3, fast: 0, flees: 0 };
  }); });
  let time = 0, still = 0;
  function step(dt, friend = null) {
    time += dt; const d = friend?.dives ?? null, calm = d && friend.speed < 0.35 && abs(d.up) < 0.3; still = calm ? min(6, still + dt) : max(0, still - 3 * dt);
    for (const f of fish) {
      const { home, own } = f, a = time * (0.16 + 0.05 * f.group) + f.group * 2.1 + home.seed, mid = { x: home.x + home.r * 0.75 * sin(a) * (1 + 0.2 * sin(a * 2.3)), z: home.z + home.r * 0.6 * cos(a * 1.13), y: POND.level - 1.15 - 0.35 * f.group - 0.25 * sin(a * 1.7) };
      let gx = mid.x + 0.55 * sin(own + time * 0.5) - f.x, gy = mid.y + 0.3 * sin(own * 2 + time * 0.4) - f.y, gz = mid.z + 0.55 * cos(own * 1.4 + time * 0.43) - f.z, go = FISH.calm + 0.2 * sin(own + time);
      const px = d ? f.x - d.x : 9, py = d ? f.y - d.y : 9, pz = d ? f.z - d.z : 9, off = hypot(px, py, pz) || 1e-6;
      f.flees = max(0, f.flees - dt);
      if (d && off < FISH.shy + 0.35 * friend.speed && !calm) f.flees = 0.55; // away!
      if (f.flees > 0 && off < 3) { gx = px / off; gy = 0.35 * (py / off); gz = pz / off; go = FISH.dart * (0.4 + f.flees); }
      else if (d && still > 2.2 && off < FISH.bold && f.i % 2 === 0) { // round and round whoever hovers there
        const b = atan2(px, pz) + 0.75, wide = FISH.round + 0.2 * sin(own); gx = d.x + wide * sin(b) - f.x; gz = d.z + wide * cos(b) - f.z; gy = d.y + 0.35 * sin(own + time * 0.7) - f.y; go = 0.62;
      }
      const long = hypot(gx, gy, gz) || 1e-6, k = min(1, dt * (f.flees > 0 ? 7 : 1.9)), near = min(1, 0.35 + long);
      f.vx += ((gx / long) * go * near - f.vx) * k; f.vy += ((gy / long) * go * 0.6 * near - f.vy) * k; f.vz += ((gz / long) * go * near - f.vz) * k;
      f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt;
      const low = bare(f.x, f.z) + 0.24, high = POND.level - 0.2; // never through the ground, never out of the water
      if (low > high - 0.1) { const out = hypot(home.x - f.x, home.z - f.z) || 1; f.x += ((home.x - f.x) / out) * dt * 1.6; f.z += ((home.z - f.z) / out) * dt * 1.6; }
      f.y = min(high, max(min(low, high), f.y)); f.fast = hypot(f.vx, f.vz);
      if (f.fast > 0.03) { const to = atan2(f.vx, f.vz) - f.turn; f.turn += atan2(sin(to), cos(to)) * min(1, dt * (f.flees > 0 ? 14 : 5)); } f.tip += (-atan2(f.vy, max(0.25, f.fast)) - f.tip) * min(1, dt * 5);
    }
  }
  return { fish, step };
}

/** The surface seen from below: straight above the bright sky comes through, farther off it is a mirror of the deep. `n` is its slope there. */
export const BELOW = /* glsl */ `
  vec3 below(vec3 place, vec3 n, float night) {
    vec3 eye = normalize(cameraPosition - place); float up = abs(eye.y), ripple = dot(n.xz, vec2(3.4, 2.6)), window = smoothstep(0.42, 0.8, up + ripple * 0.55);
    vec3 colour = mix(vec3(0.36, 0.77, 0.89), vec3(0.93, 1.0, 1.0), window) + smoothstep(0.1, 0.34, ripple) * vec3(0.22, 0.17, 0.2) + smoothstep(0.12, 0.4, -ripple) * vec3(0.12, 0.02, 0.1);
    return colour * mix(vec3(1.0), vec3(0.40, 0.44, 0.78), night);
  }`;
