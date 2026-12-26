// The eyelids of tiger, kangaroo and koala have the fur of the face as soon as they close (tools/character/eyelids.mjs).
import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import * as THREE from "three";
import { REPO, openCharacter, openGlb } from "../tools/character/control_rig/glb.mjs";
import { friendFile } from "../components/snow360FriendFiles.js";

function openLids(friend) {
  const { g, acc } = openGlb(path.join(REPO, "public", friendFile(`alien-${friend}`)));
  const mesh = g.meshes[g.nodes.find((node) => node.name === "Eyelids").mesh];
  const [part] = mesh.primitives;
  const names = mesh.extras.targetNames;
  const resting = acc(part.attributes.COLOR_0);
  const added = part.targets.map((target) => acc(target.COLOR_0));

  /** The lid colours when both eyes are `closed` sixteenths shut. */
  function colours(closed) {
    const now = Float64Array.from(resting);
    names.forEach((name, t) => {
      const weight = name.startsWith("Blink_") ? closed / 16 : +name.endsWith(`_${String(closed).padStart(2, "0")}`);
      if (weight) now.forEach((_, i) => { now[i] += weight * added[t][i]; });
    });
    return now;
  }
  /** How far each point travels when both eyes close, from 0 (at the rim) to 1 (the furthest lash). */
  const [left, right] = ["Blink_L", "Blink_R"].map((name) => acc(part.targets[names.indexOf(name)].POSITION));
  const far = Array.from({ length: resting.length / 3 }, (_, i) => Math.hypot(...[0, 1, 2].map((k) => left[3 * i + k] + right[3 * i + k])));
  const most = Math.max(...far);
  const travel = far.map((d) => d / most);
  const moving = travel.map((_, i) => i).filter((i) => travel[i] > 1 / 3); // past the soft edge at the rim
  const eyes = [left, right].map((shape) => moving.filter((i) => [0, 1, 2].some((k) => shape[3 * i + k])));
  return { resting, colours, travel, moving, eyes };
}
const LIDS = Object.fromEntries(["tiger", "kangaroo", "koala"].map((friend) => [friend, openLids(friend)]));

test("the tiger's lids close in orange, with white only where they meet the muzzle", () => {
  const { resting, colours, travel, moving } = LIDS.tiger;
  const isWhite = (list, point) => list[3 * point + 2] > 0.2; // orange fur has very little blue
  const shut = colours(16);
  assert.ok(moving.some((i) => isWhite(resting, i)), "the thin line around open eyes keeps its colours");
  assert.equal(moving.filter((i) => isWhite(shut, i)).length, 0, "white on the moving part of a closed lid");
  assert.ok(travel.some((d, i) => d === 0 && isWhite(shut, i)), "the rim matches the white muzzle");
});

for (const friend of ["kangaroo", "koala"]) {
  test(`the ${friend}'s lids close in one even colour, without streaks or pink from the cheeks`, () => {
    const { resting, colours, eyes } = LIDS[friend];
    /** The largest difference between two points of one eye, in red, green or blue. */
    const spread = (list) => Math.max(...eyes.flatMap((points) => [0, 1, 2].map((k) => {
      const values = points.map((i) => list[3 * i + k]);
      return Math.max(...values) - Math.min(...values);
    })));
    const shut = colours(16);
    assert.ok(eyes.every((points) => points.length > 500), "both eyes have moving points");
    assert.ok(spread(resting) > 0.2, "the thin line around open eyes keeps its colours");
    assert.ok(spread(shut) < 0.08, `closed lids differ by ${spread(shut)}`);
  });
}

for (const [friend, { colours }] of Object.entries(LIDS)) {
  test(`the ${friend}'s lids keep one colour while they close`, () => {
    const shut = colours(16);
    for (let closed = 1; closed < 16; closed++) {
      const most = colours(closed).reduce((max, c, i) => Math.max(max, Math.abs(c - shut[i])), 0);
      assert.ok(most < 0.004, `${closed}/16 closed: ${most}`);
    }
  });
}

/** The largest gap between the rim of a friend's lids and the face behind it, in millimetres, and what is still open of it. */
function gaps(friend) {
  const { g, acc, dequant } = openCharacter(`alien-${friend}`);
  const partOf = (name) => {
    const node = g.nodes.find((one) => one.name === name);
    const [part] = g.meshes[node.mesh].primitives;
    const values = acc(part.attributes.POSITION), toRest = dequant(g, acc, g.skins[node.skin]);
    return { part, points: Array.from({ length: values.length / 3 }, (_, i) => new THREE.Vector3().fromArray(values, 3 * i).applyMatrix4(toRest)) };
  };
  const lids = partOf("Eyelids"), face = partOf("QuadMesh");
  const own = lids.part.extras?.withoutEdge.points ?? lids.points.length;
  const shapes = lids.part.targets.map((target) => acc(target.POSITION));
  const rim = lids.points.slice(0, own).filter((_, i) => shapes.every((shape) => Math.hypot(shape[3 * i], shape[3 * i + 1], shape[3 * i + 2]) < 1e-4));
  const box = new THREE.Box3().setFromPoints(lids.points).expandByScalar(0.03);
  const index = acc(face.part.indices), near = [];
  for (let t = 0; t < index.length; t += 3) {
    const corners = [0, 1, 2].map((k) => face.points[index[t + k]]);
    if (corners.some((point) => box.containsPoint(point))) near.push(corners);
  }
  /** Metres from `point` straight back to the face; 0 for a point inside the face. */
  const behind = (point) => {
    const ray = new THREE.Ray(point, new THREE.Vector3(0, 0, -1)), spot = new THREE.Vector3();
    const far = near.map((corners) => (ray.intersectTriangle(...corners, false, spot) ? spot.distanceTo(point) : Infinity));
    const nearest = Math.min(...far);
    return nearest < 0.04 ? nearest : 0;
  };
  const back = lids.points.slice(own).filter((_, i) => i % 2); // an edge has pairs: a place on the rim, and one in the face
  const covered = (point) => back.some((one) => Math.hypot(one.x - point.x, one.y - point.y) < 0.001 && behind(one) === 0);
  const depths = rim.map((point) => ({ point, mm: behind(point) * 1000 }));
  return { widest: Math.max(...depths.map(({ mm }) => mm)), open: Math.max(0, ...depths.filter(({ point }) => !covered(point)).map(({ mm }) => mm)) };
}

test("the edge of the tiger's lids closes the gap in front of its face; the others need none", () => {
  const tiger = gaps("tiger");
  assert.ok(tiger.widest > 10, "the tiger's rim stands in front of its face");
  assert.equal(tiger.open, 0, `a gap of ${tiger.open} mm is still open`);
  for (const friend of ["kangaroo", "koala"]) assert.ok(gaps(friend).open < 2, `${friend}: ${gaps(friend).open} mm`);
});
