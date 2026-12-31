// The user's drawings of the friends, as a measure for their faces.
//
// In a drawing a place on the face is told from the eyes: [across, down], in distances from the middle of one eye to the middle
// of the other, from the point between them. So [0, 0.2] is a little below that point, wherever a drawing has its face.
// A friend is seen as the drawing shows it: from the front, with its round head (components/snow360HeadShape.js), and what is
// nearer looks larger.
import fs from "node:fs";
import path from "node:path";
import "./control_rig/quiet.mjs";
import { REPO, fromRepo } from "./control_rig/glb.mjs";

const { onHeadShape } = await fromRepo("components/snow360HeadShape.js");

const FAR = 6.5, HIGH = 1.2; // metres: how far away the eye of the painter is, and how high
const EYES = JSON.parse(fs.readFileSync(path.join(REPO, "art/character/cat_face/eyes.json"), "utf8"));

/** The outline of both eyes, `r` metres around (x, y) in even steps. All friends have the cat's eyes (`on`: where its eye stands and how large it is), the tiger larger ones. */
export function eyesOf({ g, acc, dequant }) {
  return Object.fromEntries(["L", "R"].map((side) => {
    const { on: [x0, y0, large], x, y, r, lights } = EYES[side], node = g.nodes.find((one) => one.name === `Eye_${side}`), m = dequant(g, acc, g.skins[node.skin]).elements, size = m[0] / large;
    return [side, { x: m[12] + (x - x0) * size, y: m[13] + (y - y0) * size, r: r.map((v) => v * size), lights }];
  }));
}

/** `skin(x, y)`: the place of the face there, seen from the front. Middle: x of the middle of the face, a touch beside the point between the eyes. */
export function drawingOf(friend, eyes, skin, middle = 0.004) {
  const seen = (x, y, z) => { const [a, b, c] = onHeadShape(`alien-${friend}`, [x, y, z]), near = FAR / (FAR - c); return [a * near, (b - HIGH) * near]; };
  const [left, right] = ["L", "R"].map((side) => seen(eyes[side].x, eyes[side].y, 0.41)), unit = right[0] - left[0], [across] = seen(middle, 1, 0.41), down = (left[1] + right[1]) / 2;
  const at = (p) => { const [x, y] = seen(p.x, p.y, p.z); return [(x - across) / unit, (down - y) / unit]; };
  return {
    unit, at,
    /** The place on the face where the drawing has [tx, ty]. */
    find(tx, ty) {
      let x = middle + 0.9 * unit * tx, y = eyes.L.y - 0.9 * unit * ty, spot = null;
      for (let round = 0; round < 30; round++) {
        const now = skin(x, y);
        if (now) spot = now; else if (!spot) { x *= 0.95; continue; } else return spot; // beside the head
        const [a, b] = at(spot);
        x += 0.8 * unit * (tx - a); y -= 0.8 * unit * (ty - b);
      }
      return spot;
    },
  };
}
