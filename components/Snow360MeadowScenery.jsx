"use client";

import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF, useTexture } from "@react-three/drei";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { SNOW64_TEXTURE_PATHS } from "./snow64Appearance";
import { describeSnowModel } from "./snow64VisualModels";
import { lookThrough } from "./snow360LookThrough";
import { NIGHT_NOW } from "./snow360MeadowDay";
import { MOVES, STANDS } from "./snow360Spares";
import { BELOW, hides } from "./snow360Deep";
import Snow360MeadowPool from "./Snow360MeadowPool";
import { BLOCKS, CREAM, EDGE, HILLS, MID, POND, POOL_MID, POSTS, TREES, bare, ground, inBlock, pooled, shore } from "./snow360Meadow";

const TREE_FILES = ["lavender", "mint", "peach", "pink"].map((name) => `/models/snow64-sundae-tree-${name}.glb`);
TREE_FILES.forEach((file) => useGLTF.preload(file));
const smooth = THREE.MathUtils.smoothstep;
const SNOW = new THREE.Color(1.3, 1.3, 1.34); // brighter than white: it lies in the sun, and the friends keep their colours

/** The game's own snow, so that the meadow looks like the slope. */
export function useSnowMaterial(tile = 5.9, relief = 0.5) {
  const [map, normalMap] = useTexture([SNOW64_TEXTURE_PATHS.snowGround, SNOW64_TEXTURE_PATHS.snowNormal]);
  const material = useMemo(() => {
    const [own, bumps] = [map, normalMap].map((texture) => {
      const copy = texture.clone();
      copy.wrapS = copy.wrapT = THREE.RepeatWrapping; copy.anisotropy = 4; copy.repeat.setScalar(1 / tile); copy.needsUpdate = true;
      return copy;
    });
    own.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshStandardMaterial({ map: own, normalMap: bumps, normalScale: new THREE.Vector2(relief, relief), roughness: 0.95, color: SNOW, vertexColors: false });
  }, [map, normalMap, tile, relief]);
  useEffect(() => () => { material.map.dispose(); material.normalMap.dispose(); material.dispose(); }, [material]);
  return material;
}

/** Pictures drawn here instead of loaded: a waffle and a candy cane. */
export function drawn(width, height, paint) {
  const canvas = document.createElement("canvas"); canvas.width = width; canvas.height = height;
  paint(canvas.getContext("2d"), width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping; texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 8;
  return texture;
}
export const waffle = (relief) => drawn(256, 256, (c, size) => {
  const [bar, bright, dent, dark] = relief ? ["#d8d8d8", "#ffffff", "#5a5a5a", "#202020"] : ["#f6d6a4", "#ffe8c2", "#eac083", "#dba968"];
  c.fillStyle = bar; c.fillRect(0, 0, size, size);
  const edge = 30, inner = size - 2 * edge, round = (o, r, fill) => { c.fillStyle = fill; c.beginPath(); c.roundRect(edge + o, edge + o, inner - 2 * o, inner - 2 * o, r); c.fill(); };
  round(-8, 40, bright); round(0, 34, dark);
  const g = c.createRadialGradient(size * 0.52, size * 0.56, 12, size / 2, size / 2, inner * 0.62);
  g.addColorStop(0, bar); g.addColorStop(0.35, dent); g.addColorStop(1, dark);
  round(6, 30, g);
});
export const stripes = () => drawn(64, 64, (c, size) => {
  c.fillStyle = "#fffafc"; c.fillRect(0, 0, size, size); c.fillStyle = "#ff9fc6";
  for (let i = -1; i < 2; i++) { c.beginPath(); c.moveTo(0, i * size); c.lineTo(size, (i + 1) * size); c.lineTo(size, (i + 1.5) * size); c.lineTo(0, (i + 0.5) * size); c.fill(); }
});

/** Lays a picture on a shape from the side it faces, `tile` metres large, so that waffles stay square. */
export function wrap(geometry, tile) {
  const { position, normal, uv } = geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)], [nx, ny, nz] = [normal.getX(i), normal.getY(i), normal.getZ(i)].map(Math.abs);
    uv.setXY(i, (nx > nz && nx > ny ? z : x) / tile, (ny > nx && ny > nz ? z : y) / tile);
  }
  return geometry;
}

function Snowfield({ mobile }) {
  const material = useSnowMaterial(1);
  const geometry = useMemo(() => {
    const wide = 2 * (EDGE + 16), n = mobile ? 150 : 236, shape = new THREE.PlaneGeometry(wide, wide, n, n).rotateX(-Math.PI / 2).translate(MID.x, 0, MID.z);
    const { position, uv } = shape.attributes, colours = new Float32Array(position.count * 3), c = new THREE.Color(), wet = new THREE.Color("#8fd6ea");
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i), z = position.getZ(i), pool = Math.hypot(x - POOL_MID.x, z - POOL_MID.z) < 10 ? pooled(x, z) : 9, y = pool < 0.12 ? -0.5 - 3.4 * smooth(0.12 - pool, 0, 1.3) : bare(x, z) - (pool < 0.62 ? 0.15 : 0) - 0.2 * smooth(0.82 - shore(x, z), 0, 0.32); // the pool has a ground and a rim of its own
      position.setY(i, y); uv.setXY(i, x / 5.9, z / 5.9);
      let shade = 1; // soft shade at the foot of everything that stands there
      for (const block of BLOCKS) if (block.bottom < 0) {
        const [lx, lz] = inBlock(block, x, z), far = Math.hypot(Math.max(0, Math.abs(lx) - block.w / 2), Math.max(0, Math.abs(lz) - block.d / 2));
        shade = Math.min(shade, 1 - 0.34 * Math.exp(-far / 0.42));
      }
      for (const tree of TREES) { const far = Math.hypot(x - tree.x, z - tree.z) - tree.r; if (far < 4) shade = Math.min(shade, 1 - 0.3 * Math.exp(-Math.max(0, far) / 0.7)); }
      c.setRGB(shade * shade, 0.5 * shade * (1 + shade), shade ** 0.45).lerp(wet, smooth(POND.level + 0.02 - y, 0, 0.9) * 0.85);
      c.toArray(colours, i * 3);
    }
    shape.setAttribute("color", new THREE.BufferAttribute(colours, 3));
    shape.computeVertexNormals();
    return shape;
  }, [mobile]);
  useLayoutEffect(() => { material.vertexColors = true; material.needsUpdate = true; }, [material]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return <mesh geometry={geometry} material={material} receiveShadow />;
}

const WATER_VERTEX = /* glsl */ `
  attribute float deep; varying float vDeep; varying vec3 vPlace;
  #include <fog_pars_vertex>
  void main() {
    vDeep = deep; vec4 world = modelMatrix * vec4(position, 1.0); vPlace = world.xyz;
    vec4 mvPosition = viewMatrix * world; gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }`;
const WATER_FRAGMENT = /* glsl */ `
  uniform float uTime, uNight; varying float vDeep; varying vec3 vPlace;
  #include <fog_pars_fragment>
  float wave(vec2 p) {
    return sin(p.x * 2.1 + uTime * 0.7 + sin(p.y * 1.3 + uTime * 0.31) * 1.6) * sin(p.y * 2.6 - uTime * 0.52 + sin(p.x * 1.1 - uTime * 0.23) * 1.4);
  }
  ${BELOW}
  void main() {
    vec2 p = vPlace.xz; float e = 0.05, h = wave(p) + 0.4 * wave(p * 2.3 + 4.0);
    vec2 slope = vec2(wave(p + vec2(e, 0.0)) + 0.4 * wave((p + vec2(e, 0.0)) * 2.3 + 4.0) - h, wave(p + vec2(0.0, e)) + 0.4 * wave((p + vec2(0.0, e)) * 2.3 + 4.0) - h) / e;
    vec3 n = normalize(vec3(-slope.x * 0.045, 1.0, -slope.y * 0.045)), eye = normalize(cameraPosition - vPlace);
    float edge = 1.0 - max(0.0, dot(n, eye)), mirror = pow(edge, 3.0);
    vec3 colour = mix(vec3(0.70, 0.93, 0.95), vec3(0.38, 0.72, 0.90), smoothstep(0.05, 1.1, vDeep));
    colour = mix(colour, mix(vec3(1.0, 0.86, 0.92), vec3(0.80, 0.86, 1.0), 0.5 + 0.5 * h), 0.18 + 0.6 * mirror);
    float glint = pow(max(0.0, dot(reflect(-normalize(vec3(-0.45, 0.8, -0.35)), n), eye)), 90.0);
    float light = smoothstep(0.62, 0.95, wave(p * 1.7 + 2.0)) * 0.13;
    float rim = smoothstep(0.075 + 0.03 * sin(uTime * 0.9 + p.x * 2.0 + p.y), 0.0, vDeep);
    colour += light + glint * 0.6; colour = mix(colour, vec3(1.0), rim * 0.75);
    colour *= mix(vec3(1.0), vec3(0.30, 0.31, 0.56), uNight);
    gl_FragColor = vec4(colour, mix(0.62, 0.86, smoothstep(0.0, 1.1, vDeep)) + 0.2 * rim); if (cameraPosition.y < vPlace.y) gl_FragColor = vec4(below(vPlace, normalize(vec3(-slope.x * 0.09, 1.0, -slope.y * 0.09)), uNight), 0.97);
    #include <colorspace_fragment>
    #include <fog_fragment>
  }`;
function Water() {
  const geometry = useMemo(() => {
    const shape = new THREE.RingGeometry(0.01, POND.r * 1.14, 72, 26).rotateX(-Math.PI / 2).translate(POND.x, POND.level, POND.z), { position } = shape.attributes;
    shape.setAttribute("deep", new THREE.Float32BufferAttribute(Float32Array.from({ length: position.count }, (_, i) => POND.level - ground(position.getX(i), position.getZ(i))), 1));
    return shape;
  }, []);
  const material = useMemo(() => new THREE.ShaderMaterial({
    vertexShader: WATER_VERTEX, fragmentShader: WATER_FRAGMENT, side: THREE.DoubleSide, transparent: true, depthWrite: false, fog: true, toneMapped: false,
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uTime: { value: 0 }, uNight: NIGHT_NOW },
  }), []);
  useEffect(() => () => { geometry.dispose(); material.dispose(); }, [geometry, material]);
  useFrame(({ clock }) => { material.uniforms.uTime.value = clock.elapsedTime; });
  return <mesh geometry={geometry} material={material} renderOrder={2} onBeforeRender={hides} />;
}

/** Without the half that sticks in the wall: from inside a block nothing of it is to be seen. */
function outerHalf(shape, along, side) {
  const { index, attributes: { normal } } = shape, keep = [];
  for (let i = 0; i < index.count; i += 3) { const three = [0, 1, 2].map((k) => index.getX(i + k)); if (three.some((k) => normal[along](k) * side > 0)) keep.push(...three); }
  shape.setIndex(keep);
  return shape;
}

/** Cream on top of a block, with drops that run down its sides. */
export function icing(w, d, seed) {
  const thick = 0.2, parts = [wrap(new RoundedBoxGeometry(w + 0.03, thick, d + 0.03, 4, 0.05), 1).translate(0, -thick / 2, 0)];
  let n = seed * 97 + 13;
  const any = () => { n = (n * 16807) % 2147483647; return n / 2147483647; };
  for (const [long, out, turned] of [[w, d / 2, 0], [d, w / 2, 1]]) for (const side of [-1, 1]) {
    for (let at = -long / 2 + 0.2; at < long / 2 - 0.1;) {
      const r = 0.09 + any() * 0.07, drop = 0.06 + any() * 0.34;
      const shape = new THREE.CapsuleGeometry(r, drop, 5, 12).scale(1, 1, 0.42); shape.translate(at, -thick - drop / 2 + 0.03, side * (out - 0.035));
      if (turned) shape.rotateY(Math.PI / 2);
      parts.push(outerHalf(shape, turned ? "getX" : "getZ", side)); at += r * 2 + any() * 0.09;
    }
  }
  const all = mergeGeometries(parts.map((part) => { const flat = part.index ? part.toNonIndexed() : part; for (const name of Object.keys(flat.attributes)) if (!["position", "normal", "uv"].includes(name)) flat.deleteAttribute(name); return flat; }));
  all.userData.snow360Fine = 6; return all; // flat drops: a little thinner and they are inside the waffle
}

const ICING = [[1.38, 0.93, 1.08], [1.08, 0.97, 1.42], [0.93, 1.3, 1.14]]; // strawberry, lilac, mint: from above one sees where each step ends
function Waffle({ block, index, snow, crust }) {
  const topping = useMemo(() => { const tinted = lookThrough(snow); tinted.color.setRGB(...ICING[index % ICING.length]); return tinted; }, [snow, index]);
  useEffect(() => () => topping.dispose(), [topping]);
  const [body, cream] = useMemo(() => {
    const high = block.top + 0.6;
    return [wrap(new RoundedBoxGeometry(block.w, high, block.d, 4, 0.05).translate(0, -high / 2, 0), 0.42), icing(block.w, block.d, index + 1)];
  }, [block, index]);
  return <group position={[block.x, block.top, block.z]} rotation={[0, block.turn, 0]}>
    <mesh geometry={body} material={crust} position={[0, -0.012, 0]} castShadow receiveShadow />
    <mesh geometry={cream} material={topping} castShadow receiveShadow />
  </group>;
}

/** One arch of snow over the three boxes of the tunnel. */
function Tunnel({ snow }) {
  const block = BLOCKS.find(({ id }) => id === "tunnel");
  const geometry = useMemo(() => {
    const { w, d, top, bottom } = block, inner = 0.61, low = -0.4, corner = 0.26, out = new THREE.Shape(), r = 0.34;
    out.moveTo(-w / 2, low).lineTo(-w / 2, top - r).quadraticCurveTo(-w / 2, top, -w / 2 + r, top).lineTo(w / 2 - r, top).quadraticCurveTo(w / 2, top, w / 2, top - r).lineTo(w / 2, low);
    out.lineTo(inner, low).lineTo(inner, bottom - corner).quadraticCurveTo(inner, bottom, inner - corner, bottom).lineTo(corner - inner, bottom).quadraticCurveTo(-inner, bottom, -inner, bottom - corner).lineTo(-inner, low).closePath();
    const bevel = 0.07;
    return wrap(new THREE.ExtrudeGeometry(out, { depth: d - 2 * bevel, bevelEnabled: true, bevelSize: 0, bevelThickness: bevel, bevelSegments: 3, curveSegments: 10 }).translate(0, 0, -d / 2 + bevel), 2.2);
  }, [block]);
  const pink = useMemo(() => { const m = snow.clone(); m.color.setRGB(1.24, 1.02, 1.12); m.emissive.set("#ffb3d1"); m.emissiveIntensity = 0.13; m.vertexColors = false; return m; }, [snow]);
  return <mesh geometry={geometry} material={pink} position={[block.x, 0, block.z]} rotation={[0, block.turn, 0]} castShadow receiveShadow />;
}

function Gate({ snow }) {
  const block = BLOCKS.find(({ id }) => id === "gate"), candy = useMemo(() => new THREE.MeshStandardMaterial({ map: stripes(), roughness: 0.35 }), []);
  const bar = (long, r) => { const shape = new THREE.CapsuleGeometry(r, long, 8, 20), { uv, position } = shape.attributes; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2, position.getY(i) / 0.42); return shape; };
  const [post, beam, cap] = useMemo(() => [bar(1.9, 0.11), bar(2.34, 0.13).rotateZ(Math.PI / 2), new THREE.CapsuleGeometry(0.1, 2.1, 6, 14).rotateZ(Math.PI / 2).scale(1, 0.55, 1)], []);
  return <>
    {POSTS.map(({ x, z }, i) => <mesh key={i} geometry={post} material={candy} position={[x, 0.5, z]} castShadow />)}
    <group position={[block.x, block.bottom + 0.13, block.z]} rotation={[0, block.turn, 0]}>
      <mesh geometry={beam} material={candy} castShadow /><mesh geometry={cap} material={snow} position={[0, 0.11, 0]} castShadow />
    </group>
  </>;
}

function Bench({ crust }) {
  const block = BLOCKS.find(({ seat }) => seat);
  const [plank, leg] = useMemo(() => [wrap(new RoundedBoxGeometry(block.w, 0.1, block.d, 4, 0.045), 0.3), new RoundedBoxGeometry(0.26, 0.34, 0.44, 5, 0.1)], [block]);
  return <group position={[block.x, 0, block.z]} rotation={[0, block.turn, 0]}>
    <mesh geometry={plank} material={crust} position={[0, block.top - 0.05, 0]} castShadow receiveShadow />
    {[-1, 1].map((side) => <mesh key={side} geometry={leg} position={[side * 0.52, 0.06, 0]} castShadow receiveShadow><meshStandardMaterial color="#ffd7e6" roughness={0.9} /></mesh>)}
  </group>;
}

/** Ice cream hills, with a cap of snow. */
function Hills() {
  const scoop = useMemo(() => {
    const shape = new THREE.SphereGeometry(1, 40, 26), { position } = shape.attributes, v = new THREE.Vector3(), colours = new Float32Array(position.count * 3);
    for (let i = 0; i < position.count; i++) {
      v.fromBufferAttribute(position, i);
      const a = Math.atan2(v.x, v.z), edge = 0.66 + 0.1 * Math.sin(5 * a) + 0.05 * Math.sin(9 * a + 1), snow = smooth(v.y, edge - 0.03, edge + 0.03);
      v.multiplyScalar(1 + 0.035 * snow + 0.018 * Math.sin(7 * v.x + 2) * Math.sin(6 * v.y) * Math.sin(8 * v.z)); position.setXYZ(i, v.x, v.y, v.z);
      colours.set([snow, snow, snow], i * 3);
    }
    shape.setAttribute("snowy", new THREE.BufferAttribute(colours, 3)); shape.computeVertexNormals();
    return shape;
  }, []);
  const materials = useMemo(() => HILLS.map(({ colour }) => { // the scoop's own colour below, snow on top
    const material = new THREE.MeshStandardMaterial({ color: new THREE.Color(colour).multiplyScalar(1.3), roughness: 1, fog: false }); // the haze of the sky, not the grey of the fog
    material.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nattribute vec3 snowy; varying float vSnowy;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvSnowy = snowy.x;");
      shader.fragmentShader = shader.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vSnowy;").replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.35, 1.32, 1.4), vSnowy);");
    };
    material.customProgramCacheKey = () => "snow360-meadow-hill";
    return material;
  }), []);
  return HILLS.map(({ x, z, r }, i) => <mesh key={i} geometry={scoop} material={materials[i]} position={[x, r * 0.12, z]} scale={[r, r * 0.86, r]} rotation={[0, i * 1.7, 0]} />);
}

function Trees({ mobile }) {
  const files = useGLTF(TREE_FILES), models = useMemo(() => files.map(describeSnowModel), [files]);
  const PARTS = 6, groups = useMemo(() => TREE_FILES.map((_, kind) => { const trees = TREES.filter((tree) => tree.kind === kind); return Array.from({ length: PARTS }, (_, part) => trees.filter(({ x, z }) => Math.floor((Math.atan2(x - MID.x, z - MID.z) / (2 * Math.PI) + 0.5) * PARTS) % PARTS === part)).filter(({ length }) => length); }), [mobile]); // in parts all around, so that only those in view are drawn
  return models.map((model, kind) => model?.meshes.map((mesh, i) => groups[kind].map((trees, part) => <Grove key={`${kind}:${i}:${part}`} model={model} mesh={mesh} trees={trees} />)));
}
function Grove({ model, mesh, trees }) {
  const ref = useRef(null), material = useMemo(() => lookThrough(mesh.material), [mesh]);
  useEffect(() => () => material.dispose(), [material]);
  useLayoutEffect(() => {
    const at = new THREE.Object3D(), centre = new THREE.Matrix4().makeTranslation(-model.centerX, -model.bottom, -model.centerZ);
    trees.forEach((tree, i) => {
      at.position.set(tree.x, ground(tree.x, tree.z) - 0.09 * tree.high, tree.z); at.rotation.set(0, tree.turn, 0); at.scale.setScalar(tree.high / model.size[1]); at.updateMatrix();
      ref.current.setMatrixAt(i, at.matrix.multiply(centre).multiply(mesh.local));
    });
    ref.current.instanceMatrix.needsUpdate = true; ref.current.computeBoundingSphere();
  }, [model, mesh, trees]);
  return <instancedMesh ref={ref} args={[mesh.geometry, material, trees.length]} userData={STANDS} castShadow />;
}

/** The end of the meadow: a hedge of whipped cream with sugar pearls. */
function CreamHedge({ snow }) {
  const cream = useRef(null), pearls = useRef(null), sweet = useMemo(() => CREAM.filter(({ pearl }) => pearl), []);
  const [swirl, pearl, sugar] = useMemo(() => {
    const line = [[0, 1], [0.05, 0.985], [0.1, 0.92], [0.15, 0.8], [0.27, 0.68], [0.34, 0.58], [0.33, 0.52], [0.42, 0.42], [0.5, 0.3], [0.49, 0.24], [0.56, 0.12], [0.58, -0.02], [0.52, -0.2]].reverse().map(([x, y]) => new THREE.Vector2(x, y));
    const shape = new THREE.LatheGeometry(new THREE.SplineCurve(line).getPoints(22), 20), { position } = shape.attributes;
    for (let i = 0; i < position.count; i++) { // folds that wind upwards, like from a piping bag
      const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)], k = 1 + 0.07 * Math.sin(5 * Math.atan2(x, z) + y * 7) * Math.min(1, (1 - y) * 3);
      position.setXYZ(i, x * k, y, z * k);
    }
    shape.computeVertexNormals();
    return [wrap(shape, 1.1), new THREE.SphereGeometry(1, 16, 12), new THREE.MeshStandardMaterial({ roughness: 0.35 })];
  }, []);
  useEffect(() => () => { swirl.dispose(); pearl.dispose(); sugar.dispose(); }, [swirl, pearl, sugar]);
  useLayoutEffect(() => {
    const at = new THREE.Object3D(), colour = new THREE.Color();
    CREAM.forEach(({ x, z, wide, high, turn }, i) => { at.position.set(x, ground(x, z), z); at.rotation.set(0, turn, 0); at.scale.set(wide, high, wide); at.updateMatrix(); cream.current.setMatrixAt(i, at.matrix); });
    sweet.forEach(({ x, z, high, pearl: look }, i) => { at.position.set(x, ground(x, z) + high * 0.99, z); at.scale.setScalar(0.095); at.updateMatrix(); pearls.current.setMatrixAt(i, at.matrix); pearls.current.setColorAt(i, colour.set(look)); });
    for (const { current } of [cream, pearls]) { current.instanceMatrix.needsUpdate = true; current.computeBoundingSphere(); }
    pearls.current.instanceColor.needsUpdate = true;
  }, [sweet]);
  return <><instancedMesh ref={cream} args={[swirl, snow, CREAM.length]} userData={STANDS} castShadow receiveShadow /><instancedMesh ref={pearls} args={[pearl, sugar, sweet.length]} userData={STANDS} castShadow /></>;
}

/** A gift with a ribbon and a bow; its middle is the middle of this group. */
export function Gift({ thing, ...props }) {
  const size = thing.size, high = size * 0.82, [paper, ribbon] = thing.look;
  const [box, bow] = useMemo(() => {
    const band = () => new RoundedBoxGeometry(size + 0.012, high + 0.012, size * 0.2, 3, 0.02), at = new THREE.Object3D(); // ribbon and bow in one
    const loops = [-1, 1].map((side) => { at.position.set(side * size * 0.17, high / 2 + size * 0.1, 0); at.rotation.set(0.25, side * 0.5, side * 0.45); at.updateMatrix(); return new THREE.TorusGeometry(size * 0.15, size * 0.05, 10, 20).scale(1.25, 0.8, 1).applyMatrix4(at.matrix).toNonIndexed(); });
    const parts = [band(), band().rotateY(Math.PI / 2), ...loops, new THREE.SphereGeometry(size * 0.09, 14, 10).translate(0, high / 2 + size * 0.06, 0).toNonIndexed()]; for (const part of parts) part.clearGroups();
    return [new RoundedBoxGeometry(size, high, size, 4, 0.045), mergeGeometries(parts)];
  }, [size, high]);
  const [wrapping, silk] = useMemo(() => [new THREE.MeshStandardMaterial({ color: paper, roughness: 0.6 }), new THREE.MeshStandardMaterial({ color: ribbon, roughness: 0.4 })], [paper, ribbon]);
  return <group {...props}>
    <mesh geometry={box} material={wrapping} castShadow receiveShadow />
    <mesh geometry={bow} material={silk} castShadow />
  </group>;
}

/** A ring to float on, like a doughnut: icing with soft drops, sprinkles all over. Its lowest point is where the group stands. */
const SPRINKLES = ["#ff7fb0", "#fff6e3", "#8fdcc6", "#b8a4f0", "#ffd36e", "#8cc9f5"];
export function Ring({ thing, ref }) {
  const sprinkles = useRef(null), tube = 0.15, mid = thing.wide - tube, COUNT = 130;
  const [dough, icing, pill, crust, sugar, candy] = useMemo(() => {
    const body = new THREE.TorusGeometry(mid, tube, 28, 72).rotateX(Math.PI / 2);
    // The icing goes round the upper half of the tube; `end` is how far it runs down, outside and inside.
    const around = 160, over = 26, end = (a, side) => (side > 0 ? -0.1 : 0.06) - 0.2 * Math.sin(a * 7 + side) - 0.14 * Math.sin(a * 11 + 2 * side), place = [], index = [];
    for (let i = 0; i <= around; i++) for (let k = 0; k <= over; k++) {
      const a = (i / around) * Math.PI * 2, from = end(a, 1), to = Math.PI - end(a, -1), v = from + (to - from) * (k / over), edge = Math.min(k, over - k) / over, r = tube + 0.016 * Math.min(1, Math.sqrt(edge * 9)) - 0.004;
      const out = mid + r * Math.cos(v); place.push(out * Math.sin(a), r * Math.sin(v), out * Math.cos(a));
      if (i < around && k < over) { const n = i * (over + 1) + k; index.push(n, n + over + 1, n + 1, n + 1, n + over + 1, n + over + 2); }
    }
    const top = new THREE.BufferGeometry(); top.setAttribute("position", new THREE.Float32BufferAttribute(place, 3)); top.setIndex(index); top.computeVertexNormals();
    const normal = top.attributes.normal; for (let k = 0; k <= over; k++) { const last = around * (over + 1) + k; const n = [0, 1, 2].map((c) => normal.array[k * 3 + c] + normal.array[last * 3 + c]), long = Math.hypot(...n); for (const at of [k, last]) normal.setXYZ(at, ...n.map((c) => c / long)); } // no seam
    return [body, top, new THREE.CapsuleGeometry(0.0085, 0.03, 4, 8), new THREE.MeshStandardMaterial({ color: thing.look[1], roughness: 0.75 }), new THREE.MeshPhysicalMaterial({ color: thing.look[0], roughness: 0.32, clearcoat: 0.5, clearcoatRoughness: 0.3, side: THREE.DoubleSide }), new THREE.MeshStandardMaterial({ roughness: 0.4 })];
  }, [mid, thing.look]);
  useEffect(() => () => { for (const one of [dough, icing, pill, crust, sugar, candy]) one.dispose(); }, [dough, icing, pill, crust, sugar, candy]);
  useLayoutEffect(() => {
    let seed = 11; const any = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, at = new THREE.Object3D(), colour = new THREE.Color(), up = new THREE.Vector3(0, 1, 0), n = new THREE.Vector3(), q = new THREE.Quaternion();
    for (let i = 0; i < COUNT; i++) {
      const a = ((i + any() * 0.8) / COUNT) * Math.PI * 2 * 5, v = Math.PI * (0.12 + 0.72 * any()), r = tube + 0.018;
      n.set(Math.cos(v) * Math.sin(a), Math.sin(v), Math.cos(v) * Math.cos(a));
      at.position.set((mid + r * Math.cos(v)) * Math.sin(a), r * Math.sin(v), (mid + r * Math.cos(v)) * Math.cos(a));
      at.quaternion.setFromUnitVectors(up, n).multiply(q.setFromAxisAngle(up, any() * 6.3)).multiply(q.setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2)); at.updateMatrix();
      sprinkles.current.setMatrixAt(i, at.matrix); sprinkles.current.setColorAt(i, colour.set(SPRINKLES[i % SPRINKLES.length]));
    }
    sprinkles.current.instanceMatrix.needsUpdate = sprinkles.current.instanceColor.needsUpdate = true; sprinkles.current.computeBoundingSphere();
  }, [mid]);
  return <group ref={ref}><group position={[0, tube, 0]}>
    <mesh geometry={dough} material={crust} castShadow receiveShadow /><mesh geometry={icing} material={sugar} castShadow receiveShadow />
    <instancedMesh ref={sprinkles} args={[pill, candy, COUNT]} userData={MOVES} />
  </group></group>;
}

/** What can be pushed: a striped ball, light as air, or a snowball. */
export const Ball = ({ thing, ref }) => (thing.look ? <StripedBall thing={thing} ref={ref} /> : <Snowball thing={thing} ref={ref} />);

/** Soft stripes from pole to pole, a little button at both ends. */
function StripedBall({ thing, ref }) {
  const [geometry, material] = useMemo(() => {
    const canvas = Object.assign(document.createElement("canvas"), { width: 1024, height: 512 }), c = canvas.getContext("2d"), wide = 1024 / thing.look.length;
    thing.look.forEach((colour, i) => { c.fillStyle = colour; c.fillRect(i * wide, 0, wide + 1, 512); });
    c.fillStyle = "rgba(130,90,140,.16)"; for (let i = 0; i < thing.look.length; i++) c.fillRect((i * wide + 1021) % 1024, 0, 6, 512); // the seams
    c.fillStyle = "#ffd98a"; c.fillRect(0, 0, 1024, 34); c.fillRect(0, 478, 1024, 34);
    c.fillStyle = "rgba(130,90,140,.16)"; c.fillRect(0, 33, 1024, 5); c.fillRect(0, 474, 1024, 5);
    const map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace; map.wrapS = THREE.RepeatWrapping; map.anisotropy = 8;
    return [new THREE.SphereGeometry(thing.r, 48, 32), new THREE.MeshStandardMaterial({ map, roughness: 0.42 })];
  }, [thing.r, thing.look]);
  useEffect(() => () => { geometry.dispose(); material.map.dispose(); material.dispose(); }, [geometry, material]);
  return <mesh ref={ref} geometry={geometry} material={material} rotation={[1.1, 0.4, 0.5]} castShadow receiveShadow />;
}

/** A snowball that somebody rolled by hand: not perfectly round. */
function Snowball({ thing, ref }) {
  const snow = useSnowMaterial(0.32, 0.9);
  const geometry = useMemo(() => {
    const shape = new THREE.SphereGeometry(thing.r, 40, 28), { position } = shape.attributes, v = new THREE.Vector3();
    for (let i = 0; i < position.count; i++) {
      v.fromBufferAttribute(position, i).normalize();
      const bumps = Math.sin(v.x * 7 + 1) * Math.sin(v.y * 6 + 2) * Math.sin(v.z * 7) * 0.024 + Math.sin(v.x * 15 + v.z * 11) * Math.sin(v.y * 14) * 0.006;
      position.setXYZ(i, ...v.multiplyScalar(thing.r * (1 + 2 * bumps)).toArray());
    }
    shape.computeVertexNormals();
    return shape;
  }, [thing.r]);
  return <mesh ref={ref} geometry={geometry} material={snow} castShadow receiveShadow />;
}

export default function Snow360MeadowScenery({ mobile }) {
  const snow = useSnowMaterial(1.6);
  const crust = useMemo(() => lookThrough(new THREE.MeshStandardMaterial({ map: waffle(false), bumpMap: waffle(true), bumpScale: 1.6, roughness: 0.8 })), []);
  useEffect(() => () => { crust.map.dispose(); crust.bumpMap.dispose(); crust.dispose(); }, [crust]);
  return <>
    <Snowfield mobile={mobile} /><Water /><Snow360MeadowPool mobile={mobile} />
    {BLOCKS.filter(({ kind }) => kind === "waffle").map((block, i) => <Waffle key={block.id} block={block} index={i} snow={snow} crust={crust} />)}
    <Tunnel snow={snow} /><Gate snow={snow} /><Bench crust={crust} /><Hills /><CreamHedge snow={snow} /><Trees mobile={mobile} />
  </>;
}
