"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { glassShare, mirrorPause, softColours } from "./snow360MirrorView.js";

/**
 * One Canvas, one animated Alien Cat, two camera views.
 * The mirror is a render-target view of the SAME Welcome scene from behind
 * the character. No cloned character, no second WebGL context, no black glass.
 * The mirror's display panel is temporarily hidden for its own capture.
 */
export default function Snow360WelcomeStudioMirror({ active, enabled = true, mobile = false }) {
  const root = useRef(null);
  const captureTime = useRef(0);
  const camera = useMemo(() => new THREE.PerspectiveCamera(34, 0.76, 0.08, 170), []);
  const target = useMemo(() => {
    const rt = new THREE.WebGLRenderTarget(mobile ? 320 : 576, mobile ? 448 : 768, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: true,
      stencilBuffer: false,
      samples: mobile ? 0 : 4, // smooth edges; the plush fur needs them for its fine hairs
    });
    return softColours(rt);
  }, [mobile]);

  // Made by hand: as a JSX material React Three Fiber would turn the picture's linear colours into sRGB ones, and it would be too pale.
  const glass = useMemo(() => new THREE.MeshBasicMaterial({ map: target.texture, toneMapped: false, side: THREE.DoubleSide }), [target]);

  useEffect(() => () => { target.dispose(); glass.dispose(); }, [target, glass]);

  // This useFrame is mounted AFTER Snow64StartCeremony: it captures the posed
  // character after the current animation update and camera tween.
  useFrame(({ gl, scene, camera: eye }, delta) => {
    // Studio framing (centering) is owned by Snow64StartCeremony.
    if (!active || !enabled || !root.current) {captureTime.current=0;return;}
    // Nobody sees what it shows? Then it waits, and paints at once when it comes into view.
    const pause = mirrorPause(glassShare(root.current, eye), mobile);
    if (pause === Infinity) {captureTime.current=1;return;}
    // Avoid an extra full-resolution draw on every frame on weaker phones.
    if (mobile) {
      captureTime.current += Math.min(delta,0.05);
      if (captureTime.current < pause) return;
      captureTime.current = 0;
    }
    const mirror = root.current;
    const previousTarget = gl.getRenderTarget();
    const oldXr = gl.xr.enabled;
    const oldShadow = gl.shadowMap.autoUpdate;
    const wasVisible = mirror.visible;
    camera.position.set(-0.12, 1.86, 6.65);
    camera.lookAt(0, 0.98, 1.80);
    camera.updateProjectionMatrix();
    try {
      mirror.visible = false;
      gl.xr.enabled = false;
      gl.shadowMap.autoUpdate = false;
      gl.setRenderTarget(target);
      gl.clear(true, true, true);
      gl.render(scene, camera);
    } finally {
      gl.setRenderTarget(previousTarget);
      gl.xr.enabled = oldXr;
      gl.shadowMap.autoUpdate = oldShadow;
      mirror.visible = wasVisible;
    }
  });

  return (
    <group
      ref={root}
      visible={active && enabled}
      position={[1.95, 1.48, 4.03]}
      rotation={[0, Math.PI, 0]}
      name="Snow360 Style Studio Mirror"
    >
      <mesh position={[0, 0, -0.085]}>
        <boxGeometry args={[1.95, 2.63, 0.15]} />
        <meshStandardMaterial color="#ebcfe8" metalness={0.18} roughness={0.29} />
      </mesh>
      <mesh position={[0, 0, 0.006]} material={glass}>
        <planeGeometry args={[1.78, 2.45]} />
      </mesh>
      <mesh position={[-0.94, 0, 0.045]}>
        <boxGeometry args={[0.11, 2.69, 0.12]} />
        <meshStandardMaterial color="#fff0fb" metalness={0.30} roughness={0.21}/>
      </mesh>
      <mesh position={[0.94, 0, 0.045]}>
        <boxGeometry args={[0.11, 2.69, 0.12]}/>
        <meshStandardMaterial color="#fff0fb" metalness={0.30} roughness={0.21}/>
      </mesh>
      {[-1.28,1.28].map(y => <mesh key={y} position={[0,y,0.045]}>
        <boxGeometry args={[1.99,0.12,0.12]}/>
        <meshStandardMaterial color="#fff0fb" metalness={0.30} roughness={0.21}/>
      </mesh>)}
    </group>
  );
}
