/**
 * New cloth for older clothes that have only one painted picture: real fabrics from photos (Codex, art/wardrobe_prints), each with
 * all pictures of a real cloth: colour, bumps, shine and shadow (components/snow360ClothRelief.js). Shape, fit and movement stay, apart from
 * small repairs (mend_cloth.mjs): room for ears, longer trouser legs, clean buttons. On sleeves the pattern stays true in a clap (components/snow360ReachingSleeves.js).
 *
 *   node tools/wardrobe/new_cloth.mjs <group or item ids> --out <folder> [--from <folder>]
 *
 * --only cat,bear: only these friends' files, to look at first.
 * --from: the older files with one painted picture (they are kept in art/character/control_rig/originals/new-cloth); --out: where to write.
 * Every item says below which colour of the old picture becomes which cloth. Afterwards: item_colours.mjs for the colour bar.
 */
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp"; // comes with Next.js
import { REPO, fromRepo } from "../character/control_rig/glb.mjs";
import { clamp } from "./outfit_kit.mjs";
import { V, finer, alongStrip, armOf, cloth, cutAlong, groups, layPattern, linear, openSky, quietSeams, roundBody, sewn, sleeves, smooth, takeApart, turnRound, weld } from "./cut_cloth.mjs";
import { lengthen, plume, reaching, roomForEars, roundButton, smoothTail } from "./mend_cloth.mjs";

const args = process.argv.slice(2), option = (name, otherwise) => { const i = args.indexOf(`--${name}`); return i < 0 ? otherwise : args.splice(i, 2)[1]; };
const OUT = option("out"), ONLY = option("only")?.split(","), FROM = path.resolve(option("from", path.join(REPO, "art/character/control_rig/originals/new-cloth")));
const WHITE = [1, 1, 1], DEG = Math.PI / 180;

// ---- Captain Puffbeard
const PIRATE = {
  // sizes in metres: how wide one repeat of the photo lies on the cloth
  Velvet: () => cloth("puffbeard/velvet.webp", { size: 1024, wide: 0.46, own: 1, bright: 1.25, deep: 0.95, high: 0.0016, quality: 76, bumpy: 768, bumpQuality: 66, full: { high: 0.3, puffy: 1, dark: 0.6, gloss: 0.6 } }),
  Cotton: () => cloth("puffbeard/cotton.webp", { size: 768, wide: 0.27, own: 1, bright: [1.32, 1.32, 1.36], deep: 1, high: 0.002, quality: 76, bumpy: 640, bumpQuality: 68, full: { high: 0.8, dark: 0.55 } }),
  Leather: () => cloth("puffbeard/leather.webp", { size: 768, wide: 0.3, own: 1, bright: 1.1, deep: 1.1, high: 0.0012, quality: 76, bumpy: 640, bumpQuality: 68, full: { high: 0.9, dark: 0.8, gloss: 0.6 } }),
  Braid: () => cloth("puffbeard/braid.webp", { size: 512, wide: 0.1 * BRAID, own: 1, bright: [1.55, 1.6, 1.7], deep: 0.95, high: 0.002, quality: 80, full: { high: 1.2, dark: 0.8, gloss: 1 } }),
  Corduroy: () => cloth("durian-candy/husk.webp", { size: 512, wide: 0.17, colour: linear("#B0764F"), own: 0, deep: 1, high: 0.004, quality: 76, full: { high: 1.4, dark: 0.8 } }),
  Silk: () => cloth("crimson-ribbon/ribbon.webp", { size: 512, wide: 0.075, colour: [0.86, 0.86, 0.86], own: 0, deep: 1, high: 0.0012, quality: 76, full: { high: 1, dark: 0.8, gloss: 1 } }),
  Ribbon: () => cloth("puffbeard/ribbon.webp", { size: 512, wide: 0.17, own: 1, bright: 1.12, deep: 1, high: 0.0012, quality: 78, full: { high: 0.7, puffy: 0.8, dark: 0.7, gloss: 1 } }),
  Goldwork: () => cloth("puffbeard/gold.webp", { size: 384, wide: 0.16, own: 1, bright: 1.2, deep: 1.1, high: 0.0012, quality: 78, metal: 0.9, full: { high: 1.1, dark: 1, gloss: 1 } }),
  Button: () => cloth("puffbeard/button.webp", { size: 256, wide: 1, own: 1, bright: 1.2, deep: 1.1, high: 0.01, quality: 82, metal: 0.9, full: { high: 1.2, dark: 1, gloss: 1 } }),
  Boucle: () => cloth("durian-candy/fleece.webp", { size: 512, wide: 0.15, colour: linear("#FFAFC4"), own: 0, deep: 1.2, high: 0.009, quality: 76, full: { high: 2.2, dark: 0.9 } }),
  Feather: () => cloth("puffbeard/feather.webp", { size: 640, wide: 0.4, colour: [0.72, 0.72, 0.72], own: 0, deep: 1.15, high: 0.0012, quality: 72, full: { high: 0.8, dark: 1, gloss: 1 } }),
};
const BRAID = await (async () => { const { width, height } = await sharp(path.join(REPO, "art/wardrobe_prints/puffbeard/braid.webp")).metadata(); return width / height; })();
const pirateColours = (r, g, b) => (r > 170 && g > 110 && b < 120 && r - b > 80 ? "gold" : r > 190 && g > 170 && b > 140 ? "cream" : r > 200 && g > 110 && b > 120 ? "pink" : b > 170 && b - r > 40 ? (g > 150 ? "sky" : "blue") : r > 140 && g < 75 && b < 80 ? "red" : b > g + 8 ? "plum" : "brown");
const LOOK = { Velvet: { relief: { light: 1, shine: 0.4 } }, Cotton: { relief: { light: 1, shine: 0.3 } }, Leather: { relief: { light: 1, shine: 0.45 } }, Braid: { relief: { light: 1, shine: 1.3 }, rough: 0.8 }, Corduroy: { relief: { light: 1, shine: 0.4 } }, Silk: { relief: { light: 1, shine: 0.7 }, rough: 0.85 }, Boucle: { relief: { light: 1, shine: 0.3 } }, Feather: { relief: { light: 1, shine: 0.8 }, rough: 0.85 }, Ribbon: { relief: { light: 1, shine: 0.8 }, rough: 0.85 }, Goldwork: { relief: { light: 1, shine: 1 }, metal: 1, rough: 0.55 }, Button: { relief: { light: 1, shine: 1 }, metal: 1, rough: 0.5 } };

/** Every item: files, and `sort(cloth)` that gives each triangle its cloth (t.kind), and where the seams are. seam: angle of the seam round the body, 0 in front, to the friend's left. */
const ITEMS = {
  "puffbeard-coat": { group: "puffbeard", cloths: PIRATE, name: "PuffbeardCoat", colours: pirateColours, sleeves: ["Velvet"], seam: { Velvet: 24, Cotton: 180, Leather: 180 }, sort: ({ pieces }) => {
    const [shell] = pieces; for (const p of pieces) for (const t of p.tris) t.kind = p === shell ? { gold: "Braid", cream: "Cotton" }[t.kind] || "Velvet" : p.count.gold ? "Goldwork" : { plum: "Velvet", cream: "Cotton", brown: "Leather", red: "Ribbon" }[p.most];
  }, buttons: (p) => p.count.gold && p.size.x < 0.07 && p.size.y > 0.035, seamHigh: { Braid: 0.5 }, reach: ["Velvet", "Braid"], tails: true },
  "puffbeard-shirt": { group: "puffbeard", cloths: PIRATE, name: "PuffbeardShirt", colours: pirateColours, sleeves: ["Cotton"], seam: { Cotton: 90 }, sort: ({ pieces }) => { for (const p of pieces) for (const t of p.tris) t.kind = p === pieces[0] ? "Cotton" : "Goldwork"; }, buttons: (p, pieces) => p !== pieces[0], reach: ["Cotton"] },
  "puffbeard-pants": { group: "puffbeard", cloths: PIRATE, name: "PuffbeardPants", colours: pirateColours, seam: { Corduroy: 180 }, sort: ({ tris }) => { for (const t of tris) t.kind = "Corduroy"; }, longer: (edge) => Math.max(...edge.map((p) => p.y)) < 0.3 },
  "puffbeard-boots": { group: "puffbeard", files: ["cat", "bear", "penguin"], cloths: PIRATE, name: "PuffbeardBoots", colours: pirateColours, seam: { Leather: 180 }, own: true, sort: ({ tris }) => { for (const t of tris) t.kind = "Leather"; } },
  "puffbeard-hat": { group: "puffbeard", ears: ["cat", "bear"], files: ["cat", "bear", "penguin"], cloths: PIRATE, name: "PuffbeardHat", colours: pirateColours, seam: { Velvet: 180 }, sort: (cloth) => {
    // the skull: its eyes were painted, now they are cut out round
    const skull = cloth.pieces.find((p) => p.most === "pink"), at = (t) => t.c.reduce((s, i) => s.add(cloth.points[i].p), V(0, 0, 0)).divideScalar(3), high = skull.tris.filter((t) => t.kind === "plum" && Math.abs(at(t).x - skull.middle.x) < 0.12).map((t) => at(t).y).sort((a, b) => a - b), eyes = [1, -1].map((s) => [skull.middle.x + 0.068 * s, high[high.length >> 1]]), oval = (p) => Math.min(...eyes.map(([x, y]) => Math.hypot((p.x - x) / 0.042, (p.y - y) / 0.05))) - 1;
    for (const t of skull.tris) t.kind = "pink"; const near = (t) => t.piece === skull && oval(at(t)) < 1.2; finer(cloth, near); finer(cloth, near); cutAlong(cloth, cloth.points.map((q) => clamp(oval(q.p), -1, 1)), { which: near });
    for (const t of cloth.tris) { const p = t.piece, k = p === skull ? (oval(at(t)) < 0 ? "Silk" : "Boucle") : p.count.gold && !p.count.plum ? "Silk" : ["blue", "sky"].includes(p.most) ? "Feather" : t.kind === "gold" ? "Braid" : "Velvet"; t.dye = p === skull ? "eye" : p.most; t.kind = k; }
  }, dye: (t) => linear({ eye: "#4A2A66", gold: "#F4C660", blue: "#6E82EE", sky: "#A6D2FA" }[t.dye] || "#ffffff") },
};
const STRIPS = { Braid: 0.075 }, FIBRES = { Silk: 0.07 }, WARM = { Goldwork: [1, 0.86, 0.62], Button: [1, 0.86, 0.62] }, ROUND = new Set(["Silk", "Ribbon", "Goldwork"]), MOTIFS = { Velvet: "puffbeard/velvet.webp", Leather: "puffbeard/leather.webp" }; // how far to look for the way of a ribbon or a feather; ROUND: closed all round, so they get a seam along their edge

const made = new Map(), picturesOf = (item, kind) => { const make = item.cloths[kind]; if (!make) return null; if (!made.has(make)) made.set(make, make()); return made.get(make); };
/** Where the photo of a cloth has a motif (0 to 1): what is lighter or darker than the cloth around it, a little widened. */
const seenMotifs = new Map(); async function motifsOf(photo) {
  if (!seenMotifs.has(photo)) { const N = 160, { data } = await sharp(path.join(REPO, "art/wardrobe_prints", photo)).greyscale().resize(N, N).blur(1.2).raw().toBuffer({ resolveWithObject: true }), sorted = [...data].sort((a, b) => a - b), middle = sorted[data.length >> 1], usual = middle - sorted[Math.round(data.length * 0.25)] || 1, on = Array.from(data, (v) => clamp((Math.abs(v - middle) / usual - 2.2) / 1.5)); seenMotifs.set(photo, (x, y) => on[(((Math.floor(y * N) % N) + N) % N) * N + (((Math.floor(x * N) % N) + N) % N)]); }
  return seenMotifs.get(photo);
}

/** A closed piece in two halves, front and back, so that the cloth can lie flat on each. */
function halves(cloth, list) {
  const m = list.map((t) => t.c.reduce((s, i) => s.add(cloth.points[i].p), V(0, 0, 0)).divideScalar(3)), n = list.map((t) => { const [A, B, C] = t.c.map((i) => cloth.points[i].p); return B.clone().sub(A).cross(C.clone().sub(A)); });
  const thin = [V(1, 0, 0), V(0, 1, 0), V(0, 0, 1), V(1, 0, 1).normalize(), V(1, 0, -1).normalize(), V(0, 1, 1).normalize(), V(0, 1, -1).normalize(), V(1, 1, 0).normalize(), V(1, -1, 0).normalize()].map((a) => { const l = m.map((p) => p.dot(a)); return [Math.max(...l) - Math.min(...l), a]; }).sort((a, b) => a[0] - b[0])[0][1];
  return [1, -1].flatMap((s) => groups(cloth, list.filter((_, i) => (n[i].dot(thin) >= 0 ? 1 : -1) === s)));
}

const files = /-(cat|bear|penguin)$/;
async function sew(id, file, item) {
  const cloth = await takeApart(path.join(FROM, `${file}.glb`), item.colours), long = (t) => t.c.reduce((s, i) => s.add(cloth.points[i].p), V(0, 0, 0)).divideScalar(3); item.sort(cloth);
  const who = files.exec(file)?.[1], notes = [];
  if (item.ears?.includes(who)) notes.push(`lifted ${(1000 * roomForEars(cloth, who)).toFixed(0)} mm for the ears`);
  if (item.longer) notes.push(`${lengthen(cloth, item.longer)} triangles longer`);
  if (item.tails) for (const p of cloth.pieces) if (p.tris[0].kind === "Ribbon") smoothTail(cloth, p);
  const under = []; if (item.buttons) { // on the shirt or the coat, whatever is closest; two on one cuff side by side
    const list = cloth.pieces.filter((p) => item.buttons(p, cloth.pieces)), R = new Map(list.map((p) => [p, 0.026]));
    for (const p of list) for (const o of list) if (list.indexOf(o) > list.indexOf(p) && Math.abs(p.middle.x) > 0.3 && p.middle.distanceTo(o.middle) < 0.055) { const m = p.middle.clone().lerp(o.middle, 0.5), way = armOf(Math.sign(m.x)).ring(m).normalize(); if (way.dot(o.middle.clone().sub(p.middle)) < 0) way.negate(); p.middle = m.clone().addScaledVector(way, -0.0235); o.middle = m.clone().addScaledVector(way, 0.0235); R.set(p, 0.021).set(o, 0.021); }
    const sewnOn = cloth.tris.filter((t) => !list.includes(t.piece) && ["Velvet", "Cotton"].includes(t.kind)), fabric = new Set(sewnOn); for (const p of list) { roundButton(cloth, p, { r: R.get(p), on: (t) => fabric.has(t) }); under.push([p.middle.clone(), R.get(p)]); } notes.push(`${list.length} buttons`); }
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), seams = item.seam || {}, arms = { 1: armOf(1), "-1": armOf(-1) };
  if (item.sleeves) { // a straight seam at the armholes and under the arms
    sleeves(cloth); const at = (q) => arms[Math.sign(q.p.x) || 1]; cutAlong(cloth, cloth.points.map((q) => q.arm), { which: (t) => item.sleeves.includes(t.kind) });
    cutAlong(cloth, cloth.points.map((q) => (q.arm > -0.35 && Math.abs(q.p.x) > 0.2 ? wrap(at(q).turn(q.p) + Math.PI) : 9)), { far: 1.2, which: (t) => item.sleeves.includes(t.kind) && Math.max(...t.c.map((i) => cloth.points[i].arm)) > 1e-6 });
    for (const t of cloth.tris) if (item.sleeves.includes(t.kind) && Math.max(...t.c.map((i) => cloth.points[i].arm)) > 1e-6) t.sleeve = Math.sign(long(t).x);
  }
  for (const [kind, degrees] of Object.entries(seams)) if (!item.own) { const turn = turnRound(degrees * DEG); cutAlong(cloth, cloth.points.map((q) => wrap(turn(q.p) + Math.PI)), { far: 1, which: (t) => t.kind === kind && !t.sleeve }); }
  const even = [], sleeved = item.reach && (await reaching(cloth, { follow: (JSON.parse(fs.readFileSync(path.join(REPO, "art/character/control_rig/clothes_fit.json"))).items[`top__${id}`] || {}).v || 0 })); if (sleeved) cloth.reach = sleeved.reach;
  for (const kind of new Set(cloth.tris.map((t) => t.kind))) {
    const c = await picturesOf(item, kind); if (!c || kind === "Button") continue; const all = cloth.tris.filter((t) => t.kind === kind);
    const whole = groups(cloth, all.filter((t) => !t.sleeve)).concat([1, -1].flatMap((s) => groups(cloth, all.filter((t) => t.sleeve === s))));
    for (const list of ROUND.has(kind) ? whole.flatMap((l) => halves(cloth, l)) : whole) {
      const mid = list.reduce((s, t) => s.add(long(t)), V(0, 0, 0)).divideScalar(list.length), A = arms[list[0].sleeve || (item.sleeves && STRIPS[kind] && Math.abs(mid.x) > 0.3 ? Math.sign(mid.x) : 0)], round = A ? A.ring : roundBody(...(item.own ? [mid.x, mid.z] : [])), at = turnRound((seams[kind] ?? 180) * DEG, ...(item.own ? [mid.x, mid.z] : [])), high = item.seamHigh?.[kind], turn = A ? A.turn : high ? (m) => (m.y > high ? at(m) : 0) : at;
      const strip = STRIPS[kind] && alongStrip(cloth, list, { reach: STRIPS[kind], start: round }); let size;
      if (STRIPS[kind]) { size = layPattern(cloth, list, { way: strip, turn, relax: 0, whole: c.wide }); const v = list.flatMap((t) => t.uv.map(([, y]) => y)), m = (Math.min(...v) + Math.max(...v)) / 2; for (const t of list) t.uv = t.uv.map(([x, y]) => [x, y - m]); }
      else if (kind === "Feather") { const half = plume(cloth, list, V(0, 1.4, 0.1)); for (const t of list) t.uv = t.uv.map(([x, y]) => [x + c.wide / 2, y]); notes.push(`feather ${(200 * half).toFixed(0)} cm wide`); size = ["laid"]; }
      else if (kind === "Ribbon" || kind === "Goldwork") { size = layPattern(cloth, list, { way: (m, n) => (Math.abs(n.y) > 0.9 ? V(1, 0, 0) : V(0, 1, 0).cross(n)) }); const [x, y] = [0, 1].map((k) => { const l = list.flatMap((t) => t.uv.map((p) => p[k])); return (Math.min(...l) + Math.max(...l)) / 2; }); for (const t of list) t.uv = t.uv.map(([a, b]) => [a - x, b - y]); }
      else if (FIBRES[kind]) { const way = alongStrip(cloth, list, { reach: FIBRES[kind], start: () => V(0, 1, 0) }); size = layPattern(cloth, list, { way: (m, n) => way(m).clone().cross(n), relax: 10 }); }
      else size = layPattern(cloth, list, { way: round, turn });
      if (sleeved && A && item.reach.includes(kind)) { // the pattern of the same sleeve while the arm reaches out: the same way round, true to size there, and it stays with the paw
        const arm = A, bend = list.map((t) => { const [A, B, C] = t.c.map((i) => cloth.points[i].p), [P, Q, R] = t.c.map((i) => sleeved.places[i]), e = B.clone().sub(A), f = C.clone().sub(A), n = e.clone().cross(f), g = f.clone().cross(n), h = n.clone().cross(e), two = n.lengthSq() || 1; return (d) => Q.clone().sub(P).multiplyScalar(d.dot(g) / two).addScaledVector(R.clone().sub(P), d.dot(h) / two); });
        const far = await layPattern(cloth, list, { way: (_, n, k) => bend[k]((strip || round)(long(list[k]))), turn: (_, k) => turn(long(list[k])), places: sleeved.places, into: "uv1", ...(strip ? { relax: 0 } : {}) }), cuff = strip ? list : list.map((t) => [arm.far(long(t)), t]).sort((a, b) => b[0] - a[0]).slice(0, Math.ceil(list.length / 6)).map(([, t]) => t), shift = [0, 1].map((k) => cuff.reduce((s, t) => s + t.uv.reduce((a, p, i) => a + p[k] - t.uv1[i][k], 0) / 3, 0) / cuff.length); for (const t of list) t.uv1 = t.uv1.map(([x, y]) => [x + shift[0], y + shift[1]]); notes.push(`reaching sleeve ${far.join("/")}`);
      }
      if (MOTIFS[kind]) { const [was, now] = quietSeams(cloth, list, c, await motifsOf(MOTIFS[kind]), { same: (t) => t.kind === kind, under }); if (was) notes.push(`motifs on the seams ${(100 * was).toFixed(0)} -> ${(100 * now).toFixed(0)}%`); }
      if (list.length > 60) even.push(`${kind}${A ? " sleeve" : ""} ${size.join("/")}`);
    }
  }
  const sky = openSky(cloth), dye = new Map(); // where the tail comes out the cloth is pinched: friends without a tail would show a dark spot there
  cloth.points.forEach(({ p }, i) => { if (p.z < 0) sky[i] = Math.max(sky[i], 0.82 * clamp((0.26 - Math.hypot(p.x, p.y - 0.36)) / 0.1)); }); if (item.dye) for (const t of cloth.tris) if (["Silk", "Feather"].includes(t.kind)) for (const i of t.c) dye.set(i, item.dye(t));
  const cloths = {}; for (const kind of Object.keys(LOOK)) if (cloth.tris.some((t) => t.kind === kind)) cloths[kind] = { name: `${item.name}_${kind}`, ...LOOK[kind], ...(await picturesOf(item, kind)) };
  const tint = (i, kind) => { const k = clamp(0.32 + 0.78 * sky[i]), own = dye.get(i) || WARM[kind] || WHITE; return own.map((c) => c * k ** (1.25 - 0.5 * Math.min(1, c))); }; // darker, and a deeper colour instead of grey
  const to = path.join(OUT, `${file}.glb`), report = sewn(cloth, cloths, tint, to);
  console.log(`${file}: ${notes.join(", ")}; ${report}; ${(cloth.bytes / 1000) | 0} kB before, ${(fs.statSync(to).size / 1000) | 0} kB now; how evenly: ${even.join(", ")}`);
}
if (!OUT || !args.length) throw new Error(`Say which items and where to write, for example: puffbeard --out folder. Known: ${Object.keys(ITEMS).join(", ")}`);
fs.mkdirSync(OUT, { recursive: true });
for (const [id, item] of Object.entries(ITEMS)) if (args.includes(id) || args.includes(item.group)) for (const file of item.files ? item.files.filter((f) => !ONLY || ONLY.includes(f)).map((f) => `${id}-${f}`) : [id]) await sew(id, file, item);
