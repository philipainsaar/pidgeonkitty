/**
 * Shape corrections (morph targets) for a move, driven by the pose instead of stored per clip.
 * `raise` = how far an arm is lifted from hanging (0), through straight out (.55), to high (1.4).
 */
const ss = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const table = [[.5, 0], [.7, .11], [1, .34], [1.3, .67], [1.6, .93], [1.8, 1]];          // measured from the shipped jackets
const lifted = r => { if (r <= .5) return 0; for (let i = 1; i < table.length; i++) if (r <= table[i][0]) { const [a, x] = table[i - 1], [b, y] = table[i]; return x + (y - x) * (r - a) / (b - a); } return 1; };

/** Weight of one named shape, or undefined when the pose does not drive it. L is x < 0. */
export function poseShape(name, raiseL, raiseR, rest = 0) {
  switch (name) {
    case "Corrective_ArmDown_L": case "Corrective_ArmDown_R": case "Corrective_ArmRaise_L": case "Corrective_ArmRaise_R": return 0;     // the fitted weights replace them
  }
  return /^(Shoulder_Lift_|Wave_Round)/.test(name) ? rest : undefined;     // made for the old weights: keep only their standing share
}
export const isEyeShape = name => /^(Blink|LidFix)_/.test(name);

/** The lid shapes of a real blink, from open to closed, taken from the character's own Blink_Natural clip. */
export function blinkPath(names, times, values) {
  const n = names.length, at = names.findIndex(x => x.startsWith("Blink_")), v = (k, i) => values[k * n + i], path = [];
  for (let k = 0; k < times.length && !path.length; k++) if (v(k, at) > .01) { let i = Math.max(0, k - 1); do path.push([Math.max(0, v(i, at)), Array.from({ length: n }, (_, c) => v(i, c))]); while (i + 1 < times.length && v(i++, at) < .995); }
  if (path.length) path[0][0] = 0; const top = path.at(-1)?.[0] || 1; path.forEach(p => p[0] /= top);
  return closed => { const c = Math.min(1, Math.max(0, closed)); for (let i = 1; i < path.length; i++) if (c <= path[i][0] || i === path.length - 1) { const [a, x] = path[i - 1], [b, y] = path[i], u = b > a ? Math.min(1, (c - a) / (b - a)) : 1; return x.map((q, j) => q + (y[j] - q) * u); } return Array(n).fill(0); };
}

/**
 * Keeps the eyelids of `character` on its eyes. Call the result after every mixer update.
 *
 * The lids slide over a round eye, so each sixteenth of a blink has its own correction (LidFix_). But a blink lasts only
 * a few frames, and a cross-fade mixes two moves: in between, the lids had the corrections of other moments and cut
 * through the eye with ragged edges. So the moves say how far an eye is closed (Blink_), and the corrections follow from it.
 */
export function createLids(character) {
  const fixes = [];
  character.traverse((mesh) => {
    const shapes = mesh.morphTargetDictionary || {};
    for (const [name, index] of Object.entries(shapes)) {
      const [, side, sixteenth] = name.match(/^LidFix_([LR])_(\d+)$/) || [];
      if (side) fixes.push({ mesh, index, blink: shapes[`Blink_${side}`], sixteenth: Number(sixteenth) });
    }
  });
  return () => {
    for (const { mesh: { morphTargetInfluences: now }, index, blink, sixteenth } of fixes) {
      now[index] = Math.max(0, 1 - Math.abs(16 * now[blink] - sixteenth));
    }
  };
}
