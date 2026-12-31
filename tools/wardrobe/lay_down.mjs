/**
 * Lays the loose end of a cord or ribbon down on the cloth beside it. Its other end stays where it is fastened.
 *
 *   node tools/wardrobe/lay_down.mjs <in.glb> <out.glb> --box 0.2,0.42,0.5,0.76,-0.3,-0.1 [--full 0 --none 0.2 --gap 0.02]
 *
 * box         x from, to, y from, to, z from, to in metres at rest: every loose piece that lies in it completely is laid down. x counts for
 *             both sides
 * full, none  measured along the cord from its lowest point: up to "full" it lies on the cloth and moves with it, from "none" on it is
 *             as it was; in between it changes softly
 * gap         from the middle of the cord to the cloth: its thickness
 * The points keep their order. Afterwards: fit.mjs <id>, publish.mjs (art/character/control_rig/README.md).
 */
import { openCharacter, openGlb } from "../character/control_rig/glb.mjs";
import * as THREE from "three";

const [from, to, ...words] = process.argv.slice(2);
const option = (name, other) => { const at = words.indexOf(`--${name}`); return at < 0 ? other : words[at + 1]; };
const BOX = option("box", "").split(",").map(Number);
const [FULL, NONE, GAP] = [["full", 0], ["none", 0.2], ["gap", 0.02]].map(([name, other]) => Number(option(name, other)));
if (BOX.length !== 6 || BOX.some(Number.isNaN)) throw new Error("--box needs six numbers.");
const SOFT = 0.02; // the way along the cord over which its middle is averaged
const HOLD = 0.05; // what holds the cord changes over a longer way than its shape, or it stretches in one spot

const friend = openCharacter("alien-cat");
const file = openGlb(from);
const { g, acc, add } = file;
const V = (list, i) => new THREE.Vector3().fromArray(list, 3 * i);

for (const node of g.nodes.filter((n) => n.mesh != null && n.skin != null)) {
  const primitives = g.meshes[node.mesh].primitives;
  const rest = friend.dequant(g, acc, g.skins[node.skin]);
  const swap = new Map(); // parts of a mesh often share their points
  for (const primitive of primitives) {
    const { POSITION, NORMAL, JOINTS_0, WEIGHTS_0 } = primitive.attributes;
    if (swap.has(POSITION)) continue;
    const raw = acc(POSITION), count = raw.length / 3;
    const place = new Float32Array(raw.length);
    for (let i = 0; i < count; i++) V(raw, i).applyMatrix4(rest).toArray(place, 3 * i);
    const index = primitives.filter((q) => q.attributes.POSITION === POSITION).flatMap((q) => [...acc(q.indices)]);

    // Loose pieces; points at one place count as one.
    const first = new Int32Array(count), up = Int32Array.from({ length: count }, (_, i) => i), seen = new Map();
    const find = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
    for (let i = 0; i < count; i++) {
      const key = [0, 1, 2].map((c) => Math.round(place[3 * i + c] * 20000)).join();
      if (!seen.has(key)) seen.set(key, i);
      first[i] = seen.get(key);
      up[find(i)] = find(first[i]);
    }
    for (let t = 0; t < index.length; t += 3) { up[find(index[t + 1])] = find(index[t]); up[find(index[t + 2])] = find(index[t]); }
    const pieces = new Map();
    for (const i of new Set(index)) { const piece = find(i); (pieces.get(piece) || pieces.set(piece, []).get(piece)).push(i); }
    const inBox = (i) => [Math.abs(place[3 * i]), place[3 * i + 1], place[3 * i + 2]].every((x, c) => x >= BOX[2 * c] && x <= BOX[2 * c + 1]);
    const cords = [...pieces].filter(([, points]) => points.every(inBox));
    const [cloth] = [...pieces].sort((a, b) => b[1].length - a[1].length)[0]; // the garment itself, not collars and belts
    if (!cords.length) continue;
    const faces = [];
    for (let t = 0; t < index.length; t += 3) if (find(index[t]) === cloth) faces.push([index[t], index[t + 1], index[t + 2]]);

    const next = place.slice(), joints = Uint8Array.from(acc(JOINTS_0)), weights = Uint8Array.from(acc(WEIGHTS_0), (x) => Math.round(255 * x));
    const triangle = new THREE.Triangle(), spot = new THREE.Vector3(), share = new THREE.Vector3();
    const onCloth = (p) => {
      let best = { distance: Infinity };
      for (const face of faces) {
        triangle.set(...face.map((i) => V(place, i)));
        triangle.closestPointToPoint(p, spot);
        const distance = spot.distanceTo(p);
        if (distance < best.distance) best = { distance, face, spot: spot.clone(), share: triangle.getBarycoord(spot, share).toArray() };
      }
      return best;
    };

    for (const [piece, points] of cords) {
      // The way along the cord from its lowest point.
      const beside = new Map();
      for (let t = 0; t < index.length; t += 3) {
        if (find(index[t]) !== piece) continue;
        for (let k = 0; k < 3; k++) {
          const [a, b] = [first[index[t + k]], first[index[t + ((k + 1) % 3)]]], far = V(place, a).distanceTo(V(place, b));
          for (const [x, y] of [[a, b], [b, a]]) (beside.get(x) || beside.set(x, []).get(x)).push([y, far]);
        }
      }
      const lowest = [...beside.keys()].reduce((a, b) => (place[3 * b + 1] < place[3 * a + 1] ? b : a));
      const way = new Map([[lowest, 0]]), open = [lowest];
      while (open.length) {
        const a = open.shift();
        for (const [b, far] of beside.get(a)) if (!(way.get(b) <= way.get(a) + far + 1e-9)) { way.set(b, way.get(a) + far); open.push(b); }
      }
      const line = () => Array.from({ length: Math.ceil(Math.max(...way.values()) / 0.01) + 2 }, (_, k) => { // the middle, from the points about as far along
        const sum = new THREE.Vector3(); let total = 0;
        for (const [i, w] of way) { const s = Math.exp(-(((w - k * 0.01) / SOFT) ** 2)); sum.addScaledVector(V(place, i), s); total += s; }
        return sum.divideScalar(total);
      });
      // Measured on the surface, the far side of a curve is further along than the near side. Measured on the middle, both are level.
      for (let pass = 0; pass < 3; pass++) {
        const middle = line();
        for (const [i, w] of way) {
          let best = [Infinity, w];
          for (let k = Math.max(0, Math.floor((w - 0.03) / 0.01)); k < Math.min(middle.length - 1, (w + 0.03) / 0.01); k++) {
            const step = middle[k + 1].clone().sub(middle[k]), t = Math.min(1, Math.max(0, V(place, i).sub(middle[k]).dot(step) / step.lengthSq()));
            const far = middle[k].clone().addScaledVector(step, t).distanceTo(V(place, i));
            if (far < best[0]) best = [far, (k + t) * 0.01];
          }
          way.set(i, best[1]);
        }
      }
      const steps = line().map((middle) => {
        const hit = onCloth(middle);
        const out = middle.clone().sub(hit.spot).normalize();
        return { hit, middle, move: hit.spot.clone().addScaledVector(out, GAP).sub(middle) };
      });
      const moves = steps.map((_, k) => { // even along the cord
        const sum = new THREE.Vector3(); let total = 0;
        steps.forEach(({ move }, j) => { const s = Math.exp(-((((j - k) * 0.01) / SOFT) ** 2)); sum.addScaledVector(move, s); total += s; });
        return sum.divideScalar(total);
      });
      // The middle of the cord as it was and as it will lie. Its round shape turns along, so that it stays as thick in the curves.
      const share01 = (w, full, none) => { const t = Math.min(1, Math.max(0, (none - w) / (none - full))); return t * t * (3 - 2 * t); };
      const was = steps.map(({ middle }) => middle), will = was.map((middle, k) => middle.clone().addScaledVector(moves[k], share01(k * 0.01, FULL, NONE)));
      const along = (curve, k) => curve[Math.min(curve.length - 1, k + 2)].clone().sub(curve[Math.max(0, k - 2)]).normalize();
      const turns = was.map((_, k) => new THREE.Quaternion().setFromUnitVectors(along(was, k), along(will, k)));
      for (const i of points) {
        const w = way.get(first[i]), k = Math.floor(w / 0.01), part = w / 0.01 - k;
        const old = was[k].clone().lerp(was[k + 1], part), fresh = will[k].clone().lerp(will[k + 1], part);
        V(place, i).sub(old).applyQuaternion(turns[k].clone().slerp(turns[k + 1], part)).add(fresh).toArray(next, 3 * i);
        const much = share01(w, FULL - HOLD, NONE + HOLD);
        const hold = new Map();
        const take = (j, part) => { for (let c = 0; c < 4; c++) if (weights[4 * j + c]) hold.set(joints[4 * j + c], (hold.get(joints[4 * j + c]) || 0) + (part * weights[4 * j + c]) / 255); };
        take(i, 1 - much);
        const { face, share: parts } = steps[k].hit;
        face.forEach((j, c) => take(j, much * parts[c]));
        const best = [...hold].sort((a, b) => b[1] - a[1]).slice(0, 4), total = best.reduce((a, [, x]) => a + x, 0);
        let left = 255;
        for (let c = 0; c < 4; c++) { const x = best[c] ? Math.min(left, Math.round((255 * best[c][1]) / total)) : 0; joints[4 * i + c] = best[c] ? best[c][0] : 0; weights[4 * i + c] = x; left -= x; }
        weights[4 * i] += left; // together always exactly one
      }
      console.log(node.name, "cord with", points.length, "points,", Math.max(...way.values()).toFixed(2), "m long; its end lay", steps[0].hit.distance.toFixed(3), "m from the cloth, now", GAP);
    }

    // Every point turns as far as the cloth around it.
    const facing = (list) => {
      const sums = new Map();
      for (let t = 0; t < index.length; t += 3) {
        if (!cords.some(([piece]) => piece === find(index[t]))) continue;
        const [a, b, c] = [0, 1, 2].map((k) => V(list, index[t + k])), n = b.sub(a).cross(c.sub(a));
        for (let k = 0; k < 3; k++) { const at = first[index[t + k]]; sums.set(at, (sums.get(at) || new THREE.Vector3()).add(n)); }
      }
      return (i) => sums.get(first[i]).clone().normalize();
    };
    const [before, after] = [facing(place), facing(next)];
    const back = rest.clone().invert(), toFile = new THREE.Matrix3().setFromMatrix4(back), toRoom = new THREE.Matrix3().setFromMatrix4(rest);
    const old = g.accessors[POSITION];
    if (old.componentType !== 5122 || !old.normalized) throw new Error("This file keeps its points in another way.");
    const whole = new Int16Array(4 * count), turned = new Int8Array(4 * count), normals = acc(NORMAL);
    const min = [Infinity, Infinity, Infinity], max = min.map((m) => -m), changed = new Set(cords.flatMap(([, points]) => points));
    for (let i = 0; i < count; i++) {
      const p = changed.has(i) ? V(next, i).applyMatrix4(back) : V(raw, i), n = V(normals, i);
      if (changed.has(i)) n.applyMatrix3(toRoom).normalize().applyQuaternion(new THREE.Quaternion().setFromUnitVectors(before(i), after(i))).applyMatrix3(toFile).normalize();
      p.toArray().forEach((x, c) => { const value = Math.round(x * 32767); whole[4 * i + c] = value; min[c] = Math.min(min[c], value); max[c] = Math.max(max[c], value); });
      n.toArray().forEach((x, c) => { turned[4 * i + c] = Math.round(x * 127); });
    }
    const fresh = {
      POSITION: add(whole, "VEC3", { target: 34962, normalized: true, stride: 8 }), NORMAL: add(turned, "VEC3", { target: 34962, normalized: true, stride: 4 }),
      JOINTS_0: add(joints, "VEC4", { target: 34962, stride: 4 }), WEIGHTS_0: add(weights, "VEC4", { target: 34962, normalized: true, stride: 4 }),
    };
    Object.assign(g.accessors[fresh.POSITION], { min, max });
    swap.set(POSITION, fresh);
    for (const q of primitives) if (q !== primitive && q.attributes.POSITION === POSITION) Object.assign(q.attributes, fresh);
    Object.assign(primitive.attributes, fresh);
    swap.set(fresh.POSITION, fresh);
  }
}
file.pack(to);
