// The Demonette Princess outfit (tools/wardrobe/raise_prints.mjs with raise_night.mjs): its painted light is real light now, its silver is metal, its black hair has single hairs. Shape, fit and colours are those of the older outfit.
import assert from "node:assert/strict";
import test from "node:test";
import sharp from "sharp";
import { openGlb } from "../tools/character/control_rig/glb.mjs";

const OLD = "art/character/control_rig/originals/new-cloth", six = (x) => ["cat", "bear", "tiger", "kangaroo", "koala", "penguin"].map((who) => `${x}-${who}`), IDS = ["top", "skirt", "wristbands", "wings", ...six("hair"), ...six("horns")].map((x) => `demonette-princess-${x}`), SHOWN = IDS.filter((x) => !/(hair|horns)-(?!cat)/.test(x));
const both = (id) => [`${OLD}/${id}.glb`, `public/models/${id}.glb`].map(openGlb), pieces = ({ g }) => g.meshes.flatMap((m) => m.primitives), same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
const Q = 1024, picture = async ({ g, bin }, map) => { const t = g.textures[map.index], v = g.bufferViews[g.images[t.extensions?.EXT_texture_webp?.source ?? t.source].bufferView], o = v.byteOffset || 0; return sharp(Buffer.from(bin.subarray(o, o + v.byteLength))).removeAlpha().resize(Q, Q, { fit: "fill" }).raw().toBuffer(); };
/** Where the middle of every triangle lies in a picture of Q x Q (its first of three numbers). */
const spots = (f, p) => { const uv = f.acc(p.attributes.TEXCOORD_0), at = f.acc(p.indices), list = []; for (let t = 0; t < at.length; t += 3) { const [x, y] = [0, 1].map((c) => Math.min(Q - 1, Math.floor(((uv[2 * at[t] + c] + uv[2 * at[t + 1] + c] + uv[2 * at[t + 2] + c]) / 3) * Q))); list.push(3 * (y * Q + x)); } return list; };
const mean = (a) => a.reduce((s, x) => s + x, 0) / (a.length || 1);

test("the outfit keeps every point, its bones and its folds; only the pattern of one half of the belt is another", () => {
  for (const id of IDS) {
    const [was, now] = both(id), a = pieces(was), b = pieces(now); assert.equal(a.length, b.length, id); assert.deepEqual(now.g.nodes, was.g.nodes, id);
    a.forEach((p, k) => {
      const q = b[k], name = `${id} ${was.g.materials[p.material].name}`; assert.equal(now.g.materials[q.material].name, was.g.materials[p.material].name);
      for (const what of ["POSITION", "NORMAL", "JOINTS_0", "WEIGHTS_0"]) assert.ok(same(was.acc(p.attributes[what]), now.acc(q.attributes[what])), `${name}: ${what}`); assert.ok(same(was.acc(p.indices), now.acc(q.indices)), name);
      const [u, v] = [was.acc(p.attributes.TEXCOORD_0), now.acc(q.attributes.TEXCOORD_0)]; if (!name.endsWith("Princess_Skirt")) return assert.ok(same(u, v), `${name}: pattern`);
      for (let i = 0; i < u.length; i += 2) if (u[i + 1] > 0.808 && u[i + 1] < 0.88) assert.ok(v[i + 1] > 0.73 && v[i + 1] < 0.807, `${name}: the belt has one pattern`); else assert.ok(u[i] === v[i] && u[i + 1] === v[i + 1], `${name}: pattern`);
    });
  }
});

test("both halves of the belt meet in front with the same pattern", () => {
  const f = openGlb("public/models/demonette-princess-skirt.glb"), q = pieces(f).find((p) => f.g.materials[p.material].name.endsWith("_Skirt")), raw = f.acc(q.attributes.POSITION), n = f.g.accessors[q.attributes.POSITION].count, w = raw.length / n, uv = f.acc(q.attributes.TEXCOORD_0), at = new Map(); let pairs = 0, far = 0;
  for (let i = 0; i < n; i++) { if (uv[2 * i + 1] < 0.735 || raw[w * i + 2] < 0.3 || Math.abs(raw[w * i]) > 0.05) continue; const k = [0, 1, 2].map((c) => raw[w * i + c].toFixed(4)).join(); if (at.has(k)) { const j = at.get(k), d = Math.hypot(uv[2 * i] - uv[2 * j], uv[2 * i + 1] - uv[2 * j + 1]); pairs++; far = Math.max(far, d); } else at.set(k, i); }
  assert.ok(pairs > 5, `${pairs} pairs`); assert.ok(far < 0.06, `${far.toFixed(3)} of the picture apart`);
});

test("the colours are those of the older outfit", async () => {
  for (const id of SHOWN) {
    const [was, now] = both(id);
    for (const p of pieces(was)) { const m = was.g.materials[p.material], [a, b] = await Promise.all([picture(was, m.pbrMetallicRoughness.baseColorTexture), picture(now, now.g.materials[p.material].pbrMetallicRoughness.baseColorTexture)]), at = spots(was, p), off = at.map((i) => [0, 1, 2].reduce((s, c) => s + Math.abs(a[i + c] - b[i + c]) / 3, 0)); assert.ok(mean(off) < 12, `${m.name}: ${mean(off).toFixed(1)} of 255 away from the older colour`); }
  }
});

test("silver is metal, hearts and bows give light, and black stays dark", async () => {
  for (const id of SHOWN) {
    const now = both(id)[1];
    for (const p of pieces(now)) {
      const m = now.g.materials[p.material], r = m.pbrMetallicRoughness; for (const what of [m.normalTexture, m.occlusionTexture, r.metallicRoughnessTexture, m.emissiveTexture]) assert.ok(what, m.name); assert.equal(m.extras.neon.part, "print", m.name); assert.ok(m.extras.relief.shine <= 0.2, `${m.name}: a white lamp turns black cloth grey`);
      const [colour, lamp, orm] = await Promise.all([r.baseColorTexture, m.emissiveTexture, r.metallicRoughnessTexture].map((t) => picture(now, t))), at = spots(now, p), bright = [], black = [], silver = [], cloth = [];
      for (const i of at) { const [x, y, z] = [colour[i], colour[i + 1], colour[i + 2]], top = Math.max(x, y, z), light = Math.max(lamp[i], lamp[i + 1], lamp[i + 2]), full = 1 - Math.min(x, y, z) / (top || 1); if (top > 190 && full > 0.75) bright.push(light); if (top < 26) black.push(light); (top > 170 && full < 0.25 && x > z - 8 ? silver : full > 0.7 ? cloth : []).push(orm[i + 2]); }
      if (bright.length > 40) assert.ok(mean(bright) > 140, `${m.name}: bright colour gives ${mean(bright) | 0}`); if (black.length > 40) assert.ok(mean(black) < 45, `${m.name}: black gives ${mean(black) | 0}`);
      if (r.metallicFactor) { if (silver.length > 40) assert.ok(mean(silver) > 120, `${m.name}: silver ${mean(silver) | 0}`); assert.ok(mean(cloth) < 40, `${m.name}: cloth ${mean(cloth) | 0}`); } else assert.match(m.name, /Hair$|Horns|Wings|Sleeves$/);
    }
  }
});
