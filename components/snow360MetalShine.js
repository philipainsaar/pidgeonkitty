/**
 * Silver, gold and chrome on clothes and held items.
 *
 * Metal has no colour of its own, it only shows what it reflects. The game has lights but nothing to reflect, so
 * zips, buckles and studs came out black. Here they get a small painted sky to reflect: bright above, snowy below,
 * with a few soft lamps for the glints. Cloth is left exactly as it was, also cloth that shares a material with metal.
 */
import { DataTexture, DataUtils, EquirectangularReflectionMapping, HalfFloatType, LinearFilter, RGBAFormat, ShaderChunk } from "three";

const METAL = 0.35; // from this much metal (0 to 1) a material shines
const WIDE = 128;
const HIGH = 64;
/** The sky from straight up (0) to straight down (1): [where, red, green, blue], 1 is white. */
const SKY = [
  [0, 0.7, 0.75, 0.95],
  [0.3, 0.36, 0.38, 0.5],
  [0.47, 0.5, 0.48, 0.6],
  [0.51, 1.45, 1.32, 1.32],
  [0.56, 0.22, 0.2, 0.28],
  [1, 0.3, 0.29, 0.4],
];
/** Lamps: [where around, where from top to bottom, size, how bright]. */
const LAMPS = [[0.12, 0.27, 0.11, 4], [0.4, 0.2, 0.08, 4], [0.64, 0.3, 0.1, 4], [0.88, 0.22, 0.08, 4]];

let sky = null;
function paintedSky() {
  if (sky) return sky;
  const pixels = new Uint16Array(4 * WIDE * HIGH);
  for (let y = 0; y < HIGH; y++) {
    const down = 1 - (y + 0.5) / HIGH; // the first row is the bottom
    const next = Math.max(1, SKY.findIndex(([at]) => at >= down));
    const [from, to] = [SKY[next - 1], SKY[next]];
    const k = (down - from[0]) / (to[0] - from[0]);
    for (let x = 0; x < WIDE; x++) {
      const around = (x + 0.5) / WIDE;
      let glow = 0;
      for (const [ax, ay, size, bright] of LAMPS) {
        const away = Math.abs(around - ax);
        const far = Math.hypot(2 * Math.min(away, 1 - away), down - ay) / size;
        glow += bright * Math.exp(-far * far);
      }
      const at = 4 * (y * WIDE + x);
      for (let c = 0; c < 3; c++) pixels[at + c] = DataUtils.toHalfFloat(from[c + 1] + k * (to[c + 1] - from[c + 1]) + glow);
      pixels[at + 3] = DataUtils.toHalfFloat(1);
    }
  }
  sky = new DataTexture(pixels, WIDE, HIGH, RGBAFormat, HalfFloatType, EquirectangularReflectionMapping);
  sky.name = "snow360-metal-sky";
  sky.minFilter = LinearFilter;
  sky.magFilter = LinearFilter;
  sky.needsUpdate = true;
  return sky;
}

/** The highest value in the metal picture (its blue part), 0 to 1. Pictures that cannot be read count as metal. */
function mostMetal({ image }) {
  if (typeof document === "undefined" || !image?.width) return 1;
  try {
    const size = 128;
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    context.drawImage(image, 0, 0, size, size);
    const { data } = context.getImageData(0, 0, size, size);
    let most = 0;
    for (let i = 2; i < data.length; i += 4) most = Math.max(most, data[i]);
    return most / 255;
  } catch { return 1; }
}

const isMetal = (material) => !!material.isMeshStandardMaterial && material.metalness >= METAL
  && (!material.metalnessMap || material.metalness * mostMetal(material.metalnessMap) >= METAL);

/** The reflection counts as much as a spot is metal, so cloth next to a buckle keeps its look. */
const REFLECT = ShaderChunk.lights_fragment_maps
  .replace("iblIrradiance += getIBLIrradiance( geometryNormal );", "iblIrradiance += metalnessFactor * getIBLIrradiance( geometryNormal );")
  .replace("radiance += iblRadiance;", "radiance += metalnessFactor * iblRadiance;")
  .replace("clearcoatRadiance += getIBLRadiance(", "clearcoatRadiance += metalnessFactor * getIBLRadiance(");

const shining = new WeakMap(); // source material -> the same with shine, or itself when it holds no metal

/** `material` with something to reflect when it is (partly) metal, otherwise `material` itself. */
export function withMetalShine(material) {
  if (Array.isArray(material)) return material.map(withMetalShine);
  if (!shining.has(material)) {
    let result = material;
    if (isMetal(material)) {
      result = material.clone();
      result.envMap = paintedSky();
      result.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace("#include <lights_fragment_maps>", REFLECT);
      };
      result.customProgramCacheKey = () => "snow360-metal-shine-v1";
      shining.set(result, result);
    }
    shining.set(material, result);
  }
  return shining.get(material);
}
