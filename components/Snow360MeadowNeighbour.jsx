"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import useSnow360Character from "./useSnow360Character";
import Snow360SkinnedWardrobe from "./Snow360SkinnedWardrobe";
import { BLADE, Snow360IceBlades } from "./Snow360MeadowIce";
import { getSnow360Rider } from "./snow360RiderConfig";
import { PRESENTS } from "./snow360Neighbours";
import { EMPTY_SNOW360_OUTFIT } from "./snow360Wardrobe";

const SINKS = 0.013, FEET = ["Bone_002", "Bone_005"], ALWAYS = {}, same = () => ALWAYS;

/** A bubble with a gift in it: that is what somebody wishes for. */
function wish() {
  const canvas = Object.assign(document.createElement("canvas"), { width: 256, height: 288 }), c = canvas.getContext("2d");
  const round = (x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
  c.shadowColor = "rgba(106,95,168,.35)"; c.shadowBlur = 14; c.shadowOffsetY = 5; c.fillStyle = "#fff"; round(128, 112, 92); round(92, 224, 17); round(70, 256, 9);
  c.shadowColor = "transparent"; c.fillStyle = "#ffeaf3"; round(128, 112, 80);
  const box = (x, y, w, h, r, fill) => { c.fillStyle = fill; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
  box(84, 104, 88, 60, 12, "#ff9cc4"); box(78, 88, 100, 26, 10, "#ffb3d2"); box(119, 88, 18, 76, 3, "#fff6e3");
  c.strokeStyle = "#ffd36e"; c.lineWidth = 9; for (const side of [-1, 1]) { c.beginPath(); c.ellipse(128 + side * 19, 74, 18, 11, side * 0.45, 0, 7); c.stroke(); }
  c.fillStyle = "#ffd36e"; round(128, 82, 8);
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 4;
  return texture;
}
let bubble = null;

/** On a phone a friend that stands about needs no pictures larger than this: a quarter of the memory. */
async function lighter(character, most = 1024) {
  const pictures = new Set();
  character.traverse((mesh) => { if (mesh.isMesh && mesh.visible) for (const material of [mesh.material].flat()) for (const one of [material.map, material.normalMap]) if (one?.image?.width > most) pictures.add(one); });
  await Promise.all([...pictures].map(async (texture) => {
    const { image } = texture, small = await createImageBitmap(image, { resizeWidth: most, resizeHeight: Math.round((most * image.height) / image.width), resizeQuality: "high", premultiplyAlpha: "none", colorSpaceConversion: "none" });
    texture.dispose(); texture.image = small; texture.needsUpdate = true;
  })).catch(() => {}); // then it keeps the large ones
}
const view = new THREE.Frustum(), eye = new THREE.Matrix4(), round = new THREE.Sphere(new THREE.Vector3(), 1.35);
const AWAY = 6, NOW_AND_THEN = 0.3; // metres, seconds: whoever is farther away and out of sight moves on only now and then, and all at once when it comes into view
/** Its bones are put into place by `draw`; while it is out of sight the scene need not go through them all. */
const rests = (group) => { group.updateMatrixWorld = function (force) { if (this.visible || force === "now") THREE.Group.prototype.updateMatrixWorld.call(this, Boolean(force)); }; };

/** One of the friends that live in the meadow. `f` is moved by snow360Neighbours.js; `draws` calls it when everything has its new place. `onHere(id)`: it is there, dressed and can be drawn. `furs`: the colours chosen for the friends. */
export default function Snow360MeadowNeighbour({ f, furs, mobile, draws, onHere }) {
  const { character, animator } = useSnow360Character(getSnow360Rider(f.id), mobile);
  const body = useRef(null), wishes = useRef(null), [happy, setHappy] = useState(f.got);
  const wears = happy ? PRESENTS[f.id] : null, dressed = useMemo(() => ({ ...EMPTY_SNOW360_OUTFIT, ...wears, furs }), [wears, furs]);
  const material = useMemo(() => new THREE.SpriteMaterial({ map: (bubble ??= wish()), transparent: true, depthWrite: false, toneMapped: false, fog: false }), []);
  useEffect(() => {
    animator.reset(); animator.setPose(f.move.name, "start", { fadeSeconds: 0 });
    character.userData.snow360Ground = () => f.y - SINKS;
    f.body = character;
    let count = 0, shown = f.got ? 0 : 1, time = f.x, ready = !mobile, waits = 0; rests(body.current);
    if (mobile) lighter(character).then(() => { ready = true; onHere?.(f.id); }); else onHere?.(f.id);
    const draw = (dt, camera, place) => {
      const { move } = f;
      time += dt;
      body.current.position.set(f.x, f.y - (f.on ? 0 : SINKS) + (SINKS + BLADE) * f.worn, f.z); body.current.rotation.set(0, f.heading, 0);
      // Only who can be seen is drawn, and only near by with a shadow of its own shape.
      round.center.set(f.x, f.y + 0.95, f.z); view.setFromProjectionMatrix(eye.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      const near = Math.hypot(f.x - place.x, f.z - place.z), seen = ready && (count < 12 || near < 2.5 || view.intersectsSphere(round)); body.current.visible = seen;
      if ((waits += dt) > NOW_AND_THEN || seen || near < AWAY || count < 12) {
        animator.setPose(move.name, move.id, { oneShot: move.once, timeScale: move.speed, fadeSeconds: move.fade, startAt: move.startAt }); animator.setSpeed(move.name, move.speed);
        animator.update(waits); waits = 0; if (f.frees) character.userData.snow360PawsBusy = 1; // puts away what it holds, to do something along
        body.current.updateMatrixWorld("now"); if (seen) animator.swing(dt);
      }
      if (count++ % 30 === 0) character.traverse((mesh) => { if (mesh.isMesh) mesh.castShadow = near < 10 && !mesh.userData.furShell && !mesh.material.transparent; });
      shown += ((f.got || f.thing || f.on ? 0 : 1) - shown) * Math.min(1, dt * 7);
      const size = 0.44 * shown * (1 + 0.03 * Math.sin(time * 2.6)); wishes.current.visible = shown > 0.02;
      wishes.current.position.set(f.x, f.y + (f.seated ? 1.6 : 1.86) + 0.03 * Math.sin(time * 1.7), f.z); wishes.current.scale.set(size, size * 1.125, 1);
      setHappy(f.got);
    };
    draws.current.add(draw);
    return () => { draws.current.delete(draw); f.body = null; animator.dispose(); };
  }, [animator, character, draws, f, mobile]);
  useEffect(() => () => material.dispose(), [material]);
  const worn = useCallback(() => f.worn, [f]);
  return <>
    <group ref={body}>
      <primitive object={character} dispose={null} />
      <Suspense fallback={null}><Snow360SkinnedWardrobe character={character} characterId={f.id} outfit={dressed} /></Suspense>
    </group>
    {f.skates && <Snow360IceBlades character={character} bones={FEET} worn={worn} soles={same} ice={f.ice} draws={draws} />}
    <sprite ref={wishes} material={material} center={[0.36, 0]} renderOrder={5} />
  </>;
}
