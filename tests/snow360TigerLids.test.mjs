// The tiger's eyelids are orange as soon as they close (tools/character/tiger_lids.mjs).
import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { REPO, openGlb } from "../tools/character/control_rig/glb.mjs";
import { friendFile } from "../components/snow360FriendFiles.js";

const { g, acc } = openGlb(path.join(REPO, "public", friendFile("alien-tiger")));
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
const isWhite = (list, point) => list[3 * point + 2] > 0.2; // orange fur has very little blue
/** How far each point travels when both eyes close, from 0 (at the rim) to 1 (the furthest lash). */
const travel = (() => {
  const [left, right] = ["Blink_L", "Blink_R"].map((name) => acc(part.targets[names.indexOf(name)].POSITION));
  const far = Array.from({ length: resting.length / 3 }, (_, i) => Math.hypot(...[0, 1, 2].map((k) => left[3 * i + k] + right[3 * i + k])));
  const most = Math.max(...far);
  return far.map((d) => d / most);
})();
const moving = travel.map((_, i) => i).filter((i) => travel[i] > 1 / 3); // past the soft edge at the rim

test("the tiger's lids close in orange, with white only where they meet the muzzle", () => {
  const shut = colours(16);
  assert.ok(moving.some((i) => isWhite(resting, i)), "the thin line around open eyes keeps its colours");
  assert.equal(moving.filter((i) => isWhite(shut, i)).length, 0, "white on the moving part of a closed lid");
  assert.ok(travel.some((d, i) => d === 0 && isWhite(shut, i)), "the rim matches the white muzzle");
});

test("the tiger's lids keep one colour while they close", () => {
  const shut = colours(16);
  for (let closed = 1; closed < 16; closed++) {
    const most = colours(closed).reduce((max, c, i) => Math.max(max, Math.abs(c - shut[i])), 0);
    assert.ok(most < 0.004, `${closed}/16 closed: ${most}`);
  }
});
