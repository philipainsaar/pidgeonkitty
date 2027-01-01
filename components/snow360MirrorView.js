import { LinearSRGBColorSpace, Vector3 } from "three";

/**
 * When the mirror of the Style Studio is painted (Snow360WelcomeStudioMirror.jsx). It shows the whole scene once more, which is a lot of work
 * for a phone, and on an upright phone only a sliver of its glass is in the picture: some snow, never the friend, who stands in its middle.
 */
const HALF = [0.89, 1.225]; // half as wide and high as the glass, in metres
const ACROSS = 20, UP = 6, SLIVER = 0.2, at = new Vector3();

/** How much of the glass the camera `eye` has in its picture, 0 to 1. `mirror`: the group the glass is in. */
export function glassShare(mirror, eye) {
  eye.updateMatrixWorld(); mirror.updateWorldMatrix(true, false);
  let seen = 0;
  for (let i = 0; i <= ACROSS; i++) for (let k = 0; k <= UP; k++) {
    at.set(HALF[0] * (2 * i / ACROSS - 1), HALF[1] * (2 * k / UP - 1), 0).applyMatrix4(mirror.matrixWorld).applyMatrix4(eye.matrixWorldInverse);
    if (at.z < 0 && Math.max(Math.abs(at.applyMatrix4(eye.projectionMatrix).x), Math.abs(at.y)) <= 1) seen++;
  }
  return seen / ((ACROSS + 1) * (UP + 1));
}

/** Seconds from one picture in the mirror to the next: none while nobody sees the glass, two a second for a sliver of it on a phone. */
export const mirrorPause = (share, mobile) => (share === 0 ? Infinity : !mobile ? 0 : share < SLIVER ? 0.5 : 1 / 24);

/**
 * Makes the picture in the mirror as soft as the picture on the screen. three.js softens bright colours (tone mapping) only on the screen and
 * in pictures for VR glasses, not in any other picture, so pastel clothes came out loud and the cream lamb yellow. Said to be one for VR glasses, the
 * picture gets the same softening, material by material: the sky and the clouds do without it here as there. Its numbers stay linear for
 * three.js, and the graphics chip keeps them the way pictures are kept, fine enough for the dark tones.
 */
export function softColours(target) {
  target.isXRRenderTarget = true;
  target.texture.colorSpace = LinearSRGBColorSpace;
  target.texture.internalFormat = "SRGB8_ALPHA8";
  return target;
}
