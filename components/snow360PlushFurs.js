/**
 * The two furs of the friends (snow360PlushCoat.js): what the hairs look like and how light falls through them.
 *   TUFTS    longer hairs that stand together in little tufts, grown here once
 *   VELVET   a short, even, curly pile like on a Sylvanian doll, from a drawn picture ("plush": { "velvet": true }, the cat)
 * Of each fur: name, tile = metres its picture covers, length = metres that the longest hairs stand off the skin, layers
 * (fewest: on phones and slow computers),
 * slope = the steepest slope the picture can hold, bend = how much the hairs bend the light, raised = how far stars and noses
 * stand out, glow = light that comes out again, shade = GLSL from `own` (the painted colour) and `hair` (x: height, y: tone) to `fur`.
 */
import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RGBAFormat, RepeatWrapping } from "three";

const byte = (v) => Math.max(0, Math.min(255, Math.round(255 * v)));

/** The picture of a fur, repeating without a seam. Red and green: how the hairs slope. Blue: how high they are. Alpha: how light each hair is. */
function hairTexture(size) {
  const texture = new DataTexture(new Uint8Array(4 * size * size).fill(128), size, size, RGBAFormat); // plain, until paintHairs
  texture.name = "snow360-plush-hairs";
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

/** `soft`: the heights without single pixels, for light that bends over tufts and strands. */
function paintHairs(texture, { high, light, soft }, { length, tile, slope }) {
  const { data: pixels, width: size } = texture.image, wrap = size - 1, steep = length / (2 * tile / size) / (2 * slope);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const at = y * size + x, row = y * size;
    pixels[4 * at] = byte(0.5 + steep * (soft[row + ((x + 1) & wrap)] - soft[row + ((x - 1) & wrap)]));
    pixels[4 * at + 1] = byte(0.5 + steep * (soft[((y + 1) & wrap) * size + x] - soft[((y - 1) & wrap) * size + x]));
    pixels[4 * at + 2] = byte(high[at]);
    pixels[4 * at + 3] = byte(light[at]);
  }
  texture.needsUpdate = true;
  return texture;
}

/** Every spot becomes the middle of the 2 * reach + 1 around it, across and down, over the edges as well. */
function blur(from, size, reach) {
  const wrap = size - 1, share = 1 / (2 * reach + 1), across = new Float32Array(size * size), both = new Float32Array(size * size);
  for (let row = 0; row < size * size; row += size) {
    let sum = 0;
    for (let d = -reach; d <= reach; d++) sum += from[row + (d & wrap)];
    for (let x = 0; x < size; x++) {
      across[row + x] = sum * share;
      sum += from[row + ((x + reach + 1) & wrap)] - from[row + ((x - reach) & wrap)];
    }
  }
  const sums = new Float64Array(size); // whole rows at once: much faster than column by column
  for (let d = -reach; d <= reach; d++) for (let x = 0, row = (d & wrap) * size; x < size; x++) sums[x] += across[row + x];
  for (let y = 0; y < size; y++) {
    const row = y * size, next = ((y + reach + 1) & wrap) * size, last = ((y - reach) & wrap) * size;
    for (let x = 0; x < size; x++) {
      both[row + x] = sums[x] * share;
      sums[x] += across[next + x] - across[last + x];
    }
  }
  return both;
}

// ---- tufts ---------------------------------------------------------------------------------------------------------

const SIZE = 512; // pixels of the picture of hairs
const TILE = 0.2;
const HAIRS = 13000;
const BUNCHES = 120; // about 1.8 cm each
const UNDERCOAT = 0.25; // up to this height there is a hair everywhere

let grown = null;
/** Grows the hairs, each from its root along a small curve to its tip. high: 0 to 1, light: one tone per hair, root: the way back to where it grows (pixels). */
function growHairs() {
  if (grown) return grown;
  let seed = 7;
  const random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return (seed >>> 4) / 268435456; };
  const wrap = SIZE - 1, cell = SIZE / Math.sqrt(BUNCHES), near = (a) => a - SIZE * Math.round(a / SIZE);
  const high = new Float32Array(SIZE * SIZE), light = new Float32Array(SIZE * SIZE).fill(0.5), root = new Float32Array(2 * SIZE * SIZE);
  const tufts = [];
  for (let i = 0; i < BUNCHES; i++) { // of some random places the one furthest from all others: even, but in no rows
    let best = null, most = -1;
    for (let k = 0; k < 12; k++) {
      const x = random() * SIZE, y = random() * SIZE, away = Math.min(Infinity, ...tufts.map((one) => Math.hypot(near(one.x - x), near(one.y - y))));
      if (away > most) { most = away; best = { x, y }; }
    }
    // Where its hairs come together: a little to some side and down, as gravity combs them.
    tufts.push({ ...best, dx: 0.45 * (random() - 0.5) * cell, dy: (0.4 * (random() - 0.5) - 0.24) * cell, tall: 0.82 + 0.18 * random(), tone: random() });
  }
  for (let i = 0; i < HAIRS; i++) {
    const x0 = random() * SIZE, y0 = random() * SIZE;
    let tuft = null, far = Infinity;
    for (const one of tufts) {
      const away = Math.hypot(near(one.x - x0), near(one.y - y0));
      if (away < far) { far = away; tuft = one; }
    }
    const toX = 0.3 * (near(tuft.x - x0) + tuft.dx) + 26 * (random() - 0.5), toY = 0.3 * (near(tuft.y - y0) + tuft.dy) - 6 + 26 * (random() - 0.5);
    const bendX = 0.4 * toX + 14 * (random() - 0.5), bendY = 0.4 * toY + 14 * (random() - 0.5);
    const tall = tuft.tall * (1 - 0.2 * Math.min(1, far / (0.75 * cell)) ** 1.6) * (0.6 + 0.4 * random());
    const wide = 1.25 + 0.65 * random(), tone = 0.35 * tuft.tone + 0.65 * random(), steps = Math.ceil(1.5 * Math.hypot(toX, toY)) + 6;
    for (let k = 0; k <= steps; k++) {
      const s = k / steps, x = 2 * s * (1 - s) * bendX + s * s * toX, y = 2 * s * (1 - s) * bendY + s * s * toY;
      const r = wide * (1 - 0.5 * s * s), up = 0.3 + (tall - 0.3) * s ** 0.8, R = Math.ceil(r);
      const cx = Math.round(x0 + x), cy = Math.round(y0 + y), ox = cx - x0 - x, oy = cy - y0 - y;
      for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
        const off = ((dx + ox) ** 2 + (dy + oy) ** 2) / (r * r);
        if (off > 1) continue;
        const now = up - 0.13 * off, at = ((cy + dy) & wrap) * SIZE + ((cx + dx) & wrap);
        if (now > high[at]) { high[at] = now; light[at] = tone; root[2 * at] = -x; root[2 * at + 1] = -y; }
      }
    }
  }
  // Every height as often as every other: the pile thins out evenly from the dense undercoat to the longest tips.
  const order = Uint32Array.from({ length: SIZE * SIZE }, (_, i) => i).sort((a, b) => high[a] - high[b]);
  order.forEach((at, i) => { high[at] = UNDERCOAT + (1 - UNDERCOAT) * i / order.length; });
  return (grown = { high, light, root });
}

/** The way from a place on the body (metres, in the axes of its own points) to the root of the hair that covers it, as [x, y, z]. */
export function hairRoot(x, y, z, nx, ny, nz) {
  const { high, root } = growHairs(), wrap = SIZE - 1;
  const at = (a, b, shift) => (Math.floor((b / TILE + shift) * SIZE) & wrap) * SIZE + (Math.floor((a / TILE + shift) * SIZE) & wrap);
  const sides = [at(z, y, 0), at(x, z, 0.37), at(x, y, 0.71)];
  const share = [nx, ny, nz].map((n, i) => Math.abs(n) ** 6 * (0.15 + high[sides[i]]) ** 2);
  const best = share.indexOf(Math.max(...share)), [a, b] = [root[2 * sides[best]] * TILE / SIZE, root[2 * sides[best] + 1] * TILE / SIZE];
  return best === 0 ? [0, b, a] : best === 1 ? [a, 0, b] : [a, b, 0];
}

export const TUFTS = {
  name: "tufts", tile: TILE, length: 0.017, layers: 12, fewest: 5, slope: 4,
  bend: 0.32, raised: 0.016, glow: [0.22, 0.4, 0.2],
  // Dark and strong in colour between the hairs, light at their tips. White fur has warm shadows.
  shade: /* glsl */ `
    float lit = ( hair.x - ${UNDERCOAT} ) / ${(1 - UNDERCOAT).toFixed(2)};
    vec3 deep = own * mix( vec3( 1.0 ), own, 0.5 ) * mix( vec3( 1.0 ), vec3( 1.0, 0.94, 0.87 ), white ) * 0.8;
    vec3 tip = mix( own, vec3( 1.0 ), 0.03 ) * ( 1.14 + 0.1 * white );
    vec3 fur = mix( deep, tip, lit ) * ( 0.92 + 0.16 * hair.y );
    // Towards the outline one looks through more and more hairs: the colour gets deeper.
    fur *= mix( vec3( 1.0 ), own, 0.4 * across * across * ( 1.0 - 0.7 * uPlushLayer ) );`,
  picture() {
    if (!this.texture) {
      const { high, light } = growHairs();
      this.texture = paintHairs(hairTexture(SIZE), { high, light, soft: blur(blur(high, SIZE, 2), SIZE, 2) }, this);
    }
    return this.texture;
  },
};

// ---- velvet --------------------------------------------------------------------------------------------------------

const PILE = 1024; // pixels of the drawn picture: public/models/velvet-fur.webp, grey, repeats without a seam
const PILE_UNDERCOAT = 0.2;

/** The fibres in the drawn picture (its grey, 0 to 255): light ones lie on top. */
export function readPile(grey, size) {
  const n = grey.length, light = new Float32Array(n), fine = new Float32Array(n), high = new Float32Array(n);
  for (let i = 0; i < n; i++) light[i] = grey[i] / 255;
  const clouds = blur(blur(light, size, 14), size, 14), sharp = blur(light, size, 1); // larger light and dark patches are no fibres
  // Every height as often as every other: the pile thins out evenly from the dense undercoat to the longest fibres.
  const STEPS = 4096, count = new Uint32Array(STEPS + 1);
  for (let i = 0; i < n; i++) {
    fine[i] = Math.max(0, Math.min(STEPS - 1, Math.floor((sharp[i] - clouds[i] + 0.5) * STEPS)));
    count[fine[i] + 1]++;
  }
  for (let i = 0; i < STEPS; i++) count[i + 1] += count[i];
  for (let i = 0; i < n; i++) high[i] = PILE_UNDERCOAT + (1 - PILE_UNDERCOAT) * count[fine[i]] / n;
  return { high, light, soft: blur(blur(high, size, 1), size, 1) };
}

export const VELVET = {
  name: "velvet", tile: 0.6, length: 0.009, layers: 8, fewest: 3, slope: 2,
  bend: 0.14, raised: 0.006, glow: [0.24, 0.55, 0.25],
  // Nearly even in colour. Towards the outline light shines through the fluff.
  shade: /* glsl */ `
    vec3 deep = own * mix( vec3( 1.0 ), own, 0.22 ) * mix( vec3( 1.0 ), vec3( 1.0, 0.95, 0.9 ), white ) * 0.9;
    #ifdef PLUSH_STRONG
      float pale = smoothstep( 0.0, 0.16, white ); // strong colours stay strong, only pale fur gets a white shine
    #else
      float pale = uFurNew > 0.5 ? smoothstep( 0.0, 0.16, white ) : 1.0; // in new colours (snow360FriendColours.js) like the others
    #endif
    vec3 tip = mix( own, vec3( 1.0, 0.98, 0.86 ), 0.03 + 0.06 * pale ) * 1.17;
    vec3 fur = mix( deep, tip, hair.y );
    fur = mix( fur, mix( own, vec3( 1.0, 0.99, 0.88 ), 0.03 + 0.27 * pale ) * 1.16, 0.55 * across * across * across );`,
  picture() {
    if (!this.texture) {
      this.texture = hairTexture(PILE);
      this.load();
    }
    return this.texture;
  },
  /** Resolves when the picture is there. Without it the friend looks smooth, but fine. */
  load() {
    this.ready ??= typeof document === "undefined" ? Promise.resolve() : (async () => {
      const image = new Image();
      image.src = "/models/velvet-fur.webp";
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = PILE;
      const context = canvas.getContext("2d", { willReadFrequently: true });
      context.drawImage(image, 0, 0, PILE, PILE);
      const { data } = context.getImageData(0, 0, PILE, PILE);
      paintHairs(this.picture(), readPile(Uint8Array.from({ length: PILE * PILE }, (_, i) => data[4 * i]), PILE), this);
    })().catch((error) => console.error("SNOW360: the picture of the velvet fur could not be loaded:", error));
    return this.ready;
  },
};

// ---- wool ----------------------------------------------------------------------------------------------------------

const CURLS = 210; // about 1.4 cm each

let spun = null;
/** Lays the curls: little locks of fine fibres, each rolled up like a snail shell, close together as on a real lamb. */
function spinCurls() {
  if (spun) return spun;
  let seed = 23;
  const random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return (seed >>> 4) / 268435456; };
  const wrap = SIZE - 1, cell = SIZE / Math.sqrt(CURLS), near = (a) => a - SIZE * Math.round(a / SIZE);
  const high = new Float32Array(SIZE * SIZE), light = new Float32Array(SIZE * SIZE).fill(0.5), curls = [];
  for (let i = 0; i < CURLS; i++) {
    let best = null, most = -1;
    for (let k = 0; k < 14; k++) {
      const x = random() * SIZE, y = random() * SIZE, away = Math.min(Infinity, ...curls.map((one) => Math.hypot(near(one.x - x), near(one.y - y))));
      if (away > most) { most = away; best = { x, y }; }
    }
    curls.push(best);
  }
  const dab = (x, y, r, up, tone) => {
    const R = Math.ceil(r), cx = Math.round(x), cy = Math.round(y);
    for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
      const off = ((cx + dx - x) ** 2 + (cy + dy - y) ** 2) / (r * r);
      if (off > 1) continue;
      const now = up - 0.1 * off, at = ((cy + dy) & wrap) * SIZE + ((cx + dx) & wrap);
      if (now > high[at]) { high[at] = now; light[at] = tone; }
    }
  };
  for (const { x, y } of curls) {
    const r = cell * (0.62 + 0.14 * random()), way = random() < 0.5 ? -1 : 1, from = 2 * Math.PI * random(), turns = 1.5 + 0.7 * random(), flat = 0.78 + 0.22 * random(), lean = Math.PI * random(), tall = 0.82 + 0.18 * random();
    for (let f = 0; f < 15; f++) { // the fibres of one lock
      const side = 2 * random() - 1, tone = 0.25 + 0.5 * random() + 0.25 * (1 - side * side), wave = 6 * random(), loose = 0.05 * (random() - 0.5), steps = 120;
      for (let k = 0; k <= steps; k++) {
        const s = k / steps, a = from + way * 2 * Math.PI * turns * s, far = r * ((1 - 0.86 * s) + 0.115 * side * (1 - 0.5 * s) + 0.025 * Math.sin(wave + 9 * s) + loose);
        const px = far * Math.cos(a), py = far * Math.sin(a) * flat, c = Math.cos(lean), d = Math.sin(lean);
        dab(x + c * px - d * py, y + d * px + c * py, 1.5, tall * (0.3 + 0.62 * Math.sqrt(Math.max(0, 1 - (far / (1.12 * r)) ** 2)) - 0.16 * side * side), tone);
      }
    }
  }
  for (let i = 0; i < 1500; i++) { // and loose ones all over
    let x = random() * SIZE, y = random() * SIZE, a = 2 * Math.PI * random(); const bend = (random() - 0.5) * 0.3, up = 0.45 + 0.4 * random(), tone = 0.5 + 0.5 * random();
    for (let k = 0; k < 26; k++) { dab(x, y, 1.1, up * (0.7 + 0.3 * Math.sin(Math.PI * k / 26)), tone); x += Math.cos(a); y += Math.sin(a); a += bend; }
  }
  const order = Uint32Array.from({ length: SIZE * SIZE }, (_, i) => i).sort((a, b) => high[a] - high[b]), even = new Float32Array(SIZE * SIZE);
  order.forEach((at, i) => { even[at] = 0.15 + 0.85 * (i / order.length) ** 0.8; });
  return (spun = { high: even, light });
}

/** The lamb: velvet on its face and paws, and curly wool where its skin says so (`_wool`, `_puff`: tools/character/make_lamb.mjs). `wool`: the same numbers for the wool. */
export const WOOL = {
  ...VELVET, name: "wool", layers: 14, fewest: 5, longest: 0.02,
  wool: {
    tile: TILE, length: 0.02, slope: 4, bend: 0.3,
    // Warm and soft in the folds, nearly white at the tips, and light shines through the fluff at the outline.
    shade: /* glsl */ `
      float lit = smoothstep( 0.1, 0.95, curl.x );
      vec3 deep = own * mix( vec3( 1.0 ), own, 0.7 ) * mix( vec3( 1.0 ), vec3( 1.0, 0.93, 0.88 ), white ) * 0.8;
      vec3 tip = mix( own, vec3( 1.0, 0.99, 0.95 ), 0.12 ) * 1.17;
      vec3 wool = mix( deep, tip, lit ) * ( 0.93 + 0.14 * curl.y );
      wool = mix( wool, mix( own, vec3( 1.0, 0.99, 0.94 ), 0.3 ) * 1.14, 0.5 * across * across * across );`,
    picture() {
      if (!this.texture) { const { high, light } = spinCurls(); this.texture = paintHairs(hairTexture(SIZE), { high, light, soft: blur(blur(high, SIZE, 1), SIZE, 2) }, this); }
      return this.texture;
    },
  },
  picture: () => VELVET.picture(),
  load: () => VELVET.load(),
};

/** The fur of a material, or null when it has none. */
export const furOf = (material) => { const plush = material?.userData?.plush; return plush ? plush.wool ? WOOL : plush.velvet ? VELVET : TUFTS : null; };
