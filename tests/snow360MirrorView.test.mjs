import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { glassShare, mirrorPause } from "../components/snow360MirrorView.js";

// The mirror stands where Snow360WelcomeStudioMirror.jsx puts it, and the camera where it stands in the Style Studio of a phone.
const mirror = new THREE.Group(); mirror.position.set(1.95, 1.48, 4.03); mirror.rotation.y = Math.PI;
const look = (wide, high, away = 1) => { const eye = new THREE.PerspectiveCamera(43, wide / high, 0.1, 200), at = new THREE.Vector3(0, 1.1, 1.8); eye.position.set(1.37, 3.02, -3.43).sub(at).multiplyScalar(away).add(at); eye.lookAt(at); eye.updateProjectionMatrix(); return eye; };

test("the mirror rests while nobody sees its glass, and hardly works for a sliver of it", () => {
  const upright = glassShare(mirror, look(393, 691)), wide = glassShare(mirror, look(1500, 760)), near = glassShare(mirror, look(393, 691, 0.6));
  assert.ok(upright > 0 && upright < 0.2, `${upright} of it on an upright phone`); assert.ok(wide > 0.5, `${wide} of it on a laptop`); assert.equal(near, 0);
  const behind = look(1500, 760); behind.position.set(0, 1, -4); behind.lookAt(0, 1, -20); assert.equal(glassShare(mirror, behind), 0);
  assert.equal(mirrorPause(near, true), Infinity); assert.equal(mirrorPause(0, false), Infinity);
  assert.equal(mirrorPause(upright, true), 0.5); assert.equal(mirrorPause(wide, true), 1 / 24);
  assert.equal(mirrorPause(upright, false), 0); assert.equal(mirrorPause(wide, false), 0); // a laptop paints it every time
});
