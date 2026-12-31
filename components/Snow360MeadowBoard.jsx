"use client";
/** Draws the way to the slope (snow360Board.js): the game's own snowboard in the snow, the puffy rainbow on its two little clouds, the sparkles and the snow that flies up. */
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useGLTF } from "@react-three/drei";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { tint } from "./Snow360MeadowJellies";
import { useSnowMaterial } from "./Snow360MeadowScenery";
import { SNOW64_MODEL_PATHS } from "./snow64ModelConfig";
import { describeSnowModel } from "./snow64VisualModels";
import { NIGHT_NOW } from "./snow360MeadowDay";
import { lookThrough } from "./snow360LookThrough";
import { createSpots } from "./snow360Spots";
import { BOARD_SIZE, BOW } from "./snow360Board";
import { BOARD, ground } from "./snow360Meadow";

const FILE = SNOW64_MODEL_PATHS.snowboard; useGLTF.preload(FILE);
const { PI, sin, cos, min, max, random } = Math, F = { x: sin(BOARD.turn), z: cos(BOARD.turn) };
const at = (ahead, side = 0) => ({ x: BOARD.x + F.x * ahead + F.z * side, z: BOARD.z + F.z * ahead - F.x * side });
/** From the outside to the inside; the same colours as the rainbow slides. */
const BANDS = ["#ff9cc4", "#ffc0a0", "#ffe796", "#aeeac2", "#9cdcf4", "#c3aef6"], THICK = 0.056;
const STAR = "1.0 - smoothstep(0.02, 0.09, abs(vAt.x * vAt.y) + 0.05 * d * d)";

/** The rainbow: rolls like cushions side by side, round at the top, straight at the feet, which end in the clouds. */
function rainbow() {
  const parts = BANDS.map((colour, i) => {
    const r = BOW.side + (BANDS.length / 2 - 0.5 - i) * THICK * 1.78, high = BOW.high - BOW.side - 0.2, points = [new THREE.Vector3(-r, 0.12, 0), new THREE.Vector3(-r, high * 0.5, 0)];
    for (let k = 0; k <= 16; k++) { const a = PI - (k / 16) * PI; points.push(new THREE.Vector3(r * cos(a), high + r * sin(a), 0)); }
    points.push(new THREE.Vector3(r, high * 0.5, 0), new THREE.Vector3(r, 0.12, 0));
    return tint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points, false, "centripetal"), 72, THICK, 12).scale(1, 1, 1.9), colour);
  });
  const out = mergeGeometries(parts); for (const part of parts) part.dispose(); return out;
}
/** A little cloud at each foot, with a face that looks at whoever comes. */
function cloud(side) {
  const white = [], puffs = [[0, 0.17, 0, 0.29], [0.27, 0.1, 0.02, 0.2], [-0.27, 0.11, 0.02, 0.21], [0.14, 0.33, 0.02, 0.19], [-0.15, 0.31, 0.02, 0.18], [0.1, 0.1, 0.17, 0.2], [-0.12, 0.1, 0.17, 0.19], [0, 0.12, -0.15, 0.24], [0.36, 0.05, -0.06, 0.15], [-0.37, 0.05, -0.04, 0.14]];
  for (const [x, y, z, r] of puffs) white.push(tint(new THREE.SphereGeometry(r, 26, 18).translate(x * side, y, z), "#fbf4ff"));
  const dot = (x, y, r, flat, colour) => { const z = -Math.sqrt(max(0, 0.29 ** 2 - x * x - (y - 0.17) ** 2)) - 0.115; return tint(new THREE.SphereGeometry(r, 16, 12).scale(1, flat, 0.4).translate(x, y, z), colour); };
  const face = [dot(0.085, 0.185, 0.02, 1.3, "#5b3f63"), dot(-0.085, 0.185, 0.02, 1.3, "#5b3f63"), dot(0.14, 0.13, 0.028, 0.7, "#ffb3cd"), dot(-0.14, 0.13, 0.028, 0.7, "#ffb3cd")];
  const mouth = tint(new THREE.TorusGeometry(0.021, 0.0062, 8, 16, PI).rotateZ(PI).translate(0, 0.146, -0.385), "#5b3f63");
  const all = [...white, ...face, mouth], out = mergeGeometries(all); for (const one of all) one.dispose(); return out;
}
/** The snow it is stuck in: a small heap, trodden flat where it comes out. */
function heap() {
  const shape = new THREE.SphereGeometry(0.46, 40, 16, 0, 2 * PI, 0, PI / 2), { position } = shape.attributes;
  for (let i = 0; i < position.count; i++) { const x = position.getX(i), z = position.getZ(i), a = Math.atan2(x, z), k = 1 + 0.07 * sin(3 * a + 1) + 0.05 * sin(7 * a); position.setXYZ(i, x * k * 1.08, position.getY(i) * 0.36 * (1 + 0.1 * sin(5 * a)) - 0.035, z * k * 0.8); }
  const uv = shape.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, position.getX(i), position.getZ(i));
  shape.computeVertexNormals(); return shape;
}

export default function Snow360MeadowBoard({ friend, draws }) {
  const board = useRef(null), snow = useSnowMaterial(1.6, 0.6), model = useGLTF(FILE), asset = useMemo(() => describeSnowModel(model), [model]);
  const feet = useMemo(() => [-1, 1].map((side) => { const low = [-0.3, 0, 0.3].map((far) => { const p = at(BOW.ahead - 0.1, side * (BOW.side + far)); return ground(p.x, p.z); }); return { side, y: (Math.min(...low) + low[1]) / 2 }; }), []);
  const made = useMemo(() => {
    const soft = lookThrough(new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.62, sheen: 0.7, sheenRoughness: 0.5, sheenColor: "#fff0f8", emissive: "#ffffff", emissiveIntensity: 0 }));
    const hook = soft.onBeforeCompile; soft.onBeforeCompile = (shader, gl) => { hook(shader, gl); shader.fragmentShader = shader.fragmentShader.replace("#include <emissivemap_fragment>", "totalEmissiveRadiance *= vColor.rgb;"); }; soft.customProgramCacheKey = () => "snow360-rainbow-gate"; // at night it shines in its own colours
    return { soft, bow: rainbow(), clouds: { [-1]: cloud(-1), 1: cloud(1) }, heap: heap() };
  }, []);
  const spots = useMemo(() => ({
    glow: createSpots(2, { colour: "#ffe3a3", shape: "pow(1.0 - d, 1.6)", renderOrder: 1 }), shade: createSpots(1, { colour: "#7b83c4", shape: "0.75 * (1.0 - smoothstep(0.35, 1.0, d))", renderOrder: 1 }),
    stars: createSpots(46, { flat: false, colour: "#ffd66b", shape: STAR, renderOrder: 6 }), puffs: createSpots(90, { flat: false, shape: "1.0 - smoothstep(0.1, 1.0, d)", renderOrder: 5 }),
  }), []);
  useEffect(() => () => { made.soft.dispose(); made.bow.dispose(); made.heap.dispose(); for (const one of Object.values(made.clouds)) one.dispose(); for (const mesh of Object.values(spots)) mesh.userData.dispose(); }, [made, spots]);

  useEffect(() => {
    let time = 0, twinkle = 0, sprays = 0;
    const star = (x, y, z, wide, up, life, more = {}) => spots.stars.userData.add({ x, y, z, wide, life, turn: 0.4 * (random() - 0.5), strong: (u) => sin(PI * min(1, u * 1.15)) ** 0.8, change: (p, u, t) => { p.y += up * t; p.x += (more.vx ?? 0) * t; p.z += (more.vz ?? 0) * t; }, ...more });
    const draw = (dt) => {
      const { board: b, mode } = friend, waits = !b.on, rides = mode === "shreds"; time += dt;
      // Every few seconds it wiggles a little: here I am.
      const u = (time % 4.2) / 0.9, wiggle = waits && u < 1 ? 0.075 * sin(u * PI * 5) * (1 - u) : 0;
      board.current.position.set(b.x, b.y, b.z); board.current.rotation.set(-b.tilt, BOARD.turn, b.spin, "YXZ"); if (wiggle) board.current.rotateY(wiggle);
      made.soft.emissiveIntensity = 0.06 + 0.34 * NIGHT_NOW.value;
      const low = ground(b.x, b.z), slope = [(ground(b.x + 0.2, b.z) - ground(b.x - 0.2, b.z)) / 0.4, (ground(b.x, b.z + 0.2) - ground(b.x, b.z - 0.2)) / 0.4];
      if (!waits || mode === "mounts") { const high = max(0, b.y - low); spots.shade.userData.add({ x: b.x, y: low + 0.03, z: b.z, wide: 0.34 + 0.12 * high, long: 0.95 + 0.12 * high, turn: BOARD.turn, slope, life: 1e-4, age: -dt - 1e-3, strong: () => 0.5 / (1 + high) }); }
      else { const beat = 0.5 + 0.5 * sin(time * 2.1); spots.glow.userData.add({ x: b.x, y: low + 0.03, z: b.z, wide: 0.95 + 0.12 * beat, slope, life: 1e-4, age: -dt - 1e-3, strong: () => 0.5 + 0.25 * beat }); }
      if (waits && (twinkle += dt * 5.5) > 1) { twinkle = 0; const a = random() * 6.3, r = 0.3 + 0.25 * random(); star(b.x + r * sin(a), low + 0.15 + 1.4 * random(), b.z + r * cos(a), 0.05 + 0.05 * random(), 0.16, 1.1 + 0.5 * random()); }
      if (rides && (sprays += dt * (b.flies ? 34 : 75)) > 1) {
        const back = -0.7, x = b.x + F.x * back, z = b.z + F.z * back, y = b.y - sin(b.tilt) * 0.7;
        for (; sprays > 1; sprays--) {
          const side = random() - 0.5; if (b.flies) { star(x + F.z * side * 0.6, y + 0.1 * random(), z - F.x * side * 0.6, 0.07 + 0.05 * random(), -0.5, 0.8, { vx: F.x * 1.5, vz: F.z * 1.5 }); if (random() > 0.4) continue; }
          const v = 0.8 + random(), across = side * 3.4; spots.puffs.userData.add({ x, y: y + 0.04, z, wide: 0.07 + 0.09 * random(), life: 0.45 + 0.4 * random(), strong: (u) => 0.85 * (1 - u) ** 1.4, vx: F.z * across + F.x * v, vz: -F.x * across + F.z * v, vy: 1.1 + 1.2 * random(), change: (p, u, t) => { p.x += p.vx * t; p.z += p.vz * t; p.y += p.vy * t; p.vy -= 5 * t; p.wide += 0.16 * t; } });
        }
      }
      for (const mesh of Object.values(spots)) mesh.userData.update(dt);
    };
    draws.current.add(draw); return () => { draws.current.delete(draw); };
  }, [draws, friend, made, spots]);

  const heart = at(BOW.ahead), scale = asset && [BOARD_SIZE.wide / asset.size[0], BOARD_SIZE.high / asset.size[1], BOARD_SIZE.long / asset.size[2]];
  return <>
    <group ref={board}><group scale={scale}><group position={[-asset.centerX, -asset.bottom, -asset.centerZ]}>
      {asset.meshes.map(({ geometry, material, local }, i) => <mesh key={i} geometry={geometry} material={material} matrix={local} matrixAutoUpdate={false} castShadow receiveShadow />)}
    </group></group></group>
    <mesh geometry={made.heap} material={snow} position={[BOARD.x, ground(BOARD.x, BOARD.z), BOARD.z]} rotation={[0, BOARD.turn, 0]} receiveShadow />
    <group position={[heart.x, 0, heart.z]} rotation={[0, BOARD.turn, 0]}>
      <mesh geometry={made.bow} material={made.soft} position={[0, (feet[0].y + feet[1].y) / 2, 0]} castShadow receiveShadow />
      {feet.map(({ side, y }) => <mesh key={side} geometry={made.clouds[side]} material={made.soft} position={[side * BOW.side, y - 0.03, 0]} rotation={[0, side * 0.12, 0]} castShadow receiveShadow />)}
    </group>
    {Object.values(spots).map((mesh) => <primitive key={mesh.uuid} object={mesh} dispose={null} />)}
  </>;
}
