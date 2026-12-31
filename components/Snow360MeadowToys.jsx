"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { SWING } from "./snow360Meadow";
import Snow360MeadowJellies from "./Snow360MeadowJellies";
import Snow360MeadowSky from "./Snow360MeadowSky";
import Snow360MeadowSlides, { stick } from "./Snow360MeadowSlides";
import { tailOf } from "./snow360HairSway";
import { SEAT } from "./snow360Toys";
import { stripes, useSnowMaterial, waffle, wrap } from "./Snow360MeadowScenery";

const UP = new THREE.Vector3(0, 1, 0);

/** A straight piece of rope: one metre down from its beginning, stretched by `reach`. */
const strand = (thick) => new THREE.CylinderGeometry(thick, thick, 1, 10).translate(0, -0.5, 0);
const DOWN = new THREE.Vector3(0, -1, 0);
/** The middle of both paws in the world, right (+x of the friend) and left: grips[0](target). The bones themselves begin farther up in the arm. */
function gripsOf(character) {
  let body = null; character.traverse((mesh) => { if (mesh.isSkinnedMesh && mesh.geometry.attributes.position.count > (body?.geometry.attributes.position.count ?? 0) && mesh.skeleton.bones.some(({ name }) => name === "Bone_016")) body = mesh; });
  return ["Bone_016", "Bone_011"].map((name) => {
    const bone = character.getObjectByName(name), at = new THREE.Vector3(), v = new THREE.Vector3(), i = body?.skeleton.bones.indexOf(bone) ?? -1; let count = 0;
    if (i >= 0) {
      const { position, skinIndex, skinWeight } = body.geometry.attributes;
      for (let k = 0; k < position.count; k += 3) for (let c = 0; c < 4; c++) if (skinIndex.getComponent(k, c) === i && skinWeight.getComponent(k, c) > 0.9) { at.add(v.fromBufferAttribute(position, k).applyMatrix4(body.bindMatrix).applyMatrix4(body.skeleton.boneInverses[i])); count++; }
      at.divideScalar(count || 1);
    }
    return (target) => bone.localToWorld(target.copy(at));
  });
}
const reach = (() => { const way = new THREE.Vector3(); return (mesh, from, to) => { way.subVectors(to, from); const long = way.length() || 1e-6; mesh.position.copy(from); mesh.scale.set(1, long, 1); mesh.quaternion.setFromUnitVectors(DOWN, way.divideScalar(long)); }; })();

/** Two waffles on ropes. The paws of a friend really hold them: the ropes go where its paws are, and apart while it gets on or off. */
function Swing({ toys, friend, character, draws, candy, crust, snow }) {
  const seats = useRef([]), ropes = useRef({}), { swing } = toys;
  const [frame, plank, rope, cord, cap, bead, ends, knob] = useMemo(() => {
    const { wide, legs, high } = SWING, sticks = [stick([-wide - 0.12, high, 0], [wide + 0.12, high, 0], 0.085)];
    for (const side of [-1, 1]) for (const leg of [-1, 1]) sticks.push(stick([side * wide, high, 0], [side * wide * 1.02, -0.3, leg * (legs + 0.08)], 0.075));
    const { half, front, back, knot } = SEAT, tie = new THREE.Vector3(knot[0], -knot[1], knot[2]);
    return [sticks, wrap(new RoundedBoxGeometry(2 * half, 0.07, front + back, 4, 0.03).translate(0, 0, (front - back) / 2), 0.17), strand(0.018), new THREE.MeshStandardMaterial({ color: "#fff1dc", roughness: 0.8 }), new THREE.CapsuleGeometry(0.075, 2 * wide - 0.1, 6, 14).rotateZ(Math.PI / 2).scale(1, 0.55, 1), new THREE.SphereGeometry(0.034, 14, 10),
      [front - 0.05, 0.05 - back].flatMap((z) => [1, -1].map((side) => { const at = tie.clone().setX(side * tie.x), to = new THREE.Vector3(side * (half - 0.065), -SWING.long - 0.02, z), one = new THREE.Object3D(); reach(one, at, to); return { position: one.position.toArray(), quaternion: one.quaternion.toArray(), scale: one.scale.toArray() }; })), new THREE.SphereGeometry(0.0182, 10, 8)];
  }, []);
  useEffect(() => {
    const grips = gripsOf(character), top = new THREE.Vector3(), knot = new THREE.Vector3(), at = new THREE.Vector3(), to = new THREE.Vector3(), holds = toys.seats.map(() => ({ held: 0, wide: 0 }));
    const draw = (dt) => toys.seats.forEach((seat, i) => {
      const group = seats.current[i], hold = holds[i], sits = seat.by && friend.mode === "swing", k = Math.min(1, dt * 11);
      group.rotation.x = -seat.angle; group.updateWorldMatrix(true, false);
      hold.held += ((sits && !friend.carries ? 1 : 0) - hold.held) * k; hold.wide += (((seat.by && !sits) || seat.free < 0.45 ? 1 : 0) - hold.wide) * k;
      [1, -1].forEach((side, n) => {
        top.set(side * SEAT.top[0], -SEAT.top[1], SEAT.top[2]); knot.set(side * SEAT.knot[0], -SEAT.knot[1], SEAT.knot[2]);
        at.lerpVectors(knot, top, 0.36).lerp(to.set(side * SEAT.wide[0], -SEAT.wide[1], SEAT.wide[2]), hold.wide);
        if (hold.held > 0.002) { group.worldToLocal(grips[n](to)); at.lerp(to, hold.held); }
        const [upper, lower, grip] = ["upper", "lower", "grip"].map((part) => ropes.current[`${i}${side}${part}`]); reach(upper, top, at); reach(lower, at, knot); grip.position.copy(at);
      });
    });
    draws.current.add(draw); return () => { draws.current.delete(draw); };
  }, [draws, toys, friend, character]);
  return <group position={[swing.x, swing.y, swing.z]} rotation={[0, swing.turn, 0]}>
    {frame.map((shape, i) => <mesh key={i} geometry={shape} material={candy} castShadow />)}
    <mesh geometry={cap} material={snow} position={[0, SWING.high + 0.07, 0]} castShadow />
    {toys.seats.map(({ along }, i) => <group key={i} ref={(group) => { seats.current[i] = group; }} position={[along, SWING.high, 0]}>
      <mesh geometry={plank} material={crust} position={[0, -SWING.long, 0]} castShadow receiveShadow />
      {ends.map((end, k) => <mesh key={k} geometry={rope} material={cord} {...end} castShadow />)}
      {[1, -1].flatMap((side) => [["upper", rope], ["lower", rope], ["grip", knob]].map(([part, shape]) => <mesh key={`${side}${part}`} name={`rope-${part}`} ref={(mesh) => { ropes.current[`${i}${side}${part}`] = mesh; }} geometry={shape} material={cord} castShadow />))}
      {[1, -1].map((side) => <mesh key={side} geometry={bead} material={candy} position={[side * SEAT.knot[0], -SEAT.knot[1], SEAT.knot[2]]} castShadow />)}
    </group>)}
  </group>;
}

const TURNS = 28, LEVELS = 11, HIGH = 0.06;
/** How far the hips and whatever is worn there reach, all around and at every height up to 0.66 m; without arms and tail. Around `place`, for a friend that looks along `heading`. */
function girthOf(character, place, heading) {
  const wide = new Float32Array(TURNS * LEVELS), v = new THREE.Vector3(), c = Math.cos(heading), s = Math.sin(heading); character.updateWorldMatrix(true, true);
  character.traverse((mesh) => {
    const { position, skinIndex, skinWeight } = mesh.geometry?.attributes ?? {};
    for (let one = mesh; one && one !== character; one = one.parent) if (!one.visible) return;
    if (!mesh.isSkinnedMesh || !skinIndex) return;
    const loose = mesh.skeleton.bones.map(({ name }) => /_Tail_|^Bone_01[1-8]$/.test(name));
    for (let i = 0; i < position.count; i += 2) {
      let share = 0; for (let k = 0; k < 4; k++) if (loose[skinIndex.getComponent(i, k)]) share += skinWeight.getComponent(i, k);
      if (share > 0.3) continue;
      mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld); const level = Math.floor((v.y - place.y) / HIGH); if (level < 0 || level >= LEVELS) continue;
      const x = c * (v.x - place.x) - s * (v.z - place.z), z = s * (v.x - place.x) + c * (v.z - place.z), k = level * TURNS + (Math.round((Math.atan2(x, z) / (2 * Math.PI)) * TURNS) + TURNS) % TURNS; wide[k] = Math.max(wide[k], Math.hypot(x, z));
    }
  });
  return wide;
}
/** Out of that again: puts a point of a rope on the cloth, `free` away from it. */
function clearOf(wide, p, place, heading, free) {
  const x = p.x - place.x, z = p.z - place.z, r = Math.hypot(x, z) || 1e-6, a = (((Math.atan2(x, z) - heading) / (2 * Math.PI)) * TURNS + 2 * TURNS) % TURNS, h = (p.y - place.y) / HIGH - 0.5; if (h < -1 || h > LEVELS || r > 0.9) return false;
  let most = 0; for (const l of [Math.floor(h), Math.ceil(h)]) for (const t of [Math.floor(a), Math.ceil(a)]) most = Math.max(most, wide[Math.min(LEVELS - 1, Math.max(0, l)) * TURNS + (t % TURNS)]);
  if (r >= most + free) return false;
  p.x = place.x + (x / r) * (most + free); p.z = place.z + (z / r) * (most + free); return true;
}
/** A rope that hangs a little between two places. Where the balls of a tail are, it lies against them, below; `around` puts its points outside of skirts. */
function createCord(parts = 14, sides = 6, thick = 0.016) {
  const shape = new THREE.BufferGeometry(), place = new THREE.BufferAttribute(new Float32Array((parts + 1) * sides * 3), 3), normal = place.clone(), index = [];
  for (let i = 0; i < parts; i++) for (let k = 0; k < sides; k++) { const [a, b] = [i * sides + k, i * sides + ((k + 1) % sides)]; index.push(a, a + sides, b, b, a + sides, b + sides); }
  place.setUsage(THREE.DynamicDrawUsage); shape.setAttribute("position", place); shape.setAttribute("normal", normal); shape.setIndex(index);
  const mesh = new THREE.Mesh(shape, new THREE.MeshStandardMaterial({ color: "#ff8dbb", roughness: 0.85, side: THREE.DoubleSide })); mesh.name = "cord"; mesh.castShadow = true; mesh.frustumCulled = false;
  const along = new THREE.Vector3(), right = new THREE.Vector3(), up = new THREE.Vector3(), at = new THREE.Vector3(), n = new THREE.Vector3(), line = Array.from({ length: parts + 1 }, () => new THREE.Vector3());
  mesh.userData.hang = (from, to, sag, lowest, balls = [], around = null) => {
    along.subVectors(to, from); right.crossVectors(UP, along).normalize(); up.crossVectors(along, right).normalize();
    line.forEach((p, i) => { const u = i / parts; p.lerpVectors(from, to, u); p.y = Math.max(lowest + thick, p.y - 4 * sag * u * (1 - u)); });
    for (let pass = 0, touched = balls.length > 0 || Boolean(around); pass < 6 && touched; pass++) {
      touched = false;
      if (around) for (let i = 1; i < parts; i++) if (around(line[i])) touched = true;
      for (let i = 1; i < parts; i++) for (const ball of balls) {
        const far = n.subVectors(line[i], ball.at).length(), room = ball.r * 1.1 + thick + 0.012 - far;
        if (room > 0) { touched = true; n.y = Math.min(n.y, -0.35 * far); line[i].addScaledVector(n.normalize(), room); line[i].y = Math.max(lowest + thick, line[i].y); }
      }
      if (touched && pass < 5) for (let i = 1; i < parts; i++) line[i].multiplyScalar(0.6).addScaledVector(line[i - 1], 0.2).addScaledVector(line[i + 1], 0.2);
    }
    for (let i = 0; i <= parts; i++) {
      at.copy(line[i]);
      for (let k = 0; k < sides; k++) { const a = (k / sides) * Math.PI * 2; n.copy(right).multiplyScalar(Math.cos(a)).addScaledVector(up, Math.sin(a)); normal.setXYZ(i * sides + k, ...n.toArray()); place.setXYZ(i * sides + k, at.x + n.x * thick, at.y + n.y * thick, at.z + n.z * thick); }
    }
    place.needsUpdate = normal.needsUpdate = true;
  };
  return mesh;
}
const RUNNER = 0.25;                                                       // how far its runners are from the middle
/** A biscuit on two candy canes, with a rope. */
function Sledge({ thing, friend, character, draws, candy, crust }) {
  const body = useRef(null), cords = useMemo(() => [createCord(), createCord()], []);
  const [plank, edge, runners, pads, cream, mint] = useMemo(() => {
    const curve = (side) => new THREE.CatmullRomCurve3([[-0.52, 0.03], [-0.2, 0.022], [0.3, 0.022], [0.5, 0.06], [0.6, 0.17], [0.555, 0.27], [0.47, 0.262]].map(([z, y]) => new THREE.Vector3(side * RUNNER, y, z)));
    const runner = (side) => { const tube = new THREE.TubeGeometry(curve(side), 60, 0.024, 10), { uv } = tube.attributes; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i), uv.getX(i) * 3.4); return tube; };
    return [wrap(new RoundedBoxGeometry(0.56, 0.06, 0.98, 4, 0.028), 0.2), new RoundedBoxGeometry(0.6, 0.034, 1.02, 4, 0.016), [runner(-1), runner(1)], [-0.3, 0.26].flatMap((z) => [-1, 1].map((side) => new THREE.CapsuleGeometry(0.03, 0.09, 4, 10).translate(side * RUNNER, 0.085, z))), new THREE.MeshStandardMaterial({ color: thing.look[1], roughness: 0.6 }), new THREE.MeshStandardMaterial({ color: thing.look[0], roughness: 0.55 })];
  }, [thing.look]);
  useEffect(() => {
    const grips = gripsOf(character), tail = tailOf(character), a = new THREE.Vector3(), b = new THREE.Vector3(), out = new THREE.Vector3(); let taken = 0, girth = null, since = 0;
    const around = (p) => clearOf(girth, p, friend.place, friend.heading, 0.055);
    const draw = (dt) => {
      const s = Math.sin(thing.turn), c = Math.cos(thing.turn), dip = Math.sin(Math.min(1, thing.dip ?? 0) * Math.PI) * 0.012;
      body.current.position.set(thing.x, thing.y - 0.012 - dip, thing.z); body.current.rotation.set(0, thing.turn, 0);
      taken += ((friend.pulls === thing ? 1 : 0) - taken) * Math.min(1, dt * 9);
      const balls = taken > 0.3 ? tail() : [];
      if (friend.pulls !== thing) { girth = null; since = 0; } else if ((since += dt) > 0.12 && !girth) girth = girthOf(character, friend.place, friend.heading); // what it wears today
      cords.forEach((cord, i) => {
        const side = i ? -1 : 1;
        a.set(thing.x + s * 0.555 + c * side * RUNNER, thing.y + 0.25, thing.z + c * 0.555 - s * side * RUNNER);
        b.set(thing.x + s * 0.92 + c * side * 0.07, thing.y + 0.02, thing.z + c * 0.92 - s * side * 0.07);
        if (taken > 0.01) b.lerp(grips[i](out), taken);
        const far = a.distanceTo(b); cord.userData.hang(a, b, Math.max(0.015, 0.16 - far * 0.12) * (0.4 + 0.6 * taken), thing.y - 0.01, balls, girth && around);
      });
    };
    draws.current.add(draw); return () => { draws.current.delete(draw); };
  }, [thing, friend, character, draws, cords]);
  useEffect(() => () => { for (const cord of cords) { cord.geometry.dispose(); cord.material.dispose(); } }, [cords]);
  return <>
    <group ref={body}>
      <mesh geometry={plank} material={crust} position={[0, 0.168, 0]} castShadow receiveShadow /><mesh geometry={edge} material={mint} position={[0, 0.143, 0]} castShadow />
      {runners.map((shape, i) => <mesh key={i} geometry={shape} material={candy} castShadow />)}{pads.map((shape, i) => <mesh key={i} geometry={shape} material={cream} castShadow />)}
    </group>
    {cords.map((cord, i) => <primitive key={i} object={cord} dispose={null} />)}
  </>;
}

/** Everything there is to play with. `draws` moves it after each step of the friend. */
export default function Snow360MeadowToys({ friend, character, draws }) {
  const snow = useSnowMaterial(1.6), { toys } = friend;
  const [candy, crust] = useMemo(() => [new THREE.MeshStandardMaterial({ map: stripes(), roughness: 0.35 }), new THREE.MeshStandardMaterial({ map: waffle(false), bumpMap: waffle(true), bumpScale: 1.6, roughness: 0.8 })], []);
  useEffect(() => () => { for (const one of [candy, crust]) { one.map.dispose(); one.bumpMap?.dispose(); one.dispose(); } }, [candy, crust]);
  return <>
    <Swing toys={toys} friend={friend} character={character} draws={draws} candy={candy} crust={crust} snow={snow} />
    <Snow360MeadowSky friend={friend} draws={draws} />
    <Snow360MeadowSlides slides={toys.slides} candy={candy} />
    <Snow360MeadowJellies toys={toys} draws={draws} />
    {friend.things.filter(({ sledge }) => sledge).map((thing) => <Sledge key={thing.id} thing={thing} friend={friend} character={character} draws={draws} candy={candy} crust={crust} />)}
  </>;
}
