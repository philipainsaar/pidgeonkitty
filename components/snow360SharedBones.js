/**
 * A friend and its clothes are many meshes on the same bones. Each has a skeleton of its own, because each is stored in numbers of its
 * own, so in every picture the same bones were worked out and sent to the graphics card again and again: ten times and more.
 * Here they share one skeleton while they are drawn; what makes a mesh its own (`toRest`) goes along with its bindMatrix.
 * Everybody else still finds the skeleton and the bindMatrix of the mesh as they always were.
 *
 *   createSharedBones(bones, inverses)       what the meshes of one friend share
 *   sharesBones(skeleton, shared, toRest)    from now on this skeleton is drawn with the shared one: its own inverses are inverses[i] * toRest
 *   borrowsBones(mesh) / givesBack(mesh)     right before and after the mesh is drawn
 */
import { Matrix4, Skeleton } from "three";

const shares = new WeakMap(), lent = new WeakMap(); // skeleton -> { shared, toRest, turn }; mesh -> what it had before

export const createSharedBones = (bones, inverses) => ({ skeleton: new Skeleton(bones, inverses), turn: 0, ready: false });

export function sharesBones(skeleton, shared, toRest) {
  const own = { shared, toRest, turn: -1, binds: new WeakMap() }; shares.set(skeleton, own);
  // three.js asks every skeleton once per picture, before anything is drawn. Whoever asks for the second time begins a new picture.
  skeleton.update = () => {
    if (own.turn === shared.turn || !shared.ready) { shared.turn++; shared.ready = true; shared.skeleton.update(); }
    own.turn = shared.turn;
  };
}

export function borrowsBones(mesh) {
  const { skeleton, bindMatrix } = mesh, own = skeleton && shares.get(skeleton); if (!own || lent.has(mesh)) return;
  let bind = own.binds.get(mesh); if (!bind) own.binds.set(mesh, bind = new Matrix4().multiplyMatrices(own.toRest, bindMatrix));
  lent.set(mesh, [skeleton, bindMatrix]); mesh.skeleton = own.shared.skeleton; mesh.bindMatrix = bind;
}
export function givesBack(mesh) { const had = lent.get(mesh); if (had) { [mesh.skeleton, mesh.bindMatrix] = had; lent.delete(mesh); } }
