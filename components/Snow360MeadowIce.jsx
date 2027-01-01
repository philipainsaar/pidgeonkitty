"use client";
/** Draws the ice of snow360Ice.js: a frosty round on the pond with hearts and stars frozen in, the lamps and the friends mirrored in it, tracks, and little golden blades. */
import { useCallback, useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { ICE, LAMPS, bare, ground } from "./snow360Meadow";
import { NIGHT_NOW } from "./snow360MeadowDay";
import { WATER_TIME } from "./Snow360MeadowPool";
import { createSpots } from "./snow360Spots";

const { PI, sin, cos, abs, min, max, hypot, atan2 } = Math, WIDE = ICE.r * 1.08;
/** The strawberry lamps that stand near enough to be seen in it. */
const NEAR = LAMPS.filter(({ x, z }) => hypot(x - ICE.x, z - ICE.z) < ICE.r + 5).map(({ x, z, turn, berry, out }) => new THREE.Vector3(x + out * sin(turn), bare(x, z) + berry, z + out * cos(turn)));
const MIRRORED = 4; // so many friends show in it
export const COATS = { "alien-cat": "#a9b356", "alien-bear": "#a8683f", "alien-tiger": "#f29a3f", "alien-kangaroo": "#f3e7b8", "alien-koala": "#d9d6e4", "alien-penguin": "#a5cdea", "alien-lamb": "#f6ecdd" };

/** What lies in the ice: red = cracks and old tracks, green = frost, blue = hearts, stars and bubbles. */
function pattern(size) {
  const canvas = document.createElement("canvas"); canvas.width = canvas.height = size; const c = canvas.getContext("2d"), k = size / 1024; let seed = 11; const any = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * (seed / 2147483647); };
  c.scale(k, k); c.fillStyle = "#000"; c.fillRect(0, 0, 1024, 1024); c.globalCompositeOperation = "lighter"; c.lineCap = c.lineJoin = "round";
  for (let i = 0; i < 70; i++) { const x = any(0, 1024), y = any(0, 1024), r = any(50, 190), cloud = c.createRadialGradient(x, y, 0, x, y, r); cloud.addColorStop(0, `rgba(0,255,0,${any(0.05, 0.15)})`); cloud.addColorStop(1, "rgba(0,255,0,0)"); c.fillStyle = cloud; c.fillRect(x - r, y - r, 2 * r, 2 * r); }
  // Frost grows in from the edge like little ferns.
  const fern = (x, y, a, long, much) => { if (long < 7) return; const ex = x + cos(a) * long, ey = y + sin(a) * long; c.strokeStyle = `rgba(0,255,0,${much})`; c.lineWidth = max(0.9, long * 0.035); c.beginPath(); c.moveTo(x, y); c.lineTo(ex, ey); c.stroke(); for (let t = 0.22; t < 1; t += 0.19) for (const side of [-1, 1]) fern(x + (ex - x) * t, y + (ey - y) * t, a + side * 0.95, long * 0.42 * (1.1 - t), much * 0.85); };
  for (let i = 0; i < 46; i++) { const a = (i / 46) * 2 * PI + any(-0.05, 0.05), r = 512 / 1.08 + 4; fern(512 + r * cos(a), 512 + r * sin(a), a + PI + any(-0.35, 0.35), any(60, 150), 0.6); }
  const crack = (x, y, a, long, wide) => { let bend = 0; for (let gone = 0; gone < long;) { const step = any(9, 26); bend = bend * 0.7 + any(-0.2, 0.2); a += bend * 0.5; const nx = x + cos(a) * step, ny = y + sin(a) * step; c.strokeStyle = `rgba(255,0,0,${0.75 - 0.5 * (gone / long)})`; c.lineWidth = wide * (1 - 0.75 * (gone / long)); c.beginPath(); c.moveTo(x, y); c.lineTo(nx, ny); c.stroke(); x = nx; y = ny; gone += step; if (any() < 0.13 && wide > 1) crack(x, y, a + (any() < 0.5 ? -1 : 1) * any(0.5, 1.1), (long - gone) * 0.55, wide * 0.6); } };
  for (let i = 0; i < 11; i++) crack(any(150, 874), any(150, 874), any(0, 6.3), any(170, 430), any(1.6, 3));
  c.lineWidth = 1.2; for (let i = 0; i < 34; i++) { c.strokeStyle = `rgba(255,0,0,${any(0.12, 0.3)})`; const x = any(230, 794), y = any(230, 794), r = any(60, 230), from = any(0, 6.3); for (const off of [0, 4]) { c.beginPath(); c.arc(x, y, r + off, from, from + any(0.7, 2.6)); c.stroke(); } }
  for (let i = 0; i < 64; i++) {
    const a = any(0, 6.3), r = 430 * Math.sqrt(any(0.02, 1)), size = any(9, 24), kind = i % 4; c.save(); c.translate(512 + r * cos(a), 512 + r * sin(a)); c.rotate(any(0, 6.3)); c.fillStyle = `rgba(0,0,255,${any(0.45, 0.95)})`; c.beginPath();
    if (kind === 0) { c.moveTo(0, size * 0.9); c.bezierCurveTo(-size * 1.5, -size * 0.1, -size * 0.75, -size * 1.15, 0, -size * 0.4); c.bezierCurveTo(size * 0.75, -size * 1.15, size * 1.5, -size * 0.1, 0, size * 0.9); }
    else if (kind === 1) for (let n = 0; n <= 10; n++) { const far = n % 2 ? size * 0.5 : size, b = (n / 10) * 2 * PI; c.lineTo(far * sin(b), far * cos(b)); }
    else for (let n = 0; n < 5; n++) { const x = any(-30, 30), y = any(-30, 30), b = any(2, 7); c.moveTo(x + b, y); c.arc(x, y, b, 0, 7); }
    c.fill(); c.restore();
  }
  const texture = new THREE.CanvasTexture(canvas); texture.anisotropy = 8; return texture;
}

const VERTEX = /* glsl */ `
  attribute float deep; varying float vDeep; varying vec3 vPlace;
  #include <fog_pars_vertex>
  void main() {
    vDeep = deep; vPlace = position; vec4 mvPosition = viewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }`;
const FRAGMENT = /* glsl */ `
  uniform float uTime, uNight, uGlow, uR; uniform vec2 uMid; uniform sampler2D uIn; uniform vec3 uLamps[LAMPS]; uniform vec4 uFriends[FRIENDS]; uniform vec3 uCoats[FRIENDS]; varying float vDeep; varying vec3 vPlace;
  #include <fog_pars_fragment>
  float hash(vec2 p) { p = mod(p, 251.0); vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y); }
  vec3 inside(vec2 p) { return texture2D(uIn, (p - uMid) / (2.0 * WIDE) + 0.5).rgb; }
  void main() {
    vec2 p = vPlace.xz; float ragged = 0.55 * noise(p * 2.1 + 40.0) + 0.3 * noise(p * 6.3) + 0.15 * noise(p * 17.0), rim = uR - length(p - uMid) + (ragged - 0.5) * 0.42;
    if (rim < 0.0 || vDeep < -0.004) discard;
    vec3 eye = normalize(cameraPosition - vPlace); vec2 slant = eye.xz / max(0.25, eye.y); vec3 top = inside(p), low = inside(p - slant * 0.10), under = inside(p - slant * 0.24);
    vec3 colour = mix(vec3(0.70, 0.90, 0.97), vec3(0.30, 0.60, 0.86), smoothstep(0.05, 1.0, vDeep)); colour = mix(colour, vec3(0.80, 0.76, 0.98), 0.35 * noise(p * 0.7 + 9.0));
    colour = mix(colour, vec3(1.0, 0.70, 0.86), low.b * 0.9); colour += vec3(0.14) * under.b; colour += vec3(0.30, 0.36, 0.42) * under.r * 0.8;            // hearts and cracks lie deeper than the top
    float frost = clamp(top.g * 0.8 + smoothstep(0.42, 0.02, rim) + smoothstep(0.13, 0.0, vDeep), 0.0, 1.0); colour = mix(colour, vec3(1.0), frost * 0.85); colour += vec3(0.55) * top.r;
    colour *= mix(vec3(1.0), vec3(0.47, 0.50, 0.80), uNight);
    // A mirror, a little uneven: the sky, the strawberries, and whoever stands on it.
    float even = 1.0 - 0.75 * frost; vec2 wavy = vec2(noise(p * 3.1), noise(p * 3.1 + 70.0)) - 0.5; vec3 n = normalize(vec3(wavy.x * 0.05 + (top.r - 0.1) * 0.02, 1.0, wavy.y * 0.05)), r = reflect(-eye, n); float shine = pow(1.0 - max(0.0, dot(n, eye)), 3.0);
    colour = mix(colour, mix(vec3(0.86, 0.90, 1.0), vec3(0.44, 0.42, 0.80), uNight), (0.10 + 0.55 * shine) * even);
    for (int i = 0; i < FRIENDS; i++) { vec4 f = uFriends[i]; if (f.w < 0.01) continue; float much = 0.0;
      for (int k = 0; k < 2; k++) { vec3 to = vec3(f.x, f.y + (k == 0 ? 0.40 : 0.92), f.z) - vPlace; float t = dot(to, r), d = length(to - r * t), wide = k == 0 ? 0.32 : 0.40; if (t > 0.0) much = max(much, smoothstep(wide * 1.2, wide * 0.72, d) * exp(-t * 0.55)); }
      colour = mix(colour, uCoats[i] * mix(vec3(0.95), vec3(0.52, 0.52, 0.74), uNight), much * f.w * even * (0.34 + 0.4 * shine)); }
    for (int i = 0; i < FRIENDS; i++) { vec4 f = uFriends[i]; vec2 by = p - f.xz; float high = max(0.0, f.y - vPlace.y); colour *= 1.0 - f.w * 0.42 * exp(-dot(by, by) * 11.0 / (1.0 + high * 2.0)) / (1.0 + high * 1.6); }
    vec3 glow = vec3(0.0);
    for (int i = 0; i < LAMPS; i++) { vec3 to = uLamps[i] - vPlace; float t = dot(to, r); vec2 foot = to.xz; glow += vec3(1.0, 0.45, 0.55) * 0.17 * exp(-dot(foot, foot) * 0.22);
      if (t < 0.0) continue; vec3 by = to - r * t; float d = dot(by.xz, by.xz) + by.y * by.y * 0.16; glow += (vec3(1.0, 0.36, 0.42) * exp(-d * 26.0) * 0.95 + vec3(1.0, 0.55, 0.62) * exp(-d * 3.2) * 0.26) * even; }
    colour += glow * uGlow;
    vec2 cell = floor(p * 15.0), at = fract(p * 15.0) - 0.5; float luck = hash(cell); vec2 off = vec2(hash(cell + 3.0), hash(cell + 8.0)) * 0.6 - 0.3; float twinkle = pow(max(0.0, sin(uTime * (1.2 + luck * 2.0) + luck * 60.0)), 12.0); colour += vec3(1.0, 0.97, 0.9) * step(0.93, luck) * twinkle * smoothstep(0.14, 0.0, length(at - off)) * 0.9;
    gl_FragColor = vec4(colour, 1.0);
    #include <colorspace_fragment>
    #include <fog_fragment>
  }`;

/** One golden blade, seen from the side: long and low, with a curl in front. */
function bladeShape() {
  const side = new THREE.Shape(); side.moveTo(-0.125, 0.034); side.lineTo(-0.125, 0.012); side.quadraticCurveTo(-0.122, 0, -0.108, 0); side.lineTo(0.112, 0); side.bezierCurveTo(0.158, 0, 0.176, 0.028, 0.16, 0.05); side.bezierCurveTo(0.15, 0.066, 0.126, 0.058, 0.133, 0.043); side.bezierCurveTo(0.146, 0.046, 0.15, 0.018, 0.112, 0.016); side.lineTo(0.092, 0.016); side.lineTo(0.092, 0.034); side.lineTo(0.05, 0.034); side.lineTo(0.05, 0.016); side.lineTo(-0.055, 0.016); side.lineTo(-0.055, 0.034); side.closePath();
  return new THREE.ExtrudeGeometry(side, { depth: 0.014, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 3, curveSegments: 14 }).translate(0, 0, -0.007).rotateY(-PI / 2);
}
/** Where the soles are, bare or in any shoes, in the space the character was made in; `k` = how big that is here. */
function under(character, feet) {
  const v = new THREE.Vector3(), to = new THREE.Matrix4(), found = feet.map(() => ({ y: Infinity, all: [] }));
  character.traverse((mesh) => {
    if (!mesh.isSkinnedMesh || !mesh.visible || mesh.userData.furShell) return; const { bones, boneInverses } = mesh.skeleton, { position, skinIndex, skinWeight } = mesh.geometry.attributes, step = Math.ceil(position.count / 20000);
    feet.forEach((name, f) => { const own = bones.findIndex((bone) => bone.name === name); if (own < 0) return; const foot = found[f]; if (!foot.bone) { foot.bone = bones[own]; foot.back = boneInverses[own]; }
      to.copy(foot.back).invert().multiply(boneInverses[own]).multiply(mesh.bindMatrix); // clothes were made in a space of their own: over the foot it comes into the friend's
      for (let i = 0; i < position.count; i += step) { let much = 0; for (let w = 0; w < 4; w++) if (skinIndex.getComponent(i, w) === own) much += skinWeight.getComponent(i, w); if (much < 0.5) continue; v.fromBufferAttribute(position, i).applyMatrix4(to); foot.all.push([v.x, v.y, v.z]); foot.y = min(foot.y, v.y); } });
  });
  if (found.some(({ bone, all }) => !bone || all.length < 12)) return null;
  return found.map(({ bone, back, all, y }) => { const k = v.setFromMatrixColumn(new THREE.Matrix4().multiplyMatrices(bone.matrixWorld, back), 1).length(), low = all.filter((one) => one[1] < y + 0.03 / k), mid = (axis) => (min(...low.map((one) => one[axis])) + max(...low.map((one) => one[axis]))) / 2; return { bone, back, k, x: mid(0), y, z: mid(2) }; });
}
export const BLADE = 0.044; // so much higher it stands on them

const shapes = { blade: null, gold: null }, ready = () => { shapes.blade ??= bladeShape(); shapes.gold ??= new THREE.MeshStandardMaterial({ color: "#ffd37a", roughness: 0.28, metalness: 0.35, emissive: "#ffb648", emissiveIntensity: 0.28 }); return shapes; };
/** Golden blades under two feet. `worn()` = how much of them is there (0..1), `soles()` changes when other shoes are on, `ice` gets the tracks they leave. */
export function Snow360IceBlades({ character, bones, worn, soles, ice, draws }) {
  const blades = useRef([]), { blade: shape, gold } = useMemo(ready, []);
  useEffect(() => {
    const now = { last: [null, null], binds: null, of: null }, m = new THREE.Matrix4(), own = new THREE.Matrix4(), at = new THREE.Vector3();
    const draw = () => {
      const u = worn(), pop = u <= 0 ? 0 : 1 + 2.2 * (u - 1) ** 3 + 1.2 * (u - 1) ** 2, measured = u > 0 ? soles() : null; if (measured && measured !== now.of) { now.of = measured; now.binds = under(character, bones); }
      blades.current.forEach((blade, i) => {
        blade.visible = Boolean(measured && now.binds); if (!blade.visible) { now.last[i] = null; return; }
        const { bone, back, x, y, z, k } = now.binds[i]; m.multiplyMatrices(bone.matrixWorld, back); blade.matrix.copy(m).multiply(own.makeTranslation(x, y - (BLADE - 0.004) / k, z + 0.01 / k)).multiply(own.makeScale((1.25 * pop) / k, (1.25 * pop) / k, (1.12 * pop) / k)); blade.matrixWorldNeedsUpdate = true;
        // Thin white lines where the blades went.
        at.setFromMatrixPosition(blade.matrix); const last = now.last[i];
        if (u < 0.8 || at.y > ICE.level + 0.022 || !ice.holds(at.x, at.z)) { now.last[i] = null; return; } if (!last) { now.last[i] = [at.x, at.z]; return; }
        const dx = at.x - last[0], dz = at.z - last[1], long = hypot(dx, dz); if (long < 0.09) return; now.last[i] = [at.x, at.z]; if (long < 0.7) ice.scratch?.({ x: at.x - dx / 2, y: ICE.level + 0.004, z: at.z - dz / 2, wide: 0.0075, long: long / 2 + 0.006, turn: atan2(dx, dz), life: 13, strong: (t) => 0.85 * (1 - t) });
      });
    };
    draws.current.add(draw); return () => { draws.current.delete(draw); };
  }, [bones, character, draws, ice, soles, worn]);
  return [0, 1].map((i) => <mesh key={i} ref={(mesh) => { if (mesh) blades.current[i] = mesh; }} geometry={shape} material={gold} matrixAutoUpdate={false} visible={false} castShadow />);
}

export default function Snow360MeadowIce({ friend, friendId, character, soles, bones: feet, day, draws }) {
  const made = useMemo(() => {
    const round = new THREE.RingGeometry(0.01, WIDE, 96, 24).rotateX(-PI / 2).translate(ICE.x, ICE.level + 0.002, ICE.z), { position } = round.attributes;
    round.setAttribute("deep", new THREE.Float32BufferAttribute(Float32Array.from({ length: position.count }, (_, i) => ICE.level - ground(position.getX(i), position.getZ(i))), 1));
    const material = new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, defines: { LAMPS: NEAR.length, FRIENDS: MIRRORED, WIDE: WIDE.toFixed(4) }, fog: true, toneMapped: false,
      uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uTime: WATER_TIME, uNight: NIGHT_NOW, uGlow: { value: 0 }, uR: { value: 0 }, uMid: { value: new THREE.Vector2(ICE.x, ICE.z) }, uIn: { value: pattern(1024) }, uLamps: { value: NEAR }, uFriends: { value: Array.from({ length: MIRRORED }, () => new THREE.Vector4()) }, uCoats: { value: Array.from({ length: MIRRORED }, () => new THREE.Color()) } } });
    const tracks = createSpots(620, { colour: "#eef8ff", shape: "1.0 - smoothstep(0.55, 1.0, abs(vAt.x))", renderOrder: 1 });
    return { round, material, tracks };
  }, []);
  useEffect(() => () => { made.round.dispose(); made.material.uniforms.uIn.value.dispose(); made.material.dispose(); made.tracks.userData.dispose(); }, [made]);
  const ice = useRef(), worn = useCallback(() => friend.ice.worn, [friend]);
  useEffect(() => {
    let much = 0; friend.ice.scratch = made.tracks.userData.add;
    const draw = (dt) => {
      const { r } = friend.ice, { uniforms } = made.material, { place } = friend; ice.current.visible = r > 0.02; uniforms.uR.value = r + (r > ICE.r * 0.98 ? 0.06 : 0); uniforms.uGlow.value = day.glow * (0.94 + 0.06 * sin(WATER_TIME.value * 1.7));
      if (r > 0.02) { // who is on it or near it shows in it
        const seen = [{ x: place.x, y: place.y, z: place.z, id: friendId }, ...friend.others.friends].map((one) => [hypot(one.x - ICE.x, one.z - ICE.z), one]).filter(([far]) => far < ICE.r + 2.2).sort((a, b) => a[0] - b[0]);
        for (let i = 0; i < MIRRORED; i++) { const one = seen[i]?.[1]; uniforms.uFriends.value[i].set(one?.x ?? 0, one?.y ?? 0, one?.z ?? 0, one ? min(1, (ICE.r + 2.2 - seen[i][0]) / 1.2) : 0); if (one) uniforms.uCoats.value[i].set(COATS[one.id] ?? "#ffffff"); }
      }
      const wears = r > 0.4 && friend.ice.holds(place.x, place.z) && !friend.carries && ["skate", "whirl", "air", "land", "spring", "trick", "glide", "gesture"].includes(friend.mode) && place.y < ICE.level + 3;
      much = min(1, max(0, much + (wears ? dt / 0.22 : -dt / 0.16))); friend.ice.worn = much;
      made.tracks.visible = r > 0.02; if (made.tracks.visible) made.tracks.userData.update(dt);
    };
    draws.current.add(draw); return () => { draws.current.delete(draw); };
  }, [day, draws, friend, friendId, made]);
  return <>
    <mesh ref={ice} geometry={made.round} material={made.material} visible={false} /><primitive object={made.tracks} />
    <Snow360IceBlades character={character} bones={feet} worn={worn} soles={soles} ice={friend.ice} draws={draws} />
  </>;
}
