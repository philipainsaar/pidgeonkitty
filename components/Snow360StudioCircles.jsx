"use client";

import { useEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { BAND, CIRCLE, STUDIO_RING, evenStep, orbSize, wayAround } from "./snow360StudioRing.js";

const ROUND = 120; // pieces of the band
const PASTELS = ["#8fdcff", "#ff9fd8", "#b892ff", "#ffc3e6"].map((one) => new THREE.Color(one));
const ROWS = [[-1, 0, 1], [-.72, .95, 1], [-.55, .9, 0], [.55, .9, 0], [.72, .95, 1], [1, 0, 1]]; // across the band: place, how solid, how white
const OWN_LAYER = 1; // the mirror's camera does not see the circles: they would stand in front of the friend's back

const BEHIND = -0.35; // from here on the friend can hide a circle. All others carry their sign on the page (the buttons): on a phone the 3D picture is less sharp than that
/** A circle of clear glass, painted once; with an item it has its sign on it, for the time behind the friend. */
function paint({ icon } = {}) {
  const canvas = Object.assign(document.createElement("canvas"), { width: 256, height: 256 }), c = canvas.getContext("2d");
  const map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  const picture = new Image();
  const draw = () => {
    c.clearRect(0, 0, 256, 256); c.fillStyle = "#ffffff04"; c.fillRect(0, 0, 256, 256); // nearly nothing, but white: no grey rim
    const glass = c.createLinearGradient(40, 20, 210, 240); glass.addColorStop(0, "#ffffffd9"); glass.addColorStop(.5, "#fdf3ffa6"); glass.addColorStop(1, "#ffffffc4");
    c.beginPath(); c.arc(128, 128, 118, 0, 7); c.fillStyle = glass; c.fill(); c.lineWidth = 9; c.strokeStyle = "#ffffff"; c.stroke();
    c.beginPath(); c.arc(128, 128, 107, Math.PI * 1.12, Math.PI * 1.55); c.lineWidth = 5; c.lineCap = "round"; c.strokeStyle = "#ffffff"; c.stroke();
        if (picture.naturalWidth) { const k = Math.min(205 / picture.naturalWidth, 171 / picture.naturalHeight), w = picture.naturalWidth * k, h = picture.naturalHeight * k; c.drawImage(picture, 128 - w / 2, 128 - h / 2, w, h); }
    map.needsUpdate = true;
  };
  draw(); if (icon) { picture.onload = draw; picture.src = icon; }
  return map;
}

function paintHalo() {
  const canvas = Object.assign(document.createElement("canvas"), { width: 128, height: 128 }), c = canvas.getContext("2d");
  c.lineWidth = 5; c.strokeStyle = "#ff9fd6"; c.shadowColor = "#ff7fca"; c.shadowBlur = 9; c.beginPath(); c.arc(64, 64, 53, 0, 7); c.stroke(); c.stroke();
  const map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace; return map;
}

/** The flat band, laid over the snow as it lies there. Its first half is the one in front, towards `yaw`. */
function layBand(geometry, { x, z, tall }, yaw, ground) {
  const place = geometry.attributes.position, far = CIRCLE * tall, wide = BAND * tall;
  for (let i = 0; i <= ROUND; i++) for (let j = 0; j < ROWS.length; j++) {
    const a = yaw - Math.PI / 2 + (i / ROUND) * 2 * Math.PI, r = far + ROWS[j][0] * wide, px = x + Math.sin(a) * r, pz = z + Math.cos(a) * r;
    place.setXYZ(i * ROWS.length + j, px, ground(px, pz) + 0.035, pz);
  }
  place.needsUpdate = true; geometry.computeBoundingSphere();
}

function build() {
  const flat = { transparent: true, depthWrite: false, toneMapped: false, fog: false }, root = new THREE.Group(), geometry = new THREE.BufferGeometry();
  const colours = [], index = [], n = ROWS.length, mix = new THREE.Color(), white = new THREE.Color("#ffffff");
  for (let i = 0; i <= ROUND; i++) {
    const at = (i / ROUND) * PASTELS.length, a = Math.floor(at) % PASTELS.length;
    for (const [, solid, pale] of ROWS) { mix.copy(PASTELS[a]).lerp(PASTELS[(a + 1) % PASTELS.length], at - Math.floor(at)).lerp(white, pale); colours.push(mix.r, mix.g, mix.b, solid); }
    if (i < ROUND) for (let j = 0; j < n - 1; j++) { const p = i * n + j; index.push(p, p + n, p + 1, p + 1, p + n, p + n + 1); }
  }
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array((ROUND + 1) * n * 3), 3)); geometry.setAttribute("color", new THREE.Float32BufferAttribute(colours, 4)); geometry.setIndex(index);
  // Curtains and the floor of a tent never hide what is in front of the friend; the friend hides what is behind it.
  const cloth = (front) => new THREE.MeshBasicMaterial({ ...flat, depthTest: !front, vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const band = new THREE.Mesh(geometry, [cloth(true), cloth(false)]), half = index.length / 2; geometry.addGroup(0, half, 0); geometry.addGroup(half, half, 1);
  const plane = new THREE.PlaneGeometry(1, 1), halo = new THREE.Mesh(plane, new THREE.MeshBasicMaterial({ ...flat, map: paintHalo(), depthTest: false })), orbs = [], glass = paint();
  band.renderOrder = -1; halo.renderOrder = 5; halo.layers.set(OWN_LAYER); // the circles stand on the band, also behind the friend
  root.add(band, halo); root.visible = false; root.name = "Snow360 Style Studio ring";
  const drop = () => { for (const orb of orbs.splice(0)) { root.remove(orb); orb.userData.whole.dispose(); orb.material.dispose(); } };
  return {
    root, band, halo, orbs, glass,
    /** The circles are painted when the Style Studio opens for the first time. */
    fill(items) { drop(); for (const item of items) { const orb = new THREE.Mesh(plane, new THREE.MeshBasicMaterial({ ...flat, map: glass })); orb.userData.whole = paint(item); orb.layers.set(OWN_LAYER); orbs.push(orb); root.add(orb); } },
    dispose() { drop(); glass.dispose(); geometry.dispose(); plane.dispose(); band.material.forEach((one) => one.dispose()); halo.material.map.dispose(); halo.material.dispose(); },
  };
}

const v = new THREE.Vector3(), up = new THREE.Vector3();

/** ground(x, z): how high the snow lies. Stands after the friend in its scene, so that the camera has moved already. */
export default function Snow360StudioCircles({ ground }) {
  const own = useMemo(build, []);
  useEffect(() => () => own.dispose(), [own]);
  useFrame(({ camera, size }, dt) => {
    const ring = STUDIO_RING, { at, items } = ring, now = (own.now ??= { seen: 0, laid: "", way: null, flat: 0 });
    const goal = ring.open && ring.shown && at?.ready > 0.75 ? 1 : 0;
    now.seen += (goal - now.seen) * (1 - Math.exp(-dt * (goal ? 6 : 11)));
    if (!goal && now.seen < 0.02) { own.root.visible = false; now.seen = 0; ring.now = ring.angle; return; }
    if (now.items !== items) { now.items = items; own.fill(items); }
    camera.layers.enable(OWN_LAYER); own.root.visible = true;
    ring.now += (ring.angle - ring.now) * (1 - Math.exp(-dt * (ring.held ? 30 : 9)));

    // The front is where the camera stands. The steps are even as one sees the ring: a flat oval.
    const dx = camera.position.x - at.x, dz = camera.position.z - at.z, yaw = Math.atan2(dx, dz), slope = (camera.position.y - at.y) / camera.position.distanceTo(v.set(at.x, at.y, at.z));
    const laid = [at.x, at.z, at.tall].map((one) => one.toFixed(3)).join() + yaw.toFixed(2); if (laid !== now.laid) { now.laid = laid; layBand(own.band.geometry, at, yaw, ground); }
    if (!now.way || Math.abs(slope - now.flat) > 0.01) { now.flat = slope; now.way = wayAround(Math.max(0.15, slope), CIRCLE * at.tall / camera.position.distanceTo(v)); }
    const far = CIRCLE * at.tall, big = orbSize(slope) * at.tall, count = items.length, box = { left: Infinity, right: -Infinity, bottom: -Infinity };
    const pixel = (p) => { p.project(camera); return [(p.x + 1) * size.width / 2, (1 - p.y) * size.height / 2]; };
    up.set(0, 1, 0).applyQuaternion(camera.quaternion);
    const [middleX, feet] = pixel(v.set(at.x, at.y, at.z)); let first = null, widest = 0;
    own.orbs.forEach((orb, i) => {
      const turn = evenStep((i - ring.now) / count, now.way), depth = Math.cos(turn), x = at.x + Math.sin(yaw + turn) * far, z = at.z + Math.cos(yaw + turn) * far, wide = big * (ring.hot === i ? 1.07 : 1);
      orb.position.set(x, ground(x, z) + big * 0.58, z); orb.quaternion.copy(camera.quaternion); orb.scale.setScalar(wide); orb.material.opacity = now.seen * (0.8 + 0.1 * (depth + 1));
      const behind = depth < BEHIND; orb.material.depthTest = behind; orb.material.map = behind ? orb.userData.whole : own.glass; orb.renderOrder = orb.material.depthTest ? 0 : 2 + depth;
      if (!first || depth > first.depth) first = { orb, depth };
      const button = ring.buttons[i]; if (!button) return;
      const [px, py] = pixel(v.copy(orb.position)), r = py - pixel(v.copy(orb.position).addScaledVector(up, wide / 2))[1];
      box.left = Math.min(box.left, px - r); box.right = Math.max(box.right, px + r); box.bottom = Math.max(box.bottom, py + r);
      const hidden = depth < 0 && Math.abs(px - middleX) < 0.2 * at.tall * r * 2 / big; // behind the friend: a tap there is for the friend
      widest = Math.max(widest, 2 * r); const look = `translate(${(px - r).toFixed(1)}px,${(py - r).toFixed(1)}px) scale(${(2 * r / (now.wide || 1)).toFixed(4)})`, seen = behind ? 0 : orb.material.opacity.toFixed(2), all = [look, hidden, seen].join();
      if (button.dataset.at !== all) { button.dataset.at = all; Object.assign(button.style, { transform: look, zIndex: Math.round(30 + depth * 10), pointerEvents: hidden ? "none" : "" }); button.style.setProperty("--seen", seen); }
    });
    if (Math.abs(widest - (now.wide || 0)) > 0.02 * widest) { now.wide = widest; ring.buttons[0]?.parentElement.style.setProperty("--orb", `${widest.toFixed(1)}px`); } // as big as the front one; the others are made smaller from it
    const next = evenStep(1 / count, now.way), nx = at.x + Math.sin(yaw + next) * far, nz = at.z + Math.cos(yaw + next) * far; ring.step = Math.max(30, Math.abs(pixel(v.set(nx, at.y, nz))[0] - middleX));
    own.halo.visible = !!first; if (first) { own.halo.position.copy(first.orb.position).addScaledVector(up, 0); own.halo.quaternion.copy(camera.quaternion); own.halo.scale.setScalar(first.orb.scale.x * 1.13); own.halo.material.opacity = now.seen * THREE.MathUtils.smoothstep(first.depth, 0.86, 0.99); }
    for (const one of own.band.material) one.opacity = now.seen;
    const floor = ring.floor && [box.left, feet, box.right - box.left, Math.min(size.height, box.bottom + 12) - feet].map(Math.round); // the snow in front of the friend turns the ring
    if (floor && ring.floor.dataset.at !== floor.join()) { ring.floor.dataset.at = floor.join(); Object.assign(ring.floor.style, { left: `${floor[0]}px`, top: `${floor[1]}px`, width: `${floor[2]}px`, height: `${Math.max(0, floor[3])}px` }); }
  });
  return <primitive object={own.root} />;
}
