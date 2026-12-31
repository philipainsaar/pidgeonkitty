import test from "node:test";
import assert from "node:assert/strict";
import { CylinderGeometry } from "three";
import { MeshBVH } from "three-mesh-bvh";
import { intoTrousers } from "../components/snow360Boots.js";
import { resolveWardrobe } from "../components/snow360WardrobeCatalog.js";

// One trouser leg: 0.1 m wide around x = 0.2, from 0.03 m above the ground up.
const leg = new CylinderGeometry(0.1, 0.1, 0.4, 48, 8, true).translate(0.2, 0.23, 0);
const trousers = { bvh: new MeshBVH(leg) };
const ring = (radius, y) => Array.from({ length: 16 }, (_, i) => [0.2 + radius * Math.cos(i * Math.PI / 8), y, radius * Math.sin(i * Math.PI / 8)]).flat();
const far = (p, i) => Math.hypot(p[3 * i] - 0.2, p[3 * i + 2]);

test("a boot wider than the trousers is pressed inside, its top is not drawn, its foot stays", () => {
  const { p, gone } = intoTrousers(Float32Array.from([...ring(0.13, 0.01), ...ring(0.13, 0.08), ...ring(0.13, 0.15)]), trousers, 0.1);
  for (let i = 0; i < 16; i++) {
    assert.ok(Math.abs(far(p, i) - 0.13) < 1e-5, "below the hem nothing changes");
    assert.ok(far(p, 16 + i) < 0.1, "inside the cloth");
  }
  assert.deepEqual([...gone], [...Array(32).fill(0), ...Array(16).fill(1)]);
});

test("a shoe that fits stays as it is", () => {
  const shoe = Float32Array.from([...ring(0.07, 0.08), ...ring(0.07, 0.15)]);
  assert.deepEqual([...intoTrousers(shoe, trousers, 0.1).p], [...shoe]);
});

test("only the wide Bubblegum pants do this", () => {
  assert.equal(resolveWardrobe({ bottom: "bubblegum-pants", shoes: "panda-boots" }, "alien-cat").overBoots, 0.1);
  assert.equal(resolveWardrobe({ bottom: "base-shorts", shoes: "panda-boots" }, "alien-cat").overBoots, null);
});
