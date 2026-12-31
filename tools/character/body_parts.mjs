// The pieces of a friend's body: head and body in one, and beside it ears, antennas, tail, feet and nose where they are pieces of their own.
import * as THREE from "three";

/** `points` in metres (feet on the ground, face to +Z), `index` = their triangles. partOf[i] is the piece of point i: { name, list, box, middle, size }. */
export function partsOf(points, index) {
  // Points at one place are one point; what hangs together is one piece.
  const places = new Map(), place = points.map((p) => { const key = p.toArray().map((x) => x.toFixed(4)).join(); if (!places.has(key)) places.set(key, places.size); return places.get(key); });
  const up = Array.from({ length: places.size }, (_, i) => i);
  const root = (a) => { while (up[a] !== a) a = up[a] = up[up[a]]; return a; };
  for (let t = 0; t < index.length; t += 3) { up[root(place[index[t]])] = root(place[index[t + 1]]); up[root(place[index[t + 1]])] = root(place[index[t + 2]]); }
  const parts = new Map();
  points.forEach((p, i) => { const key = root(place[i]); if (!parts.has(key)) parts.set(key, { box: new THREE.Box3(), list: [] }); const one = parts.get(key); one.box.expandByPoint(p); one.list.push(i); });
  const largest = [...parts.values()].sort((a, b) => b.list.length - a.list.length)[0];
  for (const one of parts.values()) {
    const { min, max } = one.box, middle = one.box.getCenter(new THREE.Vector3());
    one.middle = middle; one.size = one.box.getSize(new THREE.Vector3());
    one.name = one === largest ? "body" : max.y < 0.15 ? "foot" : max.y > 1.6 && Math.abs(middle.x) < 0.2 ? "antenna" : max.z < 0 ? "tail" : min.z > 0.3 ? "nose" : "ear";
  }
  return { parts: [...parts.values()], partOf: place.map((k) => parts.get(root(k))), place, places: places.size, body: largest };
}
