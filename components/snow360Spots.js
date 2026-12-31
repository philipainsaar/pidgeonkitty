import { BufferAttribute, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, ShaderMaterial, Color, DoubleSide } from "three";

/**
 * Many small soft pictures at once that come and go: footprints, puffs of snow, rings on the water, soft shadows.
 *   flat     lies on the ground (else it looks at the camera); a spot's `slope` [along x, along z] says how the ground leans there
 *   shape    how strong it is, in GLSL: `float d` is 0 in the middle and 1 at the edge
 *   fragment, uniforms   a whole picture of its own instead (snow360Prints.js). With `turned` it also gets the spot's `kind` with `cut` [x, z] (vKind), its place in
 *            the world (vPlace), how the ground leans (vSlope) and vTurn: cosine and sine of its turn, -1 for a mirrored one, its size
 * While there is none of them the mesh is not visible, and costs nothing; only the first picture always has it, so that everything is ready when the first one comes.
 */
export function createSpots(count, { flat = true, colour = "#ffffff", shape = "1.0 - smoothstep(0.3, 1.0, d)", renderOrder = 1, turned = false, uniforms = {}, fragment = null } = {}) {
  const geometry = new InstancedBufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  const place = new InstancedBufferAttribute(new Float32Array(count * 3), 3), look = new InstancedBufferAttribute(new Float32Array(count * 4), 4); // look: wide, long, turned, strength
  geometry.setAttribute("place", place); geometry.setAttribute("look", look);
  const slope = new InstancedBufferAttribute(new Float32Array(count * 2), 2);
  if (flat) geometry.setAttribute("slope", slope);
  const kind = turned && new InstancedBufferAttribute(new Float32Array(count * 3), 3);
  if (kind) geometry.setAttribute("kind", kind);
  geometry.instanceCount = count;
  const material = new ShaderMaterial({
    transparent: true, depthWrite: false, toneMapped: false, side: DoubleSide, uniforms: { uColour: { value: new Color(colour) }, ...uniforms },
    polygonOffset: flat, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
    vertexShader: `attribute vec3 place; attribute vec4 look;${flat ? " attribute vec2 slope;" : ""} varying vec2 vAt; varying float vStrong;${turned ? " attribute vec3 kind; varying vec3 vKind; varying vec3 vPlace; varying vec4 vTurn; varying vec2 vSlope;" : ""}
      void main() {
        vAt = position.xy; vStrong = look.w; float s = sin(look.z), c = cos(look.z); vec2 p = position.xy * look.xy;
        ${flat ? "vec2 on = vec2(c * p.x + s * p.y, -s * p.x + c * p.y); vec4 at = viewMatrix * vec4(place + vec3(on.x, dot(slope, on), on.y), 1.0);" : "vec4 at = viewMatrix * vec4(place, 1.0); at.xy += vec2(c * p.x - s * p.y, s * p.x + c * p.y);"}
        ${turned ? "vKind = kind; vPlace = place + vec3(on.x, dot(slope, on), on.y); vSlope = slope; vTurn = vec4(c, s, sign(look.x), look.y);" : ""}
        ${flat ? "" : "vStrong *= smoothstep(0.7, 1.9, -at.z);"} // what flies about fades right before the camera
        gl_Position = look.w > 0.001 ? projectionMatrix * at : vec4(2.0, 2.0, 2.0, 1.0);
      }`,
    fragmentShader: fragment ?? `uniform vec3 uColour; varying vec2 vAt; varying float vStrong;
      void main() {
        float d = length(vAt); if (d > 1.0) discard;
        gl_FragColor = vec4(uColour, vStrong * clamp(${shape}, 0.0, 1.0));
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new Mesh(geometry, material); mesh.frustumCulled = false; mesh.renderOrder = renderOrder;
  const alive = Array.from({ length: count }, () => null);
  mesh.userData.alive = alive;
  let next = 0, some = false, drawn = false; mesh.onAfterRender = () => { drawn = true; };
  /** `change(spot, age from 0 to 1)` may move it; `strong` is how strong it is at that age. */
  mesh.userData.add = (spot) => { some = true; alive[next] = { age: 0, life: 1, wide: 0.1, long: null, turn: 0, strong: (u) => 1 - u, ...spot }; next = (next + 1) % count; };
  mesh.userData.update = (dt) => {
    mesh.visible = some || !drawn; if (!some) return;
    let last = 0; some = false;
    for (let i = 0; i < count; i++) {
      const spot = alive[i];
      if (!spot) continue;
      spot.age += dt;
      const u = Math.min(1, spot.age / spot.life); last = i; some = true;
      spot.change?.(spot, u, dt);
      place.setXYZ(i, spot.x, spot.y, spot.z); look.setXYZW(i, spot.wide, spot.long ?? spot.wide, spot.turn, u < 1 ? spot.strong(u) : 0);
      if (kind) kind.setXYZ(i, spot.kind ?? 0, spot.cut?.[0] ?? 99, spot.cut?.[1] ?? 99);
      slope.setXY(i, spot.slope?.[0] ?? 0, spot.slope?.[1] ?? 0);
      if (u >= 1) alive[i] = null;
    }
    // Only those up to the last one are sent to the graphics card, and drawn.
    geometry.instanceCount = last + 1; for (const one of [place, look, flat && slope, kind]) if (one) { one.clearUpdateRanges(); one.addUpdateRange(0, (last + 1) * one.itemSize); one.needsUpdate = true; }
  };
  mesh.userData.dispose = () => { geometry.dispose(); material.dispose(); };
  return mesh;
}
