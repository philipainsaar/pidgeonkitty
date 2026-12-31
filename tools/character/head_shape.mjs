// Gives a friend the round head of components/snow360HeadShape.js. Used by split_friends.mjs, on the copy the game loads.
import "./control_rig/quiet.mjs";
import * as THREE from "three";
import { fromRepo, openCharacter } from "./control_rig/glb.mjs";

const { onHeadShape, turnHeadShape, hasHeadShape } = await fromRepo("components/snow360HeadShape.js");

const V = () => new THREE.Vector3();

/** Reshapes the friend itself in an opened GLB: its body, eyes and lids. `own` tells them from clothes, if there are any in the file. */
export function reshapeHead({ g, acc, add }, friend, own = () => true) {
  if (!hasHeadShape(friend)) return;
  const { dequant } = openCharacter(friend);
  for (const node of g.nodes) {
    if (node.mesh === undefined || !own(node)) continue;
    const to = dequant(g, acc, g.skins[node.skin]), back = to.clone().invert(), turn = new THREE.Matrix3().getNormalMatrix(to), turnBack = new THREE.Matrix3().getNormalMatrix(back);
    const mesh = g.meshes[node.mesh], shapes = mesh.extras?.targetNames || [];
    for (const part of mesh.primitives) {
      const { attributes: T, targets = [] } = part, points = acc(T.POSITION), count = points.length / 3;
      const rest = (list) => { const out = new Float32Array(list.length); for (let i = 0; i < count; i++) V().fromArray(list, 3 * i).applyMatrix4(to).toArray(out, 3 * i); return out; };
      const home = (list) => { const out = new Float64Array(list.length); for (let i = 0; i < count; i++) V().fromArray(list, 3 * i).applyMatrix4(back).toArray(out, 3 * i); return out; };
      const directions = (list, m) => { const out = new Float32Array(list.length); for (let i = 0; i < count; i++) V().fromArray(list, 3 * i).applyMatrix3(m).normalize().toArray(out, 3 * i); return out; };
      const plus = (a, b, k = 1) => a.map((v, i) => v + k * b[i]);
      const at = rest(points), now = home(onHeadShape(friend, at));
      // The closing eyelids: every sixteenth of a blink ends where the round head has that lid.
      const deltas = targets.map((target) => acc(target.POSITION)), next = new Map();
      shapes.forEach((name, t) => {
        const [, kind, side, sixteenth] = name.match(/^(Blink|LidFix)_([LR])(?:_(\d+))?$/) || [];
        if (!kind) return;
        const blink = deltas[shapes.indexOf(`Blink_${side}`)], share = kind === "Blink" ? 1 : sixteenth / 16;
        const then = kind === "Blink" ? plus(points, blink) : plus(plus(points, blink, share), deltas[t]);
        next.set(name, { delta: plus(home(onHeadShape(friend, rest(then))), now, -1), side, share, kind });
      });
      for (const one of next.values()) if (one.kind === "LidFix") one.delta = plus(one.delta, next.get(`Blink_${one.side}`).delta, -one.share);
      const fits = now.every((v) => Math.abs(v) <= 1.0001);
      T.POSITION = fits ? add(quarters(now), "VEC3", { target: 34962, normalized: true, stride: 8, bounds: undefined }) : add(Float32Array.from(now), "VEC3", { target: 34962, bounds: true });
      if (fits) bounds(g.accessors[T.POSITION], now);
      if (T.NORMAL !== undefined) T.NORMAL = add(bytes(directions(turnHeadShape(friend, at, directions(acc(T.NORMAL), turn)), turnBack)), "VEC3", { target: 34962, normalized: true, stride: 4 });
      shapes.forEach((name, t) => {
        const one = next.get(name);
        if (!one) return;
        if (one.delta.some((v) => Math.abs(v) > 1)) throw new Error(`${name} moves too far`);
        const id = add(quarters(one.delta), "VEC3", { target: 34962, normalized: true, stride: 8 });
        bounds(g.accessors[id], one.delta);
        targets[t].POSITION = id;
      });
    }
  }
}
function padded(list, Type, scale) { const out = new Type(4 * list.length / 3); for (let i = 0; i < list.length / 3; i++) for (let c = 0; c < 3; c++) out[4 * i + c] = Math.max(-scale, Math.min(scale, Math.round(scale * list[3 * i + c]))); return out; }
const quarters = (list) => padded(list, Int16Array, 32767), bytes = (list) => padded(list, Int8Array, 127);
function bounds(accessor, list) { for (const [name, pick] of [["min", Math.min], ["max", Math.max]]) accessor[name] = [0, 1, 2].map((c) => { let v = list[c]; for (let i = c; i < list.length; i += 3) v = pick(v, list[i]); return Math.round(32767 * v); }); }
