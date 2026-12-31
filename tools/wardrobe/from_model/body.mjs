// Measures the cat's body for warp.py and uv.py: node body.mjs <work folder>
import fs from "node:fs";
import { body, C, ARMS, HEAD, way } from "../outfit_kit.mjs";
import { V, bodyOf } from "../soft_shapes.mjs";
const ys = Array.from({ length: 95 }, (_, i) => 0.12 + i * 0.01), N = 120, r = ys.map((y) => Array.from({ length: N }, (_, i) => +(body.torso([C, y, 0], way((i / N) * Math.PI * 2))?.d ?? -1).toFixed(4)));
const arms = {}; for (const s of [1, -1]) { const { a, d } = ARMS[s], u = V(1, 0, 0).cross(d).normalize(), v = d.clone().cross(u).normalize(); arms[s] = { a: a.toArray(), d: d.toArray(), u: u.toArray(), v: v.toArray(), at: Array.from({ length: 26 }, (_, i) => -0.1 + i * 0.02), r: Array.from({ length: 26 }, (_, i) => Array.from({ length: 24 }, (_, k) => { const w = (k / 24) * Math.PI * 2, o = a.clone().addScaledVector(d, -0.1 + i * 0.02), h = body.hit(o, u.clone().multiplyScalar(Math.cos(w)).addScaledVector(v, Math.sin(w))); return +(h?.d ?? -1).toFixed(4); })) }; }
fs.writeFileSync(`${process.argv[2]}/work/body.json`, JSON.stringify({ C, ys, N, r, arms, HEAD, P: body.points.map((p) => p.toArray().map((x) => +x.toFixed(4))), T: Array.from(body.tri), arm: body.share.map((s) => +s.arm.toFixed(2)), tail: body.share.map((s) => +s.tail.toFixed(2)), head: body.share.map((s) => +s.head.toFixed(2)) }));
const b = bodyOf("cat", { tuck: 1 }); fs.writeFileSync(`${process.argv[2]}/work/body2.json`, JSON.stringify({ P: b.points.map((p) => p.toArray().map((x) => +x.toFixed(4))), T: Array.from(b.tri) }));
