import assert from "node:assert/strict";
import { test } from "node:test";
import { Bone, BoxGeometry, BufferAttribute, Color, DynamicDrawUsage, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, PerspectiveCamera, Quaternion, Scene, ShaderChunk, Skeleton, SkinnedMesh, SphereGeometry, Vector3 } from "three";
import { lean, leanRange, leanStep, UNSEEN } from "../components/snow360Lean.js";
import { leanReady, leanSteps } from "../components/snow360LeanSteps.js";
import { borrowsBones, createSharedBones, givesBack, sharesBones } from "../components/snow360SharedBones.js";
import { createSpares, MOVES, STANDS, stays } from "../components/snow360Spares.js";

test("a shape is drawn as thin as nobody can see, close up it stays whole", () => {
  const offs = [0.0007, 0.002, 0.0055];
  assert.equal(leanStep(offs, 5000), 0); assert.equal(leanStep(offs, UNSEEN / 0.002), 2); assert.equal(leanStep(offs, 10), 3); assert.equal(leanStep([], 10), 0); assert.equal(leanStep(offs, Infinity), 0);
});

test("thinner versions use the same points and have fewer and fewer triangles", async () => {
  await leanReady; const ball = new SphereGeometry(0.5, 64, 48), index = Uint32Array.from(ball.index.array), attributes = Object.fromEntries(Object.entries(ball.attributes).map(([name, { array, itemSize: size }]) => [name, { array, size, stride: size, from: 0, normalized: false }]));
  const steps = leanSteps(attributes, index, ["position", "normal", "uv"]); assert.ok(steps.length > 1);
  let before = index.length, off = 0; for (const step of steps) { assert.ok(step.index.length < before && step.index.length % 3 === 0 && step.off > off); assert.ok(step.index.every((i) => i < ball.attributes.position.count)); before = step.index.length; off = step.off; }
});

test("without a page (in tests) shapes stay as they are", () => {
  const box = new BoxGeometry(1, 1, 1, 30, 30, 30); lean(box); assert.equal(box.userData.snow360Lean ?? null, null); assert.equal(box.drawRange.count, Infinity);
});

test("a clap shows the parts for the clap, whole", () => {
  const geometry = { drawRange: { start: 0, count: Infinity }, userData: { snow360Lean: { starts: [0, 900], counts: [900, 300], now: 1 }, snow360Clap: { always: 900, clapping: 600 } } };
  leanRange(geometry); assert.deepEqual(geometry.drawRange, { start: 900, count: 300 }); leanRange(geometry, true); assert.deepEqual(geometry.drawRange, { start: 0, count: 600 });
});

const eye = () => { const camera = new PerspectiveCamera(50, 1, 0.1, 200); camera.updateMatrixWorld(); return camera; };
test("what stands out of view is not drawn, and comes back with its place and size", () => {
  const scene = new Scene(), many = new InstancedMesh(new BoxGeometry(1, 1, 1), new MeshBasicMaterial(), 3); many.userData = { ...STANDS }; const spots = [[0, 0, -10], [0, 0, 10], [40, 0, -10]];
  spots.forEach((at, i) => many.setMatrixAt(i, new Matrix4().makeTranslation(...at))); scene.add(many); scene.updateMatrixWorld(true);
  const spare = createSpares(scene), camera = eye(), at = new Vector3(), m = new Matrix4(); spare(camera, 800); assert.equal(many.count, 1); many.getMatrixAt(0, m); assert.equal(at.setFromMatrixPosition(m).z, -10);
  camera.quaternion.setFromAxisAngle(new Vector3(0, 1, 0), Math.PI); camera.updateMatrixWorld(); spare(camera, 800); assert.equal(many.count, 1); many.getMatrixAt(0, m); assert.equal(at.setFromMatrixPosition(m).z, 10);
  camera.position.set(0, 0, 120); camera.quaternion.identity(); camera.updateMatrixWorld(); spare(camera, 800); assert.equal(many.count, 3, "from far away all three are seen");
});
test("when its component writes the places again while most are out of view, all of them stay", () => {
  const scene = new Scene(), many = new InstancedMesh(new BoxGeometry(1, 1, 1), new MeshBasicMaterial(), 3), spots = [[0, 0, 10], [0, 0, -10], [40, 0, -10]], tones = ["#ff0000", "#00ff00", "#0000ff"], m = new Matrix4(), c = new Color(); many.userData = { ...STANDS };
  const writes = () => { spots.forEach((at, i) => { many.setMatrixAt(i, m.makeTranslation(...at)); many.setColorAt(i, c.set(tones[i])); }); many.instanceMatrix.needsUpdate = many.instanceColor.needsUpdate = true; many.computeBoundingSphere(); };
  writes(); scene.add(many); scene.updateMatrixWorld(true); let spare = createSpares(scene); const camera = eye(), looks = (x, z, turn) => { camera.position.set(x, 0, z); camera.quaternion.setFromAxisAngle(new Vector3(0, 1, 0), turn); camera.updateMatrixWorld(); spare(camera, 800); };
  const drawn = () => Array.from({ length: many.visible ? many.count : 0 }, (_, i) => { many.getMatrixAt(i, m); many.getColorAt(i, c); return `${new Vector3().setFromMatrixPosition(m).toArray()} #${c.getHexString()}`; }).sort(), all = spots.map((at, i) => `${at} ${tones[i]}`).sort();
  looks(0, 0, 0); assert.deepEqual(drawn(), ["0,0,-10 #00ff00"]);
  writes(); assert.equal(many.count, 1); looks(0, 0, 0); assert.deepEqual(drawn(), ["0,0,-10 #00ff00"], "at once, though the camera stands still"); // what the file watcher of the development server does
  looks(0, 0, Math.PI); assert.deepEqual(drawn(), ["0,0,10 #ff0000"]); assert.ok(many.boundingSphere.radius > 20, "around all of them, or three.js leaves them out");
  looks(40, 0, 0); assert.deepEqual(drawn(), ["40,0,-10 #0000ff"]); looks(0, 120, 0); assert.deepEqual(drawn(), all);
  looks(0, -40, 0); assert.equal(many.visible, false); writes(); spare.end(); assert.deepEqual([many.visible, drawn()], [true, all], "afterwards everything is there again"); assert.ok(many.boundingSphere.radius > 20);
  spare = createSpares(scene); looks(0, 120, 0); assert.deepEqual(drawn(), all, "and whoever comes next starts with all of them");
});
test("a shadow that falls into view keeps its thing", () => {
  const scene = new Scene(), tree = new InstancedMesh(new BoxGeometry(1, 20, 1), new MeshBasicMaterial(), 1); tree.userData = { ...STANDS }; tree.castShadow = true; tree.setMatrixAt(0, new Matrix4().makeTranslation(-7, 0, -9)); scene.add(tree); scene.updateMatrixWorld(true);
  const camera = eye(); camera.fov = 20; camera.updateProjectionMatrix(); const spare = createSpares(scene); spare(camera, 800, true); assert.equal(tree.count, 1);
});
test("only shapes that keep their form get thinner", () => {
  const shape = () => new BoxGeometry(1, 1, 1, 12, 12, 12); assert.ok(stays(new Mesh(shape(), new MeshBasicMaterial()))); assert.ok(!stays(new Mesh(new BoxGeometry(), new MeshBasicMaterial())), "a few triangles are not worth it");
  const moving = shape(); moving.attributes.position.setUsage(DynamicDrawUsage); assert.ok(!stays(new Mesh(moving, new MeshBasicMaterial()))); const bends = new MeshBasicMaterial(); bends.userData.bends = true; assert.ok(!stays(new Mesh(shape(), bends)));
  const many = new InstancedMesh(shape(), new MeshBasicMaterial(), 2); assert.ok(!stays(many), "nobody said whether they go about"); many.userData = { ...MOVES }; assert.ok(stays(many));
});

test("clothes on shared bones are exactly where they were on their own, and get their own back", () => {
  const hips = new Bone(), chest = new Bone(); hips.add(chest); chest.position.y = 1; hips.updateMatrixWorld(true); const bones = [hips, chest], rests = bones.map((bone) => bone.matrixWorld.clone().invert());
  const shared = createSharedBones(bones, rests), meshes = [0.01, 3].map((size) => {
    const toRest = new Matrix4().compose(new Vector3(0.2, size, 0), new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), size), new Vector3(size, size, size)), geometry = new BoxGeometry(), n = geometry.attributes.position.count;
    geometry.setAttribute("skinIndex", new BufferAttribute(new Uint16Array(4 * n).map((_, i) => i % 4 === 1), 4)); geometry.setAttribute("skinWeight", new BufferAttribute(new Float32Array(4 * n).map((_, i) => [0.3, 0.7, 0, 0][i % 4]), 4));
    const mesh = new SkinnedMesh(geometry, new MeshBasicMaterial()), skeleton = new Skeleton(bones, rests.map((rest) => rest.clone().multiply(toRest))); mesh.bind(skeleton, new Matrix4()); sharesBones(skeleton, shared, toRest); return mesh;
  });
  for (const turn of [0.4, 1.1]) { // two pictures
    hips.rotation.z = turn; chest.rotation.x = -turn; hips.position.x = turn; hips.updateMatrixWorld(true); meshes.forEach((mesh) => mesh.skeleton.update());
    for (const mesh of meshes) {
      const own = mesh.skeleton, bind = mesh.bindMatrix, skinned = (matrices, first) => { const v = new Vector3(0.5, 0.5, 0.5).applyMatrix4(first), sum = new Vector3(); [0.3, 0.7].forEach((weight, i) => sum.addScaledVector(v.clone().applyMatrix4(new Matrix4().fromArray(matrices, 16 * i)), weight)); return sum; };
      const before = skinned(bones.flatMap((bone, i) => new Matrix4().multiplyMatrices(bone.matrixWorld, own.boneInverses[i]).toArray()), bind);
      borrowsBones(mesh); assert.equal(mesh.skeleton, shared.skeleton); assert.ok(skinned(mesh.skeleton.boneMatrices, mesh.bindMatrix).distanceTo(before) < 1e-5); givesBack(mesh); assert.equal(mesh.skeleton, own); assert.equal(mesh.bindMatrix, bind);
    }
  }
});

test("light that is not there costs nothing: the pieces of three.js are found and changed once", async () => {
  const was = { ...ShaderChunk }, { sparedLamps, sparedMirrors } = await import("../components/snow360SparedLight.js"); assert.equal(ShaderChunk.lights_fragment_begin.split("if ( directLight.visible ) RE_Direct(").length, 2); assert.ok(ShaderChunk.lights_fragment_end.includes("#if defined( RE_IndirectSpecular ) && defined( USE_ENVMAP )"));
  assert.notEqual(ShaderChunk.lights_fragment_begin, was.lights_fragment_begin); assert.equal(sparedLamps(ShaderChunk.lights_fragment_begin), ShaderChunk.lights_fragment_begin); assert.equal(sparedMirrors(ShaderChunk.lights_fragment_end), ShaderChunk.lights_fragment_end);
  const suns = ShaderChunk.lights_fragment_begin.slice(ShaderChunk.lights_fragment_begin.indexOf("#if ( NUM_DIR_LIGHTS > 0 )")); assert.ok(!suns.includes("if ( directLight.visible ) RE_Direct"), "the sun stays as it is");
});
