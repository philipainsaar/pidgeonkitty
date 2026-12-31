// What saves work on phones and nobody may see: shape keys worked into the shape, one shadow for all that stands still, nothing drawn for empty spots.
import assert from "node:assert/strict";
import { test } from "node:test";
import { Bone, BoxGeometry, BufferAttribute, DirectionalLight, Group, Mesh, MeshStandardMaterial, OrthographicCamera, PerspectiveCamera, Scene, ShaderLib, Skeleton, SkinnedMesh, SphereGeometry, Vector3 } from "three";
import { createBeat } from "../components/snow360EvenBeat.js";
import { leanFriend } from "../components/snow360Lean.js";
import { closeAround, seamOf, withPlushCoat } from "../components/snow360PlushCoat.js";
import { createSpots } from "../components/snow360Spots.js";
import { createStillShadows, fallsOn, plainShade, together } from "../components/snow360StillShadows.js";
import { settle, summed } from "../components/snow360StillShapes.js";

const list = (count, of) => new BufferAttribute(Float32Array.from({ length: 3 * count }, (_, i) => of(i)), 3);
function shaped(names, shares) {
  const geometry = new SphereGeometry(1, 9, 7), n = geometry.attributes.position.count; geometry.morphTargetsRelative = true;
  geometry.morphAttributes = { position: names.map((_, k) => list(n, (i) => 0.05 * Math.sin(i * (k + 2)))), normal: names.map((_, k) => list(n, (i) => 0.1 * Math.cos(i * (k + 3)))) };
  const mesh = new Mesh(geometry, new MeshStandardMaterial()); mesh.morphTargetInfluences = [...shares]; mesh.morphTargetDictionary = Object.fromEntries(names.map((name, i) => [name, i])); return mesh;
}
const places = (mesh) => Array.from({ length: mesh.geometry.attributes.position.count }, (_, i) => mesh.getVertexPosition(i, new Vector3()));
const near = (a, b) => a.forEach((v, i) => assert.ok(v.distanceTo(b[i]) < 1e-5, `point ${i}`));

test("shape keys that stand still are worked into the shape: every point stays where it was", () => {
  const mesh = shaped(["Wave_Round", "Shoulder_Lift_01"], [0.96, -0.16]), before = places(mesh), { normal } = mesh.geometry.attributes, { normal: ways } = mesh.geometry.morphAttributes;
  settle(mesh); assert.equal(mesh.geometry.morphAttributes.position, undefined, "nothing is left to add up in each picture"); near(places(mesh), before);
  const now = mesh.geometry.attributes.normal, way = new Vector3();
  for (let i = 0; i < normal.count; i++) { way.fromBufferAttribute(normal, i).addScaledVector(new Vector3().fromBufferAttribute(ways[0], i), 0.96).addScaledVector(new Vector3().fromBufferAttribute(ways[1], i), -0.16).normalize(); assert.ok(way.distanceTo(new Vector3().fromBufferAttribute(now, i)) < 1e-3); }
  const { position } = mesh.geometry.attributes, { version } = position; settle(mesh); assert.equal(mesh.geometry.attributes.position, position); assert.equal(position.version, version, "the next picture costs nothing");
});
test("the last decimals of a shape key are no movement: two moves that blend do not bring the shape keys back", () => {
  const mesh = shaped(["Wave_Round", "Lift"], [0.964, 0.067]); settle(mesh); const { position } = mesh.geometry.attributes, { version } = position;
  for (let i = 0; i < 40; i++) { mesh.morphTargetInfluences[0] = 0.964 + (i % 2 ? 1e-7 : -1e-7) * (i + 1); settle(mesh); }
  assert.equal(mesh.geometry.morphAttributes.position, undefined); assert.equal(position.version, version, "and nothing is made anew");
});
test("a shape key that changes after all is followed, and one that keeps changing comes back", () => {
  const twin = shaped(["Lift"], [0.2]), mesh = shaped(["Lift"], [0.2]); settle(mesh);
  for (const share of [0.9, 0.1, 0.5, 0.3, 0.7, 0.4]) { mesh.morphTargetInfluences[0] = twin.morphTargetInfluences[0] = share; settle(mesh); near(places(mesh), places(twin)); }
  assert.ok(mesh.geometry.morphAttributes.position, "it moves: the graphics card does it again");
});
test("clothes put on anew are worked in anew", () => {
  const mesh = shaped(["Lift"], [0.5]), { morphAttributes, attributes: { position } } = mesh.geometry; settle(mesh);
  mesh.geometry.setAttribute("position", list(position.count, () => 1)); mesh.geometry.morphAttributes = morphAttributes; const before = places(mesh); settle(mesh); near(places(mesh), before);
});
test("eyelids and the lines of closed eyes keep moving", () => {
  for (const names of [["Blink_L", "LidFix_L_01"], ["Lift", "Blink_R"]]) { const mesh = shaped(names, [0, 0]), { position } = mesh.geometry.attributes; settle(mesh); assert.equal(mesh.geometry.attributes.position, position); assert.equal(mesh.geometry.morphAttributes.position.length, 2); }
  assert.deepEqual([...summed(list(1, (i) => i), [list(1, () => 1)], [0.5])], [0.5, 1.5, 2.5]);
});

const solid = (x, z, size = 1) => { const mesh = new Mesh(new BoxGeometry(size, size, size), new MeshStandardMaterial()); mesh.castShadow = true; mesh.position.set(x, 0.5, z); return mesh; };
test("shapes put together lie where the single ones were", () => {
  const a = solid(3, 4), b = solid(-2, 1, 2); b.rotation.y = 0.7; for (const mesh of [a, b]) mesh.updateMatrixWorld(true);
  const { geometry, ranges } = together([a, b]), { position } = geometry.attributes; assert.deepEqual(ranges, [[0, 36], [36, 36]]); assert.equal(position.count, 48);
  [a, b].forEach((mesh, k) => { const { index, attributes } = mesh.geometry; for (let i = 0; i < 36; i++) assert.ok(new Vector3().fromBufferAttribute(attributes.position, index.getX(i)).applyMatrix4(mesh.matrixWorld).distanceTo(new Vector3().fromBufferAttribute(position, geometry.index.getX(ranges[k][0] + i))) < 1e-5); });
});
test("one shadow for all that stands still; what moves, hides or goes away casts its own again", () => {
  const scene = new Scene(), things = Array.from({ length: 14 }, (_, i) => solid((i % 5) - 2, -4 - Math.floor(i / 5))), goes = solid(0, -3); scene.add(...things, goes);
  const camera = new PerspectiveCamera(60, 1, 0.1, 100); camera.position.y = 1; const light = new DirectionalLight(); light.shadow.camera = new OrthographicCamera(-10, 10, 10, -10, 0.1, 50); let cast = [];
  const map = { enabled: true, autoUpdate: true, needsUpdate: false, render(lights, world) { cast = []; world.traverseVisible((mesh) => { if (mesh.castShadow && mesh.isMesh) cast.push(mesh); }); } }, all = [...things, goes], still = createStillShadows(scene, map);
  const picture = () => { scene.updateMatrixWorld(true); camera.updateMatrixWorld(true); map.render([light], scene, camera); return cast; };
  for (let i = 0; i < 6; i++) { goes.position.x += 0.1; picture(); still.look(); }
  picture(); assert.ok(cast.includes(goes), "the one that goes about casts its own"); assert.ok(!cast.some((mesh) => things.includes(mesh)) && cast.length < 6, "the others are together");
  assert.ok(all.every((mesh) => mesh.castShadow), "after the shadows everything is as before"); assert.ok(still.cells.every(({ mesh }) => !mesh.visible), "nobody sees the shapes for the shadows");
  things[3].position.y = 2; things[5].visible = false; picture(); assert.ok(cast.includes(things[3]), "it was moved"); assert.ok(!cast.includes(things[5]), "it is hidden");
  const own = still.cells.map(({ mesh }) => mesh.geometry.index.array).reduce((sum, index) => sum + index.filter((v, i) => index[i - i % 3] !== index[i - i % 3 + 1]).length, 0); assert.equal(own, 12 * 36, "and both are taken out of the shape for all");
  still.end(); assert.equal(still.cells.length, 0); picture(); assert.ok(cast.includes(things[0]));
});
test("a shadow falls away from the sun, and what bends or has holes keeps its own", () => {
  const mesh = solid(0, 0, 2); mesh.updateMatrixWorld(true); mesh.geometry.computeBoundingBox(); const area = fallsOn(mesh.geometry.boundingBox.clone().applyMatrix4(mesh.matrixWorld)); assert.ok(area.max.x > 2 && area.max.z > 2 && area.min.x === -1 && area.min.z === -1);
  assert.ok(plainShade(mesh)); mesh.material.userData.bends = true; assert.ok(!plainShade(mesh)); delete mesh.material.userData.bends; mesh.material.alphaTest = 0.5; assert.ok(!plainShade(mesh)); mesh.material.alphaTest = 0; mesh.castShadow = false; assert.ok(!plainShade(mesh));
});

test("spots that are all gone are not drawn, and can be let go of", () => {
  const spots = createSpots(5, {}), { add, update, dispose } = spots.userData; assert.equal(typeof dispose, "function");
  update(0.1); spots.onAfterRender(); update(0.1); assert.equal(spots.visible, false); add({ x: 0, y: 0, z: 0, life: 0.3 }); add({ x: 1, y: 0, z: 0, life: 0.3 }); update(0.1); assert.equal(spots.visible, true); assert.equal(spots.geometry.instanceCount, 2, "only the two that are there");
  for (let i = 0; i < 6; i++) update(0.1); assert.equal(spots.visible, false); dispose();
});

function dressed() {
  const bone = new Bone(); bone.name = "Head"; const root = new Group(); root.add(bone); root.updateMatrixWorld(true);
  const skinned = (material, scale = 1) => { const geometry = new SphereGeometry(0.2 * scale, 12, 8), n = geometry.attributes.position.count; geometry.setAttribute("skinIndex", new BufferAttribute(new Uint16Array(4 * n), 4)); geometry.setAttribute("skinWeight", new BufferAttribute(Float32Array.from({ length: 4 * n }, (_, i) => +(i % 4 === 0)), 4)); const mesh = new SkinnedMesh(geometry, material); mesh.bind(new Skeleton([bone])); root.add(mesh); return mesh; };
  return { root, skinned };
}
test("while a friend blinks its eyes and lids are drawn whole, or the eyes come through the lids", () => {
  const { root, skinned } = dressed(), eye = skinned(new MeshStandardMaterial()), lids = skinned(new MeshStandardMaterial()), coat = skinned(new MeshStandardMaterial()); eye.material.userData.glass = {}; lids.material.userData.plush = { short: true };
  lids.morphTargetInfluences = [0]; lids.morphTargetDictionary = { Blink_L: 0 }; for (const mesh of [eye, lids, coat]) mesh.geometry.userData.snow360Lean = { offs: [0.0005, 0.002], starts: [0, 0, 0], counts: [9, 6, 3], now: 0 };
  const camera = new PerspectiveCamera(50, 1, 0.1, 100), steps = (away, shut) => { camera.position.z = away; camera.updateMatrixWorld(); lids.morphTargetInfluences[0] = shut; leanFriend(root, camera, 900); return [eye, lids, coat].map((mesh) => mesh.geometry.userData.snow360Lean.now); };
  assert.deepEqual(steps(6, 0), [2, 2, 2]); assert.deepEqual(steps(6, 0.5), [0, 0, 2], "only for as long as it blinks"); assert.deepEqual(steps(6, 0), [2, 2, 2]); assert.deepEqual(steps(60, 0.5), [2, 2, 2], "from far away nobody can see it");
});
test("the fur knows where the eyes are, and a closed eye is a soft line in the colour of the fur", () => {
  const { skinned } = dressed(), body = skinned(new MeshStandardMaterial(), 3), eye = skinned(new MeshStandardMaterial()), line = skinned(new MeshStandardMaterial({ color: "#000000" })), lid = [0.5, 0.4, 0.3];
  body.material.userData.plush = { unit: 0.88, velvet: true, lid }; const coat = withPlushCoat(body.material); body.material = coat; closeAround(body, [eye]);
  const { physical } = ShaderLib, shader = { uniforms: {}, vertexShader: physical.vertexShader, fragmentShader: physical.fragmentShader }; coat.onBeforeCompile(shader); const [middle, reach] = shader.uniforms.uPlushEyes.value; assert.ok(middle.length() < 0.01, "in the middle of the eye"); assert.ok(Math.abs(1 / reach.y - 0.2 * 0.88) < 0.01, "as high as the eye");
  assert.ok(shader.fragmentShader.includes("uPlushShut"), "the dark edge goes only while the eyes close");
  const seam = seamOf(line, body); assert.notEqual(seam, line.material); assert.deepEqual(seam.color.toArray().map((v) => +v.toFixed(3)), lid.map((v) => +(0.3 * v).toFixed(3))); line.material = seam; assert.equal(seamOf(line, body), seam, "once is enough");
  const own = { vertexShader: ShaderLib.physical.vertexShader }; seam.onBeforeCompile(own); assert.ok(own.vertexShader.includes("* morphTargetInfluences[ 0 ]"), "wider only while the eye is closed");
});

test("on phones a new picture starts only when at most one is still being drawn, and time goes on evenly", () => {
  let tick = null, stopped = 0, lost = false; const under = [], thrown = [], drawn = [], card = { SYNC_STATUS: 1, SIGNALED: 2, isContextLost: () => lost, getSyncParameter: (one) => (one.done ? 2 : 0), deleteSync: (one) => thrown.push(one), fenceSync: () => { const one = { done: false }; under.push(one); return one; }, flush() {} };
  const stops = createBeat(card, (seconds) => drawn.push(seconds), { ask: (next) => { tick = next; return 7; }, stop: (id) => { stopped = id; } });
  tick(1000); tick(1016); assert.deepEqual(drawn, [0, 0.016]); tick(1033); assert.equal(drawn.length, 2, "two are under way"); under[0].done = true; tick(1050); assert.deepEqual(drawn, [0, 0.016, 0.05]); assert.deepEqual(thrown, [under[0]]);
  tick(1100); assert.equal(drawn.length, 3); tick(1310); assert.equal(drawn.length, 4, "it never waits for good"); lost = true; tick(1326); assert.equal(drawn.length, 5, "a lost card does not stop it for good"); stops(); assert.equal(stopped, 7);
});
