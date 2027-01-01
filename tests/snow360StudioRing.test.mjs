// The ring of clothes on the snow around the friend (components/snow360StudioRing.js, drawn by Snow360StudioCircles.jsx).
import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "three";
import { CATEGORY_ICONS } from "../components/snow360CategoryIcons.js";
import { frameFriend, slideView, standing } from "../components/snow360StudioFrame.js";
import { CIRCLE, ORB, RING_RISE, TENT_RISE, evenStep, orbSize, ringOutline, shortWay, wayAround } from "../components/snow360StudioRing.js";
import { WARDROBE_CATEGORIES } from "../components/snow360WardrobeCatalog.js";

const COUNT = 12, TALL = 1.3, TAN = Math.tan((38 / 2) * (Math.PI / 180));
const SCREENS = [["laptop", 1280, 720, 145], ["phone", 390, 800, 105], ["small phone", 320, 568, 105], ["tablet", 820, 1180, 130], ["sideways", 800, 360, 6, 76]];

/** Where the circles are on the screen, through a real camera: [x, y, radius, depth] each, and the friend's head and feet. */
function look([, vw, vh, top, left = 4], rise, angle = 0) {
  const room = { near: "ring", rise, left, right: vw - 4, top, bottom: vh - 10 }, dir = new THREE.Vector3(1.05, 1.16, -4).normalize();
  const shot = frameFriend({ vw, vh, room, stored: TALL, dir, tanV: TAN }), camera = new THREE.PerspectiveCamera(38, vw / vh, 0.08, 230);
  camera.position.copy(standing(dir, shot)).multiplyScalar(shot.distance).add(new THREE.Vector3(0, shot.middle, 0)); camera.lookAt(0, shot.middle, 0); slideView(camera, shot, vw, vh); camera.updateMatrixWorld(true);
  const see = (x, y, z) => { const p = new THREE.Vector3(x, y, z).project(camera); return [((p.x + 1) / 2) * vw, ((1 - p.y) / 2) * vh]; };
  const yaw = Math.atan2(camera.position.x, camera.position.z), far = camera.position.length(), way = wayAround(camera.position.y / far, (CIRCLE * TALL) / far), up = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion), big = orbSize(camera.position.y / far) * TALL;
  const circles = Array.from({ length: COUNT }, (_, i) => {
    const a = evenStep((i - angle) / COUNT, way), at = new THREE.Vector3(Math.sin(yaw + a) * CIRCLE * TALL, big * 0.58, Math.cos(yaw + a) * CIRCLE * TALL), [x, y] = see(...at), edge = see(...at.addScaledVector(up, big / 2));
    return [x, y, y - edge[1], Math.cos(a)];
  });
  return { room, circles, head: see(0, TALL, 0), feet: see(0, 0, 0) };
}

test("the whole ring and the friend are on every screen", () => {
  for (const screen of SCREENS) for (const rise of [RING_RISE, TENT_RISE]) for (const angle of [0, 0.5]) {
    const { room, circles, head } = look(screen, rise, angle), about = `${screen[0]} ${rise}`;
    for (const [x, y, r] of circles) assert.ok(x - r > room.left - 1 && x + r < room.right + 1 && y + r < room.bottom + 1, `${about}: ${[x, y, r].map(Math.round)}`);
    assert.ok(head[1] > room.top - 1, `${about}: the head is at ${head[1]}`);
  }
});

test("circles are big enough for a finger, and neighbours cover each other only a little", () => {
  for (const screen of SCREENS) for (const rise of [RING_RISE, TENT_RISE]) for (const angle of [0, 0.5]) {
    const { circles } = look(screen, rise, angle), about = `${screen[0]} ${rise} ${angle}`;
    assert.ok(Math.max(...circles.map(([,, r]) => 2 * r)) >= 44, // the usual least size for a finger
       `${about}: ${Math.max(...circles.map(([,, r]) => 2 * r))} pixels`);
    circles.forEach(([x, y, r], i) => { const [nx, ny, nr] = circles[(i + 1) % COUNT]; const gap = Math.hypot(nx - x, ny - y) / (r + nr); assert.ok(gap > (rise === TENT_RISE ? 0.8 : 0.9), // seen from so low in the tent they overlap by up to a fifth
       `${about}: circle ${i} and the next are ${gap.toFixed(2)} apart`); });
  }
});

test("the front circle stands before the friend's feet, the others go round behind it", () => {
  const { circles, feet } = look(SCREENS[0], RING_RISE, 3);
  const front = circles.reduce((best, one) => (one[3] > best[3] ? one : best));
  assert.equal(circles.indexOf(front), 3);
  assert.ok(Math.abs(front[0] - feet[0]) < 1 && front[1] > feet[1]);
  assert.ok(circles[9][1] < feet[1] && circles[9][2] < front[2]); // on the other side: higher up on the screen, and smaller
  assert.ok(circles[4][0] > front[0] && circles[2][0] < front[0]); // the next one stands to the right
});

test("a category comes to the front on the shorter way", () => {
  assert.equal(shortWay(0, 11, 12), -1);
  assert.equal(shortWay(25, 2, 12), 26);
  assert.equal(shortWay(-7, 5, 12), -7);
});

test("the camera's outline holds the whole ring", () => {
  const points = ringOutline(TALL);
  assert.ok(Math.max(...points.map(([x]) => x)) >= (CIRCLE + ORB / 2) * TALL - 1e-9);
  assert.ok(Math.max(...points.map(([, y]) => y)) >= TALL);
});

test("every category has its own drawn sign, and none of them needs a word", () => {
  assert.deepEqual(Object.keys(CATEGORY_ICONS).sort(), WARDROBE_CATEGORIES.map(({ id }) => id).sort());
  const signs = Object.values(CATEGORY_ICONS).map((one) => decodeURIComponent(one.replace("data:image/svg+xml,", "")));
  assert.equal(new Set(signs).size, signs.length);
  for (const one of signs) { assert.match(one, /^<svg [^>]*width="360" height="300"/); assert.doesNotMatch(one, /<text|NaN|undefined/); } // with a size of its own, or some browsers cannot paint it on a canvas
});
