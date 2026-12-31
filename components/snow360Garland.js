/**
 * SNOW360 garlands: a necklace that lies on the clothes (the Bubblegum Flower Garland).
 *
 * The garland is cut into short pieces, each with a bone of its own (`Sway_<Name><k>_0`, see snow360HairSway.js). A piece never
 * bends, so its flowers stay whole. It knows some places on the cloth beneath it, its feet. In every frame they are where the
 * friend's skin carries them; the piece turns and moves along with them, and where the cloth bulges it is lifted, so that no
 * petal sinks in. A head that leans on the garland slides it down along the clothes, raised arms push it up.
 *
 *   glTF extras of the bone: snow360Sway = { lies: { feet: [[x, y, z, hold], ...], tips: [[x, y, z], ...], loose } }
 *     feet    places on the cloth in the bone's own space (x along the garland, y up, z out from the body, metres);
 *             hold = how much this place carries the piece along (0 = it only lifts it). They come in rows, from below upwards.
 *     tips    the outermost places of its flowers: they keep out of the head and the arms
 *     loose   cloth may come this close to the flowers before it lifts them, metres
 */
import * as THREE from "three";

const SOFT = 0.03;   // cloth moves like the skin around, averaged this far
const BOX = 2 * SOFT;
const boxAt = (x, y, z) => ((x + 512) * 1024 + y + 512) * 1024 + z + 512;
const MOST = 0.07;   // a piece is never lifted more than this
const TURNS = 10;    // steps to find the turn; it starts from the frame before
const EDGE = 0.03;   // cloth begins to lift a piece this far from its rim, little by little
const FUR = 0.008;   // the fur stands out this far
const SLEEVE = 0.014;
const FAR = 0.135;     // head and arms never push a piece further than this
const PUSHES = 12;
const TOGETHER = 7;  // so often neighbours are asked to come along
const STEP = 0.7;    // each time only this much of the way
const OUT = 0.035;   // ... and never further away from the clothes than this
const SPEED = 40;    // how fast a piece gives way, 1/s
const CALM = 12;     // ... and how fast it settles again
const SOFTLY = 26;   // a piece starts and stops softly when it shifts against the clothes, 1/s
const HASTE = [1.2, 8]; // ... and never shifts (m/s) or turns (rad/s) faster than this
const FLAT = 0.05;   // slid this far, it lies as it would on the chest
const HEAD = "Bone_015";
const ARMS = ["Bone_013", "Bone_012", "Bone_011", "Bone_018", "Bone_017", "Bone_016"];
const [AROUND, DOWN] = [32, 16]; // the head as a round map: how far the skin is from its middle, this way

const _m = new THREE.Matrix4();
const _v = new THREE.Vector3();
const _w = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _x = new THREE.Vector3();
const _y = new THREE.Vector3();
const _z = new THREE.Vector3();
const _turn = new THREE.Vector3();
const _one = new THREE.Vector3(1, 1, 1);

const _push = new THREE.Vector3();
const _p = new THREE.Vector3();

const skins = new WeakMap(); // body geometry -> skinOf()
const solids = new WeakMap(); // body geometry -> what can push the garland

function bodyOf(character) {
  let body = null;
  character.traverse((object) => {
    if (object.isSkinnedMesh && object.name.startsWith("QuadMesh") && (!body || object.geometry.attributes.position.count > body.geometry.attributes.position.count)) body = object;
  });
  return body;
}

/** The points of a body as the bone `anchor` sees them, sorted into boxes so that the ones near a place are found at once. */
function skinOf(body, anchor) {
  if (skins.has(body.geometry)) return skins.get(body.geometry);
  const { position } = body.geometry.attributes, { bones, boneInverses } = body.skeleton, points = new Float32Array(3 * position.count), boxes = new Map();
  _m.copy(boneInverses[bones.findIndex(({ name }) => name === anchor.name)]).multiply(body.bindMatrix);
  for (let i = 0; i < position.count; i++) {
    _v.fromBufferAttribute(position, i).applyMatrix4(_m).toArray(points, 3 * i);
    const key = boxAt(Math.floor(_v.x / BOX), Math.floor(_v.y / BOX), Math.floor(_v.z / BOX));
    if (!boxes.has(key)) boxes.set(key, []);
    boxes.get(key).push(3 * i);
  }
  const skin = { points, boxes };
  skins.set(body.geometry, skin);
  return skin;
}

/** Calls take(i, squared distance) for every point in the boxes up to `far` boxes away. */
function around({ points, boxes }, x, y, z, far, take) {
  const [a, b, c] = [Math.floor(x / BOX), Math.floor(y / BOX), Math.floor(z / BOX)];
  for (let i = a - far; i <= a + far; i++) for (let j = b - far; j <= b + far; j++) for (let k = c - far; k <= c + far; k++) {
    for (const p of boxes.get(boxAt(i, j, k)) || []) take(p, (points[p] - x) ** 2 + (points[p + 1] - y) ** 2 + (points[p + 2] - z) ** 2);
  }
}

/** The skin near a place (seen from the bone `anchor`): which bones carry it, and how much. */
function carriersOf(body, anchor, at) {
  const { skinIndex, skinWeight } = body.geometry.attributes, { bones } = body.skeleton, skin = skinOf(body, anchor), { points } = skin;
  let near = Infinity, spot = 0;
  for (let far = 1; near > (far - 1) ** 2 * BOX * BOX && far < 8; far++) around(skin, at.x, at.y, at.z, far, (p, d) => { if (d < near) { near = d; spot = p; } });
  const share = new Map();
  around(skin, points[spot], points[spot + 1], points[spot + 2], 1, (p, far) => {
    if (far > 4 * SOFT * SOFT) return;
    const much = Math.exp((-2 * far) / (SOFT * SOFT));
    for (let c = 0; c < 4; c++) {
      const weight = skinWeight.getComponent(p / 3, c) * much, { name } = bones[skinIndex.getComponent(p / 3, c)];
      if (weight > 0) share.set(name, (share.get(name) || 0) + weight);
    }
  });
  const most = [...share].sort((a, b) => b[1] - a[1]).slice(0, 5), sum = most.reduce((total, [, weight]) => total + weight, 0);
  return most.map(([name, weight]) => [name, weight / sum]);
}

/** The head and the arms of this body: { bone, middle, far(way) }, each as its own bone sees it. */
function solidsOf(body) {
  if (solids.has(body.geometry)) return solids.get(body.geometry);
  const { position, skinIndex, skinWeight } = body.geometry.attributes, { bones, boneInverses } = body.skeleton, own = new Map([HEAD, ...ARMS].map((name) => [name, []]));
  for (let i = 0; i < position.count; i++) {
    for (let c = 0; c < 4; c++) {
      const bone = skinIndex.getComponent(i, c), list = own.get(bones[bone].name);
      if (list && skinWeight.getComponent(i, c) > (list === own.get(HEAD) ? 0.9 : 0.45)) list.push(new THREE.Vector3().fromBufferAttribute(position, i).applyMatrix4(body.bindMatrix).applyMatrix4(boneInverses[bone]));
    }
  }
  const list = [];
  for (const [name, points] of own) {
    if (points.length < 8) continue;
    const middle = new THREE.Vector3();
    if (name === HEAD) middle.copy(new THREE.Box3().setFromPoints(points).getCenter(middle));
    else for (const point of points) middle.addScaledVector(point, 1 / points.length);
    if (name !== HEAD) {
      const r = points.reduce((sum, point) => sum + point.distanceTo(middle), 0) / points.length + SLEEVE;
      list.push({ name, middle, most: r, far: () => r });
      continue;
    }
    const map = new Float32Array(AROUND * (DOWN + 1));
    const spot = (way) => [(Math.atan2(way.z, way.x) / Math.PI + 1) * 0.5 * AROUND, (Math.acos(Math.min(1, Math.max(-1, way.y))) / Math.PI) * DOWN];
    for (const point of points) {
      const r = _v.copy(point).sub(middle).length(), [a, b] = spot(_v.divideScalar(r)), at = Math.round(b) * AROUND + (Math.round(a) % AROUND);
      map[at] = Math.max(map[at], r);
    }
    for (let pass = 0; pass < DOWN; pass++) {
      const was = map.slice();
      for (let b = 0; b <= DOWN; b++) for (let a = 0; a < AROUND; a++) {
        if (was[b * AROUND + a]) continue;
        const beside = [[a - 1, b], [a + 1, b], [a, b - 1], [a, b + 1]].map(([x, y]) => (y < 0 || y > DOWN ? 0 : was[y * AROUND + ((x + AROUND) % AROUND)])).filter(Boolean);
        if (beside.length) map[b * AROUND + a] = beside.reduce((sum, r) => sum + r, 0) / beside.length;
      }
    }
    list.push({ name, middle, most: FUR + Math.max(...map), far(way) {
      const [a, b] = spot(way), i = Math.floor(a), j = Math.min(DOWN - 1, Math.floor(b)), at = (x, y) => map[y * AROUND + (x % AROUND)], [u, v] = [a - i, b - j];
      return FUR + (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v;
    } });
  }
  solids.set(body.geometry, list);
  return list;
}

/** The underside of a piece as rows of heights, from below upwards: { y, x: [...], z: [...] } */
function rowsOf(feet) {
  const rows = [];
  for (const [x, y, z, hold] of feet) {
    let row = rows.find((one) => Math.abs(one.y - y) < 0.004);
    if (!row) rows.push((row = { y, hold: 0, at: [] }));
    row.hold = Math.max(row.hold, hold);
    row.at.push([x, z]);
  }
  for (const { at } of rows) at.sort((a, b) => a[0] - b[0]);
  return rows.sort((a, b) => a.y - b.y);
}

/** ... and how far they reach: only what comes up between them lifts the piece. */
function rangeOf(rows) {
  return { rows, low: rows.find(({ hold }) => hold).y, high: rows[rows.length - 1].y, wide: rows[0].at[rows[0].at.length - 1][0] };
}

/** How far out one row of the underside is at x. */
function rowAt(at, x) {
  if (x <= at[0][0]) return at[0][1];
  for (let i = 1; i < at.length; i++) {
    const [b, z] = at[i], [a, y] = at[i - 1];
    if (x <= b) return y + ((z - y) * (x - a)) / (b - a);
  }
  return at[at.length - 1][1];
}

/** How far out the underside is at (x, y). */
function undersideAt(rows, x, y) {
  if (y <= rows[0].y) return rowAt(rows[0].at, x);
  for (let i = 1; i < rows.length; i++) {
    if (y > rows[i].y) continue;
    const k = (y - rows[i - 1].y) / (rows[i].y - rows[i - 1].y);
    return rowAt(rows[i - 1].at, x) * (1 - k) + rowAt(rows[i].at, x) * k;
  }
  return rowAt(rows[rows.length - 1].at, x);
}

/** How deep a place is inside; `out` becomes the shortest way out, as the solid's own bone sees both. */
function depthIn({ middle, far, most }, place, out) {
  const r = out.copy(place).sub(middle).length();
  if (r < 1e-6 || r > most) return 0;
  return far(out.divideScalar(r)) - r;
}

const ease = (from, to, x) => { const k = Math.min(1, Math.max(0, (x - from) / (to - from))); return k * k * (3 - 2 * k); };

/** chains: those of createSwayBones() with `lies` in their settings. */
export function createGarland(character, chains, settingsOf) {
  let pieces = null;
  const seen = new Map(); // bone -> where it is now, seen from the anchor
  let pushers = [];

  function begin() {
    const body = bodyOf(character);
    if (body) {
      const { anchor, skin } = chains[0];
      pushers = solidsOf(body).filter(({ name }) => skin(name)).map((solid) => {
        const { bone, inverse } = skin(solid.name);
        if (!seen.has(bone)) seen.set(bone, new THREE.Matrix4());
        return { solid, now: seen.get(bone), back: new THREE.Matrix4(), modelled: inverse.clone().multiply(skin(anchor.name).inverse.clone().invert()) };
      });
    }
    pieces = body ? chains.map(({ anchor, links: [bone], skin }) => {
      const { feet, tips = [], loose = 0 } = settingsOf(bone).lies, rest = new THREE.Matrix4().compose(bone.position, bone.quaternion, _one), modelled = skin(anchor.name).inverse.clone().invert();
      return {
        anchor, bone, loose, rest, back: new THREE.Matrix4(), ...rangeOf(rowsOf(feet)), turn: new THREE.Quaternion(), held: new THREE.Quaternion(), base: new THREE.Vector3(), move: new THREE.Vector3(), out: new THREE.Vector3(0, 0, 1).transformDirection(rest), slide: new THREE.Vector3(0, -0.9, 0.44).transformDirection(rest),
        feet: feet.map(([x, y, z, hold]) => {
          const at = new THREE.Vector3(x, y, z).applyMatrix4(rest), links = [];
          for (const [name, weight] of carriersOf(body, anchor, at)) {
            const held = skin(name);
            if (!held) continue;
            if (!seen.has(held.bone)) seen.set(held.bone, new THREE.Matrix4());
            links.push({ now: seen.get(held.bone), weight, at: at.clone().applyMatrix4(modelled).applyMatrix4(held.inverse) });
          }
          return { x, y, z, at, hold, links, now: new THREE.Vector3() };
        }),
        push: new THREE.Vector3(),
        close: [], // which solids can touch it in this frame
        size: Math.max(0, ...tips.map(([x, y, z]) => Math.hypot(x, y, z))),
        given: null, // how far it has given way so far
        lifts: [null, null], // the same for the two lifts
        shift: null, // where it lies now, against where the clothes alone would carry it
        pace: new THREE.Vector3(),
        lean: new THREE.Quaternion(),
        tips: tips.map(([x, y, z]) => {
          const at = new THREE.Vector3(x, y, z).applyMatrix4(rest);
          return { at, deep: pushers.map(({ solid, modelled: there }) => Math.max(0, depthIn(solid, _p.copy(at).applyMatrix4(there), _x))) }; // it may stay as deep as it was modelled
        }),
      };
    }) : [];
  }

  /** The turn that carries the feet from where they were modelled to where they are now. */
  function follow({ feet, held, turn, move }) {
    turn.copy(held);
    let sum = 0;
    _v.set(0, 0, 0);
    _w.set(0, 0, 0);
    for (const { at, now, hold } of feet) { _v.addScaledVector(at, hold); _w.addScaledVector(now, hold); sum += hold; }
    const middle = _v.divideScalar(sum), here = _w.divideScalar(sum);
    for (let k = 0; k < TURNS; k++) {
      _turn.set(0, 0, 0);
      let along = 0;
      for (const { at, now, hold } of feet) {
        _x.copy(at).sub(middle).applyQuaternion(turn);
        _y.copy(now).sub(here);
        along += hold * _x.dot(_y);
        _turn.addScaledVector(_z.crossVectors(_x, _y), hold);
      }
      _turn.divideScalar(Math.abs(along) + 1e-9);
      const angle = _turn.length();
      if (angle < 5e-4) break;
      turn.premultiply(_q.setFromAxisAngle(_turn.divideScalar(angle), Math.min(angle, 1))).normalize();
    }
    held.copy(turn);
    move.copy(here).sub(middle.applyQuaternion(turn));
  }

  /** The head slides a piece down along the clothes, arms push it out of their way; nothing pushes it into the clothes. */
  function keepOut({ tips, turn, move, push, out, slide, close }) {
    if (!close.length && push.lengthSq() < 1e-10) return;
    let most = 0, all = 0, down = 0;
    _push.set(0, 0, 0);
    _y.copy(slide).applyQuaternion(turn);
    for (const { at, deep } of tips) {
      _p.copy(at).applyQuaternion(turn).add(move).add(push);
      close.forEach((i) => {
        const { solid, now, back } = pushers[i];
        let depth = depthIn(solid, _v.copy(_p).applyMatrix4(back), _x) - deep[i];
        if (depth <= 0) return;
        const along = _x.transformDirection(now).dot(_y);
        if (solid.name === HEAD) {
          const slides = ease(0, 0.5, along);
          down = Math.max(down, (slides * depth) / Math.max(0.35, along));
          depth *= 1 - slides;
        }
        most = Math.max(most, depth);
        all += depth;
        _push.addScaledVector(_x, depth);
      });
    }
    _w.copy(out).applyQuaternion(turn);
    push.addScaledVector(_y, STEP * down);
    // Rather over an arm than round the outside of it.
    if (all > 0) push.addScaledVector(_push.addScaledVector(_w, -0.7 * _push.dot(_w)), (STEP * most) / all);
    const off = push.dot(_w);
    push.addScaledVector(_w, Math.min(OUT, Math.max(0, off)) - off).clampLength(0, FAR);
  }

  /** How far the cloth now stands out over the underside of a piece. */
  function under({ feet, turn, move, rest, back, rows, low, high, wide, loose }) {
    back.compose(move, turn, _one).multiply(rest).invert();
    let lift = 0;
    for (const { now } of feet) {
      _p.copy(now).applyMatrix4(back);
      if (_p.y < low - EDGE || _p.y > high + EDGE || Math.abs(_p.x) > wide + EDGE) continue;
      const near = ease(low - EDGE, low + 0.01, _p.y) * ease(high + EDGE, high - 0.01, _p.y) * ease(wide + EDGE, wide, Math.abs(_p.x));
      lift = Math.max(lift, near * (_p.z - undersideAt(rows, _p.x, _p.y) - loose));
    }
    return Math.min(lift, MOST);
  }

  const share = (more, dt) => 1 - Math.exp(-(more ? SPEED : CALM) * dt);

  /** Lifts a piece off the cloth, but never at one blow. */
  function raise(piece, which, dt) {
    const want = under(piece), was = piece.lifts[which] ?? want;
    piece.lifts[which] = was + (want - was) * share(want > was, dt);
    piece.move.addScaledVector(_w.copy(piece.out).applyQuaternion(piece.turn), piece.lifts[which]);
  }

  /** No jumps: from where it lay in the last frame it only goes so far. */
  function settle(piece, dt) {
    const { rest, turn, held, move, base, lean } = piece;
    _w.setFromMatrixPosition(rest).applyQuaternion(turn).add(move).sub(base);
    _q.copy(held).invert().premultiply(turn);
    if (piece.shift) {
      // A damped spring, solved so that it stays calm at any frame rate.
      const slow = 1 / (1 + SOFTLY * dt) ** 2;
      piece.pace.addScaledVector(_w.sub(piece.shift), SOFTLY * SOFTLY * dt).multiplyScalar(slow).clampLength(0, HASTE[0]);
      piece.shift.addScaledVector(piece.pace, dt);
      lean.rotateTowards(_q, Math.min(HASTE[1] * dt, lean.angleTo(_q) * (1 - Math.exp(-SOFTLY * 0.7 * dt))));
    } else {
      piece.shift = _w.clone();
      lean.copy(_q);
    }
    turn.copy(held).premultiply(lean);
    move.copy(base).add(piece.shift).sub(_v.setFromMatrixPosition(rest).applyQuaternion(turn));
  }

  return {
    update(dt = 1 / 60) {
      if (!pieces) begin();
      if (!pieces.length) return;
      const [{ anchor }] = pieces;
      anchor.updateWorldMatrix(true, false);
      _m.copy(anchor.matrixWorld).invert();
      for (const [bone, now] of seen) {
        bone.updateWorldMatrix(true, false);
        now.multiplyMatrices(_m, bone.matrixWorld);
      }
      for (const piece of pieces) {
        for (const { links, now } of piece.feet) {
          now.set(0, 0, 0);
          for (const link of links) now.addScaledVector(_v.copy(link.at).applyMatrix4(link.now), link.weight);
        }
        follow(piece);
        piece.base.setFromMatrixPosition(piece.rest).applyQuaternion(piece.turn).add(piece.move);
        raise(piece, 0, dt);
        piece.push.set(0, 0, 0);
      }
      for (const { now, back } of pushers) back.copy(now).invert();
      for (const piece of pieces) {
        _p.setFromMatrixPosition(piece.rest).applyQuaternion(piece.turn).add(piece.move);
        piece.close.length = 0;
        pushers.forEach(({ solid, now }, i) => { if (_v.copy(solid.middle).applyMatrix4(now).distanceTo(_p) < solid.most + piece.size + 0.03) piece.close.push(i); });
      }
      for (let k = 0; k < PUSHES; k++) {
        for (const piece of pieces) keepOut(piece);
        // Neighbours go along, so that the garland stays in one piece.
        if (k < TOGETHER && pieces.length > 4) {
          const were = pieces.map(({ push }) => push.clone());
          pieces.forEach(({ push }, i) => push.multiplyScalar(0.5).addScaledVector(were[(i + 1) % were.length], 0.25).addScaledVector(were[(i + were.length - 1) % were.length], 0.25));
        }
      }
      for (const piece of pieces) {
        piece.given = piece.given ? piece.given.lerp(piece.push, share(piece.push.lengthSq() > piece.given.lengthSq(), dt)) : piece.push.clone();
        piece.move.add(piece.given);
        // What slid down lies like the chest there, turned about its own middle.
        _v.setFromMatrixPosition(piece.rest);
        _p.copy(_v).applyQuaternion(piece.turn).add(piece.move);
        piece.turn.slerp(_q.identity(), ease(0, FLAT, piece.given.dot(_y.copy(piece.slide).applyQuaternion(piece.turn))));
        piece.move.copy(_p).sub(_v.applyQuaternion(piece.turn));
        raise(piece, 1, dt);
        settle(piece, dt);
        piece.bone.position.setFromMatrixPosition(piece.rest).applyQuaternion(piece.turn).add(piece.move);
        piece.bone.quaternion.setFromRotationMatrix(piece.rest).premultiply(piece.turn);
      }
    },
  };
}
