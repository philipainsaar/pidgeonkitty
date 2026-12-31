/**
 * Shadows of what stands still, all at once. For its shadow every thing is handed to the graphics card on its own, and in the meadow that
 * was more than a hundred things, nearly all of them never move. Here those become a few large shapes, one for each piece of the meadow:
 *
 *   createStillShadows(scene, map)     `map`: gl.shadowMap. Returns { look, end }: call `look` now and then, it finds what has come to rest
 *
 * The shapes are only there while the shadows are drawn, nobody sees them, and what they stand for casts no shadow itself in the meantime.
 * As soon as one of those moves, vanishes or gets another shape it is taken out and casts its own shadow again. The shadows stay the same.
 * What casts a shadow that cannot fall into the picture is left out as well.
 */
import { Box3, BufferAttribute, BufferGeometry, Frustum, Matrix4, Mesh, MeshBasicMaterial, Sphere, Vector3 } from "three";
import { shadeRange } from "./snow360Lean.js";

const RESTS = 3;                 // so many looks in a row at the same place: it rests
const ENOUGH = 12;               // so many must have come to rest before the shapes are made anew
const WIDE = 11;                 // metres: one piece of the meadow
const SLANT = [5 / 11, 6 / 11];  // how far a shadow falls for each metre of height (the sun in Snow360MeadowFriend.jsx)
const LOW = -1;                  // metres: the ground is hardly anywhere lower
const PATIENCE = 14;              // looks: so long it waits for thinner shapes (snow360Lean.js)
const ROOM = [1.2, 0.25];        // metres, and metres for each metre away: shadows are not drawn for every picture, and the camera turns fast

/** Whether a shadow of it is a plain picture of its shape. */
export function plainShade({ isMesh, isSkinnedMesh, isInstancedMesh, isBatchedMesh, castShadow, customDepthMaterial, material, geometry, morphTargetInfluences, userData }) {
  return Boolean(isMesh) && castShadow && !isSkinnedMesh && !isInstancedMesh && !isBatchedMesh && !customDepthMaterial && !morphTargetInfluences && !Array.isArray(material) && !userData.snow360Shades
    && !material.userData.bends && !material.alphaTest && !material.alphaMap && !material.alphaToCoverage && !material.displacementMap && !material.wireframe && !material.clippingPlanes?.length && Boolean(geometry.attributes.position);
}
const shown = (one) => { for (let at = one; at; at = at.parent) if (!at.visible) return false; return true; };
const same = (a, b) => { for (let i = 0; i < 16; i++) if (a[i] !== b[i]) return false; return true; };

/** One shape out of many, each at its place in the world: { geometry, ranges: [start, count] of each in its index }. `pick(mesh)`: which part of its index casts the shadow. */
export function together(meshes, pick = () => null) {
  const parts = meshes.map((mesh) => {
    const { index, attributes: { position } } = mesh.geometry, all = (index ?? position).count, { start = 0, count = all } = pick(mesh) ?? {}, from = Math.max(0, start), to = Math.min(all, start + count);
    const list = new Uint32Array(Math.max(0, to - from)), places = [], known = new Int32Array(position.count).fill(-1);
    for (let i = from; i < to; i++) { const old = index ? index.getX(i) : i; if (known[old] < 0) known[old] = places.push(old) - 1; list[i - from] = known[old]; }
    return { mesh, position, list, places };
  });
  const points = new Float32Array(3 * parts.reduce((sum, { places }) => sum + places.length, 0)), index = new Uint32Array(parts.reduce((sum, { list }) => sum + list.length, 0)), at = new Vector3(), ranges = []; let first = 0, next = 0;
  for (const { mesh, position, list, places } of parts) {
    places.forEach((old, now) => { at.fromBufferAttribute(position, old).applyMatrix4(mesh.matrixWorld).toArray(points, 3 * (first + now)); });
    for (let i = 0; i < list.length; i++) index[next + i] = list[i] + first;
    ranges.push([next, list.length]); first += places.length; next += list.length;
  }
  const geometry = new BufferGeometry(); geometry.setAttribute("position", new BufferAttribute(points, 3)); geometry.setIndex(new BufferAttribute(index, 1)); return { geometry, ranges };
}

/** Everything a shadow of this box may fall on. */
export function fallsOn(box, to = new Box3()) {
  const high = Math.max(0, box.max.y - Math.min(LOW, box.min.y)); to.copy(box);
  to.min.y -= high; to.max.x += SLANT[0] * high; to.max.z += SLANT[1] * high; return to;
}

export function createStillShadows(scene, map) {
  const known = new WeakMap(), frustum = new Frustum(), view = new Matrix4(), eye = new Vector3(), box = new Box3(), ball = new Sphere(); let cells = [], loose = [], held = [], shadowCamera = null, looks = 0;
  const sees = (area, far) => { const room = ROOM[0] + ROOM[1] * far; return frustum.intersectsBox(box.copy(area).expandByScalar(room)); };
  const lets = (own) => { own.cell = null; own.rests = -Infinity; if (own.hides) { own.mesh.castShadow = true; own.hides = false; } }; // what moved once is likely to move again: it stays on its own until the page is loaded anew
  const drop = (own) => { const [start, count] = own.range, { index } = own.cell.mesh.geometry; index.array.fill(0, start, start + count); index.addUpdateRange(start, count); index.needsUpdate = true; lets(own); };
  const still = (own) => own.mesh.castShadow === !own.hides && own.mesh.geometry === own.geometry && own.mesh.material.visible && shown(own.mesh) && own.mesh.parent && same(own.at, own.mesh.matrixWorld.elements);

  function clear() { for (const { mesh } of cells) { mesh.removeFromParent(); mesh.geometry.dispose(); mesh.material.dispose(); } cells = []; for (const own of held) { own.cell = null; if (own.hides) { own.mesh.castShadow = true; own.hides = false; } } held = []; }
  function make(all) {
    clear(); const groups = new Map(), middle = new Vector3();
    for (const own of all) {
      const { mesh, geometry } = own; geometry.boundingBox ?? geometry.computeBoundingBox(); geometry.boundingBox.getCenter(middle).applyMatrix4(mesh.matrixWorld);
      const key = [mesh.material.shadowSide ?? `like ${mesh.material.side}`, Math.floor(middle.x / WIDE), Math.floor(middle.z / WIDE)].join(); groups.set(key, [...(groups.get(key) ?? []), own]);
    }
    for (const list of groups.values()) {
      const { geometry, ranges } = together(list.map(({ mesh }) => mesh), (mesh) => shadeRange(mesh, shadowCamera)), { side, shadowSide } = list[0].mesh.material, mesh = new Mesh(geometry, new MeshBasicMaterial({ side, shadowSide }));
      geometry.computeBoundingBox(); geometry.computeBoundingSphere(); Object.assign(mesh, { visible: false, castShadow: true, matrixAutoUpdate: false, name: "Shadows of what stands still" }); mesh.userData.snow360Shades = true; scene.add(mesh);
      const cell = { mesh, area: fallsOn(geometry.boundingBox), middle: geometry.boundingSphere.center }; cells.push(cell);
      list.forEach((own, i) => { own.cell = cell; own.range = ranges[i]; own.at = own.mesh.matrixWorld.elements.slice(); });
    }
    held = all;
  }

  /** Looks which things there are, and which of them stand still. */
  function look() {
    const rest = []; loose = []; looks++;
    scene.traverse((mesh) => {
      const own = known.get(mesh); if (own?.cell) { rest.push(own); return; } if (!plainShade(mesh)) return;
      const { geometry } = mesh, now = own ?? { mesh, rests: 0 }; if (!own) known.set(mesh, now); loose.push(now);
      const waits = geometry.userData.snow360Lean === null && looks < PATIENCE; // its thinner shape is on the way
      if (now.geometry === geometry && now.at && !waits && shown(mesh) && same(now.at, mesh.matrixWorld.elements)) now.rests++; else if (now.rests >= 0) now.rests = 0;
      now.geometry = geometry; now.at = mesh.matrixWorld.elements.slice();
    });
    const ready = loose.filter(({ rests }) => rests >= RESTS); if (shadowCamera && ready.length >= ENOUGH) { make([...rest, ...ready]); loose = loose.filter(({ cell }) => !cell); }
  }

  const { render } = map;
  function draws(lights, world, camera) {
    if (!map.enabled || !(map.autoUpdate || map.needsUpdate) || !lights.length || world !== scene) { render.call(map, lights, world, camera); return; }
    shadowCamera = lights[0].shadow.camera; held = held.filter((own) => still(own) || drop(own));
    frustum.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), camera.coordinateSystem); eye.setFromMatrixPosition(camera.matrixWorld);
    for (const { mesh, area, middle } of cells) mesh.visible = sees(area, eye.distanceTo(middle));
    for (const own of held) { own.mesh.castShadow = false; own.hides = true; }
    const away = [];
    for (const { mesh, geometry } of loose) if (mesh.castShadow && mesh.frustumCulled && geometry === mesh.geometry) {
      geometry.boundingSphere ?? geometry.computeBoundingSphere(); const { center, radius } = ball.copy(geometry.boundingSphere).applyMatrix4(mesh.matrixWorld); box.min.copy(center).subScalar(radius); box.max.copy(center).addScalar(radius);
      if (!sees(fallsOn(box, box), eye.distanceTo(center))) { mesh.castShadow = false; away.push(mesh); }
    }
    try { render.call(map, lights, world, camera); } finally {
      for (const { mesh } of cells) mesh.visible = false; for (const mesh of away) mesh.castShadow = true;
      for (const own of held) { own.mesh.castShadow = true; own.hides = false; }
    }
  }
  map.render = draws;
  return { look, alone: render, end() { if (map.render === draws) map.render = render; clear(); }, get cells() { return cells; }, get held() { return held; }, get loose() { return loose; } };
}
