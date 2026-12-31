// Sleeves whose pattern stays true when an arm reaches out (components/snow360ReachingSleeves.js).
import test from "node:test";
import assert from "node:assert/strict";
import { MeshStandardMaterial, ShaderLib, Texture } from "three";
import { openGlb } from "../tools/character/control_rig/glb.mjs";
import { friend } from "../tools/wardrobe/cut_cloth.mjs";
import { knowArms, withReachingSleeves } from "../components/snow360ReachingSleeves.js";

const cloth = (reach) => { const material = new MeshStandardMaterial({ map: new Texture() }); material.userData = reach ? { reach } : {}; return material; };
const REACH = { arms: [[[-0.3, 0.6, 0], [-0.5, 0.5, 0.1]], [[0.3, 0.6, 0], [0.5, 0.5, 0.1]]], long: 2 };

test("only cloth that asks for it gets gliding sleeves, and the loaded material stays as it was", () => {
  const plain = cloth(); assert.equal(withReachingSleeves(plain), plain);
  const source = cloth(REACH), made = withReachingSleeves(source);
  assert.notEqual(made, source); assert.equal(withReachingSleeves(source), made, "made once"); assert.equal(withReachingSleeves(made), made, "not twice");
  assert.notEqual(made.customProgramCacheKey(), plain.customProgramCacheKey());
  assert.deepEqual(withReachingSleeves([plain, source]), [plain, made]);
});

test("every picture of the cloth glides along, and the places of both arms are known", () => {
  const made = withReachingSleeves(cloth(REACH)), shader = { uniforms: {}, vertexShader: ShaderLib.standard.vertexShader, fragmentShader: ShaderLib.standard.fragmentShader };
  made.onBeforeCompile(shader, null);
  for (const name of ["vMapUv", "vNormalMapUv", "vRoughnessMapUv", "vMetalnessMapUv", "vAoMapUv"]) assert.ok(shader.vertexShader.includes(`${name} +=`), name);
  assert.ok(shader.vertexShader.indexOf("uniform float uArmLong") < shader.vertexShader.indexOf("void main"));
  assert.equal(shader.uniforms.uArmPlaces.value.length, 4); assert.equal(shader.uniforms.uArmLong.value, 2);
  knowArms({ bones: ["Bone_000", "Bone_011", "Bone_013", "Bone_016", "Bone_018"].map((name) => ({ name })) });
  assert.deepEqual(shader.uniforms.uArmBones.value.toArray(), [2, 1, 4, 3]);
});

test("coat and shirt of Captain Puffbeard have a second pattern for reaching arms", () => {
  for (const [name, cloths] of [["puffbeard-coat", ["Velvet", "Braid"]], ["puffbeard-shirt", ["Cotton"]]]) {
    const { g, acc } = openGlb(`public/models/${name}.glb`), skin = g.skins[g.nodes.find((n) => n.mesh !== undefined).skin], at = friend().dequant(g, acc, skin);
    for (const kind of cloths) {
      const material = g.materials.findIndex((m) => m.name.endsWith(kind)), part = g.meshes.flatMap((m) => m.primitives).find((p) => p.material === material), { reach } = g.materials[material].extras; assert.ok(reach.long > 1.6 && reach.long < 2.4, `${name}: ${reach.long}`);
      // the arms in the file are the arms of the friend
      ["Bone_013", "Bone_011", "Bone_018", "Bone_016"].forEach((bone, k) => { const e = friend().bind[bone].elements, m = at.elements, p = reach.arms.flat()[k]; for (const c of [0, 1, 2]) assert.ok(Math.abs(m[c] * p[0] + m[4 + c] * p[1] + m[8 + c] * p[2] + m[12 + c] - e[12 + c]) < 0.001, bone); });
      const [a, b] = ["TEXCOORD_0", "TEXCOORD_1"].map((x) => acc(part.attributes[x])); assert.equal(a.length, b.length); assert.ok(b.every(Number.isFinite));
      const glides = a.filter((v, i) => Math.abs(v - b[i]) > 0.01).length, P = g.accessors[part.attributes.POSITION].count; assert.ok(glides > 40, `${name} ${kind}: ${glides} of ${P}`);
    }
  }
});
