// node mk.mjs out.json highlight "char:legset:over" ... with standard 8 shots (Idle F/S/B, Run, Run, Dance, Method, Tuck)
import fs from "fs";
const [out, hl, ...specs0] = process.argv.slice(2);
const region = specs0[0]?.startsWith("region=") ? specs0.shift().slice(7) : "legs"; const specs = specs0;
const leg = { socks: { socks: "knit-socks" }, leggings: { legs: "pastel-leggings" }, warmers: { legwarmers: "leg-warmers" }, fishnet: { legs: "fishnet-tights" },
  stack: { legs: "pastel-leggings", socks: "knit-socks", legwarmers: "leg-warmers" }, netstack: { legs: "fishnet-tights", socks: "knit-socks", legwarmers: "leg-warmers" },
  "leggings+socks": { legs: "pastel-leggings", socks: "knit-socks" }, none: {} };
const over = { bare: {}, "tutu+tee": { skirt: "pastel-tutu", top: "base-tee" }, "tutu+rj": { skirt: "pastel-tutu", top: "rainbow-jacket" }, "snowbell+tee": { skirt: "snow-skirt", top: "base-tee" }, tee: { top: "base-tee" }, rj: { top: "rainbow-jacket" }, sailor: { suit: "pastel-sailor" }, rb: { shoes: "rainbow-boots" }, pb: { shoes: "panda-boots" }, ccb: { shoes: "cherry-chalet-boots" }, rp: { bottom: "rainbow-pants" },
  pp: { bottom: "panda-pants" }, shorts: { bottom: "base-shorts" }, "rp+rb": { bottom: "rainbow-pants", shoes: "rainbow-boots" }, tutu: { skirt: "pastel-tutu" },
  snowbell: { skirt: "snow-skirt" }, onesie: { suit: "candy-onesie" }, cc: { suit: "cherry-chalet-suit" }, "cc+ccb": { suit: "cherry-chalet-suit", shoes: "cherry-chalet-boots" },
  "onesie+pb": { suit: "candy-onesie", shoes: "panda-boots" }, "shorts+rb": { bottom: "base-shorts", shoes: "rainbow-boots" } };
const shots = [{ clip: "Idle_Breathe", t: 0, view: "front" }, { clip: "Idle_Breathe", t: 0, view: "side" }, { clip: "Idle_Breathe", t: 0, view: "back" },
  { clip: "Run", t: 0.17, view: "front" }, { clip: "Run", t: 0.5, view: "sideL" }, { clip: "Dance_Happy", t: 0.4, view: "front34" },
  { clip: "SnowboardFrontflip", t: 0.67, view: "front" }, { clip: "SnowboardTuck", t: 0.5, view: "low" }].map(s => ({ ...s, region }));
fs.writeFileSync(out, JSON.stringify(specs.map(s => { const [c, l, o] = s.split(":");
  return { name: `${c}__${l}__${o}${hl === "1" ? "__hl" : ""}`, character: "alien-" + c, outfit: { ...leg[l], ...over[o] }, highlight: hl === "1", cols: 4, shots }; })));
