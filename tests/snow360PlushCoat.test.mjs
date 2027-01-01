import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "three";
import sharp from "sharp";
import { createPlushLayers, createPlushPace, plushLayerShown, plushReady, showPlushLayers, withPlushCoat } from "../components/snow360PlushCoat.js";
import { TUFTS, VELVET, WOOL, readPile } from "../components/snow360PlushFurs.js";
import { pressedFur } from "../components/snow360PlushPress.js";

const FURS = [[TUFTS, { unit: 0.88 }], [VELVET, { unit: 0.88, velvet: true }], [VELVET, { unit: 0.88, velvet: true, strong: true }]];

function friend(plush) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(9), 3));
  geometry.morphAttributes.position = [new THREE.BufferAttribute(new Float32Array(9), 3)];
  const material = new THREE.MeshStandardMaterial({ map: new THREE.Texture() });
  if (plush) material.userData.plush = plush;
  const mesh = new THREE.SkinnedMesh(geometry, material);
  mesh.name = "QuadMesh";
  mesh.bind(new THREE.Skeleton([new THREE.Bone()]));
  return mesh;
}

test("only fur gets a plush coat, once per material", () => {
  const cloth = friend().material, fur = friend({ unit: 0.88 }).material;
  assert.equal(withPlushCoat(cloth), cloth);
  const coat = withPlushCoat(fur);
  assert.notEqual(coat, fur);
  assert.equal(withPlushCoat(fur), coat);
  assert.equal(withPlushCoat(coat), coat, "a coat is not put on twice");
  assert.equal(coat.map, fur.map);
});

test("every place in three.js that the coat hooks into is still there", () => {
  for (const [fur, one] of FURS) for (const plush of [one, { ...one, short: true }]) {
    const { vertexShader, fragmentShader } = THREE.ShaderLib.physical;
    const shader = { uniforms: {}, vertexShader, fragmentShader };
    withPlushCoat(friend(plush).material).onBeforeCompile(shader);
    for (const part of ["vPlush = ", "vPlushNormal = ", "float plushUp", "plushPressed", "plushBehind * plushUp"]) assert.ok(shader.vertexShader.includes(part), part);
    for (const part of ["plushSlope = ", "float edge", "vec2 rise", "discard", "#include <color_fragment>"]) assert.ok(shader.fragmentShader.includes(part), part);
    assert.equal(shader.uniforms.uPlushUnit.value, 0.88);
    assert.equal("PLUSH_STRONG" in withPlushCoat(friend(plush).material).defines, !!plush.strong);
    assert.ok(shader.vertexShader.includes(`uPlushLayer * ${fur.length.toFixed(4)}`) && shader.fragmentShader.includes(fur.shade), fur.name);
    assert.equal(shader.fragmentShader.includes("0.24, plushGloss"), fur === VELVET, "velvet has shiny noses");
    assert.equal(shader.vertexShader.includes("vPlush = transformed"), !!plush.short, "lids unfold: their hairs follow the closing lid");
    assert.ok(shader.fragmentShader.indexOf("#include <color_fragment>") < shader.fragmentShader.indexOf("vec3 deep"), "the lids' own colour comes before the fur is shaded");
  }
});

test("the longer hairs move with the friend and are not taken for its body", () => {
  for (const [fur, plush] of FURS) {
    const mesh = friend(plush), layers = createPlushLayers(mesh);
    assert.equal(layers.length, fur.layers);
    for (const layer of layers) {
      assert.equal(layer.geometry, mesh.geometry);
      assert.equal(layer.skeleton, mesh.skeleton);
      assert.equal(layer.morphTargetInfluences, mesh.morphTargetInfluences);
      assert.ok(!layer.name.startsWith("QuadMesh") && layer.userData.furShell);
    }
    assert.ok(layers.every((layer, i) => !i || layer.renderOrder < layers[i - 1].renderOrder) && layers.at(-1).renderOrder > 0, "the outermost layer is drawn first, after the clothes");
    assert.equal(new Set(layers.map((layer) => layer.material)).size, fur.layers, "every height has its own material");
  }
  assert.deepEqual(createPlushLayers(friend()), []);
});

test("eyelids grow their long hairs only while they close", () => {
  const lids = friend({ unit: 0.88, short: true }), character = new THREE.Group(), camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
  lids.morphTargetDictionary = { Blink_L: 0 };
  lids.morphTargetInfluences = [0];
  character.userData.snow360Plush = createPlushLayers(lids);
  camera.position.set(0, 1, 2.5);
  camera.updateMatrixWorld(true);
  const count = (closed) => {
    lids.morphTargetInfluences[0] = closed;
    showPlushLayers(character, camera, 1000);
    return character.userData.snow360Plush.filter((layer) => layer.visible).length;
  };
  assert.equal(count(0), 0, "open eyes: the folded lids stay a hair-thin line");
  assert.equal(count(1), TUFTS.layers);
});

test("on velvet the dark edge of the eyes turns to fur while they close, and open lids are not drawn", () => {
  const body = friend({ unit: 0.88, velvet: true, lid: [0.4, 0.5, 0.1] }), lids = friend({ unit: 0.88, velvet: true, short: true });
  const character = new THREE.Group(), camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100), shader = { uniforms: {}, ...THREE.ShaderLib.physical };
  body.morphTargetInfluences = [0]; // the body's own shapes are no lids
  lids.morphTargetDictionary = { Blink_L: 0, Blink_R: 1, LidFix_L_02: 2 };
  lids.morphTargetInfluences = [0, 0, 0];
  for (const mesh of [body, lids]) mesh.add(...createPlushLayers(mesh));
  character.userData.snow360Plush = [...body.children, ...lids.children];
  withPlushCoat(body.material).onBeforeCompile(shader);
  camera.position.set(0, 1, 2.5);
  camera.updateMatrixWorld(true);
  const edge = (...closed) => { lids.morphTargetInfluences.splice(0, 2, ...closed); showPlushLayers(character, camera, 1000); body.onBeforeRender(); return shader.uniforms.uPlushShut.value; };
  assert.deepEqual(shader.uniforms.uPlushLid.value, [0.4, 0.5, 0.1]);
  assert.equal(edge(0, 0), 0);
  assert.equal(lids.visible, false);
  assert.ok(edge(0.1, 0.1) === 0 && !lids.visible, "a lid that has hardly moved is a ragged line");
  lids.morphTargetInfluences[2] = 1;
  assert.ok(edge(0.125, 0.125) === 0 && !lids.visible, "the corrections on the way of a blink do not count as closed");
  lids.morphTargetInfluences[2] = 0;
  assert.ok(edge(0.5, 0.5) > 0.2 && lids.visible);
  assert.equal(edge(1, 1), 1);
  const twin = friend(); // the same friend a second time, with open eyes: the start page and the slope have one each
  twin.material = body.material;
  twin.add(...createPlushLayers(twin));
  twin.onBeforeRender();
  assert.equal(shader.uniforms.uPlushShut.value, 0);
  body.children[0].onBeforeRender();
  assert.equal(shader.uniforms.uPlushShut.value, 1);
  assert.equal(edge(0, 0), 0, "open again");
  assert.equal(body.visible, true);
});

test("glass eyes keep their two white spots, and every place they hook into is still there", () => {
  const { material } = friend();
  material.userData.glass = { lights: [[0.5, 0.3, 0.1, 0.12], [0.6, 0.6, 0.06, 0.07]] };
  const glass = withPlushCoat(material), shader = { uniforms: {}, ...THREE.ShaderLib.physical };
  assert.notEqual(glass, material);
  assert.equal(withPlushCoat(glass), glass);
  glass.onBeforeCompile(shader);
  assert.deepEqual(shader.uniforms.uGlassLights.value.map((light) => light.toArray()), material.userData.glass.lights);
  for (const part of ["uGlassLights[2]", "refract(", "glassWhite", "* edge * edge * edge"]) assert.ok(shader.fragmentShader.includes(part), part);
});

test("only a friend in velvet waits for the drawn picture", () => {
  assert.equal(plushReady(new THREE.Group().add(friend({ unit: 0.88 }))), null);
  assert.equal(plushReady(new THREE.Group().add(friend())), null);
  assert.ok(plushReady(new THREE.Group().add(friend({ unit: 0.88, velvet: true }))) instanceof Promise);
});

test("clothes press the fur flat, and it rises again beside them", () => {
  // A strip of ten squares; cloth lies close on the first three points of both rows.
  const wide = 11, index = [], cloth = new Float64Array(2 * wide).fill(Infinity);
  for (let i = 0; i < wide - 1; i++) index.push(i, i + 1, i + wide, i + 1, i + wide + 1, i + wide);
  for (const i of [0, 1, 2, wide, wide + 1, wide + 2]) cloth[i] = 0.001;
  const pressed = pressedFur({ tri: index }, cloth);
  assert.equal(pressed.length, 2 * wide);
  for (const i of [0, 1, 2]) assert.ok(pressed[i] > 0.99, "flat under tight cloth");
  for (let i = 3; i < wide; i++) assert.ok(pressed[i] <= pressed[i - 1], "less and less further away");
  assert.ok(pressed[3] > 0 && pressed[3] < 1);
  assert.equal(pressed[wide - 1], 0, "free again further away");
  const loose = pressedFur({ tri: index }, cloth.map((far) => (far < Infinity ? 3 * TUFTS.length : far)));
  assert.ok(loose[0] > 0 && loose[0] < 0.5, "loose cloth presses only a little");
  const near = cloth.map((far) => (far < Infinity ? 0.008 : far));
  assert.ok(pressedFur({ tri: index }, near, VELVET.length)[0] < pressedFur({ tri: index }, near)[0], "cloth touches short fur later");
});

test("far away only a few layers are drawn, up close all of them", () => {
  for (const { layers } of [TUFTS, VELVET]) for (let wanted = 0; wanted <= layers; wanted++) {
    const shown = Array.from({ length: layers }, (_, i) => plushLayerShown(i, wanted, layers));
    assert.equal(shown.filter(Boolean).length, wanted);
    if (wanted) assert.ok(shown.at(-1), "the outline is always fuzzy");
  }
  const character = new THREE.Group(), mesh = friend({ unit: 0.88 });
  character.add(mesh);
  character.userData.snow360Plush = createPlushLayers(mesh);
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
  const count = (z) => {
    camera.position.set(0, 1, z);
    camera.updateMatrixWorld(true);
    showPlushLayers(character, camera, 1000);
    return character.userData.snow360Plush.filter((layer) => layer.visible).length;
  };
  assert.equal(count(2.5), TUFTS.layers);
  assert.ok(count(14) >= 1 && count(14) <= TUFTS.layers / 2, `${count(14)} layers far away`);
  assert.equal(count(90), 0);
  assert.doesNotThrow(() => showPlushLayers(new THREE.Group(), camera, 1000), "friends without fur");
});

test("wool costs a phone no more layers than short fur, and a laptop sees all of them", async () => {
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100), before = globalThis.window;
  const count = (coat, plush, z) => {
    const character = new THREE.Group(), mesh = friend({ unit: 0.88, velvet: true, ...plush }); character.add(mesh); character.userData.snow360Plush = coat.createPlushLayers(mesh);
    camera.position.set(0, 1, z); camera.updateMatrixWorld(true); coat.showPlushLayers(character, camera, 760);
    return character.userData.snow360Plush.filter((layer) => layer.visible).length;
  };
  try {
    globalThis.window = { matchMedia: () => ({ matches: true }) };
    const phone = await import("../components/snow360PlushCoat.js?phone");
    for (const z of [5, 7, 9, 12, 20]) assert.ok(count(phone, { wool: true }, z) >= 1 && count(phone, { wool: true }, z) <= count(phone, {}, z) + 1, `${count(phone, { wool: true }, z)} layers of wool, ${count(phone, {}, z)} of short fur, ${z} m away`);
    assert.ok(count(phone, { wool: true }, 1.2) <= WOOL.fewest);
  } finally { globalThis.window = before; }
  assert.equal(count({ createPlushLayers, showPlushLayers }, { wool: true }, 1.2), WOOL.layers);
  const shader = { uniforms: {}, ...THREE.ShaderLib.physical }; withPlushCoat(friend({ unit: 0.88, velvet: true, wool: true }).material).onBeforeCompile(shader);
  const short = shader.fragmentShader.indexOf("fromX = texture2D( uPlushHairs"), asks = shader.fragmentShader.lastIndexOf("if ( woolly < 1.0 )", short);
  assert.ok(asks > 0 && short - asks < 200, "the short hairs are only looked up where they show");
});

test("slow computers get fewer layers, but short stops do not count", () => {
  const play = (pace, took, pictures, from = 0) => { let now = from, most; for (let i = 0; i < pictures; i++) most = pace(now += took(i)); return most; };
  assert.equal(play(createPlushPace(), () => 16.7, 900), TUFTS.layers);
  assert.equal(play(createPlushPace(), (i) => (i % 5 ? 16.7 : 180), 900), TUFTS.layers, "something is loading now and then");
  assert.equal(play(createPlushPace(), () => 26, 100), TUFTS.layers - 2);
  assert.equal(play(createPlushPace(), () => 40, 2000), 5, "never fewer than five");
  assert.equal(play(createPlushPace(), (i) => (i % 2 ? 0.1 : 16.7), 1800), TUFTS.layers, "two friends in one picture");
});

/** How much heights change from one pixel to the next: over the edges of a picture not more than inside. */
function seamless(high, width) {
  const jump = (list) => list.reduce((sum, [a, b]) => sum + Math.abs(a - b), 0) / list.length;
  const rows = Array.from({ length: width }, (_, i) => i), inside = jump(rows.map((y) => [high(100, y), high(101, y)]));
  for (const across of [jump(rows.map((y) => [high(width - 1, y), high(0, y)])), jump(rows.map((x) => [high(x, width - 1), high(x, 0)]))]) assert.ok(across < 1.6 * inside + 0.008, `${across} at the edge, ${inside} inside`);
}

test("the picture of hairs repeats without a seam", () => {
  const { image: { data, width } } = TUFTS.picture();
  seamless((x, y) => data[4 * (y * width + x) + 2] / 255, width);
});

test("the drawn velvet repeats without a seam and thins out evenly", async () => {
  const { data, info: { width, height } } = await sharp("public/models/velvet-fur.webp").greyscale().raw().toBuffer({ resolveWithObject: true });
  assert.deepEqual([width, height], [VELVET.picture().image.width, VELVET.picture().image.height]);
  const { high, light, soft } = readPile(data, width);
  seamless((x, y) => high[y * width + x], width);
  for (const level of [0.3, 0.5, 0.7, 0.9]) {
    const above = high.reduce((sum, v) => sum + (v > level), 0) / high.length;
    assert.ok(Math.abs(above - (1 - level) / 0.8) < 0.02, `${above} of the fibres are higher than ${level}`);
  }
  assert.ok([light, soft].every((list) => list.length === width * height && list.every((v) => v >= 0 && v <= 1)));
});

test("clothes press thick wool by its own height at every point", () => {
  const wide = 12, index = [], cloth = new Float64Array(2 * wide).fill(Infinity), wool = new Float32Array(2 * wide).fill(0.06);
  for (let i = 0; i < wide - 1; i++) index.push(i, i + 1, i + wide, i + 1, i + wide + 1, i + wide);
  for (const row of [0, wide]) { cloth[row] = 0.001; cloth[row + 11] = 0.05; wool[row + 11] = 0.02; wool[row + 10] = 0.02; }
  const pressed = pressedFur({ tri: index }, cloth, wool);
  assert.ok(pressed[0] > 0.99, "flat under tight cloth");
  for (let i = 1; i < 8; i++) assert.ok(pressed[i] <= pressed[i - 1], "less and less further away");
  assert.ok(pressed[5] > 0 && pressedFur({ tri: index }, cloth)[5] === 0, "high wool rises more slowly than short fur");
  assert.equal(pressedFur({ tri: index }, cloth.map((far) => (far < 0.01 ? Infinity : far)), wool)[11], 0, "a cloth far above short wool does not touch it");
});
