// A friend in the snow is measured by a few of its points: as low and as wide as with all of them, in every pose.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { Box3, Quaternion, Vector3 } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { REPO } from "../tools/character/control_rig/glb.mjs";
import { cloneSnow360Character, fitSnow360Outfit, wearSnow360Outfit } from "../components/snow360Dressing.js";
import { friendFile } from "../components/snow360FriendFiles.js";
import { farPoints, reach } from "../components/snow360FarPoints.js";
import { createSnow360Moves } from "../components/snow360Moves.js";
import { createSnow360RiderAnimator } from "../components/snow360RiderAnimator.js";

/** A model without its pictures, which Node cannot open. */
function loadShapes(url) {
  const file = fs.readFileSync(path.join(REPO, "public", url));
  const length = file.readUInt32LE(12), g = JSON.parse(file.subarray(20, 20 + length));
  for (const material of g.materials || []) for (const part of [material, material.pbrMetallicRoughness || {}, ...Object.values(material.extensions || {})]) {
    for (const key of Object.keys(part)) if (key.endsWith("Texture")) delete part[key];
  }
  delete g.textures; delete g.images;
  for (const list of ["extensionsUsed", "extensionsRequired"]) if (g[list]) g[list] = g[list].filter((name) => name !== "EXT_texture_webp");
  let json = Buffer.from(JSON.stringify(g));
  json = Buffer.concat([json, Buffer.alloc((4 - (json.length % 4)) % 4, 32)]);
  const whole = Buffer.concat([file.subarray(0, 20), json, file.subarray(20 + length)]);
  whole.writeUInt32LE(whole.length, 8); whole.writeUInt32LE(json.length, 12);
  return new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(whole.buffer.slice(whole.byteOffset, whole.byteOffset + whole.length), "");
}

const moves = await loadShapes("/models/snow360-moves.glb");
async function friendly(id) {
  const base = await loadShapes(friendFile(id)), character = cloneSnow360Character(base, moves, id);
  const entry = fitSnow360Outfit(character, { characterId: id, outfit: {}, resolved: { pieces: [], urls: [], helds: [], morphs: {} }, garments: [], fit: {} }); wearSnow360Outfit(character, entry, await entry.final, []);
  const animator = createSnow360RiderAnimator(character, createSnow360Moves(base, moves)), skins = []; character.traverse((mesh) => { if (mesh.isSkinnedMesh && !mesh.userData.furShell && mesh.visible) skins.push(mesh); });
  return { character, animator, skins, body: skins.reduce((a, b) => (b.geometry.attributes.position.count > a.geometry.attributes.position.count ? b : a)) };
}

for (const id of ["alien-cat", "alien-penguin", "alien-kangaroo"]) test(`${id} reaches just as far`, async () => {
  const { character, body, skins, animator } = await friendly(id), all = body.geometry.attributes.position.count, few = farPoints(body.geometry);
  assert.ok(few.length > 100 && few.length < all / 20, `${few.length} of ${all} points`); assert.equal(farPoints(body.geometry), few, "looked for once");
  for (const [move, seconds] of [["Headstand", 1.6], ["Roll", 0.35], ["Roll", 0.6], ["Idle", 1], ["SnowboardTuck", 0.5], ["SnowboardWipeout", 0.5], ["SnowboardFaceplant", 0.5]].filter(([name]) => animator.has?.(name) ?? true)) {
    animator.reset(); animator.setPose(move, move, { fadeSeconds: 0, oneShot: true }); animator.update(seconds);
    character.quaternion.copy(new Quaternion().setFromAxisAngle(new Vector3(1, 0.4, 0.2).normalize(), seconds * 2)); character.updateMatrixWorld(true);
    const wanted = new Box3(), got = new Box3();
    for (const mesh of skins) { if (!mesh.visible || mesh.userData.plushLayer !== undefined) continue; mesh.skeleton.update(); mesh.computeBoundingBox(); wanted.union(mesh.boundingBox.clone().applyMatrix4(mesh.matrixWorld)); reach(mesh, got); }
    const size = wanted.getSize(new Vector3()).y; assert.ok(size > 0.3, "there is somebody");
    for (const end of ["min", "max"]) for (const axis of ["x", "y", "z"]) assert.ok(Math.abs(wanted[end][axis] - got[end][axis]) < 0.012 * size, `${move} at ${seconds}: ${end} ${axis} ${wanted[end][axis]} and ${got[end][axis]}`);
  }
});
