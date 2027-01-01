// The eyelids of the seven friends (plush_skins.mjs, face_shapes.mjs and eyelids.mjs in tools/character): their colour, how close they sit, their light, and how they follow the round eye.
import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import * as THREE from "three";
import { CHARACTERS, REPO, openCharacter, openGlb } from "../tools/character/control_rig/glb.mjs";
import { friendFile } from "../components/snow360FriendFiles.js";
import { createSnow360RiderAnimator } from "../components/snow360RiderAnimator.js";

for (const friend of CHARACTERS) {
  test(`the ${friend}'s lids have one even colour, open and closing`, () => {
    const { g } = openGlb(path.join(REPO, "public", friendFile(`alien-${friend}`)));
    const [part] = g.meshes[g.nodes.find((node) => node.name === "Eyelids").mesh].primitives;
    assert.ok([part.attributes, ...part.targets].every((one) => one.COLOR_0 === undefined), "no point has a colour of its own: those gave streaks and stripes");
    assert.ok(!part.extras?.withoutEdge, "no strip of fur behind the lids");
    assert.equal(g.materials[part.material].pbrMetallicRoughness.baseColorTexture, undefined);
  });
}

/** The largest gap between the rim of a friend's lids and the face behind it, in millimetres. */
function gaps(friend) {
  const { g, acc, dequant } = openCharacter(`alien-${friend}`);
  const partOf = (name) => {
    const node = g.nodes.find((one) => one.name === name);
    const [part] = g.meshes[node.mesh].primitives;
    const values = acc(part.attributes.POSITION), toRest = dequant(g, acc, g.skins[node.skin]);
    return { part, points: Array.from({ length: values.length / 3 }, (_, i) => new THREE.Vector3().fromArray(values, 3 * i).applyMatrix4(toRest)) };
  };
  const lids = partOf("Eyelids"), face = partOf("QuadMesh");
  const shapes = lids.part.targets.map((target) => acc(target.POSITION));
  const rim = lids.points.filter((_, i) => shapes.every((shape) => Math.hypot(shape[3 * i], shape[3 * i + 1], shape[3 * i + 2]) < 1e-4));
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
  return Math.max(...rim.map((point) => behind(point) * 1000));
}

test("the lids sit close to the face, so no dark line shows between them", () => {
  for (const friend of CHARACTERS) { const gap = gaps(friend); assert.ok(gap < (friend === "tiger" ? 7 : 2), `${friend}: ${gap.toFixed(1)} mm`); }
});

for (const friend of CHARACTERS) {
  test(`the ${friend}'s half-closed lids have the light of closed ones, without a dark band`, () => {
    const { g, acc } = openGlb(path.join(REPO, "public", friendFile(`alien-${friend}`)));
    const mesh = g.meshes[g.nodes.find((node) => node.name === "Eyelids").mesh];
    const [part] = mesh.primitives, names = mesh.extras.targetNames;
    const resting = acc(part.attributes.NORMAL), added = part.targets.map((target) => acc(target.NORMAL));
    for (const side of ["L", "R"]) {
      const blink = added[names.indexOf(`Blink_${side}`)];
      const mine = Array.from({ length: resting.length / 3 }, (_, i) => i).filter((i) => [0, 1, 2].some((k) => blink[3 * i + k]));
      const normals = (sixteenths) => {
        const fix = added[names.indexOf(`LidFix_${side}_${String(sixteenths).padStart(2, "0")}`)];
        return mine.map((i) => new THREE.Vector3(...[0, 1, 2].map((k) => resting[3 * i + k] + blink[3 * i + k] * sixteenths / 16 + (fix?.[3 * i + k] ?? 0))));
      };
      const shut = normals(16), front = shut.reduce((sum, n) => sum.add(n), new THREE.Vector3()).normalize();
      const furthest = (list) => Math.max(...list.map((n) => THREE.MathUtils.radToDeg(n.angleTo(front))));
      for (let sixteenths = 1; sixteenths < 16; sixteenths++) {
        const turned = furthest(normals(sixteenths));
        assert.ok(turned < furthest(shut) + 3, `${side}, ${sixteenths}/16 closed: ${turned} degrees from the front, closed ${furthest(shut)}`);
      }
    }
  });
}

test("the lids keep to the eye between two frames and while two moves mix", () => {
  const names = ["L", "R"].flatMap((side) => [`Blink_${side}`, ...Array.from({ length: 15 }, (_, i) => `LidFix_${side}_${String(i + 1).padStart(2, "0")}`)]);
  /** The shapes of lids that are `closed` (0..1), as the moves have them in their frames. */
  const shapes = (closed) => names.map((name) => (name.startsWith("Blink_") ? closed : Math.max(0, 1 - Math.abs(16 * closed - Number(name.slice(-2))))));
  const lids = new THREE.Mesh();
  lids.name = "Eyelids";
  lids.morphTargetDictionary = Object.fromEntries(names.map((name, i) => [name, i]));
  lids.morphTargetInfluences = names.map(() => 0);
  const character = new THREE.Group().add(lids);
  const move = (name, ...frames) => new THREE.AnimationClip(name, 1, [
    new THREE.NumberKeyframeTrack("Eyelids.morphTargetInfluences", frames.map((_, i) => i / (frames.length - 1)), frames.flatMap(shapes)),
  ]);
  const animator = createSnow360RiderAnimator(character, [move("Blinks", 0.25, 0.75), move("Sleeps", 1, 1)]);
  const check = (closed) => shapes(closed).forEach((weight, i) => {
    assert.ok(Math.abs(lids.morphTargetInfluences[i] - weight) < 1e-6, `${closed} closed, ${names[i]}: ${lids.morphTargetInfluences[i]} instead of ${weight}`);
  });
  animator.setPose("Blinks", "first");
  animator.update(0.5);
  check(0.5); // half-way between two frames
  animator.update(0);
  check(0.5); // a paused game changes nothing
  animator.setPose("Sleeps", "second", { fadeSeconds: 0.2 });
  animator.update(0.1);
  check((0.55 + 1) / 2); // half of each move
  animator.dispose();
});
