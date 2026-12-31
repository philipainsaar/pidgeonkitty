// Short curly fibres for plush_skins.mjs: painted patterns on velvet end along whole fibres, so their edges look soft.
// The game shows a drawn picture of such fibres (public/models/velvet-fur.webp); these here only shape the edges.
const SIZE = 512; // pixels of the picture of fibres
const TILE = 0.2; // metres it covers
const FIBRES = 14000;
const UNDERCOAT = 0.2; // up to this height there is a fibre everywhere

let grown = null;
/** Lays the fibres: short, fine and curly, in every direction, like the flocked velvet of a Sylvanian doll. high: 0 to 1, light: one tone per fibre, root: the way back to its middle (pixels). */
function growHairs() {
  if (grown) return grown;
  let seed = 7;
  const random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return (seed >>> 4) / 268435456; };
  const wrap = SIZE - 1;
  const high = new Float32Array(SIZE * SIZE), light = new Float32Array(SIZE * SIZE).fill(0.5), root = new Float32Array(2 * SIZE * SIZE);
  for (let i = 0; i < FIBRES; i++) {
    const x0 = random() * SIZE, y0 = random() * SIZE, long = 14 + 22 * random() ** 1.5, steps = Math.ceil(1.6 * long);
    const curl = (random() - 0.5) * 5.2 / long, twist = (random() - 0.5) * 7 / (long * long); // how much it bends, and how that changes along the way
    const wide = 0.9 + 0.5 * random(), tall = 0.25 + 0.75 * random(), tone = random();
    let turn = 2 * Math.PI * random(), x = 0, y = 0;
    const way = [];
    for (let k = 0; k <= steps; k++) {
      const t = (k / steps - 0.5) * long;
      way.push([x, y]);
      turn += (curl + twist * t) * long / steps;
      x += Math.cos(turn) * long / steps;
      y += Math.sin(turn) * long / steps;
    }
    const [mx, my] = way[steps >> 1];
    way.forEach(([px, py], k) => {
      const s = k / steps, arch = Math.sin(Math.PI * Math.min(1, 0.12 + 0.88 * s)), r = wide * (0.55 + 0.45 * arch), up = tall * (0.55 + 0.45 * arch), R = Math.ceil(r);
      const ax = x0 + px - mx, ay = y0 + py - my, cx = Math.round(ax), cy = Math.round(ay);
      for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
        const off = ((cx + dx - ax) ** 2 + (cy + dy - ay) ** 2) / (r * r);
        if (off > 1) continue;
        const now = up - 0.16 * off, at = ((cy + dy) & wrap) * SIZE + ((cx + dx) & wrap);
        if (now > high[at]) { high[at] = now; light[at] = tone; root[2 * at] = mx - px; root[2 * at + 1] = my - py; }
      }
    });
  }
  // Every height as often as every other: the pile thins out evenly from the dense undercoat to the longest fibres.
  const order = Uint32Array.from({ length: SIZE * SIZE }, (_, i) => i).sort((a, b) => high[a] - high[b]);
  order.forEach((at, i) => { high[at] = UNDERCOAT + (1 - UNDERCOAT) * i / order.length; });
  return (grown = { high, light, root });
}

/** The way from a place on the body (metres, in the axes of its own points) to the middle of the fibre that covers it, as [x, y, z]. */
export function fibreRoot(x, y, z, nx, ny, nz) {
  const { high, root } = growHairs(), wrap = SIZE - 1;
  const at = (a, b, shift) => (Math.floor((b / TILE + shift) * SIZE) & wrap) * SIZE + (Math.floor((a / TILE + shift) * SIZE) & wrap);
  const sides = [at(z, y, 0), at(x, z, 0.37), at(x, y, 0.71)];
  const share = [nx, ny, nz].map((n, i) => Math.abs(n) ** 6 * (0.15 + high[sides[i]]) ** 2);
  const best = share.indexOf(Math.max(...share)), [a, b] = [root[2 * sides[best]] * TILE / SIZE, root[2 * sides[best] + 1] * TILE / SIZE];
  return best === 0 ? [0, b, a] : best === 1 ? [a, 0, b] : [a, b, 0];
}
