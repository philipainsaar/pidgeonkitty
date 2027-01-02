/**
 * What nobody can see is not drawn. For the scenery of the meadow, right before each picture:
 *
 *   things that stand in many places (an instancedMesh with userData={STANDS}: hedge, lamps, trees)   only those in view, and those whose
 *                                              shadow falls into it. Their places must not change any more, or all of them are written anew
 *   everything with many triangles             as many of them as can be seen from here (snow360Lean.js)
 *
 * A shape that changes while the game runs has to say so, or it would stay as it is now: position.setUsage(DynamicDrawUsage),
 * or, when a shader bends it, material.userData.bends = true.
 */
import { Frustum, Matrix4, Sphere, StaticDrawUsage, Vector3 } from "three";
import { lean, leanDraws } from "./snow360Lean.js";
import { createStillShadows } from "./snow360StillShadows.js";

export const STANDS = { stands: true }, MOVES = { moves: true }; // MOVES: many of the same, but they go about
const AGAIN = 30;               // pictures until it looks again what there is
const FEW = 500;                // so few triangles are drawn in no time
const SLANT = [5 / 11, 6 / 11]; // how far a shadow falls for each metre of height (the sun in Snow360MeadowFriend.jsx)
const TINY = 0.35;              // pixels: smaller than that nobody sees it
const STILL = [0.06, 0.004];    // metres and turn (1 - cos): a camera that moved less sees the same. So much more than the picture is kept ready:
const ROOM = [0.12, 0.07];      // metres, and metres for each metre away

/**
 * The places of an instancedMesh as they were made; in the mesh itself those that are drawn come first. `before`: what was kept until now,
 * when its component has written all places once more. Then `mesh.count` is only how many were in view, and a boundingSphere worked out from
 * those is far too small: three.js would leave out all of them as soon as these few are out of view. So it is worked out anew from all.
 */
function keep(mesh, before = null) {
  const { geometry } = mesh, count = before?.spots.length ?? mesh.count, matrix = new Matrix4(), ball = new Sphere(); geometry.boundingSphere ?? geometry.computeBoundingSphere(); mesh.count = count; mesh.computeBoundingSphere();
  const spots = Array.from({ length: count }, (_, i) => { mesh.getMatrixAt(i, matrix); matrix.premultiply(mesh.matrixWorld); const { center: { x, y, z }, radius: r } = ball.copy(geometry.boundingSphere).applyMatrix4(matrix); return { x, y, z, r, size: matrix.getMaxScaleOnAxis() }; });
  return { spots, wide: Math.max(...spots.map(({ size }) => size)), matrices: mesh.instanceMatrix.array.slice(0, 16 * count), colours: before && before.tinted === mesh.instanceColor?.version ? before.colours : mesh.instanceColor?.array.slice(0, 3 * count), shown: before ? [] : spots.map((_, i) => i), written: mesh.instanceMatrix.version, tinted: mesh.instanceColor?.version };
}
/** Puts the places of `list` into the mesh, and only those are drawn. */
function show(mesh, own, list) {
  const { array } = mesh.instanceMatrix, colours = mesh.instanceColor?.array; own.shown = list; mesh.count = list.length; mesh.visible = list.length > 0;
  list.forEach((from, to) => { for (let k = 0; k < 16; k++) array[16 * to + k] = own.matrices[16 * from + k]; if (colours) for (let k = 0; k < 3; k++) colours[3 * to + k] = own.colours[3 * from + k]; });
  mesh.instanceMatrix.needsUpdate = true; if (colours) mesh.instanceColor.needsUpdate = true; own.written = mesh.instanceMatrix.version; own.tinted = mesh.instanceColor?.version;
}

const triangles = ({ index, attributes: { position } }) => (index ?? position).count / 3;
/** Whether this mesh may be drawn with fewer triangles: it stays as it is, and nothing but its place moves it. */
export function stays({ geometry, material, isMesh, isSkinnedMesh, isInstancedMesh, count, userData, morphTargetInfluences }) {
  return Boolean(isMesh) && !isSkinnedMesh && !(isInstancedMesh && !userData.stands && !userData.moves) && !morphTargetInfluences && !Array.isArray(material) && !material.isShaderMaterial && !material.userData.bends
    && (geometry.attributes.position?.usage ?? StaticDrawUsage) === StaticDrawUsage && triangles(geometry) * (isInstancedMesh ? count : 1) >= FEW;
}

/**
 * `spare(camera, high, shadows)`: `high` is the height of the picture in pixels. `spare.looks()` can be called early: thinner shapes take a moment to make.
 * `map`: gl.shadowMap, then shadows of what stands still are drawn all at once (snow360StillShadows.js). `spare.end()` when the scene goes: everything is there again.
 */
export function createSpares(scene, map = null) {
  const shades = map && createStillShadows(scene, map);
  const kept = new WeakMap(), draws = new WeakMap(), frustum = new Frustum(), view = new Matrix4(), back = new Matrix4(), ball = new Sphere(), eye = new Vector3(), at = new Vector3(), size = new Vector3(); let count = 0, things = [], stands = [], last = null; const facing = new Vector3();
  const anew = (mesh) => { const own = kept.get(mesh); return Boolean(own) && own.written !== mesh.instanceMatrix.version; }; // somebody else wrote its places
  const seen = (x, y, z, r) => { ball.center.set(x, y, z); ball.radius = r; return frustum.intersectsSphere(ball); };
  function looks() {
    things = []; stands = []; const fat = new Map();
    scene.traverse((mesh) => {
      if (!mesh.isMesh || mesh.isSkinnedMesh || mesh.userData.snow360Shades) return; const { geometry } = mesh, many = mesh.isInstancedMesh && mesh.userData.stands; if (many) stands.push(mesh);
      if (geometry.userData.snow360Lean === undefined && stays(mesh)) fat.set(geometry, Math.max(fat.get(geometry) ?? 0, triangles(geometry) * (mesh.isInstancedMesh ? mesh.count : 1)));
      if (geometry.userData.snow360Lean === undefined) return;
      const own = draws.get(mesh) ?? leanDraws(mesh); draws.set(mesh, own); if (!many) things.push([mesh, own]);
    });
    for (const [geometry] of [...fat].sort((a, b) => b[1] - a[1])) lean(geometry); // what saves most comes first
  }
  function spare(camera, high, shadows = false) {
    const again = count++ % AGAIN === 0; if (again) { looks(); shades?.look(); }
    eye.setFromMatrixPosition(camera.matrixWorld); camera.getWorldDirection(facing); const [move, turn] = STILL, lens = high * camera.projectionMatrix.elements[5] + camera.projectionMatrix.elements[0];
    if (!again && last && !stands.some(anew) && last.lens === lens && last.eye.distanceToSquared(eye) < move * move && last.facing.dot(facing) > 1 - turn / 8) return; last = { lens, eye: eye.clone(), facing: facing.clone() };
    frustum.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), camera.coordinateSystem); const [room, more] = ROOM;
    const pixels = 0.5 * high * camera.projectionMatrix.elements[5];
    for (const mesh of stands) {
      let own = kept.get(mesh); const fresh = anew(mesh); if (!own || fresh) kept.set(mesh, own = keep(mesh, own));
      const list = []; let most = 0;
      own.spots.forEach(({ x, y, z, r, size: wide }, i) => {
        const far = Math.hypot(x - eye.x, y - eye.y, z - eye.z), px = pixels / Math.max(0.3, far - r - move), ready = r + room + more * far; if (r * px < TINY) return;
        let there = seen(x, y, z, ready); if (!there && shadows && mesh.castShadow) for (let k = 1; k <= 3 && !there; k++) { const down = (k / 3) * Math.max(0, y + r); there = seen(x + SLANT[0] * down, y - down, z + SLANT[1] * down, ready); }
        if (there) { list.push(i); most = Math.max(most, px * wide); }
      });
      if (fresh || list.length !== own.shown.length || list.some((one, i) => one !== own.shown[i])) show(mesh, own, list);
      const drawn = draws.get(mesh); if (drawn) { drawn.px = most; drawn.unit = own.wide; }
    }
    for (const [mesh, drawn] of things) {
      const { geometry, matrixWorld } = mesh;
      if (mesh.isInstancedMesh) {
        geometry.boundingSphere ?? geometry.computeBoundingSphere(); drawn.px = drawn.unit = 0;
        for (let i = 0; i < mesh.count; i++) { mesh.getMatrixAt(i, view); ball.copy(geometry.boundingSphere).applyMatrix4(view.premultiply(matrixWorld)); const wide = view.getMaxScaleOnAxis(); drawn.unit = Math.max(drawn.unit, wide); drawn.px = Math.max(drawn.px, (pixels * wide) / Math.max(0.3, ball.center.distanceTo(eye) - ball.radius)); }
        continue;
      } geometry.boundingBox ?? geometry.computeBoundingBox(); size.setFromMatrixScale(matrixWorld);
      const away = geometry.boundingBox.distanceToPoint(at.copy(eye).applyMatrix4(back.copy(matrixWorld).invert())) * Math.min(size.x, size.y, size.z); // from the eye to its nearest side
      drawn.px = (pixels * Math.max(size.x, size.y, size.z)) / Math.max(0.3, away);
    }
  }
  function end() {
    shades?.end(); last = null;
    for (const mesh of stands) { let own = kept.get(mesh); if (!own) continue; if (anew(mesh)) own = keep(mesh, own); show(mesh, own, own.spots.map((_, i) => i)); kept.delete(mesh); }
  }
  spare.looks = looks; spare.end = end; spare.shades = shades; return spare;
}
