/**
 * What friends leave behind in the snow: prints of bare paws, shoes and hands, the dent where somebody sat, the furrow of a rolled snowball.
 * Each is pressed in with real depth, lit by the sun of the meadow, and fills up softly with snow until nothing is left.
 *
 *   outlineOf(points)            the edge of a sole, from places on it ([across, forward] in metres)
 *   printHeights({ ... })        how deep the snow is pressed, as a picture: only numbers, so Node can test it
 *   measureSoles(character, at)  both soles as this friend stands there, in whatever shoes: a new pair needs nothing here
 *   createPrints()               a createSpots() mesh; `kind` of a print: FOOT, PAW or SEAT
 *   createFurrow()               the track behind the snowball
 */
import { BufferAttribute, BufferGeometry, DataTexture, DoubleSide, LinearFilter, LinearMipmapLinearFilter, Mesh, ShaderMaterial, Vector3 } from "three";
import { createSpots } from "./snow360Spots.js";
import { FRIEND_IN_VIEW, GONE } from "./snow360LookThrough.js";

export const FOOT = 0, PAW = 1, SEAT = 2;
/** Half the width of each picture, in metres, and its points across. */
export const HALF = [0.36, 0.17, 0.42], SIZE = 192;
const DEEP = [0.036, 0.022, 0.038], LOW = -0.06, HIGH = 0.03, STEEP = 2; // what 0 and 255 stand for
/** Seconds: a print stays as it is, then snow fills it. */
export const STAYS = 10, FILLS = 14;

const { PI, abs, atan2, cos, exp, floor, hypot, max, min, sin, round } = Math;
const smooth = (a, b, v) => { const u = min(1, max(0, (v - a) / (b - a))); return u * u * (3 - 2 * u); };
const hash = (x, y) => { const h = sin(x * 127.1 + y * 311.7) * 43758.5453; return h - floor(h); };
const noise = (x, y) => { const i = floor(x), j = floor(y), u = smooth(0, 1, x - i), v = smooth(0, 1, y - j); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v; };

/** The edge around places on a sole, drawn tight like a rubber band: its middle and how far it reaches to every side. Holes and gaps do not matter. */
export function outlineOf(points, ways = 48) {
  const range = (k) => points.reduce(([least, most], point) => [min(least, point[k]), max(most, point[k])], [Infinity, -Infinity]), [xs, zs] = [range(0), range(1)];
  const x = (xs[0] + xs[1]) / 2, z = (zs[0] + zs[1]) / 2, turns = Array.from({ length: ways }, (_, k) => (k / ways) * 2 * PI);
  const far = turns.map((t) => { const s = sin(t), c = cos(t); return points.reduce((most, point) => max(most, s * (point[0] - x) + c * (point[1] - z)), 0); });
  let reach = turns.map((t) => turns.reduce((least, other, k) => { const c = cos(other - t); return c > 0.05 ? min(least, far[k] / c) : least; }, Infinity));
  for (let i = 0; i < 2; i++) reach = reach.map((r, k) => (reach[(k + ways - 1) % ways] + 2 * r + reach[(k + 1) % ways]) / 4);
  return { x, z, half: [(xs[1] - xs[0]) / 2, (zs[1] - zs[0]) / 2], reach };
}
export const oval = (a, b, ways = 48) => ({ x: 0, z: 0, half: [a, b], reach: Array.from({ length: ways }, (_, k) => { const t = (k / ways) * 2 * PI; return 1 / hypot(sin(t) / a, cos(t) / b); }) });

/** What is pressed in deeper, on a sole from -1 to 1 [across, forward, wide, long, turned]; across > 0 is the outer side of the left foot. */
const PADS = {
  // cat and tiger: a round pad and four toes
  paw: [[0, -0.24, 0.5, 0.33], [-0.3, -0.4, 0.29, 0.27], [0.3, -0.4, 0.29, 0.27], [-0.62, 0.2, 0.2, 0.23, -0.35], [-0.24, 0.58, 0.22, 0.25, -0.1], [0.24, 0.58, 0.22, 0.25, 0.1], [0.62, 0.2, 0.2, 0.23, 0.35]],
  // bear: a broad pad and five toes in a row
  bear: [[0, -0.12, 0.7, 0.28], [0, -0.42, 0.44, 0.34], [-0.66, 0.33, 0.17, 0.19, -0.5], [-0.38, 0.6, 0.18, 0.2, -0.25], [0, 0.7, 0.18, 0.2], [0.38, 0.6, 0.18, 0.2, 0.25], [0.66, 0.33, 0.17, 0.19, 0.5]],
  // koala: a thumb on the inner side, for branches
  koala: [[0.06, -0.27, 0.58, 0.42], [-0.64, 0.12, 0.24, 0.19, 0.7], [-0.24, 0.56, 0.18, 0.27, -0.1], [0.16, 0.64, 0.18, 0.26], [0.54, 0.42, 0.18, 0.25, 0.35]],
  // kangaroo: a long heel, one big toe in the middle
  kangaroo: [[0, -0.36, 0.42, 0.46], [0, 0.5, 0.25, 0.4], [0.5, 0.27, 0.19, 0.32, 0.2], [-0.48, 0.25, 0.15, 0.26, -0.2]],
  // penguin: three webbed toes with little claws
  penguin: [[0, -0.42, 0.42, 0.3], [-0.36, 0.2, 0.17, 0.55, -0.32], [0, 0.26, 0.18, 0.6], [0.36, 0.2, 0.17, 0.55, 0.32]],
  // lamb: a little cloven hoof, two drops side by side
  lamb: [[-0.35, 0.02, 0.3, 0.74, 0.13], [0.35, 0.02, 0.3, 0.74, -0.13]],
  hand: [[0, -0.2, 0.55, 0.42], [-0.62, 0.26, 0.21, 0.24, -0.4], [-0.23, 0.62, 0.22, 0.24, -0.1], [0.23, 0.62, 0.22, 0.24, 0.1], [0.62, 0.26, 0.21, 0.24, 0.4]],
  seat: [[-0.42, 0, 0.52, 0.86], [0.42, 0, 0.52, 0.86]],
};
export const PADS_OF = { "alien-bear": "bear", "alien-koala": "koala", "alien-kangaroo": "kangaroo", "alien-penguin": "penguin", "alien-lamb": "lamb" };

/** How far outside a five-pointed star. */
const star = (x, z, r) => { const part = 0.4 * PI, a = ((atan2(x, z) + 6 * PI + part / 2) % part) - part / 2; return hypot(x, z) - r * (1 - 0.5 * (abs(a) / (part / 2)) ** 0.8); };

/** How high the snow lies in one print (0 = as before), SIZE x SIZE, from the back left to the front right. */
export function printHeights({ outline, half, deep, pads = null, sole = false, soft = 1, seed = 1 }) {
  const heights = new Float32Array(SIZE * SIZE), ways = outline.reach.length, [a, b] = outline.half;
  const reach = (angle) => { const t = ((angle / (2 * PI)) * ways + ways) % ways, i = floor(t), u = t - i; return outline.reach[i % ways] * (1 - u) + outline.reach[(i + 1) % ways] * u; };
  // Crumbs that fell beside it
  const crumbs = Array.from({ length: 11 }, (_, i) => { const t = hash(i, seed) * 2 * PI, far = reach(t) + 0.018 + 0.035 * hash(i, seed + 3) ** 2; return [far * sin(t), far * cos(t), 0.003 + 0.0055 * hash(i, seed + 5) ** 2]; });
  for (let j = 0; j < SIZE; j++) for (let i = 0; i < SIZE; i++) {
    const x = ((i + 0.5) / SIZE * 2 - 1) * half, z = ((j + 0.5) / SIZE * 2 - 1) * half, angle = atan2(x, z), r = hypot(x, z);
    const rough = noise(x * 70 + seed * 7, z * 70) - 0.5, lumps = noise(x * 26 + seed, z * 26 + 5) - 0.5, uneven = noise(4 + 2.6 * cos(angle) + seed, 4 + 2.6 * sin(angle));
    const d = r - reach(angle) + 0.003 * rough + 0.007 * lumps + 0.006 * (uneven - 0.5); // metres outside the edge
    if (d > 0.08 * soft) continue;
    let h = -deep * (1 - smooth(-0.016 * soft, 0.011 * soft, d)) * (1 + 0.16 * lumps);
    // The snow that had to go somewhere: a low rim, higher behind, where the foot pushes off.
    h += (0.0045 + 0.007 * uneven) * (1 + 0.5 * max(0, -z / b)) * exp(-(((d - 0.02 * soft) / (0.014 * soft)) ** 2));
    const inner = 1 - smooth(-0.02, -0.007, d);
    if (pads && inner) {
      let pressed = 0;
      for (const [px, pz, wide, long, turned = 0] of PADS[pads]) {
        const dx = x - px * a, dz = z - pz * b, c = cos(turned), s = sin(turned), far = hypot((c * dx - s * dz) / (wide * a), (s * dx + c * dz) / (long * b));
        pressed = max(pressed, 1 - smooth(0.52, 1.16, far + 0.22 * lumps + 0.1 * rough));
      }
      h += inner * (0.013 - 0.025 * pressed); // the fur between them leaves some snow standing
    }
    if (sole && inner) { // grooves, a gap in front of the heel, and a star
      const v = abs(((z + 0.55 * abs(x) + 1) / 0.044) % 1 - 0.5), heel = smooth(-0.3, -0.36, z / b), front = smooth(-0.12, -0.04, z / b), mark = star(x, z - 0.36 * b, 0.42 * a);
      let up = 0.0085 * smooth(0.12, 0.38, v + 0.2 * lumps) * max(heel, front) + 0.011 * (1 - max(heel, front));
      up = up * smooth(0.003, 0.016, mark) + 0.0095 * (1 - smooth(-0.009, 0.001, mark));
      h += inner * up;
    }
    for (const [cx, cz, cr] of crumbs) { const q = hypot(x - cx, z - cz) / (cr * (1 + 0.9 * rough)); if (q < 1) h += 0.6 * cr * (1 - q * q); }
    h += 0.003 * rough * smooth(0.06, 0, d);
    heights[j * SIZE + i] = h * smooth(0, 0.1, 1 - max(abs(x), abs(z)) / half);
  }
  return heights;
}

/** Slope (two colours) and height (the third) of pictures side by side, for the graphics card. */
export function pictureOf(all) {
  const wide = SIZE * all.length, data = new Uint8Array(wide * SIZE * 4), byte = (v) => max(0, min(255, round(v * 255)));
  all.forEach(({ heights, half }, n) => {
    const at = (i, j) => heights[min(SIZE - 1, max(0, j)) * SIZE + min(SIZE - 1, max(0, i))], step = (4 * half) / SIZE;
    for (let j = 0; j < SIZE; j++) for (let i = 0; i < SIZE; i++) {
      const o = (j * wide + n * SIZE + i) * 4;
      data[o] = byte(((at(i + 1, j) - at(i - 1, j)) / step / STEEP) * 0.5 + 0.5); data[o + 1] = byte(((at(i, j + 1) - at(i, j - 1)) / step / STEEP) * 0.5 + 0.5);
      data[o + 2] = byte((at(i, j) - LOW) / (HIGH - LOW)); data[o + 3] = 255;
    }
  });
  return { data, wide, high: SIZE };
}

/**
 * Both soles, seen from above in the friend's own directions, from what stands on the snow now.
 * [{ x, z (from the foot bone to the middle), half, reach }] for each bone of `feet`.
 */
export function measureSoles(character, feet, at, heading) {
  const v = new Vector3(), bone = new Vector3(), c = cos(heading), s = sin(heading);
  return feet.map((name) => {
    const found = [];
    character.getObjectByName(name).getWorldPosition(bone);
    character.traverse((mesh) => {
      const own = mesh.isSkinnedMesh && mesh.visible && !mesh.userData.furShell ? mesh.skeleton.bones.findIndex((b) => b.name === name) : -1;
      if (own < 0) return;
      const { skinIndex, skinWeight, position } = mesh.geometry.attributes, step = Math.ceil(position.count / 30000);
      for (let i = 0; i < position.count; i += step) {
        let weight = 0;
        for (let k = 0; k < 4; k++) if (skinIndex.getComponent(i, k) === own) weight += skinWeight.getComponent(i, k);
        if (weight < 0.5) continue;
        mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld);
        if (v.y < at.y + 0.12) found.push([c * (v.x - bone.x) - s * (v.z - bone.z), s * (v.x - bone.x) + c * (v.z - bone.z), v.y]);
      }
    });
    if (found.length < 12) return oval(0.12, 0.15);
    const low = found.reduce((least, [, , y]) => min(least, y), Infinity);
    return outlineOf(found.filter(([, , y]) => y < low + 0.03));
  });
}

/** Light on pressed snow. The sun of the meadow stands at (-5, 11, -6). */
const SNOW_LIGHT = /* glsl */ `
  const vec3 SUN = vec3(-0.3707, 0.8156, -0.4448);
  float lit(vec2 slope) { return max(0.0, dot(normalize(vec3(-slope.x, 1.0, -slope.y)), SUN)) / SUN.y; }
  // Colour and strength that turn lit snow into snow with this much light (1 = as before).
  vec4 snowTone(float light, float strong) {
    return light < 1.0 ? vec4(0.27, 0.35, 0.64, min(0.92, (1.0 - light) * 0.86) * strong) : vec4(vec3(1.0), min(0.75, (light - 1.0) * 1.5) * strong);
  }
  float grain(vec2 p) { return fract(sin(dot(floor(p), vec2(127.1, 311.7))) * 43758.5453) - 0.5; }`;

const PRINT_FRAGMENT = /* glsl */ `
  uniform sampler2D uPrint; uniform vec3 uHalf;
  varying vec2 vAt; varying float vStrong; varying vec3 vKind; varying vec3 vPlace; varying vec4 vTurn; varying vec2 vSlope;
  ${SNOW_LIGHT}
  ${GONE}
  float lod, level;
  vec4 look(vec2 p) { vec2 at = clamp(p / (2.0 * level) + 0.5, 0.004, 0.996); return textureLod(uPrint, vec2((at.x + vKind.x) / 3.0, at.y), lod); }
  float high(vec2 p) { return (look(p).b * ${(HIGH - LOW).toFixed(3)} + ${LOW.toFixed(3)}) * vStrong; }
  void main() {
    if (gone((viewMatrix * vec4(vPlace, 1.0)).xyz, 0.0)) discard;
    level = vKind.x < 0.5 ? uHalf.x : vKind.x < 1.5 ? uHalf.y : uHalf.z;
    float scale = vTurn.w / level; vec2 p = vAt * level;
    vec2 dx = dFdx(vAt), dy = dFdy(vAt); float a = length(dx), b = length(dy);
    lod = max(0.0, log2(max(min(a, b), max(a, b) * 0.3) * ${(SIZE / 2).toFixed(1)})) + 3.2 * (1.0 - vStrong); // filled with snow it gets softer
    // Down along the look until it meets the snow: that shows how deep the print is.
    vec3 eye = cameraPosition - vPlace; eye.y = max(eye.y - dot(vSlope, eye.xz), 0.16 * length(eye));
    vec2 along = vec2(vTurn.x * eye.x - vTurn.y * eye.z, vTurn.y * eye.x + vTurn.x * eye.z) / (eye.y * scale); along.x *= vTurn.z;
    float y = 0.014, before = 0.0, falls = 1.0; const float down = 0.0052;
    for (int i = 0; i < 13; i++) { // without a way out of the loop: some graphics cards need minutes to prepare one
      float gap = y - high(p + along * y), above = falls * step(0.0, gap);
      y += (falls - above) * clamp(gap / (gap - before - 1e-5), 0.0, 1.0) * down - above * down;
      before = mix(before, gap, above); falls = above;
    }
    vec2 q = p + along * y;
    if (max(abs(q.x), abs(q.y)) > level) discard;
    vec4 here = look(q); vec2 slope = (here.rg * 2.0 - 1.0) * ${STEEP.toFixed(1)} * vStrong; slope.x *= vTurn.z;
    slope = vec2(vTurn.x * slope.x + vTurn.y * slope.y, -vTurn.y * slope.x + vTurn.x * slope.y); // in the world's directions
    float h = (here.b * ${(HIGH - LOW).toFixed(3)} + ${LOW.toFixed(3)}) * vStrong, pressed = smoothstep(-0.004, -0.03, h);
    slope += pressed * 0.22 * vec2(grain(vPlace.xz * 210.0), grain(vPlace.zx * 190.0 + 7.0));
    // The rim's own shadow inside
    vec2 sun = vec2(vTurn.x * SUN.x - vTurn.y * SUN.z, vTurn.y * SUN.x + vTurn.x * SUN.z) / (SUN.y * scale); sun.x *= vTurn.z;
    float shade = 0.0;
    for (int i = 1; i <= 6; i++) { float up = float(i) * 0.0075; shade = max(shade, smoothstep(0.0, 0.007, high(q + sun * up) - h - up)); }
    float light = 0.46 * (1.0 - 0.32 * smoothstep(0.0, -0.05, h)) + 0.54 * lit(slope) * (1.0 - shade);
    vec2 border = smoothstep(vec2(1.0), vec2(0.86), abs(vAt));
    gl_FragColor = snowTone(light, border.x * border.y * smoothstep(0.0, 0.18, vStrong));
    vec2 later = q - vKind.yz; // where a newer print was pressed over this one, only the newer one shows
    if (max(abs(later.x), abs(later.y)) < level * 0.96) gl_FragColor.a *= smoothstep(-0.012, 0.001, look(later).b * ${(HIGH - LOW).toFixed(3)} + ${LOW.toFixed(3)});
    #include <colorspace_fragment>
  }`;

/** All prints of one friend. First `paint({ outline, pads, bareHands })` them, outline from measureSoles and pads a name in PADS or null for shoes; then `press({ x, y, z, turn, slope, kind, mirrored, size, deep })` one after the other. */
export function createPrints(count = 180) {
  const texture = new DataTexture(new Uint8Array(4), 1, 1), picture = { value: texture };
  const mesh = createSpots(count, { turned: true, uniforms: { uPrint: picture, uHalf: { value: new Vector3(...HALF) }, uFriend: FRIEND_IN_VIEW }, fragment: PRINT_FRAGMENT });
  const { dispose } = mesh.userData;
  mesh.userData.paint = ({ outline, pads, bareHands }) => {
    const { data, wide, high } = pictureOf([
      { half: HALF[FOOT], heights: printHeights({ outline, half: HALF[FOOT], deep: DEEP[FOOT], pads, sole: !pads, seed: 2 }) },
      { half: HALF[PAW], heights: printHeights({ outline: oval(0.078, 0.085), half: HALF[PAW], deep: DEEP[PAW], pads: bareHands ? "hand" : null, seed: 9 }) },
      { half: HALF[SEAT], heights: printHeights({ outline: oval(0.25, 0.19), half: HALF[SEAT], deep: DEEP[SEAT], pads: "seat", soft: 2, seed: 5 }) },
    ]);
    picture.value.dispose();
    const next = new DataTexture(data, wide, high); Object.assign(next, { minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, generateMipmaps: true, needsUpdate: true });
    picture.value = next;
  };
  /** How strong a print is at an age from 0 to 1: as it was, then slowly less. */
  mesh.userData.press = ({ kind = FOOT, mirrored = false, size = 1, deep = 1, ...spot }) => {
    for (const old of mesh.userData.alive) if (old && old.kind === kind) {
      const dx = spot.x - old.x, dz = spot.z - old.z, c = cos(old.turn), s = sin(old.turn), scale = old.long / HALF[kind];
      if (hypot(dx, dz) < HALF[kind] && abs(spot.y - old.y) < 0.2) old.cut = [(c * dx - s * dz) / scale * Math.sign(old.wide), (s * dx + c * dz) / scale];
    }
    mesh.userData.add({ life: STAYS + FILLS, strong: (u) => deep * (1 - smooth(STAYS / (STAYS + FILLS), 1, u)), kind, wide: (mirrored ? -1 : 1) * size * HALF[kind], long: size * HALF[kind], ...spot });
  };
  mesh.userData.dispose = () => { picture.value.dispose(); dispose(); };
  return mesh;
}

/** A furrow along the way of something round; it fills up like the prints. `half`: half its width in metres. */
export function createFurrow({ count = 260, half = 0.3, deep = 0.05, every = 0.07 } = {}) {
  const place = new BufferAttribute(new Float32Array(count * 6), 3), look = new BufferAttribute(new Float32Array(count * 8), 4), geometry = new BufferGeometry(); // look: which side, when, and the way across, shorter where the furrow only begins
  geometry.setAttribute("position", place); geometry.setAttribute("look", look);
  const index = []; for (let i = 0; i < count - 1; i++) index.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2);
  geometry.setIndex(index);
  const now = { value: 1 }, material = new ShaderMaterial({
    transparent: true, depthWrite: false, toneMapped: false, side: DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, uniforms: { uNow: now },
    vertexShader: `attribute vec4 look; uniform float uNow; varying float vSide; varying float vStrong; varying vec2 vAcross; varying vec3 vPlace;
      void main() { vSide = look.x; vAcross = look.zw; vPlace = position; float age = uNow - look.y; vStrong = look.y > 0.0 ? 1.0 - smoothstep(${STAYS.toFixed(1)}, ${(STAYS + FILLS).toFixed(1)}, age) : 0.0; vStrong *= length(look.zw); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `varying float vSide; varying float vStrong; varying vec2 vAcross; varying vec3 vPlace;
      ${SNOW_LIGHT}
      float shape(float x) { float d = abs(x), rough = 0.5 + 0.5 * sin(vPlace.x * 23.0 + sin(vPlace.z * 31.0) * 1.7); return -${deep.toFixed(3)} * pow(max(0.0, 1.0 - d * d * 1.75), 0.8) + (0.006 + 0.007 * rough) * exp(-pow((d - 0.8) / 0.09, 2.0)); }
      void main() {
        if (vStrong < 0.002) discard;
        float e = 0.02, h = shape(vSide), rise = (shape(vSide + e) - shape(vSide - e)) / (2.0 * e * ${half.toFixed(3)});
        vec2 slope = vAcross * rise + 0.24 * smoothstep(0.8, 0.5, abs(vSide)) * vec2(grain(vPlace.xz * 150.0), grain(vPlace.zx * 140.0 + 7.0)); slope *= vStrong;
        float light = 0.46 * (1.0 - 0.42 * smoothstep(0.0, -0.045, h) * vStrong) + 0.54 * lit(slope);
        gl_FragColor = snowTone(light, smoothstep(1.0, 0.9, abs(vSide)) * smoothstep(0.0, 0.3, vStrong));
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new Mesh(geometry, material); mesh.frustumCulled = false; mesh.renderOrder = 1;
  let last = null, at = 0, broken = true, been = 0, newest = -Infinity, drawn = false; mesh.onAfterRender = () => { drawn = true; };
  const put = (i, x, y, z, sx, sz, born, k0 = smooth(0, half * 2, been)) => { for (const [k, side] of [[0, -1], [1, 1]]) { const px = x + side * sx * half, pz = z + side * sz * half; place.setXYZ(2 * i + k, px, y(px, pz), pz); look.setXYZW(2 * i + k, side, born, sx * k0, sz * k0); } };
  /** Call it every moment with the place of the ball; `height(x, z)` of the snow. */
  mesh.userData.follow = (x, z, height) => {
    if (!last) { last = { x, z }; return; }
    const dx = x - last.x, dz = z - last.z, far = hypot(dx, dz);
    if (far < every) return;
    last = { x, z };
    if (far > 1) { broken = true; return; }
    been = broken ? 0 : been + far;
    const sx = dz / far, sz = -dx / far, add = (born) => {
      put(at, x, (px, pz) => height(px, pz) + 0.007, z, sx, sz, born); at = (at + 1) % count;
      put(at, x, (px, pz) => height(px, pz) + 0.007, z, sx, sz, 0); // the oldest end is cut off here
    };
    if (broken) add(0);
    broken = false; newest = now.value; add(now.value); place.needsUpdate = look.needsUpdate = true;
  };
  mesh.userData.update = (dt) => { now.value += dt; mesh.visible = !drawn || now.value - newest < STAYS + FILLS; }; // filled up it costs nothing
  mesh.userData.dispose = () => { geometry.dispose(); material.dispose(); };
  return mesh;
}
