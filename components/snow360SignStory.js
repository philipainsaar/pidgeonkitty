/**
 * Puts the pictures of the café's sign together on the graphics chip: every piece (snow360CafeSign.js) is one small picture off a sheet that is
 * painted and handed over once.
 */
import * as THREE from "three";
import { SIGN_DOTS, laySign, paintSheet, pictureAt, signSheet } from "./snow360CafeSign.js";

/**
 * `picture`: the texture for the sign. `tell(gl, time)`: puts the picture of that time together if it is a new one, before the meadow is drawn;
 * `goes` false: the story stands still, but there is a first picture.
 * Its dots are kept as they were painted: brightness as on a page, colours already multiplied by how solid they are. The sign's shader reads them so.
 */
export function createSignStory() {
  const { wide, high, spots, most } = signSheet(), [w, h] = SIGN_DOTS, canvas = document.createElement("canvas"); canvas.width = wide; canvas.height = high; paintSheet(canvas.getContext("2d"));
  const sheet = new THREE.CanvasTexture(canvas), target = new THREE.WebGLRenderTarget(w, h, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 8 });
  Object.assign(sheet, { colorSpace: THREE.NoColorSpace, premultiplyAlpha: true, generateMipmaps: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, anisotropy: 1 });
  const shape = new THREE.InstancedBufferGeometry(), many = (size, Kind = Float32Array, normalized = false) => { const all = new THREE.InstancedBufferAttribute(new Kind(most * size), size, normalized); all.setUsage(THREE.DynamicDrawUsage); return all; };
  const at = many(4), from = many(4), tone = many(4, Uint8Array, true); shape.setAttribute("position", new THREE.BufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 1, 0]), 3)); shape.setIndex([0, 2, 1, 1, 2, 3]); shape.setAttribute("aAt", at); shape.setAttribute("aFrom", from); shape.setAttribute("aTone", tone);
  const material = new THREE.ShaderMaterial({ uniforms: { uSheet: { value: sheet } }, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, side: THREE.DoubleSide,
    vertexShader: `attribute vec4 aAt, aFrom, aTone; varying vec2 vFrom; varying vec4 vTone; void main() { vFrom = (aFrom.xy + aFrom.zw * position.xy) / vec2(${wide.toFixed(1)}, ${high.toFixed(1)}); vFrom.y = 1.0 - vFrom.y; vTone = aTone; vec2 p = (aAt.xy + aAt.zw * position.xy) / vec2(${w.toFixed(1)}, ${h.toFixed(1)}); gl_Position = vec4(2.0 * p.x - 1.0, 1.0 - 2.0 * p.y, 0.0, 1.0); }`,
    fragmentShader: "uniform sampler2D uSheet; varying vec2 vFrom; varying vec4 vTone; void main() { gl_FragColor = texture2D(uSheet, vFrom) * vec4(vTone.rgb, 1.0) * vTone.a; }" });
  const mesh = new THREE.Mesh(shape, material), scene = new THREE.Scene(), camera = new THREE.Camera(), tones = new Map(), before = new THREE.Color(); mesh.frustumCulled = false; scene.add(mesh); scene.matrixAutoUpdate = false;
  const colour = (name) => { let one = tones.get(name); if (!one) { const [, r, g, b, a = 1] = name.startsWith("#") ? [0, ...[1, 3, 5].map((i) => parseInt(name.slice(i, i + 2), 16))] : /([\d.]+),\s*([\d.]+),\s*([\d.]+),\s*([\d.]+)/.exec(name).map(Number); tones.set(name, one = [r, g, b, 255 * a]); } return one; };
  let last = null;
  return { picture: target.texture, tell(gl, time, goes = true) {
    const next = pictureAt(time); if (next === last || (!goes && last !== null)) return; last = next; let n = 0;
    laySign(time, (piece, x, y, name, wide_ = piece.wide, high_ = piece.high) => { if (n >= most) return; at.array.set([x, y, wide_, high_], 4 * n); from.array.set(piece ? [...spots.get(piece), wide_, high_] : [1, 1, 2, 2], 4 * n); tone.array.set(colour(name), 4 * n); n++; });
    shape.instanceCount = n; for (const one of [at, from, tone]) { one.clearUpdateRanges(); one.addUpdateRange(0, 4 * n); one.needsUpdate = true; }
    const was = gl.getRenderTarget(), clear = gl.getClearAlpha(); gl.getClearColor(before); gl.setRenderTarget(target); gl.setClearColor(0xffffff, 0.012); gl.clear(true, false, false); const own = gl.autoClear; gl.autoClear = false; gl.render(scene, camera); gl.autoClear = own; gl.setRenderTarget(was); gl.setClearColor(before, clear);
  }, dispose() { last = null; for (const one of [sheet, target, shape, material]) one.dispose(); } };
}
