import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "three";
import { frameFriend, glide, outlineOf, slideView, standing } from "../components/snow360StudioFrame.js";

const FOV = 43;
const tanV = Math.tan((FOV / 2) * (Math.PI / 180));
const VIEWS = { front: [1.05, 1.16, -4], side: [4.75, 1.08, 0], back: [0.65, 1.13, 4.05] };
const dirOf = (view) => new THREE.Vector3(...VIEWS[view]).normalize();

/** A friend's outline: an egg of `top` metres, `wide` metres across, with a hem that reaches `hem` metres to the front. */
function friend({ top = 2.1, wide = 1.8, hem = 0.6 } = {}) {
  const points = [];
  for (let i = 0; i <= 40; i++) for (let j = 0; j < 40; j++) {
    const [a, b] = [(i / 40) * Math.PI, (j / 40) * 2 * Math.PI];
    points.push(Math.sin(a) * Math.cos(b) * wide / 2, (top / 2) * (1 - Math.cos(a)), Math.sin(a) * Math.sin(b) * 0.6);
  }
  for (let j = 0; j <= 10; j++) points.push((j / 10 - 0.5) * wide, 0.05, -hem);
  return points;
}

/** Where every point lands on the screen, through a real three.js camera. */
function onScreen({ vw, vh, room, points, view = "front", stored = 2.3 }) {
  const dir = dirOf(view);
  const shot = frameFriend({ vw, vh, room, stored, outline: outlineOf([points]), dir, tanV });
  const camera = new THREE.PerspectiveCamera(FOV, vw / vh, 0.08, 230);
  const feet = new THREE.Vector3(0, 0.4, -1.2);
  const target = feet.clone().setY(feet.y + shot.middle);
  camera.position.copy(dir).multiplyScalar(shot.distance).add(target);
  camera.lookAt(target);
  slideView(camera, shot, vw, vh);
  camera.updateMatrixWorld(true);
  const box = { left: Infinity, right: -Infinity, top: Infinity, bottom: -Infinity };
  const see = (x, y, z) => { const v = new THREE.Vector3(x, y, z).add(feet).project(camera); return [((v.x + 1) / 2) * vw, ((1 - v.y) / 2) * vh]; };
  for (let i = 0; i < points.length; i += 3) {
    const [x, y] = see(points[i], points[i + 1], points[i + 2]);
    box.left = Math.min(box.left, x); box.right = Math.max(box.right, x);
    box.top = Math.min(box.top, y); box.bottom = Math.max(box.bottom, y);
  }
  return { ...box, middle: see(0, shot.middle, 0)[0], tall: box.bottom - box.top };
}
const inside = (box, room, slack, about) => assert.ok(
  box.left >= room.left - slack && box.right <= room.right + slack && box.top >= room.top - slack && box.bottom <= room.bottom + slack,
  `${about}: ${JSON.stringify(box)} in ${JSON.stringify(room)}`);

test("on a phone held sideways the friend stands in the middle and nearly fills the height", () => {
  for (const [vw, vh] of [[844, 390], [932, 430], [740, 360], [667, 331]]) {
    for (const view of Object.keys(VIEWS)) {
      const room = { left: 74, right: vw - 190, top: 6, bottom: vh - 12 };
      const box = onScreen({ vw, vh, room, points: friend(), view });
      inside(box, room, 1, `${vw}x${vh} ${view}`);
      assert.ok(Math.abs(box.middle - vw / 2) < 1, `${vw}x${vh} ${view}: middle ${box.middle}`);
      assert.ok(box.tall > vh * 0.85, `${vw}x${vh} ${view}: ${box.tall} of ${vh}`);
    }
  }
});

test("beside the open lookbook everything stays visible: wide wings, tall hats, a long hem", () => {
  for (const [vw, vh, right] of [[844, 390, 503], [568, 320, 312], [1200, 900, 720]]) {
    const room = { left: 74, right, top: 6, bottom: vh - 12 };
    for (const shape of [{}, { wide: 3.6 }, { top: 3 }, { hem: 1.5 }, { top: 3, wide: 3.6, hem: 1.5 }]) {
      inside(onScreen({ vw, vh, room, points: friend(shape) }), room, 3, `${vw}x${vh} ${JSON.stringify(shape)}`);
    }
  }
});

test("beside the open lookbook the friend moves aside only as far as needed", () => {
  const room = { left: 74, right: 503, top: 6, bottom: 378 };
  const box = onScreen({ vw: 844, vh: 390, room, points: friend() });
  assert.ok(box.middle > (room.left + room.right) / 2 && box.right > room.right - 12, JSON.stringify(box));
});

test("above the lookbook of an upright phone the whole friend stays visible", () => {
  const room = { left: 16, right: 374, top: 118, bottom: 430 };
  const box = onScreen({ vw: 390, vh: 844, room, points: friend({ hem: 1.2 }) });
  inside(box, room, 1, "390x844");
  assert.ok(box.tall > 0.85 * (room.bottom - room.top), `${box.tall}`);
});

test("without a room the friend stands between the header and the ring, in the middle", () => {
  for (const [vw, vh, top, bottom] of [[1200, 900, 140, 670], [390, 844, 108, 640], [768, 1024, 140, 776]]) {
    const shot = frameFriend({ vw, vh, room: null, stored: 2.3, outline: null, dir: dirOf("front"), tanV });
    assert.ok(Math.abs(shot.x) < 1e-9);
    assert.ok(Math.abs(((1 - shot.y) / 2) * vh - (top + bottom) / 2) < 1, `${vw}x${vh}`);
    const tall = (2.3 * vh) / (2 * tanV * shot.distance);
    assert.ok(tall <= bottom - top && tall > 0.7 * Math.min(bottom - top, vw), `${vw}x${vh}`);
  }
});

test("outside the Style Studio the picture is not shifted", () => {
  const camera = new THREE.PerspectiveCamera(FOV, 2, 0.08, 230);
  const usual = camera.projectionMatrix.toArray();
  slideView(camera, { x: 0.3, y: 0.1 }, 800, 400);
  assert.notDeepEqual(camera.projectionMatrix.toArray(), usual);
  slideView(camera, null, 800, 400, 0);
  assert.deepEqual(camera.projectionMatrix.toArray(), usual);
});

test("the outline of several pieces is that of all of them together", () => {
  const outline = outlineOf([new Float32Array([0.1, 0, 0, -0.5, 1, 0.2]), new Float32Array([0, 2, -0.3])], 0.1);
  assert.ok(outline.every(([x]) => x >= 0));
  assert.ok(Math.abs(Math.max(...outline.map((p) => p[1])) - 2.1) < 1e-6);
  assert.ok(Math.abs(Math.max(...outline.map((p) => p[0])) - 0.5) < 1e-6);
});

test("with the shoes open the camera comes down to the feet, on every screen", () => {
  const shoes = []; // the largest pairs: 0.41 m to each side, 0.41 m to the front
  for (const foot of [-0.2, 0.2]) for (let a = 0; a < 6.28; a += 0.2) for (const y of [0, 0.26]) shoes.push([foot + 0.21 * Math.cos(a), y, -0.12 + 0.29 * Math.sin(a)]);
  for (const [vw, vh, free] of [[1200, 900, { left: 48, right: 720, top: 120, bottom: 846 }], [844, 390, { left: 74, right: 503, top: 6, bottom: 378 }], [390, 844, { left: 16, right: 374, top: 118, bottom: 430 }]]) {
    for (const size of [1, 1.4]) for (const view of Object.keys(VIEWS)) {
      const dir = dirOf(view), whole = { vw, vh, stored: 1.7 * size, outline: outlineOf([friend().map((v) => v * size)]), dir, tanV, size };
      const shot = frameFriend({ ...whole, room: { ...free, near: "feet" } }), far = frameFriend({ ...whole, room: free });
      assert.ok(shot.distance < 0.75 * far.distance, `${vw}x${vh} ${view}: ${shot.distance} of ${far.distance}`);
      assert.ok(shot.rise > 0.1 && shot.rise < 0.25, "low, but above the snow");
      const camera = new THREE.PerspectiveCamera(FOV, vw / vh, 0.08, 230), target = new THREE.Vector3(0, shot.middle, 0);
      camera.position.copy(standing(dir, shot)).multiplyScalar(shot.distance).add(target);
      camera.lookAt(target); slideView(camera, shot, vw, vh); camera.updateMatrixWorld(true);
      const seen = shoes.map((p) => new THREE.Vector3(...p).multiplyScalar(size).project(camera));
      const box = { left: Math.min(...seen.map((v) => ((v.x + 1) / 2) * vw)), right: Math.max(...seen.map((v) => ((v.x + 1) / 2) * vw)), top: Math.min(...seen.map((v) => ((1 - v.y) / 2) * vh)), bottom: Math.max(...seen.map((v) => ((1 - v.y) / 2) * vh)) };
      inside(box, free, 3, `${vw}x${vh} ${view} ${size}`);
      assert.ok(box.right - box.left > 0.6 * (free.right - free.left) || box.bottom - box.top > 0.6 * (free.bottom - free.top), `${vw}x${vh} ${view}: large`);
    }
  }
});

test("the camera glides to a new shot, and stands where the view says when it is not about shoes", () => {
  const base = { vw: 1200, vh: 900, stored: 2, outline: outlineOf([friend()]), dir: dirOf("front"), tanV }, free = { left: 48, right: 720, top: 120, bottom: 846 };
  const shot = frameFriend({ ...base, room: free }), feet = frameFriend({ ...base, room: { ...free, near: "feet" } });
  const at = standing(base.dir, shot);
  assert.ok(Math.hypot(at.x - base.dir.x, at.y - base.dir.y, at.z - base.dir.z) < 1e-9);
  const before = shot.distance;
  glide(shot, feet, 1 / 60);
  assert.ok(shot.distance < before && shot.distance > feet.distance);
  for (let i = 0; i < 180; i++) glide(shot, feet, 1 / 60);
  for (const key of Object.keys(feet)) assert.ok(Math.abs(shot[key] - feet[key]) < 1e-3, key);
});
